import { Linking, ScrollView, StyleSheet, View } from 'react-native';

import { CONTACT_EMAIL, LEGAL_UPDATED } from '@/lib/legal';
import { C } from '@/lib/theme';
import { Text } from './text';
import { Title } from './ui';

export type Section = { h: string; p?: string; list?: string[] };

export function LegalPage({ title, intro, sections }: { title: string; intro: string; sections: Section[] }) {
  return (
    <ScrollView style={{ backgroundColor: C.bg }} contentContainerStyle={s.page}>
      <Title>{title}</Title>
      <Text style={s.date}>Last updated {LEGAL_UPDATED}</Text>
      <Text style={s.p}>{intro}</Text>
      {sections.map((x) => (
        <View key={x.h} style={{ gap: 6 }}>
          <Text style={s.h} accessibilityRole="header">{x.h}</Text>
          {x.p ? <Text style={s.p}>{x.p}</Text> : null}
          {x.list?.map((l) => <View key={l} style={{ flexDirection: 'row', gap: 10 }}><Text style={s.p}>•</Text><Text style={[s.p, { flex: 1 }]}>{l}</Text></View>)}
        </View>
      ))}
      {CONTACT_EMAIL ? (
        <View style={{ gap: 6 }}>
          <Text style={s.h} accessibilityRole="header">Questions</Text>
          <Text style={s.p}>Email <Text style={{ textDecorationLine: 'underline' }} accessibilityRole="link" onPress={() => { Linking.openURL(`mailto:${CONTACT_EMAIL}`); }}>{CONTACT_EMAIL}</Text>.</Text>
        </View>
      ) : null}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  page: { padding: 20, paddingBottom: 48, maxWidth: 640, width: '100%', alignSelf: 'center', gap: 20 },
  date: { fontSize: 14, color: C.textMuted, marginTop: -12 },
  h: { fontSize: 19, lineHeight: 24, fontWeight: '700', letterSpacing: -0.3, color: C.text },
  p: { fontSize: 16, lineHeight: 24, color: C.textDim },
});
