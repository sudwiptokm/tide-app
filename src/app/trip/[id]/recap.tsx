import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useQuery } from 'convex/react';
import { Lock } from 'lucide-react-native';

import { BackButton } from '@/components/ui/BackButton';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Screen } from '@/components/ui/Screen';
import { AppText } from '@/components/ui/Text';
import { FeedbackSheet } from '@/components/FeedbackSheet';
import { api, type Id } from '@/lib/api';
import { shouldShowFeedbackPrompt } from '@/lib/feedback';
import { money } from '@/lib/format';
import { useColors } from '@/theme/ThemeProvider';
import { radius } from '@/theme/tokens';

// Group the raw expense categories into the three buckets the recap shows.
const BUCKETS: { label: string; cats: string[]; tone: 'dusk' | 'terracotta' | 'sage' }[] = [
  { label: 'Stay', cats: ['Stay'], tone: 'dusk' },
  { label: 'Activity', cats: ['Activity'], tone: 'terracotta' },
  { label: 'Food & travel', cats: ['Food', 'Travel'], tone: 'sage' },
];

export default function Recap() {
  const colors = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const tripId = id as Id<'trips'>;
  const data = useQuery(api.trips.get, { tripId });
  const expenses = useQuery(api.expenses.list, { tripId });
  const user = useQuery(api.users.current);
  const [feedbackOpen, setFeedbackOpen] = useState(false);

  // Latch open once, then keep it open across the sheet's own flow. submit()
  // reactively flips feedbackPromptSeen, which would otherwise re-hide the
  // sheet mid-flow (before the "thanks" stage) if visibility were derived live.
  useEffect(() => {
    if (data === undefined || user === undefined) return;
    const show = shouldShowFeedbackPrompt({
      tripStatus: data.trip.status,
      settled: data.trip.settled,
      feedbackPromptSeen: user?.feedbackPromptSeen,
      loaded: true,
    });
    if (show) setFeedbackOpen(true);
  }, [data, user]);

  if (data === undefined || expenses === undefined) {
    return (
      <Screen>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 }}>
          <BackButton />
          <AppText variant="title">Trip recap</AppText>
        </View>
        <AppText variant="bodySm" tone="muted" style={{ marginTop: 24 }}>
          Loading…
        </AppText>
      </Screen>
    );
  }

  const { trip, members, spent } = data;
  const currency = trip.currency;
  const perPerson = spent / Math.max(members.length, 1);

  // Category breakdown for "Where it went" (rounded to whole units, as in the design).
  const byBucket = BUCKETS.map((b) => {
    const amount = expenses
      .filter((e) => b.cats.includes(e.category))
      .reduce((s, e) => s + e.amount, 0);
    return { ...b, amount: Math.round(amount) };
  });
  const maxBucket = Math.max(...byBucket.map((b) => b.amount), 1);

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4, marginBottom: 8 }}>
        <BackButton />
        <AppText variant="title">Trip recap</AppText>
      </View>

      {/* Status pill + title */}
      <View style={{ alignItems: 'center', marginBottom: 18 }}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 7,
            paddingVertical: 7,
            paddingHorizontal: 14,
            borderRadius: radius.pill,
            backgroundColor: colors.sageBg,
            marginBottom: 14,
          }}
        >
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.sage }} />
          <AppText variant="bodySm" weight={600} style={{ color: colors.sage }}>
            Settled · everyone even
          </AppText>
        </View>
        <AppText variant="titleLg" center style={{ marginBottom: 6 }}>
          {trip.name}
        </AppText>
        <AppText variant="bodySm" tone="muted" center>
          {members.length} {members.length === 1 ? 'member' : 'members'} · {expenses.length} {expenses.length === 1 ? 'expense' : 'expenses'}
        </AppText>
      </View>

      {/* Stat cards */}
      <View style={{ flexDirection: 'row', gap: 12, marginBottom: 16 }}>
        <Card style={{ flex: 1, alignItems: 'center', paddingVertical: 18 }}>
          <AppText variant="meta" tone="muted" style={{ marginBottom: 6 }}>
            Total spent
          </AppText>
          <AppText variant="money" style={{ fontSize: 24 }}>
            {money(spent, currency)}
          </AppText>
        </Card>
        <Card style={{ flex: 1, alignItems: 'center', paddingVertical: 18 }}>
          <AppText variant="meta" tone="muted" style={{ marginBottom: 6 }}>
            Per person
          </AppText>
          <AppText variant="money" style={{ fontSize: 24 }}>
            {money(perPerson, currency)}
          </AppText>
        </Card>
      </View>

      {/* Where it went */}
      <Card style={{ marginBottom: 16, paddingVertical: 18 }}>
        <AppText variant="label" tone="muted" weight={600} style={{ letterSpacing: 0.6, marginBottom: 16 }}>
          WHERE IT WENT
        </AppText>
        <View style={{ gap: 16 }}>
          {byBucket.map((b) => (
            <View key={b.label} style={{ gap: 8 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <AppText variant="body" weight={600}>
                  {b.label}
                </AppText>
                <AppText variant="money" style={{ fontSize: 16 }}>
                  {currency}
                  {b.amount}
                </AppText>
              </View>
              <View style={{ height: 7, borderRadius: radius.pill, backgroundColor: colors.well, overflow: 'hidden' }}>
                <View
                  style={{
                    height: '100%',
                    width: `${Math.max((b.amount / maxBucket) * 100, 4)}%`,
                    borderRadius: radius.pill,
                    backgroundColor: colors[b.tone],
                  }}
                />
              </View>
            </View>
          ))}
        </View>
      </Card>

      {/* Archived note */}
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 20, paddingVertical: 16 }}>
        <View
          style={{
            width: 32,
            height: 32,
            borderRadius: 16,
            backgroundColor: colors.sageBg,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Lock size={16} color={colors.sage} />
        </View>
        <AppText variant="bodySm" tone="muted" style={{ flex: 1, lineHeight: 20 }}>
          This trip is archived & read-only. Numbers are locked in.
        </AppText>
      </Card>

      <View style={{ flex: 1, minHeight: 16 }} />

      <Button title="Share recap · PDF / CSV" onPress={() => {}} />

      <FeedbackSheet
        visible={feedbackOpen}
        tripId={tripId}
        onClose={() => setFeedbackOpen(false)}
      />
    </Screen>
  );
}
