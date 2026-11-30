import { describe, expect, it } from 'vitest';
import {
    isActionGlyph, isActionWord, isActionsMenu, isCloudConflictDialog, isCloudRetryDialog, isMenuOptions, isPlayAction, isPlayHandler, isTrendingStoreClass,
} from '../../src/steam/betaFilters';

// Real functions whose source looks like the beta's (Ally, 2026-11-25); names and helpers are made up.
const fn = (params: string[], body: string) => new Function(...params, body);

const PLAY_ACTION = fn(['e', 't', 'n'], 'if(t.BIsAppBlocked())return null;let r=t.GetPerClientData(n);if(!r)return null;switch(r.display_status){case 32:return 1}return null');
const PLAY_HANDLER = fn(['e', 't', 'n', 'r', 'i'], 'if(!t)return null;let a=t.GetPerClientData(n);switch(e){case 1:return rn(x,`Local-only app action for non-local client data`),()=>1;case 2:return()=>SteamClient.Apps.StreamGame(t.appid,a.clientid,-1)}');
const WORD = fn(['e', 't'], 'return A((t>1?`#GameActionPlural_`:`#GameAction_`)+e)');
const GLYPH = fn(['e'], 'if(C(e))return(0,Y.jsx)(R,{});if(w(e))return $.IsGamepadUIWindowActive()?(0,Y.jsx)(Z,{}):null;switch(e){case 1:return(0,Y.jsx)(B,{});default:return null}');
const MENU = fn(['e'], 'let t=yA(),n=HN();return(0,Y.jsx)(AG,{navigator:t,instance:n,...e})');
const OPTIONS = fn([], 'return{bFitToWindow:!0,strClassName:U(Ca,Hzn)}');
const CONFLICT = fn(['e', 't'], 'console.log(`showing cloud conflict dialog`,e.appid);Ga(x,t)');
const RETRY = fn(['e', 't'], 'console.log(`showing cloud sync failed dialog`,e.appid);Ga(x,t)');

describe('beta filters', () => {
    it('each matches its own function', () => {
        expect(isPlayAction(PLAY_ACTION)).toBe(true);
        expect(isPlayHandler(PLAY_HANDLER)).toBe(true);
        expect(isActionWord(WORD)).toBe(true);
        expect(isActionGlyph(GLYPH)).toBe(true);
        expect(isActionsMenu(MENU)).toBe(true);
        expect(isMenuOptions(OPTIONS)).toBe(true);
        expect(isCloudConflictDialog(CONFLICT)).toBe(true);
        expect(isCloudRetryDialog(RETRY)).toBe(true);
    });

    it('none matches another\'s function', () => {
        const all = [PLAY_ACTION, PLAY_HANDLER, WORD, GLYPH, MENU, OPTIONS, CONFLICT, RETRY];
        const filters = [isPlayAction, isPlayHandler, isActionWord, isActionGlyph, isActionsMenu, isMenuOptions, isCloudConflictDialog, isCloudRetryDialog];
        filters.forEach((f, i) => all.forEach((g, j) => { if (i !== j) expect(f(g), `${f.name} on #${j}`).toBe(false); }));
    });

    it('a parameter count that differs rejects the function', () => {
        expect(isPlayAction(fn(['e', 't'], 'if(t.BIsAppBlocked())return null;let r=t.GetPerClientData(n);r.display_status'))).toBe(false);
        expect(isActionsMenu(fn(['e', 'f'], 'return(0,Y.jsx)(AG,{navigator:t,instance:n,...e})'))).toBe(false);
    });

    it('non-functions, throwing sources and objects are rejected without throwing', () => {
        const revoked = Proxy.revocable(function () {}, {}); revoked.revoke();
        for (const f of [isPlayAction, isPlayHandler, isActionWord, isActionGlyph, isActionsMenu, isMenuOptions, isCloudConflictDialog, isCloudRetryDialog, isTrendingStoreClass]) {
            expect(f(undefined)).toBe(false);
            expect(f({ toString: () => 'BIsAppBlocked()' })).toBe(false);
            expect(() => f(revoked.proxy)).not.toThrow();
        }
    });

    it('the trending store is a class with HintLoadStoreApps and a static Get', () => {
        class Store { static Get() { return new Store(); } HintLoadStoreApps() { return 1; } }
        expect(isTrendingStoreClass(Store)).toBe(true);
        class Other { static Get() { return 1; } }
        expect(isTrendingStoreClass(Other)).toBe(false);
    });
});
