import { Pressable, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery } from 'convex/react';
import { Image } from 'expo-image';
import { Maximize2, Plus } from 'lucide-react-native';

import { BackButton } from '@/components/ui/BackButton';
import { Card } from '@/components/ui/Card';
import { Screen } from '@/components/ui/Screen';
import { AppText } from '@/components/ui/Text';
import { api, type Id } from '@/lib/api';
import { money } from '@/lib/format';
import { useColors, useTheme } from '@/theme/ThemeProvider';
import { fonts, radius } from '@/theme/tokens';

export default function Receipts() {
  const colors = useColors();
  const { isDark } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const tripId = id as Id<'trips'>;
  const receipts = useQuery(api.expenses.withReceipts, { tripId });
  const data = useQuery(api.trips.get, { tripId });

  const currency = data?.trip.currency ?? '£';
  const tileBg = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(59,62,71,0.05)';

  const count = receipts?.length ?? 0;

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <BackButton />
          <AppText style={{ fontFamily: fonts.display, fontSize: 30, lineHeight: 36, color: colors.ink }}>
            Receipts
          </AppText>
        </View>
        <AppText variant="body" tone="muted">
          {count} {count === 1 ? 'photo' : 'photos'}
        </AppText>
      </View>

      {receipts === undefined ? (
        <AppText variant="bodySm" tone="muted">
          Loading…
        </AppText>
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          {receipts.map((r) => (
            <Pressable
              key={r.expenseId}
              onPress={() => router.push(`/expense/${r.expenseId}`)}
              style={{
                width: '31%',
                flexGrow: 1,
                aspectRatio: 0.74,
                borderRadius: radius.card,
                backgroundColor: tileBg,
                overflow: 'hidden',
                justifyContent: 'flex-end',
                padding: 10,
              }}
            >
              {r.url ? <Image source={{ uri: r.url }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
              <AppText
                variant="label"
                weight={700}
                style={{ color: '#fff', textShadowColor: 'rgba(0,0,0,0.5)', textShadowRadius: 4 }}
              >
                {money(r.amount, currency)}
              </AppText>
            </Pressable>
          ))}

          <Pressable
            onPress={() => router.push(`/add/expense?tripId=${id}`)}
            style={{
              width: '31%',
              flexGrow: 1,
              aspectRatio: 0.74,
              borderRadius: radius.card,
              borderWidth: 1.5,
              borderColor: colors.dim,
              borderStyle: 'dashed',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
            }}
          >
            <Plus size={24} color={colors.muted} />
            <AppText variant="bodySm" tone="muted" weight={500}>
              Add
            </AppText>
          </Pressable>
        </View>
      )}

      {count > 0 ? (
        <Card style={{ marginTop: 16, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 16 }}>
          <View style={{ width: 38, height: 38, borderRadius: 11, backgroundColor: colors.duskBg, alignItems: 'center', justifyContent: 'center' }}>
            <Maximize2 size={18} color={colors.dusk} />
          </View>
          <AppText variant="body" tone="muted" style={{ flex: 1 }}>
            Tap any receipt to open the expense
          </AppText>
        </Card>
      ) : null}
    </Screen>
  );
}
