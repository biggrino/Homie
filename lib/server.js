/**
 * server.js — menjalankan backend Homie (folder backend/) di Vercel Function dengan database di Vercel Blob.
 *
 * Seluruh database (semua "sheet", cache, dan pengaturan rahasia seperti API key Gemini) disimpan sebagai
 * satu file JSON privat: homie/db.json. Setiap permintaan:
 *   1. membaca db.json (memakai ETag agar cepat bila tidak berubah),
 *   2. menjalankan router handleRequest_ yang sama dengan Mode Demo,
 *   3. bila ada perubahan, menulis db.json dengan syarat ETag masih sama (ifMatch). Bila ada yang menulis lebih
 *      dulu, permintaan diulang dengan data terbaru — pengganti LockService di Apps Script.
 */
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { get, head, put, BlobNotFoundError, BlobPreconditionFailedError } from '@vercel/blob';
import { GAS_FILES, createGasRuntime, createState, serializeState } from '../js/gas-runtime.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DB_PATH = process.env.HOMIE_DB_PATH || 'homie/db.json';
const BACKUP_PREFIX = 'homie/backups/';
const MAX_ATTEMPTS = 5;

/* ------------------------------ Token sesi (HMAC) ------------------------------ */

function sessionSecret() {
  const secret = process.env.SESSION_SECRET || process.env.BLOB_READ_WRITE_TOKEN;
  if (!secret) throw new Error('SESSION_SECRET belum diatur di Environment Variables Vercel.');
  return secret;
}

const b64url = (buf) => Buffer.from(buf).toString('base64url');

const HomieAuth = {
  sign(payload, ttlSeconds) {
    const body = b64url(JSON.stringify({ ...payload, exp: Date.now() + ttlSeconds * 1000 }));
    return body + '.' + b64url(createHmac('sha256', sessionSecret()).update(body).digest());
  },
  verify(token) {
    const [body, sig] = String(token || '').split('.');
    if (!body || !sig) return null;
    const expected = createHmac('sha256', sessionSecret()).update(body).digest();
    const given = Buffer.from(sig, 'base64url');
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
    try {
      const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
      return payload && payload.exp > Date.now() ? payload : null;
    } catch {
      return null;
    }
  }
};

/* ------------------------------ UrlFetchApp (sinkron) ------------------------------ */

// Kode backend bergaya Apps Script bersifat sinkron, jadi UrlFetchApp.fetch dijalankan di proses Node terpisah
// (execFileSync). Hanya dipakai fitur Baca Struk AI (Google Gemini), bila Admin mengisi API key.
const FETCH_CHILD = `
let input = '';
process.stdin.on('data', (c) => { input += c; });
process.stdin.on('end', async () => {
  const { url, options } = JSON.parse(input);
  try {
    const res = await fetch(url, options);
    process.stdout.write(JSON.stringify({ code: res.status, text: await res.text() }));
  } catch (err) {
    process.stdout.write(JSON.stringify({ error: String(err && err.message || err) }));
  }
});`;

const UrlFetchApp = {
  fetch(url, options = {}) {
    const headers = { ...(options.headers || {}) };
    if (options.contentType) headers['Content-Type'] = options.contentType;
    const init = { method: String(options.method || 'get').toUpperCase(), headers };
    if (options.payload !== undefined && init.method !== 'GET') init.body = String(options.payload);
    const out = execFileSync(process.execPath, ['-e', FETCH_CHILD], {
      input: JSON.stringify({ url, options: init }),
      timeout: 55000,
      maxBuffer: 20 * 1024 * 1024
    });
    const res = JSON.parse(out.toString('utf8'));
    if (res.error) throw new Error(res.error);
    if (res.code >= 400 && !options.muteHttpExceptions) throw new Error('HTTP ' + res.code + ': ' + res.text.slice(0, 300));
    return { getResponseCode: () => res.code, getContentText: () => res.text };
  }
};

/* ------------------------------ Runtime ------------------------------ */

let runtime = null;

function getRuntime() {
  if (!runtime) {
    const sources = GAS_FILES.map((f) => readFileSync(path.join(ROOT, 'backend', f), 'utf8'));
    runtime = createGasRuntime(sources, { globals: { HomieAuth, UrlFetchApp } });
  }
  return runtime;
}

/* ------------------------------ Penyimpanan ------------------------------ */

class ConflictError extends Error {}

/** Vercel Blob (privat). read → { text, etag } | null; write(text, etag) → etag baru, ConflictError bila ETag berubah. */
const blobStorage = {
  memo: null, // salinan terakhir di instance ini agar pembacaan berikutnya cukup cek ETag (304)
  // ETag diambil dari head() (format API Blob yang sama dengan put/ifMatch), BUKAN dari header HTTP get():
  // keduanya berbeda format sehingga ifMatch dengan ETag dari get() selalu dianggap konflik.
  // Bila isi berubah lagi di antara head() dan get(), penulisan berikutnya gagal ifMatch dan diulang — tetap aman.
  async read(pathname) {
    let meta;
    try {
      meta = await head(pathname);
    } catch (err) {
      if (err instanceof BlobNotFoundError) {
        this.memo = null;
        return null;
      }
      throw err;
    }
    if (this.memo && this.memo.etag === meta.etag) return this.memo;
    const result = await get(pathname, { access: 'private', useCache: false });
    if (!result || result.statusCode !== 200) throw new Error('Gagal membaca database dari Vercel Blob.');
    this.memo = { text: await new Response(result.stream).text(), etag: meta.etag };
    return this.memo;
  },
  async write(pathname, text, etag) {
    try {
      const blob = await put(pathname, text, {
        access: 'private',
        contentType: 'application/json',
        addRandomSuffix: false,
        allowOverwrite: Boolean(etag),
        ...(etag ? { ifMatch: etag } : {})
      });
      if (pathname === DB_PATH) this.memo = { text, etag: blob.etag };
      return blob.etag;
    } catch (err) {
      if (err instanceof BlobPreconditionFailedError || /precondition|already exists/i.test(String(err && err.message))) {
        console.warn('Homie: penulisan database bentrok (ETag berubah), diulang.', String(err && err.message));
        throw new ConflictError();
      }
      throw err;
    }
  },
  async save(pathname, text) {
    await put(pathname, text, { access: 'private', contentType: 'application/json', addRandomSuffix: false, allowOverwrite: true });
  }
};

/** Penyimpanan memori untuk uji lokal (HOMIE_STORAGE=memory). Data hilang saat proses berhenti. */
export function createMemoryStorage() {
  const files = new Map();
  let n = 0;
  return {
    files,
    async read(pathname) { return files.get(pathname) || null; },
    async write(pathname, text, etag) {
      const current = files.get(pathname);
      if ((current?.etag || null) !== (etag || null)) throw new ConflictError();
      const next = { text, etag: 'e' + (++n) };
      files.set(pathname, next);
      return next.etag;
    },
    async save(pathname, text) { files.set(pathname, { text, etag: 'e' + (++n) }); }
  };
}

let storage = process.env.HOMIE_STORAGE === 'memory' ? createMemoryStorage() : blobStorage;

/** Untuk pengujian: mengganti tempat penyimpanan. */
export function setStorage(next) {
  storage = next;
}

/** Menjalankan satu permintaan API { action, data, token } dan mengembalikan objek respons JSON. */
export async function handleApi(body) {
  const rt = getRuntime();
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const current = await storage.read(DB_PATH);
    const data = current ? JSON.parse(current.text) : {};
    const before = current ? JSON.stringify(serializeState(createState(data))) : '';
    const state = createState(data);
    rt.setState(state);
    const result = rt.handle(body);
    const after = JSON.stringify(serializeState(state));
    if (after === before) return result;
    try {
      await storage.write(DB_PATH, after, current ? current.etag : null);
    } catch (err) {
      if (err instanceof ConflictError) {
        await new Promise((r) => setTimeout(r, 50 + Math.random() * 200 * (attempt + 1)));
        continue;
      }
      throw err;
    }
    for (const name of state.backups) await storage.save(BACKUP_PREFIX + name, after);
    return result;
  }
  console.error('Homie: penulisan database gagal setelah ' + MAX_ATTEMPTS + ' percobaan (aksi ' + (body && body.action) + ').');
  return { success: false, code: 'BUSY', message: 'Server sedang sibuk memproses data lain. Coba lagi beberapa detik lagi.' };
}
