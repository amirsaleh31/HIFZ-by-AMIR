import { handleAssistantRequest } from '../src/server/assistant-core.js';

interface ServerlessReq {
  method?: string;
  body?: unknown;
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

export default async function handler(req: ServerlessReq, res: ServerlessRes): Promise<void> {
  const method = (req.method || 'POST').toUpperCase();
  const body = method === 'POST' ? await readJsonBody(req) : undefined;
  const result = await handleAssistantRequest({ method, body });
  for (const [k, v] of Object.entries(result.headers)) {
    res.setHeader(k, v);
  }
  res.status(result.status).json(result.body);
}
