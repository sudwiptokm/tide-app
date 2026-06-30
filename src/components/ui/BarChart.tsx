import { View } from 'react-native';

import { useColors } from '@/theme/ThemeProvider';
import { AppText } from './Text';

type Bar = { label: string; amount: number; color?: string };

export function BarChart({
  data,
  height = 140,
  color,
  highlightIndex,
  highlightColor,
}: {
  data: Bar[];
  height?: number;
  color?: string;
  highlightIndex?: number;
  highlightColor?: string;
}) {
  const colors = useColors();
  const max = Math.max(...data.map((d) => d.amount), 1);
  const c = color ?? colors.sage;
  const hi = highlightColor ?? colors.terracotta;

  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', height, gap: 8 }}>
      {data.map((d, i) => {
        const barColor = d.color ?? (i === highlightIndex ? hi : c);
        return (
        <View key={`${d.label}-${i}`} style={{ flex: 1, alignItems: 'center', gap: 6 }}>
          <View style={{ flex: 1, width: '100%', justifyContent: 'flex-end' }}>
            <View
              style={{
                height: `${Math.max((d.amount / max) * 100, 2)}%`,
                backgroundColor: d.amount > 0 ? barColor : colors.well,
                borderRadius: 8,
                minHeight: 4,
              }}
            />
          </View>
          <AppText variant="meta" tone="dim">
            {d.label}
          </AppText>
        </View>
        );
      })}
    </View>
  );
}
