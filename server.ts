import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { attachLiveVoiceServer } from './server/live.ts';
import { simulator } from './server/simulator.ts';
import { getIncidentTrends30d, loadStore } from './server/store.ts';
import type { ConversationTurn, LanguageCode, ScenarioId } from './src/types/sentinel.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const VALID_SCENARIOS: ScenarioId[] = [
  'db-delay',
  'high-cpu',
  'memory-leak',
  'network-failure',
  'unknown-anomaly',
];

const VALID_LANGUAGES: LanguageCode[] = ['en', 'ta', 'hi', 'te', 'ml', 'kn'];

function sanitizeLanguage(lang: unknown): LanguageCode {
  return typeof lang === 'string' && VALID_LANGUAGES.includes(lang as LanguageCode)
    ? (lang as LanguageCode)
    : 'en';
}

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '1mb' }));

  // Start the 1.5s simulated hospital infrastructure telemetry loop
  simulator.start();

  // Cloud Run / Render health check endpoint
  app.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'project-sentinel-console',
      simulationOnly: true,
      timestamp: new Date().toISOString(),
      uptimeSec: Math.round(process.uptime()),
    });
  });

  app.get('/api/state', (_req, res) => {
    res.json(simulator.getSnapshot());
  });

  app.get('/api/history', (_req, res) => {
    const store = loadStore();
    res.json(store);
  });

  app.get('/api/trends', (_req, res) => {
    res.json({ trends: getIncidentTrends30d() });
  });

  app.post('/api/scenarios/trigger', async (req, res) => {
    try {
      const scenarioId = req.body?.scenarioId;
      if (typeof scenarioId !== 'string' || !VALID_SCENARIOS.includes(scenarioId as ScenarioId)) {
        res.status(400).json({ error: 'Invalid scenarioId supplied.' });
        return;
      }
      const language = sanitizeLanguage(req.body?.language);
      const incident = await simulator.triggerScenario(scenarioId as ScenarioId, language);
      res.json({
        incident,
        snapshot: simulator.getSnapshot(),
      });
    } catch (err) {
      console.error('Error triggering scenario:', err);
      res.status(500).json({ error: 'Failed to trigger simulation scenario.' });
    }
  });

  app.post('/api/scenarios/reset', (_req, res) => {
    const snapshot = simulator.resetToHealthy();
    res.json({ snapshot });
  });

  app.post('/api/incidents/retranslate', async (req, res) => {
    try {
      const language = sanitizeLanguage(req.body?.language);
      const incident = await simulator.retranslateActiveIncident(language);
      res.json({ incident, snapshot: simulator.getSnapshot() });
    } catch (err) {
      console.error('Error retranslating incident:', err);
      res.status(500).json({ error: 'Failed to translate active incident.' });
    }
  });

  app.post('/api/incidents/acknowledge', (req, res) => {
    const actor = typeof req.body?.actor === 'string' && req.body.actor.trim()
      ? req.body.actor.trim().slice(0, 80)
      : 'Sarah Jenkins (SRE)';
    const incident = simulator.acknowledgeIncident(actor);
    res.json({ incident, snapshot: simulator.getSnapshot() });
  });

  app.post('/api/incidents/fix', (req, res) => {
    const fixOptionId = req.body?.fixOptionId;
    if (typeof fixOptionId !== 'string' || !fixOptionId.trim()) {
      res.status(400).json({ error: 'fixOptionId is required.' });
      return;
    }
    const actor = typeof req.body?.actor === 'string' && req.body.actor.trim()
      ? req.body.actor.trim().slice(0, 80)
      : 'Sarah Jenkins (SRE)';
    const result = simulator.executeFix(fixOptionId, actor);
    if (!result) {
      res.status(404).json({ error: 'No active incident or matching fix option found.' });
      return;
    }
    res.json({
      ...result,
      snapshot: simulator.getSnapshot(),
    });
  });

  app.post('/api/incidents/undo', (req, res) => {
    const actionId = req.body?.actionId;
    if (typeof actionId !== 'string' || !actionId.trim()) {
      res.status(400).json({ error: 'actionId is required.' });
      return;
    }
    const actor = typeof req.body?.actor === 'string' && req.body.actor.trim()
      ? req.body.actor.trim().slice(0, 80)
      : 'Sarah Jenkins (SRE)';
    const incident = simulator.undoAction(actionId, actor);
    if (!incident) {
      res.status(404).json({ error: 'Action not found or already undone.' });
      return;
    }
    res.json({ incident, snapshot: simulator.getSnapshot() });
  });

  app.post('/api/incidents/reject', (req, res) => {
    const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim().slice(0, 240) : '';
    const actor = typeof req.body?.actor === 'string' && req.body.actor.trim()
      ? req.body.actor.trim().slice(0, 80)
      : 'Sarah Jenkins (SRE)';
    const incident = simulator.rejectFix(reason, actor);
    if (!incident) {
      res.status(404).json({ error: 'No active incident found.' });
      return;
    }
    res.json({ incident, snapshot: simulator.getSnapshot() });
  });

  app.post('/api/incidents/:id/feedback', (req, res) => {
    const incidentId = req.params.id;
    const diagnosisVote =
      req.body?.diagnosisVote === 'up' || req.body?.diagnosisVote === 'down'
        ? req.body.diagnosisVote
        : undefined;
    const fixVote =
      req.body?.fixVote === 'up' || req.body?.fixVote === 'down' ? req.body.fixVote : undefined;
    const comment =
      typeof req.body?.comment === 'string' ? req.body.comment.trim().slice(0, 300) : undefined;

    const updated = simulator.submitFeedback(incidentId, {
      ...(diagnosisVote !== undefined ? { diagnosisVote } : {}),
      ...(fixVote !== undefined ? { fixVote } : {}),
      ...(comment !== undefined ? { comment } : {}),
    });

    if (!updated) {
      res.status(404).json({ error: 'Incident record not found.' });
      return;
    }
    res.json({ incident: updated, snapshot: simulator.getSnapshot() });
  });

  app.post('/api/settings/demo-mode', (req, res) => {
    const enabled = Boolean(req.body?.enabled);
    simulator.setDemoMode(enabled);
    res.json({ demoMode: enabled, snapshot: simulator.getSnapshot() });
  });

  app.post('/api/settings/ai-fallback', (req, res) => {
    const enabled = Boolean(req.body?.enabled);
    simulator.setSimulateAiFailure(enabled);
    res.json({ simulateAiFailure: enabled, snapshot: simulator.getSnapshot() });
  });

  app.post('/api/chat', async (req, res) => {
    try {
      const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
      if (!question || question.length > 600) {
        res.status(400).json({ error: 'Please provide a concise question (1-600 chars).' });
        return;
      }
      const language = sanitizeLanguage(req.body?.language);
      const rawHistory = Array.isArray(req.body?.history) ? req.body.history : [];
      const history: ConversationTurn[] = rawHistory
        .filter(
          (item: unknown): item is ConversationTurn =>
            typeof item === 'object' &&
            item !== null &&
            ((item as ConversationTurn).role === 'user' || (item as ConversationTurn).role === 'assistant') &&
            typeof (item as ConversationTurn).content === 'string'
        )
        .slice(-8)
        .map((item: ConversationTurn) => ({
          role: item.role,
          content: item.content.slice(0, 600),
        }));

      const reply = await simulator.chat(question, language, history);
      res.json(reply);
    } catch (err) {
      console.error('Ops chat error:', err);
      res.status(500).json({ error: 'Ops assistant temporarily unavailable.' });
    }
  });

  app.post('/api/alerts/localize', async (req, res) => {
    try {
      const language = sanitizeLanguage(req.body?.language);
      const result = await simulator.localizeAlert(language);
      res.json(result);
    } catch {
      res.status(500).json({ error: 'Failed to localize alert.' });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  const server = http.createServer(app);
  attachLiveVoiceServer(server);

  server.listen(port, '0.0.0.0', () => {
    console.log(`PROJECT SENTINEL listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
