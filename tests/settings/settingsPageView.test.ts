import { type ReactElement, type ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
vi.mock('@decky/ui', () => ({ DialogButton: 'button', Focusable: 'div', Navigation: {}, ToggleField: 'toggle-field', SliderField: 'slider-field' }));
vi.mock('../../src/home/navSound', () => ({ playNavSound: vi.fn() }));
import { recentGame, SettingsPageView, type SettingsViewProps } from '../../src/settings/SettingsPage';
import { PageFrame } from '../../src/pageKit/PageKit';
import { glanceFor } from '../../src/settings/settingsGlance';
import { closedPreview } from '../../src/settings/settingsModel';

function tree(node: ReactNode): ReactElement<Record<string, any>>[] {
    if (Array.isArray(node)) return node.flatMap(tree);
    if (!node || typeof node !== 'object' || !('props' in node)) return [];
    const el = node as ReactElement<Record<string, any>>;
    if (typeof el.type === 'function' && !String(el.type.name).startsWith('Lu')) return [el, ...tree((el.type as (p: unknown) => ReactNode)(el.props))];
    return [el, ...tree(el.props.children)];
}
const text = (node: ReactNode) => tree(node).flatMap(e => [e.props.children].flat().filter(c => typeof c === 'string')).join('|');
const props = (extra: Partial<SettingsViewProps> = {}): SettingsViewProps => ({
    focus: 'bluetooth', glance: glanceFor({ bluetooth: [{ name: 'Headphones', connected: false, kind: 'audio' }] }, 'bluetooth'),
    onFocus: () => {}, onMove: () => {}, onOpen: () => {}, onBack: () => {}, onPanelBack: () => {}, backdrop: null, ...extra,
});
const root = (p: SettingsViewProps) => tree(SettingsPageView(p)).find(e => e.type === PageFrame)!;
const press = (p: SettingsViewProps, button: number) => root(p).props.onButtonDown({ detail: { button }, preventDefault() {}, stopPropagation() {} });

describe('SettingsPageView', () => {
    it("only the open group's entries are focusable; closed groups show their preview", () => {
        const out = tree(SettingsPageView(props()));
        expect(out.filter(e => e.props.className === 'gg-settings-entry').map(e => e.props['data-gg-focus'])).toEqual(
            ['settings:display', 'settings:sound', 'settings:bluetooth', 'settings:controllers', 'settings:keyboard', 'settings:power']);
        expect(out.filter(e => e.props.className === 'gg-settings-preview').map(e => text(e))).toEqual(
            ['Games', 'People', 'You', 'System'].map(closedPreview));
    });
    it('A opens the entry\'s Steam page; More opens the focused one', () => {
        const onOpen = vi.fn();
        const out = tree(SettingsPageView(props({ onOpen })));
        out.find(e => e.props['data-gg-focus'] === 'settings:sound')!.props.onClick();
        out.find(e => e.props['data-gg-focus'] === 'settings:more')!.props.onClick();
        expect(onOpen.mock.calls).toEqual([['sound'], ['bluetooth']]);
    });
    it('L1/R1 jump a group', () => {
        const onMove = vi.fn();
        press(props({ onMove }), 6);
        press(props({ onMove }), 5);
        expect(onMove.mock.calls).toEqual([['ingame'], ['system']]);
    });
    it('Down on a group\'s last entry opens the next; Up on the very first does nothing', () => {
        const onMove = vi.fn();
        const entries = (p: SettingsViewProps) => tree(SettingsPageView(p)).find(e => e.props.className === 'gg-settings-entries')!;
        const pressEntries = (p: SettingsViewProps, button: number) => entries(p).props.onButtonDown({ detail: { button }, preventDefault() {}, stopPropagation() {} });
        pressEntries(props({ focus: 'power', onMove }), 10);
        pressEntries(props({ focus: 'display', onMove }), 9);
        pressEntries(props({ focus: 'sound', onMove }), 10);
        expect(onMove.mock.calls).toEqual([['ingame']]);
    });
    it('Up/Down on More stay in the panel (final review)', () => {
        const onMove = vi.fn();
        press(props({ focus: 'power', onMove }), 10);
        press(props({ focus: 'display', onMove }), 9);
        expect(onMove).not.toHaveBeenCalled();
    });
    it('B in the panel goes back to the list (spec §3)', () => {
        const onPanelBack = vi.fn();
        const panel = tree(SettingsPageView(props({ onPanelBack }))).find(e => e.props.className === 'gg-settings-panel')!;
        panel.props.onCancelButton({ preventDefault() {}, stopPropagation() {} });
        expect(onPanelBack).toHaveBeenCalled();
        expect(panel.props.onCancelActionDescription).toBe('Back');
    });
    it('the panel shows its glance, the menu line and More', () => {
        const t = text(SettingsPageView(props()));
        for (const s of ['Bluetooth', 'Paired devices', 'Headphones', 'Not connected', 'Already in the menu: Bluetooth on and off', "More in Steam's settings"]) expect(t).toContain(s);
    });
    it("the background is the last played game's hero, blurred, as the other pages (PS5 check)", () => {
        const page = (backdrop: string | null) => root(props({ backdrop }));
        const art = tree(page('hero-1.jpg').props.backdrop).find(e => e.props.className === 'gg-pk-backdrop')!;
        expect(art.props.style.backgroundImage).toBe('url("hero-1.jpg")');
        expect(tree(page(null).props.backdrop).some(e => e.props.className === 'gg-pk-backdrop')).toBe(false);
    });
    it('the last played game, shortcuts included, never one not played', () => {
        const g = (appId: number, lastPlayed: number) => ({ appId, lastPlayed });
        expect(recentGame([g(1, 10), g(2, 30), g(3, 20)])).toBe(2);
        expect(recentGame([g(1, 0)])).toBeNull();
        expect(recentGame([])).toBeNull();
    });
});

describe('changing settings in the panel (A1, 2026-11-28)', () => {
    const edits = [
        { kind: 'heading' as const, text: 'Picture' },
        { kind: 'toggle' as const, key: 'gamescope_hdr_enabled', label: 'HDR', sub: 'For games that support it', value: true },
        { kind: 'choice' as const, key: 'controller_power_off_timeout', label: 'Controllers turn off after', value: 15, options: [{ value: 9999, label: 'Never' }, { value: 5, label: '5 min' }, { value: 15, label: '15 min' }, { value: 30, label: '30 min' }], index: 2 },
    ];
    it('draws a switch per toggle and a ‹ value › picker per choice, under their headings', () => {
        const out = tree(SettingsPageView(props({ focus: 'display', glance: glanceFor({}, 'display'), edits, onEdit: () => {} })));
        expect(out.some(e => e.props.className === 'gg-settings-subhead' && text(e) === 'Picture')).toBe(true);
        const sw = out.find(e => e.type === 'toggle-field')!;
        expect([sw.props.checked, sw.props.description]).toEqual([true, 'For games that support it']);
        const pick = out.find(e => e.props['data-gg-focus'] === 'settings-edit:controller_power_off_timeout')!;
        expect(text(pick)).toContain('15 min');
    });
    it('a switch flips, Left and Right step the picker (stopping at the ends), A steps it on and wraps', () => {
        const onEdit = vi.fn();
        const out = tree(SettingsPageView(props({ focus: 'display', glance: glanceFor({}, 'display'), edits, onEdit })));
        out.find(e => e.type === 'toggle-field')!.props.onChange(false);
        expect(onEdit).toHaveBeenLastCalledWith('gamescope_hdr_enabled', false);
        const pick = out.find(e => e.props['data-gg-focus'] === 'settings-edit:controller_power_off_timeout')!;
        const pad = (button: number) => pick.props.onButtonDown({ detail: { button }, preventDefault() {}, stopPropagation() {} });
        pad(12); expect(onEdit).toHaveBeenLastCalledWith('controller_power_off_timeout', 30);
        pad(11); expect(onEdit).toHaveBeenLastCalledWith('controller_power_off_timeout', 5);
        pick.props.onClick(); expect(onEdit).toHaveBeenLastCalledWith('controller_power_off_timeout', 30);
        const last = tree(SettingsPageView(props({ focus: 'display', glance: glanceFor({}, 'display'), edits: [{ ...edits[2], value: 30, index: 3 }], onEdit })))
            .find(e => e.props['data-gg-focus'] === 'settings-edit:controller_power_off_timeout')!;
        onEdit.mockClear();
        last.props.onButtonDown({ detail: { button: 12 }, preventDefault() {}, stopPropagation() {} });
        expect(onEdit).not.toHaveBeenCalled();
        last.props.onClick(); expect(onEdit).toHaveBeenLastCalledWith('controller_power_off_timeout', 9999);
    });
});

describe('the refresh-rate slider (Michael, 2026-11-28: a slider, like Steam\'s)', () => {
    const slider = { kind: 'slider' as const, key: 'gamescope_display_refresh_rate', label: 'Refresh rate', value: 120,
        options: [48, 60, 90, 120].map(v => ({ value: v, label: `${v} Hz` })), index: 3 };
    it('draws Steam\'s slider over the choices, the value as words beside it', async () => {
        const { SliderControl } = await import('../../src/settings/SettingsPage');
        const nodes = tree(SliderControl({ row: slider, onEdit: () => {} }));
        const field = nodes.find(e => e.type === 'slider-field')!;
        expect([field.props.min, field.props.max, field.props.step, field.props.value]).toEqual([0, 3, 1, 3]);
        expect(text(field.props.label)).toContain('120 Hz'); // in the slider's own label line
    });
});


describe('an inverted switch (Notifications: Steam stores "disable")', () => {
    it('turning it on writes false to Steam', () => {
        const onEdit = vi.fn();
        const edits = [{ kind: 'toggle' as const, key: 'disable_all_toasts', label: 'Show notifications', value: false, invert: true as const }];
        tree(SettingsPageView(props({ focus: 'display', glance: glanceFor({}, 'display'), edits, onEdit }))).find(e => e.type === 'toggle-field')!.props.onChange(true);
        expect(onEdit).toHaveBeenLastCalledWith('disable_all_toasts', false);
    });
});

describe('getting into the panel (Michael, 2026-11-29: "I can\'t access and change it")', () => {
    const edits = [{ kind: 'toggle' as const, key: 'enable_ui_sounds', label: 'UI sounds', value: true }];
    const entry = (p: SettingsViewProps, key: string) => tree(SettingsPageView(p)).find(e => e.props['data-gg-focus'] === `settings:${key}`)!;
    it('A on an entry with settings goes into its panel; without settings it opens Steam\'s page as before', () => {
        const onEnter = vi.fn(), onOpen = vi.fn();
        entry(props({ focus: 'sound', glance: glanceFor({}, 'sound'), edits, onEdit: () => {}, onEnter, onOpen }), 'sound').props.onClick();
        expect(onEnter).toHaveBeenCalled();
        expect(onOpen).not.toHaveBeenCalled();
        entry(props({ focus: 'keyboard', glance: glanceFor({}, 'keyboard'), edits: [], onEnter, onOpen }), 'keyboard').props.onClick();
        expect(onOpen).toHaveBeenCalledWith('keyboard');
    });
    it('Right on the list goes into the panel too', () => {
        const onEnter = vi.fn();
        const p = props({ focus: 'sound', glance: glanceFor({}, 'sound'), edits, onEdit: () => {}, onEnter });
        const list = tree(SettingsPageView(p)).find(e => e.props.className === 'gg-settings-entries')!;
        const evt = { detail: { button: 12 }, preventDefault: vi.fn(), stopPropagation: vi.fn() };
        list.props.onButtonDown(evt);
        expect(onEnter).toHaveBeenCalled();
        expect(evt.preventDefault).toHaveBeenCalled();
    });
    it('the panel scrolls with focus (long panels were cut off)', async () => {
        const { settingsStyles } = await import('../../src/settings/settingsStyles');
        expect(settingsStyles).toMatch(/\.gg-settings-panel\{[^}]*overflow-y:auto/);
    });
});

describe('the panel follows focus with room to spare (2026-11-29)', () => {
    it('installs the page kit\'s panel scroll and holds Up on the first row', () => {
        const panel = tree(SettingsPageView(props())).find(e => e.props.className === 'gg-settings-panel')!;
        expect(typeof panel.props.ref).toBe('function');
        expect(panel.props.onMoveUp()).toBe(false); // no panel mounted: nothing to hold
    });
});
