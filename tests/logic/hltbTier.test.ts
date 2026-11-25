import { describe, expect, it } from 'vitest';
import { featuredHltb, HLTB_TIER_LABEL } from '../../src/logic/hltbTier';

describe('featuredHltb', () => {
    const all = { main: 30, mainExtras: 52, completionist: 86 };
    it('shows the chosen time', () => {
        expect(featuredHltb(all, 'completionist')).toEqual({ tier: 'completionist', hours: 86 });
        expect(featuredHltb(all, 'mainExtras')).toEqual({ tier: 'mainExtras', hours: 52 });
        expect(featuredHltb(all, 'main')).toEqual({ tier: 'main', hours: 30 });
    });
    it('falls back in Main, Main + Extras, 100% order when the game lacks the chosen time (RF3)', () => {
        expect(featuredHltb({ main: 30, mainExtras: 52, completionist: null }, 'completionist')).toEqual({ tier: 'main', hours: 30 });
        expect(featuredHltb({ main: null, mainExtras: 12, completionist: null }, 'main')).toEqual({ tier: 'mainExtras', hours: 12 });
        expect(featuredHltb({ main: 0, mainExtras: null, completionist: 40 }, 'main')).toEqual({ tier: 'completionist', hours: 40 });
    });
    it('gives null without any time', () => {
        expect(featuredHltb({ main: null, mainExtras: null, completionist: null }, 'main')).toBeNull();
        expect(featuredHltb(null, 'main')).toBeNull();
    });
    it('labels each tier', () => {
        expect(HLTB_TIER_LABEL).toEqual({ main: 'HLTB main', mainExtras: 'HLTB + Extras', completionist: 'HLTB 100%' });
    });
});
