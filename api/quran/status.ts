import { handleQuranStatusRequest } from '../../src/server/quran-status-core.js';

interface ServerlessReq {
  method?: string;
}

interface ServerlessRes {
  status: (code: number) => ServerlessRes;
  setHeader: (name: string, value: string) => void;
  json: (payload: Record<string, unknown>) => void;
}

export default function handler(req: ServerlessReq, res: ServerlessRes): void {
  const result = handleQuranStatusRequest({ method: req.method || 'GET' });
  for (const [k, v] of Object.entries(result.headers)) {
    res.setHeader(k, v);
  }
  res.status(result.status).json(result.body);
}
