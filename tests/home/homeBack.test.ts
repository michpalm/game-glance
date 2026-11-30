import { describe, expect, it } from 'vitest';
import { HOME_BACKS, homeBackOf } from '../../src/home/homeBack';

describe('homeBack', () => {
    it('reads the B choice; anything else opens the menu', () => {
        expect(homeBackOf('rowStart')).toBe('rowStart');
        expect(homeBackOf('menu')).toBe('menu');
        for (const v of [undefined, '', 'RowStart', 3, null]) expect(homeBackOf(v)).toBe('menu');
        expect(HOME_BACKS).toEqual(['menu', 'rowStart']);
    });
});

describe('B on the games row (#93)', () => {
    it('opens the menu in Open menu mode; goes to the first game, then does nothing, in the other', async () => {
        const { rowBackAction } = await import('../../src/home/homeBack');
        expect(rowBackAction('menu', 3)).toBe('menu');
        expect(rowBackAction('menu', 0)).toBe('menu');
        expect(rowBackAction('rowStart', 3)).toBe('first');
        expect(rowBackAction('rowStart', 0)).toBe('none');
    });
    it("the row's cancel handler opens the menu (Steam's B went back to the Library), selects the first game, or swallows B", async () => {
        const { rowCancelHandler } = await import('../../src/home/homeBack');
        let first = 0, menu = 0, prevented = 0, stopped = 0;
        const event = { preventDefault: () => { prevented++; }, stopPropagation: () => { stopped++; } };
        const act = { toFirst: () => { first++; }, openMenu: () => { menu++; } };
        rowCancelHandler('menu', act)(event);
        expect([first, menu, prevented, stopped]).toEqual([0, 1, 1, 1]);
        rowCancelHandler('first', act)(event);
        expect([first, menu, prevented, stopped]).toEqual([1, 1, 2, 2]);
        rowCancelHandler('none', act)(event);
        expect([first, menu, prevented, stopped]).toEqual([1, 1, 3, 3]);
    });
    it('keeps B elsewhere on Home going back to the row (RF5)', async () => {
        const { onBack } = await import('../../src/home/focusZones');
        expect([onBack('feed'), onBack('tabs'), onBack('actions')]).toEqual(['tabs', 'recents', 'recents']);
    });
});
