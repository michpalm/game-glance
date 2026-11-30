/**
 * What B does on Spotlight Home's games row (settings homeBack, #93): 'menu' opens the menu as the Menu button does
 * (Game Glance's when it is on); 'rowStart' goes back to the first game. Steam's own B there goes back to the Library,
 * so B is always taken here.
 */

export type HomeBack = 'menu' | 'rowStart';
export const HOME_BACKS: readonly HomeBack[] = ['menu', 'rowStart'];

export function homeBackOf(value: unknown): HomeBack {
    return value === 'rowStart' ? 'rowStart' : 'menu';
}

/** What B on the games row does now: open the menu, select the first game, or nothing (already there). */
export function rowBackAction(mode: HomeBack, at: number): 'menu' | 'first' | 'none' {
    if (mode === 'menu') return 'menu';
    return at > 0 ? 'first' : 'none';
}

/** The row's onCancel: B never reaches Steam. */
export function rowCancelHandler(action: 'menu' | 'first' | 'none', act: { toFirst(): void; openMenu(): void }): (event: { preventDefault(): void; stopPropagation(): void }) => void {
    return (event) => {
        event.preventDefault();
        event.stopPropagation();
        if (action === 'first') act.toFirst();
        else if (action === 'menu') act.openMenu();
    };
}

/** The Menu button's own action (Game Glance's menu hooks it when on). Guarded: no owner, nothing happens. */
export function pressMenuButton(): void {
    try {
        const owner = (globalThis as { SteamUIStore?: { WindowStore?: { GamepadUIMainWindowInstance?: { OnHomeButtonPressed?(): void } } } })
            .SteamUIStore?.WindowStore?.GamepadUIMainWindowInstance;
        if (typeof owner?.OnHomeButtonPressed === 'function') owner.OnHomeButtonPressed();
    } catch (error) {
        console.warn('[Game Glance] B could not open the menu', error);
    }
}
