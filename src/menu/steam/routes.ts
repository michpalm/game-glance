import { HOME_ROUTE } from '../../home/guard';
import { STORAGE_ROUTE } from '../../storage/route';
import type { NativeRequest, QamTab } from './runtime';
export interface NativeTabs { Notifications:number; Friends:number; Settings:number; Perf:number; Help:number; Music:number; Decky:number }
export interface RouteBindings {
    deactivate(): void; tabs: NativeTabs; openMain(): void; openQam(tab:number): void;
    library(): void; navigate(path:string): void; finishNavigation(): void; power(onCancel?:()=>void): void;
    /** Back into the running game, as Steam's own menu's Resume. */
    resumeGame?(): void;
    /** A Library tab by Steam's own name ("Soundtracks"), as Steam's Soundtrack tab opens it. */
    libraryTab?(tab:string): void;
    exitGame(gameId:string): void;
    openStore(url:string): void;
    joinGame(url:string): void;
    openUrl(url:string): void;
    profile: { allowed():boolean; resolve():string; open(url:string):void };
    fallback?(request: NativeRequest): Promise<void>;
}
// Steam's in-game overlay routes (sp.js AppOverlay: `/app/${appid}/overlay/...`).
const GAME_PAGES: Record<string,(appId:number)=>string> = {
    achievements:id=>`/app/${id}/overlay/achievements`,
    guides:id=>`/app/${id}/overlay/guides`, controller:id=>`/app/${id}/overlay/controller`, 'game-page':id=>`/library/app/${id}`,
    // Steam's own list from the library (no game running): where its game page and carousel go.
    'achievements-list':id=>`/library/app/${id}/achievements/my/individual`,
};
// The two urls Steam's own friends menu opens for Join Game (home/join.ts builds them); nothing else.
const JOIN_URL = /^steam:\/\/(rungame\/\d+\/\d{17}(\/[A-Za-z0-9%\-_.!~*'()]+)?|joinlobby\/\d+\/\d+\/\d{17})$/;
// Notification links (Steam's account link table, invite urls): Steam pages or steam:// urls only.
const NOTIFICATION_URL = /^(https:\/\/|steam:\/\/)\S+$/;
export const GAME_ACTIONS = [...Object.keys(GAME_PAGES), 'recordings', 'exit', 'resume'] as const;
const TAB_NAMES: Record<QamTab,keyof NativeTabs> = {notifications:'Notifications',friends:'Friends','quick-settings':'Settings',performance:'Perf',help:'Help',soundtrack:'Music',decky:'Decky'};
/** Power opens Steam's power menu without handing the slot back to Steam's menu; backing out runs the request's onCancel. */
export function opensOverMenu(request:NativeRequest):boolean {
    return request.kind==='navigate'&&request.destination==='power';
}
/** The requests that end in finishNavigation: Steam's menu closes behind them, so the host leaves as if closing
 * (its native scrim stays hidden) instead of handing the slot back to Steam's own menu. */
export function closesSteamMenu(request:NativeRequest):boolean {
    switch(request.kind){
        case 'navigate':return request.destination!=='power';
        case 'friend-profile':case 'media-item':case 'app':return true;
        case 'game-action':return request.actionId!=='exit';
        default:return false;
    }
}
export function createRoutes(bindings:RouteBindings) {
    return { async open(request:NativeRequest):Promise<void> {
        if(opensOverMenu(request)&&request.kind==='navigate'){bindings.power(request.onCancel);return;}
        bindings.deactivate();
        if(request.kind==='main-menu'){bindings.openMain();return;}
        if(request.kind==='qam'){
            const tab=bindings.tabs[TAB_NAMES[request.tab]];
            if(!Number.isInteger(tab))throw Error('This Steam menu is unavailable');
            bindings.openQam(tab);return;
        }
        if(request.kind==='navigate'){
            switch(request.destination){
                case 'home':bindings.navigate(HOME_ROUTE);break;
                case 'library':bindings.library();break;
                case 'soundtracks':if(bindings.libraryTab)bindings.libraryTab('Soundtracks');else bindings.library();break;
                case 'store':bindings.navigate('/steamweb');break;
                // Steam opens Media through its Media.Grid route (/media/grid); the bare /media root keeps a stale list.
                case 'media':bindings.navigate('/media/grid');break;
                case 'downloads':bindings.navigate('/library/downloads');break;
                case 'settings':bindings.navigate('/settings');break;
                // Steam's Internet page (sp.js: Settings.Internet() → `${settings}/internet`), for networks one password cannot join.
                case 'settings-internet':bindings.navigate('/settings/internet');break;
                // Steam's own Storage page (sp.js: Settings.Storage() → `${settings}/storage`), when Game Glance's is switched off.
                case 'settings-storage':bindings.navigate('/settings/storage');break;
                // Game Glance's own Storage screen, a Decky route (src/storage/StoragePage).
                case 'storage':bindings.navigate(STORAGE_ROUTE);break;
                case 'power':bindings.power();return;
                case 'profile':{
                    if(!bindings.profile.allowed())throw Error('Profile is unavailable offline or under the current parental restrictions');
                    const url=bindings.profile.resolve();
                    if(!/^https:\/\/steamcommunity\.com\/(profiles|id)\/[a-zA-Z0-9_-]+\/?$/.test(url))throw Error('Current-user profile is unavailable');
                    bindings.profile.open(url);break;
                }
            }
            bindings.finishNavigation();return;
        }
        if(request.kind==='friend-profile'){
            if(!/^\d{17}$/.test(request.steamId))throw Error('Friend profile is unavailable');
            if(!bindings.profile.allowed())throw Error('Profile is unavailable offline or under the current parental restrictions');
            bindings.profile.open(`https://steamcommunity.com/profiles/${request.steamId}`);
            bindings.finishNavigation();return;
        }
        if(request.kind==='join'){
            if(!JOIN_URL.test(request.url))throw Error('This game cannot be joined from here');
            bindings.joinGame(request.url);return;
        }
        if(request.kind==='media-item'){
            // Steam's Media.Screenshot opens Media.Item("screenshot", handle).
            if(!/^[\w.-]{1,64}$/.test(request.id)||request.id.includes('..'))throw Error('This screenshot is unavailable');
            bindings.navigate(`/media/item/${request.item}/${request.id}`);bindings.finishNavigation();return;
        }
        if(request.kind==='app'){
            if(!Number.isInteger(request.appId)||request.appId<=0)throw Error('This game is unavailable');
            bindings.navigate(`/library/app/${request.appId}`);bindings.finishNavigation();return;
        }
        if(request.kind==='url'){
            if(!NOTIFICATION_URL.test(request.url))throw Error('This link cannot be opened from here');
            bindings.openUrl(request.url);return;
        }
        if(request.kind==='store'){
            if(request.target==='wishlist'){bindings.openStore('https://store.steampowered.com/wishlist/');return;}
            if(!Number.isInteger(request.appId)||request.appId<=0)throw Error('This store page is unavailable');
            bindings.openStore(`https://store.steampowered.com/app/${request.appId}/`);return;
        }
        if(request.kind==='game-action'){
            if(!Number.isInteger(request.appId)||request.appId<=0||!/^\d{1,20}$/.test(request.gameId))throw Error('This game is unavailable');
            if(request.actionId==='exit'){bindings.exitGame(request.gameId);return;}
            if(request.actionId==='resume'){if(!bindings.resumeGame)throw Error('Steam cannot resume this game');bindings.resumeGame();bindings.finishNavigation();return;}
            if(request.actionId==='recordings'){
                bindings.navigate(`/media/grid?game=${encodeURIComponent(request.gameId)}`);
                bindings.finishNavigation();return;
            }
            const page=GAME_PAGES[request.actionId];
            if(!page)throw Error('This game destination is unavailable');
            bindings.navigate(page(request.appId));bindings.finishNavigation();return;
        }
        if(!bindings.fallback)throw Error('This native destination is unavailable');
        await bindings.fallback(request);
    }};
}
