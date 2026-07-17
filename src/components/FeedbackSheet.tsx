import { useState } from 'react';
import { Modal, Pressable, View } from 'react-native';
import Constants from 'expo-constants';
import * as StoreReview from 'expo-store-review';
import { useMutation } from 'convex/react';

import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { AppText } from '@/components/ui/Text';
import { api, type Id } from '@/lib/api';
import { useColors } from '@/theme/ThemeProvider';
import { radius } from '@/theme/tokens';

type Props = {
  visible: boolean;
  tripId?: Id<'trips'>;
  onClose: () => void;
};

const APP_VERSION = Constants.expoConfig?.version;

export function FeedbackSheet({ visible, tripId, onClose }: Props) {
  const colors = useColors();
  const submit = useMutation(api.feedback.submit);
  const markSeen = useMutation(api.users.markFeedbackSeen);

  const [stage, setStage] = useState<'choose' | 'text' | 'done'>('choose');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reset = () => {
    setStage('choose');
    setMessage('');
    setBusy(false);
    setError(null);
  };

  // Dismiss without a completed submit — still flag so the once-ever prompt
  // never re-fires. 'done' already flagged inside submit(); the happy path
  // flags there too, so only guard against re-flagging on 'done'.
  const dismiss = () => {
    if (stage !== 'done') markSeen().catch(() => {});
    reset();
    onClose();
  };

  const onHappy = async () => {
    setBusy(true);
    setError(null);
    try {
      await submit({ sentiment: 'happy', tripId, appVersion: APP_VERSION });
      if (await StoreReview.isAvailableAsync()) {
        await StoreReview.requestReview();
      }
      reset();
      onClose();
    } catch {
      setBusy(false);
      setError('Could not send — try again.');
    }
  };

  const onSendUnhappy = async () => {
    setBusy(true);
    setError(null);
    try {
      await submit({
        sentiment: 'unhappy',
        message: message.trim() || undefined,
        tripId,
        appVersion: APP_VERSION,
      });
      setBusy(false);
      setStage('done');
    } catch {
      setBusy(false);
      setError('Could not send — try again.');
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={dismiss}>
      <Pressable
        style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.35)' }}
        onPress={dismiss}
      >
        {/* Stop propagation so taps inside the sheet don't dismiss it. */}
        <Pressable
          onPress={() => {}}
          style={{
            backgroundColor: colors.bg,
            borderTopLeftRadius: radius.card,
            borderTopRightRadius: radius.card,
            padding: 24,
            paddingBottom: 36,
            gap: 16,
          }}
        >
          {stage === 'choose' && (
            <>
              <AppText variant="titleLg" center>
                How was settling up on Tide?
              </AppText>
              <View style={{ gap: 12 }}>
                <Button title="🙂  Good" variant="sage" onPress={onHappy} loading={busy} />
                <Button
                  title="🙁  Not great"
                  variant="secondary"
                  onPress={() => setStage('text')}
                  disabled={busy}
                />
              </View>
            </>
          )}

          {stage === 'text' && (
            <>
              <AppText variant="titleLg" center>
                What would you change?
              </AppText>
              <Input
                placeholder="Tell us what felt off…"
                multiline
                value={message}
                onChangeText={setMessage}
                style={{ minHeight: 96, textAlignVertical: 'top' }}
              />
              <Button title="Send" onPress={onSendUnhappy} loading={busy} />
            </>
          )}

          {stage === 'done' && (
            <>
              <AppText variant="titleLg" center>
                Thanks — we read every one.
              </AppText>
              <Button
                title="Close"
                variant="secondary"
                onPress={() => {
                  reset();
                  onClose();
                }}
              />
            </>
          )}

          {error ? (
            <AppText variant="meta" center style={{ color: colors.terracotta }}>
              {error}
            </AppText>
          ) : null}
        </Pressable>
      </Pressable>
    </Modal>
  );
}
