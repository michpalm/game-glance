/**
 * Which stats the Library page shows (Michael, 2026-11-27, mock-up "Library Layout Round 3"): up to six, picked with ticks
 * in the page's Options (and Game Glance's settings), always shown in this fixed order. Pure.
 */
export type LibraryStatId = 'achievements' | 'hltb' | 'played' | 'lastPlayed' | 'disk' | 'metacritic' | 'protondb';

export const LIBRARY_STAT_IDS: readonly LibraryStatId[] = ['achievements', 'hltb', 'played', 'lastPlayed', 'disk', 'metacritic', 'protondb'];
export const MAX_LIBRARY_STATS = 6;
/** Every stat but ProtonDB, which sends the game's id to ProtonDB and so starts off, as on Home. */
export const DEFAULT_LIBRARY_STATS: readonly LibraryStatId[] = ['achievements', 'hltb', 'played', 'lastPlayed', 'disk', 'metacritic'];

export const LIBRARY_STAT_LABELS: Record<LibraryStatId, string> = {
    achievements: 'Achievements',
    hltb: 'HowLongToBeat main story',
    played: 'Played',
    lastPlayed: 'Last played',
    disk: 'On disk / Required space',
    metacritic: 'Metacritic',
    protondb: 'ProtonDB',
};

const ordered = (ids: Iterable<LibraryStatId>): LibraryStatId[] => { const set = new Set(ids); return LIBRARY_STAT_IDS.filter((id) => set.has(id)); };

/** A stored list: unknown and repeated ids dropped, in the fixed order, at most six. Not a list: the default. */
export function libraryStatsOf(raw: unknown): LibraryStatId[] {
    if (!Array.isArray(raw)) return [...DEFAULT_LIBRARY_STATS];
    return ordered(raw.filter((id): id is LibraryStatId => LIBRARY_STAT_IDS.includes(id as LibraryStatId))).slice(0, MAX_LIBRARY_STATS);
}

/** Ticks `id` on or off; turning a seventh on leaves the list as it is. */
export function toggleLibraryStat(list: readonly LibraryStatId[], id: LibraryStatId): LibraryStatId[] {
    if (list.includes(id)) return ordered(list.filter((x) => x !== id));
    return list.length >= MAX_LIBRARY_STATS ? [...list] : ordered([...list, id]);
}

/** The Options menu's stats section: its count, and a row per stat (at six, the ones off are dimmed). */
export function libraryMenuRows(list: readonly LibraryStatId[]): { title: string; rows: Array<{ id: LibraryStatId; label: string; on: boolean; disabled: boolean }> } {
    const full = list.length >= MAX_LIBRARY_STATS;
    return {
        title: `Stats shown · ${list.length} of ${MAX_LIBRARY_STATS}`,
        rows: LIBRARY_STAT_IDS.map((id) => ({ id, label: LIBRARY_STAT_LABELS[id], on: list.includes(id), disabled: full && !list.includes(id) })),
    };
}
