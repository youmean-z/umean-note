import {
  Dimensions,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { sortByOrder, type Note, type NoteId } from '@umean-note/shared';
import { ScreenHeader } from '../components/ScreenHeader';
import { presentItemActions } from '../itemActions';
import { colors } from '../theme';

type ShelfTabProps = {
  shelves: Note[];
  books: Note[];
  notes: Note[];
  onOpenBook: (id: NoteId) => void;
  onCreateShelf: () => void;
  onCreateBook: (shelfId: NoteId) => void;
  onRename: (item: Note, label: string) => void;
  onDelete: (id: NoteId) => void;
  onMoveShelf: (id: NoteId, delta: -1 | 1) => void;
  onMoveBook: (shelfId: NoteId, id: NoteId, delta: -1 | 1) => void;
};

const SPINE_TONES = ['#0F766E', '#0E7490', '#B45309', '#7C3AED', '#BE123C', '#047857'];
const COLS = 3;
const SECTION_PAD = 14;
const CARD_GAP = 12;

function spineColor(id: NoteId): string {
  return SPINE_TONES[Math.abs(Number(id)) % SPINE_TONES.length] ?? colors.accent;
}

function bookCardWidth(): number {
  const screen = Dimensions.get('window').width;
  const inner = screen - SECTION_PAD * 2 - 16 * 2;
  return Math.floor((inner - CARD_GAP * (COLS - 1)) / COLS);
}

export function ShelfTab({
  shelves,
  books,
  notes,
  onOpenBook,
  onCreateShelf,
  onCreateBook,
  onRename,
  onDelete,
  onMoveShelf,
  onMoveBook,
}: ShelfTabProps) {
  const cardWidth = bookCardWidth();
  const cardHeight = Math.round(cardWidth * 1.35);

  return (
    <View style={styles.root}>
      <ScreenHeader title="书架" rightLabel="新建书架" onRightPress={onCreateShelf} />
      <ScrollView contentContainerStyle={styles.content}>
        {shelves.length === 0 ? (
          <Text style={styles.empty}>还没有书架</Text>
        ) : (
          shelves.map((shelf) => {
            const shelfBooks = sortByOrder(
              books.filter((book) => book.parentId === shelf.id),
              shelf.childOrder,
            );
            return (
              <View key={shelf.id} style={styles.section}>
                <Pressable
                  style={styles.sectionHead}
                  onLongPress={() =>
                    presentItemActions(shelf, {
                      onRename: () => onRename(shelf, '书架名称'),
                      onDelete: () => onDelete(shelf.id),
                      onMoveUp: () => onMoveShelf(shelf.id, -1),
                      onMoveDown: () => onMoveShelf(shelf.id, 1),
                    })
                  }
                >
                  <Text style={styles.sectionTitle}>{shelf.title}</Text>
                  <Pressable onPress={() => onCreateBook(shelf.id)} hitSlop={8}>
                    <Text style={styles.link}>放一本新书</Text>
                  </Pressable>
                </Pressable>

                {shelfBooks.length === 0 ? (
                  <Text style={styles.sectionEmpty}>这层还没有书 · 长按书架可管理</Text>
                ) : (
                  <View style={styles.bookGrid}>
                    {shelfBooks.map((book) => {
                      const count = notes.filter((note) => note.parentId === book.id).length;
                      return (
                        <Pressable
                          key={book.id}
                          style={({ pressed }) => [
                            styles.bookCard,
                            { width: cardWidth, height: cardHeight },
                            pressed ? styles.bookCardPressed : null,
                          ]}
                          onPress={() => onOpenBook(book.id)}
                          onLongPress={() =>
                            presentItemActions(book, {
                              onRename: () => onRename(book, '书名'),
                              onDelete: () => onDelete(book.id),
                              onMoveUp: () => onMoveBook(shelf.id, book.id, -1),
                              onMoveDown: () => onMoveBook(shelf.id, book.id, 1),
                            })
                          }
                        >
                          <View style={[styles.spine, { backgroundColor: spineColor(book.id) }]} />
                          <Text style={styles.bookTitle} numberOfLines={3}>
                            {book.title}
                          </Text>
                          <View style={styles.bookSpacer} />
                          <Text style={styles.bookMeta}>{count} 篇笔记</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                )}
              </View>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 28,
    gap: 14,
  },
  empty: {
    padding: 24,
    textAlign: 'center',
    color: colors.muted,
    fontSize: 14,
  },
  section: {
    backgroundColor: colors.panel,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    paddingHorizontal: SECTION_PAD,
    paddingTop: 12,
    paddingBottom: 14,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.ink,
  },
  link: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.accent,
  },
  sectionEmpty: {
    fontSize: 13,
    color: colors.muted,
    paddingVertical: 16,
  },
  bookGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: CARD_GAP,
  },
  bookCard: {
    backgroundColor: colors.paper,
    borderRadius: 4,
    borderTopRightRadius: 12,
    borderBottomRightRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    paddingTop: 14,
    paddingRight: 10,
    paddingBottom: 10,
    paddingLeft: 14,
    shadowColor: '#0F172A',
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  bookCardPressed: {
    transform: [{ translateY: -2 }],
    borderColor: colors.accent,
  },
  spine: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 6,
    borderTopLeftRadius: 4,
    borderBottomLeftRadius: 4,
  },
  bookTitle: {
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 18,
    color: colors.ink,
  },
  bookSpacer: {
    flex: 1,
  },
  bookMeta: {
    fontSize: 11,
    color: colors.muted,
  },
});
