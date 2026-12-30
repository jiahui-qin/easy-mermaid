import { describe, expect, it } from 'vitest';
import { embedHandFonts } from '../handFonts';
import { SKETCH_HAND_FONT, WHITEBOARD_HAND_FONT } from '../fontNames';

describe('embedHandFonts', () => {
  it('普通预设的 SVG 原样返回，不背字体数据', () => {
    const svg = '<svg viewBox="0 0 10 10"><style>.label{font-family:Arial;}</style></svg>';
    expect(embedHandFonts(svg)).toBe(svg);
  });

  it('用到手写字体时在根节点内嵌 @font-face data URL', () => {
    const svg =
      `<svg viewBox="0 0 10 10"><style>.label{font-family:"${SKETCH_HAND_FONT}","KaiTi";}</style></svg>`;
    const out = embedHandFonts(svg);
    expect(out).toContain('data-bm-fonts="1"');
    expect(out).toContain('@font-face');
    expect(out).toContain('data:font/woff2;base64,');
    expect(out).toMatch(new RegExp(SKETCH_HAND_FONT));
    expect(out).not.toContain(WHITEBOARD_HAND_FONT);
  });

  it('两款字体同时出现时各自内嵌一次', () => {
    const svg = `<svg><text font-family="${SKETCH_HAND_FONT}, ${WHITEBOARD_HAND_FONT}">x</text></svg>`;
    const out = embedHandFonts(svg);
    expect(out.match(/@font-face/g)?.length).toBe(2);
  });
});
