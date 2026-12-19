import { libraryMetacriticScores } from '../logic/metacritic';
import { fetchNoCors } from '@decky/api';
import { useEffect, useMemo, useRef, useState } from 'react';
import { LOG_PREFIX } from '../constants';
import { attempt } from '../data/attempt';
import { cache, overrides, TTL } from '../data/cache';
import { hltbCacheKey, HltbResult, lookupHltb } from '../data/hltb';
import { useProton } from '../data/useProton';
import { DEMO_APP_TYPE, GAME_APP_TYPE, SHORTCUT_APP_TYPE } from '../data/installedGames';
import { useSettings } from '../data/settings';
import { getSourceLabel, peekSourceLabel } from '../data/source';
import { mergePlaytime } from '../data/unifideckPlaytime';
import { useLauncherPlaytime } from '../hooks/useLauncherPlaytime';
import { getDescription, getSteamLanguage, peekSteamLanguage, readGameInfo, steamPlayedMinutes } from '../data/steam';
import { getShortcutDescription } from '../data/shortcutDescription';
import { useAsync } from '../hooks/useAsync';
import { useOverrideVersion } from '../hooks/useOverrideVersion';
import { useSettled } from '../hooks/useSettled';
import { BUMPER_REPEAT_MS } from './focusZones';
import { FAST_CYCLE_MS, SETTLE_WIDEN_MS } from './fastCycle';
import { steamLanguageToLocale } from '../logic/format';
import { heroicStoreLabel } from '../logic/heroic';
import { usesStat } from '../logic/infoSlots';
import { AchievementFacts, pageAchievementFacts, PlayFacts, playFactsOf, SteamCompat, steamCompatOf } from '../logic/featuredViews';
import type { ProtonResult } from '../data/protondb';
import { accentFor, DEFAULT_ACCENT } from './accent';
import { accentMemo } from './accentMemo';
import { accentVersion, sampleAccent } from './accentSample';
import { DownloadState } from './downloadProgress';
import { useDownload } from './useDownload';
import { Chip, gameChips, libraryChips, readLibraryCounts, readStorageBytes } from './chips';
import { FriendCard, friendsKey, LAST_GAMES_KEY, LastGames, mapFriends, observeLastGames, observeSessions, onlineCount, parseLastGames, RawFriend, readFriends, Sessions } from './friends';
import { achievementLine, createFriendActivity, steamActivity } from './friendActivity';
import { mapWhatsNew, NewsCard, readWhatsNew } from './news';
import { loadRecentlyUpdated, UpdatedCard } from './recentlyUpdated';
import { readSteamTrending } from './steamTrending';
import { TrendingCard, trendingGames } from './trending';
import { PlayNextCandidate, RecommendedCard, scorePlayNext } from './playNext';
import { DealCard, dealCards } from './recommended';
import { calendarDays, calendarGames, calendarStart, dayLabel, fetchCalendarJson, getCalendar } from './calendar';
import type { CalendarColumn } from './feedLayout';
import { fillMissing } from './homeView';
import { homeCollections, INSTALLED_ROW, INSTALLED_ROW_NAME, installedRowApps, pickCollectionGames, RECENT_ROW, RowSort } from './collections';
import { formatLastPlayed, mergeRecentSources, pickHomeRecents, pickRecents, pickSteamHomeRecents, RawApp, RecentGame, SteamHomeApp } from './recents';
import { getWishlistDeals } from './wishlist';
import { pageHidden } from './pageVisible';
import { knownAchievementFacts, memoPlaytime, noteDetails, spaceRequiredOf, withKnownAchievements } from './detailsMemo';
import { neighbourIds } from './heroLayers';
import { useWarmup, useWarmVersion } from './useWarmup';
import { forgetHltb, peekDescription, peekHltb, rememberDescription, rememberHltb, waitNavQuiet } from './warmup';
import { HERO_PRELOAD_RADIUS } from './motion';

export interface HomeGame extends RecentGame {
    installed: boolean;
    /** A non-Steam shortcut (Steam's `installed` says nothing about those: they are never greyed out). */
    shortcut?: boolean;
    /** A demo (Steam's app type Demo): marked DEMO on its card. */
    demo?: boolean;
    /** Steam's 64-bit game id (set for non-Steam shortcuts); RunGame needs it for them. */
    gameId: string | undefined;
}

/** What components/FeaturedCard draws a featured card from, besides HowLongToBeat's result. */
export interface FeaturedFacts {
    proton: ProtonResult | undefined;
    achievements: AchievementFacts | undefined;
    playTime: PlayFacts;
    compat: SteamCompat;
    /** Metacritic's card (F3), only while it is featured: the game's Steam score and every scored library game's. */
    metacritic?: { score: number | null; library: number[] };
}

export interface HomeData {
    games: HomeGame[];
    /** False while recents are empty and still being retried after boot; then true. */
    recentsSettled: boolean;
    /** The game the hero, title and actions show; null when nothing has been played yet. */
    focused: HomeGame | null;
    /** The focused game is the one running now (Play becomes Resume). */
    focusedRunning: boolean;
    /** Bumps when Steam delivers the focused game's details (hero art may be known only then). */
    detailsVersion: number;
    locale: string;
    /** When the focused game was last played ("Yesterday"), or, for a game new to the library, when it was added. */
    lastPlayedLabel: string | null;
    /** The focused game is new to the library (never played; Steam lists it with its recent games). */
    focusedIsNew: boolean;
    /** The collection the games row shows (Quick Access → Games row), null for the recent games. */
    rowCollection: string | null;
    chips: Chip[];
    /** The focused game's HowLongToBeat result, once known (the open transition draws the page's card from it). */
    hltb: HltbResult | undefined;
    /** The focused game's play time in minutes (Steam's, or Unifideck's when it knows more), as the page counts it. */
    playedMinutes: number;
    /**
     * The focused game's facts for the featured card (Game info slots) as the page reads them, for the copy of the page's
     * cards Home morphs into (components/FeaturedCard); null without a focused game. Achievements' only when featured.
     */
    featuredFacts: FeaturedFacts | null;
    /** The space the focused game needs to install (Steam's details, else the memo), for the Install pill; undefined when unknown. */
    spaceRequired: number | undefined;
    /** The focused game's description in Steam's language, once fetched (null: none, or the Clean look, which shows none). */
    description: string | null;
    /** The focused game's store ("Steam", "GOG", ...), once known; the same label as the details page's source pill. */
    source: string | undefined;
    libraryChips: Chip[];
    accent: string;
    news: NewsCard[];
    /** Installed games updated on this device recently (What's new, second row); [] until loaded or when none. */
    updated: UpdatedCard[];
    /** The focused game's install/update/download state, null when none (or the client does not say). */
    download: DownloadState | null;
    /** The focused game's display_status; changes re-render the Play pill (Steam derives its action from it). */
    pillStatus: number | null;
    friends: FriendCard[];
    /** Friends online now, over all friends (the cards stop at 10). */
    friendsOnline: number;
    /** Each shown friend's achievement line, by steamid (FeedData.friendActivity). */
    friendActivity: Record<string, string>;
    /** Games friends are playing or played recently (Friends tab, second row); [] when none. */
    trending: TrendingCard[];
    recommended: RecommendedCard[];
    /** Wishlist sales for the Recommended tab's second row (only with Show wishlist deals on); biggest discount first. */
    deals: DealCard[];
    /** Personal Calendar days for the Recommended tab's first row (only with the Recommended row set to it); [] = Play next. */
    calendar: CalendarColumn[];
}

type AnyApp = RawApp & SteamHomeApp & { installed?: boolean; m_gameid?: string; appid: number };
/** One of Steam's collections: all its apps, and those it shows (`visibleApps`: without hidden games). */
type SteamCollection = { allApps?: AnyApp[]; visibleApps?: AnyApp[] };
type StoreGlobals = {
    collectionStore?: {
        recentAppsCollection?: SteamCollection;
        localGamesCollection?: SteamCollection;
        localPlayedGamesCollection?: SteamCollection;
        recentPurchasedGamesCollection?: SteamCollection;
        userCollections?: Array<{ id?: unknown; displayName?: unknown; allApps?: AnyApp[] } | null | undefined>;
        BIsHidden?(appId: number): boolean;
    };
    appStore?: { GetAppOverviewByAppID?(appId: number): (AnyApp & Record<string, unknown>) | undefined | null; allApps?: AnyApp[] };
    appDetailsStore?: { GetAppDetails?(appId: number): unknown };
    SteamUIStore?: { RunningApps?: Array<{ appid?: number }>; MainRunningAppID?: number };
    App?: { m_CurrentUser?: { strSteamID?: string } };
    SteamClient?: { Apps?: { RegisterForAppDetails?(appId: number, cb: (details: unknown) => void): { unregister(): void } } };
};
const steam = globalThis as unknown as StoreGlobals;

/** Play next skips the games already in the first recents slots (spec section 5). */
const PLAY_NEXT_EXCLUDE = 7;
const RECENTS_RETRY_MS = 1500;
const RECENTS_RETRIES = 10;
const HLTB_READ_BATCH = 8;
/**
 * How long the selection rests before the per-game work that only matters where the user stops starts (HLTB lookup,
 * accent sampling, Steam details for the neighbours). Longer than a held L1/R1's repeat (BUMPER_REPEAT_MS), so holding
 * a bumper through ten games does that work once, for the game it stops on; and after a fast run's card has widened
 * (home/fastCycle), so that work does not stutter the widen.
 */
export const SELECTION_SETTLE_MS = Math.max(250, BUMPER_REPEAT_MS + 50, FAST_CYCLE_MS + SETTLE_WIDEN_MS + 40);
/** Feed pills: accents sampled a few games at a time, repainting after each batch. */
const CARD_ACCENT_BATCH = 4;

function guarded<T>(what: string, read: () => T, fallback: T): T {
    try {
        return read();
    } catch (error) {
        console.warn(`${LOG_PREFIX} Home: ${what} failed`, error);
        return fallback;
    }
}

function overview(appId: number) {
    return guarded('app overview', () => steam.appStore?.GetAppOverviewByAppID?.(appId) ?? undefined, undefined);
}

/** The game is in the user's library (Steam has an app overview for it), so its page can open. */
function inLibrary(appId: number): boolean {
    return guarded('library check', () => Boolean(steam.appStore?.GetAppOverviewByAppID?.(appId)), false);
}

function appName(appId: number): string {
    const name = overview(appId)?.display_name;
    return typeof name === 'string' ? name : '';
}

/** Logged once per session: where the recents came from (Steam's Home lists, or the 3.4.0 fallback). */
let recentsSourcesLogged = false;

/** The four lists Steam's own Home row is built from (their `visibleApps`); null when this Steam has not all of them. */
function readSteamHomeLists(): { recent: AnyApp[]; localPlayed: AnyApp[]; recentPurchased: AnyApp[]; localGames: AnyApp[] } | null {
    const store = steam.collectionStore;
    const recent = store?.recentAppsCollection?.visibleApps;
    const localPlayed = store?.localPlayedGamesCollection?.visibleApps;
    const recentPurchased = store?.recentPurchasedGamesCollection?.visibleApps;
    const localGames = store?.localGamesCollection?.visibleApps;
    if (!Array.isArray(recent) || !Array.isArray(localPlayed) || !Array.isArray(recentPurchased) || !Array.isArray(localGames)) return null;
    return { recent, localPlayed, recentPurchased, localGames };
}

/**
 * The recent games in the order Steam's own Home shows them (recents.pickSteamHomeRecents: games played and installed
 * on this device first, games played only elsewhere from the 16th place; Reddit, 3.4). A Steam without those lists
 * gets 3.4.0's row: `recentAppsCollection.allApps` (newest first, `installed`, `m_gameid` for shortcuts), filled up to
 * RECENTS_LIMIT from the whole library (`appStore.allApps`) when it holds fewer played games (recents.mergeRecentSources).
 */
function readRecentGames(): HomeGame[] {
    return guarded('recents', () => {
        const isHidden = (appId: number) => steam.collectionStore?.BIsHidden?.(appId) === true;
        const lists = guarded('Steam Home lists', readSteamHomeLists, null);
        if (lists) {
            const picked = pickSteamHomeRecents({ ...lists, isHidden, includeNew: true });
            if (!recentsSourcesLogged && picked.length > 0) {
                recentsSourcesLogged = true;
                console.log(`${LOG_PREFIX} Home: recents in Steam's Home order: played here ${lists.localPlayed.length}, bought ${lists.recentPurchased.length}, installed ${lists.localGames.length}, recent ${lists.recent.length}; row ${picked.length}`);
            }
            if (picked.length > 0) return withLaunchInfo(picked, [...lists.localGames, ...lists.recentPurchased, ...lists.localPlayed, ...lists.recent]);
        }
        const recent = steam.collectionStore?.recentAppsCollection?.allApps;
        if (!Array.isArray(recent)) return [];
        const listed = guarded('library apps', () => steam.appStore?.allApps, undefined);
        const all = Array.isArray(listed) ? listed : [];
        const picked = pickHomeRecents({ recent, all, isHidden, includeNew: true });
        if (!recentsSourcesLogged && recent.length > 0) {
            recentsSourcesLogged = true;
            const merged = pickRecents(mergeRecentSources(recent, all, isHidden)).length;
            console.log(`${LOG_PREFIX} Home: recents (3.4.0 order) from Steam's list ${pickRecents(recent).length}, with the library ${merged}, new to library ${picked.filter((g) => g.isNew).length}`);
        }
        // Steam's recent list wins for its own games (`installed`, `m_gameid` as Steam keeps them there).
        return withLaunchInfo(picked, [...all, ...recent]);
    }, []);
}

/** Steam's `installed` and `m_gameid` for each picked game (and whether it is a shortcut or a demo), from the app objects it came from. */
function withLaunchInfo(picked: RecentGame[], apps: AnyApp[]): HomeGame[] {
    const byId = new Map(apps.map((a) => [a.appid, a]));
    return picked.map((g) => {
        const app = byId.get(g.appId);
        const gameId = app?.m_gameid;
        return { ...g, installed: app?.installed === true, shortcut: app?.app_type === SHORTCUT_APP_TYPE, demo: app?.app_type === DEMO_APP_TYPE, gameId: typeof gameId === 'string' ? gameId : undefined };
    });
}

/**
 * The games row: a collection's games (`row` is its id, collections.pickCollectionGames, sorted by `sort`) with its
 * name for the eyebrow, or Steam's recent games with those new to the library. A collection that is gone, not offered
 * or has no games left falls back to the recent games, so Home is never empty because of the setting.
 */
export function readRowGames(row: string, sort: RowSort): { games: HomeGame[]; collection: string | null } {
    if (row === INSTALLED_ROW) {
        const chosen = guarded('all installed games', () => {
            const store = steam.collectionStore;
            const apps = installedRowApps<AnyApp>(store?.localGamesCollection?.allApps, steam.appStore?.allApps);
            const isHidden = (appId: number) => store?.BIsHidden?.(appId) === true;
            const games = withLaunchInfo(pickCollectionGames(apps, isHidden, sort), apps);
            return games.length > 0 ? { games, collection: INSTALLED_ROW_NAME } : null;
        }, null);
        if (chosen) return chosen;
    } else if (row !== RECENT_ROW) {
        const chosen = guarded('collection', () => {
            const store = steam.collectionStore;
            const found = store?.userCollections?.find((c) => c?.id === row);
            const offered = homeCollections(found ? [found] : [])[0];
            if (!found || !offered || !Array.isArray(found.allApps)) return null;
            const isHidden = (appId: number) => store?.BIsHidden?.(appId) === true;
            const games = withLaunchInfo(pickCollectionGames(found.allApps, isHidden, sort), found.allApps);
            return games.length > 0 ? { games, collection: offered.name } : null;
        }, null);
        if (chosen) return chosen;
    }
    return { games: readRecentGames(), collection: null };
}

function readPlayNextApps(): AnyApp[] {
    return guarded('installed games', () => {
        const store = steam.collectionStore;
        const apps = store?.localGamesCollection?.allApps;
        if (!Array.isArray(apps)) return [];
        return apps.filter((a) => (a.app_type === GAME_APP_TYPE || a.app_type === SHORTCUT_APP_TYPE)
            && !guarded('hidden check', () => store?.BIsHidden?.(a.appid) === true, false));
    }, []);
}

/**
 * HLTB main time from the cache only (never the network: Home must not fire one request per installed game).
 * Uses the same `hltbCacheKey` the lookup writes; a miss is just "unknown".
 */
async function cachedHltbMain(appId: number): Promise<number | null> {
    const overrideId = await attempt('override read', () => overrides.get(appId), null);
    const entry = await attempt('cache read', () => cache.get<{ status?: string; times?: { main?: number | null } }>(hltbCacheKey(appId, overrideId)), null);
    const main = entry?.status === 'found' ? entry.times?.main : null;
    return typeof main === 'number' && main > 0 ? main : null;
}

/**
 * Probed on the Ally (2026-10-03, nothing running): `SteamUIStore.RunningApps` (array of app overviews) and
 * `SteamUIStore.MainRunningAppID` exist. Not yet seen with a game running; any failure reads as "not running".
 */
function isRunning(appId: number): boolean {
    return guarded('running apps', () => {
        const store = steam.SteamUIStore;
        if (!store) return false;
        if (Number(store.MainRunningAppID) === appId) return true;
        const apps = store.RunningApps;
        return Array.isArray(apps) && apps.some((app) => Number(app?.appid) === appId);
    }, false);
}

function readSteamId(): string | null {
    return guarded('steam id', () => {
        const id = steam.App?.m_CurrentUser?.strSteamID;
        return typeof id === 'string' && /^\d+$/.test(id) ? id : null;
    }, null);
}

// Session memory so a re-opened Home paints the last known values at once, then refreshes.
// (The accents are in home/accentMemo, shared with the game page.)
let recommendedMemo: RecommendedCard[] = [];
/** The last wishlist deal cards, for an instant second row on the next Home open. */
let dealsMemo: DealCard[] = [];

/** HLTB main hours per installed app (null = unknown), read from the plugin cache once per session. */
const hltbMainMemo = new Map<number, number | null>();

function useRowGames(row: string, sort: RowSort): { games: HomeGame[]; collection: string | null; settled: boolean } {
    const [shown, setShown] = useState(() => readRowGames(row, sort));
    const games = shown.games;
    // The Games row setting changed while Home is open: read the row again.
    const shownWith = useRef({ row, sort });
    useEffect(() => {
        if (shownWith.current.row === row && shownWith.current.sort === sort) return;
        shownWith.current = { row, sort };
        setShown(readRowGames(row, sort));
    }, [row, sort]);
    const [retriesDone, setRetriesDone] = useState(false);
    useEffect(() => {
        if (games.length > 0) return undefined;
        // Right after boot Steam may not have filled its collections yet; look again a few times.
        let tries = 0;
        const timer = setInterval(() => {
            tries++;
            const next = readRowGames(shownWith.current.row, shownWith.current.sort);
            if (next.games.length > 0) setShown(next);
            if (next.games.length > 0 || tries >= RECENTS_RETRIES) {
                clearInterval(timer);
                if (next.games.length === 0) setRetriesDone(true);
            }
        }, RECENTS_RETRY_MS);
        return () => clearInterval(timer);
    }, [games.length]);
    return { games, collection: shown.collection, settled: games.length > 0 || retriesDone };
}

/**
 * What the accent does for the focused game `appId`: a colour already known this session shows at once, on the very
 * step (a Map lookup, free while L1/R1 move through games); looking one up (a cache read over the backend, an image
 * sample on a miss) waits until the selection rests on that game (`resting`). Pure.
 */
export function accentNow(appId: number | null, resting: number | null, memo: Map<number, string>): { show?: string; fetch: boolean } {
    if (appId === null) return { fetch: false };
    const known = memo.get(appId);
    if (known) return { show: known, fetch: false };
    return { fetch: resting === appId };
}

/** The accent Home shows: the selected game's known colour from the first frame, else the current one. Pure. */
export function shownAccent(appId: number | null, memo: Map<number, string>, current: string): string {
    return (appId !== null ? memo.get(appId) : undefined) ?? current;
}

function useAccent(appId: number | null, resting: number | null): string {
    const [accent, setAccent] = useState(() => (appId !== null ? accentMemo.get(appId) : undefined) ?? DEFAULT_ACCENT);
    useEffect(() => {
        const now = accentNow(appId, resting, accentMemo);
        if (now.show) {
            setAccent(now.show);
            return undefined;
        }
        if (!now.fetch || appId === null) return undefined;
        let active = true;
        // accentFor never rejects, but a guard costs nothing and Home must not see an unhandled rejection.
        accentFor(appId, { cache, sample: sampleAccent, version: accentVersion })
            .then((color) => {
                accentMemo.set(appId, color);
                if (active) setAccent(color);
            })
            .catch(() => undefined);
        return () => {
            active = false;
        };
    }, [appId, resting]);
    // Known already: shown in this render (the state only catches up an effect later: Home came back on B in its default).
    return shownAccent(appId, accentMemo, accent);
}

/** How long after the selection first rests the remaining recents' accents are looked up, in the background. */
const ACCENT_WARMUP_DELAY_MS = 1500;

/**
 * Looks up accents ahead of time, so a stop is almost always a known colour (accentNow): the games around the
 * selection as soon as it rests (`neighbours`), and, ACCENT_WARMUP_DELAY_MS after that, every recent game (`ids`), a few
 * at a time, so even a long L1/R1 hold shows each game's colour as it passes. Mostly persisted-cache reads; an image is
 * sampled only for a game never seen. Stops on unmount; waits while the page is hidden.
 */
function useAccentWarmup(ids: number[], neighbours: number[]) {
    const lookup = (id: number) => accentFor(id, { cache, sample: sampleAccent, version: accentVersion });
    const neighbourKey = neighbours.join(',');
    useEffect(() => {
        if (neighbours.length === 0) return;
        fillMissing(neighbours, accentMemo, lookup, CARD_ACCENT_BATCH, DEFAULT_ACCENT).catch((error) => console.warn(`${LOG_PREFIX} Home: accent warm-up failed`, error));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [neighbourKey]);
    const idsKey = ids.join(',');
    useEffect(() => {
        if (ids.length === 0) return undefined;
        let active = true;
        const timer = setTimeout(() => {
            (async () => {
                for (let i = 0; i < ids.length && active; i += CARD_ACCENT_BATCH) {
                    if (pageHidden()) return;
                    await waitNavQuiet(() => !active, (ms) => new Promise((resolve) => setTimeout(resolve, ms)));
                    if (!active || pageHidden()) return;
                    await fillMissing(ids.slice(i, i + CARD_ACCENT_BATCH), accentMemo, lookup, CARD_ACCENT_BATCH, DEFAULT_ACCENT);
                }
            })().catch((error) => console.warn(`${LOG_PREFIX} Home: accent warm-up failed`, error));
        }, ACCENT_WARMUP_DELAY_MS);
        return () => {
            active = false;
            clearTimeout(timer);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [idsKey]);
}

/** Makes Steam load the focused game's details (achievements) if it has not yet; bumps a version when they arrive. */
function useAppDetailsVersion(appId: number | null): number {
    const [version, setVersion] = useState(0);
    useEffect(() => {
        if (appId === null) return undefined;
        // The details are kept (detailsMemo): Steam's store may not hold them, and the hero art needs their file name.
        const registration = guarded('details registration', () => steam.SteamClient?.Apps?.RegisterForAppDetails?.(appId, (details) => {
            noteDetails(appId, details);
            setVersion((v) => v + 1);
        }), undefined);
        return () => guarded('details unregister', () => registration?.unregister(), undefined);
    }, [appId]);
    return version;
}

/**
 * Asks Steam for the details of the games either side of the selection (the ones whose hero art is pre-loaded) and
 * keeps their library assets (detailsMemo), so their full-screen art is the real hero once selected, not the blurred
 * capsule. One registration per game, dropped when it leaves the set or Home unmounts.
 */
function useNeighbourDetails(ids: number[]) {
    const key = ids.join(',');
    useEffect(() => {
        if (ids.length === 0) return undefined;
        const registrations = ids.map((id) =>
            guarded('details registration', () => steam.SteamClient?.Apps?.RegisterForAppDetails?.(id, (details) => noteDetails(id, details)), undefined),
        );
        return () => registrations.forEach((r) => guarded('details unregister', () => r?.unregister(), undefined));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [key]);
}

function useRecommended(games: HomeGame[], wishlistDeals: boolean, enabled: boolean): { cards: RecommendedCard[]; deals: DealCard[] } {
    const [cards, setCards] = useState<RecommendedCard[]>(recommendedMemo);
    const [deals, setDeals] = useState<DealCard[]>(() => (wishlistDeals ? dealsMemo : []));
    const [installed] = useState(readPlayNextApps);
    const installedKey = installed.map((a) => a.appid).join(',');
    const excludeKey = games.slice(0, PLAY_NEXT_EXCLUDE).map((g) => g.appId).join(',');
    useEffect(() => {
        if (!enabled) return undefined;
        let active = true;
        (async () => {
            const exclude = new Set(excludeKey ? excludeKey.split(',').map(Number) : []);
            await fillMissing(installed.map((a) => a.appid), hltbMainMemo, cachedHltbMain, HLTB_READ_BATCH, null);
            if (!active) return;
            const candidates: PlayNextCandidate[] = installed.map((a) => ({
                appId: a.appid,
                name: typeof a.display_name === 'string' ? a.display_name : '',
                playedMinutes: Math.max(0, Number(a.minutes_playtime_forever) || 0),
                hltbMainHours: hltbMainMemo.get(a.appid) ?? null,
            }));
            recommendedMemo = scorePlayNext(candidates, exclude);
            setCards(recommendedMemo);
            const steamId = wishlistDeals ? readSteamId() : null;
            if (!steamId) {
                setDeals([]);
                return;
            }
            const found = dealCards(await getWishlistDeals(steamId, { cache, fetcher: fetchNoCors, now: Date.now }));
            dealsMemo = found;
            if (active) setDeals(found);
        })().catch((error) => console.warn(`${LOG_PREFIX} Home: recommended failed`, error));
        return () => {
            active = false;
        };
        // `installed` is read once per mount; installedKey stands for it.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [installedKey, excludeKey, wishlistDeals, enabled]);
    if (!enabled) return { cards: [], deals: [] };
    return { cards, deals: wishlistDeals ? deals : [] };
}

/** The last calendar days, for an instant first row on the next Home open. */
let calendarMemo: CalendarColumn[] = [];

/**
 * Steam's Personal Calendar as day columns (home/calendar), while `enabled` (Recommended on, its row set to the
 * calendar). The session memo paints at once; names and art arrive with the days. [] on any failure: Play next shows.
 */
function useCalendar(enabled: boolean, locale: string): CalendarColumn[] {
    const [days, setDays] = useState<CalendarColumn[]>(() => (enabled ? calendarMemo : []));
    useEffect(() => {
        if (!enabled) return undefined;
        let active = true;
        (async () => {
            const steamId = readSteamId();
            if (!steamId) return;
            const now = new Date();
            const picked = calendarDays(await getCalendar(steamId, { cache, fetchJson: fetchCalendarJson, now: Date.now }), now);
            const info = await calendarGames(picked.flatMap((d) => d.games.map((g) => g.appId)), { cache, fetcher: (url) => fetchNoCors(url), language: peekSteamLanguage() ?? 'english' });
            const start = calendarStart(picked, now);
            const columns: CalendarColumn[] = picked.map((d, i) => ({
                key: d.key,
                ...dayLabel(d, locale),
                today: d.today,
                start: i === start,
                games: d.games.map((g) => ({ appId: g.appId, name: info.get(g.appId)?.name ?? '', art: info.get(g.appId)?.art ?? null, clip: info.get(g.appId)?.clip ?? null, shots: info.get(g.appId)?.shots ?? [] })),
            }));
            calendarMemo = columns;
            if (active) setDays(columns);
        })().catch((error) => console.warn(`${LOG_PREFIX} Home: calendar failed`, error));
        return () => {
            active = false;
        };
    }, [enabled, locale]);
    return enabled ? days : [];
}

/**
 * Each feed card's own game accent (its pill, a friend's ring), from the same per-game cache and session memo
 * as the hero accent. Resolved only while `enabled` (the sheet has been raised), for the ids given (the
 * selected tab's cards), a few at a time; until then and on any failure the default colour.
 */
export function useCardAccents(appIds: number[], enabled: boolean): (appId: number) => string {
    const [, setVersion] = useState(0);
    const key = [...new Set(appIds.filter((id) => id > 0))].join(',');
    useEffect(() => {
        if (!enabled || !key) return undefined;
        let active = true;
        const ids = key.split(',').map(Number).filter((id) => !accentMemo.has(id));
        (async () => {
            for (let i = 0; i < ids.length && active; i += CARD_ACCENT_BATCH) {
                await fillMissing(ids.slice(i, i + CARD_ACCENT_BATCH), accentMemo, (id) => accentFor(id, { cache, sample: sampleAccent, version: accentVersion }), CARD_ACCENT_BATCH, DEFAULT_ACCENT);
                if (active) setVersion((v) => v + 1);
            }
        })().catch((error) => console.warn(`${LOG_PREFIX} Home: card accents failed`, error));
        return () => {
            active = false;
        };
    }, [key, enabled]);
    return (appId: number) => accentMemo.get(appId) ?? DEFAULT_ACCENT;
}

/** The recently updated list waits this long after Home mounts, so its details lookups never compete with the first paint. */
const UPDATED_DELAY_MS = 1500;

/** The What's new tab's "Recently updated" games (recentlyUpdated.loadRecentlyUpdated: local IPC, memoised for 10 minutes). */
function useRecentlyUpdated(enabled: boolean): UpdatedCard[] {
    const [cards, setCards] = useState<UpdatedCard[]>([]);
    useEffect(() => {
        if (!enabled) return undefined;
        let active = true;
        const timer = setTimeout(() => {
            loadRecentlyUpdated(Date.now, () => !active).then((list) => {
                if (active) setCards(list);
            }, () => undefined);
        }, UPDATED_DELAY_MS);
        return () => {
            active = false;
            clearTimeout(timer);
        };
    }, [enabled]);
    return enabled ? cards : [];
}

/** Steam's trending list is re-read this often (Steam itself refreshes it once a day), and once soon after mount, when its store names may have arrived. */
const STEAM_TRENDING_REFRESH_MS = 5 * 60_000;
const STEAM_TRENDING_SECOND_READ_MS = 3000;

/** Steam's own "Trending among friends" list (steamTrending.readSteamTrending); null when Steam's source is missing or failed. */
function useSteamTrending(enabled: boolean): TrendingCard[] | null {
    const [cards, setCards] = useState<TrendingCard[] | null>(() => (enabled ? guarded('steam trending', readSteamTrending, null) : null));
    useEffect(() => {
        if (!enabled) return undefined;
        const read = () => setCards((old) => {
            const next = guarded('steam trending', readSteamTrending, null);
            return JSON.stringify(old) === JSON.stringify(next) ? old : next;
        });
        const soon = setTimeout(read, STEAM_TRENDING_SECOND_READ_MS);
        const timer = setInterval(read, STEAM_TRENDING_REFRESH_MS);
        return () => {
            clearTimeout(soon);
            clearInterval(timer);
        };
    }, [enabled]);
    return enabled ? cards : null;
}

/** No friends (the bottom section is hidden): one stable empty list, so nothing downstream recomputes. */
const NO_FRIENDS: RawFriend[] = [];

/** How often the friends list is re-read while Home is open (an in-memory read of Steam's friend store). */
const FRIENDS_POLL_MS = 2000;

/**
 * Steam's friends list, live: re-read every FRIENDS_POLL_MS and replaced only when something a card or the badge
 * shows changed (friends.friendsKey), so statuses, rings, order and "Playing" update within about two seconds
 * without re-rendering Home for nothing. Cleaned up on unmount; a failed read keeps the last list.
 */
function useLiveFriends(enabled: boolean): RawFriend[] {
    const [state, setState] = useState(() => {
        const list = enabled ? guarded('friends', readFriends, [] as RawFriend[]) : [];
        return { list, key: friendsKey(list) };
    });
    useEffect(() => {
        if (!enabled) return undefined;
        const timer = setInterval(() => {
            if (pageHidden()) return;
            const list = guarded('friends', readFriends, null as RawFriend[] | null);
            if (!list) return;
            const key = friendsKey(list);
            setState((old) => (old.key === key ? old : { list, key }));
        }, FRIENDS_POLL_MS);
        return () => clearInterval(timer);
    }, [enabled]);
    return enabled ? state.list : NO_FRIENDS;
}

/** Friends' play sessions Home saw (memory only, for as long as Steam runs): the card's time in game and session length. */
let sessionsMemo: Sessions = {};
/** Steam's game Activity store, wrapped once (null where Steam has none). */
let activityMemo: ReturnType<typeof createFriendActivity> | null | undefined;
const friendActivitySource = () => (activityMemo === undefined ? (activityMemo = (() => { const s = steamActivity(); return s ? createFriendActivity(s, Date.now) : null; })()) : activityMemo);
/** The friend cards' clock: times ("45 min", "12 min ago") and achievements Steam loads later are re-read this often. */
const FRIEND_CARD_TICK_MS = 30_000;
function useTick(enabled: boolean, ms: number): number {
    const [tick, setTick] = useState(0);
    useEffect(() => {
        if (!enabled) return undefined;
        const timer = setInterval(() => { if (!pageHidden()) setTick((t) => t + 1); }, ms);
        return () => clearInterval(timer);
    }, [enabled, ms]);
    return tick;
}

/** The friend last-played cache for the session (loaded once, then kept in step with what Home observes). */
let lastGamesMemo: LastGames | null = null;

/**
 * Each friend's last seen game: read from the plugin cache, merged with the friends list as Steam shows it now
 * (a friend in a game, or with m_nAppIDLastSeenPlaying set) every time the live list changes, so a friend seen in a
 * game while Home is open is remembered; written back only when something changed.
 * Starts from the session memo (or empty) and never blocks or throws.
 */
/** The friends' last played games (a 7-day cache); not read while `enabled` is false (the Friends tab is off). */
function useFriendLastGames(raw: RawFriend[], enabled: boolean): LastGames {
    const [last, setLast] = useState<LastGames>(() => lastGamesMemo ?? {});
    useEffect(() => {
        if (!enabled) return undefined;
        let active = true;
        (async () => {
            const stored = lastGamesMemo ?? parseLastGames(await attempt('friend cache read', () => cache.get<unknown>(LAST_GAMES_KEY), null));
            const { map, changed } = observeLastGames(stored, raw, appName, Date.now());
            lastGamesMemo = map;
            if (changed) await attempt('friend cache write', () => cache.put(LAST_GAMES_KEY, map, TTL.friendLast), undefined);
            if (active && (changed || map !== last)) setLast(map);
        })().catch((error) => console.warn(`${LOG_PREFIX} Home: friend last played failed`, error));
        return () => {
            active = false;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [raw, enabled]);
    return last;
}

/**
 * Everything Spotlight Home shows, assembled from the pure shelf modules. Renders from Steam's stores and
 * the session/plugin caches first; HLTB, accent and recommendations fill in as they resolve. Never throws.
 * `focusIndex` is the selected recents item (L1/R1, bumper navigation); an index past the end keeps the last game (the Library card).
 */
export function useHomeData(focusIndex = 0): HomeData {
    const { wishlistDeals, homeRow, homeRowSort, cleanPage, feedTabs, infoSlots, recommendedRow, hltbTier } = useSettings();
    const { games, collection: rowCollection, settled: recentsSettled } = useRowGames(homeRow, homeRowSort);
    const focused = games.length > 0 ? games[Math.min(Math.max(0, focusIndex), games.length - 1)] : null;
    const appId = focused?.appId ?? null;

    const knownLang = peekSteamLanguage();
    const loadedLang = useAsync(knownLang ? null : 'lang', getSteamLanguage);
    const lang = knownLang ?? loadedLang;
    const locale = steamLanguageToLocale(lang ?? 'english');

    const detailsVersion = useAppDetailsVersion(appId);
    // What the background warm-up has learned (HowLongToBeat, achievement counts) for the games in the row: refreshes the chips.
    const [warmVersion, bumpWarm] = useWarmVersion();
    const gameIds = useMemo(() => games.map((g) => g.appId), [games]);
    // The selection once it has rested (SELECTION_SETTLE_MS); `resting` is the focused game when it has, null while
    // L1/R1 or Left/Right are still moving through games.
    const settledIndex = useSettled(focusIndex, SELECTION_SETTLE_MS);
    const settledId = games.length > 0 ? games[Math.min(Math.max(0, settledIndex), games.length - 1)].appId : null;
    const resting = settledId !== null && settledId === appId ? appId : null;
    const restNeighbours = useMemo(() => neighbourIds(gameIds, Math.max(0, settledIndex), HERO_PRELOAD_RADIUS), [gameIds, settledIndex]);
    useNeighbourDetails(restNeighbours);
    useAccentWarmup(gameIds, restNeighbours);
    const overrideVersion = useOverrideVersion();
    useWarmup(games, focusIndex, recentsSettled && games.length > 0, (id) => {
        const game = readGameInfo(overview(id), undefined);
        return { isShortcut: game.isShortcut, heroic: game.heroic };
    }, bumpWarm);
    // A new HowLongToBeat match for a game: what was remembered for the old one is dropped.
    const seenOverrides = useRef(overrideVersion);
    useEffect(() => {
        if (seenOverrides.current === overrideVersion) return;
        seenOverrides.current = overrideVersion;
        forgetHltb();
        bumpWarm();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [overrideVersion]);
    const info = useMemo(
        () => (appId === null ? null : guarded('game info', () => {
            // Steam's store has no achievement counts for a game it did not load itself; the details callback did carry them.
            return withKnownAchievements(readGameInfo(overview(appId), steam.appDetailsStore?.GetAppDetails?.(appId)));
        }, null)),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [appId, detailsVersion, warmVersion],
    );
    // Known already (the warm-up, or an earlier visit this session): shown at once, without waiting for the selection to rest.
    const warmedHltb = focused ? peekHltb(focused.appId) : undefined;
    // Only with HowLongToBeat in a slot, as the page asks (its chip is dropped otherwise).
    const hltbOn = usesStat(infoSlots, 'hltb');
    const liveHltb = useAsync(hltbOn && focused && info && resting !== null && !warmedHltb ? `hltb:${focused.appId}:${overrideVersion}` : null, async () => {
        const result = await lookupHltb({ appId: focused?.appId ?? 0, name: info?.name || focused?.name || '', isShortcut: info?.isShortcut ?? false });
        if (focused) rememberHltb(focused.appId, result);
        return result;
    });
    const hltb = warmedHltb ?? liveHltb;
    // The game's ProtonDB rating, once the selection rests (a shortcut's by the Steam game of its name: data/protonGame).
    // Kept for the session, so coming back to a game shows its chip at once.
    // Only with its chip switched on (Settings, off by default): off, nothing is asked of ProtonDB.
    const protonOn = usesStat(infoSlots, 'protondb');
    const proton = useProton(focused ? { appId: focused.appId, name: info?.name || focused.name, isShortcut: info?.isShortcut ?? false } : null, protonOn, !!info && resting !== null);
    // The selected game's description once it rests, for the open transition (Home draws it as it turns into the page's
    // Spotlight look; the Clean look has none). Kept in the session memo, which the page reads on its first frame.
    const warmedDescription = focused && lang ? peekDescription(focused.appId, lang) : undefined;
    const liveDescription = useAsync(
        !cleanPage && focused && info && lang && resting !== null && !warmedDescription ? `desc:${focused.appId}:${lang}` : null,
        async () => {
            if (!focused || !info || !lang) return null;
            const text = info.isShortcut
                ? await getShortcutDescription({ name: info.name || focused.name, heroic: info.heroic }, lang)
                : await getDescription(focused.appId, lang);
            if (text) rememberDescription(focused.appId, lang, text);
            return text;
        },
    );
    const description = cleanPage ? null : (warmedDescription ?? liveDescription ?? null);
    const knownSource = info ? peekSourceLabel(info.appId, info.isShortcut) : undefined;
    const fetchedSource = useAsync(info && knownSource === undefined ? `src:${info.appId}` : null, () =>
        getSourceLabel(info?.appId ?? 0, info?.isShortcut ?? false, undefined, heroicStoreLabel(info?.heroic ?? null)),
    );
    const source = knownSource ?? fetchedSource;
    // Unifideck's or Lutris's own play time for the selected game once it rests (one request, cached), for their games only.
    const launcher = useLauncherPlaytime(focused ? focused.appId : null, info?.isShortcut ?? false, info?.lutris ?? null, resting !== null);
    // A known accent changes on the step itself; an unknown one is looked up once the selection rests (accentNow), and
    // useAccentWarmup makes most of them known beforehand.
    const accent = useAccent(appId, resting);

    // Steam's own play time, by the game page's rule on Steam's live overview and details. A shortcut's is only in its details;
    // memoPlaytime (kept as useAppDetailsVersion loads them; #52) stands in until Steam has them, the row's copy until it has an overview.
    const steamMinutes = focused
        ? steamPlayedMinutes(
            overview(focused.appId),
            guarded('details', () => steam.appDetailsStore?.GetAppDetails?.(focused.appId), undefined),
            memoPlaytime(focused.appId),
            focused.playedMinutes,
        )
        : 0;
    const playedMinutes = focused ? mergePlaytime({ minutes: steamMinutes, lastPlayed: focused.lastPlayed }, launcher).minutes : 0;
    const nowSeconds = Math.floor(Date.now() / 1000);
    const chips = useMemo(() => {
        if (!focused) return [];
        const merged = mergePlaytime({ minutes: steamMinutes, lastPlayed: focused.lastPlayed }, launcher);
        const isNew = focused.isNew && !(launcher?.lastPlayed);
        return guarded('game chips', () => gameChips({
            playedMinutes: merged.minutes,
            achievements: info?.achievements ?? null,
            lastPlayed: merged.lastPlayed,
            hltbMainHours: hltb?.status === 'found' ? hltb.times.main : null,
            hltbTimes: hltb?.status === 'found' ? hltb.times : null,
            hltbTier,
            addedAt: isNew ? focused.addedAt : undefined,
            protonTier: proton?.status === 'found' ? proton.tier : null,
            metacritic: info?.metacritic ?? null,
            slots: infoSlots,
        }, nowSeconds, locale), []);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [focused, info, hltb, proton, locale, launcher, detailsVersion, infoSlots, hltbTier]);
    const featuredFacts = useMemo((): FeaturedFacts | null => {
        if (!focused || !info) return null;
        return guarded('featured facts', () => ({
            proton,
            achievements: infoSlots.featured === 'achievements' ? knownAchievementFacts(focused.appId, pageAchievementFacts(steam.appDetailsStore?.GetAppDetails?.(focused.appId), info.isShortcut)) : undefined,
            playTime: playFactsOf(focused.appId, overview(focused.appId), { minutes: playedMinutes, lastPlayed: mergePlaytime({ minutes: 0, lastPlayed: focused.lastPlayed }, launcher).lastPlayed }, info.isShortcut),
            // The app details only when ProtonDB is featured (its caption names Steam's compatibility tool).
            compat: steamCompatOf(overview(focused.appId), infoSlots.featured === 'protondb' ? steam.appDetailsStore?.GetAppDetails?.(focused.appId) : undefined, info.isShortcut),
            ...(infoSlots.featured === 'metacritic' ? { metacritic: { score: info.metacritic ?? null, library: libraryMetacriticScores((globalThis as { collectionStore?: unknown }).collectionStore) } } : {}),
        }), null);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [focused, info, proton, playedMinutes, launcher, detailsVersion, infoSlots]);
    // The launcher knows a last played Steam does not: such a game is no longer "new to library".
    const focusedIsNew = focused?.isNew === true && !launcher?.lastPlayed;
    const lastPlayedLabel = focused
        ? guarded('last played', () => {
            const when = focusedIsNew ? focused.addedAt : mergePlaytime({ minutes: 0, lastPlayed: focused.lastPlayed }, launcher).lastPlayed;
            // Never played (a collection's game): no date, the eyebrow says so (homeView.eyebrowText).
            return when > 0 ? formatLastPlayed(when, nowSeconds, locale) : null;
        }, null)
        : null;

    const library = useMemo(
        () => guarded('library chips', () => libraryChips({ ...readLibraryCounts(), storageBytes: readStorageBytes() }, locale), []),
        [locale],
    );
    // A feed tab that is off (settings feedTabs) loads nothing. What's new is read once per mount, and again when its
    // tab is turned back on while Home is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    const news = useMemo(() => (feedTabs.news ? guarded('what\'s new', () => mapWhatsNew(readWhatsNew(), appName, nowSeconds), []) : []), [feedTabs.news]);
    const updated = useRecentlyUpdated(feedTabs.news);
    const rawFriends = useLiveFriends(feedTabs.friends);
    const lastGames = useFriendLastGames(rawFriends, feedTabs.friends);
    const friendTick = useTick(feedTabs.friends, FRIEND_CARD_TICK_MS);
    const sessions = useMemo(() => (sessionsMemo = guarded('friend sessions', () => observeSessions(sessionsMemo, rawFriends, Date.now()), sessionsMemo)), [rawFriends]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
    const friends = useMemo(() => guarded('friends', () => mapFriends(rawFriends, appName, 10, lastGames, sessions, Date.now()), []), [rawFriends, lastGames, sessions, friendTick]);
    // The achievement line: the friend's unlocks in the card's game, from Steam's own game Activity store (asked for at most every 5 min per game).
    // eslint-disable-next-line react-hooks/exhaustive-deps
    const friendActivity = useMemo(() => guarded('friend activity', () => {
        const activity = friendActivitySource();
        if (!activity) return {};
        const gameOf = (c: FriendCard) => c.appId ?? c.lastAppId ?? 0;
        activity.want([...new Set(friends.map(gameOf).filter((id) => id > 0))]);
        const out: Record<string, string> = {}, now = Date.now();
        for (const c of friends) {
            const line = achievementLine(activity.get(gameOf(c), c.accountId), now);
            if (line) out[c.steamId] = line;
        }
        return out;
    }, {} as Record<string, string>), [friends, friendTick]);
    const friendsOnline = useMemo(() => guarded('online friends', () => onlineCount(rawFriends), 0), [rawFriends]);
    // Recomputed only when the live friends list or the last-played cache changes (both keep their identity otherwise).
    // Steam's own list first; the derived one (live games and the 7-day cache) only when Steam's is missing or empty.
    const steamTrending = useSteamTrending(feedTabs.friends);
    const derivedTrending = useMemo(() => (feedTabs.friends ? guarded('trending', () => trendingGames(rawFriends, lastGames, appName, inLibrary, Date.now()), []) : []), [rawFriends, lastGames, feedTabs.friends]);
    const trending = steamTrending && steamTrending.length > 0 ? steamTrending : derivedTrending;
    const { cards: recommended, deals } = useRecommended(games, wishlistDeals, feedTabs.recommended);
    const calendar = useCalendar(feedTabs.recommended && recommendedRow === 'calendar', locale);

    const focusedRunning = appId !== null && isRunning(appId);
    const { download, installed: installedNow, status: pillStatus } = useDownload(appId, focused?.installed ?? false);
    const focusedLive = useMemo(() => (focused && focused.installed !== installedNow ? { ...focused, installed: installedNow } : focused), [focused, installedNow]);

    // Read on each render (detailsVersion re-renders when Steam loads the details): a shortcut has none.
    const spaceRequired = focused && !info?.isShortcut ? guarded('space required', () => spaceRequiredOf(focused.appId, steam.appDetailsStore?.GetAppDetails?.(focused.appId)), undefined) : undefined;
    return { games, recentsSettled, focused: focusedLive, focusedRunning, download, pillStatus, detailsVersion, locale, lastPlayedLabel, focusedIsNew, rowCollection, chips, hltb, description, playedMinutes, featuredFacts, spaceRequired, source, libraryChips: library, accent, news, updated, friends, friendsOnline, friendActivity, trending, recommended, deals, calendar };
}
