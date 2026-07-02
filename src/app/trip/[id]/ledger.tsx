import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useQuery } from 'convex/react';

import { Avatar } from '@/components/ui/Avatar';
import { BackButton } from '@/components/ui/BackButton';
import { Card } from '@/components/ui/Card';
import { Screen } from '@/components/ui/Screen';
import { AppText } from '@/components/ui/Text';
import { api, type Id } from '@/lib/api';
import { buildLedger, type LedgerRow } from '@/lib/derive';
import { money } from '@/lib/format';
import { useColors } from '@/theme/ThemeProvider';
import { fonts, radius } from '@/theme/tokens';
import type { Expense } from '@/data/types';

const EPS = 0.005;

export default function Ledger() {
  const colors = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const tripId = id as Id<'trips'>;
  const data = useQuery(api.trips.get, { tripId });
  const expenses = useQuery(api.expenses.list, { tripId });

  if (data === undefined || expenses === undefined) {
    return (
      <Screen>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 }}>
          <BackButton />
          <AppText variant="titleLg">Final split</AppText>
        </View>
        <AppText variant="bodySm" tone="muted" style={{ marginTop: 24 }}>
          Loading…
        </AppText>
      </Screen>
    );
  }

  const { trip, members, spent, collected } = data;
  const currency = trip.currency;

  // Convex doc shape is structurally compatible with Expense[]; cast bridges the generated→app-type gap.
  const rows = buildLedger(members, expenses as unknown as Expense[]);
  // Sort by remaining balance (net): receivers first, owers last, even in the middle.
  rows.sort((a, b) => b.member.net - a.member.net);

  const settled = trip.settled;

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4, marginBottom: 8 }}>
        <BackButton />
        <AppText variant="titleLg">Final split</AppText>
      </View>

      {/* Status pill */}
      <View style={{ alignItems: 'center', marginBottom: 18 }}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 7,
            paddingVertical: 7,
            paddingHorizontal: 14,
            borderRadius: radius.pill,
            backgroundColor: settled ? colors.sageBg : colors.well,
          }}
        >
          <View
            style={{
              width: 8,
              height: 8,
              borderRadius: 4,
              backgroundColor: settled ? colors.sage : colors.muted,
            }}
          />
          <AppText
            variant="bodySm"
            weight={600}
            style={{ color: settled ? colors.sage : colors.muted }}
          >
            {settled ? 'Settled · everyone even' : 'Trip closed · settling up'}
          </AppText>
        </View>
      </View>

      {/* Summary card — trip-level totals only; per-person split lives in each row below. */}
      <Card style={{ flexDirection: 'row', marginBottom: 16, paddingVertical: 16 }}>
        <StatCell label="Total spent" value={money(spent, currency)} />
        <Divider />
        <StatCell label="Collected" value={money(collected, currency)} />
      </Card>

      {/* Per-member breakdown */}
      <View style={{ gap: 12 }}>
        {rows.map((row) => (
          <LedgerRowItem key={row.userId} row={row} currency={currency} />
        ))}
      </View>
    </Screen>
  );
}

function StatCell({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center' }}>
      <AppText variant="meta" tone="muted" style={{ marginBottom: 5 }}>
        {label}
      </AppText>
      <AppText variant="money" style={{ fontSize: 16 }}>
        {value}
      </AppText>
    </View>
  );
}

function Divider() {
  const colors = useColors();
  return (
    <View style={{ width: 1, height: '100%', backgroundColor: colors.hairline }} />
  );
}

type ConvexMember = NonNullable<ReturnType<typeof useQuery<typeof api.trips.get>>>['members'][number];
type Currency = NonNullable<ReturnType<typeof useQuery<typeof api.trips.get>>>['trip']['currency'];

/** One label/value line inside a member's breakdown block. */
function Line({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
      <AppText variant="bodySm" tone="muted">
        {label}
      </AppText>
      <AppText variant="money" style={{ fontSize: 15 }}>
        {value}
      </AppText>
    </View>
  );
}

function LedgerRowItem({
  row,
  currency,
}: {
  row: LedgerRow<ConvexMember>;
  currency: Currency;
}) {
  const colors = useColors();
  const { member, contributed, share } = row;
  const claimed = member.claimed;
  const due = member.net; // paid − share − claimed
  const positive = due > EPS;
  const negative = due < -EPS;
  const dueColor = positive ? colors.sage : negative ? colors.terracotta : colors.dim;

  const dueLabel = positive
    ? `+${money(Math.abs(due), currency)} · to receive`
    : negative
    ? `−${money(Math.abs(due), currency)} · to pay`
    : `${money(0, currency)} · even`;

  return (
    <Card style={{ gap: 10, paddingVertical: 16 }}>
      {/* Header: avatar + name */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}>
        <Avatar
          initials={member.initials}
          color={member.avatarColor}
          imageUrl={member.imageUrl}
          size={38}
          treasurer={member.role === 'treasurer'}
        />
        <AppText variant="body" weight={600} style={{ fontSize: 17, flex: 1 }}>
          {member.displayName}
          {member.role === 'treasurer' ? ' 👑' : ''}
        </AppText>
      </View>

      {/* Breakdown: paid − share − claimed = due */}
      <View style={{ gap: 7 }}>
        <Line label="Paid" value={money(contributed, currency)} />
        <Line label="Share" value={money(share, currency)} />
        <Line label="Claimed" value={money(claimed, currency)} />
      </View>

      <View style={{ height: 1, backgroundColor: colors.hairline }} />

      {/* Due */}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <AppText variant="body" weight={700}>
          Due
        </AppText>
        <AppText style={{ fontFamily: fonts.display, fontSize: 19, letterSpacing: -0.3, color: dueColor }}>
          {dueLabel}
        </AppText>
      </View>
    </Card>
  );
}
