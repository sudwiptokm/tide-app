import { View } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { useQuery } from 'convex/react';

import { Avatar } from '@/components/ui/Avatar';
import { BackButton } from '@/components/ui/BackButton';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Screen } from '@/components/ui/Screen';
import { AppText } from '@/components/ui/Text';
import { api, type Id } from '@/lib/api';
import { money } from '@/lib/format';
import { useColors } from '@/theme/ThemeProvider';
import { fonts, radius } from '@/theme/tokens';

type TripData = NonNullable<ReturnType<typeof useQuery<typeof api.trips.get>>>;
type Member = TripData['members'][number];

const EPS = 0.005;

export default function Balances() {
  const colors = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const tripId = id as Id<'trips'>;
  const data = useQuery(api.trips.get, { tripId });

  if (data === undefined) {
    return (
      <Screen>
        <BackButton />
        <AppText variant="body" tone="muted">
          Loading…
        </AppText>
      </Screen>
    );
  }

  const currency = data.trip.currency;
  const members = [...data.members].sort((a, b) => b.net - a.net);
  const receiving = members.filter((m) => m.net > EPS).reduce((a, m) => a + m.net, 0);
  const chippingIn = members.filter((m) => m.net < -EPS).reduce((a, m) => a + Math.abs(m.net), 0);
  const maxMag = Math.max(...members.map((m) => Math.abs(m.net)), 1);
  const transfers = members.filter((m) => Math.abs(m.net) > EPS).length;

  return (
    <Screen scroll={false}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <BackButton />
        <AppText variant="titleLg">Balances</AppText>
      </View>

      {/* summary chip */}
      <Card style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 14, paddingVertical: 13 }}>
        <Legend dot={colors.sage} label={`Receiving ${money(receiving, currency)}`} />
        <Legend dot={colors.terracotta} label={`Chipping in ${money(chippingIn, currency)}`} />
      </Card>

      {/* per-member bars */}
      <View style={{ gap: 22, marginTop: 20, flex: 1 }}>
        {members.map((m) => (
          <BalanceBar key={m.userId} member={m} currency={currency} maxMag={maxMag} />
        ))}
      </View>

      <Button
        title={`Settle up · ${transfers} transfer${transfers === 1 ? '' : 's'}`}
        onPress={() => router.push(`/trip/${id}/settle`)}
        disabled={transfers === 0}
        style={{ marginTop: 16 }}
      />
    </Screen>
  );
}

function Legend({ dot, label }: { dot: string; label: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: dot }} />
      <AppText variant="body" weight={500}>{label}</AppText>
    </View>
  );
}

function BalanceBar({ member, currency, maxMag }: { member: Member; currency: TripData['trip']['currency']; maxMag: number }) {
  const colors = useColors();
  const net = member.net;
  const positive = net > EPS;
  const negative = net < -EPS;
  const pct = Math.min(Math.abs(net) / maxMag, 1);
  const fillColor = positive ? colors.sage : negative ? colors.terracotta : colors.dim;
  const amountColor = positive ? colors.sage : negative ? colors.terracotta : colors.dim;
  const sign = positive ? '+' : negative ? '−' : '';

  return (
    <View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}>
          <Avatar initials={member.initials} color={member.avatarColor} imageUrl={member.imageUrl} size={38} treasurer={member.role === 'treasurer'} />
          <AppText variant="body" weight={600} style={{ fontSize: 17 }}>
            {member.displayName}
            {member.role === 'treasurer' ? ' 👑' : ''}
          </AppText>
        </View>
        <AppText style={{ fontFamily: fonts.display, fontSize: 21, letterSpacing: -0.3, color: amountColor }}>
          {sign}
          {money(Math.abs(net), currency)}
        </AppText>
      </View>

      {/* bar: positive fills from the right, negative from the left, zero shows a center tick */}
      <View style={{ height: 11, backgroundColor: colors.well, borderRadius: 999, overflow: 'hidden', flexDirection: 'row', justifyContent: positive ? 'flex-end' : 'flex-start' }}>
        {positive || negative ? (
          <View style={{ width: `${pct * 100}%`, height: '100%', backgroundColor: fillColor, borderRadius: 999 }} />
        ) : (
          <View style={{ position: 'absolute', left: '50%', top: 0, bottom: 0, width: 2, backgroundColor: colors.dim }} />
        )}
      </View>
    </View>
  );
}
