import { minutes } from './settingsGlance';
import type { EntryKey } from './settingsModel';

/**
 * The Settings panels' own controls (Michael, 2026-11-28: "Settings Panels Round 2", style A1, Display, Sound and Power
 * first): each row is one of Steam's client settings, read from settingsStore.m_ClientSettings and changed through
 * Steam's own setter. Which settings, their choices and limits are those Steam's own settings pages use (sp.js on the PS5).
 * A setting Steam lacks, or holds with an unexpected type, gets no row. Pure.
 */
/** invert: Steam stores the opposite ("disable_…"); value is what the switch shows, the write flips it back. */
export interface ToggleRow { kind: 'toggle'; key: string; label: string; sub?: string; value: boolean; invert?: true }
export interface ChoiceRow { kind: 'choice'; key: string; label: string; sub?: string; value: number; options: { value: number; label: string }[]; index: number }
/** A slider over choices (the refresh rate: Michael, 2026-11-28, as Steam's own control): same fields as a picker. */
export interface SliderRow extends Omit<ChoiceRow, 'kind'> { kind: 'slider' }
export type EditRow = { kind: 'heading'; text: string } | ToggleRow | ChoiceRow | SliderRow;
export interface DeviceFlags {
    battery: boolean;
    /** The display's own refresh rates (Steam's Gamescope service), when Steam can switch them. */
    refreshRates?: number[];
    /** Steam's Gamescope service says the display can show HDR; the HDR switch only then, as Steam's page. */
    hdrCapable?: boolean;
    /** settingsStore.m_Settings: the UI scale (bDisplayIsUsingAutoScale, flCurrent/Min/Max/AutoDisplayScaleFactor). */
    settings?: Record<string, unknown>;
}

type Spec = { heading: string } | { toggle: string; label: string; sub?: string; battery?: true; invert?: true }
    | { choice: string; label: string; options: { value: number; label: string }[]; battery?: true; format?: (v: number) => string };

/** Steam's sleep and screensaver times (sp.js: [60, 300, 900, 1800, 3600] and Never). */
const IDLE = [0, 60, 300, 900, 1800, 3600].map(value => ({ value, label: minutes(value)! }));
/** Steam's controller turn-off times (sp.js: Never is 9999, then minutes). */
const PAD_OFF = [{ value: 9999, label: 'Never' }, ...[5, 10, 15, 30, 60, 120].map(m => ({ value: m, label: minutes(m * 60)! }))];

const SPECS: Partial<Record<EntryKey, Spec[]>> = {
    display: [
        { heading: 'Picture' },
        { toggle: 'gamescope_hdr_enabled', label: 'HDR', sub: 'For games that support it' },
        { toggle: 'gamescope_use_game_refresh_rate_in_steam', label: "Use the game's refresh rate in Steam" },
        { toggle: 'gamescope_allow_tearing', label: 'Allow tearing', sub: 'Lower latency, may tear' },
    ],
    sound: [
        { heading: "Steam's sounds" },
        { toggle: 'enable_ui_sounds', label: 'UI sounds' },
        { toggle: 'enable_screenshot_sound', label: 'Screenshot sound' },
        { toggle: 'achievement_notification_sound', label: 'Achievement sound' },
        { toggle: 'play_sound_on_toast', label: 'Notification sound' },
        { toggle: 'controllerconnect_notification_sound', label: 'Controller connect sound' },
        { heading: 'Accessibility' },
        { toggle: 'accessibility_mono_audio', label: 'Mono audio' },
    ],
    power: [
        { heading: 'Sleep' },
        { choice: 'system_idle_suspend_ac_sec', label: 'Sleep after (plugged in)', options: IDLE },
        { choice: 'system_idle_suspend_battery_sec', label: 'Sleep after (on battery)', options: IDLE, battery: true },
        { choice: 'system_idle_screensaver_ac_sec', label: 'Screensaver after (plugged in)', options: IDLE },
        { choice: 'system_idle_screensaver_battery_sec', label: 'Screensaver after (on battery)', options: IDLE, battery: true },
        { toggle: 'steamos_charge_limit_enabled', label: 'Charge limit', sub: 'Stops charging before full, for the battery', battery: true },
        { heading: 'TV' },
        { toggle: 'steamos_cec_suspend_tv', label: 'Turn off the TV when sleeping', sub: 'HDMI-CEC' },
        { toggle: 'steamos_cec_suspend_device', label: 'Sleep when the TV turns off', sub: 'HDMI-CEC' },
        { heading: 'Controllers and downloads' },
        { choice: 'controller_power_off_timeout', label: 'Controllers turn off after', options: PAD_OFF },
        { toggle: 'system_enable_low_power_downloads', label: 'Download while asleep' },
    ],
    // The other six (Michael, 2026-11-28: "the panels in B sound good"); choices as Steam's pages (sp.js).
    controllers: [
        { heading: 'Support' },
        { choice: 'controller_ps_support', label: 'PlayStation controllers', options: [{ value: 0, label: 'Off' }, { value: 1, label: 'In games without PlayStation support' }, { value: 2, label: 'Always' }] },
        { toggle: 'controller_xbox_support', label: 'Xbox extended support' },
        { toggle: 'controller_switch_support', label: 'Nintendo Switch support' },
        { toggle: 'controller_generic_support', label: 'Generic controllers' },
        { heading: 'Behaviour' },
        { toggle: 'controller_guide_button_focus_steam', label: 'Guide button focuses Steam' },
        { toggle: 'controller_combine_nintendo_joycons', label: 'Combine Joy-Cons' },
        { choice: 'controller_power_off_timeout', label: 'Turn off after', options: PAD_OFF },
    ],
    ingame: [
        { heading: 'Screenshots' },
        { toggle: 'enable_screenshot_notification', label: 'Screenshot notification' },
        { toggle: 'enable_screenshot_sound', label: 'Screenshot sound' },
        { toggle: 'save_uncompressed_screenshots', label: 'Save uncompressed copies' },
        { heading: 'While playing' },
        { toggle: 'screensaver_while_ingame', label: 'Screensaver while in game' },
    ],
    recording: [
        { heading: 'Recording' },
        { choice: 'gamerecording_background_mode', label: 'Record', options: [{ value: 0, label: 'Off' }, { value: 1, label: 'In the background' }, { value: 2, label: 'Manually' }] },
        { choice: 'gamerecording_max_fps', label: 'Frame rate', options: [30, 60].map(v => ({ value: v, label: `${v} fps` })), format: v => `${v} fps` },
        { heading: 'Microphone' },
        { toggle: 'gamerecording_force_mic_mono', label: 'Microphone in mono' },
        { toggle: 'gamerecording_automatic_gain_control', label: 'Automatic gain control' },
    ],
    downloads: [
        { heading: 'Downloads' },
        { toggle: 'download_while_app_running', label: 'Download while playing' },
        { toggle: 'download_throttle_while_streaming', label: 'Slow down while streaming' },
        { toggle: 'download_rate_bits_per_s', label: 'Show speed in bits per second' },
        { heading: 'Shaders' },
        { toggle: 'enable_shader_precache', label: 'Shader pre-caching' },
        { toggle: 'enable_shader_background_processing', label: 'Process shaders in the background' },
    ],
    notifications: [
        { heading: 'All' },
        { toggle: 'disable_all_toasts', label: 'Show notifications', invert: true },
        { toggle: 'disable_toasts_in_game', label: 'Show them while in game', invert: true },
        { toggle: 'play_sound_on_toast', label: 'Play a sound' },
        { heading: 'By kind' },
        { toggle: 'achievement_notification_toast', label: 'Achievements' },
        { toggle: 'enable_screenshot_notification', label: 'Screenshots' },
        { toggle: 'controllerconnect_notification_toast', label: 'Controller connected' },
        { toggle: 'controller_low_battery_notification_toast', label: 'Controller battery low' },
        { toggle: 'show_family_sharing_notifications', label: 'Family sharing' },
    ],
    interface: [
        { heading: 'Library' },
        { toggle: 'library_low_bandwidth_mode', label: 'Low bandwidth mode' },
        { toggle: 'library_low_perf_mode', label: 'Low performance mode' },
        { toggle: 'library_disable_community_content', label: 'Hide community content' },
    ],
};

export function editRows(entry: EntryKey, client: Record<string, unknown>, flags: DeviceFlags): EditRow[] {
    const out: EditRow[] = [];
    let heading: string | null = null;
    for (const spec of SPECS[entry] ?? []) {
        if ('heading' in spec) { heading = spec.heading; continue; }
        if (spec.battery && !flags.battery) continue;
        if ('toggle' in spec && spec.toggle === 'gamescope_hdr_enabled' && flags.hdrCapable !== true) continue;
        let row: EditRow | null = null;
        if ('toggle' in spec) {
            const v = client[spec.toggle];
            if (typeof v === 'boolean') row = { kind: 'toggle', key: spec.toggle, label: spec.label, ...(spec.sub ? { sub: spec.sub } : {}), value: spec.invert ? !v : v, ...(spec.invert ? { invert: true as const } : {}) };
        } else {
            const v = client[spec.choice];
            if (typeof v === 'number' && Number.isFinite(v)) {
                // Steam keeps a time it does not list (set elsewhere) as a choice of its own; so does the panel.
                const options = spec.options.some(o => o.value === v) ? spec.options
                    : [...spec.options, { value: v, label: spec.format ? spec.format(v) : minutes(spec.choice === 'controller_power_off_timeout' ? v * 60 : v) ?? String(v) }].sort((a, b) => order(a.value, spec) - order(b.value, spec));
                row = { kind: 'choice', key: spec.choice, label: spec.label, value: v, options, index: options.findIndex(o => o.value === v) };
            }
        }
        if (!row) continue;
        if (heading) { out.push({ kind: 'heading', text: heading }); heading = null; }
        out.push(row);
    }
    return entry === 'display' ? displayExtras(out, client, flags) : out;
}
const fin = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

/** Display's refresh rate (after HDR) and its Size section: Steam's own Display page controls (sp.js). */
function displayExtras(rows: EditRow[], client: Record<string, unknown>, flags: DeviceFlags): EditRow[] {
    const out = [...rows];
    const rates = [...new Set((flags.refreshRates ?? []).filter(r => Number.isFinite(r) && r > 0))].sort((a, b) => a - b);
    const current = fin(client.gamescope_display_refresh_rate);
    if (rates.length > 1 && current !== null) {
        const options = (rates.includes(current) ? rates : [...rates, current].sort((a, b) => a - b)).map(value => ({ value, label: `${value} Hz` }));
        const rate: SliderRow = { kind: 'slider', key: 'gamescope_display_refresh_rate', label: 'Refresh rate', value: current, options, index: options.findIndex(o => o.value === current) };
        const hdr = out.findIndex(r => r.kind === 'toggle' && r.key === 'gamescope_hdr_enabled');
        const picture = out.findIndex(r => r.kind === 'heading' && r.text === 'Picture');
        if (hdr >= 0) out.splice(hdr + 1, 0, rate);
        else if (picture >= 0) out.splice(picture + 1, 0, rate);
        else out.unshift({ kind: 'heading', text: 'Picture' }, rate);
    }
    const st = flags.settings ?? {};
    const auto = st.bDisplayIsUsingAutoScale;
    if (typeof auto === 'boolean') {
        out.push({ kind: 'heading', text: 'Size' }, { kind: 'toggle', key: 'ui:auto-scale', label: 'Scale automatically', sub: 'Steam picks the size for this screen', value: auto });
        const min = fin(st.flMinDisplayScaleFactor), max = fin(st.flMaxDisplayScaleFactor), autoAt = fin(st.flAutoDisplayScaleFactor), now = fin(st.flCurrentDisplayScaleFactor);
        if (!auto && min !== null && max !== null && autoAt !== null && now !== null && max > min && autoAt > min) {
            // Steam's slider: from min to max in tenths of (auto - min).
            const step = (autoAt - min) / 10, count = Math.min(200, Math.floor((max - min) / step + 1e-6));
            const values = Array.from({ length: count + 1 }, (_, i) => Math.round((min + i * step) * 1000) / 1000);
            if (values[values.length - 1] < max - 1e-6) values.push(max);
            const index = values.reduce((best, v, i) => (Math.abs(v - now) < Math.abs(values[best] - now) ? i : best), 0);
            const options = values.map(value => ({ value, label: `${Math.round(value * 100)}%` }));
            out.push({ kind: 'choice', key: 'ui:scale', label: 'Size', value: values[index], options, index });
        }
    }
    return out;
}

/** Never first, then shortest to longest. */
const order = (value: number, spec: { choice: string }) => (value === 0 || (spec.choice === 'controller_power_off_timeout' && value === 9999) ? -1 : value);

/** The value one step left (-1) or right (1) of the current choice; null at either end. */
export function stepChoice(row: ChoiceRow, dir: -1 | 1): number | null {
    const next = row.index + dir;
    return next >= 0 && next < row.options.length ? row.options[next].value : null;
}
