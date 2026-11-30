import * as ReactDOM from 'react-dom';
import { findSteamAllModules as findAllModules, findSteamModule as findModule, findSteamExport as findModuleExport, findSteamScope, lookupPath } from '../steam/lookup';
import { deriveMenuClasses, type MenuClasses } from '../steam/liveClasses';
import { Component, Suspense, cloneElement, isValidElement, useLayoutEffect, useSyncExternalStore, type ComponentType, type ReactElement, type ReactNode } from 'react';
import type { Stop } from './model';
import { prepareMenuPresentation } from './presentation';
import { createMenuFrostHost, type FrostHostOptions } from './frost/host';
import { createFrostBridge } from './frost/backend';
import { createFrostSessions } from './frost/sessions';
import { menuOverHome, readFrostContext } from './frost/context';
import type { NativeFrostEnvironment } from './frost/types';
import { holdPageFooter, pageFooterCanRestore, type MenuPageFooter } from './pageFooter';
import { settings } from '../data/settings';
import { installTokenCss } from '../styles/tokens';
import { ownMethod } from './steam/patchOwnership';
import { registerMenuHost, type HostAttachment, type MenuHostFactory, type NativeOwner } from './steam/runtime';

/** The menu restyles the page's footer only when opted in, over Steam's own UI (never a game) and with a footer to give back to. */
export function pageFooterHoldEnabled(s: { enabled: boolean; spotlightHome: boolean; homeStatusBar: boolean; homeExpandedControls: boolean }, overSteamUi: boolean, canRestore: boolean): boolean {
    return s.enabled && s.spotlightHome && s.homeStatusBar && s.homeExpandedControls && overSteamUi && canRestore;
}

/** One status bar on screen while the custom menu is open. Over a game the popup owns it, so the page copy hides.
 * On Home the page copy already sits on Home's frost: it stays, held through Steam's "menu open" (which would step
 * it aside), and the popup copy is hidden instead (`.gg-menu-status-home`), so nothing swaps and nothing flickers. */
export function holdPageStatus(document: Document, home: boolean): Stop {
    const style = document.createElement('style');
    style.dataset.ggMenuPageStatus = 'true';
    style.textContent = home
        ? '.gg-status-host:not(.gg-menu-status-host) .gh-status{opacity:1!important}'
        : '.gg-status-host:not(.gg-menu-status-host){visibility:hidden!important;opacity:0!important;transition:none!important}';
    document.head.appendChild(style);
    let stopped = false;
    return () => { if (!stopped) { stopped = true; style.remove(); } };
}

/** Borrow native visibility holds; never overwrite another view's hide counters. */
export function hideNativeMenuChrome(owner: Pick<NativeOwner, 'HeaderStore' | 'FooterStore'>, preserveFooter = false): Stop {
    const header = owner.HeaderStore;
    let heldHeader = false;
    let footer: { unhide(): void } | undefined;
    try {
        if (typeof header?.IncrementHideHeader === 'function' && typeof header.DecrementHideHeader === 'function') {
            header.IncrementHideHeader(); heldHeader = true;
        }
        if (!preserveFooter && typeof owner.FooterStore?.HideFooter === 'function') footer = owner.FooterStore.HideFooter();
    } catch (error) {
        if (heldHeader) header!.DecrementHideHeader();
        throw error;
    }
    let stopped = false;
    return () => {
        if (stopped) return;
        stopped = true;
        try { footer?.unhide(); }
        finally { if (heldHeader) header!.DecrementHideHeader(); }
    };
}

export interface HostSnapshot { active: boolean; node: ReactNode; closing?: boolean }
interface HostSurface { setFrostSession?:HostAttachment['setFrostSession']; clearFrost?:HostAttachment['clearFrost']; warmFrost?:HostAttachment['warmFrost']; verifyPresentation?(): Promise<void>; conceal?(): Promise<void>; resume?(): void; install(get: () => HostSnapshot, subscribe: (listener: Stop) => Stop, fault: (error: Error) => void): Stop }
export function createNativeHost(surface: HostSurface): HostAttachment {
    let state: HostSnapshot = { active: false, node: null, closing: false };
    let disposed = false;
    let failure: Error | null = null;
    const listeners = new Set<Stop>(), failures = new Set<(error: Error) => void>();
    const emit = () => listeners.forEach(listener => listener());
    const release = surface.install(() => state, listener => { listeners.add(listener); return () => { listeners.delete(listener); }; }, error => {
        if (disposed || failure) return;
        console.warn('[Game Glance] menu host failed', error);
        failure = error; state = { active: false, node: null, closing: false }; emit();
        failures.forEach(listener => listener(error));
    });
    return {
        setFrostSession:surface.setFrostSession,
        clearFrost:surface.clearFrost,
        warmFrost:surface.warmFrost,
        conceal: surface.conceal ? () => surface.conceal!() : undefined,
        async present(node) {
            if (disposed) throw new Error('Menu host was disposed');
            if (failure) throw failure;
            surface.resume?.();
            state = { active: true, node, closing: false }; emit();
            await surface.verifyPresentation?.();
            if (disposed || failure) throw failure ?? new Error('Menu host was disposed');
        },
        suspend() { if (!disposed) { state = { ...state, active: false, closing: false }; emit(); } },
        close() { if (!disposed) { state = { active: false, node: null, closing: true }; emit(); } },
        dispose() {
            if (disposed) return;
            disposed = true; state = { active: false, node: null, closing: false }; emit();
            try { release(); } finally { listeners.clear(); failures.clear(); }
        },
        onFailure(listener) { failures.add(listener); if (failure) listener(failure); return () => { failures.delete(listener); }; },
    };
}

type Tree = ReactElement<Record<string, unknown>>;
export function renderMenuSlot(nativeTree: ReactNode, state: HostSnapshot, fault: (error: Error) => void): ReactNode {
    if (!state.active && !state.closing) return nativeTree;
    if (!isValidElement(nativeTree)) { fault(new Error('Native menu root is unavailable')); return nativeTree; }
    const tree = nativeTree as Tree;
    const provider = tree.props.children;
    if (tree.props.navID !== 'MainNavMenuContainer' || !tree.props.navTreeRef || typeof tree.props.onActivated !== 'function' || typeof tree.props.onDeactivated !== 'function' || !isValidElement(provider)) {
        fault(new Error('Native menu navigation shape changed')); return nativeTree;
    }
    return cloneElement(tree, { className: 'BasicUI gg-menu-native-host' }, cloneElement(provider as Tree, {}, state.closing ? null : state.node));
}

/** Transform only the verified native portal child, keeping ownership/context/portal target. */
export function wrapMenuPortals(tree: unknown, wrap: (component: ComponentType<Record<string, unknown>>) => ComponentType<Record<string, unknown>>): unknown {
    if (!tree || typeof tree !== 'object') return tree;
    if (Array.isArray(tree)) {
        const children = tree.map(child => wrapMenuPortals(child, wrap));
        return children.some((child, i) => child !== tree[i]) ? children : tree;
    }
    const portal = tree as { $$typeof?: symbol; children?: ReactNode };
    if (portal.$$typeof === Symbol.for('react.portal')) {
        const child = portal.children;
        if (isValidElement(child) && typeof child.type === 'function' && child.type.toString().includes('MainNavMenuContainer')) {
            return { ...portal, children: { ...child, type: wrap(child.type as ComponentType<Record<string, unknown>>) } };
        }
        return tree;
    }
    if (!isValidElement(tree)) return tree;
    const element = tree as Tree;
    const children = wrapMenuPortals(element.props.children, wrap);
    return children === element.props.children ? tree : cloneElement(element, {}, children as ReactNode);
}
class MenuBoundary extends Component<{ nativeTree: ReactNode; fault(error: Error): void; children: ReactNode }, { failed: boolean }> {
    state = { failed: false };
    static getDerivedStateFromError() { return { failed: true }; }
    componentDidCatch(error: Error) { this.props.fault(error); }
    render() { return this.state.failed ? this.props.nativeTree : this.props.children; }
}
interface PortalAPI { createPortal(...args: unknown[]): unknown }
/** The live API is called even when React has cached the native memo's inner function. */
export function installMenuPortalHook(api: PortalAPI, wrap: (native: ComponentType<Record<string, unknown>>) => ComponentType<Record<string, unknown>>): Stop {
    const menuChild = (child: unknown, target: unknown): unknown => {
        if (!isValidElement(child) || typeof child.type !== 'function' || !child.type.toString().includes('MainNavMenuContainer')) return child;
        const props = child.props as Record<string, unknown>;
        const popup = props.popup as Window | undefined;
        const document = (target as Element | undefined)?.ownerDocument;
        if (!popup || !/^MainMenu(?:_|$)/.test(popup.name) || document?.defaultView !== popup || typeof props.open !== 'boolean') return child;
        return { ...child, type: wrap(child.type as ComponentType<Record<string, unknown>>) };
    };
    return ownMethod(api, 'createPortal', next => function(this: unknown, ...args: unknown[]) {
        const [child, target] = args;
        // Steam's beta portals through a helper that wraps the menu in <Suspense fallback={null}>: look one level inside.
        if (isValidElement(child) && child.type === Suspense) {
            const inner = (child.props as { children?: unknown }).children;
            const replaced = menuChild(inner, target);
            if (replaced !== inner) args[0] = { ...child, props: { ...(child.props as object), children: replaced } };
        } else args[0] = menuChild(child, target);
        return Reflect.apply(next, this, args);
    });
}

/** Hide the departing native container until its closed state has actually painted.
 * Restoring Steam's 70% black glass during its 300ms close hold flashes the whole scene.
 */
export function retireMenuBackdrop(document: Document, backdrop: HTMLElement, visibleClass: string): Stop {
    const view = document.defaultView;
    const style = document.createElement('style');
    style.dataset.ggMenuCloseGuard = 'true';
    style.textContent = '[data-gg-menu-retiring]{opacity:0!important;visibility:hidden!important;transition:none!important;background:transparent!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important}';
    backdrop.dataset.ggMenuRetiring = 'true'; document.head.append(style);
    let finished = false, frame: number | undefined;
    const finish = () => {
        if (finished) return;
        finished = true; observer?.disconnect();
        if (frame !== undefined) view?.cancelAnimationFrame(frame);
        style.remove(); delete backdrop.dataset.ggMenuRetiring;
    };
    const check = () => {
        if (finished || frame !== undefined || backdrop.classList.contains(visibleClass)) return;
        if (!view?.requestAnimationFrame) { finish(); return; }
        // Keep the zero-opacity style through a paint before restoring the native transition.
        frame = view.requestAnimationFrame(() => { frame = view.requestAnimationFrame(finish); });
    };
    const observer = view?.MutationObserver ? new view.MutationObserver(check) : undefined;
    observer?.observe(backdrop, { attributes: true, attributeFilter: ['class'] });
    check();
    return finish;
}

type ViewportRelease = ((closing?: boolean) => Stop | undefined) & { conceal(): Promise<void>; resume(): void; setFrostSession:NonNullable<HostAttachment['setFrostSession']>; clearFrost:NonNullable<HostAttachment['clearFrost']> };
/** The rule that stretches Steam's menu placeholder, and with it the menu window, to the whole screen. */
const viewportRule = (placeholder: string) => `.${placeholder}{position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;max-width:none!important;max-height:none!important}`;

interface PlaceholderStyles { Container?: unknown; ViewPlaceholder?: unknown; Fullscreen?: unknown }
/**
 * The stretch in place before the first opening, as a close leaves it: without it Steam sizes the menu window to its narrow
 * native placeholder (241 px on the PS5) for a frame, then to the whole screen when the opening's stretch lands, and the whole
 * screen flickered on the first opening after a load. The placeholder is the candidate's that is on the page, once; anything
 * else (none, two, a stretch already in place) does nothing. Returns its removal, which the first opening runs as it stretches.
 */
export function preStretchMenuViewport(document: Document, modules: readonly PlaceholderStyles[]): Stop | undefined {
    if (document.querySelector('style[data-gg-menu-viewport]')) return undefined;
    const present = modules.map(m => m?.ViewPlaceholder).filter((c): c is string => typeof c === 'string' && /^[-_a-zA-Z0-9]+$/.test(c) && document.getElementsByClassName(c).length === 1);
    if (new Set(present).size !== 1 || present.length !== 1) return undefined;
    const style = document.createElement('style');
    style.dataset.ggMenuViewport = 'pre';
    style.textContent = viewportRule(present[0]);
    document.head.append(style);
    return () => style.remove();
}

const isMenuBrowserView = (value: any): boolean => typeof value?.type === 'function' && value.type.toString().includes('MainMenuBrowserView');
/**
 * Steam's beta: the menu placeholder's class is a constant in the menu view's own module scope, not on the menu element
 * (spec Appendix B). Every class-like string there is a candidate; deriveMenuClasses keeps the one the page proves.
 */
function menuViewScopeClasses(): string[] {
    const values = (scope: object) => Object.keys(scope).map(key => { try { return (scope as Record<string, unknown>)[key]; } catch { return undefined; } });
    const scope = findSteamScope(s => !!s && typeof s === 'object' && values(s).some(isMenuBrowserView));
    if (!scope) return [];
    const isClass = (v: unknown): v is string => typeof v === 'string' && /^[-_a-zA-Z0-9]+$/.test(v);
    // The scope also holds Quick Access's view class. Before Steam marks the menu layer open the page cannot tell the two
    // apart (Ally 2026-11-27), so the constants the menu view's own source names come first.
    let source = '';
    try { source = values(scope).filter(isMenuBrowserView).map(v => String((v as { type: () => void }).type.toString())).join('\n'); } catch { /* keep every candidate */ }
    const named = Object.keys(scope).filter(key => /^[$_a-zA-Z][$\w]*$/.test(key) && new RegExp(`(^|[^$\\w])${key.replace(/\$/g, '\\$')}([^$\\w]|$)`).test(source))
        .map(key => { try { return (scope as Record<string, unknown>)[key]; } catch { return undefined; } }).filter(isClass);
    return named.length ? named : values(scope).filter(isClass);
}

export function stretchMenuViewport(document: Document, classes: readonly string[], source?: Document, frostContext?:(environment?:NativeFrostEnvironment|null)=>ReturnType<typeof readFrostContext>, initialFrostSession:Parameters<NonNullable<HostAttachment['setFrostSession']>>[0]=null,frostOptions:FrostHostOptions={}): ViewportRelease {
    // Steam's beta (Decky's scope search present) has no module for these: read from the page (spec Appendix B).
    let beta: MenuClasses | null | undefined;
    const fromPage = () => (beta === undefined ? (beta = lookupPath() === 'scopes' ? deriveMenuClasses(document, [...classes, ...menuViewScopeClasses()]) : null) : beta) ?? undefined;
    const styles = findModule(value => typeof value?.Container === 'string' && classes.includes(value.Container) && typeof value.ViewPlaceholder === 'string' && typeof value.Fullscreen === 'string') ?? fromPage();
    const placeholder = styles?.ViewPlaceholder;
    if (typeof placeholder !== 'string' || !/^[-_a-zA-Z0-9]+$/.test(placeholder) || document.getElementsByClassName(placeholder).length !== 1) throw new Error('Native menu viewport shape changed');
    const style = document.createElement('style');
    style.dataset.ggMenuViewport = 'true';
    style.textContent = viewportRule(placeholder);
    const backdropStyle = document.createElement('style');
    backdropStyle.dataset.ggMenuBackdrop = 'true';
    // Steam's MainMenuBrowserView adds a separate 70%-black/8px-blur scrim.
    // The parent scrim composites the translucent child BrowserView as opaque black in-game.
    // Clear it so the glass-only custom menu has no background-blur layer.
    // Native Steam menus regain their original scrim on release.
    const backdropStyles = findModule(value => typeof value?.BackgroundGlass === 'string' && typeof value.DrawBackground === 'string' && typeof value.Blur === 'string') ?? fromPage();
    const backdrop = backdropStyles?.BackgroundGlass;
    const visible = backdropStyles?.Visible;
    const background = typeof backdrop === 'string' && /^[-_a-zA-Z0-9]+$/.test(backdrop) ? document.getElementsByClassName(placeholder)[0]?.closest<HTMLElement>(`.${backdrop}`) : null;
    if (!background || typeof visible !== 'string' || !/^[-_a-zA-Z0-9]+$/.test(visible)) throw new Error('Native menu backdrop shape changed');
    // The popup's glass is the only menu visual; do not fade a separate native scrim.
    backdropStyle.textContent = `.${backdrop}:has(.${placeholder}){background:transparent!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;opacity:1!important;transition:none!important}`;
    document.head.append(style, backdropStyle);
    const releaseTokens: Stop[] = [];
    try {
        const selector = '.gg-menu,.gg-menu-status-host';
        releaseTokens.push(installTokenCss(document, selector));
        if (source && source !== document) releaseTokens.push(installTokenCss(source, selector));
        let frost:ReturnType<typeof createMenuFrostHost>|undefined;
        try{if(source&&frostContext){frost=createMenuFrostHost(document,source,document.getElementsByClassName(placeholder)[0] as HTMLElement,frostContext,frostOptions);frost.setSession(initialFrostSession);}}catch{frost?.dispose();frost=undefined;}
        const presentation = source ? prepareMenuPresentation(document, source, document.getElementsByClassName(placeholder)[0] as HTMLElement,()=>frost?.presented(),frost?()=>frost?.ready():undefined) : undefined;
        let stopped = false;
        const release = (closing = false) => {
            if (stopped) return;
            stopped = true;
            frost?.dispose();
            const finish = closing ? retireMenuBackdrop(document, background, visible) : undefined;
            try { presentation?.(); } finally {
                backdropStyle.remove();
                // Keep the external BrowserView at full size while it hides. Restoring
                // native dimensions now stretches its last submitted custom-menu frame.
                if (!closing) style.remove();
                for (const release of releaseTokens) release();
            }
            return closing ? () => { finish?.(); style.remove(); } : undefined;
        };
        return Object.assign(release, { conceal: () => presentation?.conceal() ?? Promise.resolve(), resume: () => presentation?.resume(),
            setFrostSession:(value:Parameters<NonNullable<HostAttachment['setFrostSession']>>[0])=>{try{frost?.setSession(value);}catch{/* Keep glass. */}},
            clearFrost:(generation:number)=>frost?.clear(generation)??Promise.resolve() });
    } catch (error) { style.remove(); backdropStyle.remove(); for (const release of releaseTokens) release(); throw error; }
}

/**
 * Whether Steam's MainMenuBrowserView is there to host the menu. Stable: found by its name and its createPortal call, as
 * rc.4. Steam's beta (Decky's scope search present) renames createPortal in its build, so its name alone is enough there.
 */
export function menuBrowserViewFound(): boolean {
    const isView = (value: any, portal: boolean) => typeof value?.type === 'function' && value.type.toString().includes('MainMenuBrowserView') && (!portal || value.type.toString().includes('createPortal'));
    if (findModuleExport(value => isView(value, true))) return true;
    return lookupPath() === 'scopes' && !!findModuleExport(value => isView(value, false));
}

/** Native portal/window/context stay owned by Steam; no mounted React internals are modified. */
export function registerDiscoveredMenuHost(): Stop | null {
    try {
        if (!menuBrowserViewFound() || typeof ReactDOM.createPortal !== 'function') return null;
    } catch { return null; }
    const factory: MenuHostFactory = owner => {
        if (owner.IsAnyVRWindow()) throw new Error('VR menu host is unsupported');
        const document = owner.BrowserWindow?.document;
        if (!document?.head) throw new Error('Steam menu owner window is unavailable');
        let stopViewport: ViewportRelease | undefined;
        let stopClosingBackdrop: Stop | undefined;
        let stopChrome: Stop | undefined;
        let stopPageStatus: Stop | undefined;
        let pageFooter: MenuPageFooter | null = null;
        const pageFooterEnabled = () => pageFooterHoldEnabled(settings.get(), menuOverHome(document!.defaultView ?? undefined), pageFooterCanRestore(document!));
        const frostSessions=createFrostSessions(createFrostBridge());
        let contextId=0,contextFingerprint='';
        let lastEnvironment:NativeFrostEnvironment|null=null;
        const frostContext=(environment?:NativeFrostEnvironment|null)=>{
            const view=document!.defaultView;if(!view)return null;
            if(environment)lastEnvironment=environment;
            const current=readFrostContext(view,'context',environment??lastEnvironment??frostSessions.environment());
            if(!current)return null;
            const fingerprint=JSON.stringify([current,owner.MainRunningAppID,owner.MainRunningApp?.appid]);
            if(fingerprint!==contextFingerprint){contextFingerprint=fingerprint;contextId++;}
            return {...current,viewportId:`context-${contextId}`};
        };
        const releaseEffects = (closing = false) => {
            const chrome = stopChrome, pageStatus = stopPageStatus;
            stopChrome = stopPageStatus = undefined;
            try { chrome?.(); } finally {
                try { pageStatus?.(); } finally {
                    if (closing) pageFooter?.handoff();
                    else { pageFooter?.dispose(); pageFooter = null; }
                }
            }
        };
        const releaseViewport = (closing = false) => {
            if (!stopViewport) return;
            const release = stopViewport; stopViewport = undefined;
            frostSessions.attach(null);
            stopClosingBackdrop?.(); stopClosingBackdrop = release(closing);
        };
        function stretchViewport(tree: Tree, popup?: Window) {
            if (!popup?.document) throw new Error('Native menu popup is unavailable');
            stopClosingBackdrop?.(); stopClosingBackdrop = undefined;
            if (!stopViewport) {
                stopViewport = stretchMenuViewport(document!, String(tree.props.className ?? '').split(/\s+/), popup.document,frostContext,frostSessions.current(),{
                    takeWarmup:frostSessions.takeWarmup,measured:frostSessions.remember,
                });
                frostSessions.attach(stopViewport);
            }
        }
        let read: () => HostSnapshot;
        let confirmed: ReactNode;
        const pending = new Set<{ resolve(): void; reject(error: Error): void; timer: ReturnType<typeof setTimeout> }>();
        return createNativeHost({
            setFrostSession:frostSessions.setFrostSession,
            clearFrost:frostSessions.clearFrost,
            warmFrost:frostSessions.warm,
            conceal: () => stopViewport?.conceal() ?? Promise.resolve(),
            resume: () => stopViewport?.resume(),
            verifyPresentation() {
                if (read().active && confirmed === read().node) return Promise.resolve();
                return new Promise<void>((resolve, reject) => {
                    const request = { resolve, reject, timer: setTimeout(() => {
                        pending.delete(request); reject(new Error('Steam menu renderer did not confirm presentation'));
                    }, 1000) };
                    pending.add(request);
                });
            },
            install(get, subscribe, fault) {
                read = get;
                // The first opening then stretches as every later one does: its close-time release (this) runs as it starts.
                if (!stopClosingBackdrop) {
                    try {
                        stopClosingBackdrop = preStretchMenuViewport(document!, findAllModules(value => typeof value?.ViewPlaceholder === 'string' && typeof value.Fullscreen === 'string' && typeof value.Container === 'string'));
                    } catch { /* The first opening stretches as before. */ }
                }
                const releaseChromeSubscription = subscribe(() => {
                    try {
                        if (get().active) {
                            if (!stopChrome) {
                                pageFooter?.dispose();
                                pageFooter = menuOverHome(document!.defaultView ?? undefined)
                                    ? holdPageFooter(document!, { restyle: pageFooterEnabled(), canRestore: pageFooterEnabled }) : null;
                                stopChrome = hideNativeMenuChrome(owner, !!pageFooter);
                            }
                            stopPageStatus ??= holdPageStatus(document!, menuOverHome(document!.defaultView ?? undefined));
                        } else {
                            // A native handoff may arrive after close consumed the viewport lease.
                            // Clear its pending guard even though there is no viewport left to release.
                            if (!get().closing) { stopClosingBackdrop?.(); stopClosingBackdrop = undefined; }
                            releaseEffects(!!get().closing);
                        }
                    } catch (error) { fault(error as Error); }
                });
                const wrapped = new WeakMap<object, ComponentType<Record<string, unknown>>>();
                const wrap = (native: ComponentType<Record<string, unknown>>) => {
                    const existing = wrapped.get(native); if (existing) return existing;
                    function Gate({ tree, popup }: { tree: ReactNode; popup?: Window }) {
                        const snapshot = useSyncExternalStore(subscribe, get);
                        const replaced = renderMenuSlot(tree, snapshot, error => queueMicrotask(() => fault(error)));
                        const usingCustomSlot = replaced !== tree;
                        // Native focus/store updates create fresh React trees. They must not tear down
                        // and recreate the owner-document glass/backdrop lease every time.
                        useLayoutEffect(() => {
                            if (!snapshot.active || !usingCustomSlot) { releaseViewport(); return; }
                            try { stretchViewport(tree as Tree, popup); }
                            catch (error) { fault(error as Error); return; }
                            return () => releaseViewport(get().closing === true);
                        }, [snapshot.active, usingCustomSlot, popup]);
                        // A newly presented node still needs acknowledgement even when its viewport is reused.
                        useLayoutEffect(() => {
                            if (!snapshot.active || !usingCustomSlot || !stopViewport) { confirmed = undefined; return; }
                            confirmed = snapshot.node;
                            for (const request of pending) { clearTimeout(request.timer); request.resolve(); }
                            pending.clear();
                        }, [snapshot.active, snapshot.node, usingCustomSlot, popup]);
                        return <MenuBoundary nativeTree={tree} fault={fault}>{replaced}</MenuBoundary>;
                    }
                    const component = function NativeMenuContent(props: Record<string, unknown>) {
                        const tree = (native as (props: Record<string, unknown>) => ReactNode)(props);
                        return <Gate tree={tree} popup={props.popup as Window | undefined} />;
                    };
                    wrapped.set(native, component); return component;
                };
                const release = installMenuPortalHook(ReactDOM as unknown as PortalAPI, wrap);
                return () => {
                    try { release(); }
                    finally {
                        frostSessions.dispose();
                        releaseViewport();
                        stopClosingBackdrop?.(); stopClosingBackdrop = undefined;
                        releaseChromeSubscription(); releaseEffects();
                        for (const request of pending) { clearTimeout(request.timer); request.reject(new Error('Menu host was disposed')); }
                        pending.clear();
                    }
                };
            },
        });
    };
    return registerMenuHost(factory);
}
