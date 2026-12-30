// Lightweight CDP renderer using /usr/bin/chromium + node ws (no Playwright required)
// Usage: node cdp_render.js <outdir> <frames: "a-b" or "1,2,3"> [step] [quality]
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const WebSocket = require('ws');

const [,, outdir = 'stills/test', spec = '5', stepArg = '1', qualArg = '0.92'] = process.argv;
const step = Number(stepArg) || 1;
const qual = Number(qualArg) || 0.92;
fs.mkdirSync(outdir, { recursive: true });

let frames = [];
for (const part of spec.split(',')) {
  if (!part.trim()) continue;
  if (part.includes('-')) {
    const [a, b] = part.split('-').map(Number);
    for (let f = a; f <= b; f += step) frames.push(f);
  } else frames.push(Number(part));
}

const root = process.env.WEB || path.resolve('web');
const mime = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html', '.png': 'image/png', '.jpg': 'image/jpeg', '.css': 'text/css' };
const srv = http.createServer((q, s) => {
  const urlPath = decodeURIComponent(q.url.split('?')[0]);
  const p = path.join(root, urlPath === '/' ? 'index.html' : urlPath);
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { 'Content-Type': mime[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(s);
});

const sleep = ms => new Promise(r => setTimeout(r, ms));
async function fetchJson(url) {
  return new Promise((res, rej) => {
    http.get(url, r => {
      let d = ''; r.on('data', c => d += c); r.on('end', () => { try { res(JSON.parse(d)); } catch (e) { rej(e); } });
    }).on('error', rej);
  });
}

(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const webPort = srv.address().port;
  const cdpPort = 9222 + Math.floor(Math.random() * 600);
  const chromeBin = process.env.CHROME || '/usr/bin/chromium';
  const winW = Number(process.env.W) || 1080;
  const winH = Number(process.env.H) || 1920;

  const chrome = spawn(chromeBin, [
    '--headless=new',
    '--no-sandbox',
    '--disable-setuid-sandbox',
    '--disable-dev-shm-usage',
    `--remote-debugging-port=${cdpPort}`,
    '--allow-file-access-from-files',
    '--use-gl=angle',
    '--use-angle=swiftshader-webgl',
    '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist',
    `--window-size=${winW},${winH}`,
    'about:blank'
  ], { stdio: ['ignore', 'ignore', 'pipe'] });

  let readyUrl = null;
  for (let i = 0; i < 60; i++) {
    await sleep(250);
    try {
      const list = await fetchJson(`http://127.0.0.1:${cdpPort}/json/list`);
      const page = list.find(t => t.type === 'page');
      if (page && page.webSocketDebuggerUrl) { readyUrl = page.webSocketDebuggerUrl; break; }
    } catch {}
  }
  if (!readyUrl) { chrome.kill(); srv.close(); throw new Error('CDP failed to start'); }

  const ws = new WebSocket(readyUrl, { maxPayload: 100 * 1024 * 1024 });
  await new Promise((res, rej) => { ws.on('open', res); ws.on('error', rej); });

  let id = 0;
  const pending = new Map();
  ws.on('message', raw => {
    const msg = JSON.parse(raw.toString());
    if (msg.id && pending.has(msg.id)) {
      const { res, rej } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) rej(new Error(msg.error.message)); else res(msg.result);
    } else if (msg.method === 'Runtime.consoleAPICalled') {
      console.log('PAGE', (msg.params.args || []).map(a => a.value ?? a.description ?? '').join(' '));
    } else if (msg.method === 'Runtime.exceptionThrown') {
      console.log('ERR', msg.params.exceptionDetails?.exception?.description || msg.params.exceptionDetails?.text);
    }
  });
  const send = (method, params = {}) => new Promise((res, rej) => {
    const myId = ++id;
    pending.set(myId, { res, rej });
    ws.send(JSON.stringify({ id: myId, method, params }));
  });

  await send('Runtime.enable');
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: winW, height: winH, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: `file://${path.join(root, 'index.html')}${process.env.HASH || ''}` });

  // Wait for window.ready or window.err
  let ok = false;
  for (let i = 0; i < 120; i++) {
    const r = await send('Runtime.evaluate', { expression: '({ready:!!window.ready, err:window.err||null})', returnByValue: true });
    const v = r.result?.value;
    if (v?.err) { console.log('PAGE ERR:', v.err); chrome.kill(); srv.close(); process.exit(1); }
    if (v?.ready) { ok = true; break; }
    await sleep(500);
  }
  if (!ok) { console.log('Timed out waiting for window.ready'); chrome.kill(); srv.close(); process.exit(1); }

  const t0 = Date.now();
  let count = 0;
  for (const f of frames) {
    const fp = path.join(outdir, `f${String(f).padStart(4, '0')}.jpg`);
    if (process.env.RESUME && fs.existsSync(fp)) continue;
    const r = await send('Runtime.evaluate', {
      expression: `(function(){ window.renderFrame(${f}); return document.getElementById('c').toDataURL('image/jpeg', ${qual}); })()`,
      returnByValue: true
    });
    const d = r.result?.value;
    if (!d) throw new Error('No frame data for ' + f);
    fs.writeFileSync(fp, Buffer.from(d.split(',')[1], 'base64'));
    count++;
    if (count % 5 === 0 || count === 1) {
      const dt = (Date.now() - t0) / 1000;
      console.log(`rendered ${count}/${frames.length} (f=${f}), ${(dt / count).toFixed(2)} s/frame`);
    }
  }
  const dt = (Date.now() - t0) / 1000;
  console.log(`done ${count} frames in ${dt.toFixed(1)}s (${(dt / Math.max(1, count)).toFixed(2)} s/frame)`);
  ws.close();
  chrome.kill();
  srv.close();
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
