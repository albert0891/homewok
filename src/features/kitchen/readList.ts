/**
 * Asks the AI server to read a typed list: "ground pork 1 lb, 10 eggs" goes in, and one
 * row per food comes out (server/app/typed_list.py).
 *
 * The rows come from an AI, over a network, so they are checked with zod like every row
 * from outside. Anything else than a good answer is an error, never a made-up row.
 */
import { z } from 'zod';

import { STORAGES } from '@/data/storages';
import { TYPED_UNIT_IDS } from '@/data/units';
import { readEnv } from '@/lib/env';
import { supabase } from '@/lib/supabase';
import type { Day } from '@/rules/dates';

import { NAME_LENGTH } from './sheetText';

/** The most known foods the server takes in one request. */
const MAX_KNOWN_FOODS = 1000;

/** The server itself gives up after about 25 seconds, and says so. */
const TIME_LIMIT_MS = 30_000;

/** One food as the server read it. Nothing in it is decided yet: addList.ts does that. */
const readFoodSchema = z.object({
  /** As typed, in the language typed. */
  name: z.string().min(1).max(NAME_LENGTH),
  /** The household's own name for it, when it is a food it knows. */
  known_food: z.string().nullable(),
  amount: z.number().positive(),
  /** As typed, so it may be one the app does not show. */
  unit: z.enum(TYPED_UNIT_IDS),
  label: z.string().min(1).nullable(),
  label_is_guess: z.boolean(),
  /** True when the text gave no amount. */
  amount_is_guess: z.boolean(),
  is_staple: z.boolean(),
  storage: z.enum(STORAGES.map((storage) => storage.id)),
  /** True when the text did not say where it goes. */
  storage_is_guess: z.boolean(),
  /** A day the text named, or null. */
  use_by: z.iso.date().nullable(),
});

export type ReadFood = z.infer<typeof readFoodSchema>;

const answerSchema = z.object({ foods: z.array(readFoodSchema).min(1) });

type TypedList = {
  text: string;
  /** The phone's own day, so "Friday" is the right one. */
  today: Day;
  /** The names of the foods the household knows, so 豬絞肉 is found as Ground pork. */
  knownFoods: string[];
};

/** Reads the list, or throws. Aborting `closing` stops it, as does the time limit. */
export async function readTypedList(
  { text, today, knownFoods }: TypedList,
  closing: AbortSignal,
): Promise<ReadFood[]> {
  const { data, error } = await supabase.auth.getSession();
  if (error || !data.session) {
    throw new Error('Nobody is signed in, so the AI server would refuse.');
  }

  // Closed while the sign-in was being renewed.
  if (closing.aborted) {
    throw new Error('The sheet was closed.');
  }

  const request = new AbortController();
  const stop = () => request.abort();
  const timer = setTimeout(stop, TIME_LIMIT_MS);
  closing.addEventListener('abort', stop);

  try {
    const response = await fetch(`${readEnv().aiServerUrl}/read-list`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${data.session.access_token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ text, today, known_foods: knownFoods.slice(0, MAX_KNOWN_FOODS) }),
      signal: request.signal,
    });
    if (!response.ok) {
      throw new Error(`The AI server refused the list: ${response.status}`);
    }
    return answerSchema.parse(await response.json()).foods;
  } finally {
    clearTimeout(timer);
    closing.removeEventListener('abort', stop);
  }
}
