// Shared team state for the Ugrow outreach tracker.
// Storage: any Redis connected to the Vercel project. Works with either
//   REDIS_URL                                   (Vercel Redis / Redis Cloud, normal TCP connection), or
//   KV_REST_API_URL + KV_REST_API_TOKEN          (Upstash REST; also UPSTASH_REDIS_REST_*).
// Keys:
//   ugrow:ver      integer, bumped on every write batch
//   ugrow:track    hash   leadKey -> JSON record
//   ugrow:changes  zset   leadKey scored by the version of its last write (used for "what changed since X")
import { createClient } from 'redis';

const REDIS_URL = process.env.REDIS_URL;
const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const CONFIGURED = !!(REDIS_URL || (URL_ && TOKEN));
const VER = 'ugrow:ver', TRACK = 'ugrow:track', CHANGES = 'ugrow:changes';
const KEY_RE = /^(\d{6,16}|n\d{1,6})$/;
const MAX_REC = 8000, MAX_BATCH = 5000;

// One atomic write: bump version, then set/delete each record and stamp it with that version.
const WRITE_LUA = `
local v = redis.call('INCR', KEYS[1])
for i = 1, #ARGV, 2 do
  if ARGV[i+1] == '' then redis.call('HDEL', KEYS[2], ARGV[i]) else redis.call('HSET', KEYS[2], ARGV[i], ARGV[i+1]) end
  redis.call('ZADD', KEYS[3], v, ARGV[i])
end
return v`;

// TCP client is created once and reused across requests on the same instance.
let clientP = null;
function tcpClient() {
  if (!clientP) {
    const c = createClient({ url: REDIS_URL, socket: { connectTimeout: 8000, reconnectStrategy: (n) => Math.min(n * 200, 2000) } });
    c.on('error', (e) => console.error('redis', e.message));
    clientP = c.connect().then(() => c).catch((e) => { clientP = null; throw e; });
  }
  return clientP;
}

async function redis(cmds) {
  if (!URL_ || !TOKEN) {
    const c = await tcpClient();
    return Promise.all(cmds.map((cmd) => c.sendCommand(cmd.map(String))));
  }
  const r = await fetch(URL_ + '/pipeline', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify(cmds),
  });
  if (!r.ok) throw new Error('Redis HTTP ' + r.status);
  const out = await r.json();
  return out.map((x) => { if (x.error) throw new Error(x.error); return x.result; });
}

function parse(v) { try { return v ? JSON.parse(v) : null; } catch { return null; } }

async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') return JSON.parse(req.body);
  const chunks = [];
  for await (const c of req) chunks.push(c);
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!CONFIGURED) return res.status(503).json({ error: 'Database not connected. Add a Redis database to this Vercel project.' });
  try {
    if (req.method === 'GET') {
      const since = Math.max(0, parseInt(req.query.since, 10) || 0);
      if (!since) {
        const [ver] = await redis([['GET', VER]]);            // read version first, then data (never miss a write)
        const [flat] = await redis([['HGETALL', TRACK]]);
        const recs = {};
        for (let i = 0; i < flat.length; i += 2) recs[flat[i]] = parse(flat[i + 1]);
        return res.status(200).json({ ver: parseInt(ver, 10) || 0, recs, now: Date.now() });
      }
      const [flat, cur] = await redis([['ZRANGE', CHANGES, '(' + since, '+inf', 'BYSCORE', 'WITHSCORES'], ['GET', VER]]);
      if ((parseInt(cur, 10) || 0) < since) return res.status(200).json({ reset: true, now: Date.now() }); // database was reset: client reloads all
      const keys = [], vers = {};
      let ver = since;
      for (let i = 0; i < flat.length; i += 2) { keys.push(flat[i]); const s = parseInt(flat[i + 1], 10); vers[flat[i]] = s; if (s > ver) ver = s; }
      const recs = {};
      if (keys.length) {
        const [vals] = await redis([['HMGET', TRACK, ...keys]]);
        keys.forEach((k, i) => { recs[k] = parse(vals[i]); });
      }
      return res.status(200).json({ ver, recs, vers, now: Date.now() });
    }

    if (req.method === 'POST') {
      let body;
      try { body = await readBody(req); } catch { return res.status(400).json({ error: 'invalid JSON' }); }
      const changes = body && body.changes;
      if (!changes || typeof changes !== 'object' || Array.isArray(changes)) return res.status(400).json({ error: 'changes must be an object' });
      const keys = Object.keys(changes);
      if (!keys.length) return res.status(400).json({ error: 'no changes' });
      if (keys.length > MAX_BATCH) return res.status(413).json({ error: 'too many changes in one request' });
      const now = Date.now();
      const argv = [];
      for (const k of keys) {
        if (!KEY_RE.test(k)) return res.status(400).json({ error: 'bad key ' + k });
        const v = changes[k];
        if (v === null) { argv.push(k, ''); continue; }
        if (typeof v !== 'object' || Array.isArray(v)) return res.status(400).json({ error: 'bad record ' + k });
        const s = JSON.stringify({ ...v, at: now });              // server clock decides "last updated" time
        if (s.length > MAX_REC) return res.status(413).json({ error: 'record too large ' + k });
        argv.push(k, s);
      }
      const [ver] = await redis([['EVAL', WRITE_LUA, '3', VER, TRACK, CHANGES, ...argv]]);
      return res.status(200).json({ ver, at: now, now });
    }

    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'method not allowed' });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: 'server error' });
  }
}
