import { describe, expect, it } from 'vitest';
import { menuStyles } from '../../src/menu/styles';
import { socialStyles } from '../../src/menu/socialStyles';
import { achievementsStyles } from '../../src/menu/achievementsStyles';
import { focusRing, labelText, TOKENS, tokenCss } from '../../src/styles/tokens';
const rule=(selector:string)=>menuStyles.split('\n').find(line=>line.startsWith(selector+'{'))??'';
describe('menu glass and reveal motion',()=>{
    it('draws the bar and panel in the visual language glass over the frosted game',()=>{
        expect(rule('.gg-menu .gg-menu-bar,.gg-menu .gg-menu-panel')).toContain(`background:${TOKENS.glass}`);
    });
    it('gives the notification bell, the third frost region, the same glass and edge', ()=>{
        const bell=rule('.gg-menu-native-host .gg-menu button.gg-menu-action.gg-menu-notifications.DialogButton');
        expect(bell).toContain(`background:${TOKENS.glass}`);
        const panel = rule('.gg-menu .gg-menu-bar,.gg-menu .gg-menu-panel');
        const panelBorder = panel.match(/border:([^;]+);/)?.[1];
        expect(panelBorder).toBeTruthy();
        expect(bell).toContain(`border:${panelBorder};`);
    });
    it('keeps bell and count-slot geometry fixed as notifications are read',()=>{
        const bell=rule('.gg-menu-native-host .gg-menu button.gg-menu-action.gg-menu-notifications.DialogButton');
        expect(bell).toContain('width:80px');
        expect(bell).toContain('height:40px');
        expect(bell).toContain('flex:none');
        const count=rule('.gg-menu-notification-count');
        expect(count).toContain('width:32px');
        expect(count).toContain('line-height:20px');
        expect(count).toContain('flex:none');
        expect(count).toContain('text-align:center');
    });
    it('centers an empty bell by moving only its icon inside the fixed frost region',()=>{
        expect(rule('.gg-menu-native-host .gg-menu button.gg-menu-action.gg-menu-notifications.DialogButton svg')).toContain('transition:transform var(--gg-fast) ease');
        expect(rule('.gg-menu-native-host .gg-menu button.gg-menu-action.gg-menu-notifications.DialogButton .gg-menu-notification-count:empty+svg')).toContain('transform:translateX(-20px)');
    });
    it('lifts unselected tabs and Performance categories to the idle-tab white, leaving other dim text alone', ()=>{
        expect(TOKENS.idle).toBe('rgba(255,255,255,.80)');
        expect(tokenCss('.x')).toContain(`--gg-text-idle:${TOKENS.idle}`);
        for (const selector of ['.gg-menu-native-host .gg-menu button.gg-menu-tab.DialogButton', '.gg-menu-native-host .gg-menu .gg-menu-perf-tabs button.gg-menu-action.DialogButton'])
            expect(rule(selector)).toContain('color:var(--gg-text-idle)');
        expect(rule('.gg-menu p')).toContain('color:var(--gg-text-dim)');
    });
    it('raises the menu’s grey labels to 90% with the text shadow, leaving Home’s grey alone', ()=>{
        // Measured over frosted Ori on the Ally (2026-10-28): 62% labels fell to 2.3-4.8:1;
        // with the calmer frost, 90% keeps them above 5:1 even over a bright scene.
        expect(TOKENS.label).toBe('rgba(255,255,255,.90)');
        expect(rule('.gg-menu')).toContain(`--gg-text-dim:${TOKENS.label}`);
        expect(tokenCss('.x')).toContain(`--gg-text-dim:${TOKENS.dim}`);
        const dimRules=[...menuStyles.split('\n'),...socialStyles.split('\n')].flatMap(line=>line.match(/[^{}]+\{[^}]*color:var\(--gg-text-dim\)[^}]*\}/g)??[]);
        expect(dimRules.length).toBeGreaterThan(10);
        for(const css of dimRules) expect(css, css.slice(0,80)).toContain('text-shadow:var(--gg-text-shadow)');
    });
    it('fades the menu and status pills in over the fast motion token, linear like the frost shader',()=>{
        expect(rule('.gg-menu')).toMatch(/transition:[^;}]*opacity var\(--gg-fast\) linear/);
        expect(rule('.gg-menu-status-host')).toContain('transition:opacity var(--gg-fast) linear');
    });
    const all = [...menuStyles.split('\n'), ...socialStyles.split('\n'), ...achievementsStyles.split('\n')];
    it('draws options in the bar and tracks as full-height slices in a card track', () => {
        expect(rule('.gg-menu-tabs')).toMatch(/padding:0[;}]/);
        expect(rule('.gg-menu-tabs')).toMatch(/gap:0[;}]/);
        expect(rule('.gg-menu-tabs')).toContain('align-items:stretch');
        for (const track of ['.gg-menu-segmented', '.gg-menu-perf-tabs']) {
            expect(rule(track)).toContain('border-radius:var(--gg-r-card)');
            expect(rule(track)).toContain('overflow:hidden');
            expect(rule(track)).toMatch(/padding:0[;}]/);
        }
        for (const slice of ['.gg-menu-native-host .gg-menu button.gg-menu-tab.DialogButton',
            '.gg-menu-native-host .gg-menu .gg-menu-segmented button.gg-menu-action.DialogButton',
            '.gg-menu-native-host .gg-menu .gg-menu-perf-tabs button.gg-menu-action.DialogButton'])
            expect(rule(slice)).toContain('border-radius:0');
    });
    it('uses pills only where the round shape is the control', () => {
        const pills = all.filter(line => line.includes('--gg-r-pill'));
        for (const line of pills) expect(line, line.slice(0, 90)).toMatch(/SliderTrack|SliderHandle|role=checkbox|gg-ingame-bar|gg-ingame-progress|gg-ingame-set|gg-ach-bar|gg-ach-progress|gg-social-avatar|gh-status-pill/);
    });
    it('marks every selected item with a shade and edge, never an accent fill', () => {
        const selected = all.flatMap(line => line.match(/[^{}]*\[aria-pressed=true\][^{}]*\{[^}]*\}/g) ?? [])
            .filter(css => !css.includes(':not([aria-pressed=true])'));
        expect(selected.length).toBeGreaterThanOrEqual(5);
        for (const css of selected) {
            expect(css, css.slice(0, 90)).not.toContain('background:var(--gg-accent)');
            if (!css.includes('::after')) expect(css, css.slice(0, 90)).toContain('var(--gg-selected-edge)');
        }
    });
    it('gives menu and Performance tabs the approved stronger selection independently of focus',()=>{
        for(const selector of [
            '.gg-menu-native-host .gg-menu button.gg-menu-tab.DialogButton',
            '.gg-menu-native-host .gg-menu .gg-menu-perf-tabs button.gg-menu-action.DialogButton',
        ]) {
            const selected=rule(`${selector}[aria-pressed=true]`);
            expect(selected).toContain('--gg-selected:rgba(255,255,255,.24)');
            expect(selected).toContain('--gg-selected-edge:inset 0 -3px 0 color-mix(in srgb,var(--gg-accent-text,var(--gg-accent)) 65%,#fff)');
            expect(rule(`html[data-gg-mouse] ${selector}[aria-pressed=true]:hover`)).toContain('box-shadow:var(--gg-selected-edge)');
        }
        // Regular option slices and the bell retain their existing selected role.
        expect(rule('.gg-menu-native-host .gg-menu .gg-menu-segmented button.gg-menu-action.DialogButton[aria-pressed=true]')).not.toContain('--gg-selected:');
        expect(rule('.gg-menu-native-host .gg-menu button.gg-menu-action.gg-menu-notifications.DialogButton[aria-pressed=true]')).not.toContain('--gg-selected:');
    });
    it('focuses with the white ring only: no growth, no glow', () => {
        expect(menuStyles + socialStyles).not.toContain('--gg-focus-shadow');
        expect(menuStyles + socialStyles).not.toContain('scale(1.04)');
        expect(menuStyles).toContain('outline-offset:-2px');
    });
    it('keeps every focus rule out of mouse mode', () => {
        for (const line of all.filter(l => /gpfocus|:focus-visible|:focus-within/.test(l.replace(/:not\(:is\([^)]*\)\)/g, ''))))
            expect(line, line.slice(0, 90)).toMatch(/^:where\(html:not\(\[data-gg-mouse\]\)\)/);
    });
    it('keeps tab labels on one line and the bar scrollable', () => {
        expect(rule('.gg-menu-native-host .gg-menu button.gg-menu-tab.DialogButton')).toContain('white-space:nowrap');
        expect(rule('.gg-menu-tabs')).toContain('overflow-x:auto');
        // Tabs grow to fill the bar but never shrink below their label, so a long row scrolls instead.
        expect(rule('.gg-menu-native-host .gg-menu button.gg-menu-tab.DialogButton')).toContain('flex:1 0 auto');
    });
    it('lets a slider without a partner take the full row', () => {
        expect(menuStyles).toContain('.gg-menu-quick-sliders>:only-child{grid-column:1/-1}');
    });
    it('lays Navigate out four across, so its seven tiles fill two rows', () => {
        expect(rule('.gg-menu .gg-menu-grid.gg-menu-grid-navigate')).toContain('grid-template-columns:repeat(4,minmax(0,1fr))');
    });
    it('gives tiles one height on every page', () => {
        expect(rule('.gg-menu-native-host .gg-menu .gg-menu-grid button.gg-menu-action.DialogButton')).toMatch(/height:112px/);
        expect(rule('.gg-menu .gg-ingame-grid')).not.toMatch(/flex:1/);
    });
    it('turns a pending option’s spinner into a still ring under reduced motion', () => {
        expect(menuStyles).toMatch(/\.gg-menu-pending::after\{[^}]*animation:gg-menu-spin/);
        // animation is not inherited and `*` skips pseudo-elements, so the spinner needs its own entry.
        expect(menuStyles).toMatch(/@media\(prefers-reduced-motion:reduce\)\{[^{]*\.gg-menu \*::after[^{]*\{[^}]*animation:none!important/);
    });
});

it('the status bar in the menu takes the soft corner of the status bar outside it (VDL Section 7, option B)', () => {
    expect(rule('.gg-menu-status-host .gh-status-pill')).not.toContain('border-radius:');
    expect(rule('.gg-menu-status-host .gh-status-pill')).not.toContain('font-weight:');
    expect(rule('.gg-menu-status-host .gh-status-pill *')).not.toContain('font-weight:');
    // On Home the page's own bar stays up; the popup copy keeps its layout (for its frost area) but is never seen.
    expect(menuStyles).toMatch(/\.gg-menu-status-host\.gg-menu-status-home\{visibility:hidden!important\}/);
});

it('the status bar in the menu takes Home\'s glass over the in-game frost, not the old solid .75', () => {
    const pill = menuStyles.match(/\.gg-menu-status-host \.gh-status-pill\{([^}]*)\}/)?.[1] ?? '';
    expect(pill).not.toContain('glass-solid');
    expect(pill).not.toMatch(/background:/);
    // The frost shader blurs the game under it (frost area "status"); a CSS blur in the popup would see nothing.
    expect(pill).toContain('backdrop-filter:none!important');
});

it('the reset for Steam fields in a setting row leaves our segmented track alone (Steam\'s Focusable is a .Panel too)', () => {
    expect(menuStyles).toContain('.gg-menu .gg-menu-setting .Panel:not(.gg-menu-segmented)');
    expect(menuStyles).not.toMatch(/\.gg-menu \.gg-menu-setting \.Panel[,{]/);
});

it('the end options of a track take its corners, so their focus ring and selection are not cut off', () => {
    const track = ':is(.gg-menu-segmented,.gg-menu-perf-tabs)';
    expect(menuStyles).toContain(`${track} button.gg-menu-action.DialogButton:first-child{border-radius:calc(var(--gg-r-card) - 1px) 0 0 calc(var(--gg-r-card) - 1px)}`);
    expect(menuStyles).toContain(`${track} button.gg-menu-action.DialogButton:last-child{border-radius:0 calc(var(--gg-r-card) - 1px) calc(var(--gg-r-card) - 1px) 0}`);
});

describe('the menu keyboard', () => {
    const lines = socialStyles.split('\n');
    const css = (selector: string) => lines.find(line => line.startsWith(selector + '{')) ?? '';
    const key = ':is(.gg-menu-native-host .gg-menu,.gh-keyboard-surface) .gg-keyboard .gg-keyboard-row button.gg-keyboard-key.DialogButton';
    it('floats a 409 × 210 glass panel with the menu edge and corners', () => {
        const panel = css(':is(.gg-menu,.gh-keyboard-surface) .gg-keyboard');
        for (const part of ['position:absolute', 'width:409px', 'height:210px', `background:${TOKENS.solid}`, 'border:1px solid var(--gg-edge)', 'border-radius:var(--gg-r-panel)']) expect(panel).toContain(part);
        // Rows are 385 px wide inside the 1 px edge.
        expect(panel).toMatch(/padding:\d+px 11px/);
    });
    it('keeps keyboard keys free of the menu button transitions so focus moves instantly', () => {
        expect(css(key)).toContain('transition:none');
    });
    it('blurs the Social columns under the keyboard, fading in and out', () => {
        expect(socialStyles).toContain('.gg-social-friend-list.gg-keyboard-under,.gg-social-timeline.gg-keyboard-under{filter:blur(16px)}');
        expect(css('.gg-social-friend-list')).toContain('transition:filter var(--gg-fast) linear');
        expect(css('.gg-social-timeline')).toContain('transition:filter var(--gg-fast) linear');
    });
    it('lifts the panel while it is dragged', () => {
        const lifted = css(':is(.gg-menu,.gh-keyboard-surface) .gg-keyboard.gg-keyboard-dragging');
        expect(lifted).toContain('box-shadow:'); expect(lifted).toContain('border-color:var(--gg-edge-active)');
    });
    it('draws 34 × 40 keys with 5 px gaps and 10 px corners that narrow to fit a long row', () => {
        expect(css('.gg-keyboard-row')).toContain('gap:5px');
        expect(css('.gg-keyboard-keys')).toContain('gap:5px');
        const k = css(key);
        for (const part of ['flex:0 1 34px', 'min-width:0', 'height:40px', 'border-radius:10px', 'background:rgba(255,255,255,.10)']) expect(k).toContain(part);
        expect(css(`${key}.gg-keyboard-mod`)).toContain('background:rgba(255,255,255,.20)');
        expect(css(`${key}.gg-keyboard-send`)).toContain('background:var(--gg-accent)');
    });
    it('rings a focused key with the menu’s white ring', () => {
        expect(socialStyles).toContain(`:where(html:not([data-gg-mouse])) ${key}:is(.gpfocus,:focus-visible){${focusRing('menu')}`);
    });
    it('shows the strip’s "Hold to move" label only while the move button has controller focus', () => {
        const label = css('.gg-keyboard-strip-label');
        expect(label).toContain('display:none');
        for (const part of ['font-size:11px', labelText()]) expect(label).toContain(part);
        const focused = css(':where(html:not([data-gg-mouse])) :is(.gg-menu-native-host .gg-menu,.gh-keyboard-surface) .gg-keyboard-strip button.gg-keyboard-move.DialogButton:is(.gpfocus,:focus-visible) .gg-keyboard-strip-label');
        expect(focused).toMatch(/display:(inline-)?flex/);
        const badge = css('.gg-keyboard-badge');
        for (const part of ['width:14px', 'height:14px', 'border:1px solid', 'border-radius:50%', 'font-size:10px', 'font-weight:700']) expect(badge).toContain(part);
    });
    it('gives the move strip 24 px at the bottom', () => {
        expect(css('.gg-keyboard-strip')).toContain('height:24px');
    });
});

describe('Notifications page states', () => {
    it('dims Mark all read with nothing unread, without the disabled ghost, so it keeps its focus ring', () => {
        expect(rule('.gg-menu-native-host .gg-menu button.gg-menu-action.gg-notifications-mark-all-dim.DialogButton')).toBe('');
        const dim = rule('.gg-menu-native-host .gg-menu button.gg-menu-action.gg-notifications-mark-all-dim.DialogButton>*');
        expect(dim).toContain('opacity:.5'); expect(dim).not.toContain('pointer-events');
    });
    it('centres the all-caught-up state with its line in the menu’s label grey', () => {
        expect(rule('.gg-menu .gg-notifications-empty')).toContain('flex-direction:column');
        expect(rule('.gg-menu .gg-notifications-empty')).toContain('text-align:center');
        // The page fills the panel and the state takes the room under the heading, so it sits in the middle, not near the top.
        expect(rule('.gg-menu .gg-notifications')).toContain('min-height:100%');
        expect(rule('.gg-menu .gg-notifications-empty')).toContain('flex:1');
        expect(rule('.gg-menu .gg-notifications-empty')).toContain('justify-content:center');
        expect(rule('.gg-menu .gg-notifications-empty p')).toContain('color:var(--gg-text-dim)');
    });
});

it('draws Social’s friends and chat dividers with the shared menu edge', () => {
    const line = (selector: string) => socialStyles.split('\n').find(l => l.startsWith(selector + '{')) ?? '';
    expect(line('.gg-social-friends')).toContain('border-right:1px solid var(--gg-menu-detail-edge)');
    expect(line('.gg-social-chat-heading')).toContain('border-bottom:1px solid var(--gg-menu-detail-edge)');
});

describe('Quick settings step rows', () => {
    it('draws the Wi-Fi row as a tile the height of the toggles, label first and a chevron last', () => {
        const step = rule('.gg-menu-native-host .gg-menu button.gg-menu-action.gg-menu-setting-step.DialogButton');
        expect(step).toContain('display:flex');
        expect(step).toContain('justify-content:space-between');
        expect(step).toContain('min-height:56px');
        expect(step).toContain('background:transparent');
        expect(rule('.gg-menu .gg-menu-setting-step-text')).toContain('flex-direction:column');
        expect(rule('.gg-menu .gg-menu-setting-step-state')).toContain('color:var(--gg-text-dim)');
    });
});

describe('the Wi-Fi page', () => {
    it('draws networks as full-width rows with lit signal bars, and dims the ones Steam must set up', () => {
        const row = rule('.gg-menu-native-host .gg-menu button.gg-menu-action.gg-menu-wifi-network.DialogButton');
        expect(row).toContain('width:100%');
        expect(row).toContain('justify-content:flex-start');
        expect(row).toContain('background:transparent');
        expect(rule('.gg-menu .gg-menu-wifi-bars>span[data-lit]')).toContain('background:var(--gg-text)');
        expect(rule('.gg-menu .gg-menu-row-dim')).toContain('opacity:');
        expect(rule('.gg-menu .gg-menu-wifi-heading')).toContain('color:var(--gg-text-dim)');
    });
});

describe('the Wi-Fi password view', () => {
    it('draws the field as a glass line with Show beside it', () => {
        expect(rule('.gg-menu .gg-menu-wifi-password-row')).toContain('display:flex');
        const field = rule('.gg-menu-native-host .gg-menu button.gg-menu-action.gg-menu-wifi-password-field.DialogButton');
        expect(field).toContain('flex:1');
        expect(field).toContain('justify-content:flex-start');
        expect(rule('.gg-menu .gg-menu-wifi-password-placeholder')).toContain('color:var(--gg-text-dim)');
    });
});

describe('a network\'s page', () => {
    it('shows its facts in three tiles and its actions as rows, not pills', () => {
        expect(rule('.gg-menu .gg-menu-wifi-facts')).toContain('grid-template-columns:repeat(3,minmax(0,1fr))');
        expect(rule('.gg-menu .gg-menu-wifi-chevron')).toContain('color:var(--gg-text-dim)');
        const step = rule('.gg-menu-native-host .gg-menu button.gg-menu-action.gg-menu-wifi-step.DialogButton');
        expect(step).toContain('width:100%');
        expect(step).toContain('border:0');
        expect(step).toContain('background:transparent');
        expect(step).toContain('justify-content:flex-start');
    });
});

it('keeps the toggle and slider knobs white whatever the accent (text on a light accent turns dark, knobs do not)', async () => {
    const { menuStyles } = await import('../../src/menu/styles');
    for (const sel of ['.SliderHandle{', '[role=checkbox]>:last-child{']) {
        const rule = menuStyles.slice(menuStyles.indexOf(sel)).split('}')[0];
        expect(rule, sel).toContain('background:#fff');
        expect(rule, sel).not.toContain('--gg-on-accent');
    }
});

it('leaves the picker\'s pill, list and options their own glass inside a setting row, and opens the colour list in place', async () => {
    const { menuStyles } = await import('../../src/menu/styles');
    const reset = menuStyles.split('\n').find(line => line.startsWith('.gg-menu .gg-menu-setting .Panel:not('))!;
    for (const kept of ['.gg-menu-picker', '.gg-menu-picker-list', '.gg-menu-picker-option']) expect(reset).toContain(`:not(${kept})`);
    expect(menuStyles).toMatch(/\.gg-menu-setting-color \.gg-menu-picker-list\{[^}]*position:static/);
    expect(menuStyles).toMatch(/\.gg-menu-setting-color \.gg-menu-picker\{[^}]*width:100%/);
});

it('the Achievements page fills the panel and scrolls each column on its own', async () => {
    const { achievementsStyles } = await import('../../src/menu/achievementsStyles');
    expect(achievementsStyles).toMatch(/\.gg-ach-page\{height:100%/);
    expect(achievementsStyles).toMatch(/\.gg-ach\{flex:1;min-height:0/);
    expect(achievementsStyles).toMatch(/:is\(\.gg-ach-sets,\.gg-ach-list\)\{overflow-y:auto/);
});

it('keeps every row of the Achievements columns at its own height (a fixed-height column would squash them)', async () => {
    const { achievementsStyles } = await import('../../src/menu/achievementsStyles');
    expect(achievementsStyles).toMatch(/:is\(\.gg-ach-sets,\.gg-ach-list\)>\*\{flex:none\}/);
});

it('the Achievements sort list opens over the list, under its pill and right-aligned with it; the page never moves and the list dims behind it', async () => {
    const { achievementsStyles } = await import('../../src/menu/achievementsStyles');
    expect(achievementsStyles).not.toMatch(/\.gg-ach-list-head \.gg-menu-picker-list\{position:static/);
    expect(achievementsStyles).toMatch(/\.gg-ach-list-head \.gg-menu-picker-list\{[^}]*left:auto;right:0/);
    expect(achievementsStyles).toMatch(/\.gg-ach-right:has\(\.gg-menu-picker-list\) \.gg-ach-list\{[^}]*opacity:\.35/);
});

it('the Achievements list keeps a gap under its header and fades only the edges with more to scroll', async () => {
    const { achievementsStyles } = await import('../../src/menu/achievementsStyles');
    expect(achievementsStyles).toMatch(/\.gg-ach-list\{[^}]*margin-top:0/);
    expect(achievementsStyles).toMatch(/\[data-more-above\][^{]*\{[^}]*mask-image/);
    expect(achievementsStyles).toMatch(/\[data-more-below\][^{]*\{[^}]*mask-image/);
});

it('the Achievements headers share one row height and sit on the cards\' left edge, like the crumb', async () => {
    const { achievementsStyles } = await import('../../src/menu/achievementsStyles');
    expect(achievementsStyles).toMatch(/\.gg-ach-head\{[^}]*min-height:36px/);
    expect(achievementsStyles).toMatch(/\.gg-ach-head h3\{[^}]*margin:0[;}]/);
    expect(achievementsStyles).toMatch(/:is\(\.gg-ach-sets,\.gg-ach-list\)\{[^}]*margin:0 -6px -6px/);
});
it('the Resume art has no focus ring: the play button and a brighter art show it (Michael, 2026-11-19: the square looked ugly)', () => {
    expect(menuStyles).not.toContain('.gg-ingame-hero.DialogButton:is(.gpfocus,:focus-visible)::before{opacity:1}');
    expect(menuStyles).not.toMatch(/gg-ingame-hero\.DialogButton[^{]*::before\{[^}]*border:3px solid #fff/);
    expect(rule('.gg-menu .gg-ingame-art')).toContain('filter:brightness(.82)');
    expect(menuStyles).toMatch(/gg-ingame-hero\.DialogButton:is\(\.gpfocus,:focus-visible\) \.gg-ingame-art\{filter:brightness\(1\)\}/);
    expect(menuStyles).toMatch(/gg-ingame-hero\.DialogButton:is\(\.gpfocus,:focus-visible\) \.gg-ingame-play\{background:#fff/);
});

describe('Bluetooth rows (2026-11-27)', () => {
    it('show the battery, the searching hint and a Pair pill in the Wi-Fi rows\' type', async () => {
        const { menuStyles } = await import('../../src/menu/styles');
        expect(menuStyles).toMatch(/\.gg-menu \.gg-menu-bt-battery\{[^}]*font-variant-numeric:tabular-nums/);
        expect(menuStyles).toMatch(/\.gg-menu \.gg-menu-bt-searching\{[^}]*margin-left/);
        expect(menuStyles).toMatch(/\.gg-menu \.gg-menu-bt-pill\{[^}]*border-radius/);
    });
});
