// SPEC-GAP: profanity denylist "simple v1" — minimal seed list
const PROFANITY = ["fuck", "shit", "cunt", "nigger", "faggot"];

export const isClean = (s: string) => !PROFANITY.some((w) => s.toLowerCase().includes(w));

/** Sliding-window in-memory rate limiter keyed by id. */
export const makeRateLimiter = (max: number, windowMs: number) => {
  const windows = new Map<string, number[]>();
  return (id: string) => {
    const nowMs = Date.now();
    const times = (windows.get(id) ?? []).filter((t) => nowMs - t < windowMs);
    if (times.length >= max) return false;
    times.push(nowMs);
    windows.set(id, times);
    return true;
  };
};
