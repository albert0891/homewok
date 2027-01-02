import { type SFSymbol, SymbolView } from 'expo-symbols';
import { Children, Fragment, type PropsWithChildren, type ReactNode } from 'react';
import {
  AccessibilityInfo,
  LayoutAnimation,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import { radius, size, space, STACKED_TEXT_SCALE, type, useColors } from '@/theme/theme';

const CHEVRON_SIZE = 13;

/** What an empty detail says. */
const EMPTY_VALUE = 'Not set';

// LayoutAnimation does not follow Reduce Motion by itself, and the setting can only be
// asked for ahead of time, so it is kept here.
let reduceMotion = false;
AccessibilityInfo.isReduceMotionEnabled().then((on) => (reduceMotion = on));
AccessibilityInfo.addEventListener('reduceMotionChanged', (on) => (reduceMotion = on));

/** Slides the rows below as one opens or closes. Call it right before the state changes. */
export function animateRows() {
  if (!reduceMotion) {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
  }
}

/** One white group of rows with a hairline between them. */
export function DetailGroup({ children }: PropsWithChildren) {
  const colors = useColors();

  return (
    <View style={[styles.group, { backgroundColor: colors.surface }]}>
      {Children.toArray(children).map((row, index) => (
        <Fragment key={index}>
          {index > 0 && <View style={[styles.hairline, { backgroundColor: colors.hairline }]} />}
          {row}
        </Fragment>
      ))}
    </View>
  );
}

type DetailRowProps = PropsWithChildren<{
  label: string;
  /** What is decided. Null says "Not set". */
  value: string | null;
  open: boolean;
  onToggle: () => void;
  /** Beside the value, such as the use-soon pill. */
  beside?: ReactNode;
  /** A warning under the label: "Past date, check first". */
  warning?: string | null;
  /** While the row is open, this takes the value's place. Null leaves the place empty. */
  openValue?: ReactNode;
}>;

/**
 * One quiet row per detail of a food (design/components/DetailRow.md). It says what is
 * decided, and a tap opens its children, the control that changes it, right there.
 */
export function DetailRow({
  label,
  value,
  open,
  onToggle,
  beside,
  warning,
  openValue,
  children,
}: DetailRowProps) {
  const colors = useColors();
  const stacked = useWindowDimensions().fontScale >= STACKED_TEXT_SCALE;
  const replaced = open && openValue !== undefined;
  const text = value ?? EMPTY_VALUE;

  return (
    <View>
      <Pressable
        // While the value is a field, VoiceOver has to be able to reach it.
        accessible={!(replaced && openValue)}
        accessibilityRole="button"
        accessibilityLabel={[label, warning, text].filter(Boolean).join(', ')}
        accessibilityState={{ expanded: open }}
        onPress={onToggle}
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
        <View style={[styles.words, stacked && styles.stacked]}>
          <View>
            <Text style={[type.body, { color: colors.ink }]}>{label}</Text>
            {warning && <Text style={[type.footnote, { color: colors.danger }]}>{warning}</Text>}
          </View>
          {replaced ? (
            openValue
          ) : (
            <View style={[styles.value, stacked && styles.stackedValue]}>
              {beside}
              <Text
                style={[
                  type.body,
                  styles.valueText,
                  !stacked && styles.right,
                  { color: colors.inkMuted },
                ]}>
                {text}
              </Text>
            </View>
          )}
        </View>
        <View style={open && styles.turned}>
          <Chevron symbol="chevron.down" />
        </View>
      </Pressable>
      {open && children && <View style={styles.control}>{children}</View>}
    </View>
  );
}

type PageRowProps = {
  title: string;
  line: string | null;
  /** At the right, such as the amount. */
  value?: string;
  /** For a value that is no amount, such as "Staple". */
  quietValue?: boolean;
  onPress: () => void;
};

/** A row that opens another page of the sheet: what it is, a quiet line under it, and ›. */
export function PageRow({ title, line, value, quietValue = false, onPress }: PageRowProps) {
  const colors = useColors();
  const stacked = useWindowDimensions().fontScale >= STACKED_TEXT_SCALE;

  return (
    <Pressable
      accessibilityRole="button"
      // Without this, VoiceOver reads the › as "Forward".
      accessibilityLabel={[title, value?.replaceAll('~', 'about '), line].filter(Boolean).join(', ')}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <View style={[styles.words, stacked && styles.stacked]}>
        <View style={!stacked && styles.page}>
          <Text style={[type.body, styles.tabular, { color: colors.ink }]}>{title}</Text>
          {line && <Text style={[type.subhead, { color: colors.inkMuted }]}>{line}</Text>}
        </View>
        {value !== undefined && (
          <Text
            style={[
              type.body,
              styles.tabular,
              { color: quietValue ? colors.inkMuted : colors.ink },
            ]}>
            {value}
          </Text>
        )}
      </View>
      <Chevron symbol="chevron.right" />
    </Pressable>
  );
}

function Chevron({ symbol }: { symbol: SFSymbol }) {
  const colors = useColors();

  return (
    <SymbolView name={symbol} size={CHEVRON_SIZE} weight="semibold" tintColor={colors.inkMuted} />
  );
}

const styles = StyleSheet.create({
  group: {
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
  hairline: {
    height: StyleSheet.hairlineWidth,
    marginHorizontal: space[4],
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    minHeight: size.rowHeight,
    paddingHorizontal: space[4],
    paddingVertical: space[3],
  },
  words: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[3],
  },
  stacked: {
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: space[1],
  },
  // The label stays whole, and a long value wraps at the right.
  value: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: space[2],
  },
  stackedValue: {
    flex: 0,
    flexWrap: 'wrap',
    justifyContent: 'flex-start',
  },
  valueText: {
    flexShrink: 1,
    fontVariant: ['tabular-nums'],
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
  right: {
    textAlign: 'right',
  },
  turned: {
    transform: [{ rotate: '180deg' }],
  },
  control: {
    paddingHorizontal: space[4],
    paddingBottom: space[4],
    gap: space[3],
  },
  page: {
    flex: 1,
  },
  pressed: {
    opacity: 0.6,
  },
});
