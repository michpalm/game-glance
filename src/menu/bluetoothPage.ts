import { stableOrder, type BluetoothDevice, type BluetoothSnapshot, type DeviceKind } from './steam/bluetooth';

/**
 * Quick settings › Bluetooth (mock-up "Bluetooth Page Mock-ups", Michael 2026-11-27): built the way Wi-Fi is, a list, a
 * page per device and a pairing page. Pure: what each page shows; the views draw it and Steam's calls do the work.
 */
export type BluetoothRow =
    | { kind: 'switch'; on: boolean }
    | { kind: 'note'; text: string }
    | { kind: 'heading'; text: 'Connected' | 'Paired' }
    | { kind: 'device'; device: BluetoothDevice; status: string }
    | { kind: 'pair-new' };

const status = (d: BluetoothDevice) => d.busy ? 'Working…' : d.pairing ? 'Pairing…' : d.connected ? 'Connected' : 'Not connected';

export function bluetoothRows(snapshot: BluetoothSnapshot): BluetoothRow[] {
    const rows: BluetoothRow[] = [{ kind: 'switch', on: snapshot.enabled }];
    if (!snapshot.enabled) return [...rows, { kind: 'note', text: 'Turn on Bluetooth to see your devices.' }];
    if (snapshot.connected.length) rows.push({ kind: 'heading', text: 'Connected' }, ...snapshot.connected.map(device => ({ kind: 'device' as const, device, status: status(device) })));
    if (snapshot.paired.length) rows.push({ kind: 'heading', text: 'Paired' }, ...snapshot.paired.map(device => ({ kind: 'device' as const, device, status: status(device) })));
    if (!snapshot.connected.length && !snapshot.paired.length) rows.push({ kind: 'note', text: 'No devices paired yet.' });
    return [...rows, { kind: 'pair-new' }];
}

export type DeviceAction = 'connect' | 'disconnect' | 'forget' | 'forget-confirm' | 'forget-cancel';
export interface DevicePage { device: BluetoothDevice | null; facts: [string, string][]; actions: DeviceAction[]; note?: string }
export const KIND_NAMES: Record<DeviceKind, string> = { controller: 'Controller', headphones: 'Headphones', speaker: 'Speaker', keyboard: 'Keyboard', phone: 'Phone', display: 'Display', other: 'Device' };

/** A device's own page: what it is, then Connect or Disconnect, and Forget (which asks once more: `confirming`). */
export function devicePage(snapshot: BluetoothSnapshot, id: number, confirming: boolean): DevicePage {
    const device = [...snapshot.connected, ...snapshot.paired].find(d => d.id === id) ?? null;
    if (!device) return { device: null, facts: [], actions: [], note: 'This device is no longer paired.' };
    const facts: [string, string][] = [['Status', status(device)], ['Type', KIND_NAMES[device.kind]]];
    if (device.battery !== null) facts.push(['Battery', `${device.battery}%`]);
    if (device.busy || device.pairing) return { device, facts, actions: [] };
    if (confirming) return { device, facts, actions: ['forget-confirm', 'forget-cancel'] };
    return { device, facts, actions: [device.connected ? 'disconnect' : 'connect', 'forget'] };
}

export type PairRow =
    | { kind: 'note'; text: string }
    | { kind: 'heading'; text: 'Nearby'; searching: boolean }
    | { kind: 'device'; device: BluetoothDevice; status: string; action: 'pair' | 'cancel' | null };

/** Pair a new device: what Steam finds nearby while this page searches, each with Pair, a pairing one with Cancel. */
export function pairRows(snapshot: BluetoothSnapshot): PairRow[] {
    if (!snapshot.enabled) return [{ kind: 'note', text: 'Turn on Bluetooth to pair a device.' }];
    const rows: PairRow[] = [{ kind: 'heading', text: 'Nearby', searching: snapshot.discovering }];
    if (!snapshot.nearby.length) return [...rows, { kind: 'note', text: 'Looking for devices. Put yours in pairing mode.' }];
    return [...rows, ...snapshot.nearby.map(device => ({ kind: 'device' as const, device, status: device.pairing ? 'Pairing…' : device.busy ? 'Working…' : '',
        action: device.pairing ? 'cancel' as const : device.busy ? null : 'pair' as const }))];
}

/** The snapshot with its nearby devices in first-seen order (`order`, from the last render), and the order to keep. */
export function withNearbyOrder(snapshot: BluetoothSnapshot, order: readonly number[]): { snapshot: BluetoothSnapshot; order: number[] } {
    const next = stableOrder(order, snapshot.nearby.map(d => d.id));
    const byId = new Map(snapshot.nearby.map(d => [d.id, d]));
    return { snapshot: { ...snapshot, nearby: next.map(id => byId.get(id)!).filter(Boolean) }, order: next };
}
