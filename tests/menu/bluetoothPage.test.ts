import { describe, expect, it } from 'vitest';
import { bluetoothRows, devicePage, pairRows } from '../../src/menu/bluetoothPage';
import type { BluetoothDevice, BluetoothSnapshot } from '../../src/menu/steam/bluetooth';

const d = (o: Partial<BluetoothDevice>): BluetoothDevice => ({ id: 1, name: 'DualSense', kind: 'controller', connected: false, paired: false, pairing: false, battery: null, busy: false, ...o });
const snap = (o: Partial<BluetoothSnapshot> = {}): BluetoothSnapshot => ({ available: true, enabled: true, discovering: false, connected: [], paired: [], nearby: [], ...o });

// Mock-up "Bluetooth Page Mock-ups" (Michael, 2026-11-27): a list like Wi-Fi's, a page per device, and a pairing page.
describe('bluetoothRows', () => {
    it('lists the switch, Connected, Paired, then Pair a new device', () => {
        const rows = bluetoothRows(snap({ connected: [d({ id: 1, connected: true, paired: true, battery: 80 })], paired: [d({ id: 2, name: 'WH-1000XM4', kind: 'headphones', paired: true })] }));
        expect(rows.map(r => r.kind === 'heading' ? r.text : r.kind === 'device' ? `${r.device.id}:${r.status}` : r.kind)).toEqual(['switch', 'Connected', '1:Connected', 'Paired', '2:Not connected', 'pair-new']);
    });
    it('says what is happening to a paired device', () => {
        const rows = bluetoothRows(snap({ paired: [d({ id: 2, paired: true, busy: true })] }));
        expect(rows.find(r => r.kind === 'device')).toMatchObject({ status: 'Working…' });
    });
    it('off: only the switch and a note; no devices yet: Pair a new device still offered', () => {
        expect(bluetoothRows(snap({ enabled: false })).map(r => r.kind)).toEqual(['switch', 'note']);
        expect(bluetoothRows(snap()).map(r => r.kind)).toEqual(['switch', 'note', 'pair-new']);
    });
});

describe('devicePage', () => {
    it('a connected device: what it is, then Disconnect and Forget', () => {
        const page = devicePage(snap({ connected: [d({ connected: true, paired: true, battery: 80 })] }), 1, false);
        expect(page.facts).toEqual([['Status', 'Connected'], ['Type', 'Controller'], ['Battery', '80%']]);
        expect(page.actions).toEqual(['disconnect', 'forget']);
    });
    it('a paired one: Connect and Forget; Forget asks once more first; busy: nothing to press', () => {
        const s = snap({ paired: [d({ paired: true })] });
        expect(devicePage(s, 1, false).actions).toEqual(['connect', 'forget']);
        expect(devicePage(s, 1, true).actions).toEqual(['forget-confirm', 'forget-cancel']);
        expect(devicePage(snap({ paired: [d({ paired: true, busy: true })] }), 1, false).actions).toEqual([]);
    });
    it('a device that is gone says so', () => {
        expect(devicePage(snap(), 7, false)).toEqual({ device: null, facts: [], actions: [], note: 'This device is no longer paired.' });
    });
});

describe('pairRows', () => {
    it('lists nearby devices with Pair, a pairing one with Cancel, and says while searching', () => {
        const rows = pairRows(snap({ discovering: true, nearby: [d({ id: 3, name: 'Pixel Buds Pro', kind: 'headphones' }), d({ id: 4, name: 'QC45', pairing: true })] }));
        expect(rows.map(r => r.kind === 'device' ? `${r.device.id}:${r.status}:${r.action}` : r.kind === 'heading' ? `${r.text}:${r.searching}` : r.kind)).toEqual(['Nearby:true', '3::pair', '4:Pairing…:cancel']);
    });
    it('with nothing found yet, tells you to put the device in pairing mode', () => {
        expect(pairRows(snap({ discovering: true }))).toEqual([{ kind: 'heading', text: 'Nearby', searching: true }, { kind: 'note', text: 'Looking for devices. Put yours in pairing mode.' }]);
        expect(pairRows(snap({ enabled: false }))).toEqual([{ kind: 'note', text: 'Turn on Bluetooth to pair a device.' }]);
    });
});

describe('nearby devices keep their places (PS5 2026-11-27)', () => {
    it('orders the nearby list by when each device first appeared, not by name', async () => {
        const { withNearbyOrder } = await import('../../src/menu/bluetoothPage');
        const s = snap({ nearby: [d({ id: 3, name: 'A' }), d({ id: 1, name: 'B' }), d({ id: 2, name: 'C' })] });
        const { snapshot, order } = withNearbyOrder(s, [2, 3]);
        expect(snapshot.nearby.map(x => x.id)).toEqual([2, 3, 1]);
        expect(order).toEqual([2, 3, 1]);
    });
});
