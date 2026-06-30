import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { ChevronLeft, Plus, X } from 'lucide-react-native';

import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Screen } from '@/components/ui/Screen';
import { Segmented } from '@/components/ui/Segmented';
import { AppText } from '@/components/ui/Text';
import type { Currency } from '@/data/types';
import { useColors } from '@/theme/ThemeProvider';

const STEPS = ['Name', 'Kitty', 'Currency', 'Members'];
// One segment per logical step so the bar matches the "STEP X" label.
const TOTAL_SEGMENTS = STEPS.length;

const PALETTE = ['#B0623C', '#4F7E63', '#5E739A', '#9A6E94', '#B68F38', '#5E908A'];

export default function CreateTrip() {
  const colors = useColors();
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [target, setTarget] = useState('1800');
  const [currency, setCurrency] = useState<Currency>('£');
  const [friends, setFriends] = useState<string[]>(['Mara', 'Theo', 'Priya']);
  // Cycles a few sample names when tapping the dashed "Add member" row, since
  // the member-picker / invite sheet is out of scope for this screen.
  const SAMPLE_ADD = ['Sara', 'Noah', 'Iris', 'Leo'];

  const next = () => (step < STEPS.length - 1 ? setStep(step + 1) : router.replace('/(tabs)'));
  const back = () => (step > 0 ? setStep(step - 1) : router.back());

  // Filled segments: one per completed-or-current step (1-based).
  const filled = step + 1;

  const ctaTitle =
    step === STEPS.length - 1 ? 'Continue · assign treasurer' : 'Continue';

  return (
    <Screen scroll={false}>
      {/* Back chevron + segmented progress bar */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 4, marginBottom: 24 }}>
        <Pressable onPress={back} hitSlop={12} style={{ width: 28, height: 28, justifyContent: 'center' }}>
          <ChevronLeft size={26} color={colors.muted} />
        </Pressable>
        <View style={{ flexDirection: 'row', gap: 8, flex: 1 }}>
          {Array.from({ length: TOTAL_SEGMENTS }).map((_, i) => (
            <View
              key={i}
              style={{ flex: 1, height: 6, borderRadius: 999, backgroundColor: i < filled ? colors.sage : colors.well }}
            />
          ))}
        </View>
      </View>

      <AppText
        variant="meta"
        tone="muted"
        weight={700}
        style={{ letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 10 }}
      >
        Step {step + 1} · {STEPS[step]}
      </AppText>

      {step === 0 && (
        <>
          <AppText variant="titleLg" style={{ marginBottom: 6 }}>
            Name your trip
          </AppText>
          <AppText variant="body" tone="muted" style={{ marginBottom: 24 }}>
            Where are you all off to?
          </AppText>
          <Input label="Trip name" placeholder="Lisbon, slowly" value={name} onChangeText={setName} />
        </>
      )}

      {step === 1 && (
        <>
          <AppText variant="titleLg" style={{ marginBottom: 6 }}>
            Set the kitty
          </AppText>
          <AppText variant="body" tone="muted" style={{ marginBottom: 24 }}>
            How much should the shared pool hold?
          </AppText>
          <Input label="Kitty target" placeholder="1800" keyboardType="number-pad" value={target} onChangeText={setTarget} />
        </>
      )}

      {step === 2 && (
        <>
          <AppText variant="titleLg" style={{ marginBottom: 6 }}>
            Pick a currency
          </AppText>
          <AppText variant="body" tone="muted" style={{ marginBottom: 24 }}>
            Every figure reformats to match.
          </AppText>
          <Segmented<Currency>
            value={currency}
            onChange={setCurrency}
            options={[
              { label: '£ GBP', value: '£' },
              { label: '$ USD', value: '$' },
              { label: '€ EUR', value: '€' },
            ]}
          />
        </>
      )}

      {step === 3 && (
        <>
          <AppText variant="titleLg" style={{ marginBottom: 6 }}>
            Who's coming along?
          </AppText>
          <AppText variant="body" tone="muted" style={{ marginBottom: 22 }}>
            Add the friends sharing this trip.
          </AppText>

          {friends.map((f, i) => (
            <Card
              key={i}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 14,
                paddingVertical: 14,
                paddingHorizontal: 16,
                marginBottom: 14,
              }}
            >
              <Avatar initials={f.slice(0, 2).toUpperCase()} color={PALETTE[i % PALETTE.length]} size={44} />
              <AppText variant="section" style={{ fontSize: 18, flex: 1 }}>
                {f}
                {i === 0 ? <AppText variant="bodySm" tone="muted">{'  '}(you)</AppText> : null}
              </AppText>
              {i > 0 ? (
                <Pressable onPress={() => setFriends(friends.filter((_, x) => x !== i))} hitSlop={10}>
                  <X size={18} color={colors.dim} />
                </Pressable>
              ) : null}
            </Card>
          ))}

          {/* Dashed add row */}
          <Card
            onPress={() => {
              const next = SAMPLE_ADD[friends.length % SAMPLE_ADD.length];
              setFriends([...friends, next]);
            }}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 16,
              paddingVertical: 18,
              paddingHorizontal: 16,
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
            <AppText variant="section" style={{ fontSize: 17, flex: 1 }}>
              Add member or invite link
            </AppText>
          </Card>
        </>
      )}

      <View style={{ marginTop: 'auto', paddingTop: 32 }}>
        <Button
          title={ctaTitle}
          onPress={next}
          disabled={step === 0 && !name.trim()}
        />
      </View>
    </Screen>
  );
}
