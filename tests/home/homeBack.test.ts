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
    it('leaves B to Steam in Open menu mode; goes to the first game, then does nothing, in the other', async () => {
        const { rowBackAction } = await import('../../src/home/homeBack');
        expect(rowBackAction('menu', 3)).toBe('steam');
        expect(rowBackAction('menu', 0)).toBe('steam');
        expect(rowBackAction('rowStart', 3)).toBe('first');
        expect(rowBackAction('rowStart', 0)).toBe('none');
    });
    it("the row's cancel handler: none for Steam, select the first game, or just swallow it", async () => {
        const { rowCancelHandler } = await import('../../src/home/homeBack');
        expect(rowCancelHandler('steam', () => {})).toBeUndefined();
        let first = 0, prevented = 0, stopped = 0;
        const event = { preventDefault: () => { prevented++; }, stopPropagation: () => { stopped++; } };
        rowCancelHandler('first', () => { first++; })!(event);
        expect([first, prevented, stopped]).toEqual([1, 1, 1]);
        rowCancelHandler('none', () => { first++; })!(event);
        expect([first, prevented, stopped]).toEqual([1, 2, 2]);
    });
    it('keeps B elsewhere on Home going back to the row (RF5)', async () => {
        const { onBack } = await import('../../src/home/focusZones');
        expect([onBack('feed'), onBack('tabs'), onBack('actions')]).toEqual(['tabs', 'recents', 'recents']);
    });
});
