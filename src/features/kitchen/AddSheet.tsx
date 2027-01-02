import * as Crypto from 'expo-crypto';
import { useState } from 'react';
import { Text } from 'react-native';

import { SheetPage } from '@/components/SheetPage';
import { askToDiscard, type CloseQuestion, useCloseSheet } from '@/components/useCloseSheet';
import { useHousehold } from '@/data/household';
import type { HouseholdData } from '@/data/rows';
import { cleanName } from '@/rules/stock';
import { type, useColors } from '@/theme/theme';

import { addListFrom, draftFrom, listRow } from './addList';
import { CheckPage } from './CheckPage';
import { ByHandPage, ChangePage } from './EntryPages';
import { type Draft, EMPTY_DRAFT, listOffer, sheetFor } from './sheetDraft';
import { useReadList } from './useReadList';
import { useSheetAction } from './useSheetAction';
import { useToday } from './useToday';
import { WritePage } from './WritePage';

/** Which page the sheet shows. 'change' is one food of the list, opened from its row. */
type Page = { id: 'write' | 'check' | 'byHand' } | { id: 'change'; key: string };

/** One food on the list, before it is in the Kitchen. */
type Listed = { key: string; draft: Draft };

const LIST_QUESTION: CloseQuestion = {
  title: 'Discard this list?',
  text: 'Nothing on it is in the Kitchen yet.',
};

/**
 * The sheet the Kitchen's + opens (HW-29, design/components/AddSheet.md): write down what
 * you bought, check what it became, and add it all at once. One food can be added by hand
 * instead, with no AI.
 */
export function AddSheet() {
  const { data } = useHousehold();
  return data ? <AddPages data={data} /> : <NotLoadedPage />;
}

/** The text, the list, and the food typed by hand live here, so every page finds them again. */
function AddPages({ data }: { data: HouseholdData }) {
  const today = useToday();
  const [page, setPage] = useState<Page>({ id: 'write' });
  const [text, setText] = useState('');
  const [list, setList] = useState<Listed[]>([]);
  const [byHand, setByHand] = useState<Draft>(EMPTY_DRAFT);
  const { state, read, clear } = useReadList();

  const listWaits = list.length > 0 || text.trim() !== '';
  const handName = cleanName(byHand.name);
  const itemQuestion: CloseQuestion | null =
    handName === ''
      ? null
      : { title: 'Discard this item?', text: `${handName} is not in the Kitchen yet.` };
  const { leave, finish } = useCloseSheet(listWaits ? LIST_QUESTION : itemQuestion);
  const act = useSheetAction(finish);

  function startOver(listed: Listed[]) {
    setList(listed);
    setByHand(EMPTY_DRAFT);
    setPage({ id: 'write' });
  }

  function handleNext() {
    const typed = text.trim();
    if (typed === '') {
      setPage({ id: 'check' });
      return;
    }
    const knownFoods = data.ingredients.map((food) => food.name);
    read({ text: typed, today, knownFoods }, (foods) => {
      const added = foods.map((food) => ({
        key: Crypto.randomUUID(),
        draft: draftFrom(data, food),
      }));
      setList((current) => [...current, ...added]);
      setText('');
      setPage({ id: 'check' });
    });
  }

  function handleAddByHand() {
    // With a list waiting, the food joins it, so nothing is in the Kitchen before the last Add.
    if (listWaits) {
      startOver([...list, { key: Crypto.randomUUID(), draft: byHand }]);
      return;
    }
    const changes = addListFrom(data, [byHand], today, Crypto.randomUUID);
    const offer = listOffer(data, sheetFor(data, byHand, today), changes);
    act({ before: data, changes, toast: null, offer });
  }

  function handleAddAll() {
    const drafts = list.map(({ draft }) => draft);
    const changes = addListFrom(data, drafts, today, Crypto.randomUUID);
    act({ before: data, changes, toast: null, offer: null });
  }

  function leaveByHand() {
    if (itemQuestion) {
      askToDiscard(itemQuestion, () => startOver(list));
    } else {
      startOver(list);
    }
  }

  function remove(key: string) {
    const left = list.filter((listed) => listed.key !== key);
    setList(left);
    setPage({ id: left.length > 0 ? 'check' : 'write' });
  }

  if (page.id === 'byHand') {
    return (
      <ByHandPage
        data={data}
        draft={byHand}
        onChange={setByHand}
        onBack={leaveByHand}
        onAdd={handleAddByHand}
      />
    );
  }
  if (page.id === 'check') {
    return (
      <CheckPage
        rows={list.map(({ key, draft }) => ({
          key,
          ...listRow(sheetFor(data, draft, today), today),
        }))}
        onOpen={(key) => setPage({ id: 'change', key })}
        onAddMore={() => setPage({ id: 'write' })}
        onAddAll={handleAddAll}
      />
    );
  }

  const opened = page.id === 'change' ? list.find(({ key }) => key === page.key) : undefined;
  if (opened) {
    return (
      <ChangePage
        data={data}
        draft={opened.draft}
        onChange={(draft) =>
          setList((current) =>
            current.map((listed) => (listed.key === opened.key ? { ...listed, draft } : listed)),
          )
        }
        onBack={() => setPage({ id: 'check' })}
        onRemove={() => remove(opened.key)}
      />
    );
  }
  return (
    <WritePage
      text={text}
      listed={list.length}
      state={state}
      onType={(typed) => {
        setText(typed);
        clear();
      }}
      onNext={handleNext}
      onByHand={() => setPage({ id: 'byHand' })}
      onClose={leave}
    />
  );
}

/** Without the household's foods, a food it knows would be added a second time. */
function NotLoadedPage() {
  const colors = useColors();
  const { leave } = useCloseSheet(null);

  return (
    <SheetPage leave="close" onLeave={leave}>
      <Text style={[type.body, { color: colors.ink }]}>
        Your kitchen hasn’t loaded yet. Try again in a moment.
      </Text>
    </SheetPage>
  );
}
