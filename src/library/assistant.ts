import { createResource, onCleanup, onMount } from "solid-js";
import { assistantConfiguration, getRuntimeInfo, isNative } from "../platform/desktop";

const event = "phemios-assistant-configured";

/** Read stored settings only. Opening a view never contacts the model. */
export function createAssistantConfiguration(capability = "assistant_v1") {
  const [state, { refetch }] = createResource(async () => {
    try {
      const supported = isNative() && (await getRuntimeInfo()).capabilities?.includes(capability);
      return {
        supported: !!supported,
        config: supported ? await assistantConfiguration() : null,
        error: "",
      };
    } catch (failure) {
      return {
        supported: false,
        config: null,
        error: failure instanceof Error ? failure.message : String(failure),
      };
    }
  });
  const changed = () => void refetch();
  onMount(() => {
    window.addEventListener(event, changed);
    onCleanup(() => window.removeEventListener(event, changed));
  });
  return state;
}

/** Refresh open views after a successful explicit device configuration write. */
export function announceAssistantConfiguration() {
  window.dispatchEvent(new Event(event));
}
