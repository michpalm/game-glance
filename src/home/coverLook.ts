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

type Size = { width: number; height: number };

/** Art counts as square within 3% of 1:1 (a SteamGridDB 1024 x 1024 grid, or close to it). */
export function isSquareArt(natural: Size | null): boolean {
    if (!natural || !(natural.width > 0) || !(natural.height > 0)) return false;
    const ratio = natural.width / natural.height;
    return ratio >= 0.97 && ratio <= 1.03;
}

export interface SquareCoverInput {
    /** The game's custom (SteamGridDB) tall cover and its size; natural is null until loaded, or when it failed. */
    custom: { url: string; natural: Size | null } | null;
    landscape: string[];
    portrait: string[];
}

/**
 * A square cover's art: custom square art whole (Michael: never cut); otherwise the wide art's centre, otherwise the tall
 * cover's centre; null with no art at all.
 */
export function squareCover(input: SquareCoverInput): { urls: string[]; fit: 'whole' | 'crop' } | null {
    if (input.custom && isSquareArt(input.custom.natural)) return { urls: [input.custom.url], fit: 'whole' };
    // Every listed file, wide art first: Steam lists files that may not exist, and Home stacks them so the first that loads shows.
    const urls = [...new Set([...input.landscape, ...input.portrait])];
    return urls.length > 0 ? { urls, fit: 'crop' } : null;
}

const squares = new Map<number, { version: number; url: string | null }>();

/** The game's custom cover file measured square for this art version (Steam's rt_custom_image_mtime); null: not square; undefined: not measured yet. */
export function knownSquare(appId: number, version: number): string | null | undefined {
    const known = squares.get(appId);
    return known && known.version === version ? known.url : undefined;
}

export function rememberSquare(appId: number, version: number, url: string | null): void {
    squares.set(appId, { version, url });
}

/** The first of `urls` that loads, with its size; null when none does. */
export async function measureFirst(urls: string[], load: (url: string) => Promise<Size>): Promise<{ url: string; natural: Size } | null> {
    for (const url of urls) {
        try {
            return { url, natural: await load(url) };
        } catch {
            // the other listed file, if any
        }
    }
    return null;
}
