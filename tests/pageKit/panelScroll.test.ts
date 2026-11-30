import { describe, expect, it, vi } from 'vitest';

describe('panelScrollRef: the menu\'s page scroll on a page panel (2026-11-29)', () => {
    it('installs the menu\'s page scroll with Steam\'s focusables and hands back its stop', async () => {
        const stop = vi.fn();
        vi.doMock('../../src/menu/socialScroll', () => ({ installPageScroll: vi.fn(() => stop), QUICK_FOCUSABLES: 'button, .Focusable' }));
        const { panelScrollRef } = await import('../../src/pageKit/panelScroll');
        const { installPageScroll } = await import('../../src/menu/socialScroll');
        const panel = {} as HTMLElement;
        expect(panelScrollRef(panel)).toBe(stop);
        expect(installPageScroll).toHaveBeenCalledWith(panel, 'button, .Focusable');
        expect(panelScrollRef(null)).toBeUndefined();
    });
});

describe('Up on a panel\'s first row stays in the panel (Michael, 2026-11-29: only Back leaves)', () => {
    it('is held on the first row (or the Steam group holding it), and not on others', async () => {
        const { parseHTML } = await import('linkedom');
        const { document } = parseHTML(`<div class="gg-settings-panel Focusable"><h2>Display</h2>
            <div class="Focusable" id="group"><div class="Focusable" id="knob"></div></div><div class="Focusable" id="tearing"></div></div>`);
        const { holdsAtFirstRow } = await import('../../src/pageKit/panelScroll');
        const panel = document.querySelector('.gg-settings-panel') as unknown as HTMLElement;
        expect(holdsAtFirstRow(panel, document.getElementById('knob') as unknown as Element)).toBe(true);
        expect(holdsAtFirstRow(panel, document.getElementById('group') as unknown as Element)).toBe(true);
        expect(holdsAtFirstRow(panel, document.getElementById('tearing') as unknown as Element)).toBe(false);
        expect(holdsAtFirstRow(null, null)).toBe(false);
    });
});
