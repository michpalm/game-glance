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
