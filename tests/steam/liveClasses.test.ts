import { parseHTML } from 'linkedom';
import { describe, expect, it, vi } from 'vitest';
import { classListWith, deriveBackdropClass, deriveMenuClasses, streamMenuFallback, withNamedFallbacks } from '../../src/steam/liveClasses';

// The beta's game page around Steam's Play section (Ally, 2026-11-25), with made-up class names.
const BETA_PAGE = `<div class="overview">
  <div class="backdrop-x"><div class="glass"></div></div>
  <div></div>
  <div class="root-x Panel">
    <div class="play-x"><div class="row-x"><div class="btn-x">Play</div><div class="status-x"></div><div class="apps-x"></div></div></div>
    <div class="cloud-x"></div>
    <div class="Panel"></div>
    <div class="tabs-x"><div>Activity</div></div>
  </div>
</div>`;

describe('classListWith', () => {
    it('returns the list when every key is a non-empty string', () => {
        const list = { AppDetailsRoot: 'a', PlaySection: 'b', Other: 'c' };
        expect(classListWith(list, ['AppDetailsRoot', 'PlaySection'])).toBe(list);
    });
    it('returns undefined when a key is missing or not a class name', () => {
        expect(classListWith({ AppDetailsRoot: 'a' }, ['AppDetailsRoot', 'PlaySection'])).toBeUndefined();
        expect(classListWith({ AppDetailsRoot: '' }, ['AppDetailsRoot'])).toBeUndefined();
        expect(classListWith(undefined, ['AppDetailsRoot'])).toBeUndefined();
    });
});

describe('withNamedFallbacks', () => {
    const named = {
        basicAppDetailsSectionStylerClasses: { AppDetailsRoot: 'r', PlaySection: 'p', AppDetailsContainer: 't', ActionRow: 'a' },
        footerClasses: { BasicFooter: 'f', FooterLegend: 'l' },
        playSectionClasses: { SharedLibrary: 's', MenuButton: 'm' },
    };
    it('never replaces a list the predicate found (stable)', () => {
        const found = { root: { AppDetailsRoot: 'stable' }, footer: { BasicFooter: 'stable' }, shared: { SharedLibrary: 'stable' } };
        const out = withNamedFallbacks(found, named);
        expect(out.root).toBe(found.root);
        expect(out.footer).toBe(found.footer);
        expect(out.shared).toBe(found.shared);
    });
    it('fills missing root, footer and shared from Decky\'s named lists (beta)', () => {
        const out = withNamedFallbacks({ root: undefined, footer: undefined, shared: undefined }, named);
        expect(out.root?.PlaySection).toBe('p');
        expect(out.footer?.BasicFooter).toBe('f');
        expect(out.shared?.SharedLibrary).toBe('s');
    });
    it('leaves a list missing when the named one lacks a key the theme needs', () => {
        const out = withNamedFallbacks({ root: undefined, footer: undefined, shared: undefined }, {
            basicAppDetailsSectionStylerClasses: { AppDetailsRoot: 'r' }, footerClasses: { FooterLegend: 'l' }, playSectionClasses: {},
        });
        expect(out.root).toBeUndefined();
        expect(out.footer).toBeUndefined();
        expect(out.shared).toBeUndefined();
    });
});

describe('deriveBackdropClass', () => {
    it('finds the backdrop: the nearest earlier sibling of AppDetailsRoot with a class and content', () => {
        const { document } = parseHTML(BETA_PAGE);
        expect(deriveBackdropClass(document as unknown as Document, 'root-x')).toBe('backdrop-x');
    });
    it('returns null when the page has no AppDetailsRoot (a shortcut or loading page)', () => {
        const { document } = parseHTML('<div class="overview"><div class="backdrop-x"><i></i></div></div>');
        expect(deriveBackdropClass(document as unknown as Document, 'root-x')).toBeNull();
    });
    it('returns null when nothing before AppDetailsRoot qualifies', () => {
        const { document } = parseHTML('<div><div></div><div class="root-x"></div></div>');
        expect(deriveBackdropClass(document as unknown as Document, 'root-x')).toBeNull();
    });
    it('returns null when more than one earlier sibling could be the backdrop (review I1)', () => {
        const { document } = parseHTML('<div><div class="a-x"><i></i></div><div class="b-x"><i></i></div><div class="root-x"></div></div>');
        expect(deriveBackdropClass(document as unknown as Document, 'root-x')).toBeNull();
    });
    it('never picks Game Glance\'s own element (review I1)', () => {
        const { document } = parseHTML('<div><div class="gg-hero"><i></i></div><div class="root-x"></div></div>');
        expect(deriveBackdropClass(document as unknown as Document, 'root-x')).toBeNull();
    });
    it('rejects a candidate that is not absolutely placed when styles can be read (review I1)', () => {
        const { document } = parseHTML(BETA_PAGE);
        const view = { getComputedStyle: () => ({ position: 'static' }) };
        Object.defineProperty(document, 'defaultView', { value: view, configurable: true });
        expect(deriveBackdropClass(document as unknown as Document, 'root-x')).toBeNull();
        Object.defineProperty(document, 'defaultView', { value: { getComputedStyle: () => ({ position: 'absolute' }) }, configurable: true });
        expect(deriveBackdropClass(document as unknown as Document, 'root-x')).toBe('backdrop-x');
    });
    it('returns null for a class name that is not a plain token', () => {
        const { document } = parseHTML(BETA_PAGE);
        expect(deriveBackdropClass(document as unknown as Document, 'root-x"]')).toBeNull();
    });
    it('reads nothing but the DOM', () => {
        const setItem = vi.fn();
        vi.stubGlobal('localStorage', { setItem, getItem: vi.fn() });
        const { document } = parseHTML(BETA_PAGE);
        deriveBackdropClass(document as unknown as Document, 'root-x');
        expect(setItem).not.toHaveBeenCalled();
        vi.unstubAllGlobals();
    });
});

// Steam beta's menu (Ally, 2026-11-25): the BrowserView's own class is the placeholder; its parent is the dark blur
// layer, which carries an extra class while open; Quick Access has a twin layer without it.
const BETA_MENU = `<html><head></head><body>
  <div class="glass-x visible-x draw-x blur-x"><div class="view-x"></div></div>
  <div class="glass-x draw-x blur-x"><div class="qam-view-x"></div></div>
</body></html>`;

describe('deriveMenuClasses', () => {
    it('finds the placeholder from the view\'s class and the blur layer around it', () => {
        const { document } = parseHTML(BETA_MENU);
        expect(deriveMenuClasses(document as unknown as Document, ['view-x', 'fullscreen-x'])).toEqual({ ViewPlaceholder: 'view-x', BackgroundGlass: 'glass-x', Visible: 'visible-x' });
    });
    it('returns null when no class of the view is on the page exactly once', () => {
        const { document } = parseHTML(BETA_MENU);
        expect(deriveMenuClasses(document as unknown as Document, ['missing-x'])).toBeNull();
        expect(deriveMenuClasses(document as unknown as Document, ['glass-x'])).toBeNull();
    });
    it('returns null when the visible class cannot be told apart (no twin layer, or the menu not open)', () => {
        const alone = parseHTML('<html><body><div class="glass-x visible-x"><div class="view-x"></div></div></body></html>').document;
        expect(deriveMenuClasses(alone as unknown as Document, ['view-x'])).toBeNull();
        const closed = parseHTML(BETA_MENU.replace('glass-x visible-x', 'glass-x')).document;
        expect(deriveMenuClasses(closed as unknown as Document, ['view-x'], [])).toBeNull();
    });
    // Ally 2026-11-27: Game Glance stretches the viewport before Steam has put the open class on the layer, so both
    // layers look the same. Steam's own CSS hides the layer without it: `.glass:not(.visible){opacity:0}`.
    const rule = (selectorText: string, props: Record<string, string>) => ({ selectorText, style: { getPropertyValue: (p: string) => props[p] ?? '' } });
    const STEAM_RULES = [
        rule('.glass-x', { 'z-index': '3900', opacity: '' }),
        rule('.glass-x.visible-x', { 'app-region': 'no-drag' }),
        rule('.glass-x:not(.visible-x)', { opacity: '0', 'pointer-events': 'none' }),
        rule('.glass-x.draw-x', { background: 'rgba(0, 0, 0, 0.7)' }),
        rule('.glass-x.blur-x', { 'backdrop-filter': 'blur(8px)' }),
    ];
    it('reads the open class from Steam\'s CSS while the menu layer is not open yet', () => {
        const closed = parseHTML(BETA_MENU.replace('glass-x visible-x', 'glass-x')).document;
        expect(deriveMenuClasses(closed as unknown as Document, ['view-x'], STEAM_RULES)).toEqual({ ViewPlaceholder: 'view-x', BackgroundGlass: 'glass-x', Visible: 'visible-x' });
    });
    it('the page still decides when the menu is open, and CSS that disagrees or is ambiguous gives nothing', () => {
        const { document } = parseHTML(BETA_MENU);
        expect(deriveMenuClasses(document as unknown as Document, ['view-x'], [rule('.glass-x:not(.other-x)', { opacity: '0' })])).toEqual({ ViewPlaceholder: 'view-x', BackgroundGlass: 'glass-x', Visible: 'visible-x' });
        const closed = parseHTML(BETA_MENU.replace('glass-x visible-x', 'glass-x')).document;
        expect(deriveMenuClasses(closed as unknown as Document, ['view-x'], [...STEAM_RULES, rule('.glass-x:not(.other-x)', { opacity: '0' })])).toBeNull();
        expect(deriveMenuClasses(closed as unknown as Document, ['view-x'], [rule('.glass-x:not(.visible-x)', { 'pointer-events': 'none' })])).toBeNull();
    });
    it('skips a candidate whose layer is shared by many panels, not just the Quick Access twin (live: a Steam panel class)', () => {
        const page = BETA_MENU.replace('</body>', '<div class="panel-x open-x"><div class="lone-x"></div></div><div class="panel-x"></div><div class="panel-x"></div></body>');
        const { document } = parseHTML(page);
        expect(deriveMenuClasses(document as unknown as Document, ['lone-x', 'view-x'])).toEqual({ ViewPlaceholder: 'view-x', BackgroundGlass: 'glass-x', Visible: 'visible-x' });
        expect(deriveMenuClasses(document as unknown as Document, ['lone-x'])).toBeNull();
    });
});

describe('streamMenuFallback', () => {
    it('uses Decky\'s appActionButtonClasses for the item and label (the beta lacks a tick-column class)', () => {
        const named = { PlayButtonContainer: 'p', StreamingContextMenuItem: 'item', StreamingTargetLabel: 'label' };
        expect(streamMenuFallback(named)).toEqual({ StreamingContextMenuItem: 'item', StreamingTargetLabel: 'label', CheckContainer: undefined });
    });
    it('keeps a tick-column class when the list has one', () => {
        expect(streamMenuFallback({ StreamingContextMenuItem: 'i', StreamingTargetLabel: 'l', CheckContainer: 'c' })?.CheckContainer).toBe('c');
    });
    it('gives nothing without the item or label class', () => {
        expect(streamMenuFallback({ StreamingContextMenuItem: 'item' })).toBeNull();
        expect(streamMenuFallback(undefined)).toBeNull();
    });
});

describe('deriveTransitionClasses (beta: Steam page fade, read from its own CSS)', () => {
    const rule = (selectorText: string, props: Record<string, string>) => ({ selectorText, style: { getPropertyValue: (p: string) => props[p] ?? '' } });
    // Steam beta's rules on the Ally, 2026-11-25.
    const BETA = [
        rule('.P6bKJOwuOC8-', { position: 'absolute' }),
        rule('._68t1BxZvEks-.U1JUjZkD9Ts-', { opacity: '0', transform: 'scale(0.95)' }),
        rule('._68t1BxZvEks-.U1JUjZkD9Ts-.dkL0SuowoJI-', { transform: 'scale(1)' }),
        rule('._68t1BxZvEks-._2ifZX3rLnUA-', { opacity: '1', transition: 'opacity 0.6s cubic-bezier(0, 0, 0.1, 1) 0.2s', transform: 'scale(1)' }),
        rule('._68t1BxZvEks-.BS2rS1FpgMA-', { opacity: '1', 'pointer-events': 'none', transform: 'scale(1)' }),
        rule('._68t1BxZvEks-.lEpDlLmz-kg-', { opacity: '0', 'pointer-events': 'none', 'transition-property': 'opacity, transform', 'transition-duration': '0.2s' }),
        rule('.other.thing', { opacity: '0' }),
    ];
    const HOME_ANCESTORS = [['gh-root'], ['someWrap'], ['P6bKJOwuOC8-', '_68t1BxZvEks-'], ['app']];
    it('names the page fade from the class on Home\'s ancestor and its four state rules', async () => {
        const { deriveTransitionClasses } = await import('../../src/steam/liveClasses');
        expect(deriveTransitionClasses(HOME_ANCESTORS, BETA)).toEqual({
            TopLevelTransition: '_68t1BxZvEks-', Enter: 'U1JUjZkD9Ts-', EnterActive: '_2ifZX3rLnUA-', Exit: 'BS2rS1FpgMA-', ExitActive: 'lEpDlLmz-kg-',
        });
    });
    it('is null when no ancestor has the rules, or a state is ambiguous', async () => {
        const { deriveTransitionClasses } = await import('../../src/steam/liveClasses');
        expect(deriveTransitionClasses([['gh-root'], ['app']], BETA)).toBeNull();
        expect(deriveTransitionClasses(HOME_ANCESTORS, [...BETA, rule('._68t1BxZvEks-.extra-', { opacity: '0' })])).toBeNull();
        expect(deriveTransitionClasses(HOME_ANCESTORS, BETA.filter(r => !r.selectorText.includes('lEpDlLmz')))).toBeNull();
    });
});
