import { describe, expect, it } from 'vitest';
import { editRows, stepChoice, type ChoiceRow } from '../../src/settings/editRows';

// Michael, 2026-11-28 (Settings Panels Round 2): A1 pickers and switches in the panel, Display, Sound and Power first.
// Settings and choices as Steam's own pages use them (sp.js on the PS5).
const PS5 = { gamescope_hdr_enabled: true, gamescope_use_game_refresh_rate_in_steam: true, gamescope_allow_tearing: false, enable_ui_sounds: true,
    accessibility_mono_audio: false, enable_screenshot_sound: true, achievement_notification_sound: true, play_sound_on_toast: true,
    controllerconnect_notification_sound: false, system_idle_suspend_ac_sec: 0, system_idle_suspend_battery_sec: 900, system_idle_screensaver_ac_sec: 0,
    system_idle_screensaver_battery_sec: 0, steamos_cec_suspend_tv: true, steamos_cec_suspend_device: true, controller_power_off_timeout: 15,
    system_enable_low_power_downloads: true, steamos_charge_limit_enabled: false };

describe('editRows', () => {
    it('Display: HDR, the game\'s refresh rate, tearing, under Picture', () => {
        const rows = editRows('display', PS5, { battery: false, hdrCapable: true });
        expect(rows.map(r => r.kind === 'heading' ? `# ${r.text}` : `${r.key}=${String(r.value)}`)).toEqual([
            '# Picture', 'gamescope_hdr_enabled=true', 'gamescope_use_game_refresh_rate_in_steam=true', 'gamescope_allow_tearing=false',
        ]);
    });
    it('Sound: Steam\'s sounds, then mono audio', () => {
        const rows = editRows('sound', PS5, { battery: false });
        expect(rows.filter(r => r.kind !== 'heading').map(r => r.kind !== 'heading' && r.label)).toEqual([
            'UI sounds', 'Screenshot sound', 'Achievement sound', 'Notification sound', 'Controller connect sound', 'Mono audio',
        ]);
    });
    it('Power: plugged-in sleep and screensaver without a battery; battery rows and charge limit only with one', () => {
        const keys = (battery: boolean) => editRows('power', PS5, { battery }).filter(r => r.kind !== 'heading').map(r => r.kind !== 'heading' && r.key);
        expect(keys(false)).toEqual(['system_idle_suspend_ac_sec', 'system_idle_screensaver_ac_sec', 'steamos_cec_suspend_tv', 'steamos_cec_suspend_device',
            'controller_power_off_timeout', 'system_enable_low_power_downloads']);
        expect(keys(true)).toEqual(['system_idle_suspend_ac_sec', 'system_idle_suspend_battery_sec', 'system_idle_screensaver_ac_sec', 'system_idle_screensaver_battery_sec',
            'steamos_charge_limit_enabled', 'steamos_cec_suspend_tv', 'steamos_cec_suspend_device', 'controller_power_off_timeout', 'system_enable_low_power_downloads']);
    });
    it('sleep picks Steam\'s own times (Never, 1, 5, 15, 30 min, 1 h), and keeps an odd current value as a choice', () => {
        const sleep = editRows('power', { ...PS5, system_idle_suspend_ac_sec: 120 }, { battery: false }).find(r => r.kind === 'choice' && r.key === 'system_idle_suspend_ac_sec') as ChoiceRow;
        expect(sleep.options.map(o => o.label)).toEqual(['Never', '1 min', '2 min', '5 min', '15 min', '30 min', '1 h']);
        expect(sleep.options[sleep.index].value).toBe(120);
        const pad = editRows('power', PS5, { battery: false }).find(r => r.kind === 'choice' && r.key === 'controller_power_off_timeout') as ChoiceRow;
        expect(pad.options.map(o => o.label)).toEqual(['Never', '5 min', '10 min', '15 min', '30 min', '1 h', '2 h']);
        expect(pad.options[pad.index].value).toBe(15);
    });
    it('leaves out a setting Steam doesn\'t have, or has with an unexpected type', () => {
        const { gamescope_hdr_enabled: _gone, ...noHdr } = PS5;
        expect(editRows('display', { ...noHdr, gamescope_allow_tearing: 'x' }, { battery: false, hdrCapable: true }).filter(r => r.kind !== 'heading').map(r => r.kind !== 'heading' && r.key)).toEqual(['gamescope_use_game_refresh_rate_in_steam']);
        expect(editRows('display', {}, { battery: false })).toEqual([]);
        expect(editRows('family', PS5, { battery: false })).toEqual([]);
    });
});

describe('stepChoice', () => {
    it('moves left or right through the choices, stopping at the ends', () => {
        const row = editRows('power', PS5, { battery: false }).find(r => r.kind === 'choice' && r.key === 'controller_power_off_timeout') as ChoiceRow;
        expect(stepChoice(row, 1)).toBe(30);
        expect(stepChoice(row, -1)).toBe(10);
        expect(stepChoice({ ...row, index: row.options.length - 1 }, 1)).toBeNull();
        expect(stepChoice({ ...row, index: 0 }, -1)).toBeNull();
    });
});

// Display's refresh rate and scale (2026-11-28), as Steam's Display page does them (sp.js): the refresh rate is the
// gamescope_display_refresh_rate setting over the display's own supported rates; the UI scale is Steam's Window calls,
// Auto on or off, and a manual size from flMinDisplayScaleFactor to flMaxDisplayScaleFactor in tenths of (auto - min).
describe('Display: refresh rate and scale', () => {
    const display = { flMinDisplayScaleFactor: 0.5, flMaxDisplayScaleFactor: 2.5, flAutoDisplayScaleFactor: 1.5, flCurrentDisplayScaleFactor: 1.5, bDisplayIsUsingAutoScale: true };
    it('offers the display\'s own refresh rates as a picker, under Picture, when Steam can switch them', () => {
        const rows = editRows('display', { ...PS5, gamescope_display_refresh_rate: 120 }, { battery: false, hdrCapable: true, refreshRates: [60, 120, 100], settings: display });
        expect(rows.findIndex(r => r.kind === 'slider' && r.key === 'gamescope_display_refresh_rate')).toBe(rows.findIndex(r => r.kind === 'toggle' && r.key === 'gamescope_hdr_enabled') + 1);
        const rate = rows.find(r => r.kind === 'slider' && r.key === 'gamescope_display_refresh_rate') as unknown as ChoiceRow; // a slider (Michael 2026-11-28), over the same choices
        expect(rate.options.map(o => o.label)).toEqual(['60 Hz', '100 Hz', '120 Hz']);
        expect(rate.options[rate.index].value).toBe(120);
        expect(editRows('display', { ...PS5, gamescope_display_refresh_rate: 120 }, { battery: false, refreshRates: [60], settings: display }).some(r => r.kind === 'slider' && r.key === 'gamescope_display_refresh_rate')).toBe(false);
    });
    it('Size: Scale automatically on hides the manual size; off shows it in Steam\'s steps', () => {
        const auto = editRows('display', PS5, { battery: false, settings: display });
        expect(auto.filter(r => r.kind !== 'heading').map(r => r.kind !== 'heading' && r.key).slice(-1)).toEqual(['ui:auto-scale']);
        const manual = editRows('display', PS5, { battery: false, settings: { ...display, bDisplayIsUsingAutoScale: false, flCurrentDisplayScaleFactor: 1.2 } });
        const size = manual.find(r => r.kind === 'choice' && r.key === 'ui:scale') as ChoiceRow;
        expect(size.options[0]).toEqual({ value: 0.5, label: '50%' });
        expect(size.options[size.options.length - 1]).toEqual({ value: 2.5, label: '250%' });
        expect(size.options.length).toBe(21); // (2.5 - 0.5) / ((1.5 - 0.5) / 10) + 1
        expect(size.options[size.index].label).toBe('120%');
    });
});

describe('HDR only where the display can do it (Ally 2026-11-28: its internal screen showed the switch)', () => {
    it('shows the HDR switch only when Steam says the display is HDR-capable, as Steam\'s page does', () => {
        const has = (hdrCapable?: boolean) => editRows('display', PS5, { battery: false, hdrCapable }).some(r => r.kind === 'toggle' && r.key === 'gamescope_hdr_enabled');
        expect([has(true), has(false), has(undefined)]).toEqual([true, false, false]);
    });
});

describe('refresh rate without HDR (the Ally)', () => {
    it('comes first under Picture', () => {
        const rows = editRows('display', { ...PS5, gamescope_display_refresh_rate: 120 }, { battery: true, hdrCapable: false, refreshRates: [60, 120] });
        expect(rows.slice(0, 2).map(r => r.kind === 'heading' ? r.text : r.key)).toEqual(['Picture', 'gamescope_display_refresh_rate']);
    });
});


// The other six panels (Michael, 2026-11-28: "the panels in B sound good"), settings and choices from Steam's own pages.
describe('Controllers, In-game, Game recording, Downloads, Notifications, Interface', () => {
    const c = { controller_ps_support: 1, controller_xbox_support: false, controller_switch_support: false, controller_generic_support: false,
        controller_guide_button_focus_steam: true, controller_combine_nintendo_joycons: false, controller_power_off_timeout: 15,
        screensaver_while_ingame: true, enable_screenshot_notification: true, enable_screenshot_sound: true, save_uncompressed_screenshots: false,
        gamerecording_background_mode: 0, gamerecording_max_fps: 60, gamerecording_force_mic_mono: false, gamerecording_automatic_gain_control: true,
        download_while_app_running: false, download_throttle_while_streaming: false, download_rate_bits_per_s: true, enable_shader_precache: true, enable_shader_background_processing: false,
        disable_all_toasts: false, disable_toasts_in_game: true, play_sound_on_toast: true, achievement_notification_toast: true, controllerconnect_notification_toast: true,
        controller_low_battery_notification_toast: true, show_family_sharing_notifications: true,
        library_low_bandwidth_mode: false, library_low_perf_mode: false, library_disable_community_content: false };
    const labels = (entry: Parameters<typeof editRows>[0]) => editRows(entry, c, { battery: false }).map(r => r.kind === 'heading' ? `# ${r.text}` : r.label);
    it('Controllers: PlayStation support as Steam\'s three choices, then the other kinds and behaviour', () => {
        expect(labels('controllers')).toEqual(['# Support', 'PlayStation controllers', 'Xbox extended support', 'Nintendo Switch support', 'Generic controllers',
            '# Behaviour', 'Guide button focuses Steam', 'Combine Joy-Cons', 'Turn off after']);
        const ps = editRows('controllers', c, { battery: false }).find(r => r.kind === 'choice' && r.key === 'controller_ps_support') as ChoiceRow;
        expect(ps.options.map(o => o.label)).toEqual(['Off', 'In games without PlayStation support', 'Always']);
        expect(ps.index).toBe(1);
    });
    it('In-game, Game recording, Downloads and Interface', () => {
        expect(labels('ingame')).toEqual(['# Screenshots', 'Screenshot notification', 'Screenshot sound', 'Save uncompressed copies', '# While playing', 'Screensaver while in game']);
        expect(labels('recording')).toEqual(['# Recording', 'Record', 'Frame rate', '# Microphone', 'Microphone in mono', 'Automatic gain control']);
        expect(labels('downloads')).toEqual(['# Downloads', 'Download while playing', 'Slow down while streaming', 'Show speed in bits per second', '# Shaders', 'Shader pre-caching', 'Process shaders in the background']);
        expect(labels('interface')).toEqual(['# Library', 'Low bandwidth mode', 'Low performance mode', 'Hide community content']);
        const rec = editRows('recording', c, { battery: false }).find(r => r.kind === 'choice' && r.key === 'gamerecording_background_mode') as ChoiceRow;
        expect(rec.options.map(o => o.label)).toEqual(['Off', 'In the background', 'Manually']);
    });
    it('Notifications: Steam stores "disable", the panel shows the switch the right way round', () => {
        const rows = editRows('notifications', c, { battery: false });
        expect(rows.map(r => r.kind === 'heading' ? `# ${r.text}` : `${r.label}=${String(r.value)}`)).toEqual(['# All', 'Show notifications=true', 'Show them while in game=false', 'Play a sound=true',
            '# By kind', 'Achievements=true', 'Screenshots=true', 'Controller connected=true', 'Controller battery low=true', 'Family sharing=true']);
        expect(rows.find(r => r.kind === 'toggle' && r.key === 'disable_all_toasts')).toMatchObject({ invert: true });
    });
});
