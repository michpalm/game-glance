/**
 * The logo's shadow (#98): tight on the letters so a logo reads on bright art, without the wide soft shade that darkened
 * the screen around it. [y, blur, alpha] in canvas units; Home draws them in px, the page in its d unit.
 */
const LOGO_SHADOW: readonly (readonly [number, number, string])[] = [[1.5, 1.5, '.65'], [1.5, 8, '.55'], [0, 25, '.4']];

export function logoShadow(unit: (n: number) => string): string {
    return LOGO_SHADOW.map(([y, blur, a]) => `drop-shadow(0 ${y ? unit(y) : 0} ${unit(blur)} rgba(0,0,0,${a}))`).join(' ');
}
