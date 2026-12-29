import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { createSignal, Show } from "solid-js";
import { expect, fireEvent, userEvent, within } from "storybook/test";
import { PlaybackAmbience } from "../../../src/components/PlaybackAmbience";
import { PlaybackTrackHeader } from "../../../src/components/PlaybackTrackHeader";
import { PlaybackViewActions } from "../../../src/components/PlaybackViewActions";
import { PlaybackVisualControls } from "../../../src/components/PlaybackVisualControls";
import { AlbumFormatBadges } from "../../../src/components/AlbumFormatBadges";
import "../../../src/components/PlaybackCoverDetails.css";
import type { Ambience } from "../../../src/library/playback-ambience";

type Args = { dsp: boolean; bypass: boolean; queue: boolean; width: number };
export default {
  title: "Media/PlaybackAmbience",
  args: { dsp: true, bypass: false, queue: false, width: 980 },
  parameters: { layout: "fullscreen" },
  render: (args) => {
    const [value, setValue] = createSignal<Ambience>({ kind: "off", intensity: 40 });
    const [enabled, setEnabled] = createSignal(args.dsp);
    const [queue, setQueue] = createSignal(args.queue);
    const [expanded, setExpanded] = createSignal(false);
    return (
      <>
        <style>{`.component-frame:has(> main > .playback-page) { max-width: none; padding: 0; border: 0; }`}</style>
        <main style={{ width: `min(100%, ${args.width}px)`, height: "min(680px,100dvh)" }}>
          <section
            class="playback-page"
            classList={{ "queue-open": queue(), "is-immersive": expanded() }}
          >
            <div class="playback-main">
              <PlaybackViewActions
                expanded={expanded()}
                queue={queue()}
                onExpand={() => setExpanded(!expanded())}
                onQueue={() => setQueue(true)}
              >
                <PlaybackAmbience
                  value={value()}
                  available={enabled() && !args.bypass}
                  canActivate={!args.bypass}
                  busy={false}
                  error=""
                  onActivate={() => setEnabled(true)}
                  onChange={setValue}
                />
              </PlaybackViewActions>
              <div class="playback-stage">
                <PlaybackVisualControls
                  scene="off"
                  lyricsVisible={false}
                  synced={undefined}
                  spectrum={false}
                  barStyle="gradient"
                  bandsAvailable={true}
                  onScene={() => {}}
                  onLyrics={() => {}}
                  onBands={() => {}}
                />
                <PlaybackTrackHeader
                  title="La dernière lumière sur la côte"
                  titleHref="#/track/fixture"
                  artist="Rivages"
                  cover={<span class="artwork" aria-hidden="true" />}
                  badges={
                    <AlbumFormatBadges
                      formats={[
                        { codec: "flac", container: "flac", sample_rate: 44100, bit_depth: 16 },
                      ]}
                    />
                  }
                />
              </div>
            </div>
            <Show when={queue()}>
              <aside class="playback-queue">
                Liste de lecture
                <button type="button" onClick={() => setQueue(false)}>
                  Fermer la liste
                </button>
              </aside>
            </Show>
          </section>
        </main>
      </>
    );
  },
} satisfies Meta<Args>;
type Story = StoryObj<Args>;
export const Live: Story = {
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const trigger = c.getByRole("button", { name: "Ambiances sonores" });
    const header = c.getByRole("banner");
    const drawer = canvasElement.querySelector(".playback-queue");
    if (drawer && getComputedStyle(drawer).position === "absolute") {
      await userEvent.click(c.getByRole("button", { name: "Fermer la liste" }));
    }
    const start = header.getBoundingClientRect();
    const label = header.querySelector("h1")!.getBoundingClientRect();
    const action = trigger.getBoundingClientRect();
    expect(label.right <= action.left || label.top >= action.bottom).toBe(true);
    await userEvent.click(trigger);
    const panel = c.getByRole("region", { name: "Ambiances sonores" });
    expect(panel.scrollWidth).toBeLessThanOrEqual(panel.clientWidth + 1);
    const main = canvasElement.querySelector(".playback-main")!.getBoundingClientRect();
    expect(panel.getBoundingClientRect().right).toBeLessThanOrEqual(main.right + 1);
    expect(panel.getBoundingClientRect().left).toBeGreaterThanOrEqual(main.left - 1);
    const slider = c.getByRole("slider", { name: "Intensité" });
    expect(slider).toBeDisabled();
    await userEvent.click(c.getByRole("radio", { name: "Vinyle" }));
    expect(slider).toBeEnabled();
    fireEvent.input(slider, { target: { value: "62" } });
    expect(slider).toHaveAttribute("aria-valuetext", "62 %");
    await userEvent.click(c.getByRole("radio", { name: "Radio FM" }));
    expect(slider).toHaveValue("62");
    expect(trigger).toHaveAttribute("title", "Ambiances sonores · Radio FM · 62 %");
    expect(header.getBoundingClientRect().height).toBe(start.height);
    await userEvent.keyboard("{Escape}");
    expect(trigger).toHaveFocus();
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(trigger);
    expect(c.getByRole("radio", { name: "Radio FM" })).toBeChecked();
    await userEvent.click(c.getByRole("radio", { name: "Aucune" }));
    expect(c.getByRole("slider")).toBeDisabled();
    await userEvent.click(header);
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    canvasElement.dataset.ambienceChecked = "passed";
  },
};
export const Narrow: Story = { ...Live, args: { width: 260 } };
export const QueueOpen: Story = { ...Live, args: { queue: true } };
export const EnableDsp: Story = {
  args: { dsp: false },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole("button", { name: "Ambiances sonores" }));
    const vinyl = c.getByRole("radio", { name: "Vinyle" });
    expect(vinyl).toBeDisabled();
    await userEvent.click(c.getByRole("button", { name: "Activer le mode DSP" }));
    expect(vinyl).toBeEnabled();
    expect(c.getByRole("radio", { name: "Aucune" })).toBeChecked();
    canvasElement.dataset.ambienceChecked = "passed";
  },
};
export const Bypassed: Story = {
  args: { bypass: true },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole("button", { name: "Ambiances sonores" }));
    expect(c.getByRole("radio", { name: "Radio FM" })).toBeDisabled();
    expect(c.queryByRole("button", { name: "Activer le mode DSP" })).toBeNull();
    canvasElement.dataset.ambienceChecked = "passed";
  },
};
