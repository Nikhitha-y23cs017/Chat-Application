export const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

export async function api(path, { body, method = body ? 'POST' : 'GET' } = {}) {
  let res;
  try {
    res = await fetch(`${API}/api${path}`, { method, credentials: 'include', headers: body && { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
  } catch {
    throw new Error('Cannot reach the server.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || 'Request failed.'), { status: res.status });
  return data;
}

// Crops and shrinks a photo to a small JPEG before upload.
export async function toAvatar(file) {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = Object.assign(document.createElement('canvas'), { width: 128, height: 128 });
  canvas.getContext('2d').drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, 128, 128);
  return canvas.toDataURL('image/jpeg', 0.8);
}
