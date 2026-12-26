'use strict'
const $ = (selector, root = document) => root.querySelector(selector)
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector))
const esc = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  )
const metric = (title, value) => `<div><small>${esc(say(title))}</small><b>${esc(value)}</b></div>`
function notice(message = '', bad = false) {
  const banner = $('#notice')
  banner.textContent = say(message)
  banner.classList.toggle('bad', bad)
}
function save(name, data, mime = 'application/json') {
  const href = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type: mime }))
  const a = document.createElement('a')
  a.href = href
  a.download = name
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(href), 60000)
}
function pick(id, accept, handler, multiple = false) {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = accept
  input.multiple = multiple
  input.hidden = true
  document.body.append(input)
  $(id).onclick = () => input.click()
  input.onchange = async () => {
    const files = Array.from(input.files)
    input.value = ''
    if (!files.length) return
    try {
      await handler(multiple ? files : files[0])
    } catch (error) {
      notice(error.message, true)
    }
  }
}
function drop(zone, handler, multiple = false) {
  const target = $(zone)
  target.addEventListener('dragover', (e) => {
    e.preventDefault()
    target.classList.add('drag')
  })
  target.addEventListener('dragleave', () => target.classList.remove('drag'))
  target.addEventListener('drop', async (e) => {
    e.preventDefault()
    target.classList.remove('drag')
    const files = Array.from(e.dataTransfer.files)
    if (!files.length) return
    try {
      await handler(multiple ? files : files[0])
    } catch (error) {
      notice(error.message, true)
    }
  })
}
async function readText(file, maxMiB = 32) {
  if (file.size > maxMiB * 1048576) throw Error(`Choose a file under ${maxMiB} MiB.`)
  return new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer())
}

const L = Stencil
let a,
  b,
  r,
  current,
  historyEdits = [],
  limit = 90,
  demo = true
function update() {
  current = null
  $('#work').hidden = true
  if (!a || !b) {
    notice('Choose both locale files or use the JSON panel.')
    return
  }
  try {
    r = L.compare(a, b, { same: $('#same').checked, strict: $('#strict').checked })
    summaryLabels()
    $('#work').hidden = false
    notice()
    render()
  } catch (e) {
    notice(e.message, true)
  }
}

function describe(issue) {
  const { code, detail } = issue
  if (code === 'arguments')
    return say(detail, detail.replace(/^lost /, '缺少 ').replace(/(^| · )added /, '$1新增 '))
  if (code === 'branch') return say(detail, detail.replace(/^Missing /, '缺少 '))
  return say(detail)
}
function show(item) {
  current = item
  const path = item?.path
  const original = path ? L.lookup(a, path) : undefined,
    translated = path ? L.lookup(b, path) : undefined
  const editable =
    typeof original === 'string' && (typeof translated === 'string' || translated === undefined)
  $('#path').textContent = path || say('No findings in view')
  $('#reason').textContent = item
    ? describe(item)
    : say('Check your filter or save the translation.')
  $('#original').textContent =
    typeof original === 'string' ? original : (JSON.stringify(original, null, 2) ?? '—')
  $('#translation').value =
    typeof translated === 'string' ? translated : (JSON.stringify(translated, null, 2) ?? '')
  $('#translation').disabled = $('#fix').disabled = !editable
  $('#undo').disabled = !historyEdits.length
}
function render(selected = 0) {
  const q = $('#find').value.trim().toLowerCase()
  const list = r.issues.filter((x) =>
    [x.path, x.code, x.detail].join(' ').toLowerCase().includes(q),
  )
  $('#more').hidden = list.length <= limit
  $('#issues').innerHTML =
    list
      .slice(0, limit)
      .map(
        (x, i) =>
          `<button aria-pressed="${i === selected}" data-index="${i}"><span class="pill ${x.level}">${say(x.code)}</span><code>${esc(x.path)}</code><small>${esc(describe(x))}</small></button>`,
      )
      .join('') || say('No findings match.')
  $('#issues').onclick = (e) => {
    const btn = e.target.closest('button')
    if (!btn) return
    $$('#issues button').forEach((x) => x.setAttribute('aria-pressed', String(x === btn)))
    show(list[Number(btn.dataset.index)])
  }
  show(list[selected])
}
function loadText(value) {
  const obj = JSON.parse(value)
  if (!obj || typeof obj !== 'object' || Array.isArray(obj))
    throw Error('Use a JSON object for each locale')
  return obj
}
function sync() {
  $('#ta').value = a ? JSON.stringify(a, null, 2) : ''
  $('#tb').value = b ? JSON.stringify(b, null, 2) : ''
  $('#find').value = ''
  limit = 90
  update()
}
$('#fix').onclick = () => {
  if (!current) return
  try {
    const next = L.setText(b, current.path, $('#translation').value)
    historyEdits.push(b)
    if (historyEdits.length > 30) historyEdits.shift()
    b = next
    sync()
  } catch (e) {
    notice(e.message, true)
  }
}
$('#undo').onclick = () => {
  if (historyEdits.length) {
    b = historyEdits.pop()
    sync()
  }
}
for (const [id, button, zone] of [
  ['a', '#openA', '#a'],
  ['b', '#openB', '#b'],
]) {
  const load = async (file) => {
    const obj = loadText(await readText(file, 8))
    if (demo) {
      a = b = null
      $('#an').textContent = $('#bn').textContent = say('Waiting for file')
    }
    demo = false
    historyEdits = []
    if (id === 'a') a = obj
    else b = obj
    $('#' + id + 'n').textContent = file.name
    sync()
  }
  pick(button, '.json', load)
  drop(zone, load)
}
$('#check').onclick = () => {
  try {
    const source = loadText($('#ta').value),
      target = loadText($('#tb').value)
    a = source
    b = target
    demo = false
    historyEdits = []
    $('#an').textContent = say('Source · editor')
    $('#bn').textContent = say('Target · editor')
    $('#raw').open = false
    sync()
  } catch (e) {
    notice(e.message, true)
  }
}
$('#ta').oninput = $('#tb').oninput = () => {
  $('#work').hidden = true
  notice('Select Apply both to check the edited JSON.')
}
$('#find').oninput = () => {
  limit = 90
  render()
}
$('#more').onclick = () => {
  limit += 100
  render()
}
$('#same').onchange = $('#strict').onchange = update
$('#report').onclick = () => save('locale-review.json', JSON.stringify(r, null, 2))
$('#patch').onclick = () => save('missing.json', JSON.stringify(L.missingKeys(a, b), null, 2))
$('#export').onclick = () => save('translation.json', JSON.stringify(b, null, 2) + '\n')
$('#sample').onclick = () => {
  a = L.example.source
  b = L.example.target
  demo = true
  historyEdits = []
  $('#an').textContent = say('en.json · example')
  $('#bn').textContent = say('zh.json · example')
  $('#strict').checked = $('#same').checked = false
  sync()
}
$('#sample').click()

function summaryLabels() {
  $('#metrics').innerHTML = [
    ['Errors', r.errors],
    ['Review', r.reviews],
    ['Missing paths', r.issues.filter((x) => x.code === 'missing').length],
    ['Comparable strings', r.strings],
  ]
    .map((x) => metric(...x))
    .join('')
}

LocaleUI.onChange(() => {
  if (demo) {
    $('#an').textContent = say('en.json · example')
    $('#bn').textContent = say('zh.json · example')
  }
  if (!r || $('#work').hidden) return
  const draft = $('#translation').value
  const selected = Number($('#issues button[aria-pressed="true"]')?.dataset.index || 0)
  summaryLabels()
  render(selected)
  $('#translation').value = draft
})
