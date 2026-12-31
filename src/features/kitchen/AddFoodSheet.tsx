import DateTimePicker from '@react-native-community/datetimepicker';
import * as Crypto from 'expo-crypto';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  type TextInputInstance,
  useColorScheme,
  View,
} from 'react-native';

import { Button } from '@/components/Button';
import { Chip } from '@/components/old/Chip';
import { SegmentedControl } from '@/components/old/SegmentedControl';
import { TextField } from '@/components/old/TextField';
import { Title } from '@/components/Title';
import type { HouseholdData } from '@/data/rows';
import { useHousehold, useSaveChanges } from '@/data/household';
import type { StorageId } from '@/data/storages';
import type { UnitId } from '@/data/units';
import { addDays, DATE_CHIPS, type Day, toDate, toDay, dateLine } from '@/rules/dates';
import { space, type, useColors } from '@/theme/theme';

import { AMOUNT_KIND_OPTIONS, AmountRow } from './AmountRow';
import { STATUS_LABELS } from './kitchenList';
import {
  addFrom,
  type Draft,
  EMPTY_DRAFT,
  listOffer,
  NO_PLACE,
  pickKind,
  pickStorage as pickFoodStorage,
  type Problem,
  sheetFor,
  type Tracking,
} from './sheetDraft';
import { askToList } from './askToList';
import { NAME_LENGTH, PRICE_LENGTH, problemText, SPOT_LENGTH, STORAGE_OPTIONS } from './sheetText';
import { useToday } from './useToday';

/** How a new food is kept track of. */
const KIND_OPTIONS: readonly { value: Tracking; label: string }[] = [
  ...AMOUNT_KIND_OPTIONS,
  { value: 'level', label: 'Staple' },
];

/** A staple's Have, Low, and Out, with the words its Kitchen row shows. */
const LEVEL_OPTIONS = (['have', 'low', 'out'] as const).map((level) => ({
  value: level,
  label: STATUS_LABELS[level],
}));

/** What waits until the sheet has closed: a staple saved at Out, to offer for the shopping list. */
type Offer = { data: HouseholdData; ingredientId: string };

/**
 * The Add food sheet, opened by the Kitchen's + and its empty state (HW-12). It keeps
 * the old design until HW-29 replaces it. It runs on the phone with no AI call. What it
 * shows is worked out in sheetDraft.ts, and Save goes through the same queue as every
 * change. A staple saved at Out asks whether to put it on the shopping list.
 */
export function AddFoodSheet() {
  const colors = useColors();
  const scheme = useColorScheme();
  const router = useRouter();
  const { data } = useHousehold();
  const save = useSaveChanges();
  const today = useToday();
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const nameField = useRef<TextInputInstance>(null);
  const priceField = useRef<TextInputInstance>(null);
  // Once Save has gone through, a second tap while the sheet closes saves nothing more.
  const saved = useRef(false);
  const pending = useRef<Offer | null>(null);

  // The question about the shopping list waits until the sheet is gone, since iOS cannot
  // show an alert over a sheet that is closing.
  useEffect(
    () => () => {
      if (pending.current) {
        const { data: after, ingredientId } = pending.current;
        askToList(after, ingredientId, (added) => added && save(added));
      }
    },
    [save],
  );

  const sheet = sheetFor(data, draft, today);
  const isStaple = sheet.tracking === 'level';

  // The spot field keeps its own text, as the name field does, so it is drawn again
  // (a new key) only when its text is set from outside: by a chip, by a storage that
  // clears it, or by a known food's last spot while the name is typed.
  const startSpot = draft.spot === null && !isStaple ? (sheet.spot ?? '') : null;
  const [spotField, setSpotField] = useState({ key: 0, start: startSpot });
  if (startSpot !== null && startSpot !== spotField.start) {
    setSpotField({ key: spotField.key + 1, start: startSpot });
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
    const newIds = { ingredient: Crypto.randomUUID(), batch: Crypto.randomUUID() };
    const result = addFrom(data, sheet, newIds);
    if ('problem' in result) {
      setProblem(result.problem);
      (result.problem.kind === 'price' ? priceField : nameField).current?.focus();
      return;
    }
    saved.current = true;
    save(result.changes);
    pending.current = listOffer(data, sheet, result.changes);
    router.back();
  }

  return (
    <ScrollView
      contentContainerStyle={styles.sheet}
      // A tap on a chip or on Save works at once, with the keyboard still up.
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      alwaysBounceVertical={false}>
      <Title size="title2">Add food</Title>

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
        autoFocus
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
        <AmountRow
          quantity={sheet.quantity}
          unit={sheet.unit}
          units={sheet.units}
          label={sheet.label}
          onChange={setAmount}
        />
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
