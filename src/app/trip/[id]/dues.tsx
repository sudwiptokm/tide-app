import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useMutation, useQuery } from 'convex/react';

import { BackButton } from '@/components/ui/BackButton';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Screen } from '@/components/ui/Screen';
import { AppText } from '@/components/ui/Text';
import { FeedbackSheet } from '@/components/FeedbackSheet';
import { api, type Id } from '@/lib/api';
import { shouldShowFeedbackPrompt } from '@/lib/feedback';
import { money } from '@/lib/format';

export default function Dues() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const tripId = id as Id<'trips'>;
  const mine = useQuery(api.payouts.mine, tripId ? { tripId } : 'skip');
  const data = useQuery(api.trips.get, tripId ? { tripId } : 'skip');
  const payIn = useMutation(api.payouts.payIn);
  const claim = useMutation(api.payouts.claim);
  const [busy, setBusy] = useState(false);

  // One-time feedback prompt: close-out lands everyone here, so this is the
  // real post-settle-up moment. Latch open once, then keep it open across the
  // sheet's own flow (submit reactively flips feedbackPromptSeen).
  const user = useQuery(api.users.current);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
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

  if (!mine || !data) {
    return (
      <Screen gradient header={<BackButton />}>
        <View />
      </Screen>
    );
  }

  const currency = data.trip.currency;
  const claimable = Math.max(0, Math.min(mine.owed, data.potCash));

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await fn();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen gradient header={<BackButton />}>
      <AppText variant="titleLg" center style={{ marginBottom: 6 }}>
        Settle up dues
      </AppText>
      {data.trip.settled ? (
        <AppText variant="body" center tone="muted" style={{ marginTop: 20 }}>
          All settled ✓
        </AppText>
      ) : (
        <View style={{ gap: 14, marginTop: 12 }}>
          {mine.owe > 0 ? (
            <Card style={{ gap: 10 }}>
              <AppText variant="body" weight={700}>
                You owe {money(mine.owe, currency)}
              </AppText>
              <Button
                title={`Pay in ${money(mine.owe, currency)}`}
                loading={busy}
                onPress={() => run(() => payIn({ tripId }))}
              />
            </Card>
          ) : null}
          {mine.owed > 0 ? (
            <Card style={{ gap: 10 }}>
              <AppText variant="body" weight={700}>
                You&apos;re owed {money(mine.owed, currency)}
              </AppText>
              <AppText variant="meta" tone="muted">
                {money(claimable, currency)} ready to claim
              </AppText>
              <Button
                title={`Claim ${money(claimable, currency)}`}
                loading={busy}
                disabled={claimable <= 0}
                onPress={() => run(() => claim({ tripId }))}
              />
            </Card>
          ) : null}
          {mine.owe <= 0 && mine.owed <= 0 ? (
            <AppText variant="body" center tone="muted">
              You&apos;re square. Waiting on others.
            </AppText>
          ) : null}
        </View>
      )}

      <FeedbackSheet
        visible={feedbackOpen}
        tripId={tripId}
        onClose={() => setFeedbackOpen(false)}
      />
    </Screen>
  );
}
