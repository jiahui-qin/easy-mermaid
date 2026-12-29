import { useEffect, useRef } from 'react';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

function getFocusable(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (el) => el.getClientRects().length > 0
  );
}

/**
 * 模态弹窗的可访问性基础行为：
 * - 打开时把焦点移入弹窗（优先 [data-autofocus]，否则弹窗容器本身）
 * - Tab / Shift+Tab 在弹窗内循环，不逃逸到背景页面
 * - Esc 关闭（捕获阶段拦截，避免被其他全局快捷键重复处理）
 * - 关闭后把焦点还给触发元素
 *
 * 用法：const dialogRef = useDialog(onClose); <div ref={dialogRef} role="dialog" aria-modal="true" tabIndex={-1}>
 */
export function useDialog<T extends HTMLElement = HTMLDivElement>(onClose: () => void) {
  const dialogRef = useRef<T>(null);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });

  useEffect(() => {
    const root = dialogRef.current;
    if (!root) return;
    const previous = document.activeElement as HTMLElement | null;
    const initial = root.querySelector<HTMLElement>('[data-autofocus]') ?? root;
    // 防止在隐藏/动画容器上 focus 失败
    initial.focus?.({ preventScroll: true });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeRef.current();
        return;
      }
      if (e.key !== 'Tab') return;
      const items = getFocusable(root);
      if (items.length === 0) {
        e.preventDefault();
        root.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (e.shiftKey) {
        if (active === first || active === root || !root.contains(active)) {
          e.preventDefault();
          last.focus();
        }
      } else if (active === last || !root.contains(active)) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('keydown', onKeyDown, true);
      // 关闭后归还焦点（元素可能已被卸载，用可选调用兜底）
      if (previous && document.contains(previous)) previous.focus({ preventScroll: true });
    };
  }, []);

  return dialogRef;
}
