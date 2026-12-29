import { useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { alert } from '@/lib/alert';
import { pickPhoto, removePhoto, savePhoto, type Picked } from '@/lib/photo';
import { friendlyError } from '@/lib/supabase';
import { C } from '@/lib/theme';
import { Icon } from './icons';
import { PhotoCropper } from './photo-cropper';
import { Text } from './text';
import { Avatar } from './ui';

/** Your own photo. The camera badge is always there because phones have no hover; with a mouse it also says "Change". */
export function PhotoButton({ uid, name, version, onChange, size = 76 }: {
  uid: string; name: string; version: string | null; onChange: (version: string | null) => void; size?: number;
}) {
  const [over, setOver] = useState(false);
  const [picked, setPicked] = useState<Picked | null>(null);
  if (Platform.OS !== 'web') return <Avatar name={name} id={uid} photo={version} size={size} />;

  const pick = async () => {
    try { setPicked(await pickPhoto()); } catch (e) { alert('Couldn’t open that', friendlyError(e)); }
  };
  const remove = async () => {
    try { await removePhoto(uid); onChange(null); } catch (e) { alert('Couldn’t remove it', friendlyError(e)); }
  };
  const press = () => {
    if (!version) return pick();
    alert('Your photo', undefined, [{ text: 'Choose a new one', onPress: pick }, { text: 'Remove it', style: 'destructive', onPress: remove }, { text: 'Cancel', style: 'cancel' }]);
  };
  const close = () => { if (picked) URL.revokeObjectURL(picked.url); setPicked(null); };

  return (
    <>
      <Pressable onPress={press} onHoverIn={() => setOver(true)} onHoverOut={() => setOver(false)}
        accessibilityRole="button" accessibilityLabel={version ? 'Change your photo' : 'Add a photo'}>
        <Avatar name={name} id={uid} photo={version} size={size} />
        {over ? <View style={[s.over, { borderRadius: size / 2 }]}><Text style={s.overText}>{version ? 'Change' : 'Add'}</Text></View> : null}
        <View style={s.badge}><Icon name="camera" size={15} width={2.2} /></View>
      </Pressable>
      {picked ? <PhotoCropper photo={picked} onCancel={close} onSave={async (b) => { onChange(await savePhoto(uid, b)); close(); }} /> : null}
    </>
  );
}

const s = StyleSheet.create({
  over: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(28,29,33,0.86)', alignItems: 'center', justifyContent: 'center' },
  overText: { color: '#fff', fontSize: 14, fontWeight: '700' },
  badge: { position: 'absolute', right: -4, bottom: -4, width: 30, height: 30, borderRadius: 15, backgroundColor: C.accent, borderWidth: 1.5, borderColor: C.ink, alignItems: 'center', justifyContent: 'center' },
});
