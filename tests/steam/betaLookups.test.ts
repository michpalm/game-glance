import { describe, expect, it } from 'vitest';
import { betaActionFns, betaCloudDialogs, betaLogin, betaMenuModule, betaTrendingStore } from '../../src/steam/betaLookups';

const fn = (params: string[], body: string) => new Function(...params, body);
const AH = fn(['e', 't', 'n'], 'if(t.BIsAppBlocked())return null;let r=t.GetPerClientData(n);r.display_status');
const JY = fn(['e', 't', 'n', 'r', 'i'], 'rn(x,`Local-only app action for non-local client data`);SteamClient.Apps.StreamGame(1)');
const NP = fn(['e', 't'], 'return A((t>1?`#GameActionPlural_`:`#GameAction_`)+e)');
const WB = fn(['e'], 'if(1)return $.IsGamepadUIWindowActive()?(0,Y.jsx)(Z,{}):null;switch(e){}');
const UU = fn(['e'], 'return(0,Y.jsx)(AG,{navigator:t,instance:n,...e})');
const ZQ = fn([], 'return{bFitToWindow:!0,strClassName:U(Ca,Hzn)}');
const TE = fn(['e', 't'], 'console.log(`showing cloud conflict dialog`)');
const ZI = fn(['e', 't'], 'console.log(`showing cloud sync failed dialog`)');
class Trending { static Get() { return 1; } HintLoadStoreApps() { return 1; } }

const scopes = (...values: unknown[]) => (filter: (v: unknown) => boolean) => values.find(v => filter(v));

describe('beta lookups', () => {
    it('assemble the Play pill\'s functions under their rc.4 names', () => {
        expect(betaActionFns(scopes(UU, AH, JY, NP, WB))).toEqual({ AH, jy: JY, WB, Np: NP });
    });
    it('give no Play pill when any one is missing', () => {
        expect(betaActionFns(scopes(AH, JY, NP))).toBeNull();
    });
    it('assemble the game menu', () => {
        expect(betaMenuModule(scopes(ZQ, UU))).toEqual({ uU: UU, zq: ZQ });
        expect(betaMenuModule(scopes(UU))).toBeNull();
    });
    it('assemble the cloud dialogs', () => {
        expect(betaCloudDialogs(scopes(ZI, TE))).toEqual({ conflict: TE, retry: ZI });
        expect(betaCloudDialogs(scopes(TE))).toBeNull();
    });
    it('find the trending store class', () => {
        expect(betaTrendingStore(scopes({}, Trending))).toBe(Trending);
        expect(betaTrendingStore(scopes({}))).toBeNull();
    });
    it('read the login state from window.App, never calling anything else', () => {
        const app = { BIsOfflineMode: () => false };
        expect(betaLogin({ App: app })?.()).toBe(app);
        expect(betaLogin({})).toBeNull();
        expect(betaLogin({ App: { BIsOfflineMode: 1 } })).toBeNull();
    });
    it('a lookup that throws gives null', () => {
        const boom = () => { throw new Error('x'); };
        expect(betaActionFns(boom)).toBeNull();
        expect(betaMenuModule(boom)).toBeNull();
        expect(betaCloudDialogs(boom)).toBeNull();
        expect(betaTrendingStore(boom)).toBeNull();
    });
});
