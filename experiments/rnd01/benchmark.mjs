import { spawn } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { extname, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const origin = 'http://127.0.0.1:5198';
const debugPort = 9356;
const output = 'references/RND01';
const profile = resolve('.tmp/rnd01-browser-' + Date.now());
const experiment = origin + '/rnd01/?inspect=1';
const integrated = process.argv.includes('--integrated');
const mode = process.argv.find(arg => arg.startsWith('--mode='))?.slice(7) ?? 'sequence';
const reportFile = output + '/browser-' + (integrated ? 'integrated' : 'foreground') + '.json';
const prior = !process.argv.includes('--fresh')
  ? await readFile(reportFile, 'utf8').then(JSON.parse).catch(() => ({})) : {};
const notes = prior.notes ?? [];
const completed = prior.completed ?? {};
const loadRequests = new Map();
let phase = 'init';
let traceFile;
let socket;
let requestId = 0;
await mkdir(output, { recursive: true });
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', [
  '--remote-debugging-port=' + debugPort, '--user-data-dir=' + profile,
  integrated ? '--force_low_power_gpu' : '--force_high_performance_gpu',
  '--window-size=1920,1080', '--no-first-run', '--no-default-browser-check',
  '--disable-background-networking', '--disable-backgrounding-occluded-windows',
  '--disable-renderer-backgrounding', 'about:blank',
], { windowsHide: true, stdio: 'ignore' });
const pending = new Map();

function send(method, params = {}, timeout = 30000) {
  return new Promise((resolve, reject) => {
    const id = ++requestId;
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(Error(method + ' timed out'));
    }, timeout);
    pending.set(id, (error, result) => {
      clearTimeout(timer);
      if (error) reject(Error(error.message));
      else resolve(result);
    });
    socket.send(JSON.stringify({ id, method, params }));
  });
}

async function page(fn, ...args) {
  const expression = '(' + fn.toString() + ')(...' + JSON.stringify(args) + ')';
  const result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, 85000);
  if (result.exceptionDetails) throw Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
  return result.result.value;
}

async function until(test, timeout = 12000) {
  const ends = Date.now() + timeout;
  while (Date.now() < ends) {
    if (await page(test).catch(() => false)) return;
    await delay(100);
  }
  throw Error('Page did not reach ' + test.toString());
}

async function picture(name) {
  try {
    const result = await send('Page.captureScreenshot', { format: 'png', fromSurface: true }, 8000);
    await writeFile(output + '/' + name + '.png', Buffer.from(result.data, 'base64'));
  } catch (error) {
    notes.push({ phase, screenshot: error.message });
  }
}

async function pngFromCanvas(name, isWebGL) {
  const data = await page(webgl => {
    if (!webgl) return document.querySelector('#scene').toDataURL('image/png');
    const app = window.__WORKSPACE_APP__;
    app.postProcessingManager.render(app.runtime.cameraManager.getActiveCamera());
    return app.rendererManager.canvas.toDataURL('image/png');
  }, isWebGL);
  await writeFile(output + '/' + name + '.png', Buffer.from(data.split(',')[1], 'base64'));
}

async function navigate(url, label) {
  phase = label;
  await send('Page.navigate', { url });
  await until(() => document.readyState === 'complete' && location.hostname === '127.0.0.1', 20000);
  await send('Page.bringToFront');
}

function pageLoad() {
  const n = performance.getEntriesByType('navigation')[0];
  return { now: performance.now(), dpr: devicePixelRatio, zoom: visualViewport.scale,
    viewport: [innerWidth, innerHeight], focused: document.hasFocus(), hidden: document.hidden,
    agent: navigator.userAgent, paint: performance.getEntriesByType('paint').map(e => [e.name, e.startTime]),
    navigation: { firstByte: n.responseStart, loaded: n.loadEventEnd },
    app: window.rnd01?.() ?? (window.__WORKSPACE_APP__ ? {
      firstFrameAfterNavigation: window.rnd01FirstFrame,
      timing: window.__WORKSPACE_APP__.runtime.timings,
      renderer: window.__WORKSPACE_APP__.getDiagnostics().renderer,
    } : null),
  };
}

function frameEvents(list, start, end) {
  return (list ?? []).filter(([at]) => at >= start && at <= end);
}

function timeSummary(values) {
  const sorted = [...values].sort((a, b) => a - b);
  if (!sorted.length) return { count: 0 };
  const at = p => sorted[Math.ceil(sorted.length * p) - 1];
  return { count: sorted.length, median: at(.5), p95: at(.95), max: sorted.at(-1) };
}

async function traceSummary(started) {
  if (!started) return {};
  await send('Tracing.end');
  const deadline = Date.now() + 5000;
  while (!traceFile && Date.now() < deadline) await delay(100);
  if (!traceFile) return {};
  let data = '';
  for (;;) {
    const block = await send('IO.read', { handle: traceFile, size: 1048576 });
    data += block.base64Encoded ? Buffer.from(block.data, 'base64').toString() : block.data;
    if (block.eof) break;
  }
  await send('IO.close', { handle: traceFile });
  return (JSON.parse(data).traceEvents ?? []).reduce((counts, event) => {
    if (/^(DrawFrame|FramePresented|DroppedFrame|SubmitCompositorFrame|.*FrameDisplayed.*|SwapBuffers)$/.test(event.name)) {
      counts[event.name] = (counts[event.name] ?? 0) + 1;
    }
    return counts;
  }, {});
}

async function sample(label, inputs, trace = false) {
  phase = label;
  traceFile = undefined;
  let tracing = false;
  if (trace) {
    try {
      await send('Tracing.start', { categories: 'benchmark,devtools.timeline,disabled-by-default-devtools.timeline.frame',
        transferMode: 'ReturnAsStream' }, 4000);
      tracing = true;
    } catch (error) { notes.push({ phase, tracing: error.message }); }
  }
  const promise = page(duration => new Promise(resolve => {
    const intervals = [];
    const long = [];
    const observer = PerformanceObserver.supportedEntryTypes.includes('long-animation-frame')
      ? new PerformanceObserver(entries => long.push(...entries.getEntries().map(e => e.duration)))
      : null;
    observer?.observe({ type: 'long-animation-frame' });
    let start;
    let prev;
    const tick = now => {
      start ??= now;
      if (prev !== undefined) intervals.push(now - prev);
      prev = now;
      if (now - start <= duration) requestAnimationFrame(tick);
      else {
        observer?.disconnect();
        resolve({ start, end: now, intervals, long, scrollY, visible: !document.hidden,
          focused: document.hasFocus(), app: window.rnd01?.() });
      }
    };
    requestAnimationFrame(tick);
  }), 4800);
  for (const [wait, pixels] of inputs) {
    await delay(wait);
    await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 925, y: 604, deltaX: 0, deltaY: pixels });
  }
  const observed = await promise;
  const traces = await traceSummary(tracing);
  const { start, end, app } = observed;
  const targets = frameEvents(app?.requests, start, end);
  const drawn = frameEvents(app?.draws, start, end);
  const matched = targets.map(([t, i], k) => drawn.find(([a, j]) =>
    i === j && a >= t - 1 && a < (targets[k + 1]?.[0] ?? end))).filter(Boolean).length;
  const settled = await page(() => {
    const result = window.rnd01?.();
    return result ? { desired: result.desired, displayed: result.displayed, cache: result.cache, video: result.video } : null;
  });
  return { windowMs: end - start, callbacks: timeSummary(observed.intervals), longAnimationFrames: observed.long,
    traceEventCounts: traces, requestedSourceChanges: targets.length, visualSubmissions: drawn.length,
    requestedFramesSeenBeforeNextTarget: matched,
    unfulfilledTargets: targets.length - matched,
    repeatCallbacks: observed.intervals.length + 1 - drawn.length,
    lastTargetMs: targets.at(-1)?.[0], lastSubmissionMs: drawn.at(-1)?.[0],
    finalFrameLagMs: drawn.at(-1)?.[1] === targets.at(-1)?.[1] && drawn.length > 0 && targets.length > 0
      ? drawn.at(-1)[0] - targets.at(-1)[0] : null,
    focused: observed.focused, visible: observed.visible, scrollY: observed.scrollY, settled, targets, drawn };
}

const slow = Array.from({ length: 24 }, () => [128, 38]);
const rapid = Array.from({ length: 11 }, () => [106, 172]);
const reversals = [[140, 850], [160, -620], [118, 1180], [145, -740], [145, 380], [160, -1050], [170, 680]];

async function writeEvidence() {
  const runs = Object.groupBy([...loadRequests.values()], n => n.phase);
  const network = Object.fromEntries(Object.entries(runs).map(([label, rows]) => [label, {
    requests: rows.length, completedEncodedBytes: rows.reduce((a, n) => a + (n.bytes || 0), 0),
    cancelledOrFailed: rows.filter(n => n.failed).length,
    byType: Object.fromEntries(Object.entries(Object.groupBy(rows, n => extname(new URL(n.url).pathname).slice(1) || 'html'))
      .map(([extension, entries]) => [extension, { count: entries.length, bytes: entries.reduce((a, n) => a + (n.bytes || 0), 0) }])),
  }]));
  await writeFile(reportFile, JSON.stringify({ completed, network: { ...prior.network, ...network }, notes }, null, 2) + '\n');
}

try {
  let tab;
  for (let attempt = 0; !tab && attempt < 80; attempt++) {
    try { tab = (await (await fetch('http://127.0.0.1:' + debugPort + '/json/list')).json()).find(t => t.type === 'page'); }
    catch { await delay(200); }
  }
  if (!tab) throw Error('Chrome did not start');
  socket = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', reject, { once: true });
  });
  socket.addEventListener('message', event => {
    const { id, error, result, method, params } = JSON.parse(event.data);
    if (id) {
      pending.get(id)?.(error, result);
      pending.delete(id);
      return;
    }
    if (method === 'Tracing.tracingComplete') traceFile = params.stream;
    if (method === 'Network.requestWillBeSent' && params.request.url.startsWith(origin)) {
      loadRequests.set(params.requestId, { url: params.request.url, phase });
    }
    const row = loadRequests.get(params?.requestId);
    if (row && method === 'Network.loadingFinished') row.bytes = params.encodedDataLength;
    if (row && method === 'Network.loadingFailed') row.failed = params.errorText;
    if (method === 'Runtime.exceptionThrown') notes.push({ phase, exception: params.exceptionDetails.text });
  });
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Network.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: '(' + function () {
    if (!location.pathname.startsWith('/rnd01')) {
      const tick = () => {
        if (window.__WORKSPACE_APP__) window.rnd01FirstFrame = performance.now();
        else requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }
  }.toString() + ')();' });

  await send('Page.bringToFront');
  completed.browserGpuProbe = await page(preference => {
    const gl = document.createElement('canvas').getContext('webgl2', { powerPreference: preference });
    const info = gl?.getExtension('WEBGL_debug_renderer_info');
    return info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : null;
  }, integrated ? 'low-power' : 'high-performance');
  if (integrated && !/intel|iris|uhd/i.test(completed.browserGpuProbe ?? '')) {
    notes.push({ phase, adapter: 'Chrome did not select a verified Intel integrated GPU.' });
    await writeEvidence();
    console.log(JSON.stringify(completed));
    await send('Browser.close', {}, 2000).catch(() => {});
    process.exit(0);
  }

  const media = [['sequence', experiment], ['video', experiment + '&media=video']];
  for (const [name, url] of media.filter(([name]) => name === mode)) {
    console.log('Measuring ' + name);
    completed[name] = {};
    for (const cold of [true, false]) {
      const state = cold ? 'cold' : 'warm';
      await navigate(url, name + '-' + state);
      await until(() => performance.now() > 150 && Boolean(window.rnd01?.().animationReady));
      completed[name][state + 'Ready'] = await page(pageLoad);
      await until(() => window.rnd01 && !window.rnd01().intro && window.rnd01().displayed >= window.rnd01().openEnd - 1);
      await delay(260);
      completed[name][state] = await page(pageLoad);
    }
    if (name === 'sequence' && !integrated) {
      await picture('canvas-resting-hero');
    }
    for (const [label, inputs] of [['idle', []], ['slow', slow], ['rapid', rapid], ['reversals', reversals]]) {
      await page(() => scrollTo(0, 0));
      await delay(360);
      completed[name][label] = await sample(name + '-' + label, inputs, label === 'slow');
    }
    if (name === 'sequence' && !integrated) {
      phase = 'sequence-end';
      await page(() => scrollTo(0, document.querySelector('.sequence').clientHeight - innerHeight));
      await until(() => window.rnd01?.().displayed === window.rnd01?.().count - 1);
      await picture('canvas-dispersal');
      await pngFromCanvas('canvas-dispersal-frame', false);
      await navigate(experiment + '&first=1', 'sequence-frame-zero');
      await until(() => window.rnd01?.().displayed === 0);
      await pngFromCanvas('canvas-starting-frame', false);
    }
    await writeEvidence();
  }

  if (mode === 'three') {
    console.log('Measuring live portfolio');
    const live = origin + '/?quality=high&aspect=16x9&debug=1&hud=0';
    completed.three = {};
    for (const label of ['cold', 'warm']) {
      await navigate(live, 'three-' + label);
      await until(() => Boolean(window.__WORKSPACE_APP__), 65000);
      await delay(650);
      completed.three[label] = await page(pageLoad);
    }
    if (!integrated) await pngFromCanvas('three-starting-frame', true);
    completed.three.idle = await sample('three-idle', [], true);
    completed.three.wheel = await sample('three-wheel', slow);
    for (const sceneMotion of ['approach', 'combined']) {
      phase = 'three-' + sceneMotion;
      completed.three[sceneMotion] = await page(next => window.__WORKSPACE_APP__.runBenchmark(next), sceneMotion);
    }
    await writeEvidence();
  }
  if (mode === 'checks') {
    await navigate(experiment, 'replay-check');
    await until(() => window.rnd01 && !window.rnd01().intro && window.rnd01().displayed === window.rnd01().openEnd, 20000);
    await page(() => document.querySelector('#replay').click());
    await until(() => window.rnd01?.().intro && window.rnd01().displayed >= 0 && window.rnd01().displayed < 8);
    completed.replay = await page(() => ({ phase: window.rnd01().intro, frame: window.rnd01().displayed }));
    await until(() => window.rnd01 && !window.rnd01().intro && window.rnd01().displayed === window.rnd01().openEnd, 20000);
    completed.replay.rest = await page(() => window.rnd01().displayed);
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    await navigate(experiment, 'reduced-motion');
    await until(() => window.rnd01?.().mode === 'static' && document.querySelector('#poster').naturalWidth > 0);
    completed.reduced = await page(() => {
      document.querySelector('a[href="#work"]').click();
      return { ...window.rnd01(), hash: location.hash, focus: document.activeElement.id,
        animationAssets: performance.getEntriesByType('resource').filter(e => /\/desktop\/|\.mp4|manifest/.test(e.name)).length };
    });
    await send('Emulation.setEmulatedMedia', { features: [] });
    await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    await navigate(experiment, 'portrait');
    await until(() => document.querySelector('#poster').naturalWidth > 0);
    completed.portrait = await page(pageLoad);
    await picture('portrait-browser');
    await writeEvidence();
  }
} catch (error) {
  notes.push({ phase, error: error.message });
  await writeEvidence();
  throw error;
} finally {
  if (socket?.readyState === WebSocket.OPEN) {
    await send('Browser.close', {}, 2000).catch(() => {});
    socket.close();
  }
  chrome.kill();
}
