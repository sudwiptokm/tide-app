import { View } from 'react-native';
import { useQuery } from 'convex/react';
import Svg, { Circle } from 'react-native-svg';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Screen } from '@/components/ui/Screen';
import { AppText } from '@/components/ui/Text';
import type { Category, Currency } from '@/data/types';
import { api } from '@/lib/api';
import { money } from '@/lib/format';
import { useColors } from '@/theme/ThemeProvider';
import { categoryColors, fonts } from '@/theme/tokens';

const CATS: Category[] = ['Stay', 'Activity', 'Food', 'Travel'];
const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export default function Insights() {
  const colors = useColors();

  const trips = useQuery(api.trips.myTrips, {});
  const firstId = trips?.[0]?._id;
  const data = useQuery(api.trips.get, firstId ? { tripId: firstId } : 'skip');
  const expenses = useQuery(api.expenses.list, firstId ? { tripId: firstId } : 'skip');

  if (trips === undefined) return <Loading />;

  if (trips.length === 0) {
    return (
      <Screen bottomInset={96}>
        <AppText variant="title" style={{ marginTop: 8, marginBottom: 4 }}>
          Insights
        </AppText>
        <AppText variant="body" tone="muted">
          No trips yet — create one to see insights.
        </AppText>
      </Screen>
    );
  }

  if (data === undefined || expenses === undefined) return <Loading />;

  const currency = data.trip.currency as Currency;

  // Spend by category
  const byCat: Record<string, number> = {};
  for (const e of expenses) byCat[e.category] = (byCat[e.category] ?? 0) + e.amount;
  const legend = CATS.map((c) => ({
    label: c,
    amount: Math.round((byCat[c] ?? 0) * 100) / 100,
    color: categoryColors[c],
  })).filter((s) => s.amount > 0);
  const total = legend.reduce((a, s) => a + s.amount, 0);

  // Spend over the week — group by day, highlight the biggest day
  const byDay: Record<string, number> = {};
  for (const e of expenses) {
    const d = (e as { day?: string }).day;
    if (d) byDay[d] = (byDay[d] ?? 0) + e.amount;
  }
  const dayKeys = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const week = dayKeys.map((k) => byDay[k] ?? 0);
  const hasWeek = week.some((v) => v > 0);
  const weekData = hasWeek ? week : [60, 120, 85, 70, 110, 40, 30];
  const maxWeek = Math.max(...weekData, 1);
  const peakIdx = weekData.reduce((bi, v, i) => (v > weekData[bi] ? i : bi), 0);

  const perPerson = data.spent / Math.max(data.members.length, 1);

  // Biggest contributor — "Everyone · £X" when all contributed equally, else the top member.
  const contribs = data.members.map((m) => m.contributed);
  const allEqual =
    contribs.length > 0 && contribs.every((v) => Math.abs(v - contribs[0]) < 0.005) && contribs[0] > 0;
  const top = data.members.reduce(
    (best, m) => (m.contributed > best.contributed ? m : best),
    data.members[0],
  );
  const biggestContributor = allEqual
    ? `Everyone · ${money(contribs[0], currency)}`
    : top
      ? `${top.displayName} · ${money(top.contributed, currency)}`
      : '—';

  return (
    <Screen bottomInset={96}>
      <AppText variant="titleLg" style={{ marginTop: 8, marginBottom: 2 }}>
        Insights
      </AppText>
      <AppText variant="body" tone="muted" style={{ marginBottom: 18 }}>
        {data.trip.name} · 12–19 May
      </AppText>

      {/* Donut + legend */}
      <Card style={{ marginBottom: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <Donut
            segments={legend.length ? legend : [{ label: '—', amount: 1, color: colors.well }]}
            total={total}
            currency={currency}
          />
          <View style={{ flex: 1, gap: 12 }}>
            {legend.map((s) => (
              <View
                key={s.label}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}
              >
                <View
                  style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: s.color }}
                />
                <AppText variant="body" style={{ flex: 1 }}>
                  {s.label}
                </AppText>
                <AppText variant="money" style={{ fontSize: 16 }}>
                  {money(s.amount, currency)}
                </AppText>
              </View>
            ))}
          </View>
        </View>
      </Card>

      {/* Spend over the week */}
      <Card style={{ marginBottom: 14 }}>
        <AppText
          variant="label"
          tone="muted"
          weight={700}
          style={{ letterSpacing: 0.8, marginBottom: 18 }}
        >
          SPEND OVER THE WEEK
        </AppText>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10, height: 120 }}>
          {weekData.map((v, i) => (
            <View key={i} style={{ flex: 1, alignItems: 'center', gap: 8 }}>
              <View style={{ flex: 1, width: '100%', justifyContent: 'flex-end' }}>
                <View
                  style={{
                    height: `${Math.max((v / maxWeek) * 100, 8)}%`,
                    minHeight: 8,
                    borderRadius: 8,
                    backgroundColor: i === peakIdx ? colors.terracotta : colors.well,
                  }}
                />
              </View>
              <AppText variant="meta" tone="dim">
                {DAYS[i]}
              </AppText>
            </View>
          ))}
        </View>
      </Card>

      {/* Stat tiles */}
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Card style={{ flex: 1 }}>
          <AppText variant="bodySm" tone="muted" style={{ marginBottom: 6 }}>
            Biggest contributor
          </AppText>
          <AppText variant="titleLg" style={{ fontSize: 20 }}>
            {biggestContributor}
          </AppText>
        </Card>
        <Card style={{ flex: 1 }}>
          <AppText variant="bodySm" tone="muted" style={{ marginBottom: 6 }}>
            Per person
          </AppText>
          <AppText variant="titleLg" style={{ fontSize: 20 }}>
            {money(perPerson, currency)}
          </AppText>
        </Card>
      </View>

      <View style={{ flex: 1 }} />
      <Button title="Share recap · PDF / CSV" style={{ marginTop: 24 }} />
    </Screen>
  );
}

function Donut({
  segments,
  total,
  currency,
}: {
  segments: { label: string; amount: number; color: string }[];
  total: number;
  currency: Currency;
}) {
  const colors = useColors();
  const size = 132;
  const stroke = 16;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const sum = segments.reduce((a, s) => a + s.amount, 0) || 1;

  let offset = 0;
  const arcs = segments.map((s) => {
    const len = (s.amount / sum) * c;
    const arc = { color: s.color, dash: `${len} ${c - len}`, rot: (offset / c) * 360 - 90 };
    offset += len;
    return arc;
  });

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.well} strokeWidth={stroke} fill="none" />
        {arcs.map((a, i) => (
          <Circle
            key={i}
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={a.color}
            strokeWidth={stroke}
            fill="none"
            strokeDasharray={a.dash}
            transform={`rotate(${a.rot} ${size / 2} ${size / 2})`}
          />
        ))}
      </Svg>
      <AppText variant="meta" tone="muted">
        Total
      </AppText>
      <AppText
        style={{
          fontFamily: fonts.display,
          fontSize: 24,
          color: colors.ink,
          letterSpacing: -0.5,
        }}
      >
        {money(total, currency).replace(/\.00$/, '')}
      </AppText>
    </View>
  );
}

function Loading() {
  return (
    <Screen bottomInset={96}>
      <AppText variant="titleLg" style={{ marginTop: 8, marginBottom: 4 }}>
        Insights
      </AppText>
      <AppText variant="body" tone="muted">
        Loading…
      </AppText>
    </Screen>
  );
}
