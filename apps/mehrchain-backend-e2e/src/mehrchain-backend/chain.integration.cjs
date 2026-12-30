'use strict';

// Run via stdin inside the smoke container. Never load a developer's .env.
const { randomUUID } = require('node:crypto');
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const db = new PrismaClient();
let checks = 0;
function check(condition, label) {
  if (!condition) throw new Error(label);
  checks++;
}

async function request(token, path, body, expected = body ? 201 : 200, method = body ? 'POST' : 'GET') {
  const response = await fetch(`http://127.0.0.1:3002/api/${path}`, {
    method,
    redirect: 'error',
    signal: AbortSignal.timeout(10000),
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: JSON.stringify(body),
  });
  const route = path.startsWith('chain/invite/') ? 'invite acceptance' : path.split('/')[0];
  check(response.status === expected, `${method} ${route}: expected ${expected}, got ${response.status}`);
  if (response.ok) return response.json();
}

async function account(name) {
  const email = `${name}@example.invalid`;
  const password = randomUUID();
  // Keep the account away from midnight during this same-day scenario.
  const timeZone = new Date().getUTCHours() < 12 ? 'Asia/Tokyo' : 'America/Los_Angeles';
  const user = await db.user.create({
    data: {
      name, email, timeZone, isEmailVerified: true, passwordSetAt: new Date(),
      passwordHash: await bcrypt.hash(password, 10),
    },
  });
  return async () => {
    const { accessToken } = await request(null, 'auth/login', { email, password });
    const me = await request(accessToken, 'auth/me');
    check(me.id === user.id, 'session owner');
    return accessToken;
  };
}

async function connection(token) {
  const rows = await request(token, 'chain/connections');
  check(rows.length === 1, 'one active connection');
  return rows[0];
}

async function run() {
  check(process.env.DATABASE_URL === 'postgresql://postgres:container-fixture@127.0.0.1:15432/mehrchain',
    'requires disposable CI database');
  check(await db.user.count() === 0, 'requires empty fixtures');
  const loginA = await account('walker');
  const loginB = await account('reader');
  const a = await loginA();
  const b = await loginB();
  check(a !== b, 'independent sessions');
  await request(null, 'chain/connections', undefined, 401);

  const username = 'walker_test';
  const availability = 'auth/username-availability?username=' + username;
  check((await request(a, availability)).available === true, 'available username');
  await request(a, 'auth/username', { username }, 200, 'PATCH');
  check((await request(a, 'auth/me')).username === username, 'saved username');
  check((await request(b, availability)).available === false, 'reserved for owner');

  const habit = { category: 'health', totalDays: 21, isPublic: true };
  const walk = await request(a, 'commitments', { ...habit, title: 'Walk', why: 'Private motive' });
  const read = await request(b, 'commitments', { ...habit, title: 'Read' });
  check(walk.id !== read.id, 'distinct habits');
  const invite = await request(a, 'chain/invite', { commitmentId: walk.id });
  const accept = `chain/invite/${invite.inviteCode}/accept`;
  await request(b, accept, { commitmentId: walk.id }, 404);
  await request(b, accept, { commitmentId: read.id });
  const before = await connection(b);
  check(before.partnerCommitment.title === 'Walk' && !JSON.stringify(before).includes('Private motive'),
    'only shared habit details');
  check(before.supportCards.length === 0, 'no card before completion');
  const complete = `commitments/${walk.id}/complete`;
  const heart = `chain/connections/${before.id}/heart`;
  await request(b, complete, {}, 403, 'PATCH');
  await request(b, heart, { completionId: randomUUID() }, 400);
  check(await db.commitmentLog.count() === 0 && await db.chainHeart.count() === 0, 'no early writes');

  // Ignore both results, then retry explicitly after the writes have settled.
  const submit = () => request(a, complete, { note: 'Private note' }, 200, 'PATCH');
  await Promise.all([submit(), submit()]);
  await submit();
  const stored = await db.commitment.findUniqueOrThrow({ where: { id: walk.id } });
  const logs = await db.commitmentLog.findMany();
  check(stored.currentDay === 1 && stored.currentStreak === 1, 'one stored streak step');
  check(logs.length === 1 && logs[0].commitmentId === walk.id && !!logs[0].dayKey,
    'one dated log');
  const activity = await connection(b);
  check(activity.supportCards.length === 1 && !JSON.stringify(activity).includes('Private note'),
    'one card without private notes');
  const [card] = activity.supportCards;
  check(card.completionId === logs[0].id && card.sentAt === null && !card.allowanceUsed, 'available for support');
  const payload = { completionId: card.completionId };
  await request(a, heart, payload, 404);
  check(await db.chainHeart.count() === 0, 'foreign connection cannot send');
  const sent = await request(b, heart, payload);
  check(sent.heartSent && !!sent.heartSentAt, 'confirmed send');
  check((await connection(a)).receivedHeartCount === 1, 'one received heart');

  const freshA = await loginA();
  const freshB = await loginB();
  const replay = await request(freshB, heart, payload);
  check(replay.heartSentAt === sent.heartSentAt, 'stable receipt on retry');
  const owner = await request(freshA, 'commitments/sync');
  const partner = await request(freshB, 'commitments/sync');
  check(owner.commitments.length === 1 && owner.commitments[0].id === walk.id &&
    owner.commitments[0].currentDay === 1 && owner.commitments[0].logs.length === 1 &&
    owner.commitments[0].logs[0].id === card.completionId, 'one durable completion');
  check(partner.commitments.length === 1 && partner.commitments[0].id === read.id &&
    partner.commitments[0].currentDay === 0, 'partner sees only own unchanged habit');
  const after = await connection(freshB);
  check(after.supportCards.length === 1 && after.supportCards[0].completionId === card.completionId &&
    after.supportCards[0].sentAt === sent.heartSentAt, 'one acknowledged card after reload');
  check((await connection(freshA)).receivedHeartCount === 1, 'one heart after reload');
  const hearts = await db.chainHeart.findMany();
  check(hearts.length === 1 && hearts[0].completionId === card.completionId &&
    hearts[0].recipientCommitmentId === walk.id && hearts[0].senderId === before.userId,
    'one durable heart for the correct completion');
  console.log(`Chain integration passed: ${checks} checks`);
}

run().catch((error) => {
  console.error('Chain integration failed after', checks, 'checks:',
    error.constructor === Error ? error.message : error.name);
  process.exitCode = 1;
}).finally(() => db.$disconnect());
