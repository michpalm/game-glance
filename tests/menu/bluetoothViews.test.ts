import { type ReactElement, type ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
vi.mock('@decky/ui', () => ({ DialogButton: 'button', Focusable: 'div', ToggleField: 'toggle-field', NavEntryPositionPreferences: {} }));
import { BluetoothDeviceView, BluetoothListView, BluetoothPairView } from '../../src/menu/components/BluetoothPages';
import { MenuAction } from '../../src/menu/components/MenuAction';
import { Crumb } from '../../src/menu/components/SettingRows';
import { bluetoothRows, devicePage, pairRows } from '../../src/menu/bluetoothPage';
import type { BluetoothDevice, BluetoothSnapshot } from '../../src/menu/steam/bluetooth';

function tree(node: ReactNode): ReactElement<Record<string, any>>[] {
    if (Array.isArray(node)) return node.flatMap(tree);
    if (!node || typeof node !== 'object' || !('props' in node)) return [];
    const element = node as ReactElement<Record<string, any>>;
    return [element, ...tree(element.props.children)];
}
const text = (n: ReactNode): string => tree(n).flatMap(e => [e.props.children].flat().filter(c => typeof c === 'string' || typeof c === 'number')).join('|');
const d = (o: Partial<BluetoothDevice>): BluetoothDevice => ({ id: 1, name: 'DualSense', kind: 'controller', connected: false, paired: false, pairing: false, battery: null, busy: false, ...o });
const snap = (o: Partial<BluetoothSnapshot> = {}): BluetoothSnapshot => ({ available: true, enabled: true, discovering: false, connected: [], paired: [], nearby: [], ...o });

describe('Bluetooth views', () => {
    it('the list: crumb, switch, a step per device (battery shown), then Pair a new device', () => {
        const onActivate = vi.fn(), onPairNew = vi.fn();
        const nodes = tree(BluetoothListView({ rows: bluetoothRows(snap({ connected: [d({ connected: true, paired: true, battery: 80 })], paired: [d({ id: 2, name: 'Buds', kind: 'headphones', paired: true })] })), onToggle: vi.fn(), onActivate, onPairNew }));
        expect(nodes.find(n => n.type === Crumb)!.props).toMatchObject({ parent: 'Quick settings', title: 'Bluetooth' });
        const actions = nodes.filter(n => n.type === MenuAction);
        expect(actions.map(n => n.props.id)).toEqual(['bluetooth:1', 'bluetooth:2', 'bluetooth:pair-new']);
        expect(text(actions[0])).toContain('80%');
        actions[1].props.onAction(); actions[2].props.onAction();
        expect(onActivate).toHaveBeenCalledWith(2);
        expect(onPairNew).toHaveBeenCalled();
        expect(nodes.some(n => n.props['data-gg-focus'] === 'bluetooth:switch')).toBe(true);
    });
    it('a device page: its facts, then its actions; Forget asks once more', () => {
        const onAction = vi.fn();
        const page = devicePage(snap({ paired: [d({ paired: true })] }), 1, true);
        const nodes = tree(BluetoothDeviceView({ name: 'DualSense', page, busy: false, onAction }));
        expect(nodes.find(n => n.type === Crumb)!.props).toMatchObject({ parent: 'Bluetooth', title: 'DualSense' });
        const actions = nodes.filter(n => n.type === MenuAction);
        expect(actions.map(n => text(n))).toEqual(['Forget DualSense', 'Keep it']);
        actions[0].props.onAction();
        expect(onAction).toHaveBeenCalledWith('forget-confirm');
    });
    it('pairing: nearby devices with Pair or Cancel, searching shown in the heading', () => {
        const onPair = vi.fn(), onCancel = vi.fn();
        const nodes = tree(BluetoothPairView({ rows: pairRows(snap({ discovering: true, nearby: [d({ id: 3, name: 'Buds' }), d({ id: 4, name: 'QC45', pairing: true })] })), onPair, onCancel }));
        expect(text(nodes)).toContain('Searching…');
        const actions = nodes.filter(n => n.type === MenuAction);
        actions[0].props.onAction(); actions[1].props.onAction();
        expect(onPair).toHaveBeenCalledWith(3);
        expect(onCancel).toHaveBeenCalledWith(4);
    });
});

describe('the Quick settings Bluetooth row', () => {
    it('is a step into the page with what is connected, like Wi-Fi', async () => {
        const { BluetoothRowView } = await import('../../src/menu/components/QuickSettingsPanel');
        const open = vi.fn();
        const nodes = tree(BluetoothRowView({ summary: 'DualSense', openBluetooth: open }));
        const action = nodes.find(n => n.type === MenuAction)!;
        expect(action.props.id).toBe('quick:bluetooth');
        expect(text(action)).toContain('DualSense');
        action.props.onAction();
        expect(open).toHaveBeenCalled();
    });
});
