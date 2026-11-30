import { describe, expect, it, vi } from 'vitest';
import { controllerStore } from '../../src/menu/steam/controllerStore';

const fake = (extra: Record<string, unknown> = {}) => ({
    m_appId: 10, m_controllerList: [{ nControllerIndex: 15 }], EditingConfiguration: { sets: [{ key: 'Default' }], modes: [] },
    EnsureEditingConfiguration: vi.fn(), SetControllerInputBinding: vi.fn(), ...extra,
});

describe('controllerStore: Steam\'s controllerConfiguratorStore, every read and call guarded', () => {
    it('loads the game\'s layout the way Steam\'s in-game Controller tab does', () => {
        const s = fake();
        expect(controllerStore(() => s).ensure(10)).toBe(true);
        expect(s.EnsureEditingConfiguration).toHaveBeenCalledWith(10, 15);
    });
    it('hands out the layout only when Steam holds this game\'s', () => {
        expect(controllerStore(() => fake()).layout(10)).toEqual({ sets: [{ key: 'Default' }], modes: [] });
        expect(controllerStore(() => fake()).layout(11)).toBeNull();
        expect(controllerStore(() => fake({ EditingConfiguration: undefined })).layout(10)).toBeNull();
    });
    it('changes a binding through Steam\'s own method, with Steam\'s address and the new binding', () => {
        const s = fake();
        const address = { action_set_key: 'Default', source_binding_key: 5, input_key: 56, activator_index: 0, binding_index: 0, modeid: 7, mode_shift: false, source_mode: 16 };
        expect(controllerStore(() => s).setBinding(10, address, { type: 1, keyboard_key: { key: 59 } })).toBe(true);
        expect(s.SetControllerInputBinding).toHaveBeenCalledWith(10, { ...address, new_binding: { type: 1, keyboard_key: { key: 59 } } });
    });
    it('is available only with Steam\'s editor and its methods', () => {
        expect(controllerStore(() => fake()).available()).toBe(true);
        expect(controllerStore(() => undefined).available()).toBe(false);
        expect(controllerStore(() => fake({ SetControllerInputBinding: undefined })).available()).toBe(false);
    });
    it('does nothing, and says so, when Steam lacks the store, a method, a controller, or it throws', () => {
        expect(controllerStore(() => undefined).ensure(10)).toBe(false);
        expect(controllerStore(() => fake({ EnsureEditingConfiguration: undefined })).ensure(10)).toBe(false);
        expect(controllerStore(() => fake({ m_controllerList: [] })).ensure(10)).toBe(false);
        expect(controllerStore(() => fake({ SetControllerInputBinding: () => { throw new Error('x'); } })).setBinding(10, {} as never, { type: 1 })).toBe(false);
        expect(controllerStore(() => fake({ m_appId: 11 })).setBinding(10, {} as never, { type: 1 })).toBe(false);
    });
});
