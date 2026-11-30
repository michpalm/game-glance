import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
vi.mock('@decky/ui', () => ({ DialogButton: 'button', Focusable: 'div', Navigation: {}, showContextMenu: () => {}, Menu: 'div', MenuItem: 'div' }));
vi.mock('../../src/home/navSound', () => ({ playNavSound: vi.fn() }));
import { homeCanvas } from '../../src/home/scale';
import { LIBRARY_LOGO_SCALE, LibraryLogo, libraryLogoScale } from '../../src/library/LibraryPage';
import { libraryStyles } from '../../src/library/libraryStyles';

// Michael, 2026-11-27 (PS5): the Library's title at Home's and the game page's size, following the Title size setting.
describe('libraryLogoScale', () => {
    it('is Home\'s logo size in the Library\'s 1920-wide units, times the Title size', () => {
        for (const [w, h] of [[1500, 844], [1280, 800]]) {
            expect(libraryLogoScale(w, h, 1)).toBeCloseTo(homeCanvas(w, h).scale / (w / 1920), 6);
            expect(libraryLogoScale(w, h, 0.7)).toBeCloseTo(0.7 * libraryLogoScale(w, h, 1), 6);
        }
    });
    it('keeps the old size when the window is not known', () => {
        expect(libraryLogoScale(0, 0, 1)).toBe(LIBRARY_LOGO_SCALE);
    });
});

describe('the Library title', () => {
    it('sizes its slot (and a name without a logo) by the scale it is given', () => {
        const html = renderToStaticMarkup(createElement(LibraryLogo, { appId: 0, name: 'Seven', scale: 1.25 }));
        expect(html).toContain('height:calc(var(--gg-d,1px) * 225)'); // Home's 180-unit logo box
    });
    it('puts the collection pills under the title, the stats still at the right', () => {
        expect(libraryStyles).toContain("grid-template-areas:'. stats' 'logo stats' 'pills stats'");
        expect(libraryStyles).toMatch(/\.gg-library-pills\{grid-area:pills;[^}]*margin-top:calc\(var\(--gg-d,1px\) \* 28\)/);
        // A pill's height (7 + 16-unit line + 7 + border): the row keeps it when the game is in no collection (Michael, PS5).
        expect(libraryStyles).toMatch(/\.gg-library-pills\{[^}]*min-height:calc\(var\(--gg-d,1px\) \* 38\)/);
    });
});
