import { useEffect, useState } from 'react';
import { Modal, StyleSheet, View } from 'react-native';

import { setDialogHost, type Dialog } from '@/lib/alert';
import { C, pop } from '@/lib/theme';
import { Text } from './text';
import { Button } from './ui';

/** Shows whatever alert() asks for, one at a time. */
export function DialogHost() {
  const [queue, setQueue] = useState<Dialog[]>([]);
  useEffect(() => {
    setDialogHost((d) => setQueue((q) => [...q, d]));
    return () => setDialogHost(null);
  }, []);

  const d = queue[0];
  if (!d) return null;
  const close = (then?: () => void) => { setQueue((q) => q.slice(1)); then?.(); };
  const cancel = d.buttons.find((b) => b.style === 'cancel');
  const actions = d.buttons.filter((b) => b !== cancel);

  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => close(cancel?.onPress as (() => void) | undefined)}>
      <View style={s.backdrop}>
        <View style={s.sheet} accessibilityRole="alert">
          <Text style={s.title}>{d.title}</Text>
          {d.message ? <Text style={s.msg}>{d.message}</Text> : null}
          <View style={{ gap: 10, marginTop: 18 }}>
            {actions.map((b) => (
              <Button key={b.text} label={b.text ?? 'OK'} variant={b.style === 'destructive' ? 'danger' : 'primary'} onPress={() => close(b.onPress as (() => void) | undefined)} />
            ))}
            {cancel ? <Button label={cancel.text ?? 'Cancel'} variant="secondary" onPress={() => close(cancel.onPress as (() => void) | undefined)} /> : null}
            {!d.buttons.length ? <Button label="Got it" onPress={() => close()} /> : null}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(17,17,17,0.45)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  sheet: { width: '100%', maxWidth: 360, backgroundColor: C.card, borderWidth: 2.5, borderColor: C.ink, borderRadius: 24, padding: 20, ...pop(5) },
  title: { color: C.text, fontSize: 22, fontWeight: '800', letterSpacing: -0.6 },
  msg: { color: C.textDim, fontSize: 15, lineHeight: 21, marginTop: 6 },
});
