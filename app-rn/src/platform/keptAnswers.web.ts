// Browser: where the car's last answers are kept (api/offlineCopy). The classic pages keep theirs under the same name,
// so signing out there clears these too.
const NAME = 'overdrive-offline-v1';
const KEPT_AT = 'X-OverDrive-Cached-At';
const MOST = 400;
const LARGEST = 512 * 1024;

/** Missing without https. */
const store = () => globalThis.caches?.open(NAME).catch(() => undefined);

export async function keepAnswer(path: string, text: string) {
  if (text.length > LARGEST) return;
  const kept = await store();
  if (!kept) return;
  try {
    await kept.put(
      path,
      new Response(text, {
        headers: {
          'Content-Type': 'application/json',
          [KEPT_AT]: String(Date.now()),
        },
      }),
    );
    // The oldest are first.
    const all = await kept.keys();
    for (const old of all.slice(0, Math.max(0, all.length - MOST)))
      await kept.delete(old);
  } catch {
    // No room.
  }
}

export async function keptAnswer(
  path: string,
): Promise<{ answer: Response; at: number } | null> {
  const answer = await (await store())?.match(path).catch(() => undefined);
  const at = Number(answer?.headers.get(KEPT_AT));
  return answer && at ? { answer, at } : null;
}

export const forgetAnswers = async () =>
  void (await globalThis.caches?.delete(NAME).catch(() => false));
