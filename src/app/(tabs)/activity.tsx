import { View } from 'react-native';
import { useQuery } from 'convex/react';

import { Avatar } from '@/components/ui/Avatar';
import { Screen } from '@/components/ui/Screen';
import { AppText } from '@/components/ui/Text';
import { api } from '@/lib/api';
import { useColors } from '@/theme/ThemeProvider';

export default function ActivityFeed() {
  const colors = useColors();
  const activity = useQuery(api.activity.list, {});

  if (activity === undefined) {
    return (
      <Screen bottomInset={96}>
        <AppText variant="titleLg" style={{ marginTop: 8, marginBottom: 18 }}>
          Activity
        </AppText>
        <AppText variant="body" tone="muted">
          Loading…
        </AppText>
      </Screen>
    );
  }

  if (activity.length === 0) {
    return (
      <Screen bottomInset={96}>
        <AppText variant="titleLg" style={{ marginTop: 8, marginBottom: 8 }}>
          Activity
        </AppText>
        <AppText variant="body" tone="muted">
          Nothing here yet — log an expense or chip in to get started.
        </AppText>
      </Screen>
    );
  }

  return (
    <Screen bottomInset={96}>
      <AppText variant="titleLg" style={{ marginTop: 8, marginBottom: 8 }}>
        Activity
      </AppText>

      <View>
        {activity.map((a) => (
          <View
            key={a._id}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 14,
              paddingVertical: 18,
              borderBottomWidth: 1,
              borderBottomColor: colors.hairline,
            }}
          >
            <Avatar initials={a.actorInitials} color={a.actorColor} size={44} />
            <View style={{ flex: 1 }}>
              <AppText variant="body" style={{ marginBottom: 2 }}>
                <AppText variant="body" weight={700}>
                  {a.actorName}
                </AppText>{' '}
                {a.text}
              </AppText>
              <AppText variant="bodySm" tone="dim">
                {timeAgo(a._creationTime)}
              </AppText>
            </View>
          </View>
        ))}
      </View>
    </Screen>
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
  return `${day}d ago`;
}
