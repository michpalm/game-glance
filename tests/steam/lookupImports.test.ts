import { readdirSync, readFileSync, statSync } from 'fs';
import { join, relative } from 'path';
import { describe, expect, it } from 'vitest';

const SRC = join(__dirname, '../../src');
const FORBIDDEN = ['findModule', 'findModuleExport', 'findAllModules', 'findClassModule', 'findModuleChild'];

function files(dir: string): string[] {
    return readdirSync(dir).flatMap(name => {
        const path = join(dir, name);
        return statSync(path).isDirectory() ? files(path) : /\.tsx?$/.test(name) ? [path] : [];
    });
}

describe('Steam lookups', () => {
    it('no source file outside src/steam/lookup.ts imports Decky\'s module search', () => {
        const offenders: string[] = [];
        for (const file of files(SRC)) {
            const rel = relative(SRC, file);
            if (rel === join('steam', 'lookup.ts')) continue;
            for (const m of readFileSync(file, 'utf8').matchAll(/import\s*\{([^}]*)\}\s*from\s*['"]@decky\/ui['"]/g)) {
                const names = m[1].split(',').map(n => n.trim().split(/\s+as\s+/)[0]);
                const bad = names.filter(n => FORBIDDEN.includes(n));
                if (bad.length) offenders.push(`${rel}: ${bad.join(', ')}`);
            }
        }
        expect(offenders).toEqual([]);
    });

    it('lookups keyed by rc.4\'s minified export names never reach Steam\'s scopes (review C1)', () => {
        // In a Vite scope those two-letter names are random local variables; steamCloud's filter even calls `qw()`.
        for (const rel of ['home/steamCloud.ts', 'home/steamPill.ts', 'home/gameMenu.ts', 'home/steamTrending.ts', 'menu/components/MenuKeyboard.tsx']) {
            const text = readFileSync(join(SRC, rel), 'utf8');
            expect(text, rel).toMatch(/findSteamModuleExportsOnly as findModule\b/);
            expect(text, rel).not.toMatch(/findSteamModule as findModule\b/);
        }
    });
});
