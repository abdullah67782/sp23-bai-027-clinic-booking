const { createClient } = require('redis');

const TTL = 30;
let ready = false;
let warned = false;

const client = createClient({
  url: process.env.REDIS_URL || 'redis://localhost:6379',
  disableOfflineQueue: true,
  socket: { reconnectStrategy: retries => Math.min(retries * 500, 5000) },
});

client.on('error', err => {
  ready = false;
  if (!warned) console.log('Redis unavailable, reading slots from PostgreSQL:', err.message || err.code);
  warned = true;
});

client.on('ready', async () => {
  // anything cached before the outage may be stale, so clear it first
  try {
    await clearCatalogue();
    ready = true;
    warned = false;
    console.log('Redis connected');
  } catch (err) {
    console.log('Could not clear cache after reconnect:', err.message);
  }
});

// hosted deployments without a Redis server simply read from PostgreSQL
if (process.env.REDIS_URL || process.env.NODE_ENV !== 'production') client.connect().catch(() => {});

// one lock for cache fills and invalidation, so a slow read can't put old data
// back into the cache after a change has cleared it
let lock = Promise.resolve();
function withLock(fn) {
  const run = lock.then(fn, fn);
  lock = run.catch(() => {});
  return run;
}

// expire sooner if a slot starts or ends before the normal TTL
function ttlFor(slots) {
  let ttl = TTL;
  for (const s of slots) {
    for (const t of [s.startTime, s.endTime]) {
      const secs = Math.ceil((new Date(t) - Date.now()) / 1000);
      if (secs > 0 && secs < ttl) ttl = secs;
    }
  }
  return ttl;
}

// load: function that reads from PostgreSQL. slotsOf: picks the slots out of the result for the TTL
async function getOrLoad(key, load, slotsOf) {
  if (!ready) return { data: await load(), hit: false };

  try {
    const cached = await client.get(key);
    if (cached) return { data: JSON.parse(cached), hit: true };
  } catch (err) {
    return { data: await load(), hit: false };
  }

  return withLock(async () => {
    const data = await load();
    if (data && ready) {
      await client.set(key, JSON.stringify(data), { EX: ttlFor(slotsOf(data)) }).catch(() => {});
    }
    return { data, hit: false };
  });
}

async function clearCatalogue(slotId) {
  const keys = [];
  if (slotId) keys.push('slot:' + slotId);
  else for await (const key of client.scanIterator({ MATCH: 'slot:*' })) keys.push(key);
  for await (const key of client.scanIterator({ MATCH: 'slots:*' })) keys.push(key);
  if (keys.length) await client.del(keys);
}

// called after every committed slot or appointment change, before events go out
function invalidate(slotId) {
  if (!ready) return;
  return withLock(() => clearCatalogue(slotId)).catch(err => {
    console.log('Cache invalidation failed:', err.message);
  });
}

module.exports = { getOrLoad, invalidate };
