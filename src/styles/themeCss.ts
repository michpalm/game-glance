import { markColourRules, METACRITIC_COLOURS } from '../logic/metacritic';
import { CONTROL_EDGE } from './tokens';
import { logoShadow } from './logoShadow';
import { PROTON_COLOURS, PROTON_TIERS } from '../logic/protonTier';
import { DOWNLOAD_FILL_COLOR, DOWNLOAD_FILL_MS } from './downloadFill';
import { hoverRing, MOUSE_ATTR, NOT_MOUSE } from '../home/mouseMode';
import { DEFAULT_ACCENT, legibleAccent } from '../home/accent';
import { CLOUD_COLOURS, CLOUD_DOT, CLOUD_GLYPH_URL } from '../home/cloud';
import { ART_FILL_FILTER, EXPANDED_HEIGHT, EXPANDED_MASK, FIT_FADE, HeroFit, overFill, STANDARD_HERO_ASPECT } from '../home/heroFit';
import type { PageShading } from '../home/pageShading';
import { SHARP_SNAP, SIZE_FACTOR, defaultGrowth, homeCanvas } from '../home/scale';
import { TITLE_SCALE_VAR } from '../home/titleSize';
import { LOGO_BOX } from './logoBox';
import { LAUNCH_ART_CLASS } from './launchArt';
import { SCALE_UNIT_CSS } from './screenScale';
import { sourcePillIcon, sourcePillLook } from './sourcePill';
import { actionRadius, focusRing, frostSurface, labelText, TOKENS } from './tokens';
/** A button of Steam's own in the Play row's group (not Game Glance's music button). */
const STEAM_BUTTON = ':not(.gg-music-choice)';

export type ClassMap = Record<string, string | undefined> | undefined;

/** Steam class maps, looked up by module key (see styles/theme.ts). Verified live on 2026-10-02. */
export interface ThemeClasses {
    header: ClassMap; // appDetailsHeaderClasses: TopCapsule, BoxSizer
    details: ClassMap; // appDetailsClasses: InnerContainer, AppDetailsOverviewPanel
    overview: ClassMap; // overview panel module: Backdrop
    root: ClassMap; // app details root module: AppDetailsRoot, PlaySection, ActionRow, ActionButtonAndStatusPanel, AppButtons, AppDetailsContainer
    play: ClassMap; // playSectionClasses: StatusAndStats, MenuButton, CloudStatus*, OfflineMode
    launch?: ClassMap; // Steam's launch overlay module: Container, ConfigurationHeader, ControlOverviewContainer, LaunchStatus
    shared?: ClassMap; // the Play section's family library line module: Row, SharedLibrary
    transition?: ClassMap; // Steam's top-level page transition module: TopLevelTransition, Enter, EnterActive (its page-enter fade)
    footer?: ClassMap; // Steam's footer module: BasicFooter, FooterLegend (the button legend along the bottom of every page)
}

function cls(map: ClassMap, key: string): string | null {
    const name = map?.[key];
    return typeof name === 'string' && name.length > 0 ? `.${name}` : null;
}

/** The native source remains mounted; the restyled metadata row mirrors only a blocking explanation. */
export function nativeUnavailableMessageSelectors({ root, play }: ThemeClasses): { container: string | null; message: string | null } {
    const status = cls(play, 'StatusAndStats');
    const unavailable = cls(play, 'PermanentlyUnavailable');
    const label = cls(play, 'DetailsSectionStatus');
    return { container: cls(root, 'ActionRow'), message: status && unavailable && label ? `${status}${unavailable} ${label}` : null };
}

/**
 * A focused pill's scale: 4% taller as a focused circle, but only as much wider as a circle grows (its height's share), not
 * 4% of its width: a 340 wide pill grew 6.8 px each side and halved its gap to the circles (Michael: too narrow). Same on
 * Home's pill, the page's and Unifideck's. Pure.
 */
export function pillFocusScale(width: number, height: number): { x: number; y: number } {
    const f = PAGE_LAYOUT.focusScale;
    return { x: Math.round((1 + (height * (f - 1)) / width) * 100000) / 100000, y: f };
}

/** One CSS rule, or nothing if any Steam class it needs is missing (so a Steam update skips it). */
function rule(selectors: Array<string | null> | string | null, body: string): string {
    const list = Array.isArray(selectors) ? selectors : [selectors];
    if (list.length === 0 || list.some((s) => s === null)) return '';
    return `${list.join(', ')} {${body}}`;
}

const present = (list: Array<string | null>) => list.filter((s): s is string => s !== null);

/** The band under the Play row where `.gg-hero` is pinned. Tabs normally start below it. */
const CARD_BAND = 'calc(100vh - var(--gg-play-top) - var(--gg-row-h))';
/**
 * Steam inserts in-flow rows between the Play section and the tabs (Deck compatibility feedback).
 * Only a wrapper containing a populated Panel before the tabs counts as feedback. Steam also
 * mounts empty Panel placeholders there; styling those would remove the tabs' cards-band spacer
 * even when there is no feedback. Transfer that spacer to the first real row, then let later
 * rows and the tabs follow without a second spacer. Each feedback card has the same inset on
 * every side. The absolutely positioned cloud row is excluded.
 */
function cardBandClearance(playSection: string | null, tabs: string | null, cloud: string | null): string[] {
    if (!playSection || !tabs || !cloud) return [];
    const gap = `${playSection} ~ *:not(${cloud}):not(${tabs}):has(> .Panel:not(:empty)):has(~ ${tabs})`;
    const card = `${gap} > .Panel`;
    return [
        rule(gap, ` margin-top: ${CARD_BAND} !important; padding: calc(var(--gg-side) / 2) !important; box-sizing: border-box !important; `),
        rule(card, ` margin: 0 !important; width: auto !important; max-width: none !important; box-sizing: border-box !important; ${important(frostSurface('calc(16 * var(--gg-d, 1))'))} border: 1px solid rgba(255, 255, 255, 0.12) !important; border-radius: calc(16 * var(--gg-d, 1)) !important; `),
        rule(`${gap} ~ *:not(${cloud}):not(${tabs}):has(> .Panel:not(:empty)):has(~ ${tabs})`, ` margin-top: 0 !important; `),
        rule(`${gap} ~ ${tabs}`, ` margin-top: 0 !important; `),
    ];
}


/** A size in the theme's scale unit: `n` px on the handheld's 828×466 layout, larger on a TV (60% of the screen's growth; screenScale.ts). */
const u = (n: number) => `calc(${n} * var(--gg-u))`;

/**
 * A size from the design handoff, in its px, scaled exactly like Spotlight Home (home/scale.ts): the handoff's
 * 1440x810 canvas fills a 16:9 screen, its 1280x800 one a 16:10 screen (aspect 1.7 or less). The restyled title and
 * cards are Home's size on every screen, so Home's title block and the details title line up.
 */
const d = (px: number) => `calc(${px} * var(--gg-d))`;
/** A token recipe (`prop:value;prop:value`) with every declaration `!important`, as the page's restyle writes them. */
const important = (decls: string) => decls.split(';').filter(Boolean).map((x) => `${x} !important;`).join(' ');
/** Hover looks apply only in mouse mode (home/mouseMode). */
const HOVER = `html[${MOUSE_ATTR}]`;
/** Accent changes animate over 500 ms on every accent-coloured property, as on Home (handoff "Interactions & motion"). */
const ACCENT_MS = 500;

// The page's bottom scrims: the 1.1.1 one (for the cards) and the handoff's (scrim base rgb(5,7,10)) over it.
const SCRIM_BOTTOM = 'linear-gradient(0deg, rgba(8, 11, 15, 0.94) 0%, rgba(8, 11, 15, 0.6) 34%, transparent 60%)';
const HANDOFF_SCRIM_BOTTOM = 'linear-gradient(180deg, rgba(5, 7, 10, 0) 55%, rgba(5, 7, 10, 0.6) 100%)';
/**
 * The shading layers over the art for a Page shading mode (settings pageShading), top to bottom: one source for the game
 * page header's ::after and Home's .gh-scrim-page, so the open transition never changes the art's look.
 */
export function pageScrimLayers(mode: PageShading): readonly string[] {
    return mode === 'none' ? [] : [HANDOFF_SCRIM_BOTTOM, SCRIM_BOTTOM];
}
/** The mode's layers as one CSS background value (`none` without any). */
export function pageScrims(mode: PageShading): string {
    const layers = pageScrimLayers(mode);
    return layers.length ? layers.join(', ') : 'none';
}

/**
 * Page shading None's contrast (spec "Contrast in None mode"): with no shade under them, text and glass on the art get
 * their own. One source for Home (canvas px) and the restyled page (d units), so the open transition hands over unchanged;
 * `u` writes the surface's unit.
 */
/**
 * The eyebrow ("LAST PLAYED · …") on Home, the page and the open-transition twin, in every Page shading mode: white, the
 * game accent only as a glow, so it reads on any art (Michael, 2026-10-30). Its box keeps the ellipsis but must not cut
 * the glow off at its edges (overflow: hidden read as a band behind the line on the Ally). Every layer is centred, the
 * dark outline too: it paints over the glow, and offset down it hid the glow's lower half (Michael: stronger above).
 */
// Steam CEF computes calc() in overflow-clip-margin to 0px. Two em is the same 24 canvas px
// at the 12px eyebrow size, and follows the page/twin font scale without calc().
export const EYEBROW = (u: (n: number) => string) =>
    `color: #fff; text-shadow: 0 0 ${u(2)} #000, 0 0 ${u(4)} var(--glance-accent), 0 0 ${u(10)} var(--glance-accent), 0 0 ${u(20)} color-mix(in srgb, var(--glance-accent) 75%, transparent); overflow: clip; overflow-clip-margin: 2em`;

export const SHADE_NONE = {
    glass: TOKENS.glass,
    edge: '.16',
    pill: 'color-mix(in srgb, var(--glance-accent) 88%, #000)',
    pillEdge: 'rgba(0,0,0,.35)',
    labelShadow: (u: (n: number) => string) => `0 ${u(1)} ${u(3)} #000b`,
    pillShadow: (u: (n: number) => string) => `0 0 0 ${u(1)} rgba(0,0,0,.25), 0 ${u(6)} ${u(18)} ${u(-8)} rgba(0,0,0,.8)`,
    pillTextShadow: (u: (n: number) => string) => `0 ${u(1)} ${u(2)} #0009`,
} as const;

/**
 * The restyled page's layout in the handoff's px (`d`, --gg-d), one source for the theme below and for the open
 * transition's targets (home/openTargets). Values in px are CSS px; everything else is in d units.
 */
export const PAGE_LAYOUT = {
    /**
     * --gg-d = min(100vw / width, 100vh / height): the 1440x810 canvas, or 1280x800 at an aspect of 17/10 or narrower,
     * scaled by the limiting side as Home's (home/scale.ts homeCanvas).
     */
    canvas: { wide: 1440, wideHeight: 810, deck: 1280, deckHeight: 800, deckMaxAspect: 1.7 },
    /** The TV media query (CSS px). */
    tvQuery: { minWidth: 1408, minHeight: 793 },
    /** Home's insets (home/insets.SIDE_INSET): the handheld's 28 lines the page up with the status bar, as Home. */
    side: { base: 28, tv: 24 },
    playW: 340,
    icon: 60,
    gap: 14,
    /** The Play row: the pill (icon) and the gap under it. */
    rowH: 96,
    /** Play row top: H - spotlight; on a TV H - legend - (rowH + tvCards + tvGap). */
    playTop: { spotlight: 386, tvCards: 178, tvGap: 24 },
    /** The Clean look: the row ends max(bottom, minBelowRow px - (rowH - icon)) above the bottom; title and store pill gaps above the row. */
    clean: { bottom: 36, minBelowRow: 61, gap: 28, storeGap: 20 },
    /** The title block's bottom above the Play row (Spotlight look). */
    titleGap: 61,
    /**
     * infoW / hltbW: the cards' widest outer widths, sized to their content rather than the row (issue #53): HowLongToBeat fits
     * three 3-digit times (406 of its 420 content), the info card a little wider. Where the row has room to spare the art
     * shows between them. From equalFromAspect (9:5, wider than any 16:9 window) both are as wide as the HowLongToBeat card.
     */
    cards: { gridGap: 18, padX: 24, padY: 20, colGap: 12, hltbGap: 10, split: [1.1, 1] as const, infoW: 540, hltbW: 470, equalFromAspect: 1.8 },
    stats: { label: 11, value: 30, colGapInfo: 40, colGapHltb: 36, rowGap: 4 },
    /** The title block: the gap between title and eyebrow, and the eyebrow's type size. */
    titleBlock: { gap: 14, eyebrow: 12, title: 64 },
    /** Inside the Play pill: its glyph's inset, the glyph, the gap to the label, the label's type size. */
    pill: { padX: 24, icon: 20, iconGap: 14, font: 22, sizeFont: 19 },
    /** The Play pill's "Play from" arrow (a game on more than one device): its segment's width and glyph, at the pill's right end. */
    playArrow: { w: 56, glyph: 14 },
    /** The glyph in the controller and gear circles. */
    circleIcon: 24,
    /** Section 7: a focused control never grows (the menu's ring only); the open transition lands on the pill at rest. */
    focusScale: 1,
    /** The cloud circle's glyph (Home's size; the page's was in another unit, so its ratio to Home's changed with the screen). */
    cloudIcon: 26,
    cleanInfo: { padX: 24, padY: 14, colGap: 28, value: 22, barW: 96, barH: 4, barTop: 2 },
    /** Inside the Spotlight cards: the description's type size, line height and lines (clamped), the caption's type size, the HowLongToBeat bar's height. */
    cardText: { desc: 15, descLine: 1.5, descLines: 3, caption: 15, bar: 6 },
    /**
     * The store pill's top above the cards block (.gg-hero), Spotlight look: the Play row ends 36 above the cards and the
     * pill is 32 tall (SOURCE_PILL.height), so its bottom sits on the row's bottom line, as the Play pill's and the circles'.
     */
    storePillTop: 68,
} as const;

/** Section 7: Play's corner and the round buttons' (now soft tiles) as shares of the icon height (22 and 18 of 60), in either layout. */
const R_PLAY = `calc(var(--gg-icon) * ${+(actionRadius(PAGE_LAYOUT.icon, 'action') / PAGE_LAYOUT.icon).toFixed(4)})`;
const R_TILE = `calc(var(--gg-icon) * ${+(actionRadius(PAGE_LAYOUT.icon, 'icon') / PAGE_LAYOUT.icon).toFixed(4)})`;

/** The TV media query as CSS. */
const TV_QUERY = `@media (min-width: ${PAGE_LAYOUT.tvQuery.minWidth}px) and (min-height: ${PAGE_LAYOUT.tvQuery.minHeight}px)`;

/**
 * The Spotlight cards' widest widths in handoff px, [info, HowLongToBeat]: cards.infoW and hltbW, so where the row is wider
 * the art shows between them. On a screen of `aspect` cards.equalFromAspect or wider, the info card is as wide as the
 * HowLongToBeat card. Shared by the theme and the open transition.
 */
export function cardMaxWidths(aspect = 0): [number, number] {
    const { infoW, hltbW, equalFromAspect } = PAGE_LAYOUT.cards;
    return [aspect >= equalFromAspect ? hltbW : infoW, hltbW];
}

/** Steam's own line height on the Play button's label, px whatever the screen (its class; probed on the Ally, docked). */
export const STEAM_PLAY_LINE = 20;

/** The page's text roles (the open transition's text twins draw the same, home/openTwins). */
export type TypeRole = 'title' | 'eyebrow' | 'label' | 'value' | 'cleanValue' | 'playLabel';

/**
 * The page's type per role, sizes in d units: one source for the page's rules and Home's text twins, so the open lands
 * on text drawn exactly as the page draws it. What the page inherits from Steam is left out (undefined), never declared:
 * the play label's spacing and line height, the values' spacing, the labels' line height (1.5).
 */
export const PAGE_TYPE: Record<TypeRole, { size: number; weight: number; letterSpacing?: string; lineHeight?: string; upper: boolean }> = {
    title: { size: PAGE_LAYOUT.titleBlock.title, weight: 800, letterSpacing: '-0.02em', lineHeight: '1', upper: false },
    eyebrow: { size: PAGE_LAYOUT.titleBlock.eyebrow, weight: 700, letterSpacing: '0.2em', lineHeight: '1.2', upper: true },
    label: { size: PAGE_LAYOUT.stats.label, weight: 700, letterSpacing: '0.18em', upper: true },
    value: { size: PAGE_LAYOUT.stats.value, weight: 700, lineHeight: '1.2', upper: false },
    cleanValue: { size: PAGE_LAYOUT.cleanInfo.value, weight: 700, lineHeight: '1.2', upper: false },
    playLabel: { size: PAGE_LAYOUT.pill.font, weight: 700, upper: false },
};

/** A role's declarations (PAGE_TYPE) with sizes in `unit`; `important` for rules that must beat Steam's. */
export function pageType(role: TypeRole, unit: (n: number) => string, important = false): string {
    const t = PAGE_TYPE[role];
    const imp = important ? ' !important' : '';
    const decls = [`font-size: ${unit(t.size)}`, `font-weight: ${t.weight}`];
    if (t.letterSpacing) decls.push(`letter-spacing: ${t.letterSpacing}`);
    if (t.lineHeight) decls.push(`line-height: ${t.lineHeight}`);
    if (t.upper) decls.push('text-transform: uppercase');
    return decls.map((x) => `${x}${imp};`).join(' ');
}

/** `fit` (a CSS length) drawn at exactly 1px when within SHARP_SNAP px of it, else `fit`: home/scale homeCanvas's snap, in CSS. */
export function snappedUnitCss(fit: string): string {
    const inside = `clamp(0px, calc((${SHARP_SNAP}px - max(calc(${fit} - 1px), calc(1px - ${fit}))) * 1000000), 1px)`;
    return `clamp(calc(1px - (1px - ${inside}) * 1000000), ${fit}, calc(1px + (1px - ${inside}) * 1000000))`;
}

/** The page's d unit (CSS px per handoff px) for a Big Picture window of `width` x `height` CSS px, as --gg-d: Home's scale (with its default growth). */
export function pageDUnit(width: number, height: number): number {
    return homeCanvas(width, height).scale;
}


/**
 * How much brighter the page's glass rings are drawn to look like Home's, on a screen of `dpr` device px per CSS px and
 * `width` x `height` CSS px. Chromium draws a border on whole device px (at least one) in the element's own units:
 * Home's 1 canvas px is max(1, floor(dpr)) device px, then scaled by the canvas (soft: 1.15 on the Ally), the page's 1 d unit
 * is max(1, floor(d * dpr)) (crisp: 1 on the Ally). The ratio of the two, so the light each ring gives is the same; 1 when
 * the ratio is not known.
 */
export function ringBoost(dpr: number, width: number, height: number): number {
    if (!(dpr > 0)) return 1;
    const d = pageDUnit(width, height);
    const home = Math.max(1, Math.floor(dpr)) * d;
    const page = Math.max(1, Math.floor(d * dpr));
    return Math.round((home / page) * 1000) / 1000;
}

/** The page's ring boost (ringBoost) as --gg-ring, which the glass rings' colours are multiplied by. */
export function buildRingCss(boost: number): string {
    return `:root { --gg-ring: ${boost}; }`;
}

/** A ring colour: white at Home's `alpha`, times the page's ring boost (--gg-ring). */
const ring = (alpha: number) => `rgba(255, 255, 255, calc(${alpha} * var(--gg-ring, 1)))`;

export interface ThemeOptions {
    /** Spotlight Home's look (both toggles on, homeMode().restyleDetails): only appends rules to the 1.1.1 theme. */
    restyle?: boolean;
    /** The hero art's framing in the restyle (settings heroFit): Fit shows Steam's header image whole, over the art fill. */
    heroFit?: HeroFit;
    /** The shading over the art (settings pageShading, also Home's): the header's ::after draws pageScrimLayers(mode). */
    pageShading?: PageShading;
}

/**
 * The theme's CSS, built from Steam's class names. Pure, so it can be tested.
 *
 * Layout (all-or-nothing): Steam's header becomes screen-tall, Steam's overview block (Play row + tabs)
 * is pulled up onto the art, our cards are overlaid under the Play row, and the tabs start on the next
 * screen. A row Steam inserts between the Play section and the tabs takes that spacer instead, so it
 * does not sit on the cards. Nothing in Steam's page structure moves, so controller navigation and
 * scrolling stay Steam's.
 * If any class the layout needs is missing, none of the layout applies and the page stays stacked.
 * Without `restyle` the 1.1.1 layout is preserved, with unavailable-status explanations (#62); `restyle` appends restyleRules().
 */
export function buildThemeCss(classes: ThemeClasses, options: ThemeOptions = {}): string {
    const { header, details, overview, root, play, launch } = classes;
    const launchOverlay = cls(launch, 'Container');
    const topCapsule = cls(header, 'TopCapsule');
    const logoBox = cls(header, 'BoxSizer');
    const inner = cls(details, 'InnerContainer');
    const overviewPanel = cls(details, 'AppDetailsOverviewPanel');
    const backdrop = cls(overview, 'Backdrop');
    const appRoot = cls(root, 'AppDetailsRoot');
    const playSection = cls(root, 'PlaySection');
    const actionRow = cls(root, 'ActionRow');
    const playButton = cls(root, 'ActionButtonAndStatusPanel');
    const appButtons = cls(root, 'AppButtons');
    const tabs = cls(root, 'AppDetailsContainer');
    const cloud = cls(play, 'CloudStatusRow');
    const cloudLabel = cls(play, 'CloudStatusLabel');
    const cloudIcon = cls(play, 'CloudStatusIcon');
    const syncing = cls(play, 'CloudSynching');
    const problem = cls(play, 'CloudSyncProblem');
    const fail = cls(play, 'CloudStatusSyncFail');
    const offline = cls(play, 'OfflineMode');
    const menuButton = cls(play, 'MenuButton');
    const statusAndStats = cls(play, 'StatusAndStats');
    const unavailable = cls(play, 'PermanentlyUnavailable');
    // This wrapper also owns Steam's install-blocking explanations (#62), not just duplicate statistics.
    // If its unavailable class is unknown, keep the wrapper rather than silently hiding the reason.
    const hidden = present([statusAndStats && unavailable ? `${statusAndStats}:not(${unavailable})` : null, cls(play, 'GameStatsSection'), cls(play, 'Playtime'), cls(play, 'LastPlayed')]);

    const layout = topCapsule && inner && overviewPanel && tabs;

    const rules: string[] = [
        `:root {
            --gg-accent: #1fbf8f;
            --gg-ok: #1fbf8f;
            --gg-warn: #e6b800;
            --gg-bad: #e5484d;
            --gg-off: #8a8f98;
            --gg-glass: rgba(255, 255, 255, 0.045);
            --gg-border: rgba(255, 255, 255, 0.11);
            --gg-muted: rgba(255, 255, 255, 0.6);
            --gg-u: ${SCALE_UNIT_CSS};
            --gg-row-h: ${u(88)};
            --gg-play-w: ${u(246)};
            --gg-icon: ${u(44)};
            --gg-gap: ${u(10)};
            --gg-side: 2.8vw;
        }`,
        // Our elements (stacked fallback position; the layout below overlays them).
        `.gg-hero { position: relative; margin: 1vh var(--gg-side); font-family: inherit; color: #fff; }`,
        cardBaseCss('gg', u),
        `.gg-pill { position: absolute; right: 0; top: calc(-1 * ${u(60)}); height: ${u(24)}; display: inline-flex; align-items: center; padding: 0 ${u(10)};
            border-radius: 999px; background: rgba(0, 0, 0, 0.4); border: 1px solid rgba(255, 255, 255, 0.2); font-size: ${u(11)}; }`,
        `.gg-pill-icon { flex: 0 0 auto; width: ${u(12)}; height: ${u(12)}; margin-right: ${u(6)}; }`,
        `.gg-more { position: absolute; left: 50%; bottom: ${u(44)}; transform: translateX(-50%); font-size: ${u(20)}; line-height: 1; opacity: 0.35; pointer-events: none; }`,

        // Duplicate stats: our info card already shows play time.
        rule(hidden.length ? hidden : null, ` display: none !important; `),
        // Unavailable reasons belong below the main button, in the row's existing lower gap. Keeping the wrapper
        // in the flex row would push the controller/settings controls to the right (#62, found on the Ally).
        rule(actionRow && statusAndStats && unavailable && `${actionRow}:has(> ${statusAndStats}${unavailable})`, ` position: relative !important; `),
        rule(actionRow && statusAndStats && unavailable && `${actionRow} > ${statusAndStats}${unavailable}`, ` position: absolute !important; left: 0 !important;
            top: calc(var(--gg-icon) + ${u(4)}) !important; max-height: none !important; overflow: visible !important; `),

        // Play row: pill Play button, round icon buttons, room for the cloud icon.
        rule(actionRow, ` justify-content: flex-start !important; align-items: flex-start !important; gap: var(--gg-gap) !important; `),
        rule(playButton, ` width: var(--gg-play-w) !important; flex: 0 0 var(--gg-play-w) !important; `),
        // Play is one pill; games with a "Play from" arrow (local vs. streaming) get it as a segment inside the pill.
        rule(playButton && `${playButton} > div:has(> [role="button"])`, ` display: flex !important; width: 100% !important; height: var(--gg-icon) !important;
            border-radius: 999px !important; overflow: hidden !important; background: var(--gg-accent) !important; box-shadow: none !important; `),
        rule(playButton && `${playButton} [role="button"]`, ` background: transparent !important; border-radius: 0 !important; width: auto !important;
            flex: 1 1 auto !important; min-width: 0 !important; min-height: 0 !important; height: 100% !important; color: #ffffff !important;
            font-size: ${u(16)} !important; padding: ${u(8)} ${u(16)} !important; `),
        rule(playButton && `${playButton} [role="button"] > div`, ` font-size: ${u(16)} !important; `),
        rule(playButton && `${playButton} [role="button"] + [role="button"]`, ` flex: 0 0 ${u(38)} !important; width: ${u(38)} !important; padding: 0 !important;
            display: flex !important; align-items: center !important; justify-content: center !important; border-left: 1px solid rgba(4, 17, 12, 0.25) !important; `),
        rule(playButton && `${NOT_MOUSE} ${playButton} [role="button"].gpfocus`, ` background: rgba(255, 255, 255, 0.28) !important; `),
        rule(appButtons, ` margin-left: 0 !important; gap: var(--gg-gap) !important; `),
        rule(appButtons && `${appButtons} > *`, ` margin: 0 !important; padding: 0 !important; `),
        rule(menuButton, ` width: var(--gg-icon) !important; height: var(--gg-icon) !important; min-width: 0 !important; margin: 0 !important; box-sizing: border-box !important; border-radius: 50% !important;
            background: rgba(255, 255, 255, 0.08) !important; border: 1px solid rgba(255, 255, 255, 0.18) !important; `),
        rule(menuButton && `${NOT_MOUSE} ${menuButton}.gpfocus`, ` background: #ffffff !important; color: #0b0f14 !important; `),
        // Steam's own icons and row padding, scaled like the rest (Steam sizes them in fixed pixels).
        rule(playButton && menuButton && [`${playButton} svg`, `${menuButton} svg`], ` width: ${u(24)} !important; height: ${u(24)} !important; `),
        rule(playButton && `${playButton} [role="button"] svg`, ` margin-right: ${u(16)} !important; `),
        rule(playButton && `${playButton} [role="button"] + [role="button"] svg`, ` width: ${u(12)} !important; height: ${u(12)} !important; margin: 0 !important; `),
        rule(playSection, ` background: transparent !important; padding-top: ${u(16)} !important; padding-bottom: ${u(16)} !important; `),

        // Cloud sync row shrunk to a coloured icon after the last button (non-Steam games have none, so it goes last).
        // It is a sibling of Steam's Play section, not in the row, so it is placed by counting the row's buttons.
        rule(cloud, ` position: absolute !important; top: ${u(16)} !important;
            left: calc(var(--gg-side) + var(--gg-play-w) + var(--gg-gap) + var(--gg-buttons, 2) * (var(--gg-icon) + var(--gg-gap))) !important;
            width: var(--gg-icon) !important; height: var(--gg-icon) !important; padding: 0 !important; margin: 0 !important; box-sizing: border-box !important;
            display: flex; align-items: center; justify-content: center; border-radius: 50%;
            background: rgba(255, 255, 255, 0.08); border: 1px solid rgba(255, 255, 255, 0.18); color: var(--gg-ok) !important; `),
        // Steam's buttons only: Game Glance's music button (ThemeMusicButton) sits in the same group but goes after the cloud.
        ...[1, 2, 3, 4, 5].map((n) =>
            rule(playSection && appButtons && cloud && `${playSection}:has(${appButtons} > :nth-child(${n} of ${STEAM_BUTTON}):nth-last-child(1 of ${STEAM_BUTTON})) ~ ${cloud}`, ` --gg-buttons: ${n}; `),
        ),
        rule(playSection && appButtons && cloud && `${playSection}:has(~ ${cloud}) ${appButtons} > .gg-music-choice`, ` margin-left: calc(var(--gg-icon) + var(--gg-gap)) !important; `),
        rule(cloud && [`${cloud}::before`, `${cloud}::after`], ` content: none !important; `),
        rule(cloud && `${cloud} svg`, ` fill: currentColor !important; color: inherit !important;
            width: ${u(16)} !important; height: ${u(16)} !important; margin: 0 ${u(8)} ${u(4)} !important; `),
        rule(cloudIcon, ` height: ${u(16)} !important; `),
        rule(cloudLabel, ` display: none !important; `),
        rule(cloud && syncing && [`${cloud}${syncing}`, `${syncing} ${cloud}`, `${cloud} ${syncing}`], ` color: var(--gg-warn) !important; `),
        rule(cloud && problem && [`${cloud}${problem}`, `${problem} ${cloud}`, `${cloud} ${problem}`], ` color: var(--gg-bad) !important; `),
        rule(cloud && fail && [`${cloud}${fail}`, `${fail} ${cloud}`, `${cloud} ${fail}`], ` color: var(--gg-bad) !important; `),
        rule(cloud && offline && `${offline} ${cloud}`, ` color: var(--gg-off) !important; `),

        // Steam's launch overlay (controller layout and "Starting launch..." text) sits straight on our art and cards.
        // Dimming what is behind it makes its text readable; it fades in with the overlay.
        rule(launchOverlay, ` background: rgba(0, 0, 0, 0.75) !important; `),
        // Steam's own 75 px shadow along the top of the page: Page shading leaves the top clear in every mode.
        rule(cls(header, 'TopGradient'), ` display: none !important; `),
    ];

    if (layout) {
        rules.push(
            // The Play row's top, measured from the bottom so the row and cards sit at the bottom of any screen
            // (205px = 44vh down on the handheld; on a TV the art above gets the extra room).
            `:root { --gg-play-top: calc(100vh - ${u(261)}); }`,
            rule(topCapsule, ` height: 100vh !important; min-height: 0 !important; `),
            rule(`${topCapsule}::after`, ` content: ''; position: absolute; inset: 0; pointer-events: none;
                background: ${pageScrims(options.pageShading ?? 'bottom')}; `),
            rule(logoBox, ` top: 6% !important; height: 30% !important; `),
            rule(inner, ` position: relative !important; `),
            rule(overviewPanel, ` margin-top: calc(var(--gg-play-top) - 100vh) !important; position: relative; `),
            rule(backdrop, ` display: none !important; `),
            rule(appRoot, ` background: transparent !important; `),
            rule(tabs, ` margin-top: ${CARD_BAND} !important; background: rgba(14, 20, 27, 0.9) !important; `),
            ...cardBandClearance(playSection, tabs, cloud),
            rule(`${inner} > .gg-hero`, ` position: absolute !important; top: calc(var(--gg-play-top) + var(--gg-row-h)) !important;
                left: var(--gg-side) !important; right: var(--gg-side) !important; height: calc(100vh - var(--gg-play-top) - var(--gg-row-h)) !important;
                margin: 0 !important; `),
        );
    }
    if (options.restyle) rules.push(...restyleRules(classes, Boolean(layout), options.heroFit ?? 'fill'), ...(options.pageShading === 'none' ? shadeNoneRules(classes) : []));
    return rules.filter((r) => r.length > 0).join('\n');
}

/**
 * Unifideck (https://github.com/mubaraknumann/unifideck, read 2026-10-05 at ed43931): on the games it manages it marks
 * Steam's page container with this class, hides Steam's Play row and tabs, and puts its own Play row (a Focusable with
 * its buttons) and an info panel right after the header. Our header is screen-tall, so its row would sit on the next
 * screen ("broken view" on Reddit); these rules place it where Steam's Play row sits on the art.
 */
export const UNIFIDECK_PAGE = '.unifideck-hide-native-play';
/** Unifideck's primary buttons (Play, Install, Resume, Update), each as one pill like ours. Cancel and Stop keep its look. */
export const UNIFIDECK_PRIMARY = ['.unifideck-play-btn', '.unifideck-install-btn', '.unifideck-resume-btn', '.unifideck-update-btn'];

/**
 * Unifideck's meta row on its page: the class-less div after its primary button (hidden by our page; read for its words,
 * data/unifideckLabel). Not only right after it: while a game starts, Stop sits between Resume and the meta (Ally 2026-11-04).
 */
export const UNIFIDECK_META = `${UNIFIDECK_PAGE} :is(${UNIFIDECK_PRIMARY.join(', ')}) ~ div:not([class])`;

/**
 * The Game Glance layout on a Unifideck game's page, as its own stylesheet next to buildThemeCss's (with the layout only;
 * scoped to Unifideck's own page class, so no other page is touched; '' when the layout's classes are missing). Its Play row moves onto the art at the Play row's place (its info panel then starts the next
 * screen, as Steam's tabs do) and its primary button becomes our accent pill. Its circle buttons wear Steam's
 * MenuButton class, so the round buttons above already apply to them; its icon group wears AppButtons (no push right).
 */
export function buildUnifideckCss({ header, details, root }: ThemeClasses, options: ThemeOptions = {}): string {
    const inner = cls(details, 'InnerContainer');
    // Our page is on: Unifideck's own meta items (Installed size or Space required, Played, Last played) are hidden, as our
    // card shows them. They are the children of one class-less div after the primary button (Install, Play or Resume, with
    // Stop between while a game starts; the Downloading row has none). Structural, since its labels are translated.
    const hideMeta = options.restyle
        ? rule(UNIFIDECK_META, ` display: none !important; `)
        : '';
    // The rest only with the full-screen layout (the same classes buildThemeCss needs for it); otherwise the page is stacked and
    // Unifideck's row is already where it belongs.
    if (!(cls(header, 'TopCapsule') && inner && cls(details, 'AppDetailsOverviewPanel') && cls(root, 'AppDetailsContainer'))) return hideMeta;
    const primary = UNIFIDECK_PRIMARY.map((c) => `${UNIFIDECK_PAGE} ${c}`);
    const focused = UNIFIDECK_PRIMARY.flatMap((c) => ['.gpfocus', ':focus', ':focus-within', ':hover'].map((f) => `${UNIFIDECK_PAGE} ${c}${f}`));
    // Steam's circles run controller, settings, cloud, then extras. Unifideck's installed row has its cloud-save button first, then
    // controller, settings and Uninstall (the only row with four buttons; the others have two), so the cloud moves after settings
    // and anything beyond the usual four goes after it.
    const buttons = cls(root, 'AppButtons');
    const circleOrder = buttons
        ? [
            rule(`${UNIFIDECK_PAGE} ${buttons}:has(> :nth-child(4)) > :first-child`, ` order: 3 !important; `),
            rule(`${UNIFIDECK_PAGE} ${buttons}:has(> :nth-child(4)) > :nth-child(n+4)`, ` order: 4 !important; `),
        ]
        : [];
    return [
        hideMeta,
        ...circleOrder,
        rule(`${inner}${UNIFIDECK_PAGE} > div:has(${UNIFIDECK_PRIMARY.join(', ')})`, ` position: absolute !important; top: var(--gg-play-top) !important;
            left: 0 !important; right: 0 !important; width: auto !important; z-index: 2 !important; box-sizing: border-box !important;
            padding: ${u(16)} var(--gg-side) !important; gap: var(--gg-gap) !important; background: transparent !important; `),
        rule(primary, ` width: var(--gg-play-w) !important; min-width: 0 !important; flex: 0 0 var(--gg-play-w) !important; height: var(--gg-icon) !important;
            justify-content: center !important; border-radius: 999px !important; background: var(--gg-accent) !important; box-shadow: none !important;
            color: #ffffff !important; font-size: ${u(16)} !important; `),
        rule(focused, ` background: var(--gg-accent) !important; box-shadow: 0 0 0 ${u(2)} rgba(255, 255, 255, 0.9) !important; `),
        // Spotlight Home's look: Steam's Play row has no top padding and a 36 one below (see the playSection rule above), so the buttons start
        // at --gg-play-top; the same here, or Unifideck's pill sits lower than Steam's.
        options.restyle ? rule(`${inner}${UNIFIDECK_PAGE} > div:has(${UNIFIDECK_PRIMARY.join(', ')})`, ` padding-top: 0 !important; padding-bottom: ${d(36)} !important; `) : '',
        // And the handoff's pill type, white on the accent and focused as our own Play pill (the menu's ring).
        options.restyle ? rule(primary, ` font-size: ${d(22)} !important; font-weight: 700 !important; color: #ffffff !important; transition: transform 250ms, box-shadow 250ms !important; `) : '',
        // Read and laid out as Home's pill and Steam's (consistent on Home and every page): the word as written, not in
        // Unifideck's capitals, and glyph and word from the left at the page pill's inset, glyph size and gap.
        // (Unifideck's inline 0.05em letter spacing too: it drew the word wider than Home's, which stepped at the open's hand-over.)
        options.restyle ? rule(primary, ` text-transform: none !important; letter-spacing: normal !important; justify-content: flex-start !important; gap: 0 !important; padding: 0 ${d(PAGE_LAYOUT.pill.padX)} !important; `) : '',
        // Its cloud button's in-sync check badge at Unifideck's proportion to the 24 glyph (the circles' rule sizes every svg 24).
        options.restyle ? rule('.unifideck-icon-btn svg.unifideck-cloud-badge', ` width: ${d(13)} !important; height: ${d(13)} !important; `) : '',
        options.restyle ? rule(primary.map((p) => `${p} svg`), ` width: ${d(PAGE_LAYOUT.pill.icon)} !important; height: ${d(PAGE_LAYOUT.pill.icon)} !important; margin: 0 ${d(PAGE_LAYOUT.pill.iconGap)} 0 0 !important; flex: 0 0 auto !important; `) : '',
        // Section 7: soft corners, as Steam's own Play and buttons on the restyled page.
        options.restyle ? rule(primary, ` border-radius: ${R_PLAY} !important; `) : '',
        options.restyle ? rule(`${UNIFIDECK_PAGE} .unifideck-icon-btn`, ` border-radius: ${R_TILE} !important; ${actionTransition} `) : '',
        options.restyle ? rule(`${NOT_MOUSE} ${UNIFIDECK_PAGE} .unifideck-icon-btn:is(.gpfocus, :focus)`, ` background: ${TOKENS.strong} !important; color: #ffffff !important; ${actionFocused} `) : '',
        options.restyle ? rule(`${NOT_MOUSE} ${UNIFIDECK_PAGE} .unifideck-icon-btn:not(.gg-uni-cloud):is(.gpfocus, :focus) svg`, ` color: #ffffff !important; fill: currentColor !important; `) : '',
        options.restyle ? rule(focused, ` box-shadow: none !important; ${actionFocused} `) : '',
        ...(options.restyle ? unifideckStopRules() : []),
    ].filter((r) => r.length > 0).join('\n');
}

/** Steam's ✕ segment's share of its running Play pill: 35 of 212 css px (Mini Motorways on the Ally, 2026-11-04). */
const STOP_SHARE = 0.165;
/**
 * Unifideck's Stop (✕) while its game runs, joined to Resume as one accent pill, as Steam's Resume and ✕: together the Play pill's
 * width, Steam's divider and lighter focused segment, and one focus ring around both (Resume's ::before, reaching over Stop; two
 * rings would cross the divider). Unifideck's own focus draws the ✕ near black for its white fill, which vanished on our glass.
 */
function unifideckStopRules(): string[] {
    const resume = `${UNIFIDECK_PAGE} .unifideck-resume-btn:has(+ .unifideck-stop-btn)`;
    const stop = `${UNIFIDECK_PAGE} .unifideck-resume-btn + .unifideck-stop-btn`;
    const stopW = `calc(var(--gg-play-w) * ${STOP_SHARE})`;
    const lit = 'rgba(255, 255, 255, 0.28)';
    return [
        rule(resume, ` width: calc(var(--gg-play-w) * ${+(1 - STOP_SHARE).toFixed(3)}) !important; flex: 0 0 calc(var(--gg-play-w) * ${+(1 - STOP_SHARE).toFixed(3)}) !important;
            border-top-right-radius: 0 !important; border-bottom-right-radius: 0 !important; `),
        rule(stop, ` width: ${stopW} !important; min-width: 0 !important; flex: 0 0 ${stopW} !important; height: var(--gg-icon) !important; margin-left: calc(-1 * var(--gg-gap)) !important;
            background: var(--gg-accent) !important; border: 0 !important; border-left: 1px solid rgba(4, 17, 12, 0.25) !important; border-radius: 0 ${R_PLAY} ${R_PLAY} 0 !important;
            box-shadow: none !important; outline: none !important; transform: none !important; color: #ffffff !important; `),
        rule(`${stop} svg`, ` width: ${d(14)} !important; height: ${d(14)} !important; color: #ffffff !important; fill: #ffffff !important; `),
        rule(`${stop}:is(.gpfocus, :focus)`, ` background: linear-gradient(${lit}, ${lit}), var(--gg-accent) !important; `),
        rule(`${stop}:is(.gpfocus, :focus) svg`, ` color: #ffffff !important; fill: #ffffff !important; `),
        // The ring: on neither button itself, on one layer over both.
        rule(`${resume}:is(.gpfocus, :focus, :focus-within, :hover)`, ` outline: none !important; box-shadow: none !important; `),
        rule(`${resume}::before`, ` content: "" !important; display: block !important; position: absolute !important; top: 0 !important; bottom: 0 !important; left: 0 !important;
            right: calc(-1 * var(--gg-play-w) * ${STOP_SHARE}) !important; border-radius: ${R_PLAY} !important; pointer-events: none !important; z-index: 3 !important; opacity: 1 !important; outline: none; `),
        rule([`${NOT_MOUSE} ${resume}:is(.gpfocus, :focus)::before`, `${NOT_MOUSE} ${UNIFIDECK_PAGE} .unifideck-resume-btn:has(+ .unifideck-stop-btn:is(.gpfocus, :focus))::before`], actionRing),
    ];
}

/** The Clean look's bottom margin under the Play row (room for Steam's button legend), and the gaps around the row. */
const CLEAN_BOTTOM = PAGE_LAYOUT.clean.bottom;
/**
 * The least space, in CSS px, from the Play pill's bottom to the screen's bottom: Steam's button legend is a fixed ~41 px strip (measured
 * on the Ally at 828x466 and 1500x844), so on the small handheld screen the scaled 2 x 36 would put the pill under it. Docked it is exceeded (75).
 */
/** Steam's bottom button legend (MENU / SELECT / BACK): a fixed css height at every screen size (measured on the Ally, handheld and docked). */
export const STEAM_LEGEND_PX = 41;
/** The restyled cards' height with three description lines, in canvas px (measured docked: 185 css px at 1500 wide). */
const TV_CARDS_H = PAGE_LAYOUT.playTop.tvCards;
/** On a TV the cards end this far above Steam's legend: the TV's side inset (home/insets.SIDE_INSET.tv). */
const TV_CARDS_GAP = PAGE_LAYOUT.playTop.tvGap;
const CLEAN_MIN_BELOW_ROW = PAGE_LAYOUT.clean.minBelowRow;
const CLEAN_GAP = PAGE_LAYOUT.clean.gap;

/** ProtonDB's mark before its rating (the same mark and colours as Home's chip), for a stats block with this class prefix. */
/** `#rrggbb` as rgba at `alpha`. */
function tint(hex: string, alpha: number): string {
    const n = Number.parseInt(hex.slice(1), 16);
    return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

function protonMarkCss(prefix: string): string {
    return [
        `.${prefix}-mark { display: inline-flex; vertical-align: -0.1em; margin-right: 0.35em; line-height: 1; }`,
        ...PROTON_TIERS.map((tier) => `.${prefix}-mark[data-tone="${tier}"] { color: ${PROTON_COLOURS[tier]}; }`),
        // Metacritic (mock-up C): its square in the band's colour, and a quiet "/100" after the score.
        ...markColourRules((tone) => `.${prefix}-mark[data-tone="${tone}"]`),
        `.${prefix}-of { margin-left: 0.1em; font-size: 0.7em; font-weight: 600; opacity: .55; }`,
    ].join('\n');
}

/** The native card content rules, shared by the page and its non-interactive Home copy. */
export function cardBaseCss(prefix: string, unit: (n: number) => string): string {
    return [
        `.gg-cards { display: flex; gap: ${unit(14)}; align-items: stretch; }`,
        `.gg-card { flex: 1 1 0; min-width: 0; background: var(--gg-glass); border: 1px solid var(--gg-border);
            border-radius: ${unit(10)}; padding: ${unit(9)} ${unit(12)}; backdrop-filter: blur(${unit(10)}); }`,
        `.gg-card.gg-featured { flex: 0.95 1 0; }`,
        `.gg-label { font-size: ${unit(8.5)}; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; color: var(--gg-muted); white-space: nowrap; }`,
        `.gg-value { font-size: ${unit(17)}; font-weight: 700; white-space: nowrap; }`,
        `.gg-stats { display: flex; gap: ${unit(18)}; margin-top: ${unit(2)}; }`,
        `.gg-goal .gg-value { color: var(--gg-accent); }`,
        `.gg-desc { margin: ${unit(6)} 0 0; font-size: ${unit(10.5)}; line-height: 1.4; color: rgba(255, 255, 255, 0.85);
            display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }`,
        // Text that doesn't fit (components/scrollText): a rolling description keeps its three lines' height, clipped instead
        // of "…", and steps smoothly; a sliding line clips too, and its span moves.
        `.gg-desc[data-gg-roll] { display: block; -webkit-line-clamp: unset; max-height: 3lh; overflow: hidden; scroll-behavior: smooth; }`,
        `.gg-card [data-gg-scroll="line"][data-gg-marquee] { text-overflow: clip; }`,
        `.gg-card [data-gg-scroll="line"][data-gg-marquee] > span { display: inline-block; }`,
        `.gg-muted { margin-top: ${unit(8)}; font-size: ${unit(10)}; color: var(--gg-muted); }`,
        `.gg-bar { margin-top: ${unit(8)}; height: ${unit(4)}; border-radius: ${unit(2)}; background: rgba(255, 255, 255, 0.14); overflow: hidden; }`,
        `.gg-bar > div { height: 100%; border-radius: ${unit(2)}; background: var(--gg-accent); }`,
        `.gg-caption { margin-top: ${unit(5)}; font-size: ${unit(10)}; color: var(--gg-muted); }`,
        protonMarkCss('gg'),
        // The achievements card's latest unlock: its icon, then its name ending in an ellipsis.
        `.gg-featured-icon { height: 2.6em; aspect-ratio: 1; border-radius: 0.3em; object-fit: cover; }`,
        `.gg-featured-text { min-width: 0; }`,
        `.gg-featured-text > .gg-value { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }`,
        // ProtonDB's tile: its mark in the rating's colour on a tint of it, and the rating as the headline in that colour.
        `.gg-featured-mark { display: flex; align-items: center; justify-content: center; }`,
        `.gg-featured-mark > svg { width: 1.7em; height: 1.7em; }`,
        ...PROTON_TIERS.map((tier) => `.gg-featured-mark[data-tone="${tier}"] { color: ${PROTON_COLOURS[tier]}; background: ${tint(PROTON_COLOURS[tier], 0.16)}; }`),
        ...PROTON_TIERS.map((tier) => `.gg-featured-text > .gg-value[data-tone="${tier}"] { color: ${PROTON_COLOURS[tier]}; }`),
        // A headline in the accent (Play time's hours), as HowLongToBeat's Main.
        `.gg-featured-accent { color: var(--gg-accent); }`,
        // Metacritic's card (F3): the score in a tile filled with its band's colour, dark text on green and yellow.
        `.gg-featured-score { display: flex; align-items: center; justify-content: center; font-size: 1.15em; font-weight: 800; color: #111; font-variant-numeric: tabular-nums; }`,
        ...(Object.keys(METACRITIC_COLOURS) as (keyof typeof METACRITIC_COLOURS)[]).map((tone) => `.gg-featured-score[data-tone="${tone}"] { background: ${METACRITIC_COLOURS[tone]};${tone === 'mc-bad' ? ' color: #fff;' : ''} }`),
        // Its library row: one dot per scored game, lowest first, in its band; the game's own bigger, ringed, fully lit.
        `.gg-dots { position: relative; height: ${unit(9)}; margin: ${unit(8)} ${unit(4)} 0; }`,
        `.gg-dots > span { position: absolute; top: 50%; width: ${unit(5)}; height: ${unit(5)}; border-radius: 50%; transform: translate(-50%, -50%); opacity: 0.45; }`,
        ...(Object.keys(METACRITIC_COLOURS) as (keyof typeof METACRITIC_COLOURS)[]).map((tone) => `.gg-dots > span[data-tone="${tone}"] { background: ${METACRITIC_COLOURS[tone]}; }`),
        `.gg-dots > span[data-me] { width: ${unit(9)}; height: ${unit(9)}; opacity: 1; z-index: 1; box-shadow: 0 0 0 ${unit(1.5)} #fff; }`,
        // ProtonDB's ladder: one step per rating, worst first, only the rating's lit.
        `.gg-ladder { display: flex; gap: ${unit(3)}; height: ${unit(4)}; margin-top: ${unit(8)}; }`,
        `.gg-ladder > span { flex: 1 1 0; border-radius: ${unit(3)}; opacity: 0.22; }`,
        `.gg-ladder > span[data-lit] { opacity: 1; }`,
        // HowLongToBeat's whole-game track: Main, + Extras and 100% as stretches, fainter the further, a gap between.
        `.gg-bar.gg-track { position: relative; background: none; overflow: visible; }`,
        `.gg-track > span { position: absolute; top: 0; bottom: 0; box-sizing: border-box; border-right: ${unit(2)} solid transparent; background-clip: padding-box; border-radius: ${unit(3)}; background-color: rgba(255, 255, 255, 0.22); }`,
        `.gg-track > span:nth-of-type(2) { background-color: rgba(255, 255, 255, 0.14); }`,
        `.gg-track > span:nth-of-type(3) { background-color: rgba(255, 255, 255, 0.08); }`,
        `.gg-track > div { position: absolute; left: 0; top: 0; bottom: 0; min-width: ${unit(4)}; }`,
        `.gg-skeleton { display: inline-block; width: 3.2em; height: 1em; border-radius: ${unit(4)}; background: rgba(255, 255, 255, 0.12); }`,
    ].join('\n').split('.gg-').join(`.${prefix}-`);
}

export function normalCardsCss(prefix: string, unit: (n: number) => string): string {
    const cardContentMax = (outer: number) => unit(outer - 2 * PAGE_LAYOUT.cards.padX - 2);
    const CARD_FILL_WIDTH = `calc(100% - ${unit(2 * PAGE_LAYOUT.cards.padX + 2)})`;
    return [
        `.gg-cards { display: grid; grid-template-columns: minmax(0, ${PAGE_LAYOUT.cards.split[0]}fr) minmax(0, ${PAGE_LAYOUT.cards.split[1]}fr); gap: ${unit(PAGE_LAYOUT.cards.gridGap)}; }`,
        `.gg-card { display: flex; flex-direction: column; gap: ${unit(PAGE_LAYOUT.cards.colGap)}; padding: ${unit(PAGE_LAYOUT.cards.padY)} ${unit(PAGE_LAYOUT.cards.padX)}; border-radius: ${unit(16)};
            ${frostSurface(unit(16))}; border-color: ${CONTROL_EDGE}; border-style: solid; border-width: ${unit(1)};
            min-height: ${unit(PAGE_LAYOUT.playTop.tvCards - 2 * PAGE_LAYOUT.cards.padY - 2)}; max-width: ${cardContentMax(cardMaxWidths()[0])}; }`,
        // (One height for every game: three description lines' worth, as The Witcher's (its content: stats, gap and three
        // lines, 136 of the 178 the cards take with their padding and border; measured 179 on the Ally with Steam's border); a short description, or none, left
        // them shorter, which the open transition's panels (openTargets, the same height) then shrank to after the hand-over.)
        // The right-hand card (the featured stat: HowLongToBeat's card or another, components/FeaturedCard) in HowLongToBeat's shell.
        `.gg-card.gg-featured { gap: ${unit(PAGE_LAYOUT.cards.hltbGap)}; width: ${CARD_FILL_WIDTH}; max-width: ${cardContentMax(cardMaxWidths()[1])}; justify-self: end; }`,
        // (9/5: cards.equalFromAspect as a media query ratio.)
        `@media (min-aspect-ratio: 9/5) { .gg-card { max-width: ${cardContentMax(cardMaxWidths(PAGE_LAYOUT.cards.equalFromAspect)[0])}; } }`,
        `.gg-label { ${pageType('label', unit)} ${labelText(unit)}; }`,
        `.gg-value { ${pageType('value', unit)} }`,
        `.gg-stats { gap: ${unit(PAGE_LAYOUT.stats.colGapInfo)}; margin-top: 0; }`,
        `.gg-featured .gg-stats { gap: ${unit(PAGE_LAYOUT.stats.colGapHltb)}; }`,
        // The new featured cards keep one line each, so they stay HowLongToBeat's height (HowLongToBeat's own text is unchanged).
        `.gg-featured:not(.gg-hltb) .gg-caption, .gg-featured:not(.gg-hltb) .gg-muted { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }`,
        `.gg-stats > div { display: flex; flex-direction: column; gap: ${unit(PAGE_LAYOUT.stats.rowGap)}; }`,
        `.gg-desc { margin: 0; font-size: ${unit(PAGE_LAYOUT.cardText.desc)}; line-height: ${PAGE_LAYOUT.cardText.descLine}; color: rgba(255, 255, 255, 0.84); }`,
        `.gg-bar { margin-top: 0; height: ${unit(PAGE_LAYOUT.cardText.bar)}; border-radius: ${unit(3)}; }`,
        `.gg-bar > div { border-radius: ${unit(3)}; }`,
        `.gg-caption, .gg-muted { margin-top: 0; font-size: ${unit(PAGE_LAYOUT.cardText.caption)}; color: rgba(255, 255, 255, 0.72); }`,
        // HLTB: MAIN is always the accent (handoff), not the tier the player is working toward.
        `.gg-hltb .gg-stats > div .gg-value { color: inherit; }`,
        `.gg-hltb .gg-stats > div:first-child .gg-value { color: var(--glance-accent-text, var(--gg-accent)); transition: color ${ACCENT_MS}ms; }`,
        // Play time's hours too, in the same legible accent (the open's accent copy draws it so; .gg-goal's is the raw accent).
        `.gg-featured-accent { color: var(--glance-accent-text, var(--gg-accent)); transition: color ${ACCENT_MS}ms; }`,
        `.gg-ladder, .gg-track > div { height: ${unit(PAGE_LAYOUT.cardText.bar)}; }`,
        `.gg-ladder { margin-top: 0; }`,
        `.gg-track > div { min-width: ${unit(PAGE_LAYOUT.cardText.bar)}; }`,
        // A tile row and columns together (Play time) fit the card's height with a smaller tile and smaller values.
        `.gg-featured-dense .gg-featured-icon { height: 2.2em; }`,
        `.gg-featured-dense .gg-stats { gap: ${unit(28)}; }`,
        `.gg-featured-dense .gg-stats > [data-stat] .gg-value { font-size: ${unit(18)}; line-height: 1.15; }`,
    ].join('\n').split('.gg-').join(`.${prefix}-`);
}

/** The actual Clean card skin and flex layout, shared with its moving Home copy. */
export function cleanInfoCss(panel: string, unit: (n: number) => string, prefix = 'gg'): string {
    return `
${panel} { position: absolute; right: 0; top: 50%; transform: translateY(-50%); display: flex; align-items: flex-start; gap: ${unit(PAGE_LAYOUT.cleanInfo.colGap)}; padding: ${unit(PAGE_LAYOUT.cleanInfo.padY)} ${unit(PAGE_LAYOUT.cleanInfo.padX)}; border-radius: ${unit(16)}; border: ${unit(1)} solid ${CONTROL_EDGE}; ${frostSurface(unit(16))}; color: #fff; }
${panel} > div { display: flex; flex-direction: column; gap: ${unit(PAGE_LAYOUT.stats.rowGap)}; }
${panel} .${prefix}-label { ${pageType('label', unit)} line-height: normal; white-space: nowrap; ${labelText(unit)}; }
${panel} .${prefix}-value { ${pageType('cleanValue', unit)} white-space: nowrap; }
${panel} .${prefix}-bar { width: ${unit(PAGE_LAYOUT.cleanInfo.barW)}; height: ${unit(PAGE_LAYOUT.cleanInfo.barH)}; margin-top: ${unit(PAGE_LAYOUT.cleanInfo.barTop)}; border-radius: ${unit(3)}; background: rgba(255,255,255,.14); overflow: hidden; }
${panel} .${prefix}-bar > div { height: 100%; border-radius: ${unit(3)}; background: var(--gg-accent); }
${protonMarkCss(prefix)}
`;
}

/**
 * The Game Glance page's Clean look (homeMode().cleanDetails, on top of the restyled page): the art takes the screen;
 * the eyebrow and title sit just above one row at the bottom, which holds Steam's Play row (Play, controller, settings,
 * cloud) at the left and our info card (.gg-clean-info: played, achievements, HLTB main) at the right; the store pill
 * sits above the row at the right edge. The description and HowLongToBeat cards are not shown; Steam's tabs still
 * start on the next screen. Its own stylesheet, only with the full-screen layout (the classes buildThemeCss needs for
 * it); '' otherwise, and the page keeps its usual look.
 */
export function buildCleanCss({ header, details, root }: ThemeClasses): string {
    const inner = cls(details, 'InnerContainer');
    if (!(cls(header, 'TopCapsule') && inner && cls(details, 'AppDetailsOverviewPanel') && cls(root, 'AppDetailsContainer'))) return '';
    return [
        // The Play row moves down to the bottom: the row (pill 60 + 36 gap, --gg-row-h) ends CLEAN_BOTTOM above the screen's
        // bottom. Steam's tabs still start at 100vh (their margin follows --gg-play-top), so nothing else moves.
        `:root { --gg-play-top: calc(100vh - ${d(PAGE_LAYOUT.rowH)} - max(${d(CLEAN_BOTTOM)}, calc(${CLEAN_MIN_BELOW_ROW}px - ${d(PAGE_LAYOUT.rowH - PAGE_LAYOUT.icon)}))); }`,
        // Our block sits on the Play row itself (not under it), clicks go through to Steam's buttons.
        rule(`${inner} > .gg-hero`, ` top: var(--gg-play-top) !important; height: var(--gg-icon) !important; pointer-events: none; `),
        // No description or HowLongToBeat cards in this look.
        `.gg-cards { display: none !important; }`,
        // The info card at the right end of the row, vertically centred on the Play pill; the glass of the other cards.
        cleanInfoCss('.gg-clean-info', d),
        // The store pill above the row, at its right edge.
        `.gg-pill { top: auto; bottom: calc(100% + ${d(PAGE_LAYOUT.clean.storeGap)}); }`,
        // The eyebrow and title just above the row, at the left (their bottom CLEAN_GAP above the Play pill).
        rule(`${inner} > .gg-titleblock`, ` top: auto !important; bottom: calc(100% - var(--gg-play-top) + ${d(CLEAN_GAP)}) !important; transform: none !important; `),
    ].filter((r) => r.length > 0).join('\n');
}

/** How long the page takes to fade away under Steam's launch overlay (and back if the launch is cancelled). */
const LAUNCH_FADE_MS = 200;

/**
 * Names for the open's extras layer text that settles onto the page at the hand-over (home/OpenExtras data-settle,
 * openHome.settleTwins), as the twins do: the layer is laid out by its own rules, which landed 1/64 device px off the
 * page's (a layout unit), enough to draw a row a whole device px off near a half pixel (Ally, docked).
 */
export const SETTLE = {
    hltbTitle: 'x-hltb-title',
    caption: 'x-caption',
    muted: 'x-muted',
    desc: 'x-desc',
    label: (key: string) => `x-label-${key}`,
    value: (key: string) => `x-value-${key}`,
    statLabel: (key: string) => `x-stat-label-${key}`,
    statValue: (key: string) => `x-stat-value-${key}`,
};

/**
 * Each text twin's counterpart on the page (home/openTwins names): where the open's twins glide to at the hand-over
 * (openHome.settleTwins). The Play label's is left out without Steam's class.
 */
export function twinTargets({ root }: ThemeClasses, look: 'spotlight' | 'clean' | 'steam'): Record<string, string> {
    const out: Record<string, string> = { title: '.gg-title', eyebrow: '.gg-eyebrow' };
    const playButton = cls(root, 'ActionButtonAndStatusPanel');
    if (playButton) out.play = `${playButton} [role="button"] > div`;
    const scope = look === 'clean' ? '.gg-clean-info' : '.gg-hero';
    for (const k of ['size', 'played', 'achievements', 'protondb', 'hltb', 'metacritic']) {
        out[`label-${k}`] = `${scope} [data-stat="${k}"] .gg-label`;
        out[`value-${k}`] = `${scope} [data-stat="${k}"] .gg-value`;
        out[SETTLE.statLabel(k)] = `${scope} [data-stat="${k}"] .gg-label`;
        out[SETTLE.statValue(k)] = `${scope} [data-stat="${k}"] .gg-value`;
    }
    out[SETTLE.hltbTitle] = '.gg-hltb > .gg-label';
    out[SETTLE.caption] = '.gg-hltb .gg-caption';
    out[SETTLE.muted] = '.gg-hltb .gg-muted';
    out[SETTLE.desc] = '.gg-hero .gg-desc';
    for (const k of ['hltb', 'mainExtras', 'completionist']) {
        out[SETTLE.label(k)] = `.gg-hltb [data-stat="${k}"] .gg-label`;
        out[SETTLE.value(k)] = `.gg-hltb [data-stat="${k}"] .gg-value`;
    }
    return out;
}

/** Steam's header image on the game page (the hero art); null without its class. */
export function heroImageSelector({ header }: ThemeClasses): string | null {
    const topCapsule = cls(header, 'TopCapsule');
    // Not Steam's blurred placeholder (as arrivalSelectors' headerImg).
    return topCapsule ? `${topCapsule} img:not([src*="_blur"])` : null;
}

/** Fit's fade for the standard hero shape in any wider box, in CSS units: the art's height is 100vw / 3.1. */
const STANDARD_FIT_MASK = `linear-gradient(180deg, #000 calc(100vw / ${STANDARD_HERO_ASPECT} * ${1 - FIT_FADE}), transparent calc(100vw / ${STANDARD_HERO_ASPECT}))`;

/** Steam's Play row on the game page (the Play pill with its arrow, the circles, the cloud): logic/cardNav's `play`; null without its classes. */
export function playRowSelector({ root, play, shared }: ThemeClasses): string | null {
    const list = [cls(root, 'ActionButtonAndStatusPanel'), cls(play, 'MenuButton'), cls(play, 'CloudStatusRow')];
    if (list.some((s) => s === null)) return null;
    const library = cls(shared, 'SharedLibrary');
    if (library) list.push(`${library} a[role="button"]`);
    list.push('.gg-copy-pill', '.gg-store-choice');
    return list.join(', ');
}

/**
 * What hides while Steam's launch overlay is up: `overlay`, the overlay's selector (null: unknown, nothing hides), and
 * `hide`, everything on the page with text on it (our title and cards, Steam's logo and title, its Play row and tabs,
 * other plugins' badges).
 * Steam's art (the header itself) is not in the list, so only the game's art is left under the overlay.
 */
export function launchTargets({ header, details, root, launch }: ThemeClasses): { overlay: string | null; hide: string[] } {
    const overlay = cls(launch, 'Container');
    if (!overlay) return { overlay: null, hide: [] };
    // Everything else on the page beside Steam's header (the art), whatever added it: other plugins' badges, such as a
    // ProtonDB or a player count badge, flashed over the art before the launch screen and stayed on it. Hidden by where
    // they are, not by name, so a plugin this list has never heard of is hidden too. Never the overlay, nor what holds it.
    const inner = cls(details, 'InnerContainer');
    const art = cls(details, 'Header');
    const others = inner && art ? `${inner} > :not(${art}):not(${overlay}):not(:has(${overlay}))` : null;
    // And inside the header, everything but Steam's image and Home's art (launchArt): a plugin can add its badge there too.
    const topCapsule = cls(header, 'TopCapsule');
    const image = cls(header, 'HeaderBackgroundImage');
    const inHeader = topCapsule && image ? `${topCapsule} > :not(${image}):not(.${LAUNCH_ART_CLASS}):not(${overlay}):not(:has(${overlay}))` : null;
    const hide = present([
        cls(header, 'BoxSizer'),
        cls(header, 'TitleImageContainer'),
        cls(header, 'SVGTitle'),
        cls(details, 'AppDetailsOverviewPanel'),
        cls(root, 'AppDetailsContainer'),
        others,
        inHeader,
    ]);
    return { overlay, hide: ['.gg-titleblock', '.gg-hero', ...hide] };
}

/**
 * While a game launches (only while the overlay is shown, see launchOverlay.launchOverlayShown): the page's text fades
 * away and the overlay dims the art less than its resting dim, so Steam's launch screen sits on the game's art alone
 * (Reddit feedback: the page's text bled through the overlay's). '' when the overlay's class is unknown.
 * The overlay keeps its dim as it leaves: Steam fades it out over 400 ms as the game starts, which showed the bright art
 * for a moment before the game's black screen (filmed on the Ally, 2026-11-12).
 * `fromHome` (Play on Spotlight Home, data/launchIntent): Steam's page-enter fade is off too, so the page (with Home's art
 * on it, launchArt) is there at once instead of fading in from black.
 */
export function buildLaunchCss(classes: ThemeClasses, fromHome = false): string {
    const { overlay, hide } = launchTargets(classes);
    if (!overlay) return '';
    const leaving = present([cls(classes.launch, 'FullscreenExitStart'), cls(classes.launch, 'FullscreenExitActive')]).map((c) => `:root ${overlay}${c}`);
    // Steam keeps the page's header (the art) at opacity 0 until it has loaded (Header without HeaderLoaded), 300 to 700 ms
    // after the page opens: after Play on Home it shows at once, with Home's art in it (launchArt).
    const header = cls(classes.details, 'Header');
    return [
        `${hide.join(', ')} { opacity: 0 !important; transition: opacity ${LAUNCH_FADE_MS}ms ease !important; }`,
        // The dim reaches the screen's bottom, behind the footer: Steam's overlay stops 40 px short of it (its height is
        // 100vh - 40px), which left an undimmed strip behind the footer. Its content stays centred where it was.
        `:root ${overlay} { background: rgba(0, 0, 0, 0.55) !important; height: 100vh !important; padding-bottom: 40px !important; box-sizing: border-box !important; }`,
        fromHome && header ? `:root ${header} { opacity: 1 !important; }` : '',
        leaving.length ? `${leaving.join(', ')} { opacity: 1 !important; transform: none !important; transition: none !important; }` : '',
        fromHome ? buildSteamEnterOffCss(classes) : '',
    ].filter((r) => r.length > 0).join('\n');
}

/** Steam's header on the game page, where the launch art layer goes (launchArt); null when its class is unknown. */
export function launchArtHostSelector({ header }: ThemeClasses): string | null {
    return cls(header, 'TopCapsule');
}

/**
 * Spotlight Home's details look (handoff "2. Game Glance (details)"), appended after the 1.1.1 rules so they win
 * without touching them. Same defensive pattern: a rule needing a Steam class that is missing is skipped. On Steam's
 * elements it only sets colours, the focus glow, the scrim, the logo's visibility (its box stays in place) and the
 * Play row's side padding (28 px on the handheld, 24 on a TV); everything else styles our own `.gg-*` elements.
 * The eyebrow/title block is shown only with the full-screen layout, where the logo was; otherwise (a renamed Steam
 * class) it stays hidden and Steam's logo is left alone, so the page never shows two titles.
 */
/** Every action control's ring on its own edge, as Home's buttons (Michael, 2026-12-15), no glow or growth (tokens.focusRing 'edge'). */
const actionRing = important(focusRing('edge', d).replace(';transform:none', ''));
const actionFocused = `${actionRing} transform: none !important;`;
const actionTransition = 'transition: transform 250ms, box-shadow 250ms !important;';

function restyleRules({ header, details, root, play, shared }: ThemeClasses, layout: boolean, heroFit: HeroFit): string[] {
    // Play focused, as Home's: the menu's white ring (by the controller or DOM focus).
    const pillFocused = ` ${actionFocused} `;
    const topCapsule = cls(header, 'TopCapsule');
    const titleImage = cls(header, 'TitleImageContainer');
    const svgTitle = cls(header, 'SVGTitle');
    const inner = cls(details, 'InnerContainer');
    const playSection = cls(root, 'PlaySection');
    const playButton = cls(root, 'ActionButtonAndStatusPanel');
    const menuButton = cls(play, 'MenuButton');
    const cloud = cls(play, 'CloudStatusRow');
    const cloudIcon = cls(play, 'CloudStatusIcon');
    const syncing = cls(play, 'CloudSynching');
    const problem = cls(play, 'CloudSyncProblem');
    const fail = cls(play, 'CloudStatusSyncFail');
    const offline = cls(play, 'OfflineMode');
    const versionRow = cls(shared, 'SharedLibrary');
    const versionLink = versionRow && `${versionRow} a[role="button"]`;

    const rules: string[] = [
        // Steam's temporary saved-launch-option tip is positioned for its stock layout and clips over our hero.
        rule(cls(play, 'LaunchOptionCallout'), ` display: none !important; `),
        rule(cls(play, 'LaunchOptionCalloutMessageContainer'), ` display: none !important; `),
        // Steam's thin download bar under the Play pill is never shown (the pill itself fills, buildDownloadCss), so it
        // cannot flash before the progress is known.
        rule(playButton && `${playButton} [role="progressbar"]`, ` display: none !important; `),
        // The game's accent (buildAccentCss sets it on the page container) becomes the theme's accent:
        // the Play pill, the HLTB goal value and bar. Registered so it can animate, as on Home.
        `@property --glance-accent { syntax: '<color>'; inherits: true; initial-value: ${DEFAULT_ACCENT}; }`,
        // Home's size factor (home/scale sizeFactor): smaller on a TV (TV_QUERY is isTvScreen's threshold).
        `:root { --gg-size: ${SIZE_FACTOR.handheld}; }`,
        `${TV_QUERY} { :root { --gg-size: ${SIZE_FACTOR.tv}; } }`,
        `:root { --gg-d-fit: calc(min(calc(100vw / ${PAGE_LAYOUT.canvas.wide}), calc(100vh / ${PAGE_LAYOUT.canvas.wideHeight})) * ${defaultGrowth(PAGE_LAYOUT.canvas.wideHeight)} * var(--gg-size)); }`,
        `@media (max-aspect-ratio: 17/10) { :root { --gg-d-fit: calc(min(calc(100vw / ${PAGE_LAYOUT.canvas.deck}), calc(100vh / ${PAGE_LAYOUT.canvas.deckHeight})) * ${defaultGrowth(PAGE_LAYOUT.canvas.deckHeight)} * var(--gg-size)); } }`,
        // Drawn at exactly 1px when the fitted unit is within SHARP_SNAP of it, as Home's canvas (home/scale homeCanvas): the
        // open's end frame is laid out with Home's unit, so a page at 0.996 (the PS5 TV) ended the open with a jump. CSS has
        // no if: L is 1px inside the window and 0px outside it, and the clamp's bounds close on 1px only when L is 1px.
        `:root { --gg-d: ${snappedUnitCss('var(--gg-d-fit)')}; }`,
        rule(inner, ` --gg-accent: var(--glance-accent); transition: --glance-accent ${ACCENT_MS}ms ease; `),

        // Side insets (28 handheld): Steam's Play row (2.8vw of its own) and everything placed by --gg-side move together,
        // so the cloud icon's position (counted from --gg-side) stays right.
        playSection ? `:root { --gg-side: ${d(PAGE_LAYOUT.side.base)}; }` : '',
        // A TV (screenScale.isTvScreen: 1.7x the handheld's 828x466 or more: 1408 x 793) takes the status dot's centre line (1.7vw, 24 canvas px) instead of 3.9vw:
        // 56 read too far from the edge on a big screen. The handheld and the Deck get 28, on the status bar's end. (Home does the same: home/insets.)
        playSection ? `${TV_QUERY} { :root { --gg-side: ${d(PAGE_LAYOUT.side.tv)}; } }` : '',
        rule(playSection, ` padding-left: var(--gg-side) !important; padding-right: var(--gg-side) !important; `),

        // Handoff sizes (Play pill 340x60, 60px circles, gap 14), scaled like Home's. They feed the 1.1.1 rules
        // (Play button width, buttons, the cloud icon's position), which keep working unchanged.
        `:root { --gg-play-w: ${d(PAGE_LAYOUT.playW)}; --gg-icon: ${d(PAGE_LAYOUT.icon)}; --gg-gap: ${d(PAGE_LAYOUT.gap)}; }`,
        // The row sits on a 36 gap above the cards: Play row top = H - 386, cards top = H - 290 (handoff).
        rule(playSection, ` padding-top: 0 !important; padding-bottom: ${d(PAGE_LAYOUT.rowH - PAGE_LAYOUT.icon)} !important; `),
        rule(cloud, ` top: 0 !important; `),
        // Steam gives the pill group a fixed min-width in px (164, and 218 for games with a "Play from" arrow), which would
        // push the arrow segment past the slot into the circles. The group is exactly the slot; the arrow sits inside its right end.
        rule(playButton && `${playButton} > div:has(> [role="button"])`, ` min-width: 0 !important; `),
        rule(playButton && `${playButton} [role="button"]`, ` font-size: ${d(PAGE_LAYOUT.pill.font)} !important; font-weight: 700 !important; padding: ${d(8)} ${d(PAGE_LAYOUT.pill.padX)} !important; `),
        // The label bold like Home's (Steam's own class sets 500), so nothing changes at the open transition's hand-over.
        rule(playButton && `${playButton} [role="button"] > div`, ` ${pageType('playLabel', d, true)} color: #ffffff !important; `),
        rule(playButton && `${playButton} [role="button"] svg`, ` width: ${d(PAGE_LAYOUT.pill.icon)} !important; height: ${d(PAGE_LAYOUT.pill.icon)} !important; margin-right: ${d(PAGE_LAYOUT.pill.iconGap)} !important; `),
        rule(playButton && `${playButton} [role="button"] + [role="button"]`, ` flex: 0 0 ${d(PAGE_LAYOUT.playArrow.w)} !important; width: ${d(PAGE_LAYOUT.playArrow.w)} !important; padding: 0 !important; `),
        rule(playButton && `${playButton} [role="button"] + [role="button"] svg`, ` width: ${d(PAGE_LAYOUT.playArrow.glyph)} !important; height: ${d(PAGE_LAYOUT.playArrow.glyph)} !important; `),
        // Its ring is Home's: 1 d unit (1 canvas px on Home), never 1 px, which is drawn on whole device px (2 at the Ally's
        // 2.32) and read brighter than Home's as the open transition handed over (Michael on the Ally). Not the cloud: placed
        // at a fractional position, its 1 px is drawn soft like Home's already. Its colour is Home's, as bright as Home's (ringBoost).
        // Section 7: Play and the buttons take soft corners (the 1.1.1 layout keeps its round ones).
        rule(playButton && `${playButton} > div:has(> [role="button"])`, ` border-radius: ${R_PLAY} !important; `),
        rule(menuButton, ` border-radius: ${R_TILE} !important; `),
        rule(cloud, ` border-radius: ${R_TILE} !important; `),
        rule(menuButton, ` ${important(frostSurface(d(16)))} border-width: ${d(1)} !important; border-color: ${CONTROL_EDGE} !important; ${actionTransition} `),
        rule(menuButton && `${NOT_MOUSE} ${menuButton}.gpfocus`, ` background: ${TOKENS.strong} !important; color: #ffffff !important; ${actionFocused} `),
        // (Each focus look here also under DOM focus: after a tap or a click Steam keeps focus but drops gpfocus, and a page
        // opened that way has its Play focused without it, which the open transition lands on.)
        rule(menuButton && `${NOT_MOUSE} ${menuButton}:focus`, ` background: ${TOKENS.strong} !important; color: #ffffff !important; ${actionFocused} `),
        rule(menuButton && `${NOT_MOUSE} ${menuButton}:is(.gpfocus, :focus) svg`, ` color: #ffffff !important; `),
        rule(menuButton && `${menuButton} svg`, ` width: ${d(PAGE_LAYOUT.circleIcon)} !important; height: ${d(PAGE_LAYOUT.circleIcon)} !important; `),
        // The cloud status is the same circle as the others (Steam's own row background, and the lighter 1.1.1 fill, gave it
        // a lighter tinted disc); its icon keeps the state colour, re-tuned for the dark fill (CLOUD_COLOURS, shared with
        // Home) with a dark halo for bright art. Focus keeps the state colour and adds Home’s ring.
        rule(cloud, ` ${important(frostSurface(d(16)))} border-width: ${d(1)} !important; border-color: ${CONTROL_EDGE} !important;
            box-shadow: none !important; ${actionTransition}
            --gg-ok: ${CLOUD_COLOURS.ok}; --gg-warn: ${CLOUD_COLOURS.busy}; --gg-bad: ${CLOUD_COLOURS.bad}; --gg-off: ${CLOUD_COLOURS.off}; `),
        rule(cloud && `${cloud} svg`, ` filter: drop-shadow(0 0 ${d(1.5)} rgba(0, 0, 0, 0.7)) !important; `),
        rule(cloud && `${cloud} svg`, ` width: ${d(PAGE_LAYOUT.cloudIcon)} !important; height: ${d(PAGE_LAYOUT.cloudIcon)} !important; `),
        // Centred as Home's: Steam's icon box (16 u in the 1.1.1 theme) as tall as the icon, which hung out of its bottom
        // and sat low in the circle after the open transition (1.65 px docked, Michael on the Ally).
        rule(cloudIcon, ` height: ${d(PAGE_LAYOUT.cloudIcon)} !important; `),
        // One white cloud in every state, as Home's (#64): Steam's state icon is hidden and ours drawn in its place, with
        // the halo; the state is the badge at the top right (CLOUD_DOT, from --gg-cloud-dot set by the state rules above).
        rule(cloud, ` color: #ffffff !important; overflow: visible !important; `),
        rule(cloud && syncing && [`${cloud}${syncing}`, `${syncing} ${cloud}`, `${cloud} ${syncing}`], ` color: #ffffff !important; --gg-cloud-dot: var(--gg-warn); `),
        rule(cloud && problem && [`${cloud}${problem}`, `${problem} ${cloud}`, `${cloud} ${problem}`], ` color: #ffffff !important; --gg-cloud-dot: var(--gg-bad); `),
        rule(cloud && fail && [`${cloud}${fail}`, `${fail} ${cloud}`, `${cloud} ${fail}`], ` color: #ffffff !important; --gg-cloud-dot: var(--gg-bad); `),
        rule(cloud && offline && `${offline} ${cloud}`, ` color: #ffffff !important; --gg-cloud-dot: var(--gg-off); `),
        rule(cloud && `${cloud} svg`, ` display: none !important; `),
        rule(cloud && `${cloud}::before`, ` content: "" !important; display: block !important; position: absolute !important; inset: 0 !important; margin: auto !important; width: ${d(PAGE_LAYOUT.cloudIcon)} !important; height: ${d(PAGE_LAYOUT.cloudIcon)} !important;
            background: ${CLOUD_GLYPH_URL} center / contain no-repeat !important; filter: drop-shadow(0 0 ${d(1.5)} rgba(0, 0, 0, 0.7)) !important; `),
        rule(cloud && `${cloud}::after`, ` content: "" !important; position: absolute !important; top: ${d(CLOUD_DOT.inset)} !important; right: ${d(CLOUD_DOT.inset)} !important;
            left: auto !important; bottom: auto !important; margin: 0 !important;
            width: ${d(CLOUD_DOT.size)} !important; height: ${d(CLOUD_DOT.size)} !important; box-sizing: content-box !important; border-radius: 50% !important;
            background: var(--gg-cloud-dot, var(--gg-ok)) !important; border: none !important; box-shadow: 0 0 0 ${d(CLOUD_DOT.ring)} ${CLOUD_DOT.ringColour} !important; pointer-events: none !important; `),
        rule(cloud && `${NOT_MOUSE} ${cloud}.gpfocus`, ` background: ${TOKENS.strong} !important; ${actionFocused} `),
        rule(cloud && `${NOT_MOUSE} ${cloud}:focus`, ` background: ${TOKENS.strong} !important; ${actionFocused} `),

        // Play: white words and glyph on the accent pill, as on Home. Focused as Home's Play: the fill stays the accent (no
        // lighter overlay) and the menu's white ring.
        rule(playButton && `${playButton} [role="button"]`, ` color: #ffffff !important; `),
        rule(playButton && `${NOT_MOUSE} ${playButton} [role="button"].gpfocus`, ` background: transparent !important; `),
        rule(playButton && `${NOT_MOUSE} ${playButton} [role="button"]:focus`, ` background: transparent !important; `),
        // The "Play from" arrow focused: the pill shows its focus (below) and the arrow's segment is tinted, as on Home.
        rule(playButton && `${NOT_MOUSE} ${playButton} [role="button"] + [role="button"].gpfocus`, ` background: rgba(255, 255, 255, 0.28) !important; `),
        rule(playButton && `${NOT_MOUSE} ${playButton} [role="button"] + [role="button"]:focus`, ` background: rgba(255, 255, 255, 0.28) !important; `),
        // Steam's focus shine on Play (a green gradient on its ::after) would show over the accent pill.
        rule(playButton && `${playButton} [role="button"]::after`, ` display: none !important; `),
        rule(playButton && `${playButton} > div:has(> [role="button"])`, ` transition: transform 250ms, box-shadow 250ms !important; `),
        rule(playButton && `${NOT_MOUSE} ${playButton} > div:has(> [role="button"].gpfocus)`, pillFocused),
        rule(playButton && `${NOT_MOUSE} ${playButton} > div:has(> [role="button"]:focus)`, pillFocused),
        // A mouse over anything clickable (home/mouseMode, never a finger or the controller): Home's hover ring, ring only, in
        // d units, focused too: the focus looks are off in mouse mode (NOT_MOUSE). The pill with its "Play from" arrow takes it as one.
        rule(playButton && `${HOVER} ${playButton} > div:has(> [role="button"]):hover`, ` box-shadow: ${hoverRing(d(2))} !important; `),
        rule(menuButton && `${HOVER} ${menuButton}:hover`, ` box-shadow: ${hoverRing(d(2))} !important; `),
        rule(cloud && `${HOVER} ${cloud}:hover`, ` box-shadow: ${hoverRing(d(2))} !important; `),
        // With the focus looks off, Steam's own show through on a focused button: its fill on Play and the arrow (blue, green
        // for some games) and a dark icon on the circles, meant for its white focus look (black on the glass after coming
        // back to the page, Michael on the Ally). In mouse mode a focused button keeps its look at rest instead.
        rule(playButton && `${HOVER} ${playButton} [role="button"]:is(.gpfocus, :focus)`, ` background: transparent !important; color: #ffffff !important; `),
        rule(menuButton && `${HOVER} ${menuButton}:is(.gpfocus, :focus)`, ` color: #ffffff !important; `),
        rule(menuButton && `${HOVER} ${menuButton}:is(.gpfocus, :focus) svg`, ` color: #ffffff !important; `),

        // Eyebrow ("Last played · Today", accent) and the 64px/800 title, at most two lines. Hidden unless the
        // full-screen layout applies (below): all-or-nothing, like the rest of the layout.
        `.gg-titleblock { display: none; flex-direction: column; gap: ${d(PAGE_LAYOUT.titleBlock.gap)}; max-width: ${d(640)}; margin: 1vh var(--gg-side); color: #fff; font-family: inherit; }`,
        `.gg-eyebrow { ${pageType('eyebrow', d)} ${EYEBROW(d)}; }`,
        `.gg-metadata { display: flex; flex-wrap: wrap; align-items: center; column-gap: ${d(16)}; row-gap: ${d(6)}; }`,
        `.gg-availability { display: inline-flex; align-items: center; gap: ${d(6)}; font-size: ${d(PAGE_LAYOUT.titleBlock.eyebrow)}; line-height: 1.2; font-weight: 700; text-transform: uppercase; color: #fff; }`,
        `.gg-availability img { display: block; width: ${d(14)}; height: ${d(14)}; object-fit: contain; }`,
        // Keep the native fallback until the mirrored reason exists; never hide the only explanation.
        rule(layout && inner && cls(play, 'StatusAndStats') && cls(play, 'PermanentlyUnavailable') ? `${inner}:has(> .gg-titleblock .gg-availability) ${cls(play, 'StatusAndStats')}${cls(play, 'PermanentlyUnavailable')}` : null, ` display: none !important; `),
        // The clip gets a bleed for descenders and the shadow; equal negative margins keep the box at two lines.
        `.gg-title { margin: calc(-1 * ${d(16)}); padding: ${d(16)}; ${pageType('title', d)} font-size: calc(${d(PAGE_TYPE.title.size)} * var(${TITLE_SCALE_VAR}, 1));
            text-wrap: balance; text-shadow: 0 ${d(4)} ${d(30)} rgba(0, 0, 0, 0.4); overflow-wrap: anywhere;
            display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; overflow: hidden; }`,

        // The logo option (components/GameTitle): the game's logo in the title's place, the same box as on Home (homeCss.LOGO_BOX).
        `.gg-logo { display: block; width: auto; height: auto; max-width: ${d(LOGO_BOX.width)}; max-height: ${d(LOGO_BOX.height)}; object-fit: contain; object-position: left bottom;
            filter: ${logoShadow(d)}; }`,

        // Cards: grid 1.1fr / 1fr, gap 18; padding 20x24, radius 16, the handoff's glass (its ring 1 d unit, as Home's: see the
        // menu circles); its type sizes. Each card at most
        // its own width (cardMaxWidths): with room to spare the info card stays left, HowLongToBeat at the right edge.
        normalCardsCss('gg', d),
        // A card that responds to a tap (#24, components/cardActions) gives a little under the finger.
        `.gg-card-tap { transition: transform 120ms ease, box-shadow 120ms ease; }`,
        `.gg-card-tap:active { transform: scale(0.98); }`,
        // Under a mouse, a card lifts with the hover ring, as Home's feed cards do; a press still gives.
        `${HOVER} .gg-card-tap:hover { box-shadow: ${hoverRing(d(2))} !important; transform: translateY(${d(-2)}); }`,
        `${HOVER} .gg-card-tap:hover:active { transform: translateY(${d(-2)}) scale(0.98); }`,
        // Selected with the controller (logic/cardNav, components/GameHero): a tight white edge inside the card, as the
        // page's buttons (focusRing 'edge'), with no lift, shadow or glow: a glow is for game art only (Michael, 2026-12-15).
        // In d units; off in mouse mode, as every focus look (the hover look is the mouse's).
        `${NOT_MOUSE} .gg-card-nav.gg-card-focus, ${NOT_MOUSE} .gg-card-nav:focus { ${`${focusRing('edge', d)};box-shadow:none`.split(';').map((x) => (x.startsWith('transform') ? `${x};` : `${x} !important;`)).join(' ')} }`,
        // Steam's page panel lies over the cards (a tap landed on it, on the Deck): the hero is lifted above it and takes
        // no touches itself, only the tappable cards do, so nothing of Steam's below is covered.
        `.gg-hero { z-index: 2; pointer-events: none; }`,
        `.gg-hero .gg-card-tap { pointer-events: auto; }`,
        // The glass blurs the art behind it. Steam lays the page out as a preserve-3d scene with the hero art in it, and a
        // backdrop-filter inside a flat container sees only that container: the cards (in the hero) and the round buttons
        // (three flat levels under the play section) showed the art sharp through their tint, only the cloud (a direct child
        // of the scene) blurred it (probed on the Ally). Every container down to them keeps the scene going.
        `.gg-hero, .gg-cards { transform-style: preserve-3d; }`,
        rule(playSection && menuButton && [`${playSection}:has(${menuButton})`, `${playSection} :has(${menuButton})`], ' transform-style: preserve-3d !important; '),
        // No chevron hint (handoff has none). The source pill stays, expanded, level with the Play row at the right.
        `.gg-more { display: none; }`,
        `.gg-pill { top: calc(-1 * ${d(PAGE_LAYOUT.storePillTop)}); ${sourcePillLook(d)} }`,
        `.gg-pill-icon { ${sourcePillIcon(d)} }`,
        // The native copy chooser is activated by the family pill; its stock row and circle stay hidden.
        rule(versionRow, ` display: none !important; position: static !important; height: 0 !important; min-height: 0 !important; margin: 0 !important; padding: 0 !important; overflow: hidden !important; font-size: 0 !important; line-height: 0 !important; pointer-events: none !important; `),
        rule(versionLink, ` display: none !important; `),
        `.gg-copy-pill { cursor: pointer; pointer-events: auto; ${actionTransition} }`,
        `.gg-native-store-switcher { visibility: hidden !important; pointer-events: none !important; }`,
        `.gg-native-store-switcher > [role="combobox"] { width: 100% !important; min-width: 0 !important; height: 100% !important; }`,
        // The holder of the store pill's face and the family pill: unglazed, and part of Steam's 3D scene (as .gg-hero), so the
        // glass in it sees the art. A blurred or flat holder showed the family pill's art sharp (probed on the Ally).
        `.gg-pill.gg-store-selectable { padding: 0; border: 0; background: transparent; backdrop-filter: none; transform-style: preserve-3d; }`,
        `.gg-store-face { display: inline-flex; align-items: center; border: 1px solid; color: #fff; ${sourcePillLook(d)} }`,
        // The store pill turned off (settings.storePill): the family pill alone, ending where the store pill would.
        `.gg-pill-bare .gg-family { right: 0; }`,
        `.gg-store-choice { display: inline-flex; align-items: center; border: 1px solid; cursor: pointer; pointer-events: auto; color: #fff; ${sourcePillLook(d)} ${actionTransition} }`,
        `${NOT_MOUSE} .gg-store-choice:is(.gpfocus, .gg-store-focus, :focus) { background: rgba(12, 16, 22, 0.4) !important; color: #fff !important; ${actionFocused} }`,
        `${HOVER} .gg-store-choice:hover { box-shadow: ${hoverRing(d(2))} !important; }`,
        `.gg-copy-plus { flex: 0 0 auto; display: block; margin-left: ${d(8)}; width: ${d(12)}; height: ${d(12)}; }`,
        `${NOT_MOUSE} .gg-copy-pill:is(.gpfocus, .gg-copy-focus, :focus) { background: rgba(12, 16, 22, 0.4) !important; color: #fff !important; ${actionRing} transform: translateY(-50%) !important; }`,
        `${HOVER} .gg-copy-pill:hover { box-shadow: ${hoverRing(d(2))} !important; }`,
        `.gg-family { position: absolute; right: calc(100% + ${d(10)}); top: 50%; transform: translateY(-50%); display: inline-flex; align-items: center;
            margin: 0; border: 1px solid; color: #fff; line-height: 1; white-space: nowrap; ${sourcePillLook(d)} }`,
        `.gg-family-icon { flex: 0 0 auto; ${sourcePillIcon(d)} }`,
        // How many people play now (spec 2026-11-12-player-count-pill): the family pill's look, left of the family pill
        // (styles/playersFit writes --gg-family-w), or right-aligned above the pills when the row would reach past the
        // right-hand stat card (data-players="above").
        `.gg-players { position: absolute; right: calc(100% + ${d(10)}); top: 50%; transform: translateY(-50%); display: inline-flex; align-items: center;
            margin: 0; border: 1px solid; color: #fff; line-height: 1; white-space: nowrap; ${sourcePillLook(d)} }`,
        `.gg-pill:has(> .gg-family) > .gg-players { right: calc(100% + var(--gg-family-w, 0px) + ${d(20)}); }`,
        `.gg-pill-bare > .gg-players { right: 0; }`,
        `.gg-pill-bare:has(> .gg-family) > .gg-players { right: calc(var(--gg-family-w, 0px) + ${d(10)}); }`,
        `.gg-pill[data-players="above"] > .gg-players { right: 0; top: auto; bottom: calc(100% + ${d(10)}); transform: none; }`,
        `.gg-players-dot { flex: 0 0 auto; width: 0.55em; height: 0.55em; margin-right: 0.55em; border-radius: 50%; background: #5fd38d; box-shadow: 0 0 0.5em #5fd38d; }`,
        `.gg-players-choice { cursor: pointer; pointer-events: auto; ${actionTransition} }`,
        `${NOT_MOUSE} .gg-players-choice:is(.gpfocus, .gg-players-focus, :focus) { background: rgba(12, 16, 22, 0.4) !important; color: #fff !important; ${actionRing} }`,
        `${HOVER} .gg-players-choice:hover { box-shadow: ${hoverRing(d(2))} !important; }`,
        // PlayCount's own badge while ours stands in for it: kept in the page (its button opens PlayCount's chart).
        `.gg-native-playcount { visibility: hidden !important; pointer-events: none !important; }`,
    ];

    if (layout) {
        rules.push(
            // Steam's header crops the hero at 50% 50%, Home at 50% 30%: the same image then sits the same on both screens,
            // so the open transition's hand-over shows no jump (identical for standard heroes; taller custom art differs).
            ...(overFill(heroFit)
                ? [
                      // Fit (home/heroFit): the whole art at the top centre, fading (--gg-hero-mask) into the art fill under it, a
                      // blurred copy of the same image (--gg-hero-fill; both set by GameHero), as Home draws it. This replaces the
                      // 50% 30% crop: left beside it, that rule would push the fitted art down by 30% of the leftover height.
                      // The fill sits behind the art (z-index -1 in the isolated header) and the art keeps Steam's order, so the
                      // header's scrims (its ::after) still shade it, as Home's scrims shade Home's art; the fill's blurred edges
                      // are clipped to the header, not drawn over Steam's tabs below it.
                      rule(topCapsule, ` isolation: isolate !important; overflow: clip !important; `),
                      rule(topCapsule && `${topCapsule}::before`, ` content: "" !important; position: absolute !important; inset: -120px !important; z-index: -1 !important;
                          background: var(--gg-hero-fill, none) center / cover no-repeat !important; filter: ${ART_FILL_FILTER} !important; pointer-events: none !important; `),
                      // Steam draws its low-resolution blur as an image or a canvas (including custom heroes). Keep both only as loading fallbacks.
                      rule(topCapsule && `${topCapsule} img[src*="_blur"]`, ` visibility: var(--gg-hero-placeholder, visible) !important; `),
                      rule(topCapsule && `${topCapsule} canvas`, ` visibility: var(--gg-hero-placeholder, visible) !important; `),
                      heroFit === 'expanded'
                          ? // Expanded: the art covers the top of the header, centred, fading into the fill at its box's bottom (Home's .gh-hero-expanded).
                            rule(topCapsule && `${topCapsule} img:not([src*="_blur"])`, ` height: ${EXPANDED_HEIGHT * 100}% !important; object-fit: cover !important; object-position: center !important;
                          -webkit-mask-image: ${EXPANDED_MASK} !important; mask-image: ${EXPANDED_MASK} !important; `)
                          : // Until GameHero has set the art's own fade, the standard hero's (wide art: its height is 100vw / 3.1).
                            rule(topCapsule && `${topCapsule} img:not([src*="_blur"])`, ` object-fit: contain !important; object-position: center top !important;
                          -webkit-mask-image: var(--gg-hero-mask, ${STANDARD_FIT_MASK}) !important; mask-image: var(--gg-hero-mask, ${STANDARD_FIT_MASK}) !important; `),
                  ]
                : [rule(topCapsule && `${topCapsule} img`, ` object-position: 50% 30% !important; `)]),
            // The title (or logo) and the eyebrow under it, at the left inset, their bottom the row-to-cards gap (36) above the
            // Play row on every screen (the row sits lower on a TV, --gg-play-top's media query): title, eyebrow, row and
            // cards stay one stack, the eyebrow always the same distance above the row, and a longer title grows upward.
            // Anchor the bottom through layout, not a percentage transform: on Steam CEF that transform resamples the
            // small eyebrow and its glow, visibly dimming it when the crisp Home bridge hands over. Keep its stacking context.
            rule(`${inner} > .gg-titleblock`, ` display: flex !important; position: absolute !important; top: auto !important; bottom: calc(100% - var(--gg-play-top) + ${d(PAGE_LAYOUT.titleGap)}) !important;
                transform: none !important; z-index: 0; left: var(--gg-side) !important; right: var(--gg-side) !important; margin: 0 !important; `),
            // Steam's logo, and its text title for games without one, give way to our title (hidden in place), only
            // while our title is on the page: Steam's header is the first child of the page container.
            rule(titleImage && `${inner}:has(> .gg-titleblock) ${topCapsule} ${titleImage}`, ` visibility: hidden !important; `),
            rule(svgTitle && `${inner}:has(> .gg-titleblock) ${topCapsule} ${svgTitle}`, ` visibility: hidden !important; `),
            // HLTB for Deck (hulkrelax/hltb-for-deck) splices its row in before Steam's overview once its lookup answers; in
            // flow (its default style), it pushed the Play row onto our cards (#67). Our HowLongToBeat card shows the same times.
            rule(`${inner} > #hltb-for-deck`, ` display: none !important; `),
            // Handoff: Play row top = H - 386 and row = pill 60 + 36 gap, so the cards (at the row's bottom) start at H - 290.
            `:root { --gg-play-top: calc(100vh - ${d(PAGE_LAYOUT.playTop.spotlight)}); --gg-row-h: ${d(PAGE_LAYOUT.rowH)}; }`,
            // A TV (the side inset's media query): Steam's legend is a fixed STEAM_LEGEND_PX at every size, so the handoff's
            // H - 386, made for the handheld (where the legend is a third of that space), left a wide band under the cards.
            // There the row and cards are set from the bottom: the cards (three description lines, TV_CARDS_H) end the TV's
            // side inset (24) above the legend. The handheld and the Deck keep H - 386.
            `${TV_QUERY} { :root { --gg-play-top: calc(100vh - ${STEAM_LEGEND_PX}px - ${d(PAGE_LAYOUT.rowH + TV_CARDS_H + TV_CARDS_GAP)}); } }`,
        );
    }
    return rules;
}

/**
 * The restyled page's look in Page shading None (SHADE_NONE, Home's .gh-shade-none twins): after restyleRules, each
 * !important on the selector the restyle styles the element by, so the focus and hover rules (more specific) still win.
 */
function shadeNoneRules({ root, play }: ThemeClasses): string[] {
    const S = SHADE_NONE;
    const cloud = cls(play, 'CloudStatusRow');
    const playButton = cls(root, 'ActionButtonAndStatusPanel');
    const menuButton = cls(play, 'MenuButton');
    const glass = ` background: ${S.glass} !important; border-color: ${ring(Number(S.edge))} !important; color: #fff !important; `;
    const pill = playButton && `${playButton} > div:has(> [role="button"])`;
    return [
        rule(menuButton, `${glass} border-color: ${CONTROL_EDGE} !important;`),
        rule(cloud, `${glass} border-color: ${CONTROL_EDGE} !important;`),
        ...['.gg-pill:not(.gg-store-selectable)', '.gg-family', '.gg-store-choice', '.gg-store-face', '.gg-players'].map((sel) => `${sel} {${glass}}`),
        ...['.gg-card', '.gg-clean-info'].map((sel) => `${sel} {${glass} border-color: ${CONTROL_EDGE} !important; }`),
        `.gg-label { text-shadow: ${S.labelShadow(d)} !important; }`,
        `.gg-value { text-shadow: ${S.labelShadow(d)} !important; }`,
        // A colour only: the download fill is the pill's background image (buildDownloadCss). The page pill has no border,
        // so Home's dark edge is an inset ring here.
        rule(pill, ` background-color: ${S.pill} !important; box-shadow: inset 0 0 0 ${d(1)} ${S.pillEdge}, ${S.pillShadow(d)} !important; text-shadow: ${S.pillTextShadow(d)} !important; `),
        rule(playButton && `${playButton} [role="button"] > div`, ` text-shadow: ${S.pillTextShadow(d)} !important; `),
    ];
}

/** The page's new parts' fade-in after the open transition (motion.OPEN_TIMINGS.reveal, rise feedRise). */
const ARRIVE_MS = 200;
const ARRIVE_RISE_PX = 14;

/**
 * The game page arriving after Spotlight Home's open transition (data/openIntent). 'parts': Home morphed into the page,
 * so only what Home had no counterpart for is hidden (Spotlight: the description, the HowLongToBeat title, its other
 * tiers, caption and bar; both looks: a size column, the family pill; Clean: the bars). 'all': the
 * whole page but its art (our title block and cards, Steam's Play row), lowered by the rise. `revealed`: the same
 * elements back to visible over ARRIVE_MS. Its own stylesheet, only with the full-screen layout; '' otherwise.
 */
export function buildArrivingCss(
    classes: ThemeClasses, look: 'spotlight' | 'clean', mode: 'parts' | 'all', revealed = false,
    extra: { cloud?: boolean; bars?: string[]; desc?: boolean; hltb?: boolean; family?: boolean; players?: boolean; missing?: string[]; size?: boolean; uninstall?: boolean } = {},
): string {
    const { header, details, root, play } = classes;
    if (!(cls(header, 'TopCapsule') && cls(details, 'InnerContainer') && cls(details, 'AppDetailsOverviewPanel') && cls(root, 'AppDetailsContainer'))) return '';
    // Not the cloud button: Home's moves into its place, so the page's own must be there at once. Unless Home showed
    // none (`extra.cloud`: its state was not known yet), when the page's arrives like the other new parts.
    const cloud = extra.cloud ? cls(play, 'CloudStatusRow') : null;
    // Nor the family pill when Home showed one (`extra.family`): it moved in with Home's store pill.
    // A stat column Home showed no chip for (`extra.missing`: a new game's Play time), and Unifideck's store version
    // dropdown (Steam's DialogDropDown), arrive too instead of popping in.
    const missing = (extra.missing ?? []).filter((key) => /^[a-z]+$/i.test(key)).map((key) => `[data-stat="${key}"]`);
    // Unifideck's Uninstall circle (its installed row's fourth button: Home's row has none) arrives too, not popping in;
    // unless Home drew one at its place as it opened (`extra.uninstall`: homeCss .gh-open-circle), when the page's is
    // there at once under the copy (arriving after the copy had faded, it flickered).
    const buttons = cls(root, 'AppButtons');
    const uninstall = buttons && !extra.uninstall ? [`${UNIFIDECK_PAGE} ${buttons}:has(> :nth-child(4)) > :nth-child(n+4)`] : [];
    const shared = [...(extra.size ? [] : ['[data-stat="size"]']), ...uninstall, ...missing, ...(extra.family ? [] : ['.gg-family']), ...(extra.players ? [] : ['.gg-players']), ...(cloud ? [cloud] : []), ':has(> .DialogDropDown_CurrentDisplay)'];
    // Spotlight: the description and the HowLongToBeat card's rest, unless Home drew them as it opened (`extra.desc`,
    // `extra.hltb`: home/OpenExtras), when the page's are there at once under Home's copy. Another featured card's caption
    // and empty line are there at once: Home's normal copy draws that whole card.
    const desc = extra.desc ? [] : ['.gg-desc'];
    const hltb = extra.hltb ? [] : ['.gg-hltb > .gg-label', '.gg-hltb [data-stat="hltb"] > .gg-label', '.gg-hltb [data-stat="mainExtras"]', '.gg-hltb [data-stat="completionist"]', '.gg-hltb .gg-caption', '.gg-hltb .gg-bar', '.gg-hltb .gg-muted'];
    const parts = look === 'spotlight'
        ? [...desc, ...hltb, ...shared]
        : [...shared, cleanBarsArriving(extra.bars)];
    const all = present(['.gg-titleblock', '.gg-hero', cls(root, 'PlaySection')]);
    const list = mode === 'all' ? all : parts;
    // Steam fades every page in by itself (TopLevelTransition: 200 ms delay, then 600 ms; probed on the Ally). Under the
    // open transition's bridge that fade would show black; the arriving page is shown at once instead.
    const steamFade = buildSteamEnterOffCss(classes);
    // Revealed: 'all' lifts the whole page back from its rise; 'parts' only fades in, so a part placed by its own
    // transform (the family pill's translateY(-50%) beside the store pill) keeps it.
    const body = revealed
        ? mode === 'all'
            ? ` opacity: 1 !important; transform: none !important; transition: opacity ${ARRIVE_MS}ms ease, transform ${ARRIVE_MS}ms cubic-bezier(.2,.8,.2,1) !important; `
            : ` opacity: 1 !important; transition: opacity ${ARRIVE_MS}ms ease !important; `
        : mode === 'all'
            ? ` opacity: 0 !important; transform: translateY(${ARRIVE_RISE_PX}px) !important; `
            : ' opacity: 0 !important; ';
    // Steam fades its focus look onto Play (background and colour, 200 ms) as it focuses it, after the page is ready;
    // Home's copy already shows Play focused, so the page's must be lit at once.
    const playButton = cls(root, 'ActionButtonAndStatusPanel');
    const focusAtOnce = rule(playButton && [`${playButton} [role="button"]`, `${playButton} > div:has(> [role="button"])`], ' transition: none !important; ');
    // (The glass, Clean panel and Spotlight cards, keeps its own blur: Home's copy draws it blurred too.)
    // The native inner container already exists when the per-game accent stylesheet mounts. Do not transition
    // from its previous/default accent under the bridge: the new eyebrow glow makes that warm-up conspicuous.
    const accentAtOnce = rule(cls(details, 'InnerContainer'), ' transition: none !important; ');
    return [steamFade, rule(list, body), focusAtOnce, accentAtOnce].filter((r) => r.length > 0).join('\n');
}

/** Clean's bars that arrive: all of them, or (`brought`: the stats whose bar Home's morph moved into place) the others. */
function cleanBarsArriving(brought: string[] | undefined): string {
    if (!brought || brought.length === 0) return '.gg-clean-info .gg-bar';
    return `.gg-clean-info > [data-stat]${brought.map((key) => `:not([data-stat="${key.replace(/[^a-z]/gi, '')}"])`).join('')} .gg-bar`;
}

/**
 * Steam's own page-enter fade switched off (TopLevelTransition Enter/EnterActive: a 200 ms delay, then 600 ms of
 * opacity and transform; probed on the Ally). The open transition's bridge carries it while it is up (so Steam's own
 * page, too, is there at once under it) and the arriving Game Glance page repeats it; '' when the classes are unknown.
 */
export function buildSteamEnterOffCss({ transition }: ThemeClasses): string {
    const top = cls(transition, 'TopLevelTransition');
    const enter = cls(transition, 'Enter');
    const enterActive = cls(transition, 'EnterActive');
    if (!top || !enter || !enterActive) return '';
    const exit = cls(transition, 'Exit');
    const exitActive = cls(transition, 'ExitActive');
    return [
        rule([`${top}${enter}`, `${top}${enterActive}`], ' opacity: 1 !important; transform: none !important; transition: none !important; '),
        // The page leaving (Home) is hidden at once: its exit animation drew it, offset, under the fading bridge. Only
        // hidden: Steam unmounts it when that animation ends, so the animation itself must still run.
        exit && exitActive ? rule([`${top}${exit}`, `${top}${exitActive}`], ' visibility: hidden !important; ') : '',
    ].filter((r) => r.length > 0).join('\n');
}

/** What the page's "ready" check reads (styles/pageReady): Steam's hero image (not its blurred placeholder), our title block, Steam's Play row, and its focus there (gpfocus, or DOM focus alone for a page opened by a tap or a click). */
export function arrivalSelectors({ header, root }: ThemeClasses): { headerImg: string | null; titleblock: string; play: string | null; focus: string | null } {
    const topCapsule = cls(header, 'TopCapsule');
    const play = cls(root, 'PlaySection');
    return { headerImg: topCapsule && `${topCapsule} img:not([src*="_blur"])`, titleblock: '.gg-titleblock', play, focus: play && `${play} .gpfocus, ${play} :focus` };
}

/** Steam's footer (one element over every page, Home's and the game page's alike), or null when its class is unknown. */
export function steamFooterSelector({ footer }: ThemeClasses): string | null {
    return cls(footer, 'BasicFooter');
}

/** The game's accent on Steam's page container (Play and our elements both inherit it); nothing for a non-#rrggbb value. */
export function buildAccentCss({ details }: ThemeClasses, color: string): string {
    if (!/^#[0-9a-f]{6}$/i.test(color)) return '';
    return rule(cls(details, 'InnerContainer'), ` --glance-accent: ${color}; --glance-accent-text: ${legibleAccent(color)}; `);
}

/** The details Play pill's download fill: its darker layer's width, eased like Home's. */
const DOWNLOAD_FILL = DOWNLOAD_FILL_COLOR;

/**
 * While Steam downloads the game (restyled page only): the Play pill fills left to right with `percent` (0..100)
 * (Steam's own bar under it is hidden by the restyle rules). The pill keeps Steam's own label (Pause, Download...); only
 * the fill is ours. Nothing without a usable percent, or without the pill's class.
 * Separate from buildThemeCss, whose output (and its baseline test) is untouched. Pure.
 */
/**
 * Space required at the restyled Install pill's right end (`size`: formatted, e.g. "2.3 GB"; null: none), faded like a
 * price tag, where a playable game's "Play from" arrow would be (an Install pill never has one). A style, not an element:
 * Steam's button is Steam's to redraw. The page passes a size only while the game is not installed and not downloading.
 */
export function buildInstallSizeCss({ root }: ThemeClasses, size: string | null): string {
    const text = size?.replace(/["\\\n]/g, '').trim();
    if (!text) return '';
    const playButton = cls(root, 'ActionButtonAndStatusPanel');
    if (!playButton) return '';
    const button = `${playButton} [role="button"]:first-child`;
    return [
        rule(button, ` position: relative !important; `),
        // On the label's ::after, placed against the button (the label is not positioned): the button's own ::after is
        // Steam's (a hidden animation whose rule outranks ours; seen on the Deck).
        rule(`${button} > div::after`, ` content: "${text}"; position: absolute; right: ${d(PAGE_LAYOUT.pill.padX)}; top: 50%; transform: translateY(-50%);
            font-size: ${d(PAGE_LAYOUT.pill.sizeFont)}; font-weight: 500; color: #ffffff; opacity: 0.72; white-space: nowrap; pointer-events: none; `),
    ].join('\n');
}

export function buildDownloadCss({ root }: ThemeClasses, percent: number | null): string {
    if (percent === null || !Number.isFinite(percent)) return '';
    const playButton = cls(root, 'ActionButtonAndStatusPanel');
    if (!playButton) return '';
    const p = Math.min(100, Math.max(0, Math.round(percent)));
    return [
        rule(`${playButton} > div:has(> [role="button"])`,
            ` background-image: linear-gradient(${DOWNLOAD_FILL}, ${DOWNLOAD_FILL}) !important; background-repeat: no-repeat !important;
            background-size: ${p}% 100% !important; transition: background-size ${DOWNLOAD_FILL_MS}ms linear !important; `),
    ].join('\n');
}
