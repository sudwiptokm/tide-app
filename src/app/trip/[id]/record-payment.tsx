import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMutation } from 'convex/react';
import { ArrowRight, Wallet } from 'lucide-react-native';

import { api, type Id } from '@/lib/api';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { AppText } from '@/components/ui/Text';
import { money } from '@/lib/format';
import { useColors } from '@/theme/ThemeProvider';
import { fonts, radius, type as typeScale } from '@/theme/tokens';

const METHODS = ['Bank transfer', 'Cash', 'Other'];

export default function RecordPayment() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { id, transferId, dir, amount, name, initials, color, imageUrl } = useLocalSearchParams<{
    id: string;
    transferId: string;
    dir: string;
    amount: string;
    name: string;
    initials: string;
    color: string;
    imageUrl: string;
  }>();
  const [method, setMethod] = useState('Bank transfer');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const record = useMutation(api.settle.recordPayment);

  const isIn = dir === 'in';
  const amt = parseFloat(amount ?? '0');
  const personName = name ?? '';

  const submit = async () => {
    setBusy(true);
    try {
      const res = await record({ transferId: transferId as Id<'transfers'>, method });
      if (res?.settled) {
        router.replace(`/trip/${id}/settle-complete`);
      } else {
        router.back();
      }
    } finally {
      setBusy(false);
    }
  };

  const Person = ({ size }: { size: number }) => (
    <View style={{ alignItems: 'center', gap: 8 }}>
      <Avatar initials={initials ?? ''} color={color ?? '#999'} imageUrl={imageUrl || undefined} size={size} />
      <AppText variant="bodySm" weight={700}>
        {personName}
      </AppText>
    </View>
  );

  const Kitty = () => (
    <View style={{ alignItems: 'center', gap: 8 }}>
      <View
        style={{
          width: 60,
          height: 60,
          borderRadius: 30,
          backgroundColor: colors.sageBg,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Wallet size={26} color={colors.sage} />
      </View>
      <AppText variant="bodySm" weight={700}>
        the kitty
      </AppText>
    </View>
  );

  return (
    <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(20,24,38,0.45)' }}>
      <StatusBar style="light" />
      {/* Tappable scrim to dismiss */}
      <Pressable style={{ flex: 1 }} onPress={() => router.back()} />
      {/* Bottom sheet */}
      <View
        style={{
          backgroundColor: colors.card,
          borderTopLeftRadius: radius.sheet,
          borderTopRightRadius: radius.sheet,
          paddingHorizontal: 22,
          paddingTop: 14,
          paddingBottom: 20 + insets.bottom,
          gap: 0,
        }}
      >
        {/* Drag handle */}
        <View style={{ alignItems: 'center', marginBottom: 18 }}>
          <View style={{ width: 44, height: 5, borderRadius: 999, backgroundColor: colors.dim, opacity: 0.5 }} />
        </View>

        <AppText variant="titleLg" center style={{ marginBottom: 8 }}>
          Mark as paid?
        </AppText>
        <AppText variant="body" tone="muted" center style={{ marginBottom: 22 }}>
          Logging this transfer keeps the kitty honest.
        </AppText>

        {/* Transfer summary card */}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: colors.well,
            borderRadius: radius.card,
            paddingVertical: 22,
            paddingHorizontal: 24,
            marginBottom: 22,
          }}
        >
          {isIn ? <Person size={60} /> : <Kitty />}
          <View style={{ alignItems: 'center', gap: 10, flex: 1 }}>
            <ArrowRight size={22} color={colors.sage} />
            <AppText variant="money" style={{ fontSize: 28 }}>
              {money(amt, '£')}
            </AppText>
          </View>
          {isIn ? <Kitty /> : <Person size={60} />}
        </View>

        {/* Paid via */}
        <AppText variant="bodySm" tone="muted" weight={600} style={{ marginBottom: 10 }}>
          Paid via
        </AppText>
        <View style={{ flexDirection: 'row', gap: 10, marginBottom: 14 }}>
          {METHODS.map((m) => {
            const active = m === method;
            return (
              <Pressable
                key={m}
                onPress={() => setMethod(m)}
                style={{
                  flex: 1,
                  paddingVertical: 13,
                  borderRadius: radius.input,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: active ? colors.duskBg : colors.card,
                  borderWidth: 1,
                  borderColor: active ? colors.dusk : colors.cardBorder,
                }}
              >
                <AppText
                  weight={active ? 700 : 500}
                  style={{
                    fontFamily: active ? fonts.uiBold : fonts.uiMedium,
                    fontSize: typeScale.body,
                    color: active ? colors.dusk : colors.ink,
                  }}
                >
                  {m}
                </AppText>
              </Pressable>
            );
          })}
        </View>

        {/* Note */}
        <View
          style={{
            backgroundColor: colors.well,
            borderRadius: radius.input,
            paddingHorizontal: 16,
            marginBottom: 18,
          }}
        >
          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder="Add a note (optional)"
            placeholderTextColor={colors.dim}
            style={{
              fontFamily: fonts.ui,
              fontSize: typeScale.body,
              color: colors.ink,
              paddingVertical: 16,
            }}
          />
        </View>

        <Button title="Confirm payment" onPress={submit} loading={busy} />
        <Pressable onPress={() => router.back()} style={{ paddingVertical: 14, alignItems: 'center', marginTop: 4 }}>
          <AppText variant="body" tone="muted" weight={600}>
            Cancel
          </AppText>
        </Pressable>
      </View>
    </View>
  );
}
