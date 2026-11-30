/**
 * Steam's class lists the beta's Vite build no longer exposes to `findClassModule` (spec 2026-11-24-steam-beta-compat,
 * Appendix A). Each is a fallback after the existing lookup: on stable Steam the lookup finds the list and nothing here
 * is used. Nothing is stored: names come from Decky's own named lists or from the live page.
 */
type ClassList = Record<string, string | undefined>;

const TOKEN = /^[-_a-zA-Z0-9]+$/;

/** `map` when every key in `keys` is a usable class name; otherwise undefined. */
export function classListWith(map: unknown, keys: string[]): ClassList | undefined {
    if (!map || typeof map !== 'object') return undefined;
    const list = map as Record<string, unknown>;
    return keys.every(k => typeof list[k] === 'string' && (list[k] as string).length > 0) ? list as ClassList : undefined;
}

export interface NamedLists {
    basicAppDetailsSectionStylerClasses?: unknown;
    footerClasses?: unknown;
    playSectionClasses?: unknown;
}

interface Fallbackable { root?: ClassList; footer?: ClassList; shared?: ClassList }

/**
 * The game page lists the predicate missed, filled from Decky's named lists (Decky 4.0 builds those separately from the
 * class map `findClassModule` searches). A list the predicate found is never replaced.
 */
export function withNamedFallbacks<T extends Fallbackable>(found: T, named: NamedLists): T {
    const shared = classListWith(named.playSectionClasses, ['SharedLibrary']);
    return {
        ...found,
        root: found.root ?? classListWith(named.basicAppDetailsSectionStylerClasses, ['AppDetailsRoot', 'PlaySection', 'AppDetailsContainer']),
        footer: found.footer ?? classListWith(named.footerClasses, ['BasicFooter', 'FooterLegend']),
        shared: found.shared ?? (shared ? { SharedLibrary: shared.SharedLibrary } : undefined),
    };
}

/**
 * Steam's page backdrop on the beta, which no list names: the one earlier sibling of AppDetailsRoot that has a class
 * and content and is absolutely placed (when styles can be read), never Game Glance's own element. Null when there is
 * none or more than one (review I1: a wrong pick would hide that element on every game page this session).
 */
export function deriveBackdropClass(doc: Document, appDetailsRoot: string): string | null {
    if (!TOKEN.test(appDetailsRoot)) return null;
    const root = doc.getElementsByClassName(appDetailsRoot)[0];
    const style = (e: Element) => { try { return doc.defaultView?.getComputedStyle?.(e)?.position; } catch { return undefined; } };
    const found: string[] = [];
    for (let e = root?.previousElementSibling; e; e = e.previousElementSibling) {
        const name = (e.getAttribute('class') ?? '').trim().split(/\s+/)[0];
        if (!name || !TOKEN.test(name) || name.startsWith('gg-') || e.children.length === 0) continue;
        const position = style(e);
        if (position !== undefined && position !== 'absolute') continue;
        found.push(name);
    }
    return found.length === 1 ? found[0] : null;
}

export interface MenuClasses { ViewPlaceholder: string; BackgroundGlass: string; Visible: string }

const classesOf = (e: Element) => (e.getAttribute('class') ?? '').trim().split(/\s+/).filter(Boolean);

/**
 * Steam beta's menu classes, from the menu view's own className (`viewClasses`) and the page (spec Appendix B): the
 * view's class that is on the page exactly once is the placeholder; its parent is the dark blur layer (its first class);
 * the layer's class that its closed twin (Quick Access) lacks is the open state. Null whenever any part is ambiguous.
 */
export function deriveMenuClasses(doc: Document, viewClasses: readonly string[], rules?: readonly CssRuleLike[]): MenuClasses | null {
    const found = new Map<string, MenuClasses>();
    let css = rules;
    const cssRules = () => (css ??= pageCssRules(doc));
    for (const placeholder of viewClasses) {
        const derived = TOKEN.test(placeholder) && doc.getElementsByClassName(placeholder).length === 1 ? menuClassesAround(doc, placeholder, cssRules) : null;
        if (derived) found.set(placeholder, derived);
    }
    return found.size === 1 ? [...found.values()][0] : null;
}

/** The blur layer around one placeholder, with exactly one twin (Quick Access's layer) to tell the open state from. */
function menuClassesAround(doc: Document, placeholder: string, rules: () => readonly CssRuleLike[]): MenuClasses | null {
    const layer = doc.getElementsByClassName(placeholder)[0]?.parentElement;
    const glass = layer ? classesOf(layer)[0] : undefined;
    if (!layer || !glass || !TOKEN.test(glass)) return null;
    const twins = [...doc.getElementsByClassName(glass)].filter(e => e !== layer);
    if (twins.length !== 1) return null;
    const visible = classesOf(layer).filter(c => c !== glass && TOKEN.test(c) && twins.every(t => !classesOf(t).includes(c)));
    if (visible.length === 1) return { ViewPlaceholder: placeholder, BackgroundGlass: glass, Visible: visible[0] };
    // Not open yet (Game Glance stretches the viewport before Steam marks the layer open; Ally 2026-11-27): Steam's CSS
    // hides the layer without its open class, `.glass:not(.open){opacity:0}`. Exactly one such rule, or nothing.
    const hidden = new Set<string>();
    for (const r of rules()) {
        const m = /^\.([-_a-zA-Z0-9]+):not\(\.([-_a-zA-Z0-9]+)\)$/.exec(r.selectorText?.trim() ?? '');
        if (m && m[1] === glass && m[2] !== glass && (r.style.getPropertyValue('opacity') ?? '').trim() === '0') hidden.add(m[2]);
    }
    return hidden.size === 1 ? { ViewPlaceholder: placeholder, BackgroundGlass: glass, Visible: [...hidden][0] } : null;
}

/**
 * The "Play from" menu's classes on Steam's beta, from Decky's `appActionButtonClasses` (spec Appendix D): the item and
 * label classes are there; the tick column's is only a build-local constant in the beta, so it may be undefined (the
 * tick then sits in an unstyled span). Null without the item or label class.
 */
export function streamMenuFallback(named: unknown): { StreamingContextMenuItem: string; StreamingTargetLabel: string; CheckContainer: string | undefined } | null {
    const list = classListWith(named, ['StreamingContextMenuItem', 'StreamingTargetLabel']);
    if (!list) return null;
    const check = list.CheckContainer;
    return { StreamingContextMenuItem: list.StreamingContextMenuItem!, StreamingTargetLabel: list.StreamingTargetLabel!, CheckContainer: typeof check === 'string' && check ? check : undefined };
}

export interface CssRuleLike { selectorText: string; style: { getPropertyValue(property: string): string } }
export interface TransitionClasses { TopLevelTransition: string; Enter: string; EnterActive: string; Exit: string; ExitActive: string }

/**
 * Steam beta's page fade (TopLevelTransition), which no list names: on the beta Game Glance could not switch it off, so
 * leaving a game page faded to black over Home's glide. Read from Steam's own CSS: the class of one of Home's ancestors
 * (`ancestors`, nearest first) that has exactly the four two-class state rules — enter (hidden), enter active (shown,
 * animated), exit (shown, not hit), exit active (hidden, not hit). Null whenever any part is missing or ambiguous.
 */
export function deriveTransitionClasses(ancestors: readonly (readonly string[])[], rules: Iterable<CssRuleLike>): TransitionClasses | null {
    const byBase = new Map<string, { state: string; style: CssRuleLike['style'] }[]>();
    for (const r of rules) {
        const m = /^\.([-_a-zA-Z0-9]+)\.([-_a-zA-Z0-9]+)$/.exec(r.selectorText?.trim() ?? '');
        if (!m) continue;
        const list = byBase.get(m[1]) ?? []; list.push({ state: m[2], style: r.style }); byBase.set(m[1], list);
    }
    const found: TransitionClasses[] = [];
    for (const classes of ancestors) for (const base of classes) {
        const states = byBase.get(base);
        if (!states) continue;
        const pick = (test: (s: CssRuleLike['style']) => boolean) => { const hits = states.filter(s => test(s.style)); return hits.length === 1 ? hits[0].state : null; };
        const v = (s: CssRuleLike['style'], p: string) => (s.getPropertyValue(p) ?? '').trim();
        const moving = (s: CssRuleLike['style']) => v(s, 'transition') !== '' || v(s, 'transition-duration') !== '' || v(s, 'transition-property') !== '';
        const inert = (s: CssRuleLike['style']) => v(s, 'pointer-events') === 'none';
        const Enter = pick(s => v(s, 'opacity') === '0' && !inert(s) && !moving(s));
        const EnterActive = pick(s => v(s, 'opacity') === '1' && !inert(s) && moving(s));
        const Exit = pick(s => v(s, 'opacity') === '1' && inert(s) && !moving(s));
        const ExitActive = pick(s => v(s, 'opacity') === '0' && inert(s));
        if (Enter && EnterActive && Exit && ExitActive && [base, Enter, EnterActive, Exit, ExitActive].every(c => TOKEN.test(c))) found.push({ TopLevelTransition: base, Enter, EnterActive, Exit, ExitActive });
    }
    return found.length === 1 ? found[0] : null;
}

/** The page's CSS rules, read guarded (a sheet from another origin throws). */
export function pageCssRules(doc: Document): CssRuleLike[] {
    const out: CssRuleLike[] = [];
    try {
        for (const sheet of Array.from(doc.styleSheets ?? [])) {
            let rules: CSSRuleList | undefined;
            try { rules = sheet.cssRules; } catch { continue; }
            for (const r of Array.from(rules ?? [])) if (typeof (r as CSSStyleRule).selectorText === 'string') out.push(r as CSSStyleRule);
        }
    } catch { /* no sheets: nothing derived */ }
    return out;
}
