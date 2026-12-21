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
  View,
} from 'react-native';

import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { SegmentedControl } from '@/components/SegmentedControl';
import { TextField } from '@/components/TextField';
import { Title } from '@/components/Title';
import type { Changes } from '@/data/changes';
import type { HouseholdData } from '@/data/rows';
import { useHousehold, useSaveChanges } from '@/data/household';
import { type StorageId, STORAGES } from '@/data/storages';
import type { UnitId } from '@/data/units';
import { addDays, DATE_CHIPS, type Day, toDate, toDay, dateLine } from '@/rules/dates';
import { removeBatch, removeFood } from '@/rules/stock';
import { space, type, useColors } from '@/theme/theme';

import { AMOUNT_KIND_OPTIONS, AmountRow } from './AmountRow';
import { STATUS_LABELS } from './kitchenList';
import {
  addFrom,
  type Draft,
  draftFor,
  EMPTY_DRAFT,
  editFrom,
  editStapleFrom,
  listOffer,
  NO_PLACE,
  pickKind,
  pickStorage as pickFoodStorage,
  type Problem,
  sheetFor,
  stapleSheetFor,
  type Tracking,
} from './sheetDraft';
import { askToList } from './askToList';
import { UsedActions } from './UsedActions';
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
  ...AMOUNT_KIND_OPTIONS,
  { value: 'level', label: 'Staple' },
];

/** A staple's Have, Low, and Out, with the words its Kitchen row shows. */
const LEVEL_OPTIONS = (['have', 'low', 'out'] as const).map((level) => ({
  value: level,
  label: STATUS_LABELS[level],
}));

/** The sheet's title: adding with the +, or a food's or a staple's Kitchen row. */
const SHEET_TITLES = { add: 'Add food', food: 'Edit food', staple: 'Edit staple' } as const;

/** What the sheet says when the row it was opened on is gone. */
const GONE_TEXT = {
  food: 'This purchase isn’t in the kitchen any more.',
  staple: 'This staple isn’t in the kitchen any more.',
} as const;

/** The Delete button's words, as its action sheet says them too. */
const DELETE_LABELS = { food: 'Delete purchase', staple: 'Delete staple' } as const;

/** What the sheet was opened on: nothing (the +), a purchase, or a staple. */
function openedOn({ batchId, stapleId }: EditSheetProps): keyof typeof SHEET_TITLES {
  if (stapleId !== undefined) {
    return 'staple';
  }
  return batchId === undefined ? 'add' : 'food';
}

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
  /** The purchase to change. */
  batchId?: string;
  /** The staple to change. With neither, the sheet adds a food. */
  stapleId?: string;
};

/** What waits until the sheet has closed. */
type Pending = {
  /** A confirmed Delete, sent then (see below). */
  deletion?: Changes;
  /** The food to offer to put on the shopping list, and the household after the save. */
  offer?: { data: HouseholdData; ingredientId: string };
};

/**
 * The edit sheet (design/components/BottomSheet.md). The + opens it empty to add a
 * food (HW-12), a food's Kitchen row opens it on one purchase to change it (HW-13),
 * and a staple's row opens it as "Edit staple" (HW-17). It
 * runs on the phone with no AI call. What it shows is worked out in sheetDraft.ts, and
 * Save goes through the same queue as every change: the Kitchen shows it at once, and
 * a save the database refuses is undone with an alert. A purchase that is the only one
 * in its Kitchen row also offers Used some and Used up (HW-15). A staple saved at Out
 * asks whether to put it on the shopping list.
 */
export function EditSheet({ batchId, stapleId }: EditSheetProps) {
  const colors = useColors();
  const scheme = useColorScheme();
  const router = useRouter();
  const { data } = useHousehold();
  const save = useSaveChanges();
  const today = useToday();
  const editing =
    batchId === undefined ? undefined : data?.batches.find((row) => row.id === batchId);
  const staple =
    stapleId === undefined
      ? undefined
      : data?.ingredients.find((row) => row.id === stapleId && row.tracking === 'level');
  const [draft, setDraft] = useState<Draft>(() => {
    if (staple) {
      return { ...EMPTY_DRAFT, name: staple.name };
    }
    const food = data?.ingredients.find((row) => row.id === editing?.ingredient_id);
    return editing && food ? draftFor(food, editing) : EMPTY_DRAFT;
  });
  const [problem, setProblem] = useState<Problem | null>(null);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const nameField = useRef<TextInputInstance>(null);
  const priceField = useRef<TextInputInstance>(null);
  // Once Save has gone through, a second tap while the sheet closes saves nothing more.
  const saved = useRef(false);
  const pending = useRef<Pending>({});

  // Delete is sent once the sheet is gone. Sent at once, the purchase would leave the
  // data while the sheet is still sliding down, and the sheet would show "isn't in the
  // kitchen any more" on its way out. This way the row goes as the sheet closes. The
  // question about the shopping list waits too, since iOS cannot show an alert over a
  // sheet that is closing.
  useEffect(
    () => () => {
      const { deletion, offer } = pending.current;
      if (deletion) {
        save(deletion);
      }
      if (offer) {
        askToList(offer.data, offer.ingredientId, save);
      }
    },
    [save],
  );

  const sheet = staple
    ? stapleSheetFor(data, draft, staple)
    : sheetFor(data, draft, today, editing);
  const opened = openedOn({ batchId, stapleId });
  const isStaple = sheet.tracking === 'level';
  // Used some and Used up act on a whole Kitchen row. A row with one purchase opens
  // this sheet, so they are here. A row with several opens their list first, where
  // they are instead, and a purchase opened from it has neither (BottomSheet.md).
  const aloneInRow =
    editing !== undefined &&
    data?.batches.filter(
      (row) => row.ingredient_id === editing.ingredient_id && row.storage === editing.storage,
    ).length === 1;

  // The spot field keeps its own text, as the name field does, so it is drawn again
  // (a new key) only when its text is set from outside: by a chip, by a storage that
  // clears it, or by a known food's last spot while the name is typed.
  const startSpot = draft.spot === null && !isStaple ? (sheet.spot ?? '') : null;
  const [spotField, setSpotField] = useState({ key: 0, start: startSpot });
  if (startSpot !== null && startSpot !== spotField.start) {
    setSpotField({ key: spotField.key + 1, start: startSpot });
  }

  // The purchase or staple was removed while the sheet was on its way, for example by
  // a save that the database refused and the app undid.
  if (opened !== 'add' && !editing && !staple) {
    return (
      <View style={styles.sheet}>
        <Title size="title2">{SHEET_TITLES[opened]}</Title>
        <Text style={[type.body, { color: colors.ink }]}>{GONE_TEXT[opened]}</Text>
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
    const result = saveResult(data);
    if ('problem' in result) {
      setProblem(result.problem);
      (result.problem.kind === 'price' ? priceField : nameField).current?.focus();
      return;
    }
    saved.current = true;
    save(result.changes);
    pending.current.offer = listOffer(data, sheet, result.changes) ?? undefined;
    router.back();
  }

  function saveResult(loaded: HouseholdData) {
    if (staple && sheet.tracking === 'level') {
      return editStapleFrom(loaded, sheet, staple.id);
    }
    if (editing) {
      return editFrom(loaded, sheet, editing);
    }
    return addFrom(loaded, sheet, { ingredient: Crypto.randomUUID(), batch: Crypto.randomUUID() });
  }

  function handleDelete() {
    if (saved.current || !data || opened === 'add') {
      return;
    }
    // When it is the food's last purchase, the food goes too (stock.ts). A staple on
    // the shopping list stays there as a plain name, as a deleted food's does.
    let deletion: Changes;
    if (staple) {
      deletion = removeFood(staple.id);
    } else if (editing) {
      deletion = removeBatch(data, editing.id);
    } else {
      return;
    }
    // iOS asks first in an action sheet, and Cancel keeps everything (Button.md).
    ActionSheetIOS.showActionSheetWithOptions(
      {
        options: [DELETE_LABELS[opened], 'Cancel'],
        destructiveButtonIndex: 0,
        cancelButtonIndex: 1,
      },
      (index) => {
        if (index !== 0 || saved.current) {
          return;
        }
        saved.current = true;
        pending.current.deletion = deletion;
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
      <Title size="title2">{SHEET_TITLES[opened]}</Title>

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
        autoFocus={!editing && !staple}
        autoCapitalize="sentences"
        // Food names come in any language, and autocorrect would change some of them.
        autoCorrect={false}
        maxLength={NAME_LENGTH}
        returnKeyType="done"
      />
      {problem && problem.kind !== 'price' && <ProblemText problem={problem} />}

      {editing && aloneInRow && (
        <UsedActions
          ingredientId={editing.ingredient_id}
          storage={editing.storage}
          onUsed={() => {
            saved.current = true;
          }}
        />
      )}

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

      {/* Only a purchase or a staple that is already in the kitchen can be deleted. */}
      {opened !== 'add' && (
        <Button variant="destructive" label={DELETE_LABELS[opened]} onPress={handleDelete} />
      )}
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
