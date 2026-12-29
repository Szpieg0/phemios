import { createRoot } from "solid-js";
import { afterEach, expect, it, vi } from "vitest";
import { changeLanguage } from "../i18n";
import { followNativeLanguage } from "./native-language";

afterEach(() => changeLanguage("fr"));

it("publishes the current language, then each change while the application runs", async () => {
  changeLanguage("en");
  const publish = vi.fn(async () => {});
  const dispose = createRoot((dispose) => {
    followNativeLanguage({ supported: async () => true, publish });
    return dispose;
  });
  await vi.waitFor(() => expect(publish.mock.calls).toEqual([["en"]]));
  changeLanguage("fr");
  changeLanguage("fr");
  changeLanguage("en");
  expect(publish.mock.calls).toEqual([["en"], ["fr"], ["en"]]);
  dispose();
  changeLanguage("fr");
  expect(publish).toHaveBeenCalledTimes(3);
});

it("never calls a host without language support", async () => {
  const publish = vi.fn(async () => {});
  await createRoot(async (dispose) => {
    followNativeLanguage({ supported: async () => false, publish });
    await Promise.resolve();
    changeLanguage("en");
    dispose();
  });
  expect(publish).not.toHaveBeenCalled();
});

it("reports a refused update and still follows the next change", async () => {
  const report = vi.fn();
  const publish = vi.fn().mockRejectedValueOnce(new Error("refused")).mockResolvedValue(undefined);
  const dispose = createRoot((dispose) => {
    followNativeLanguage({ supported: async () => true, publish, report });
    return dispose;
  });
  await vi.waitFor(() => expect(report).toHaveBeenCalledOnce());
  changeLanguage("en");
  expect(publish).toHaveBeenLastCalledWith("en");
  dispose();
});
