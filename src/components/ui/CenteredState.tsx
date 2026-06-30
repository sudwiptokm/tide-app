import { type ReactNode } from 'react';
import { View } from 'react-native';

import { Breathe } from './Breathe';
import { Screen } from './Screen';
import { AppText } from './Text';
import { useColors } from '@/theme/ThemeProvider';

type Props = {
  icon: ReactNode;
  iconBg?: string;
  title: string;
  body?: string;
  children?: ReactNode;
};

/** Shared confirmation / empty-state layout — circle icon, title, body, CTAs. */
export function CenteredState({ icon, iconBg, title, body, children }: Props) {
  const colors = useColors();
  return (
    <Screen gradient scroll={false} contentStyle={{ justifyContent: 'center', alignItems: 'center' }}>
      <View style={{ width: 96, height: 96, alignItems: 'center', justifyContent: 'center', marginBottom: 24 }}>
        <Breathe
          scaleFrom={0.9}
          scaleTo={1.25}
          opacityFrom={0.6}
          opacityTo={0}
          duration={2600}
          style={{ position: 'absolute' }}
        >
          <View style={{ width: 96, height: 96, borderRadius: 48, borderWidth: 1.5, borderColor: colors.sage }} />
        </Breathe>
        <Breathe scaleTo={1.05} duration={3000}>
          <View
            style={{
              width: 96,
              height: 96,
              borderRadius: 48,
              backgroundColor: iconBg ?? colors.sageBg,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {icon}
          </View>
        </Breathe>
      </View>
      <AppText variant="title" center style={{ marginBottom: 10 }}>
        {title}
      </AppText>
      {body ? (
        <AppText variant="body" tone="muted" center style={{ marginBottom: 28, maxWidth: 300 }}>
          {body}
        </AppText>
      ) : null}
      <View style={{ alignSelf: 'stretch', gap: 12 }}>{children}</View>
    </Screen>
  );
}
