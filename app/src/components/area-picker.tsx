import { Pressable, StyleSheet, View } from 'react-native';

import { AREAS } from '@/lib/areas';
import { BORDER, C, lift } from '@/lib/theme';
import { Icon } from './icons';
import { Text } from './text';
import { Button } from './ui';

/** Top-left of the map: which area you're looking at, and a small menu to switch */
export function AreaMenu({ current, open, onToggle, onPick }: { current: string; open: boolean; onToggle: () => void; onPick: (id: string) => void }) {
  const name = AREAS.find((a) => a.id === current)?.name ?? '';
  return (
    <View style={{ zIndex: 2 }}>
      <Pressable onPress={onToggle} style={s.pill} accessibilityRole="button" accessibilityLabel={`Area: ${name}. Change area`} accessibilityState={{ expanded: open }}>
        <Text style={s.brand}>pickup pulse</Text>
        <Text style={s.name}>{name}</Text>
        <Icon name="down" size={15} width={2.6} color={C.textDim} />
      </Pressable>
      {open ? (
        <View style={s.menu}>
          {AREAS.map((a, i) => (
            <Pressable key={a.id} onPress={() => onPick(a.id)} style={[s.item, i > 0 && { borderTopWidth: 1, borderColor: C.line }]} accessibilityRole="button" accessibilityLabel={`Show ${a.name}`}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={s.itemName}>{a.name}</Text>
                <Text style={s.detail}>{a.detail}</Text>
              </View>
              {a.id === current ? <Icon name="check" size={18} width={2.6} /> : null}
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** Shown when we can't tell where someone is, or there are no courts around them */
export function AreaPrompt({ reason, onLocate, onPick }: { reason: 'finding' | 'off' | 'far'; onLocate: () => void; onPick: (id: string) => void }) {
  return (
    <View style={s.prompt}>
      <View style={{ width: '100%', maxWidth: 440, alignSelf: 'center', gap: 18 }}>
        <View style={{ gap: 6 }}>
          <Text style={s.h1} accessibilityRole="header">{reason === 'far' ? 'No courts near you yet' : 'Where do you play?'}</Text>
          <Text style={s.lead}>{reason === 'far' ? 'Pick an area to look around.' : 'Share your location and the map opens right where you are.'}</Text>
        </View>
        {reason !== 'far' ? <Button label={reason === 'finding' ? 'Finding you…' : 'Use my location'} icon="directions" disabled={reason === 'finding'} onPress={onLocate} /> : null}
        <View style={{ gap: 10 }}>
          {reason !== 'far' ? <Text style={s.or}>Or pick an area</Text> : null}
          {AREAS.map((a) => (
            <Pressable key={a.id} onPress={() => onPick(a.id)} style={s.option} accessibilityRole="button" accessibilityLabel={`${a.name}: ${a.detail}`}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={{ fontSize: 18, fontWeight: '700', color: C.text }}>{a.name}</Text>
                <Text style={{ fontSize: 15, lineHeight: 20, color: C.textDim }}>{a.detail}</Text>
              </View>
              <Icon name="right" size={18} />
            </Pressable>
          ))}
        </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  pill: { height: 46, paddingHorizontal: 16, borderRadius: 23, borderWidth: BORDER, borderColor: C.ink, backgroundColor: C.card, flexDirection: 'row', alignItems: 'center', gap: 8 },
  brand: { fontSize: 18, fontWeight: '800', letterSpacing: -0.6, color: C.ink },
  name: { fontSize: 15, fontWeight: '500', color: C.textDim },
  menu: { position: 'absolute', top: 52, left: 0, width: 290, backgroundColor: C.card, borderRadius: 18, borderWidth: BORDER, borderColor: C.ink, ...lift },
  item: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 12 },
  itemName: { fontSize: 16, fontWeight: '700', color: C.text },
  detail: { fontSize: 13, lineHeight: 18, color: C.textDim },
  prompt: { position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 3, backgroundColor: C.card, borderTopLeftRadius: 28, borderTopRightRadius: 28, borderTopWidth: 1, borderColor: C.line, padding: 20, paddingTop: 28, paddingBottom: 28, boxShadow: '0px -2px 12px rgba(28,29,33,0.10)' },
  h1: { fontSize: 28, lineHeight: 32, fontWeight: '700', letterSpacing: -0.8, color: C.text },
  lead: { fontSize: 16, lineHeight: 22, color: C.textDim },
  or: { fontSize: 15, fontWeight: '600', color: C.textDim },
  option: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 13, borderRadius: 18, borderWidth: BORDER, borderColor: '#C9CCD3', backgroundColor: C.card },
});
