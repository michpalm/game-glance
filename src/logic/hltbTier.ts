import type { HltbTimes, Tier } from './progress';

/**
 * The HowLongToBeat time a featured HowLongToBeat stat shows (settings hltbTier, #97): Main, Main + Extras or 100%.
 * Shared by the Clean page, Home's chip and info card. Pure.
 */

export const HLTB_TIER_LABEL: Record<Tier, string> = { main: 'HLTB main', mainExtras: 'HLTB + Extras', completionist: 'HLTB 100%' };

const ORDER: Tier[] = ['main', 'mainExtras', 'completionist'];

/** The chosen time; a game without it shows the first it has in Main, Main + Extras, 100% order; null with none. */
export function featuredHltb(times: HltbTimes | null, chosen: Tier): { tier: Tier; hours: number } | null {
    if (!times) return null;
    for (const tier of [chosen, ...ORDER.filter((t) => t !== chosen)]) {
        const hours = times[tier];
        if (typeof hours === 'number' && hours > 0) return { tier, hours };
    }
    return null;
}
