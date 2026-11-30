import { type ReactElement, type ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
vi.mock('@decky/ui', () => ({ Focusable: 'div', DialogButton: 'button', NavEntryPositionPreferences: {} }));
vi.mock('../../src/home/steamFocus', () => ({ takeSteamFocus: vi.fn() }));
import wow from '../fixtures/controller-wow-ally.json';
import { ControllerPageView, type ControllerPageViewProps } from '../../src/menu/components/ControllerPage';
import { layoutSummary, type ControllerConfig } from '../../src/controller/layoutModel';

function tree(node: ReactNode): ReactElement<Record<string, any>>[] {
    if (Array.isArray(node)) return node.flatMap(tree);
    if (!node || typeof node !== 'object' || !('props' in node)) return [];
    const element = node as ReactElement<Record<string, any>>;
    if (typeof element.type === 'function' && !/^(MenuAction|Crumb)$/.test(element.type.name)) return [element, ...tree((element.type as (p: unknown) => ReactNode)(element.props))];
    return [element, ...tree(element.props.children), ...tree(element.props.aside)];
}
const texts = (node: ReactNode) => tree(node).flatMap(e => [e.props.children, e.props.title, e.props.parent].flat()).filter(c => typeof c === 'string');
const byId = (node: ReactNode, id: string) => tree(node).find(e => e.props.id === id);
const summary = layoutSummary(wow as unknown as ControllerConfig)!;
const props = (extra: Partial<ControllerPageViewProps> = {}): ControllerPageViewProps =>
    ({ game: 'World of Warcraft: Forever', summary, open: null, onOpen: () => {}, onClose: () => {}, onChoose: () => {}, editInSteam: () => {}, ...extra });

describe('ControllerPageView: Steam\'s View Layout in the menu (6A)', () => {
    it('heads the page with the game and Controller, and draws every label and section', () => {
        const all = texts(ControllerPageView(props()));
        for (const t of ['World of Warcraft: Forever', 'Controller', 'Gamepad', 'Left Bumper', 'Right Trigger', 'A Button', 'X Button', 'Start',
            'Directional Pad', 'Left Joystick', 'Gyro', 'Right Joystick', 'Face Buttons', 'DPad Up', 'Left Stick Click']) expect(all, t).toContain(t);
        for (const id of ['L1', 'L2', 'L4', 'L5', 'Select', 'R1', 'R2', 'R4', 'R5', 'Start']) expect(byId(ControllerPageView(props()), `controller:${id}`), id).toBeDefined();
    });
    it('A on a label opens its choices', () => {
        const onOpen = vi.fn();
        byId(ControllerPageView(props({ onOpen })), 'controller:R5')!.props.onAction();
        expect(onOpen).toHaveBeenCalledWith('R5');
    });
});

describe('the choices beside the drawing (6B)', () => {
    it('shows the input, what it does now, and Steam\'s kinds; a key sets it', () => {
        const onChoose = vi.fn();
        const out = ControllerPageView(props({ open: 'R5', tab: 'key', onChoose }));
        const all = texts(out);
        for (const t of ['R5', 'X Button', 'Gamepad', 'Keyboard', 'Mouse', 'Edit in Steam']) expect(all, t).toContain(t);
        byId(out, 'controller:key:59')!.props.onAction();
        expect(onChoose).toHaveBeenCalledWith({ kind: 'key', code: 59 });
    });
    it('with a button open, only its choices, across the whole panel: no drawing, no labels (Michael, 2026-11-29)', () => {
        const out = ControllerPageView(props({ open: 'R5' }));
        expect(byId(out, 'controller:L1')).toBeUndefined();
        expect(tree(out).some(e => e.props.className === 'gg-ctl-pad' || e.props.className === 'gg-ctl-view')).toBe(false);
        expect(tree(out).find(e => e.props.className === 'gg-ctl-side')!.props.onButtonDown).toBeUndefined();
    });
    it('the D-pad and face buttons under the drawing open too', () => {
        const onOpen = vi.fn();
        byId(ControllerPageView(props({ onOpen })), 'controller:A')!.props.onAction();
        expect(onOpen).toHaveBeenCalledWith('A');
    });
    it('the gamepad tab lists Steam\'s buttons; B closes the choices', () => {
        const onChoose = vi.fn(), onClose = vi.fn();
        const out = ControllerPageView(props({ open: 'L5', tab: 'gamepad', onChoose, onClose }));
        byId(out, 'controller:gamepad:4')!.props.onAction();
        expect(onChoose).toHaveBeenCalledWith({ kind: 'gamepad', code: 4 });
        tree(out).find(e => e.props.className === 'gg-ctl-side')!.props.onCancel({ stopPropagation() {}, preventDefault() {} });
        expect(onClose).toHaveBeenCalled();
    });
    it('Edit in Steam hands over to Steam\'s own editor', () => {
        const editInSteam = vi.fn();
        byId(ControllerPageView(props({ open: 'R5', editInSteam })), 'controller:steam')!.props.onAction();
        expect(editInSteam).toHaveBeenCalled();
    });
});

describe('without a layout', () => {
    it('says so and still offers Steam\'s page', () => {
        const all = texts(ControllerPageView(props({ summary: null, loading: true })));
        expect(all).toContain('Loading the layout…');
        expect(byId(ControllerPageView(props({ summary: null })), 'controller:steam')).toBeDefined();
    });
});
