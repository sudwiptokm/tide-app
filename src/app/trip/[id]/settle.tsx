import { Pressable, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useMutation, useQuery } from 'convex/react';
import { ArrowRight, Check, ChevronLeft } from 'lucide-react-native';

import { api, type Id } from '@/lib/api';
import { Avatar } from '@/components/ui/Avatar';
import { BackButton } from '@/components/ui/BackButton';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Screen } from '@/components/ui/Screen';
import { AppText } from '@/components/ui/Text';
import { money } from '@/lib/format';
import { useColors } from '@/theme/ThemeProvider';
import { radius } from '@/theme/tokens';

const QUICK_ACTIONS = ['Open in Monzo', 'PayPal', 'Copy'];

export default function Settle() {
  const colors = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const tripId = id as Id<'trips'>;
  const data = useQuery(api.trips.get, { tripId });
  const plan = useQuery(api.settle.plan, { tripId });
  const transfers = useQuery(api.settle.list, { tripId });
  const start = useMutation(api.settle.start);

  if (!data || plan === undefined || transfers === undefined) {
    return (
      <Screen>
        <BackButton />
        <AppText variant="bodySm" tone="muted" style={{ marginTop: 40 }} center>
          Working out the gentlest plan…
        </AppText>
      </Screen>
    );
  }

  const currency = data.trip.currency;
  const nameOf = (uid: string) => data.members.find((m) => m.userId === uid);
  const started = transfers.length > 0;
  const allPaid = started && transfers.every((t) => t.status === 'paid');

  // Rows to render: real transfers once started, else the computed plan.
  const rows = started
    ? transfers.map((t) => {
        const isIn = t.direction === 'in';
        const person = nameOf((isIn ? t.from : t.to) as string);
        return {
          key: t._id as string,
          isIn,
          person,
          amount: t.amount,
          paid: t.status === 'paid',
          transferId: t._id as string,
          direction: t.direction,
        };
      })
    : plan.map((t, i) => ({
        key: `plan-${i}`,
        isIn: t.direction === 'in',
        person: t.person,
        amount: t.amount,
        paid: false,
        transferId: undefined as string | undefined,
        direction: t.direction,
      }));

  const total = rows.length;
  const paidCount = rows.filter((r) => r.paid).length;
  const pct = total === 0 ? 0 : Math.round((paidCount / total) * 100);

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4, marginBottom: 6 }}>
        <BackButton />
        <AppText variant="title">Settle up</AppText>
      </View>
      <AppText variant="body" tone="muted" style={{ marginBottom: 18, maxWidth: 340, lineHeight: 24 }}>
        {allPaid
          ? 'Every transfer is settled — everyone is even.'
          : `Tide found the gentlest way — just ${total} transfer${total === 1 ? '' : 's'} to make everyone even.`}
      </AppText>

      {/* Progress card */}
      {total > 0 ? (
        <Card style={{ marginBottom: 18 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <AppText variant="bodySm" tone="muted">
              {paidCount} of {total} settled
            </AppText>
            <AppText variant="bodySm" weight={700} style={{ color: colors.sage }}>
              {pct}%
            </AppText>
          </View>
          <View style={{ height: 8, borderRadius: radius.pill, backgroundColor: colors.well, overflow: 'hidden' }}>
            <View
              style={{
                height: '100%',
                width: `${Math.max(pct, paidCount > 0 ? 6 : 0)}%`,
                borderRadius: radius.pill,
                backgroundColor: colors.sage,
              }}
            />
          </View>
        </Card>
      ) : null}

      {/* Transfer rows — each is its own card */}
      {total === 0 ? (
        <Card style={{ backgroundColor: colors.sageBg, borderColor: 'transparent', marginBottom: 18 }}>
          <AppText variant="bodySm" style={{ color: colors.sage }}>
            Everyone's already even. Nothing to settle.
          </AppText>
        </Card>
      ) : (
        <View style={{ gap: 12, marginBottom: 18 }}>
          {rows.map((r) => (
            <TransferRow
              key={r.key}
              isIn={r.isIn}
              name={r.person?.displayName ?? '—'}
              initials={r.person?.initials ?? '?'}
              color={r.person?.avatarColor ?? '#999'}
              imageUrl={r.person?.imageUrl}
              amount={r.amount}
              currency={currency}
              paid={r.paid}
              colors={colors}
              onMarkPaid={
                r.transferId
                  ? () =>
                      router.push(
                        `/trip/${id}/record-payment?transferId=${r.transferId}&dir=${r.direction}&amount=${r.amount}&name=${encodeURIComponent(r.person?.displayName ?? '')}&initials=${r.person?.initials ?? ''}&color=${encodeURIComponent(r.person?.avatarColor ?? '#999')}&imageUrl=${encodeURIComponent(r.person?.imageUrl ?? '')}`,
                      )
                  : undefined
              }
            />
          ))}
        </View>
      )}

      {/* Soft pay-link chips */}
      {started && !allPaid ? (
        <View style={{ flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 8 }}>
          {QUICK_ACTIONS.map((a) => (
            <View
              key={a}
              style={{
                paddingVertical: 9,
                paddingHorizontal: 16,
                borderRadius: radius.pill,
                backgroundColor: colors.duskBg,
              }}
            >
              <AppText variant="bodySm" weight={600} style={{ color: colors.dusk }}>
                {a}
              </AppText>
            </View>
          ))}
        </View>
      ) : null}

      <View style={{ flex: 1, minHeight: 24 }} />

      {allPaid ? (
        <Button title="See trip recap" onPress={() => router.replace(`/trip/${id}/recap`)} />
      ) : !started ? (
        <Button
          title={`Settle up · ${total} transfer${total === 1 ? '' : 's'}`}
          disabled={total === 0}
          onPress={async () => {
            await start({ tripId });
          }}
        />
      ) : (
        <Button
          title="Mark all as settled"
          onPress={() => {
            const next = rows.find((r) => !r.paid && r.transferId);
            if (next?.transferId) {
              router.push(
                `/trip/${id}/record-payment?transferId=${next.transferId}&dir=${next.direction}&amount=${next.amount}&name=${encodeURIComponent(next.person?.displayName ?? '')}&initials=${next.person?.initials ?? ''}&color=${encodeURIComponent(next.person?.avatarColor ?? '#999')}&imageUrl=${encodeURIComponent(next.person?.imageUrl ?? '')}`,
              );
            }
          }}
        />
      )}
    </Screen>
  );
}

function TransferRow({ isIn, name, initials, color, imageUrl, amount, currency, paid, colors, onMarkPaid }: any) {
  return (
    <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 18 }}>
      {isIn ? (
        <>
          <Avatar initials={initials} color={color} imageUrl={imageUrl} size={32} />
          <AppText variant="body" weight={700}>
            {name}
          </AppText>
          <ArrowRight size={16} color={colors.dim} />
          <AppText variant="body" weight={700}>
            the kitty
          </AppText>
        </>
      ) : (
        <>
          <AppText variant="body" weight={700}>
            Kitty
          </AppText>
          <ArrowRight size={16} color={colors.dim} />
          <AppText variant="body" weight={700}>
            {name}
          </AppText>
        </>
      )}
      <View style={{ flex: 1 }} />
      <AppText variant="money" weight={600} style={{ fontSize: 18 }}>
        {money(amount, currency)}
      </AppText>
      {paid ? (
        <View
          style={{
            width: 30,
            height: 30,
            borderRadius: 15,
            backgroundColor: colors.sage,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Check size={16} color={colors.onSage} strokeWidth={3} />
        </View>
      ) : (
        <Pressable
          onPress={onMarkPaid}
          disabled={!onMarkPaid}
          style={({ pressed }) => ({
            paddingVertical: 8,
            paddingHorizontal: 14,
            borderRadius: radius.pill,
            borderWidth: 1,
            borderColor: colors.cardBorder,
            opacity: pressed ? 0.7 : 1,
          })}
        >
          <AppText variant="bodySm" weight={600}>
            Mark paid
          </AppText>
        </Pressable>
      )}
    </Card>
  );
}
