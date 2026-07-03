import { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { useMutation, useQuery } from 'convex/react';
import Svg, { Circle } from 'react-native-svg';
import { ChevronRight, LogIn, Plus } from 'lucide-react-native';

import { api } from '@/lib/api';
import { Avatar } from '@/components/ui/Avatar';
import { GuideBanner } from '@/components/ui/GuideBanner';
import { shouldShowGuideBanner } from '@/lib/guide';
import { Breathe } from '@/components/ui/Breathe';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Screen } from '@/components/ui/Screen';
import { AppText } from '@/components/ui/Text';
import { money } from '@/lib/format';
import type { Currency } from '@/data/types';
import { useColors, useTheme } from '@/theme/ThemeProvider';
import { fonts, radius } from '@/theme/tokens';

function greeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning,';
  if (h < 18) return 'Good afternoon,';
  return 'Good evening,';
}

export default function Home() {
  const colors = useColors();
  const trips = useQuery(api.trips.myTrips);
  const me = useQuery(api.users.current);
  const dismissGuideBanner = useMutation(api.users.dismissGuideBanner);
  const showBanner = shouldShowGuideBanner(trips, me);

  const loading = trips === undefined;
  const empty = trips !== undefined && trips.length === 0;

  const firstName = (me?.displayName ?? 'Mara').split(' ')[0];

  return (
    <Screen gradient bottomInset={96}>
      {/* Greeting + avatar */}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginTop: 8,
          marginBottom: 22,
        }}
      >
        <View style={{ flex: 1 }}>
          <AppText variant="body" tone="muted" style={{ marginBottom: 2 }}>
            {greeting()}
          </AppText>
          <AppText variant="titleLg" style={{ fontSize: 32 }}>
            {firstName}
          </AppText>
        </View>
        <Avatar
          initials={me?.initials ?? 'MA'}
          color={me?.avatarColor ?? colors.terracotta}
          imageUrl={me?.imageUrl}
          size={52}
        />
      </View>

      {showBanner ? (
        <GuideBanner
          onOpen={() => router.push('/settings/guide')}
          onDismiss={() => {
            void dismissGuideBanner({});
          }}
        />
      ) : null}

      {loading ? (
        <LoadingState />
      ) : empty ? (
        <EmptyState />
      ) : (
        <>
          <AppText
            variant="meta"
            tone="muted"
            weight={700}
            style={{ letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 14 }}
          >
            Your trips
          </AppText>

          {[...trips!]
            .reverse()
            .slice(0, 3)
            .map((t) => (
              <TripCard key={t._id} trip={t} onPress={() => router.push(`/trip/${t._id}`)} />
            ))}

          {/* Show all trips ghost button → full list w/ search */}
          {trips!.length > 3 ? (
            <Pressable
              onPress={() => router.push('/trips')}
              hitSlop={8}
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                paddingVertical: 14,
                marginBottom: 4,
                opacity: pressed ? 0.6 : 1,
              })}
            >
              <AppText variant="body" weight={600} tone="dusk">
                Show all ({trips!.length})
              </AppText>
              <ChevronRight size={18} color={colors.dusk} />
            </Pressable>
          ) : null}

          {/* New trip dashed row */}
          <Card
            onPress={() => router.push('/trip/create')}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 16,
              paddingVertical: 22,
              backgroundColor: 'transparent',
              borderStyle: 'dashed',
              borderColor: colors.dim,
              borderWidth: 1.5,
            }}
          >
            <View
              style={{
                width: 44,
                height: 44,
                borderRadius: 22,
                backgroundColor: colors.well,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Plus size={22} color={colors.ink} />
            </View>
            <AppText variant="section" style={{ fontSize: 19 }}>
              New trip
            </AppText>
          </Card>

          {/* Join an existing trip with an invite code */}
          <Pressable
            onPress={() => router.push('/trip/join')}
            hitSlop={8}
            style={({ pressed }) => ({
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              paddingVertical: 16,
              marginTop: 4,
              opacity: pressed ? 0.6 : 1,
            })}
          >
            <LogIn size={18} color={colors.dusk} />
            <AppText variant="body" weight={600} tone="dusk">
              Join with a code
            </AppText>
          </Pressable>
        </>
      )}
    </Screen>
  );
}

// ── Trip card ────────────────────────────────────────────────────────────────

type Trip = NonNullable<ReturnType<typeof useQuery<typeof api.trips.myTrips>>>[number];

function TripCard({ trip, onPress }: { trip: Trip; onPress: () => void }) {
  const colors = useColors();
  const settled = trip.settled;
  const currency = trip.currency as Currency;
  const pct =
    trip.kittyTarget > 0 ? Math.round((trip.spent / trip.kittyTarget) * 100) : 0;

  return (
    <Card onPress={onPress} elevated style={{ marginBottom: 16, padding: 20 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <View style={{ flex: 1, paddingRight: 12 }}>
          <AppText variant="titleLg" style={{ fontSize: 25 }}>
            {trip.name}
          </AppText>
          <AppText variant="bodySm" tone="muted" style={{ marginTop: 4 }}>
            {trip.memberCount} {trip.memberCount === 1 ? 'member' : 'members'}
          </AppText>
        </View>
        <StatusPill settled={settled} />
      </View>

      {settled ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 18 }}>
          <View style={{ width: 9, height: 9, borderRadius: 999, backgroundColor: colors.sage }} />
          <AppText variant="bodySm" weight={600} tone="sage">
            All even — nothing to settle 🌿
          </AppText>
        </View>
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 20 }}>
          <DonutRing pct={pct} />
          <View style={{ marginLeft: 14, flex: 1 }}>
            <AppText variant="bodySm" tone="muted" style={{ marginBottom: 8 }}>
              Kitty spent
            </AppText>
            <AvatarStack members={trip.members} />
          </View>
          <AppText variant="money" style={{ fontSize: 17, color: colors.ink }}>
            {money(trip.spent, currency)} / {money(trip.kittyTarget, currency)}
          </AppText>
        </View>
      )}
    </Card>
  );
}

function StatusPill({ settled }: { settled: boolean }) {
  const colors = useColors();
  return (
    <View
      style={{
        backgroundColor: settled ? colors.well : colors.sageBg,
        borderRadius: radius.pill,
        paddingVertical: 6,
        paddingHorizontal: 13,
      }}
    >
      <AppText variant="meta" weight={700} style={{ color: settled ? colors.muted : colors.sage }}>
        {settled ? 'Settled' : 'Active'}
      </AppText>
    </View>
  );
}

/** Small inline donut ring (built locally per brief; does not touch KittyRing). */
function DonutRing({ pct }: { pct: number }) {
  const colors = useColors();
  const size = 58;
  const stroke = 7;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const frac = Math.min(Math.max(pct / 100, 0), 1);

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.well} strokeWidth={stroke} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={colors.sage}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${c * frac} ${c}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <AppText style={{ fontFamily: fonts.uiBold, fontSize: 14, color: colors.ink }}>
        {pct}%
      </AppText>
    </View>
  );
}

/** Overlapping member avatars + a "+N" overflow chip. */
type Member = { initials: string; avatarColor: string; imageUrl?: string };
function AvatarStack({ members }: { members: Member[] }) {
  const colors = useColors();
  const shown = members.slice(0, 3);
  const overflow = Math.max(members.length - shown.length, 0);

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      {shown.map((m, i) => (
        <View
          key={i}
          style={{
            marginLeft: i === 0 ? 0 : -10,
            borderWidth: 2,
            borderColor: colors.card,
            borderRadius: 999,
          }}
        >
          <Avatar initials={m.initials} color={m.avatarColor} imageUrl={m.imageUrl} size={32} />
        </View>
      ))}
      {overflow > 0 ? (
        <View
          style={{
            marginLeft: -10,
            width: 32,
            height: 32,
            borderRadius: 999,
            borderWidth: 2,
            borderColor: colors.card,
            backgroundColor: colors.sage,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <AppText style={{ fontFamily: fonts.uiSemibold, fontSize: 11, color: '#FBF7F0' }}>
            +{overflow}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

// ── Empty state ──────────────────────────────────────────────────────────────

function EmptyState() {
  const colors = useColors();
  return (
    <View style={{ alignItems: 'center', paddingTop: 70 }}>
      {/* Breathing rings + sage sphere */}
      <View style={{ width: 230, height: 230, alignItems: 'center', justifyContent: 'center', marginBottom: 38 }}>
        {[230, 190].map((d, i) => (
          <Breathe
            key={d}
            scaleFrom={0.9}
            scaleTo={1.12}
            opacityFrom={0.65}
            opacityTo={0}
            duration={2600}
            delay={i * 900}
            style={{ position: 'absolute' }}
          >
            <View
              style={{
                width: d,
                height: d,
                borderRadius: 999,
                borderWidth: 1,
                borderColor: colors.sage,
              }}
            />
          </Breathe>
        ))}
        <Breathe scaleTo={1.05} duration={3200}>
          <View
            style={{
              width: 130,
              height: 130,
              borderRadius: 999,
              backgroundColor: colors.sage,
              shadowColor: colors.sage,
              shadowOffset: { width: 0, height: 0 },
              shadowOpacity: 0.5,
              shadowRadius: 30,
              elevation: 8,
            }}
          />
        </Breathe>
      </View>
      <AppText variant="titleLg" center style={{ fontSize: 30, marginBottom: 14 }}>
        No trips yet —{'\n'}and that's okay
      </AppText>
      <AppText variant="body" tone="muted" center style={{ marginBottom: 30, paddingHorizontal: 16 }}>
        Start one when you're ready. Add your friends, pool a kitty, and Tide keeps it all fair.
      </AppText>
      <Button title="Create your first trip" onPress={() => router.push('/trip/create')} />
      <Pressable
        onPress={() => router.push('/trip/join')}
        hitSlop={8}
        style={({ pressed }) => ({
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          paddingVertical: 16,
          marginTop: 6,
          opacity: pressed ? 0.6 : 1,
        })}
      >
        <LogIn size={18} color={colors.dusk} />
        <AppText variant="body" weight={600} tone="dusk">
          Join with a code
        </AppText>
      </Pressable>
    </View>
  );
}

// ── Loading shimmer ──────────────────────────────────────────────────────────

function LoadingState() {
  const colors = useColors();
  const { reduceMotion } = useTheme();
  const pulse = useRef(new Animated.Value(0.5)).current;

  useEffect(() => {
    if (reduceMotion) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 750, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.5, duration: 750, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse, reduceMotion]);

  const Bar = ({ w, h = 14, mt = 0 }: { w: any; h?: number; mt?: number }) => (
    <Animated.View
      style={{
        width: w,
        height: h,
        borderRadius: 999,
        backgroundColor: colors.well,
        marginTop: mt,
        opacity: pulse,
      }}
    />
  );

  return (
    <>
      <Card elevated style={{ padding: 20, marginBottom: 16 }}>
        <Bar w="62%" h={16} />
        <Bar w="42%" mt={12} />
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 22 }}>
          <Animated.View
            style={{ width: 58, height: 58, borderRadius: 999, backgroundColor: colors.well, opacity: pulse }}
          />
          <View style={{ marginLeft: 16, flex: 1 }}>
            <Bar w="85%" />
            <Bar w="55%" mt={10} />
          </View>
        </View>
      </Card>

      <Card style={{ padding: 20, marginBottom: 16 }}>
        <Bar w="48%" h={16} />
        <Bar w="70%" mt={12} />
      </Card>

      <View style={{ alignItems: 'center', marginTop: 40 }}>
        <Animated.View
          style={{ width: 10, height: 10, borderRadius: 999, backgroundColor: colors.sage, opacity: pulse, marginBottom: 14 }}
        />
        <AppText variant="bodySm" tone="muted">
          Gathering your trips…
        </AppText>
      </View>
    </>
  );
}
