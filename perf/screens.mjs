// Screenshots of every page and key UI state on iPad-like devices, for before/after
// comparisons of visual changes.
//
// Usage:  npm run screens -- --label before [--url http://localhost:3100] [--browser webkit|chromium]
//
// Uses Playwright's iPad device profiles (WebKit, touch, 2x scale, iPad user agent)
// and injects a fake MIDI keyboard, since Safari has no Web MIDI; on a real iPad the
// Capacitor app provides MIDI instead. Output: perf/results/screens/<label>/.
import {chromium, devices, webkit} from 'playwright'
import fs from 'node:fs'
import path from 'node:path'

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => {
  if (a.startsWith('--')) acc.push([a.slice(2), all[i + 1]?.startsWith('--') || all[i + 1] === undefined ? true : all[i + 1]])
  return acc
}, []))
const URL = args.url || 'http://localhost:3100'
const LABEL = args.label || 'current'
const ENGINE = args.browser === 'chromium' ? chromium : webkit
const OUT = path.join('perf/results/screens', LABEL)
const DEVICES = ['iPad Pro 11 landscape', 'iPad Pro 11', 'iPad Mini']

function installFakeMidi() {
  const input = Object.assign(new EventTarget(), {id: 'screens-kbd', name: 'Screens Keyboard', state: 'connected', type: 'input'})
  navigator.requestMIDIAccess = () => Promise.resolve(Object.assign(new EventTarget(), {inputs: new Map([[input.id, input]]), outputs: new Map()}))
  localStorage.setItem('flashchords:progression-setup', JSON.stringify({progressionId: 'ii-V-I', keyRoot: 'C', bpm: 90, sevenths: true}))
}

// Each state starts from a fresh load of its page
const STATES = [
  {name: 'practice', path: '/'},
  {name: 'practice-settings', path: '/', act: p => p.getByLabel('open-settings').click()},
  {name: 'menu', path: '/', act: p => p.getByLabel('open-drawer').click()},
  {name: 'progression', path: '/progression'},
  {name: 'progression-pickers', path: '/progression', act: p => p.getByRole('combobox', {name: 'Progression'}).click()},
  {name: 'scale', path: '/scale'},
  {name: 'grand-staff', path: '/altscale'},
]

fs.mkdirSync(OUT, {recursive: true})
const browser = await ENGINE.launch()
const failures = []
for (const deviceName of DEVICES) {
  const context = await browser.newContext({...devices[deviceName]})
  await context.addInitScript(installFakeMidi)
  for (const state of STATES) {
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    try {
      await page.goto(URL + state.path, {waitUntil: 'networkidle'})
      if (state.act) await state.act(page)
      await page.waitForTimeout(600)
      const file = `${state.name}--${deviceName.replace(/\s+/g, '-').toLowerCase()}.png`
      await page.screenshot({path: path.join(OUT, file)})
      if (errors.length) failures.push(`${state.name} on ${deviceName}: ${errors.join('; ')}`)
    } catch (e) {
      failures.push(`${state.name} on ${deviceName}: ${e.message.split('\n')[0]}`)
    }
    await page.close()
  }
  await context.close()
}
await browser.close()
console.log(`Saved ${DEVICES.length * STATES.length - failures.length} screenshots to ${OUT}`)
if (failures.length) console.log('Problems:\n- ' + failures.join('\n- '))
