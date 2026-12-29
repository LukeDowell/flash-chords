// Key-press-to-pixels latency harness for the practice page.
//
// Usage:  npm run perf -- [--url http://localhost:3100] [--chords 40] [--throttle 4] [--headed]
//
// Injects a fake Web MIDI keyboard into the real page before the app loads, so
// the app's own MIDI path (getMidiAccess -> MidiInputSelector -> MidiPiano) runs
// unmodified. Every synthetic key press is stamped with performance.now() and
// measured to: the DOM change it should cause, the next painted frame, and the
// piano sample being started. Long animation frames are collected throughout.
import {chromium} from 'playwright'
import fs from 'node:fs'
import path from 'node:path'

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => {
  if (a.startsWith('--')) acc.push([a.slice(2), all[i + 1]?.startsWith('--') || all[i + 1] === undefined ? true : all[i + 1]])
  return acc
}, []))
const URL = args.url || 'http://localhost:3100'
const CHORDS = Number(args.chords || 40)
const THROTTLE = Number(args.throttle || 1)
const OUT = args.out || 'perf/results'

// Runs in the page before any app code: a fake MIDIAccess with one input, plus
// hooks to measure input -> DOM -> paint and input -> audio start.
function installFakeMidi() {
  const input = new EventTarget()
  Object.assign(input, {id: 'perf-kbd', name: 'Perf Harness Keyboard', manufacturer: 'flash-chords', state: 'connected', type: 'input'})
  const access = new EventTarget()
  access.inputs = new Map([[input.id, input]])
  access.outputs = new Map()
  navigator.requestMIDIAccess = () => Promise.resolve(access)

  const perf = window.__perf = {audioStarts: [], loaf: []}
  // AudioBufferSourceNode overrides start(), so both prototypes need wrapping
  for (const proto of [AudioScheduledSourceNode.prototype, AudioBufferSourceNode.prototype]) {
    const orig = proto.start
    proto.start = function (...a) {
      perf.audioStarts.push(performance.now())
      return orig.apply(this, a)
    }
  }
  new PerformanceObserver(list => list.getEntries().forEach(e => perf.loaf.push({start: e.startTime, duration: e.duration, blocking: e.blockingDuration}))).observe({type: 'long-animation-frame', buffered: true})

  const send = (status, midi, velocity) => {
    const ev = new Event('midimessage')
    ev.data = new Uint8Array([status, midi, velocity])
    input.dispatchEvent(ev)
  }
  perf.keyUp = midi => send(128, midi, 0)

  // Press a key and resolve with timings once predicate() holds after a DOM mutation
  perf.press = (midi, predicate, timeoutMs = 2000) => new Promise(resolve => {
    const audioBefore = perf.audioStarts.length
    let done = false
    const finish = (domAt) => {
      done = true
      obs.disconnect()
      requestAnimationFrame(() => {
        const ch = new MessageChannel()
        ch.port1.onmessage = () => resolve({
          dom: domAt - t0,
          paint: performance.now() - t0,
          audio: perf.audioStarts.length > audioBefore ? perf.audioStarts[audioBefore] - t0 : null,
        })
        ch.port2.postMessage(0)
      })
    }
    const obs = new MutationObserver(() => { if (!done && predicate()) finish(performance.now()) })
    obs.observe(document.body, {subtree: true, childList: true, attributes: true, characterData: true})
    setTimeout(() => { if (!done) { done = true; obs.disconnect(); resolve({timeout: true}) } }, timeoutMs)
    const t0 = performance.now()
    send(144, midi, 90)
  })
}

const PITCH = {C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11}
const toMidi = (label, octave = 4) => {
  const m = label.match(/^([A-G])(##|bb|#|b)?/)
  const mod = {'##': 2, '#': 1, b: -1, bb: -2}[m[2]] || 0
  return 12 * (octave + 1) + PITCH[m[1]] + mod
}

const pct = (xs, p) => {
  const s = xs.filter(x => x != null).sort((a, b) => a - b)
  return s.length ? +s[Math.min(s.length - 1, Math.floor(p * s.length))].toFixed(1) : null
}
const summarize = xs => ({n: xs.filter(x => x != null).length, p50: pct(xs, .5), p95: pct(xs, .95), max: pct(xs, 1)})

const browser = await chromium.launch({channel: 'chrome', headless: !args.headed})
const context = await browser.newContext({viewport: {width: 1180, height: 820}, deviceScaleFactor: 2})
await context.addInitScript(installFakeMidi)
const page = await context.newPage()
if (THROTTLE > 1) await (await context.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', {rate: THROTTLE})

await page.goto(URL, {waitUntil: 'networkidle'})
await page.mouse.click(600, 400) // user gesture so the app creates its AudioContext
// The MIDI input selector connects the first keyboard on page load
await page.waitForFunction(name => [...document.querySelectorAll('select')].some(s => s.value === name), 'Perf Harness Keyboard', {timeout: 5000})
const audio = await page.waitForResponse(r => /soundfont|\.js$|\.mp3|\.ogg/.test(r.url()) && /gleitz|soundfont/i.test(r.url()), {timeout: 8000}).then(r => r.status()).catch(() => 'not requested')
await page.waitForTimeout(1500) // let the soundfont decode
console.error('soundfont response:', audio)

const chordLabels = () => page.$$eval('[data-testid^="note-feedback-"]', els => els
  .map(e => e.getAttribute('data-testid')).filter(id => !id.endsWith('-wrong'))
  .map(id => id.replace(/^note-feedback-/, '').replace(/-(held|missing)$/, '')))
const symbol = () => page.$eval('[data-testid="chord-symbol"]', e => e.textContent)

const runStart = await page.evaluate(() => performance.now())
const wrongNote = [], chordNote = [], chordSuccess = []
for (let i = 0; i < CHORDS; i++) {
  const labels = await chordLabels()
  const before = await symbol()
  const notes = labels.map(l => toMidi(l))
  const wrong = [...Array(12).keys()].map(k => 60 + k).find(m => !notes.some(n => (n - m) % 12 === 0))

  // A wrong note should turn up as a red chip
  wrongNote.push(await page.evaluate(m => window.__perf.press(m, () => !!document.querySelector('[data-testid$="-wrong"]')), wrong))
  await page.evaluate(m => window.__perf.keyUp(m), wrong)
  await page.waitForTimeout(30)

  // Chord notes arrive ~15ms apart like a human hand; each turns its chip green,
  // the last one completes the chord and swaps the symbol
  for (const [j, m] of notes.entries()) {
    const last = j === notes.length - 1
    const label = labels[j]
    const r = await page.evaluate(([m, label, last, before]) => window.__perf.press(m, last
      ? () => document.querySelector('[data-testid="chord-symbol"]')?.textContent !== before
      : () => !!document.querySelector(`[data-testid="note-feedback-${label}-held"]`)), [m, label, last, before])
    ;(last ? chordSuccess : chordNote).push(r)
    await page.waitForTimeout(15)
  }
  for (const m of notes) await page.evaluate(m => window.__perf.keyUp(m), m)
  await page.waitForTimeout(150)
}

const loaf = (await page.evaluate(() => window.__perf.loaf)).filter(l => l.start >= runStart)
const timeouts = [...wrongNote, ...chordNote, ...chordSuccess].filter(r => r.timeout).length
const group = rs => ({dom: summarize(rs.map(r => r.dom)), paint: summarize(rs.map(r => r.paint)), audio: summarize(rs.map(r => r.audio))})
const early = chordSuccess.slice(0, 5), late = chordSuccess.slice(-5)
const report = {
  url: URL, chords: CHORDS, cpuThrottle: THROTTLE, timeouts,
  wrongNoteFeedback: group(wrongNote),
  chordNoteFeedback: group(chordNote),
  chordSuccess: group(chordSuccess),
  successDrift: {firstFive: summarize(early.map(r => r.paint)), lastFive: summarize(late.map(r => r.paint))},
  longAnimationFrames: {count: loaf.length, over100ms: loaf.filter(l => l.duration > 100).length, max: pct(loaf.map(l => l.duration), 1)},
}

fs.mkdirSync(OUT, {recursive: true})
const stamp = `practice-throttle${THROTTLE}`
fs.writeFileSync(path.join(OUT, `${stamp}.json`), JSON.stringify(report, null, 2))
await page.screenshot({path: path.join(OUT, `${stamp}.png`)})
console.log(JSON.stringify(report, null, 2))
await browser.close()
