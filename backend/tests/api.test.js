import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { MongoMemoryServer } from 'mongodb-memory-server-core';
import mongoose from 'mongoose';
import request from 'supertest';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret';
delete process.env.GEMINI_API_KEY; // exercise the heuristic AI fallbacks

let mongo;
let app;
const tokens = {};
let listingId;

async function register(body) {
  return request(app).post('/api/auth/register').send(body);
}

before(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri('fixify-test'));
  const { createApp } = await import('../src/app.js');
  app = createApp();

  const customer = await register({ name: 'Cara Customer', email: 'cara@test.dev', phone: '9876543210', password: 'Secret123' });
  const provider = await register({ name: 'Pete Provider', email: 'pete@test.dev', phone: '9876543211', password: 'Secret123', role: 'provider' });
  const other = await register({ name: 'Otto Other', email: 'otto@test.dev', phone: '9876543212', password: 'Secret123', role: 'provider' });
  tokens.customer = customer.body.token;
  tokens.provider = provider.body.token;
  tokens.other = other.body.token;

  // Promote one account to admin directly in the DB (admin can never be self-assigned).
  await register({ name: 'Ada Admin', email: 'ada@test.dev', phone: '9876543213', password: 'Secret123' });
  const User = (await import('../src/models/User.js')).default;
  await User.updateOne({ email: 'ada@test.dev' }, { role: 'admin' });
  const login = await request(app).post('/api/auth/login').send({ email: 'ada@test.dev', password: 'Secret123' });
  tokens.admin = login.body.token;
});

after(async () => {
  await mongoose.disconnect();
  await mongo?.stop();
});

const auth = (who) => ({ Authorization: `Bearer ${tokens[who]}` });

describe('authentication', () => {
  test('rejects weak passwords and invalid emails', async () => {
    const res = await register({ name: 'Weak', email: 'not-an-email', phone: '9876543299', password: 'short' });
    assert.equal(res.status, 400);
    assert.equal(res.body.code, 'VALIDATION_ERROR');
  });

  test('cannot self-assign the admin role', async () => {
    const res = await register({ name: 'Mallory', email: 'mallory@test.dev', phone: '9876543298', password: 'Secret123', role: 'admin' });
    assert.equal(res.status, 400);
  });

  test('duplicate email is rejected', async () => {
    const res = await register({ name: 'Cara Again', email: 'CARA@test.dev', phone: '9876543210', password: 'Secret123' });
    assert.equal(res.status, 409);
  });

  test('login with wrong password returns a generic error', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'cara@test.dev', password: 'Wrong1234' });
    assert.equal(res.status, 401);
    assert.equal(res.body.code, 'INVALID_CREDENTIALS');
  });

  test('/me requires a token and returns the safe profile', async () => {
    assert.equal((await request(app).get('/api/auth/me')).status, 401);
    const res = await request(app).get('/api/auth/me').set(auth('customer'));
    assert.equal(res.status, 200);
    assert.equal(res.body.user.email, 'cara@test.dev');
    assert.equal(res.body.user.password, undefined);
  });

  test('account locks after repeated failures', async () => {
    await register({ name: 'Lock Me', email: 'lock@test.dev', phone: '9876543297', password: 'Secret123' });
    for (let i = 0; i < 5; i += 1) {
      await request(app).post('/api/auth/login').send({ email: 'lock@test.dev', password: 'Wrong1234' });
    }
    const res = await request(app).post('/api/auth/login').send({ email: 'lock@test.dev', password: 'Secret123' });
    assert.equal(res.status, 423);
  });

  test('logout-all revokes existing tokens', async () => {
    const reg = await register({ name: 'Rev Oke', email: 'revoke@test.dev', phone: '9876543296', password: 'Secret123' });
    const token = reg.body.token;
    assert.equal((await request(app).post('/api/auth/logout-all').set('Authorization', `Bearer ${token}`)).status, 200);
    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
    assert.equal(res.status, 401);
    assert.equal(res.body.code, 'TOKEN_REVOKED');
  });
});

describe('role-based authorization', () => {
  test('customers cannot post listings', async () => {
    const res = await request(app)
      .post('/api/listings')
      .set(auth('customer'))
      .send({ title: 'Sneaky listing', category: 'plumber', type: 'service', contactNumber: '9876543210' });
    assert.equal(res.status, 403);
  });

  test('providers can post listings, isVerified is ignored for non-admins', async () => {
    const res = await request(app)
      .post('/api/listings')
      .set(auth('provider'))
      .send({ title: 'Leak fixing plumber', category: 'plumber', type: 'service', contactNumber: '9876543210', price: '399', isVerified: 'true', city: 'Bengaluru' });
    assert.equal(res.status, 201);
    assert.equal(res.body.isVerified, false);
    assert.equal(res.body.price, 399);
    listingId = res.body._id;
  });

  test('other providers cannot edit or delete someone else’s listing', async () => {
    assert.equal((await request(app).put(`/api/listings/${listingId}`).set(auth('other')).send({ title: 'Hijacked' })).status, 403);
    assert.equal((await request(app).delete(`/api/listings/${listingId}`).set(auth('other'))).status, 403);
  });

  test('admins can edit any listing and verify it', async () => {
    const res = await request(app).put(`/api/listings/${listingId}`).set(auth('admin')).send({ isVerified: true });
    assert.equal(res.status, 200);
    assert.equal(res.body.isVerified, true);
  });

  test('owners cannot review their own listing, customers can', async () => {
    assert.equal((await request(app).post(`/api/listings/${listingId}/reviews`).set(auth('provider')).send({ rating: 5 })).status, 403);
    const res = await request(app).post(`/api/listings/${listingId}/reviews`).set(auth('customer')).send({ rating: 4, comment: 'Quick and tidy' });
    assert.equal(res.status, 201);
  });

  test('admin routes are admin-only', async () => {
    assert.equal((await request(app).get('/api/admin/stats').set(auth('customer'))).status, 403);
    assert.equal((await request(app).get('/api/admin/stats').set(auth('provider'))).status, 403);
    const res = await request(app).get('/api/admin/stats').set(auth('admin'));
    assert.equal(res.status, 200);
    assert.ok(res.body.totals.users >= 4);
  });

  test('signup chart covers the last 14 days including today, whatever the server time zone', async () => {
    const previousTz = process.env.TZ;
    process.env.TZ = 'Asia/Kolkata'; // UTC+5:30 exposed an off-by-one day bug
    try {
      const res = await request(app).get('/api/admin/stats').set(auth('admin'));
      const series = res.body.signups;
      assert.equal(series.length, 14);
      const today = series.at(-1);
      assert.equal(today.date, new Date().toISOString().slice(0, 10));
      assert.ok(today.count >= 4, 'users created by this test run should be counted today');
    } finally {
      if (previousTz === undefined) delete process.env.TZ;
      else process.env.TZ = previousTz;
    }
  });

  test('suspended users are locked out immediately', async () => {
    const reg = await register({ name: 'Sus Pended', email: 'sus@test.dev', phone: '9876543295', password: 'Secret123' });
    const res = await request(app).patch(`/api/admin/users/${reg.body.user.id}`).set(auth('admin')).send({ isActive: false });
    assert.equal(res.status, 200);
    const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${reg.body.token}`);
    assert.equal(me.status, 403);
    assert.equal(me.body.code, 'ACCOUNT_SUSPENDED');
    const login = await request(app).post('/api/auth/login').send({ email: 'sus@test.dev', password: 'Secret123' });
    assert.equal(login.status, 403);
  });

  test('there is no public endpoint to create notifications', async () => {
    const res = await request(app).post('/api/notifications').set(auth('customer')).send({ type: 'system', title: 'x', message: 'y' });
    assert.equal(res.status, 404);
  });
});

describe('bookings workflow', () => {
  let bookingId;

  test('customer books, but cannot accept their own booking', async () => {
    const date = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const res = await request(app).post('/api/bookings').set(auth('customer')).send({ listingId, date, notes: 'Kitchen sink' });
    assert.equal(res.status, 201);
    bookingId = res.body.booking._id;

    const accept = await request(app).patch(`/api/bookings/${bookingId}/status`).set(auth('customer')).send({ status: 'accepted' });
    assert.equal(accept.status, 403);
  });

  test('provider cannot book own listing', async () => {
    const date = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const res = await request(app).post('/api/bookings').set(auth('provider')).send({ listingId, date });
    assert.equal(res.status, 400);
  });

  test('unrelated users cannot touch the booking', async () => {
    const res = await request(app).patch(`/api/bookings/${bookingId}/status`).set(auth('other')).send({ status: 'rejected' });
    assert.equal(res.status, 403);
  });

  test('provider accepts and then completes', async () => {
    const accepted = await request(app).patch(`/api/bookings/${bookingId}/status`).set(auth('provider')).send({ status: 'accepted' });
    assert.equal(accepted.status, 200);
    const completed = await request(app).patch(`/api/bookings/${bookingId}/status`).set(auth('provider')).send({ status: 'completed' });
    assert.equal(completed.status, 200);
    assert.equal(completed.body.booking.status, 'completed');
  });
});

describe('listings search', () => {
  test('handles regex special characters safely', async () => {
    const res = await request(app).get('/api/listings').query({ q: '(((a+)+)+$' });
    assert.equal(res.status, 200);
  });

  test('returns rating aggregates', async () => {
    const res = await request(app).get('/api/listings').query({ q: 'plumber' });
    assert.equal(res.status, 200);
    assert.equal(res.body.items[0].avgRating, 4);
    assert.equal(res.body.items[0].reviewCount, 1);
    assert.equal(res.body.items[0].reviews, undefined);
  });
});

describe('AI endpoints (heuristic fallback without an API key)', () => {
  test('smart search turns text into filters', async () => {
    const res = await request(app).post('/api/ai/smart-search').send({ query: 'cheap plumber in Bengaluru under 500' });
    assert.equal(res.status, 200);
    assert.equal(res.body.ai, false);
    assert.equal(res.body.filters.q, 'plumber');
    assert.equal(res.body.filters.city, 'Bengaluru');
    assert.equal(res.body.filters.maxPrice, 500);
  });

  test('assistant recommends matching listings', async () => {
    const res = await request(app)
      .post('/api/ai/assistant')
      .send({ messages: [{ role: 'user', content: 'My kitchen tap is leaking badly' }] });
    assert.equal(res.status, 200);
    assert.ok(res.body.reply.length > 10);
    assert.equal(res.body.listings[0]._id, listingId);
  });

  test('listing writer is limited to providers', async () => {
    assert.equal((await request(app).post('/api/ai/listing-description').set(auth('customer')).send({ title: 'x' })).status, 403);
    const res = await request(app).post('/api/ai/listing-description').set(auth('provider')).send({ title: 'AC repair', category: 'ac repair' });
    assert.equal(res.status, 200);
    assert.ok(res.body.description.length > 40);
  });
});
