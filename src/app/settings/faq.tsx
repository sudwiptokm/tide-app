import { useState } from 'react';
import { Linking, Platform, View } from 'react-native';
import Constants from 'expo-constants';

import { Accordion } from '@/components/ui/Accordion';
import { BackButton } from '@/components/ui/BackButton';
import { Button } from '@/components/ui/Button';
import { Screen } from '@/components/ui/Screen';
import { AppText } from '@/components/ui/Text';
import { FAQ } from '@/content/faq';
import { buildSupportMailto } from '@/lib/support';

export default function Faq() {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  const contactSupport = () => {
    const url = buildSupportMailto({ version: Constants.expoConfig?.version, platform: Platform.OS });
    Linking.openURL(url).catch(() => {
      // No mail client configured — nothing to do.
    });
  };

  return (
    <Screen gradient header={<BackButton />}>
      <AppText variant="titleLg" style={{ marginBottom: 6 }}>
        Help & FAQ
      </AppText>
      <AppText variant="bodySm" tone="muted" style={{ marginBottom: 18 }}>
        Answers to the common questions. Still stuck? Message us below.
      </AppText>

      {FAQ.map((item, i) => (
        <Accordion
          key={item.q}
          title={item.q}
          open={openIndex === i}
          onToggle={() => setOpenIndex(openIndex === i ? null : i)}
        >
          {item.a.map((paragraph) => (
            <AppText key={paragraph} variant="bodySm" tone="muted" style={{ lineHeight: 20 }}>
              {paragraph}
            </AppText>
          ))}
        </Accordion>
      ))}

      <View style={{ marginTop: 18, marginBottom: 8 }}>
        <AppText variant="bodySm" tone="muted" center style={{ marginBottom: 10 }}>
          Still stuck?
        </AppText>
        <Button title="Contact support" variant="secondary" onPress={contactSupport} />
      </View>
    </Screen>
  );
}
