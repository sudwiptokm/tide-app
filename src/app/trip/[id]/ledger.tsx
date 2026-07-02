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
  const perPerson = spent / Math.max(members.length, 1);

  // Convex doc shape is structurally compatible with Expense[]; cast bridges the generated→app-type gap.
  const rows = buildLedger(members, expenses as unknown as Expense[]);
  rows.sort((a, b) => b.member.net - a.member.net);
  const maxMag = Math.max(...rows.map((r) => Math.abs(r.member.net)), 1);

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

      {/* Summary card */}
      <Card style={{ flexDirection: 'row', marginBottom: 16, paddingVertical: 16 }}>
        <StatCell label="Total spent" value={money(spent, currency)} />
        <Divider />
        <StatCell label="Collected" value={money(collected, currency)} />
        <Divider />
        <StatCell label="Per person" value={money(perPerson, currency)} />
      </Card>

      {/* Per-member rows */}
      <View style={{ gap: 22 }}>
        {rows.map((row) => (
          <LedgerRowItem key={row.userId} row={row} currency={currency} maxMag={maxMag} />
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

function LedgerRowItem({
  row,
  currency,
  maxMag,
}: {
  row: LedgerRow<ConvexMember>;
  currency: NonNullable<ReturnType<typeof useQuery<typeof api.trips.get>>>['trip']['currency'];
  maxMag: number;
}) {
  const colors = useColors();
  const { member, contributed, share } = row;
  const displayNet = member.net;
  const positive = displayNet > EPS;
  const negative = displayNet < -EPS;
  const pct = Math.min(Math.abs(displayNet) / maxMag, 1);
  const amountColor = positive ? colors.sage : negative ? colors.terracotta : colors.dim;
  const fillColor = amountColor;

  const amountLabel = positive
    ? `+${money(Math.abs(displayNet), currency)}`
    : negative
    ? `−${money(Math.abs(displayNet), currency)}`
    : `${money(0, currency)} · even`;

  return (
    <View>
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 8,
        }}
      >
        {/* Left: avatar + name + sub-line */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11, flex: 1 }}>
          <Avatar
            initials={member.initials}
            color={member.avatarColor}
            imageUrl={member.imageUrl}
            size={38}
            treasurer={member.role === 'treasurer'}
          />
          <View style={{ flex: 1 }}>
            <AppText variant="body" weight={600} style={{ fontSize: 17 }}>
              {member.displayName}
              {member.role === 'treasurer' ? ' 👑' : ''}
            </AppText>
            <AppText variant="meta" tone="muted" style={{ marginTop: 2 }}>
              paid {money(contributed, currency)} · share {money(share, currency)}
            </AppText>
          </View>
        </View>

        {/* Right: big amount */}
        <AppText
          style={{
            fontFamily: fonts.display,
            fontSize: 21,
            letterSpacing: -0.3,
            color: amountColor,
          }}
        >
          {amountLabel}
        </AppText>
      </View>

      {/* Proportional bar */}
      <View
        style={{
          height: 11,
          backgroundColor: colors.well,
          borderRadius: 999,
          overflow: 'hidden',
          flexDirection: 'row',
          justifyContent: positive ? 'flex-end' : 'flex-start',
        }}
      >
        {positive || negative ? (
          <View
            style={{
              width: `${pct * 100}%`,
              height: '100%',
              backgroundColor: fillColor,
              borderRadius: 999,
            }}
          />
        ) : (
          <View
            style={{
              position: 'absolute',
              left: '50%',
              top: 0,
              bottom: 0,
              width: 2,
              backgroundColor: colors.dim,
            }}
          />
        )}
      </View>
    </View>
  );
}
