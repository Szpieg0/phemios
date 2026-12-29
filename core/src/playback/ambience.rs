//! Optional Phémios surface noise, owned by the catalogue mixer's output clock.
use serde::Deserialize;
use std::hash::{BuildHasher, RandomState};
use std::sync::atomic::{AtomicU32, Ordering};

#[derive(Deserialize)]
#[serde(rename_all = "lowercase")]
enum Kind {
    Off,
    Vinyl,
    Fm,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Setting {
    kind: Kind,
    intensity: u8,
}

/// Publish the two gains as one indivisible selection. Neither setting restarts a voice.
#[derive(Default)]
pub(super) struct Control(AtomicU32);

impl Control {
    pub(super) fn set(&self, value: serde_json::Value) -> Result<(), String> {
        const INVALID: &str = "Ambiance sonore invalide.";
        let setting: Setting = serde_json::from_value(value).map_err(|_| INVALID)?;
        if setting.intensity > 100 {
            return Err(INVALID.into());
        }
        let level = u32::from(setting.intensity);
        let packed = match setting.kind {
            Kind::Off => 0,
            Kind::Vinyl => level,
            Kind::Fm => level << 8,
        };
        self.0.store(packed, Ordering::Relaxed);
        Ok(())
    }
}

/// A private noise source per mixer. No system randomness or buffers in the sample loop.
struct Noise(u64);
impl Noise {
    fn unit(&mut self) -> f64 {
        self.0 ^= self.0 << 13;
        self.0 ^= self.0 >> 7;
        self.0 ^= self.0 << 17;
        (self.0 >> 32) as f64 / 4294967296.
    }
    fn white(&mut self) -> f64 {
        (self.unit() - 0.5) * 3.464101615
    }
}

#[path = "ambience_texture.rs"]
mod texture;

/// Measure the unprocessed front pair, never the noise we just mixed.
/// Power is linked across channels, so wide stereo does not cancel out.
struct Masking {
    low: [f64; 2],
    crossover: f64,
    power: f64,
    integration: f64,
    level: f64,
    attack: f64,
    release: f64,
}

impl Masking {
    fn new(dt: f64) -> Self {
        Self {
            low: [0.; 2],
            crossover: 1. - (-std::f64::consts::TAU * 1300. * dt).exp(),
            power: 0.,
            integration: 1. - (-dt / 0.022).exp(),
            level: 0.,
            attack: 1. - (-dt / 0.065).exp(),
            release: 1. - (-dt / 0.180).exp(),
        }
    }

    fn gain(&mut self, frame: &[f64; 8]) -> f64 {
        // Guitars and cymbals mask crackle and hiss more than bass does.
        let mut power = 0.;
        for (low, &sample) in self.low.iter_mut().zip(frame) {
            let x = if sample.is_finite() {
                sample.clamp(-1., 1.)
            } else {
                0.
            };
            *low += self.crossover * (x - *low);
            power += 0.35 * x * x + 1.25 * (x - *low).powi(2);
        }
        self.power += self.integration * (power - self.power);
        if self.power < 1e-24 {
            self.low = [0.; 2];
            self.power = 0.;
            self.level = 0.;
            return 1.;
        }
        let rms = self.power.sqrt();
        let smoothing = if rms > self.level {
            self.attack
        } else {
            self.release
        };
        self.level += smoothing * (rms - self.level);
        // Release faster across a sudden break than between normal beats.
        self.level = self.level.min(2. * rms);
        1. + (20. * self.level).min(6.)
    }
}

/// Bend just the part of the layer heading towards a full-scale peak.
/// At half the remaining room the slope is still one. Leave existing overs alone.
fn overlay(sample: f64, layer: f64) -> f64 {
    if layer == 0. || sample.abs() >= 1. {
        return sample;
    }
    let room = 1. - sample.abs();
    if sample.signum() == layer.signum() && layer.abs() > 0.5 * room {
        sample + (room - room * room / (4. * layer.abs())).copysign(layer)
    } else {
        sample + layer
    }
}

/// Survives ordinary track changes, including gapless playback and overlaps.
pub(super) struct Ambience {
    noise: Noise,
    dt: f64,
    filters: [f64; 7],
    noise_scale: f64,
    selection: u32,
    target: [f64; 2],
    gain: [f64; 2],
    masking: Masking,
    vinyl: texture::Vinyl,
    radio: texture::Radio,
}

impl Ambience {
    pub(super) fn new(rate: u32) -> Self {
        Self::seeded(rate, RandomState::new().hash_one(0u8))
    }
    fn seeded(rate: u32, seed: u64) -> Self {
        let dt = 1. / f64::from(rate);
        let mut noise = Noise(seed.max(1));
        Self {
            dt,
            noise_scale: (f64::from(rate) / 48000.).sqrt(),
            filters: [75., 420., 3800., 850., 155., 1500., 12500.]
                .map(|hz| 1. - (-std::f64::consts::TAU * hz * dt).exp()),
            selection: 0,
            target: [0.; 2],
            gain: [0.; 2],
            masking: Masking::new(dt),
            vinyl: texture::Vinyl::new(&mut noise),
            radio: texture::Radio::new(&mut noise),
            noise,
        }
    }

    pub(super) fn effect(&self) -> Option<&'static str> {
        if self.gain[0] > self.gain[1] {
            Some("vinyl")
        } else if self.gain[1] > 0. {
            Some("fm")
        } else {
            None
        }
    }

    /// The front pair alone carries the ambience. Leave centre, LFE and surrounds intact.
    pub(super) fn mix(&mut self, control: &Control, frame: &mut [f64; 8]) {
        let selection = control.0.load(Ordering::Relaxed);
        if selection != self.selection {
            self.selection = selection;
            self.target = [selection & 255, selection >> 8].map(|value| {
                let x = f64::from(value) / 100.;
                x * x.sqrt()
            });
        }
        if selection == 0 && self.gain == [0.; 2] {
            return;
        }
        let step = self.dt / 0.025;
        for (gain, target) in self.gain.iter_mut().zip(self.target) {
            *gain += (target - *gain).clamp(-step, step);
        }
        if self.gain == [0.; 2] {
            self.masking = Masking::new(self.dt);
            return;
        }
        // Preserve the contrast of short transients as the bed comes up.
        let boost = self.masking.gain(frame);
        let headroom = 1. + 0.38 * (boost - 1.);
        let drive = boost / headroom;
        // Give the middle of the slider more presence on dense mixes,
        // keeping its endpoints and its quiet-passage taper unchanged.
        let [vinyl, fm] = self
            .gain
            .map(|x| x * (1. + 0.125 * (boost - 1.) * (1. - x)));
        let mut added = [0.; 2];
        if vinyl > 0. {
            added = self
                .groove()
                .map(|x| vinyl * 0.23 * headroom * (4.2 * drive * x).tanh());
        }
        if fm > 0. {
            for (sum, x) in added.iter_mut().zip(self.receiver()) {
                *sum += fm * 0.18 * headroom * (3.65 * drive * x).tanh();
            }
        }
        for (sample, layer) in frame.iter_mut().zip(added) {
            *sample = overlay(*sample, layer);
        }
    }
}

#[cfg(test)]
#[path = "ambience_tests.rs"]
mod tests;
