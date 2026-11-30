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

describe('square art', () => {
    it('counts art within 3% of 1:1 as square', async () => {
        const { isSquareArt } = await import('../../src/home/coverLook');
        expect(isSquareArt({ width: 1024, height: 1024 })).toBe(true);
        expect(isSquareArt({ width: 1000, height: 1030 })).toBe(true);
        expect(isSquareArt({ width: 600, height: 900 })).toBe(false);
        expect(isSquareArt({ width: 0, height: 0 })).toBe(false);
        expect(isSquareArt(null)).toBe(false);
    });
    it('shows custom square art whole, else crops the wide art, else the tall cover', async () => {
        const { squareCover } = await import('../../src/home/coverLook');
        const landscape = ['/h.jpg'], portrait = ['/p.jpg'];
        expect(squareCover({ custom: { url: '/c.png', natural: { width: 1024, height: 1024 } }, landscape, portrait })).toEqual({ urls: ['/c.png'], fit: 'whole' });
        expect(squareCover({ custom: { url: '/c.png', natural: { width: 600, height: 900 } }, landscape, portrait })).toEqual({ urls: ['/h.jpg', '/p.jpg'], fit: 'crop' });
        // RF2: a custom cover not loaded yet, or that failed, never blocks the cover
        expect(squareCover({ custom: { url: '/c.png', natural: null }, landscape, portrait })).toEqual({ urls: ['/h.jpg', '/p.jpg'], fit: 'crop' });
        // RF1: no wide art at all still gives a square
        expect(squareCover({ custom: null, landscape: [], portrait })).toEqual({ urls: ['/p.jpg'], fit: 'crop' });
        expect(squareCover({ custom: null, landscape: [], portrait: [] })).toBeNull();
    });
    it('keeps every fallback for a crop (Steam lists files that may not exist), without repeats', async () => {
        const { squareCover } = await import('../../src/home/coverLook');
        expect(squareCover({ custom: null, landscape: ['/c.jpg', '/c.png', '/h.jpg'], portrait: ['/cp.jpg', '/h.jpg', '/lib.jpg'] }))
            .toEqual({ urls: ['/c.jpg', '/c.png', '/h.jpg', '/cp.jpg', '/lib.jpg'], fit: 'crop' });
    });
    it('remembers which custom cover file is square (or that none is), per art version', async () => {
        const { knownSquare, rememberSquare } = await import('../../src/home/coverLook');
        expect(knownSquare(7, 1)).toBeUndefined();
        // the file that loaded is kept: Steam lists p.jpg and p.png, only one exists (a remount must not pick the missing one)
        rememberSquare(7, 1, '/customimages/7p.png');
        expect(knownSquare(7, 1)).toBe('/customimages/7p.png');
        expect(knownSquare(7, 2)).toBeUndefined();
        rememberSquare(8, 1, null);
        expect(knownSquare(8, 1)).toBeNull();
    });
    it('sizes the cover layer square and centres it while Home shows square covers', async () => {
        const { homeCss } = await import('../../src/home/homeCss');
        const { recentsGeometry } = await import('../../src/home/recentsLayout');
        const g = recentsGeometry(1.5);
        expect(homeCss(1.5)).toContain(`.gh-square .gh-cap-cover { width: ${g.capsuleH}px !important;`);
    });
});

describe('measuring the custom cover', () => {
    it('measures the first file that loads (Steam lists a .jpg and a .png, one exists); none: null', async () => {
        const { measureFirst } = await import('../../src/home/coverLook');
        const load = (url: string) => url.endsWith('.png') ? Promise.resolve({ width: 1024, height: 1024 }) : Promise.reject(new Error('404'));
        expect(await measureFirst(['/c.jpg', '/c.png'], load)).toEqual({ url: '/c.png', natural: { width: 1024, height: 1024 } });
        expect(await measureFirst(['/c.jpg'], load)).toBeNull();
        expect(await measureFirst([], load)).toBeNull();
    });
});
