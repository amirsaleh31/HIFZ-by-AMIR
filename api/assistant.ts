import { handleAssistantRequest } from '../src/server/assistant-core.js';
import { parseTrustProxyHops, resolveTrustedClientIp } from '../src/server/client-ip.js';

const TRUST_PROXY_HOPS = parseTrustProxyHops(process.env.TRUST_PROXY);

interface ServerlessReq {
  method?: string;
  body?: unknown;
  headers?: Record<string, string | string[] | undefined>;
  socket?: { remoteAddress?: string };
  on?: (event: string, cb: (chunk?: unknown) => void) => void;
}

interface ServerlessRes {
  status: (code: number) => ServerlessRes;
  setHeader: (name: string, value: string) => void;
  json: (payload: Record<string, unknown>) => void;
}

async function readJsonBody(req: ServerlessReq): Promise<unknown> {
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === 'string') {
      try {
        return JSON.parse(req.body);
      } catch {
        return {};
      }
    }
    if (Buffer.isBuffer(req.body)) {
      try {
        return JSON.parse(req.body.toString('utf8'));
      } catch {
        return {};
      }
    }
    return req.body;
  }
  if (typeof req.on !== 'function') return {};
  const chunks: Buffer[] = [];
  let totalBytes = 0;
  const maxBytes = 64 * 1024;
  await new Promise<void>((resolve) => {
    req.on!('data', (chunk) => {
      if (chunk !== undefined) {
        const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk));
        totalBytes += buf.length;
        if (totalBytes <= maxBytes) chunks.push(buf);
      }
    });
    req.on!('end', () => resolve());
    req.on!('error', () => resolve());
  });
  if (chunks.length === 0 || totalBytes > maxBytes) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    return {};
  }
}

export default async function handler(req: ServerlessReq, res: ServerlessRes): Promise<void> {
  const method = (req.method || 'POST').toUpperCase();
  const body = method === 'POST' ? await readJsonBody(req) : undefined;
  const { ip: clientIp } = resolveTrustedClientIp({
    forwardedForHeader: req.headers?.['x-forwarded-for'],
    remoteAddress: req.socket?.remoteAddress,
    trustProxyHops: TRUST_PROXY_HOPS,
  });
  const result = await handleAssistantRequest({ method, body, clientIp });
  for (const [k, v] of Object.entries(result.headers)) {
    res.setHeader(k, v);
  }
  res.status(result.status).json(result.body);
}
