import { Pressable, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowUp, Plus, X } from 'lucide-react-native';

import { Screen } from '@/components/ui/Screen';
import { AppText } from '@/components/ui/Text';
import { useColors } from '@/theme/ThemeProvider';
import { radius } from '@/theme/tokens';

export default function AddChooser() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { tripId } = useLocalSearchParams<{ tripId?: string }>();
  const params = tripId ? { tripId } : undefined;

  return (
    <Screen scroll={false} padded={false} edges={false}>
      {/* tap-to-dismiss scrim above the sheet */}
      <Pressable style={{ flex: 1 }} onPress={() => router.back()} />

      <View
        style={{
          backgroundColor: colors.bg,
          borderTopLeftRadius: radius.sheet,
          borderTopRightRadius: radius.sheet,
          paddingHorizontal: 20,
          paddingTop: 14,
          paddingBottom: 18 + insets.bottom,
          gap: 14,
        }}
      >
        <View style={{ alignItems: 'center', marginBottom: 2 }}>
          <View style={{ width: 38, height: 5, borderRadius: 999, backgroundColor: colors.hairline }} />
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <AppText variant="title" style={{ fontSize: 22 }}>
            Add to the trip
          </AppText>
          <Pressable onPress={() => router.back()} hitSlop={12}>
            <X size={24} color={colors.muted} />
          </Pressable>
        </View>

        <ChooserCard
          color={colors.terracotta}
          bg={colors.terraBg}
          icon={<Plus size={24} color={colors.terracotta} />}
          title="Add expense"
          subtitle="Log a cost and split it with the group."
          onPress={() => router.replace({ pathname: '/add/expense', params })}
        />

        <ChooserCard
          color={colors.sage}
          bg={colors.sageBg}
          icon={<ArrowUp size={24} color={colors.sage} />}
          title="Add contribution"
          subtitle="Chip money into the shared kitty."
          onPress={() => router.replace({ pathname: '/add/contribution', params })}
        />
      </View>
    </Screen>
  );
}

function ChooserCard({
  color,
  bg,
  icon,
  title,
  subtitle,
  onPress,
}: {
  color: string;
  bg: string;
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  onPress: () => void;
}) {
  const colors = useColors();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 16,
        backgroundColor: colors.card,
        borderRadius: radius.card,
        borderWidth: 1,
        borderColor: colors.cardBorder,
        padding: 16,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <View style={{ width: 52, height: 52, borderRadius: 16, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
        {icon}
      </View>
      <View style={{ flex: 1 }}>
        <AppText variant="section" style={{ fontSize: 18, marginBottom: 2 }}>
          {title}
        </AppText>
        <AppText variant="bodySm" tone="muted">
          {subtitle}
        </AppText>
      </View>
    </Pressable>
  );
}
