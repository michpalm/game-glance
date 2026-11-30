import { describe, expect, it, vi } from 'vitest';
import { memoryKv } from '../../src/data/kv';
import { createSettingsStore } from '../../src/data/settings';
import { DEFAULT_SLOTS } from '../../src/logic/infoSlots';
import { SCREENSAVER_DEFAULTS } from '../../src/screensaver/options';

describe('settings', () => {
    it('defaults to enabled and persists changes', async () => {
        const kv = memoryKv();
        const store = createSettingsStore(kv);
        await store.load();
        expect(store.get()).toEqual({ enabled: true, autoPreload: true, spotlightHome: false, wishlistDeals: false, cleanPage: false, homeStatusBar: true, homeExpandedControls: false, chromeEveryPage: false, libraryPage: false, mediaPage: true, downloadsPage: true, storagePage: true, settingsPage: true, statusAvatar: false, profileStyle: 'dot', gameLogo: false, titleSize: 'large', accentMode: 'adaptive', accentColor: '#5fd1ae', storePill: true, familyPill: true, playerCountPill: true, homeRow: 'recent', homeRowSort: 'lastPlayed', homeRowStyle: 'steam', homeGrayUninstalled: true, heroFit: 'fill', pageShading: 'bottom', feedTabs: { news: true, friends: true, recommended: true }, infoSlots: DEFAULT_SLOTS, screensaver: SCREENSAVER_DEFAULTS, achievementPins: {}, recommendedRow: 'playNext', coverShape: 'portrait', coverCorners: 'round', hltbTier: 'main', homeBack: 'menu', libraryStats: ['achievements', 'hltb', 'played', 'lastPlayed', 'disk', 'metacritic'], libraryCollections: true });
        const listener = vi.fn();
        store.subscribe(listener);
        await store.setEnabled(false);
        expect(store.get().enabled).toBe(false);
        expect(listener).toHaveBeenCalledOnce();
        const reloaded = createSettingsStore(kv);
        await reloaded.load();
        expect(reloaded.get().enabled).toBe(false);
    });
    it('falls back to defaults on corrupt data', async () => {
        const kv = memoryKv();
        await kv.set('settings', 'nonsense');
        const store = createSettingsStore(kv);
        await store.load();
        expect(store.get()).toEqual({ enabled: true, autoPreload: true, spotlightHome: false, wishlistDeals: false, cleanPage: false, homeStatusBar: true, homeExpandedControls: false, chromeEveryPage: false, libraryPage: false, mediaPage: true, downloadsPage: true, storagePage: true, settingsPage: true, statusAvatar: false, profileStyle: 'dot', gameLogo: false, titleSize: 'large', accentMode: 'adaptive', accentColor: '#5fd1ae', storePill: true, familyPill: true, playerCountPill: true, homeRow: 'recent', homeRowSort: 'lastPlayed', homeRowStyle: 'steam', homeGrayUninstalled: true, heroFit: 'fill', pageShading: 'bottom', feedTabs: { news: true, friends: true, recommended: true }, infoSlots: DEFAULT_SLOTS, screensaver: SCREENSAVER_DEFAULTS, achievementPins: {}, recommendedRow: 'playNext', coverShape: 'portrait', coverCorners: 'round', hltbTier: 'main', homeBack: 'menu', libraryStats: ['achievements', 'hltb', 'played', 'lastPlayed', 'disk', 'metacritic'], libraryCollections: true });
    });
});

describe('settings: automatic pre-load', () => {
    it('is on by default and remembers being turned off', async () => {
        const kv = memoryKv();
        const store = createSettingsStore(kv);
        await store.load();
        await store.setAutoPreload(false);
        const reloaded = createSettingsStore(kv);
        await reloaded.load();
        expect(reloaded.get()).toEqual({ enabled: true, autoPreload: false, spotlightHome: false, wishlistDeals: false, cleanPage: false, homeStatusBar: true, homeExpandedControls: false, chromeEveryPage: false, libraryPage: false, mediaPage: true, downloadsPage: true, storagePage: true, settingsPage: true, statusAvatar: false, profileStyle: 'dot', gameLogo: false, titleSize: 'large', accentMode: 'adaptive', accentColor: '#5fd1ae', storePill: true, familyPill: true, playerCountPill: true, homeRow: 'recent', homeRowSort: 'lastPlayed', homeRowStyle: 'steam', homeGrayUninstalled: true, heroFit: 'fill', pageShading: 'bottom', feedTabs: { news: true, friends: true, recommended: true }, infoSlots: DEFAULT_SLOTS, screensaver: SCREENSAVER_DEFAULTS, achievementPins: {}, recommendedRow: 'playNext', coverShape: 'portrait', coverCorners: 'round', hltbTier: 'main', homeBack: 'menu', libraryStats: ['achievements', 'hltb', 'played', 'lastPlayed', 'disk', 'metacritic'], libraryCollections: true });
    });
    it('keeps the other setting when one changes, including settings saved before this option existed', async () => {
        const kv = memoryKv();
        await kv.set('settings', { enabled: false });
        const store = createSettingsStore(kv);
        await store.load();
        expect(store.get()).toEqual({ enabled: false, autoPreload: true, spotlightHome: false, wishlistDeals: false, cleanPage: false, homeStatusBar: true, homeExpandedControls: false, chromeEveryPage: false, libraryPage: false, mediaPage: true, downloadsPage: true, storagePage: true, settingsPage: true, statusAvatar: false, profileStyle: 'dot', gameLogo: false, titleSize: 'large', accentMode: 'adaptive', accentColor: '#5fd1ae', storePill: true, familyPill: true, playerCountPill: true, homeRow: 'recent', homeRowSort: 'lastPlayed', homeRowStyle: 'steam', homeGrayUninstalled: true, heroFit: 'fill', pageShading: 'bottom', feedTabs: { news: true, friends: true, recommended: true }, infoSlots: DEFAULT_SLOTS, screensaver: SCREENSAVER_DEFAULTS, achievementPins: {}, recommendedRow: 'playNext', coverShape: 'portrait', coverCorners: 'round', hltbTier: 'main', homeBack: 'menu', libraryStats: ['achievements', 'hltb', 'played', 'lastPlayed', 'disk', 'metacritic'], libraryCollections: true });
        await store.setAutoPreload(false);
        expect(store.get()).toEqual({ enabled: false, autoPreload: false, spotlightHome: false, wishlistDeals: false, cleanPage: false, homeStatusBar: true, homeExpandedControls: false, chromeEveryPage: false, libraryPage: false, mediaPage: true, downloadsPage: true, storagePage: true, settingsPage: true, statusAvatar: false, profileStyle: 'dot', gameLogo: false, titleSize: 'large', accentMode: 'adaptive', accentColor: '#5fd1ae', storePill: true, familyPill: true, playerCountPill: true, homeRow: 'recent', homeRowSort: 'lastPlayed', homeRowStyle: 'steam', homeGrayUninstalled: true, heroFit: 'fill', pageShading: 'bottom', feedTabs: { news: true, friends: true, recommended: true }, infoSlots: DEFAULT_SLOTS, screensaver: SCREENSAVER_DEFAULTS, achievementPins: {}, recommendedRow: 'playNext', coverShape: 'portrait', coverCorners: 'round', hltbTier: 'main', homeBack: 'menu', libraryStats: ['achievements', 'hltb', 'played', 'lastPlayed', 'disk', 'metacritic'], libraryCollections: true });
    });
});

describe('settings: spotlight home', () => {
    it('spotlight home is off by default and remembers being turned on', async () => {
        const kv = memoryKv();
        const store = createSettingsStore(kv);
        await store.load();
        expect(store.get().spotlightHome).toBe(false);
        await store.setSpotlightHome(true);
        const reloaded = createSettingsStore(kv);
        await reloaded.load();
        expect(reloaded.get().spotlightHome).toBe(true);
    });
});

describe('settings: wishlist deals', () => {
    it('wishlist deals is off by default and remembers being turned on', async () => {
        const kv = memoryKv();
        const store = createSettingsStore(kv);
        await store.load();
        expect(store.get().wishlistDeals).toBe(false);
        await store.setWishlistDeals(true);
        const reloaded = createSettingsStore(kv);
        await reloaded.load();
        expect(reloaded.get().wishlistDeals).toBe(true);
    });
});

describe('settings: the removed Home switches', () => {
    it('settings saved with the old What\'s new / Clean Home switches load without them', async () => {
        const kv = memoryKv();
        await kv.set('settings', { enabled: true, autoPreload: true, spotlightHome: true, wishlistDeals: true, homeFeed: false, cleanHome: true });
        const store = createSettingsStore(kv);
        await store.load();
        expect(store.get()).toEqual({ enabled: true, autoPreload: true, spotlightHome: true, wishlistDeals: true, cleanPage: false, homeStatusBar: true, homeExpandedControls: false, chromeEveryPage: false, libraryPage: false, mediaPage: true, downloadsPage: true, storagePage: true, settingsPage: true, statusAvatar: false, profileStyle: 'dot', gameLogo: false, titleSize: 'large', accentMode: 'adaptive', accentColor: '#5fd1ae', storePill: true, familyPill: true, playerCountPill: true, homeRow: 'recent', homeRowSort: 'lastPlayed', homeRowStyle: 'steam', homeGrayUninstalled: true, heroFit: 'fill', pageShading: 'bottom', feedTabs: { news: true, friends: true, recommended: true }, infoSlots: DEFAULT_SLOTS, screensaver: SCREENSAVER_DEFAULTS, achievementPins: {}, recommendedRow: 'playNext', coverShape: 'portrait', coverCorners: 'round', hltbTier: 'main', homeBack: 'menu', libraryStats: ['achievements', 'hltb', 'played', 'lastPlayed', 'disk', 'metacritic'], libraryCollections: true });
    });
});

describe('settings: Games row', () => {
    it('shows the recent games, sorted by last played, by default and remembers a collection and its sort', async () => {
        const kv = memoryKv();
        const store = createSettingsStore(kv);
        await store.load();
        expect(store.get().homeRow).toBe('recent');
        expect(store.get().homeRowSort).toBe('lastPlayed');
        await store.setHomeRow('uc-vHNTb8+oFvas');
        await store.setHomeRowSort('name');
        const reloaded = createSettingsStore(kv);
        await reloaded.load();
        expect(reloaded.get().homeRow).toBe('uc-vHNTb8+oFvas');
        expect(reloaded.get().homeRowSort).toBe('name');
    });
    it('reads junk, and the old New to library switch, as the defaults', async () => {
        const kv = memoryKv();
        await kv.set('settings', { homeRow: 7, homeRowSort: 'bogus', homeNewGames: true });
        const store = createSettingsStore(kv);
        await store.load();
        expect(store.get().homeRow).toBe('recent');
        expect(store.get().homeRowSort).toBe('lastPlayed');
        expect('homeNewGames' in store.get()).toBe(false);
    });
    it('moves the row as Steam\'s Home does by default, and remembers Spotlight; junk reads as Steam\'s', async () => {
        const kv = memoryKv();
        const store = createSettingsStore(kv);
        await store.load();
        expect(store.get().homeRowStyle).toBe('steam');
        await store.setHomeRowStyle('spotlight');
        const reloaded = createSettingsStore(kv);
        await reloaded.load();
        expect(reloaded.get().homeRowStyle).toBe('spotlight');
        await kv.set('settings', { homeRowStyle: 'bogus' });
        await reloaded.load();
        expect(reloaded.get().homeRowStyle).toBe('steam');
    });
    it('shows Play next in the Recommended row by default, remembers the calendar; anything else reads as Play next', async () => {
        const kv = memoryKv();
        const store = createSettingsStore(kv);
        await store.load();
        expect(store.get().recommendedRow).toBe('playNext');
        await store.setRecommendedRow('calendar');
        const reloaded = createSettingsStore(kv);
        await reloaded.load();
        expect(reloaded.get().recommendedRow).toBe('calendar');
        expect(await kv.get('settings')).toMatchObject({ recommendedRow: 'calendar' });
        await kv.set('settings', { recommendedRow: 'weekly' });
        await reloaded.load();
        expect(reloaded.get().recommendedRow).toBe('playNext');
    });
    it('fills the screen with the hero art by default, and remembers Fit; anything else reads as Fill', async () => {
        const kv = memoryKv();
        const store = createSettingsStore(kv);
        await store.load();
        expect(store.get().heroFit).toBe('fill');
        await store.setHeroFit('fit');
        const reloaded = createSettingsStore(kv);
        await reloaded.load();
        expect(reloaded.get().heroFit).toBe('fit');
        expect(await kv.get('settings')).toMatchObject({ heroFit: 'fit' });
        await reloaded.setHeroFit('expanded');
        await store.load();
        expect(store.get().heroFit).toBe('expanded');
        await kv.set('settings', { heroFit: 'whole' });
        await reloaded.load();
        expect(reloaded.get().heroFit).toBe('fill');
    });
    it('loads the 4.1 look and behaviour choices, defaults when missing, and saves each change', async () => {
        const kv = memoryKv();
        await kv.set('settings', { coverShape: 'square', coverCorners: 'half', hltbTier: 'completionist', homeBack: 'rowStart' });
        const store = createSettingsStore(kv);
        await store.load();
        expect(store.get()).toMatchObject({ coverShape: 'square', coverCorners: 'half', hltbTier: 'completionist', homeBack: 'rowStart' });
        await kv.set('settings', {});
        await store.load();
        expect(store.get()).toMatchObject({ coverShape: 'portrait', coverCorners: 'round', hltbTier: 'main', homeBack: 'menu', libraryStats: ['achievements', 'hltb', 'played', 'lastPlayed', 'disk', 'metacritic'], libraryCollections: true });
        let emitted = 0;
        store.subscribe(() => { emitted++; });
        await store.setHltbTier('mainExtras');
        await store.setCoverShape('square');
        await store.setCoverCorners('square');
        await store.setHomeBack('rowStart');
        expect(emitted).toBe(4);
        expect(await kv.get('settings')).toMatchObject({ hltbTier: 'mainExtras', coverShape: 'square', coverCorners: 'square', homeBack: 'rowStart' });
    });
    it('draws the title at Large by default, and remembers Small or Medium; anything else reads as Large', async () => {
        const kv = memoryKv();
        const store = createSettingsStore(kv);
        await store.load();
        expect(store.get().titleSize).toBe('large');
        await store.setTitleSize('small');
        expect(store.get().titleSize).toBe('small');
        const reloaded = createSettingsStore(kv);
        await reloaded.load();
        expect(reloaded.get().titleSize).toBe('small');
        expect(await kv.get('settings')).toMatchObject({ titleSize: 'small' });
        await kv.set('settings', { titleSize: 'huge' });
        await reloaded.load();
        expect(reloaded.get().titleSize).toBe('large');
    });
    it('follows the art by default; remembers Custom and its colour; junk reads as Adaptive and teal', async () => {
        const kv = memoryKv();
        const store = createSettingsStore(kv);
        await store.load();
        expect(store.get()).toMatchObject({ accentMode: 'adaptive', accentColor: '#5fd1ae' });
        await store.setAccent({ accentMode: 'custom', accentColor: '#A78BFA' });
        expect(store.get()).toMatchObject({ accentMode: 'custom', accentColor: '#a78bfa' });
        await store.setAccent({ accentColor: '#f87171' });
        expect(store.get()).toMatchObject({ accentMode: 'custom', accentColor: '#f87171' });
        const reloaded = createSettingsStore(kv);
        await reloaded.load();
        expect(reloaded.get()).toMatchObject({ accentMode: 'custom', accentColor: '#f87171' });
        await kv.set('settings', { accentMode: 'neon', accentColor: 'blue' });
        await reloaded.load();
        expect(reloaded.get()).toMatchObject({ accentMode: 'adaptive', accentColor: '#5fd1ae' });
    });
    it('shades the bottom half by default, and remembers None; settings saved before it and anything else read as Bottom half', async () => {
        const kv = memoryKv();
        const store = createSettingsStore(kv);
        await store.load();
        expect(store.get().pageShading).toBe('bottom');
        await store.setPageShading('none');
        expect(store.get().pageShading).toBe('none');
        const reloaded = createSettingsStore(kv);
        await reloaded.load();
        expect(reloaded.get().pageShading).toBe('none');
        expect(await kv.get('settings')).toMatchObject({ pageShading: 'none' });
        await kv.set('settings', { heroFit: 'fit' });
        await reloaded.load();
        expect(reloaded.get().pageShading).toBe('bottom');
        await kv.set('settings', { pageShading: 'full' });
        await reloaded.load();
        expect(reloaded.get().pageShading).toBe('bottom');
    });
    it('keeps an unknown stored hero fit when another setting changes (a newer version may add one)', async () => {
        const kv = memoryKv();
        await kv.set('settings', { heroFit: 'whole' });
        const store = createSettingsStore(kv);
        await store.load();
        await store.setCleanPage(true);
        expect(await kv.get('settings')).toMatchObject({ heroFit: 'whole', cleanPage: true });
    });
});

describe('settings: Clean game page', () => {
    it('is off by default and remembers being turned on', async () => {
        const kv = memoryKv();
        const store = createSettingsStore(kv);
        await store.load();
        expect(store.get().cleanPage).toBe(false);
        await store.setCleanPage(true);
        const reloaded = createSettingsStore(kv);
        await reloaded.load();
        expect(reloaded.get().cleanPage).toBe(true);
    });
});

describe('settings: Spotlight Home status bar', () => {
    it('is on by default and remembers being turned off', async () => {
        const kv = memoryKv();
        const store = createSettingsStore(kv);
        await store.load();
        expect(store.get().homeStatusBar).toBe(true);
        await store.setHomeStatusBar(false);
        const reloaded = createSettingsStore(kv);
        await reloaded.load();
        expect(reloaded.get().homeStatusBar).toBe(false);
    });
});

describe('settings: game logo instead of the title', () => {
    it('is off by default and remembers being turned on', async () => {
        const kv = memoryKv();
        const store = createSettingsStore(kv);
        await store.load();
        expect(store.get().gameLogo).toBe(false);
        await store.setGameLogo(true);
        const reloaded = createSettingsStore(kv);
        await reloaded.load();
        expect(reloaded.get().gameLogo).toBe(true);
    });
});

describe('settings: the store and Family Sharing pills', () => {
    it('the player count pill is on by default and remembers being turned off', async () => {
        const kv = memoryKv();
        const store = createSettingsStore(kv);
        await store.load();
        expect(store.get().playerCountPill).toBe(true);
        await store.setPlayerCountPill(false);
        expect(store.get().playerCountPill).toBe(false);
        const reloaded = createSettingsStore(kv);
        await reloaded.load();
        expect(reloaded.get().playerCountPill).toBe(false);
        expect(reloaded.get().familyPill).toBe(true);
    });
    it('are on by default, and each remembers being turned off on its own', async () => {
        const kv = memoryKv();
        const store = createSettingsStore(kv);
        await store.load();
        expect([store.get().storePill, store.get().familyPill]).toEqual([true, true]);
        await store.setStorePill(false);
        const reloaded = createSettingsStore(kv);
        await reloaded.load();
        expect([reloaded.get().storePill, reloaded.get().familyPill]).toEqual([false, true]);
        await reloaded.setFamilyPill(false);
        await reloaded.setStorePill(true);
        const again = createSettingsStore(kv);
        await again.load();
        expect([again.get().storePill, again.get().familyPill]).toEqual([true, false]);
    });
});

describe('statusAvatar (#9: your avatar in the status bar instead of the dot)', () => {
    it('preserves the picture appearance for legacy settings', async () => {
        const kv = memoryKv();
        await kv.set('settings', { statusAvatar: true });
        const store = createSettingsStore(kv);
        await store.load();
        expect(store.get().profileStyle).toBe('square');
    });
    it('is off by default and remembers its setting', async () => {
        const kv = memoryKv();
        const store = createSettingsStore(kv);
        await store.load();
        expect(store.get().statusAvatar).toBe(false);
        await store.setProfileStyle('circle');
        const reloaded = createSettingsStore(kv);
        await reloaded.load();
        expect(reloaded.get()).toMatchObject({ statusAvatar: true, profileStyle: 'circle' });
    });
});

describe('screensaver settings', () => {
    it('persists a change and leaves the other options alone', async () => {
        const kv = memoryKv();
        const store = createSettingsStore(kv);
        await store.load();
        await store.setScreensaver({ logo: false });
        expect(store.get().screensaver).toEqual({ enabled: true, logo: false, statusBar: true, stats: true });
        const reloaded = createSettingsStore(kv);
        await reloaded.load();
        expect(reloaded.get().screensaver).toEqual({ enabled: true, logo: false, statusBar: true, stats: true });
    });
});

describe('settings survive a return to an older version', () => {
    it('preserves future fields and unsupported values while changing a known setting', async () => {
        const kv = memoryKv();
        await kv.set('settings', { homeRowStyle: 'future-style', future: { mode: 2 }, screensaver: { logo: 'future-mode', future: 7 } });
        const store = createSettingsStore(kv);
        await store.load();
        expect(store.get().homeRowStyle).toBe('steam');
        expect(store.get().screensaver.logo).toBe(true);
        await store.setEnabled(false);
        await store.setScreensaver({ stats: false });
        expect(await kv.get('settings')).toMatchObject({ enabled: false, homeRowStyle: 'future-style', future: { mode: 2 }, screensaver: { logo: 'future-mode', future: 7, stats: false } });
        const reloaded = createSettingsStore(kv);
        await reloaded.load();
        expect(reloaded.get().enabled).toBe(false);
        await reloaded.setHomeRowStyle('steam');
        expect(await kv.get('settings')).toMatchObject({ homeRowStyle: 'steam', future: { mode: 2 }, screensaver: { future: 7 } });
    });
    it('recovers from non-object payloads without storing array indices', async () => {
        for (const raw of [null, 42, 'bad', [1, 2]]) {
            const kv = memoryKv();
            await kv.set('settings', raw);
            const store = createSettingsStore(kv);
            await store.load();
            await store.setEnabled(false);
            expect(await kv.get('settings')).toMatchObject({ enabled: false });
            expect(await kv.get('settings')).not.toHaveProperty('0');
        }
    });
});

describe('Minimal setting', () => {
    it('remembers Minimal across reloads while leaving the default Steam', async () => {
        const kv = memoryKv();
        const store = createSettingsStore(kv);
        await store.load();
        expect(store.get().homeRowStyle).toBe('steam');
        await store.setHomeRowStyle('minimal' as Parameters<typeof store.setHomeRowStyle>[0]);
        const other = createSettingsStore(kv);
        await other.load();
        expect(other.get().homeRowStyle).toBe('minimal');
    });
});

describe('settings: feed tabs', () => {
    it('shows every tab by default and remembers one turned off', async () => {
        const kv = memoryKv();
        const store = createSettingsStore(kv);
        await store.load();
        expect(store.get().feedTabs).toEqual({ news: true, friends: true, recommended: true });
        await store.setFeedTab('friends', false);
        expect(store.get().feedTabs).toEqual({ news: true, friends: false, recommended: true });
        const reloaded = createSettingsStore(kv);
        await reloaded.load();
        expect(reloaded.get().feedTabs).toEqual({ news: true, friends: false, recommended: true });
    });
    it('reads a partly stored value field by field', async () => {
        const kv = memoryKv();
        await kv.set('settings', { feedTabs: { news: false } });
        const store = createSettingsStore(kv);
        await store.load();
        expect(store.get().feedTabs).toEqual({ news: false, friends: true, recommended: true });
    });
    it('keeps a newer version\'s unknown tab when a tab changes', async () => {
        const kv = memoryKv();
        await kv.set('settings', { feedTabs: { news: true, friends: true, recommended: true, later: false } });
        const store = createSettingsStore(kv);
        await store.load();
        await store.setFeedTab('friends', false);
        expect(await kv.get('settings')).toMatchObject({ feedTabs: { news: true, friends: false, recommended: true, later: false } });
    });
    it('keeps stored keys it does not know when a tab changes', async () => {
        const kv = memoryKv();
        await kv.set('settings', { futureKey: 1 });
        const store = createSettingsStore(kv);
        await store.load();
        await store.setFeedTab('news', false);
        expect(await kv.get('settings')).toMatchObject({ futureKey: 1, feedTabs: { news: false, friends: true, recommended: true } });
    });
});

describe('settings: gray out uninstalled games', () => {
    it('preserves the existing look for old settings and persists turning it off', async () => {
        const kv = memoryKv();
        await kv.set('settings', { spotlightHome: true, futurePreference: 'keep' });
        const store = createSettingsStore(kv);
        await store.load();
        expect(store.get().homeGrayUninstalled).toBe(true);
        const listener = vi.fn(); store.subscribe(listener);
        await store.setHomeGrayUninstalled(false);
        expect(listener).toHaveBeenCalledOnce();
        const reloaded = createSettingsStore(kv); await reloaded.load();
        expect(reloaded.get().homeGrayUninstalled).toBe(false);
        expect(await kv.get('settings')).toMatchObject({ futurePreference: 'keep', homeGrayUninstalled: false });
        await reloaded.setHomeGrayUninstalled(true);
        const again = createSettingsStore(kv); await again.load();
        expect(again.get().homeGrayUninstalled).toBe(true);
    });
    it('uses the existing enabled treatment for an invalid stored value', async () => {
        const kv = memoryKv(); await kv.set('settings', { homeGrayUninstalled: 'no' });
        const store = createSettingsStore(kv); await store.load();
        expect(store.get().homeGrayUninstalled).toBe(true);
    });
});

describe('expanded Home controls opt-in',()=>{
 it('keeps old status users opted out, persists explicit opt-in and retains future values',async()=>{
  const kv=memoryKv();await kv.set('settings',{homeStatusBar:true,future:'retained'});const store=createSettingsStore(kv);await store.load();expect(store.get().homeExpandedControls).toBe(false);
  await store.setHomeExpandedControls(true);await store.setHomeStatusBar(false);const next=createSettingsStore(kv);await next.load();expect(next.get().homeExpandedControls).toBe(true);expect(next.get().homeStatusBar).toBe(false);expect((await kv.get('settings') as any).future).toBe('retained');
 });
 it.each([undefined,'true',1,null])('ignores malformed opt-in %s',async value=>{const kv=memoryKv();await kv.set('settings',{homeExpandedControls:value});const store=createSettingsStore(kv);await store.load();expect(store.get().homeExpandedControls).toBe(false);});
});

describe('On every page opt-in', () => {
    it('defaults to off, saves, and retains other values', async () => {
        const kv = memoryKv();
        await kv.set('settings', { future: 'retained' });
        const store = createSettingsStore(kv);
        await store.load();
        expect(store.get().chromeEveryPage).toBe(false);
        await store.setChromeEveryPage(true);
        expect(store.get().chromeEveryPage).toBe(true);
        expect(await kv.get('settings')).toMatchObject({ chromeEveryPage: true, future: 'retained' });
        const next = createSettingsStore(kv);
        await next.load();
        expect(next.get().chromeEveryPage).toBe(true);
    });
    it.each([undefined, 'true', 1, null])('ignores malformed value %s', async (value) => {
        const kv = memoryKv();
        await kv.set('settings', { chromeEveryPage: value });
        const store = createSettingsStore(kv);
        await store.load();
        expect(store.get().chromeEveryPage).toBe(false);
    });
});

describe('settings: game info slots', () => {
    it('defaults to the default slots and a change is remembered', async () => {
        const kv = memoryKv();
        const store = createSettingsStore(kv);
        await store.load();
        expect(store.get().infoSlots).toEqual(DEFAULT_SLOTS);
        await store.setInfoSlot(2, 'protondb');
        const reloaded = createSettingsStore(kv);
        await reloaded.load();
        expect(reloaded.get().infoSlots).toEqual({ stats: ['played', 'achievements', 'protondb'], featured: 'hltb' });
    });
    it('swaps with the slot that holds the stat', async () => {
        const store = createSettingsStore(memoryKv());
        await store.load();
        await store.setInfoSlot(0, 'hltb');
        expect(store.get().infoSlots).toEqual({ stats: ['hltb', 'achievements', null], featured: 'played' });
    });
    it("keeps a newer version's keys when a slot changes", async () => {
        const kv = memoryKv();
        await kv.set('settings', { infoSlots: { stats: ['played', 'size', 'achievements'], featured: 'hltb', later: 1 } });
        const store = createSettingsStore(kv);
        await store.load();
        await store.setInfoSlot(1, 'protondb');
        expect(await kv.get('settings')).toMatchObject({ infoSlots: { stats: ['played', 'protondb', 'achievements'], featured: 'hltb', later: 1 } });
    });
});

describe('settings: pinned achievements (2026-11-18)', () => {
    it('saves a set\'s pins and reads them back after a restart; an empty list removes the set', async () => {
        const kv = memoryKv();
        const store = createSettingsStore(kv);
        await store.load();
        await store.setAchievementPins('7:0', [3, 2]);
        await store.setAchievementPins('7:2', [10]);
        const again = createSettingsStore(kv);
        await again.load();
        expect(again.get().achievementPins).toEqual({ '7:0': [3, 2], '7:2': [10] });
        await again.setAchievementPins('7:0', []);
        expect(again.get().achievementPins).toEqual({ '7:2': [10] });
        expect(again.get().enabled).toBe(true);
    });
    it('reads only well-formed pins (an older build\'s file, or a broken value, gives none)', async () => {
        const kv = memoryKv();
        await kv.set('settings', { achievementPins: { '7:0': [3, 'x', 2.5, 4, 5], '8:0': 'no', '9:1': [] } });
        const store = createSettingsStore(kv);
        await store.load();
        expect(store.get().achievementPins).toEqual({ '7:0': [4, 5] }); // the newest two, as togglePin keeps
        await kv.set('settings', { achievementPins: [1] });
        await store.load();
        expect(store.get().achievementPins).toEqual({});
    });
    it('turns the Library page on and off again (off by default; locked off in rc.4)', async () => {
        const kv = memoryKv();
        await kv.set('settings', { libraryPage: true, future: 'retained' });
        const store = createSettingsStore(kv);
        await store.load();
        expect(store.get().libraryPage).toBe(true);
        await store.setLibraryPage(false);
        expect(store.get().libraryPage).toBe(false);
        expect(await kv.get('settings')).toMatchObject({ libraryPage: false, future: 'retained' });
        await store.setLibraryPage(true);
        expect(store.get().libraryPage).toBe(true);
    });
    it('a Media "off" saved before rc.5 (when the switch did nothing) is ignored; one chosen now is kept', async () => {
        const kv = memoryKv();
        await kv.set('settings', { mediaPage: false, future: 'retained' });
        const store = createSettingsStore(kv);
        await store.load();
        expect(store.get().mediaPage).toBe(true);
        await store.setMediaPage(false);
        expect(store.get().mediaPage).toBe(false);
        expect(await kv.get('settings')).toMatchObject({ mediaPage: false, mediaPageChosen: true, future: 'retained' });
        const again = createSettingsStore(kv);
        await again.load();
        expect(again.get().mediaPage).toBe(false);
    });
    it('keeps the Settings page setting, on by default', async () => {
        const kv = memoryKv();
        await kv.set('settings', { future: 'retained' });
        const store = createSettingsStore(kv);
        await store.load();
        expect(store.get().settingsPage).toBe(true);
        await store.setSettingsPage(false);
        expect(await kv.get('settings')).toMatchObject({ settingsPage: false, future: 'retained' });
        const next = createSettingsStore(kv);
        await next.load();
        expect(next.get().settingsPage).toBe(false);
    });
    it('remembers the Library page\'s stats (up to six, fixed order) and its collections switch (Michael, 2026-11-27)', async () => {
        const kv = memoryKv();
        const store = createSettingsStore(kv);
        await store.load();
        await store.setLibraryStats(['protondb', 'played', 'nope' as never]);
        await store.setLibraryCollections(false);
        expect(store.get().libraryStats).toEqual(['played', 'protondb']);
        expect(await kv.get('settings')).toMatchObject({ libraryStats: ['played', 'protondb'], libraryCollections: false });
        const reloaded = createSettingsStore(kv);
        await reloaded.load();
        expect([reloaded.get().libraryStats, reloaded.get().libraryCollections]).toEqual([['played', 'protondb'], false]);
    });
});


describe('the page switches (Michael, 2026-11-29: users choose which parts of Steam Game Glance replaces)', () => {
    it('Media, Downloads and Storage are on by default and can be turned off and on again', async () => {
        const kv = memoryKv();
        const store = createSettingsStore(kv);
        await store.load();
        expect([store.get().mediaPage, store.get().downloadsPage, store.get().storagePage]).toEqual([true, true, true]);
        await store.setMediaPage(false); await store.setDownloadsPage(false); await store.setStoragePage(false);
        expect(await kv.get('settings')).toMatchObject({ mediaPage: false, downloadsPage: false, storagePage: false });
        const again = createSettingsStore(kv);
        await again.load();
        expect([again.get().mediaPage, again.get().downloadsPage, again.get().storagePage]).toEqual([false, false, false]);
    });
});
