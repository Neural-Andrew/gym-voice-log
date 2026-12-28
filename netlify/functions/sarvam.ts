const SARVAM_BASE = 'https://api.sarvam.ai';
const SARVAM_APP_RUNTIME_BASE = 'https://apps.sarvam.ai/api/app-runtime';

export default async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204 });
  }

  const apiKey = process.env.SARVAM_API_KEY;
  if (!apiKey) {
    return new Response(
      JSON.stringify({ error: 'SARVAM_API_KEY is not configured on the server.' }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }

  const url = new URL(req.url);
  const subPath = url.pathname
    .replace(/^\/api\/sarvam/, '')
    .replace(/^\/\.netlify\/functions\/sarvam/, '');

  const isAppRuntime =
    subPath === '/app-runtime' || subPath.startsWith('/app-runtime/');

  const runtimeSubPath = subPath.replace(/^\/app-runtime/, '');
  const targetUrl = isAppRuntime
    ? `${SARVAM_APP_RUNTIME_BASE}${runtimeSubPath}${url.search}`
    : `${SARVAM_BASE}${subPath}${url.search}`;

  const headers = new Headers();
  if (isAppRuntime) {
    headers.set('X-API-Key', apiKey);
  } else {
    headers.set('api-subscription-key', apiKey);
  }

  const contentType = req.headers.get('content-type');
  if (contentType) {
    headers.set('Content-Type', contentType);
  }

  const hasBody = req.method !== 'GET' && req.method !== 'HEAD';
  const body = hasBody ? await req.arrayBuffer() : undefined;

  const upstream = await fetch(targetUrl, {
    method: req.method,
    headers,
    body,
  });

  const responseHeaders = new Headers();
  const upstreamType = upstream.headers.get('content-type');
  if (upstreamType) {
    responseHeaders.set('Content-Type', upstreamType);
  }
  responseHeaders.set('X-Sarvam-Target', targetUrl);

  // If app-runtime returns 404/405/501 on a POST, return a structured JSON fallback
  // so Spot me (Aarav) stays usable during demos while exposing the exact upstream status.
  if (isAppRuntime && req.method === 'POST' && [404, 405, 501].includes(upstream.status)) {
    let rawPayload: unknown = null;
    try {
      rawPayload = await req.clone().json();
    } catch {
      rawPayload = null;
    }

    const message =
      rawPayload && typeof rawPayload === 'object' && 'message' in rawPayload
        ? String((rawPayload as { message?: unknown }).message ?? '')
        : '';

    const reply = message
      ? `Aarav proxy fallback: upstream app-runtime returned ${upstream.status} for "${message}". Keep form tight, control eccentric tempo, and rest 60–90s between working sets.`
      : `Aarav proxy fallback: upstream app-runtime returned ${upstream.status}.`;

    return new Response(
      JSON.stringify({
        fallback: true,
        upstreamStatus: upstream.status,
        targetUrl,
        reply,
      }),
      {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'X-Sarvam-Target': targetUrl,
          'X-Sarvam-Fallback': 'true',
        },
      }
    );
  }

  return new Response(upstream.body, {
    status: upstream.status,
    headers: responseHeaders,
  });
};