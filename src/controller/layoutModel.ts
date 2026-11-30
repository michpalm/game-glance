import { GAMEPAD_BUTTONS, KEYBOARD_KEYS, MOUSE_BUTTONS } from './steamTables';

/**
 * The in-game controller editor's model (spec docs/superpowers/specs/2026-11-28-ingame-controller-editor.md, mockup 6A):
 * Steam's layout as its controllerConfiguratorStore holds it (`EditingConfiguration`), turned into Steam's View Layout
 * (the labels around the drawing and the sections under it), and the address Steam's own editor passes to
 * SetControllerInputBinding to change one of them. Pure; reads nothing outside its arguments.
 */
export interface SteamBinding {
    type: number;
    key_binding_data?: { keys_bound_utf8?: string };
    keyboard_key?: { key: number };
    mouse_button?: { button: number };
    gamepad_button?: { button: number };
}
interface Activator { activation: number; bindings?: SteamBinding[] }
interface Input { key: number; activators?: Activator[] }
interface Mode { mode: number; modeid: number; inputs: Input[] }
interface SourceBinding { key: number; active_group?: { mode: number; modeid: number } }
export interface ControllerConfig {
    display_name?: string;
    sets: { key: string; source_bindings?: SourceBinding[] }[];
    modes: Mode[];
}
/** Steam's localization (LocalizationManager), null when it lacks the token. */
export type Localize = (token: string) => string | null;

// Steam's input sources and the inputs of its "switches" group (its KP and JP tables).
const SRC = { switches: 5, abxy: 4, joystick: 3, leftTrigger: 6, rightTrigger: 7, rightJoystick: 12, dpad: 13, gyro: 10 } as const;
const BINDING = { none: 0, key: 1, mouse: 2, gamepad: 3, wheel: 4, modeShift: 5, gameAction: 6, controllerAction: 7 } as const;
const TRIGGER_PULL = 13; // a trigger's (and a stick's) "Click" input: the full pull / the stick press

export type CalloutId = 'L1' | 'L2' | 'L4' | 'L5' | 'Select' | 'R1' | 'R2' | 'R4' | 'R5' | 'Start' | 'DUp' | 'DDown' | 'DLeft' | 'DRight' | 'A' | 'B' | 'X' | 'Y';
/** Where each label of Steam's View Layout reads from: source and input. L4/R4 are the upper back buttons. */
const CALLOUTS: Record<CalloutId, { source: number; input: number }> = {
    L1: { source: SRC.switches, input: 53 }, L2: { source: SRC.leftTrigger, input: TRIGGER_PULL },
    L4: { source: SRC.switches, input: 57 }, L5: { source: SRC.switches, input: 55 }, Select: { source: SRC.switches, input: 51 },
    R1: { source: SRC.switches, input: 54 }, R2: { source: SRC.rightTrigger, input: TRIGGER_PULL },
    R4: { source: SRC.switches, input: 58 }, R5: { source: SRC.switches, input: 56 }, Start: { source: SRC.switches, input: 52 },
    // The D-pad's directions and the face buttons (Steam's JP table: Dpad_N/S/W/E, Button_A/B/X/Y).
    DUp: { source: SRC.dpad, input: 1 }, DDown: { source: SRC.dpad, input: 5 }, DLeft: { source: SRC.dpad, input: 7 }, DRight: { source: SRC.dpad, input: 3 },
    A: { source: SRC.abxy, input: 12 }, B: { source: SRC.abxy, input: 10 }, X: { source: SRC.abxy, input: 11 }, Y: { source: SRC.abxy, input: 9 },
};
const GLYPHS: Partial<Record<CalloutId, string>> = { DUp: 'D-pad Up', DDown: 'D-pad Down', DLeft: 'D-pad Left', DRight: 'D-pad Right' };
/** Every input the page edits, in Steam's View Layout order. */
export const INPUT_ORDER: CalloutId[] = ['L1', 'L2', 'L4', 'L5', 'Select', 'R1', 'R2', 'R4', 'R5', 'Start', 'DUp', 'DDown', 'DLeft', 'DRight', 'A', 'B', 'X', 'Y'];
const LEFT: CalloutId[] = ['L1', 'L2', 'L4', 'L5', 'Select'];
const RIGHT: CalloutId[] = ['R1', 'R2', 'R4', 'R5', 'Start'];

/** Steam's source mode names for the sticks (its qP table); only those the summary shows by name. */
const MODE_NAMES: Record<number, [string, string]> = {
    6: ['#ControllerConfigurator_SourceMode_JoystickMove_Title', 'Joystick'],
    7: ['#ControllerConfigurator_SourceMode_JoystickMouse_Title', 'Joystick Mouse'],
    8: ['#ControllerConfigurator_SourceMode_JoystickCamera_Title', 'Joystick Camera'],
    17: ['#ControllerConfigurator_SourceMode_FlickStick_Title', 'Flick Stick'],
    1: ['#ControllerConfigurator_SourceMode_Dpad_Title', 'Directional Pad'],
    12: ['#ControllerConfigurator_SourceMode_MouseJoystick_Title', 'As Joystick'],
};

export interface Callout { id: CalloutId; glyph: string; text: string }
export interface SectionRow { glyph?: string; text: string; /** The input this row opens (the D-pad's and face buttons' rows). */ id?: CalloutId }
export interface LayoutSummary { name: string; left: Callout[]; right: Callout[]; /** Every editable input, in INPUT_ORDER. */ all: Callout[]; sections: { title: string; rows: SectionRow[] }[] }

const say = (t: Localize | undefined, token: string, english: string) => t?.(token) ?? english;

export function bindingText(b: SteamBinding, t?: Localize): string {
    const table = b.type === BINDING.key ? [KEYBOARD_KEYS, b.keyboard_key?.key] as const
        : b.type === BINDING.mouse ? [MOUSE_BUTTONS, b.mouse_button?.button] as const
        : b.type === BINDING.gamepad ? [GAMEPAD_BUTTONS, b.gamepad_button?.button] as const : null;
    const hit = table && typeof table[1] === 'number' ? table[0][table[1]] : undefined;
    if (hit) return say(t, hit[0], hit[1]);
    return b.key_binding_data?.keys_bound_utf8 ?? '';
}

function group(config: ControllerConfig, source: number): { sb: SourceBinding; mode: Mode } | null {
    const sb = config.sets[0]?.source_bindings?.find(s => s.key === source);
    const mode = sb?.active_group && config.modes.find(m => m.modeid === sb.active_group!.modeid);
    return sb && mode ? { sb, mode } : null;
}
/** The input's first binding (regular press first, as Steam's summary). */
function firstBinding(config: ControllerConfig, source: number, input: number): SteamBinding | null {
    const g = group(config, source);
    const acts = g?.mode.inputs.find(i => i.key === input)?.activators ?? [];
    const act = acts.find(a => a.activation === 1) ?? acts[0];
    return act?.bindings?.[0] ?? null;
}

export function layoutSummary(config: ControllerConfig | null | undefined, t?: Localize): LayoutSummary | null {
    if (!config || !Array.isArray(config.sets) || config.sets.length === 0 || !Array.isArray(config.modes)) return null;
    const callout = (id: CalloutId): Callout => {
        const { source, input } = CALLOUTS[id];
        const b = firstBinding(config, source, input);
        return { id, glyph: GLYPHS[id] ?? id, text: b ? bindingText(b, t) : '' };
    };
    const rowsOf = (source: number, inputs: number[]) => inputs.map(i => firstBinding(config, source, i)).filter((b): b is SteamBinding => !!b).map(b => ({ text: bindingText(b, t) }));
    const editable = (ids: CalloutId[]): SectionRow[] => ids.map(callout).filter(c => c.text !== '').map(c => ({ text: c.text, id: c.id }));
    const stick = (source: number): SectionRow[] => {
        const g = group(config, source);
        if (!g) return [];
        const name = MODE_NAMES[g.mode.mode];
        return [...(name ? [{ text: say(t, name[0], name[1]) }] : []), ...rowsOf(source, [TRIGGER_PULL])];
    };
    return {
        name: config.display_name ?? '',
        left: LEFT.map(callout), right: RIGHT.map(callout), all: INPUT_ORDER.map(callout),
        sections: [
            { title: say(t, '#ControllerConfigurator_Source_DPad_Title', 'Directional Pad'), rows: editable(['DUp', 'DDown', 'DLeft', 'DRight']) },
            { title: say(t, '#ControllerConfigurator_Source_Joystick_Title', 'Left Joystick'), rows: stick(SRC.joystick) },
            { title: say(t, '#ControllerConfigurator_Source_Gyro_Title', 'Gyro'), rows: group(config, SRC.gyro) ? stick(SRC.gyro) : [] },
            { title: say(t, '#ControllerConfigurator_Source_RightJoystick_Title', 'Right Joystick'), rows: stick(SRC.rightJoystick) },
            { title: say(t, '#ControllerConfigurator_Source_ABXY_Title', 'Face Buttons'), rows: editable(['A', 'B', 'X', 'Y']) },
        ],
    };
}

/** What Steam's editor passes to SetControllerInputBinding for this label (its n8 helper plus source_mode). */
export function editAddress(config: ControllerConfig, id: CalloutId) {
    const { source, input } = CALLOUTS[id];
    const g = group(config, source);
    if (!g) return null;
    const acts = g.mode.inputs.find(i => i.key === input)?.activators ?? [];
    const at = acts.findIndex(a => a.activation === 1 && (a.bindings?.length ?? 0) > 0);
    return {
        action_set_key: config.sets[0].key, action_set_layer_key: undefined, source_binding_key: source, input_key: input,
        // Replace the regular press's first binding; with none, Steam adds a new activator at the end with a new binding.
        activator_index: at >= 0 ? at : acts.length, binding_index: at >= 0 ? 0 : -1,
        modeid: g.mode.modeid, mode_shift: false, source_mode: g.mode.mode,
    };
}

export type BindingChoice = { kind: 'key' | 'gamepad' | 'mouse'; code: number };
/** A new binding in Steam's own shape (its nW, rAn and Lkn helpers). */
export function newBinding(c: BindingChoice): SteamBinding {
    if (c.kind === 'key') return { type: BINDING.key, keyboard_key: { key: c.code } };
    if (c.kind === 'gamepad') return { type: BINDING.gamepad, gamepad_button: { button: c.code } };
    return { type: BINDING.mouse, mouse_button: { button: c.code } };
}
