// Needs a running MongoDB. Uses and then drops its own database.
import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { io as connect } from 'socket.io-client';

process.env.MONGODB_URI = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/chat_app_test';
process.env.JWT_SECRET = 'test-only-secret-test-only-secret-123';
const { createServer } = await import('../src/app.js');
const { connectDB } = await import('../src/config/db.js');

const next = (socket, event) => new Promise((resolve) => socket.once(event, resolve));

test('two users chat; a third cannot read it', { timeout: 30000 }, async () => {
  await mongoose.connect(process.env.MONGODB_URI);
  await mongoose.connection.db.dropDatabase(); // before indexes are built
  await connectDB(process.env.MONGODB_URI);
  const { server, io } = createServer();
  await new Promise((r) => server.listen(0, r));
  const url = `http://localhost:${server.address().port}`;
  const call = async (path, cookie, body, method = body ? 'POST' : 'GET') => {
    const res = await fetch(`${url}/api${path}`, { method, headers: { 'Content-Type': 'application/json', cookie }, body: body && JSON.stringify(body) });
    return { status: res.status, data: await res.json(), cookie: res.headers.get('set-cookie')?.split(';')[0] };
  };
  const codes = {};
  const log = console.log;
  console.log = (line) => { const m = String(line).match(/OTP for (\S+): (\d{6})/); if (m) codes[m[1]] = m[2]; };
  const register = async (name, phone) => {
    assert.equal((await call('/auth/request-otp', '', { phone })).status, 200);
    const code = codes[`+91${phone}`];
    assert.equal((await call('/auth/verify', '', { phone, code: '000000' })).status, 422);
    assert.equal((await call('/auth/verify', '', { phone, code })).data.needName, true);
    return call('/auth/verify', '', { phone, code, name });
  };
  const [a, b, c] = [await register('asha', '9876543210'), await register('bala', '9876543211'), await register('chitra', '9876543212')];
  console.log = log;
  assert.equal(a.data.user.phone, '+919876543210');
  assert.equal((await call('/users', '')).status, 401);
  assert.equal((await call('/users', a.cookie)).data.users.length, 0);
  assert.deepEqual((await call('/contacts', a.cookie, { phones: ['98765 43211', '9000000000'] })).data, { added: 1, notFound: 1 });
  assert.equal((await call('/users', a.cookie)).data.users.length, 1);

  const { conversationId } = (await call('/conversations', a.cookie, { userId: b.data.user._id })).data;
  const open = async (cookie) => {
    const s = connect(url, { extraHeaders: { cookie }, transports: ['websocket'], forceNew: true });
    await next(s, 'connect');
    return s;
  };
  const sa = await open(a.cookie);
  const sb = await open(b.cookie);
  const sc = await open(c.cookie);
  await sa.emitWithAck('join-conversation', { conversationId });

  const typing = next(sb, 'typing');
  sa.emit('typing', { conversationId });
  await typing;

  const received = next(sb, 'receive-message');
  const sent = await sa.emitWithAck('send-message', { conversationId, message: 'hello', clientId: '1', senderId: c.data.user._id });
  assert.equal(sent.message.senderId, a.data.user._id); // spoofed sender ignored
  assert.equal(sent.message.status, 'sent');
  const message = await received;

  for (const status of ['delivered', 'read']) {
    const update = next(sa, `message-${status}`);
    sb.emit(`message-${status}`, { conversationId, upTo: message._id });
    await update;
    assert.equal((await call(`/conversations/${conversationId}/messages`, a.cookie)).data.messages[0].status, status);
  }
  const upload = await fetch(`${url}/api/conversations/${conversationId}/files?name=..%2F..%2Fnote.txt`, { method: 'POST', headers: { cookie: a.cookie, 'Content-Type': 'application/octet-stream' }, body: 'file-body' });
  assert.equal(upload.status, 201);
  const file = (await upload.json()).message;
  assert.equal(file.file.name, 'note.txt');
  const get = (cookie) => fetch(`${url}/api/files/${file._id}`, { headers: { cookie } });
  const download = await get(b.cookie);
  assert.equal(await download.text(), 'file-body');
  assert.match(download.headers.get('content-disposition'), /^attachment/);
  assert.equal((await get(c.cookie)).status, 404);
  assert.equal((await get('')).status, 401);
  assert.equal((await call(`/conversations/${conversationId}/messages`, c.cookie)).status, 404);
  assert.equal((await sc.emitWithAck('send-message', { conversationId, message: 'x', clientId: '2' })).ok, false);

  const reply = await sb.emitWithAck('send-message', { conversationId, message: 'reply', clientId: '3', replyTo: message._id });
  assert.equal(reply.message.replyTo.message, 'hello');
  assert.equal((await sb.emitWithAck('edit-message', { messageId: message._id, message: 'hack' })).ok, false);
  assert.equal((await sa.emitWithAck('edit-message', { messageId: message._id, message: 'edited' })).ok, true);
  assert.equal((await sc.emitWithAck('delete-message', { messageId: message._id })).ok, false);
  assert.equal((await sb.emitWithAck('delete-message', { messageId: message._id, forEveryone: true })).ok, false);
  const history = async (cookie) => (await call(`/conversations/${conversationId}/messages`, cookie)).data.messages;
  await sb.emitWithAck('delete-message', { messageId: message._id });
  assert.ok(!(await history(b.cookie)).some((m) => m._id === message._id));
  assert.equal((await history(a.cookie))[0].message, 'edited');
  await sa.emitWithAck('delete-message', { messageId: file._id, forEveryone: true });
  assert.equal((await get(b.cookie)).status, 404);

  const { token } = (await call('/auth/socket-token', c.cookie)).data;
  const viaToken = connect(url, { auth: { token }, transports: ['websocket'], forceNew: true });
  await next(viaToken, 'connect');
  viaToken.disconnect();
  assert.equal((await call('/auth/me', `token=${token}`)).status, 401);

  const offline = next(sa, 'user-offline');
  sb.disconnect();
  assert.equal((await offline).userId, b.data.user._id);

  await call('/auth/logout', a.cookie, {});
  assert.equal((await call('/auth/me', a.cookie)).status, 401);

  sa.disconnect(); sc.disconnect(); io.close();
  await new Promise((r) => setTimeout(r, 300));
  await mongoose.connection.db.dropDatabase();
  await mongoose.disconnect();
});
