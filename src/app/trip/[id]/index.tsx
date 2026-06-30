import { Pressable, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery } from 'convex/react';
import { ArrowUp, MoreHorizontal, Plus, Scale, Users } from 'lucide-react-native';

import { api, type Id } from '@/lib/api';
import { ExpenseRow } from '@/components/ExpenseRow';
import { BackButton } from '@/components/ui/BackButton';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { KittyRing } from '@/components/ui/KittyRing';
import { MoneyChip } from '@/components/ui/MoneyChip';
import { Screen } from '@/components/ui/Screen';
import { AppText } from '@/components/ui/Text';
import { labelFor } from '@/lib/derive';
import { money } from '@/lib/format';
import { useColors } from '@/theme/ThemeProvider';
import { radius } from '@/theme/tokens';

export default function Dashboard() {
  const colors = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const tripId = id as Id<'trips'>;
  const data = useQuery(api.trips.get, { tripId });
  const expenses = useQuery(api.expenses.list, { tripId });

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

  const { trip, members, collected, spent, remaining, myNet, currentUserId } = data;
  const isTreasurer =
    members.find((m) => m.userId === currentUserId)?.role === 'treasurer';
  const currency = trip.currency;
  const myLabel = labelFor(myNet);
  const low = collected > 0 && remaining / collected < 0.2;
  const nameOf = (uid: string) => members.find((m) => m.userId === uid)?.displayName;

  return (
    <Screen gradient>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
        <BackButton />
        <AppText variant="label" weight={600} numberOfLines={1} style={{ flex: 1, textAlign: 'center', marginHorizontal: 8 }}>
          {trip.name}
        </AppText>
        <Pressable
          onPress={() => router.push(`/trip/${id}/receipts`)}
          hitSlop={12}
          style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center' }}
        >
          <MoreHorizontal size={22} color={colors.muted} />
        </Pressable>
      </View>

      <AppText variant="titleLg" center style={{ marginBottom: 4 }}>
        {trip.name}
      </AppText>
      <AppText variant="bodySm" tone="muted" center style={{ marginBottom: 18 }}>
        12–19 May · {members.length} {members.length === 1 ? 'friend' : 'friends'}
      </AppText>

      <View style={{ alignItems: 'center', marginBottom: 6 }}>
        {isTreasurer ? (
          <Pressable onPress={() => router.push(`/trip/${id}/edit-kitty`)} hitSlop={8}>
            <KittyRing spent={spent} total={collected} currency={currency} />
          </Pressable>
        ) : (
          <KittyRing spent={spent} total={collected} currency={currency} />
        )}
      </View>

      {!low ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginBottom: 18 }}>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.sage }} />
          <AppText variant="bodySm" tone="muted">
            Collected {money(collected, currency)}
          </AppText>
        </View>
      ) : null}

      {low ? (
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
          <AppText variant="bodySm" tone="muted" center weight={500} style={{ marginTop: 14 }}>
            Ask the group first
          </AppText>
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
        <QuickAction label="Add expense" icon={<Plus size={20} color={colors.terracotta} />} bg={colors.terraBg} onPress={() => router.push(`/add/expense?tripId=${id}`)} />
        <QuickAction label="Contribute" icon={<ArrowUp size={20} color={colors.sage} />} bg={colors.sageBg} onPress={() => router.push(`/add/contribution?tripId=${id}`)} />
        <QuickAction label="Members" icon={<Users size={20} color={colors.dusk} />} bg={colors.duskBg} onPress={() => router.push(`/trip/${id}/members`)} />
        <QuickAction label="Settle up" icon={<Scale size={20} color={colors.gold} />} bg={colors.well} onPress={() => router.push(`/trip/${id}/settle`)} />
      </View>

      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, paddingHorizontal: 4 }}>
        <AppText variant="label" tone="muted" weight={600}>
          RECENT
        </AppText>
        <Pressable onPress={() => router.push(`/trip/${id}/balances`)}>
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
