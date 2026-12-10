// Demo kit: synthetic cursor, paced actions, labels and recording for a demo flow.
// Not run directly: scripts/record.mjs creates it and hands it a recorder. See SKILL.md for the API.
export async function createDemoKit(page, { recorder }) {
  const TONES = {
    neutral: 'rgba(17,24,39,0.88)',
    working: 'rgba(79,70,229,0.92)',
    done: 'rgba(16,185,129,0.92)',
  };

  // The screen recording leaves the real pointer out, so a DOM dot stands in for it. Re-mounted on every
  // navigation and after SPA re-renders, keeping its last position.
  const installCursor = () => {
    window.__cursor = window.__cursor || { x: 640, y: 400 };
    const ensure = () => {
      if (document.getElementById('__demo_cursor') || !document.body) return;
      const dot = document.createElement('div');
      dot.id = '__demo_cursor';
      Object.assign(dot.style, {
        position: 'fixed', left: window.__cursor.x + 'px', top: window.__cursor.y + 'px',
        width: '22px', height: '22px', marginLeft: '-11px', marginTop: '-11px', borderRadius: '50%',
        background: 'rgba(20,20,20,0.35)', border: '2px solid rgba(255,255,255,0.95)',
        boxShadow: '0 1px 4px rgba(0,0,0,0.4)', zIndex: '2147483647', pointerEvents: 'none',
        transition: 'left 40ms linear, top 40ms linear',
      });
      document.body.appendChild(dot);
    };
    const start = () => {
      ensure();
      new MutationObserver(ensure).observe(document.documentElement, { childList: true, subtree: true });
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
    else start();
    window.__moveCursor = (x, y) => {
      window.__cursor = { x, y };
      const dot = document.getElementById('__demo_cursor');
      if (dot) { dot.style.left = x + 'px'; dot.style.top = y + 'px'; }
    };
    window.__ripple = (x, y) => {
      const r = document.createElement('div');
      Object.assign(r.style, {
        position: 'fixed', left: x + 'px', top: y + 'px', width: '8px', height: '8px', marginLeft: '-4px',
        marginTop: '-4px', borderRadius: '50%', border: '2px solid rgba(60,130,255,0.9)',
        zIndex: '2147483646', pointerEvents: 'none', transition: 'all 350ms ease-out',
      });
      document.body.appendChild(r);
      requestAnimationFrame(() => Object.assign(r.style, {
        width: '44px', height: '44px', marginLeft: '-22px', marginTop: '-22px', opacity: '0',
      }));
      setTimeout(() => r.remove(), 400);
    };
  };

  const pause = (ms) => page.waitForTimeout(ms);
  let labelCount = 0;

  const boxOf = async (target) =>
    target && typeof target.boundingBox === 'function' ? target.boundingBox() : target;

  async function glide(x, y, steps = 20) {
    const from = await page.evaluate(() => window.__cursor || { x: 0, y: 0 });
    for (let i = 1; i <= steps; i++) {
      const nx = from.x + (x - from.x) * (i / steps);
      const ny = from.y + (y - from.y) * (i / steps);
      await page.mouse.move(nx, ny);
      await page.evaluate(([a, b]) => window.__moveCursor(a, b), [nx, ny]);
      await page.waitForTimeout(16);
    }
  }

  // Glide to the centre of a locator (hover fires); returns its box.
  async function point(locator) {
    await locator.scrollIntoViewIfNeeded();
    const box = await locator.boundingBox();
    await glide(box.x + box.width / 2, box.y + box.height / 2);
    return box;
  }

  // Glide, ripple, click; returns the box it clicked.
  async function show(locator) {
    const box = await point(locator);
    await pause(250);
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await page.evaluate(([a, b]) => window.__ripple(a, b), [x, y]);
    await locator.click();
    return box;
  }

  // Glide to a field and type into it at a readable pace.
  async function type(locator, text, delay = 60) {
    await show(locator);
    await locator.pressSequentially(text, { delay });
  }

  // Glide to a field and fill it at once, for when the typing isn't the point.
  async function fill(locator, text) {
    await show(locator);
    await locator.fill(text);
  }

  // Scroll with the wheel until the target's top sits `top` px below the viewport top.
  async function scrollTo(locator, top = 90) {
    for (let i = 0; i < 300; i++) {
      const box = await locator.boundingBox();
      const delta = box.y - top;
      if (Math.abs(delta) < 4) return;
      await page.mouse.wheel(0, Math.sign(delta) * Math.min(Math.abs(delta), 40));
      await page.waitForTimeout(16);
    }
  }

  // A small pill on the page, placed above a locator or box by default. It is a DOM element, so screenshots
  // show it too, and a full navigation removes it. With `ms` it removes itself after that long; either way it
  // returns { dispose }, so a 'working' label can stay up until you dispose() it.
  async function label(text, at, { tone = 'neutral', ms, dx = 0, dy = -44 } = {}) {
    const box = (await boxOf(at)) || { x: 24, y: 68 };
    const vp = page.viewportSize() || { width: 1280, height: 800 };
    // Estimated from the text (13px system-ui plus padding) so a right-edge label stays on screen.
    const width = Math.ceil(text.length * 7.5) + 28;
    const x = Math.max(8, Math.min(box.x + dx, vp.width - width - 8));
    const y = Math.max(8, box.y + dy);
    const id = `__demo_label_${(labelCount += 1)}`;
    await page.evaluate(
      ({ id, text, x, y, background, prefix }) => {
        const pill = document.createElement('div');
        pill.id = id;
        pill.textContent = prefix + text;
        Object.assign(pill.style, {
          position: 'fixed', top: y + 'px', left: x + 'px', padding: '8px 14px', borderRadius: '10px',
          background, color: '#fff', font: '500 13px system-ui, sans-serif',
          boxShadow: '0 4px 14px rgba(0,0,0,0.25)', zIndex: '2147483646', pointerEvents: 'none',
        });
        document.body.appendChild(pill);
      },
      { id, text, x, y, background: TONES[tone] || TONES.neutral, prefix: tone === 'done' ? '✓ ' : '' },
    );
    const dispose = () => page.evaluate((id) => document.getElementById(id)?.remove(), id).catch(() => {});
    if (ms) setTimeout(dispose, ms);
    return { dispose };
  }

  // Start recording the current, already-settled page. The cursor is mounted first.
  let recording = null;

  async function start(path) {
    recording = path;
    await page.addInitScript(installCursor);
    await page.evaluate(installCursor);
    await recorder.start(path);
  }

  async function stop() {
    await recorder.stop();
    recording = null;
  }

  // Called by record.mjs when the flow throws: logs the error, saves a screenshot of the page as it was,
  // and stops recording so the take up to that point is kept.
  async function fail(error) {
    const base = (recording || '/tmp/demos/failed-take.mp4').replace(/\.mp4$/, '');
    console.error(`Demo flow failed: ${error && error.message ? error.message : error}`);
    await page.screenshot({ path: `${base}-failure.png` }).catch(() => {});
    console.error(`Screenshot of the failure: ${base}-failure.png`);
    if (recording) {
      try {
        await stop();
        console.error(`Partial recording kept: ${base}.mp4`);
      } catch (stopError) {
        console.error(`The partial recording could not be saved: ${stopError.message}`);
      }
    }
  }

  await page.addInitScript(installCursor);
  return { start, stop, fail, pause, glide, point, show, type, fill, scrollTo, label };
}
