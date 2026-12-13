import { StyleSheet } from 'react-native';

import type { ColorTokens } from '../../theme';

/** TenTap Toolbar theme；边框由外层 chrome 负责，便于主栏「可滚 + 钉死 +」 */
export function buildToolbarTheme(colors: ColorTokens) {
  return {
    toolbar: {
      toolbarBody: {
        flexGrow: 1,
        flexShrink: 1,
        height: 44,
        minHeight: 44,
        maxHeight: 44,
        borderTopWidth: 0,
        borderBottomWidth: 0,
        backgroundColor: colors.panel,
      },
      toolbarButton: {
        paddingHorizontal: 6,
        backgroundColor: colors.panel,
        alignItems: 'center' as const,
        justifyContent: 'center' as const,
      },
      iconWrapper: {
        borderRadius: 4,
        backgroundColor: colors.panel,
        padding: 2,
      },
      icon: {
        height: 20,
        width: 20,
        tintColor: colors.muted,
      },
      iconWrapperActive: {
        backgroundColor: colors.accentSoft,
      },
      iconActive: {
        tintColor: colors.accent,
      },
      hidden: {
        display: 'none' as const,
      },
    },
  };
}

export const toolbarChromeStyles = StyleSheet.create({
  chrome: {
    height: 44,
    minHeight: 44,
    maxHeight: 44,
    borderTopWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  chromeRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  scroll: {
    flex: 1,
    minWidth: 0,
  },
  listContent: {
    alignItems: 'center',
  },
  pinDivider: {
    width: StyleSheet.hairlineWidth,
    alignSelf: 'stretch',
    marginVertical: 8,
  },
  insertChip: {
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 20,
    paddingHorizontal: 2,
  },
  dock: {
    position: 'absolute',
    left: 0,
    right: 0,
    zIndex: 2,
  },
});
