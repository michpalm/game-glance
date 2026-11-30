import { SLOT_INDEXES, type SlotIndex } from '../logic/infoSlots';

/** View ids Game Glance's settings push on the menu stack (from Navigate's Game Glance tile), and where focus returns when B leaves each one. */
export const GAME_GLANCE_VIEW = 'game-glance';
/** Navigate's Game Glance tile (NavigatePanel), which opens GAME_GLANCE_VIEW. */
export const GAME_GLANCE_TILE = 'navigate:game-glance';
export const HOME_ROW_VIEW = 'gg:home:row';
export const GAME_INFO_VIEW = 'gg:game-page:info';
export const VERSIONS_VIEW = 'gg:general:versions';
/** Quick settings' Wi-Fi page, opened from its Wi-Fi row (spec 2026-11-13-console-settings-design, Part 1). */
export const WIFI_VIEW = 'quick:wifi-page';
export const WIFI_ROW = 'quick:wifi';
/** In game › Achievements (mock-up "Achievement Sets"), opened from its tile; B returns to the tile. */
export const ACHIEVEMENTS_VIEW = 'in-game:achievements-page';
export const ACHIEVEMENTS_TILE = 'in-game:achievements';
/** In game › Controller (spec 2026-11-28-ingame-controller-editor, mockup 6A), opened from its tile; B returns to the tile. */
export const CONTROLLER_VIEW = 'in-game:controller-page';
export const CONTROLLER_TILE = 'in-game:controller';
/** Any game's Achievements page, opened straight from its game page's featured card (B closes the menu). */
const ACHIEVEMENTS_GAME_PREFIX = 'achievements:';
export const achievementsView = (appId: number) => `${ACHIEVEMENTS_GAME_PREFIX}${appId}`;
export function parseAchievementsView(viewId: string | undefined): number | null {
    const id = viewId?.startsWith(ACHIEVEMENTS_GAME_PREFIX) ? Number(viewId.slice(ACHIEVEMENTS_GAME_PREFIX.length)) : NaN;
    return Number.isInteger(id) && id > 0 && viewId === achievementsView(id) ? id : null;
}
/** A Wi-Fi network's own page (Disconnect, Join, Forget), by its access point key; B returns to its row. */
const WIFI_NETWORK_PREFIX = 'quick:wifi-network:';
export const wifiNetworkView = (key: string) => `${WIFI_NETWORK_PREFIX}${key}`;
export function parseWifiNetworkView(viewId: string | undefined): string | null {
    return viewId?.startsWith(WIFI_NETWORK_PREFIX) ? viewId.slice(WIFI_NETWORK_PREFIX.length) : null;
}

/** Quick settings › Bluetooth (2026-11-27): the list, a device's page (by Steam's device id) and Pair a new device. */
export const BLUETOOTH_VIEW = 'quick:bluetooth-page';
export const BLUETOOTH_ROW = 'quick:bluetooth';
export const BLUETOOTH_PAIR_VIEW = 'quick:bluetooth-pair';
const BLUETOOTH_DEVICE_PREFIX = 'quick:bluetooth-device:';
export const bluetoothDeviceView = (id: number) => `${BLUETOOTH_DEVICE_PREFIX}${id}`;
export function parseBluetoothDeviceView(viewId: string | undefined): number | null {
    const id = viewId?.startsWith(BLUETOOTH_DEVICE_PREFIX) ? Number(viewId.slice(BLUETOOTH_DEVICE_PREFIX.length)) : NaN;
    return Number.isInteger(id) && viewId === bluetoothDeviceView(id) ? id : null;
}

export function categoryView(id: string): string {
    return `gg:${id}`;
}

export function pluginFocusKey(name: string): string {
    return `plugins:${name}`;
}

/** The slot a game info picker view id names, or null when it is not exactly `${GAME_INFO_VIEW}:0|1|2|featured`. */
export function parseInfoView(viewId: string): SlotIndex | null {
    const prefix = `${GAME_INFO_VIEW}:`;
    if (!viewId.startsWith(prefix)) return null;
    return SLOT_INDEXES.find(slot => String(slot) === viewId.slice(prefix.length)) ?? null;
}

/** The focus key B returns to after leaving `viewId`, or null to keep the one the menu remembered. */
export function returnFocusKey(viewId: string | undefined): string | null {
    if (viewId === GAME_GLANCE_VIEW) return GAME_GLANCE_TILE;
    if (viewId === WIFI_VIEW) return WIFI_ROW;
    if (viewId === BLUETOOTH_VIEW) return BLUETOOTH_ROW;
    if (viewId === BLUETOOTH_PAIR_VIEW) return 'bluetooth:pair-new';
    const device = parseBluetoothDeviceView(viewId);
    if (device !== null) return `bluetooth:${device}`;
    if (viewId === ACHIEVEMENTS_VIEW) return ACHIEVEMENTS_TILE;
    if (viewId === CONTROLLER_VIEW) return CONTROLLER_TILE;
    const network = parseWifiNetworkView(viewId);
    if (network !== null) return `wifi:${network}`;
    if (viewId === HOME_ROW_VIEW) return 'gg:home:games';
    const slot = viewId === undefined ? null : parseInfoView(viewId);
    if (slot !== null) return `gg:game-page:slot:${slot}`;
    if (viewId === VERSIONS_VIEW) return 'gg:general:versions';
    const category = /^gg:([a-z-]+)$/.exec(viewId ?? '');
    return category ? `gg:card:${category[1]}` : null;
}
