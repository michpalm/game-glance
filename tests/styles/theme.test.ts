import { parseHTML } from 'linkedom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// Decky's lists as the beta shows them (Ally, 2026-11-25) with made-up names; `stable` flips findClassModule on.
const decky = vi.hoisted(() => ({ stable: false }));
// Decky 4.0's scope search (window.DFL.findVar) exists on the beta only; the fallbacks are gated on it.
const setDfl = (beta: boolean) => { (globalThis as { DFL?: unknown }).DFL = beta ? { findVar: () => undefined } : {}; };
vi.mock('@decky/ui', () => ({
    appDetailsHeaderClasses: { TopCapsule: 'h-top', BoxSizer: 'h-box' },
    appDetailsClasses: { InnerContainer: 'd-inner', AppDetailsOverviewPanel: 'd-panel', Header: 'd-header' },
    playSectionClasses: { StatusAndStats: 'p-status', MenuButton: 'p-menu', CloudStatusRow: 'p-cloud', SharedLibrary: 'p-shared' },
    basicAppDetailsSectionStylerClasses: { AppDetailsRoot: 'b-root', PlaySection: 'b-play', AppDetailsContainer: 'b-tabs', ActionRow: 'b-row', ActionButtonAndStatusPanel: 'b-btn', AppButtons: 'b-apps' },
    footerClasses: { BasicFooter: 'b-footer', FooterLegend: 'b-legend' },
    findClassModule: (f: (m: Record<string, string>) => boolean) => {
        if (!decky.stable) return undefined;
        const stable = [
            { AppDetailsRoot: 's-root', PlaySection: 's-play', AppDetailsContainer: 's-tabs', ActionRow: 's-row', ActionButtonAndStatusPanel: 's-btn', AppButtons: 's-apps' },
            { Backdrop: 's-backdrop', BackdropGlass: 's-glass' },
            { BasicFooter: 's-footer', FooterLegend: 's-legend' },
        ];
        return stable.find(m => f(m));
    },
}));

const BETA_PAGE = `<div><div class="bd-x"><i></i></div><div></div><div class="b-root"><div class="b-play"></div></div></div>`;
const load = async () => { vi.resetModules(); return import('../../src/styles/theme'); };

describe('game page classes on the beta', () => {
    beforeEach(() => { decky.stable = false; setDfl(true); });

    it('uses Decky\'s named lists when the predicates find nothing', async () => {
        const theme = await load();
        expect(theme.playRow()).toContain('b-btn');
        expect(theme.steamFooter()).toContain('b-footer');
    });

    it('fillMissingThemeClasses adds the backdrop from the page once, and themeCss uses it', async () => {
        const theme = await load();
        const { document } = parseHTML(BETA_PAGE);
        expect(theme.themeCss({ restyle: true } as never)).not.toContain('.bd-x');
        expect(theme.fillMissingThemeClasses(document as unknown as Document)).toBe(true);
        expect(theme.themeCss({ restyle: true } as never)).toContain('.bd-x');
        expect(theme.fillMissingThemeClasses(document as unknown as Document)).toBe(false);
    });

    it('fillMissingTransition names Steam\'s page fade from its CSS, so it can be switched off on the way back', async () => {
        const theme = await load();
        const { document } = parseHTML('<div class="wrap-x fade-x"><div class="gh-root"></div></div>');
        const rule = (selectorText: string, props: Record<string, string>) => ({ selectorText, style: { getPropertyValue: (p: string) => props[p] ?? '' } });
        const rules = [rule('.fade-x.in-x', { opacity: '0' }), rule('.fade-x.in-on-x', { opacity: '1', transition: 'opacity .6s' }),
            rule('.fade-x.out-x', { opacity: '1', 'pointer-events': 'none' }), rule('.fade-x.out-on-x', { opacity: '0', 'pointer-events': 'none', 'transition-duration': '.2s' })];
        expect(theme.steamEnterOffCss()).toBe('');
        expect(theme.fillMissingTransition(document.querySelector('.gh-root') as unknown as Element, rules)).toBe(true);
        expect(theme.steamEnterOffCss()).toContain('.fade-x.in-on-x');
        expect(theme.steamEnterOffCss()).toContain('.fade-x.out-on-x');
        expect(theme.fillMissingTransition(document.querySelector('.gh-root') as unknown as Element, rules)).toBe(false);
    });

    it('fillMissingThemeClasses finds nothing on a page without AppDetailsRoot', async () => {
        const theme = await load();
        const { document } = parseHTML('<div><div class="bd-x"><i></i></div></div>');
        expect(theme.fillMissingThemeClasses(document as unknown as Document)).toBe(false);
    });
});

describe('game page classes on stable', () => {
    beforeEach(() => { decky.stable = true; setDfl(false); });

    it('keeps the lists the predicates found; named lists and the page are never used', async () => {
        const theme = await load();
        expect(theme.playRow()).toContain('s-btn');
        expect(theme.playRow()).not.toContain('b-btn');
        expect(theme.playRow()).not.toContain('p-shared');
        expect(theme.steamFooter()).toContain('s-footer');
        const { document } = parseHTML(BETA_PAGE.replace('b-root', 's-root'));
        expect(theme.fillMissingThemeClasses(document as unknown as Document)).toBe(false);
        expect(theme.fillMissingTransition(document.querySelector('div') as unknown as Element, [])).toBe(false);
        expect(theme.themeCss({ restyle: true } as never)).toContain('s-backdrop');
        expect(theme.themeCss({ restyle: true } as never)).not.toContain('bd-x');
    });
});
