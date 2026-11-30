import { callable } from '@decky/api';
import { findSteamExport } from '../steam/lookup';
import { getSteamLanguage } from '../data/steam';
import { statusState } from '../home/statusStore';
import type { SettingsSnapshot } from './settingsGlance';

type Live = Pick<SettingsSnapshot, 'display' | 'audio' | 'bluetooth' | 'refreshRates' | 'hdrCapable'>;
export interface SettingsReaders {
    /** Plain field reads from Steam's stores; never throws. */
    readNow(): SettingsSnapshot;
    /** Display, sound and paired Bluetooth devices; each part null when it fails or takes longer than the limit. */
    readLive(): Promise<Live>;
    /** The first connected controller's type and index, for Steam's Controllers route; null when none. */
    firstController(): { type: number; index: number } | null;
    /** Changes one of Steam's client settings through Steam's own setter (settingsStore.GetClientSetting); false when it can't. */
    write(key: string, value: boolean | number): boolean;
}
export interface SettingsBackend {
    pairedDevices(): Promise<unknown>;
    controllerBatteries(): { name: string; percent: number }[];
    language(): string | undefined;
}

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj | undefined => (v && typeof v === 'object' ? v as Obj : undefined);
const safe = <T,>(fn: () => T): T | undefined => { try { return fn(); } catch { return undefined; } };
const KINDS = new Set(['gamepad', 'audio', 'other']);

function withLimit<T>(work: () => Promise<T>, ms: number): Promise<T | null> {
    return new Promise(resolve => {
        const timer = setTimeout(() => resolve(null), ms);
        Promise.resolve().then(work).then(v => { clearTimeout(timer); resolve(v); }, () => { clearTimeout(timer); resolve(null); });
    });
}

/**
 * Reads the Settings home's values from Steam (spec Constraints): plain fields of settingsStore, App.m_CurrentUser,
 * friendStore and ControllerStore, plus two reads whose sources were checked in sp.js (display manager state, audio
 * devices). Nothing here changes a setting.
 */
type GamescopeService = { GetState?(request: object): Promise<{ BSuccess?(): boolean; Body?(): { toObject?(): unknown } }> };
/**
 * Steam's Gamescope service (the menu's Performance page finds it the same way): its state lists the display's refresh
 * rates and whether Steam can switch them, as Steam's own refresh-rate control reads them.
 */
async function readGamescope(service: GamescopeService | undefined): Promise<{ refreshRates: number[] | null; hdrCapable: boolean | null } | null> {
    const reply = await service?.GetState?.({});
    if (!reply?.BSuccess?.()) return null;
    const state = obj((reply.Body?.()?.toObject?.() as Obj | undefined)?.state);
    if (!state) return null;
    const display = obj(state.active_display_info);
    const rates = display?.supported_refresh_rates;
    return {
        refreshRates: state.is_refresh_rate_switching_supported === true && Array.isArray(rates) ? rates.filter((r): r is number => typeof r === 'number' && Number.isFinite(r) && r > 0) : null,
        hdrCapable: typeof display?.is_hdr_capable === 'boolean' ? display.is_hdr_capable : null,
    };
}

export function createSettingsReaders(globals: Obj, backend: SettingsBackend, timeoutMs = 3000, gamescope: () => unknown = () => undefined): SettingsReaders {
    const g = (key: string) => safe(() => globals[key]);
    const controllerList = () => safe(() => obj(g('ControllerStore'))?.m_controllerList) as Obj[] | undefined;

    const readNow = (): SettingsSnapshot => {
        const snap: SettingsSnapshot = {};
        const store = obj(g('settingsStore'));
        if (store) {
            const client = obj(safe(() => store.m_ClientSettings)), settings = obj(safe(() => store.m_Settings)), friend = obj(safe(() => store.m_FriendSettings));
            if (client) snap.client = client;
            if (settings) snap.settings = settings;
            if (friend) snap.friendSettings = friend;
            const tz = safe(() => obj(store.m_strTimeZoneID)?.m_currentValue);
            if (typeof tz === 'string' && tz) snap.timeZone = tz;
        }
        const battery = safe(() => obj(obj(g('SystemPowerStore'))?.batteryState)?.bHasBattery);
        if (typeof battery === 'boolean') snap.battery = battery;
        const user = obj(safe(() => obj(g('App'))?.m_CurrentUser));
        if (user) {
            const members = safe(() => user.rgFamilyGroupMembers);
            const counts = obj(user.NotificationCounts);
            snap.user = {
                ...(typeof user.strAccountName === 'string' ? { accountName: user.strAccountName } : {}),
                ...(typeof user.strAccountBalance === 'string' ? { balance: user.strAccountBalance } : {}),
                ...(typeof user.strFamilyGroupName === 'string' ? { familyName: user.strFamilyGroupName } : {}),
                ...(Array.isArray(members) ? { familyMembers: members.length } : {}),
                ...(counts ? { notifications: counts as Record<string, number> } : {}),
            };
        }
        const friends = safe(() => obj(g('friendStore'))?.allFriends);
        if (Array.isArray(friends)) {
            const online = friends.filter(f => { const p = obj(obj(f)?.m_persona) ?? obj(obj(f)?.persona); return typeof p?.m_ePersonaState === 'number' && p.m_ePersonaState > 0; }).length;
            snap.friends = { online, total: friends.length };
        }
        const lang = safe(() => backend.language());
        if (typeof lang === 'string' && lang) snap.language = lang.charAt(0).toUpperCase() + lang.slice(1);
        const list = controllerList();
        if (Array.isArray(list) && list.length > 0) {
            const batteries = safe(() => backend.controllerBatteries()) ?? [];
            snap.controllers = list.filter(c => typeof c?.strName === 'string').map(c => {
                const battery = batteries.find(b => b.name === c.strName);
                return { name: c.strName as string, wireless: c.bWireless === true, ...(battery ? { percent: battery.percent } : {}) };
            });
        }
        return snap;
    };

    const readDisplay = async (): Promise<SettingsSnapshot['display']> => {
        const state = obj(await (obj(g('SystemDisplayManagerStore'))?.GetState as () => Promise<unknown>)());
        const displays = (Array.isArray(state?.displays) ? state!.displays : []) as Obj[];
        const d = displays.find(x => x.is_primary && x.is_enabled) ?? displays.find(x => x.is_enabled);
        const mode = (Array.isArray(d?.modes) ? d!.modes as Obj[] : []).find(m => m.id === d?.current_mode_id);
        const fin = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null);
        const width = fin(mode?.width), height = fin(mode?.height), refresh = fin(mode?.refresh_hz);
        const description = [d?.description, d?.name].find((v): v is string => typeof v === 'string' && v.length > 0);
        // Nothing made up (final review): a display missing its size, rate or name gives no display rows at all.
        if (!d || !mode || width === null || height === null || refresh === null || !description) return null;
        return { description, width, height, refresh, hdr: d.is_hdr_output_active === true, vrr: d.is_vrr_output_active === true };
    };
    const readAudio = async (): Promise<SettingsSnapshot['audio']> => {
        const audioApi = obj(obj(obj(g('SteamClient'))?.System)?.Audio);
        const devices = obj(await (audioApi?.GetDevices as () => Promise<unknown>)());
        const list = (Array.isArray(devices?.vecDevices) ? devices!.vecDevices : []) as Obj[];
        const out = list.find(x => x.id === devices?.activeOutputDeviceId && x.bHasOutput), inp = list.find(x => x.id === devices?.activeInputDeviceId && x.bHasInput);
        if (!out && !inp) return null;
        return {
            ...(typeof out?.sName === 'string' ? { output: out.sName } : {}),
            ...(typeof out?.flOutputVolume === 'number' ? { outputVolume: Math.round(out.flOutputVolume * 100) } : {}),
            ...(typeof inp?.sName === 'string' ? { input: inp.sName } : {}),
        };
    };
    const readPaired = async (): Promise<SettingsSnapshot['bluetooth']> => {
        const raw = await backend.pairedDevices();
        if (!Array.isArray(raw)) return null;
        return raw.flatMap(d => {
            const o = obj(d);
            if (!o || typeof o.name !== 'string' || typeof o.connected !== 'boolean') return [];
            const kind = KINDS.has(o.kind as string) ? o.kind as 'gamepad' | 'audio' | 'other' : 'other';
            return [{ name: o.name, connected: o.connected, kind, ...(typeof o.percent === 'number' ? { percent: o.percent } : {}) }];
        });
    };

    return {
        readNow: () => safe(readNow) ?? {},
        async readLive() {
            const [display, audio, bluetooth, gs] = await Promise.all([withLimit(readDisplay, timeoutMs), withLimit(readAudio, timeoutMs), withLimit(readPaired, timeoutMs),
                withLimit(() => readGamescope(safe(gamescope) as GamescopeService | undefined), timeoutMs)]);
            return { display: display ?? null, audio: audio ?? null, bluetooth: bluetooth ?? null, refreshRates: gs?.refreshRates ?? null, hdrCapable: gs?.hdrCapable ?? null };
        },
        write(key, value) {
            try {
                // The UI scale is not a client setting: Steam's Display page calls its Window functions (sp.js).
                if (key === 'ui:auto-scale' || key === 'ui:scale') {
                    const w = obj(obj(g('SteamClient'))?.Window) as { SetGamepadUIAutoDisplayScale?(v: boolean): void; SetGamepadUIManualDisplayScaleFactor?(v: number): void } | undefined;
                    if (key === 'ui:auto-scale' && typeof value === 'boolean' && typeof w?.SetGamepadUIAutoDisplayScale === 'function') { w.SetGamepadUIAutoDisplayScale(value); return true; }
                    if (key === 'ui:scale' && typeof value === 'number' && typeof w?.SetGamepadUIManualDisplayScaleFactor === 'function') { w.SetGamepadUIManualDisplayScaleFactor(value); return true; }
                    return false;
                }
                const store = obj(g('settingsStore')) as { GetClientSetting?(k: string): unknown } | undefined;
                const pair = store?.GetClientSetting?.(key) as [unknown, ((v: unknown) => unknown) | undefined] | undefined;
                if (typeof pair?.[1] !== 'function') return false;
                pair[1](value);
                return true;
            } catch { return false; }
        },
        firstController() {
            const c = controllerList()?.find(x => typeof x?.eControllerType === 'number' && typeof x?.nControllerIndex === 'number');
            return c ? { type: c.eControllerType as number, index: c.nControllerIndex as number } : null;
        },
    };
}

let shared: SettingsReaders | null = null;
let language: string | undefined;
/** The readers on Steam's globals and Game Glance's backend, made on first use. */
export function sharedSettingsReaders(): SettingsReaders {
    if (shared) return shared;
    void getSteamLanguage().then(l => { language = l; }).catch(() => undefined);
    const paired = callable<[], unknown>('get_bluetooth_devices');
    shared = createSettingsReaders(globalThis as unknown as Obj, {
        pairedDevices: () => paired(),
        controllerBatteries: () => statusState().controllers.map(c => ({ name: c.name, percent: c.percent })),
        language: () => language,
    }, 3000, () => findSteamExport((v: any) => typeof v?.GetState === 'function' && typeof v.RegisterForNotifyStateChanged === 'function' && String(v.GetState).includes('Gamescope.GetState#1')));
    return shared;
}
