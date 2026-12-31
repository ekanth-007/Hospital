import 'dotenv/config';
import { createStore } from './store.js';
import { createApp } from './app.js';
import { createCryptoService, generateEphemeralKeys } from './crypto.js';

const uri = process.env.MONGODB_URI;
const isProduction = process.env.NODE_ENV === 'production';
if (isProduction && !uri) throw new Error('MONGODB_URI is required for persistent production data');

let encryptionKey = process.env.ENCRYPTION_KEY;
let blindIndexKey = process.env.BLIND_INDEX_KEY;
let jwtSecret = process.env.JWT_SECRET;

if (!uri && !isProduction && (!encryptionKey || !blindIndexKey || !jwtSecret)) {
  const ephemeral = generateEphemeralKeys();
  encryptionKey = encryptionKey || ephemeral.encryptionKey;
  blindIndexKey = blindIndexKey || ephemeral.blindIndexKey;
  jwtSecret = jwtSecret || ephemeral.jwtSecret;
  console.warn('In-memory demo mode: using ephemeral security keys that reset on restart. Configure server/.env for persistent MongoDB mode.');
}

const crypto = createCryptoService({ encryptionKey, blindIndexKey });
const store = await createStore(uri, { crypto });

const port = Number(process.env.PORT || 5000);
const host = process.env.RENDER ? '0.0.0.0' : '127.0.0.1';
const server = createApp(store, { crypto, jwtSecret, isProduction }).listen(port, host, () => {
  console.log(`Hospital API: http://127.0.0.1:${port} (${store.mode})`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => server.close(async () => { await store.close(); process.exit(0); }));
}
