import { Text } from 'react-native';

import { SheetPage } from '@/components/SheetPage';
import { useCloseSheet } from '@/components/useCloseSheet';
import { type, useColors } from '@/theme/theme';

/**
 * What a sheet says when its food is gone: used up on another phone, or added by a save
 * that the database refused and the app undid.
 */
export function GonePage() {
  const colors = useColors();
  const { leave } = useCloseSheet(null);

  return (
    <SheetPage leave="close" onLeave={leave}>
      <Text style={[type.body, { color: colors.ink }]}>This isn’t in the kitchen any more.</Text>
    </SheetPage>
  );
}
