import 'dotenv/config';
import mongoose from 'mongoose';
import { createCryptoService } from './crypto.js';

function maskError(err) {
  const msg = String(err?.message || 'Unknown error');
  return msg.replace(/mongodb(\+srv)?:\/\/\S+/gi, 'mongodb://<redacted>');
}

async function main() {
  const missing = [];
  if (!process.env.MONGODB_URI?.trim()) missing.push('MONGODB_URI');
  if (!process.env.JWT_SECRET?.trim()) missing.push('JWT_SECRET');
  if (!process.env.ENCRYPTION_KEY?.trim()) missing.push('ENCRYPTION_KEY');
  if (!process.env.BLIND_INDEX_KEY?.trim()) missing.push('BLIND_INDEX_KEY');

  if (missing.length) {
    console.error(`Missing required server/.env variables: ${missing.join(', ')}`);
    process.exit(1);
  }

  if (process.env.JWT_SECRET.trim().length < 32) {
    console.error('JWT_SECRET must be at least 32 characters long.');
    process.exit(1);
  }

  createCryptoService({
    encryptionKey: process.env.ENCRYPTION_KEY,
    blindIndexKey: process.env.BLIND_INDEX_KEY
  });

  const uri = process.env.MONGODB_URI.trim();
  const isSrv = uri.startsWith('mongodb+srv://');
  console.log(`Checking MongoDB connection (${isSrv ? 'Atlas SRV' : 'standard URI'})...`);

  const connection = await mongoose.createConnection(uri, {
    serverSelectionTimeoutMS: 10000
  }).asPromise();

  try {
    await connection.db.admin().ping();
    const collections = await connection.db.listCollections().toArray();
    const summary = {};
    for (const col of collections.sort((a, b) => a.name.localeCompare(b.name))) {
      summary[col.name] = await connection.db.collection(col.name).countDocuments();
    }
    console.log('MongoDB connection successful!');
    console.log(`Database: ${connection.name}`);
    console.log('Collections:', Object.keys(summary).length ? summary : '(empty database)');
  } finally {
    await connection.close();
  }
}

main().catch(err => {
  console.error(`MongoDB connection failed: ${maskError(err)}`);
  process.exit(1);
});
