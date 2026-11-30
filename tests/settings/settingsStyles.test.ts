import { describe, expect, it } from 'vitest';
import { settingsStyles } from '../../src/settings/settingsStyles';

describe('settingsStyles', () => {
    it('scopes every rule under .gg-settings', () => {
        for (const rule of settingsStyles.replace(/\/\*[\s\S]*?\*\//g, '').split('}').map(r => r.trim()).filter(Boolean)) {
            const sel = rule.split('{')[0].trim();
            if (sel.startsWith('@') || sel === '' || /^(from|to|\d+%)$/.test(sel)) continue;
            for (const part of sel.split(/,(?![^(]*\))/)) expect(part.trim().startsWith('.gg-settings')).toBe(true);
        }
    });
    it('a focused entry and More are light with dark text', () => {
        for (const part of ['gg-settings-entry', 'gg-settings-more']) {
            expect(settingsStyles).toMatch(new RegExp(`${part}\\.DialogButton:is\\(\\.gpfocus,:focus-visible,:focus\\)\\{[^}]*background:rgba\\(255,255,255,\\.92\\)[^}]*color:#10141a`));
        }
    });
});

describe('the panel\'s own controls (A1, 2026-11-28)', () => {
    it('scroll inside the panel, group under quiet headings, and light up like the list when focused', () => {
        // One scroll, the panel's (Michael, 2026-11-29: the list inside scrolled on its own and focus jumped).
        expect(settingsStyles).not.toMatch(/\.gg-settings-edits\{[^}]*overflow-y/);
        expect(settingsStyles).toMatch(/\.gg-settings-panel\{[^}]*overflow-y:auto/);
        expect(settingsStyles).toMatch(/\.gg-settings-subhead\{[^}]*text-transform:uppercase/);
        expect(settingsStyles).toMatch(/\.gg-settings button\.gg-settings-choice\.DialogButton:is\(\.gpfocus,:focus-visible,:focus\)\{[^}]*background:rgba\(255,255,255,\.92\)/); // the list's own light focus
        expect(settingsStyles).toMatch(/\.gg-settings-arrow\[data-off\]\{[^}]*opacity:\.25/);
    });
});

describe('Steam\'s switches in the panel (Ally check 2026-11-28: they drew as big grey tiles)', () => {
    it('are plain rows like the pickers: no tile, the row\'s type, the light focus, the accent when on', () => {
        expect(settingsStyles).toMatch(/\.gg-settings-toggle \.Panel\{[^}]*background:transparent[^}]*padding:0/);
        expect(settingsStyles).toMatch(/\.gg-settings-toggle \[id\$="_Label"\]\{[^}]*font-size:calc\(var\(--gg-d,1px\) \* 22\)/);
        expect(settingsStyles).toMatch(/\.gg-settings-toggle \[role=checkbox\]\{[^}]*transform:scale\(\.72\)/); // Steam's switch, smaller
        expect(settingsStyles).toMatch(/\.gg-settings-toggle:has\(\.gpfocus\)\{[^}]*background:rgba\(255,255,255,\.92\)/);
        expect(settingsStyles).toMatch(/\.gg-settings-toggle \[role=checkbox\]\[aria-checked=true\]>:first-child\{[^}]*background:var\(--gg-accent\)/);
    });
});

describe('Steam\'s field inside a switch row (the beta has no .Panel class)', () => {
    it('loses its own padding by structure, not by class name', async () => {
        expect(settingsStyles).toMatch(/\.gg-settings-toggle>div\{[^}]*padding:0/);
    });
});

describe('the switch\'s colour (Ally check: it stayed Steam\'s blue)', () => {
    it('fills its ::before from the accent track, as the menu does', () => {
        expect(settingsStyles).toContain('.gg-settings-toggle [role=checkbox]>:first-child::before{background:inherit}');
    });
});

describe('the refresh-rate slider row', () => {
    it('sits like the other rows, its rate on the right of the label line', () => {
        expect(settingsStyles).toMatch(/\.gg-settings-slider>div\{[^}]*padding:0!important[^}]*background:transparent!important/);
        expect(settingsStyles).toContain('.gg-settings-slider .SliderTrack::before{background:var(--gg-accent)');
        expect(settingsStyles).toMatch(/\.gg-settings-slider-label\{[^}]*justify-content:space-between/);
        expect(settingsStyles).toMatch(/\.gg-settings-slider:has\(\.gpfocus\)\{[^}]*background:rgba\(255,255,255,\.92\)/);
    });
});


describe('an off switch on the focused (white) row stays visible (Michael, 2026-11-29)', () => {
    it('its track turns dark and its knob gets a shadow while the row is focused', () => {
        expect(settingsStyles).toMatch(/\.gg-settings-toggle:has\(\.gpfocus\) \[role=checkbox\]:not\(\[aria-checked=true\]\)>:first-child\{[^}]*background:rgba\(16,20,26,\.3\)/);
        expect(settingsStyles).toMatch(/\.gg-settings-toggle:has\(\.gpfocus\) \[role=checkbox\]>:nth-child\(2\)\{[^}]*box-shadow/);
    });
});
