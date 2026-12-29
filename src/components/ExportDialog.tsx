import { useState } from 'react';
import type { ExportFormat } from '../core/exportImage';
import { exportRaster, exportSvg } from '../core/exportImage';
import { estimateRasterSize, isRasterTooLarge } from '../core/exportSize';
import { useI18n } from '../i18n';
import { useDialog } from './useDialog';

interface Props {
  svg: string | null;
  defaultFilename: string;
  /** 图表自身的背景色（预设的 themeVariables.background），用于“当前主题背景”导出 */
  themeColor: string;
  onClose: () => void;
}

type Background = 'transparent' | 'white' | 'current';

export default function ExportDialog({ svg, defaultFilename, themeColor, onClose }: Props) {
  const [format, setFormat] = useState<ExportFormat>('png');
  const [scale, setScale] = useState<number>(2);
  // 默认导出图表自己的背景（深浅一致），与预览画布保持所见即所得
  const [background, setBackground] = useState<Background>('current');
  const [filename, setFilename] = useState(defaultFilename);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const { t } = useI18n();
  const dialogRef = useDialog<HTMLDivElement>(onClose);

  // defaultFilename 变化时同步文件名：render 期间调 setState 是官方文档推荐的
  // "derive state during render" 模式，比 effect 里 setState 少一次级联渲染
  const [lastDefault, setLastDefault] = useState(defaultFilename);
  if (defaultFilename !== lastDefault) {
    setLastDefault(defaultFilename);
    setFilename(defaultFilename);
  }

  const dims = svg && format !== 'svg' ? estimateRasterSize(svg, scale) : null;
  const tooLarge = !!dims && isRasterTooLarge(dims);
  const effectiveBackground: Background =
    format === 'jpg' && background === 'transparent' ? 'white' : background;

  const chooseFormat = (f: ExportFormat) => {
    setFormat(f);
    setErr(null);
    // JPG 没有透明通道：切到 JPG 时把“透明”归位为白色，避免下拉框显示一个不生效的值
    if (f === 'jpg' && background === 'transparent') setBackground('white');
  };

  const doExport = async () => {
    if (!svg || tooLarge) return;
    setBusy(true);
    setErr(null);
    try {
      const base = sanitizeFilename(filename.trim() || 'mermaid');
      if (format === 'svg') {
        exportSvg(svg, ensureExt(base, 'svg'));
      } else {
        await exportRaster(svg, {
          format,
          scale,
          background: effectiveBackground,
          backgroundColor: effectiveBackground === 'current' ? themeColor : undefined,
          filename: ensureExt(base, format),
        });
      }
      onClose();
    } catch (e: any) {
      setErr(e?.message ?? String(e));
    } finally {
      setBusy(false);
    }
  };

  const bgOptions: Array<[Background, string]> =
    format === 'jpg'
      ? [
          ['white', t('exportDialog.bgWhite')],
          ['current', t('exportDialog.bgCurrent')],
        ]
      : [
          ['white', t('exportDialog.bgWhite')],
          ['transparent', t('exportDialog.bgTransparent')],
          ['current', t('exportDialog.bgCurrent')],
        ];

  return (
    <div className="dialog-backdrop" onClick={onClose}>
      <div
        className="dialog"
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="export-dialog-title"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <h3 id="export-dialog-title">{t('exportDialog.title')}</h3>
        {!svg && <div className="hint">{t('exportDialog.empty')}</div>}
        <div className="field">
          <div className="field-label" id="export-format-label">
            {t('exportDialog.format')}
          </div>
          <div className="row" role="group" aria-labelledby="export-format-label">
            {(['png', 'jpg', 'svg'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => chooseFormat(f)}
                className={format === f ? 'primary' : ''}
                aria-pressed={format === f}
              >
                {f.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
        {format !== 'svg' && (
          <>
            <div className="field">
              <div className="field-label" id="export-scale-label">
                {t('exportDialog.resolution')}
              </div>
              <div className="row" role="group" aria-labelledby="export-scale-label">
                {[1, 2, 3].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setScale(s)}
                    className={scale === s ? 'primary' : ''}
                    aria-pressed={scale === s}
                  >
                    {s}x
                  </button>
                ))}
              </div>
            </div>
            <div className="field">
              <label htmlFor="export-background">{t('exportDialog.background')}</label>
              <select
                id="export-background"
                value={effectiveBackground}
                onChange={(e) => setBackground(e.target.value as Background)}
              >
                {bgOptions.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            {dims && (
              <div className="hint export-size" aria-live="polite">
                {t('exportDialog.size', { width: dims.width, height: dims.height })}
              </div>
            )}
            {tooLarge && (
              <div className="hint error-hint" role="alert">
                {t('exportDialog.tooLarge')}
              </div>
            )}
          </>
        )}
        <div className="field">
          <label htmlFor="export-filename">{t('exportDialog.filename')}</label>
          <input
            id="export-filename"
            type="text"
            value={filename}
            onChange={(e) => setFilename(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !busy && svg) void doExport();
            }}
          />
        </div>
        {err && (
          <div className="hint error-hint" role="alert">
            {err}
          </div>
        )}
        <div className="actions">
          <button type="button" onClick={onClose} disabled={busy}>
            {t('exportDialog.cancel')}
          </button>
          <button
            type="button"
            className="primary"
            onClick={doExport}
            disabled={!svg || busy || tooLarge}
          >
            {busy ? t('exportDialog.exporting') : t('exportDialog.doExport')}
          </button>
        </div>
      </div>
    </div>
  );
}

function ensureExt(name: string, ext: string) {
  return name.toLowerCase().endsWith(`.${ext}`) ? name : `${name}.${ext}`;
}

/** 去掉各平台文件名里的非法字符与首尾空白/句点，避免下载失败或异常文件名 */
function sanitizeFilename(name: string): string {
  const cleaned = Array.from(name)
    .filter((ch) => ch.charCodeAt(0) >= 32)
    .join('')
    .replace(/[\\/:*?"<>|]/g, '-')
    .replace(/^[. ]+|[. ]+$/g, '')
    .slice(0, 120);
  return cleaned || 'mermaid';
}
