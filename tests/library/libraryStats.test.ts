import { describe, expect, it } from 'vitest';
import { DEFAULT_LIBRARY_STATS, LIBRARY_STAT_IDS, LIBRARY_STAT_LABELS, MAX_LIBRARY_STATS, libraryMenuRows, libraryStatsOf, toggleLibraryStat } from '../../src/library/libraryStats';

// Michael, 2026-11-27 (mock-up "Library Layout Round 3"): up to six stats, picked with ticks, shown in a fixed order.
describe('library stats choice', () => {
    it('offers seven stats in a fixed order, six on by default, ProtonDB off (it asks ProtonDB)', () => {
        expect(LIBRARY_STAT_IDS).toEqual(['achievements', 'hltb', 'played', 'lastPlayed', 'disk', 'metacritic', 'protondb']);
        expect(MAX_LIBRARY_STATS).toBe(6);
        expect(DEFAULT_LIBRARY_STATS).toEqual(['achievements', 'hltb', 'played', 'lastPlayed', 'disk', 'metacritic']);
        expect(LIBRARY_STAT_LABELS.disk).toBe('On disk / Required space');
    });
    it('reads a stored list: unknown and repeated ids dropped, fixed order, at most six; nothing usable is the default', () => {
        expect(libraryStatsOf(['protondb', 'played', 'nope', 'played'])).toEqual(['played', 'protondb']);
        expect(libraryStatsOf([])).toEqual([]);
        expect(libraryStatsOf(undefined)).toEqual(DEFAULT_LIBRARY_STATS);
        expect(libraryStatsOf('x')).toEqual(DEFAULT_LIBRARY_STATS);
        expect(libraryStatsOf([...LIBRARY_STAT_IDS])).toHaveLength(6);
    });
    it('ticks a stat on or off; a seventh is refused until one is off', () => {
        expect(toggleLibraryStat(['played'], 'achievements')).toEqual(['achievements', 'played']);
        expect(toggleLibraryStat(['achievements', 'played'], 'achievements')).toEqual(['played']);
        expect(toggleLibraryStat(DEFAULT_LIBRARY_STATS, 'protondb')).toEqual(DEFAULT_LIBRARY_STATS);
    });
    it('builds the Options menu rows: a count, a tick each, the rest dimmed at six', () => {
        const full = libraryMenuRows(DEFAULT_LIBRARY_STATS);
        expect(full.title).toBe('Stats shown · 6 of 6');
        expect(full.rows.find((r) => r.id === 'protondb')).toEqual({ id: 'protondb', label: 'ProtonDB', on: false, disabled: true });
        expect(full.rows.find((r) => r.id === 'played')).toEqual({ id: 'played', label: 'Played', on: true, disabled: false });
        expect(libraryMenuRows(['played']).rows.every((r) => !r.disabled)).toBe(true);
    });
});
