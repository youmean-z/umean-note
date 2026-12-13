import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  FlatList,
  Image,
  Text,
  TouchableOpacity,
  View,
  type ImageSourcePropType,
  type LayoutChangeEvent,
} from 'react-native';
import {
  DEFAULT_TOOLBAR_ITEMS,
  Images,
  Toolbar,
  useBridgeState,
  useKeyboardAccessory,
  type EditorBridge,
  type ToolbarItem,
} from '@10play/tentap-editor';

import type { ColorTokens } from '../../theme';
import { toolbarChromeStyles } from './buildToolbarTheme';

type HeadingLevel = 2 | 3 | 4;

type HeadingCapableEditor = EditorBridge & {
  toggleHeading: (level: HeadingLevel) => void;
};

type InsertCapableEditor = EditorBridge & {
  toggleCodeBlock?: () => void;
  insertCallout?: (type?: 'info' | 'tip' | 'warning' | 'danger' | null) => void;
  applyMath?: (latex: string, kind: 'inline' | 'block') => void;
  insertMermaid?: () => void;
  setHorizontalRule?: () => void;
  insertTable?: () => void;
};

type TableAlign = 'left' | 'center' | 'right';

type TableCapableEditor = EditorBridge & {
  addRowBefore?: () => void;
  addRowAfter?: () => void;
  addColumnBefore?: () => void;
  addColumnAfter?: () => void;
  deleteRow?: () => void;
  deleteColumn?: () => void;
  deleteTable?: () => void;
  setCellAlign?: (align: TableAlign) => void;
  setRowAlign?: (align: TableAlign) => void;
  setColumnAlign?: (align: TableAlign) => void;
};

type TableBarAction =
  | 'addRowBefore'
  | 'addRowAfter'
  | 'addColumnBefore'
  | 'addColumnAfter'
  | 'deleteRow'
  | 'deleteColumn'
  | 'alignLeft'
  | 'alignCenter'
  | 'alignRight'
  | 'alignRowCenter'
  | 'alignColumnCenter'
  | 'deleteTable';

type InsertBlockAction =
  | 'code'
  | 'callout'
  | 'mathInline'
  | 'mathBlock'
  | 'mermaid'
  | 'hr'
  | 'table';

const INSERT_SUB_ITEMS: Array<{ key: InsertBlockAction; label: string }> = [
  { key: 'code', label: '代码' },
  { key: 'callout', label: '提示' },
  { key: 'mathInline', label: '行公' },
  { key: 'mathBlock', label: '块公' },
  { key: 'mermaid', label: '流程' },
  { key: 'hr', label: '分割' },
  { key: 'table', label: '表格' },
];

function tableActionAlign(action: TableBarAction): TableAlign | null {
  switch (action) {
    case 'alignLeft':
      return 'left';
    case 'alignCenter':
      return 'center';
    case 'alignRight':
      return 'right';
    default:
      return null;
  }
}

const TABLE_SUB_ITEMS: Array<{ key: TableBarAction; label: string }> = [
  { key: 'addRowBefore', label: '上行' },
  { key: 'addRowAfter', label: '下行' },
  { key: 'addColumnBefore', label: '左列' },
  { key: 'addColumnAfter', label: '右列' },
  { key: 'deleteRow', label: '删行' },
  { key: 'deleteColumn', label: '删列' },
  { key: 'alignLeft', label: '左' },
  { key: 'alignCenter', label: '中' },
  { key: 'alignRight', label: '右' },
  { key: 'alignRowCenter', label: '行中' },
  { key: 'alignColumnCenter', label: '列中' },
  { key: 'deleteTable', label: '删表' },
];

const toolbarImageIcon = require('../../../assets/toolbar/image.png');
const toolbarNoteIcon = require('../../../assets/toolbar/note.png');
const toolbarPlusIcon = require('../../../assets/toolbar/plus.png');

const PLAIN_TOOLBAR_LABELS = new Set([
  'Undo',
  'Redo',
  'Bold',
  'Italic',
  'Task list',
  'Ordered list',
  'Bullet list',
  'Underline',
  'Strikethrough',
  'Link',
]);

type ToolbarPlacementState = {
  isCodeBlockActive?: boolean;
  isBlockMathActive?: boolean;
  isImageActive?: boolean;
  isHorizontalRuleActive?: boolean;
  isTableActive?: boolean;
  isCalloutActive?: boolean;
  isBlockquoteActive?: boolean;
  isBulletListActive?: boolean;
  isOrderedListActive?: boolean;
  isTaskListActive?: boolean;
  cellAlign?: TableAlign | null;
};

function readToolbarPlacement(state: ToolbarPlacementState): 'hidden' | 'plain' | 'full' {
  if (
    state.isCodeBlockActive ||
    state.isBlockMathActive ||
    state.isImageActive ||
    state.isHorizontalRuleActive
  ) {
    return 'hidden';
  }
  if (
    state.isTableActive ||
    state.isCalloutActive ||
    state.isBlockquoteActive ||
    state.isBulletListActive ||
    state.isOrderedListActive ||
    state.isTaskListActive
  ) {
    return 'plain';
  }
  return 'full';
}

export type NoteEditorToolbarProps = {
  editor: EditorBridge;
  colors: ColorTokens;
  headingMode: 'document' | 'chunk';
  canInsertSnippet: boolean;
  /** 钉在键盘上方的 bottom 偏移 */
  bottom: number;
  onRequestImage: () => void;
  onRequestSnippet: () => void;
  onAfterCommand?: () => void;
};

function ToolbarChrome({
  colors,
  children,
  onLayout,
  row,
}: {
  colors: ColorTokens;
  children: ReactNode;
  onLayout?: (event: LayoutChangeEvent) => void;
  row?: boolean;
}) {
  return (
    <View
      onLayout={onLayout}
      style={[
        toolbarChromeStyles.chrome,
        row ? toolbarChromeStyles.chromeRow : undefined,
        { borderTopColor: colors.line, backgroundColor: colors.panel },
      ]}
    >
      {children}
    </View>
  );
}

/** TenTap 同款：Aa 切入二级栏，只留 H2/H3/H4 */
function HeadingSubToolbar({
  editor,
  colors,
  lockTitle,
  onClose,
  onToggle,
}: {
  editor: EditorBridge;
  colors: ColorTokens;
  lockTitle: boolean;
  onClose: () => void;
  onToggle: (level: HeadingLevel) => void;
}) {
  const editorState = useBridgeState(editor);
  const locked = lockTitle && editorState.headingLevel === 1;
  const level = editorState.headingLevel;
  const theme = editor.theme.toolbar;
  const accessory = useKeyboardAccessory(true);

  const buttons: Array<{
    key: string;
    source: ImageSourcePropType;
    active: boolean;
    disabled: boolean;
    onPress: () => void;
  }> = [
    {
      key: 'close',
      source: Images.close,
      active: false,
      disabled: false,
      onPress: onClose,
    },
    {
      key: 'h2',
      source: Images.h2,
      active: level === 2,
      disabled: locked,
      onPress: () => onToggle(2),
    },
    {
      key: 'h3',
      source: Images.h3,
      active: level === 3,
      disabled: locked,
      onPress: () => onToggle(3),
    },
    {
      key: 'h4',
      source: Images.h4,
      active: level === 4,
      disabled: locked,
      onPress: () => onToggle(4),
    },
  ];

  return (
    <ToolbarChrome colors={colors} onLayout={accessory.onLayout}>
      <FlatList
        horizontal
        data={buttons}
        keyExtractor={(item) => item.key}
        style={theme.toolbarBody}
        contentContainerStyle={toolbarChromeStyles.listContent}
        keyboardShouldPersistTaps="always"
        showsHorizontalScrollIndicator={false}
        renderItem={({ item }) => (
          <TouchableOpacity
            onPress={item.onPress}
            disabled={item.disabled}
            style={theme.toolbarButton}
          >
            <View
              style={[
                theme.iconWrapper,
                item.active ? theme.iconWrapperActive : undefined,
              ]}
            >
              <Image
                source={item.source}
                resizeMode="contain"
                style={[
                  theme.icon,
                  item.active ? theme.iconActive : undefined,
                  item.disabled ? { opacity: 0.3 } : undefined,
                ]}
              />
            </View>
          </TouchableOpacity>
        )}
      />
    </ToolbarChrome>
  );
}

/** 同 Aa：关闭 + 块级插入项 */
function InsertSubToolbar({
  editor,
  colors,
  onClose,
  onInsert,
}: {
  editor: EditorBridge;
  colors: ColorTokens;
  onClose: () => void;
  onInsert: (action: InsertBlockAction) => void;
}) {
  const theme = editor.theme.toolbar;
  const accessory = useKeyboardAccessory(true);

  const buttons = useMemo(
    () =>
      [
        { kind: 'close' as const, key: 'close' },
        ...INSERT_SUB_ITEMS.map((item) => ({
          kind: 'insert' as const,
          key: item.key,
          action: item.key,
          label: item.label,
        })),
      ] as const,
    [],
  );

  return (
    <ToolbarChrome colors={colors} onLayout={accessory.onLayout}>
      <FlatList
        horizontal
        data={buttons}
        keyExtractor={(item) => item.key}
        style={theme.toolbarBody}
        contentContainerStyle={toolbarChromeStyles.listContent}
        keyboardShouldPersistTaps="always"
        showsHorizontalScrollIndicator={false}
        renderItem={({ item }) =>
          item.kind === 'close' ? (
            <TouchableOpacity onPress={onClose} style={theme.toolbarButton}>
              <View style={theme.iconWrapper}>
                <Image
                  source={Images.close}
                  resizeMode="contain"
                  style={theme.icon}
                />
              </View>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              onPress={() => onInsert(item.action)}
              style={theme.toolbarButton}
            >
              <View style={theme.iconWrapper}>
                <Text
                  style={[toolbarChromeStyles.insertChip, { color: colors.muted }]}
                >
                  {item.label}
                </Text>
              </View>
            </TouchableOpacity>
          )
        }
      />
    </ToolbarChrome>
  );
}

function TableSubToolbar({
  editor,
  colors,
  onClose,
  onAction,
}: {
  editor: EditorBridge;
  colors: ColorTokens;
  onClose: () => void;
  onAction: (action: TableBarAction) => void;
}) {
  const theme = editor.theme.toolbar;
  const accessory = useKeyboardAccessory(true);
  const editorState = useBridgeState(editor) as ToolbarPlacementState;
  const align = editorState.cellAlign ?? null;

  const buttons = useMemo(
    () =>
      [
        { kind: 'close' as const, key: 'close' },
        ...TABLE_SUB_ITEMS.map((item) => ({
          kind: 'table' as const,
          key: item.key,
          action: item.key,
          label: item.label,
        })),
      ] as const,
    [],
  );

  return (
    <ToolbarChrome colors={colors} onLayout={accessory.onLayout}>
      <FlatList
        horizontal
        data={buttons}
        keyExtractor={(item) => item.key}
        style={theme.toolbarBody}
        contentContainerStyle={toolbarChromeStyles.listContent}
        keyboardShouldPersistTaps="always"
        showsHorizontalScrollIndicator={false}
        renderItem={({ item }) =>
          item.kind === 'close' ? (
            <TouchableOpacity onPress={onClose} style={theme.toolbarButton}>
              <View style={theme.iconWrapper}>
                <Image
                  source={Images.close}
                  resizeMode="contain"
                  style={theme.icon}
                />
              </View>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              onPress={() => onAction(item.action)}
              style={theme.toolbarButton}
            >
              <View
                style={[
                  theme.iconWrapper,
                  align !== null && tableActionAlign(item.action) === align
                    ? theme.iconWrapperActive
                    : undefined,
                ]}
              >
                <Text
                  style={[
                    toolbarChromeStyles.insertChip,
                    {
                      color:
                        align !== null && tableActionAlign(item.action) === align
                          ? colors.accent
                          : colors.muted,
                    },
                  ]}
                >
                  {item.label}
                </Text>
              </View>
            </TouchableOpacity>
          )
        }
      />
    </ToolbarChrome>
  );
}

/** 主栏：可滚格式条 + 右侧钉死「+」 */
function MainToolbar({
  editor,
  colors,
  items,
  onOpenInsert,
  showInsert,
  onOpenTable,
  showTable,
}: {
  editor: EditorBridge;
  colors: ColorTokens;
  items: ToolbarItem[];
  onOpenInsert: () => void;
  showInsert: boolean;
  onOpenTable: () => void;
  showTable: boolean;
}) {
  const theme = editor.theme.toolbar;
  const accessory = useKeyboardAccessory(true);

  return (
    <ToolbarChrome colors={colors} row onLayout={accessory.onLayout}>
      <View style={toolbarChromeStyles.scroll}>
        <Toolbar editor={editor} items={items} hidden={false} />
      </View>
      {showTable ? (
        <>
          <View
            style={[
              toolbarChromeStyles.pinDivider,
              { backgroundColor: colors.line },
            ]}
          />
          <TouchableOpacity onPress={onOpenTable} style={theme.toolbarButton}>
            <View style={theme.iconWrapper}>
              <Text
                style={[toolbarChromeStyles.insertChip, { color: colors.muted }]}
              >
                表
              </Text>
            </View>
          </TouchableOpacity>
        </>
      ) : null}
      {showInsert ? (
        <>
          <View
            style={[
              toolbarChromeStyles.pinDivider,
              { backgroundColor: colors.line },
            ]}
          />
          <TouchableOpacity onPress={onOpenInsert} style={theme.toolbarButton}>
            <View style={theme.iconWrapper}>
              <Image
                source={toolbarPlusIcon}
                resizeMode="contain"
                style={theme.icon}
              />
            </View>
          </TouchableOpacity>
        </>
      ) : null}
    </ToolbarChrome>
  );
}

export function NoteEditorToolbar({
  editor,
  colors,
  headingMode,
  canInsertSnippet,
  bottom,
  onRequestImage,
  onRequestSnippet,
  onAfterCommand,
}: NoteEditorToolbarProps) {
  const editorState = useBridgeState(editor) as ToolbarPlacementState;
  const placement = readToolbarPlacement(editorState);
  const [headingOpen, setHeadingOpen] = useState(false);
  const [insertOpen, setInsertOpen] = useState(false);
  const [tableOpen, setTableOpen] = useState(false);
  if (!editorState.isTableActive && tableOpen) {
    setTableOpen(false);
  }
  const openImageRef = useRef(onRequestImage);
  const openSnippetRef = useRef(onRequestSnippet);
  const openHeadingRef = useRef<() => void>(() => undefined);
  const openInsertRef = useRef<() => void>(() => undefined);

  openImageRef.current = onRequestImage;
  openSnippetRef.current = onRequestSnippet;
  openHeadingRef.current = () => {
    setInsertOpen(false);
    setHeadingOpen(true);
    editor.focus();
  };
  openInsertRef.current = () => {
    setHeadingOpen(false);
    setInsertOpen(true);
    editor.focus();
  };

  const toggleHeadingLevel = useCallback(
    (level: HeadingLevel) => {
      const bridge = editor as HeadingCapableEditor;
      const current = editor.getEditorState().headingLevel as number | undefined;
      if (headingMode === 'document' && current === 1) {
        editor.focus();
        return;
      }
      bridge.toggleHeading(level);
      editor.focus();
      onAfterCommand?.();
    },
    [editor, headingMode, onAfterCommand],
  );

  const toolbarItems = useMemo(() => {
    const byLabel = (label: string) =>
      DEFAULT_TOOLBAR_ITEMS.find((item) => item.label === label);

    const imageItem: ToolbarItem = {
      onPress: () => () => openImageRef.current(),
      active: () => false,
      disabled: () => false,
      image: () => toolbarImageIcon,
      label: '图片',
    };
    const snippetItem: ToolbarItem = {
      onPress: () => () => openSnippetRef.current(),
      active: () => false,
      disabled: () => false,
      image: () => toolbarNoteIcon,
      label: '随记',
    };
    const headingItem: ToolbarItem = {
      onPress: () => () => openHeadingRef.current(),
      active: ({ editorState }) => {
        const level = editorState.headingLevel;
        return level === 2 || level === 3 || level === 4;
      },
      disabled: ({ editorState }) =>
        headingMode === 'document' && editorState.headingLevel === 1,
      image: () => Images.Aa,
      label: 'Heading',
    };

    const orderedLabels = [
      'Undo',
      'Redo',
      'Heading',
      '图片',
      '随记',
      'Bold',
      'Italic',
      'Task list',
      'Ordered list',
      'Bullet list',
      'Underline',
      'Strikethrough',
      'Code',
      'Quote',
      'Link',
    ] as const;

    const items: ToolbarItem[] = [];
    for (const label of orderedLabels) {
      if (label === '图片') {
        items.push(imageItem);
        continue;
      }
      if (label === '随记') {
        if (canInsertSnippet) {
          items.push(snippetItem);
        }
        continue;
      }
      if (label === 'Heading') {
        items.push(headingItem);
        continue;
      }
      const item = byLabel(label);
      if (item) {
        items.push(item);
      }
    }
    return items;
  }, [canInsertSnippet, headingMode]);

  const runInsertBlock = useCallback(
    (action: InsertBlockAction) => {
      const bridge = editor as InsertCapableEditor;
      switch (action) {
        case 'code':
          bridge.toggleCodeBlock?.();
          break;
        case 'callout':
          bridge.insertCallout?.('info');
          break;
        case 'mathInline':
          bridge.applyMath?.('x', 'inline');
          break;
        case 'mathBlock':
          bridge.applyMath?.('\\sum x', 'block');
          break;
        case 'mermaid':
          bridge.insertMermaid?.();
          break;
        case 'hr':
          bridge.setHorizontalRule?.();
          break;
        case 'table':
          bridge.insertTable?.();
          break;
        default:
          break;
      }
      editor.focus();
      onAfterCommand?.();
    },
    [editor, onAfterCommand],
  );

  const runTableAction = useCallback(
    (action: TableBarAction) => {
      const bridge = editor as TableCapableEditor;
      switch (action) {
        case 'addRowBefore':
          bridge.addRowBefore?.();
          break;
        case 'addRowAfter':
          bridge.addRowAfter?.();
          break;
        case 'addColumnBefore':
          bridge.addColumnBefore?.();
          break;
        case 'addColumnAfter':
          bridge.addColumnAfter?.();
          break;
        case 'deleteRow':
          bridge.deleteRow?.();
          break;
        case 'deleteColumn':
          bridge.deleteColumn?.();
          break;
        case 'alignLeft':
          bridge.setCellAlign?.('left');
          break;
        case 'alignCenter':
          bridge.setCellAlign?.('center');
          break;
        case 'alignRight':
          bridge.setCellAlign?.('right');
          break;
        case 'alignRowCenter':
          bridge.setRowAlign?.('center');
          break;
        case 'alignColumnCenter':
          bridge.setColumnAlign?.('center');
          break;
        case 'deleteTable':
          bridge.deleteTable?.();
          break;
        default:
          break;
      }
      editor.focus();
      onAfterCommand?.();
    },
    [editor, onAfterCommand],
  );

  if (placement === 'hidden') {
    return null;
  }

  const visibleItems =
    placement === 'plain'
      ? toolbarItems.filter((item) => PLAIN_TOOLBAR_LABELS.has(item.label ?? ''))
      : toolbarItems;

  return (
    <View style={[toolbarChromeStyles.dock, { bottom }]}>
      {placement === 'full' && headingOpen ? (
        <HeadingSubToolbar
          editor={editor}
          colors={colors}
          lockTitle={headingMode === 'document'}
          onClose={() => {
            setHeadingOpen(false);
            editor.focus();
          }}
          onToggle={toggleHeadingLevel}
        />
      ) : placement === 'full' && insertOpen ? (
        <InsertSubToolbar
          editor={editor}
          colors={colors}
          onClose={() => {
            setInsertOpen(false);
            editor.focus();
          }}
          onInsert={runInsertBlock}
        />
      ) : placement === 'plain' && tableOpen && editorState.isTableActive ? (
        <TableSubToolbar
          editor={editor}
          colors={colors}
          onClose={() => {
            setTableOpen(false);
            editor.focus();
          }}
          onAction={runTableAction}
        />
      ) : (
        <MainToolbar
          editor={editor}
          colors={colors}
          items={visibleItems}
          showInsert={placement === 'full'}
          onOpenInsert={() => openInsertRef.current()}
          showTable={Boolean(editorState.isTableActive)}
          onOpenTable={() => {
            setHeadingOpen(false);
            setInsertOpen(false);
            setTableOpen(true);
            editor.focus();
          }}
        />
      )}
    </View>
  );
}
