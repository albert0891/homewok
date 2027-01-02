import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, Text } from 'react-native';

import { DetailGroup, PageRow } from '@/components/DetailRow';
import { SheetHeadline } from '@/components/SheetHeadline';
import { SheetPage } from '@/components/SheetPage';
import { size, space, type, useColors } from '@/theme/theme';

import type { ListRow } from './addList';
import { itemCount } from './sheetText';

const PLUS_SIZE = 15;

type CheckPageProps = {
  rows: (ListRow & { key: string })[];
  onOpen: (key: string) => void;
  /** Back to the first page, with the rows kept. */
  onAddMore: () => void;
  onAddAll: () => void;
};

/** The Add sheet's second page: what the list became (design/components/AddSheet.md). */
export function CheckPage({ rows, onOpen, onAddMore, onAddAll }: CheckPageProps) {
  const colors = useColors();

  return (
    <SheetPage
      leave="back"
      onLeave={onAddMore}
      main={{ label: `Add ${itemCount(rows.length)}`, ready: true, onPress: onAddAll }}>
      <SheetHeadline title="Does this look right?" line="Tap a food to change it." />
      <DetailGroup>
        {rows.map(({ key, name, line, value }) => (
          <PageRow
            key={key}
            title={name}
            line={line}
            value={value ?? 'Staple'}
            quietValue={value === null}
            onPress={() => onOpen(key)}
          />
        ))}
        <Pressable
          accessibilityRole="button"
          // Without this, VoiceOver reads the + too: "add, Add more".
          accessibilityLabel="Add more"
          onPress={onAddMore}
          style={({ pressed }) => [styles.more, pressed && styles.pressed]}>
          <SymbolView name="plus" size={PLUS_SIZE} weight="semibold" tintColor={colors.ink} />
          <Text style={[type.body, { color: colors.ink }]}>Add more</Text>
        </Pressable>
      </DetailGroup>
    </SheetPage>
  );
}

const styles = StyleSheet.create({
  more: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    minHeight: size.rowHeight,
    paddingHorizontal: space[4],
    paddingVertical: space[3],
  },
  pressed: {
    opacity: 0.6,
  },
});
