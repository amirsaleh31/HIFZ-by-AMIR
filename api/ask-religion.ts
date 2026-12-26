import { handleAskReligionRequest } from '../src/server/ask-religion-core.js';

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
  await new Promise<void>((resolve) => {
    req.on!('data', (chunk) => {
      if (chunk !== undefined) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
      }
    });
    req.on!('end', () => resolve());
    req.on!('error', () => resolve());
  });

  if (chunks.length === 0) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    return {};
  }
}

function getHeaderString(req: ServerlessReq, name: string): string {
  const raw = req.headers?.[name] ?? req.headers?.[name.toLowerCase()];
  if (Array.isArray(raw)) return raw[0] ?? '';
  return typeof raw === 'string' ? raw : '';
}

export default async function handler(req: ServerlessReq, res: ServerlessRes): Promise<void> {
  const method = (req.method || 'GET').toUpperCase();
  const body = method === 'POST' ? await readJsonBody(req) : undefined;
  const forwarded = getHeaderString(req, 'x-forwarded-for');
  const clientIp = (forwarded.split(',')[0] || req.socket?.remoteAddress || 'anon').trim();
  const requestId = (getHeaderString(req, 'x-vercel-id') || getHeaderString(req, 'x-request-id')).trim() || undefined;

  const result = await handleAskReligionRequest({
    method,
    body,
    clientIp,
    requestId,
  });

  for (const [k, v] of Object.entries(result.headers)) {
    res.setHeader(k, v);
  }
  res.status(result.status).json(result.body);
}
