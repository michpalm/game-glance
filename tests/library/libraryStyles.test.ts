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
