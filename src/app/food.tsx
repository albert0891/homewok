import { useLocalSearchParams } from 'expo-router';

import { FoodSheet } from '@/features/kitchen/FoodSheet';

/** A food in one storage, opened from its Kitchen row. */
export default function FoodRoute() {
  const { ingredient, storage } = useLocalSearchParams<{ ingredient: string; storage: string }>();
  return <FoodSheet ingredientId={ingredient} storage={storage} />;
}
