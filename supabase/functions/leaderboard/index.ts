const origin = Deno.env.get('LEADERBOARD_ORIGIN') ?? 'https://mazak999.github.io';
const databaseUrl = Deno.env.get('SUPABASE_URL');
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
const rateSecret = Deno.env.get('LEADERBOARD_RATE_SECRET');
const difficulties = ['easy', 'medium', 'hard'];
const maxBodyBytes = 1024;

async function readSubmission(request: Request): Promise<unknown> {
  const reader = request.body?.getReader();
  if (!reader) throw new Error('Missing body');
  const decoder = new TextDecoder();
  let size = 0;
  let body = '';
  while (true) {
    const { done, value } = await reader.read();
    if (done) return JSON.parse(body + decoder.decode());
    size += value.byteLength;
    if (size > maxBodyBytes) {
      await reader.cancel();
      throw new Error('Body too large');
    }
    body += decoder.decode(value, { stream: true });
  }
}

async function submitterHash(request: Request, secret: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'],
  );
  const address = request.headers.get('cf-connecting-ip') ?? 'unknown';
  const digest = await crypto.subtle.sign('HMAC', key, encoder.encode(address));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

Deno.serve(async (request) => {
  const requestOrigin = request.headers.get('origin');
  if (requestOrigin && requestOrigin !== origin) return new Response(null, { status: 403 });
  const cors = {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Cache-Control': 'no-store',
    Vary: 'Origin',
  };
  const response = (body: unknown, status = 200) => Response.json(body, { headers: cors, status });
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (request.method !== 'GET' && request.method !== 'POST') return response({ error: 'Method not allowed' }, 405);
  const difficulty = new URL(request.url).searchParams.get('difficulty') ?? '';
  if (!difficulties.includes(difficulty)) return response({ error: 'Invalid difficulty' }, 400);
  if (!databaseUrl || !serviceKey || !rateSecret) return response({ error: 'Leaderboard unavailable' }, 503);

  const headers = { apikey: serviceKey, Authorization: 'Bearer ' + serviceKey };
  try {
    if (request.method === 'GET') {
      const query = new URLSearchParams({
        select: 'name,score', difficulty: 'eq.' + difficulty, order: 'score.desc,sequence.asc', limit: '10',
      });
      const result = await fetch(databaseUrl + '/rest/v1/leaderboard_scores?' + query, { headers });
      if (!result.ok) throw new Error('Read failed');
      return response(await result.json());
    }
    if (!request.headers.get('content-type')?.startsWith('application/json')) {
      return response({ error: 'Expected JSON' }, 415);
    }
    const submission = await readSubmission(request).catch(() => null) as {
      id?: unknown; name?: unknown; score?: unknown;
    } | null;
    const name = typeof submission?.name === 'string' ? submission.name.trim() : '';
    const score = submission?.score;
    if (typeof submission?.id !== 'string' || !/^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(submission.id)
        || !name || name.length > 24 || /[\u0000-\u001f\u007f]/.test(name)
        || typeof score !== 'number' || !Number.isInteger(score) || score < 1 || score > 1000000) {
      return response({ error: 'Invalid score submission' }, 400);
    }
    const result = await fetch(databaseUrl + '/rest/v1/rpc/submit_leaderboard_score', {
      method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        p_id: submission.id, p_difficulty: difficulty, p_name: name, p_score: score,
        p_submitter: await submitterHash(request, rateSecret),
      }),
    });
    if (!result.ok) throw new Error('Write failed');
    const outcome = await result.json();
    if (outcome === 'rate_limited') return response({ error: 'Too many submissions. Try again shortly.' }, 429);
    if (outcome === 'conflict') return response({ error: 'This score was already submitted.' }, 409);
    if (outcome !== 'saved' && outcome !== 'below_cutoff') throw new Error('Unexpected submission result');
    return response({ saved: outcome === 'saved' });
  } catch {
    return response({ error: 'Leaderboard unavailable. Try again shortly.' }, 503);
  }
});
