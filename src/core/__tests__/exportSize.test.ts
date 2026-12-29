import { describe, expect, it } from 'vitest';
import {
  estimateRasterSize,
  isRasterTooLarge,
  MAX_EXPORT_EDGE,
} from '../exportSize';

describe('estimateRasterSize', () => {
  it('按 viewBox 尺寸乘以倍率', () => {
    expect(estimateRasterSize('<svg viewBox="0 0 100 50"></svg>', 2)).toEqual({
      width: 200,
      height: 100,
    });
  });

  it('没有 viewBox 时回退到 width/height 属性', () => {
    expect(estimateRasterSize('<svg width="800" height="600"></svg>', 3)).toEqual({
      width: 2400,
      height: 1800,
    });
  });

  it('非法倍率按 1 处理，且结果至少 1px', () => {
    expect(estimateRasterSize('<svg viewBox="0 0 0.2 0.2"></svg>', 1)).toEqual({
      width: 1,
      height: 1,
    });
    expect(estimateRasterSize('<svg viewBox="0 0 100 100"></svg>', 0)).toEqual({
      width: 100,
      height: 100,
    });
  });
});

describe('isRasterTooLarge', () => {
  it('常规尺寸不超限', () => {
    expect(isRasterTooLarge({ width: 2400, height: 1800 })).toBe(false);
    expect(isRasterTooLarge({ width: MAX_EXPORT_EDGE, height: 100 })).toBe(false);
  });

  it('单边超限或总面积超限都判定过大', () => {
    expect(isRasterTooLarge({ width: MAX_EXPORT_EDGE + 1, height: 100 })).toBe(true);
    expect(isRasterTooLarge({ width: 10000, height: 10000 })).toBe(true);
  });
});
