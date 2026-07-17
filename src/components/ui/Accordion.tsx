import { Pressable, View } from 'react-native';
import Animated, { LinearTransition } from 'react-native-reanimated';
import { ChevronDown } from 'lucide-react-native';

import { Card } from '@/components/ui/Card';
import { AppText } from '@/components/ui/Text';
import { useColors } from '@/theme/ThemeProvider';

type Props = {
  title: string;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
};

export function Accordion({ title, open, onToggle, children }: Props) {
  const colors = useColors();
  return (
    <Animated.View layout={LinearTransition.duration(200)} style={{ marginBottom: 10 }}>
      <Card>
        <Pressable onPress={onToggle} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <AppText variant="body" weight={600} style={{ flex: 1 }}>
            {title}
          </AppText>
          <View style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}>
            <ChevronDown size={18} color={colors.dim} />
          </View>
        </Pressable>
        {open ? <View style={{ marginTop: 10, gap: 8 }}>{children}</View> : null}
      </Card>
    </Animated.View>
  );
}
