/**
 * The ProtonDB chip's mark: an atom (three orbits round a nucleus), drawn only in lines in the text colour, which
 * homeCss sets to the rating's. Simple Icons' ProtonDB logo is a filled tile with the atom cut out of it, which read
 * as a coloured square at chip size (seen on the Deck, 2026-11-10).
 */
export function ProtonMark() {
    return (
        <svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true">
            <g fill="none" stroke="currentColor" strokeWidth="1.6">
                <ellipse cx="12" cy="12" rx="10.4" ry="4" />
                <ellipse cx="12" cy="12" rx="10.4" ry="4" transform="rotate(60 12 12)" />
                <ellipse cx="12" cy="12" rx="10.4" ry="4" transform="rotate(-60 12 12)" />
            </g>
            <circle cx="12" cy="12" r="2.1" fill="currentColor" />
        </svg>
    );
}

/** Metacritic's mark (mock-up C): a small filled square in the score band's colour, which the stylesheet sets. */
function ScoreMark() {
    return (
        <svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true">
            <rect x="3" y="3" width="18" height="18" rx="4" fill="currentColor" />
        </svg>
    );
}

/** The mark before a stat's value: Metacritic's square for its bands (`mc-…`), ProtonDB's atom for its ratings. */
export function ValueMark({ tone }: { tone: string }) {
    return tone.startsWith('mc-') ? <ScoreMark /> : <ProtonMark />;
}

/** Quiet text after a stat's value (Metacritic's "/100"), styled by `${prefix}-of`; nothing without one. */
export function ValueSuffix({ prefix, suffix }: { prefix: string; suffix?: string }) {
    return suffix ? <span className={`${prefix}-of`}>{suffix}</span> : null;
}
