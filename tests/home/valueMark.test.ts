import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ValueMark, ValueSuffix } from '../../src/home/ProtonMark';
import { METACRITIC_COLOURS, markColourRules } from '../../src/logic/metacritic';

describe('ValueMark', () => {
    it('draws ProtonDB\'s atom for a rating, and a small filled square for a Metacritic band (mock-up C)', () => {
        expect(renderToStaticMarkup(createElement(ValueMark, { tone: 'gold' }))).toContain('<ellipse');
        const square = renderToStaticMarkup(createElement(ValueMark, { tone: 'mc-good' }));
        expect(square).toMatch(/<rect[^>]*fill="currentColor"/);
        expect(square).not.toContain('<ellipse');
    });
    it('adds the quiet suffix only when there is one', () => {
        expect(renderToStaticMarkup(createElement(ValueSuffix, { prefix: 'gh-chip', suffix: '/100' }))).toBe('<span class="gh-chip-of">/100</span>');
        expect(renderToStaticMarkup(createElement(ValueSuffix, { prefix: 'gh-chip', suffix: undefined }))).toBe('');
    });
});

describe('Metacritic colours', () => {
    it('are Metacritic\'s own green, yellow and red, one rule per band for a mark selector', () => {
        expect(Object.keys(METACRITIC_COLOURS)).toEqual(['mc-good', 'mc-mixed', 'mc-bad']);
        const rules = markColourRules((tone) => `.x[data-tone="${tone}"] .m`);
        expect(rules).toEqual([
            `.x[data-tone="mc-good"] .m { color: ${METACRITIC_COLOURS['mc-good']}; }`,
            `.x[data-tone="mc-mixed"] .m { color: ${METACRITIC_COLOURS['mc-mixed']}; }`,
            `.x[data-tone="mc-bad"] .m { color: ${METACRITIC_COLOURS['mc-bad']}; }`,
        ]);
    });
});
