import { LOG_PREFIX } from '../constants';
import { CARD_NAV } from './cardNav';
import { playRow } from '../styles/theme';
import { SHEET, SHEET_MS } from '../home/motion';
import { findTopBar } from '../home/topBar';
type ScrollOwner = { Element?: unknown; ScrollTo?(top: number, behavior: 'auto'): void };
type Fiber = { stateNode?: ScrollOwner; return?: Fiber | null };

/** Steam animates ScrollToTop itself; DOM scrollIntoView cannot cancel that animation. */
function nativeScroll(port: HTMLElement, top: number): boolean {
    const key = Object.keys(port).find((name) => name.startsWith('__reactFiber'));
    let fiber = key ? (port as unknown as Record<string, Fiber>)[key] : undefined;
    for (let depth = 0; fiber && depth < 80; depth++, fiber = fiber.return ?? undefined) {
        const owner = fiber.stateNode;
        if (owner?.Element === port && typeof owner.ScrollTo === 'function') {
            owner.ScrollTo(top, 'auto');
            return true;
        }
    }
    return false;
}

export const GLIDE_MIN_SHARE = 1 / 6;

function shownOffset(content: HTMLElement): number {
    const view = content.ownerDocument.defaultView;
    const transform = typeof view?.getComputedStyle === 'function' ? view.getComputedStyle(content).transform : null;
    const match = transform ? /matrix\(([^)]+)\)/.exec(transform) : null;
    const y = match ? Number(match[1].split(',')[5]) : 0;
    return Number.isFinite(y) ? y : 0;
}

const glides = new WeakMap<HTMLElement, () => void>();

function glide(port: HTMLElement, delta: number): void {
    const content = port.firstElementChild as HTMLElement | null;
    const win = port.ownerDocument.defaultView;
    if (!content?.style || typeof win?.requestAnimationFrame !== 'function' || Math.abs(delta) < port.clientHeight * GLIDE_MIN_SHARE) return;
    glides.get(content)?.();
    const from = delta + shownOffset(content);
    content.style.transition = 'none';
    content.style.transform = `translateY(${from}px)`;
    content.getBoundingClientRect();
    content.style.transition = `transform ${SHEET}`;
    content.style.transform = 'translateY(0)';
    const scrolled = () => port.dispatchEvent(new win.Event('scroll'));
    const until = Date.now() + SHEET_MS + 100;
    let frame = win.requestAnimationFrame(function tick() {
        // A page left or hidden mid-glide gets no transitionend.
        if (!content.isConnected || Date.now() > until) {
            finish();
            return;
        }
        scrolled();
        frame = win.requestAnimationFrame(tick);
    });
    const stop = () => {
        win.cancelAnimationFrame(frame);
        content.removeEventListener('transitionend', end);
        glides.delete(content);
    };
    const finish = () => {
        stop();
        content.style.removeProperty('transition');
        content.style.removeProperty('transform');
        scrolled();
    };
    const end = (event: TransitionEvent) => {
        if (event.target === content && event.propertyName === 'transform') finish();
    };
    content.addEventListener('transitionend', end);
    glides.set(content, stop);
}

function scrollPortTo(port: HTMLElement, top: number): void {
    const before = port.scrollTop;
    if (!nativeScroll(port, top)) port.scrollTop = top;
    try {
        glide(port, port.scrollTop - before);
    } catch (error) {
        console.warn(`${LOG_PREFIX} could not glide the game page`, error);
    }
}

function scrollPort(element: HTMLElement): HTMLElement | null {
    const win = element.ownerDocument.defaultView;
    if (!win) return null;
    let port = element.parentElement;
    while (port && !(port.scrollHeight > port.clientHeight && /auto|scroll|overlay/.test(win.getComputedStyle(port).overflowY))) port = port.parentElement;
    return port;
}

/**
 * The game page shows its top (Play row on screen) for the way back's glide (home/returnNote): its scroll port at 0
 * (within a px), or no scroll port at all (a page that cannot scroll). False when Play is not found or reading throws.
 */
export function pageAtTop(doc: Document, playSelector: string | null): boolean {
    try {
        const play = playSelector ? doc.querySelector<HTMLElement>(playSelector) : null;
        if (!play) return false;
        const port = scrollPort(play);
        return !port || port.scrollTop <= 1;
    } catch {
        return false;
    }
}

/** Center the whole question and response row, using Steam's scroll controller when available. */
export function centerFeedbackPanel(panel: HTMLElement): void {
    const port = scrollPort(panel);
    if (!port) return;
    const rect = panel.getBoundingClientRect();
    const viewport = port.getBoundingClientRect();
    if (viewport.height <= 0 || port.clientHeight <= 0) return;
    const delta = ((rect.top + rect.bottom) / 2 - (viewport.top + viewport.bottom) / 2) * port.clientHeight / viewport.height;
    const top = Math.max(0, Math.min(port.scrollHeight - port.clientHeight, port.scrollTop + delta));
    scrollPortTo(port, top);
}

/** The hero screen: Play and the Family Sharing pill. Scroll the page port to the top. */
export function scrollPageToTop(anchor: HTMLElement): void {
    let port = scrollPort(anchor);
    if (!port) {
        const playSel = playRow();
        const play = playSel ? anchor.ownerDocument.querySelector<HTMLElement>(playSel) : null;
        port = play ? scrollPort(play) : null;
    }
    if (port) scrollPortTo(port, 0);
}

/** Present the submenu as its own screen, below Steam's header inset. */
function showMenus(section: HTMLElement, inset: number): void {
    const port = scrollPort(section);
    if (!port) return;
    const rect = section.getBoundingClientRect();
    const viewport = port.getBoundingClientRect();
    if (viewport.height <= 0 || port.clientHeight <= 0) return;
    const scale = port.clientHeight / viewport.height;
    const bar = findTopBar(section.ownerDocument, section.ownerDocument.defaultView?.innerWidth ?? 0)?.getBoundingClientRect();
    const room = Math.max(inset, bar ? (bar.bottom - viewport.top) * scale : 0);
    const content = port.firstElementChild as HTMLElement | null;
    const drawn = content?.style ? shownOffset(content) : 0;
    const delta = (rect.top - viewport.top) * scale - drawn - room;
    const top = Math.max(0, Math.min(port.scrollHeight - port.clientHeight, port.scrollTop + delta));
    scrollPortTo(port, top);
}

/** After native focus callbacks, show the hero, feedback, or submenu for the selected zone. */
export function installPageFocusScrolling(doc: Document, selector: string | null, tabs: { selector: string; inset: number } | null = null): () => void {
    const win = doc.defaultView;
    if (!win) return () => undefined;
    let pending: number | null = null;
    const cancel = () => {
        if (pending !== null) win.cancelAnimationFrame(pending);
        pending = null;
    };
    const onFocus = (event: Event) => {
        cancel();
        const target = event.target as Element | null;
        const card = typeof target?.closest === 'function' ? target.closest<HTMLElement>(`.${CARD_NAV}`) : null;
        const family = typeof target?.closest === 'function' ? target.closest<HTMLElement>('.gg-family') : null;
        const feedback = selector && typeof target?.closest === 'function' ? target.closest<HTMLElement>(selector) : null;
        const tab = tabs && typeof target?.closest === 'function' ? target.closest<HTMLElement>('[role="tab"]') : null;
        const section = tab && tabs ? tab.closest<HTMLElement>(tabs.selector) : null;
        const scope = card ?? family ?? feedback ?? (section ? tab : null);
        if (!scope) return;
        pending = win.requestAnimationFrame(() => {
            pending = win.requestAnimationFrame(() => {
                pending = null;
                if (!scope.isConnected || !(scope.contains(doc.activeElement) || scope.querySelector('.gpfocus') || scope.classList.contains('gpfocus'))) return;
                try {
                    if (card || family) scrollPageToTop(scope);
                    else if (feedback) centerFeedbackPanel(feedback);
                    else if (section && tabs) showMenus(section, tabs.inset);
                } catch (error) {
                    console.warn(`${LOG_PREFIX} could not position the game page`, error);
                }
            });
        });
    };
    doc.addEventListener('focusin', onFocus, true);
    return () => {
        doc.removeEventListener('focusin', onFocus, true);
        cancel();
    };
}
