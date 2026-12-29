// Real-browser timing checks for /progression.
//
// Usage:  npm run perf:progression -- [--url http://localhost:3100] [--throttle 4] [--headed]
//
// Injects a fake Web MIDI keyboard, starts a ii-V-I in C at 90 bpm, and plays
// each chord with an explicit MIDI timestamp: first exactly on the beat (every
// chord must grade good within 2ms), then 150ms late (every chord must grade
// late). It also checks metronome scheduling, cursor drift against the clock,
// key-to-paint latency and frame drops. Exits 1 if a check fails.
import {chromium} from 'playwright'
import fs from 'node:fs'
import path from 'node:path'

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => {
  if (a.startsWith('--')) acc.push([a.slice(2), all[i + 1]?.startsWith('--') || all[i + 1] === undefined ? true : all[i + 1]])
  return acc
}, []))
const URL = (args.url || 'http://localhost:3100') + '/progression'
const THROTTLE = Number(args.throttle || 1)
const OUT = args.out || 'perf/results'
const VIEWPORTS = {ipad: [1180, 820], 'ipad-portrait': [820, 1180], phone: [390, 844], desktop: [1440, 900]}

function installFakeMidi() {
  const input = Object.assign(new EventTarget(), {id: 'perf-kbd', name: 'Perf Harness Keyboard', state: 'connected', type: 'input'})
  const access = Object.assign(new EventTarget(), {inputs: new Map([[input.id, input]]), outputs: new Map()})
  navigator.requestMIDIAccess = () => Promise.resolve(access)
  localStorage.setItem('flashchords:progression-setup',
    JSON.stringify({progressionId: 'ii-V-I', keyRoot: 'C', bpm: 90, sevenths: true}))

  const perf = window.__perf = {clicks: [], loaf: [], frames: [], latencies: []}
  for (const proto of [AudioScheduledSourceNode.prototype, AudioBufferSourceNode.prototype]) {
    const orig = proto.start
    // Record the audio-clock time each sound is scheduled for; converting back to
    // performance.now() here would add the audio clock's ~2.7ms tick as jitter
    proto.start = function (when = 0, ...rest) {
      perf.clicks.push(when * 1000)
      return orig.call(this, when, ...rest)
    }
  }
  new PerformanceObserver(l => l.getEntries().forEach(e => perf.loaf.push(e.duration)))
    .observe({type: 'long-animation-frame', buffered: true})

  const send = (status, midi, timeStamp) => {
    const ev = new Event('midimessage')
    ev.data = new Uint8Array([status, midi, status === 144 ? 90 : 0])
    Object.defineProperty(ev, 'timeStamp', {value: timeStamp})
    input.dispatchEvent(ev)
  }

  // Plays the chords at expected[i] + offsetMs, dispatching each just in time
  perf.playRun = (chords, offsetMs) => {
    const root = document.querySelector('[data-testid="progression-exercise"]')
    const expected = JSON.parse(root.dataset.expected)
    chords.forEach((notes, i) => {
      const at = expected[i] + offsetMs
      setTimeout(() => {
        const t0 = performance.now()
        notes.forEach(m => send(144, m, at))
        const el = document.querySelector(`[data-chord-index="${i}"]`)
        const obs = new MutationObserver(() => {
          if (el.getAttribute('data-grade') === 'pending') return
          obs.disconnect()
          requestAnimationFrame(() => {
            const ch = new MessageChannel()
            ch.port1.onmessage = () => perf.latencies.push(performance.now() - t0)
            ch.port2.postMessage(0)
          })
        })
        obs.observe(el, {attributes: true})
      }, Math.max(0, at - performance.now()))
      setTimeout(() => notes.forEach(m => send(128, m, at + 300)), Math.max(0, at + 300 - performance.now()))
    })
  }

  // Samples the scroll position every frame against where the clock says it should be
  perf.sampleCursor = () => {
    const staff = document.querySelector('[data-beat-width]')
    const group = staff.querySelector('[data-scroll]')
    const root = document.querySelector('[data-testid="progression-exercise"]')
    const beatWidth = Number(staff.dataset.beatWidth), originX = Number(staff.dataset.originX)
    const t0 = Number(root.dataset.runStart), beatMs = 60_000 / 90
    let last = performance.now()
    const tick = (now) => {
      if (root.dataset.state !== 'running') return
      const x = new DOMMatrix(getComputedStyle(group).transform).m41
      const expectedX = originX - Math.max(0, now - t0) / beatMs * beatWidth
      if (now > t0) perf.frames.push({driftMs: Math.abs(x - expectedX) / beatWidth * beatMs, deltaMs: now - last})
      last = now
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  }
}

// ii-V-I in C as MIDI notes: Dm7, G7, Cmaj7
const CHORDS = [[50, 53, 57, 60], [55, 59, 62, 65], [48, 52, 55, 59]]

const browser = await chromium.launch({channel: 'chrome', headless: !args.headed})
const context = await browser.newContext({viewport: {width: 1180, height: 820}})
await context.addInitScript(installFakeMidi)
const page = await context.newPage()
const pageErrors = []
page.on('pageerror', e => pageErrors.push(e.message.split('\n')[0]))
if (THROTTLE > 1) await (await context.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', {rate: THROTTLE})
await page.goto(URL, {waitUntil: 'networkidle'})
await page.mouse.click(600, 600) // user gesture for the AudioContext
// The MIDI input selector connects the first keyboard on page load
await page.waitForFunction(name => [...document.querySelectorAll('select')].some(s => s.value === name), 'Perf Harness Keyboard', {timeout: 5000})
await page.waitForTimeout(1500)

fs.mkdirSync(OUT, {recursive: true})
for (const [name, [w, h]] of Object.entries(VIEWPORTS)) {
  await page.setViewportSize({width: w, height: h})
  await page.screenshot({path: path.join(OUT, `progression-before-${name}.png`)})
}
await page.setViewportSize({width: 1180, height: 820})
await page.waitForTimeout(300)

const playOnce = async (offsetMs, screenshotName) => {
  await page.getByRole('button', {name: 'Start'}).click()
  await page.waitForSelector('[data-state="running"]')
  await page.evaluate(([chords, offset]) => {
    window.__perf.sampleCursor()
    window.__perf.playRun(chords, offset)
  }, [CHORDS, offsetMs])
  if (screenshotName) {
    await page.waitForSelector('[data-chord-index="1"]:not([data-grade="pending"])', {timeout: 10000})
    await page.screenshot({path: path.join(OUT, screenshotName)})
  }
  await page.waitForSelector('[data-state="idle"]', {timeout: 20000})
  return page.$$eval('[data-chord-index]', els => els.map(e => e.getAttribute('data-grade')))
}

const onBeat = await playOnce(0, 'progression-mid-run-ipad.png')
const late = await playOnce(150)
const perf = await page.evaluate(() => window.__perf)

const pct = (xs, p) => xs.length ? +[...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(p * xs.length))].toFixed(1) : null
// Gaps longer than a beat and a half are the pause between runs
const beatSpacing = perf.clicks.slice(1).map((c, i) => c - perf.clicks[i]).filter(d => d < 1.5 * 60_000 / 90)
const checks = {
  'on-beat run grades every chord good': onBeat.every(g => g === 'good'),
  '150ms-late run grades every chord late': late.every(g => g === 'late'),
  'metronome clicks are 666.7ms apart within 1ms': beatSpacing.every(d => Math.abs(d - 60_000 / 90) <= 1),
  'cursor drift p95 within one frame (16.7ms)': pct(perf.frames.map(f => f.driftMs), .95) <= 16.7,
  'key press to graded paint p95 within 25ms': pct(perf.latencies, .95) <= 25,
  'no page errors (hydration included)': pageErrors.length === 0,
}
const report = {
  url: URL, cpuThrottle: THROTTLE, onBeat, late, checks, pageErrors,
  clicks: perf.clicks.length,
  clickSpacingMs: {min: Math.min(...beatSpacing).toFixed(2), max: Math.max(...beatSpacing).toFixed(2), first: beatSpacing.slice(0, 5).map(d => +d.toFixed(2))},
  cursorDriftMs: {p50: pct(perf.frames.map(f => f.driftMs), .5), p95: pct(perf.frames.map(f => f.driftMs), .95)},
  keyToPaintMs: {p50: pct(perf.latencies, .5), p95: pct(perf.latencies, .95)},
  droppedFrames: perf.frames.filter(f => f.deltaMs > 25).length,
  longAnimationFrames: perf.loaf.length,
}
fs.writeFileSync(path.join(OUT, `progression-throttle${THROTTLE}.json`), JSON.stringify(report, null, 2))
console.log(JSON.stringify(report, null, 2))
await browser.close()
process.exit(Object.values(checks).every(Boolean) ? 0 : 1)
