import { expect, it } from "vitest";
import { defaultDjSettings, parseDjSettings } from "./settings";

it("restores DJ options and keeps all topics disabled when requested", () => {
  const saved = {
    ...defaultDjSettings,
    character: "zed",
    style: "metal",
    placement: "over_intro",
    cadence: "5",
    topics: [],
  };
  expect(parseDjSettings(JSON.parse(JSON.stringify(saved)))).toEqual(saved);
});

it("recovers independent settings and keeps sensitive topics opt-in after an invalid value", () => {
  expect(parseDjSettings({ character: "kid", length: "old", topics: null })).toEqual({
    ...defaultDjSettings,
    character: "kid",
  });
  expect(parseDjSettings({ topics: ["calendar", "unknown", "calendar"] }).topics).toEqual([
    "calendar",
  ]);
  expect(defaultDjSettings.topics).not.toContain("notes");
  expect(defaultDjSettings.topics).not.toContain("calendar");
  expect(defaultDjSettings.topics).not.toContain("weather");
});

it("restores solo settings from older builds and never pairs a host with itself", () => {
  expect(parseDjSettings({ character: "solange" }).partner).toBeNull();
  expect(parseDjSettings({ character: "solange", partner: "solange" }).partner).toBeNull();
  expect(parseDjSettings({ character: "solange", partner: "kid" }).partner).toBe("kid");
});

it("retains overrides independently and ignores invalid or unknown profiles in device storage", () => {
  const profiles = {
    kid: "Court et vif.",
    zed: "Calme.",
    unknown: "Other",
    professor: "x".repeat(1201),
    grumbler: "\0",
  };
  expect(parseDjSettings({ profiles }).profiles).toEqual({ kid: profiles.kid, zed: profiles.zed });
});
