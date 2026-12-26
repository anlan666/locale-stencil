#!/usr/bin/env node
'use strict'
const fs = require('node:fs')
const { parseArgs } = require('node:util')
const { compare, missingKeys } = require('./docs/core')
try {
  const { values: o, positionals: paths } = parseArgs({
    allowPositionals: true,
    options: {
      help: { type: 'boolean' },
      'strict-branches': { type: 'boolean' },
      'same-text': { type: 'boolean' },
      'fail-review': { type: 'boolean' },
      format: { type: 'string', default: 'text' },
    },
  })
  const help =
    'node cli.js source.json target.json [--format text|json|missing] [--same-text] [--strict-branches] [--fail-review]'
  if (o.help) console.log(help)
  else {
    if (paths.length !== 2 || !['text', 'json', 'missing'].includes(o.format)) throw Error(help)
    const [a, b] = paths.map((f) => JSON.parse(fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, '')))
    const r = compare(a, b, { same: o['same-text'], strict: o['strict-branches'] })
    if (o.format === 'json') console.log(JSON.stringify(r, null, 2))
    else if (o.format === 'missing') console.log(JSON.stringify(missingKeys(a, b), null, 2))
    else {
      console.log(
        `${r.errors} errors · ${r.reviews} review · ${r.translated} nonblank equivalents out of ${r.strings} compared source strings`,
      )
      for (const x of r.issues)
        console.log(x.level, JSON.stringify(x.path), x.code, JSON.stringify(x.detail))
    }
    if (r.errors || (o['fail-review'] && r.reviews)) process.exitCode = 1
  }
} catch (e) {
  console.error(e.message)
  process.exitCode = 2
}
