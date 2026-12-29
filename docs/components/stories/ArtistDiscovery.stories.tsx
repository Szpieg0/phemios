import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { expect, within } from "storybook/test";
import { ArtistDiscoveryView } from "../../../src/components/ArtistDiscoveryView";
import type { ArtistSuggestion } from "../../../src/library/artist-discovery";
import photo from "../fixtures/artist-magazine-photo.png";

function card(
  name: string,
  title: string,
  reason: ArtistSuggestion["reasons"][number],
): ArtistSuggestion {
  return {
    name,
    title,
    reference: "artist:" + name,
    release: "release:" + title,
    year: 2008,
    album_count: 2,
    cover_available: true,
    reasons: [reason],
  };
}
const linked = [
  card("North Station", "Night Lights", { kind: "musician", detail: "Lou Vega" }),
  card("Rive haute", "Le Détour", { kind: "producer", detail: "Camille" }),
  card("An Extremely Long Artist Name", "Tides", { kind: "collaboration", detail: "" }),
];
const similar = [
  card("Horizon", "Boussole", { kind: "genre", detail: "Post-rock" }),
  card("The Loop", "Headwind", { kind: "instrument", detail: "synthesizer" }),
];
const meta = {
  title: "Catalog/ArtistDiscovery",
  component: ArtistDiscoveryView,
  args: {
    rows: { linked, similar },
    actions: () => null,
    artwork: (row: ArtistSuggestion) => (
      <img
        class="artwork"
        style={{ width: "100%", "object-fit": "cover" }}
        src={photo}
        alt={row.title}
      />
    ),
  },
  render: (args) => (
    <div class="artist-content">
      <ArtistDiscoveryView {...args} />
    </div>
  ),
} satisfies Meta<typeof ArtistDiscoveryView>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Library: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getAllByRole("heading")).toHaveLength(2);
    const name = canvas.getByRole("link", { name: "North Station" });
    await expect(name).toHaveAttribute("href", "#/artist/artist%3ANorth%20Station");
    const cover = canvas.getByRole("img", { name: "Night Lights" });
    await expect(cover.closest("a")).toHaveAttribute("href", "#/album/release%3ANight%20Lights");
    await expect(cover.getBoundingClientRect().top).toBeGreaterThan(
      name.getBoundingClientRect().bottom,
    );
  },
};
export const Narrow: Story = {
  args: { rows: { linked, similar: [] } },
  render: (args) => (
    <div style={{ width: "280px" }}>
      <ArtistDiscoveryView {...args} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getAllByRole("heading")).toHaveLength(1);
    const grid = canvasElement.querySelector(".album-grid")!;
    await expect(grid.scrollWidth).toBeLessThanOrEqual(grid.clientWidth + 1);
  },
};
