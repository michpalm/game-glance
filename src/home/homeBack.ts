/**
 * What B does on Spotlight Home's games row (settings homeBack, #93): 'menu' leaves it to Steam, which opens the menu as
 * before 4.0; 'rowStart' goes back to the first game. Pure.
 */

export type HomeBack = 'menu' | 'rowStart';
export const HOME_BACKS: readonly HomeBack[] = ['menu', 'rowStart'];

export function homeBackOf(value: unknown): HomeBack {
    return value === 'rowStart' ? 'rowStart' : 'menu';
}
