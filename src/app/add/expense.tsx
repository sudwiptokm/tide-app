import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, InteractionManager, Keyboard, Modal, Pressable, ScrollView, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useMutation, useQuery } from 'convex/react';
import { Image } from 'expo-image';
import { File, UploadType } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { Bus, Camera, Check, ChevronDown, Leaf, Mountain, Tent } from 'lucide-react-native';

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
  const { tripId: tripIdParam, expenseId: expenseIdParam } = useLocalSearchParams<{
    tripId: string;
    expenseId?: string;
  }>();
  const tripId = tripIdParam as Id<'trips'>;
  const editing = !!expenseIdParam;
  const data = useQuery(api.trips.get, tripId ? { tripId } : 'skip');
  const existing = useQuery(
    api.expenses.get,
    expenseIdParam ? { expenseId: expenseIdParam as Id<'expenses'> } : 'skip',
  );
  const addExpense = useMutation(api.expenses.add);
  const updateExpense = useMutation(api.expenses.update);
  const generateUploadUrl = useMutation(api.expenses.generateUploadUrl);

  const [title, setTitle] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [category, setCategory] = useState<Category>('Travel');
  const [paidBy, setPaidBy] = useState<Id<'users'> | undefined>();
  const [included, setIncluded] = useState<Id<'users'>[]>([]);
  const [mode, setMode] = useState<SplitMode>('equal');
  const [custom, setCustom] = useState<Record<string, string>>({});
  const [receiptUri, setReceiptUri] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const pickReceipt = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission needed', 'Allow photo access to attach a receipt.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.8,
    });
    if (!result.canceled) setReceiptUri(result.assets[0].uri);
  };

  // Seed paidBy / included once trip data has loaded (add mode only).
  useEffect(() => {
    if (!data || editing) return;
    setPaidBy((prev) => prev ?? data.members[0]?.userId);
    setIncluded((prev) => (prev.length ? prev : data.members.map((m) => m.userId)));
  }, [data, editing]);

  // Edit mode: seed the whole form from the existing expense, once.
  const seeded = useRef(false);
  useEffect(() => {
    if (!existing || seeded.current) return;
    seeded.current = true;
    setTitle(existing.title);
    setAmountStr(String(existing.amount));
    setCategory(existing.category);
    setPaidBy(existing.paidBy);
    setIncluded(existing.shares.map((s) => s.userId));
    setMode(existing.splitType === 'equal' ? 'equal' : 'custom');
    if (existing.splitType !== 'equal') {
      const next: Record<string, string> = {};
      for (const s of existing.shares) next[s.userId] = String(s.amount);
      setCustom(next);
    }
  }, [existing]);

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

  // ---- Total is entered via the OS keypad: tap the big figure to focus a
  // hidden input. Works in every split mode. ----
  const amountRef = useRef<TextInput>(null);

  // Sanitize to digits + one dot + max 2 decimals.
  const onAmountChange = (v: string) => {
    let s = v.replace(/[^0-9.]/g, '');
    const dot = s.indexOf('.');
    if (dot !== -1) {
      const intPart = s.slice(0, dot);
      const decPart = s.slice(dot + 1).replace(/\./g, '').slice(0, 2);
      s = `${intPart}.${decPart}`;
    }
    setAmountStr(s);
  };

  // Open the keypad on the amount as soon as the screen settles.
  const didFocus = useRef(false);
  useEffect(() => {
    if (!data || didFocus.current) return;
    didFocus.current = true;
    const task = InteractionManager.runAfterInteractions(() => amountRef.current?.focus());
    return () => task.cancel();
  }, [data]);

  if (data === undefined) {
    return (
      <Screen scroll={false} edges={false} padded={false} contentStyle={{ paddingHorizontal: 20, paddingTop: 20 }}>
        <TopBar onCancel={() => router.back()} valid={false} onSave={() => {}} editing={editing} />
        <AppText tone="muted" center style={{ marginTop: 40 }}>
          Loading…
        </AppText>
      </Screen>
    );
  }

  const members = data.members;
  const currency = data.trip.currency;
  // Warn (non-blocking) when the expense outruns what the kitty holds. Only
  // meaningful once a kitty exists; kitty-less trips shouldn't nag.
  const kittyLeft = data.remaining;
  const overPot = data.collected > 0 && amount > kittyLeft;

  const submit = async () => {
    if (!paidBy || !valid || saving) return;
    setSaving(true);
    try {
      let receiptId: Id<'_storage'> | undefined;
      if (receiptUri && !editing) {
        const uploadUrl = await generateUploadUrl();
        const res = await new File(receiptUri).upload(uploadUrl, {
          uploadType: UploadType.BINARY_CONTENT,
          mimeType: 'image/jpeg',
        });
        if (res.status >= 400) throw new Error('Receipt upload failed');
        ({ storageId: receiptId } = JSON.parse(res.body));
      }
      const payload = {
        title: title.trim() || `${category} expense`,
        amount,
        category,
        paidBy,
        splitType: (isEqual ? 'equal' : 'custom') as 'equal' | 'custom',
        shares,
        splitNote: isEqual ? `Split equally · ${included.length}` : 'Custom split',
      };
      if (editing) {
        await updateExpense({ expenseId: expenseIdParam as Id<'expenses'>, ...payload });
      } else {
        await addExpense({ tripId, ...payload, receiptId });
      }
      router.back();
    } catch (e) {
      Alert.alert('Could not save', e instanceof Error ? e.message : 'Try again.');
      setSaving(false);
    }
  };

  // Money figure: integer part in ink, decimals muted (matches the design).
  const display = amountStr === '' ? '0.00' : amountStr;
  const [intPart, fracRaw] = display.split('.');
  const frac = fracRaw !== undefined ? fracRaw : null;

  return (
    <Screen scroll={false} padded={false} edges={false}>
      <Pressable onPress={() => Keyboard.dismiss()} style={{ flex: 1, paddingHorizontal: 20, paddingTop: 20 }}>
        <TopBar onCancel={() => router.back()} valid={valid} onSave={submit} editing={editing} />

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

        {/* big money figure — tap to edit via the OS keypad */}
        <Pressable
          onPress={() => amountRef.current?.focus()}
          style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'baseline', marginTop: 4 }}
        >
          <AppText style={{ fontFamily: fonts.display, fontSize: 44, lineHeight: 68, color: colors.ink, letterSpacing: -1 }}>
            {currency}
          </AppText>
          <AppText style={{ fontFamily: fonts.display, fontSize: 64, lineHeight: 68, color: colors.ink, letterSpacing: -1 }}>
            {intPart || '0'}
          </AppText>
          {frac !== null ? (
            <AppText style={{ fontFamily: fonts.display, fontSize: 64, lineHeight: 68, color: colors.dim, letterSpacing: -1 }}>
              .{frac.padEnd(2, '0').slice(0, 2)}
            </AppText>
          ) : (
            <AppText style={{ fontFamily: fonts.display, fontSize: 64, lineHeight: 68, color: colors.dim, letterSpacing: -1 }}>
              .00
            </AppText>
          )}
        </Pressable>

        {/* hidden native input backing the figure */}
        <TextInput
          ref={amountRef}
          value={amountStr}
          onChangeText={onAmountChange}
          keyboardType="decimal-pad"
          style={{ position: 'absolute', opacity: 0, height: 1, width: 1 }}
        />
        <AppText variant="meta" tone="muted" center style={{ marginTop: -6 }}>
          Tap the amount to edit
        </AppText>

        {/* category · date · receipt pill row */}
        <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-start', gap: 10, marginTop: 14 }}>
          {/* category picker — pill opens a dropdown menu */}
          <CategoryPicker value={category} onChange={setCategory} />

          <Pill label="Today" />
          {/* Receipt attach is add-only — edit mode keeps the existing receipt untouched. */}
          {!editing ? (
            <View style={{ alignItems: 'center', gap: 5 }}>
              <Pressable onPress={pickReceipt} style={{ paddingHorizontal: 18, height: 44, borderRadius: radius.pill, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.cardBorder, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                {receiptUri ? (
                  <Image source={{ uri: receiptUri }} style={{ width: 44, height: 44 }} contentFit="cover" />
                ) : (
                  <Camera size={20} color={colors.muted} />
                )}
              </Pressable>
              <AppText variant="meta" weight={600} tone="muted">
                {receiptUri ? 'Attached' : 'Receipt'}
              </AppText>
            </View>
          ) : null}
        </View>

        {/* over-pot warning — calm, non-blocking */}
        {overPot ? (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'flex-start',
              gap: 12,
              backgroundColor: colors.terraBg,
              borderRadius: 16,
              padding: 14,
              marginTop: 16,
            }}
          >
            <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: colors.terracotta, alignItems: 'center', justifyContent: 'center', marginTop: 1 }}>
              <AppText style={{ fontFamily: fonts.uiBold, fontSize: 16, color: colors.onInk }}>!</AppText>
            </View>
            <AppText variant="bodySm" style={{ flex: 1, color: colors.terracotta, lineHeight: 21 }}>
              <AppText variant="bodySm" weight={700} style={{ color: colors.terracotta }}>
                More than the kitty holds.
              </AppText>{' '}
              Only {money(kittyLeft, currency)} left in the pot.
            </AppText>
          </View>
        ) : null}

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
            <ScrollView style={{ maxHeight: 260 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 4 }}>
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
            </ScrollView>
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

        {/* pinned CTA */}
        <View style={{ paddingBottom: 8, paddingTop: 12, backgroundColor: colors.bg }}>
          <Pressable
            onPress={submit}
            disabled={!valid}
            style={({ pressed }) => ({
              backgroundColor: valid ? colors.primaryBg : 'transparent',
              borderRadius: radius.pill,
              minHeight: 56,
              alignItems: 'center',
              justifyContent: 'center',
              opacity: pressed && valid ? 0.9 : 1,
            })}
          >
            <AppText style={{ fontFamily: fonts.uiSemibold, fontSize: 16, color: valid ? colors.primaryText : colors.dim }}>
              {!balanced ? 'Balance the split to save' : editing ? 'Save changes' : 'Save expense'}
            </AppText>
          </Pressable>
        </View>
      </Pressable>
    </Screen>
  );
}

function TopBar({
  onCancel,
  onSave,
  valid,
  editing,
}: {
  onCancel: () => void;
  onSave: () => void;
  valid: boolean;
  editing?: boolean;
}) {
  const colors = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 0 }}>
      <Pressable onPress={onCancel} hitSlop={12}>
        <AppText variant="body" weight={600} tone="muted">
          Cancel
        </AppText>
      </Pressable>
      <AppText variant="body" weight={700}>
        {editing ? 'Edit expense' : 'New expense'}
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

function CategoryPicker({ value, onChange }: { value: Category; onChange: (c: Category) => void }) {
  const colors = useColors();
  const anchorRef = useRef<View>(null);
  const [open, setOpen] = useState(false);
  const [anchor, setAnchor] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const catColor = categoryColors[value];
  const CatIcon = CATEGORY_ICON[value];

  const openMenu = () => {
    anchorRef.current?.measureInWindow((x, y, w, h) => {
      setAnchor({ x, y, w, h });
      setOpen(true);
    });
  };

  return (
    <View style={{ alignItems: 'center', gap: 5 }}>
      <Pressable
        ref={anchorRef}
        onPress={openMenu}
        style={{ width: 76, height: 44, borderRadius: radius.pill, backgroundColor: catColor + '1F', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 }}
      >
        <CatIcon size={20} color={catColor} />
        <ChevronDown size={14} color={catColor} />
      </Pressable>
      <AppText variant="meta" weight={600} style={{ color: catColor }}>
        {value}
      </AppText>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={{ flex: 1 }} onPress={() => setOpen(false)}>
          {anchor ? (
            <View
              style={{
                position: 'absolute',
                top: anchor.y + anchor.h + 6,
                left: anchor.x + anchor.w / 2 - 90,
                width: 180,
                backgroundColor: colors.card,
                borderRadius: 16,
                borderWidth: 1,
                borderColor: colors.cardBorder,
                paddingVertical: 6,
                shadowColor: '#000',
                shadowOpacity: 0.12,
                shadowRadius: 16,
                shadowOffset: { width: 0, height: 8 },
                elevation: 8,
              }}
            >
              {CATEGORIES.map((c) => {
                const Icon = CATEGORY_ICON[c];
                const cc = categoryColors[c];
                const active = c === value;
                return (
                  <Pressable
                    key={c}
                    onPress={() => {
                      onChange(c);
                      setOpen(false);
                    }}
                    style={({ pressed }) => ({
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 12,
                      paddingHorizontal: 14,
                      paddingVertical: 11,
                      backgroundColor: pressed ? colors.well : 'transparent',
                    })}
                  >
                    <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: cc + '1F', alignItems: 'center', justifyContent: 'center' }}>
                      <Icon size={16} color={cc} />
                    </View>
                    <AppText variant="bodySm" weight={active ? 700 : 500} style={{ flex: 1, color: active ? colors.ink : colors.muted }}>
                      {c}
                    </AppText>
                    {active ? <Check size={16} color={colors.sage} /> : null}
                  </Pressable>
                );
              })}
            </View>
          ) : null}
        </Pressable>
      </Modal>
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

