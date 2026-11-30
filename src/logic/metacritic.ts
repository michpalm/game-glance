/**
 * Metacritic as a stat (2026-11-27, Michael's pick: mock-up C, like the ProtonDB chip): Steam's own score, the one its
 * library sorts by (appStore overview `metacritic_score`), so nothing is asked of the network. Pure.
 */
export type MetacriticBand = 'good' | 'mixed' | 'bad';

/** Metacritic's own colour bands: 75 and up favourable, 50 to 74 mixed, below 50 unfavourable. */
export function metacriticBand(score: number): MetacriticBand {
    return score >= 75 ? 'good' : score >= 50 ? 'mixed' : 'bad';
}

/** The score on Steam's overview: a whole number from 1 to 100, else null (no score is null or 0). Never throws. */
export function metacriticScore(overview: unknown): number | null {
    try {
        const v = (overview as { metacritic_score?: unknown } | null | undefined)?.metacritic_score;
        return typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 100 ? v : null;
    } catch {
        return null;
    }
}

export interface MetacriticStat { key: 'metacritic'; label: string; value: string; suffix?: string; tone?: `mc-${MetacriticBand}` }

/**
 * The stat every surface draws: the score, a quiet "/100" and its band (the colour mark). Without a score, an empty "—"
 * that keeps its slot (Michael, 2026-11-27: empty rather than closing up).
 */
export function metacriticStat(score: number | null | undefined): MetacriticStat {
    if (typeof score !== 'number' || !(score >= 1 && score <= 100)) return { key: 'metacritic', label: 'Metacritic', value: '—' };
    return { key: 'metacritic', label: 'Metacritic', value: String(score), suffix: '/100', tone: `mc-${metacriticBand(score)}` };
}

/** Metacritic's own colours for its bands (its site's green, yellow and red). */
export const METACRITIC_COLOURS: Record<`mc-${MetacriticBand}`, string> = { 'mc-good': '#66cc33', 'mc-mixed': '#ffcc33', 'mc-bad': '#ff4b3e' };

/** One colour rule per band for a mark selector built from the tone (homeCss chips, themeCss page stats). */
export function markColourRules(selector: (tone: string) => string): string[] {
    return (Object.keys(METACRITIC_COLOURS) as (keyof typeof METACRITIC_COLOURS)[]).map((tone) => `${selector(tone)} { color: ${METACRITIC_COLOURS[tone]}; }`);
}

/** Metacritic's own names for a game's score (metacritic.com, "How we create the Metascore"). */
export function metacriticVerdict(score: number): string {
    return score >= 90 ? 'Universal Acclaim' : score >= 75 ? 'Generally Favorable' : score >= 50 ? 'Mixed or Average' : score >= 20 ? 'Generally Unfavorable' : 'Overwhelming Dislike';
}

/** Every library game's Steam Metacritic score (collectionStore.allGamesCollection.allApps), games without one left out. Never throws. */
export function libraryMetacriticScores(collectionStore: unknown): number[] {
    try {
        const apps = (collectionStore as { allGamesCollection?: { allApps?: unknown[] } } | null | undefined)?.allGamesCollection?.allApps ?? [];
        const out: number[] = [];
        for (const app of apps) { const s = metacriticScore(app); if (s !== null) out.push(s); }
        return out;
    } catch {
        return [];
    }
}
