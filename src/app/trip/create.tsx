import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { useMutation } from 'convex/react';
import { ChevronLeft } from 'lucide-react-native';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Screen } from '@/components/ui/Screen';
import { Segmented } from '@/components/ui/Segmented';
import { AppText } from '@/components/ui/Text';
import { api } from '@/lib/api';
import { money } from '@/lib/format';
import { useRegisterForPush } from '@/lib/push';
import { round2 } from '@/lib/settle';
import type { Currency } from '@/data/types';
import { useColors } from '@/theme/ThemeProvider';

const STEPS = ['Name', 'Kitty', 'Currency', 'Review'];
// One segment per logical step so the bar matches the "STEP X" label.
const TOTAL_SEGMENTS = STEPS.length;

export default function CreateTrip() {
  const colors = useColors();
  const createTrip = useMutation(api.trips.create);
  const registerForPush = useRegisterForPush();

  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [target, setTarget] = useState('1800');
  const [currency, setCurrency] = useState<Currency>('£');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const kittyTarget = round2(parseFloat(target) || 0);
  const isLast = step === STEPS.length - 1;
  // Filled segments: one per completed-or-current step (1-based).
  const filled = step + 1;

  const back = () => (step > 0 ? setStep(step - 1) : router.back());

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const id = await createTrip({
        name: name.trim(),
        currency,
        kittyTarget,
        perPersonTarget: kittyTarget, // 1 member at creation; recomputed on join
      });
      void registerForPush();
      router.replace(`/trip/${id}`);
    } catch {
      setError('Could not create the trip. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const onCta = () => {
    if (isLast) submit();
    else setStep(step + 1);
  };

  const ctaDisabled =
    (step === 0 && !name.trim()) || (isLast && (!name.trim() || kittyTarget <= 0));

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
            Ready to set sail?
          </AppText>
          <AppText variant="body" tone="muted" style={{ marginBottom: 22 }}>
            Check the details — you can invite friends once it&apos;s created.
          </AppText>

          <Card style={{ padding: 18, marginBottom: 16, gap: 14 }}>
            <ReviewRow label="Trip" value={name.trim() || '—'} />
            <ReviewRow label="Kitty target" value={money(kittyTarget, currency)} />
            <ReviewRow label="Currency" value={currency} />
          </Card>

          <View style={{ gap: 8 }}>
            <AppText variant="bodySm" tone="muted">
              • You&apos;re the treasurer.
            </AppText>
            <AppText variant="bodySm" tone="muted">
              • Invite friends after creating — they chip into the kitty.
            </AppText>
          </View>

          {error ? (
            <AppText variant="bodySm" style={{ color: colors.terracotta, marginTop: 16 }}>
              {error}
            </AppText>
          ) : null}
        </>
      )}

      <View style={{ marginTop: 'auto', paddingTop: 32 }}>
        <Button
          title={isLast ? 'Create trip' : 'Continue'}
          onPress={onCta}
          loading={busy}
          disabled={ctaDisabled}
        />
      </View>
    </Screen>
  );
}

function ReviewRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
      <AppText variant="bodySm" tone="muted">
        {label}
      </AppText>
      <AppText variant="body" weight={600}>
        {value}
      </AppText>
    </View>
  );
}
