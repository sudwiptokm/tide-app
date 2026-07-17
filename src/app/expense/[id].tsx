import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useMutation, useQuery } from 'convex/react';
import { Image } from 'expo-image';
import { File, UploadType } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import * as WebBrowser from 'expo-web-browser';
import { Bed, Car, Ticket, UtensilsCrossed } from 'lucide-react-native';

import { Avatar } from '@/components/ui/Avatar';
import { BackButton } from '@/components/ui/BackButton';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Screen } from '@/components/ui/Screen';
import { AppText } from '@/components/ui/Text';
import { api, type Id } from '@/lib/api';
import { canEditExpense } from '@/lib/expensePerms';
import type { Category } from '@/data/types';
import { money } from '@/lib/format';
import { useColors } from '@/theme/ThemeProvider';
import { categoryColors, fonts, radius, type as typeScale } from '@/theme/tokens';

const ICONS: Record<Category, any> = { Stay: Bed, Travel: Car, Food: UtensilsCrossed, Activity: Ticket };

export default function ExpenseDetail() {
  const colors = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const expense = useQuery(api.expenses.get, { expenseId: id as Id<'expenses'> });
  const data = useQuery(api.trips.get, expense ? { tripId: expense.tripId } : 'skip');
  const receiptUri = useQuery(
    api.expenses.receiptUrl,
    expense?.receiptId ? { receiptId: expense.receiptId } : 'skip',
  );
  const generateUploadUrl = useMutation(api.expenses.generateUploadUrl);
  const setReceipt = useMutation(api.expenses.setReceipt);
  const removeExpense = useMutation(api.expenses.remove);
  const [uploading, setUploading] = useState(false);

  const addReceipt = async () => {
    if (uploading) return;
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission needed', 'Allow photo access to attach a receipt.');
      return;
    }
    const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
    if (picked.canceled) return;
    setUploading(true);
    try {
      const uploadUrl = await generateUploadUrl();
      const res = await new File(picked.assets[0].uri).upload(uploadUrl, {
        uploadType: UploadType.BINARY_CONTENT,
        mimeType: 'image/jpeg',
      });
      if (res.status >= 400) throw new Error('Upload failed');
      const { storageId } = JSON.parse(res.body);
      await setReceipt({ expenseId: id as Id<'expenses'>, receiptId: storageId });
    } catch (e) {
      Alert.alert('Could not attach receipt', e instanceof Error ? e.message : 'Try again.');
    } finally {
      setUploading(false);
    }
  };

  if (!expense || !data) {
    return (
      <Screen>
        <Header />
        <AppText variant="bodySm" tone="muted">
          Loading…
        </AppText>
      </Screen>
    );
  }

  const nameOf = (uid: string) => data.members.find((m) => m.userId === uid);

  const Icon = ICONS[expense.category];
  const cat = categoryColors[expense.category];
  const payer = nameOf(expense.paidBy);

  // Subtitle: "Food · Tue 14 May · paid from kitty"
  const day = (expense as { day?: string }).day;
  const paidFrom = 'Paid from kitty';
  const loggedBy = payer ? `Logged by ${payer.displayName}` : null;
  const subtitle = [expense.category, day ? dayLabel(day) : null, paidFrom, loggedBy]
    .filter(Boolean)
    .join(' · ');

  // Split card header: "SPLIT · CUSTOM"
  const splitKind = (expense.splitType ?? 'equal').toUpperCase();

  const treasurerUserId = data?.members.find((m) => m.role === 'treasurer')?.userId;
  const canEdit =
    !!expense &&
    !!data &&
    data.status !== 'closed' &&
    canEditExpense(data.currentUserId, expense.paidBy, treasurerUserId);

  const confirmDelete = () => {
    if (!expense) return;
    Alert.alert('Delete expense?', 'This removes it from the trip and can’t be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await removeExpense({ expenseId: id as Id<'expenses'> });
            router.back();
          } catch (e) {
            Alert.alert('Could not delete', e instanceof Error ? e.message : 'Try again.');
          }
        },
      },
    ]);
  };

  return (
    <Screen scroll={false}>
      <Header />

      <View style={{ flex: 1 }}>
        <View style={{ alignItems: 'center', marginVertical: 16 }}>
          <View
            style={{
              width: 64,
              height: 64,
              borderRadius: 18,
              backgroundColor: cat + '22',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: 14,
            }}
          >
            <Icon size={28} color={cat} />
          </View>
          <AppText variant="titleLg" center>
            {expense.title}
          </AppText>
          <AppText variant="hero" style={{ fontSize: 44, marginTop: 2 }}>
            {money(expense.amount, data.trip.currency)}
          </AppText>
          <AppText variant="bodySm" tone="muted" style={{ marginTop: 6 }}>
            {subtitle}
          </AppText>
        </View>

        <Card padded={false}>
          <AppText
            variant="label"
            tone="muted"
            weight={700}
            style={{ letterSpacing: 0.8, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 4 }}
          >
            SPLIT · {splitKind}
          </AppText>
          {expense.shares.map((s, i) => {
            const m = nameOf(s.userId);
            if (!m) return null;
            return (
              <View
                key={s.userId}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  paddingHorizontal: 16,
                  paddingVertical: 12,
                  borderTopWidth: i === 0 ? 0 : 1,
                  borderTopColor: colors.hairline,
                }}
              >
                <Avatar
                  initials={m.initials}
                  color={m.avatarColor}
                  imageUrl={m.imageUrl}
                  size={34}
                  treasurer={m.role === 'treasurer'}
                />
                <AppText variant="body" style={{ flex: 1 }}>
                  {m.displayName}
                </AppText>
                <AppText variant="money" weight={600} style={{ fontSize: 17 }}>
                  {money(s.amount, data.trip.currency)}
                </AppText>
              </View>
            );
          })}
        </Card>

        {/* Receipt tile */}
        <View style={{ marginTop: 14 }}>
          {expense.receiptId ? (
            <Pressable
              onPress={() => receiptUri && WebBrowser.openBrowserAsync(receiptUri)}
              style={({ pressed }) => ({
                height: 160,
                borderRadius: 16,
                backgroundColor: colors.well,
                borderWidth: 1,
                borderColor: colors.hairline,
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
                opacity: pressed ? 0.9 : 1,
              })}
            >
              {receiptUri ? (
                <Image source={{ uri: receiptUri }} style={StyleSheet.absoluteFill} contentFit="cover" />
              ) : (
                <ActivityIndicator color={colors.muted} />
              )}
            </Pressable>
          ) : (
            <Pressable
              onPress={addReceipt}
              disabled={uploading}
              style={{
                height: 104,
                borderRadius: 16,
                borderWidth: 1.5,
                borderStyle: 'dashed',
                borderColor: colors.hairline,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {uploading ? (
                <ActivityIndicator color={colors.muted} />
              ) : (
                <AppText variant="bodySm" tone="muted">
                  + Add receipt
                </AppText>
              )}
            </Pressable>
          )}
        </View>

        <View style={{ flex: 1 }} />

        {canEdit ? (
          <View style={{ flexDirection: 'row', gap: 12, marginTop: 16 }}>
            <Pressable
              onPress={confirmDelete}
              style={({ pressed }) => ({
                flex: 1,
                minHeight: 52,
                borderRadius: radius.pill,
                borderWidth: 1.5,
                borderColor: colors.terracotta,
                alignItems: 'center',
                justifyContent: 'center',
                opacity: pressed ? 0.8 : 1,
              })}
            >
              <AppText
                style={{ fontFamily: fonts.uiSemibold, fontSize: typeScale.body, color: colors.terracotta }}
              >
                Delete
              </AppText>
            </Pressable>
            <Button
              title="Edit expense"
              fullWidth={false}
              style={{ flex: 2 }}
              onPress={() => router.push(`/add/expense?expenseId=${id}&tripId=${expense.tripId}`)}
            />
          </View>
        ) : null}
      </View>
    </Screen>
  );
}

function Header() {
  const colors = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <BackButton />
      <AppText variant="body" weight={600} style={{ color: colors.dusk }}>
        Edit
      </AppText>
    </View>
  );
}

function dayLabel(day: string): string {
  // Map a sample weekday key to the dated label shown in the design.
  const map: Record<string, string> = {
    Mon: 'Mon 13 May',
    Tue: 'Tue 14 May',
    Wed: 'Wed 15 May',
    Thu: 'Thu 16 May',
    Fri: 'Fri 17 May',
    Sat: 'Sat 18 May',
    Sun: 'Sun 19 May',
  };
  return map[day] ?? day;
}
