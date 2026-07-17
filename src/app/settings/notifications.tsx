import { Switch, View } from 'react-native';
import { ArrowUp, Waves } from 'lucide-react-native';
import { useMutation, useQuery } from 'convex/react';

import { Avatar } from '@/components/ui/Avatar';
import { BackButton } from '@/components/ui/BackButton';
import { Card } from '@/components/ui/Card';
import { Screen } from '@/components/ui/Screen';
import { AppText } from '@/components/ui/Text';
import { api } from '@/lib/api';
import { useRegisterForPush } from '@/lib/push';
import { useColors } from '@/theme/ThemeProvider';
import { radius } from '@/theme/tokens';

export default function Notifications() {
  const colors = useColors();
  const feed = useQuery(api.notifications.feed, {});
  const me = useQuery(api.users.current);
  const clearPushToken = useMutation(api.users.clearPushToken);
  const registerForPush = useRegisterForPush();
  const pushOn = me?.pushToken != null;

  const togglePush = async (value: boolean) => {
    if (value) await registerForPush();
    else await clearPushToken();
  };

  return (
    <Screen>
      <BackButton />
      <AppText variant="title" style={{ marginTop: 8, marginBottom: 16 }}>
        Notifications
      </AppText>

      <Card padded={false} style={{ marginBottom: 18 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 15 }}>
          <AppText variant="body" weight={500}>
            Push notifications
          </AppText>
          <Switch value={pushOn} onValueChange={togglePush} />
        </View>
      </Card>

      {feed === undefined ? (
        <AppText variant="body" tone="muted">
          Loading…
        </AppText>
      ) : feed.length === 0 ? (
        <View style={{ marginTop: 40, alignItems: 'center' }}>
          <AppText variant="body" tone="muted" center>
            Nothing needs you right now. We'll nudge you gently when something does.
          </AppText>
        </View>
      ) : (
        <View style={{ gap: 10 }}>
          {feed.map((n) => (
            <NotifCard key={n.id} item={n} />
          ))}
        </View>
      )}
    </Screen>
  );
}

type Item = NonNullable<ReturnType<typeof useQuery<typeof api.notifications.feed>>>[number];

function NotifCard({ item }: { item: Item }) {
  const colors = useColors();
  const isLow = item.accent === 'terracotta';

  return (
    <View
      style={{
        flexDirection: 'row',
        gap: 12,
        padding: 14,
        borderRadius: 18,
        backgroundColor: isLow ? colors.terraBg : colors.card,
        borderWidth: 1,
        borderColor: isLow ? colors.terracotta + '33' : colors.cardBorder,
        opacity: item.kind === 'activity' ? 0.8 : 1,
      }}
    >
      <Glyph item={item} />
      <View style={{ flex: 1 }}>
        <AppText variant="bodySm" weight={600}>
          {item.title}
        </AppText>
        {item.sub ? (
          <AppText variant="meta" style={{ marginTop: 2, color: isLow ? colors.terracotta : colors.muted }}>
            {item.sub}
          </AppText>
        ) : null}
        <AppText variant="meta" tone="dim" style={{ marginTop: 4 }}>
          {timeAgo(item.createdAt)}
        </AppText>
      </View>
    </View>
  );
}

function Glyph({ item }: { item: Item }) {
  const colors = useColors();
  if (item.avatar) {
    return <Avatar initials={item.avatar.initials} color={item.avatar.color} size={34} />;
  }
  const bg = item.accent === 'terracotta' ? colors.terracotta : colors.sage;
  return (
    <View style={{ width: 34, height: 34, borderRadius: radius.pill, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      {item.glyph === 'wave' ? (
        <Waves size={16} color={colors.onInk} />
      ) : (
        <ArrowUp size={16} color={colors.onSage} />
      )}
    </View>
  );
}

function timeAgo(ms: number): string {
  const diff = Date.now() - ms;
  const sec = Math.floor(diff / 1000);
  if (sec < 60) return 'just now';
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const day = Math.floor(hr / 24);
  if (day === 1) return 'Yesterday';
  return `${day}d ago`;
}
