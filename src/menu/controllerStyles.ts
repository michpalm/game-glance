import { selectedSlice } from '../styles/tokens';

const H = '.gg-menu-native-host .gg-menu';
const dim = 'font-size:var(--gg-type-label);font-weight:var(--gg-weight-body);color:var(--gg-text-dim);text-shadow:var(--gg-text-shadow)';

/**
 * In game › Controller (components/ControllerPage, mockup 6A/6B): Steam's View Layout in the panel. Labels in two columns
 * beside the drawing, the sections in a row under it; with a label open, the view narrows and its choices take the right 40%.
 */
export const controllerStyles = `
.gg-menu .gg-ctl-page{height:100%;min-height:0;display:flex;flex-direction:column}
.gg-menu .gg-ctl{flex:1;min-height:0;display:flex;gap:12px;min-width:0}
.gg-menu .gg-ctl-view{flex:1;min-width:0;min-height:0;display:grid;grid-template-columns:1fr minmax(0,38%) 1fr;grid-template-rows:1fr auto;align-items:center;column-gap:8px;row-gap:6px}
.gg-menu .gg-ctl-col{display:flex;flex-direction:column;gap:8px;min-width:0}
.gg-menu .gg-ctl-col-left{align-items:flex-end}
.gg-menu .gg-ctl-col-right{align-items:flex-start}
.gg-menu .gg-ctl-pad{width:100%;height:auto;fill:none;stroke:currentColor;stroke-width:2;opacity:.75}
/* Less padding, more space between: a focused label no longer runs into its neighbours (Michael, 2026-11-29). */
${H} button.gg-menu-action.gg-ctl-callout.DialogButton{min-width:0;min-height:0;max-width:100%;padding:3px 8px;gap:8px;font-size:15px;white-space:nowrap}
${H} button.gg-menu-action.gg-ctl-callout.DialogButton[aria-pressed=true]{${selectedSlice()}}
.gg-menu .gg-ctl-glyph{flex:none;min-width:26px;padding:2px 5px;border-radius:5px;background:var(--gg-text,#fff);color:#111;font-size:12px;font-weight:700;text-align:center;text-shadow:none}
.gg-menu .gg-ctl-sections{grid-column:1/-1;display:grid;grid-template-columns:repeat(5,1fr);gap:10px}
.gg-menu .gg-ctl-section{display:flex;flex-direction:column;gap:2px;min-width:0;font-size:var(--gg-type-label)}
.gg-menu .gg-ctl-section h3,.gg-menu .gg-ctl-side h3{margin:0 0 2px;font-size:var(--gg-type-label);font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:var(--gg-text-dim);text-shadow:var(--gg-text-shadow)}
.gg-menu .gg-ctl-section span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gg-menu .gg-ctl-side{flex:1;min-width:0;min-height:0;display:flex;flex-direction:column;gap:8px;overflow-y:auto;scrollbar-width:none;padding:2px}
.gg-menu .gg-ctl-side::-webkit-scrollbar{display:none}
.gg-menu .gg-ctl-now{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:10px 14px;font-size:15px;border-radius:var(--gg-r-control,8px);background:var(--gg-edge-raised)}
.gg-menu .gg-ctl-now span{${dim}}
.gg-menu .gg-ctl-tabs,.gg-menu .gg-ctl-keys{display:flex;gap:6px;min-width:0}
.gg-menu .gg-ctl-wrap{flex-wrap:wrap}
${H} button.gg-menu-action.gg-ctl-tab.DialogButton{flex:1;min-width:0;padding:8px 6px;font-size:15px}
${H} button.gg-menu-action.gg-ctl-tab.DialogButton[aria-pressed=true]{${selectedSlice()}}
${H} button.gg-menu-action.gg-ctl-key.DialogButton{flex:1;min-width:0;min-height:40px;padding:6px 2px;font-size:16px}
${H} button.gg-menu-action.gg-ctl-key.gg-ctl-wide.DialogButton{flex:0 0 calc((100% - 12px) / 3)}
.gg-menu .gg-ctl-page>.gg-ach-actions{margin-top:4px}
.gg-menu .gg-ctl-side-head{display:flex;justify-content:space-between;align-items:center;gap:8px}
.gg-menu .gg-ctl-side-head h3{margin:0 auto 0 0;font-size:18px;letter-spacing:0;text-transform:none;color:var(--gg-text)}
${H} .gg-ctl-side-head button.gg-menu-action.gg-ctl-steam.DialogButton{min-height:0;padding:6px 12px;font-size:14px}
${H} button.gg-menu-action.gg-ctl-row.DialogButton{min-height:0;justify-content:flex-start;padding:2px 6px;font-size:var(--gg-type-label);border-color:transparent;background:transparent}
`;
