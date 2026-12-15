// Drives the real extension in an isolated headless Chrome profile with real mouse / keyboard input.
// Your own Chrome profile is never touched: every run gets a fresh temporary profile that is deleted afterwards.
// Chrome is looked up in the usual places; set CHROME_PATH to use another build.
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const HERE = path.dirname(fileURLToPath(import.meta.url));
const CHROME = [
  process.env.CHROME_PATH,
  process.env.PROGRAMFILES && path.join(process.env.PROGRAMFILES, 'Google/Chrome/Application/chrome.exe'),
  process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Google/Chrome/Application/chrome.exe'),
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium',
].find((p) => p && fs.existsSync(p));
if (!CHROME) throw new Error('Chrome not found: set CHROME_PATH');

export async function start({ extensionSource, seed, width = 1440, height = 2400, grant = [], models }) {
  const work = fs.mkdtempSync(path.join(HERE, 'run-'));
  const ext = path.join(work, 'ext');
  const profile = path.join(work, 'profile');
  const downloads = path.join(work, 'downloads');
  fs.mkdirSync(downloads);
  // Папка загрузок задаётся настройкой профиля, как у обычного пользователя:
  // так сохраняются имена файлов и подпапки, которые просит расширение.
  fs.mkdirSync(path.join(profile, 'Default'), { recursive: true });
  fs.writeFileSync(path.join(profile, 'Default', 'Preferences'), JSON.stringify({ download: { default_directory: downloads, prompt_for_download: false, directory_upgrade: true } }));
  fs.cpSync(extensionSource, ext, { recursive: true });
  if (seed) fs.writeFileSync(path.join(ext, 'seed.json'), JSON.stringify(seed));
  // Необязательные разрешения в тестах выдаём сразу: нажать системный диалог в безголовом Chrome нельзя.
  // Модель ИИ кладём прямо в расширение, чтобы тесты не качали её из сети (tests/models, см. tests/ai.mjs).
  if (models) fs.cpSync(models, path.join(ext, 'models'), { recursive: true });
  if (grant.length) {
    const mf = path.join(ext, 'manifest.json');
    const m = JSON.parse(fs.readFileSync(mf, 'utf8'));
    m.permissions = [...new Set([...(m.permissions ?? []), ...grant])];
    m.optional_permissions = (m.optional_permissions ?? []).filter((p) => !grant.includes(p));
    fs.writeFileSync(mf, JSON.stringify(m));
  }

  const server = http.createServer((req, res) => {
    const name = decodeURIComponent(req.url.slice(1)) || 'home';
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    res.end(`<!doctype html><title>Page ${name}</title><h1>${name}</h1>`);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const site = `http://127.0.0.1:${server.address().port}/`;

  const child = spawn(CHROME, [
    '--headless=new', '--remote-debugging-pipe', '--enable-unsafe-extension-debugging', `--user-data-dir=${profile}`,
    '--no-first-run', `--window-size=${width},${height}`, '--lang=ru', 'about:blank',
  ], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });

  const stop = async () => {
    try {
      if (process.platform === 'win32') execFileSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
      else child.kill('SIGKILL');
    } catch {}
    await sleep(1500);
    server.close();
    fs.rmSync(work, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
  };

  try {
    let nextId = 0;
    const waiting = new Map();
    const listeners = new Set();
    const onMessage = (data) => {
      const msg = JSON.parse(data);
      if (msg.id) {
        const w = waiting.get(msg.id);
        if (!w) return;
        waiting.delete(msg.id);
        msg.error ? w.reject(new Error(`${w.method}: ${msg.error.message}`)) : w.resolve(msg.result);
      } else listeners.forEach((l) => l(msg));
    };
    let buffer = Buffer.alloc(0);
    child.stdio[4].on('data', (chunk) => {
      buffer = Buffer.concat([buffer, chunk]);
      for (let end = buffer.indexOf(0); end >= 0; end = buffer.indexOf(0)) {
        onMessage(buffer.subarray(0, end).toString('utf8'));
        buffer = buffer.subarray(end + 1);
      }
    });
    const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
      const id = ++nextId;
      waiting.set(id, { resolve, reject, method });
      child.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0');
      setTimeout(() => waiting.has(id) && (waiting.delete(id), reject(new Error(`${method}: timeout`))), Number(process.env.CDP_TIMEOUT) || 10000);
    });

    const errors = [];
    listeners.add((m) => {
      if (m.method === 'Runtime.exceptionThrown') {
        const d = m.params.exceptionDetails;
        errors.push(`${d.url?.split('/').pop()}:${d.lineNumber + 1} ${d.exception?.description || d.text}`);
      }
      if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
        errors.push('console.error ' + m.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 300));
      }
      if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') {
        errors.push(`log ${m.params.entry.text} ${m.params.entry.url || ''}`);
      }
    });

    const { id: extId } = await send('Extensions.loadUnpacked', { path: ext });
    const targets = async () => (await send('Target.getTargets')).targetInfos;

    async function attach(targetId) {
      const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
      const s = (method, params) => send(method, params, sessionId);
      await s('Runtime.enable');
      const page = { targetId, send: s };
      page.eval = async (expression) => {
        const r = await s('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
        if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
        return r.result.value;
      };
      return page;
    }

    async function decorate(page) {
      const s = page.send;
      await s('Log.enable');
      await s('Page.enable');
      await s('DOM.enable');
      const mouse = (type, x, y, extra = {}) => s('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1, ...extra });
      page.mouse = mouse;

      // Point inside the element given by a JS expression; hovers its host first so hidden controls appear.
      page.point = async (expr, { dx = 0.5, dy = 0.5 } = {}) => {
        const locate = () => page.eval(`(() => { const n = ${expr}; if (!n) return null;
          const rr = n.getBoundingClientRect(); if (rr.bottom > innerHeight - 30 || rr.top < 90) n.scrollIntoView({ block: 'center' });
          const host = n.closest('.entry, .book, .drawer, .case-head, .slip, .trash-item') || n;
          const h = host.getBoundingClientRect(); const r = n.getBoundingClientRect();
          return { x: r.x + r.width * ${dx}, y: r.y + r.height * ${dy}, w: r.width, hx: h.x + 6, hy: h.y + Math.min(h.height / 2, 14) }; })()`);
        let box = await locate();
        if (!box) throw new Error('no element: ' + expr);
        await mouse('mouseMoved', box.hx, box.hy, { button: 'none' });
        await sleep(80);
        box = await locate();
        await mouse('mouseMoved', box.x, box.y, { button: 'none' });
        await sleep(80);
        const hit = await page.eval(`(() => { const n = ${expr}; const h = document.elementFromPoint(${box.x}, ${box.y});
          return n === h || n.contains(h) ? '' : (h ? h.tagName + '.' + h.className : 'nothing'); })()`);
        if (hit) throw new Error(`covered by ${String(hit).slice(0, 80)}: ${expr.slice(0, 120)}`);
        return box;
      };

      page.click = async (expr, opts) => {
        const { x, y } = await page.point(expr, opts);
        await mouse('mousePressed', x, y);
        await sleep(40);
        await mouse('mouseReleased', x, y);
        await sleep(300);
      };

      page.type = async (text) => { await s('Input.insertText', { text }); await sleep(120); };
      page.key = async (key, { ctrl = false } = {}) => {
        const map = { Enter: [13, 'Enter', '\r'], Escape: [27, 'Escape'], Tab: [9, 'Tab'], Backspace: [8, 'Backspace'], '/': [191, 'Slash', '/'], a: [65, 'KeyA'], k: [75, 'KeyK'], ' ': [32, 'Space', ' '] };
        const [code, name, text] = map[key];
        const base = { key, code: name, windowsVirtualKeyCode: code, modifiers: ctrl ? 2 : 0 };
        await s('Input.dispatchKeyEvent', { type: text && !ctrl ? 'keyDown' : 'rawKeyDown', ...base, text: ctrl ? undefined : text });
        await s('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
        await sleep(220);
      };

      // Pointer drag (dnd-kit): press, move in steps, release over the target.
      page.drag = async (fromExpr, toExpr, { dx = 0.5, dy = 0.5, fromDx = 0.3 } = {}) => {
        await page.eval(`(() => { const f = ${fromExpr}, t = ${toExpr}; const sc = document.querySelector('.stacks');
          if (sc && sc.contains(f) && t && sc.contains(t)) { const a = f.getBoundingClientRect(), b = t.getBoundingClientRect(); sc.scrollBy(0, (a.top + a.bottom + b.top + b.bottom) / 4 - innerHeight / 2); }
          else { if (t && sc && sc.contains(t)) t.scrollIntoView({ block: 'center' }); f.scrollIntoView({ block: 'nearest' }); } })()`);
        await sleep(120);
        const from = await page.point(fromExpr, { dx: fromDx });
        await mouse('mousePressed', from.x, from.y);
        for (let i = 1; i <= 4; i++) {
          await mouse('mouseMoved', from.x + i * 4, from.y + i * 3, { buttons: 1 });
          await sleep(30);
        }
        const to = await page.eval(`(() => { const n = ${toExpr}; if (!n) return null;
          const r = n.getBoundingClientRect(); return { x: r.x + r.width * ${dx}, y: r.y + r.height * ${dy} }; })()`);
        if (!to) { await mouse('mouseReleased', from.x, from.y); throw new Error('no drop target: ' + toExpr); }
        const steps = 12;
        for (let i = 1; i <= steps; i++) {
          await mouse('mouseMoved', from.x + (to.x - from.x) * i / steps, from.y + (to.y - from.y) * i / steps, { buttons: 1 });
          await sleep(25);
        }
        await sleep(150);
        await mouse('mouseMoved', to.x, to.y, { buttons: 1 });
        await sleep(150);
        if (process.env.DEBUG_DRAG) {
          const at = await page.eval(`(() => { const h = document.elementFromPoint(${to.x}, ${to.y}); return [innerHeight, h && (h.closest('[data-book],.drawer,.book-slot,.view-item')?.outerHTML.slice(0, 90) ?? h.tagName)]; })()`);
          console.log('DRAG', JSON.stringify({ from: [Math.round(from.x), Math.round(from.y)], to: [Math.round(to.x), Math.round(to.y)], at }));
        }
        await mouse('mouseReleased', to.x, to.y);
        await sleep(450);
      };

      page.shot = async (file) => {
        const { data } = await s('Page.captureScreenshot', { format: 'png' });
        fs.writeFileSync(path.join(HERE, file), Buffer.from(data, 'base64'));
      };
      page.front = async () => { await s('Page.bringToFront'); await sleep(150); };
    }

    async function open(url) {
      const { targetId } = await send('Target.createTarget', { url });
      const page = await attach(targetId);
      await decorate(page);
      await sleep(700);
      return page;
    }

    return { send, targets, attach, decorate, open, stop, errors, site, extId, downloads };
  } catch (error) {
    await stop();
    throw error;
  }
}

let passed = 0;
const failed = [];
export async function check(name, fn) {
  try {
    const result = await fn();
    if (result === false) throw new Error('condition is false');
    passed++;
  } catch (error) {
    failed.push(`${name}: ${error.message.split('\n')[0]}`);
  }
}
export function report(errors) {
  console.log(`passed ${passed}, failed ${failed.length}`);
  for (const f of failed) console.log('FAIL', f);
  console.log('page errors:', errors.length);
  for (const e of [...new Set(errors)].slice(0, 20)) console.log('  ', e);
}
export function expect(actual, wanted) {
  if (JSON.stringify(actual) !== JSON.stringify(wanted)) {
    throw new Error(`got ${JSON.stringify(actual)}, expected ${JSON.stringify(wanted)}`);
  }
}
