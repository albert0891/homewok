import { useLocalSearchParams } from 'expo-router';

import { ListItemSheet } from '@/features/shopping/ListItemSheet';

/** One shopping item, opened from its row: "Edit item" (HW-65). */
export default function ItemRoute() {
  const { item } = useLocalSearchParams<{ item: string }>();
  return <ListItemSheet itemId={item} />;
}
