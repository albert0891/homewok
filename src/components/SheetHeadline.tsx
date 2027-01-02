import { StyleSheet, Text, View } from 'react-native';

import { space, type, useColors } from '@/theme/theme';

import { Title } from './Title';

/** A sheet page's headline that cannot be changed: a question, or a food's name. */
export function SheetHeadline({ title, line }: { title: string; line?: string }) {
  const colors = useColors();

  return (
    <View style={styles.headline}>
      <Title size="title1">{title}</Title>
      {line && <Text style={[type.subhead, { color: colors.inkMuted }]}>{line}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  headline: {
    gap: space[1],
    paddingHorizontal: space[1],
  },
});
