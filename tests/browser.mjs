import { chromium } from 'playwright-core'
import { serve } from '../scripts/preview.mjs'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const axe = await readFile(require.resolve('axe-core/axe.min.js'), 'utf8')
const { server, url } = await serve()
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const errors = [],
  requests = new Set(),
  links = new Set()
const shots = process.argv.includes('--capture')
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
page.setDefaultTimeout(15000)
const loc = (x) => page.locator(x),
  click = (x) => loc(x).click(),
  press = (x) => loc(x).press('Enter')
const ready = async () => {
  await page.waitForFunction(() => document.querySelector('#run')?.textContent === 'Run again')
  await page.evaluate(() => document.fonts.ready)
}
const choose = async (s) => {
  await press('[data-sport="' + s + '"]')
  await ready()
}
const resize = async (width, height) => {
  await page.setViewportSize({ width, height })
  await page.evaluate(() => document.fonts.ready)
}
const shot = async (name) => {
  if (shots) {
    await ready()
    await page.evaluate(() => scrollTo(0, 0))
    await click('.eyebrow')
    await page.screenshot({ path: 'docs/' + name + '.png' })
  }
}
async function layout(tag) {
  const issues = await page.evaluate(() => {
    const root = document.documentElement
    const over = [
      ...document.querySelectorAll(
        '.board,.score,.tools,.segment,.run,.panel,header,h1,dialog,fieldset,.team,.forecast,.meta,.matchup,nav',
      ),
    ]
      .filter((e) => e.clientWidth && e.scrollWidth > e.clientWidth + 2)
      .map((e) => e.tagName + '.' + e.className)
    if (root.scrollWidth > innerWidth) over.push('root ' + root.scrollWidth + ' > ' + innerWidth)
    return over
  })
  assert.deepEqual(issues, [], tag + ' overflow ' + issues)
}
async function audit(tag) {
  const v = await page.evaluate(async () =>
    (
      await window.axe.run(document, {
        runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
      })
    ).violations.map((x) => [x.id, x.nodes.slice(0, 4).map((n) => n.target + ' ' + n.failureSummary)]),
  )
  if (v.length) errors.push([tag, v])
}
page.on('console', (m) => {
  if (['warning', 'error'].includes(m.type())) errors.push(m.text().slice(0, 200))
})
page.on('pageerror', (e) => errors.push(e.message))
page.on('request', (r) => {
  requests.add(r.url().replace(url, ''))
  if (!r.url().startsWith(url)) errors.push('Unexpected request')
})
page.on('response', (r) => {
  if (r.status() >= 400) errors.push([r.status(), r.url()])
})
try {
  await page.goto(url + '?seed=bad&team=%3Cimg%3E#invalid')
  await ready()
  assert.equal(await loc('.big').textContent(), '39.1%+4.4 pp')
  await page.evaluate(axe)
  await shot('desktop')
  await resize(390, 844)
  await shot('mobile')
  await resize(1200, 630)
  await shot('share')
  for (const sport of ['basketball', 'tennis', 'football', 'baseball']) {
    await resize(1440, 900)
    await choose(sport)
    await audit(sport)
    await press('#sources')
    await audit(sport + ' notes')
    await page.keyboard.press('Escape')
    for (const [width, height] of [
      [1440, 900],
      [1200, 630],
      [1024, 768],
      [900, 800],
      [768, 1024],
      [680, 900],
      [390, 844],
      [375, 812],
      [320, 750],
    ]) {
      await resize(width, height)
      await layout(sport + ' ' + width)
      if (width === 390) await audit(sport + ' narrow')
    }
    await resize(390, 844)
    await press('#match')
    await layout('match')
    await press('[data-pair="1"]')
    await ready()
    assert.match(await loc('h1').textContent(), /New York|Pegula|Buffalo|Mets/)
    for (const pair of [1, 0]) {
      if (pair === 0) {
        await press('#match')
        await press('[data-pair="0"]')
        await ready()
      }
      for (const selector of ['.decision', '.big']) {
        const box = await loc(selector).boundingBox()
        assert(box.y + box.height <= 844, sport + ' ' + selector + ' below phone viewport')
      }
      const initial = await loc('.big').textContent()
      const rows = await loc('.comparison b').allTextContents()
      assert.equal(rows.length, sport === 'football' ? 3 : 2)
      assert(initial.startsWith(rows[0]))
      // Narrow charts must remain readable without hover. Inspect every matchup
      // at both phone widths and exercise the visible selection, not SVG geometry.
      for (const width of [320, 390]) {
        await resize(width, 844)
        const axis = await loc('.column small').evaluateAll((elements) =>
          elements
            .filter((e) => e.textContent && e.offsetWidth)
            .map((e) => {
              const r = e.getBoundingClientRect()
              return { left: r.left, right: r.right, px: parseFloat(getComputedStyle(e).fontSize) }
            }),
        )
        assert(axis.length >= 5)
        assert(
          axis.every(
            (l, i) =>
              l.px >= 12 && l.left >= 0 && l.right <= width && (!i || l.left - axis[i - 1].right >= 4),
          ),
        )
      }
      const readout = loc('.margin-reader output')
      const peak = await readout.innerText()
      assert.match(peak, /of 10,000/)
      if (sport === 'basketball' && !pair) assert.match(peak, /^-2 · 5,635 /)
      await click('[data-move="1"]')
      assert.notEqual(await readout.innerText(), peak)
      await loc('[data-move="1"]').press('ArrowLeft')
      assert.equal(await readout.innerText(), peak)
      await loc('.column').first().click()
      assert.match(await readout.innerText(), /^≤ /)
      await click('[data-move="-1"]')
      assert.match(await readout.innerText(), /^≥ /)
      if (sport === 'baseball' && pair)
        assert.match(await loc('.legend').innerText(), /Unresolved\s*<0.1%/)
      if (sport === 'football' && pair) {
        await press('#info')
        const info = await loc('dialog').innerText()
        assert.match(info, /5,176 wins/)
        assert.match(info, /4,232 wins/)
        assert.match(info, /944 wins/)
        await page.keyboard.press('Escape')
      }
      assert.doesNotMatch(await loc('#app').textContent(), /undefined|NaN|Infinity/)
      assert.match(
        await loc('#compare .sub').textContent(),
        {
          basketball: /two ties/,
          tennis: /Match point/,
          football: /field goal/,
          baseball: /from second/,
        }[sport],
      )
      await press('#next')
      if (await loc('#finish').count()) await press('#finish')
      const finalScores = await loc('.score .team b').allTextContents()
      const terminal = await loc('#result').textContent()
      assert(terminal.includes(finalScores.join(' – ')))
      assert.equal(await loc('.big').count(), 0)
      assert.equal(await loc('#runner button').count(), 0)
      const played = await loc('#trace ol').textContent()
      const eventCount = await loc('#trace li b').count()
      await press('#undo')
      await ready()
      assert.equal(await loc('#trace li b').count(), eventCount - 1)
      await press('#next')
      assert.equal(await loc('#result').textContent(), terminal)
      assert.equal(await loc('#trace ol').textContent(), played)
      await press('#replayGame')
      assert.equal(await loc('#result').textContent(), terminal)
      assert.equal(await loc('#trace ol').textContent(), played)
      await press('#match')
      assert.equal(await loc('#swap').count(), 0)
      await page.keyboard.press('Escape')
      await press('#back')
      await ready()
      assert.equal(await loc('.big').textContent(), initial)
      console.log(sport, pair, 'decision rates', rows.join(' / '), 'final', finalScores.join('-'))
      await press('[data-option="1"]')
      await ready()
      assert((await loc('.big').textContent()).startsWith(rows[1]), sport + ' applied comparison')
      assert.equal(await loc('.comparison.active b').textContent(), rows[1])
      await press('#sources')
      for (const href of await loc('dialog a').evaluateAll((links) => links.map((a) => a.href))) {
        assert.equal(new URL(href).protocol, 'https:')
        links.add(href)
      }
      await layout('sources')
      await click('#close')
    }
    if (sport === 'basketball') {
      const original = await loc('.big').textContent()
      await press('#settings')
      await press('dialog .primary')
      await ready()
      assert.equal(await loc('.big').textContent(), original)
      await press('[data-choice="0"]')
      await ready()
      assert.equal(await loc('.big').textContent(), '34.7%-4.4 pp')
      await press('#seed')
      await loc('[name=seed]').fill('2')
      await press('dialog .primary')
      await ready()
      await press('#next')
      await ready()
      assert.equal(await loc('.time').textContent(), 'OT 15:00')
      assert.deepEqual(await loc('.team b').allTextContents(), ['108', '108'])
      await press('#reset')
      await ready()
    }
    if (sport === 'football') {
      await press('#edit')
      for (const [field, value] of Object.entries({ score0: 22, min: 0, sec: 1 }))
        await loc('[name=' + field + ']').fill(String(value))
      await press('dialog .primary')
      await press('[data-choice="2"]')
      await ready()
      assert.match(await loc('.legend').textContent(), /Tie 100.0%/)
      await press('#next')
      assert.equal(await loc('#result h2').textContent(), 'Tie')
      await press('#replayGame')
      assert.equal(await loc('#result h2').textContent(), 'Tie')
      await press('#reset')
      await ready()
    }
    await press('#match')
    await press('#swap')
    await ready()
    await press('#match')
    await press('#swap')
    await ready()
    if (sport !== 'tennis') {
      await press('#match')
      await loc('[name=b]').selectOption('0')
      await press('dialog .primary')
      assert.match(await loc('#error').textContent(), /different/)
      await loc('[name=b]').selectOption('3')
      await press('dialog .primary')
      await ready()
      await press('#reset')
      await ready()
    }
    await loc('#scene').selectOption('0')
    await ready()
    if (sport === 'football') {
      await click('#fourth')
      await click('dialog .primary')
      await ready()
    }
    await loc('#scene').selectOption('2')
    await ready()
    await press('#edit')
    await layout('edit')
    await audit(sport + ' edit')
    await loc('[name=score0]').fill('-1')
    await press('dialog .primary')
    assert(await loc('dialog').isVisible())
    await loc('[name=score0]').fill(sport === 'tennis' ? '2' : '1')
    await loc('[name=turn]').selectOption('1')
    if (sport === 'baseball') await click('input[name=base0]')
    await press('dialog .primary')
    await ready()
    await press('#settings')
    await layout('settings')
    if (sport === 'basketball') await loc('[name=share]').fill('60')
    if (sport === 'tennis') await loc('[name=second]').fill('61')
    if (sport === 'football') await loc('[name=slope]').fill('0.5')
    if (sport === 'baseball') await loc('[name=strategy]').selectOption('0')
    await press('dialog .primary')
    await ready()
    if (sport === 'tennis') await loc('#second').press('ArrowLeft')
    else await press('[data-choice="1"]')
    await ready()
    if (sport === 'basketball' || sport === 'football') {
      await press('[data-choice="2"]')
      await ready()
      await press('[data-choice="0"]')
      await ready()
    }
    if (sport === 'baseball') {
      await loc('#scene').selectOption('3')
      await ready()
      assert.match(await loc('#compare').textContent(), /Two outs/)
    }
    await press('#info')
    await page.keyboard.press('Escape')
    await press('#counts')
    await layout('outcomes')
    await page.keyboard.press('Escape')
    await press('#restore')
    await ready()
    await press('#next')
    if (await loc('#finish').count()) await press('#finish')
    const trace = await loc('#trace ol').textContent()
    assert(trace.length > 0)
    await press('#replayGame')
    assert.equal(await loc('#trace ol').textContent(), trace)
    await press('#back')
    await ready()
    await press('#reset')
    await ready()
    await loc('#count').selectOption('1000')
    await ready()
    const first = await loc('.big').textContent()
    await press('#run')
    await ready()
    assert.match(await loc('#seed').textContent(), /2025/)
    await press('#seed')
    await loc('[name=seed]').fill('2024')
    await press('dialog .primary')
    await ready()
    assert.equal(await loc('.big').textContent(), first)
    await press('#reset')
    await ready()
    await resize(1440, 900)
    if (sport === 'basketball') {
      await press('#match')
      await press('[data-pair="1"]')
      await loc('#scene').selectOption('2')
      await press('#settings')
      await loc('[name=share]').fill('65')
      await press('dialog .primary')
    }
    if (sport === 'football') await click('[data-choice="1"]')
    if (sport === 'baseball') await loc('#scene').selectOption('2')
    if (sport === 'tennis') {
      await press('#match')
      await press('[data-pair="1"]')
      await loc('#scene').selectOption('2')
    }
    await ready()
    await shot(sport)
    console.log(
      sport,
      'passed keyboard, narrow, both starts, inputs, step, finish, replay, seed and reset',
    )
  }
  await choose('basketball')
  assert.match(await loc('h1').textContent(), /New York/)
  await loc('#scene').selectOption('0')
  await page.evaluate(() => {
    let el = document.querySelector('#count')
    el.value = '50000'
    el.dispatchEvent(new Event('change', { bubbles: true }))
    // Pause after the first completed worker chunk, even on a fast browser.
    const observer = new MutationObserver(() => {
      if (!document.querySelector('#counts')) return
      observer.disconnect()
      document.querySelector('#run').click()
    })
    observer.observe(document.querySelector('#distribution'), { childList: true })
  })
  await page.waitForFunction(() => document.querySelector('#run')?.textContent === 'Resume')
  assert.match(await loc('#counts').textContent(), /250 simulations/)
  assert.equal(await loc('#run').textContent(), 'Resume')
  const seedBeforeError = await loc('#seed').textContent()
  // Interrupt a resumed worker before it can emit another chunk.
  await page.evaluate(() => {
    const NativeWorker = window.Worker
    window.Worker = class extends NativeWorker {
      postMessage() {
        window.Worker = NativeWorker
        setTimeout(() => this.dispatchEvent(new ErrorEvent('error', {message:'Test interruption'})), 0)
      }
    }
  })
  await press('#run')
  await page.waitForFunction(() => document.querySelector('#runner')?.textContent.includes('Simulation interrupted.'))
  assert.equal(await loc('#run').textContent(), 'Resume')
  assert.equal(await loc('#seed').textContent(), seedBeforeError)
  assert.match(await loc('#counts').textContent(), /250 simulations/)
  assert.equal(await loc('#announcement').textContent(), 'Simulation interrupted. Resume to retry the remaining runs.')
  assert.equal(await page.evaluate(() => document.activeElement.id), 'run')
  await press('#run')
  await ready()
  const resumed = await loc('.big').textContent()
  await press('#seed')
  await press('dialog .primary')
  await ready()
  assert.equal(await loc('.big').textContent(), resumed)
  await press('#run')
  await press('#reset')
  await ready()
  assert.equal(await loc('.big').textContent(), '39.1%+4.4 pp')
  await resize(640, 900)
  await page.evaluate(() => (document.body.style.zoom = '200%'))
  await layout('200% zoom')
  await page.evaluate(() => (document.body.style.zoom = '1'))
  console.log('50000 trials, pause, resume, replay, edit invalidation and zoom passed')
  console.log('Local requests:', [...requests].join(', '), 'Source links:', ...links)
  if (errors.length) console.error(JSON.stringify(errors, null, 2))
  assert.equal(errors.length, 0)
  console.log('No WCAG A/AA axe findings, browser errors or unexpected traffic.')
} finally {
  await browser.close()
  server.close()
}
