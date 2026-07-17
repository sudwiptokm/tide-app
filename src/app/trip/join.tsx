import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useMutation, useQuery } from 'convex/react';
import * as Clipboard from 'expo-clipboard';
import { ArrowUp, Plus } from 'lucide-react-native';

import { Avatar } from '@/components/ui/Avatar';
import { BackButton } from '@/components/ui/BackButton';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Screen } from '@/components/ui/Screen';
import { AppText } from '@/components/ui/Text';
import { api } from '@/lib/api';
import { extractInviteCode } from '@/lib/deeplink';
import { money } from '@/lib/format';
import { useRegisterForPush } from '@/lib/push';
import { useColors } from '@/theme/ThemeProvider';
import { radius } from '@/theme/tokens';

function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] ?? s[v] ?? s[0]);
}

export default function JoinTrip() {
  const colors = useColors();
  const params = useLocalSearchParams<{ code?: string }>();
  // The screen is reached via an invite link carrying the code; allow a manual
  // fallback if it is missing.
  const [typed, setTyped] = useState('');
  const [pasteHint, setPasteHint] = useState('');
  const code = (params.code ?? typed).trim().toUpperCase();
  const [busy, setBusy] = useState(false);

  const preview = useQuery(api.trips.preview, code.length >= 4 ? { inviteCode: code } : 'skip');
  const joinTrip = useMutation(api.trips.join);
  const registerForPush = useRegisterForPush();

  const notFound = code.length >= 4 && preview === null;

  const onJoin = async () => {
    if (!preview) return;
    setBusy(true);
    try {
      const tripId = await joinTrip({ inviteCode: code });
      void registerForPush();
      router.replace(`/trip/${tripId}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen gradient>
      <BackButton />

      {/* No valid code yet → ask for one (fallback when not deep-linked). */}
      {!preview && !params.code ? (
        <>
          <AppText variant="titleLg" style={{ marginTop: 12, marginBottom: 6 }}>
            Join a trip
          </AppText>
          <AppText variant="body" tone="muted" style={{ marginBottom: 18 }}>
            Pop in the invite code your friend shared.
          </AppText>
          <Input
            label="Invite code"
            placeholder="LISBON"
            autoCapitalize="characters"
            value={typed}
            onChangeText={setTyped}
            error={notFound ? "We can't find that code. Double-check it with your friend." : ''}
          />
          <Pressable
            onPress={async () => {
              const t = await Clipboard.getStringAsync();
              const c = extractInviteCode(t ?? '');
              if (c) {
                setTyped(c);
                setPasteHint('');
              } else {
                setPasteHint('No code found on your clipboard.');
              }
            }}
            style={{ marginTop: 14, alignSelf: 'flex-start' }}
            hitSlop={8}
          >
            <AppText variant="body" tone="dusk" weight={600}>
              Paste code
            </AppText>
          </Pressable>
          {pasteHint ? (
            <AppText variant="bodySm" tone="muted" style={{ marginTop: 8 }}>
              {pasteHint}
            </AppText>
          ) : null}
        </>
      ) : null}

      {preview && !preview.alreadyMember ? (
        <View style={{ marginTop: 8 }}>
          {/* invited-by pill */}
          <View style={{ alignItems: 'center' }}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 8,
                backgroundColor: colors.card,
                borderWidth: 1,
                borderColor: colors.cardBorder,
                borderRadius: radius.pill,
                paddingVertical: 7,
                paddingHorizontal: 14,
              }}
            >
              <Avatar
                initials={preview.members[0]?.initials ?? '·'}
                color={preview.members[0]?.avatarColor ?? colors.terracotta}
                imageUrl={preview.members[0]?.imageUrl}
                size={22}
              />
              <AppText variant="label" tone="muted" weight={600}>
                {preview.inviterName} invited you
              </AppText>
            </View>
          </View>

          <AppText variant="titleLg" center style={{ marginTop: 20, marginBottom: 10, lineHeight: 38 }}>
            Come split{'\n'}{preview.name}
          </AppText>
          <AppText variant="body" tone="muted" center style={{ marginBottom: 24, paddingHorizontal: 12 }}>
            Join the kitty and Tide keeps everyone fair — no awkward maths.
          </AppText>

          {/* trip preview card */}
          <Card elevated style={{ padding: 20 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <View style={{ flex: 1, paddingRight: 10 }}>
                <AppText variant="titleLg" style={{ fontSize: 22 }}>
                  {preview.name}
                </AppText>
                <AppText variant="bodySm" tone="muted" style={{ marginTop: 4 }}>
                  {preview.memberCount} {preview.memberCount === 1 ? 'member' : 'members'}
                </AppText>
              </View>
              <View
                style={{
                  backgroundColor: preview.status === 'Active' ? colors.sageBg : colors.well,
                  borderRadius: radius.pill,
                  paddingVertical: 5,
                  paddingHorizontal: 12,
                }}
              >
                <AppText variant="meta" weight={700} style={{ color: preview.status === 'Active' ? colors.sage : colors.muted }}>
                  {preview.status}
                </AppText>
              </View>
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 18 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                {preview.members.slice(0, 5).map((m, i) => (
                  <View key={i} style={{ marginLeft: i === 0 ? 0 : -8, borderWidth: 2, borderColor: colors.card, borderRadius: 999 }}>
                    <Avatar initials={m.initials} color={m.avatarColor} imageUrl={m.imageUrl} size={30} />
                  </View>
                ))}
                {/* dashed "+" placeholder for the seat you'll take */}
                <View
                  style={{
                    marginLeft: -8,
                    width: 30,
                    height: 30,
                    borderRadius: 999,
                    borderWidth: 1.5,
                    borderStyle: 'dashed',
                    borderColor: colors.dim,
                    backgroundColor: colors.card,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Plus size={14} color={colors.dim} />
                </View>
              </View>
              <AppText variant="bodySm" tone="muted" style={{ flex: 1 }}>
                {preview.memberCount} in · you'll be the {ordinal(preview.memberCount + 1)}
              </AppText>
            </View>
          </Card>

          {/* buy-in callout */}
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              backgroundColor: colors.duskBg,
              borderRadius: radius.input,
              padding: 16,
              marginTop: 14,
            }}
          >
            <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.dusk, alignItems: 'center', justifyContent: 'center' }}>
              <ArrowUp size={18} color={colors.onInk} />
            </View>
            <AppText variant="bodySm" tone="dusk" style={{ flex: 1 }}>
              Buy-in is{' '}
              <AppText variant="bodySm" tone="dusk" weight={700}>
                {money(preview.buyIn, preview.currency)}
              </AppText>{' '}
              into the shared kitty — chip in any time before you go.
            </AppText>
          </View>

          <View style={{ marginTop: 28 }}>
            <Button title="Join trip" onPress={onJoin} loading={busy} />
            <Pressable onPress={() => router.back()} style={{ marginTop: 16, alignItems: 'center' }}>
              <AppText variant="bodySm" tone="muted" weight={600}>
                Maybe later
              </AppText>
            </Pressable>
          </View>
        </View>
      ) : null}

      {preview?.alreadyMember ? (
        <View style={{ marginTop: 24 }}>
          <Card style={{ alignItems: 'center', paddingVertical: 22 }}>
            <AppText variant="body" weight={600} style={{ marginBottom: 4 }}>
              You're already in {preview.name}
            </AppText>
            <AppText variant="bodySm" tone="muted" center style={{ marginBottom: 16 }}>
              No need to join again — jump back in.
            </AppText>
            <Button title="Open trip" onPress={() => router.replace(`/trip/${preview.tripId}`)} />
          </Card>
        </View>
      ) : null}
    </Screen>
  );
}
