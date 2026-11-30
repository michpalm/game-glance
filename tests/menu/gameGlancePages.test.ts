import { type ReactElement, type ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { CATEGORY_PAGES, GamePage, GeneralPage, PersonalizePage, HomePage, GameInfoPicker, HomeRowPicker, MenuPage, ScreensaverPage, StatusBarPage, VersionPicker } from '../../src/menu/components/GameGlancePages';
import type { GgActions, GgValues } from '../../src/menu/components/gameGlanceTypes';
import { DEFAULT_SLOTS } from '../../src/logic/infoSlots';
import type { Settings } from '../../src/data/settings';

vi.mock('@decky/ui', () => ({ Focusable: 'div', DialogButton: 'button', ToggleField: 'toggle-field', NavEntryPositionPreferences: {} }));
// Also walks `aside`: the Screensaver page puts its Preview button in the crumb's aside prop.
function tree(node: ReactNode): ReactElement<Record<string, any>>[] {
    if (Array.isArray(node)) return node.flatMap(tree);
    if (!node || typeof node !== 'object' || !('props' in node)) return [];
    const element = node as ReactElement<Record<string, any>>;
    return [element, ...tree(element.props.children), ...tree(element.props.aside)];
}
const settings: Settings = {
    enabled: true, autoPreload: true, spotlightHome: true, wishlistDeals: false, cleanPage: false, homeStatusBar: true,
    homeExpandedControls: false, chromeEveryPage: false, statusAvatar: false, gameLogo: false, homeRow: 'recent',
    homeRowSort: 'lastPlayed', homeRowStyle: 'steam', homeGrayUninstalled: true, heroFit: 'fill', pageShading: 'bottom', titleSize: 'large', accentMode: 'adaptive', accentColor: '#5fd1ae',
    feedTabs: { news: true, friends: true, recommended: true },
    infoSlots: DEFAULT_SLOTS,
    screensaver: { enabled: true, logo: true, statusBar: true, stats: false } as Settings['screensaver'],
    coverShape: 'portrait', coverCorners: 'round', hltbTier: 'main', homeBack: 'menu',
};
function values(change: Partial<GgValues> = {}): GgValues {
    return {
        settings, menuEnabled: true, menuReady: true, restyleSteamSettings: true, socialKeyboard: 'compact', rowChosen: 'recent', rowName: 'Recent games', collectionRow: false,
        rowChoices: [{ id: 'recent', label: 'Recent games' }, { id: 'c1', label: 'Backlog (12)' }],
        summaries: {} as GgValues['summaries'], screensaverAvailable: true,
        game: { name: 'Monster Hunter Rise', match: 'Automatic: HowLongToBeat #1', matched: true, override: false },
        fetching: { running: false, found: 0, done: 0, total: 0 },
        update: { line: 'Version 4.0.0 · up to date', available: null, checking: false, installing: false },
        versions: { showPrereleases: false, note: 'Stable versions. Decky asks before installing.', loading: false, installing: false,
            choices: [{ version: '4.0.0', label: '4.0.0 · latest stable · installed', installed: true, prerelease: false }, { version: '3.6.1', label: '3.6.1', installed: false, prerelease: false }] },
        version: '4.0.0', error: '', ...change,
    };
}
function actions() {
    const store = new Proxy({}, { get: (target: Record<string, any>, key: string) => target[key] ??= vi.fn(() => Promise.resolve()) });
    const a = { store, setRestyleSteamSettings: vi.fn(() => Promise.resolve()), setMenuEnabled: vi.fn(() => Promise.resolve()), setSocialKeyboard: vi.fn(() => Promise.resolve()), run: vi.fn(), open: vi.fn(), back: vi.fn(),
        changeMatch: vi.fn(), openHltb: vi.fn(), removeOverride: vi.fn(), preview: vi.fn(), togglePreload: vi.fn(), clearCache: vi.fn(),
        checkUpdate: vi.fn(), installUpdate: vi.fn(), setShowPrereleases: vi.fn(), refreshVersions: vi.fn(), installVersion: vi.fn() };
    return a as unknown as GgActions & { store: Record<string, ReturnType<typeof vi.fn>> };
}
const ids = (node: ReactNode) => tree(node).map(n => n.props.id).filter((id): id is string => typeof id === 'string');
const byId = (node: ReactNode, id: string) => tree(node).find(n => n.props.id === id)!;

describe('Home', () => {
    it('shows every row with Spotlight Home on, in order', () => {
        expect(ids(HomePage({ v: values(), a: actions() }))).toEqual(['gg:home:spotlightHome', 'gg:home:games', 'gg:home:rowStyle', 'gg:home:grayUninstalled', 'gg:home:homeBack', 'gg:home:news', 'gg:home:friends', 'gg:home:recommended', 'gg:home:recommendedRow', 'gg:home:wishlistDeals']);
    });
    it('adds the sort for a collection row', () => {
        expect(ids(HomePage({ v: values({ collectionRow: true }), a: actions() }))).toContain('gg:home:sort');
    });
    it('shows only the main toggle with Spotlight Home off', () => {
        expect(ids(HomePage({ v: values({ settings: { ...settings, spotlightHome: false } }), a: actions() }))).toEqual(['gg:home:spotlightHome']);
    });
    it('writes through the settings store', () => {
        const a = actions();
        const page = HomePage({ v: values(), a });
        byId(page, 'gg:home:spotlightHome').props.onChange(false);
        expect(a.store.setSpotlightHome).toHaveBeenCalledWith(false);
        expect(a.run).toHaveBeenCalledTimes(1);
        byId(page, 'gg:home:news').props.onChange(false);
        expect(a.store.setFeedTab).toHaveBeenCalledWith('news', false);
        byId(page, 'gg:home:rowStyle').props.onSelect('minimal');
        expect(a.store.setHomeRowStyle).toHaveBeenCalledWith('minimal');
    });
    it('opens the Games row picker', () => {
        const a = actions();
        byId(HomePage({ v: values(), a }), 'gg:home:games').props.onAction();
        expect(a.open).toHaveBeenCalledWith('gg:home:row');
    });
});

it('Games row picker sets the row and goes back', () => {
    const a = actions();
    const page = HomeRowPicker({ v: values(), a });
    expect(ids(page)).toEqual(['gg:home:row:recent', 'gg:home:row:c1']);
    expect(byId(page, 'gg:home:row:recent').props.selected).toBe(true);
    byId(page, 'gg:home:row:c1').props.onAction();
    expect(a.store.setHomeRow).toHaveBeenCalledWith('c1');
    expect(a.back).toHaveBeenCalledTimes(1);
});

describe('Game page', () => {
    it('picks Full or Clean', () => {
        const a = actions();
        const look = byId(GamePage({ v: values(), a }), 'gg:game-page:look');
        expect(look.props.value).toBe('full');
        look.props.onSelect('clean');
        expect(a.store.setCleanPage).toHaveBeenCalledWith(true);
    });
    it('shows the match card with its buttons', () => {
        const a = actions();
        const page = GamePage({ v: values(), a });
        expect(ids(page)).toEqual(['gg:game-page:look', 'gg:game-page:slot:0', 'gg:game-page:slot:1', 'gg:game-page:slot:2', 'gg:game-page:slot:featured', 'gg:game-page:hltbTier', 'gg:game-page:change', 'gg:game-page:open']);
        byId(page, 'gg:game-page:change').props.onAction();
        expect(a.changeMatch).toHaveBeenCalledTimes(1);
    });
    it('offers Remove override while one is set, and nothing to open without a match', () => {
        const v = values({ game: { name: 'X', match: 'Override: HowLongToBeat #5', matched: false, override: true } });
        expect(ids(GamePage({ v, a: actions() }))).toEqual(['gg:game-page:look', 'gg:game-page:slot:0', 'gg:game-page:slot:1', 'gg:game-page:slot:2', 'gg:game-page:slot:featured', 'gg:game-page:hltbTier', 'gg:game-page:change', 'gg:game-page:remove']);
    });
    it('asks for a game page first without a current game', () => {
        const nodes = tree(GamePage({ v: values({ game: null }), a: actions() }));
        expect(nodes.some(n => n.props.children === 'Open a game page first.')).toBe(true);
    });
});

describe('Status bar & footer', () => {
    it('lists the status bar rows, On every page disabled until expanded controls are on', () => {
        const page = StatusBarPage({ v: values(), a: actions() });
        expect(ids(page)).toEqual(['gg:status-bar:statusBar', 'gg:status-bar:statusAvatar', 'gg:status-bar:expandedControls', 'gg:status-bar:everyPage']);
        expect(byId(page, 'gg:status-bar:everyPage').props.disabled).toBe(true);
    });
    it('explains itself with Spotlight Home off', () => {
        const page = StatusBarPage({ v: values({ settings: { ...settings, spotlightHome: false } }), a: actions() });
        expect(ids(page)).toEqual([]);
        expect(tree(page).some(n => n.props.children === 'Turn on Spotlight Home to use the status bar and footer.')).toBe(true);
    });
});

it('Menu switches the menu, Steam Settings theme, and Social keyboard', () => {
    const a = actions();
    const page = MenuPage({ v: values(), a });
    expect(ids(page)).toEqual(['gg:menu:enabled', 'gg:menu:restyle-steam-settings', 'gg:menu:keyboard']);
    byId(page, 'gg:menu:enabled').props.onChange(false);
    expect(a.setMenuEnabled).toHaveBeenCalledWith(false);
    byId(page, 'gg:menu:restyle-steam-settings').props.onChange(false);
    expect(a.setRestyleSteamSettings).toHaveBeenCalledWith(false);
    byId(page, 'gg:menu:keyboard').props.onSelect('radial');
    expect(a.setSocialKeyboard).toHaveBeenCalledWith('radial');
});

describe('Screensaver', () => {
    it('shows Preview and the three parts while on', () => {
        const a = actions();
        const page = ScreensaverPage({ v: values(), a });
        expect(ids(page)).toEqual(['gg:screensaver:preview', 'gg:screensaver:enabled', 'gg:screensaver:logo', 'gg:screensaver:statusBar', 'gg:screensaver:stats']);
        byId(page, 'gg:screensaver:stats').props.onChange(true);
        expect(a.store.setScreensaver).toHaveBeenCalledWith({ stats: true });
        byId(page, 'gg:screensaver:preview').props.onAction();
        expect(a.preview).toHaveBeenCalledTimes(1);
    });
    it('shows only the switch while off, and a note when Steam has no screensaver', () => {
        const off = values({ settings: { ...settings, screensaver: { ...settings.screensaver, enabled: false } } });
        expect(ids(ScreensaverPage({ v: off, a: actions() }))).toEqual(['gg:screensaver:enabled']);
        expect(ids(ScreensaverPage({ v: values({ screensaverAvailable: false }), a: actions() }))).toEqual([]);
    });
});

describe('General', () => {
    it('offers the player count pill after the Family Sharing pill, and writes it through the store', () => {
        const a = actions();
        const row = byId(PersonalizePage({ v: values(), a }), 'gg:personalize:playerCountPill');
        expect(row.props.label).toBe('Player count');
        expect(row.props.description).toBe('How many people are playing now, from Steam.');
        row.props.onChange(false);
        expect(a.store.setPlayerCountPill).toHaveBeenCalledWith(false);
    });
    it('lists Game Glance, the look, data and updates', () => {
        const page = GeneralPage({ v: values(), a: actions() });
        expect(ids(page)).toEqual(['gg:general:enabled', 'gg:general:libraryPage', 'gg:general:mediaPage', 'gg:general:downloadsPage', 'gg:general:storagePage', 'gg:general:settingsPage', 'gg:general:autoPreload', 'gg:general:preload', 'gg:general:clearCache', 'gg:general:check', 'gg:general:versions']);
    });
    it('the Library\'s own options stay in the Library\'s Options menu, never here (Michael, 2026-11-29)', () => {
        const page = GeneralPage({ v: values({ settings: { ...settings, libraryPage: true } }), a: actions() });
        expect(ids(page).some(id => id.startsWith('gg:general:libraryStat') || id === 'gg:general:libraryCollections')).toBe(false);
    });
    it('the page switches sit together under their own heading', () => {
        const out = tree(GeneralPage({ v: values(), a: actions() }));
        expect(out.some(e => e.type === 'h3' && e.props.children === 'Pages')).toBe(true);
    });
    it('offers the update when one is available', () => {
        const a = actions();
        const page = GeneralPage({ v: values({ update: { line: 'Version 4.0.0 · 4.0.1 is available', available: '4.0.1', checking: false, installing: false } }), a });
        const update = byId(page, 'gg:general:update');
        expect(update.props.children).toBe('Update to 4.0.1');
        update.props.onAction();
        expect(a.installUpdate).toHaveBeenCalledTimes(1);
    });
    it('opens Choose version inside the menu', () => {
        const a = actions();
        byId(GeneralPage({ v: values(), a }), 'gg:general:versions').props.onAction();
        expect(a.open).toHaveBeenCalledWith('gg:general:versions');
    });
    it('shows pre-load progress as a Stop button', () => {
        const page = GeneralPage({ v: values({ fetching: { running: true, found: 3, done: 4, total: 10 } }), a: actions() });
        expect(byId(page, 'gg:general:preload').props.children).toBe('Stop (4 / 10)');
    });
});

describe('Choose version', () => {
    it('lists the prerelease switch, each version, then Refresh', () => {
        expect(ids(VersionPicker({ v: values(), a: actions() }))).toEqual(['gg:versions:prereleases', 'gg:versions:v:4.0.0', 'gg:versions:v:3.6.1', 'gg:versions:refresh']);
    });
    it('marks the installed version and keeps it from reinstalling', () => {
        const installed = byId(VersionPicker({ v: values(), a: actions() }), 'gg:versions:v:4.0.0');
        expect(installed.props.selected).toBe(true);
        expect(installed.props.disabled).toBe(true);
    });
    it('installs a picked version and switches prereleases', () => {
        const a = actions();
        const page = VersionPicker({ v: values(), a });
        byId(page, 'gg:versions:v:3.6.1').props.onAction();
        expect(a.installVersion).toHaveBeenCalledWith('3.6.1');
        byId(page, 'gg:versions:prereleases').props.onChange(true);
        expect(a.setShowPrereleases).toHaveBeenCalledWith(true);
        byId(page, 'gg:versions:refresh').props.onAction();
        expect(a.refreshVersions).toHaveBeenCalledTimes(1);
    });
    it('disables every version while an install request is pending or loading', () => {
        for (const change of [{ installing: true }, { loading: true }]) {
            const page = VersionPicker({ v: values({ versions: { ...values().versions, ...change } }), a: actions() });
            expect(byId(page, 'gg:versions:v:3.6.1').props.disabled).toBe(true);
        }
    });
});

it('maps every category to its page', () => {
    expect(Object.keys(CATEGORY_PAGES)).toEqual(['home', 'game-page', 'status-bar', 'menu', 'screensaver', 'general', 'personalize']);
});

describe('Game info slots', () => {
    it('shows each slot value and opens its picker', () => {
        const a = actions();
        const page = GamePage({ v: values({ settings: { ...settings, infoSlots: { stats: ['played', null, 'protondb'], featured: 'hltb' } } }), a });
        const text = (id: string) => JSON.stringify(byId(page, id).props.children);
        expect(text('gg:game-page:slot:0')).toContain('Play time');
        expect(text('gg:game-page:slot:1')).toContain('None');
        expect(text('gg:game-page:slot:2')).toContain('ProtonDB');
        expect(text('gg:game-page:slot:featured')).toContain('HowLongToBeat');
        byId(page, 'gg:game-page:slot:featured').props.onAction();
        expect(a.open).toHaveBeenCalledWith('gg:game-page:info:featured');
    });
    it('picker for Featured leaves out Space required, sets the slot and goes back', () => {
        const a = actions();
        const page = GameInfoPicker({ v: values(), a, slot: 'featured' });
        expect(ids(page)).toEqual(['gg:game-page:info:featured:hltb', 'gg:game-page:info:featured:protondb', 'gg:game-page:info:featured:metacritic', 'gg:game-page:info:featured:achievements', 'gg:game-page:info:featured:played', 'gg:game-page:info:featured:none']);
        expect(byId(page, 'gg:game-page:info:featured:hltb').props.selected).toBe(true);
        byId(page, 'gg:game-page:info:featured:protondb').props.onAction();
        expect(a.store.setInfoSlot).toHaveBeenCalledWith('featured', 'protondb');
        expect(a.back).toHaveBeenCalledTimes(1);
    });
    it('picker for a stat slot lists every stat (Space required is not one: it is at the Install button) and None', () => {
        const a = actions();
        const page = GameInfoPicker({ v: values(), a, slot: 1 });
        expect(ids(page)).toHaveLength(6); // five stats (Metacritic since 2026-11-27) and None
        byId(page, 'gg:game-page:info:1:none').props.onAction();
        expect(a.store.setInfoSlot).toHaveBeenCalledWith(1, null);
    });
});

describe('Personalize', () => {
    it('holds the look options in order, under Game Glance', () => {
        const page = PersonalizePage({ v: values(), a: actions() });
        expect(ids(page)).toEqual(['gg:personalize:gameLogo', 'gg:personalize:titleSize', 'gg:personalize:accentMode', 'gg:personalize:accentColor', 'gg:personalize:coverShape', 'gg:personalize:coverCorners', 'gg:personalize:heroFit', 'gg:personalize:pageShading', 'gg:personalize:storePill', 'gg:personalize:familyPill', 'gg:personalize:playerCountPill']);
        const crumb = tree(page).find(n => n.props.parent !== undefined)!;
        expect(crumb.props).toMatchObject({ parent: 'Game Glance', title: 'Personalize' });
    });
    it('offers the cover shape and corners, writing through the store', () => {
        const a = actions();
        const page = PersonalizePage({ v: values(), a });
        const shape = byId(page, 'gg:personalize:coverShape');
        expect(shape.props).toMatchObject({ label: 'Cover shape', description: 'The shape of the covers in the Home row.', options: ['portrait', 'square'], labels: { portrait: 'Portrait', square: 'Square' }, value: 'portrait' });
        shape.props.onSelect('square');
        expect(a.store.setCoverShape).toHaveBeenCalledWith('square');
        const corners = byId(page, 'gg:personalize:coverCorners');
        expect(corners.props).toMatchObject({ label: 'Cover corners', description: 'How round the covers in the Home row are.', options: ['round', 'half', 'square'], labels: { round: 'Round', half: 'Half', square: 'Square' }, value: 'round' });
        corners.props.onSelect('half');
        expect(a.store.setCoverCorners).toHaveBeenCalledWith('half');
    });
});

describe('HowLongToBeat time (#97)', () => {
    it('offers the time while HowLongToBeat is featured, writing through the store', () => {
        const a = actions();
        const page = GamePage({ v: values(), a });
        const row = byId(page, 'gg:game-page:hltbTier');
        expect(row.props).toMatchObject({ label: 'HowLongToBeat time', options: ['main', 'mainExtras', 'completionist'], labels: { main: 'Main', mainExtras: 'Main + Extras', completionist: '100%' }, value: 'main' });
        row.props.onSelect('completionist');
        expect(a.store.setHltbTier).toHaveBeenCalledWith('completionist');
    });
    it('hides it when something else is featured', () => {
        const v = values({ settings: { ...settings, infoSlots: { ...DEFAULT_SLOTS, featured: 'protondb' } } });
        expect(ids(GamePage({ v, a: actions() }))).not.toContain('gg:game-page:hltbTier');
    });
});

describe('B on the games row (#93)', () => {
    it('offers Open menu or Go to first game, writing through the store', () => {
        const a = actions();
        const row = byId(HomePage({ v: values(), a }), 'gg:home:homeBack');
        expect(row.props).toMatchObject({ label: 'B on the games row', options: ['menu', 'rowStart'], labels: { menu: 'Open menu', rowStart: 'Go to first game' }, value: 'menu' });
        row.props.onSelect('rowStart');
        expect(a.store.setHomeBack).toHaveBeenCalledWith('rowStart');
    });
});
