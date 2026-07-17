import { useState } from 'react';
import { Alert, Pressable, Switch, View } from 'react-native';
import { router } from 'expo-router';
import { useAuth, useUser } from '@clerk/clerk-expo';
import { useMutation, useQuery } from 'convex/react';

import { Avatar } from '@/components/ui/Avatar';
import { Card } from '@/components/ui/Card';
import { TideMark } from '@/components/ui/Logo';
import { Row } from '@/components/ui/Row';
import { Screen } from '@/components/ui/Screen';
import { Segmented } from '@/components/ui/Segmented';
import { AppText } from '@/components/ui/Text';
import { api } from '@/lib/api';
import { useTheme, type Currency, type ThemeMode } from '@/theme/ThemeProvider';
import { useColors } from '@/theme/ThemeProvider';

const CURRENCY_LABELS: Record<Currency, string> = {
  '£': 'GBP £',
  '$': 'USD $',
  '€': 'EUR €',
};
const CURRENCY_ORDER: Currency[] = ['£', '$', '€'];

export default function Profile() {
  const colors = useColors();
  const { mode, setMode, reduceMotion, setReduceMotion, currency, setCurrency } = useTheme();
  const { signOut } = useAuth();
  const { user } = useUser();
  const deleteAccount = useMutation(api.users.deleteAccount);
  const [ambient, setAmbient] = useState(false);
  const [haptics, setHaptics] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const me = useQuery(api.users.current, {});

  const onDeleteAccount = () => {
    Alert.alert(
      'Delete account',
      'This permanently deletes your account and personal data. Expenses you added stay in shared trips but are no longer linked to you. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              setDeleting(true);
              await deleteAccount({});
              await user?.delete();
              await signOut();
              router.replace('/(auth)/login');
            } catch {
              setDeleting(false);
              Alert.alert(
                'Could not delete account',
                'Something went wrong. Please try again, or email privacy@tide.app.',
              );
            }
          },
        },
      ],
    );
  };

  return (
    <Screen bottomInset={96}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginTop: 8,
          marginBottom: 18,
        }}
      >
        <AppText variant="title">Settings</AppText>
        <TideMark size={34} />
      </View>

      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 18 }}>
        <Avatar initials={me?.initials ?? '?'} color={me?.avatarColor ?? '#9A978F'} imageUrl={me?.imageUrl} size={52} treasurer={false} />
        <View style={{ flex: 1 }}>
          <AppText variant="section" style={{ fontSize: 18 }}>
            {me?.displayName ?? '…'}
          </AppText>
          <AppText variant="bodySm" tone="muted">
            {me?.email ?? ''}
          </AppText>
        </View>
        <Pressable onPress={() => router.push('/settings/edit-profile')} hitSlop={8}>
          <AppText variant="body" weight={600} style={{ color: colors.dusk }}>
            Edit
          </AppText>
        </Pressable>
      </Card>

      <Card padded={false} style={{ marginBottom: 18 }}>
        <View style={{ paddingHorizontal: 15, paddingTop: 14 }}>
          <AppText variant="bodySm" tone="muted" style={{ marginBottom: 12 }}>
            Theme
          </AppText>
          <Segmented<ThemeMode>
            value={mode}
            onChange={setMode}
            options={[
              { label: 'Light', value: 'light' },
              { label: 'Dark', value: 'dark' },
              { label: 'Auto', value: 'auto' },
            ]}
          />
          <View style={{ height: 1, backgroundColor: colors.hairline, marginTop: 16 }} />
        </View>
        <Row
          first
          title="Ambient sound"
          subtitle="Soft chimes on settle"
          right={<Switch value={ambient} onValueChange={setAmbient} trackColor={{ true: colors.sage }} />}
        />
        <Row
          title="Haptics"
          subtitle="Gentle taps on input"
          right={<Switch value={haptics} onValueChange={setHaptics} trackColor={{ true: colors.sage }} />}
        />
        <Row
          title="Reduce motion"
          subtitle="Still the animations"
          right={<Switch value={reduceMotion} onValueChange={setReduceMotion} trackColor={{ true: colors.sage }} />}
        />
      </Card>

      <Card padded={false} style={{ marginBottom: 18 }}>
        <Row
          first
          title="Default currency"
          right={
            <AppText variant="body" tone="muted">
              {CURRENCY_LABELS[currency]}
            </AppText>
          }
          chevron
          onPress={() => {
            const next = CURRENCY_ORDER[(CURRENCY_ORDER.indexOf(currency) + 1) % CURRENCY_ORDER.length];
            setCurrency(next);
          }}
        />
        <Row
          title="Notifications"
          chevron
          onPress={() => router.push('/settings/notifications')}
        />
        <Row
          title="Help & FAQ"
          chevron
          onPress={() => router.push('/settings/faq')}
        />
        <Row
          title="How to use Tide"
          chevron
          onPress={() => router.push('/settings/guide')}
        />
        <Row
          title="Privacy Policy"
          chevron
          onPress={() => router.push('/legal/privacy')}
        />
        <Row
          title="Terms of Service"
          chevron
          onPress={() => router.push('/legal/terms')}
        />
      </Card>

      <Pressable
        onPress={async () => {
          await signOut();
          router.replace('/(auth)/login');
        }}
        hitSlop={8}
        style={{ alignItems: 'center', paddingVertical: 16 }}
      >
        <AppText variant="body" weight={600} style={{ color: colors.terracotta }}>
          Sign out
        </AppText>
      </Pressable>

      <Pressable
        onPress={onDeleteAccount}
        disabled={deleting}
        hitSlop={8}
        style={{ alignItems: 'center', paddingBottom: 20, opacity: deleting ? 0.5 : 1 }}
      >
        <AppText variant="bodySm" tone="muted">
          {deleting ? 'Deleting…' : 'Delete account'}
        </AppText>
      </Pressable>
    </Screen>
  );
}
