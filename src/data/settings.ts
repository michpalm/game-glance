import { useSyncExternalStore } from 'react';
import { RECENT_ROW, RowSort, rowSortOf } from '../home/collections';
import { FEED_TABS_DEFAULT, FeedTabs, feedTabsOf } from '../home/feedTabs';
import { assignSlot, DEFAULT_SLOTS, GameInfoSlots, infoSlotsOf, SlotIndex, StatId } from '../logic/infoSlots';
import type { FeedTab } from '../home/feedLayout';
import { HeroFit, heroFitOf } from '../home/heroFit';
import { RecommendedRow, recommendedRowOf } from '../home/recommendedRow';
import { PageShading, pageShadingOf } from '../home/pageShading';
import { RowStyle, rowStyleOf } from '../home/recentsLayout';
import { TitleSize, titleSizeOf } from '../home/titleSize';
import { CoverCorners, coverCornersOf, CoverShape, coverShapeOf } from '../home/coverLook';
import { HomeBack, homeBackOf } from '../home/homeBack';
import { DEFAULT_LIBRARY_STATS, libraryStatsOf, type LibraryStatId } from '../library/libraryStats';
import { Tier, tierOf } from '../logic/progress';
import { AccentChoice, accentColorOf, AccentMode, accentModeOf } from '../home/accentChoice';
import { DEFAULT_ACCENT } from '../home/accent';
import { backendKv, KvBackend } from './kv';
import { MAX_PINS } from '../menu/achievementPins';
import { readScreensaverOptions, SCREENSAVER_DEFAULTS, ScreensaverOptions } from '../screensaver/options';

export const PROFILE_STYLES = ['dot', 'circle', 'square'] as const;
export type ProfileStyle = typeof PROFILE_STYLES[number];
export const PROFILE_STYLE_LABELS: Record<ProfileStyle, string> = { dot: 'Dot', circle: 'Circle', square: 'Square' };

export interface Settings {
    enabled: boolean;
    autoPreload: boolean; // pre-load game data for installed games in the background
    spotlightHome: boolean; // replace Steam's Home screen with Spotlight Home
    wishlistDeals: boolean; // look up wishlist sales on Steam's public store
    cleanPage: boolean; // the Game Glance page's Clean look: one row at the bottom, no description or HowLongToBeat cards
    homeStatusBar: boolean; // Spotlight Home's status bar: clock, battery and connection in Steam's top strip
    homeExpandedControls: boolean; // opt-in Home footer styling and focus-only status items
    chromeEveryPage: boolean; // opt-in: the status bar and footer on every Steam page, not only Home
    libraryPage: boolean; // Game Glance's Library in place of Steam's tabbed Library (in progress; off by default)
    mediaPage: boolean; // Game Glance's Media in place of Steam's (on by default; a switch since 2026-11-29)
    downloadsPage: boolean; // Game Glance's Downloads in place of Steam's (on by default)
    storagePage: boolean; // Navigate's Storage opens Game Glance's Storage screen; off: Steam's own Storage settings
    settingsPage: boolean; // Game Glance's Settings home in place of Steam's bare /settings (spec 2026-11-19-settings-home-design)
    statusAvatar: boolean; // Kept for older builds.
    profileStyle?: ProfileStyle;
    gameLogo: boolean; // the game's logo instead of its name on Home and the game page (the name when it has none)
    storePill: boolean; // the store pill (Steam, GOG...) on Home and the game page
    familyPill: boolean; // the Family Sharing pill on Home and the game page, for a game from the family library
    playerCountPill: boolean; // how many people play the game now (Steam), beside the store and family pills
    titleSize: TitleSize; // the logo's or name's size on Home and the game page: 'large' (full), 'medium' or 'small' (home/titleSize)
    accentMode: AccentMode; // 'adaptive': each game's colour from its art; 'custom': accentColor everywhere (home/accentChoice)
    accentColor: string; // #rrggbb: the custom colour, and adaptive's colour where the art gives none
    homeRow: string; // Home's games row: 'recent' (Steam's recent games, with those new to the library) or a collection id
    homeRowSort: RowSort; // how a collection's games are sorted in the row
    homeRowStyle: RowStyle; // how the row moves: 'steam' (Steam's Home: the first game wide) 'spotlight' (selected game wide at the left), or 'minimal' (all cards small)
    homeGrayUninstalled: boolean; // gray treatment for uninstalled Steam games in Home's row
    recommendedRow: RecommendedRow; // what the Recommended tab's first row shows: 'playNext' (installed games to play next) or 'calendar' (Steam's Personal Calendar)
    heroFit: HeroFit; // the hero art: 'fill' (covers the screen, wide art's sides cut off), 'expanded' (covers the top 70%, over a blurred copy) or 'fit' (the whole art at the top over a blurred copy)
    pageShading: PageShading; // the shading over the art on Home and the game page: 'bottom' (the bottom half) or 'none'
    feedTabs: FeedTabs; // Home's feed tabs shown (What's new, Friends, Recommended); a tab that is off loads nothing
    infoSlots: GameInfoSlots; // which stats Home's chips and the game page show, in what order; ProtonDB is asked only while it is in a slot
    coverShape: CoverShape; // the Home row's covers: Steam's tall covers or squares (home/coverLook)
    coverCorners: CoverCorners; // how round the Home row's covers are: 'round' (as always), 'half' or 'square'
    hltbTier: Tier; // the HowLongToBeat time a featured HowLongToBeat stat shows (logic/hltbTier)
    homeBack: HomeBack; // B on Home's games row: open the menu, or go to the first game (home/homeBack)
    libraryStats: LibraryStatId[]; // the Library page's stats, up to six, fixed order (library/libraryStats)
    libraryCollections: boolean; // the Library page's collection pills above the logo
    screensaver: ScreensaverOptions; // Steam's screensaver drawn by Game Glance (screensaver/options)
    achievementPins: Record<string, number[]>; // the menu's Achievements page: per "<appId>:<setId>", pinned internal_keys, oldest first (menu/achievementPins)
}

const KEY = 'settings';
const DEFAULTS: Settings = { enabled: true, autoPreload: true, spotlightHome: false, wishlistDeals: false, cleanPage: false, homeStatusBar: true, homeExpandedControls: false, chromeEveryPage: false, libraryPage: false, mediaPage: true, downloadsPage: true, storagePage: true, settingsPage: true, statusAvatar: false, gameLogo: false, titleSize: 'large', accentMode: 'adaptive', accentColor: DEFAULT_ACCENT, storePill: true, familyPill: true, playerCountPill: true, homeRow: RECENT_ROW, homeRowSort: 'lastPlayed', homeRowStyle: 'steam', homeGrayUninstalled: true, heroFit: 'fill', pageShading: 'bottom', feedTabs: FEED_TABS_DEFAULT, infoSlots: DEFAULT_SLOTS, screensaver: SCREENSAVER_DEFAULTS, achievementPins: {}, recommendedRow: 'playNext', coverShape: 'portrait', coverCorners: 'round', hltbTier: 'main', homeBack: 'menu', libraryStats: [...DEFAULT_LIBRARY_STATS], libraryCollections: true };

export function createSettingsStore(kv: KvBackend) {
    let current: Settings = { ...DEFAULTS };
    let retained: Record<string, unknown> = {};
    const object = (value: unknown): Record<string, unknown> =>
        value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
    // Save only the explicit change over retained raw values: an older version must not erase future preferences.
    /** Stored beside the settings: Media's switch was chosen since it began to work (rc.5). */
    type Stored = Partial<Settings> & { mediaPageChosen?: boolean };
    const persist = async (change: Stored) => {
        retained = { ...current, ...retained, ...change };
        await kv.set(KEY, retained);
    };
    const listeners = new Set<() => void>();
    const emit = () => listeners.forEach((listener) => listener());
    return {
        async load(): Promise<void> {
            retained = object(await kv.get(KEY));
            const raw = retained as Stored;
            const pick = <K extends keyof Settings>(key: K): Settings[K] =>
                typeof raw?.[key] === 'boolean' ? (raw[key] as Settings[K]) : DEFAULTS[key];
            current = {
                enabled: pick('enabled'),
                autoPreload: pick('autoPreload'),
                spotlightHome: pick('spotlightHome'),
                wishlistDeals: pick('wishlistDeals'),
                cleanPage: pick('cleanPage'),
                homeStatusBar: pick('homeStatusBar'),
                homeExpandedControls: pick('homeExpandedControls'),
                chromeEveryPage: pick('chromeEveryPage'),
                libraryPage: pick('libraryPage'),
                // Before rc.5 the Media switch did nothing and old installs may hold a stale false: only a choice made since counts.
                mediaPage: raw?.mediaPageChosen === true ? pick('mediaPage') : true,
                downloadsPage: pick('downloadsPage'),
                storagePage: pick('storagePage'),
                settingsPage: pick('settingsPage'),
                statusAvatar: pick('statusAvatar'),
                profileStyle: raw.profileStyle && PROFILE_STYLES.includes(raw.profileStyle)
                    ? raw.profileStyle : pick('statusAvatar') ? 'square' : 'dot',
                gameLogo: pick('gameLogo'),
                storePill: pick('storePill'),
                familyPill: pick('familyPill'),
                playerCountPill: pick('playerCountPill'),
                titleSize: titleSizeOf(raw?.titleSize),
                accentMode: accentModeOf(raw?.accentMode),
                accentColor: accentColorOf(raw?.accentColor),
                homeRow: typeof raw?.homeRow === 'string' && raw.homeRow !== '' ? raw.homeRow : DEFAULTS.homeRow,
                homeRowSort: rowSortOf(raw?.homeRowSort),
                homeRowStyle: rowStyleOf(raw?.homeRowStyle),
                homeGrayUninstalled: pick('homeGrayUninstalled'),
                heroFit: heroFitOf(raw?.heroFit),
                recommendedRow: recommendedRowOf(raw?.recommendedRow),
                pageShading: pageShadingOf(raw?.pageShading),
                feedTabs: feedTabsOf(raw?.feedTabs),
                infoSlots: infoSlotsOf(raw?.infoSlots),
                screensaver: readScreensaverOptions(raw?.screensaver),
                achievementPins: achievementPinsOf(raw?.achievementPins),
                coverShape: coverShapeOf(raw?.coverShape),
                coverCorners: coverCornersOf(raw?.coverCorners),
                hltbTier: tierOf(raw?.hltbTier),
                homeBack: homeBackOf(raw?.homeBack),
                libraryStats: libraryStatsOf(raw?.libraryStats),
                libraryCollections: typeof raw?.libraryCollections === 'boolean' ? raw.libraryCollections : true,
            };
            emit();
        },
        get: (): Settings => current,
        async setEnabled(enabled: boolean): Promise<void> {
            current = { ...current, enabled };
            emit();
            await persist({ enabled });
        },
        async setProfileStyle(profileStyle: ProfileStyle): Promise<void> {
            if (!PROFILE_STYLES.includes(profileStyle)) return;
            const statusAvatar = profileStyle !== 'dot';
            current = { ...current, profileStyle, statusAvatar };
            emit();
            await persist({ profileStyle, statusAvatar });
        },
        async setAutoPreload(autoPreload: boolean): Promise<void> {
            current = { ...current, autoPreload };
            emit();
            await persist({ autoPreload });
        },
        async setSpotlightHome(spotlightHome: boolean): Promise<void> {
            current = { ...current, spotlightHome };
            emit();
            await persist({ spotlightHome });
        },
        async setWishlistDeals(wishlistDeals: boolean): Promise<void> {
            current = { ...current, wishlistDeals };
            emit();
            await persist({ wishlistDeals });
        },
        async setHomeRow(homeRow: string): Promise<void> {
            current = { ...current, homeRow };
            emit();
            await persist({ homeRow });
        },
        async setHomeRowSort(homeRowSort: RowSort): Promise<void> {
            current = { ...current, homeRowSort };
            emit();
            await persist({ homeRowSort });
        },
        async setHomeRowStyle(homeRowStyle: RowStyle): Promise<void> {
            current = { ...current, homeRowStyle };
            emit();
            await persist({ homeRowStyle });
        },
        async setHomeGrayUninstalled(homeGrayUninstalled: boolean): Promise<void> {
            current = { ...current, homeGrayUninstalled };
            emit();
            await persist({ homeGrayUninstalled });
        },
        async setRecommendedRow(recommendedRow: RecommendedRow): Promise<void> {
            current = { ...current, recommendedRow };
            emit();
            await persist({ recommendedRow });
        },
        async setHeroFit(heroFit: HeroFit): Promise<void> {
            current = { ...current, heroFit };
            emit();
            await persist({ heroFit });
        },
        async setPageShading(pageShading: PageShading): Promise<void> {
            current = { ...current, pageShading };
            emit();
            await persist({ pageShading });
        },
        async setFeedTab(tab: FeedTab, on: boolean): Promise<void> {
            const feedTabs = { ...current.feedTabs, [tab]: on };
            current = { ...current, feedTabs };
            emit();
            // Keep tabs a newer version stored (as setScreensaver keeps unknown screensaver keys).
            await persist({ feedTabs: { ...feedTabs, ...object(retained.feedTabs), [tab]: on } as FeedTabs });
        },
        async setInfoSlot(slot: SlotIndex, id: StatId | null): Promise<void> {
            const infoSlots = assignSlot(current.infoSlots, slot, id);
            current = { ...current, infoSlots };
            emit();
            // Keep fields a newer version stored (as setFeedTab does).
            await persist({ infoSlots: { ...object(retained.infoSlots), ...infoSlots } });
        },
        async setCleanPage(cleanPage: boolean): Promise<void> {
            current = { ...current, cleanPage };
            emit();
            await persist({ cleanPage });
        },
        async setHomeExpandedControls(homeExpandedControls: boolean): Promise<void> {
            current = { ...current, homeExpandedControls };
            emit();
            await persist({ homeExpandedControls });
        },
        async setChromeEveryPage(chromeEveryPage: boolean): Promise<void> {
            current = { ...current, chromeEveryPage };
            emit();
            await persist({ chromeEveryPage });
        },
        async setLibraryPage(libraryPage: boolean): Promise<void> {
            current = { ...current, libraryPage };
            emit();
            await persist({ libraryPage });
        },
        async setMediaPage(mediaPage: boolean): Promise<void> {
            current = { ...current, mediaPage };
            emit();
            await persist({ mediaPage, mediaPageChosen: true });
        },
        async setDownloadsPage(downloadsPage: boolean): Promise<void> {
            current = { ...current, downloadsPage };
            emit();
            await persist({ downloadsPage });
        },
        async setStoragePage(storagePage: boolean): Promise<void> {
            current = { ...current, storagePage };
            emit();
            await persist({ storagePage });
        },
        async setSettingsPage(settingsPage: boolean): Promise<void> {
            current = { ...current, settingsPage };
            emit();
            await persist({ settingsPage });
        },
        async setHomeStatusBar(homeStatusBar: boolean): Promise<void> {
            current = { ...current, homeStatusBar };
            emit();
            await persist({ homeStatusBar });
        },
        async setGameLogo(gameLogo: boolean): Promise<void> {
            current = { ...current, gameLogo };
            emit();
            await persist({ gameLogo });
        },
        async setStorePill(storePill: boolean): Promise<void> {
            current = { ...current, storePill };
            emit();
            await persist({ storePill });
        },
        async setFamilyPill(familyPill: boolean): Promise<void> {
            current = { ...current, familyPill };
            emit();
            await persist({ familyPill });
        },
        async setPlayerCountPill(playerCountPill: boolean): Promise<void> {
            current = { ...current, playerCountPill };
            emit();
            await persist({ playerCountPill });
        },
        /** The accent mode, its colour, or both. */
        async setAccent(change: Partial<AccentChoice>): Promise<void> {
            const next = { accentMode: accentModeOf(change.accentMode ?? current.accentMode), accentColor: accentColorOf(change.accentColor ?? current.accentColor) };
            current = { ...current, ...next };
            emit();
            await persist(next);
        },
        async setCoverShape(coverShape: CoverShape): Promise<void> {
            current = { ...current, coverShape: coverShapeOf(coverShape) };
            emit();
            await persist({ coverShape: current.coverShape });
        },
        async setCoverCorners(coverCorners: CoverCorners): Promise<void> {
            current = { ...current, coverCorners: coverCornersOf(coverCorners) };
            emit();
            await persist({ coverCorners: current.coverCorners });
        },
        async setHltbTier(hltbTier: Tier): Promise<void> {
            current = { ...current, hltbTier: tierOf(hltbTier) };
            emit();
            await persist({ hltbTier: current.hltbTier });
        },
        async setHomeBack(homeBack: HomeBack): Promise<void> {
            current = { ...current, homeBack: homeBackOf(homeBack) };
            emit();
            await persist({ homeBack: current.homeBack });
        },
        async setLibraryStats(libraryStats: LibraryStatId[]): Promise<void> {
            current = { ...current, libraryStats: libraryStatsOf(libraryStats) };
            emit();
            await persist({ libraryStats: current.libraryStats });
        },
        async setLibraryCollections(libraryCollections: boolean): Promise<void> {
            current = { ...current, libraryCollections };
            emit();
            await persist({ libraryCollections });
        },
        async setTitleSize(titleSize: TitleSize): Promise<void> {
            current = { ...current, titleSize: titleSizeOf(titleSize) };
            emit();
            await persist({ titleSize: current.titleSize });
        },
        /** One set's pins (menu/achievementPins); an empty list removes the set. */
        async setAchievementPins(slot: string, keys: number[]): Promise<void> {
            const { [slot]: _gone, ...rest } = current.achievementPins;
            const achievementPins = keys.length > 0 ? { ...rest, [slot]: [...keys] } : rest;
            current = { ...current, achievementPins };
            emit();
            await persist({ achievementPins });
        },
        /** One or more screensaver options. */
        async setScreensaver(change: Partial<ScreensaverOptions>): Promise<void> {
            current = { ...current, screensaver: { ...current.screensaver, ...change } };
            emit();
            await persist({ screensaver: { ...current.screensaver, ...object(retained.screensaver), ...change } as ScreensaverOptions });
        },
        subscribe(listener: () => void): () => void {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
    };
}

/** Saved pins: string keys with lists of whole numbers, the newest MAX_PINS of each; anything else is dropped. */
function achievementPinsOf(value: unknown): Record<string, number[]> {
    if (value === null || typeof value !== 'object' || Array.isArray(value)) return {};
    const out: Record<string, number[]> = {};
    for (const [slot, keys] of Object.entries(value as Record<string, unknown>)) {
        if (!Array.isArray(keys)) continue;
        const ok = keys.filter((k): k is number => Number.isInteger(k)).slice(-MAX_PINS);
        if (ok.length > 0) out[slot] = ok;
    }
    return out;
}

export const settings = createSettingsStore(backendKv);

export function useSettings(): Settings {
    return useSyncExternalStore(settings.subscribe, settings.get);
}
