import { Pressable } from 'react-native';
import { router } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';

import { useColors } from '@/theme/ThemeProvider';

export function BackButton({ onPress }: { onPress?: () => void }) {
  const colors = useColors();
  return (
    <Pressable
      onPress={onPress ?? (() => (router.canGoBack() ? router.back() : router.replace('/(tabs)')))}
      hitSlop={12}
      style={{ width: 36, height: 36, justifyContent: 'center' }}
    >
      <ChevronLeft size={26} color={colors.muted} />
    </Pressable>
  );
}
