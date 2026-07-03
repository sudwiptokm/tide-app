import { View } from 'react-native';

import { BackButton } from '@/components/ui/BackButton';
import { Screen } from '@/components/ui/Screen';
import { AppText } from '@/components/ui/Text';
import type { LegalDoc as LegalDocData } from '@/content/legal';

/** Renders a structured legal document (Privacy Policy / Terms) as a scrollable screen. */
export function LegalDoc({ doc }: { doc: LegalDocData }) {
  return (
    <Screen>
      <BackButton />
      <AppText variant="title" style={{ marginTop: 8 }}>
        {doc.title}
      </AppText>
      <AppText variant="meta" tone="dim" style={{ marginTop: 4, marginBottom: 20 }}>
        {doc.updated}
      </AppText>

      {doc.intro.map((p, i) => (
        <AppText key={`intro-${i}`} variant="body" tone="muted" style={{ marginBottom: 12 }}>
          {p}
        </AppText>
      ))}

      {doc.sections.map((section) => (
        <View key={section.heading} style={{ marginTop: 20 }}>
          <AppText variant="section" style={{ fontSize: 18, marginBottom: 10 }}>
            {section.heading}
          </AppText>
          {section.body.map((p, i) => (
            <AppText
              key={`${section.heading}-${i}`}
              variant="body"
              tone="muted"
              style={{ marginBottom: 10 }}
            >
              {p}
            </AppText>
          ))}
        </View>
      ))}
    </Screen>
  );
}
