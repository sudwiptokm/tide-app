import { useEffect, useRef, useState } from 'react';
import { Dimensions, Pressable, ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Line, Path } from 'react-native-svg';
import { Blob, BlobShape, CoinBlob, type BlobCfg } from '@/components/ui/GuideScene';

import { Button } from '@/components/ui/Button';
import { TideMark } from '@/components/ui/Logo';
import { AppText } from '@/components/ui/Text';
import { fonts } from '@/theme/tokens';
import { useColors, useTheme } from '@/theme/ThemeProvider';

const { width } = Dimensions.get('window');

// Drifting scenes, one per slide — straight from the design handoff palette.
const SCENES: BlobCfg[][] = [
  // Share the costs
  [
    { size: 220, c1: '#9CC0A7', c2: '#5E8C72', organic: true, dur: 9000, lift: 14, scaleAmt: 0.03 },
    { size: 110, c1: '#F0D7BC', c2: '#D89F73', pos: { right: 18, top: 14 }, dur: 7000, delay: 600, lift: 14, scaleAmt: 0.03 },
    { size: 60, c1: '#A9BBD6', c2: '#8FA6C7', pos: { left: 26, bottom: 24 }, dur: 6000, lift: 8, opacity: 0.9 },
  ],
  // One shared kitty — peach pool up front, contributions bobbing around it
  [
    { size: 60, c1: '#9ECBB0', c2: '#7FB496', pos: { left: 30, top: 50 }, dur: 6000, lift: 8 },
    { size: 46, c1: '#A9BBD6', c2: '#8FA6C7', pos: { right: 36, top: 66 }, dur: 7000, delay: 500, lift: 8 },
    { size: 40, c1: '#C7A6C1', c2: '#B58AAE', pos: { left: 72, bottom: 36 }, dur: 6500, delay: 1000, lift: 8 },
    { size: 52, c1: '#D8BE6B', c2: '#C9A24B', pos: { right: 58, bottom: 30 }, dur: 7500, delay: 300, lift: 8 },
    { size: 150, c1: '#F0D7BC', c2: '#D89F73', dur: 8000, lift: 14, scaleAmt: 0.03 }, // hero last → paints in front
  ],
  // Log it as you go → rendered by LogScene (central ÷ disc + £ coin)
  // Settle up, gently → rendered by SettleScene
];

const SLIDES = [
  {
    title: 'Share the costs, not the stress',
    body: 'Pool a shared kitty, log what you spend, and let Tide keep everyone fair — calmly.',
  },
  {
    title: 'One shared kitty',
    body: 'Everyone chips in up front. The treasurer holds the pool — and Tide tracks every contribution.',
  },
  {
    title: 'Log it as you go',
    body: "Add a cost, pick who's in, and Tide splits it — fairly and quietly, in the background.",
  },
  {
    title: 'Settle up, gently',
    body: 'At the end, Tide suggests the fewest transfers to make everyone even. No awkward maths.',
  },
];

export default function Onboarding() {
  const colors = useColors();
  const { reduceMotion } = useTheme();
  const insets = useSafeAreaInsets();
  const [index, setIndex] = useState(0);
  const ref = useRef<ScrollView>(null);

  const goAuth = () => router.replace('/(auth)/login');

  const onScroll = (e: any) => {
    const i = Math.round(e.nativeEvent.contentOffset.x / width);
    if (i !== index) setIndex(i);
  };

  const next = () => {
    if (index < SLIDES.length - 1) {
      ref.current?.scrollTo({ x: (index + 1) * width, animated: true });
    } else {
      goAuth();
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View
        style={{
          paddingTop: insets.top + 8,
          paddingHorizontal: 20,
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <TideMark size={24} />
          <AppText style={{ fontFamily: fonts.display, fontSize: 18, color: colors.ink, letterSpacing: -0.4 }}>
            tide
          </AppText>
        </View>
        <Pressable onPress={goAuth} hitSlop={12}>
          <AppText variant="label" tone="muted" weight={600}>
            Skip
          </AppText>
        </Pressable>
      </View>

      <ScrollView
        ref={ref}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
      >
        {SLIDES.map((s, i) => (
          <View key={i} style={{ width, paddingHorizontal: 28, justifyContent: 'center' }}>
            <Scene id={i} reduceMotion={reduceMotion} colors={colors} />
            <AppText variant="titleLg" center style={{ marginBottom: 14 }}>
              {s.title}
            </AppText>
            <AppText variant="body" tone="muted" center>
              {s.body}
            </AppText>
          </View>
        ))}
      </ScrollView>

      <View style={{ paddingHorizontal: 24, paddingBottom: insets.bottom + 20, gap: 22 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8 }}>
          {SLIDES.map((_, i) => (
            <View
              key={i}
              style={{
                width: i === index ? 26 : 8,
                height: 8,
                borderRadius: 999,
                backgroundColor: i === index ? colors.sage : colors.dim,
              }}
            />
          ))}
        </View>
        <Button title={index === SLIDES.length - 1 ? 'Get started' : 'Continue'} onPress={next} />
      </View>
    </View>
  );
}

const STAGE_H = 300;

type SceneColors = { bg: string; card: string; dusk: string };

function Scene({
  id,
  reduceMotion,
  colors,
}: {
  id: number;
  reduceMotion: boolean;
  colors: SceneColors;
}) {
  if (id === 2) return <LogScene reduceMotion={reduceMotion} colors={colors} />;
  if (id === 3) return <SettleScene reduceMotion={reduceMotion} />;
  return (
    <View
      style={{
        height: STAGE_H,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        marginBottom: 24,
      }}
    >
      {SCENES[id].map((cfg, i) => (
        <Blob key={i} cfg={cfg} gid={`s${id}b${i}`} reduceMotion={reduceMotion} />
      ))}
    </View>
  );
}

// ── Log it as you go ──────────────────────────────────────────────
// A terracotta donut (peach→terracotta) with a punched centre holding a +,
// orbited by a green £ coin, a blue + purple chip and a tiny green dot.
const LOG_RING = 180;
const LOG_HOLE = 112;

function LogScene({ reduceMotion, colors }: { reduceMotion: boolean; colors: SceneColors }) {
  return (
    <View
      style={{
        height: STAGE_H,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        marginBottom: 24,
      }}
    >
      {/* satellites — behind/around the donut */}
      <CoinBlob
        cfg={{ size: 56, c1: '#9ECBB0', c2: '#5E8C72', pos: { left: 34, top: 30 }, dur: 6500, lift: 9 }}
        gid="log-pound"
        reduceMotion={reduceMotion}
        label="£"
      />
      <Blob
        cfg={{ size: 52, c1: '#A9BBD6', c2: '#8FA6C7', pos: { right: 30, top: 54 }, dur: 7000, delay: 500, lift: 8 }}
        gid="log-blue"
        reduceMotion={reduceMotion}
      />
      <Blob
        cfg={{ size: 46, c1: '#C7A6C1', c2: '#B58AAE', pos: { right: 64, bottom: 40 }, dur: 6800, delay: 900, lift: 8 }}
        gid="log-purple"
        reduceMotion={reduceMotion}
      />
      <Blob
        cfg={{ size: 16, c1: '#9ECBB0', c2: '#7FB496', pos: { left: 40, bottom: 48 }, dur: 6000, delay: 300, lift: 6, opacity: 0.95 }}
        gid="log-dot"
        reduceMotion={reduceMotion}
      />

      {/* the divide donut */}
      <DonutBlob reduceMotion={reduceMotion} colors={colors} />
    </View>
  );
}

function DonutBlob({ reduceMotion, colors }: { reduceMotion: boolean; colors: SceneColors }) {
  const v = useSharedValue(0);
  useEffect(() => {
    if (!reduceMotion) {
      v.value = withRepeat(withTiming(1, { duration: 8000, easing: Easing.inOut(Easing.ease) }), -1, true);
    }
  }, [reduceMotion]);
  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: -12 * v.value }, { scale: 1 + 0.025 * v.value }],
  }));
  return (
    <Animated.View
      style={[
        {
          width: LOG_RING,
          height: LOG_RING,
          alignItems: 'center',
          justifyContent: 'center',
          shadowColor: 'rgba(150,90,55,0.4)',
          shadowOffset: { width: 0, height: 16 },
          shadowOpacity: 0.5,
          shadowRadius: 18,
          elevation: 6,
        },
        style,
      ]}
    >
      <BlobShape size={LOG_RING} c1="#E9B488" c2="#B0623C" gid="log-donut" />
      {/* punched hole — bg-coloured disc holding a little receipt (log a cost) */}
      <View
        style={{
          position: 'absolute',
          width: LOG_HOLE,
          height: LOG_HOLE,
          borderRadius: LOG_HOLE / 2,
          backgroundColor: 'transparent',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <ReceiptMark tint={colors.card} size={LOG_HOLE * 0.56} />
      </View>
    </Animated.View>
  );
}

// A little torn-bottom receipt with printed lines — the "log a cost" mark that
// sits in the centre of the Log scene's donut.
function ReceiptMark({ tint, size }: { tint: string; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40" fill="none">
      <Path
        d="M13 7 H27 A2 2 0 0 1 29 9 V31 l-4.5 -2.5 l-4.5 2.5 l-4.5 -2.5 l-4.5 2.5 V9 A2 2 0 0 1 13 7 Z"
        fill="none"
        stroke={tint}
        strokeWidth={2}
        strokeLinejoin="round"
      />
      <Line x1="15.5" y1="14" x2="24.5" y2="14" stroke={tint} strokeWidth={2} strokeLinecap="round" />
      <Line x1="15.5" y1="19" x2="24.5" y2="19" stroke={tint} strokeWidth={2} strokeLinecap="round" opacity={0.8} />
      <Line x1="15.5" y1="24" x2="21" y2="24" stroke={tint} strokeWidth={2} strokeLinecap="round" opacity={0.55} />
    </Svg>
  );
}

const SETTLE_RING = 170;

function SettleScene({ reduceMotion }: { reduceMotion: boolean }) {
  const ringColor = 'rgba(70,120,92,0.35)';
  return (
    <View
      style={{
        height: STAGE_H,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        marginBottom: 24,
      }}
    >
      <View style={{ width: SETTLE_RING, height: SETTLE_RING, alignItems: 'center', justifyContent: 'center' }}>
        {!reduceMotion && (
          <>
            <Breathe size={170} color={ringColor} delay={0} />
            <Breathe size={120} color={ringColor} delay={400} />
          </>
        )}
        <View
          style={{
            width: 92,
            height: 92,
            borderRadius: 46,
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
            shadowColor: 'rgba(70,120,92,0.4)',
            shadowOffset: { width: 0, height: 16 },
            shadowOpacity: 0.5,
            shadowRadius: 18,
            elevation: 8,
          }}
        >
        <BlobShape size={92} c1="#7FB496" c2="#46785C" gid="settle-hero" />
        <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
          <AppText
            style={{
              color: '#FFFFFF',
              fontSize: 40,
              lineHeight: 40,
              fontFamily: fonts.display,
              textAlign: 'center',
              includeFontPadding: false,
            }}
          >
            ✓
          </AppText>
        </View>
        </View>
      </View>
    </View>
  );
}

function Breathe({ size, color, delay }: { size: number; color: string; delay: number }) {
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = withDelay(
      delay,
      withRepeat(withTiming(1, { duration: 3000, easing: Easing.inOut(Easing.ease) }), -1, true),
    );
  }, []);
  const style = useAnimatedStyle(() => ({
    transform: [{ scale: 0.8 + v.value * 0.3 }],
    opacity: 0.45 + v.value * 0.55,
  }));
  // centred within the SETTLE_RING wrapper via fixed numeric offsets (no %)
  const offset = (SETTLE_RING - size) / 2;
  return (
    <Animated.View
      style={[
        {
          position: 'absolute',
          top: offset,
          left: offset,
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: 2,
          borderColor: color,
        },
        style,
      ]}
    />
  );
}
