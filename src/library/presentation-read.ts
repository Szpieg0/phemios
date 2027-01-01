import { t } from "../i18n";
import { requestAede } from "../platform/desktop";
import type { AccountSession } from "./server";
import type { SourceId } from "./sources";

type Job = {
  key: string;
  owner: AccountSession;
  readers: Set<() => boolean>;
  answer: Promise<unknown>;
  run: () => void;
  cancel: () => void;
};
const activeLimit = 3;
const waitingLimit = 64;
const queues = {
  local: { active: new Set<Job>(), waiting: [] as Job[] },
  server: { active: new Set<Job>(), waiting: [] as Job[] },
};
function needed(job: Job) {
  for (const current of job.readers) if (current()) return true;
  return false;
}

async function answerForView(answer: Promise<unknown>, current: () => boolean) {
  try {
    const value = await answer;
    return current() ? value : undefined;
  } catch (failure) {
    if (current()) throw failure;
    return undefined;
  }
}

/** Share only concurrent catalogue GETs. Each caller retains its own view lifetime.
 * Queued reads can be cancelled before IPC. Already dispatched replies are
 * discarded for retired views, without cancelling another view's request.
 */
export async function presentationRead(
  path: string,
  query: Record<string, string>,
  source: SourceId,
  owner: AccountSession | undefined,
  current: () => boolean,
): Promise<unknown> {
  if (!current()) return;
  if (!owner) return answerForView(requestAede(path, query, "GET", null, source, owner), current);
  const pool = queues[source];
  const key = JSON.stringify([path, Object.entries(query).sort()]);
  const held = [...pool.active, ...pool.waiting].find(
    (job) => job.owner === owner && job.key === key && needed(job),
  );
  if (held) {
    held.readers.add(current);
    return answerForView(held.answer, current);
  }
  if (pool.waiting.length >= waitingLimit) {
    pool.waiting = pool.waiting.filter((job) => {
      if (needed(job)) return true;
      job.cancel();
      return false;
    });
    if (pool.waiting.length >= waitingLimit)
      throw Error(t("Aède prépare d’autres demandes. Patientez un instant puis réessayez."));
  }
  const drain = () => {
    while (pool.active.size < activeLimit && pool.waiting.length) {
      const job = pool.waiting.shift()!;
      if (!needed(job)) {
        job.cancel();
        continue;
      }
      pool.active.add(job);
      job.run();
    }
  };
  let resolve!: (value: unknown) => void;
  let reject!: (reason: unknown) => void;
  const answer = new Promise<unknown>((done, fail) => {
    resolve = done;
    reject = fail;
  });
  const job: Job = {
    key,
    owner,
    readers: new Set([current]),
    answer,
    cancel: () => resolve(undefined),
    async run() {
      try {
        resolve(await requestAede(path, query, "GET", null, source, owner));
      } catch (error) {
        reject(error);
      } finally {
        pool.active.delete(job);
        drain();
      }
    },
  };
  pool.waiting.push(job);
  drain();
  return answerForView(answer, current);
}
