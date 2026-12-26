'use strict'
const Stencil = (() => {
  const kind = (x) => (x === null ? 'null' : Array.isArray(x) ? 'array' : typeof x)
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k)
  const pointer = (k) => '/' + String(k).replace(/~/g, '~0').replace(/\//g, '~1')
  const variable = /^(?:[\p{L}_$][\p{L}\p{N}_.\-$]*|\d+)$/u
  const brace = /\{\{\s*(-\s*)?([\p{L}_$][\p{L}\p{N}_.\-$]*)\s*(?:,\s*([^{}]+?))?\s*\}\}/uy
  const dollar = /\$\{([\p{L}_$][\p{L}\p{N}_.\-$]*)\}/uy
  const printf = /%(?:(\d+)\$)?[-+0#]*\d*(?:\.\d+)?(hh|ll|[hlzjtL])?([diuoxXfFeEgGcs])/y
  // A small recognizer for interpolation contracts, not a message renderer.
  function signature(text) {
    let pos = 0,
      implicit = 0
    const tokens = new Set(),
      branches = new Set(),
      warnings = []
    function skip() {
      while (pos < text.length && /\s/.test(text[pos])) pos++
    }
    function quoted() {
      if (text[pos + 1] === "'") {
        pos += 2
        return true
      }
      if (!['{', '}', '#'].includes(text[pos + 1])) return false
      pos++
      while (pos < text.length) {
        if (text[pos++] !== "'") continue
        if (text[pos] === "'") {
          pos++
          continue
        }
        return true
      }
      throw Error('Unclosed apostrophe quote')
    }
    function until(stops) {
      const first = pos
      while (pos < text.length && !stops.includes(text[pos])) pos++
      return text.slice(first, pos).trim()
    }
    function argument(depth) {
      pos++
      const key = until(',{}')
      if (!variable.test(key)) throw Error('Invalid argument name')
      if (text[pos] === '}') {
        tokens.add('brace:' + key)
        pos++
        return
      }
      if (text[pos++] !== ',') throw Error('Expected argument separator')
      const type = until(',{}')
      if (!type) throw Error('Missing argument type')
      tokens.add(type + ':' + key)
      if (!['select', 'plural', 'selectordinal'].includes(type)) {
        if (text[pos] === ',') until('{}')
        if (text[pos++] !== '}') throw Error('Unsupported argument format')
        return
      }
      if (text[pos++] !== ',') throw Error('Missing selector options')
      skip()
      const offset = /^offset\s*:\s*(\d+)\s*/.exec(text.slice(pos))
      if (offset) {
        tokens.add('offset:' + key + ':' + offset[1])
        pos += offset[0].length
      }
      const seen = new Set()
      while (pos < text.length && text[pos] !== '}') {
        const label = until('{}')
        if (!label || text[pos] !== '{' || seen.has(label))
          throw Error('Missing or duplicate selector branch')
        seen.add(label)
        branches.add(type + ':' + key + ':' + label)
        pos++
        message(depth + 1)
        skip()
      }
      if (text[pos++] !== '}') throw Error('Unclosed selector')
      if (!seen.has('other')) warnings.push(key + ' needs an other branch')
    }
    function message(depth) {
      if (depth > 32) throw Error('Message nesting exceeds 32 levels')
      while (pos < text.length) {
        const c = text[pos]
        if (c === "'" && quoted()) continue
        if (c === '}') {
          if (!depth) throw Error('Unexpected closing brace')
          pos++
          return
        }
        if (c === '$') {
          dollar.lastIndex = pos
          const m = dollar.exec(text)
          if (m) {
            tokens.add('dollar:' + m[1])
            pos = dollar.lastIndex
            continue
          }
        }
        if (c === '{' && text[pos + 1] === '{') {
          brace.lastIndex = pos
          const m = brace.exec(text)
          if (m) {
            tokens.add((m[1] ? 'raw:' : 'double:') + m[2] + (m[3] ? ',' + m[3].trim() : ''))
            pos = brace.lastIndex
            continue
          }
        }
        if (c === '{') {
          argument(depth)
          continue
        }
        if (c === '%') {
          if (text[pos + 1] === '%') {
            pos += 2
            continue
          }
          printf.lastIndex = pos
          const m = printf.exec(text)
          if (m) {
            const i = m[1] ? Number(m[1]) : ++implicit
            tokens.add('printf:' + i + ':' + (m[2] || '') + m[3])
            pos = printf.lastIndex
            continue
          }
        }
        pos++
      }
      if (depth) throw Error('Unclosed selector branch')
    }
    try {
      message(0)
    } catch (e) {
      warnings.push(e.message)
    }
    return { tokens: [...tokens].sort(), branches: [...branches].sort(), warnings }
  }
  function compare(source, target, { same = false, strict = false } = {}) {
    if (kind(source) !== 'object' || kind(target) !== 'object')
      throw Error('Each locale must be a top-level JSON object.')
    const issues = []
    let strings = 0,
      translated = 0
    function add(path, code, detail, level = 'error') {
      issues.push({ path, code, detail, level })
    }
    function walk(a, b, path, depth, missing = false) {
      if (depth > 80) throw Error('Locale nesting exceeds 80 levels')
      const type = kind(a)
      if (type === 'string') strings++
      if (missing && type !== 'object') {
        add(path, 'missing', 'Key is absent')
        return
      }
      if (!missing && type !== kind(b)) {
        add(path, 'type', type + ' → ' + kind(b))
        return
      }
      if (type === 'object' || type === 'array') {
        if (missing && !Object.keys(a).length) {
          add(path, 'missing', 'Empty object is absent')
          return
        }
        const right = missing ? Object.create(null) : b
        for (const k of Object.keys(a))
          walk(a[k], right[k], path + pointer(k), depth + 1, !own(right, k))
        for (const k of Object.keys(right))
          if (!own(a, k)) add(path + pointer(k), 'extra', 'Only in translation', 'review')
        return
      }
      if (type !== 'string') return
      if (a.trim() && !b.trim()) {
        add(path, 'empty', 'Translation is blank')
        return
      }
      translated++
      if (same && a === b && a.trim()) add(path, 'identical', 'Same text as source', 'review')
      const x = signature(a),
        y = signature(b)
      for (const [side, s] of [
        ['source', x],
        ['translation', y],
      ])
        for (const msg of s.warnings) add(path, 'syntax', side + ': ' + msg)
      if (x.warnings.length || y.warnings.length) return
      const lost = x.tokens.filter((t) => !y.tokens.includes(t))
      const gained = y.tokens.filter((t) => !x.tokens.includes(t))
      if (lost.length || gained.length)
        add(
          path,
          'arguments',
          [
            lost.length ? 'lost ' + lost.join(', ') : '',
            gained.length ? 'added ' + gained.join(', ') : '',
          ]
            .filter(Boolean)
            .join(' · '),
        )
      for (const branch of x.branches) {
        if (y.branches.includes(branch)) continue
        if (strict || branch.startsWith('select:') || branch.includes(':='))
          add(path, 'branch', 'Missing ' + branch)
      }
    }
    walk(source, target, '', 0)
    const errors = issues.filter((x) => x.level === 'error').length
    return { issues, errors, reviews: issues.length - errors, strings, translated }
  }
  // Return only absent keys. Never patch across a type collision or inside an array.
  function missingKeys(a, b) {
    const result = Object.create(null)
    for (const k of Object.keys(a)) {
      if (!own(b, k)) result[k] = a[k]
      else if (kind(a[k]) === 'object' && kind(b[k]) === 'object') {
        const sub = missingKeys(a[k], b[k])
        if (Object.keys(sub).length) result[k] = sub
      }
    }
    return result
  }
  function lookup(obj, path) {
    for (const key of path
      .slice(1)
      .split('/')
      .map((k) => k.replace(/~1/g, '/').replace(/~0/g, '~'))) {
      if (obj == null || !own(obj, key)) return undefined
      obj = obj[key]
    }
    return obj
  }
  const example = {
    source: {
      profile: { welcome: 'Hello {{user.name}}', invite: 'Invite {email}', save: 'Save' },
      inbox: {
        count: '{n, plural, one {# message} other {# messages}}',
        progress: '%1$d of %2$d',
        unread: 'Unread',
      },
      actions: { confirm: 'Continue', back: 'Back' },
    },
    target: {
      profile: { welcome: '你好 {{name}}', invite: '邀请 {email}', save: '保存' },
      inbox: { count: '{n, plural, other {# 条消息}}', progress: '进度 %1$d', unread: '' },
      actions: { confirm: '继续', cancel: '取消' },
    },
  }
  function setText(target, path, value) {
    if (typeof value !== 'string' || !path.startsWith('/'))
      throw Error('Expected text and a JSON Pointer')
    const parts = path
      .slice(1)
      .split('/')
      .map((k) => k.replace(/~1/g, '/').replace(/~0/g, '~'))
    function replace(obj, i) {
      const key = parts[i]
      if (!['array', 'object'].includes(kind(obj)))
        throw Error('Cannot change this structure in the message editor')
      if (Array.isArray(obj) && (!/^(0|[1-9]\d*)$/.test(key) || Number(key) > obj.length))
        throw Error('Fill preceding array entries in the JSON editor first')
      const out = Array.isArray(obj) ? [...obj] : { ...obj }
      const prev = own(obj, key) ? obj[key] : undefined
      if (i === parts.length - 1 && prev !== undefined && typeof prev !== 'string')
        throw Error('Existing value is not text')
      const next = i === parts.length - 1 ? value : replace(prev === undefined ? {} : prev, i + 1)
      Object.defineProperty(out, key, {
        value: next,
        writable: true,
        configurable: true,
        enumerable: true,
      })
      return out
    }
    return replace(target, 0)
  }

  return { setText, signature, compare, missingKeys, lookup, example }
})()
if (typeof module !== 'undefined') module.exports = Stencil
