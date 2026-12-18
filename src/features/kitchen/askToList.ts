import * as Crypto from 'expo-crypto';
import { Alert } from 'react-native';

import type { Changes } from '@/data/changes';
import type { HouseholdData } from '@/data/rows';
import { addFoodToList } from '@/features/shopping/shoppingList';

/**
 * "Add Milk to the shopping list?", asked after Used up (HW-15) and after a staple is
 * saved at Out (HW-17). Add to list puts it on with the last amount bought; Not now
 * adds nothing. `data` must already hold the food, so pass the household after the save.
 */
export function askToList(
  data: HouseholdData,
  ingredientId: string,
  save: (changes: Changes) => void,
) {
  const food = data.ingredients.find((row) => row.id === ingredientId);
  if (!food) {
    return;
  }
  Alert.alert(`Add ${food.name} to the shopping list?`, undefined, [
    { text: 'Not now', style: 'cancel' },
    {
      text: 'Add to list',
      isPreferred: true,
      onPress: () =>
        save(
          addFoodToList(data, ingredientId, Crypto.randomUUID(), new Date().toISOString()).changes,
        ),
    },
  ]);
}
