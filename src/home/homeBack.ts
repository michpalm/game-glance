/**
 * What B does on Spotlight Home's games row (settings homeBack, #93): 'menu' leaves it to Steam, which opens the menu as
 * before 4.0; 'rowStart' goes back to the first game. Pure.
 */

export type HomeBack = 'menu' | 'rowStart';
export const HOME_BACKS: readonly HomeBack[] = ['menu', 'rowStart'];

export function homeBackOf(value: unknown): HomeBack {
    return value === 'rowStart' ? 'rowStart' : 'menu';
}

/** What B on the games row does now: leave it to Steam, select the first game, or nothing (already there). */
export function rowBackAction(mode: HomeBack, at: number): 'steam' | 'first' | 'none' {
    if (mode === 'menu') return 'steam';
    return at > 0 ? 'first' : 'none';
}

/** The row's onCancel: none at all for Steam (B reaches Steam, which opens its menu), else B is taken here. */
export function rowCancelHandler(action: 'steam' | 'first' | 'none', toFirst: () => void): ((event: { preventDefault(): void; stopPropagation(): void }) => void) | undefined {
    if (action === 'steam') return undefined;
    return (event) => {
        event.preventDefault();
        event.stopPropagation();
        if (action === 'first') toFirst();
    };
}
