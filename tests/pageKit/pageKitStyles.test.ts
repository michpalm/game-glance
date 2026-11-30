import { describe, expect, it } from 'vitest';
import { pageKitStyles, pkButton } from '../../src/pageKit/pageKitStyles';

describe('pageKitStyles', () => {
    it('scopes every rule under .gg-pk', () => {
        for (const rule of pageKitStyles.split('}').map(r => r.trim()).filter(Boolean)) {
            const sel = rule.split('{')[0].trim();
            if (sel.startsWith('@') || sel === '') continue;
            for (const part of sel.split(/,(?![^(]*\))/)) expect(part.trim().startsWith('.gg-pk')).toBe(true);
        }
    });
    it('gives kit buttons Steam-beating weight', () => {
        expect(pkButton('tab')).toBe('.gg-pk button.gg-pk-tab.DialogButton');
        expect(pageKitStyles).toContain(pkButton('tab'));
    });
    it('uses the page units', () => expect(pageKitStyles).toContain('--gg-d:calc(100vw / 1920)'));
});

describe('the tabs\' ends (Michael, PS5 2026-11-27: the last label ran into R1)', () => {
    it('leave as much room before R1 as after L1, and fade the cut labels out', async () => {
        const { pageKitStyles } = await import('../../src/pageKit/pageKitStyles');
        expect(pageKitStyles).toMatch(/\.gg-pk-tabs\{[^}]*gap:calc\(var\(--gg-d,1px\) \* 18\)/);
        expect(pageKitStyles).toMatch(/\.gg-pk-tabs-list\[data-more-right\]\{[^}]*mask-image:linear-gradient\(to right,#000 calc\(100% - calc\(var\(--gg-d,1px\) \* 64\)\),transparent\)/);
        expect(pageKitStyles).toMatch(/\.gg-pk-tabs-list\[data-more-left\]\[data-more-right\]\{[^}]*mask-image:linear-gradient\(to right,transparent,#000 calc\(var\(--gg-d,1px\) \* 64\)/);
    });
});

