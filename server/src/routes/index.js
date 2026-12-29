import express, { Router } from 'express';
import * as files from '../controllers/file.js';
import { rateLimit } from 'express-rate-limit';
import * as auth from '../controllers/auth.js';
import * as users from '../controllers/user.js';
import * as contacts from '../controllers/contact.js';
import * as chat from '../controllers/chat.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
const authLimit = rateLimit({ windowMs: 15 * 60000, limit: 100, message: { error: 'Too many attempts. Try again later.' } });
const contactLimit = rateLimit({ windowMs: 60000, limit: 10, message: { error: 'Too many contact requests. Wait a minute.' } });
const sendLimit = rateLimit({ windowMs: 10000, limit: 30, message: { error: 'You are sending too fast.' } });

router.post('/auth/request-otp', authLimit, auth.requestOtp);
router.post('/auth/verify', authLimit, auth.verifyOtp);
router.use(requireAuth);
router.post('/auth/logout', auth.logout);
router.get('/auth/me', auth.me);
router.get('/auth/socket-token', auth.socketToken);
router.get('/users', users.listUsers);
router.patch('/users/me', users.updateProfile);
router.post('/contacts', contactLimit, contacts.addContacts);
router.get('/conversations', chat.listConversations);
router.post('/conversations', chat.createConversation);
router.get('/conversations/:id/messages', chat.getMessages);
router.post('/conversations/:id/messages', sendLimit, chat.postMessage);
router.post('/conversations/:id/files', sendLimit, express.raw({ type: 'application/octet-stream', limit: '10mb' }), files.uploadFile);
router.get('/files/:messageId', files.downloadFile);
router.patch('/conversations/:id/status', chat.updateStatus);

export default router;
