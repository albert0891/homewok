import { useLocalSearchParams } from 'expo-router';

import { EditSheet } from '@/features/kitchen/EditSheet';

/** A staple, opened from its Kitchen row: "Edit staple" (HW-17). */
export default function StapleRoute() {
  const { ingredient } = useLocalSearchParams<{ ingredient: string }>();
  return <EditSheet stapleId={ingredient} />;
}
