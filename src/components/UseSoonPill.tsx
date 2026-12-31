import { StyleSheet, Text, View } from 'react-native';

import { radius, space, type, useColors } from '@/theme/theme';

/** "Today", "2 days", or a staple's "Low": what should stand out (design/components/UseSoonPill.md). */
export function UseSoonPill({ text }: { text: string }) {
  const colors = useColors();

  return (
    <View style={[styles.pill, { backgroundColor: colors.accentTint }]}>
      <Text style={[type.caption, { color: colors.accentInk }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    borderRadius: radius.pill,
    paddingHorizontal: space[2],
    paddingVertical: 2,
  },
});
