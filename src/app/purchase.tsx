import { useLocalSearchParams } from 'expo-router';

import { EditSheet } from '@/features/kitchen/EditSheet';

/** One purchase, opened from its Kitchen row or from the row's list of purchases. */
export default function PurchaseRoute() {
  const { batch } = useLocalSearchParams<{ batch: string }>();
  return <EditSheet batchId={batch} />;
}
