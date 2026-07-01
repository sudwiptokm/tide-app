import { useState } from 'react';
import { Pressable, Share, View } from 'react-native';
import { Copy, ChevronLeft, Check } from 'lucide-react-native';
import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams, router } from 'expo-router';
import { useQuery } from 'convex/react';
import QRCode from 'react-native-qrcode-svg';

import { Avatar } from '@/components/ui/Avatar';
import { Card } from '@/components/ui/Card';
import { Screen } from '@/components/ui/Screen';
import { AppText } from '@/components/ui/Text';
import { api, type Id } from '@/lib/api';
import { useColors, useTheme } from '@/theme/ThemeProvider';
import { fonts, radius } from '@/theme/tokens';

export default function Invite() {
  const colors = useColors();
  const { isDark } = useTheme();
  const [copied, setCopied] = useState(false);
  const { id } = useLocalSearchParams<{ id: string }>();
  const tripId = id as Id<'trips'>;
  const data = useQuery(api.trips.get, { tripId });

  if (data === undefined) {
    return (
      <Screen scroll={false}>
        <Header title="Invite" />
        <AppText variant="body" tone="muted" center style={{ marginTop: 40 }}>
          Loading…
        </AppText>
      </Screen>
    );
  }

  const shortName = data.trip.name.split(/[,\s]/)[0]; // "Lisbon, slowly" → "Lisbon"
  const slug = data.trip.inviteCode.toLowerCase();
  const link = `tide.app/j/${slug}`;
  const fg = isDark ? '#ECEAE2' : '#2B2E36';

  return (
    <Screen>
      <Header title={`Invite to ${shortName}`} />

      <AppText variant="bodySm" tone="muted" center style={{ marginTop: 14, marginBottom: 26, paddingHorizontal: 24 }}>
        Scan or share the code to bring someone into the trip.
      </AppText>

      {/* QR card */}
      <View style={{ alignItems: 'center', marginBottom: 26 }}>
        <View
          style={{
            backgroundColor: colors.card,
            borderRadius: radius.sheet,
            padding: 22,
            shadowColor: colors.shadowColor,
            shadowOffset: { width: 0, height: 18 },
            shadowOpacity: 1,
            shadowRadius: 30,
            elevation: 8,
          }}
        >
          <QRCode value={data.trip.inviteCode} size={200} ecl="H" color={fg} backgroundColor={colors.card} />
        </View>
      </View>

      {/* Link row + Copy */}
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, paddingHorizontal: 16, marginBottom: 14 }}>
        <AppText style={{ flex: 1, fontFamily: fonts.ui, fontSize: 15, color: colors.ink }} numberOfLines={1}>
          {link}
        </AppText>
        <Pressable
          onPress={async () => {
            await Clipboard.setStringAsync(data.trip.inviteCode);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.duskBg, borderRadius: radius.pill, paddingVertical: 8, paddingHorizontal: 14 }}
        >
          {copied ? <Check size={15} color={colors.dusk} /> : <Copy size={15} color={colors.dusk} />}
          <AppText variant="label" weight={700} style={{ color: colors.dusk }}>
            {copied ? 'Copied' : 'Copy'}
          </AppText>
        </Pressable>
      </Card>

      {/* Share targets */}
      <View style={{ flexDirection: 'row', gap: 12, marginBottom: 18 }}>
        {['Messages', 'WhatsApp', 'More'].map((t) => (
          <Pressable
            key={t}
            onPress={() => Share.share({ message: `Join my Tide trip: https://${link}` })}
            style={{ flex: 1, alignItems: 'center', backgroundColor: colors.card, borderWidth: 1, borderColor: colors.cardBorder, borderRadius: radius.input, paddingVertical: 15 }}
          >
            <AppText variant="bodySm" weight={600}>
              {t}
            </AppText>
          </Pressable>
        ))}
      </View>

      {/* Who's in */}
      <AppText
        variant="label"
        tone="muted"
        weight={700}
        style={{ letterSpacing: 0.6, textTransform: 'uppercase', marginBottom: 12 }}
      >
        {data.members.length} in this trip
      </AppText>
      <View style={{ gap: 12 }}>
        {data.members.map((m) => (
          <View key={m.userId} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Avatar
              initials={m.initials}
              color={m.avatarColor}
              imageUrl={m.imageUrl}
              size={38}
              treasurer={m.role === 'treasurer'}
            />
            <AppText variant="body" weight={600} style={{ flex: 1 }}>
              {m.displayName}
              {m.userId === data.currentUserId ? (
                <AppText variant="bodySm" tone="muted">
                  {'  '}(you)
                </AppText>
              ) : null}
            </AppText>
          </View>
        ))}
      </View>
    </Screen>
  );
}

function Header({ title }: { title: string }) {
  const colors = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
      <Pressable
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))}
        hitSlop={12}
        style={{ width: 36, height: 36, justifyContent: 'center' }}
      >
        <ChevronLeft size={26} color={colors.muted} />
      </Pressable>
      <AppText variant="section" weight={700} style={{ flex: 1, textAlign: 'center', fontSize: 19 }}>
        {title}
      </AppText>
      {/* spacer to balance the back button so the title is truly centered */}
      <View style={{ width: 36 }} />
    </View>
  );
}
