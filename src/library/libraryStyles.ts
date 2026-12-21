import { METACRITIC_COLOURS } from '../logic/metacritic';
import { PROTON_COLOURS, PROTON_TIERS } from '../logic/protonTier';
import { IDLE_TILE, focusRing, unit as u } from '../styles/tokens';

const COVER = '.gg-library button.gg-library-cover.DialogButton', TILE = '.gg-library button.gg-library-col.DialogButton';
const FOCUS = ':is(.gpfocus,:focus-visible,:focus)';
/**
 * A selected cover glows (Michael, 2026-12-15, option B on the PS5 TV, toned down, then partly back with the dim): game art gets a firm white edge and a soft white
 * halo on the cover, as Home's game cards, stronger for the smaller covers; never a ring outside. Other tiles: the edge.
 */
/**
 * Room around the grid for the cover glow (its 44 blur + 8 spread, and a little): the scroller reaches this much further out
 * and pads it back, so the covers stay where they were and their glow is not cut square at its edges (Michael, 2026-12-15).
 * Its top edge fades over the room, so rows scrolling up fade out before the tabs; touches pass through the room. The fade
 * is on a wrapper (.gg-library-gridclip): Chromium ignored a mask on the scroller itself (PS5).
 */
const GLOW_ROOM = u(56);
const COVER_GLOW = `0 0 0 ${u(2)} rgba(255,255,255,.85),0 0 ${u(16)} ${u(3)} rgba(255,255,255,.26),0 0 ${u(40)} ${u(6)} rgba(255,255,255,.08)`;
/** A soft oval of shade behind the logo and facts (Michael, PS5 check 3: the straight-edged box read as a dark square). */
const SHADE = 'radial-gradient(ellipse 66% 82% at 0% 42%,rgba(5,7,10,.78) 0%,rgba(5,7,10,.52) 48%,rgba(5,7,10,0) 80%)';
/** The same soft shade at the bottom right, behind the stats there (round 3). */
// Round 3 (2026-11-27): the picked stats (up to six) sit in one row at the right, their bottom level with the logo's, just above the tabs.
const SHADE_RIGHT = 'radial-gradient(ellipse 58% 60% at 100% 86%,rgba(5,7,10,.74) 0%,rgba(5,7,10,.46) 50%,rgba(5,7,10,0) 82%)';
const FADE = 'linear-gradient(180deg,#000 0%,#000 55%,transparent 100%)';

/**
 * The Library's own layout (mock-up L11) on top of the page kit: the highlighted game's hero across the top with its
 * facts, the tabs, then the covers over the same art blurred (Michael, PS5 checks 2026-11-19: black below was too dark;
 * the hero over the whole page was too much). Units are the mock-up's 1920-wide pixels.
 */
/** The glance's columns: the stats keep their width and a wide logo (Half-Life 2 beside six stats) shrinks into what is
 * left (Michael, 2026-11-29, option A): minmax(0,1fr) for the logo, min-width:0 on its slot, max-width:100% on the image. */
export const libraryStyles = `
.gg-library-backdrops{position:absolute;inset:0;opacity:.7}
.gg-library .gg-pk-backdrop{filter:var(--gg-art-fill);opacity:1;animation:gg-library-xfade 260ms ease both}
.gg-library-floor{position:absolute;inset:0;background:linear-gradient(180deg,rgba(5,7,10,.10) 0%,rgba(5,7,10,.30) 55%,rgba(5,7,10,.50) 100%)}
.gg-library-hero{position:absolute;left:0;right:0;top:0;height:${u(560)};-webkit-mask-image:${FADE};mask-image:${FADE}}
.gg-library-hero-layer{position:absolute;inset:0;animation:gg-library-xfade 260ms ease both}
.gg-library-hero-img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center 25%}
.gg-library-hero-soft .gg-library-hero-img{filter:var(--gg-art-fill);transform:scale(1.1)}
.gg-library-hero-shade{position:absolute;inset:0;background:${SHADE},${SHADE_RIGHT}}
@keyframes gg-library-xfade{from{opacity:0}to{opacity:1}}
.gg-library .gg-library-under{animation:none}
.gg-library-glance{animation:gg-library-xfade 260ms ease both}
.gg-library-glance{position:absolute;left:${u(96)};top:${u(136)};width:${u(1728)};height:${u(392)};display:grid;grid-template-columns:minmax(0,1fr) auto;grid-template-rows:1fr auto auto;grid-template-areas:'. stats' 'logo stats' 'pills stats';column-gap:${u(48)};z-index:1;text-shadow:0 ${u(1)} ${u(3)} rgba(0,0,0,.95),0 0 ${u(22)} rgba(0,0,0,.8)}
.gg-library-glance .gg-pk-fact-label{color:rgba(255,255,255,.8)}
.gg-library-logo-slot{grid-area:logo;display:flex;align-items:flex-end;min-width:0}
.gg-library-logo{display:block;max-width:100%!important;object-fit:contain;object-position:left bottom;filter:drop-shadow(0 ${u(4)} ${u(24)} rgba(0,0,0,.45))}
.gg-library-logo-dark{filter:drop-shadow(0 0 ${u(2)} rgba(255,255,255,.85)) drop-shadow(0 0 ${u(16)} rgba(255,255,255,.45))}
.gg-library-name{margin:0;display:flex;align-items:flex-end;font-size:${u(44)};font-weight:var(--gg-weight-heading);line-height:1.1}
.gg-library-groups{grid-area:stats;justify-self:end;align-self:end;display:flex;gap:${u(34)};align-items:flex-start}
.gg-library-progress{display:flex;flex-direction:row;gap:${u(34)}}
.gg-library-line{width:${u(230)};display:flex;flex-direction:column;gap:${u(10)}}
.gg-library-line-head{display:flex;flex-direction:column;gap:${u(4)}}
.gg-library-facts{display:flex;gap:${u(34)}}
.gg-library-tone{display:inline-flex;align-items:center;gap:${u(8)}}
.gg-library-mark{display:inline-flex;font-size:${u(20)};line-height:1}
${PROTON_TIERS.map(t => `.gg-library-tone[data-tone="${t}"] .gg-library-mark{color:${PROTON_COLOURS[t]}}`).join('\n')}
${(Object.keys(METACRITIC_COLOURS) as (keyof typeof METACRITIC_COLOURS)[]).map(t => `.gg-library-tone[data-tone="${t}"] .gg-library-mark{color:${METACRITIC_COLOURS[t]}}`).join('\n')}
.gg-library-of{margin-left:${u(2)};font-size:.7em;font-weight:600;opacity:.55}
.gg-library-pills{grid-area:pills;display:flex;gap:${u(8)};margin-top:${u(28)};min-height:${u(38)}}
.gg-library-tabs{position:absolute;left:${u(96)};top:${u(552)};width:${u(1728)};display:flex;align-items:center;gap:${u(24)};z-index:1}
.gg-library-tabs .gg-pk-tabs{flex:1;min-width:0}
.gg-library-sort{flex:none;display:inline-flex;align-items:center;gap:${u(10)};font-size:${u(18)};font-weight:var(--gg-weight-heading);color:var(--gg-text-dim)}
.gg-library-glyph{display:inline-flex;align-items:center;justify-content:center;width:${u(26)};height:${u(26)};border-radius:50%;background:rgba(235,238,245,.9);color:#10141a;font-size:${u(14)};text-shadow:none}
.gg-library-gridclip{position:absolute;left:calc(${u(90)} - ${GLOW_ROOM});right:calc(${u(90)} - ${GLOW_ROOM});top:calc(${u(604)} - ${GLOW_ROOM});bottom:0;-webkit-mask-image:linear-gradient(to bottom,transparent 0,#000 ${GLOW_ROOM});mask-image:linear-gradient(to bottom,transparent 0,#000 ${GLOW_ROOM});pointer-events:none}
.gg-library-grid{position:absolute;inset:0;overflow-y:auto;padding:calc(6px + ${GLOW_ROOM}) calc(6px + ${GLOW_ROOM}) ${u(120)};scroll-padding-block:calc(6px + ${GLOW_ROOM}) ${u(120)};scrollbar-width:none;pointer-events:none}
.gg-library-grid>*{pointer-events:auto}
.gg-library-row{display:flex;gap:calc(var(--gg-cover-gap,14) * var(--gg-d,1px));margin-bottom:calc(var(--gg-cover-gap,14) * var(--gg-d,1px))}
.gg-library-spacer{flex:none}
${COVER}{position:relative;flex:none;width:calc(var(--gg-cover-w,120) * var(--gg-d,1px));height:calc(var(--gg-cover-h,180) * var(--gg-d,1px));min-width:0;margin:0;padding:0;border:none;border-radius:${u(10)};overflow:hidden;background:rgba(255,255,255,.08);box-shadow:none;cursor:default;font:inherit;text-transform:none;color:var(--gg-text)}
${COVER} img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
${COVER} img.gg-library-cover-blur{filter:blur(${u(14)}) brightness(.7);transform:scale(1.2)}
${COVER} img.gg-library-cover-whole{object-fit:contain}
.gg-library-cover-name{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;padding:${u(10)};text-align:center;font-size:${u(16)};font-weight:var(--gg-weight-heading);line-height:1.2}
${COVER}${FOCUS}{outline:none;box-shadow:${COVER_GLOW};transform:none}
${''/* While a cover is selected the others are shaded 35% (Michael, 2026-12-15; 15% and 25% were too soft): a shade on top, not a filter, so the many covers repaint nothing as focus moves. */}${COVER}::after{content:"";position:absolute;inset:0;background:#000;opacity:0;pointer-events:none;transition:opacity 150ms ease}
.gg-library .gg-library-grid:has(.gg-library-cover.gpfocus) button.gg-library-cover.DialogButton:not(.gpfocus)::after{opacity:.35}
${TILE}{flex:none;width:${u(420)};height:${u(110)};margin:0;padding:${u(20)} ${u(26)};display:flex;flex-direction:column;justify-content:center;gap:${u(4)};text-align:left;border-radius:${u(18)};border:${u(1.5)} solid ${IDLE_TILE.edge};background:var(--gg-glass);background-image:linear-gradient(${IDLE_TILE.tint},${IDLE_TILE.tint});backdrop-filter:blur(var(--gg-glass-blur));cursor:default;font:inherit;text-transform:none;color:var(--gg-text)}
.gg-library-col-name{font-size:${u(26)};font-weight:var(--gg-weight-heading)}
.gg-library-col-count{font-size:${u(19)};color:var(--gg-text-dim)}
${TILE}${FOCUS}{${focusRing('edge', u)};background:var(--gg-glass-strong)}
`;
