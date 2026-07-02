import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { Bed, Car, UtensilsCrossed, Ticket } from 'lucide-react-native';

import { AppText } from '@/components/ui/Text';
import type { Category, Currency } from '@/data/types';
import { money } from '@/lib/format';
import { useColors } from '@/theme/ThemeProvider';
import { categoryColors } from '@/theme/tokens';

const ICONS: Record<Category, any> = {
  Stay: Bed,
  Travel: Car,
  Food: UtensilsCrossed,
  Activity: Ticket,
};

type Props = {
  id: string;
  title: string;
  category: Category;
  amount: number;
  payerName?: string;
  splitNote?: string;
  currency: Currency;
  first?: boolean;
};

export function ExpenseRow({ id, title, category, amount, payerName, splitNote, currency, first }: Props) {
  const colors = useColors();
  const Icon = ICONS[category];
  const cat = categoryColors[category];

  return (
    <Pressable
      onPress={() => router.push(`/expense/${id}`)}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingVertical: 13,
        paddingHorizontal: 15,
        borderTopWidth: first ? 0 : 1,
        borderTopColor: colors.hairline,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <View
        style={{
          width: 40,
          height: 40,
          borderRadius: 12,
          backgroundColor: cat + '22',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon size={18} color={cat} />
      </View>
      <View style={{ flex: 1 }}>
        <AppText variant="bodySm" weight={600} numberOfLines={1}>
          {title}
        </AppText>
        <AppText variant="meta" tone="muted">
          {payerName ? `Logged by ${payerName} · ` : ''}
          {splitNote}
        </AppText>
      </View>
      <AppText variant="money" style={{ fontSize: 15 }}>
        {money(amount, currency)}
      </AppText>
    </Pressable>
  );
}
