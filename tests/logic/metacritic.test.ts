import { describe, expect, it } from 'vitest';
import { metacriticBand, metacriticScore, metacriticStat } from '../../src/logic/metacritic';

// Steam's own Metacritic score (the one its library sorts by): appStore overview `metacritic_score`, 1..100.
// PS5 2026-11-27: 22 of 40 games had one; a game without one has null or 0.
describe('metacritic', () => {
    it('bands the score as Metacritic does: 75+ favourable, 50-74 mixed, below 50 unfavourable', () => {
        expect([100, 75, 74, 50, 49, 1].map(metacriticBand)).toEqual(['good', 'good', 'mixed', 'mixed', 'bad', 'bad']);
    });
    it('reads a whole score from 1 to 100 off Steam\'s overview, nothing otherwise', () => {
        expect(metacriticScore({ metacritic_score: 86 })).toBe(86);
        for (const v of [null, undefined, 0, -3, 101, Number.NaN, 86.5, '86']) expect(metacriticScore({ metacritic_score: v })).toBeNull();
        expect(metacriticScore(null)).toBeNull();
        expect(metacriticScore(undefined)).toBeNull();
        expect(metacriticScore({ get metacritic_score(): number { throw new Error('gone'); } })).toBeNull();
    });
    it('builds the stat as chosen (mock-up C): the score, a quiet /100, and its band for the colour mark', () => {
        expect(metacriticStat(86)).toEqual({ key: 'metacritic', label: 'Metacritic', value: '86', suffix: '/100', tone: 'mc-good' });
        expect(metacriticStat(62)?.tone).toBe('mc-mixed');
        expect(metacriticStat(41)?.tone).toBe('mc-bad');
        // No score: an empty chip that keeps its slot (Michael, 2026-11-27), no mark and no /100.
        expect(metacriticStat(null)).toEqual({ key: 'metacritic', label: 'Metacritic', value: '—' });
    });
});

describe('Metacritic verdicts and library rank (featured card F3)', () => {
    it('names the score as Metacritic does for games (metacritic.com about-metascores)', async () => {
        const { metacriticVerdict } = await import('../../src/logic/metacritic');
        expect([100, 90, 89, 75, 74, 50, 49, 20, 19, 1].map(metacriticVerdict)).toEqual([
            'Universal Acclaim', 'Universal Acclaim', 'Generally Favorable', 'Generally Favorable', 'Mixed or Average',
            'Mixed or Average', 'Generally Unfavorable', 'Generally Unfavorable', 'Overwhelming Dislike', 'Overwhelming Dislike',
        ]);
    });
    it('reads every library game\'s score once, skipping games without one', async () => {
        const { libraryMetacriticScores } = await import('../../src/logic/metacritic');
        const store = { allGamesCollection: { allApps: [{ metacritic_score: 86 }, { metacritic_score: 0 }, {}, { metacritic_score: 41 }, null] } };
        expect(libraryMetacriticScores(store)).toEqual([86, 41]);
        expect(libraryMetacriticScores(undefined)).toEqual([]);
        expect(libraryMetacriticScores({ get allGamesCollection(): never { throw new Error('gone'); } })).toEqual([]);
    });
});
