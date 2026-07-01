import { useRef, useState } from 'react';
import { Dimensions, ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BackButton } from '@/components/ui/BackButton';
import { Button } from '@/components/ui/Button';
import { Blob, CoinBlob, type BlobCfg } from '@/components/ui/GuideScene';
import { AppText } from '@/components/ui/Text';
import { useColors, useTheme } from '@/theme/ThemeProvider';

const { width } = Dimensions.get('window');
const STAGE_H = 280;

type Step = { title: string; body: string; scene: BlobCfg[] };

const STEPS: Step[] = [
  {
    title: 'Start or join a trip',
    body: 'Create a fresh trip, or paste an invite code to hop into a friend’s. Everything for the group lives in one place.',
    scene: [
      { size: 200, c1: '#9CC0A7', c2: '#5E8C72', organic: true, dur: 9000, lift: 14, scaleAmt: 0.03 },
      { size: 96, c1: '#F0D7BC', c2: '#D89F73', pos: { right: 24, top: 20 }, dur: 7000, delay: 600, lift: 12, scaleAmt: 0.03 },
    ],
  },
  {
    title: 'Invite your friends',
    body: 'Share the trip’s code so everyone can join. When they’re in, they show up on the trip — no accounts to chase.',
    scene: [
      { size: 60, c1: '#9ECBB0', c2: '#7FB496', pos: { left: 40, top: 44 }, dur: 6000, lift: 8 },
      { size: 52, c1: '#A9BBD6', c2: '#8FA6C7', pos: { right: 44, top: 60 }, dur: 7000, delay: 500, lift: 8 },
      { size: 46, c1: '#C7A6C1', c2: '#B58AAE', pos: { left: 80, bottom: 44 }, dur: 6500, delay: 900, lift: 8 },
      { size: 150, c1: '#F0D7BC', c2: '#D89F73', dur: 8000, lift: 14, scaleAmt: 0.03 },
    ],
  },
  {
    title: 'Pool the shared kitty',
    body: 'Everyone chips in up front. The treasurer holds the pool and Tide tracks every contribution as it lands.',
    scene: [
      { size: 170, c1: '#E9B488', c2: '#B0623C', organic: true, dur: 8500, lift: 14, scaleAmt: 0.03 },
      { size: 56, c1: '#9ECBB0', c2: '#5E8C72', pos: { left: 34, top: 30 }, dur: 6500, delay: 400, lift: 9 },
    ],
  },
  {
    title: 'Log expenses as you go',
    body: 'Add a cost, pick who’s in, and Tide splits it fairly in the background. No spreadsheets, no running totals in your head.',
    scene: [
      { size: 170, c1: '#A9BBD6', c2: '#8FA6C7', organic: true, dur: 8500, lift: 14, scaleAmt: 0.03 },
      { size: 50, c1: '#C7A6C1', c2: '#B58AAE', pos: { right: 34, top: 40 }, dur: 7000, delay: 500, lift: 8 },
    ],
  },
  {
    title: 'Cash out at the end',
    body: 'When the trip’s done, Tide returns what’s left of the kitty and clears any dues — so everyone leaves even. No awkward maths.',
    scene: [
      { size: 150, c1: '#7FB496', c2: '#46785C', dur: 8000, lift: 14, scaleAmt: 0.03 },
    ],
  },
];

// The £ coin lives on the kitty step (index 2); rendered separately as a CoinBlob.
export default function Guide() {
  const colors = useColors();
  const { reduceMotion } = useTheme();
  const insets = useSafeAreaInsets();
  const [index, setIndex] = useState(0);
  const ref = useRef<ScrollView>(null);

  const onScroll = (e: any) => {
    const i = Math.round(e.nativeEvent.contentOffset.x / width);
    if (i !== index) setIndex(i);
  };

  const next = () => {
    if (index < STEPS.length - 1) {
      ref.current?.scrollTo({ x: (index + 1) * width, animated: true });
    } else {
      router.back();
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center' }}>
        <BackButton />
        <AppText variant="body" weight={600} style={{ marginLeft: 4 }}>
          How to use Tide
        </AppText>
      </View>

      <ScrollView
        ref={ref}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
      >
        {STEPS.map((s, i) => (
          <View key={i} style={{ width, paddingHorizontal: 28, justifyContent: 'center' }}>
            <View style={{ height: STAGE_H, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', marginBottom: 24 }}>
              {s.scene.map((cfg, j) => (
                <Blob key={j} cfg={cfg} gid={`g${i}b${j}`} reduceMotion={reduceMotion} />
              ))}
              {i === 2 ? (
                <CoinBlob
                  cfg={{ size: 56, c1: '#9ECBB0', c2: '#5E8C72', pos: { left: 34, top: 30 }, dur: 6500, delay: 400, lift: 9 }}
                  gid="guide-pound"
                  reduceMotion={reduceMotion}
                  label="£"
                />
              ) : null}
            </View>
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
          {STEPS.map((_, i) => (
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
        <Button title={index === STEPS.length - 1 ? 'Done' : 'Continue'} onPress={next} />
      </View>
    </View>
  );
}
