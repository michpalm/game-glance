import { describe, expect, it } from 'vitest';
import { libraryCover } from '../../src/library/libraryCover';

// Michael, 2026-11-27 (option A): Steam keeps one custom cover per game. A square one (for Home's square covers) is not cut
// to the Library's tall card: the Library shows Steam's own tall cover; a shortcut, with none, shows the square whole.
describe('libraryCover', () => {
    const custom = ['/customimages/12p.png'], tall = ['https://a/12/library_600x900.jpg'], wide = ['https://a/12/header.jpg'];
    it('without custom art: Steam\'s covers, cropped as before', () => {
        expect(libraryCover({ custom: [], tall, wide, square: undefined })).toEqual({ urls: [...tall, ...wide], fit: 'crop' });
    });
    it('custom art not measured yet: shown as before, and to be measured', () => {
        expect(libraryCover({ custom, tall, wide, square: undefined })).toEqual({ urls: [...custom, ...tall, ...wide], fit: 'crop', measure: custom });
    });
    it('custom art that is not square: shown as before', () => {
        expect(libraryCover({ custom, tall, wide, square: null })).toEqual({ urls: [...custom, ...tall, ...wide], fit: 'crop' });
    });
    it('square custom art: Steam\'s own tall cover instead, the square never cut', () => {
        expect(libraryCover({ custom, tall, wide, square: custom[0] })).toEqual({ urls: tall, fit: 'crop' });
    });
    it('square custom art and no tall Steam cover (a shortcut): the square whole', () => {
        expect(libraryCover({ custom, tall: [], wide, square: custom[0] })).toEqual({ urls: [custom[0]], fit: 'whole' });
    });
});
