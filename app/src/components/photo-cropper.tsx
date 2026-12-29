import { useRef, useState } from 'react';
import { Image, Modal, StyleSheet, View, type GestureResponderEvent } from 'react-native';

import { alert } from '@/lib/alert';
import { cropPhoto, type Picked } from '@/lib/photo';
import { friendlyError } from '@/lib/supabase';
import { C } from '@/lib/theme';
import { Text } from './text';
import { Button, IconButton } from './ui';

const STAGE = 260;
const MAX_ZOOM = 4;
type View2 = { zoom: number; x: number; y: number };   // x, y: how far the photo is dragged from centered

/** Drag to move, pinch or + and − to zoom. */
export function PhotoCropper({ photo, onCancel, onSave }: { photo: Picked; onCancel: () => void; onSave: (b: Blob) => Promise<void> }) {
  const [v, setV] = useState<View2>({ zoom: 1, x: 0, y: 0 });
  const [busy, setBusy] = useState(false);
  const last = useRef<{ n: number; x: number; y: number; d: number } | null>(null);

  const cover = STAGE / Math.min(photo.width, photo.height);
  const w = photo.width * cover * v.zoom, h = photo.height * cover * v.zoom;

  // Never let an edge of the photo come inside the circle
  const fit = (n: View2): View2 => {
    const zoom = Math.min(MAX_ZOOM, Math.max(1, n.zoom));
    const mx = (photo.width * cover * zoom - STAGE) / 2, my = (photo.height * cover * zoom - STAGE) / 2;
    return { zoom, x: Math.min(mx, Math.max(-mx, n.x)), y: Math.min(my, Math.max(-my, n.y)) };
  };
  const zoomBy = (k: number) => setV((o) => { const zoom = Math.min(MAX_ZOOM, Math.max(1, o.zoom * k)); return fit({ zoom, x: o.x * (zoom / o.zoom), y: o.y * (zoom / o.zoom) }); });

  const read = (e: GestureResponderEvent) => {
    const t = e.nativeEvent.touches.length ? e.nativeEvent.touches : [e.nativeEvent];
    const [a, b] = [t[0], t[1] ?? t[0]];
    return { n: t.length, x: (a.pageX + b.pageX) / 2, y: (a.pageY + b.pageY) / 2, d: Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY) };
  };
  const move = (e: GestureResponderEvent) => {
    const now = read(e), was = last.current;
    last.current = now;
    if (!was || was.n !== now.n) return;   // a finger was added or lifted: start fresh from here
    const k = now.n > 1 && was.d > 0 ? now.d / was.d : 1;
    setV((o) => fit({ zoom: o.zoom * k, x: o.x * k + now.x - was.x, y: o.y * k + now.y - was.y }));
  };

  async function save() {
    setBusy(true);
    try {
      const size = STAGE / (cover * v.zoom);
      await onSave(await cropPhoto(photo, { size, x: (photo.width - size) / 2 - v.x / (cover * v.zoom), y: (photo.height - size) / 2 - v.y / (cover * v.zoom) }));
    } catch (e) { setBusy(false); alert('Couldn’t save your photo', friendlyError(e)); }
  }

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onCancel}>
      <View style={s.backdrop}>
        <View style={s.sheet}>
          <Text style={s.title} accessibilityRole="header">Move and zoom</Text>
          <View style={s.stage} accessibilityLabel="Your photo. Drag to move it."
            onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderTerminationRequest={() => false}
            onResponderGrant={(e) => { last.current = read(e); }} onResponderMove={move} onResponderRelease={() => { last.current = null; }}>
            <Image source={{ uri: photo.url }}
              style={{ position: 'absolute', width: w, height: h, left: (STAGE - w) / 2 + v.x, top: (STAGE - h) / 2 + v.y }} />
          </View>
          <View style={s.zoom}>
            <IconButton icon="minus" label="Zoom out" onPress={() => zoomBy(1 / 1.25)} />
            <IconButton icon="plus" label="Zoom in" onPress={() => zoomBy(1.25)} />
          </View>
          <View style={s.row}>
            <Button style={{ flex: 1 }} variant="secondary" label="Cancel" onPress={onCancel} disabled={busy} />
            <Button style={{ flex: 1 }} label="Use photo" onPress={save} loading={busy} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(28,29,33,0.45)', alignItems: 'center', justifyContent: 'center', padding: 14 },
  sheet: { width: '100%', maxWidth: 360, backgroundColor: C.card, borderWidth: 1.5, borderColor: C.ink, borderRadius: 24, padding: 16, alignItems: 'center' },
  title: { color: C.text, fontSize: 22, fontWeight: '800', letterSpacing: -0.6, marginBottom: 16 },
  // @ts-expect-error web-only styles: keep the page still while dragging
  stage: { width: STAGE, height: STAGE, borderRadius: STAGE / 2, overflow: 'hidden', backgroundColor: C.soft, touchAction: 'none', cursor: 'grab', userSelect: 'none' },
  zoom: { flexDirection: 'row', gap: 14, marginTop: 16, marginBottom: 18 },
  row: { flexDirection: 'row', gap: 10, alignSelf: 'stretch' },
});
