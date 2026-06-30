import { useEffect, useMemo, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useMutation, useQuery } from 'convex/react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bus, Camera, Delete, Leaf, Mountain, Tent } from 'lucide-react-native';

import { Avatar } from '@/components/ui/Avatar';
import { Card } from '@/components/ui/Card';
import { Screen } from '@/components/ui/Screen';
import { AppText } from '@/components/ui/Text';
import { api, type Id } from '@/lib/api';
import type { Category } from '@/data/types';
import { money } from '@/lib/format';
import { round2 } from '@/lib/settle';
import { useColors } from '@/theme/ThemeProvider';
import { categoryColors, fonts, radius } from '@/theme/tokens';

const CATEGORIES: Category[] = ['Stay', 'Food', 'Travel', 'Activity'];
const CATEGORY_ICON: Record<Category, typeof Leaf> = {
  Stay: Tent,
  Food: Leaf,
  Travel: Bus,
  Activity: Mountain,
};

// The split modes shown in the design. Only "Equal" and "Custom" drive the
// split logic; Shares / Exact / % share the manual-entry behaviour of Custom.
type SplitMode = 'equal' | 'custom' | 'shares' | 'exact' | 'pct';
const SPLIT_MODES: { label: string; value: SplitMode }[] = [
  { label: 'Equal', value: 'equal' },
  { label: 'Custom', value: 'custom' },
  { label: 'Shares', value: 'shares' },
  { label: 'Exact', value: 'exact' },
  { label: '%', value: 'pct' },
];

export default function AddExpense() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { tripId: tripIdParam } = useLocalSearchParams<{ tripId: string }>();
  const tripId = tripIdParam as Id<'trips'>;
  const data = useQuery(api.trips.get, { tripId });
  const addExpense = useMutation(api.expenses.add);

  const [title, setTitle] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [category, setCategory] = useState<Category>('Travel');
  const [paidBy, setPaidBy] = useState<Id<'users'> | undefined>();
  const [included, setIncluded] = useState<Id<'users'>[]>([]);
  const [mode, setMode] = useState<SplitMode>('equal');
  const [custom, setCustom] = useState<Record<string, string>>({});

  // Seed paidBy / included once trip data has loaded.
  useEffect(() => {
    if (!data) return;
    setPaidBy((prev) => prev ?? data.members[0]?.userId);
    setIncluded((prev) => (prev.length ? prev : data.members.map((m) => m.userId)));
  }, [data]);

  const isEqual = mode === 'equal';
  const amount = round2(parseFloat(amountStr) || 0);

  const toggle = (id: Id<'users'>) =>
    setIncluded((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const shares = useMemo(() => {
    if (isEqual) {
      const per = included.length ? round2(amount / included.length) : 0;
      return included.map((userId) => ({ userId, amount: per }));
    }
    return included.map((userId) => ({ userId, amount: round2(parseFloat(custom[userId]) || 0) }));
  }, [isEqual, included, amount, custom]);

  const assigned = round2(shares.reduce((a, s) => a + s.amount, 0));
  const remaining = round2(amount - assigned);
  const balanced = isEqual || Math.abs(remaining) < 0.01;
  const valid = amount > 0 && included.length > 0 && balanced;

  // ---- keypad (Equal mode only — Custom uses per-row inputs) ----
  const onKey = (k: string) => {
    setAmountStr((prev) => {
      if (k === 'del') return prev.slice(0, -1);
      if (k === '.') return prev.includes('.') ? prev : prev === '' ? '0.' : prev + '.';
      // limit to 2 decimal places
      if (prev.includes('.') && prev.split('.')[1]?.length >= 2) return prev;
      return prev + k;
    });
  };

  if (data === undefined) {
    return (
      <Screen scroll={false}>
        <TopBar onCancel={() => router.back()} valid={false} onSave={() => {}} />
        <AppText tone="muted" center style={{ marginTop: 40 }}>
          Loading…
        </AppText>
      </Screen>
    );
  }

  const members = data.members;
  const currency = data.trip.currency;
  const catColor = categoryColors[category];
  const CatIcon = CATEGORY_ICON[category];

  const submit = async () => {
    if (!paidBy || !valid) return;
    await addExpense({
      tripId,
      title: title.trim() || `${category} expense`,
      amount,
      category,
      paidBy,
      splitType: isEqual ? 'equal' : 'custom',
      shares,
      splitNote: isEqual ? `Split equally · ${included.length}` : 'Custom split',
    });
    router.back();
  };

  // Money figure: integer part in ink, decimals muted (matches the design).
  const display = amountStr === '' ? '0.00' : amountStr;
  const [intPart, fracRaw] = display.split('.');
  const frac = fracRaw !== undefined ? fracRaw : null;

  return (
    <Screen scroll={false} padded={false}>
      <View style={{ flex: 1, paddingHorizontal: 20 }}>
        <TopBar onCancel={() => router.back()} valid={valid} onSave={submit} />

        {/* expense title (small, muted, editable) */}
        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder="What was it?"
          placeholderTextColor={colors.dim}
          style={{
            fontFamily: fonts.uiMedium,
            fontSize: 16,
            color: colors.muted,
            textAlign: 'center',
            marginTop: 10,
          }}
        />

        {/* big money figure */}
        <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-start', marginTop: 4 }}>
          <AppText style={{ fontFamily: fonts.display, fontSize: 56, color: colors.ink, letterSpacing: -1, marginTop: 4 }}>
            {currency}
          </AppText>
          <AppText style={{ fontFamily: fonts.display, fontSize: 64, color: colors.ink, letterSpacing: -1 }}>
            {intPart || '0'}
          </AppText>
          {frac !== null ? (
            <AppText style={{ fontFamily: fonts.display, fontSize: 64, color: colors.dim, letterSpacing: -1 }}>
              .{frac.padEnd(2, '0').slice(0, 2)}
            </AppText>
          ) : (
            <AppText style={{ fontFamily: fonts.display, fontSize: 64, color: colors.dim, letterSpacing: -1 }}>
              .00
            </AppText>
          )}
        </View>

        {/* category · date · receipt pill row */}
        <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-start', gap: 10, marginTop: 14 }}>
          {/* category picker — single pill cycling category color/icon */}
          <View style={{ alignItems: 'center', gap: 5 }}>
            <Pressable
              onPress={() => setCategory((c) => CATEGORIES[(CATEGORIES.indexOf(c) + 1) % CATEGORIES.length])}
              style={{ width: 76, height: 44, borderRadius: radius.pill, backgroundColor: catColor + '1F', alignItems: 'center', justifyContent: 'center' }}
            >
              <CatIcon size={20} color={catColor} />
            </Pressable>
            <AppText variant="meta" weight={600} style={{ color: catColor }}>
              {category}
            </AppText>
          </View>

          <Pill label="Today" />
          {isEqual ? (
            <View style={{ alignItems: 'center', gap: 5 }}>
              <Pressable style={{ paddingHorizontal: 18, height: 44, borderRadius: radius.pill, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.cardBorder, alignItems: 'center', justifyContent: 'center' }}>
                <Camera size={20} color={colors.muted} />
              </Pressable>
              <AppText variant="meta" weight={600} tone="muted">
                Receipt
              </AppText>
            </View>
          ) : null}
        </View>

        {/* split card */}
        <Card style={{ marginTop: 18, padding: 12, gap: 14 }}>
          <SplitTabs value={mode} onChange={setMode} />

          {isEqual ? (
            <>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                {members.map((m) => {
                  const inc = included.includes(m.userId);
                  return (
                    <Pressable
                      key={m.userId}
                      onPress={() => toggle(m.userId)}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 8,
                        paddingVertical: 9,
                        paddingHorizontal: 14,
                        borderRadius: radius.pill,
                        backgroundColor: inc ? colors.sageBg : colors.well,
                      }}
                    >
                      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: inc ? colors.sage : colors.dim }} />
                      <AppText variant="bodySm" weight={600} style={{ color: inc ? colors.sage : colors.dim }}>
                        {m.displayName}
                      </AppText>
                    </Pressable>
                  );
                })}
              </View>

              <View style={{ backgroundColor: colors.sageBg, borderRadius: 14, paddingVertical: 14, alignItems: 'center' }}>
                <AppText variant="bodySm" weight={700} style={{ color: colors.sage }}>
                  Splits to {money(included.length ? amount / included.length : 0, currency)} each · {included.length}{' '}
                  {included.length === 1 ? 'person' : 'people'}
                </AppText>
              </View>
            </>
          ) : (
            <View style={{ gap: 4 }}>
              {members
                .filter((m) => included.includes(m.userId))
                .map((m) => (
                  <View key={m.userId} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 }}>
                    <Avatar initials={m.initials} color={m.avatarColor} imageUrl={m.imageUrl} size={40} />
                    <AppText variant="body" weight={700} style={{ flex: 1 }}>
                      {m.displayName}
                    </AppText>
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        backgroundColor: colors.well,
                        borderRadius: 12,
                        paddingHorizontal: 14,
                        paddingVertical: 10,
                        minWidth: 110,
                        justifyContent: 'flex-end',
                      }}
                    >
                      <AppText style={{ fontFamily: fonts.display, fontSize: 17, color: colors.muted }}>{currency}</AppText>
                      <TextInput
                        value={custom[m.userId] ?? ''}
                        onChangeText={(v) => setCustom((p) => ({ ...p, [m.userId]: v }))}
                        placeholder="0.00"
                        placeholderTextColor={colors.dim}
                        keyboardType="decimal-pad"
                        style={{ fontFamily: fonts.display, fontSize: 17, color: colors.ink, textAlign: 'right', minWidth: 56, padding: 0 }}
                      />
                    </View>
                  </View>
                ))}
            </View>
          )}
        </Card>

        {/* custom-split validation: calm inline error + assigned/remaining */}
        {!isEqual ? (
          <View style={{ marginTop: 16, gap: 12 }}>
            {!balanced ? (
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'flex-start',
                  gap: 12,
                  backgroundColor: colors.terraBg,
                  borderRadius: 16,
                  padding: 14,
                }}
              >
                <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: colors.terracotta, alignItems: 'center', justifyContent: 'center', marginTop: 1 }}>
                  <AppText style={{ fontFamily: fonts.uiBold, fontSize: 16, color: colors.onInk }}>!</AppText>
                </View>
                <AppText variant="bodySm" style={{ flex: 1, color: colors.terracotta, lineHeight: 21 }}>
                  <AppText variant="bodySm" weight={700} style={{ color: colors.terracotta }}>
                    {money(Math.abs(remaining), currency)} {remaining < 0 ? 'over' : 'short'}.
                  </AppText>{' '}
                  Tweak the amounts so they add up to {money(amount, currency)}.
                </AppText>
              </View>
            ) : null}

            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 2 }}>
              <AppText variant="bodySm" tone="muted">
                Assigned {money(assigned, currency)}
              </AppText>
              <AppText variant="bodySm" weight={700} style={{ color: balanced ? colors.sage : colors.terracotta }}>
                Remaining {remaining < 0 ? '-' : ''}
                {money(Math.abs(remaining), currency)}
              </AppText>
            </View>
          </View>
        ) : null}

        <View style={{ flex: 1 }} />

        {/* keypad (Equal mode) */}
        {isEqual ? <Keypad onKey={onKey} /> : null}

        {/* pinned CTA */}
        <View style={{ paddingBottom: insets.bottom + 8, paddingTop: 12 }}>
          <Pressable
            onPress={submit}
            disabled={!valid}
            style={({ pressed }) => ({
              backgroundColor: valid ? colors.primaryBg : colors.well,
              borderRadius: radius.pill,
              minHeight: 56,
              alignItems: 'center',
              justifyContent: 'center',
              opacity: pressed && valid ? 0.9 : 1,
            })}
          >
            <AppText style={{ fontFamily: fonts.uiSemibold, fontSize: 16, color: valid ? colors.primaryText : colors.dim }}>
              {balanced ? 'Save expense' : 'Balance the split to save'}
            </AppText>
          </Pressable>
        </View>
      </View>
    </Screen>
  );
}

function TopBar({ onCancel, onSave, valid }: { onCancel: () => void; onSave: () => void; valid: boolean }) {
  const colors = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 4 }}>
      <Pressable onPress={onCancel} hitSlop={12}>
        <AppText variant="body" weight={600} tone="muted">
          Cancel
        </AppText>
      </Pressable>
      <AppText variant="body" weight={700}>
        New expense
      </AppText>
      <Pressable onPress={onSave} hitSlop={12} disabled={!valid}>
        <AppText variant="body" weight={600} style={{ color: valid ? colors.sage : colors.dim }}>
          Save
        </AppText>
      </Pressable>
    </View>
  );
}

function Pill({ label }: { label: string }) {
  const colors = useColors();
  return (
    <View style={{ paddingHorizontal: 18, height: 44, borderRadius: radius.pill, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.cardBorder, alignItems: 'center', justifyContent: 'center' }}>
      <AppText variant="bodySm" weight={600}>
        {label}
      </AppText>
    </View>
  );
}

function SplitTabs({ value, onChange }: { value: SplitMode; onChange: (v: SplitMode) => void }) {
  const colors = useColors();
  return (
    <View style={{ flexDirection: 'row', backgroundColor: colors.well, borderRadius: radius.pill, padding: 4 }}>
      {SPLIT_MODES.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            style={{ flex: 1, paddingVertical: 9, alignItems: 'center', borderRadius: radius.pill, backgroundColor: active ? colors.card : 'transparent' }}
          >
            <AppText variant="bodySm" weight={active ? 700 : 500} style={{ color: active ? colors.ink : colors.muted }}>
              {o.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

function Keypad({ onKey }: { onKey: (k: string) => void }) {
  const colors = useColors();
  const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'del'];
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
      {KEYS.map((k) => (
        <Pressable
          key={k}
          onPress={() => onKey(k)}
          style={({ pressed }) => ({
            width: '31.5%',
            height: 60,
            borderRadius: 16,
            backgroundColor: k === '.' || k === 'del' ? 'transparent' : colors.card,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: pressed ? 0.7 : 1,
          })}
        >
          {k === 'del' ? (
            <Delete size={24} color={colors.muted} />
          ) : (
            <AppText style={{ fontFamily: fonts.uiMedium, fontSize: 26, color: colors.ink }}>{k}</AppText>
          )}
        </Pressable>
      ))}
    </View>
  );
}
