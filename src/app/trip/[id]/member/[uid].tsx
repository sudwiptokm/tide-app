import { Pressable, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { MoreHorizontal } from 'lucide-react-native';
import { useQuery } from 'convex/react';

import { Avatar } from '@/components/ui/Avatar';
import { BackButton } from '@/components/ui/BackButton';
import { BarChart } from '@/components/ui/BarChart';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Screen } from '@/components/ui/Screen';
import { AppText } from '@/components/ui/Text';
import { api, type Id } from '@/lib/api';
import { labelFor } from '@/lib/derive';
import { money } from '@/lib/format';
import { useColors } from '@/theme/ThemeProvider';
import { fonts, radius } from '@/theme/tokens';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function MemberDetail() {
  const colors = useColors();
  const { id, uid } = useLocalSearchParams<{ id: string; uid: string }>();
  const tripId = id as Id<'trips'>;

  const data = useQuery(api.trips.get, { tripId });
  const expenses = useQuery(api.expenses.list, { tripId });

  if (data === undefined || expenses === undefined) {
    return (
      <Screen>
        <BackButton />
        <AppText tone="muted">Loading…</AppText>
      </Screen>
    );
  }

  const member = data.members.find((m) => m.userId === uid);
  if (!member) return null;

  const currency = data.trip.currency;
  const net = member.net;
  const label = labelFor(net);
  const labelTone = net > 0.005 ? colors.sage : net < -0.005 ? colors.terracotta : colors.dim;
  const contributed = member.contributed;
  const share =
    Math.round(
      expenses.reduce((sum, e) => sum + (e.shares.find((s) => s.userId === uid)?.amount ?? 0), 0) *
        100,
    ) / 100;
  const balanceSign = net > 0.005 ? '+' : net < -0.005 ? '−' : '';

  // Per-day share total (oldest → newest), for the running-balance chart.
  const ordered = expenses.slice().reverse();
  const chartData = DAYS.map((day, i) => ({
    label: day,
    amount: ordered[i]?.shares.find((s) => s.userId === uid)?.amount ?? 0,
  }));
  // Highlight the heaviest-spend day in terracotta (the over-budget bar in the design).
  const peakIndex = chartData.reduce(
    (best, d, i) => (d.amount > chartData[best].amount ? i : best),
    0,
  );

  // Their expenses: each expense they have a share in, labelled "place · N share(s)".
  const theirExpenses = ordered
    .map((e) => ({ e, sh: e.shares.find((s) => s.userId === uid) }))
    .filter((x) => x.sh)
    .map(({ e, sh }) => {
      const place = e.title.split(' · ')[0];
      const baseUnit = e.shares.length > 0 ? e.amount / e.shares.length : e.amount;
      const units = baseUnit > 0 ? Math.max(1, Math.round(sh!.amount / baseUnit)) : 1;
      const label = `${place} · ${units === 1 ? 'share' : `${units} shares`}`;
      return { e, sh, label };
    });

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <BackButton />
        <MoreHorizontal size={22} color={colors.muted} />
      </View>

      <View style={{ alignItems: 'center', marginTop: 8, marginBottom: 18, gap: 8 }}>
        <Avatar
          initials={member.initials}
          color={member.avatarColor}
          imageUrl={member.imageUrl}
          size={72}
          treasurer={member.role === 'treasurer'}
        />
        <AppText variant="title" style={{ marginTop: 4 }}>
          {member.displayName}
        </AppText>
        <AppText variant="bodySm" tone="muted">
          {member.role === 'treasurer' ? 'Treasurer' : 'Member'} · joined 12 May
        </AppText>
      </View>

      <View style={{ flexDirection: 'row', gap: 10, marginBottom: 16 }}>
        <Stat label="Contributed" value={money(contributed, currency)} />
        <Stat label="Their share" value={money(share, currency)} />
        <Stat
          label="Balance"
          value={`${balanceSign}${money(Math.abs(net), currency)}`}
          tint={net > 0.005 ? colors.sageBg : net < -0.005 ? colors.terraBg : undefined}
          valueColor={labelTone}
        />
      </View>

      <Card style={{ marginBottom: 18 }}>
        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 14,
          }}
        >
          <AppText variant="label" tone="muted" weight={600} style={{ letterSpacing: 0.5 }}>
            RUNNING BALANCE
          </AppText>
          <AppText variant="bodySm" weight={600} style={{ color: labelTone }}>
            {label}
          </AppText>
        </View>
        <BarChart color={colors.sage} highlightIndex={peakIndex} data={chartData} height={120} />
      </Card>

      <AppText
        variant="label"
        tone="muted"
        weight={600}
        style={{ letterSpacing: 0.5, marginBottom: 8 }}
      >
        THEIR EXPENSES
      </AppText>
      <View style={{ gap: 10, marginBottom: 20 }}>
        {theirExpenses.map(({ e, sh, label }) => (
          <View
            key={e._id}
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <AppText variant="body" style={{ flex: 1 }}>
              {label}
            </AppText>
            <AppText style={{ fontFamily: fonts.display, fontSize: 15, letterSpacing: -0.2, color: colors.ink }}>
              {money(sh!.amount, currency)}
            </AppText>
          </View>
        ))}
        {theirExpenses.length === 0 ? (
          <AppText variant="bodySm" tone="muted">
            No expenses yet.
          </AppText>
        ) : null}
      </View>

      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Button title="Make treasurer" variant="secondary" onPress={() => {}} />
        </View>
        <Pressable
          onPress={() => {}}
          style={({ pressed }) => ({
            flex: 1,
            borderRadius: radius.pill,
            borderWidth: 1,
            borderColor: colors.terracotta,
            minHeight: 52,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: pressed ? 0.88 : 1,
          })}
        >
          <AppText variant="body" weight={600} style={{ color: colors.terracotta }}>
            Remove
          </AppText>
        </Pressable>
      </View>
    </Screen>
  );
}

function Stat({
  label,
  value,
  tint,
  valueColor,
}: {
  label: string;
  value: string;
  tint?: string;
  valueColor?: string;
}) {
  const colors = useColors();
  return (
    <Card style={{ flex: 1, alignItems: 'center', paddingVertical: 14, backgroundColor: tint ?? colors.card }}>
      <AppText variant="meta" tone="muted" style={{ marginBottom: 4 }}>
        {label}
      </AppText>
      <AppText style={{ fontFamily: fonts.display, fontSize: 18, letterSpacing: -0.3, color: valueColor ?? colors.ink }}>
        {value}
      </AppText>
    </Card>
  );
}
