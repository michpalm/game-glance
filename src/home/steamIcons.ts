import * as Decky from '@decky/ui';
import { findSteamModule as findModule, findSteamExport as findModuleExport, lookupPath } from '../steam/lookup';
import { streamMenuFallback } from '../steam/liveClasses';
import { createElement, type ComponentType } from 'react';
import { memoLookup } from './moduleLookup';

/**
 * Steam's own icons for the game page's controller and gear buttons, so Home's circles draw exactly what the page does
 * (the open transition hands Home over to the page with nothing changing). The gear is the icon module's `Settings`
 * (next to `CloudSync`, steamCloud); the controller is a Big Picture icon whose export name is minified, so it is found
 * by its source (one walk over Steam's modules, about 75 ms on the Ally, once a session). Null when missing: Home keeps
 * its own icons.
 */

/** Longest source a match may have (the icon is about 1 kB; a long function that merely mentions the path is not it). */
const MAX_SOURCE = 4000;

/** Whether `src` is Steam's game-page controller icon: an SVGIcon_BigPicture drawing its path. Pure. */
export function isPageControllerIcon(src: string): boolean {
    return src.length < MAX_SOURCE && src.includes('SVGIcon_BigPicture') && src.includes('M213.771,68.659');
}

type Icon = ComponentType<Record<string, unknown>>;

export const steamControllerIcon = memoLookup<Icon>('controller icon', () =>
    findModuleExport((e: unknown) => typeof e === 'function' && isPageControllerIcon(Function.prototype.toString.call(e))) ?? null,
);

/**
 * The controller types Steam's game page draws as themselves on its controller button (Xbox 360, Xbox One, Xbox Elite,
 * PS4, PS5, PS5 Edge: EControllerType, read from the page's own switch on the PS5, 2026-12-15); any other gets the
 * generic Big Picture gamepad (steamControllerIcon).
 */
export const PAGE_GLYPH_TYPES: ReadonlySet<number> = new Set([31, 32, 34, 45, 46, 48]);

interface SteamController { eControllerType?: number; eControllerStyle?: number }
export interface ControllerStore { GetController(index: number): SteamController | undefined; GetControllers(): SteamController[] | undefined }

/**
 * The type and style the page's controller button draws: the most recently active controller (else the first, as the
 * page), when its type is one the page draws as itself; null for the generic gamepad. Pure but for the store's reads.
 */
export function pageControllerType(store: ControllerStore | null, activeIndex: number): { controllerType: number; controllerStyle: number } | null {
    try {
        const c = store?.GetController(activeIndex) ?? store?.GetControllers()?.[0];
        if (!c || typeof c.eControllerType !== 'number' || !PAGE_GLYPH_TYPES.has(c.eControllerType)) return null;
        return { controllerType: c.eControllerType, controllerStyle: c.eControllerStyle ?? 0 };
    } catch {
        return null;
    }
}

/** Steam's controller glyph by type (the icon module's `ControllerType`, next to `CloudSync`). */
export const steamControllerTypeIcon = memoLookup<Icon>('controller type icon', () =>
    findModule((m: any) => m && typeof m.CloudSync === 'function' && typeof m.ControllerType === 'function')?.ControllerType ?? null,
);

/** Steam's controller store (GetController, GetControllers), found by its methods. */
export const steamControllerStore = memoLookup<ControllerStore>('controller store', () =>
    findModuleExport((e: any) => !!e && typeof e === 'object' && typeof e.GetController === 'function' && typeof e.GetControllers === 'function' && typeof e.GetControllerTypeString === 'function') ?? null,
);

/** Steam's index of the most recently active controller (its UI store's MostRecentlyActiveControllerIndex, read live). */
const activeIndexHolder = memoLookup<{ get(): number }>('active controller index', () => {
    const ui = findModuleExport((e: any) => !!e && typeof e === 'object' && typeof e.MostRecentlyActiveControllerIndex === 'number') as any;
    return ui ? { get: () => ui.MostRecentlyActiveControllerIndex ?? 0 } : null;
});

/** The page's controller glyph for the active controller, as a component with its props bound; null: the generic one. */
export function pageControllerGlyph(): Icon | null {
    const Glyph = steamControllerTypeIcon();
    if (!Glyph) return null;
    const type = pageControllerType(steamControllerStore(), activeIndexHolder()?.get() ?? 0);
    if (!type) return null;
    return glyphFor(Glyph, type.controllerType, type.controllerStyle);
}

const glyphs = new Map<string, Icon>();
function glyphFor(Glyph: Icon, controllerType: number, controllerStyle: number): Icon {
    const key = `${controllerType}:${controllerStyle}`;
    let icon = glyphs.get(key);
    if (!icon) {
        icon = () => createElement(Glyph, { controllerType, controllerStyle });
        glyphs.set(key, icon);
    }
    return icon;
}

export const steamGearIcon = memoLookup<Icon>('gear icon', () =>
    findModule((m: any) => m && typeof m.CloudSync === 'function' && typeof m.Settings === 'function')?.Settings ?? null,
);

/** Whether `src` is Steam's dialog tick (the "Play from" menu's, before the selected device). Pure. */
export function isDialogCheck(src: string): boolean {
    return src.length < MAX_SOURCE && src.includes('SVGIcon_DialogCheck');
}

/** Whether `m` is Steam's Play-button class map with the "Play from" menu's classes (its tick column and label). Pure. */
export function isStreamMenuClasses(m: unknown): boolean {
    const map = m as Record<string, unknown> | null;
    return !!map && typeof map.PlayButtonContainer === 'string' && typeof map.StreamingContextMenuItem === 'string' && typeof map.CheckContainer === 'string' && typeof map.StreamingTargetLabel === 'string';
}

export const steamCheckIcon = memoLookup<Icon>('dialog tick', () =>
    findModuleExport((e: unknown) => typeof e === 'function' && isDialogCheck(Function.prototype.toString.call(e))) ?? null,
);

/** The "Play from" menu's classes, as Steam's own menu uses them: each item, its tick column and its label. */
export const steamStreamMenuClasses = memoLookup<{ StreamingContextMenuItem: string; CheckContainer: string | undefined; StreamingTargetLabel: string }>('"Play from" menu classes', () =>
    findModule((m: unknown) => isStreamMenuClasses(m))
        // Steam's beta: Decky's named list (spec 2026-11-24-steam-beta-compat, Appendix D).
        ?? (lookupPath() === 'scopes' ? streamMenuFallback(namedActionButtonClasses()) : null),
);

function namedActionButtonClasses(): unknown {
    try { return (Decky as unknown as { appActionButtonClasses?: unknown }).appActionButtonClasses; } catch { return undefined; }
}
