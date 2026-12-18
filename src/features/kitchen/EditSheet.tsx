import DateTimePicker from '@react-native-community/datetimepicker';
import * as Crypto from 'expo-crypto';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  ActionSheetIOS,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  type TextInputInstance,
  useColorScheme,
  useWindowDimensions,
  View,
} from 'react-native';

import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { SegmentedControl } from '@/components/SegmentedControl';
import { Stepper } from '@/components/Stepper';
import { TextField } from '@/components/TextField';
import { Title } from '@/components/Title';
import type { Changes } from '@/data/changes';
import { useHousehold, useSaveChanges } from '@/data/household';
import { type StorageId, STORAGES } from '@/data/storages';
import { type UnitId, unitOf } from '@/data/units';
import { space, STACKED_TEXT_SCALE, type, useColors } from '@/theme/theme';

import { formatQuantity } from './amounts';
import { STATUS_LABELS } from './kitchenList';
import { addDays, DATE_CHIPS, type Day, toDate, toDay, dateLine } from './dates';
import {
  addFrom,
  type Draft,
  draftFor,
  EMPTY_DRAFT,
  editFrom,
  NO_PLACE,
  pickKind,
  pickStorage as pickFoodStorage,
  type Problem,
  sheetFor,
  stepped,
  type Tracking,
} from './sheetDraft';
import { removeBatch } from './stock';
import { useToday } from './useToday';

/** The longest food name the database takes. */
const NAME_LENGTH = 80;

/** The longest spot the database takes, enough for "Basement chest freezer". */
const SPOT_LENGTH = 30;

/** Room for "99999.99" and a little more, so a long paste is cut, not silently dropped. */
const PRICE_LENGTH = 10;

/** Fridge, Freezer, and Pantry, in the Kitchen list's order. */
const STORAGE_OPTIONS = STORAGES.map((storage) => ({ value: storage.id, label: storage.label }));

/** How a new food is kept track of. */
const KIND_OPTIONS: readonly { value: Tracking; label: string }[] = [
  { value: 'weight', label: 'Weight' },
  { value: 'volume', label: 'Volume' },
  { value: 'count', label: 'Count' },
  { value: 'level', label: 'Staple' },
];

/** A staple's Have, Low, and Out, with the words its Kitchen row shows. */
const LEVEL_OPTIONS = (['have', 'low', 'out'] as const).map((level) => ({
  value: level,
  label: STATUS_LABELS[level],
}));

/** Amounts closer than this are the same, so a one-tap amount shows as picked. */
const SAME_AMOUNT = 1e-9;

/** What the sheet says under a field when Save cannot go through. */
const PROBLEM_TEXT = {
  name: 'Type the food’s name first.',
  price: 'Type a price such as 4.99.',
} as const;

function problemText(problem: Problem): string {
  if (problem.kind === 'taken') {
    return `Another food is already called ${problem.name}.`;
  }
  return PROBLEM_TEXT[problem.kind];
}

type EditSheetProps = {
  /** The purchase to change. Without one, the sheet adds a food. */
  batchId?: string;
};

/**
 * The edit sheet (design/components/BottomSheet.md). The + opens it empty to add a
 * food (HW-12), and a Kitchen row opens it on one purchase to change it (HW-13). It
 * runs on the phone with no AI call. What it shows is worked out in sheetDraft.ts, and
 * Save goes through the same queue as every change: the Kitchen shows it at once, and
 * a save the database refuses is undone with an alert.
 */
export function EditSheet({ batchId }: EditSheetProps) {
  const colors = useColors();
  const scheme = useColorScheme();
  const router = useRouter();
  const { data } = useHousehold();
  const save = useSaveChanges();
  const today = useToday();
  // With very large text, the unit control goes under the stepper instead of beside it.
  const stacked = useWindowDimensions().fontScale >= STACKED_TEXT_SCALE;
  const editing =
    batchId === undefined ? undefined : data?.batches.find((row) => row.id === batchId);
  const [draft, setDraft] = useState<Draft>(() => {
    const food = data?.ingredients.find((row) => row.id === editing?.ingredient_id);
    return editing && food ? draftFor(food, editing) : EMPTY_DRAFT;
  });
  const [problem, setProblem] = useState<Problem | null>(null);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const nameField = useRef<TextInputInstance>(null);
  const priceField = useRef<TextInputInstance>(null);
  // Once Save has gone through, a second tap while the sheet closes saves nothing more.
  const saved = useRef(false);
  // A confirmed Delete waits here until the sheet has closed (see below).
  const deletion = useRef<Changes | null>(null);

  // Delete is sent once the sheet is gone. Sent at once, the purchase would leave the
  // data while the sheet is still sliding down, and the sheet would show "isn't in the
  // kitchen any more" on its way out. This way the row goes as the sheet closes.
  useEffect(
    () => () => {
      if (deletion.current) {
        save(deletion.current);
      }
    },
    [save],
  );

  const sheet = sheetFor(data, draft, today, editing);
  const isStaple = sheet.tracking === 'level';

  // The spot field keeps its own text, as the name field does, so it is drawn again
  // (a new key) only when its text is set from outside: by a chip, by a storage that
  // clears it, or by a known food's last spot while the name is typed.
  const startSpot = draft.spot === null && !isStaple ? (sheet.spot ?? '') : null;
  const [spotField, setSpotField] = useState({ key: 0, start: startSpot });
  if (startSpot !== null && startSpot !== spotField.start) {
    setSpotField({ key: spotField.key + 1, start: startSpot });
  }

  // The purchase was removed while the sheet was on its way, for example by a save
  // that the database refused and the app undid.
  if (batchId !== undefined && !editing) {
    return (
      <View style={styles.sheet}>
        <Title size="title2">Edit food</Title>
        <Text style={[type.body, { color: colors.ink }]}>
          This purchase isn’t in the kitchen any more.
        </Text>
      </View>
    );
  }

  function change(fields: Partial<Draft>) {
    setDraft((current) => ({ ...current, ...fields }));
  }

  function setAmount(quantity: number, unit: UnitId) {
    change({ amount: { quantity, unit } });
  }

  function pickStorage(storage: StorageId) {
    if (sheet.tracking === 'level') {
      // A staple's place is optional: tapping the picked one again clears it.
      change({ storage: storage === sheet.storage ? NO_PLACE : storage });
      return;
    }
    const next = pickFoodStorage(data, draft, sheet, storage);
    if (next.spot !== draft.spot) {
      redrawSpotField();
    }
    setDraft(next);
  }

  function redrawSpotField() {
    setSpotField((field) => ({ ...field, key: field.key + 1 }));
  }

  function setSpot(spot: string) {
    change({ spot });
    redrawSpotField();
  }

  function pickDate(day: Day) {
    change({ date: day });
  }

  function handleSave() {
    if (saved.current) {
      return;
    }
    // The button stays, and says on tap what is missing (design/components/Button.md).
    if (!data) {
      Alert.alert('The kitchen hasn’t loaded yet', 'Try again in a moment.');
      return;
    }
    const result = editing
      ? editFrom(data, sheet, editing)
      : addFrom(data, sheet, { ingredient: Crypto.randomUUID(), batch: Crypto.randomUUID() });
    if ('problem' in result) {
      setProblem(result.problem);
      (result.problem.kind === 'price' ? priceField : nameField).current?.focus();
      return;
    }
    saved.current = true;
    save(result.changes);
    router.back();
  }

  function handleDelete() {
    if (saved.current || !data || !editing) {
      return;
    }
    // iOS asks first in an action sheet, and Cancel keeps everything (Button.md).
    ActionSheetIOS.showActionSheetWithOptions(
      {
        options: ['Delete purchase', 'Cancel'],
        destructiveButtonIndex: 0,
        cancelButtonIndex: 1,
      },
      (index) => {
        if (index !== 0 || saved.current) {
          return;
        }
        saved.current = true;
        // When it is the food's last purchase, the food goes too (stock.ts).
        deletion.current = removeBatch(data, editing.id);
        router.back();
      },
    );
  }

  return (
    <ScrollView
      contentContainerStyle={styles.sheet}
      // A tap on a chip or on Save works at once, with the keyboard still up.
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      alwaysBounceVertical={false}>
      <Title size="title2">{editing ? 'Edit food' : 'Add food'}</Title>

      <TextField
        ref={nameField}
        // The field keeps its own text, and the sheet only listens. A field whose text
        // the screen sets back on every key can lose letters typed quickly.
        defaultValue={draft.name}
        onChangeText={(name) => {
          change({ name });
          setProblem(null);
        }}
        placeholder="Food name"
        accessibilityLabel="Food name"
        // A food being changed is opened for its amount or date more often than its name.
        autoFocus={!editing}
        autoCapitalize="sentences"
        // Food names come in any language, and autocorrect would change some of them.
        autoCorrect={false}
        maxLength={NAME_LENGTH}
        returnKeyType="done"
      />
      {problem && problem.kind !== 'price' && <ProblemText problem={problem} />}

      {/* Only a new food is asked how it is kept track of. A known food keeps its kind. */}
      {sheet.kind !== null && (
        <SegmentedControl
          options={KIND_OPTIONS}
          selected={sheet.kind}
          // Tapping the kind already picked keeps the amount.
          onChange={(kind) => kind !== sheet.kind && setDraft((current) => pickKind(current, kind))}
        />
      )}

      {sheet.tracking === 'level' ? (
        <SegmentedControl
          options={LEVEL_OPTIONS}
          selected={sheet.level}
          onChange={(level) => change({ level })}
        />
      ) : (
        <>
          <View style={stacked ? styles.amountStacked : styles.amount}>
            <Stepper
              label="Amount"
              value={formatQuantity(sheet.quantity, sheet.unit, sheet.label)}
              canLess={stepped(sheet, -1) < sheet.quantity}
              onLess={() => setAmount(stepped(sheet, -1), sheet.unit)}
              onMore={() => setAmount(stepped(sheet, 1), sheet.unit)}
            />
            {/* A counted food shows its own word in the stepper instead, so it has no unit control. */}
            {sheet.units.length > 1 && (
              <View style={!stacked && styles.units}>
                <SegmentedControl
                  options={sheet.units.map((id) => ({ value: id, label: unitOf(id).name }))}
                  selected={sheet.unit}
                  // The number stays, in the new unit.
                  onChange={(unit) => setAmount(sheet.quantity, unit)}
                />
              </View>
            )}
          </View>

          <View style={styles.chips}>
            {unitOf(sheet.unit).chips.map((quantity) => (
              <Chip
                key={quantity}
                label={formatQuantity(quantity, sheet.unit, sheet.label)}
                selected={Math.abs(quantity - sheet.quantity) < SAME_AMOUNT}
                onPress={() => setAmount(quantity, sheet.unit)}
              />
            ))}
          </View>
        </>
      )}

      {/* A staple's place is optional, and it is only shown under its name. */}
      {isStaple && (
        <Text style={[type.footnote, styles.placeLabel, { color: colors.inkMuted }]}>
          Where it’s kept (optional)
        </Text>
      )}
      <SegmentedControl options={STORAGE_OPTIONS} selected={sheet.storage} onChange={pickStorage} />

      {/* A food's spot sits under the storage, since the spots offered depend on it. */}
      {sheet.tracking !== 'level' && (
        <>
          <TextField
            key={spotField.key}
            defaultValue={draft.spot ?? sheet.spot ?? ''}
            onChangeText={(spot) => change({ spot })}
            placeholder="Spot (optional)"
            accessibilityLabel="Spot, optional"
            autoCapitalize="sentences"
            autoCorrect={false}
            maxLength={SPOT_LENGTH}
            returnKeyType="done"
          />
          {/* With no spots used in this storage yet, there is no chip row. */}
          {sheet.spots.length > 0 && (
            <View style={styles.chips}>
              {sheet.spots.map((spot) => (
                <Chip
                  key={spot}
                  label={spot}
                  selected={sheet.spot === spot}
                  // Tapping the picked spot again clears it.
                  onPress={() => setSpot(sheet.spot === spot ? '' : spot)}
                />
              ))}
            </View>
          )}
        </>
      )}

      {/* A staple has no date and no price. */}
      {sheet.tracking !== 'level' && (
        <>
          <Text style={[type.body, { color: colors.ink }]}>
            {dateLine(sheet.useBy, sheet.dateSource, today)}
          </Text>
          <View style={styles.chips}>
            {DATE_CHIPS.map((chip) => {
              const day = addDays(today, chip.days);
              return (
                <Chip
                  key={chip.label}
                  label={chip.label}
                  selected={sheet.dateSource !== 'estimated' && sheet.useBy === day}
                  onPress={() => pickDate(day)}
                />
              );
            })}
            <Chip
              label="Pick a date"
              selected={calendarOpen}
              onPress={() => setCalendarOpen((open) => !open)}
            />
          </View>
          {calendarOpen && (
            <DateTimePicker
              value={toDate(sheet.useBy)}
              mode="date"
              display="inline"
              accentColor={colors.accent}
              themeVariant={scheme === 'dark' ? 'dark' : 'light'}
              onValueChange={(_event, date) => pickDate(toDay(date))}
            />
          )}

          <View style={styles.price}>
            <Text style={[type.body, { color: colors.ink }]}>$</Text>
            <View style={styles.priceField}>
              <TextField
                ref={priceField}
                defaultValue={draft.price}
                onChangeText={(price) => {
                  change({ price });
                  setProblem(null);
                }}
                placeholder="Price (optional)"
                accessibilityLabel="Price in dollars, optional"
                keyboardType="decimal-pad"
                maxLength={PRICE_LENGTH}
              />
            </View>
          </View>
          {problem?.kind === 'price' && <ProblemText problem={problem} />}
        </>
      )}

      <Button variant="primary" label="Save" onPress={handleSave} />

      {/* Only a purchase that is already in the kitchen can be deleted. */}
      {editing && <Button variant="destructive" label="Delete purchase" onPress={handleDelete} />}
    </ScrollView>
  );
}

/** Why Save did nothing, read out by VoiceOver as soon as it shows. */
function ProblemText({ problem }: { problem: Problem }) {
  const colors = useColors();

  return (
    <Text accessibilityRole="alert" style={[type.subhead, { color: colors.ink }]}>
      {problemText(problem)}
    </Text>
  );
}

const styles = StyleSheet.create({
  sheet: {
    paddingHorizontal: space[4],
    paddingTop: space[8],
    paddingBottom: space[6],
    gap: space[3],
  },
  // The stepper keeps its size, and the unit control takes the rest of the line.
  amount: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
  },
  // With very large text, each gets a line: the stepper as wide as it needs, and the
  // unit control the full width.
  amountStacked: {
    gap: space[3],
  },
  units: {
    flex: 1,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space[2],
  },
  price: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
  },
  priceField: {
    flex: 1,
  },
  // The label sits closer to its control than the gap between rows.
  placeLabel: {
    marginBottom: -space[2],
  },
});
