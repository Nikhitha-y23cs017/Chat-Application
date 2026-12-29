# chat-app
One-to-one real-time chat: Next.js client, Express + Socket.IO server, MongoDB.

## Architecture
- The browser uses REST (history, lists, account) and Socket.IO (messages, ticks, typing, presence), both on the server.
- A JWT in an HTTP-only cookie authenticates both. Logout revokes it. The sender always comes from the token.
- REST and sockets share `server/src/services/chat.js`, which checks conversation membership.
- Collections: `phone_users`, `conversations` (unique pair key), `messages` (status, readAt, clientId for safe retries).

```
server/src/  config, models, middleware, controllers, routes, services, socket
server/test/ two-user end-to-end test
client/      app (pages), components, lib (API and chat state)
```

## Setup (Node.js 22.9+, MongoDB running locally or an Atlas URI)
Terminal 1:
```
cd server
npm install
copy .env.example .env      # Mac/Linux: cp
npm run dev
```
Set `JWT_SECRET` in `server/.env` to 32+ random characters before `npm run dev`.

Terminal 2:
```
cd client
npm install
copy .env.example .env.local
npm run dev
```
Open http://localhost:3000.

## Test
- Manual: sign in with one number in a normal window and another in a private window. Without Twilio settings the OTP prints in the server terminal (testing only). Add the other number as a contact.
- Automatic (MongoDB running): `cd server && npm test`. It drops the database `chat_app_test`, or the one in `TEST_MONGODB_URI`.

## API (`/api`, signed in unless noted)
| Method | Path | Body or query |
|---|---|---|
| POST | /auth/request-otp (public) | phone |
| POST | /auth/verify (public) | phone, code, name and profileImage for new users |
| POST | /contacts | phones (array) |
| POST | /auth/logout | `{}` |
| GET | /auth/me | |
| GET | /users | ?search= |
| PATCH | /users/me | name, profileImage |
| GET, POST | /conversations | userId (POST) |
| GET | /conversations/:id/messages | ?before=messageId |
| POST | /conversations/:id/messages | message, clientId |
| PATCH | /conversations/:id/status | status, upTo |

## Socket events
Client sends: `join-conversation`, `send-message`, `typing`, `stop-typing`, `message-delivered`, `message-read`.
Server sends: `receive-message`, `message-delivered`, `message-read`, `typing`, `stop-typing`, `user-online`, `user-offline`.

## Deployment (Vercel + Render, no domain needed)
1. MongoDB Atlas: create a cluster and database user. Under Network Access allow Render (0.0.0.0/0 for a demo, with a strong password).
2. Render web service: Root Directory `server`, build `npm install`, start `npm start`. Env: `NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET`, `CLIENT_ORIGIN` (the Vercel address, no trailing slash), and either the `TWILIO_*` values or `OTP_IN_LOGS=true` (demo only).
3. Vercel: Root Directory `client`, framework Next.js. Env: `NEXT_PUBLIC_API_URL` (the Render address, no trailing slash). Redeploy after changing it.

The website forwards `/api` to the server; the socket connects to the server directly with a 60-second token. Run one server instance. Uploaded files need a persistent disk or cloud storage.

## Limits and extending
Anyone signed in can check whether a number is registered (rate limited). Browsers cannot sync a phone's contacts automatically: use a .vcf import, or the contact picker on Android Chrome over HTTPS. Real SMS needs a provider such as Twilio.
Groups: more `participants`, no `directKey`, per-member receipts. Images, files and voice: new `messageType` values plus file storage.

## Files
Up to 10 MB each, stored in `server/uploads` (back it up; use persistent storage when deployed). Only the two participants can download them. Files are not virus scanned.
