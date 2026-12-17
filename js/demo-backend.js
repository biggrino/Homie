/**
 * Mode Demo — menjalankan kode backend (folder backend/) langsung di browser dengan database tiruan di memori.
 * Dipakai saat js/config.js tidak berisi API_URL atau DEMO_MODE = true, sehingga aplikasi bisa dicoba tanpa server.
 * Data demo hilang saat halaman dimuat ulang.
 */
import { GAS_FILES, createGasRuntime } from './gas-runtime.js';

export { GAS_FILES, createGasRuntime };

let runtimePromise = null;

/** Memuat file .gs dari folder backend/ (dipakai oleh js/api.js dalam mode demo). */
export function loadDemoRuntime(basePath = './backend/') {
  if (!runtimePromise) {
    runtimePromise = Promise.all(GAS_FILES.map(async (file) => {
      const res = await fetch(basePath + file, { cache: 'no-cache' });
      if (!res.ok) throw new Error('Gagal memuat ' + file + ' untuk mode demo.');
      return res.text();
    })).then(createGasRuntime).catch((err) => { runtimePromise = null; throw err; });
  }
  return runtimePromise;
}
