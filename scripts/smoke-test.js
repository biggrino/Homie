/**
 * Uji cepat backend Vercel tanpa internet: memakai penyimpanan memori, lalu mencoba login, transaksi,
 * penulisan bersamaan, backup, dan impor. Jalankan: npm test
 */
import assert from 'node:assert/strict';

process.env.SESSION_SECRET = process.env.SESSION_SECRET || 'uji-lokal-' + Math.random();
const { handleApi, setStorage, createMemoryStorage } = await import('../lib/server.js');
const storage = createMemoryStorage();
setStorage(storage);

const call = async (action, data = {}, token) => handleApi({ action, data, token });

const ping = await call('ping');
assert.equal(ping.success, true, 'ping');
const users = await call('getUsers');
assert.ok(users.data.length >= 1, 'ada pengguna default');
const admin = users.data.find((u) => u.role === 'Admin');

const bad = await call('login', { userId: admin.id, pin: '0000' });
assert.equal(bad.code, 'BAD_PIN');
const login = await call('login', { userId: admin.id, pin: '1234' });
assert.equal(login.success, true, login.message);
const token = login.data.token;

const noAuth = await call('getDashboard', {}, 'palsu.token');
assert.equal(noAuth.code, 'AUTH_REQUIRED');

const master = await call('getMasterData', {}, token);
assert.equal(master.success, true, master.message);
const acc = master.data.accounts[0];
const cat = master.data.categories.find((c) => c.type === 'Pengeluaran');

await call('getDashboard', {}, token); // pemanggilan pertama boleh menulis (mis. salin daftar belanja bulanan)
const writesBefore = storage.files.get('homie/db.json').etag;
await call('getDashboard', {}, token);
assert.equal(storage.files.get('homie/db.json').etag, writesBefore, 'membaca tidak menulis ulang database');

const today = new Date().toISOString().slice(0, 10);
const results = await Promise.all([1, 2, 3, 4].map((i) => call('addTransaction', {
  date: today, type: 'Pengeluaran', sourceAccount: acc.id, category: cat.name, amount: 1000 * i,
  description: 'Uji paralel ' + i, paymentMethod: 'Tunai', allowDuplicate: true
}, token)));
results.forEach((r) => assert.equal(r.success, true, r.message));
const list = await call('getTransactions', {}, token);
const mine = list.data.filter((t) => String(t.description).startsWith('Uji paralel'));
assert.equal(mine.length, 4, 'keempat transaksi paralel tersimpan');

const backup = await call('backupToDrive', {}, token);
assert.equal(backup.success, true, backup.message);
assert.ok([...storage.files.keys()].some((k) => k.startsWith('homie/backups/')), 'file backup dibuat');

const exported = await call('exportAll', {}, token);
const tx = exported.data.tables.Transactions;
const headers = Object.keys(tx[0]);
const imported = await call('importDatabase', {
  sheets: { Transactions: [headers, ...tx.slice(0, 2).map((r) => headers.map((h) => r[h]))] }
}, token);
assert.equal(imported.success, true, imported.message);
const after = await call('getTransactions', {}, token);
assert.equal(after.data.length, 2, 'impor mengganti isi tabel');

console.log('Semua uji lulus ✔');
