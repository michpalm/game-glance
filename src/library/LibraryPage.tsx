import { DialogButton, Focusable, Menu, MenuItem, Navigation, showContextMenu } from '@decky/ui';
import { CHEVRON_LEFT, CHEVRON_RIGHT } from '../contextMenus/icons';
import { backOnCancel } from '../contextMenus/pageCancel';
import { Component, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ComponentType, type ReactNode } from 'react';
import { LOG_PREFIX } from '../constants';
import { settings, useSettings } from '../data/settings';
import { NAV_MAINTAIN_X } from '../home/focusZones';
import { useProton } from '../data/useProton';
import type { ProtonResult } from '../data/protondb';
import { browserStores, capsuleParts, capsuleUrls, customArtVersion, heroUrls } from '../home/artwork';
import { isSquareArt, knownSquare, rememberSquare } from '../home/coverLook';
import { knownLogo, type LogoChoice } from '../home/logo';
import { logoList, resolveLogo } from '../home/logoArt';
import { logoStyle } from '../components/GameTitle';
import { memoAchievements } from '../home/detailsMemo';
import { peekHltb } from '../home/warmup';
import { takeSteamFocus } from '../home/steamFocus';
import { useWarmup } from '../home/useWarmup';
import { Bar, Fact, PageFrame, Pill, shoulderHandler, Tabs, type KitTab } from '../pageKit/PageKit';
import { routeSource, type RouteSource } from '../search/steam';
import { ensureNativeReset, gateChoice, libraryProtonWanted } from './libraryGate';
import { glance, type Glance, type KnownStats } from './libraryFacts';
import { buildTabs, collectionsOf, nextSort, SORT_LABELS, tabGames, warmPriority, type LibGame, type LibrarySnapshot, type RouteChoice, type SortKey, type TabKey } from './libraryModel';
import { initialTab, libraryMemory, restoreFocus } from './libraryState';
import { libraryStyles } from './libraryStyles';
import { sharedLibraryBindings, type LibraryBindings } from './steamLibrary';
import { useSettled } from './useSettled';
import { homeCanvas } from '../home/scale';
import { titleScale } from '../home/titleSize';
import { libraryMenuRows, toggleLibraryStat, type LibraryStatId } from './libraryStats';
import { libraryCover, type LibraryCoverArt } from './libraryCover';
import { ValueMark, ValueSuffix } from '../home/ProtonMark';
import { warmProton, type ProtonWarmDeps } from '../home/warmup';
import { knownSpace, warmSpace, type SpaceWarmDeps } from './librarySpace';
import { protonGames } from '../data/protonGame';
import { protonKnown, seedProton } from '../data/useProton';
import { memoSpaceRequired } from '../home/detailsMemo';
import { readSteamProgress, requestSteamProgress } from './steamAchievements';
import { openGameMenu } from '../home/gameMenu';

type AnyComponent = ComponentType<Record<string, unknown>>;
const Button = DialogButton as unknown as AnyComponent;
const Area = Focusable as unknown as AnyComponent;

/** The covers' grid (mock-up L11): 13 covers of 120 × 180 units a row at the smallest; only rows near the highlight are mounted. */
export const GRID = { cols: 13, coverW: 120, coverH: 180, gap: 14, windowRowsBefore: 3, windowRowsAfter: 4 };

export interface LibraryGrid { cols: number; coverW: number; coverH: number; gap: number }

/**
 * 10 covers a row, lined up with the tabs on both sides (Michael, 2026-11-27, round 3: bigger covers; the footer may cut
 * the second row, which shows there is more). The page's units follow the window's width, so this holds on every screen.
 * Kept a function of the window so a later size rule needs no change at its callers. Pure.
 */
export function libraryGrid(_width: number, _height: number): LibraryGrid {
    return { cols: 10, coverW: 158, coverH: 238, gap: 16 };
}
const DEFAULT_GRID = libraryGrid(1920, 1080);
/** The Library shows hero/logo art, achievements and HowLongToBeat only (ProtonDB follows Home's Game info slot rule). */
const LIBRARY_WARM = { pills: false, cardArt: false, descriptions: false, players: false };

/** The rows to mount around the highlighted cover; `last` is -1 for an empty list. */
export function visibleRows(focusIndex: number, total: number, cols: number = GRID.cols): { first: number; last: number } {
    const lastRow = Math.ceil(total / cols) - 1;
    if (lastRow < 0) return { first: 0, last: -1 };
    const row = Math.min(lastRow, Math.max(0, Math.floor(focusIndex / cols)));
    return { first: Math.max(0, row - GRID.windowRowsBefore), last: Math.min(lastRow, row + GRID.windowRowsAfter) };
}

interface Box { top: number; bottom: number }
/**
 * Scrolls the grid just enough to show a focused cover with room for its ring (`pad` px). Steam's own focus scrolling
 * did not follow upward moves here (PS5 check 2026-11-19: the highlight went above the grid's view), so the cover asks.
 */
export function keepCoverInView(grid: { scrollTop: number; getBoundingClientRect(): Box } | null | undefined, cover: { getBoundingClientRect(): Box }, pad: number, bottomPad = pad): void {
    if (!grid) return;
    const g = grid.getBoundingClientRect(), c = cover.getBoundingClientRect();
    if (c.top < g.top + pad) grid.scrollTop -= g.top + pad - c.top;
    else if (c.bottom > g.bottom - bottomPad) grid.scrollTop += c.bottom - (g.bottom - bottomPad);
}
const RING_ROOM = 10;
/** How long the Library waits after a move before it shows the focused game's art and facts (150 before 2026-12-15: Michael asked for a faster swap). */
export const LIBRARY_ART_SETTLE_MS = 90;
/** The games whose logos are looked up when `index` is focused: it, then the next and the previous. Pure. */
export function logoAhead(games: readonly { appId: number }[], index: number): number[] {
    const at = (i: number) => games[i]?.appId;
    return [at(index), at(index + 1), at(index - 1)].filter((id): id is number => typeof id === 'number' && !!games[index]);
}
type ImageCtor = new () => { src: string; decoding: string; decode?: () => Promise<void> };
/** Starts loading and decoding `url` off screen (nothing for no url). `Img`: the Image constructor (a stand-in in tests). */
export function preloadHero(url: string | undefined, Img: ImageCtor | undefined = (globalThis as { Image?: ImageCtor }).Image): void {
    if (!url || !Img) return;
    const img = new Img();
    img.decoding = 'async';
    img.src = url;
    img.decode?.().catch(() => undefined);
}
/**
 * How far below the grid's top a focused cover stays: the ring's room below the glow room (the grid's top padding is 6 px
 * plus that room, libraryStyles GLOW_ROOM), so no row is kept under the tabs (PS5, 2026-12-15). Pure.
 */
export function coverTopRoom(gridPaddingTopPx: number): number {
    return Number.isFinite(gridPaddingTopPx) ? Math.max(0, gridPaddingTopPx - 6) + RING_ROOM : RING_ROOM;
}
/** The grid runs under Steam's footer: a focused cover stays this many page units above the screen's bottom (PS5 check). */
/** Michael: 120 jumped too far; 52 let the 10-a-row highlight cut into the footer (PS5, 2026-11-27): the bar's ~45 units, the ring and air. */
export const LIBRARY_FOOTER_ROOM = 76;
const FOOTER_ROOM = LIBRARY_FOOTER_ROOM;
type Win = { innerWidth: number; innerHeight: number; document: { elementFromPoint(x: number, y: number): unknown } };
type Measured = { getBoundingClientRect(): { top: number; height: number }; parentElement: Measured | null };
/**
 * Room for Steam's footer: the bar as Steam draws it (its height does not follow the page's width: on the Ally handheld
 * it is 40 of 466 px, more than the scaled 33, and covers cut into it; Michael, 2026-11-29), plus air for the ring; never
 * less than the scaled room checked on the TV and PS5.
 */
export function footerRoomPx(win: Win | null | undefined): number {
    const w = win?.innerWidth ?? 1920, h = win?.innerHeight ?? 1080;
    const scaled = Math.round(FOOTER_ROOM * (w / 1920));
    try {
        let at = win?.document.elementFromPoint(w / 2, h - 4) as Measured | null;
        let top: number | null = null;
        // The outermost box at the bottom that is still a bar (under a third of the screen tall).
        for (; at; at = at.parentElement) {
            const r = at.getBoundingClientRect();
            if (r.height >= h / 3) break;
            top = r.top;
        }
        return top === null ? scaled : Math.max(scaled, Math.round(h - top + 10));
    } catch { return scaled; }
}

/** An image tried url by url (as Downloads' FallbackImg), loaded lazily; `fallback` once none loads. */
export function CoverImg({ urls, className, alt = '', fallback = null, lazy = false, onLoaded }: { urls: string[]; className?: string; alt?: string; fallback?: ReactNode; lazy?: boolean; onLoaded?(url: string, natural: { width: number; height: number }): void }) {
    const [at, setAt] = useState(0);
    const src = urls[at];
    if (!src) return <>{fallback}</>;
    return <img className={className} src={src} alt={alt} loading={lazy ? 'lazy' : undefined} onError={() => setAt(at + 1)}
        onLoad={onLoaded ? (e) => { const img = e.currentTarget; onLoaded(src, { width: img.naturalWidth, height: img.naturalHeight }); } : undefined} />;
}

export interface CollectionTile { key: TabKey; name: string; count: number }
export interface LibraryViewProps {
    /** The covers' size and count a row (libraryGrid, from the window); the 16:9 grid when absent. */
    grid?: LibraryGrid;
    /** The title's scale in the Library's units (libraryLogoScale: Home's size times Title size). */
    logoScale?: number;
    /** Collections are shown (settings libraryCollections): their row keeps its height even when empty. */
    collectionsRow?: boolean;
    tabs: KitTab[];
    tab: TabKey;
    games: LibGame[];
    focusIndex: number;
    /** The highlighted game once the highlight has rested; its hero and facts are drawn. */
    settled: LibGame | null;
    previous?: LibGame | null;
    glance: Glance | null;
    collectionTiles: CollectionTile[];
    /** The active sort's name, shown beside the tabs (X changes it). */
    sortLabel: string;
    hero(appId: number): { urls: string[]; soft: boolean };
    cover(appId: number): string[];
    /** The cover's art with its fit (library/libraryCover: a square custom cover never cut); `cover` alone when absent. */
    coverArt?(appId: number): LibraryCoverArt;
    /** Custom art still to be measured has loaded at this size. */
    onMeasured?(appId: number, url: string, natural: { width: number; height: number }): void;
    onTab(key: TabKey): void;
    onFocus(index: number): void;
    onOpen(game: LibGame): void;
    onSort(): void;
    onOptions(): void;
    onBack(): void;
    /** ≡ on a cover: Steam's own menu for that game, as Steam's Library opens it. */
    onGameMenu(game: LibGame, anchor: unknown): void;
}

function HeroArt({ game, hero, under = false }: { game: LibGame; hero: LibraryViewProps['hero']; under?: boolean }) {
    const art = hero(game.appId);
    return <div className={`gg-library-hero-layer${art.soft ? ' gg-library-hero-soft' : ''}${under ? ' gg-library-under' : ''}`}>
        <CoverImg className="gg-library-hero-img" urls={art.urls} />
    </div>;
}

export const LIBRARY_HERO_FADE_MS = 260;

/** The logo's class: a dark one (measured luma under .3) gets a light lift so it reads on dark art. */
export const logoClass = (luma: number | undefined) => (luma !== undefined && luma < .3 ? 'gg-library-logo gg-library-logo-dark' : 'gg-library-logo');
/** Home draws logos at 560 × 180 on its 1440-wide canvas; before the window is known the Library uses 0.8 of that in its 1920 units. */
export const LIBRARY_LOGO_SCALE = 0.8;
/** Home's logo box height in its canvas units (560 × 180). */
const LOGO_BOX_H = 180;

/**
 * The Library's title at Home's and the game page's size (Michael, PS5 2026-11-27), times the Title size setting
 * (`titleK`, home/titleSize): Home's canvas scale expressed in the Library's 1920-wide units. Pure.
 */
export function libraryLogoScale(width: number, height: number, titleK: number): number {
    if (!(width > 0 && height > 0)) return LIBRARY_LOGO_SCALE;
    return (homeCanvas(width, height).scale / (width / 1920)) * (Number.isFinite(titleK) && titleK > 0 ? titleK : 1);
}
const libraryUnit = (n: number) => `calc(var(--gg-d,1px) * ${n})`;

/**
 * The game's logo the way Home draws it (home/logoArt, GameTitle.logoStyle): cropped to its visible part and sized by
 * area, so a logo floating in a big transparent file is not drawn small; the name while none is found.
 */
export function LibraryLogo({ appId, name, scale = LIBRARY_LOGO_SCALE }: { appId: number; name: string; scale?: number }) {
    const list = useMemo(() => logoList(appId), [appId]);
    const known = knownLogo(appId, list.key);
    const [found, setFound] = useState<{ appId: number; choice: LogoChoice | null } | null>(null);
    useEffect(() => {
        if (known !== undefined) return undefined;
        let live = true;
        resolveLogo(appId, list).then(choice => { if (live) setFound({ appId, choice }); });
        return () => { live = false; };
    }, [appId, list.key]);
    const choice = known !== undefined ? known : found?.appId === appId ? found.choice : undefined;
    const slot = { height: libraryUnit(Math.round(LOGO_BOX_H * scale * 10) / 10) };
    if (choice === undefined) return <div className="gg-library-logo-slot" style={slot} />;
    if (choice === null) return <div className="gg-library-logo-slot" style={slot}><h2 className="gg-library-name" style={{ fontSize: libraryUnit(Math.round(55 * scale * 10) / 10) }}>{name}</h2></div>;
    return <div className="gg-library-logo-slot" style={slot}>
        <img className={logoClass(choice.luma)} style={logoStyle(choice, libraryUnit, scale)} src={choice.src ?? choice.url} alt={name} crossOrigin="anonymous" />
    </div>;
}

function GlanceView({ game, glance, logoScale, collectionsRow = false }: { game: LibGame; glance: Glance | null; logoScale?: number; collectionsRow?: boolean }) {
    return <div className="gg-library-glance" key={game.appId}>
        <LibraryLogo appId={game.appId} name={game.name} scale={logoScale} />
        {glance && (glance.progress.length > 0 || glance.facts.length > 0) && <div className="gg-library-groups">
            {glance.progress.length > 0 && <div className="gg-library-progress">
                {glance.progress.map(line => <div className="gg-library-line" key={line.label}>
                    <span className="gg-library-line-head"><span className="gg-pk-fact-label">{line.label}</span><span className="gg-pk-fact-value">{line.value}</span></span>
                    <Bar ratio={line.ratio} />
                </div>)}
            </div>}
            {glance.facts.length > 0 && <div className="gg-library-facts">{glance.facts.map(f => f.tone
                ? <span className="gg-pk-fact" key={f.label}><span className="gg-pk-fact-label">{f.label}</span>
                    <span className="gg-pk-fact-value gg-library-tone" data-tone={f.tone}><span className="gg-library-mark" aria-hidden="true"><ValueMark tone={f.tone} /></span>{f.value}<ValueSuffix prefix="gg-library" suffix={f.suffix} /></span></span>
                : <Fact key={f.label} label={f.label} value={f.value} />)}</div>}
        </div>}
        {/* While collections are shown, the row keeps its height for a game in none, so the title never moves (Michael, PS5 2026-11-27). */}
        {glance && (glance.collections.length > 0 || collectionsRow) && <div className="gg-library-pills">{glance.collections.map(c => <Pill key={c}>{c}</Pill>)}</div>}
    </div>;
}

/** Game Glance's Library (mock-up L11): the highlighted game's hero and facts, the tabs, then the covers. */
export function LibraryPageView(p: LibraryViewProps) {
    const coverArtView = (game: LibGame) => {
        const name = <span className="gg-library-cover-name">{game.name}</span>;
        const art = p.coverArt?.(game.appId) ?? { urls: p.cover(game.appId), fit: 'crop' as const };
        if (art.fit === 'whole' && art.urls[0]) return <>
            <img className="gg-library-cover-blur" src={art.urls[0]} alt="" loading="lazy" />
            <img className="gg-library-cover-whole" src={art.urls[0]} alt="" loading="lazy" />
        </>;
        const measure = art.measure;
        return <CoverImg urls={art.urls} lazy alt="" fallback={name}
            onLoaded={measure && p.onMeasured ? (url, natural) => { if (measure.includes(url)) p.onMeasured?.(game.appId, url, natural); } : undefined} />;
    };
    const coverButton = (game: LibGame, index: number) => <Button key={game.appId} className="gg-library-cover" data-gg-focus={`library:${game.appId}`}
        onClick={() => p.onOpen(game)} onOKActionDescription="Game page" onSecondaryButton={p.onSort} onSecondaryActionDescription="Sort"
        onMenuButton={(evt: { currentTarget?: unknown } | undefined) => p.onGameMenu(game, evt?.currentTarget)} onMenuActionDescription="Game options"
        onFocus={(evt: { currentTarget?: HTMLElement } | undefined) => {
            const el = evt?.currentTarget;
            if (el) {
                const gridEl = el.closest<HTMLElement>('.gg-library-grid');
                const view = el.ownerDocument?.defaultView;
                const padTop = gridEl && view ? parseFloat(view.getComputedStyle(gridEl).paddingTop) : Number.NaN;
                keepCoverInView(gridEl, el, coverTopRoom(padTop), footerRoomPx(view as unknown as Win));
            }
            p.onFocus(index);
        }} aria-label={game.name}>
        {coverArtView(game)}
    </Button>;
    const grid = p.grid ?? DEFAULT_GRID;
    const rowH = grid.coverH + grid.gap;
    const { first, last } = visibleRows(p.focusIndex, p.games.length, grid.cols);
    const rows: ReactNode[] = [];
    for (let r = first; r <= last; r++) {
        const start = r * grid.cols;
        rows.push(<Area key={r} className="gg-library-row" flow-children="row" navEntryPreferPosition={NAV_MAINTAIN_X}>{p.games.slice(start, start + grid.cols).map((g, i) => coverButton(g, start + i))}</Area>);
    }
    const lastRow = Math.ceil(p.games.length / grid.cols) - 1;
    const tiles = p.tab === 'collections';
    const shown = p.settled ? (p.previous && p.previous.appId !== p.settled.appId ? [p.previous, p.settled] : [p.settled]) : [];
    return <PageFrame className="gg-library" title="Library" onBack={p.onBack} onOptions={p.onOptions} optionsLabel="Options"
        onButtonDown={shoulderHandler(p.tabs.map(t => t.key), p.tab, key => p.onTab(key as TabKey))}
        backdrop={<>
            <style>{libraryStyles}</style>
            {p.settled && !tiles ? <>
                <div className="gg-library-backdrops">{shown.map(g => p.hero(g.appId).urls[0] && <div key={g.appId} className={g === p.settled ? 'gg-pk-backdrop' : 'gg-pk-backdrop gg-library-under'} style={{ backgroundImage: `url("${p.hero(g.appId).urls[0]}")` }} />)}</div>
                <div className="gg-library-floor" />
                <div className="gg-library-hero">
                    {shown.map(g => <HeroArt key={g.appId} game={g} hero={p.hero} under={g !== p.settled} />)}
                    <div className="gg-library-hero-shade" />
                </div>
            </> : <div className="gg-pk-shade" />}
        </>}>
        {p.settled && !tiles && <GlanceView game={p.settled} glance={p.glance} logoScale={p.logoScale} collectionsRow={p.collectionsRow} />}
        <div className="gg-library-tabs">
            <Tabs tabs={p.tabs} active={p.tab} onChange={key => p.onTab(key as TabKey)} />
            {<span className="gg-library-sort"><span className="gg-library-glyph" aria-hidden="true">X</span>{p.sortLabel}</span>}
        </div>
        <div className="gg-library-gridclip">
        <Area className="gg-library-grid" flow-children="column" style={{ '--gg-cover-w': String(grid.coverW), '--gg-cover-h': String(grid.coverH), '--gg-cover-gap': String(grid.gap) }}>
            {tiles
                ? <Area className="gg-library-row" flow-children="row">{p.collectionTiles.map(t => <Button key={t.key} className="gg-library-col" data-gg-focus={`library:${t.key}`}
                    onClick={() => p.onTab(t.key)} onOKActionDescription="Open">
                    <span className="gg-library-col-name">{t.name}</span><span className="gg-library-col-count">{`${t.count} games`}</span>
                </Button>)}</Area>
                : <>
                    {first > 0 && <div className="gg-library-spacer" style={{ height: `calc(var(--gg-d,1px) * ${first * rowH})` }} />}
                    {rows}
                    {last < lastRow && <div className="gg-library-spacer" style={{ height: `calc(var(--gg-d,1px) * ${(lastRow - last) * rowH})` }} />}
                </>}
        </Area>
        </div>
    </PageFrame>;
}

/**
 * The Library's Options (△), in the look of Game Glance's game menu (Michael, 2026-11-29): the same rows, checks and
 * chevrons, and a page of its own for the stats (Back returns to the menu), as the game menu's Collections page.
 * Steam's MenuItem with bInteractableItem keeps the menu open, so a press updates it in place.
 */
/** Steam's MenuItem takes a className (the game menu's rows use it); Decky's typing does not list it. MenuRoot: no label row. */
const Item = MenuItem as unknown as ComponentType<Record<string, unknown>>;
const Root = Menu as unknown as ComponentType<Record<string, unknown>>;
export type OptionsPage = 'main' | 'stats';
export function LibraryOptionsView(p: { page: OptionsPage; stats: readonly LibraryStatId[]; collections: boolean; onPage(page: OptionsPage): void; onNative(): void; onToggle(id: LibraryStatId): void; onCollections(on: boolean): void }) {
    const { title, rows } = libraryMenuRows(p.stats);
    const check = (on: boolean) => <span className={`gg-gm-chk${on ? ' on' : ''}`} />;
    if (p.page === 'stats') return <Root label={null} cancelText="Close">
        <div className="gg-gm gg-gm-pagehead">{CHEVRON_LEFT}<div><div className="gg-gm-eyebrow">Library</div><div className="gg-gm-title">{title}</div></div></div>
        <Focusable className="gg-gm-page" flow-children="column" preferredFocus onCancel={backOnCancel(() => p.onPage('main'))}>
            {rows.map(r => <Item key={r.id} className="gg-gm-row" bInteractableItem disabled={r.disabled} onClick={() => p.onToggle(r.id)}>
                {check(r.on)}<span className="gg-gm-label">{r.label}</span>
            </Item>)}
        </Focusable>
    </Root>;
    const shown = rows.filter(r => r.on).length;
    return <Root label={null} cancelText="Close">
        <div className="gg-gm gg-gm-pagehead"><div><div className="gg-gm-eyebrow">Game Glance</div><div className="gg-gm-title">Library</div></div></div>
        <Item className="gg-gm-row" onSelected={p.onNative}><span className="gg-gm-label">Steam's library</span></Item>
        <Item className="gg-gm-row" bInteractableItem onClick={() => p.onPage('stats')}>
            <span className="gg-gm-label">Stats shown</span><span className="gg-gm-end">{`${shown} of 6`}{CHEVRON_RIGHT}</span>
        </Item>
        <Item className="gg-gm-row" bInteractableItem onClick={() => p.onCollections(!p.collections)}>
            {check(p.collections)}<span className="gg-gm-label">Collections</span>
        </Item>
    </Root>;
}

/** The live menu: the same rows, following the settings as they change. */
function LiveLibraryOptions({ onNative }: { onNative(): void }) {
    const s = useSettings();
    const [page, setPage] = useState<OptionsPage>('main');
    return <LibraryOptionsView page={page} onPage={setPage} stats={s.libraryStats} collections={s.libraryCollections} onNative={onNative}
        onToggle={id => void settings.setLibraryStats(toggleLibraryStat(settings.get().libraryStats, id))}
        onCollections={on => void settings.setLibraryCollections(on)} />;
}

// ---- The live page ---------------------------------------------------------------------------------------------------

const steamHistory = () => (globalThis as { SteamUIStore?: { WindowStore?: { GamepadUIMainWindowInstance?: { History?: { location?: { pathname?: string }; listen?(fn: () => void): unknown } } } } })
    .SteamUIStore?.WindowStore?.GamepadUIMainWindowInstance?.History;
/** "Steam's library" resets on leaving the Library and its game pages; watching starts once Steam's history exists. */
export const watchNativeReset = () => ensureNativeReset(steamHistory);

function heroOf(appId: number): { urls: string[]; soft: boolean } {
    try {
        const hero = heroUrls(appId, browserStores);
        return hero.length > 0 ? { urls: hero, soft: false } : { urls: capsuleUrls(appId, browserStores), soft: true };
    } catch { return { urls: [], soft: false }; }
}
const coverOf = (appId: number) => { try { return capsuleUrls(appId, browserStores); } catch { return []; } };
/** The cover with its fit: a square custom cover (measured once per art version, coverLook) is never cut (libraryCover). */
const coverArtOf = (appId: number): LibraryCoverArt => {
    try {
        return libraryCover({ ...capsuleParts(appId, browserStores), square: knownSquare(appId, customArtVersion(appId, browserStores)) });
    } catch { return { urls: coverOf(appId), fit: 'crop' }; }
};

function focusKey(root: ParentNode | null | undefined, key: string): boolean {
    const el = root?.querySelector<HTMLElement>(`[data-gg-focus="${key}"]`);
    if (!el) return false;
    el.focus({ preventScroll: true });
    takeSteamFocus(el);
    return true;
}

/**
 * A game's required space: Steam's own details store first (it keeps every game it loaded; Game Glance's details memo
 * keeps 64, and warming the whole library pushed sizes out of it), then that memo. Positive numbers only; never throws.
 */
export function requiredSpace(store: { GetAppDetails?(appId: number): { lDiskSpaceRequiredBytes?: unknown } | null | undefined } | undefined,
    appId: number, memo: (appId: number) => number | undefined): number | undefined {
    try {
        const bytes = Number(store?.GetAppDetails?.(appId)?.lDiskSpaceRequiredBytes);
        if (bytes > 0) return bytes;
    } catch { /* Steam's store unavailable: the memo */ }
    const known = memo(appId);
    return known !== undefined && known > 0 ? known : undefined;
}
const steamDetailsStore = () => (globalThis as { appDetailsStore?: Parameters<typeof requiredSpace>[0] }).appDetailsStore;

function knownStats(game: LibGame | null, proton: ProtonResult | undefined): KnownStats {
    if (!game) return {};
    const known: KnownStats = {};
    const ach = readSteamProgress(undefined, game.appId) ?? memoAchievements(game.appId);
    if (ach) known.achievements = { achieved: ach.achieved, total: ach.total };
    const hltb = peekHltb(game.appId);
    if (hltb?.status === 'found' && hltb.times.main) known.hltbMainHours = hltb.times.main;
    if (proton?.status === 'found') known.protonTier = proton.tier;
    const required = requiredSpace(steamDetailsStore(), game.appId, id => knownSpace(id) ?? memoSpaceRequired(id));
    if (required) known.requiredBytes = required;
    return known;
}

/** The Steam games for the ProtonDB warm-up, in the warm order given (shortcuts go by their Steam match on the game page). */
export function protonWarmList(games: LibGame[]): number[] {
    return games.filter(g => !g.shortcut).map(g => g.appId);
}

/** The uninstalled Steam games for the Required space warm-up, in the warm order given. */
export function spaceWarmList(games: LibGame[]): number[] {
    return games.filter(g => !g.installed && !g.shortcut).map(g => g.appId);
}

const sleepMs = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

/** Game Glance's Library, live from Steam's library and Game Glance's caches (spec §5, §6). */
export function LibraryPage({ bindings, routeTab }: { bindings: LibraryBindings; routeTab: TabKey | null }) {
    const [snapshot, setSnapshot] = useState<LibrarySnapshot>(() => bindings.read() ?? { games: [], installedIds: [], collections: [] });
    const tabs = useMemo(() => buildTabs(snapshot), [snapshot]);
    const pickTab = (want: TabKey | null) => (want && tabs.some(t => t.key === want) ? want : tabs[0]?.key ?? 'all');
    const [tab, setTab] = useState<TabKey>(() => pickTab(initialTab(routeTab, libraryMemory.get())));
    const [sort, setSort] = useState<SortKey>(() => libraryMemory.get().sorts[tab] ?? 'lastPlayed');
    const games = useMemo(() => tabGames(snapshot, tab, sort), [snapshot, tab, sort]);
    // Every warm-up follows one order over all games (warmPriority), whatever the tab; it restarts only when the library does.
    const priority = useMemo(() => warmPriority(snapshot), [snapshot]);
    const priorityKey = useMemo(() => priority.map(g => g.appId).join(','), [priority]);
    const [focusIndex, setFocusIndex] = useState(() => restoreFocus(games, libraryMemory.get(), tab));
    useEffect(() => { libraryMemory.set({ entry: routeTab }); }, []); // the path this visit began with (set after render: the gate listens)
    const [, bump] = useState(0);
    const host = useRef<HTMLDivElement | null>(null);
    const grid = () => host.current?.querySelector<HTMLElement>('.gg-library-grid') ?? null;

    const settledIndex = useSettled(focusIndex, LIBRARY_ART_SETTLE_MS);
    // The focused game's art starts loading at once, so it is decoded by the time the move settles.
    const focusedGame = tab === 'collections' ? null : games[focusIndex] ?? null;
    useEffect(() => {
        if (!focusedGame) return;
        preloadHero(heroOf(focusedGame.appId).urls[0]);
        // Logos are looked up (loaded, cropped, measured) ahead too: with the faster art they came in late (Michael, 2026-12-15).
        for (const appId of logoAhead(games, focusIndex)) void resolveLogo(appId);
    }, [focusedGame?.appId]);
    const settled = tab === 'collections' ? null : games[settledIndex] ?? games[0] ?? null;
    const [previous, setPrevious] = useState<LibGame | null>(null);
    const shown = useRef(settled);
    useLayoutEffect(() => {
        const last = shown.current;
        shown.current = settled;
        if (!last || !settled || last.appId === settled.appId) return undefined;
        setPrevious(last);
        const timer = setTimeout(() => setPrevious(null), LIBRARY_HERO_FADE_MS);
        return () => clearTimeout(timer);
    }, [settled?.appId]);
    const settingsNow = useSettings();
    const proton = useProton(settled ? { appId: settled.appId, name: settled.name, isShortcut: settled.shortcut } : null, libraryProtonWanted(settingsNow.libraryStats), true);
    const facts = settled ? glance(settled, knownStats(settled, proton), collectionsOf(snapshot, settled.appId), new Date(), settingsNow.libraryStats, settingsNow.libraryCollections) : null;

    // All games warmed in warmPriority's order (centre 0: the list is already in order); nothing waits for the highlight.
    useWarmup(priority, 0, true, id => ({ isShortcut: snapshot.games.find(g => g.appId === id)?.shortcut ?? false, heroic: null }), () => bump(n => n + 1), LIBRARY_WARM);

    // ProtonDB ahead, for the whole tab from the highlight outward (Michael, PS5 check 2026-11-19), at once: the disk cache
    // first, then online one at a time as Home does. Only while ProtonDB is in a Game info slot (it sends the app id out).
    const protonWanted = libraryProtonWanted(settingsNow.libraryStats);
    useEffect(() => {
        if (!protonWanted || priority.length === 0) return undefined;
        let cancelled = false;
        const names = new Map(priority.map(g => [g.appId, g.name]));
        const asGame = (appId: number) => ({ appId, name: names.get(appId) ?? '', isShortcut: false });
        const deps: ProtonWarmDeps = {
            known: protonKnown, seed: seedProton, sleep: sleepMs, allowNetwork: () => settings.get().autoPreload,
            readCached: appId => protonGames.cachedOnly(asGame(appId)), prefetch: appId => protonGames.prefetch(asGame(appId)),
        };
        warmProton(protonWarmList(priority), deps, () => cancelled, () => bump(n => n + 1)).catch(() => undefined);
        return () => { cancelled = true; };
    }, [priorityKey, protonWanted]);

    // Achievements: Steam's own batched progress (as its Library asks), for the whole tab at once (Steam batches them).
    useEffect(() => {
        if (requestSteamProgress(undefined, protonWarmList(priority)) === 0) return undefined;
        const timer = setTimeout(() => bump(n => n + 1), 900);
        return () => clearTimeout(timer);
    }, [priorityKey]);

    // Required space: Steam's details for the tab's uninstalled games, nearest the highlight first. Home's achievements
    // warm-up skips a game whose achievements are cached, so its size would otherwise wait for the highlight.
    useEffect(() => {
        let cancelled = false;
        const deps: SpaceWarmDeps = {
            register: (appId, onDetails) => (globalThis as { SteamClient?: { Apps?: { RegisterForAppDetails?(id: number, cb: (d: unknown) => void): { unregister(): void } } } })
                .SteamClient?.Apps?.RegisterForAppDetails?.(appId, onDetails),
            sleep: sleepMs,
        };
        const missing = spaceWarmList(priority).filter(id => requiredSpace(steamDetailsStore(), id, knownSpace) === undefined);
        warmSpace(missing, deps, () => cancelled, () => bump(n => n + 1)).catch(() => undefined);
        return () => { cancelled = true; };
    }, [priorityKey]);

    const remember = () => {
        const at = games[focusIndex];
        const m = libraryMemory.get();
        libraryMemory.set({ tab, focus: at ? { ...m.focus, [tab]: at.appId } : m.focus, index: { ...m.index, [tab]: focusIndex }, scroll: { ...m.scroll, [tab]: grid()?.scrollTop ?? 0 } });
    };
    // First focus (and after a tab change): the remembered cover, else the first; the grid's remembered scroll.
    const placed = useRef<TabKey | null>(null);
    useLayoutEffect(() => {
        if (placed.current === tab) return;
        const el = grid();
        if (el) el.scrollTop = libraryMemory.get().scroll[tab] ?? 0;
        const at = games[focusIndex];
        const key = tab === 'collections' ? null : at ? `library:${at.appId}` : null;
        if (key ? focusKey(host.current, key) : focusKey(host.current, `tab:${tab}`)) placed.current = tab;
    });

    const onTab = (key: TabKey) => {
        if (key === tab) return;
        remember();
        const next = pickTab(key);
        const nextSortKey = libraryMemory.get().sorts[next] ?? 'lastPlayed';
        const fresh = bindings.read() ?? snapshot; // a tab change picks up installs and playtime since the page opened
        setSnapshot(fresh);
        setTab(next);
        setSort(nextSortKey);
        setFocusIndex(restoreFocus(tabGames(fresh, next, nextSortKey), libraryMemory.get(), next));
        libraryMemory.set({ tab: next });
    };
    // A new sort starts at the top: the first cover highlighted, the grid scrolled up (Michael, PS5 check 2026-11-19).
    const applySort = (next: SortKey) => {
        setSort(next);
        const m = libraryMemory.get();
        libraryMemory.set({ sorts: { ...m.sorts, [tab]: next }, index: { ...m.index, [tab]: 0 } });
        setFocusIndex(0);
        requestAnimationFrame(() => {
            const el = grid();
            if (el) el.scrollTop = 0;
            const g = tabGames(snapshot, tab, next)[0];
            if (g) focusKey(host.current, `library:${g.appId}`);
        });
    };
    const onOptions = () => showContextMenu(<LiveLibraryOptions onNative={() => { remember(); libraryMemory.set({ native: true }); }} />, host.current ?? undefined);

    const collectionTiles = tabs.filter(t => t.key.startsWith('col:')).map(t => ({ key: t.key, name: t.label, count: t.count ?? 0 }));
    // Two full rows, sized from the window (libraryGrid); again when the window changes size (docking, resolution).
    const [coverGrid, setCoverGrid] = useState(() => DEFAULT_GRID);
    const [windowSize, setWindowSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
    const logoScale = libraryLogoScale(windowSize.w, windowSize.h, titleScale(settingsNow.titleSize));
    useLayoutEffect(() => {
        const view = host.current?.ownerDocument?.defaultView;
        if (!view) return undefined;
        const measure = () => {
            try {
                const next = libraryGrid(view.innerWidth, view.innerHeight); setCoverGrid(g => (g.cols === next.cols && g.coverH === next.coverH ? g : next));
                setWindowSize(s => (s.w === view.innerWidth && s.h === view.innerHeight ? s : { w: view.innerWidth, h: view.innerHeight }));
            } catch { /* keep the last grid */ }
        };
        measure();
        view.addEventListener('resize', measure);
        return () => view.removeEventListener('resize', measure);
    }, []);
    return <div ref={host} style={{ height: '100%' }}>
        <LibraryPageView grid={coverGrid} logoScale={logoScale} collectionsRow={settingsNow.libraryCollections} tabs={tabs} tab={tab} games={games} focusIndex={focusIndex} settled={settled} previous={previous} glance={facts} collectionTiles={collectionTiles}
            hero={heroOf} cover={coverOf} coverArt={coverArtOf} onTab={onTab} onFocus={setFocusIndex}
            onMeasured={(appId, url, natural) => {
                try { rememberSquare(appId, customArtVersion(appId, browserStores), isSquareArt(natural) ? url : null); } catch { return; }
                if (isSquareArt(natural)) bump(n => n + 1); // a square one switches to Steam's tall cover (or whole) now
            }}
            onOpen={game => { remember(); Navigation.Navigate(`/library/app/${game.appId}`); }}
            sortLabel={SORT_LABELS[sort]} onSort={() => applySort(nextSort(sort))} onOptions={onOptions} onBack={() => { remember(); Navigation.NavigateBack(); }}
            onGameMenu={game => openGameMenu(game.appId, host.current?.querySelector<HTMLElement>(`[data-gg-focus="library:${game.appId}"]`))} />
    </div>;
}

/** A render failure shows Steam's Library for this visit (spec §8). */
class LibraryBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
    state = { failed: false };
    static getDerivedStateFromError() { return { failed: true }; }
    componentDidCatch(error: unknown) { console.error(`${LOG_PREFIX} Library render failed; showing Steam's`, error); }
    render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

let sharedRoute: RouteSource | null = null;
const libraryRoute = () => sharedRoute ??= routeSource(steamHistory as () => never);

/** Steam's `/library` route renders this: Game Glance's Library, or Steam's own element (spec §2). */
export function LibraryGate({ native, bindings = sharedLibraryBindings(), route = libraryRoute() }: { native: ReactNode; bindings?: LibraryBindings; route?: RouteSource }): ReactNode {
    watchNativeReset(); // Steam's history may not have existed when the plugin loaded
    const memory = useSyncExternalStore(libraryMemory.subscribe, libraryMemory.get);
    const path = useSyncExternalStore(route.subscribe, route.get);
    const enabled = useSettings().libraryPage;
    const snapshot = enabled && !memory.native ? bindings.read() : null;
    const last = useRef<RouteChoice | undefined>(undefined);
    const choice = gateChoice({ enabled, snapshot, path, native: memory.native }, last.current);
    last.current = choice;
    if (choice.kind === 'native') return native;
    return <LibraryBoundary fallback={native}><LibraryPage key={choice.tab ?? 'library'} bindings={bindings} routeTab={choice.tab} /></LibraryBoundary>;
}
