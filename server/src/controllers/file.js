import { randomUUID } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Message } from '../models/index.js';
import { membership, sendMessage } from '../services/chat.js';
import { AppError, id } from '../utils.js';

const folder = fileURLToPath(new URL('../../uploads/', import.meta.url));
const sounds = { '.webm': 'audio/webm', '.ogg': 'audio/ogg', '.m4a': 'audio/mp4' };
// Only these are shown inside the chat. Everything else is download only.
const images = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.gif': 'image/gif', '.webp': 'image/webp' };

export async function uploadFile(req, res) {
  await membership(req.user._id, req.params.id);
  if (!Buffer.isBuffer(req.body) || !req.body.length) throw new AppError(422, 'Choose a file that is not empty.');
  const name = path.basename(String(req.query.name || 'file').replace(/\\/g, '/')).slice(-150) || 'file';
  const stored = randomUUID(); // never use the sender's name as a path
  await mkdir(folder, { recursive: true });
  await writeFile(path.join(folder, stored), req.body);
  try {
    const message = await sendMessage(req.app.get('io'), req.user._id,
      { conversationId: req.params.id, message: name, clientId: stored },
      { messageType: 'file', file: { stored, name, size: req.body.length, image: path.extname(name).toLowerCase() in images, audio: path.extname(name).toLowerCase() in sounds } });
    res.status(201).json({ message });
  } catch (error) {
    await unlink(path.join(folder, stored)).catch(() => {});
    throw error;
  }
}

export async function downloadFile(req, res, next) {
  const message = await Message.findById(id(req.params.messageId));
  if (!message?.file?.stored) throw new AppError(404, 'File not found.');
  await membership(req.user._id, String(message.conversationId));
  const { stored, name, image, audio } = message.file;
  res.set({ 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, no-store' });
  const ext = path.extname(name).toLowerCase();
  if ((image || audio) && req.query.view) res.type(images[ext] || sounds[ext]);
  else res.attachment(name).type('application/octet-stream');
  res.sendFile(stored, { root: folder, cacheControl: false }, (error) => error && !res.headersSent && next(new AppError(404, 'File not found.')));
}
