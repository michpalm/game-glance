import { IDLE_TILE, focusRing, unit as u } from '../styles/tokens';

const FOCUS = ':is(.gpfocus,:focus-visible,:focus)';
const ENTRY = '.gg-settings button.gg-settings-entry.DialogButton';
const MORE = '.gg-settings button.gg-settings-more.DialogButton';
const CHOICE = '.gg-settings button.gg-settings-choice.DialogButton';
const RESET = 'margin:0;border:none;box-shadow:none;cursor:default;font:inherit;text-transform:none;color:var(--gg-text)';
// A focused button is light with dark text: Steam turns a focused DialogButton's text dark (Media PS5 check).
const LIGHT = 'background:rgba(255,255,255,.92);color:#10141a;text-shadow:none';

/** The Settings home (mock-ups S2c list, S2b panel) on the page kit. Units are the mock-ups' 1920-wide pixels. */
export const settingsStyles = `
/* Lift this page's darker hero art so the shared frosted backdrop stays visible under the common shade. */
.gg-settings .gg-pk-backdrop{filter:var(--gg-art-fill);opacity:.7}
.gg-settings-list{position:absolute;left:${u(96)};top:${u(146)};width:${u(514)};display:flex;flex-direction:column}
.gg-settings-group{display:flex;flex-direction:column;border-top:1px solid rgba(255,255,255,.13);padding:${u(14)} 0}
.gg-settings-group:first-child{border-top:none;padding-top:0}
.gg-settings-open{animation:gg-settings-open var(--gg-base) ease-out}
@keyframes gg-settings-open{from{opacity:.3;transform:translateY(${u(-8)})}to{opacity:1;transform:none}}
.gg-settings-preview{margin-top:${u(6)};font-size:${u(19)};color:rgba(255,255,255,.5);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.gg-settings-entries{display:flex;flex-direction:column;gap:${u(4)};margin-top:${u(10)}}
${ENTRY}{width:100%;min-width:0;display:flex;align-items:center;gap:${u(16)};padding:${u(12)} ${u(20)};${RESET};border-radius:${u(14)};background:transparent;font-size:${u(23)};text-align:left;color:var(--gg-text-dim)}
${ENTRY} svg{flex:none;width:${u(28)};height:${u(28)}}
${ENTRY}${FOCUS}{${focusRing('menu', u)};${LIGHT};font-weight:var(--gg-weight-heading)}
.gg-settings-panel{position:absolute;left:${u(650)};top:${u(146)};width:${u(1174)};height:${u(814)};box-sizing:border-box;padding:${u(38)} ${u(40)};display:flex;flex-direction:column;gap:${u(18)};overflow-y:auto;scrollbar-width:none;border-radius:${u(22)};border:${u(1.5)} solid ${IDLE_TILE.edge};background:var(--gg-glass);backdrop-filter:blur(var(--gg-glass-blur))}
.gg-settings-panel::-webkit-scrollbar{display:none}
.gg-settings-panel>*{flex:none}
.gg-settings-head{display:flex;gap:${u(20)};align-items:flex-start}
.gg-settings-head svg{flex:none;width:${u(48)};height:${u(48)}}
.gg-settings-title{margin:0;font-size:${u(36)};font-weight:var(--gg-weight-heading);line-height:1.2}
.gg-settings-desc{margin:${u(6)} 0 0;font-size:${u(22)};color:var(--gg-text-dim)}
.gg-settings-rows{display:flex;flex-direction:column;margin-top:${u(14)}}
.gg-settings-row{display:flex;justify-content:space-between;gap:${u(24)};padding:${u(16)} 0;border-top:1px solid rgba(255,255,255,.13);font-size:${u(24)}}
.gg-settings-row:first-child{border-top:none}
.gg-settings-row-value{color:var(--gg-text-dim);text-align:right}
.gg-settings-items{display:flex;flex-direction:column;gap:${u(14)};margin-top:${u(10)}}
.gg-settings-item{display:flex;flex-direction:column;gap:${u(4)};padding:${u(16)} ${u(24)};border-radius:${u(16)};border:${u(1.5)} solid ${IDLE_TILE.edge};background:rgba(255,255,255,.05)}
.gg-settings-item-name{font-size:${u(24)};font-weight:var(--gg-weight-heading)}
.gg-settings-item-state{font-size:${u(19)};color:var(--gg-text-dim)}
.gg-settings-item-state[data-ok="true"]{color:var(--gg-ok,#5fd1ae)}
.gg-settings-menu{display:flex;align-items:center;gap:${u(12)};margin-top:${u(10)};padding-top:${u(20)};border-top:1px solid rgba(255,255,255,.13);font-size:${u(20)};color:rgba(255,255,255,.55)}
.gg-settings-menu svg{flex:none;width:${u(26)};height:${u(26)}}
.gg-settings-foot{margin-top:auto}
${MORE}{width:${u(450)};min-width:0;display:flex;align-items:center;justify-content:space-between;padding:${u(16)} ${u(24)};${RESET};border-radius:${u(16)};border:${u(1.5)} solid ${IDLE_TILE.edge};background:var(--gg-glass);font-size:${u(22)};font-weight:var(--gg-weight-heading)}
${MORE} svg{width:${u(26)};height:${u(26)}}
${MORE}${FOCUS}{${focusRing('menu', u)};${LIGHT}}
/* One scroll, the panel's: a second one inside it made focus jump (Michael, 2026-11-29). */
.gg-settings-edits{flex:none;display:flex;flex-direction:column;gap:${u(2)};margin:${u(4)} ${u(-8)} 0;padding:${u(4)} ${u(8)}}
.gg-settings-subhead{margin:${u(16)} ${u(12)} ${u(6)};font-size:${u(16)};font-weight:var(--gg-weight-heading);letter-spacing:.14em;text-transform:uppercase;color:var(--gg-text-dim)}
.gg-settings-edit{border-radius:${u(14)}}
.gg-settings-toggle{padding:${u(8)} ${u(20)}}
.gg-settings-toggle .Panel{margin:0;border:0;box-shadow:none;min-height:0;background:transparent;padding:0;transform:none!important;transition:none!important;animation:none!important}
.gg-settings-toggle>div{margin:0!important;padding:0!important;min-height:0;background:transparent;box-shadow:none}
.gg-settings-toggle [id$="_Label"]{font:inherit;font-size:${u(22)};color:var(--gg-text)}
.gg-settings-toggle [id$="_Description_Description"]{font-size:${u(16)};color:var(--gg-text-dim);margin-top:${u(3)};line-height:1.35}
.gg-settings-toggle:has(.gpfocus){${focusRing('menu', u)};${LIGHT}}
.gg-settings-toggle:has(.gpfocus) [id$="_Label"],.gg-settings-toggle:has(.gpfocus) [id$="_Description_Description"]{color:#10141a}
.gg-settings-toggle [role=checkbox]::after{content:none}
/* Steam's switch at its full size dwarfed the rows (Michael, 2026-11-29): smaller, from its right edge. */
.gg-settings-toggle [role=checkbox]{transform:scale(.72);transform-origin:right center}
.gg-settings-toggle [role=checkbox]>:first-child{background:var(--gg-track,rgba(255,255,255,.25));box-shadow:none}
.gg-settings-toggle [role=checkbox][aria-checked=true]>:first-child{background:var(--gg-accent)}
.gg-settings-toggle [role=checkbox]>:first-child::before{background:inherit}
.gg-settings-toggle:has(.gpfocus) [role=checkbox]:not([aria-checked=true])>:first-child{background:rgba(16,20,26,.3)}
.gg-settings-toggle:has(.gpfocus) [role=checkbox]>:nth-child(2){box-shadow:0 ${u(1)} ${u(4)} rgba(0,0,0,.45)}
.gg-settings-slider{padding:${u(14)} ${u(20)}}
.gg-settings-slider>div{margin:0!important;padding:0!important;min-height:0;background:transparent!important;box-shadow:none}
.gg-settings-slider .SliderTrack{border-radius:999px;background:rgba(255,255,255,.2)}
.gg-settings-slider .SliderTrack::before{background:var(--gg-accent);border-radius:999px}
.gg-settings-slider .SliderHandle{background:#fff;border:0}
.gg-settings-slider [id$="_Label"]{font:inherit;font-size:${u(23)};color:var(--gg-text);width:100%}
.gg-settings-slider-label{display:flex;justify-content:space-between;align-items:center;gap:${u(20)};width:100%}
.gg-settings-slider-label output{font-weight:var(--gg-weight-heading);font-variant-numeric:tabular-nums}
.gg-settings-slider:has(.gpfocus){${focusRing('menu', u)};${LIGHT}}
.gg-settings-slider:has(.gpfocus) [id$="_Label"]{color:#10141a}
${CHOICE}{width:100%;min-width:0;display:flex;align-items:center;justify-content:space-between;gap:${u(20)};padding:${u(16)} ${u(20)};${RESET};background:transparent;font-size:${u(23)};text-align:left}
${CHOICE}${FOCUS}{${focusRing('menu', u)};${LIGHT}}
.gg-settings-choice-value{display:flex;align-items:center;gap:${u(16)};font-weight:var(--gg-weight-heading)}
.gg-settings-arrow{font-size:${u(28)};line-height:1;opacity:.7}
.gg-settings-arrow[data-off]{opacity:.25}
`;
