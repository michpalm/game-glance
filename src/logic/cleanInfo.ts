import { featuredHltb, HLTB_TIER_LABEL } from './hltbTier';
import type { Tier } from './progress';
import type { HltbResult } from '../data/hltb';
import { formatAchievements, formatHours, minutesToHours } from './format';
import type { SizeStat } from './sizeStat';
import { tr } from '../i18n/steamText';
import type { ProtonResult } from '../data/protondb';
import { DEFAULT_SLOTS, GameInfoSlots } from './infoSlots';
import { orderBySlots } from './slotStats';
import { metacriticStat } from './metacritic';

/** One item of the Clean look's info card: a label, its value and, for a goal, how far along (0..1). */
export interface CleanStat {
    key: 'played' | 'size' | 'achievements' | 'protondb' | 'hltb' | 'metacritic';
    label: string;
    value: string;
    /** Quiet text after the value (Metacritic: "/100"). */
    suffix?: string;
    progress?: number;
    /** A mark before the value (ProtonDB: the rating's name, which themeCss colours). */
    tone?: string;
}

/**
 * The Clean look's info card (the Game Glance page's bottom row): Played, a Unifideck game's size (when known), Achievements (when the game has any) and
 * HowLongToBeat's main story with the played share of it. `hltb` undefined: still loading ('…'); not found or
 * unavailable: '—' without a bar. Pure.
 */
export function cleanStats(
    game: { playedMinutes: number; achievements: { achieved: number; total: number } | null },
    hltb: HltbResult | undefined,
    locale: string,
    size: SizeStat | null = null,
    slots: GameInfoSlots = DEFAULT_SLOTS,
    proton?: ProtonResult,
    tier: Tier = 'main',
    metacritic: number | null = null,
): CleanStat[] {
    const played = minutesToHours(game.playedMinutes);
    const stats: CleanStat[] = [];
    stats.push({ key: 'played', label: tr('played'), value: formatHours(played, locale) });
    if (size) stats.push(size); // a Unifideck game's install or download size, right after Played (Played stays first in every game)
    const a = game.achievements;
    if (a && a.total > 0) {
        stats.push({ key: 'achievements', label: tr('achievements'), value: formatAchievements(a), progress: Math.min(1, Math.max(0, a.achieved / a.total)) });
    }
    if (hltb === undefined) {
        stats.push({ key: 'hltb', label: HLTB_TIER_LABEL[tier], value: '…' });
    } else {
        const shown = featuredHltb(hltb.status === 'found' ? hltb.times : null, tier);
        stats.push(shown
            ? { key: 'hltb', label: HLTB_TIER_LABEL[shown.tier], value: formatHours(shown.hours, locale), progress: Math.min(1, played / shown.hours) }
            : { key: 'hltb', label: HLTB_TIER_LABEL[tier], value: '—' });
    }
    if (proton?.status === 'found') stats.push(protonStat(proton.tier));
    stats.push(metacriticStat(metacritic)); // dropped below unless a slot holds it
    return orderBySlots(stats, slots);
}

/** The ProtonDB stat, by ProtonDB's own names for its ratings (Platinum ... Borked): not translated. Home's chip, the Clean row and the info card all build it here. */
export function protonStat(tier: string): CleanStat & { tone: string } {
    return { key: 'protondb', label: 'ProtonDB', value: tier[0].toUpperCase() + tier.slice(1), tone: tier };
}

/** Home already has formatted achievement/size/ProtonDB chips; the other columns use the page's own data formatter. */
export function homeCleanStats(chips: { key: string; label: string; value: string; progress?: number; tone?: string; suffix?: string }[], playedMinutes: number, hltb: HltbResult | undefined, locale: string, size: SizeStat | null, slots: GameInfoSlots = DEFAULT_SLOTS, tier: Tier = 'main'): CleanStat[] {
    const base = cleanStats({ playedMinutes, achievements: null }, hltb, locale, size, DEFAULT_SLOTS, undefined, tier); // (default slots hold the three this builds; the user's slots order the result below)
    const extra = chips.filter((c) => c.key === 'achievements' || c.key === 'protondb' || c.key === 'metacritic' || (c.key === 'size' && !size)) as CleanStat[];
    return orderBySlots([...base, ...extra], slots);
}
