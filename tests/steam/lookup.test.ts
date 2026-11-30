import { describe, expect, it, vi } from 'vitest';
import { createSteamLookup, type DflLike, type Filter } from '../../src/steam/lookup';

const scan = (values: unknown[]) => (f: Filter) => values.find(v => f(v));

describe('createSteamLookup', () => {
    it('stable: no findVar → returns the old result and never touches scopes', () => {
        const hit = { a: 1 };
        const dfl: DflLike = { findModule: scan([{ b: 1 }, hit, { c: 1 }]) };
        expect(createSteamLookup(() => dfl).findModule(m => m.a === 1)).toBe(hit);
    });

    it('stable miss stays a miss', () => {
        const findScope = vi.fn();
        const dfl: DflLike = { findModule: () => undefined, findScope };
        expect(createSteamLookup(() => dfl).findModule(() => true)).toBeUndefined();
        expect(findScope).not.toHaveBeenCalled();
    });

    it('beta: old hit wins over scope hit', () => {
        const old = { old: true };
        const findVar = vi.fn(() => ({ scope: true }));
        const findScope = vi.fn(() => ({ scope: true }));
        const dfl: DflLike = { findModule: () => old, findModuleExport: () => old, findVar, findScope };
        const lookup = createSteamLookup(() => dfl);
        expect(lookup.findModule(() => true)).toBe(old);
        expect(lookup.findModuleExport(() => true)).toBe(old);
        expect(findVar).not.toHaveBeenCalled();
        expect(findScope).not.toHaveBeenCalled();
    });

    it('beta: old miss → scope result for each search', () => {
        const scoped = { scoped: true };
        const dfl: DflLike = {
            findModule: () => undefined, findModuleExport: () => undefined, findAllModules: () => [],
            findScope: () => undefined, findVar: scan([1, scoped]),
            createVarMapping: f => new Map([['x#.a', 1], ['x#.b', scoped]].filter(([, v]) => f(v)) as [string, unknown][]),
        };
        const lookup = createSteamLookup(() => dfl);
        expect(lookup.findModule(v => v === scoped)).toBe(scoped);
        expect(lookup.findModuleExport(v => v === scoped)).toBe(scoped);
        expect(lookup.findAllModules(v => v === scoped)).toEqual([scoped]);
    });

    it('beta: findModule prefers findScope before findVar', () => {
        const scope = { s: 1 };
        const findVar = vi.fn(() => ({ v: 1 }));
        const dfl: DflLike = { findModule: () => undefined, findScope: () => scope, findVar };
        expect(createSteamLookup(() => dfl).findModule(() => true)).toBe(scope);
        expect(findVar).not.toHaveBeenCalled();
    });

    it('a filter that throws on one scope value is skipped', () => {
        const throwsOnRead = new Proxy({}, { get() { throw new Error('revoked'); } });
        const good = { ok: true };
        const dfl: DflLike = { findModuleExport: () => undefined, findVar: scan([throwsOnRead, good]) };
        expect(createSteamLookup(() => dfl).findModuleExport((v: any) => v.ok === true)).toBe(good);
    });

    it('a missing DFL finds nothing and does not throw', () => {
        const lookup = createSteamLookup(() => undefined);
        expect(lookup.findModule(() => true)).toBeUndefined();
        expect(lookup.findAllModules(() => true)).toEqual([]);
    });

    it('findVars: every matching scope value on the beta, nothing on stable', () => {
        const beta: DflLike = { findVar: () => undefined, createVarMapping: f => new Map([['a#.x', 1], ['b#.y', 2]].filter(([, v]) => f(v)) as [string, unknown][]) };
        expect(createSteamLookup(() => beta).findVars(v => v === 2)).toEqual([2]);
        expect(createSteamLookup(() => ({ createVarMapping: () => new Map([['a', 1]]) })).findVars(() => true)).toEqual([]);
    });

    it('a scope search that throws gives the old result instead of throwing (review I3)', () => {
        const boom = () => { throw new Error('TDZ'); };
        const dfl: DflLike = { findModule: () => undefined, findModuleExport: () => undefined, findAllModules: () => [], findScope: boom, findVar: boom, createVarMapping: boom };
        const lookup = createSteamLookup(() => dfl);
        expect(lookup.findModule(() => true)).toBeUndefined();
        expect(lookup.findModuleExport(() => true)).toBeUndefined();
        expect(lookup.findAllModules(() => true)).toEqual([]);
    });

    it('findModuleExportsOnly never searches scopes, even on the beta (review C1)', () => {
        const findScope = vi.fn(() => ({ qw: () => 1 })), findVar = vi.fn(() => ({ qw: () => 1 }));
        const dfl: DflLike = { findModule: () => undefined, findScope, findVar };
        expect(createSteamLookup(() => dfl).findModuleExportsOnly(() => true)).toBeUndefined();
        expect(findScope).not.toHaveBeenCalled();
        expect(findVar).not.toHaveBeenCalled();
    });

    it('findScope: a whole module scope on the beta only, never on stable, and never throws', () => {
        const scope = { a: 1 };
        expect(createSteamLookup(() => ({ findVar: () => undefined, findScope: f => [scope].find(s => f(s)) })).findScope(s => s.a === 1)).toBe(scope);
        expect(createSteamLookup(() => ({ findScope: () => scope })).findScope(() => true)).toBeUndefined();
        expect(createSteamLookup(() => ({ findVar: () => undefined, findScope: () => { throw new Error('x'); } })).findScope(() => true)).toBeUndefined();
    });

    it('lookupPath is scopes only when findVar exists', () => {
        expect(createSteamLookup(() => ({})).lookupPath()).toBe('exports');
        expect(createSteamLookup(() => ({ findVar: () => undefined })).lookupPath()).toBe('scopes');
    });
});
