import { viewBoxSize, intrinsicSize } from './exportImage';

/** 浏览器 canvas 在主流桌面/移动设备上的保守上限 */
export const MAX_EXPORT_EDGE = 12000;
export const MAX_EXPORT_AREA = 80_000_000; // 约 80 MP，超过后部分浏览器 toBlob 返回 null

export interface RasterSize {
  width: number;
  height: number;
}

/** 估算 PNG/JPG 的输出像素尺寸（与 exportRaster 使用同一套 viewBox 逻辑） */
export function estimateRasterSize(svg: string, scale: number): RasterSize {
  const base = viewBoxSize(svg) ?? intrinsicSize(svg);
  const s = Number.isFinite(scale) && scale > 0 ? scale : 1;
  return {
    width: Math.max(1, Math.round(base.width * s)),
    height: Math.max(1, Math.round(base.height * s)),
  };
}

/** 是否超出安全的 canvas 尺寸上限 */
export function isRasterTooLarge(size: RasterSize): boolean {
  return (
    size.width > MAX_EXPORT_EDGE ||
    size.height > MAX_EXPORT_EDGE ||
    size.width * size.height > MAX_EXPORT_AREA
  );
}
