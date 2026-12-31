import 'dotenv/config';
import { pathToFileURL } from 'node:url';
import { createCryptoService, ENCRYPTED_FIELDS, isEncrypted } from './crypto.js';
import { createStore } from './store.js';

export async function migrateStore(store, crypto, { dryRun = true } = {}) {
  const summary = {};

  for (const [collection, fields] of Object.entries(ENCRYPTED_FIELDS)) {
    const stats = { scanned: 0, updated: 0, alreadyEncrypted: 0, fieldsEncrypted: 0 };
    const rows = await store.listRaw(collection);

    for (const row of rows) {
      stats.scanned += 1;
      const patch = {};
      let hadPlaintext = false;

      if (collection === 'users' && row.email !== undefined && row.email !== null && row.email !== '') {
        const encryptedEmail = isEncrypted(row.email);
        const plainEmail = encryptedEmail ? crypto.decrypt(row.email) : String(row.email);
        if (!encryptedEmail) {
          patch.email = crypto.encrypt(plainEmail.trim().toLowerCase());
          stats.fieldsEncrypted += 1;
          hadPlaintext = true;
        }
        if (!row.emailHash) {
          patch.emailHash = crypto.blindIndex(plainEmail);
          hadPlaintext = true;
        }
      }

      for (const field of fields) {
        if (collection === 'users' && field === 'email') continue;
        const value = row[field];
        if (value === undefined || value === null || value === '') continue;
        if (isEncrypted(value)) continue;
        patch[field] = crypto.encrypt(value);
        stats.fieldsEncrypted += 1;
        hadPlaintext = true;
      }

      if (Object.keys(patch).length > 0) {
        if (!dryRun) {
          await store.updateRaw(collection, row._id, patch);
        }
        stats.updated += 1;
      } else if (!hadPlaintext) {
        stats.alreadyEncrypted += 1;
      }
    }

    summary[collection] = stats;
  }

  return summary;
}

async function runCli() {
  const args = new Set(process.argv.slice(2));
  const apply = args.has('--apply');
  const dryRun = !apply;

  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error('MONGODB_URI is required to run the migration script');
  }

  const crypto = createCryptoService({
    encryptionKey: process.env.ENCRYPTION_KEY,
    blindIndexKey: process.env.BLIND_INDEX_KEY
  });

  console.log(dryRun
    ? 'Running encryption migration in DRY-RUN mode (no database writes). Pass --apply after backing up both the database and ENCRYPTION_KEY / BLIND_INDEX_KEY.'
    : 'Running encryption migration in APPLY mode. Ensure you have verified backups of both the database and ENCRYPTION_KEY / BLIND_INDEX_KEY.');

  const store = await createStore(uri, { crypto });
  try {
    const summary = await migrateStore(store, crypto, { dryRun });
    console.table(summary);

    if (store.mode === 'mongodb' && store.models?.users) {
      const indexes = await store.models.users.collection.indexes();
      const legacyEmailIndex = indexes.find(idx => idx.name === 'email_1');
      if (legacyEmailIndex) {
        console.log('NOTE: Legacy index "email_1" detected on users collection. After verifying backups and confirming all users have "emailHash", drop it so uniqueness uses "emailHash_1".');
      }
    }
    console.log(dryRun ? 'Dry run complete. No records were modified.' : 'Migration apply complete.');
  } finally {
    await store.close();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  runCli().catch(err => {
    console.error(`Migration failed: ${err.message}`);
    process.exit(1);
  });
}
