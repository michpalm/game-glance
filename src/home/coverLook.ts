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
