import { useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useMutation, useQuery } from 'convex/react';

import { BackButton } from '@/components/ui/BackButton';
import { Button } from '@/components/ui/Button';
import { Screen } from '@/components/ui/Screen';
import { AppText } from '@/components/ui/Text';
import { api, type Id } from '@/lib/api';
import { money } from '@/lib/format';

export default function CloseTrip() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const tripId = id as Id<'trips'>;
  const data = useQuery(api.trips.get, tripId ? { tripId } : 'skip');
  const closeTrip = useMutation(api.payouts.closeTrip);
  const [busy, setBusy] = useState(false);

  if (!data) {
    return (
      <Screen gradient header={<BackButton />}>
        <View />
      </Screen>
    );
  }

  const currency = data.trip.currency;

  const submit = async () => {
    setBusy(true);
    try {
      await closeTrip({ tripId });
      router.replace(`/trip/${id}/dues`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen gradient header={<BackButton />}>
      <AppText variant="titleLg" center style={{ marginBottom: 6 }}>
        Close trip
      </AppText>
      <AppText variant="bodySm" tone="muted" center style={{ marginBottom: 20 }}>
        Pays out {money(data.potCash, currency)} to whoever over-contributed, pro-rata. Anyone still
        owing gets a due to pay in later.
      </AppText>
      <View style={{ gap: 12 }}>
        <Button title={busy ? 'Closing…' : 'Close & pay out'} loading={busy} onPress={submit} />
      </View>
    </Screen>
  );
}
