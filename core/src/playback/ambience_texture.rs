//! Procedural textures, timed in seconds on the catalogue mixer's output clock.
use super::{Ambience, Noise};

/// Slowly move between unrelated levels of wear or reception quality.
#[derive(Default)]
struct Drift {
    value: f64,
    slope: f64,
    remaining: f64,
}

impl Drift {
    fn new(rng: &mut Noise) -> Self {
        Self {
            value: rng.unit(),
            ..Self::default()
        }
    }

    fn next(&mut self, rng: &mut Noise, dt: f64) -> f64 {
        if self.remaining <= 0. {
            self.remaining = 0.35 + rng.unit().powi(2) * 3.8;
            self.slope = (rng.unit() - self.value) / self.remaining;
        }
        self.value += self.slope * dt;
        self.remaining -= dt;
        self.value
    }
}

#[derive(Default)]
pub(super) struct Vinyl {
    wear: Drift,
    low: f64,
    surface: f64,
    rumble: f64,
    fine: f64,
    click: f64,
    phase: f64,
    step: f64,
    decay: f64,
    pan: f64,
    cluster: f64,
}

#[derive(Default)]
pub(super) struct Radio {
    reception: Drift,
    low: [f64; 2],
    high: [f64; 2],
    wait: f64,
    duration: f64,
    elapsed: f64,
    peak: f64,
    level: f64,
    whistle: f64,
    phase: f64,
    frequency: f64,
    drift: f64,
    sputter: f64,
}

impl Vinyl {
    pub(super) fn new(rng: &mut Noise) -> Self {
        Self {
            wear: Drift::new(rng),
            ..Self::default()
        }
    }
}

impl Ambience {
    pub(super) fn groove(&mut self) -> [f64; 2] {
        let v = &mut self.vinyl;
        let [bass, mid, treble, fast, slow, ..] = self.filters;
        let rng = &mut self.noise;
        let wear = v.wear.next(rng, self.dt);
        v.surface += treble * (self.noise_scale * rng.white() - v.surface);
        v.low += mid * (v.surface - v.low);
        v.rumble += bass * (v.low - v.rumble);
        let bed = (0.002 + 0.010 * wear) * (v.surface - v.low)
            + (0.014 + 0.022 * wear) * (v.low - v.rumble)
            + (0.034 + 0.023 * wear) * v.rumble;

        // A dusty patch raises the chance of further ticks without scheduling
        // a repeated pattern. Individual pops have their own width and position.
        v.cluster = (v.cluster - self.dt).max(0.);
        if rng.unit() < self.dt * (0.85 + 2.7 * wear) {
            v.cluster = 0.008 + 0.16 * rng.unit().powi(2);
            v.click = (0.09 + 0.25 * rng.unit().powi(2)).copysign(rng.unit() - 0.5);
            v.phase = 0.;
            v.step = std::f64::consts::TAU * self.dt * (710. + 2350. * rng.unit().powi(2));
            v.decay = slow * (0.42 + 1.1 * rng.unit());
            v.pan = rng.unit() - 0.5;
        }
        let density = 14. + 115. * wear.powi(2) + 950. * v.cluster;
        if rng.unit() < self.dt * density {
            v.fine =
                ((0.025 + 0.14 * rng.unit().powi(4)) * (0.70 + wear)).copysign(rng.unit() - 0.5);
        }
        let dust = v.fine * (0.85 + 0.32 * rng.white());
        v.fine = if v.fine.abs() > 1e-10 {
            v.fine * (1. - fast)
        } else {
            0.
        };
        // Short damped cartridge resonance over the initial contact noise.
        let mark = if v.click.abs() > 1e-10 {
            v.phase += v.step;
            let impulse = v.click * (0.85 * v.phase.sin() + 0.28 * rng.white());
            v.click *= 1. - v.decay;
            impulse
        } else {
            0.
        };
        [-1., 1.].map(|side| {
            bed + (0.0007 + 0.002 * wear) * rng.white() + dust + mark * (1. + side * v.pan)
        })
    }

    pub(super) fn receiver(&mut self) -> [f64; 2] {
        let r = &mut self.radio;
        let rng = &mut self.noise;
        let Some(progress) = r.progress(rng, self.dt) else {
            // Clear reception leaves the programme untouched.
            return [0.; 2];
        };
        let loss = r.reception.next(rng, self.dt);
        let ramp = (progress / r.peak).min((1. - progress) / (1. - r.peak));
        let envelope = r.level * ramp * ramp * (3. - 2. * ramp);
        let burst = r.interference(rng, self.dt, self.noise_scale, loss, progress);
        let common = (0.009 + 0.019 * loss) * rng.white() * self.noise_scale + burst;
        let mut stereo = [0.; 2];
        for (channel, out) in stereo.iter_mut().enumerate() {
            let white = common + (0.006 + 0.008 * loss) * rng.white() * self.noise_scale;
            r.high[channel] += self.filters[6] * (0.55 + 0.45 * loss) * (white - r.high[channel]);
            r.low[channel] +=
                self.filters[5] * (1.1 - 0.7 * loss) * (r.high[channel] - r.low[channel]);
            *out = envelope * (r.high[channel] - r.low[channel]);
        }
        stereo
    }
}

impl Radio {
    pub(super) fn new(rng: &mut Noise) -> Self {
        Self {
            reception: Drift::new(rng),
            wait: 0.22 + 0.9 * rng.unit(),
            ..Self::default()
        }
    }

    /// The wait counts only clear reception. Draw each burst and its following gap independently.
    fn progress(&mut self, rng: &mut Noise, dt: f64) -> Option<f64> {
        if self.elapsed >= self.duration {
            self.wait -= dt;
            if self.wait > 0. {
                return None;
            }
            self.wait = 0.7 + 5.8 * rng.unit().powi(2);
            self.duration = 0.18 + 2.7 * rng.unit().powi(2);
            self.elapsed = 0.;
            self.peak = 0.07 + 0.58 * rng.unit();
            self.level = 0.22 + 0.78 * rng.unit().powi(2);
            self.high = [0.; 2];
            self.low = [0.; 2];
            self.whistle = if rng.unit() < 0.4 {
                0.019 + 0.026 * rng.unit()
            } else {
                0.
            };
            self.phase = 0.;
            self.frequency = 750. + 1450. * rng.unit();
            self.drift = 1300. * (rng.unit() - 0.5);
            self.sputter = rng.unit();
        }
        let progress = self.elapsed / self.duration;
        self.elapsed += dt;
        Some(progress)
    }

    fn interference(
        &mut self,
        rng: &mut Noise,
        dt: f64,
        scale: f64,
        loss: f64,
        progress: f64,
    ) -> f64 {
        if rng.unit() < dt * (15. + 70. * loss) {
            self.sputter = rng.unit().powi(2);
        }
        let mut burst = 0.08 * (0.3 + self.sputter) * rng.white() * scale;
        if self.whistle > 0. {
            self.phase +=
                std::f64::consts::TAU * dt * (self.frequency + self.drift * progress * progress);
            burst += self.whistle * self.phase.sin();
        }
        burst
    }
}
