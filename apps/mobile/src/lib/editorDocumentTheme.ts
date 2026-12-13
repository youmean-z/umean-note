import { useEffect, useRef } from 'react';
import type { EditorBridge } from '@10play/tentap-editor';
import type { ResolvedTheme } from '../theme';

function cssHex(value: string, fallback: string): string {
  return /^#[0-9A-Fa-f]{3,8}$/.test(value) ? value : fallback;
}

/** 编辑器已经打开时改主题。首帧由 createTenTapEditorHtml 写在页面上。 */
export function applyEditorDocumentTheme(
  editor: EditorBridge,
  theme: ResolvedTheme,
  paper: string,
  ink: string,
): void {
  const mode = theme === 'dark' ? 'dark' : 'light';
  const bg = cssHex(paper, mode === 'dark' ? '#1E293B' : '#FFFFFF');
  const fg = cssHex(ink, mode === 'dark' ? '#E2E8F0' : '#1C1917');
  editor.webviewRef.current?.injectJavaScript(`
    (function () {
      var root = document.documentElement;
      if (!root) return;
      root.dataset.theme = '${mode}';
      root.style.background = '${bg}';
      root.style.colorScheme = '${mode}';
      if (document.body) document.body.style.background = '${bg}';
      var page = document.getElementById('root');
      if (page) page.style.background = '${bg}';
      var surface = document.querySelector('.umean-editor');
      if (surface) surface.style.background = '${bg}';
      var prose = document.querySelector('.ProseMirror');
      if (prose) {
        prose.style.background = '${bg}';
        prose.style.color = '${fg}';
        prose.style.caretColor = '${fg}';
      }
    })();
    true;
  `);
}

/** 首帧主题已经在 HTML 里。只有打开后再切换时才注入，避免进页闪一下。 */
export function useEditorDocumentTheme(
  editor: EditorBridge,
  theme: ResolvedTheme,
  paper: string,
  ink: string,
): void {
  const baked = useRef({ theme, paper, ink });

  useEffect(() => {
    if (
      baked.current.theme === theme &&
      baked.current.paper === paper &&
      baked.current.ink === ink
    ) {
      return;
    }
    baked.current = { theme, paper, ink };
    applyEditorDocumentTheme(editor, theme, paper, ink);
  }, [editor, theme, paper, ink]);
}
