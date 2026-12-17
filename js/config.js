/**
 * KONFIGURASI
 * API_URL: alamat backend. Di Vercel cukup "/api" (backend ada di domain yang sama, folder api/).
 * Kosongkan API_URL (atau DEMO_MODE: true) untuk Mode Demo: data contoh di browser, tidak tersimpan.
 *
 * JANGAN menaruh password, token, API key, atau kredensial rahasia apa pun di file ini.
 */
const CONFIG = {
  API_URL: "/api",

  // true = paksa Mode Demo walaupun API_URL sudah diisi (untuk mencoba tampilan saja).
  DEMO_MODE: false
};
