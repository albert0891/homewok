import { useLocalSearchParams } from 'expo-router';

import { StapleSheet } from '@/features/kitchen/StapleSheet';

/** A staple, opened from its Kitchen row (HW-17). */
export default function StapleRoute() {
  const { ingredient } = useLocalSearchParams<{ ingredient: string }>();
  return <StapleSheet ingredientId={ingredient} />;
}
