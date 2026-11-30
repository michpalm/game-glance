import type { Tier } from '../logic/progress';
import { GameInfo } from '../data/steam';
import type { HltbResult } from '../data/hltb';
import { cleanStats } from '../logic/cleanInfo';
import { descriptionState } from '../logic/infoCard';
import type { SizeStat } from '../logic/sizeStat';
import { RollingText } from './ScrollingText';
import { CardShell } from './CardShell';
import type { GameInfoSlots } from '../logic/infoSlots';
import type { ProtonResult } from '../data/protondb';
import { pageInfoStats } from '../logic/slotStats';
import { ValueMark, ValueSuffix } from '../home/ProtonMark';

interface Props {
    game: GameInfo;
    hltb: HltbResult | undefined;
    locale: string;
    description: string | null | undefined;
    /** A Unifideck game's install or download size (its own row's is hidden); absent for other games. */
    size?: SizeStat | null;
    slots: GameInfoSlots;
    proton: ProtonResult | undefined;
    /** The HowLongToBeat time a HowLongToBeat stat shows (settings hltbTier). */
    tier?: Tier;
    /** A tap on the card (#24, cardActions): the card responds and gives under the finger. */
    onPress?(card: HTMLElement): void;
}

export function InfoCard({ game, hltb, locale, description, size = null, slots, proton, tier = 'main', onPress }: Props) {
    // The same stats as the Clean look (one builder), the three stat slots only: the featured stat has its own card.
    const stats = pageInfoStats(cleanStats(game, hltb, locale, size, slots, proton, tier, game.metacritic ?? null), slots);
    return <InfoCardPanel stats={stats} description={description} onPress={onPress} />;
}

export function InfoCardPanel({ stats, description, prefix = 'gg', onPress }: { stats: { key: string; label: string; value: string; tone?: string; suffix?: string }[]; description: string | null | undefined; prefix?: string; onPress?(card: HTMLElement): void }) {
    const desc = descriptionState(description);
    return (
        <CardShell className={`${prefix}-card`} onPress={onPress}>
            <div className={`${prefix}-stats`}>
                {stats.map((s) => <div key={s.key} data-stat={s.key}>
                    <div className={`${prefix}-label`}>{s.label}</div>
                    <div className={`${prefix}-value`}>{s.tone && <span className={`${prefix}-mark`} data-tone={s.tone} aria-hidden="true"><ValueMark tone={s.tone} /></span>}{s.value}<ValueSuffix prefix={prefix} suffix={s.suffix} /></div>
                </div>)}
            </div>
            {desc.kind === 'loading' && <p className={`${prefix}-desc`}><span className={`${prefix}-skeleton`} /></p>}
            {desc.kind === 'text' && <RollingText className={`${prefix}-desc`}>{desc.text}</RollingText>}
        </CardShell>
    );
}
