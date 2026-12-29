import { useEffect, useRef, useState } from 'react';
import ZoomViewer, { type ZoomViewerHandle } from './ZoomViewer';
import { useI18n } from '../i18n';
import { useDialog } from './useDialog';

interface Props {
  svg: string | null;
  /** 与预览区一致的图表画布背景色 */
  canvasColor: string;
  onClose: () => void;
}

export default function ZoomModal({ svg, canvasColor, onClose }: Props) {
  const viewerRef = useRef<ZoomViewerHandle>(null);
  const [zoom, setZoom] = useState(1);
  const { t } = useI18n();
  const dialogRef = useDialog<HTMLDivElement>(onClose);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
      // +/-/0 快捷键：+/- 缩放，0 复位（Esc 由 useDialog 统一处理）
      if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        viewerRef.current?.zoomIn();
      } else if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        viewerRef.current?.zoomOut();
      } else if (e.key === '0') {
        e.preventDefault();
        viewerRef.current?.reset();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="dialog-backdrop zoom-backdrop" onClick={onClose}>
      <div
        className="zoom-modal"
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="zoom-dialog-title"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="zoom-header">
          <h3 id="zoom-dialog-title">{t('zoom.title')}</h3>
          <div className="zoom-tools">
            <button
              type="button"
              className="zoom-tool"
              onClick={() => viewerRef.current?.zoomOut()}
              title={t('zoom.zoomOut')}
              aria-label={t('zoom.zoomOut')}
            >
              −
            </button>
            <span className="zoom-level" aria-live="polite">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              className="zoom-tool"
              onClick={() => viewerRef.current?.zoomIn()}
              title={t('zoom.zoomIn')}
              aria-label={t('zoom.zoomIn')}
            >
              +
            </button>
            <button
              type="button"
              className="zoom-tool wide"
              onClick={() => viewerRef.current?.reset()}
              title={t('zoom.fit')}
            >
              {t('zoom.fit')}
            </button>
            <button
              type="button"
              className="zoom-close"
              onClick={onClose}
              title={t('zoom.close')}
              aria-label={t('zoom.close')}
            >
              ✕
            </button>
          </div>
        </div>
        <div className="zoom-body" style={{ backgroundColor: canvasColor }}>
          <ZoomViewer
            ref={viewerRef}
            svg={svg}
            showBadge={false}
            grabCursor
            onScaleChange={setZoom}
            emptyText={t('zoom.empty')}
            badgeTitle={t('viewer.badgeTitle')}
          />
        </div>
        <div className="zoom-footer">{t('zoom.footer')}</div>
      </div>
    </div>
  );
}
