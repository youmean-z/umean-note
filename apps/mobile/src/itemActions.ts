import { Alert } from 'react-native';
import type { Note } from '@umean-note/shared';

type ItemActions = {
  onRename: () => void;
  onDelete: () => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
};

export function presentItemActions(item: Note, actions: ItemActions): void {
  const buttons: {
    text: string;
    style?: 'cancel' | 'destructive' | 'default';
    onPress?: () => void;
  }[] = [
    { text: '重命名', onPress: actions.onRename },
  ];
  if (actions.onMoveUp) {
    buttons.push({ text: '上移', onPress: actions.onMoveUp });
  }
  if (actions.onMoveDown) {
    buttons.push({ text: '下移', onPress: actions.onMoveDown });
  }
  buttons.push({
    text: '删除',
    style: 'destructive',
    onPress: () => {
      Alert.alert('确认删除', `确定删除「${item.title}」？`, [
        { text: '取消', style: 'cancel' },
        { text: '删除', style: 'destructive', onPress: actions.onDelete },
      ]);
    },
  });
  buttons.push({ text: '取消', style: 'cancel' });
  Alert.alert(item.title, undefined, buttons);
}
