import { Pressable, View } from 'react-native';
import { ChevronRight, X } from 'lucide-react-native';

import { Card } from './Card';
import { BlobShape } from './GuideScene';
import { AppText } from './Text';
import { useColors } from '@/theme/ThemeProvider';

export function GuideBanner({ onOpen, onDismiss }: { onOpen: () => void; onDismiss: () => void }) {
  const colors = useColors();
  return (
    <Card
      onPress={onOpen}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 18, padding: 16 }}
    >
      <View style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
        <BlobShape size={40} c1="#9CC0A7" c2="#5E8C72" organic gid="banner-blob" />
      </View>
      <View style={{ flex: 1 }}>
        <AppText variant="body" weight={600}>
          New to Tide?
        </AppText>
        <AppText variant="bodySm" tone="muted">
          See how it works
        </AppText>
      </View>
      <ChevronRight size={18} color={colors.dim} />
      <Pressable
        onPress={onDismiss}
        hitSlop={12}
        style={({ pressed }) => ({ padding: 4, opacity: pressed ? 0.5 : 1 })}
      >
        <X size={18} color={colors.muted} />
      </Pressable>
    </Card>
  );
}
