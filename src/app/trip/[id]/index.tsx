import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import Animated, { LinearTransition } from 'react-native-reanimated';
import { useQuery } from 'convex/react';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { ArrowUp, MoreHorizontal, Plus, Scale, Share as ShareIcon, Users } from 'lucide-react-native';

import { api, type Id } from '@/lib/api';
import type { Currency } from '@/data/types';
import { ExpenseRow } from '@/components/ExpenseRow';
import { TripNextStepCard } from '@/components/TripNextStepCard';
import { BackButton } from '@/components/ui/BackButton';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { KittyRing } from '@/components/ui/KittyRing';
import { MoneyChip } from '@/components/ui/MoneyChip';
import { Screen } from '@/components/ui/Screen';
import { AppText } from '@/components/ui/Text';
import { labelFor } from '@/lib/derive';
import { isKittyLow, nextTripStep, type TripStep } from '@/lib/tripSteps';
import { money } from '@/lib/format';
import { useColors } from '@/theme/ThemeProvider';
import { radius } from '@/theme/tokens';

export default function Dashboard() {
  const colors = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const tripId = id as Id<'trips'>;
  const data = useQuery(api.trips.get, { tripId });
  const expenses = useQuery(api.expenses.list, { tripId });
  // "Ask the group first" dismisses the top-up prompt back to the normal
  // dashboard for this session, even while the kitty is still low.
  const [askedGroup, setAskedGroup] = useState(false);
  // Next-step hints the user dismissed (or acted on) this session — invite in
  // particular never clears on its own until a friend actually joins.
  const [dismissedSteps, setDismissedSteps] = useState<TripStep[]>([]);

  if (!data) {
    return (
      <Screen gradient>
        <BackButton />
        <View style={{ marginTop: 60, alignItems: 'center' }}>
          <AppText variant="bodySm" tone="muted">
            Loading trip…
          </AppText>
        </View>
      </Screen>
    );
  }

  const { trip, members, collected, spent, remaining, myNet, currentUserId, status } = data;
  const isTreasurer =
    members.find((m) => m.userId === currentUserId)?.role === 'treasurer';
  const currency = trip.currency;
  const myLabel = labelFor(myNet);
  const low = isKittyLow(collected, remaining);
  const rawStep =
    expenses === undefined
      ? null
      : nextTripStep({
          status,
          memberCount: members.length,
          collected,
          expenseCount: expenses.length,
          remaining,
        });
  const nextStep = rawStep && dismissedSteps.includes(rawStep) ? null : rawStep;
  const nameOf = (uid: string) => members.find((m) => m.userId === uid)?.displayName;

  return (
    <Screen
      gradient
      header={
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
          <View style={{ width: 72, alignItems: 'flex-start' }}>
            <BackButton />
          </View>
          <AppText variant="label" weight={600} numberOfLines={1} style={{ flex: 1, textAlign: 'center', marginHorizontal: 8 }}>
            {trip.name}
          </AppText>
          <View style={{ width: 72, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end' }}>
            <Pressable
              onPress={() =>
                exportExpensesPdf({
                  tripName: trip.name,
                  currency,
                  expenses: expenses ?? [],
                  nameOf,
                })
              }
              hitSlop={12}
              style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center' }}
            >
              <ShareIcon size={20} color={colors.muted} />
            </Pressable>
            <Pressable
              onPress={() => router.push(status === 'closed' ? `/trip/${id}/dues` : `/trip/${id}/close`)}
              hitSlop={12}
              style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center' }}
            >
              <MoreHorizontal size={22} color={colors.muted} />
            </Pressable>
          </View>
        </View>
      }
    >
      <AppText variant="titleLg" center style={{ marginBottom: 4 }}>
        {trip.name}
      </AppText>
      <AppText variant="bodySm" tone="muted" center style={{ marginBottom: 18 }}>
        {members.length} {members.length === 1 ? 'member' : 'members'}
      </AppText>

      {status === 'closed' ? (
        <Pressable onPress={() => router.push(`/trip/${id}/dues`)}>
          <Card style={{ marginBottom: 14, backgroundColor: colors.sageBg, borderColor: 'transparent', paddingVertical: 14 }}>
            <AppText variant="bodySm" weight={700} style={{ color: colors.sage }}>
              Trip closed{trip.settled ? ' · settled ✓' : ' · tap to settle dues'}
            </AppText>
          </Card>
        </Pressable>
      ) : null}

      {nextStep ? (
        <TripNextStepCard
          step={nextStep}
          tripId={tripId}
          onDismiss={() => setDismissedSteps((prev) => [...prev, nextStep])}
        />
      ) : null}

      <Animated.View style={{ alignItems: 'center', marginBottom: 6 }} layout={LinearTransition.duration(220)}>
        {isTreasurer ? (
          <Pressable onPress={() => router.push(`/trip/${id}/edit-kitty`)} hitSlop={8}>
            <KittyRing spent={spent} total={collected} currency={currency} />
          </Pressable>
        ) : (
          <KittyRing spent={spent} total={collected} currency={currency} />
        )}
      </Animated.View>

      {!low ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginBottom: 18 }}>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.sage }} />
          <AppText variant="bodySm" tone="muted">
            Collected {money(collected, currency)}
          </AppText>
        </View>
      ) : null}

      {low && status !== 'closed' && !askedGroup ? (
        <View style={{ marginTop: 18 }}>
          <Card style={{ marginBottom: 18, backgroundColor: colors.terraBg, borderColor: 'transparent', flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 16 }}>
            <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: colors.terracotta, alignItems: 'center', justifyContent: 'center' }}>
              <Scale size={18} color={colors.onInk} />
            </View>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 3 }}>
                <AppText variant="body" weight={700} style={{ color: colors.terracotta, flexShrink: 1 }}>
                  The kitty is running low
                </AppText>
                <View style={{ backgroundColor: colors.card, borderRadius: radius.pill, paddingVertical: 5, paddingHorizontal: 11 }}>
                  <AppText variant="meta" weight={700} style={{ color: colors.terracotta }}>
                    Low kitty
                  </AppText>
                </View>
              </View>
              <AppText variant="meta" tone="muted">
                {money(remaining, currency)} left · about a day of spending at this pace
              </AppText>
            </View>
          </Card>

          <AppText variant="bodySm" tone="muted" weight={600} style={{ marginBottom: 12, paddingHorizontal: 2 }}>
            Top up — split evenly across {members.length}
          </AppText>
          <View style={{ flexDirection: 'row', gap: 10, marginBottom: 24 }}>
            {[
              { amount: '£300', sub: `${money(300 / members.length, currency)} each`, selected: false },
              { amount: '£600', sub: `${money(600 / members.length, currency)} each`, selected: true },
              { amount: 'Custom', sub: 'choose', selected: false },
            ].map((o) => (
              <Pressable
                key={o.amount}
                onPress={() => router.push(`/add/contribution?tripId=${id}`)}
                style={{
                  flex: 1,
                  paddingVertical: 16,
                  borderRadius: 16,
                  backgroundColor: colors.card,
                  borderWidth: 1.5,
                  borderColor: o.selected ? colors.sage : colors.cardBorder,
                  alignItems: 'center',
                  gap: 3,
                }}
              >
                <AppText variant="money" style={{ fontSize: 19, color: o.selected ? colors.sage : colors.ink }}>
                  {o.amount}
                </AppText>
                <AppText variant="meta" weight={o.selected ? 600 : 500} style={{ color: o.selected ? colors.sage : colors.muted }}>
                  {o.sub}
                </AppText>
              </Pressable>
            ))}
          </View>

          <Button title="Top up the kitty · £600" onPress={() => router.push(`/add/contribution?tripId=${id}`)} />
          <Pressable onPress={() => setAskedGroup(true)} hitSlop={12} style={{ marginTop: 14 }}>
            <AppText variant="bodySm" tone="muted" center weight={500}>
              Ask the group first
            </AppText>
          </Pressable>
        </View>
      ) : (
        <>
          <Card style={{ marginBottom: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 16, paddingHorizontal: 18 }}>
            <View style={{ flex: 1 }}>
              <AppText variant="meta" tone="muted" style={{ marginBottom: 2 }}>
                Your balance
              </AppText>
              <AppText
                variant="money"
                style={{
                  fontSize: 28,
                  letterSpacing: -0.5,
                  color:
                    myLabel === 'to chip in'
                      ? colors.terracotta
                      : myLabel === 'to receive'
                        ? colors.sage
                        : colors.ink,
                }}
              >
                {myLabel === 'all even' ? money(0, currency) : money(Math.abs(myNet), currency)}
              </AppText>
            </View>
            <MoneyChip
              kind={myLabel === 'to receive' ? 'receive' : myLabel === 'to chip in' ? 'chipIn' : 'even'}
              label={
                myLabel === 'all even'
                  ? 'all even'
                  : myLabel === 'to receive'
                    ? 'to receive back'
                    : 'to chip in'
              }
            />
          </Card>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 20 }}>
        {status !== 'closed' ? (
          <>
            <QuickAction label="Add expense" icon={<Plus size={20} color={colors.terracotta} />} bg={colors.terraBg} onPress={() => router.push(`/add/expense?tripId=${id}`)} />
            <QuickAction label="Contribute" icon={<ArrowUp size={20} color={colors.sage} />} bg={colors.sageBg} onPress={() => router.push(`/add/contribution?tripId=${id}`)} />
          </>
        ) : null}
        <QuickAction label="Members" icon={<Users size={20} color={colors.dusk} />} bg={colors.duskBg} onPress={() => router.push(`/trip/${id}/members`)} />
        <QuickAction label="Cash out" icon={<ArrowUp size={20} color={colors.gold} />} bg={colors.well} onPress={() => router.push(`/trip/${id}/cash-out`)} />
        {status === 'closed' ? (
          <QuickAction label="Final split" icon={<Scale size={20} color={colors.dusk} />} bg={colors.duskBg} onPress={() => router.push(`/trip/${id}/ledger`)} />
        ) : null}
      </View>

      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, paddingHorizontal: 4 }}>
        <AppText variant="label" tone="muted" weight={600}>
          RECENT
        </AppText>
        <Pressable onPress={() => router.push(`/trip/${id}/history`)}>
          <AppText variant="label" tone="dusk" weight={600}>
            See all
          </AppText>
        </Pressable>
      </View>

      <Card padded={false}>
        {(expenses ?? []).slice(0, 6).map((e, i) => (
          <ExpenseRow
            key={e._id}
            id={e._id}
            title={e.title}
            category={e.category}
            amount={e.amount}
            payerName={nameOf(e.paidBy)}
            splitNote={e.splitNote}
            currency={currency}
            first={i === 0}
          />
        ))}
        {expenses && expenses.length === 0 ? (
          <View style={{ padding: 18 }}>
            <AppText variant="bodySm" tone="muted" center>
              No expenses yet. Tap Add expense to log the first.
            </AppText>
          </View>
        ) : null}
          </Card>
        </>
      )}
    </Screen>
  );
}

// ── PDF export ───────────────────────────────────────────────────────────────

type ExportExpense = {
  _id: string;
  _creationTime: number;
  title: string;
  category: string;
  amount: number;
  paidBy: string;
};

function esc(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** dd MMM yyyy · HH:mm from an epoch-ms timestamp. */
function fmtDateTime(ms: number): { date: string; time: string } {
  const d = new Date(ms);
  const date = d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  const time = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false });
  return { date, time };
}

function buildExpensesHtml(
  tripName: string,
  currency: Currency,
  expenses: ExportExpense[],
  nameOf: (uid: string) => string | undefined,
): string {
  // Chronological (oldest → newest) reads like a statement.
  const rows = [...expenses].sort((a, b) => a._creationTime - b._creationTime);
  const total = rows.reduce((sum, e) => sum + e.amount, 0);
  const generated = fmtDateTime(Date.now());

  const body = rows.length
    ? rows
        .map((e) => {
          const { date, time } = fmtDateTime(e._creationTime);
          return `<tr>
            <td>${date}<br/><span class="muted">${time}</span></td>
            <td>${esc(e.title)}</td>
            <td>${esc(e.category)}</td>
            <td>${esc(nameOf(e.paidBy) ?? '—')}</td>
            <td class="amt">${esc(money(e.amount, currency))}</td>
          </tr>`;
        })
        .join('')
    : `<tr><td colspan="5" class="muted" style="text-align:center;padding:24px">No expenses recorded.</td></tr>`;

  return `<!DOCTYPE html><html><head><meta charset="utf-8"/>
    <meta name="viewport" content="width=device-width, initial-scale=1"/>
    <style>
      * { box-sizing: border-box; }
      body { font-family: -apple-system, Helvetica, Arial, sans-serif; color: #3B3E47; margin: 32px; }
      h1 { font-size: 24px; margin: 0 0 4px; }
      .sub { color: #74766F; font-size: 12px; margin: 0 0 24px; }
      table { width: 100%; border-collapse: collapse; font-size: 12px; }
      th { text-align: left; text-transform: uppercase; letter-spacing: 0.5px; font-size: 10px;
           color: #74766F; border-bottom: 1.5px solid #E0DACE; padding: 8px 10px; }
      td { padding: 10px; border-bottom: 1px solid #EFE7DA; vertical-align: top; }
      .amt { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
      .muted { color: #9A978F; }
      tfoot td { font-weight: 700; border-top: 2px solid #3B3E47; border-bottom: none; padding-top: 12px; }
    </style></head><body>
    <h1>${esc(tripName)} — Expenses</h1>
    <p class="sub">${rows.length} ${rows.length === 1 ? 'expense' : 'expenses'} · Generated ${generated.date} at ${generated.time}</p>
    <table>
      <thead><tr><th>Date &amp; time</th><th>Description</th><th>Category</th><th>Paid by</th><th class="amt">Amount</th></tr></thead>
      <tbody>${body}</tbody>
      <tfoot><tr><td colspan="4">Total spent</td><td class="amt">${esc(money(total, currency))}</td></tr></tfoot>
    </table>
  </body></html>`;
}

async function exportExpensesPdf(opts: {
  tripName: string;
  currency: Currency;
  expenses: ExportExpense[];
  nameOf: (uid: string) => string | undefined;
}): Promise<void> {
  try {
    const html = buildExpensesHtml(opts.tripName, opts.currency, opts.expenses, opts.nameOf);
    const { uri } = await Print.printToFileAsync({ html });
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri, {
        mimeType: 'application/pdf',
        UTI: 'com.adobe.pdf',
        dialogTitle: `${opts.tripName} — Expenses`,
      });
    }
  } catch {
    Alert.alert('Export failed', 'Could not generate the PDF. Please try again.');
  }
}

function QuickAction({ label, icon, bg, onPress }: { label: string; icon: React.ReactNode; bg: string; onPress: () => void }) {
  const colors = useColors();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        width: '47.5%',
        flexGrow: 1,
        backgroundColor: colors.card,
        borderRadius: radius.card,
        borderWidth: 1,
        borderColor: colors.cardBorder,
        padding: 16,
        gap: 12,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
        {icon}
      </View>
      <AppText variant="body" weight={600}>
        {label}
      </AppText>
    </Pressable>
  );
}
