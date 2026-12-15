import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Michael, 2026-12-15 (PS5 TV): a ring drawn outside a control read as a frame around it, not as the control being
// selected. Menus, pages and Home's controls draw their white edge inside (focusRing 'edge'), not outside ('menu').
const FILES = ['src/menu/styles.ts', 'src/menu/socialStyles.ts', 'src/menu/keyboard/styles.ts', 'src/storage/storageStyles.ts', 'src/downloads/downloadsStyles.ts', 'src/home/homeControlsCss.ts', 'src/home/homeCss.ts', 'src/styles/themeCss.ts', 'src/library/libraryStyles.ts'];

describe('focus edges are drawn inside the control', () => {
    for (const file of FILES) {
        it(`${file} draws no focus ring outside`, () => {
            expect(readFileSync(file, 'utf8')).not.toContain("focusRing('menu'");
        });
    }
});
