import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import Animated, { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';
import { X } from 'lucide-react-native';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { BlobShape } from '@/components/ui/GuideScene';
import { AppText } from '@/components/ui/Text';
import { useColors } from '@/theme/ThemeProvider';
import type { Id } from '@/lib/api';
import type { TripStep } from '@/lib/tripSteps';

type Copy = { title: string; body: string; cta: string; c1: string; c2: string };

// Copy + blob palette per step. Colours come from the onboarding-scene palette.
const COPY: Record<TripStep, Copy> = {
  invite: {
    title: 'Invite your friends',
    body: 'Share the trip code so your group can join.',
    cta: 'Invite',
    c1: '#9CC0A7',
    c2: '#5E8C72',
  },
  kitty: {
    title: 'Pool the shared kitty',
    body: 'Everyone chips in up front — add your first contribution.',
    cta: 'Contribute',
    c1: '#F0D7BC',
    c2: '#D89F73',
  },
  expense: {
    title: 'Log your first expense',
    body: 'Tap to log a cost — Tide splits it across the group.',
    cta: 'Add expense',
    c1: '#A9BBD6',
    c2: '#8FA6C7',
  },
  settle: {
    title: "Settle up when you're ready",
    body: "The kitty's running low. Close the trip to square everyone up.",
    cta: 'Settle up',
    c1: '#C7A6C1',
    c2: '#B58AAE',
  },
};

export function TripNextStepCard({
  step,
  tripId,
  onDismiss,
}: {
  step: TripStep;
  tripId: Id<'trips'>;
  onDismiss: () => void;
}) {
  const colors = useColors();
  const copy = COPY[step];

  const go = () => {
    switch (step) {
      case 'invite':
        router.push(`/trip/${tripId}/invite`);
        break;
      case 'kitty':
        router.push(`/add/contribution?tripId=${tripId}`);
        break;
      case 'expense':
        router.push(`/add/expense?tripId=${tripId}`);
        break;
      case 'settle':
        router.push(`/trip/${tripId}/close`);
        break;
    }
    // Acting on a step clears the nudge for this session. Invite especially
    // never clears on its own — a friend has to join before memberCount changes.
    onDismiss();
  };

  return (
    <Animated.View
      entering={FadeIn.duration(220)}
      exiting={FadeOut.duration(180)}
      layout={LinearTransition.duration(220)}
    >
      <Card style={{ marginBottom: 18, padding: 16, gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 14 }}>
          <View style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
            <BlobShape size={40} c1={copy.c1} c2={copy.c2} organic gid={`next-step-${step}`} />
          </View>
          <View style={{ flex: 1 }}>
            <AppText variant="body" weight={600}>
              {copy.title}
            </AppText>
            <AppText variant="bodySm" tone="muted">
              {copy.body}
            </AppText>
          </View>
          <Pressable
            onPress={onDismiss}
            hitSlop={12}
            style={({ pressed }) => ({ padding: 4, opacity: pressed ? 0.5 : 1 })}
          >
            <X size={18} color={colors.muted} />
          </Pressable>
        </View>
        <Button title={copy.cta} onPress={go} />
      </Card>
    </Animated.View>
  );
}
