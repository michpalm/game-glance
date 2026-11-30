import { describe, expect, it, vi } from 'vitest';
import { bluetoothSummary, createBluetoothBindings, deviceKind } from '../../src/menu/steam/bluetooth';

// Steam's BluetoothManager service as its own Bluetooth page uses it (read in sp.js on the PS5, 2026-11-27): GetState,
// SetDiscovering, Pair, CancelPair, Connect, Disconnect, Forget, RegisterForNotifyStateChanged. Responses are messages
// with BSuccess() and Body().toObject().
const msg = (ok: boolean, body: object = {}) => ({ BSuccess: () => ok, Body: () => ({ toObject: () => body }) });
const device = (o: object) => ({ id: 1, adapter_id: 1, etype: 10, mac: 'AA:BB:CC:DD:EE:FF', name: 'DualSense', is_connected: false, is_paired: false, is_pairing: false, battery_percent: 0, operation_in_progress: false, ...o });
function service(state: object) {
    let notify: (() => unknown) | null = null;
    const s = {
        current: state,
        GetState: vi.fn(async () => msg(true, s.current)),
        SetDiscovering: vi.fn(async () => msg(true)),
        Pair: vi.fn(async () => msg(true)), CancelPair: vi.fn(async () => msg(true)), Connect: vi.fn(async () => msg(true)),
        Disconnect: vi.fn(async () => msg(false)), Forget: vi.fn(async () => msg(true)),
        RegisterForNotifyStateChanged: vi.fn((cb: () => unknown) => { notify = cb; return { unregister: vi.fn() }; }),
        fire: () => notify?.(),
    };
    return s;
}
const flush = () => new Promise(r => setTimeout(r, 0));
/** Past the bindings' notice coalescing (COALESCE_MS 500). */
const settle = () => new Promise(r => setTimeout(r, 600));

describe('Bluetooth bindings', () => {
    it('reads Steam\'s state into connected, paired and nearby devices, never the address', async () => {
        const s = service({ is_service_available: true, is_enabled: true, is_discovering: false, devices: [
            device({ id: 1, name: 'DualSense', is_connected: true, is_paired: true, battery_percent: 80 }),
            device({ id: 2, etype: 5, name: 'WH-1000XM4', is_paired: true }),
            device({ id: 3, etype: 11, name: 'Keychron K2' }),
            device({ id: 4, etype: 0, name: '' }),
        ] });
        const b = createBluetoothBindings(s, () => undefined);
        const stop = b.subscribe(() => {});
        await flush();
        const snap = b.read();
        expect(snap.available && snap.enabled && !snap.discovering).toBe(true);
        expect(snap.connected).toEqual([{ id: 1, name: 'DualSense', kind: 'controller', connected: true, paired: true, pairing: false, battery: 80, busy: false }]);
        expect(snap.paired.map(d => [d.id, d.kind])).toEqual([[2, 'headphones']]);
        expect(snap.nearby.map(d => [d.id, d.kind])).toEqual([[3, 'keyboard']]); // a nameless device is not listed
        expect(JSON.stringify(snap)).not.toContain('AA:BB');
        stop();
    });
    it('follows Steam\'s change notices and stops listening when the last page leaves', async () => {
        const s = service({ is_service_available: true, is_enabled: true, devices: [] });
        const b = createBluetoothBindings(s, () => undefined);
        const listener = vi.fn();
        const stop = b.subscribe(listener);
        await flush();
        s.current = { is_service_available: true, is_enabled: true, devices: [device({ id: 9, name: 'Pad', is_paired: true })] };
        s.fire(); await settle();
        expect(b.read().paired.map(d => d.id)).toEqual([9]);
        expect(listener).toHaveBeenCalled();
        const registration = s.RegisterForNotifyStateChanged.mock.results[0].value;
        stop();
        expect(registration.unregister).toHaveBeenCalled();
    });
    it('runs Steam\'s own calls with the device id, true only when Steam says it worked', async () => {
        const s = service({ is_service_available: true, is_enabled: true, devices: [] });
        const b = createBluetoothBindings(s, () => undefined);
        expect(await b.pair(3)).toBe(true);
        expect(s.Pair).toHaveBeenCalledWith({ device: 3 });
        expect(await b.disconnect(1)).toBe(false);
        expect(await b.forget(2)).toBe(true);
        expect(s.Forget).toHaveBeenCalledWith({ device: 2 });
        b.discover(true); b.discover(true); b.discover(false);
        expect(s.SetDiscovering.mock.calls).toEqual([[{ enabled: true }], [{ enabled: false }]]);
    });
    it('switches Bluetooth through Steam\'s own setting (system_bluetooth_enabled)', () => {
        const setter = vi.fn();
        const b = createBluetoothBindings(service({}), () => [true, setter]);
        b.setEnabled(false);
        expect(setter).toHaveBeenCalledWith(false);
    });
    it('is unavailable when Steam\'s service is missing or fails, and never throws', async () => {
        const none = createBluetoothBindings(undefined, () => undefined);
        expect(none.read().available).toBe(false);
        expect(await none.connect(1)).toBe(false);
        const broken = { GetState: () => { throw new Error('x'); }, RegisterForNotifyStateChanged: () => { throw new Error('y'); } };
        const b = createBluetoothBindings(broken, () => undefined);
        b.subscribe(() => {})(); await flush();
        expect(b.read().available).toBe(false);
    });
});

describe('device kinds and the Quick settings line', () => {
    it('maps Steam\'s device types (sp.js module 66879) to icons', () => {
        expect([4, 5, 6, 7, 9, 10, 11, 2, 0].map(t => deviceKind(t, 'x'))).toEqual(['headphones', 'headphones', 'speaker', 'speaker', 'controller', 'controller', 'keyboard', 'phone', 'other']);
        expect(deviceKind(0, 'SteamController')).toBe('controller');
    });
    it('says what is connected', () => {
        const base = { available: true, enabled: true, discovering: false, connected: [], paired: [], nearby: [] };
        expect(bluetoothSummary({ ...base, available: false })).toBe('');
        expect(bluetoothSummary({ ...base, enabled: false })).toBe('Off');
        expect(bluetoothSummary(base)).toBe('Not connected');
        const d = { id: 1, name: 'DualSense', kind: 'controller' as const, connected: true, paired: true, pairing: false, battery: null, busy: false };
        expect(bluetoothSummary({ ...base, connected: [d] })).toBe('DualSense');
        expect(bluetoothSummary({ ...base, connected: [d, { ...d, id: 2 }] })).toBe('2 devices');
    });
});

describe('finding Steam\'s Bluetooth service', () => {
    it('is the module with Bluetooth\'s own calls, nothing else', async () => {
        const { isBluetoothService } = await import('../../src/menu/steam/bluetooth');
        const f = () => undefined;
        expect(isBluetoothService({ GetState: f, SetDiscovering: f, Pair: f, Forget: f, Connect: f, Disconnect: f, CancelPair: f, RegisterForNotifyStateChanged: f })).toBe(true);
        expect(isBluetoothService({ GetState: f, RegisterForNotifyStateChanged: f })).toBe(false); // e.g. game recording's service
        expect(isBluetoothService(null)).toBe(false);
        expect(isBluetoothService({ get GetState(): never { throw new Error('x'); } })).toBe(false);
    });
});

// PS5 2026-11-27 (Michael: "Unnamed device", a new controller missing from Pair): GetState lists only ids, types and
// state, plus should_hide_hint; the name, pairing and battery come per device from GetDeviceDetails, as Steam's list reads them.
describe('names and nearby devices from Steam\'s per-device details', () => {
    const summary = (o: object) => ({ id: 1, etype: 10, should_hide_hint: false, is_connected: false, is_paired: false, strength_raw: 0, ...o });
    function steam(devices: object[], details: Record<number, object>) {
        let notify: (() => unknown) | null = null;
        return {
            details,
            GetState: vi.fn(async () => msg(true, { is_service_available: true, is_enabled: true, is_discovering: true, devices })),
            GetDeviceDetails: vi.fn(async ({ id }: { id: number }) => msg(true, { device: { mac: 'AA:BB', ...details[id] } })),
            SetDiscovering: vi.fn(async () => msg(true)), Pair: vi.fn(async () => msg(true)), CancelPair: vi.fn(async () => msg(true)),
            Connect: vi.fn(async () => msg(true)), Disconnect: vi.fn(async () => msg(true)), Forget: vi.fn(async () => msg(true)),
            RegisterForNotifyStateChanged: vi.fn((cb: () => unknown) => { notify = cb; return { unregister: vi.fn() }; }),
            fire: () => notify?.(),
        };
    }
    it('names each shown device from its details, and lists a new controller Steam shows as nearby', async () => {
        const s = steam([summary({ id: 1, is_connected: true, is_paired: true }), summary({ id: 2 }), summary({ id: 3, etype: 1, should_hide_hint: true })],
            { 1: { name: 'DualSense Wireless Controller', battery_percent: 70 }, 2: { name: 'DualSense Wireless Controller', is_pairing: false }, 3: { name: 'Hidden thing' } });
        const b = createBluetoothBindings(s, () => undefined);
        const stop = b.subscribe(() => {});
        await flush(); await flush();
        const snap = b.read();
        expect(snap.connected.map(d => [d.name, d.battery])).toEqual([['DualSense Wireless Controller', 70]]);
        expect(snap.nearby.map(d => d.id)).toEqual([2]); // the hidden one stays hidden, as on Steam's page
        expect(s.GetDeviceDetails.mock.calls.map(c => c[0].id).sort()).toEqual([1, 2]); // details only for shown devices
        expect(JSON.stringify(snap)).not.toContain('AA:BB');
        stop();
    });
    it('reads the details again once they are a few seconds old (a pairing started on Steam\'s page)', async () => {
        const s = steam([summary({ id: 2 })], { 2: { name: 'Pad', is_pairing: false } });
        let now = 0;
        const b = createBluetoothBindings(s, () => undefined, globalThis, () => now);
        const stop = b.subscribe(() => {});
        await flush(); await flush();
        s.details[2] = { name: 'Pad', is_pairing: true };
        now = 5000;
        s.fire(); await settle();
        expect(b.read().nearby[0].pairing).toBe(true);
        stop();
    });
});


// PS5 2026-11-27 (Michael: moving through Pair a new device lagged, the first Down jumped to the bottom): while searching
// Steam sent ~10 change notices in 8 s and each re-read every device. Notices now share one read, and names are kept.
describe('keeping up with Steam while it searches', () => {
    function steam() {
        let notify: (() => unknown) | null = null;
        const devices = [{ id: 1, etype: 10, should_hide_hint: false, is_connected: false, is_paired: false }, { id: 2, etype: 10, should_hide_hint: false, is_connected: false, is_paired: false }];
        return {
            GetState: vi.fn(async () => msg(true, { is_service_available: true, is_enabled: true, is_discovering: true, devices })),
            GetDeviceDetails: vi.fn(async ({ id }: { id: number }) => msg(true, { device: { name: `Pad ${id}` } })),
            SetDiscovering: vi.fn(async () => msg(true)), Pair: vi.fn(async () => msg(true)), CancelPair: vi.fn(async () => msg(true)),
            Connect: vi.fn(async () => msg(true)), Disconnect: vi.fn(async () => msg(true)), Forget: vi.fn(async () => msg(true)),
            RegisterForNotifyStateChanged: vi.fn((cb: () => unknown) => { notify = cb; return { unregister: vi.fn() }; }),
            fire: () => notify?.(),
        };
    }
    it('a burst of notices is one read, and a device\'s details are kept for a few seconds', async () => {
        vi.useFakeTimers();
        try {
            const s = steam();
            let now = 1000;
            const b = createBluetoothBindings(s, () => undefined, globalThis, () => now);
            const stop = b.subscribe(() => {});
            await vi.advanceTimersByTimeAsync(0);
            expect(s.GetState).toHaveBeenCalledTimes(1);
            for (let i = 0; i < 6; i++) s.fire();
            await vi.advanceTimersByTimeAsync(1000); now += 1000;
            expect(s.GetState).toHaveBeenCalledTimes(2);
            expect(s.GetDeviceDetails).toHaveBeenCalledTimes(2); // still fresh: not asked again
            now += 5000; s.fire();
            await vi.advanceTimersByTimeAsync(1000);
            expect(s.GetDeviceDetails).toHaveBeenCalledTimes(4);
            stop();
        } finally { vi.useRealTimers(); }
    });
});

describe('stableOrder', () => {
    it('keeps devices where they first appeared, new ones at the end, gone ones dropped', async () => {
        const { stableOrder } = await import('../../src/menu/steam/bluetooth');
        expect(stableOrder([], [3, 1, 2])).toEqual([3, 1, 2]);
        expect(stableOrder([3, 1, 2], [1, 4, 2, 3])).toEqual([3, 1, 2, 4]);
        expect(stableOrder([3, 1, 2], [2, 3])).toEqual([3, 2]);
    });
});

describe('after an action of ours', () => {
    it('reads that device\'s details at once, not after they age', async () => {
        const details: Record<number, object> = { 2: { name: 'Pad', is_pairing: false } };
        const s = {
            GetState: vi.fn(async () => msg(true, { is_service_available: true, is_enabled: true, devices: [{ id: 2, etype: 10, should_hide_hint: false, is_paired: false, is_connected: false }] })),
            GetDeviceDetails: vi.fn(async ({ id }: { id: number }) => msg(true, { device: details[id] })),
            Pair: vi.fn(async () => { details[2] = { name: 'Pad', is_pairing: true }; return msg(true); }),
            RegisterForNotifyStateChanged: vi.fn(() => ({ unregister: vi.fn() })),
        };
        const b = createBluetoothBindings(s, () => undefined, globalThis, () => 0);
        const stop = b.subscribe(() => {});
        await flush(); await flush();
        await b.pair(2); await flush(); await flush();
        expect(b.read().nearby[0].pairing).toBe(true);
        stop();
    });
});

