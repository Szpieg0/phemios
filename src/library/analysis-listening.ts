interface ListeningPlayer {
  state(): { reference: string; status: string; queue_id: number; index: number };
  canStart(reference: string): boolean;
  busy(): boolean;
  error(): string;
  seek(position: number): Promise<unknown>;
  action(command: "resume"): Promise<unknown>;
  startReference(reference: string, position: number, preferredEdition: boolean): Promise<unknown>;
}

/** Start the exact recording, or preserve its queue if it is already playing.
 * Positions are in seconds in FlacCompagnon and milliseconds in the player. */
export async function listenToEvent(player: ListeningPlayer, reference: string, seconds: number) {
  if (
    !reference.startsWith("track:") ||
    !Number.isFinite(seconds) ||
    seconds < 0 ||
    seconds > 86400 ||
    !player.canStart(reference) ||
    player.busy()
  )
    return;
  const position = Math.max(0, Math.round(seconds * 1000) - 3000);
  const current = player.state();
  if (current.reference !== reference || !["playing", "paused"].includes(current.status)) {
    await player.startReference(reference, position, false);
    return;
  }
  const { queue_id, index, status } = current;
  await player.seek(position);
  const after = player.state();
  if (
    status === "paused" &&
    after.status === "paused" &&
    after.reference === reference &&
    after.queue_id === queue_id &&
    after.index === index &&
    !player.error() &&
    player.canStart(reference) &&
    !player.busy()
  )
    await player.action("resume");
}
