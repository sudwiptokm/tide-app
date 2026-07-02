import { useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useMutation, useQuery } from 'convex/react';

import { BackButton } from '@/components/ui/BackButton';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Screen } from '@/components/ui/Screen';
import { AppText } from '@/components/ui/Text';
import { api, type Id } from '@/lib/api';
import { money } from '@/lib/format';

export default function CashOut() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const tripId = id as Id<'trips'>;
  const data = useQuery(api.trips.get, tripId ? { tripId } : 'skip');
  const withdraw = useMutation(api.payouts.withdraw);
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);

  if (!data) {
    return (
      <Screen gradient header={<BackButton />}>
        <View />
      </Screen>
    );
  }

  const currency = data.trip.currency;
  const max = Math.max(0, Math.min(data.myNet, data.potCash));

  const submit = async () => {
    const n = Number(amount);
    if (!n || n <= 0 || n > max + 0.005) return;
    setBusy(true);
    try {
      await withdraw({ tripId, amount: n });
      router.back();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen gradient header={<BackButton />}>
      <AppText variant="titleLg" center style={{ marginBottom: 6 }}>
        Cash out
      </AppText>
      <AppText variant="bodySm" tone="muted" center style={{ marginBottom: 20 }}>
        You can withdraw up to {money(max, currency)} ({money(data.potCash, currency)} in the pot)
      </AppText>
      {max <= 0 ? (
        <AppText variant="body" center tone="muted">
          {data.potCash <= 0 ? 'Pot empty, nothing to withdraw.' : 'You have no surplus to withdraw.'}
        </AppText>
      ) : (
        <View style={{ gap: 16 }}>
          <Input
            value={amount}
            onChangeText={setAmount}
            keyboardType="decimal-pad"
            placeholder={`${currency}0.00`}
          />
          <Button
            title={busy ? 'Cashing out…' : `Withdraw ${amount ? money(Number(amount), currency) : ''}`}
            loading={busy}
            onPress={submit}
          />
        </View>
      )}
    </Screen>
  );
}
