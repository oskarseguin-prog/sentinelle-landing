// Serveur du compagnon IA. Aucune dépendance : Node 18+ suffit.
// Lancement : node server.js  (lit les clés dans le fichier .env)

import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { buildSystemPrompt, MODES } from './persona.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));

// Lecture minimale du fichier .env (sans écraser les variables déjà définies)
const envPath = path.join(ROOT, '.env');
if (existsSync(envPath)) {
  for (const line of readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (!m || line.trim().startsWith('#')) continue;
    const value = m[2].replace(/^["']|["']$/g, '');
    if (!(m[1] in process.env)) process.env[m[1]] = value;
  }
}

const {
  XAI_API_KEY,
  XAI_MODEL = 'grok-4',
  XAI_BASE_URL = 'https://api.x.ai/v1',
  ELEVENLABS_API_KEY,
  ELEVENLABS_VOICE_ID = 'pNInz6obpgDQGcFmaJgB',
  ELEVENLABS_MODEL = 'eleven_multilingual_v2',
  PORT = '3000',
  HOST = '127.0.0.1',
} = process.env;

const MAX_HISTORY = 20;
const MAX_BODY = 100_000;

function send(res, status, body, type = 'application/json; charset=utf-8') {
  res.writeHead(status, { 'Content-Type': type });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

async function readJson(req) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY) throw new Error('Requête trop grosse');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}

function cleanHistory(messages) {
  if (!Array.isArray(messages)) return [];
  return messages
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
    .slice(-MAX_HISTORY)
    .map((m) => ({ role: m.role, content: m.content.slice(0, 2000) }));
}

async function chat(req, res) {
  if (!XAI_API_KEY) return send(res, 500, { error: 'XAI_API_KEY manquante dans compagnon/.env' });
  const { messages, mode } = await readJson(req);
  const history = cleanHistory(messages);
  if (!history.length) return send(res, 400, { error: 'Aucun message' });

  const r = await fetch(`${XAI_BASE_URL}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${XAI_API_KEY}` },
    body: JSON.stringify({
      model: XAI_MODEL,
      temperature: 1,
      max_tokens: 300,
      messages: [{ role: 'system', content: buildSystemPrompt(mode) }, ...history],
    }),
  });
  if (!r.ok) {
    const detail = await r.text();
    console.error('Erreur xAI', r.status, detail);
    return send(res, 502, { error: `Erreur Grok (${r.status})`, detail: detail.slice(0, 500) });
  }
  const data = await r.json();
  const reply = data.choices?.[0]?.message?.content?.trim() || '...';
  send(res, 200, { reply });
}

// Retire ce qui ne doit pas être prononcé (didascalies, markdown)
function speakable(text) {
  return text
    .replace(/\*[^*]*\*/g, '')
    .replace(/[#_`>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 1500);
}

async function tts(req, res) {
  if (!ELEVENLABS_API_KEY) return send(res, 501, { error: 'Pas de clé ElevenLabs' });
  const { text } = await readJson(req);
  const clean = speakable(String(text || ''));
  if (!clean) return send(res, 400, { error: 'Texte vide' });

  const r = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(ELEVENLABS_VOICE_ID)}?output_format=mp3_44100_128`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'xi-api-key': ELEVENLABS_API_KEY },
      body: JSON.stringify({
        text: clean,
        model_id: ELEVENLABS_MODEL,
        voice_settings: { stability: 0.3, similarity_boost: 0.8, style: 0.7, use_speaker_boost: true },
      }),
    }
  );
  if (!r.ok) {
    const detail = await r.text();
    console.error('Erreur ElevenLabs', r.status, detail);
    return send(res, 502, { error: `Erreur ElevenLabs (${r.status})`, detail: detail.slice(0, 500) });
  }
  send(res, 200, Buffer.from(await r.arrayBuffer()), 'audio/mpeg');
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    if (req.method === 'POST' && url.pathname === '/api/chat') return await chat(req, res);
    if (req.method === 'POST' && url.pathname === '/api/tts') return await tts(req, res);
    if (req.method === 'GET' && url.pathname === '/api/config') {
      return send(res, 200, {
        grok: Boolean(XAI_API_KEY),
        voice: Boolean(ELEVENLABS_API_KEY),
        modes: Object.fromEntries(Object.entries(MODES).map(([k, v]) => [k, v.label])),
      });
    }
    if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/index.html')) {
      return send(res, 200, await readFile(path.join(ROOT, 'public', 'index.html')), 'text/html; charset=utf-8');
    }
    send(res, 404, { error: 'Introuvable' });
  } catch (err) {
    console.error(err);
    if (!res.headersSent) send(res, 500, { error: err.message });
  }
});

server.listen(Number(PORT), HOST, () => {
  console.log(`\n🦝 Gégé t'attend sur http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}`);
  if (!XAI_API_KEY) console.log('⚠️  XAI_API_KEY manquante : copie .env.example en .env et remplis-la.');
  if (!ELEVENLABS_API_KEY) console.log('ℹ️  Pas de clé ElevenLabs : la voix du navigateur sera utilisée.');
});
