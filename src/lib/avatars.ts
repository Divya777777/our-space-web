// Profile pictures. People in your rooms carry a `photo` token from the server; the picture lives at
// <server>/api/mobile/photos/<id>/<token>.jpg (only people who share a room get the token). Avatar looks it up by
// person id, and shows the first letter of the name when there's no picture or it fails to load.
import { useSyncExternalStore } from 'react';

const urls = new Map<string, string>();
const listeners = new Set<() => void>();
let version = 0;
const bump = () => { version++; listeners.forEach(fn => fn()); };
let base = '';
/** Where pictures are served from (the server's /api/mobile address). */
export function setPhotoBase(apiBase: string) { base = apiBase.replace(/\/$/, ''); }
export function photoUrl(id: string, token: string) { return `${base}/photos/${encodeURIComponent(id)}/${token}.jpg`; }
/** Remember everyone's picture (or that they have none) from member lists. */
export function rememberPhotos(people: { id: string; photo?: string | null }[]) {
  let changed = false;
  for (const p of people) {
    if (!p?.id) continue;
    const next = p.photo && base ? photoUrl(p.id, p.photo) : '';
    if ((urls.get(p.id) || '') !== next) { if (next) urls.set(p.id, next); else urls.delete(p.id); changed = true; }
  }
  if (changed) bump();
}
export function useAvatarUrl(id?: string) {
  useSyncExternalStore(fn => { listeners.add(fn); return () => { listeners.delete(fn); }; }, () => version);
  return id ? urls.get(id) || '' : '';
}

export const apiBase = () => base;
