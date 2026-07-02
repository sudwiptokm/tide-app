import { useEffect, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useMutation, useQuery } from 'convex/react';
import { ArrowUp, X } from 'lucide-react-native';

import { Avatar } from '@/components/ui/Avatar';
import { Breathe } from '@/components/ui/Breathe';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Screen } from '@/components/ui/Screen';
import { AppText } from '@/components/ui/Text';
import { useCountUp } from '@/hooks/use-count-up';
import { api, type Id } from '@/lib/api';
import { money } from '@/lib/format';
import { round2 } from '@/lib/settle';
import { useColors } from '@/theme/ThemeProvider';
import { fonts, radius } from '@/theme/tokens';

const PRESETS = [300, 600];

export default function AddContribution() {
  const colors = useColors();
  const { tripId: tripIdParam } = useLocalSearchParams<{ tripId: string }>();
  const tripId = tripIdParam as Id<'trips'>;

  const data = useQuery(api.trips.get, tripId ? { tripId } : 'skip');
  const addContribution = useMutation(api.contributions.add);

  const [userId, setUserId] = useState<Id<'users'> | null>(null);
  const [amountStr, setAmountStr] = useState('300');
  const [result, setResult] = useState<{ name: string; amount: number } | null>(null);
  const amount = round2(parseFloat(amountStr) || 0);

  useEffect(() => {
    if (data && userId === null) setUserId(data.currentUserId);
  }, [data, userId]);

  const collected = data?.collected ?? 0;
  const kittyTotal = useCountUp(result ? collected : 0);

  if (!data) {
    return (
      <Screen edges={false} contentStyle={{ paddingTop: 20 }}>
        <Header onClose={() => router.back()} />
        <AppText variant="body" tone="muted">
          Loading…
        </AppText>
      </Screen>
    );
  }

  const { members, trip } = data;
  const currency = trip.currency;
  const contributedCount = members.filter((m) => m.contributed > 0).length;

  const submit = async () => {
    if (!userId) return;
    const name = members.find((m) => m.userId === userId)?.displayName ?? 'You';
    await addContribution({ tripId, userId, amount });
    setResult({ name, amount });
  };

  // ---- celebration phase ----
  if (result) {
    const target = trip.kittyTarget > 0 ? trip.kittyTarget : collected;
    const pct = target > 0 ? Math.min(collected / target, 1) : 1;
    return (
      <Screen edges={false}>
        <View style={{ alignItems: 'center', paddingTop: 28 }}>
          <View style={{ width: 116, height: 116, alignItems: 'center', justifyContent: 'center', marginBottom: 14 }}>
            <Breathe
              scaleFrom={0.85}
              scaleTo={1.15}
              opacityFrom={0.8}
              opacityTo={0}
              duration={2400}
              style={{ position: 'absolute' }}
            >
              <View style={{ width: 116, height: 116, borderRadius: 58, borderWidth: 1.5, borderColor: colors.sage }} />
            </Breathe>
            <Breathe scaleTo={1.06} duration={2000}>
              <View style={{ width: 70, height: 70, borderRadius: 35, backgroundColor: colors.sage, alignItems: 'center', justifyContent: 'center' }}>
                <ArrowUp size={30} color={colors.onSage} strokeWidth={2.4} />
              </View>
            </Breathe>
          </View>
          <AppText variant="titleLg" center style={{ fontSize: 27 }}>
            {result.name} chipped in 🌿
          </AppText>
          <AppText variant="body" tone="muted" center style={{ marginTop: 8 }}>
            {money(result.amount, currency)} added to the {trip.name} kitty.
          </AppText>
        </View>

        <Card elevated style={{ alignItems: 'center', paddingVertical: 22, paddingHorizontal: 22, marginTop: 26 }}>
          <AppText variant="label" tone="dim" weight={700} style={{ letterSpacing: 1, textTransform: 'uppercase' }}>
            Kitty total
          </AppText>
          <AppText style={{ fontFamily: fonts.display, fontSize: 46, lineHeight: 56, color: colors.sage, marginTop: 6, letterSpacing: -0.5, includeFontPadding: false, textAlign: 'center' }}>
            {money(kittyTotal, currency)}
          </AppText>
          <View style={{ height: 8, width: '100%', backgroundColor: colors.well, borderRadius: 5, marginTop: 16, overflow: 'hidden' }}>
            <View style={{ height: '100%', width: `${pct * 100}%`, backgroundColor: colors.sage, borderRadius: 5 }} />
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', width: '100%', marginTop: 10 }}>
            <AppText variant="bodySm" tone="muted">
              {contributedCount} of {members.length} contributed
            </AppText>
            <AppText variant="bodySm" tone="muted">
              {currency}
              {Math.round(trip.perPersonTarget).toLocaleString('en-GB')} each
            </AppText>
          </View>
        </Card>

        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 10, marginTop: 22 }}>
          {members.slice(0, 6).map((m) => (
            <Avatar key={m.userId} initials={m.initials} color={m.avatarColor} imageUrl={m.imageUrl} size={38} />
          ))}
        </View>

        <View style={{ marginTop: 'auto', paddingTop: 28 }}>
          <Button title="Done" variant="primary" onPress={() => router.back()} />
          <Pressable
            onPress={() => {
              setResult(null);
              setAmountStr('300');
            }}
            style={{ marginTop: 16, alignItems: 'center' }}
          >
            <AppText variant="body" tone="dusk" weight={600}>
              Add another contribution
            </AppText>
          </Pressable>
        </View>
      </Screen>
    );
  }

  // ---- input phase ----
  return (
    <Screen edges={false} contentStyle={{ paddingTop: 20 }}>
      <Header onClose={() => router.back()} title="Contribute" />

      <AppText variant="body" tone="muted" style={{ marginBottom: 20 }}>
        Add money to the {trip.name} kitty.
      </AppText>

      <View style={{ alignItems: 'center', marginVertical: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
          <AppText style={{ fontFamily: fonts.display, fontSize: 34, lineHeight: 62, color: colors.muted, marginRight: 4, includeFontPadding: false }}>{currency}</AppText>
          <TextInput
            value={amountStr}
            onChangeText={setAmountStr}
            placeholder="0.00"
            placeholderTextColor={colors.dim}
            keyboardType="decimal-pad"
            style={{ fontFamily: fonts.display, fontSize: 52, lineHeight: 62, color: colors.sage, minWidth: 120, textAlign: 'center', letterSpacing: -1, includeFontPadding: false }}
          />
        </View>
      </View>

      <View style={{ flexDirection: 'row', gap: 10, marginVertical: 18 }}>
        {PRESETS.map((p) => (
          <Pressable
            key={p}
            onPress={() => setAmountStr(String(p))}
            style={{ flex: 1, paddingVertical: 12, borderRadius: radius.pill, alignItems: 'center', backgroundColor: amount === p ? colors.sageBg : colors.card, borderWidth: 1, borderColor: amount === p ? colors.sage : colors.cardBorder }}
          >
            <AppText variant="body" weight={600} style={{ color: amount === p ? colors.sage : colors.ink }}>
              {money(p, currency)}
            </AppText>
          </Pressable>
        ))}
        <Pressable
          onPress={() => setAmountStr('')}
          style={{ flex: 1, paddingVertical: 12, borderRadius: radius.pill, alignItems: 'center', backgroundColor: colors.card, borderWidth: 1, borderColor: colors.cardBorder }}
        >
          <AppText variant="body" weight={600} tone="muted">
            Custom
          </AppText>
        </Pressable>
      </View>

      <AppText variant="label" tone="muted" weight={600} style={{ marginBottom: 10 }}>
        FROM
      </AppText>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
        {members.map((m) => (
          <Pressable key={m.userId} onPress={() => setUserId(m.userId)} style={{ alignItems: 'center', gap: 4, opacity: userId === m.userId ? 1 : 0.45 }}>
            <View style={{ borderWidth: 2, borderColor: userId === m.userId ? colors.sage : 'transparent', borderRadius: 999, padding: 2 }}>
              <Avatar initials={m.initials} color={m.avatarColor} imageUrl={m.imageUrl} size={40} treasurer={m.role === 'treasurer'} />
            </View>
            <AppText variant="meta" tone={userId === m.userId ? 'ink' : 'muted'}>
              {m.displayName}
            </AppText>
          </Pressable>
        ))}
      </View>

      <View style={{ marginTop: 26 }}>
        <Button title={`Contribute ${money(amount, currency)}`} variant="sage" onPress={submit} disabled={amount <= 0} />
      </View>
    </Screen>
  );
}

function Header({ onClose, title }: { onClose: () => void; title?: string }) {
  const colors = useColors();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
      <AppText variant="title">{title ?? 'Contribute'}</AppText>
      <Pressable onPress={onClose} hitSlop={12}>
        <X size={24} color={colors.muted} />
      </Pressable>
    </View>
  );
}
