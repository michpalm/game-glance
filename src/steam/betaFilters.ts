/**
 * Steam's functions that rc.4 finds by minified export names (AH, jy, WB, Np, uU, zq, TE, zI), recognised on Steam's
 * beta by their code instead (spec 2026-11-24-steam-beta-compat, Appendix C; each marker matched exactly one function on
 * the Ally, 2026-11-25). Used only after the export-name lookup missed and only on the beta (Decky's scope search).
 * Pure: they read a function's source text, never call it.
 */
function source(value: unknown): string {
    if (typeof value !== 'function') return '';
    try { return Function.prototype.toString.call(value); } catch { return ''; }
}

const marks = (value: unknown, params: number | null, maxLength: number, ...needles: string[]): boolean => {
    try {
        const text = source(value);
        if (!text || text.length > maxLength) return false;
        if (params !== null && (value as (...args: unknown[]) => unknown).length !== params) return false;
        return needles.every(n => text.includes(n));
    } catch { return false; }
};

/** AH: (instance, overview, client) → the Play button's action name, from the app's display status. */
export const isPlayAction = (v: unknown) => marks(v, 3, 4000, '.GetPerClientData(', 'display_status', 'BIsAppBlocked()');
/** jy: (action, overview, client, launchSource, window) → the action's handler. */
export const isPlayHandler = (v: unknown) => marks(v, 5, 6000, 'Local-only app action for non-local client data', 'SteamClient.Apps.StreamGame');
/** Np: (action, count) → Steam's localized word for it. */
export const isActionWord = (v: unknown) => marks(v, null, 200, '#GameActionPlural_', '#GameAction_');
/** WB: action → Steam's glyph element. */
export const isActionGlyph = (v: unknown) => marks(v, 1, 900, 'IsGamepadUIWindowActive()', 'switch(e)', 'jsx');
/** uU: the game context menu (AppActionsMenu with the window's navigator and instance). */
export const isActionsMenu = (v: unknown) => marks(v, 1, 220, '{navigator:', 'instance:', '...e}', 'jsx');
/** zq: the menu's position options. */
export const isMenuOptions = (v: unknown) => marks(v, 0, 140, 'bFitToWindow:!0,strClassName:');
/** TE: the cloud file-conflict dialog. */
export const isCloudConflictDialog = (v: unknown) => marks(v, null, 1000, 'showing cloud conflict dialog');
/** zI: the cloud sync-failed (retry) dialog. */
export const isCloudRetryDialog = (v: unknown) => marks(v, null, 1000, 'showing cloud sync failed dialog');

/** Steam's trending-store class, by shape (its export name was `A`). */
export function isTrendingStoreClass(v: unknown): boolean {
    try { return typeof v === 'function' && typeof (v as { Get?: unknown }).Get === 'function' && typeof (v as { prototype?: { HintLoadStoreApps?: unknown } }).prototype?.HintLoadStoreApps === 'function'; } catch { return false; }
}
