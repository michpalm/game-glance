/**
 * Every lookup of Steam's internals goes through here (spec 2026-11-24-steam-beta-compat).
 *
 * Decky's existing search runs first with the caller's filter, unchanged: on stable Steam (webpack) that is all that
 * ever runs. Only when it finds nothing, and only when Decky offers `findVar` (Decky 4.0 with @decky/ui 5, on Steam's
 * Vite build), are Steam's module scopes searched with the same filter. No version checks: what Decky offers decides.
 */
import * as Decky from '@decky/ui';

export type Filter =(value: any, name?: any) => boolean;

export interface DflLike {
    findModule?(f: Filter): any;
    findModuleExport?(f: Filter): any;
    findAllModules?(f: Filter): any[];
    findClassModule?(f: Filter): any;
    findVar?(f: Filter): any;
    findScope?(f: Filter): any;
    createVarMapping?(f: Filter): Map<string, any>;
}

/** The filter as the scope search runs it: a throw on one variable (a getter, a revoked proxy) skips that variable. */
const guarded = (f: Filter): Filter => (value, name) => { try { return f(value, name); } catch { return false; } };

export function createSteamLookup(dfl: () => DflLike | undefined) {
    const scopes = (d: DflLike | undefined): d is DflLike & { findVar(f: Filter): any } => typeof d?.findVar === 'function';
    return {
        findModule(f: Filter): any {
            const d = dfl();
            const old = d?.findModule?.(f);
            if (old || !scopes(d)) return old;
            const g = guarded(f);
            try { return (typeof d.findScope === 'function' ? d.findScope(g) : undefined) ?? d.findVar(g); } catch { return old; }
        },
        /**
         * Decky's export search only, never the scopes: for filters keyed by rc.4's minified export names, which in a
         * Vite scope are random local variables (one even calls `qw()`; review C1).
         */
        findModuleExportsOnly(f: Filter): any {
            return dfl()?.findModule?.(f);
        },
        findModuleExport(f: Filter): any {
            const d = dfl();
            const old = d?.findModuleExport?.(f);
            if (old || !scopes(d)) return old;
            try { return d.findVar(guarded(f)); } catch { return old; }
        },
        findAllModules(f: Filter): any[] {
            const d = dfl();
            const old = d?.findAllModules?.(f) ?? [];
            if (old.length || !scopes(d) || typeof d.createVarMapping !== 'function') return old;
            try { return [...d.createVarMapping(guarded(f)).values()]; } catch { return old; }
        },
        /** Decky 5 builds its class map from the scopes already; the old search is the only one. */
        findClassModule(f: Filter): any {
            return dfl()?.findClassModule?.(f);
        },
        /** Every module-scope value passing `f` (Steam's beta); [] where Decky has no scope search (stable). */
        findVars(f: Filter): any[] {
            const d = dfl();
            if (!scopes(d) || typeof d.createVarMapping !== 'function') return [];
            try { return [...d.createVarMapping(guarded(f)).values()]; } catch { return []; }
        },
        /** A whole module scope passing `f` (Steam's beta); undefined where Decky has no scope search (stable). */
        findScope(f: Filter): any {
            const d = dfl();
            if (!scopes(d) || typeof d.findScope !== 'function') return undefined;
            try { return d.findScope(guarded(f)); } catch { return undefined; }
        },
        lookupPath(): 'exports' | 'scopes' {
            return scopes(dfl()) ? 'scopes' : 'exports';
        },
    };
}

/** A name of the imported @decky/ui (window.DFL at runtime); undefined when absent (a test's mock may leave it out). */
function decky<K extends keyof DflLike>(name: K): DflLike[K] {
    try { return (Decky as unknown as DflLike)[name]; } catch { return undefined; }
}

/**
 * The old search is the very function rc.4 imported from @decky/ui; only Decky 5's scope search, which @decky/ui 4.12
 * does not declare, is read from window.DFL.
 */
const shared = createSteamLookup(() => {
    const dfl = (globalThis as { DFL?: DflLike }).DFL;
    return {
        findModule: decky('findModule'), findModuleExport: decky('findModuleExport'), findAllModules: decky('findAllModules'),
        findClassModule: decky('findClassModule'), findVar: dfl?.findVar, findScope: dfl?.findScope, createVarMapping: dfl?.createVarMapping,
    };
});
export const findSteamModule = shared.findModule;
export const findSteamModuleExportsOnly = shared.findModuleExportsOnly;
export const findSteamExport = shared.findModuleExport;
export const findSteamAllModules = shared.findAllModules;
export const findSteamClassModule = shared.findClassModule;
export const findSteamVars = shared.findVars;
export const findSteamScope = shared.findScope;
export const lookupPath = shared.lookupPath;
