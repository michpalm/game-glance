import { parseHTML } from 'linkedom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Steam beta: Decky's old search finds none of the menu's modules; Decky's scope search exists (window.DFL.findVar).
const decky = vi.hoisted(() => ({ exports: [] as unknown[], vars: [] as unknown[] }));
vi.mock('@decky/ui', () => ({
    findModule: () => undefined,
    findModuleExport: (f: (v: unknown) => boolean) => decky.exports.find(v => f(v)),
    findAllModules: () => [],
}));

const BETA_MENU = `<html><head></head><body>
  <div class="glass-x visible-x"><div class="view-x"></div></div>
  <div class="glass-x"><div class="qam-view-x"></div></div>
</body></html>`;

const memo = (source: string) => ({ $$typeof: Symbol.for('react.memo'), type: Object.assign(function view() {}, { toString: () => source }) });

describe('the menu host on Steam\'s beta', () => {
    beforeEach(() => { (globalThis as { DFL?: unknown }).DFL = { findVar: (f: (v: unknown) => boolean) => decky.vars.find(v => f(v)) }; decky.exports = []; decky.vars = []; });
    afterEach(() => { delete (globalThis as { DFL?: unknown }).DFL; });

    it('stretches the viewport from the page when no module names the menu classes', async () => {
        const { stretchMenuViewport } = await import('../../src/menu/host');
        const { document } = parseHTML(BETA_MENU);
        const stop = stretchMenuViewport(document as unknown as Document, ['view-x', 'fullscreen-x']);
        expect(document.querySelector('[data-gg-menu-viewport]')?.textContent).toContain('.view-x');
        expect(document.querySelector('[data-gg-menu-backdrop]')?.textContent).toContain('.glass-x:has(.view-x)');
        stop();
        expect(document.querySelector('[data-gg-menu-viewport]')).toBeNull();
    });

    it('reads the placeholder from the menu view\'s module scope when the menu\'s own classes do not name it (live beta)', async () => {
        const { stretchMenuViewport } = await import('../../src/menu/host');
        const scope = { FFi: memo('function(e){z6(t,`MainMenuBrowserView`)}'), xFi: 'view-x', SFi: 'container-x', n: 3 };
        (globalThis as { DFL?: Record<string, unknown> }).DFL!.findScope = (f: (v: unknown) => boolean) => [{ other: 'qam-view-x' }, scope].find(s => f(s));
        const { document } = parseHTML(BETA_MENU);
        const stop = stretchMenuViewport(document as unknown as Document, ['BasicUI', 'container-x']);
        expect(document.querySelector('[data-gg-menu-viewport]')?.textContent).toContain('.view-x');
        stop();
    });

    it('opens before Steam marks the layer open: the view\'s own constant, not Quick Access\'s, with the open class from CSS (Ally 2026-11-27)', async () => {
        const { stretchMenuViewport } = await import('../../src/menu/host');
        // The same scope holds both views' classes; only the menu view's source names its own (live: U(xFi, …)).
        const scope = { FFi: memo('function(e){z6(t,`MainMenuBrowserView`);return Gl(RV,{className:U(xFi,e.className)})}'), xFi: 'view-x', QFi: 'qam-view-x', SFi: 'container-x' };
        (globalThis as { DFL?: Record<string, unknown> }).DFL!.findScope = (f: (v: unknown) => boolean) => [scope].find(s => f(s));
        const closed = `<html><head><style>.glass-x:not(.visible-x){opacity:0;pointer-events:none}</style></head><body>
  <div class="glass-x draw-x"><div class="view-x"></div></div>
  <div class="glass-x draw-x"><div class="qam-view-x"></div></div>
</body></html>`;
        const { document } = parseHTML(closed);
        // linkedom has each <style>'s sheet but no document.styleSheets; Steam's page has both.
        Object.defineProperty(document, 'styleSheets', { value: [...document.querySelectorAll('style')].map(e => (e as unknown as { sheet: unknown }).sheet) });
        const stop = stretchMenuViewport(document as unknown as Document, ['BasicUI', 'container-x']);
        expect(document.querySelector('[data-gg-menu-viewport]')?.textContent).toContain('.view-x');
        expect(document.querySelector('[data-gg-menu-backdrop]')?.textContent).toContain('.glass-x:has(.view-x)');
        stop();
    });

    it('still refuses (native menu stays) when the page shape is ambiguous', async () => {
        const { stretchMenuViewport } = await import('../../src/menu/host');
        const { document } = parseHTML('<html><head></head><body><div class="glass-x visible-x"><div class="view-x"></div></div></body></html>');
        expect(() => stretchMenuViewport(document as unknown as Document, ['view-x'])).toThrow();
        expect(document.querySelector('[data-gg-menu-viewport]')).toBeNull();
    });

    it('finds the menu view by its name alone through the scopes (the beta renames createPortal)', async () => {
        const { menuBrowserViewFound } = await import('../../src/menu/host');
        decky.vars = [memo('function(e){z6(t,`MainMenuBrowserView`);return Gl(x,r)}')];
        expect(menuBrowserViewFound()).toBe(true);
    });

    it('does not take another component for the menu view', async () => {
        const { menuBrowserViewFound } = await import('../../src/menu/host');
        decky.vars = [memo('function(e){z6(t,`MainMenuEmbedded`)}')];
        expect(menuBrowserViewFound()).toBe(false);
    });
});

describe('the menu host on stable', () => {
    beforeEach(() => { delete (globalThis as { DFL?: unknown }).DFL; decky.exports = []; decky.vars = []; });

    it('finds the menu view only with both markers, as rc.4 did', async () => {
        const { menuBrowserViewFound } = await import('../../src/menu/host');
        decky.exports = [memo('function(e){MainMenuBrowserView;return(0,r.createPortal)(x,y)}')];
        expect(menuBrowserViewFound()).toBe(true);
        decky.exports = [memo('function(e){MainMenuBrowserView}')];
        expect(menuBrowserViewFound()).toBe(false);
    });

    it('never reads the page for menu classes', async () => {
        const { stretchMenuViewport } = await import('../../src/menu/host');
        const { document } = parseHTML(BETA_MENU);
        expect(() => stretchMenuViewport(document as unknown as Document, ['view-x'])).toThrow('Native menu viewport shape changed');
    });
});
