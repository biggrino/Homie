/**
 * Vercel Function: POST /api — satu-satunya endpoint backend Homie.
 * Body: {"action":"getDashboard","token":"…","data":{…}} (Content-Type text/plain atau application/json).
 * GET /api?action=ping|getUsers untuk cek server dari browser.
 */
import { handleApi } from '../lib/server.js';

const GET_ALLOWED = ['ping', 'getUsers'];
const MAX_BODY = 4 * 1024 * 1024;

function json(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
  });
}

export async function GET(request) {
  const action = new URL(request.url).searchParams.get('action') || 'ping';
  if (!GET_ALLOWED.includes(action)) return json({ success: false, message: `Gunakan metode POST untuk aksi "${action}".` });
  return run({ action, data: {} });
}

export async function POST(request) {
  const text = await request.text();
  if (text.length > MAX_BODY) return json({ success: false, code: 'VALIDATION', message: 'Data terlalu besar (maksimal 4 MB per permintaan).' }, 413);
  let body;
  try {
    body = JSON.parse(text || '{}');
  } catch {
    return json({ success: false, message: 'Format permintaan tidak valid (bukan JSON).' }, 400);
  }
  return run(body);
}

async function run(body) {
  try {
    return json(await handleApi(body));
  } catch (err) {
    console.error('Homie API error:', err);
    return json({ success: false, code: 'SERVER_ERROR', message: 'Server gagal memproses permintaan. Coba lagi sebentar lagi.' }, 500);
  }
}
