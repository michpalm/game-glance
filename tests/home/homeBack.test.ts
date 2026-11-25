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
