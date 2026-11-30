import { HltbResult } from '../data/hltb';
import { GameInfo } from '../data/steam';
import { CleanStat, cleanStats } from '../logic/cleanInfo';
import type { SizeStat } from '../logic/sizeStat';
import type { GameInfoSlots } from '../logic/infoSlots';
import type { ProtonResult } from '../data/protondb';
import type { Tier } from '../logic/progress';
import { ValueMark, ValueSuffix } from '../home/ProtonMark';

/** The Clean look's info card at the right of the Play row (styles in themeCss.buildCleanCss). */
export function CleanInfo({ game, hltb, locale, size = null, slots, proton, tier = 'main' }: { game: GameInfo; hltb: HltbResult | undefined; locale: string; size?: SizeStat | null; slots: GameInfoSlots; proton: ProtonResult | undefined; tier?: Tier }) {
    return <CleanInfoPanel stats={cleanStats(game, hltb, locale, size, slots, proton, tier, game.metacritic ?? null)} />;
}

/** Identical content/layout for the page and Home's Clean opening card. */
export function CleanInfoPanel({ stats, className = 'gg-clean-info', prefix = 'gg' }: { stats: CleanStat[]; className?: string; prefix?: string }) {
    // Every slot None, or none that applies to this game: no panel, rather than an empty pill.
    if (stats.length === 0) return null;
    return (
        <div className={className}>
            {stats.map((s) => (
                <div key={s.key} data-stat={s.key}>
                    <div className={`${prefix}-label`}>{s.label}</div>
                    <div className={`${prefix}-value`}>{s.tone && <span className={`${prefix}-mark`} data-tone={s.tone} aria-hidden="true"><ValueMark tone={s.tone} /></span>}{s.value}<ValueSuffix prefix={prefix} suffix={s.suffix} /></div>
                    {s.progress !== undefined && <div className={`${prefix}-bar`}><div style={{ width: `${Math.round(s.progress * 100)}%` }} /></div>}
                </div>
            ))}
        </div>
    );
}
