import { installPageScroll, QUICK_FOCUSABLES } from '../menu/socialScroll';

/**
 * A page's scrolling panel that follows focus (Michael, 2026-11-29: "it doesn't scroll all the way, or when you scroll to
 * the bottom, it gets cut"; then, going back up, the top text stayed hidden). Steam's own focus scroll only brings the
 * focused row to the edge, and it runs after a focus event, so a correction made at once was undone on the way up. This is
 * the menu's page scroll (menu/socialScroll installPageScroll): after Steam's scroll goes still, one glide takes the first
 * row to the very top, the last to the very bottom, and keeps any other row clear of the edges.
 */
export const panelScrollRef = (panel: HTMLElement | null) => (panel ? installPageScroll(panel, QUICK_FOCUSABLES) : undefined);

/** True when `active` is on the panel's first row (or a Steam group holding it): Up stays in the panel, only Back leaves. */
export function holdsAtFirstRow(panel: Element | null, active: Element | null): boolean {
    if (!panel || !active || !panel.contains(active)) return false;
    const first = [...panel.querySelectorAll(QUICK_FOCUSABLES)].find(el => el !== panel && !el.querySelector(QUICK_FOCUSABLES));
    return !!first && (first === active || first.contains(active) || active.contains(first));
}

/**
 * A page panel's scroll and its Up hold together: the ref installs the scroll and remembers the element (the page lives in
 * Steam's main window, not the plugin's), so onMoveUp checks that window's focus. One per panel kind (one shown at a time).
 */
export function panelBehaviour() {
    let el: HTMLElement | null = null;
    return {
        ref: (panel: HTMLElement | null) => { el = panel; return panelScrollRef(panel); },
        onMoveUp: () => holdsAtFirstRow(el, el?.ownerDocument?.activeElement ?? null),
    };
}
