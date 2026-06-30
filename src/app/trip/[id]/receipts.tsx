import { View } from 'react-native';
import { Maximize2, Plus } from 'lucide-react-native';

import { BackButton } from '@/components/ui/BackButton';
import { Card } from '@/components/ui/Card';
import { Screen } from '@/components/ui/Screen';
import { AppText } from '@/components/ui/Text';
import { useColors, useTheme } from '@/theme/ThemeProvider';
import { fonts, radius } from '@/theme/tokens';

const RECEIPTS = [
  { price: '£620', shade: 0 },
  { price: '£132', shade: 1 },
  { price: '£96', shade: 0 },
  { price: '£48', shade: 1 },
  { price: '£210', shade: 0 },
  { price: '£18.90', shade: 1 },
  { price: '£81', shade: 0 },
  { price: '£24', shade: 1 },
];

export default function Receipts() {
  const colors = useColors();
  const { isDark } = useTheme();

  // Striped placeholder fills — alternating warm/cool neutral, matching the mock.
  const tileBg = (shade: number) =>
    isDark
      ? shade === 0
        ? 'rgba(255,255,255,0.05)'
        : 'rgba(255,255,255,0.07)'
      : shade === 0
        ? 'rgba(59,62,71,0.05)'
        : 'rgba(59,62,71,0.08)';
  const stripeColor = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.5)';

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <BackButton />
          <AppText style={{ fontFamily: fonts.display, fontSize: 30, lineHeight: 36, color: colors.ink }}>
            Receipts
          </AppText>
        </View>
        <AppText variant="body" tone="muted">
          {RECEIPTS.length + 1} photos
        </AppText>
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        {RECEIPTS.map((r, i) => (
          <View
            key={i}
            style={{
              width: '31%',
              flexGrow: 1,
              aspectRatio: 0.74,
              borderRadius: radius.card,
              backgroundColor: tileBg(r.shade),
              overflow: 'hidden',
              justifyContent: 'flex-end',
              padding: 10,
            }}
          >
            <ReceiptStripes color={stripeColor} />
            <AppText variant="label" weight={600} tone="muted">
              {r.price}
            </AppText>
          </View>
        ))}

        <View
          style={{
            width: '31%',
            flexGrow: 1,
            aspectRatio: 0.74,
            borderRadius: radius.card,
            borderWidth: 1.5,
            borderColor: colors.dim,
            borderStyle: 'dashed',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
          }}
        >
          <Plus size={24} color={colors.muted} />
          <AppText variant="bodySm" tone="muted" weight={500}>
            Add
          </AppText>
        </View>
      </View>

      <Card style={{ marginTop: 16, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 16 }}>
        <View style={{ width: 38, height: 38, borderRadius: 11, backgroundColor: colors.duskBg, alignItems: 'center', justifyContent: 'center' }}>
          <Maximize2 size={18} color={colors.dusk} />
        </View>
        <AppText variant="body" tone="muted" style={{ flex: 1 }}>
          Tap any receipt to zoom · pinch to inspect line items
        </AppText>
      </Card>
    </Screen>
  );
}

/** Diagonal stripe overlay for the placeholder thumbnails. */
function ReceiptStripes({ color }: { color: string }) {
  return (
    <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}>
      {Array.from({ length: 9 }).map((_, i) => (
        <View
          key={i}
          style={{
            position: 'absolute',
            top: -40,
            bottom: -40,
            left: i * 22 - 30,
            width: 9,
            backgroundColor: color,
            transform: [{ rotate: '45deg' }],
          }}
        />
      ))}
    </View>
  );
}
