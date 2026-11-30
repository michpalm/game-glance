import { DialogButton, Focusable, Navigation, SliderField, ToggleField } from '@decky/ui';
import { panelBehaviour } from '../pageKit/panelScroll';
import { Component, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ComponentType, type ReactNode } from 'react';
import type { IconType } from 'react-icons';
import {
    LuBell, LuBluetooth, LuChevronRight, LuCircleCheck, LuCloud, LuDownload, LuGamepad, LuGamepad2, LuInfo, LuKeyboard, LuLayers, LuLock,
    LuMessageCircle, LuMonitor, LuMonitorPlay, LuPalette, LuPersonStanding, LuPower, LuSettings, LuTv, LuUser, LuUsers, LuVolume2,
} from 'react-icons/lu';
import { LOG_PREFIX } from '../constants';
import { useSettings } from '../data/settings';
import { browserStores, capsuleUrls, heroUrls } from '../home/artwork';
import { sharedLibraryBindings } from '../library/steamLibrary';
import { playNavSound } from '../home/navSound';
import { takeSteamFocus } from '../home/steamFocus';
import { PageFrame, type PadEvent } from '../pageKit/PageKit';
import { routeSource, type RouteSource } from '../search/steam';
import { glanceFor, type Glance, type SettingsSnapshot } from './settingsGlance';
import { editRows, stepChoice, type ChoiceRow, type EditRow, type SliderRow } from './editRows';
import { closedPreview, entryOf, GROUPS, jumpGroup, moveFocus, steamRoute, type EntryKey } from './settingsModel';
import { settingsGateChoice, settingsMemory } from './settingsState';
import { settingsStyles } from './settingsStyles';
import { sharedSettingsReaders, type SettingsReaders } from './steamSettings';

type AnyComponent = ComponentType<Record<string, unknown>>;
const Button = DialogButton as unknown as AnyComponent;
const Area = Focusable as unknown as AnyComponent;

const ICONS: Record<EntryKey, IconType> = {
    display: LuMonitor, sound: LuVolume2, bluetooth: LuBluetooth, controllers: LuGamepad2, keyboard: LuKeyboard, power: LuPower,
    ingame: LuGamepad, recording: LuMonitorPlay, compat: LuLayers, downloads: LuDownload, cloud: LuCloud, remoteplay: LuTv,
    friends: LuMessageCircle, family: LuUsers, notifications: LuBell, account: LuUser, customization: LuPalette, accessibility: LuPersonStanding,
    system: LuInfo, interface: LuSettings, security: LuLock,
};

export interface SettingsViewProps {
    focus: EntryKey;
    glance: Glance;
    onFocus(k: EntryKey): void;
    onMove(k: EntryKey): void;
    onOpen(k: EntryKey): void;
    onBack(): void;
    /** B in the panel: focus goes back to the list's entry (spec §3). */
    onPanelBack(): void;
    /** The page's background art (the last played game's hero), blurred by the kit; none: the kit's shade alone. */
    backdrop: string | null;
    /** The focused entry's own settings to change in place (editRows), and the change (Steam's setter). */
    edits?: EditRow[];
    onEdit?(key: string, value: boolean | number): void;
    /** A or Right on an entry with settings: focus goes into its panel's first control (Michael, 2026-11-29). */
    onEnter?(): void;
}
/** The info row each control already shows (the control wins). */
const COVERS: Record<string, string> = {
    gamescope_hdr_enabled: 'HDR', gamescope_display_refresh_rate: 'Refresh rate', 'ui:auto-scale': 'Scale', 'ui:scale': 'Scale',
    system_idle_suspend_battery_sec: 'Sleep on battery', system_idle_suspend_ac_sec: 'Sleep plugged in', system_idle_screensaver_ac_sec: 'Screen saver plugged in',
};

/** A1 picker: ‹ value ›. Left and Right step (stopping at the ends), A steps on and wraps (Settings Panels Round 2). */
function ChoiceControl({ row, onEdit }: { row: ChoiceRow; onEdit(key: string, value: number): void }) {
    const step = (dir: -1 | 1) => { const v = stepChoice(row, dir); if (v !== null) { playNavSound('BasicNav'); onEdit(row.key, v); } };
    return <Button className="gg-settings-edit gg-settings-choice" data-gg-focus={`settings-edit:${row.key}`} onOKActionDescription="Change"
        onClick={() => onEdit(row.key, row.options[(row.index + 1) % row.options.length].value)}
        onButtonDown={(evt: PadEvent) => {
            const b = Number(evt?.detail?.button);
            if (b !== 11 && b !== 12) return;
            evt.preventDefault?.(); evt.stopPropagation?.();
            step(b === 11 ? -1 : 1);
        }}>
        <span className="gg-settings-edit-label">{row.label}</span>
        <span className="gg-settings-choice-value"><span className="gg-settings-arrow" data-off={row.index === 0 || undefined}>‹</span>{row.options[row.index]?.label}<span className="gg-settings-arrow" data-off={row.index === row.options.length - 1 || undefined}>›</span></span>
    </Button>;
}

/** Steam waits 700 ms after the last move before switching the refresh rate (sp.js nDebounceMs); so does the slider. */
const SLIDER_WAIT_MS = 700;
const waiting = new Map<string, ReturnType<typeof setTimeout>>();
/** The refresh rate as a slider over the display's rates (Michael, 2026-11-28: like Steam's), the rate in words beside it. */
export function SliderControl({ row, onEdit }: { row: SliderRow; onEdit(key: string, value: number): void }) {
    return <div className="gg-settings-edit gg-settings-slider" data-gg-focus={`settings-edit:${row.key}`}>
        <SliderField highlightOnFocus={false} label={<span className="gg-settings-slider-label"><span>{row.label}</span><output>{row.options[row.index]?.label}</output></span>}
            value={row.index} min={0} max={row.options.length - 1} step={1} showValue={false} notchTicksVisible={false}
            onChange={(i: number) => {
                const value = row.options[Math.round(i)]?.value;
                if (value === undefined) return;
                const was = waiting.get(row.key); if (was) clearTimeout(was);
                waiting.set(row.key, setTimeout(() => { waiting.delete(row.key); onEdit(row.key, value); }, SLIDER_WAIT_MS));
            }} />
    </div>;
}

function EditRows({ rows, onEdit }: { rows: EditRow[]; onEdit(key: string, value: boolean | number): void }) {
    return <Area className="gg-settings-edits" flow-children="column">{rows.map(r => r.kind === 'heading'
        ? <p key={`h:${r.text}`} className="gg-settings-subhead">{r.text}</p>
        : r.kind === 'toggle'
            ? <div key={r.key} className="gg-settings-edit gg-settings-toggle" data-gg-focus={`settings-edit:${r.key}`}>
                <ToggleField highlightOnFocus={false} label={r.label} description={r.sub} checked={r.value} onChange={(v: boolean) => onEdit(r.key, r.invert ? !v : v)} />
            </div>
            : r.kind === 'slider' ? <SliderControl key={r.key} row={r} onEdit={onEdit} />
            : <ChoiceControl key={r.key} row={r} onEdit={onEdit} />)}
    </Area>;
}

/** The most recently played game's app id (shortcuts included); null when nothing has been played. */
export function recentGame(games: { appId: number; lastPlayed: number }[]): number | null {
    let best: { appId: number; lastPlayed: number } | null = null;
    for (const g of games) if (g.lastPlayed > 0 && (!best || g.lastPlayed > best.lastPlayed)) best = g;
    return best?.appId ?? null;
}

/**
 * L1/R1 jump a group from anywhere on the page; Up/Down cross into the neighbouring group only from the list's first or
 * last entry of a group, never from the panel's More (final review), so that handler sits on the entries alone.
 */
function listButtons(p: SettingsViewProps, scope: 'page' | 'entries') {
    return (evt: PadEvent) => {
        const b = Number(evt?.detail?.button);
        const entries = GROUPS.find(g => g.entries.some(e => e.key === p.focus))?.entries ?? [];
        let next: EntryKey | null = null;
        if (scope === 'entries' && b === 12 && canEnter(p)) {
            evt.preventDefault?.();
            evt.stopPropagation?.();
            p.onEnter!();
            return;
        }
        if (scope === 'page' && (b === 5 || b === 6)) next = jumpGroup(p.focus, b === 5 ? -1 : 1);
        else if (scope === 'entries' && b === 9 && entries[0]?.key === p.focus) next = moveFocus(p.focus, 'up');
        else if (scope === 'entries' && b === 10 && entries[entries.length - 1]?.key === p.focus) next = moveFocus(p.focus, 'down');
        if (next === null) return;
        evt.preventDefault?.();
        evt.stopPropagation?.();
        if (next === p.focus) return;
        playNavSound(b === 5 || b === 6 ? 'ChangeTabs' : 'BasicNav');
        p.onMove(next);
    };
}

/** The focused entry has settings to change in the panel. */
const canEnter = (p: SettingsViewProps) => !!p.onEnter && !!p.onEdit && (p.edits ?? []).some(e => e.kind !== 'heading');

/** The panel's scroll and Up hold (pageKit/panelScroll). */
const SETTINGS_PANEL = panelBehaviour();

function Panel({ p }: { p: SettingsViewProps }) {
    const Icon = ICONS[p.focus];
    const g = p.glance;
    // Up on the first control stays here: only Back leaves the panel (Michael, 2026-11-29). Steam's Panel takes onMoveUp.
    return <Area ref={SETTINGS_PANEL.ref} {...({ onMoveUp: SETTINGS_PANEL.onMoveUp } as object)} className="gg-settings-panel" flow-children="column" onCancelActionDescription="Back"
        onCancelButton={(evt?: PadEvent) => { evt?.preventDefault?.(); evt?.stopPropagation?.(); p.onPanelBack(); }}>
        <div className="gg-settings-head"><Icon /><div><h2 className="gg-settings-title">{g.title}</h2><p className="gg-settings-desc">{g.description}</p></div></div>
        {g.items.length > 0 && <div className="gg-settings-items">{g.items.map(i => <div key={i.name} className="gg-settings-item">
            <span className="gg-settings-item-name">{i.name}</span><span className="gg-settings-item-state" data-ok={i.ok}>{i.state}</span>
        </div>)}</div>}
        {g.rows.length > 0 && <div className="gg-settings-rows">{g.rows.filter(r => !(p.edits ?? []).some(e => e.kind !== 'heading' && COVERS[e.key] === r.label)).map(r => <div key={r.label} className="gg-settings-row">
            <span>{r.label}</span><span className="gg-settings-row-value">{r.value}</span>
        </div>)}</div>}
        {p.edits && p.edits.length > 0 && p.onEdit && <EditRows rows={p.edits} onEdit={p.onEdit} />}
        {g.inMenu && <div className="gg-settings-menu"><LuCircleCheck /><span>{g.inMenu}</span></div>}
        <div className="gg-settings-foot">
            <Button className="gg-settings-more" data-gg-focus="settings:more" onClick={() => p.onOpen(p.focus)} onOKActionDescription="Open">
                <span>More in Steam's settings</span><LuChevronRight />
            </Button>
        </div>
    </Area>;
}

/** Game Glance's Settings home (mock-ups S2c and S2b): the grouped list, only the focused entry's group open, and its panel. */
export function SettingsPageView(p: SettingsViewProps) {
    const open = entryOf(p.focus).group;
    return <PageFrame className="gg-settings" title="Settings" onBack={p.onBack} onButtonDown={listButtons(p, 'page')}
        backdrop={<>
            <style>{settingsStyles}</style>
            {p.backdrop && <div className="gg-pk-backdrop" style={{ backgroundImage: `url("${p.backdrop}")` }} />}
            <div className="gg-pk-shade" />
        </>}>
        <Area className="gg-settings-list" flow-children="column">
            {GROUPS.map(g => g.name === open
                ? <div key={g.name} className="gg-settings-group gg-settings-open">
                    <p className="gg-pk-eyebrow">{g.name}</p>
                    <Area className="gg-settings-entries" flow-children="column" onButtonDown={listButtons(p, 'entries')}>{g.entries.map(e => {
                        const Icon = ICONS[e.key];
                        return <Button key={e.key} className="gg-settings-entry" data-gg-focus={`settings:${e.key}`} onClick={() => (e.key === p.focus && canEnter(p) ? p.onEnter!() : p.onOpen(e.key))}
                            onOKActionDescription={e.key === p.focus && canEnter(p) ? 'Change' : 'Open'} onFocus={() => p.onFocus(e.key)}><Icon /><span>{e.name}</span></Button>;
                    })}</Area>
                </div>
                : <div key={g.name} className="gg-settings-group">
                    <p className="gg-pk-eyebrow">{g.name}</p>
                    <span className="gg-settings-preview">{closedPreview(g.name)}</span>
                </div>)}
        </Area>
        <Panel p={p} />
    </PageFrame>;
}

// ---- The live page ---------------------------------------------------------------------------------------------------

/** Focus on a panel's first control (Steam's own focusables: our buttons and its ToggleField and SliderField rows). */
function focusFirst(root: Element | null | undefined): boolean {
    const el = root?.querySelector<HTMLElement>('button, .Focusable');
    if (!el) return false;
    el.focus({ preventScroll: true });
    takeSteamFocus(el);
    return true;
}

function focusKey(root: ParentNode | null | undefined, key: string): boolean {
    const el = root?.querySelector<HTMLElement>(`[data-gg-focus="${key}"]`);
    if (!el) return false;
    el.focus({ preventScroll: true });
    takeSteamFocus(el);
    return true;
}

/** The Settings backdrop uses the most recently played game's hero, once Steam's library store is ready. */
function settingsBackdrop(): string | null {
    try {
        const appId = recentGame(sharedLibraryBindings().read()?.games ?? []);
        return appId === null ? null : heroUrls(appId, browserStores)[0] ?? capsuleUrls(appId, browserStores)[0] ?? null;
    } catch { return null; }
}

/** Game Glance's Settings home, live from Steam's stores (spec §3); reads only. */
export function SettingsPage({ readers }: { readers: SettingsReaders }) {
    const [focus, setFocus] = useState<EntryKey>(() => settingsMemory.get().focus);
    const [snap, setSnap] = useState<SettingsSnapshot>(() => readers.readNow());
    const host = useRef<HTMLDivElement | null>(null);
    // Frosted like the other pages (Michael, PS5 check): the last played game's hero, blurred by the kit's backdrop.
    const [backdrop, setBackdrop] = useState<string | null>(() => settingsBackdrop());
    const placeOn = useRef<EntryKey | null>(focus); // the entry to give focus to after this render (first render, and moves across groups)

    useEffect(() => {
        let live = true;
        let timer: ReturnType<typeof setTimeout> | undefined;
        let attempts = 0;
        const findBackdrop = () => {
            if (!live || backdrop) return;
            const art = settingsBackdrop();
            if (art) { setBackdrop(art); return; }
            if (++attempts < 20) timer = setTimeout(findBackdrop, 250);
        };
        timer = setTimeout(findBackdrop, 250);
        return () => { live = false; if (timer) clearTimeout(timer); };
    }, [backdrop]);

    useEffect(() => {
        let live = true;
        void readers.readLive().then(more => { if (live) setSnap(s => ({ ...s, ...more })); });
        return () => { live = false; };
    }, [readers]);
    useLayoutEffect(() => {
        if (placeOn.current && focusKey(host.current, `settings:${placeOn.current}`)) placeOn.current = null;
    });

    // Changing a setting (A1): Steam's own setter, the row shows the new value at once, then Steam's own state is read back.
    const onEdit = (key: string, value: boolean | number) => {
        if (!readers.write(key, value)) return;
        setSnap(s => ({ ...s, client: { ...(s.client ?? {}), [key]: value } }));
        setTimeout(() => setSnap(s => ({ ...s, ...readers.readNow() })), 400);
    };
    const edits = editRows(focus, snap.client ?? {}, { battery: snap.battery === true, hdrCapable: snap.hdrCapable ?? undefined, refreshRates: snap.refreshRates ?? undefined, settings: snap.settings });
    const onMove = (key: EntryKey) => { placeOn.current = key; setFocus(key); settingsMemory.remember({ focus: key }); };
    const onFocus = (key: EntryKey) => { if (key !== focus) { setFocus(key); settingsMemory.remember({ focus: key }); } };
    const onOpen = (key: EntryKey) => {
        settingsMemory.remember({ focus: key });
        Navigation.Navigate(steamRoute(key, readers.firstController()));
    };
    return <div ref={host} style={{ height: '100%' }}>
        <SettingsPageView focus={focus} glance={glanceFor(snap, focus)} onFocus={onFocus} onMove={onMove} onOpen={onOpen} onBack={() => Navigation.NavigateBack()}
            onPanelBack={() => focusKey(host.current, `settings:${focus}`)} backdrop={backdrop} edits={edits} onEdit={onEdit}
            onEnter={() => focusFirst(host.current?.querySelector('.gg-settings-edits'))} />
    </div>;
}

/** A render failure shows Steam's Settings for this visit. */
class SettingsBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
    state = { failed: false };
    static getDerivedStateFromError() { return { failed: true }; }
    componentDidCatch(error: unknown) { console.error(`${LOG_PREFIX} Settings render failed; showing Steam's`, error); }
    render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

const steamHistory = () => (globalThis as { SteamUIStore?: { WindowStore?: { GamepadUIMainWindowInstance?: { History?: { location?: { pathname?: string }; listen?(fn: () => void): unknown } } } } })
    .SteamUIStore?.WindowStore?.GamepadUIMainWindowInstance?.History;
let sharedRoute: RouteSource | null = null;
const settingsRoute = () => sharedRoute ??= routeSource(steamHistory as () => never);

/** Steam's `/settings` route renders this: the Settings home on the bare path, Steam's own element everywhere else (spec §1). */
export function SettingsGate({ native, readers = sharedSettingsReaders(), route = settingsRoute() }: { native: ReactNode; readers?: SettingsReaders; route?: RouteSource }): ReactNode {
    const path = useSyncExternalStore(route.subscribe, route.get);
    const enabled = useSettings().settingsPage;
    const last = useRef<'ours' | 'native' | undefined>(undefined);
    const choice = settingsGateChoice({ enabled, path }, last.current);
    last.current = choice;
    if (choice === 'native') return native;
    return <SettingsBoundary fallback={native}><SettingsPage readers={readers} /></SettingsBoundary>;
}
