import type { ControllerConfig, SteamBinding, editAddress } from '../../controller/layoutModel';

/**
 * Steam's controller editor (`controllerConfiguratorStore` in SharedJSContext; read in Steam's code on the Ally,
 * beta 2026-11-28). The in-game Controller page loads and edits a layout through Steam's own methods, so Steam keeps its
 * state and saves the layout as its own editor would. Every read and call is guarded: a missing store or method, or one
 * that throws, gives false/null and the page falls back to Steam's own Controller page.
 */
interface SteamControllerStore {
    m_appId?: unknown;
    m_controllerList?: unknown;
    EditingConfiguration?: unknown;
    EnsureEditingConfiguration?(appId: number, controllerIndex: number): void;
    SetControllerInputBinding?(appId: number, args: Record<string, unknown>): void;
}
type Address = NonNullable<ReturnType<typeof editAddress>>;

const steamStore = (): SteamControllerStore | undefined => (globalThis as { controllerConfiguratorStore?: SteamControllerStore }).controllerConfiguratorStore;

export function controllerStore(find: () => SteamControllerStore | undefined = steamStore) {
    const get = () => { try { return find(); } catch { return undefined; } };
    /** The controller Steam edits for: its first connected one (Steam's in-game tab uses the most recently active). */
    const controllerIndex = (s: SteamControllerStore): number | null => {
        const list = s.m_controllerList;
        const index = Array.isArray(list) ? (list[0] as { nControllerIndex?: unknown } | undefined)?.nControllerIndex : undefined;
        return typeof index === 'number' && Number.isInteger(index) ? index : null;
    };
    return {
        /** Steam's editor is there, with the methods this page uses. */
        available(): boolean {
            const s = get();
            return !!s && typeof s.EnsureEditingConfiguration === 'function' && typeof s.SetControllerInputBinding === 'function';
        },
        /** Asks Steam to load this game's layout (Steam's own in-game Controller tab does the same). */
        ensure(appId: number): boolean {
            const s = get();
            const index = s && controllerIndex(s);
            if (!s || index === null || index === undefined || typeof s.EnsureEditingConfiguration !== 'function') return false;
            try { s.EnsureEditingConfiguration(appId, index); return true; } catch { return false; }
        },
        /** The layout Steam holds, only when it is this game's. */
        layout(appId: number): ControllerConfig | null {
            const s = get();
            if (!s || s.m_appId !== appId) return null;
            try {
                const c = s.EditingConfiguration as ControllerConfig | undefined;
                return c && Array.isArray(c.sets) && Array.isArray(c.modes) ? c : null;
            } catch { return null; }
        },
        /** One binding changed through Steam's own method (its editor's SetControllerInputBinding). */
        setBinding(appId: number, address: Address, binding: SteamBinding): boolean {
            const s = get();
            if (!s || s.m_appId !== appId || typeof s.SetControllerInputBinding !== 'function') return false;
            try { s.SetControllerInputBinding(appId, { ...address, new_binding: binding }); return true; } catch { return false; }
        },
    };
}
