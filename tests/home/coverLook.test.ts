import { describe, expect, it } from 'vitest';
import { COVER_CORNERS, COVER_CORNER_UNITS, COVER_SHAPES, coverCornersOf, coverShapeOf } from '../../src/home/coverLook';

describe('coverLook', () => {
    it('reads the cover shape; anything else is portrait', () => {
        expect(coverShapeOf('square')).toBe('square');
        expect(coverShapeOf('portrait')).toBe('portrait');
        for (const v of [undefined, '', 'Square', 3, null]) expect(coverShapeOf(v)).toBe('portrait');
        expect(COVER_SHAPES).toEqual(['portrait', 'square']);
    });
    it('reads the cover corners; anything else is round', () => {
        expect(coverCornersOf('half')).toBe('half');
        expect(coverCornersOf('square')).toBe('square');
        for (const v of [undefined, '', 'Half', 3, null]) expect(coverCornersOf(v)).toBe('round');
        expect(COVER_CORNERS).toEqual(['round', 'half', 'square']);
        expect(COVER_CORNER_UNITS).toEqual({ round: 8, half: 4, square: 0 });
    });
});

describe('cover corners on Home', () => {
    it('scales the round corner: whole, half, none', async () => {
        const { coverRound, COVER_ROUND_VAR } = await import('../../src/home/coverLook');
        expect(COVER_ROUND_VAR).toBe('--gh-cover-round');
        expect([coverRound('round'), coverRound('half'), coverRound('square')]).toEqual([1, 0.5, 0]);
    });
    it('rounds every row card (covers, the wide card, the Library card) by the factor; nothing else uses it', async () => {
        const { homeCss } = await import('../../src/home/homeCss');
        const css = homeCss();
        const cap = css.match(/\.gh-cap\s*\{[^}]*\}/)![0];
        expect(cap).toMatch(/border-radius:\s*calc\([\d.]+px \* var\(--gh-cover-round, 1\)\)/);
        expect(css.match(/--gh-cover-round/g)!.length).toBe(1);
    });
});
