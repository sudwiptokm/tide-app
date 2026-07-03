import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useQuery } from 'convex/react';
import { Search } from 'lucide-react-native';

import { BackButton } from '@/components/ui/BackButton';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Screen } from '@/components/ui/Screen';
import { AppText } from '@/components/ui/Text';
import { api } from '@/lib/api';
import { useColors } from '@/theme/ThemeProvider';
import { radius } from '@/theme/tokens';

function fmtDate(ms: number): string {
  return new Date(ms).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

type Trip = NonNullable<ReturnType<typeof useQuery<typeof api.trips.myTrips>>>[number];

export default function AllTrips() {
  const colors = useColors();
  const trips = useQuery(api.trips.myTrips);
  const [q, setQ] = useState('');

  const filtered = useMemo(() => {
    const ordered = [...(trips ?? [])].sort((a, b) => b._creationTime - a._creationTime);
    const term = q.trim().toLowerCase();
    if (!term) return ordered;
    return ordered.filter((t) => t.name.toLowerCase().includes(term));
  }, [trips, q]);

  return (
    <Screen gradient>
      <BackButton />

      <AppText variant="titleLg" style={{ marginTop: 12, marginBottom: 16 }}>
        All trips
      </AppText>

      <Input
        placeholder="Search by name"
        value={q}
        onChangeText={setQ}
        autoCapitalize="none"
        autoCorrect={false}
        right={<Search size={18} color={colors.dim} />}
      />

      <View style={{ marginTop: 20 }}>
        {trips === undefined ? null : filtered.length === 0 ? (
          <AppText variant="body" tone="muted" center style={{ marginTop: 40 }}>
            {q.trim() ? `No trips match “${q.trim()}”` : 'No trips yet.'}
          </AppText>
        ) : (
          filtered.map((t) => (
            <TripRow key={t._id} trip={t} onPress={() => router.push(`/trip/${t._id}`)} />
          ))
        )}
      </View>
    </Screen>
  );
}

function TripRow({ trip, onPress }: { trip: Trip; onPress: () => void }) {
  const colors = useColors();
  return (
    <Card onPress={onPress} elevated style={{ marginBottom: 12, padding: 18 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <View style={{ flex: 1, paddingRight: 12 }}>
          <AppText variant="titleLg" style={{ fontSize: 20 }}>
            {trip.name}
          </AppText>
          <AppText variant="bodySm" tone="muted" style={{ marginTop: 4 }}>
            Created {fmtDate(trip._creationTime)} · {trip.memberCount}{' '}
            {trip.memberCount === 1 ? 'member' : 'members'}
          </AppText>
        </View>
        <View
          style={{
            backgroundColor: trip.settled ? colors.well : colors.sageBg,
            borderRadius: radius.pill,
            paddingVertical: 6,
            paddingHorizontal: 13,
          }}
        >
          <AppText
            variant="meta"
            weight={700}
            style={{ color: trip.settled ? colors.muted : colors.sage }}
          >
            {trip.settled ? 'Settled' : 'Active'}
          </AppText>
        </View>
      </View>
    </Card>
  );
}
