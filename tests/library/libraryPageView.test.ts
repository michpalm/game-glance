import { type ReactElement, type ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
vi.mock('@decky/ui', () => ({ DialogButton: 'button', Focusable: 'div', Navigation: {}, showContextMenu: () => {}, Menu: 'div', MenuItem: 'div', MenuGroup: 'section' }));
vi.mock('../../src/home/navSound', () => ({ playNavSound: vi.fn() }));
import { CoverImg, LibraryLogo, GRID, LibraryOptionsView, LibraryPageView, libraryGrid, visibleRows, type LibraryViewProps } from '../../src/library/LibraryPage';
import { Tabs } from '../../src/pageKit/PageKit';
import type { LibGame } from '../../src/library/libraryModel';

function tree(node: ReactNode): ReactElement<Record<string, any>>[] {
    if (Array.isArray(node)) return node.flatMap(tree);
    if (!node || typeof node !== 'object' || !('props' in node)) return [];
    const element = node as ReactElement<Record<string, any>>;
    if (element.type === LibraryLogo) return [element];
    if (element.type === CoverImg) return [element, ...tree(element.props.fallback)];
    if (typeof element.type === 'function') return [element, ...tree((element.type as (p: unknown) => ReactNode)(element.props))];
    return [element, ...tree(element.props.children)];
}
const text = (node: ReactNode) => tree(node).flatMap(e => [e.props.children].flat().filter(c => typeof c === 'string')).join('|');

const game = (appId: number, name = `Game ${appId}`): LibGame => ({ appId, name, playedMin: 0, lastPlayed: 0, sizeBytes: 0, installed: false, shortcut: false });
const games = Array.from({ length: 30 }, (_, i) => game(i + 1));
const props = (extra: Partial<LibraryViewProps> = {}): LibraryViewProps => ({
    tabs: [{ key: 'recent', label: 'Recently played', count: null }, { key: 'all', label: 'All games', count: 30 }], tab: 'recent',
    games, focusIndex: 2, settled: games[2], collectionTiles: [],
    glance: { progress: [{ label: 'Achievements', value: '13 of 78', ratio: .17 }], facts: [{ label: 'Played', value: '42 h 43 min' }], collections: ['Favorites'] },
    hero: id => ({ urls: [`hero-${id}.jpg`], soft: false }), cover: id => (id === 5 ? [] : [`cover-${id}.jpg`]),
    onTab: () => {}, onFocus: () => {}, onOpen: () => {}, onSort: () => {}, onOptions: () => {}, onBack: () => {}, ...extra,
});

describe('LibraryPageView', () => {
    it('draws the title, the facts and the tabs before the grid', () => {
        const out = tree(LibraryPageView(props()));
        expect(out[0].props.className).toContain('gg-library');
        expect(text(LibraryPageView(props()))).toContain('Library');
        for (const s of ['Achievements', '13 of 78', 'Played', '42 h 43 min', 'Favorites']) expect(text(LibraryPageView(props()))).toContain(s);
        const tabsAt = out.findIndex(e => e.type === Tabs), gridAt = out.findIndex(e => e.props.className === 'gg-library-grid');
        expect(tabsAt).toBeGreaterThan(-1);
        expect(gridAt).toBeGreaterThan(tabsAt);
        // The grid sits in its glow wrapper (libraryStyles .gg-library-gridclip).
        const clipAt = out.findIndex(e => e.props.className === 'gg-library-gridclip');
        expect(clipAt).toBeGreaterThan(tabsAt);
        expect(clipAt).toBeLessThan(gridAt);
    });
    it('leaves out the Progress group when nothing is known', () => {
        const out = text(LibraryPageView(props({ glance: { progress: [], facts: [], collections: [] } })));
        expect(out).not.toContain('Achievements');
        expect(tree(LibraryPageView(props({ glance: { progress: [], facts: [], collections: [] } }))).some(e => e.props.className === 'gg-library-progress')).toBe(false);
    });
    it('covers open the game page and sort on X', () => {
        const onOpen = vi.fn(), onSort = vi.fn();
        const cover = tree(LibraryPageView(props({ onOpen, onSort }))).find(e => e.props['data-gg-focus'] === 'library:3')!;
        expect(cover.props.className).toBe('gg-library-cover');
        expect(cover.props.onOKActionDescription).toBe('Game page');
        cover.props.onClick();
        expect(onOpen).toHaveBeenCalledWith(games[2]);
        cover.props.onSecondaryButton();
        expect(onSort).toHaveBeenCalled();
        expect(cover.props.onSecondaryActionDescription).toBe('Sort');
    });
    it('a cover without art shows the game\'s name', () => {
        const cover = tree(LibraryPageView(props())).find(e => e.props['data-gg-focus'] === 'library:5')!;
        expect(text(cover)).toContain('Game 5');
    });
    it('marks soft hero art', () => {
        const soft = tree(LibraryPageView(props({ hero: () => ({ urls: ['cap.jpg'], soft: true }) }))).some(e => String(e.props.className).includes('gg-library-hero-soft'));
        expect(soft).toBe(true);
    });
    it('the Collections tab shows collection tiles that open their tab', () => {
        const onTab = vi.fn();
        const out = tree(LibraryPageView(props({ tab: 'collections', games: [], settled: null, glance: null, onTab, collectionTiles: [{ key: 'col:abc', name: 'Horror', count: 20 }] })));
        const tile = out.find(e => e.props['data-gg-focus'] === 'library:col:abc')!;
        expect(text(tile)).toContain('Horror');
        expect(text(tile)).toContain('20 games');
        tile.props.onClick();
        expect(onTab).toHaveBeenCalledWith('col:abc');
    });
    it('mounts only rows near the focus', () => {
        expect(GRID.cols).toBe(13);
        expect(visibleRows(0, 530)).toEqual({ first: 0, last: 4 });
        expect(visibleRows(13 * 20, 530)).toEqual({ first: 17, last: 24 });
        expect(visibleRows(529, 530)).toEqual({ first: 37, last: 40 });
        expect(visibleRows(0, 0)).toEqual({ first: 0, last: -1 });
    });
});

describe('Metacritic on the Library glance (as ProtonDB)', () => {
    it('draws the band square before the score and a quiet /100 after it', async () => {
        const { ValueMark, ValueSuffix } = await import('../../src/home/ProtonMark');
        const out = tree(LibraryPageView(props({ glance: { progress: [], facts: [{ label: 'Metacritic', value: '86', suffix: '/100', tone: 'mc-good' }], collections: [] } })));
        const value = out.find(e => e.props.className === 'gg-pk-fact-value gg-library-tone' && e.props['data-tone'] === 'mc-good');
        expect(value).toBeDefined();
        const inside = tree(value!.props.children);
        expect(inside.some(e => e.type === ValueMark && e.props.tone === 'mc-good')).toBe(true);
        expect(inside.some(e => e.type === ValueSuffix && e.props.suffix === '/100' && e.props.prefix === 'gg-library')).toBe(true);
    });
});

// Michael, 2026-11-27, round 3: 10 bigger covers a row, lined up with the tabs on both sides; the footer may cut the second row.
describe('libraryGrid: 10 a row, edge to edge with the tabs', () => {
    it('is 158 × 238 units with a 16-unit gap on every screen (the units follow the width)', () => {
        for (const [w, h] of [[1500, 844], [1920, 1080], [1280, 800], [2560, 1080], [0, 0]]) {
            expect(libraryGrid(w, h)).toEqual({ cols: 10, coverW: 158, coverH: 238, gap: 16 });
        }
        const g = libraryGrid(1920, 1080);
        expect(g.cols * g.coverW + (g.cols - 1) * g.gap).toBeLessThanOrEqual(1728); // the tabs' width
    });
    it('mounts rows and lays covers out by the grid it is given', () => {
        expect(visibleRows(10 * 20, 530, 10)).toEqual({ first: 17, last: 24 });
        const grid = libraryGrid(1920, 1080);
        const games = Array.from({ length: 30 }, (_, i) => ({ appId: i + 1, name: `G${i}`, playedMin: 0, lastPlayed: 0, sizeBytes: 0, installed: false, shortcut: false }));
        const out = tree(LibraryPageView(props({ games, grid })));
        const rows = out.filter(e => e.props.className === 'gg-library-row');
        expect(rows[0].props.children).toHaveLength(10);
        const area = out.find(e => e.props.className === 'gg-library-grid');
        expect(area!.props.style).toEqual({ '--gg-cover-w': '158', '--gg-cover-h': '238', '--gg-cover-gap': '16' });
    });
});

describe('LibraryOptionsView: the game menu\'s look and pages (Michael, 2026-11-29)', () => {
    const view = (page: 'main' | 'stats', stats: string[], collections = true) => {
        const on = { native: vi.fn(), toggle: vi.fn(), collections: vi.fn(), page: vi.fn() };
        const el = LibraryOptionsView({ page, stats: stats as never, collections, onPage: on.page, onNative: on.native, onToggle: on.toggle, onCollections: on.collections });
        const all = tree(el);
        return { on, all, rows: all.filter(e => String(e.props.className ?? '').includes('gg-gm-row')) };
    };
    it('main: Steam\'s library, then Stats shown as a page row with its count, then the Collections check', () => {
        const { on, rows } = view('main', ['achievements', 'played']);
        expect(rows.map(r => text(r))).toEqual(["Steam's library", 'Stats shown|2 of 6', 'Collections']);
        rows[0].props.onSelected();
        expect(on.native).toHaveBeenCalled();
        rows[1].props.onClick();
        expect(on.page).toHaveBeenCalledWith('stats');
        rows[2].props.onClick();
        expect(on.collections).toHaveBeenCalledWith(false);
        expect(rows[1].props.bInteractableItem).toBe(true);
    });
    it('the Stats page: a header back to the menu, a check row per stat that stays open, dimmed once six are on', () => {
        const { on, all, rows } = view('stats', ['achievements', 'hltb', 'played', 'lastPlayed', 'disk', 'metacritic']);
        expect(all.some(e => e.props.className === 'gg-gm gg-gm-pagehead')).toBe(true);
        const played = rows.find(r => text(r).startsWith('Played'))!;
        expect(played.props.bInteractableItem).toBe(true);
        expect(tree(played).some(e => e.props.className === 'gg-gm-chk on')).toBe(true);
        played.props.onClick();
        expect(on.toggle).toHaveBeenCalledWith('played');
        expect(rows.find(r => text(r).startsWith('ProtonDB'))!.props.disabled).toBe(true);
    });
    it('B on the Stats page goes back to the menu instead of closing it', () => {
        const { on, all } = view('stats', ['played']);
        all.find(e => e.props.className === 'gg-gm-page')!.props.onCancel({ stopPropagation() {}, preventDefault() {} });
        expect(on.page).toHaveBeenCalledWith('main');
    });
});

describe('covers with square custom art (option A)', () => {
    const games = [{ appId: 7, name: 'Seven', playedMin: 0, lastPlayed: 0, sizeBytes: 0, installed: false, shortcut: true }];
    it('draws a whole square on a blurred copy of itself', () => {
        const out = tree(LibraryPageView(props({ games, coverArt: () => ({ urls: ['/c/7.png'], fit: 'whole' }) })));
        const imgs = out.filter(e => e.type === 'img');
        expect(imgs.map(e => [e.props.className, e.props.src])).toEqual([['gg-library-cover-blur', '/c/7.png'], ['gg-library-cover-whole', '/c/7.png']]);
    });
    it('reports the size of custom art still to be measured once it loads', () => {
        const onMeasured = vi.fn();
        const out = tree(LibraryPageView(props({ games, coverArt: () => ({ urls: ['/c/7.png', '/s/7.jpg'], fit: 'crop', measure: ['/c/7.png'] }), onMeasured })));
        const cover = out.find(e => e.type === CoverImg && e.props.lazy)!; // (the first CoverImg is the hero)
        cover.props.onLoaded('/c/7.png', { width: 1024, height: 1024 });
        expect(onMeasured).toHaveBeenCalledWith(7, '/c/7.png', { width: 1024, height: 1024 });
        cover.props.onLoaded('/s/7.jpg', { width: 600, height: 900 });
        expect(onMeasured).toHaveBeenCalledTimes(1);
    });
});

describe('the collections row keeps its height (Michael, PS5 2026-11-27)', () => {
    const glance = { progress: [], facts: [], collections: [] };
    it('is there, empty, for a game in no collection while collections are shown', () => {
        const out = tree(LibraryPageView(props({ glance, collectionsRow: true })));
        const row = out.find(e => e.props.className === 'gg-library-pills');
        expect(row).toBeDefined();
        expect(tree(row!.props.children)).toHaveLength(0);
    });
    it('is left out when collections are switched off', () => {
        expect(tree(LibraryPageView(props({ glance, collectionsRow: false }))).some(e => e.props.className === 'gg-library-pills')).toBe(false);
    });
});


describe('room for Steam\'s footer under the grid (Michael, 2026-11-29: covers cut into the footer on the handheld)', async () => {
    const { footerRoomPx } = await import('../../src/library/LibraryPage');
    const el = (top: number, height: number, parent: unknown = null) => ({ getBoundingClientRect: () => ({ top, height }), parentElement: parent });
    const win = (w: number, h: number, footer: unknown) => ({ innerWidth: w, innerHeight: h, document: { elementFromPoint: () => footer } });
    it('measures Steam\'s footer bar where it is drawn: on the Ally handheld it is 40 of 466, more than the scaled 33', () => {
        const screen = el(0, 466), bar = el(426, 40, screen), pill = el(431, 32, bar);
        expect(footerRoomPx(win(828, 466, pill) as never)).toBe(466 - 426 + 10);
    });
    it('never less than the scaled room that fits the TV and PS5', () => {
        expect(footerRoomPx(win(1500, 845, null) as never)).toBe(Math.round(76 * 1500 / 1920));
    });
});
