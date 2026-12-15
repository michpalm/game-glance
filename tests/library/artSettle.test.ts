import { describe, expect, it, vi } from 'vitest';
vi.mock('@decky/ui', () => ({ DialogButton: 'button', Focusable: 'div', Navigation: {}, showContextMenu: () => {}, Menu: 'div', MenuItem: 'div' }));
import { LIBRARY_ART_SETTLE_MS, preloadHero } from '../../src/library/LibraryPage';

describe('library art swap speed (Michael, 2026-12-15)', () => {
    it('waits 90 ms after a move before showing its art (it waited 150; measured 520-580 ms to the full swap on the PS5)', () => {
        expect(LIBRARY_ART_SETTLE_MS).toBe(90);
    });
    it('starts loading the focused game\'s art at once, so it is decoded by the time it settles', () => {
        const made: { src?: string; decoding?: string; decoded: boolean }[] = [];
        class Img { src = ''; decoding = ''; decode() { made[made.length - 1].decoded = true; return Promise.resolve(); } constructor() { made.push(this as never); (this as never as { decoded: boolean }).decoded = false; } }
        preloadHero('https://x/hero.jpg', Img as never);
        expect(made).toHaveLength(1);
        expect(made[0].src).toBe('https://x/hero.jpg');
        expect(made[0].decoding).toBe('async');
        expect(made[0].decoded).toBe(true);
        preloadHero(undefined, Img as never);
        expect(made).toHaveLength(1);
    });
});

describe('logos are looked up ahead (Michael, 2026-12-15: the logo came in after the faster art)', () => {
    it('the focused game first, then its neighbours, so a logo is usually ready when its game settles', async () => {
        const { logoAhead } = await import('../../src/library/LibraryPage');
        const games = [{ appId: 1 }, { appId: 2 }, { appId: 3 }, { appId: 4 }];
        expect(logoAhead(games, 1)).toEqual([2, 3, 1]);
        expect(logoAhead(games, 0)).toEqual([1, 2]);
        expect(logoAhead(games, 3)).toEqual([4, 3]);
        expect(logoAhead(games, 9)).toEqual([]);
    });
});
