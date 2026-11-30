import { Focusable, ToggleField } from '@decky/ui';
import { LuBluetooth, LuChevronRight, LuGamepad2, LuHeadphones, LuKeyboard, LuLink, LuMonitor, LuPlus, LuSmartphone, LuSpeaker, LuTrash2, LuUnplug, LuX } from 'react-icons/lu';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { BluetoothBindings, DeviceKind } from '../steam/bluetooth';
import { bluetoothRows, devicePage, pairRows, withNearbyOrder, type BluetoothRow, type DeviceAction, type DevicePage, type PairRow } from '../bluetoothPage';
import { MenuAction } from './MenuAction';
import { Crumb } from './SettingRows';

/**
 * Quick settings › Bluetooth (mock-up "Bluetooth Page Mock-ups", Michael 2026-11-27): the list, a device's page and
 * Pair a new device, drawn with the Wi-Fi page's rows. Every action is Steam's own Bluetooth call (steam/bluetooth).
 */
const KIND_ICONS: Record<DeviceKind, typeof LuBluetooth> = { controller: LuGamepad2, headphones: LuHeadphones, speaker: LuSpeaker, keyboard: LuKeyboard, phone: LuSmartphone, display: LuMonitor, other: LuBluetooth };

function deviceRow(row: Extract<BluetoothRow, { kind: 'device' }>, onActivate: (id: number) => void) {
    const { device, status } = row;
    const Icon = KIND_ICONS[device.kind];
    return <div key={device.id} className="gg-menu-wifi-row" data-gg-bluetooth={device.id}>
        <MenuAction id={`bluetooth:${device.id}`} className="gg-menu-wifi-network" busy={device.busy} onAction={() => onActivate(device.id)}>
            <span className="gg-menu-wifi-mark"><Icon aria-hidden="true" /></span>
            <span className="gg-menu-wifi-text"><span className="gg-menu-wifi-name">{device.name || 'Unnamed device'}</span>{status && <span className="gg-menu-wifi-status">{status}</span>}</span>
            {device.battery !== null && <span className="gg-menu-bt-battery">{`${device.battery}%`}</span>}
            <LuChevronRight className="gg-menu-wifi-chevron" aria-hidden="true" />
        </MenuAction>
    </div>;
}

/** The list. Stateless. */
export function BluetoothListView({ rows, onToggle, onActivate, onPairNew }: { rows: BluetoothRow[]; onToggle(value: boolean): void; onActivate(id: number): void; onPairNew(): void }) {
    return <>
        <Crumb parent="Quick settings" title="Bluetooth" focusables="button, .Focusable" />
        <Focusable className="gg-menu-wifi" flow-children="column">
            {rows.map(row => {
                switch (row.kind) {
                    case 'switch': return <div key="switch" className="gg-menu-setting gg-menu-setting-toggle" data-gg-focus="bluetooth:switch">
                        <ToggleField highlightOnFocus={false} label={<span className="gg-menu-setting-label"><LuBluetooth aria-hidden="true" /><span>Bluetooth</span></span>} checked={row.on} onChange={onToggle} />
                    </div>;
                    case 'note': return <p key="note" className="gg-menu-wifi-note">{row.text}</p>;
                    case 'heading': return <h3 key={row.text} className="gg-menu-wifi-heading">{row.text}</h3>;
                    case 'device': return deviceRow(row, onActivate);
                    case 'pair-new': return <div key="pair-new" className="gg-menu-wifi-row">
                        <MenuAction id="bluetooth:pair-new" className="gg-menu-wifi-network" onAction={onPairNew}>
                            <span className="gg-menu-wifi-mark"><LuPlus aria-hidden="true" /></span>
                            <span className="gg-menu-wifi-text"><span className="gg-menu-wifi-name">Pair a new device</span></span>
                            <LuChevronRight className="gg-menu-wifi-chevron" aria-hidden="true" />
                        </MenuAction>
                    </div>;
                }
            })}
        </Focusable>
    </>;
}

const ACTION_ICONS: Record<DeviceAction, typeof LuBluetooth> = { connect: LuLink, disconnect: LuUnplug, forget: LuTrash2, 'forget-confirm': LuTrash2, 'forget-cancel': LuX };
const actionLabel = (action: DeviceAction, name: string) => ({ connect: 'Connect', disconnect: 'Disconnect', forget: 'Forget this device', 'forget-confirm': `Forget ${name}`, 'forget-cancel': 'Keep it' })[action];

/** A device's page. Stateless. */
export function BluetoothDeviceView({ name, page, busy, failed, onAction }: { name: string; page: DevicePage; busy: boolean; failed?: string | null; onAction(action: DeviceAction): void }) {
    return <>
        <Crumb parent="Bluetooth" title={name} />
        {page.note && <p className="gg-menu-wifi-note">{page.note}</p>}
        {failed && <p className="gg-menu-error" role="alert">{failed}</p>}
        {page.facts.length > 0 && <div className="gg-menu-wifi-facts">
            {page.facts.map(([label, value]) => <div key={label}><small>{label}</small><span>{value}</span></div>)}
        </div>}
        <Focusable className="gg-menu-wifi" flow-children="column">
            {page.actions.map(action => {
                const Icon = ACTION_ICONS[action];
                return <MenuAction key={action} id={`bluetooth-device:${action}`} className="gg-menu-wifi-step" busy={busy} onAction={() => { if (!busy) onAction(action); }}>
                    <Icon aria-hidden="true" /><span>{actionLabel(action, name)}</span>
                </MenuAction>;
            })}
        </Focusable>
    </>;
}

/** Pair a new device. Stateless. */
export function BluetoothPairView({ rows, onPair, onCancel }: { rows: PairRow[]; onPair(id: number): void; onCancel(id: number): void }) {
    return <>
        <Crumb parent="Bluetooth" title="Pair a new device" />
        <Focusable className="gg-menu-wifi" flow-children="column">
            {rows.map(row => {
                if (row.kind === 'note') return <p key="note" className="gg-menu-wifi-note">{row.text}</p>;
                if (row.kind === 'heading') return <h3 key="heading" className="gg-menu-wifi-heading">{row.text}{row.searching && <span className="gg-menu-bt-searching">Searching…</span>}</h3>;
                const Icon = KIND_ICONS[row.device.kind];
                return <div key={row.device.id} className="gg-menu-wifi-row">
                    <MenuAction id={`bluetooth-pair:${row.device.id}`} className="gg-menu-wifi-network" busy={row.action === null} onAction={() => { if (row.action === 'pair') onPair(row.device.id); else if (row.action === 'cancel') onCancel(row.device.id); }}>
                        <span className="gg-menu-wifi-mark"><Icon aria-hidden="true" /></span>
                        <span className="gg-menu-wifi-text"><span className="gg-menu-wifi-name">{row.device.name}</span>{row.status && <span className="gg-menu-wifi-status">{row.status}</span>}</span>
                        {row.action && <span className="gg-menu-bt-pill">{row.action === 'pair' ? 'Pair' : 'Cancel'}</span>}
                    </MenuAction>
                </div>;
            })}
        </Focusable>
    </>;
}

/** The live list. */
export function BluetoothPage({ bluetooth, openDevice, openPair }: { bluetooth: BluetoothBindings; openDevice(id: number): void; openPair(): void }) {
    const snapshot = useSyncExternalStore(bluetooth.subscribe, bluetooth.read);
    return <div className="gg-menu-wifi-page"><BluetoothListView rows={bluetoothRows(snapshot)} onToggle={value => bluetooth.setEnabled(value)} onActivate={openDevice} onPairNew={openPair} /></div>;
}

/** The live device page: one action at a time; a forgotten device goes back to the list. */
export function BluetoothDevicePage({ bluetooth, deviceId, leave }: { bluetooth: BluetoothBindings; deviceId: number; leave(): void }) {
    const snapshot = useSyncExternalStore(bluetooth.subscribe, bluetooth.read);
    const [confirming, setConfirming] = useState(false);
    const [busy, setBusy] = useState(false);
    const [failed, setFailed] = useState<string | null>(null);
    const name = useRef('');
    const page = devicePage(snapshot, deviceId, confirming);
    if (page.device) name.current = page.device.name || 'Unnamed device';
    const alive = useRef(true);
    useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
    const run = async (action: DeviceAction) => {
        if (action === 'forget') { setConfirming(true); return; }
        if (action === 'forget-cancel') { setConfirming(false); return; }
        setBusy(true); setFailed(null);
        const ok = action === 'connect' ? await bluetooth.connect(deviceId) : action === 'disconnect' ? await bluetooth.disconnect(deviceId) : await bluetooth.forget(deviceId);
        if (!alive.current) return;
        setBusy(false); setConfirming(false);
        if (!ok) setFailed(action === 'connect' ? "Couldn't connect." : action === 'disconnect' ? "Couldn't disconnect." : "Couldn't forget this device.");
        else if (action === 'forget-confirm') leave();
    };
    return <div className="gg-menu-wifi-page"><BluetoothDeviceView name={name.current} page={page} busy={busy} failed={failed} onAction={action => { void run(action); }} /></div>;
}

/** The live pairing page: searches while open, stops when it closes. */
export function BluetoothPairPage({ bluetooth }: { bluetooth: BluetoothBindings }) {
    const snapshot = useSyncExternalStore(bluetooth.subscribe, bluetooth.read);
    useEffect(() => { bluetooth.discover(true); return () => bluetooth.discover(false); }, [bluetooth]);
    // Devices keep the place they first appeared in, so the list never moves under the cursor while Steam searches.
    const order = useRef<number[]>([]);
    const ordered = withNearbyOrder(snapshot, order.current);
    order.current = ordered.order;
    return <div className="gg-menu-wifi-page"><BluetoothPairView rows={pairRows(ordered.snapshot)} onPair={id => { void bluetooth.pair(id); }} onCancel={id => { void bluetooth.cancelPair(id); }} /></div>;
}
