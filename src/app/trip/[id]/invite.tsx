import { Pressable, Share, View } from 'react-native';
import { Copy } from 'lucide-react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { useQuery } from 'convex/react';
import Svg, { Rect } from 'react-native-svg';

import { Card } from '@/components/ui/Card';
import { Screen } from '@/components/ui/Screen';
import { AppText } from '@/components/ui/Text';
import { TideMark } from '@/components/ui/Logo';
import { api, type Id } from '@/lib/api';
import { useColors, useTheme } from '@/theme/ThemeProvider';
import { fonts, radius } from '@/theme/tokens';
import { ChevronLeft } from 'lucide-react-native';

export default function Invite() {
  const colors = useColors();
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

  return (
    <Screen scroll={false}>
      <Header title={`Invite to ${shortName}`} />

      <AppText variant="bodySm" tone="muted" center style={{ marginTop: 14, marginBottom: 26, paddingHorizontal: 24 }}>
        Scan to join the trip — they'll appear as a pending member until they accept.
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
          <FauxQR />
        </View>
      </View>

      {/* Link row + Copy */}
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, paddingHorizontal: 16, marginBottom: 14 }}>
        <AppText style={{ flex: 1, fontFamily: fonts.ui, fontSize: 15, color: colors.ink }} numberOfLines={1}>
          {link}
        </AppText>
        <Pressable
          onPress={() => Share.share({ message: `Join my Tide trip: https://${link}` })}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.duskBg, borderRadius: radius.pill, paddingVertical: 8, paddingHorizontal: 14 }}
        >
          <Copy size={15} color={colors.dusk} />
          <AppText variant="label" weight={700} style={{ color: colors.dusk }}>
            Copy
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

      {/* Pending member row */}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          borderWidth: 1.5,
          borderStyle: 'dashed',
          borderColor: colors.dim,
          borderRadius: radius.input,
          paddingVertical: 14,
          paddingHorizontal: 16,
        }}
      >
        <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: colors.well, alignItems: 'center', justifyContent: 'center' }}>
          <AppText variant="bodySm" weight={600} tone="dim">
            ?
          </AppText>
        </View>
        <AppText variant="bodySm" style={{ flex: 1 }}>
          <AppText variant="bodySm" weight={700}>
            Jordan
          </AppText>
          <AppText variant="bodySm" tone="muted"> · invite pending</AppText>
        </AppText>
        <Pressable onPress={() => Share.share({ message: `Join my Tide trip: https://${link}` })} hitSlop={8}>
          <AppText variant="label" weight={700} tone="muted">
            Resend
          </AppText>
        </Pressable>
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

/** Decorative faux QR — a module grid with finder squares + a centre tide mark. */
function FauxQR() {
  const colors = useColors();
  const { isDark } = useTheme();
  const size = 200;
  const modules = 21; // classic QR grid
  const cell = size / modules;
  const fg = isDark ? '#ECEAE2' : '#2B2E36';

  // Deterministic pseudo-random pattern (stable across renders).
  const cells: { x: number; y: number }[] = [];
  let seed = 7;
  for (let r = 0; r < modules; r++) {
    for (let c = 0; c < modules; c++) {
      // skip the three finder-pattern corners and the centre mark zone
      const inFinder =
        (r < 7 && c < 7) || (r < 7 && c >= modules - 7) || (r >= modules - 7 && c < 7);
      const inCentre = r >= 7 && r <= 13 && c >= 7 && c <= 13;
      if (inFinder || inCentre) continue;
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      if ((seed >> 8) % 2 === 0) cells.push({ x: c * cell, y: r * cell });
    }
  }

  const Finder = ({ cx, cy }: { cx: number; cy: number }) => (
    <>
      <Rect x={cx} y={cy} width={cell * 7} height={cell * 7} rx={cell} fill={fg} />
      <Rect x={cx + cell} y={cy + cell} width={cell * 5} height={cell * 5} rx={cell * 0.8} fill={colors.card} />
      <Rect x={cx + cell * 2} y={cy + cell * 2} width={cell * 3} height={cell * 3} rx={cell * 0.5} fill={fg} />
    </>
  );

  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size}>
        {cells.map((c, i) => (
          <Rect key={i} x={c.x} y={c.y} width={cell * 0.9} height={cell * 0.9} rx={cell * 0.25} fill={fg} />
        ))}
        <Finder cx={0} cy={0} />
        <Finder cx={size - cell * 7} cy={0} />
        <Finder cx={0} cy={size - cell * 7} />
      </Svg>
      {/* centre tide mark on a sage rounded square */}
      <View
        style={{
          position: 'absolute',
          top: size / 2 - 22,
          left: size / 2 - 22,
          width: 44,
          height: 44,
          borderRadius: 12,
          backgroundColor: colors.sage,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <TideMark size={26} />
      </View>
    </View>
  );
}
