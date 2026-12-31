import mongoose from 'mongoose';
import { randomUUID } from 'node:crypto';

const fields = {
  users: { fullName: String, email: String, emailHash: String, passwordHash: String, role: String, status: String },
  patients: { userId: String, dateOfBirth: String, phone: String },
  departments: { name: String, slug: String, description: String, isActive: Boolean },
  doctors: { userId: String, departmentId: String, specialty: String, qualifications: [String], experienceYears: Number, bio: String, publiclyListed: Boolean,
    registrationNumber: String, languages: [String], clinicPhone: String, profileImageUrl: String },
  schedules: { doctorId: String, dayOfWeek: Number, startTime: String, endTime: String, slotDurationMinutes: Number, isActive: Boolean, effectiveFrom: String, effectiveTo: String },
  appointments: { patientId: String, doctorId: String, departmentId: String, startAt: String, endAt: String, status: String, slotKey: String, reference: String, reasonForVisit: String,
    paymentMethod: String, paymentStatus: String, paymentAmountPaise: Number, paymentUpiId: String, paymentPayeeName: String },
  paymentSettings: { doctorId: String, upiId: String, feePaise: Number, payeeName: String },
  content: { slug: String, title: String, body: String, published: Boolean },
  enquiries: { name: String, email: String, message: String, status: String, approvedAt: String, repliedAt: String },
  reviews: { patientId: String, doctorId: String, rating: Number, comment: String },
  notifications: { patientId: String, title: String, message: String, readAt: String },
  audit: { actorUserId: String, action: String, resourceType: String, resourceId: String, occurredAt: String }
};

function matchesFilter(row, filter = {}) {
  return Object.entries(filter).every(([key, value]) => {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      if ('$in' in value) return Array.isArray(value.$in) && value.$in.includes(row[key]);
      if ('$ne' in value) return row[key] !== value.$ne;
      return false;
    }
    return row[key] === value;
  });
}

function uniqueFieldFor(name) {
  if (name === 'users') return 'emailHash';
  if (name === 'departments' || name === 'content') return 'slug';
  if (name === 'patients' || name === 'doctors') return 'userId';
  return null;
}

export async function createStore(uri, { crypto = null, seedPasswordHash = null } = {}) {
  const encRecord = (name, doc) => (crypto ? crypto.encryptRecord(name, doc) : doc);
  const encPatch = (name, patch) => (crypto ? crypto.encryptPatch(name, patch) : patch);
  const decRecord = (name, doc) => (crypto ? crypto.decryptRecord(name, doc) : doc);

  if (!uri) {
    const data = Object.fromEntries(Object.keys(fields).map(name => [name, []]));
    if (process.env.NODE_ENV === 'test') {
      const { seed } = await import('../test/fixtures/seed.js');
      Object.assign(data, structuredClone(seed));
    }
    if (seedPasswordHash) {
      data.users = data.users.map(u => ({ ...u, passwordHash: seedPasswordHash }));
    }
    if (crypto) {
      for (const name of Object.keys(data)) {
        data[name] = data[name].map(row => encRecord(name, row));
      }
    }
    return {
      mode: 'memory',
      crypto,
      async list(name, filter = {}) {
        return data[name].filter(row => matchesFilter(row, filter)).map(row => decRecord(name, structuredClone(row)));
      },
      async listRaw(name) {
        return structuredClone(data[name]);
      },
      async findOne(name, filter = {}) {
        const row = data[name].find(x => matchesFilter(x, filter));
        return row ? decRecord(name, structuredClone(row)) : null;
      },
      async get(name, id) {
        const row = data[name].find(x => x._id === id);
        return row ? decRecord(name, structuredClone(row)) : null;
      },
      async insert(name, item) {
        const raw = encRecord(name, { ...item, _id: item._id ?? randomUUID(), createdAt: new Date().toISOString() });
        if (name === 'appointments' && raw.slotKey && data[name].some(x => x.slotKey === raw.slotKey)) {
          throw Object.assign(new Error('Slot unavailable'), { code: 11000 });
        }
        const uniqueField = uniqueFieldFor(name);
        if (uniqueField && raw[uniqueField] && data[name].some(x => x[uniqueField] === raw[uniqueField])) {
          throw Object.assign(new Error('Duplicate'), { code: 11000 });
        }
        if (data[name].some(x => x._id === raw._id)) {
          throw Object.assign(new Error('Duplicate'), { code: 11000 });
        }
        data[name].push(raw);
        return decRecord(name, structuredClone(raw));
      },
      async update(name, id, patch, expected = {}) {
        const index = data[name].findIndex(x => x._id === id);
        if (index < 0) return null;
        if (!matchesFilter(data[name][index], expected)) return null;
        const rawPatch = encPatch(name, patch);
        const uniqueField = uniqueFieldFor(name);
        if (uniqueField && rawPatch[uniqueField] && data[name].some(x => x._id !== id && x[uniqueField] === rawPatch[uniqueField])) {
          throw Object.assign(new Error('Duplicate'), { code: 11000 });
        }
        if (name === 'appointments' && rawPatch.slotKey && data[name].some(x => x._id !== id && x.slotKey === rawPatch.slotKey)) {
          throw Object.assign(new Error('Slot unavailable'), { code: 11000 });
        }
        data[name][index] = { ...data[name][index], ...rawPatch, updatedAt: new Date().toISOString() };
        if (patch.slotKey === null) delete data[name][index].slotKey;
        return decRecord(name, structuredClone(data[name][index]));
      },
      async updateRaw(name, id, rawPatch) {
        const index = data[name].findIndex(x => x._id === id);
        if (index < 0) return null;
        data[name][index] = { ...data[name][index], ...rawPatch, updatedAt: new Date().toISOString() };
        return structuredClone(data[name][index]);
      },
      async delete(name, id, expected = {}) {
        const index = data[name].findIndex(x => x._id === id && matchesFilter(x, expected));
        if (index < 0) return null;
        const [removed] = data[name].splice(index, 1);
        return decRecord(name, structuredClone(removed));
      },
      async close() {}
    };
  }

  const connection = await mongoose.createConnection(uri, {
    serverSelectionTimeoutMS: 10000
  }).asPromise();
  const models = {};
  for (const [name, definition] of Object.entries(fields)) {
    const schema = new mongoose.Schema({ _id: { type: String, default: randomUUID }, ...definition }, { timestamps: true, collection: name });
    if (name === 'appointments') {
      schema.index({ slotKey: 1 }, { unique: true, partialFilterExpression: { slotKey: { $type: 'string' } } });
      schema.index({ patientId: 1, startAt: 1 });
      schema.index({ doctorId: 1, startAt: 1 });
    }
    if (name === 'users') {
      schema.index({ emailHash: 1 }, { unique: true, sparse: true });
    }
    if (name === 'patients' || name === 'doctors') {
      schema.index({ userId: 1 }, { unique: true });
    }
    if (name === 'departments' || name === 'content') {
      schema.index({ slug: 1 }, { unique: true });
    }
    models[name] = connection.model(name, schema);
  }
  await Promise.all(Object.values(models).map(model => model.init()));

  return {
    mode: 'mongodb',
    crypto,
    connection,
    models,
    async list(name, filter = {}) {
      const rows = await models[name].find(filter).lean();
      return rows.map(row => decRecord(name, row));
    },
    async listRaw(name) {
      return models[name].find().lean();
    },
    async findOne(name, filter = {}) {
      const row = await models[name].findOne(filter).lean();
      return row ? decRecord(name, row) : null;
    },
    async get(name, id) {
      if (typeof id !== 'string' || !id) return null;
      const row = await models[name].findById(id).lean();
      return row ? decRecord(name, row) : null;
    },
    async insert(name, item) {
      const raw = encRecord(name, item);
      const created = (await models[name].create(raw)).toObject();
      return decRecord(name, created);
    },
    async update(name, id, patch, expected = {}) {
      if (typeof id !== 'string' || !id) return null;
      const { slotKey, ...rest } = encPatch(name, patch);
      const update = { $set: rest };
      if (slotKey === null) update.$unset = { slotKey: 1 };
      else if (slotKey !== undefined) update.$set.slotKey = slotKey;
      const updated = await models[name].findOneAndUpdate({ _id: id, ...expected }, update, { new: true, runValidators: true }).lean();
      return updated ? decRecord(name, updated) : null;
    },
    async updateRaw(name, id, rawPatch) {
      if (typeof id !== 'string' || !id) return null;
      return models[name].findByIdAndUpdate(id, { $set: rawPatch }, { new: true, runValidators: false }).lean();
    },
    async delete(name, id, expected = {}) {
      if (typeof id !== 'string' || !id) return null;
      const removed = await models[name].findOneAndDelete({ _id: id, ...expected }).lean();
      return removed ? decRecord(name, removed) : null;
    },
    async close() { await connection.close(); }
  };
}
