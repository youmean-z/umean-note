import { useEffect, useState } from 'react';
import {
  Keyboard,
  Platform,
  type KeyboardEvent,
} from 'react-native';
import type { EditorBridge } from '@10play/tentap-editor';

export const EDITOR_TOOLBAR_HEIGHT = 44;
/** 光标与遮挡区之间的空隙 */
export const EDITOR_CARET_GAP = 48;

type EditorWithScroll = EditorBridge & {
  updateScrollThresholdAndMargin?: (bottom: number) => void;
};

export type KeyboardLiftState = {
  height: number;
  durationMs: number;
};

/** 键盘高度（硬滚用；不再靠 LayoutAnimation 抬 padding） */
export function useKeyboardHeight(): KeyboardLiftState {
  const [state, setState] = useState<KeyboardLiftState>({
    height: 0,
    durationMs: 250,
  });

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const show = Keyboard.addListener(showEvent, (event: KeyboardEvent) => {
      setState({
        height: Math.max(0, Math.round(event.endCoordinates.height)),
        durationMs:
          event.duration && event.duration > 0 ? event.duration : 250,
      });
    });
    const hide = Keyboard.addListener(hideEvent, (event: KeyboardEvent) => {
      setState({
        height: 0,
        durationMs:
          event.duration && event.duration > 0 ? event.duration : 250,
      });
    });

    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  return state;
}

/** 工具栏距屏幕底：iOS 贴键盘顶，Android 窗口已抬则贴底 */
export function toolbarBottomOffset(keyboardHeight: number): number {
  if (keyboardHeight <= 0) {
    return 0;
  }
  return Platform.OS === 'ios' ? keyboardHeight : 0;
}

function overlayInset(keyboardHeight: number): number {
  // iOS WebView 仍被键盘盖住；Android adjustResize 后主要被工具栏盖住
  return Platform.OS === 'ios'
    ? keyboardHeight + EDITOR_TOOLBAR_HEIGHT + EDITOR_CARET_GAP
    : EDITOR_TOOLBAR_HEIGHT + EDITOR_CARET_GAP;
}

/**
 * 硬滚（位置准）+ 平滑 scrollTo（减轻顿挫）。
 * 空段落用 marker 量 caret，绝不回退整页 ProseMirror。
 */
export function hardRevealCaretSmooth(
  editor: EditorBridge,
  keyboardHeight: number,
  keyboardUp: boolean,
  durationMs = 250,
) {
  const scrollEditor = editor as EditorWithScroll;
  if (!keyboardUp) {
    scrollEditor.updateScrollThresholdAndMargin?.(0);
    return;
  }

  const gap = overlayInset(keyboardHeight);
  const duration = Math.max(180, Math.min(durationMs, 400));
  scrollEditor.updateScrollThresholdAndMargin?.(gap);

  scrollEditor.webviewRef.current?.injectJavaScript(`
    (function () {
      var gap = ${gap};
      var duration = ${duration};
      var scroller = document.querySelector('#root > div');
      var sel = window.getSelection && window.getSelection();
      if (!scroller || !sel || sel.rangeCount === 0) return;

      function caretBottom(range) {
        var rects = range.getClientRects();
        if (rects && rects.length > 0) {
          var last = rects[rects.length - 1];
          if (last && last.height > 0) return last.bottom;
        }
        var box = range.getBoundingClientRect();
        if (box && box.height > 0) return box.bottom;
        try {
          var marker = document.createElement('span');
          marker.textContent = '\\u200b';
          marker.style.cssText =
            'display:inline-block;width:0;height:1em;padding:0;margin:0;border:0;';
          var clone = range.cloneRange();
          clone.collapse(true);
          clone.insertNode(marker);
          var m = marker.getBoundingClientRect();
          var bottom = m.bottom;
          var parent = marker.parentNode;
          if (parent) {
            parent.removeChild(marker);
            if (parent.normalize) parent.normalize();
          }
          if (bottom > 0) return bottom;
        } catch (e) {}
        return null;
      }

      var bottom = caretBottom(sel.getRangeAt(0));
      if (bottom == null) return;

      var scRect = scroller.getBoundingClientRect();
      var limit = scRect.bottom - gap;
      var delta = bottom - limit;
      if (delta <= 1) return;

      var from = scroller.scrollTop;
      var to = from + delta;

      // 优先原生平滑滚动
      if (typeof scroller.scrollTo === 'function') {
        try {
          scroller.scrollTo({ top: to, behavior: 'smooth' });
          return;
        } catch (e) {}
      }

      // 回退：ease-out 插值，时长贴近键盘
      var start = performance.now();
      function easeOutCubic(t) {
        return 1 - Math.pow(1 - t, 3);
      }
      function frame(now) {
        var t = Math.min(1, (now - start) / duration);
        scroller.scrollTop = from + (to - from) * easeOutCubic(t);
        if (t < 1) requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    })();
    true;
  `);
}
