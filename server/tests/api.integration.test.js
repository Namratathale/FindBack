import {
  describe,
  it,
  expect,
  beforeAll,
  beforeEach,
  afterAll,
} from 'vitest';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../src/app.js';
import { env } from '../src/config/env.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { Item } from '../src/models/Item.js';
import { Claim } from '../src/models/Claim.js';

function makeItem(overrides = {}) {
  return {
    type: 'lost',
    title: 'Black leather wallet',
    description: 'Brass zipper coin pouch inside.',
    category: 'wallet',
    color: 'black',
    zone: 'library',
    locationDetail: 'Second floor study desk',
    occurredAt: '2026-12-20T10:00:00.000Z',
    reporterName: 'Riya Deshmukh',
    reporterContact: 'riya@example.edu',
    ...overrides,
  };
}

function makeClaim(overrides = {}) {
  return {
    claimantName: 'Aman Shah',
    claimantContact: 'aman@example.edu',
    proofMessage: 'Small brass zipper and blue transit card inside.',
    ...overrides,
  };
}

describe('FindBack API integration (findback_test)', () => {
  beforeAll(async () => {
    if (!env.mongoUriTest) {
      throw new Error('MONGODB_URI_TEST is missing in server/.env');
    }

    const conn = await connectDB(env.mongoUriTest);
    if (conn.connection.name !== 'findback_test') {
      await disconnectDB();
      throw new Error(
        `Refusing to run integration tests against "${conn.connection.name}" (expected "findback_test").`
      );
    }

    await Promise.all([Item.syncIndexes(), Claim.syncIndexes()]);
  }, 30000);

  beforeEach(async () => {
    await Claim.deleteMany({});
    await Item.deleteMany({});
  }, 15000);

  afterAll(async () => {
    if (mongoose.connection.readyState === 1 && mongoose.connection.name === 'findback_test') {
      await Claim.deleteMany({});
      await Item.deleteMany({});
    }
    await disconnectDB();
  }, 30000);

  it('GET /api/meta returns categories, zones, and zoneGraph', async () => {
    const res = await request(app).get('/api/meta');

    expect(res.status).toBe(200);
    expect(res.body.categories).toContain('wallet');
    expect(res.body.zones.length).toBe(9);
    expect(res.body.zoneGraph.library).toContain('lobby');
    expect(res.body.colorFamilies).toContain('black');
  }, 15000);

  it('handles item CRUD, strips protected fields, hides contact info, and validates IDs', async () => {
    const createRes = await request(app)
      .post('/api/items')
      .send(
        makeItem({
          color: '  Navy ',
          status: 'RETURNED',
          claimedBy: '507f1f77bcf86cd799439011',
        })
      );

    expect(createRes.status).toBe(201);
    const created = createRes.body.item;
    expect(created.color).toBe('navy');
    expect(created.status).toBe('OPEN');
    expect(created.claimedBy).toBeNull();
    expect(created).not.toHaveProperty('reporterContact');

    const getRes = await request(app).get(`/api/items/${created._id}`);
    expect(getRes.status).toBe(200);
    expect(getRes.body.item).not.toHaveProperty('reporterContact');

    const patchRes = await request(app)
      .patch(`/api/items/${created._id}`)
      .send({ title: 'Updated navy wallet', color: ' Blue ' });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.item.title).toBe('Updated navy wallet');
    expect(patchRes.body.item.color).toBe('blue');
    expect(patchRes.body.item).not.toHaveProperty('reporterContact');

    const emptyPatch = await request(app).patch(`/api/items/${created._id}`).send({});
    expect(emptyPatch.status).toBe(400);

    const statusOnlyPatch = await request(app)
      .patch(`/api/items/${created._id}`)
      .send({ status: 'RETURNED' });
    expect(statusOnlyPatch.status).toBe(400);

    const badIdRes = await request(app).get('/api/items/not-a-valid-id');
    expect(badIdRes.status).toBe(400);

    const missingIdRes = await request(app).get('/api/items/507f1f77bcf86cd799439011');
    expect(missingIdRes.status).toBe(404);

    const deleteRes = await request(app).delete(`/api/items/${created._id}`);
    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({ deleted: true, id: created._id });
  }, 15000);

  it('filters items, escapes special regex chars in q, paginates, and aggregates stats', async () => {
    await Promise.all([
      request(app).post('/api/items').send(makeItem({ title: 'Wallet [black] (zip)' })),
      request(app)
        .post('/api/items')
        .send(makeItem({ type: 'found', title: 'Red umbrella', category: 'accessories', zone: 'lobby' })),
      request(app)
        .post('/api/items')
        .send(makeItem({ type: 'found', title: 'Silver bottle', category: 'bottle', zone: 'cafeteria' })),
    ]);

    const searchRes = await request(app).get('/api/items').query({ q: '[black] (zip)' });
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.items).toHaveLength(1);
    expect(searchRes.body.items[0].title).toBe('Wallet [black] (zip)');
    expect(searchRes.body.items[0]).not.toHaveProperty('reporterContact');

    const pageRes = await request(app).get('/api/items').query({ type: 'found', page: 1, limit: 1 });
    expect(pageRes.status).toBe(200);
    expect(pageRes.body.items).toHaveLength(1);
    expect(pageRes.body.pagination).toEqual({
      page: 1,
      limit: 1,
      total: 2,
      totalPages: 2,
    });

    const statsRes = await request(app).get('/api/items/stats');
    expect(statsRes.status).toBe(200);
    expect(statsRes.body).toEqual({
      openLost: 1,
      openFound: 2,
      claimed: 0,
      returned: 0,
      total: 3,
      pendingClaims: 0,
    });
  }, 15000);

  it('ranks opposite-type OPEN matches with breakdown and respects minScore', async () => {
    const lostWallet = (
      await request(app).post('/api/items').send(
        makeItem({
          type: 'lost',
          category: 'wallet',
          color: 'black',
          zone: 'library',
          occurredAt: '2026-12-20T10:00:00.000Z',
          title: 'Black leather wallet',
          description: 'brass zipper coin pouch',
        })
      )
    ).body.item;

    const foundStrong = (
      await request(app).post('/api/items').send(
        makeItem({
          type: 'found',
          category: 'wallet',
          color: 'charcoal',
          zone: 'lobby',
          occurredAt: '2026-12-20T12:00:00.000Z',
          title: 'Black leather wallet',
          description: '',
        })
      )
    ).body.item;

    const foundWeak = (
      await request(app).post('/api/items').send(
        makeItem({
          type: 'found',
          category: 'wallet',
          color: 'red',
          zone: 'annex-office',
          occurredAt: '2026-12-01T10:00:00.000Z',
          title: 'Wallet',
          description: '',
        })
      )
    ).body.item;

    // Noise items that must be excluded
    await request(app).post('/api/items').send(makeItem({ type: 'lost', category: 'wallet' }));
    await request(app).post('/api/items').send(makeItem({ type: 'found', category: 'keys' }));
    const claimedFound = (
      await request(app).post('/api/items').send(makeItem({ type: 'found', category: 'wallet' }))
    ).body.item;
    await Item.findByIdAndUpdate(claimedFound._id, { status: 'CLAIMED' });

    const allRes = await request(app).get(`/api/items/${lostWallet._id}/matches`);
    expect(allRes.status).toBe(200);
    expect(allRes.body.matches).toHaveLength(2);
    expect(allRes.body.matches.map((m) => m.item._id)).toEqual([
      foundStrong._id,
      foundWeak._id,
    ]);
    expect(allRes.body.matches[0].score).toBe(73);
    expect(allRes.body.matches[0].breakdown).toEqual({
      color: 22,
      zone: 22,
      time: 20,
      keywords: 9,
    });
    expect(allRes.body.matches[0].zoneHops).toBe(1);
    expect(allRes.body.matches[0].zonePath).toEqual(['library', 'lobby']);
    expect(allRes.body.matches[0].item).not.toHaveProperty('reporterContact');
    expect(allRes.body.matches[1].score).toBe(3);
    expect(allRes.body.matches[1].zoneHops).toBeNull();
    expect(allRes.body.matches[1].zonePath).toEqual([]);

    const filteredRes = await request(app)
      .get(`/api/items/${lostWallet._id}/matches`)
      .query({ minScore: 10 });
    expect(filteredRes.status).toBe(200);
    expect(filteredRes.body.matches).toHaveLength(1);
    expect(filteredRes.body.matches[0].item._id).toBe(foundStrong._id);
  }, 15000);

  it('rejects claims cleanly, hides claimantContact, and validates filters/transitions', async () => {
    const item = (await request(app).post('/api/items').send(makeItem({ type: 'found' }))).body.item;

    // Cannot return an OPEN item
    const earlyReturn = await request(app).patch(`/api/items/${item._id}/return`);
    expect(earlyReturn.status).toBe(409);

    const claimRes = await request(app)
      .post(`/api/items/${item._id}/claims`)
      .send(makeClaim());
    expect(claimRes.status).toBe(201);
    expect(claimRes.body.claim).not.toHaveProperty('claimantContact');

    const badStatusFilter = await request(app).get('/api/claims').query({ status: 'UNKNOWN' });
    expect(badStatusFilter.status).toBe(400);

    const listRes = await request(app).get('/api/claims').query({ status: 'pending' });
    expect(listRes.status).toBe(200);
    expect(listRes.body.claims).toHaveLength(1);
    expect(listRes.body.claims[0]).not.toHaveProperty('claimantContact');
    expect(listRes.body.claims[0].itemId.title).toBe(item.title);

    const rejectRes = await request(app)
      .patch(`/api/claims/${claimRes.body.claim._id}`)
      .send({ status: 'REJECTED', resolutionNote: 'Details did not match.' });
    expect(rejectRes.status).toBe(200);
    expect(rejectRes.body.claim.status).toBe('REJECTED');
    expect(rejectRes.body.claim).not.toHaveProperty('claimantContact');

    const reResolveRes = await request(app)
      .patch(`/api/claims/${claimRes.body.claim._id}`)
      .send({ status: 'APPROVED' });
    expect(reResolveRes.status).toBe(409);

    const itemAfter = await request(app).get(`/api/items/${item._id}`);
    expect(itemAfter.body.item.status).toBe('OPEN');
  }, 15000);

  it('allows only one concurrent approval, auto-rejects rival, and locks returned items', async () => {
    const item = (await request(app).post('/api/items').send(makeItem({ type: 'found' }))).body.item;

    const claimA = (
      await request(app).post(`/api/items/${item._id}/claims`).send(makeClaim({ claimantName: 'Aman' }))
    ).body.claim;
    const claimB = (
      await request(app).post(`/api/items/${item._id}/claims`).send(makeClaim({ claimantName: 'Neha' }))
    ).body.claim;

    const [r1, r2] = await Promise.all([
      request(app).patch(`/api/claims/${claimA._id}`).send({ status: 'APPROVED' }),
      request(app).patch(`/api/claims/${claimB._id}`).send({ status: 'APPROVED' }),
    ]);

    expect([r1.status, r2.status].sort()).toEqual([200, 409]);

    const itemClaims = (await request(app).get(`/api/items/${item._id}/claims`)).body.claims;
    const statuses = itemClaims.map((c) => c.status).sort();
    expect(statuses).toEqual(['APPROVED', 'REJECTED']);

    // New claim on CLAIMED item is rejected
    const lateClaim = await request(app)
      .post(`/api/items/${item._id}/claims`)
      .send(makeClaim({ claimantName: 'Late User' }));
    expect(lateClaim.status).toBe(409);

    // Mark RETURNED
    const returnRes = await request(app).patch(`/api/items/${item._id}/return`);
    expect(returnRes.status).toBe(200);
    expect(returnRes.body.item.status).toBe('RETURNED');
    expect(returnRes.body.item.returnedAt).toBeTruthy();

    // Editing a RETURNED item is blocked
    const editReturned = await request(app)
      .patch(`/api/items/${item._id}`)
      .send({ title: 'Should fail' });
    expect(editReturned.status).toBe(409);
  }, 15000);

  it('enforces at most one APPROVED claim per item via the partial unique index', async () => {
    const item = await Item.create(makeItem({ type: 'found' }));

    await Claim.create({
      itemId: item._id,
      ...makeClaim({ claimantName: 'First' }),
      status: 'APPROVED',
      resolvedAt: new Date(),
    });

    await expect(
      Claim.create({
        itemId: item._id,
        ...makeClaim({ claimantName: 'Second' }),
        status: 'APPROVED',
        resolvedAt: new Date(),
      })
    ).rejects.toMatchObject({ code: 11000 });
  }, 15000);

  it('cascades item deletion to associated claims and rejects malformed JSON', async () => {
    const item = (await request(app).post('/api/items').send(makeItem({ type: 'found' }))).body.item;
    await request(app).post(`/api/items/${item._id}/claims`).send(makeClaim());

    const delRes = await request(app).delete(`/api/items/${item._id}`);
    expect(delRes.status).toBe(200);
    expect(await Claim.countDocuments({ itemId: item._id })).toBe(0);

    const badJson = await request(app)
      .post('/api/items')
      .set('Content-Type', 'application/json')
      .send('{"title": broken');
    expect(badJson.status).toBe(400);
    expect(badJson.body.error).toBe('Invalid JSON in request body.');
  }, 15000);
});
