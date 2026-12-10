---
name: record-a-demo
description: Records a polished, human-paced video walkthrough of an already-built, QA'd feature so it can be reviewed, or shared with a colleague. Use when asked to "record a demo of X", "record a demo of what you just worked on", or to show how a flow works end to end.
---

# Record a Demo

> All paths are relative to the skill's base directory provided when you load the skill.

This skill produces a **video** of someone using the app, going through one or
more scenarios, the way a person would present a finished feature. The work is
**already done and QA'd**: you are *showing* it working so a reviewer can sign
off or request changes, not testing it. Use it whenever the goal is to show a
colleague how something already works.

**This is a demo, not QA.** No checklist of assertions, no bug hunting, no
pass/fail verdict. Move through the app deliberately, as if someone is watching
and following along.

---

## Before you start

1. **Read the scratch pad.** Invoke `/agent-scratch-pads` to pick up hints from
   prior runs. You are actively driving the app, so **contribute back** as you
   discover things worth noting.

2. **Read the authentication & transport reference.** The
   [authentication & transport reference](references/authentication-and-transport.md)
   defines transport selection (headless vs attached), the pre-flight check for
   attached sessions, and every browser and API auth flow. Read it before any
   work.

3. **Learn how to drive the browser.** Read the
   [playwright-cli manual](references/playwright-cli.md) — the tool manual for
   every browser interaction (locator/refs gotchas, input handling, storage
   state).

---

## Workflow

### 1. Resolve the scenarios

Take them from, in priority order: an explicit instruction ("demo how
authentication works"); a named source such as a test plan or spec, read for
content only (ignore any pass/fail framing); or the work just done in context.

### 2. Confirm a short outline, then record

Draft a brief **3–6 step outline** of what the demo will show and present it to
the user for a quick confirm or edit. This is the one checkpoint. Once
confirmed, proceed without further check-ins.

### 3. Explore the flow (playwright-cli)

Drive the app interactively with **`playwright-cli`** to confirm the real flow
*before* you record anything. Nail down the entry URL, the auth steps, the exact
locators, any waits or dynamic content, and the **bounding box** of any element
you'll anchor a label to
(`--raw eval "el => JSON.stringify(el.getBoundingClientRect())" <ref>`). Note
the working selectors and steps (the scratch pad is a good place).

If the flow needs a signed-in user, finish exploring by saving the session with
`playwright-cli state-save $DEMO/auth.json`, so the recording starts signed in.

### 4. Write the flow and record it

Write the demo as a short **flow file** that re-performs the flow you just confirmed
with the **demo kit** (`scripts/demo-kit.mjs`), which supplies the synthetic cursor,
paced actions, labels and recording. See **The demo kit** for its API.

Record it with `scripts/record.mjs`, which runs the flow in a headed Chromium at 2x
(1280x800 page, 2560x1600 video) and captures the screen with ffmpeg, so text stays
sharp:

```bash
DEMO=/tmp/demos/<feature-slug>
node scripts/record.mjs $DEMO/flow.js --state $DEMO/auth.json   # --state only when signed in
```

It prints the `.mp4` path when the take finishes.

#### Where to record

Recording needs Linux with a virtual display (`xvfb-run`), `ffmpeg` and Playwright.

- **All available** (Linux, cloud sessions): run `record.mjs` directly. It starts
  its own virtual display.
- **Otherwise, record in the OrbStack Linux machine** (for example on macOS): prefix
  the same command with `orb -m ubuntu`. The machine sees the Mac's home folder at
  the same paths but not its `/tmp`, so keep the demo folder under the home folder.
  The app keeps running on the Mac: add `--forward <ports>` with every port the app
  uses (web and API, e.g. `--forward 5173,3000`), so the recording reaches it at
  `localhost` like the Mac does and a sign-in state saved there carries over.
- **If neither is available,** stop and tell the user what's missing.

> **Lighter alternative.** For a throwaway clip, skip the script and drive
> natively with recording on (`video-start` → steps → `video-stop`,
> `video-show-actions` for callouts). Recording rolls in real time, so it
> captures command latency and can't pace typing: fine for a rough capture,
> not for a sign-off demo.

### 5. Deliver

**Surface the `.mp4` to the user** with whatever file-delivery capability the
session has, alongside a very short summary. Don't restate all that was done.

---

## Clip structure

Scenarios that share state or form one journey (sign-in → dashboard → editor →
action) are **one continuous take**. Independent scenarios ("how auth works",
"how checkout works") are **separate clips**.

## When a take doesn't go cleanly

- **Flaky / transient** (a missed wait, a stale locator, a timing blip) →
  silently re-take. These are recording problems, not feature problems.
- **A real regression** (the feature is actually broken) → **stop**. Do not
  deliver a misleading "it works" video, and do not fix the implementation (this
  is record-a-demo, not implement). Report exactly what failed and where, and let
  the user decide.

## Output convention

```
/tmp/demos/<feature-slug>/
  flow.js                # your flow
  auth.json              # saved sign-in state, when the flow needs one
  <scenario-slug>.mp4    # the recording
```

Derive `<feature-slug>` from the spec name
without extension, or a kebab-case name from the task description.

---

## Recording techniques

### The demo kit

A flow file is the body of the demo: plain statements using `page` and `kit`, no
wrapper and no imports. `record.mjs` runs it with the kit. If the flow throws, it
logs the error, saves `<clip>-failure.png` next to the recording and keeps the
partial `.mp4`, then fails the run.

| Call | Does |
| --- | --- |
| `kit.start(path)` | Mounts the cursor and starts recording the current page to `path` (an `.mp4`). |
| `kit.stop()` | Finishes the `.mp4`. |
| `kit.show(locator)` | Glides to the target, ripples, clicks. Returns its box. |
| `kit.point(locator)` | Glides to the target without clicking (hover fires). Returns its box. |
| `kit.type(locator, text)` | Shows the field, then types at a readable pace. |
| `kit.fill(locator, text)` | Shows the field, then fills it at once. |
| `kit.scrollTo(locator, top = 90)` | Wheel-scrolls until the target's top sits `top` px down the viewport. |
| `kit.label(text, at, opts?)` | A pill above `at` (a locator or box). `opts`: `tone` (`'neutral'`, `'working'`, `'done'`), `ms`, `dx`, `dy`. Without `ms` it returns a handle: `dispose()` it when the work ends. |
| `kit.pause(ms)` | Waits. |

```js
await page.goto('https://app.example.com/login');
await page.getByRole('textbox', { name: 'Email' }).waitFor();   // settle before recording
await kit.start('/tmp/demos/sign-in/sign-in.mp4');

await kit.type(page.getByRole('textbox', { name: 'Email' }), 'user@example.com');
await kit.type(page.getByRole('textbox', { name: 'Password' }), 'secret');
const signingIn = await kit.label('Signing in', page.getByRole('button', { name: 'Sign in' }), { tone: 'working' });
await kit.show(page.getByRole('button', { name: 'Sign in' }));
await page.waitForURL('**/dashboard');
await signingIn.dispose();
await kit.label('Signed in', page.getByText('Welcome back'), { tone: 'done', ms: 2400 });
await kit.pause(1800);

await kit.stop();
```

Drive the app with real navigations (`page.goto`), not `page.setContent`, which
wipes the cursor. Labels are DOM elements on the page, so screenshots show them and a
full page load removes them.

### Labels

Use them sparingly: the cursor shows *where*, a label adds *what's happening*.
Place them at the action (pass the target), never pinned to a corner, and let the
tone carry state: keep a `'working'` label up while something runs, dispose it on
your completion signal, then flash a short `'done'` one. Don't draw outline boxes,
and keep them off the area the viewer needs to read.

### Open with motion

A rendered page that sits motionless reads as a frozen tab. Put motion on screen
immediately:

- Make the first thing after `kit.start()` a `kit.show()` or `kit.point()` to the first target, not a pause.
- Type with `kit.type()`, which glides to the field first; typing while the cursor sits parked looks half-frozen.
- Render the entry page before recording starts (`goto`, then `waitFor` a key element) so the open isn't a half-painted load.
- Keep any pre-action settle minimal; longer pauses belong at later beats.

### Pacing

The human feel comes from **deliberate pauses between actions**, not slow typing.
Use `kit.type()` (or `kit.fill()` when the typing isn't the point), ~800–1200ms between ordinary steps, and ~1500–2500ms at key beats.

### Streaming UIs (SSE / websockets)

Demo a streaming reply **in full**: the recording captures it in real time, so
don't truncate it. What to avoid is a *blocking* call that stalls on a static
screen.

- **Never wait for network-idle.** A streaming connection stays open, so
  `waitForLoadState('networkidle')` and `waitUntil: 'networkidle'` block until
  they time out. `page.screenshot()` and `page.evaluate()` don't block mid-stream.
- **Advance on a real completion signal**, with a generous timeout. The most
  portable one is the response container's text length holding steady across a
  couple of polls, having grown past its pre-send size. An in-progress control
  disappearing ("Stop", "Generating…") is a useful hint. Don't rely on a send
  button re-enabling: it may stay disabled in both idle and generating states.
- Once the stream settles, move on rather than lingering on a motionless frame.

### Inspecting the video

The cursor and labels are both DOM, so `page.screenshot()` shows them. To check the
video itself, pull a frame with ffmpeg:

```bash
ffmpeg -y -ss 4 -i clip.mp4 -frames:v 1 frame.png
```
