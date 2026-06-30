import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { useMutation, useQuery } from 'convex/react';
import { Camera, Check } from 'lucide-react-native';

import { api } from '@/lib/api';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Screen } from '@/components/ui/Screen';
import { AppText } from '@/components/ui/Text';
import { useColors } from '@/theme/ThemeProvider';

const SWATCHES = ['#B0623C', '#4F7E63', '#5E739A', '#B68F38', '#B58AAE'];

export default function EditProfile() {
  const colors = useColors();
  const me = useQuery(api.users.current, {});
  const updateProfile = useMutation(api.users.updateProfile);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [handle, setHandle] = useState('');
  const [color, setColor] = useState('#4F7E63');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (me) {
      setName(me.displayName);
      setEmail(me.email ?? '');
      setHandle(me.payHandle ?? '');
      setColor(me.avatarColor);
    }
  }, [me]);

  const save = async () => {
    setBusy(true);
    try {
      await updateProfile({ displayName: name, avatarColor: color, payHandle: handle });
      router.back();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <Pressable onPress={() => router.back()} hitSlop={8}>
          <AppText variant="label" tone="muted" weight={600}>
            Cancel
          </AppText>
        </Pressable>
        <AppText variant="section" style={{ fontSize: 18 }}>
          Edit profile
        </AppText>
        <Pressable onPress={save} disabled={busy} hitSlop={8}>
          <AppText variant="label" weight={700} style={{ color: colors.dusk }}>
            Save
          </AppText>
        </Pressable>
      </View>

      <View style={{ alignItems: 'center', marginBottom: 22 }}>
        <View>
          <Avatar initials={me?.initials ?? '?'} color={color} size={88} />
          <View style={{ position: 'absolute', bottom: 0, right: 0, width: 30, height: 30, borderRadius: 15, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.bg }}>
            <Camera size={15} color={colors.onInk} />
          </View>
        </View>
      </View>

      <View style={{ flexDirection: 'row', gap: 12, justifyContent: 'center', marginBottom: 24 }}>
        {SWATCHES.map((s) => (
          <Pressable key={s} onPress={() => setColor(s)} style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: s, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: color === s ? colors.ink : 'transparent' }}>
            {color === s ? <Check size={16} color="#fff" strokeWidth={3} /> : null}
          </Pressable>
        ))}
      </View>

      <View style={{ gap: 14 }}>
        <Input label="Full name" value={name} onChangeText={setName} />
        <Input label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
        <Input
          label="How friends settle with you"
          placeholder="@maraq · Monzo"
          value={handle}
          onChangeText={setHandle}
          autoCapitalize="none"
          right={
            <AppText variant="bodySm" tone="muted">
              Shown on Settle up
            </AppText>
          }
        />
      </View>

      <View style={{ marginTop: 24 }}>
        <Button title="Save changes" onPress={save} loading={busy} />
      </View>
    </Screen>
  );
}
