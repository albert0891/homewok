import { useLocalSearchParams } from 'expo-router';

import { PurchaseList } from '@/features/kitchen/PurchaseList';

/** A Kitchen row with several purchases: the list to pick one from. */
export default function PurchasesRoute() {
  const { ingredient, storage } = useLocalSearchParams<{ ingredient: string; storage: string }>();
  return <PurchaseList ingredientId={ingredient} storage={storage} />;
}
