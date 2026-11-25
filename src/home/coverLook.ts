/**
 * The Home row's cover look (settings coverShape and coverCorners): tall Steam covers or squares, and how round their
 * corners are. Pure.
 */

export type CoverShape = 'portrait' | 'square';
export const COVER_SHAPES: readonly CoverShape[] = ['portrait', 'square'];

export function coverShapeOf(value: unknown): CoverShape {
    return value === 'square' ? 'square' : 'portrait';
}

export type CoverCorners = 'round' | 'half' | 'square';
export const COVER_CORNERS: readonly CoverCorners[] = ['round', 'half', 'square'];

/** The corner radius in Home's size units (homeCss k()): round is the radius Game Glance always drew. */
export const COVER_CORNER_UNITS: Record<CoverCorners, number> = { round: 8, half: 4, square: 0 };

export function coverCornersOf(value: unknown): CoverCorners {
    return value === 'half' || value === 'square' ? value : 'round';
}

/** The CSS custom property Home's row cards multiply their corner radius by (homeCss .gh-cap), set on .gh-root. */
export const COVER_ROUND_VAR = '--gh-cover-round';

/** The factor on the round corner: 1, 0.5 or 0. */
export function coverRound(corners: CoverCorners): number {
    return COVER_CORNER_UNITS[corners] / COVER_CORNER_UNITS.round;
}
