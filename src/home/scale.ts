import { STACK_BOTTOM, GIVE_WAY } from './giveWay';
import { isTvScreen } from '../styles/screenScale';

export interface HomeCanvas {
    logicalWidth: number;
    logicalHeight: number;
    scale: number;
}

const WIDE = { logicalWidth: 1440, logicalHeight: 810 }; // 16:9 (a 1920x1080 window renders it x4/3 before the default growth)
const DECK = { logicalWidth: 1280, logicalHeight: 800 }; // 16:10 (Steam Deck renders it x1)
const WIDE_ASPECT = 1.7;

/**
 * The logical canvas Home is authored on, and the factor that scales it to the real screen: by the limiting side, so
 * the authored height always fits. A screen wider than 16:9 (21:9, 32:9) scales by its height and gets a wider canvas
 * (more side room) instead of a shorter one, which pushed the games row and tabs off-screen. 16:9, 16:10 and narrower
 * screens are limited by their width, as before. The game page's d unit follows the same rule (themeCss pageDUnit, --gg-d).
 * Sizes are CSS px of the Big Picture window. A zero, negative or non-finite size gives scale 1.
 */
export function baseCanvas(width: number, height: number): HomeCanvas {
    const valid = Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0;
    if (!valid) return { ...DECK, scale: 1 };
    const canvas = width / height > WIDE_ASPECT ? WIDE : DECK;
    const byWidth = width / canvas.logicalWidth;
    const byHeight = height / canvas.logicalHeight;
    if (byWidth <= byHeight) return { ...canvas, scale: byWidth };
    return { logicalWidth: width / byHeight, logicalHeight: canvas.logicalHeight, scale: byHeight };
}

/**
 * The canvas's inline style: its logical size, scaled to the box. Hidden until the box has a real size (it never
 * flashes at the wrong scale); then it inherits, never an explicit 'visible', which would show Home through an
 * ancestor Steam hides (its page-leave animation, hidden during the open transition).
 */
export function canvasStyle(canvas: Pick<HomeCanvas, 'logicalWidth' | 'scale'>, logicalHeight: number, sized: boolean): { width: string; height: string; transform: string; visibility?: 'hidden' } {
    const style = { width: `${canvas.logicalWidth}px`, height: `${logicalHeight}px`, transform: `scale(${canvas.scale})` };
    return sized ? style : { ...style, visibility: 'hidden' };
}

/** Steam's legend reserve the default growth is sized for (homeCss FEED_SHEET.legendReserve). */
const LEGEND_RESERVE = 46;

/** The shortest logical canvas the stack fits on with only the air above the title given way (home/giveWay). */
export const AIR_ONLY_MIN_HEIGHT = STACK_BOTTOM + LEGEND_RESERVE - GIVE_WAY.air;

/** The default growth's ceiling: about 10% larger. */
const MAX_GROWTH = 1.1;

/**
 * How much larger than authored Game Glance is drawn, for everyone (#55: the text and cards were too small): as far as
 * fits with only the air above the title giving way, at most MAX_GROWTH. 810 tall (16:9, ultrawide): about 8.6%;
 * 800 (16:10, the Deck): about 7.3%. Pure.
 */
export function defaultGrowth(baseLogicalHeight: number): number {
    if (!Number.isFinite(baseLogicalHeight) || baseLogicalHeight <= 0) return 1;
    return Math.max(1, Math.min(MAX_GROWTH, baseLogicalHeight / AIR_ONLY_MIN_HEIGHT));
}

/**
 * Everything drawn a little smaller than the default growth alone (Michael, 2026-11-12: too big on a TV, a touch big on
 * the handheld): on a TV (screenScale.isTvScreen, the page CSS's TV query) and on everything smaller (the Ally
 * handheld, the Deck). The page's CSS d unit (themeCss --gg-size) and the menu (menu/menuScale) use the same factors.
 */
export const SIZE_FACTOR = { tv: 0.88, handheld: 0.94 } as const;

/** The size factor for a Big Picture window of `width` x `height` CSS px; the handheld's for an unusable size. Pure. */
export function sizeFactor(width: number, height: number): number {
    return isTvScreen(width, height) ? SIZE_FACTOR.tv : SIZE_FACTOR.handheld;
}

/**
 * A canvas this close to scale 1 is drawn at exactly 1, its logical size the window's (a few px more room, the same
 * sizes). Steam's browser draws Home's glass (chips, buttons, players, tabs) as layers at full size and then resamples
 * them by the canvas scale: at the PS5 TV's 0.996 (1500 x 844 css px, Steam's auto scale on 16:9) every letter on glass
 * was soft (measured 2026-12-15). Scales far from 1 (the Deck's 0.67) still resample; that needs Home drawn without a
 * scale transform (after 4.0).
 */
export const SHARP_SNAP = 0.012;

/**
 * The canvas Home, the restyled page (themeCss pageDUnit), the status bar and the open transition are drawn on: the
 * authored canvas fitted to the window (baseCanvas), grown by defaultGrowth times sizeFactor, so its logical size
 * changes by the inverse. A window of unknown size is not grown.
 */
export function homeCanvas(width: number, height: number): HomeCanvas {
    const base = baseCanvas(width, height);
    if (!(Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0)) return base;
    const g = defaultGrowth(base.logicalHeight) * sizeFactor(width, height);
    const scale = base.scale * g;
    if (Math.abs(scale - 1) <= SHARP_SNAP) return { logicalWidth: width, logicalHeight: height, scale: 1 };
    return { logicalWidth: base.logicalWidth / g, logicalHeight: base.logicalHeight / g, scale };
}
