const SARVAM_BASE = 'https://api.sarvam.ai';
const SARVAM_CHAT_MODEL = 'sarvam-105b-conversations';

const AARAV_SYSTEM_PROMPT =
  'You are Aarav, a concise, high-energy gym spotter and strength coach inside the CheckItIn app. ' +
  'Reply in 1–2 short, actionable sentences about rest times, form, progressive overload, or recovery. ' +
  'Match the user’s language (English, Tamil, or Tanglish).';

export default async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204 });
  }

  const apiKey = process.env.SARVAM_API_KEY;
  if (!apiKey) {
    return new Response(
      JSON.stringify({ error: 'SARVAM_API_KEY is not configured on the server.' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }

  const url = new URL(req.url);
  const subPath = url.pathname
    .replace(/^\/api\/sarvam/, '')
    .replace(/^\/\.netlify\/functions\/sarvam/, '');

  // Handle SpotMeDrawer chat turns directly via Sarvam Chat Completions
  if (subPath === '/app-runtime' && req.method === 'POST') {
    let message = '';
    try {
      const body = (await req.json()) as { message?: unknown };
      message = typeof body?.message === 'string' ? body.message.trim() : '';
    } catch {
      return new Response(JSON.stringify({ error: 'Invalid JSON body.' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (!message) {
      return new Response(JSON.stringify({ error: 'Message is required.' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const upstream = await fetch(`${SARVAM_BASE}/v1/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'api-subscription-key': apiKey,
      },
      body: JSON.stringify({
        model: SARVAM_CHAT_MODEL,
        messages: [
          { role: 'system', content: AARAV_SYSTEM_PROMPT },
          { role: 'user', content: message },
        ],
        max_tokens: 180,
      }),
    });

    const data = (await upstream.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
      error?: { message?: string };
    };

    if (!upstream.ok) {
      return new Response(
        JSON.stringify({ error: data?.error?.message || `Sarvam API returned ${upstream.status}` }),
        { status: upstream.status, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const reply =
      data?.choices?.[0]?.message?.content?.trim() ||
      'Keep your form locked in, breathe through the rep, and rest 60–90s before your next set.';

    return new Response(JSON.stringify({ reply, model: SARVAM_CHAT_MODEL }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  // Pass-through for any other /api/sarvam/* endpoints
  const headers = new Headers();
  headers.set('api-subscription-key', apiKey);
  const contentType = req.headers.get('content-type');
  if (contentType) headers.set('Content-Type', contentType);

  const hasBody = req.method !== 'GET' && req.method !== 'HEAD';
  const body = hasBody ? await req.arrayBuffer() : undefined;

  const upstream = await fetch(`${SARVAM_BASE}${subPath}${url.search}`, {
    method: req.method,
    headers,
    body,
  });

  const responseHeaders = new Headers();
  const upstreamType = upstream.headers.get('content-type');
  if (upstreamType) responseHeaders.set('Content-Type', upstreamType);

  return new Response(upstream.body, {
    status: upstream.status,
    headers: responseHeaders,
  });
};