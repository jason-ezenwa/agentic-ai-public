#!/usr/bin/env node
// Records a demo flow sharply: a headed Chromium at 2x on a virtual display, captured by ffmpeg.
// Usage: node record.mjs <flow.js> [--state <storage-state.json>] [--forward <port,port> [--forward-host <host>]]
// --forward relays those localhost ports to another host (default host.orb.internal), for recording inside a
// Linux machine while the app runs on the host: the page keeps using localhost, so API calls and cookies match.
// The flow is the body of the demo: plain statements using `page` and `kit`, no wrapper and no imports.
// Needs ffmpeg and xvfb-run: it always records on its own virtual display, sized for the capture.
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { createDemoKit } from './demo-kit.mjs';

const VIEWPORT = { width: 1280, height: 800 };
const SCALE = 2;
const FRAME_RATE = 30;
// Room for the browser's own tab and address bars above the page, which the capture crops out.
const BARS_ALLOWANCE = 200;
const SCREEN = `${VIEWPORT.width * SCALE}x${(VIEWPORT.height + BARS_ALLOWANCE) * SCALE}x24`;
const ON_VIRTUAL_DISPLAY = 'RECORD_DEMO_VIRTUAL_DISPLAY';

const here = fileURLToPath(import.meta.url);
const args = process.argv.slice(2);
const flowPath = args[0];
const USAGE = 'Usage: node record.mjs <flow.js> [--state <storage-state.json>] [--forward <port,port> [--forward-host <host>]]';
let optionMissing = false;
const option = (name) => {
  const index = args.indexOf(name);
  if (index === -1) return undefined;
  const value = args[index + 1];
  if (!value || value.startsWith('--')) optionMissing = true;
  return value;
};
const statePath = option('--state');
const forwardPorts = option('--forward')?.split(',').map(Number) ?? [];
const forwardHost = option('--forward-host') ?? 'host.orb.internal';

if (!flowPath || optionMissing || forwardPorts.some((port) => !Number.isInteger(port))) {
  console.error(USAGE);
  process.exit(1);
}

const hasCommand = (command) => spawnSync('sh', ['-c', `command -v ${command}`]).status === 0;

if (!hasCommand('ffmpeg')) {
  console.error('ffmpeg is not installed, so the demo cannot be recorded.');
  process.exit(1);
}

// Re-run this script inside a virtual display of a known size, so the capture geometry always fits.
if (!process.env[ON_VIRTUAL_DISPLAY]) {
  if (!hasCommand('xvfb-run')) {
    console.error('xvfb-run is not installed, so the demo cannot be recorded.');
    process.exit(1);
  }
  const child = spawnSync('xvfb-run', ['-a', '-s', `-screen 0 ${SCREEN}`, process.execPath, here, ...args], {
    stdio: 'inherit',
    env: { ...process.env, [ON_VIRTUAL_DISPLAY]: '1' },
  });
  process.exit(child.status ?? 1);
}

// Resolve Playwright from the working directory first, then from wherever it is installed globally.
function loadPlaywright() {
  for (const base of [path.join(process.cwd(), 'noop.js'), here]) {
    try {
      return createRequire(base)('playwright');
    } catch {}
  }
  const globalRoot = spawnSync('npm', ['root', '-g'], { encoding: 'utf8' }).stdout?.trim() ?? '';
  try {
    return createRequire(path.join(globalRoot, 'noop.js'))('playwright');
  } catch {
    console.error('Playwright is not installed here or globally, so the demo cannot be recorded.');
    process.exit(1);
  }
}

// Records the screen losslessly while the flow runs, then encodes the final H.264 .mp4.
function screenRecorder(cropTop) {
  let ffmpeg = null;
  let target = null;
  let raw = null;
  return {
    async start(outPath) {
      target = outPath;
      raw = outPath.replace(/\.mp4$/, '') + '.raw.mkv';
      fs.mkdirSync(path.dirname(outPath), { recursive: true });
      ffmpeg = spawn(
        'ffmpeg',
        ['-v', 'error', '-y', '-f', 'x11grab', '-draw_mouse', '0', '-framerate', String(FRAME_RATE),
          '-video_size', `${VIEWPORT.width * SCALE}x${VIEWPORT.height * SCALE}`,
          '-i', `${process.env.DISPLAY}+0,${cropTop}`, '-c:v', 'libx264', '-preset', 'ultrafast', '-qp', '0', raw],
        { stdio: ['pipe', 'inherit', 'inherit'] },
      );
    },
    async stop() {
      if (!ffmpeg) return;
      ffmpeg.stdin.write('q');
      await once(ffmpeg, 'close');
      ffmpeg = null;
      const encode = spawnSync(
        'ffmpeg',
        ['-v', 'error', '-y', '-i', raw, '-vf', 'format=yuv420p', '-c:v', 'libx264', '-preset', 'slow',
          '-crf', '16', '-movflags', '+faststart', target],
        { stdio: 'inherit' },
      );
      if (encode.status !== 0) throw new Error(`ffmpeg could not encode ${target}`);
      fs.rmSync(raw, { force: true });
      console.log(target);
    },
  };
}

// Relays localhost:<port> to <host>:<port>, so the browser reaches an app running on the host as localhost.
async function forwardPort(port, host) {
  const server = net.createServer((client) => {
    const upstream = net.connect(port, host);
    client.pipe(upstream).pipe(client);
    client.on('error', () => upstream.destroy());
    upstream.on('error', () => client.destroy());
  });
  await new Promise((resolve, reject) => {
    server.once('error', (error) => reject(new Error(`Cannot forward localhost:${port}: ${error.message}`)));
    server.listen(port, '127.0.0.1', resolve);
  });
  server.unref();
}

for (const port of forwardPorts) await forwardPort(port, forwardHost);

const { chromium } = loadPlaywright();
const browser = await chromium.launch({
  headless: false,
  args: [`--force-device-scale-factor=${SCALE}`, '--hide-scrollbars', '--window-position=0,0',
    `--window-size=${VIEWPORT.width},${VIEWPORT.height + BARS_ALLOWANCE}`],
});
// No viewport emulation: the window itself is sized so the page area is exactly VIEWPORT, which is what the
// screen capture sees.
const context = await browser.newContext({
  viewport: null,
  ...(statePath ? { storageState: statePath } : {}),
});
const page = await context.newPage();
const cdp = await context.newCDPSession(page);
const { windowId } = await cdp.send('Browser.getWindowForTarget');
const barsHeight = await page.evaluate(() => window.outerHeight - window.innerHeight);
if (barsHeight > BARS_ALLOWANCE) throw new Error(`Browser bars are ${barsHeight}px, more than the ${BARS_ALLOWANCE}px allowed for`);
await cdp.send('Browser.setWindowBounds', {
  windowId,
  bounds: { left: 0, top: 0, width: VIEWPORT.width, height: VIEWPORT.height + barsHeight },
});
await page.waitForFunction(({ width, height }) => window.innerWidth === width && window.innerHeight === height, VIEWPORT);
// The page sits below the browser's own bars; the capture starts where the page does.
const kit = await createDemoKit(page, { recorder: screenRecorder(barsHeight * SCALE) });

const AsyncFunction = (async () => {}).constructor;
const flow = new AsyncFunction('page', 'kit', fs.readFileSync(flowPath, 'utf8'));

let failed = false;
try {
  await flow(page, kit);
  // Finish the take even if the flow forgot kit.stop(); it does nothing when already stopped.
  await kit.stop();
} catch (error) {
  failed = true;
  await kit.fail(error);
} finally {
  await browser.close();
}
process.exit(failed ? 1 : 0);
