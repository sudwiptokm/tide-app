import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useQuery } from 'convex/react';

import { BackButton } from '@/components/ui/BackButton';
import { Card } from '@/components/ui/Card';
import { Screen } from '@/components/ui/Screen';
import { AppText } from '@/components/ui/Text';
import { api, type Id } from '@/lib/api';
import { money } from '@/lib/format';
import { useColors } from '@/theme/ThemeProvider';
import { radius } from '@/theme/tokens';

type Filter = 'all' | 'in' | 'out' | 'dues';

const IN = new Set(['contribution']);
const OUT = new Set(['withdrawal', 'closeout', 'due_settle', 'expense']);
const DUES = new Set(['due_created', 'due_settle']);

export default function History() {
  const colors = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const tripId = id as Id<'trips'>;
  const rows = useQuery(api.history.list, tripId ? { tripId } : 'skip');
  const data = useQuery(api.trips.get, tripId ? { tripId } : 'skip');
  const [filter, setFilter] = useState<Filter>('all');
  const currency = data?.trip.currency ?? '£';

  const shown = (rows ?? []).filter((r) =>
    filter === 'all'
      ? true
      : filter === 'in'
        ? IN.has(r.kind)
        : filter === 'out'
          ? OUT.has(r.kind)
          : DUES.has(r.kind),
  );

  return (
    <Screen gradient header={<BackButton />}>
      <AppText variant="titleLg" center style={{ marginBottom: 14 }}>
        History
      </AppText>

      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 14 }}>
        {(['all', 'in', 'out', 'dues'] as Filter[]).map((f) => (
          <Pressable
            key={f}
            onPress={() => setFilter(f)}
            style={{
              paddingVertical: 6,
              paddingHorizontal: 12,
              borderRadius: radius.pill,
              backgroundColor: filter === f ? colors.sage : colors.card,
              borderWidth: 1,
              borderColor: filter === f ? colors.sage : colors.cardBorder,
            }}
          >
            <AppText variant="meta" weight={700} style={{ color: filter === f ? colors.onInk : colors.muted }}>
              {f.toUpperCase()}
            </AppText>
          </Pressable>
        ))}
      </View>

      <Card padded={false}>
        {shown.map((r, i) => (
          <View
            key={r.id}
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: 14,
              borderTopWidth: i === 0 ? 0 : 1,
              borderColor: colors.cardBorder,
            }}
          >
            <View style={{ flex: 1, paddingRight: 12 }}>
              <AppText variant="body" weight={600}>
                {r.label}
              </AppText>
              <AppText variant="meta" tone="muted">
                Pot: {money(r.potBalanceAfter, currency)}
              </AppText>
            </View>
            {r.amount !== 0 ? (
              <AppText variant="money" style={{ color: r.amount > 0 ? colors.sage : colors.terracotta }}>
                {r.amount > 0 ? '+' : '−'}
                {money(Math.abs(r.amount), currency)}
              </AppText>
            ) : null}
          </View>
        ))}
        {rows && shown.length === 0 ? (
          <View style={{ padding: 18 }}>
            <AppText variant="bodySm" tone="muted" center>
              Nothing here yet.
            </AppText>
          </View>
        ) : null}
      </Card>
    </Screen>
  );
}
