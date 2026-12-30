import kalamUrl from '../assets/fonts/kalam-400.woff2?inline';
import patrickUrl from '../assets/fonts/patrick-hand-400.woff2?inline';
import { SKETCH_HAND_FONT, WHITEBOARD_HAND_FONT } from './fontNames';

interface FontFaceAsset {
  family: string;
  src: string;
}

// ?inline 会把 woff2 变成 data URL：既用于页面 @font-face，也用于导出 SVG 内嵌字体，
// 这样 PNG/JPG/SVG 导出都能保留手写体，而不是回退到系统字体。
const FACES: FontFaceAsset[] = [
  { family: SKETCH_HAND_FONT, src: kalamUrl },
  { family: WHITEBOARD_HAND_FONT, src: patrickUrl },
];

let registration: Promise<void> | null = null;

function fontFaceCss(faces: FontFaceAsset[], display?: string): string {
  return faces
    .map(
      (f) =>
        `@font-face{font-family:"${f.family}";src:url("${f.src}") format("woff2");font-weight:400;font-style:normal;${
          display ? `font-display:${display};` : ''
        }}`
    )
    .join('\n');
}

/** 确保两款手写字体已经加载，首次渲染前等待，避免先闪一帧系统字体。 */
export function ensureHandFonts(): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document)) return Promise.resolve();
  if (!registration) {
    if (!document.querySelector('style[data-bm-hand-fonts]')) {
      const style = document.createElement('style');
      style.setAttribute('data-bm-hand-fonts', '');
      style.textContent = fontFaceCss(FACES, 'block');
      document.head.appendChild(style);
    }
    registration = Promise.all(
      FACES.map((f) => document.fonts.load(`16px "${f.family}"`).catch(() => []))
    ).then(() => undefined);
  }
  return registration;
}

/**
 * 把用到的自托管字体 @font-face 内嵌进独立 SVG。
 * 仅当 SVG 文本里确实出现对应字体族名时注入，避免普通预设的导出文件白背一份字体。
 */
export function embedHandFonts(svg: string): string {
  const needed = FACES.filter((f) => svg.includes(f.family));
  if (needed.length === 0) return svg;
  const css = fontFaceCss(needed);
  return svg.replace(/<svg([^>]*)>/, `<svg$1><defs data-bm-fonts="1"><style>${css}</style></defs>`);
}
