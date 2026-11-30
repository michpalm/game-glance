import { describe, expect, it } from 'vitest';
import wow from '../fixtures/controller-wow-ally.json';
import { bindingText, editAddress, INPUT_ORDER, layoutSummary, newBinding, type ControllerConfig } from '../../src/controller/layoutModel';

// The WoW: Forever layout as Steam's controllerConfiguratorStore held it on the Ally (2026-11-28, read-only), the
// "Gamepad" default layout: every input a gamepad button, the lower back buttons A and X, no upper back buttons.
const config = wow as unknown as ControllerConfig;

describe('layoutSummary: Steam\'s View Layout, read from Steam\'s own layout (mockup 6A)', () => {
    const s = layoutSummary(config)!;
    it('the left and right columns, in Steam\'s order and with its glyphs', () => {
        expect(s.left.map(c => [c.glyph, c.text])).toEqual([['L1', 'Left Bumper'], ['L2', 'Left Trigger'], ['L4', ''], ['L5', 'A Button'], ['Select', 'Select']]);
        expect(s.right.map(c => [c.glyph, c.text])).toEqual([['R1', 'Right Bumper'], ['R2', 'Right Trigger'], ['R4', ''], ['R5', 'X Button'], ['Start', 'Start']]);
    });
    it('the sections under the drawing', () => {
        expect(s.sections.map(x => [x.title, x.rows.map(r => r.text)])).toEqual([
            ['Directional Pad', ['DPad Up', 'DPad Down', 'DPad Left', 'DPad Right']],
            ['Left Joystick', ['Joystick', 'Left Stick Click']],
            ['Gyro', []],
            ['Right Joystick', ['Joystick', 'Right Stick Click']],
            ['Face Buttons', ['A Button', 'B Button', 'X Button', 'Y Button']],
        ]);
    });
    it('the layout\'s name', () => expect(s.name).toBe('Gamepad'));
    it('Steam\'s own words when its localization has them', () => {
        const t = (token: string) => (token === '#GamepadKey_LeftBumper' ? 'Linker Bumper' : null);
        expect(layoutSummary(config, t)!.left[0].text).toBe('Linker Bumper');
    });
    it('nothing for a layout without sets (fails closed)', () => {
        expect(layoutSummary({ sets: [] } as unknown as ControllerConfig)).toBeNull();
        expect(layoutSummary(null)).toBeNull();
    });
});

describe('bindingText', () => {
    it('gamepad buttons, keyboard keys and mouse buttons by Steam\'s tables; else what Steam wrote', () => {
        expect(bindingText({ type: 3, gamepad_button: { button: 4 } })).toBe('B Button');
        expect(bindingText({ type: 1, keyboard_key: { key: 59 } })).toBe('F2');
        expect(bindingText({ type: 1, keyboard_key: { key: 4 } })).toBe('A Key');
        expect(bindingText({ type: 2, mouse_button: { button: 0 } })).toBe('Left Mouse Click');
        expect(bindingText({ type: 6, key_binding_data: { keys_bound_utf8: 'Jump' } })).toBe('Jump');
    });
});

describe('editing: the address Steam\'s editor uses for SetControllerInputBinding', () => {
    it('L5 (lower left back button): set, switches source, its input and the existing binding', () => {
        expect(editAddress(config, 'L5')).toEqual({ action_set_key: config.sets[0].key, action_set_layer_key: undefined, source_binding_key: 5,
            input_key: 55, activator_index: 0, binding_index: 0, modeid: 7, mode_shift: false, source_mode: 16 });
    });
    it('L4 has no binding yet: a new activator with a new binding (Steam: activator = count, binding -1)', () => {
        expect(editAddress(config, 'L4')).toMatchObject({ input_key: 57, activator_index: 0, binding_index: -1, modeid: 7 });
    });
    it('a new binding in Steam\'s own shape', () => {
        expect(newBinding({ kind: 'key', code: 59 })).toEqual({ type: 1, keyboard_key: { key: 59 } });
        expect(newBinding({ kind: 'gamepad', code: 4 })).toEqual({ type: 3, gamepad_button: { button: 4 } });
        expect(newBinding({ kind: 'mouse', code: 0 })).toEqual({ type: 2, mouse_button: { button: 0 } });
    });
});

describe('every editable input, in Steam\'s order', () => {
    it('the labels, then the D-pad and the face buttons; each with its binding', () => {
        expect(INPUT_ORDER).toEqual(['L1', 'L2', 'L4', 'L5', 'Select', 'R1', 'R2', 'R4', 'R5', 'Start', 'DUp', 'DDown', 'DLeft', 'DRight', 'A', 'B', 'X', 'Y']);
        const all = layoutSummary(config)!.all;
        expect(all.map(c => c.id)).toEqual(INPUT_ORDER);
        expect(all.find(c => c.id === 'DUp')).toMatchObject({ glyph: 'D-pad Up', text: 'DPad Up' });
        expect(all.find(c => c.id === 'Y')).toMatchObject({ glyph: 'Y', text: 'Y Button' });
    });
    it('the D-pad and face buttons have Steam\'s addresses too', () => {
        expect(editAddress(config, 'A')).toMatchObject({ source_binding_key: 4, input_key: 12, modeid: 0, source_mode: 3, binding_index: 0 });
        expect(editAddress(config, 'DLeft')).toMatchObject({ source_binding_key: 13, input_key: 7, modeid: 9 });
    });
    it('the D-pad and face rows under the drawing name their input, to open it', () => {
        const s = layoutSummary(config)!;
        expect(s.sections[0].rows.map(r => r.id)).toEqual(['DUp', 'DDown', 'DLeft', 'DRight']);
        expect(s.sections[4].rows.map(r => r.id)).toEqual(['A', 'B', 'X', 'Y']);
    });
});
