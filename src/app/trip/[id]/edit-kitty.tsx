import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useMutation, useQuery } from 'convex/react';
import { X } from 'lucide-react-native';

import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Screen } from '@/components/ui/Screen';
import { AppText } from '@/components/ui/Text';
import { perPersonFromTarget } from '@/lib/kitty';
import { api, type Id } from '@/lib/api';
import { money } from '@/lib/format';
import { round2 } from '@/lib/settle';
import { useColors } from '@/theme/ThemeProvider';

export default function EditKitty() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const tripId = id as Id<'trips'>;

  const data = useQuery(api.trips.get, { tripId });
  const updateKittyTarget = useMutation(api.trips.updateKittyTarget);

  const [targetStr, setTargetStr] = useState<string | null>(null);

  if (!data) {
    return (
      <Screen>
        <Header onClose={() => router.back()} />
        <AppText variant="body" tone="muted">Loading…</AppText>
      </Screen>
    );
  }

  const { trip, members, currentUserId } = data;
  const isTreasurer =
    members.find((m) => m.userId === currentUserId)?.role === 'treasurer';

  if (!isTreasurer) {
    return (
      <Screen>
        <Header onClose={() => router.back()} />
        <AppText variant="body" tone="muted">
          Only the treasurer can edit the kitty target.
        </AppText>
      </Screen>
    );
  }

  // Initialize the field from the current target on first render with data.
  const value = targetStr ?? String(trip.kittyTarget);
  const target = round2(parseFloat(value) || 0);
  const perPerson = perPersonFromTarget(target, members.length);

  const save = async () => {
    await updateKittyTarget({ tripId, kittyTarget: target });
    router.back();
  };

  return (
    <Screen>
      <Header onClose={() => router.back()} title="Edit kitty target" />
      <AppText variant="body" tone="muted" style={{ marginBottom: 24 }}>
        How much should the shared pool hold?
      </AppText>
      <Input
        label="Kitty target"
        placeholder="1800"
        keyboardType="number-pad"
        value={value}
        onChangeText={setTargetStr}
      />
      <AppText variant="bodySm" tone="muted" style={{ marginTop: 14 }}>
        {money(perPerson, trip.currency)} each · split across {members.length}
      </AppText>
      <View style={{ marginTop: 'auto', paddingTop: 32 }}>
        <Button title="Save" onPress={save} disabled={target <= 0} />
      </View>
    </Screen>
  );
}

function Header({ onClose, title }: { onClose: () => void; title?: string }) {
  const colors = useColors();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
      <AppText variant="title">{title ?? 'Edit kitty target'}</AppText>
      <Pressable onPress={onClose} hitSlop={12}>
        <X size={24} color={colors.muted} />
      </Pressable>
    </View>
  );
}
