import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, SlideInDown } from 'react-native-reanimated';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from 'convex/react';
import { ArrowUp, ChevronRight, Plus, X } from 'lucide-react-native';

import { AppText } from '@/components/ui/Text';
import { api } from '@/lib/api';
import { useColors } from '@/theme/ThemeProvider';
import { radius } from '@/theme/tokens';

export default function AddChooser() {
  const colors = useColors();
  const { tripId } = useLocalSearchParams<{ tripId?: string }>();

  // Reached without a trip (e.g. the global tab-bar "+"): pick one first.
  if (!tripId) {
    return <TripPicker />;
  }

  const params = { tripId };

  return (
    <SheetBody>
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
    </SheetBody>
  );
}

/**
 * Edge-to-edge bottom sheet sized to its content. Lives inside a
 * transparentModal route: the dimmed backdrop fades in, the card slides up.
 * Tap the backdrop to dismiss.
 */
function SheetBody({ children }: { children: React.ReactNode }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();

  return (
    <View style={StyleSheet.absoluteFill}>
      {/* Dimmed, tappable backdrop */}
      <Animated.View
        entering={FadeIn.duration(200)}
        exiting={FadeOut.duration(150)}
        style={StyleSheet.absoluteFill}
      >
        <Pressable
          style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.45)' }]}
          onPress={() => router.back()}
        />
      </Animated.View>

      {/* Sheet card pinned to the bottom, sized to its content */}
      <Animated.View
        entering={SlideInDown.duration(260)}
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: colors.bg,
          borderTopLeftRadius: 24,
          borderTopRightRadius: 24,
          paddingHorizontal: 20,
          paddingTop: 12,
          paddingBottom: 20 + insets.bottom,
          gap: 16,
        }}
      >
        <View style={{ alignItems: 'center' }}>
          <View style={{ width: 40, height: 5, borderRadius: 999, backgroundColor: colors.hairline }} />
        </View>
        {children}
      </Animated.View>
    </View>
  );
}

function TripPicker() {
  const colors = useColors();
  const allTrips = useQuery(api.trips.myTrips);
  // Only active trips can take new expenses/contributions.
  const trips = allTrips?.filter((t) => !t.settled);

  return (
    <SheetBody>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <AppText variant="title" style={{ fontSize: 22 }}>
          Add to which trip?
        </AppText>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <X size={24} color={colors.muted} />
        </Pressable>
      </View>

      {trips === undefined ? (
        <AppText variant="body" tone="muted" style={{ paddingVertical: 8 }}>
          Loading…
        </AppText>
      ) : trips.length === 0 ? (
        <AppText variant="body" tone="muted" style={{ paddingVertical: 8 }}>
          No active trips — create one first.
        </AppText>
      ) : (
        <View style={{ gap: 10 }}>
          {trips.map((t) => (
            <Pressable
              key={t._id}
              onPress={() => router.setParams({ tripId: t._id })}
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                backgroundColor: colors.card,
                borderRadius: radius.card,
                borderWidth: 1,
                borderColor: colors.cardBorder,
                padding: 16,
                opacity: pressed ? 0.85 : 1,
              })}
            >
              <View style={{ flex: 1 }}>
                <AppText variant="section" style={{ fontSize: 18 }}>
                  {t.name}
                </AppText>
                <AppText variant="bodySm" tone="muted" style={{ marginTop: 2 }}>
                  {t.memberCount} {t.memberCount === 1 ? 'member' : 'members'}
                </AppText>
              </View>
              <ChevronRight size={20} color={colors.muted} />
            </Pressable>
          ))}
        </View>
      )}
    </SheetBody>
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
