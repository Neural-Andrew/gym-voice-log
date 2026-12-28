const SARVAM_BASE = 'https://api.sarvam.ai';
const SARVAM_APP_RUNTIME_BASE = 'https://apps.sarvam.ai/api/app-runtime';

export default async (req: Request) => {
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

  return new Response(upstream.body, {
    status: upstream.status,
    headers: responseHeaders,
  });
};