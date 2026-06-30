import { Image, View } from 'react-native';
import { Crown } from 'lucide-react-native';

import { fonts } from '@/theme/tokens';
import { AppText } from './Text';

type Props = {
  initials: string;
  color: string;
  imageUrl?: string | null;
  size?: number;
  treasurer?: boolean;
};

export function Avatar({ initials, color, imageUrl, size = 40, treasurer = false }: Props) {
  return (
    <View style={{ width: size, height: size }}>
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: color,
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
        }}
      >
        {imageUrl ? (
          <Image source={{ uri: imageUrl }} style={{ width: size, height: size }} />
        ) : (
          <AppText
            style={{
              fontFamily: fonts.uiSemibold,
              fontSize: size * 0.36,
              color: '#FBF7F0',
            }}
          >
            {initials}
          </AppText>
        )}
      </View>
      {treasurer ? (
        <View
          style={{
            position: 'absolute',
            top: -4,
            right: -4,
            backgroundColor: '#B68F38',
            borderRadius: 999,
            width: size * 0.42,
            height: size * 0.42,
            alignItems: 'center',
            justifyContent: 'center',
            borderWidth: 1.5,
            borderColor: '#FCF8F2',
          }}
        >
          <Crown size={size * 0.24} color="#FBF7F0" fill="#FBF7F0" />
        </View>
      ) : null}
    </View>
  );
}
