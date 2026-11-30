import { describe, expect, it } from 'vitest';
import { cardBaseCss } from '../../src/styles/themeCss';

describe('Metacritic featured card CSS (F3)', () => {
    const css = cardBaseCss('gh-normal', (n) => `${n}px`);
    it('fills the score tile with its band colour, the score in dark text', () => {
        expect(css).toContain('.gh-normal-featured-score[data-tone="mc-good"] { background: #66cc33; }');
        expect(css).toContain('.gh-normal-featured-score[data-tone="mc-bad"] { background: #ff4b3e; color: #fff; }');
        expect(css).toMatch(/\.gh-normal-featured-score \{[^}]*display: flex;[^}]*font-weight: 800;/);
    });
    it('lays the library dots on one line, each in its band, the game\'s own bigger and ringed', () => {
        expect(css).toMatch(/\.gh-normal-dots \{[^}]*position: relative;/);
        expect(css).toMatch(/\.gh-normal-dots > span \{[^}]*position: absolute;[^}]*opacity: 0\.45;/);
        expect(css).toContain('.gh-normal-dots > span[data-tone="mc-mixed"] { background: #ffcc33; }');
        expect(css).toMatch(/\.gh-normal-dots > span\[data-me\] \{[^}]*opacity: 1;[^}]*box-shadow:/);
    });
});
