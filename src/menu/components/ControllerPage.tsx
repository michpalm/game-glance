import { Focusable } from '@decky/ui';
import { useEffect, useMemo, useState } from 'react';
import { editAddress, layoutSummary, newBinding, type BindingChoice, type CalloutId, type Callout, type LayoutSummary } from '../../controller/layoutModel';
import { steamToken } from '../../i18n/steamText';
import type { GameContext } from '../model';
import { controllerStore } from '../steam/controllerStore';
import type { NativeRequest } from '../steam/runtime';
import { GAMEPAD_BUTTONS, KEYBOARD_KEYS, MOUSE_BUTTONS } from '../../controller/steamTables';
import { MenuAction } from './MenuAction';
import { Crumb } from './SettingRows';

export type ChoiceTab = 'gamepad' | 'key' | 'mouse';
export interface ControllerPageViewProps {
    game: string;
    summary: LayoutSummary | null;
    loading?: boolean;
    /** The label whose choices are open beside the drawing (6B), or none (6A). */
    open: CalloutId | null;
    tab?: ChoiceTab;
    onOpen(id: CalloutId): void;
    onClose(): void;
    onTab?(tab: ChoiceTab): void;
    onChoose(choice: BindingChoice): void;
    /** Steam's own editor, for everything this page leaves to Steam. */
    editInSteam(): void;
}
type CancelEvent = { stopPropagation?(): void; preventDefault?(): void } | undefined;

// The compact keyboard: the keys a game binds most, in Steam's codes (its keyboard table).
const KEY_ROWS: number[][] = [
    [41, 58, 59, 60, 61, 62, 63, 64, 65, 66, 67, 68, 69],
    [30, 31, 32, 33, 34, 35, 36, 37, 38, 39],
    [20, 26, 8, 21, 23, 28, 24, 12, 18, 19],
    [4, 22, 7, 9, 10, 11, 13, 14, 15],
    [29, 27, 6, 25, 5, 17, 16],
    [43, 101, 103, 100, 44, 40, 42],
];
const GAMEPAD_ORDER = [3, 4, 6, 5, 7, 8, 1, 2, 14, 15, 16, 17, 9, 10, 12, 11];
const TABS: { id: ChoiceTab; label: string }[] = [{ id: 'gamepad', label: 'Gamepad' }, { id: 'key', label: 'Keyboard' }, { id: 'mouse', label: 'Mouse' }];
/** A key's short name on its key cap: Steam's English without " Key". */
const cap = (code: number) => (KEYBOARD_KEYS[code]?.[1] ?? '').replace(/ Key$/, '').replace(/^Control$/, 'Ctrl').replace(/^Escape$/, 'Esc').replace(/^Backspace$/, '⌫');

/**
 * A generic controller outline, after Steam's View Layout (Steam draws a generic pad for the Ally too). Our own drawing:
 * Steam's art is not exported from its code.
 */
function Pad() {
    return <svg className="gg-ctl-pad" viewBox="0 0 430 300" aria-hidden="true">
        <path d="M95 18 C140 6 290 6 335 18 C372 28 392 52 404 96 L426 220 C434 268 396 296 356 286 C330 280 316 258 300 232 C292 218 282 212 268 212 L162 212 C148 212 138 218 130 232 C114 258 100 280 74 286 C34 296 -4 268 4 220 L26 96 C38 52 58 28 95 18 Z" />
        <path d="M70 40 C150 26 280 26 360 40" />
        <circle cx="110" cy="95" r="52" /><path d="M110 62 v66 M77 95 h66" strokeWidth="14" strokeLinecap="round" opacity=".5" />
        <circle cx="320" cy="95" r="52" />
        <circle cx="160" cy="165" r="34" /><circle cx="160" cy="165" r="26" />
        <circle cx="270" cy="148" r="11" /><circle cx="250" cy="168" r="11" /><circle cx="290" cy="168" r="11" /><circle cx="270" cy="188" r="11" />
        <rect x="178" y="82" width="22" height="12" rx="6" /><rect x="230" y="82" width="22" height="12" rx="6" /><circle cx="215" cy="88" r="16" />
    </svg>;
}

function CalloutButton({ c, side, selected, onOpen }: { c: Callout; side: 'left' | 'right'; selected: boolean; onOpen(id: CalloutId): void }) {
    const glyph = <span className="gg-ctl-glyph">{c.glyph}</span>;
    return <MenuAction id={`controller:${c.id}`} className={`gg-ctl-callout gg-ctl-${side}`} selected={selected} onAction={() => onOpen(c.id)}>
        {side === 'left' ? <>{c.text || '—'}{glyph}</> : <>{glyph}{c.text || '—'}</>}
    </MenuAction>;
}

/** In game › Controller: Steam's View Layout with every label a button (6A); A on one opens its choices beside it (6B). Stateless. */
export function ControllerPageView({ game, summary, loading = false, open, tab = 'gamepad', onOpen, onClose, onTab, onChoose, editInSteam }: ControllerPageViewProps) {
    const steam = <MenuAction id="controller:steam" className="gg-ctl-steam" onAction={editInSteam}>Edit in Steam</MenuAction>;
    if (!summary) return <>
        <Crumb parent={game} title="Controller" />
        <p className="gg-ach-note">{loading ? 'Loading the layout…' : 'Could not load the layout.'}</p>
        <Focusable className="gg-ach-actions" flow-children="row">{steam}</Focusable>
    </>;
    const current = open ? summary.all.find(c => c.id === open) ?? null : null;
    const close = (event?: CancelEvent) => { event?.stopPropagation?.(); event?.preventDefault?.(); onClose(); };
    const choices = tab === 'key'
        ? KEY_ROWS.map((row, i) => <Focusable key={i} className="gg-ctl-keys" flow-children="row">
            {row.map(code => <MenuAction key={code} id={`controller:key:${code}`} className="gg-ctl-key" onAction={() => onChoose({ kind: 'key', code })}>{cap(code)}</MenuAction>)}
        </Focusable>)
        : <Focusable className="gg-ctl-keys gg-ctl-wrap" flow-children="grid">
            {(tab === 'gamepad' ? GAMEPAD_ORDER.map(code => [code, GAMEPAD_BUTTONS[code]?.[1]] as const) : Object.entries(MOUSE_BUTTONS).map(([code, v]) => [Number(code), v[1]] as const))
                .map(([code, label]) => <MenuAction key={code} id={`controller:${tab}:${code}`} className="gg-ctl-key gg-ctl-wide" onAction={() => onChoose({ kind: tab, code })}>{label}</MenuAction>)}
        </Focusable>;
    return <div className="gg-ctl-page">
        <Crumb parent={game} title="Controller" aside={<span className="gg-ach-header">{summary.name}</span>} />
        <Focusable className="gg-ctl" data-open={open ? '' : undefined} flow-children="row">
            {/* A button open: only its choices, across the panel (Michael, 2026-11-29: B goes back to the overview to pick another). */}
            {!(open && current) && <div className="gg-ctl-view">
                <Focusable className="gg-ctl-col gg-ctl-col-left" flow-children="column">
                    {summary.left.map(c => <CalloutButton key={c.id} c={c} side="left" selected={c.id === open} onOpen={onOpen} />)}
                </Focusable>
                <Pad />
                <Focusable className="gg-ctl-col gg-ctl-col-right" flow-children="column">
                    {summary.right.map(c => <CalloutButton key={c.id} c={c} side="right" selected={c.id === open} onOpen={onOpen} />)}
                </Focusable>
                <div className="gg-ctl-sections">
                    {summary.sections.map(s => <Focusable key={s.title} className="gg-ctl-section" flow-children="column"><h3>{s.title}</h3>{s.rows.map((r, i) => r.id
                        ? <MenuAction key={r.id} id={`controller:${r.id}`} className="gg-ctl-row" onAction={() => onOpen(r.id!)}>{r.text}</MenuAction>
                        : <span key={i}>{r.text}</span>)}</Focusable>)}
                </div>
            </div>}
            {open && current && <Focusable className="gg-ctl-side" flow-children="column" onCancel={close} onCancelActionDescription="Back">
                {/* Edit in Steam up top, beside the input's name: under the key grid it scrolled out of view (Ally, 2026-11-29). */}
                <div className="gg-ctl-side-head"><span className="gg-ctl-glyph">{current.glyph}</span><h3>{current.text || '—'}</h3>{steam}</div>
                <div className="gg-ctl-now"><span>Regular press</span><strong>{current.text || '—'}</strong></div>
                <Focusable className="gg-ctl-tabs" flow-children="row">
                    {TABS.map(t => <MenuAction key={t.id} id={`controller:tab:${t.id}`} className="gg-ctl-tab" selected={t.id === tab} onAction={() => onTab?.(t.id)}>{t.label}</MenuAction>)}
                </Focusable>
                {choices}
            </Focusable>}
        </Focusable>
        {!open && <Focusable className="gg-ach-actions" flow-children="row">{steam}</Focusable>}
    </div>;
}

/** True when Steam's controller editor is there to drive: the Controller tile opens this page, else Steam's. */
export function controllerPageAvailable(store = controllerStore()): boolean {
    return store.available();
}

/** Steam's words for its tokens (LocalizationManager), else the model's English. */
const steamWords = (token: string) => steamToken(token.replace(/^#/, '')) ?? null;

/**
 * The page for the running game: asks Steam to load its layout (as Steam's own in-game Controller tab does), redraws when
 * Steam's copy changes, and writes a choice through Steam's own editor. Edit in Steam hands over to Steam's page.
 */
export function ControllerPage({ game, handoff }: { game: GameContext; handoff(request: NativeRequest): void }) {
    const store = useMemo(() => controllerStore(), []);
    const [config, setConfig] = useState(() => store.layout(game.appId));
    const [loading, setLoading] = useState(true);
    const [open, setOpen] = useState<CalloutId | null>(null);
    const [tab, setTab] = useState<ChoiceTab>('gamepad');
    useEffect(() => {
        store.ensure(game.appId);
        // Steam swaps in a new layout object after every load and edit: follow it while the page is open.
        const poll = setInterval(() => { const next = store.layout(game.appId); setConfig(prev => (prev === next ? prev : next)); }, 400);
        const done = setTimeout(() => setLoading(false), 4000);
        return () => { clearInterval(poll); clearTimeout(done); };
    }, [game.appId, store]);
    const summary = useMemo(() => layoutSummary(config, steamWords), [config]);
    return <div className="gg-ach-host">
        <ControllerPageView game={game.name || 'In game'} summary={summary} loading={loading && !summary} open={open} tab={tab}
            onOpen={id => setOpen(id)} onClose={() => setOpen(null)} onTab={setTab}
            onChoose={choice => {
                const address = config && open ? editAddress(config, open) : null;
                if (address) store.setBinding(game.appId, address, newBinding(choice));
            }}
            editInSteam={() => handoff({ kind: 'game-action', appId: game.appId, gameId: game.gameId, actionId: 'controller' })} />
    </div>;
}
