import type { Stop } from '../model';

/**
 * Steam's own Bluetooth service as a plain snapshot and its commands (Michael's Bluetooth page, mock-up 2026-11-27).
 * Read from Steam's code on the PS5 (sp.js, its BluetoothManager service and Quick Access Bluetooth tab): the same calls
 * Steam's own page makes. Device addresses are never copied out of Steam's state.
 */
export type DeviceKind = 'controller' | 'headphones' | 'speaker' | 'keyboard' | 'phone' | 'display' | 'other';
export interface BluetoothDevice { id: number; name: string; kind: DeviceKind; connected: boolean; paired: boolean; pairing: boolean; battery: number | null; busy: boolean }
export interface BluetoothSnapshot { available: boolean; enabled: boolean; discovering: boolean; connected: BluetoothDevice[]; paired: BluetoothDevice[]; nearby: BluetoothDevice[] }
export interface BluetoothBindings {
    read(): BluetoothSnapshot; subscribe(listener: Stop): Stop;
    setEnabled(value: boolean): void; discover(on: boolean): void;
    pair(id: number): Promise<boolean>; cancelPair(id: number): Promise<boolean>; connect(id: number): Promise<boolean>;
    disconnect(id: number): Promise<boolean>; forget(id: number): Promise<boolean>;
}
type Message = { BSuccess?(): boolean; Body?(): { toObject?(): unknown } };
type Command = 'Pair' | 'CancelPair' | 'Connect' | 'Disconnect' | 'Forget';
interface Service {
    GetState?(request: object): Promise<Message>;
    GetDeviceDetails?(request: { id: number }): Promise<Message>;
    SetDiscovering?(request: { enabled: boolean }): Promise<Message>;
    RegisterForNotifyStateChanged?(callback: () => unknown): unknown;
    Pair?(request: { device: number }): Promise<Message>; CancelPair?(request: { device: number }): Promise<Message>;
    Connect?(request: { device: number }): Promise<Message>; Disconnect?(request: { device: number }): Promise<Message>; Forget?(request: { device: number }): Promise<Message>;
}
interface RawDevice { id?: unknown; etype?: unknown; name?: unknown; should_hide_hint?: unknown; is_connected?: unknown; is_paired?: unknown; is_pairing?: unknown; battery_percent?: unknown; operation_in_progress?: unknown }
interface Timers { setInterval: typeof setInterval; clearInterval: typeof clearInterval; setTimeout: typeof setTimeout; clearTimeout: typeof clearTimeout }

const EMPTY: BluetoothSnapshot = { available: false, enabled: false, discovering: false, connected: [], paired: [], nearby: [] };
/** A fallback refresh while a page listens, should Steam's change notice not arrive. */
const POLL_MS = 3000;
/**
 * While searching Steam sends a change notice about every second (10 in 8 s on the PS5, 2026-11-27): notices within this
 * long share one read, and a device's details (its name) are read again only once this old, or after an action on it.
 */
const COALESCE_MS = 500;
const DETAILS_FRESH_MS = 3000;

/** Steam's device types (sp.js module 66879, as its Bluetooth tab picks icons): 4–5 headphones, 6–7 speakers, 9–10 controllers, 11 keyboard, 2 phone, 3 display. */
export function deviceKind(etype: unknown, name: unknown): DeviceKind {
    if (name === 'SteamController') return 'controller';
    switch (etype) {
        case 4: case 5: return 'headphones';
        case 6: case 7: return 'speaker';
        case 9: case 10: return 'controller';
        case 11: return 'keyboard';
        case 2: return 'phone';
        case 3: return 'display';
        default: return 'other';
    }
}

function toDevice(raw: RawDevice): BluetoothDevice | null {
    const id = Number(raw?.id);
    if (!Number.isInteger(id)) return null;
    const battery = Number(raw.battery_percent);
    // Field by field: Steam's device also carries its address, which is never copied.
    return { id, name: typeof raw.name === 'string' ? raw.name.trim() : '', kind: deviceKind(raw.etype, raw.name), connected: raw.is_connected === true,
        paired: raw.is_paired === true, pairing: raw.is_pairing === true, battery: battery > 0 && battery <= 100 ? Math.round(battery) : null, busy: raw.operation_in_progress === true };
}
const byName = (a: BluetoothDevice, b: BluetoothDevice) => a.name.localeCompare(b.name) || a.id - b.id;

/** The snapshot from GetState's body. Nearby: devices not paired that have a name (Steam's own list hides nameless ones too). */
export function bluetoothSnapshot(body: unknown): BluetoothSnapshot {
    const b = body as { is_service_available?: unknown; is_enabled?: unknown; is_discovering?: unknown; devices?: unknown } | null;
    if (!b || b.is_service_available !== true) return EMPTY;
    const raws = (Array.isArray(b.devices) ? b.devices : []) as RawDevice[];
    const hidden = new Set(raws.filter(r => !shown(r)).map(r => Number(r?.id)));
    const devices = raws.map(d => toDevice(d)).filter((d): d is BluetoothDevice => d !== null);
    return {
        available: true, enabled: b.is_enabled === true, discovering: b.is_discovering === true,
        connected: devices.filter(d => d.connected).sort(byName),
        paired: devices.filter(d => d.paired && !d.connected).sort(byName),
        nearby: devices.filter(d => !d.paired && !d.connected && d.name.length > 0 && !hidden.has(d.id)).sort(byName),
    };
}

/** Which of GetState's devices Steam's own list shows: paired or connected ones, and others it does not hint to hide. */
const shown = (raw: RawDevice) => raw?.is_paired === true || raw?.is_connected === true || raw?.should_hide_hint !== true;

/**
 * `service`: Steam's BluetoothManager service module (found by its functions, steam/runtime discovery); `setting()`: Steam's
 * system_bluetooth_enabled client setting as [value, setter] (settingsStore.GetClientSetting), as Quick settings' switch uses.
 */
export function createBluetoothBindings(service: unknown, setting: () => unknown, timers: Timers = globalThis, now: () => number = Date.now): BluetoothBindings {
    const s = () => service as Service | undefined;
    let snapshot: BluetoothSnapshot = EMPTY, key = JSON.stringify(EMPTY);
    const listeners = new Set<Stop>();
    let stopNotice: Stop | undefined, poll: ReturnType<typeof setInterval> | undefined;
    let pending: ReturnType<typeof setTimeout> | undefined, reading = false, again = false;
    const details = new Map<number, { at: number; device: RawDevice }>();
    /** One read for a burst of notices; a notice during a read asks for one more after it. */
    function schedule() {
        if (reading) { again = true; return; }
        if (pending) return;
        pending = timers.setTimeout(() => { pending = undefined; void refresh(); }, COALESCE_MS);
    }
    async function refresh() {
        if (reading) { again = true; return; }
        reading = true;
        try { await read(); } finally {
            reading = false;
            if (again && listeners.size) { again = false; schedule(); }
        }
    }
    async function read() {
        let next = EMPTY;
        try {
            const reply = await s()?.GetState?.({});
            if (reply?.BSuccess?.()) next = bluetoothSnapshot(await withDetails(reply.Body?.()?.toObject?.()));
        } catch { next = EMPTY; }
        const nextKey = JSON.stringify(next);
        // React's useSyncExternalStore needs the same object back while nothing changed.
        if (nextKey === key) return;
        snapshot = next; key = nextKey;
        listeners.forEach(l => l());
    }
    /**
     * GetState lists ids, types and state only; each shown device's name, pairing and battery come from GetDeviceDetails,
     * as Steam's own list reads them (PS5, 2026-11-27). Read again on every refresh: a change notice may be a pairing.
     */
    async function withDetails(body: unknown): Promise<unknown> {
        const b = body as { devices?: unknown } | null;
        const ask = s()?.GetDeviceDetails, cache = details;
        if (!b || !Array.isArray(b.devices) || typeof ask !== 'function') return body;
        // The list's own state wins over remembered details (it is current); details add the name, pairing and battery.
        const pick = (raw: RawDevice) => ({ should_hide_hint: raw.should_hide_hint, ...('is_connected' in (raw ?? {}) ? { is_connected: raw.is_connected } : {}), ...('is_paired' in (raw ?? {}) ? { is_paired: raw.is_paired } : {}) });
        const devices = await Promise.all((b.devices as RawDevice[]).map(async raw => {
            const id = Number(raw?.id);
            if (!shown(raw) || !Number.isInteger(id)) return raw;
            const known = cache.get(id);
            if (known && now() - known.at < DETAILS_FRESH_MS) return { ...raw, ...known.device, ...pick(raw) };
            try {
                const reply = await ask.call(s(), { id });
                const device = reply?.BSuccess?.() ? (reply.Body?.()?.toObject?.() as { device?: RawDevice } | undefined)?.device : undefined;
                if (!device) return raw;
                cache.set(id, { at: now(), device });
                return { ...raw, ...device, ...pick(raw) };
            } catch { return raw; }
        }));
        return { ...b, devices };
    }
    function start() {
        try {
            const registration = s()?.RegisterForNotifyStateChanged?.(() => { schedule(); return 1; }) as { unregister?(): void } | undefined;
            stopNotice = () => { try { registration?.unregister?.(); } catch { /* Steam keeps it; refreshes are harmless. */ } };
        } catch { stopNotice = undefined; }
        poll = timers.setInterval(() => schedule(), POLL_MS);
        void refresh();
    }
    function stop() {
        stopNotice?.(); stopNotice = undefined;
        if (poll) { timers.clearInterval(poll); poll = undefined; }
        if (pending) { timers.clearTimeout(pending); pending = undefined; }
    }
    let discovering = false;
    const run = async (command: Command, id: number): Promise<boolean> => {
        try {
            const call = s()?.[command];
            if (typeof call !== 'function') return false;
            const reply = await call.call(s(), { device: id });
            details.delete(id); // its state changed: read its details again now
            void refresh();
            return reply?.BSuccess?.() === true;
        } catch { return false; }
    };
    return {
        read: () => snapshot,
        subscribe(listener: Stop): Stop {
            listeners.add(listener);
            if (listeners.size === 1) start();
            return () => { if (listeners.delete(listener) && listeners.size === 0) stop(); };
        },
        setEnabled(value: boolean) {
            try { const pair = setting() as [unknown, ((v: boolean) => unknown) | undefined] | undefined; pair?.[1]?.(value); } catch { /* The switch shows Steam's state, which did not change. */ }
        },
        discover(on: boolean) {
            if (on === discovering) return;
            discovering = on;
            try { void s()?.SetDiscovering?.({ enabled: on })?.catch?.(() => undefined); } catch { /* The list simply stops growing. */ }
        },
        pair: id => run('Pair', id), cancelPair: id => run('CancelPair', id), connect: id => run('Connect', id),
        disconnect: id => run('Disconnect', id), forget: id => run('Forget', id),
    };
}

/** The Quick settings row's state line. */
export function bluetoothSummary(snapshot: BluetoothSnapshot): string {
    if (!snapshot.available) return '';
    if (!snapshot.enabled) return 'Off';
    if (snapshot.connected.length === 1) return snapshot.connected[0].name || 'Connected';
    if (snapshot.connected.length > 1) return `${snapshot.connected.length} devices`;
    return 'Not connected';
}

/** Steam's BluetoothManager service module: the one export with all of Bluetooth's own calls. Reads only types; never throws. */
export function isBluetoothService(value: unknown): boolean {
    try {
        const v = value as Record<string, unknown> | null;
        return !!v && ['GetState', 'SetDiscovering', 'Pair', 'CancelPair', 'Connect', 'Disconnect', 'Forget', 'RegisterForNotifyStateChanged'].every(k => typeof v[k] === 'function');
    } catch { return false; }
}

/** Keeps rows where they first appeared (new ones at the end, gone ones dropped), so the list never moves under the cursor. */
export function stableOrder(previous: readonly number[], ids: readonly number[]): number[] {
    const now = new Set(ids);
    const kept = previous.filter(id => now.has(id));
    const seen = new Set(kept);
    return [...kept, ...ids.filter(id => !seen.has(id))];
}

