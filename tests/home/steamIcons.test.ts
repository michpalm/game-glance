import { describe, expect, it } from 'vitest';
import { isDialogCheck, isPageControllerIcon, isStreamMenuClasses, PAGE_GLYPH_TYPES, pageControllerType } from '../../src/home/steamIcons';

describe('isPageControllerIcon', () => {
    // The shape of Steam's game-page controller icon (its export name is minified and changes between Steam builds).
    const steam = 'function Ge(){return(0,n.jsx)("svg",{version:"1.1",id:"Layer_2",className:"SVGIcon_Button SVGIcon_BigPicture",viewBox:"0 0 256 256",children:(0,n.jsx)("path",{fill:"currentColor",d:"M213.771,68.659c-4.108-7.066"})})}';
    it("knows Steam's game-page controller icon by its class and path", () => {
        expect(isPageControllerIcon(steam)).toBe(true);
    });
    it('not another Big Picture icon, nor a long function that merely mentions both', () => {
        expect(isPageControllerIcon(steam.replace('M213.771,68.659', 'M10,10'))).toBe(false);
        expect(isPageControllerIcon(`${steam}${' '.repeat(5000)}`)).toBe(false);
    });
});

describe('isDialogCheck', () => {
    // Steam's tick in its "Play from" menu (an SVGIcon_DialogCheck with a blue gradient; minified export name).
    const steam = 'function le(e){let t=e.highlightColor||"#00ccff",r=e.color||"#2d73ff";return(0,n.jsx)("svg",{className:"SVGIcon_Button SVGIcon_DialogCheck"})}';
    it("knows Steam's dialog tick by its class", () => {
        expect(isDialogCheck(steam)).toBe(true);
        expect(isDialogCheck(steam.replace('DialogCheck', 'DialogClose'))).toBe(false);
        expect(isDialogCheck(`${steam}${' '.repeat(5000)}`)).toBe(false);
    });
});

describe('isStreamMenuClasses', () => {
    it("is Steam's Play-button class map with the \"Play from\" menu's classes", () => {
        expect(isStreamMenuClasses({ PlayButtonContainer: 'a', StreamingContextMenuItem: 'b', CheckContainer: 'c', StreamingTargetLabel: 'd' })).toBe(true);
        expect(isStreamMenuClasses({ PlayButtonContainer: 'a', CheckContainer: 'c' })).toBe(false);
        expect(isStreamMenuClasses(null)).toBe(false);
    });
});

describe('pageControllerType', () => {
    // Steam's game page draws the most recently active controller's own glyph for these types (its controller button, read
    // on the PS5's Steam, 2026-12-15) and the generic Big Picture gamepad for any other; Home's circle follows it.
    it('the controller types the page draws as themselves: Xbox 360/One/Elite, PS4, PS5 and its Edge', () => {
        expect([...PAGE_GLYPH_TYPES].sort((a, b) => a - b)).toEqual([31, 32, 34, 45, 46, 48]);
    });
    it('the most recently active controller, when the page draws its own glyph (a DualSense on the PS5)', () => {
        const store = { GetController: (i: number) => (i === 0 ? { eControllerType: 45, eControllerStyle: 1 } : undefined), GetControllers: () => [] };
        expect(pageControllerType(store, 0)).toEqual({ controllerType: 45, controllerStyle: 1 });
    });
    it('the first controller when none was active yet, as the page does', () => {
        const store = { GetController: () => undefined, GetControllers: () => [{ eControllerType: 34, eControllerStyle: 0 }] };
        expect(pageControllerType(store, 0)).toEqual({ controllerType: 34, controllerStyle: 0 });
    });
    it('null (the generic gamepad) for another type, no controller, or no store', () => {
        const steamController = { GetController: () => ({ eControllerType: 2, eControllerStyle: 0 }), GetControllers: () => [] };
        expect(pageControllerType(steamController, 0)).toBeNull();
        expect(pageControllerType({ GetController: () => undefined, GetControllers: () => [] }, 0)).toBeNull();
        expect(pageControllerType(null, 0)).toBeNull();
        expect(pageControllerType({ GetController: () => { throw new Error('gone'); }, GetControllers: () => [] }, 0)).toBeNull();
    });
});
