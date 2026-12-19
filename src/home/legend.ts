/**
 * Steam's bottom button legend (MENU / SELECT / BACK) is a fixed CSS height, so on the handheld (canvas scale 0.575)
 * it is about 41 css px = 72 logical px of Home's 1440 canvas, while docked it is about 40 logical. The layout
 * measures it live and reserves that much (stackShift, feedSpace); 46 (the handoff's) is the fallback.
 */
export const LEGEND_FALLBACK = 46;
/** A measured legend outside this range (logical px) is not believed. */
const LEGEND_MIN = 20;
const LEGEND_MAX = 140;

/** The legend's reserve in logical px for a footer `cssHeight` tall (css px) on a canvas scaled by `scale`; the fallback when unusable. Pure. */
export function legendReserve(cssHeight: number | null | undefined, scale: number): number {
    if (typeof cssHeight !== 'number' || !Number.isFinite(cssHeight) || cssHeight <= 0 || !Number.isFinite(scale) || scale <= 0) return LEGEND_FALLBACK;
    const logical = Math.ceil(cssHeight / scale);
    return logical < LEGEND_MIN || logical > LEGEND_MAX ? LEGEND_FALLBACK : logical;
}

/**
 * The footer's layout height (css px; offsetHeight, so no transform counts), or null when it is not found. Language
 * independent: walking up from Home's root, a sibling subtree holds an absolutely positioned, full-width element whose
 * bottom edge is the window's bottom and that does not contain Home. The tallest such element wins.
 */
function findLegend(root: HTMLElement): HTMLElement | null {
    try {
        const view = root.ownerDocument?.defaultView;
        let best: HTMLElement | null = null;
        let climbed: HTMLElement = root;
        for (let depth = 0; depth < 14 && climbed.parentElement; depth++) {
            const parent: HTMLElement = climbed.parentElement;
            const parentBox = parent.getBoundingClientRect();
            const wide = root.offsetWidth * 0.9;
            for (const sibling of Array.from(parent.children) as HTMLElement[]) {
                if (sibling === climbed) continue;
                for (const el of [sibling, ...(Array.from(sibling.children) as HTMLElement[])]) {
                    if (!(el instanceof (view?.HTMLElement ?? HTMLElement)) || view?.getComputedStyle(el).position !== 'absolute') continue;
                    const box = el.getBoundingClientRect();
                    const h = el.offsetHeight;
                    if (h > 0 && el.offsetWidth >= wide && Math.abs(box.bottom - parentBox.bottom) <= 1.5 && h <= root.offsetHeight * 0.3 && (el.textContent ?? '').trim() !== '') {
                        if (best === null || h > best.offsetHeight) best = el;
                    }
                }
            }
            climbed = parent;
        }
        return best;
    } catch {
        return null;
    }
}


export function findLegendHeight(root: HTMLElement): number | null {
    return findLegend(root)?.offsetHeight ?? null;
}

/** Follow footer removal/remount and size changes, retaining its reserve while a menu hides it. */
export function watchLegendHeight(root: HTMLElement, changed: (height: number) => void): () => void {
    const doc = root.ownerDocument, view = doc.defaultView;
    let stopped = false, frame: number | undefined, footer: HTMLElement | null = null, last: number | undefined;
    const measure = () => {
        if (stopped) return;
        const next = findLegend(root);
        if (next !== footer) {
            if (footer) resize?.unobserve(footer);
            footer = next;
            if (footer) resize?.observe(footer);
        }
        // A temporary hide must not shrink the space needed when Steam restores its footer.
        const height = footer?.offsetHeight;
        if (height && height !== last) { last = height; changed(height); }
    };
    const schedule = () => {
        if (stopped || frame !== undefined) return;
        if (!view?.requestAnimationFrame) { measure(); return; }
        frame = view.requestAnimationFrame(() => { frame = undefined; measure(); });
    };
    const resize = view?.ResizeObserver ? new view.ResizeObserver(schedule) : undefined;
    // Steam's footer lives outside Home (`findLegend` skips `root`'s subtree), so ignore Home's own DOM churn.
    const mutation = view?.MutationObserver ? new view.MutationObserver((records) => {
        if (records.every((r) => root.contains(r.target))) return;
        schedule();
    }) : undefined;
    mutation?.observe(doc.body, { subtree: true, childList: true });
    view?.addEventListener('resize', schedule);
    measure();
    return () => {
        if (stopped) return;
        stopped = true;
        if (frame !== undefined) view?.cancelAnimationFrame(frame);
        mutation?.disconnect(); resize?.disconnect(); view?.removeEventListener('resize', schedule);
    };
}
