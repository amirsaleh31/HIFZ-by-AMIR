import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { handleAskReligionRequest } from './src/server/ask-religion-core.js';
import { handleAssistantRequest } from './src/server/assistant-core.js';
import { parseTrustProxyHops, resolveTrustedClientIp } from './src/server/client-ip.js';
import { handleQuranStatusRequest } from './src/server/quran-status-core.js';

const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === 'production';
const TRUST_PROXY_HOPS = parseTrustProxyHops(process.env.TRUST_PROXY);

const app = express();
if (TRUST_PROXY_HOPS > 0) {
  app.set('trust proxy', TRUST_PROXY_HOPS);
}
app.use(express.json({ limit: '100kb' }));

app.get('/api/quran/status', (req, res) => {
  const result = handleQuranStatusRequest({ method: req.method });
  for (const [k, v] of Object.entries(result.headers)) {
    res.setHeader(k, v);
  }
  return res.status(result.status).json(result.body);
});

app.post('/api/assistant', async (req, res) => {
  const { ip: clientIp } = resolveTrustedClientIp({
    forwardedForHeader: req.headers['x-forwarded-for'],
    remoteAddress: req.socket.remoteAddress,
    trustProxyHops: TRUST_PROXY_HOPS,
  });
  const result = await handleAssistantRequest({
    method: req.method,
    body: req.body,
    clientIp,
  });
  for (const [k, v] of Object.entries(result.headers)) {
    res.setHeader(k, v);
  }
  return res.status(result.status).json(result.body);
});

// ---------------------------------------------------------------------------
// Dedicated «اسأل عن دينك» endpoint — delegates to shared framework-free core
// (completely isolated from /api/assistant and /api/quran/status)
// ---------------------------------------------------------------------------
app.all('/api/ask-religion', async (req, res) => {
  const { ip: clientIp } = resolveTrustedClientIp({
    forwardedForHeader: req.headers['x-forwarded-for'],
    remoteAddress: req.socket.remoteAddress,
    trustProxyHops: TRUST_PROXY_HOPS,
  });
  const result = await handleAskReligionRequest({
    method: req.method,
    body: req.body,
    clientIp,
  });
  for (const [k, v] of Object.entries(result.headers)) {
    res.setHeader(k, v);
  }
  return res.status(result.status).json(result.body);
});

async function startServer() {
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    // Vite 8 injects /@vite/client which tries to connect to :24678 even when hmr/ws are false
    // in middlewareMode. Swap in a no-op transport (instead of skipping connect) so WebSocket
    // handshakes are avoided AND callers like vite-plugin-pwa never throw SendBeforeConnectError.
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result?.code) return next();
        const patched = result.code.replace(
          /const transport = normalizeModuleRunnerTransport\([\s\S]*?\}\)\(\)\);/,
          'const transport = normalizeModuleRunnerTransport({ async connect() {}, async disconnect() {}, send() {} });',
        );
        res.type('application/javascript').send(patched);
      } catch (err) {
        next(err);
      }
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`HIFZ server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start HIFZ server:', err);
  process.exit(1);
});
