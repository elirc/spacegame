// Doc 05 §1 — architecture hooks only. No monetization UI in v1.

export interface PremiumHolder {
  premiumUntil: Date | string | null;
}

export const isPremium = (p: PremiumHolder, now: Date = new Date()): boolean =>
  p.premiumUntil != null && new Date(p.premiumUntil).getTime() > now.getTime();

/**
 * Build-queue slot count. Never hardcode 2 elsewhere (Doc 05 §1).
 * Premium: +2 slots (total 4).
 */
export const getQueueSlots = (p: PremiumHolder, now: Date = new Date()): number =>
  isPremium(p, now) ? 4 : 2;
