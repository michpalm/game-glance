import { describe, expect, it } from 'vitest';
import { libraryStyles } from '../../src/library/libraryStyles';

describe('libraryStyles', () => {
    it('scopes every rule under .gg-library', () => {
        for (const rule of libraryStyles.split('}').map(r => r.trim()).filter(Boolean)) {
            const sel = rule.split('{')[0].trim();
            if (sel.startsWith('@') || sel === '' || /^(from|to|\d+%)$/.test(sel)) continue; // keyframe stops
            for (const part of sel.split(/,(?![^(]*\))/)) expect(part.trim().startsWith('.gg-library')).toBe(true);
        }
    });
    it('draws the mock-up\'s hero and covers', () => {
        expect(libraryStyles).toMatch(/\.gg-library-hero-img\{[^}]*object-position:center 25%/);
        // (Sized by the grid since 2026-11-27: 120 × 180 is the fallback; see "Library covers follow the grid size".)
        expect(libraryStyles).toMatch(/gg-library-cover\.DialogButton\{[^}]*width:calc\(var\(--gg-cover-w,120\)[^}]*height:calc\(var\(--gg-cover-h,180\)/);
    });
});

describe('Metacritic on the Library glance: styles', () => {
    it('colours the square by band and keeps the /100 quiet', async () => {
        const { libraryStyles } = await import('../../src/library/libraryStyles');
        expect(libraryStyles).toContain('.gg-library-tone[data-tone="mc-good"] .gg-library-mark{color:#66cc33}');
        expect(libraryStyles).toContain('.gg-library-tone[data-tone="mc-bad"] .gg-library-mark{color:#ff4b3e}');
        expect(libraryStyles).toMatch(/\.gg-library-of\{[^}]*opacity:\.55/);
    });
});

describe('Library covers follow the grid size', () => {
    it('take their width and height from the grid\'s variables (120 × 180 when unset)', async () => {
        const { libraryStyles } = await import('../../src/library/libraryStyles');
        expect(libraryStyles).toMatch(/gg-library-cover\.DialogButton\{[^}]*width:calc\(var\(--gg-cover-w,120\) \* var\(--gg-d,1px\)\);height:calc\(var\(--gg-cover-h,180\) \* var\(--gg-d,1px\)\)/);
    });
});

describe('Library round 3 styles', () => {
    it('spaces covers and rows by the grid\'s gap', async () => {
        const { libraryStyles } = await import('../../src/library/libraryStyles');
        expect(libraryStyles).toContain('.gg-library-row{display:flex;gap:calc(var(--gg-cover-gap,14) * var(--gg-d,1px));margin-bottom:calc(var(--gg-cover-gap,14) * var(--gg-d,1px))}');
    });
    it('sets the logo bottom-left and the stats in one row bottom-right, both just above the tabs', async () => {
        const { libraryStyles } = await import('../../src/library/libraryStyles');
        expect(libraryStyles).toMatch(/\.gg-library-glance\{[^}]*top:calc\(var\(--gg-d,1px\) \* 136\);[^}]*width:calc\(var\(--gg-d,1px\) \* 1728\);[^}]*height:calc\(var\(--gg-d,1px\) \* 392\);[^}]*display:grid;/);
        expect(libraryStyles).toMatch(/\.gg-library-groups\{[^}]*grid-area:stats;[^}]*justify-self:end;[^}]*align-self:end;/);
        expect(libraryStyles).toMatch(/\.gg-library-progress\{[^}]*display:flex;[^}]*flex-direction:row;/);
        expect(libraryStyles).toMatch(/\.gg-library-facts\{[^}]*display:flex;/);
        expect(libraryStyles).toMatch(/\.gg-library-line-head\{[^}]*flex-direction:column;/);
    });
});

describe('a whole square cover', () => {
    it('fits inside the card over a blurred, filled copy of itself', async () => {
        const { libraryStyles } = await import('../../src/library/libraryStyles');
        expect(libraryStyles).toMatch(/\.gg-library button\.gg-library-cover\.DialogButton img\.gg-library-cover-whole\{[^}]*object-fit:contain/);
        expect(libraryStyles).toMatch(/\.gg-library button\.gg-library-cover\.DialogButton img\.gg-library-cover-blur\{[^}]*filter:blur/);
    });
});


describe('wide logos give way to the stats (Michael, 2026-11-29, option A)', () => {
    it('the stats column keeps its full width; the logo column takes what is left and the logo shrinks inside it', () => {
        expect(libraryStyles).toMatch(/\.gg-library-glance\{[^}]*grid-template-columns:minmax\(0,1fr\) auto/);
        expect(libraryStyles).toMatch(/\.gg-library-logo-slot\{[^}]*min-width:0/);
        expect(libraryStyles).toMatch(/\.gg-library-logo\{[^}]*max-width:100%!important/); // over logoStyle's inline max-width:none
    });
});

describe('library focus (Michael, 2026-12-15, option B on the PS5 TV)', () => {
    const d = (n: number) => `calc(var(--gg-d,1px) * ${n})`;
    it('a selected cover glows: a firm white edge and a soft halo on the cover, no ring outside it', () => {
        const focused = /\.gg-library button\.gg-library-cover\.DialogButton:is\(\.gpfocus,:focus-visible,:focus\)\{([^}]*)\}/.exec(libraryStyles)?.[1] ?? '';
        expect(focused).toContain('outline:none');
        // B, toned down, then partly back ("a little bit more glow back", with the 25% dim), the same day.
        expect(focused).toContain(`box-shadow:0 0 0 ${d(2)} rgba(255,255,255,.85),0 0 ${d(16)} ${d(3)} rgba(255,255,255,.26),0 0 ${d(40)} ${d(6)} rgba(255,255,255,.08)`);
        expect(focused).toContain('transform:none');
    });
    it('a selected column tile gets the white edge inside it', () => {
        const focused = /\.gg-library button\.gg-library-col\.DialogButton:is\(\.gpfocus,:focus-visible,:focus\)\{([^}]*)\}/.exec(libraryStyles)?.[1] ?? '';
        expect(focused).toContain(`outline-offset:${d(-2)}`);
    });
});

describe('library grid room for the glow (Michael, 2026-12-15: the glow was cut square at the grid edges)', () => {
    const d = (n: number) => `calc(var(--gg-d,1px) * ${n})`;
    const clip = /\.gg-library-gridclip\{([^}]*)\}/.exec(libraryStyles)?.[1] ?? '';
    const grid = /\.gg-library-grid\{([^}]*)\}/.exec(libraryStyles)?.[1] ?? '';
    it('the grid reaches 56 units further out on every side and pads it back, so covers stay put and their glow is not cut', () => {
        expect(clip).toContain(`left:calc(${d(90)} - ${d(56)})`);
        expect(clip).toContain(`right:calc(${d(90)} - ${d(56)})`);
        expect(clip).toContain(`top:calc(${d(604)} - ${d(56)})`);
        expect(grid).toContain('inset:0');
        expect(grid).toContain(`padding:calc(6px + ${d(56)}) calc(6px + ${d(56)}) ${d(120)}`);
    });
    it('a wrapper (not the scroller: Chromium ignored a mask on it, PS5) fades the top over that room, and touches pass through it', () => {
        expect(clip).toContain(`mask-image:linear-gradient(to bottom,transparent 0,#000 ${d(56)})`);
        expect(clip).toContain('pointer-events:none');
        expect(grid).not.toContain('mask-image');
        expect(libraryStyles).toMatch(/\.gg-library-grid>\*\{[^}]*pointer-events:auto/);
    });
});

describe('library focus dims the other covers (Michael, 2026-12-15: "dim the rest of the games just a little, maybe 15%")', () => {
    it('while a cover is selected, every other cover gets a 15% shade on top; none without a selected cover', () => {
        expect(libraryStyles).toContain('.gg-library button.gg-library-cover.DialogButton::after{content:"";position:absolute;inset:0;background:#000;opacity:0;pointer-events:none;transition:opacity 150ms ease}');
        expect(libraryStyles).toContain('.gg-library-grid:has(.gg-library-cover.gpfocus) .gg-library button.gg-library-cover.DialogButton:not(.gpfocus)::after'.replace('.gg-library-grid:has', '.gg-library .gg-library-grid:has').replace(' .gg-library button', ' button'));
        expect(libraryStyles).toMatch(/:not\(\.gpfocus\)::after\{opacity:\.35\}/); // 15% was "almost too soft", 25% still a little light
    });
});

describe('library art swap speed (Michael, 2026-12-15: "improve the speed at which the background and the artwork changes")', () => {
    it("the new art crossfades over the last one as fast as Home's (260 ms)", () => {
        expect(libraryStyles).toMatch(/\.gg-library-hero-layer\{[^}]*animation:gg-library-xfade 260ms ease both/);
        expect(libraryStyles).toContain('@keyframes gg-library-xfade{from{opacity:0}to{opacity:1}}');
        expect(libraryStyles).toContain('.gg-library-backdrops{position:absolute;inset:0;opacity:.7}');
    });
});
