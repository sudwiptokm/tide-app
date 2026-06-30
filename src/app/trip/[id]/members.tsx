import { Pressable, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Plus } from 'lucide-react-native';
import { useQuery } from 'convex/react';

import { Avatar } from '@/components/ui/Avatar';
import { BackButton } from '@/components/ui/BackButton';
import { Card } from '@/components/ui/Card';
import { Screen } from '@/components/ui/Screen';
import { AppText } from '@/components/ui/Text';
import { api, type Id } from '@/lib/api';
import { labelFor } from '@/lib/derive';
import { money } from '@/lib/format';
import { useColors } from '@/theme/ThemeProvider';
import { fonts, radius } from '@/theme/tokens';

export default function Members() {
  const colors = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const tripId = id as Id<'trips'>;
  const data = useQuery(api.trips.get, { tripId });

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 14 }}>
        <BackButton />
        <AppText variant="titleLg">Members</AppText>
      </View>

      {data === undefined ? (
        <AppText variant="body" tone="muted">
          Loading…
        </AppText>
      ) : (
        <View style={{ gap: 12 }}>
          {data.members.map((m) => {
            const net = m.net;
            const label = labelFor(net);
            const kind = label === 'to receive' ? 'receive' : label === 'to chip in' ? 'chipIn' : 'even';
            const amountColor =
              kind === 'receive' ? colors.sage : kind === 'chipIn' ? colors.terracotta : colors.dim;

            return (
              <Card
                key={m.userId}
                onPress={() => router.push(`/trip/${id}/member/${m.userId}`)}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 16 }}
              >
                <Avatar
                  initials={m.initials}
                  color={m.avatarColor}
                  imageUrl={m.imageUrl}
                  size={52}
                  treasurer={m.role === 'treasurer'}
                />
                <View style={{ flex: 1, gap: 2 }}>
                  <AppText variant="body" weight={600} style={{ fontSize: 17 }}>
                    {m.displayName}
                  </AppText>
                  <AppText variant="bodySm" tone="muted">
                    {m.role === 'treasurer' ? 'Treasurer' : 'Member'}
                  </AppText>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 2 }}>
                  <AppText
                    style={{ fontFamily: fonts.display, fontSize: 21, letterSpacing: -0.3, color: amountColor }}
                  >
                    {money(Math.abs(net), data.trip.currency)}
                  </AppText>
                  <AppText variant="bodySm" weight={600} style={{ color: amountColor }}>
                    {label === 'all even' ? 'all even' : label}
                  </AppText>
                </View>
              </Card>
            );
          })}

          <Pressable
            onPress={() => router.push(`/trip/${id}/invite`)}
            style={({ pressed }) => ({
              marginTop: 8,
              borderRadius: radius.pill,
              borderWidth: 1.5,
              borderColor: colors.dusk,
              borderStyle: 'dashed',
              paddingVertical: 18,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <Plus size={20} color={colors.dusk} />
            <AppText variant="body" weight={600} tone="dusk">
              Invite member · share link
            </AppText>
          </Pressable>
        </View>
      )}
    </Screen>
  );
}
