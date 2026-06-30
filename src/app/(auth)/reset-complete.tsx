import { router } from 'expo-router';
import { Check } from 'lucide-react-native';

import { Button } from '@/components/ui/Button';
import { CenteredState } from '@/components/ui/CenteredState';
import { useColors } from '@/theme/ThemeProvider';

export default function ResetComplete() {
  const colors = useColors();
  return (
    <CenteredState
      icon={<Check size={44} color={colors.sage} strokeWidth={2.5} />}
      iconBg={colors.sageBg}
      title="Password updated"
      body="You're all set and signed in. Your kitty and balances are right where you left them."
    >
      <Button title="Continue to Tide" onPress={() => router.replace('/(tabs)')} />
    </CenteredState>
  );
}
