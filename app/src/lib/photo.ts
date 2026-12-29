import { supabase } from './supabase';

const BUCKET = 'avatars';
const SIZE = 320;   // px, sharp at the biggest place we show it
const file = (uid: string) => `${uid}.jpg`;

/** `version` is users.avatar_url: a number that changes with every new photo, so browsers fetch the new one */
export const photoUrl = (uid: string, version: string) => `${supabase.storage.from(BUCKET).getPublicUrl(file(uid)).data.publicUrl}?v=${version}`;

export type Picked = { url: string; width: number; height: number; el: HTMLImageElement };

/** Opens the photo picker. Call straight from a tap. Resolves null if they back out. */
export function pickPhoto(): Promise<Picked | null> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/jpeg,image/png,image/webp';   // naming these makes iPhones convert their own format to JPEG
    input.style.display = 'none';
    document.body.appendChild(input);   // iPhones can forget an input that isn't on the page
    input.addEventListener('cancel', () => { input.remove(); resolve(null); });
    input.addEventListener('change', () => {
      const f = input.files?.[0];
      input.remove();
      if (!f) return resolve(null);
      const url = URL.createObjectURL(f);
      const el = document.createElement('img');
      el.onload = () => resolve({ url, width: el.naturalWidth, height: el.naturalHeight, el });
      el.onerror = () => { URL.revokeObjectURL(url); reject(new Error('That file didn’t open as a photo. Try a JPEG or PNG.')); };
      el.src = url;
    });
    input.click();
  });
}

/** The square they framed, as fractions of the photo → a small JPEG. Redrawing it drops hidden data like GPS. */
export function cropPhoto(p: Picked, box: { x: number; y: number; size: number }): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return Promise.reject(new Error('This browser couldn’t open the photo.'));
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, SIZE, SIZE);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(p.el, box.x, box.y, box.size, box.size, 0, 0, SIZE, SIZE);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('This browser couldn’t save the photo.'))), 'image/jpeg', 0.85));
}

/** Returns the new version number */
export async function savePhoto(uid: string, blob: Blob): Promise<string> {
  const up = await supabase.storage.from(BUCKET).upload(file(uid), blob, { upsert: true, contentType: 'image/jpeg', cacheControl: '3600' });
  if (up.error) throw up.error;
  const version = String(Date.now());
  const { error } = await supabase.from('users').update({ avatar_url: version }).eq('id', uid);
  if (error) throw error;
  return version;
}

export async function removePhoto(uid: string) {
  const { error } = await supabase.from('users').update({ avatar_url: null }).eq('id', uid);
  if (error) throw error;
  await deletePhotoFile(uid);
}

/** Fine if there isn't one */
export async function deletePhotoFile(uid: string) {
  const { error } = await supabase.storage.from(BUCKET).remove([file(uid)]);
  if (error) throw error;
}
