/**
 * A Library cover's art (Michael, 2026-11-27, option A). Steam keeps one custom cover per game, whatever its shape; a
 * square one (made for Home's square covers) is never cut to the Library's tall card: the Library shows Steam's own tall
 * cover instead, and a game with none (a non-Steam shortcut) shows the square whole. Pure.
 */
export interface LibraryCoverArt {
    urls: string[];
    /** 'whole': the art fits inside the card on a blurred copy of itself. */
    fit: 'crop' | 'whole';
    /** Custom art whose shape is not known yet: measure the first of these that loads (coverLook.rememberSquare). */
    measure?: string[];
}

export function libraryCover(input: {
    /** The game's custom (SteamGridDB) cover files. */
    custom: string[];
    /** Steam's own tall cover. */
    tall: string[];
    /** Steam's wide header, the last fallback. */
    wide: string[];
    /** The custom cover measured square: its url; null: not square; undefined: not measured yet (coverLook.knownSquare). */
    square: string | null | undefined;
}): LibraryCoverArt {
    const steam = [...input.tall, ...input.wide];
    if (input.custom.length === 0) return { urls: [...new Set(steam)], fit: 'crop' };
    if (typeof input.square === 'string') return input.tall.length > 0 ? { urls: [...new Set(input.tall)], fit: 'crop' } : { urls: [input.square], fit: 'whole' };
    const urls = [...new Set([...input.custom, ...steam])];
    return input.square === undefined ? { urls, fit: 'crop', measure: input.custom } : { urls, fit: 'crop' };
}
