/**
 * The pieces rc.4 reads from Steam's modules by minified export names, put together on Steam's beta from functions
 * found by their code (betaFilters; spec 2026-11-24-steam-beta-compat, Appendix C). Each returns the rc.4 shape, or null
 * when any piece is missing. `find` is the scope-aware lookup (findSteamExport). Callers use these only after the rc.4
 * lookup missed and only when Decky's scope search exists.
 */
import { isActionGlyph, isActionWord, isActionsMenu, isCloudConflictDialog, isCloudRetryDialog, isMenuOptions, isPlayAction, isPlayHandler, isTrendingStoreClass } from './betaFilters';

type Find = (filter: (value: unknown) => boolean) => unknown;
type AnyFn = (...args: any[]) => any;

function all<K extends string>(find: Find, parts: Record<K, (v: unknown) => boolean>): Record<K, AnyFn> | null {
    try {
        const out: Record<string, unknown> = {};
        for (const [key, filter] of Object.entries(parts) as [string, (v: unknown) => boolean][]) {
            const found = find(filter);
            if (typeof found !== 'function') return null;
            out[key] = found;
        }
        return out as Record<K, AnyFn>;
    } catch { return null; }
}

/** The Play pill's AH / jy / WB / Np. */
export function betaActionFns(find: Find): { AH: AnyFn; jy: AnyFn; WB: AnyFn; Np: AnyFn } | null {
    return all(find, { AH: isPlayAction, jy: isPlayHandler, WB: isActionGlyph, Np: isActionWord });
}

/** The game context menu's component (uU) and position options (zq). */
export function betaMenuModule(find: Find): { uU: AnyFn; zq: AnyFn } | null {
    return all(find, { uU: isActionsMenu, zq: isMenuOptions });
}

/** The cloud file-conflict and sync-failed dialogs (rc.4's TE and zI). */
export function betaCloudDialogs(find: Find): { conflict: AnyFn; retry: AnyFn } | null {
    return all(find, { conflict: isCloudConflictDialog, retry: isCloudRetryDialog });
}

/** Steam's trending-store class (rc.4's `A`). */
export function betaTrendingStore(find: Find): { Get?: AnyFn } | null {
    try {
        const found = find(isTrendingStoreClass);
        return isTrendingStoreClass(found) ? found as { Get?: AnyFn } : null;
    } catch { return null; }
}

/** The login state (rc.4's qw()): Steam's `window.App`, whose BIsOfflineMode reads its current user. */
export function betaLogin(root: { App?: unknown }): (() => { BIsOfflineMode?(): boolean }) | null {
    const app = root.App as { BIsOfflineMode?: unknown } | undefined;
    return app && typeof app.BIsOfflineMode === 'function' ? () => app as { BIsOfflineMode(): boolean } : null;
}
