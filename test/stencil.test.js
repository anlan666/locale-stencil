const test = require('node:test')
const assert = require('node:assert/strict')
const S = require('..')
const check = (a, b, options) => S.compare({ k: a }, { k: b }, options)
test('four actionable errors and a review in the demo', () => {
  const r = S.compare(S.example.source, S.example.target)
  assert.deepEqual([r.errors, r.reviews, r.strings], [4, 1, 8])
})
test('positional printf allows reordering', () =>
  assert.equal(check('%s %02d', '%2$d %1$s').errors, 0))
test('implicit printf order matters, %% stays literal', () => {
  assert.equal(check('%s %d %%', '%d %s').errors, 1)
  assert.deepEqual(S.signature('100%% %1$lld %4.1f').tokens, ['printf:1:f', 'printf:1:lld'])
})
test('interpolation escape change is detectable', () => {
  assert.equal(check('{{- user.name}}', '{{ user.name }}').errors, 1)
  assert.equal(check('{{ user.name, number }}', '{{user.name,number}}').errors, 0)
})
test('dollar and braces are distinct', () => {
  assert.equal(check('${user}', '{user}').errors, 1)
  assert.equal(check('{x} {y}', '{y}{x}').errors, 0)
})
test('locale-specific plural categories allowed by default', () => {
  const a = '{n, plural, one {# page} other {# pages}}',
    b = '{n, plural, other {#页}}'
  assert.equal(check(a, b).errors, 0)
  assert.equal(check(a, b, { strict: true }).issues[0].code, 'branch')
})
test('nested selectors and dropped exact choice', () => {
  const a = '{role, select, admin {{n, plural, =0 {none} other {# for {name}}}} other {guest}}'
  const b = a.replace('=0 {none} ', '')
  assert.equal(check(a, b).issues[0].code, 'branch')
  assert.ok(S.signature(a).tokens.includes('brace:name'))
  assert.equal(check(a, a.replace('admin', 'owner')).errors, 1)
})
test('other required, repeated branch diagnosed', () => {
  assert.ok(S.signature('{n, plural, one {a}}').warnings.length)
  assert.ok(S.signature('{n, plural, other {a} other {b}}').warnings.length)
})
test('quoted ICU punctuation', () => {
  assert.deepEqual(S.signature("Here's '{name}' and ''{n}").tokens, ['brace:n'])
  assert.equal(S.signature('Hello {who').warnings.length, 1)
})
test('changed plural offset', () =>
  assert.equal(check('{x,plural,offset:1 other {#}}', '{x,plural,other {#}}').errors, 1))
test('blank, extra, identical, type mismatch', () => {
  const r = S.compare({ a: 'a', b: 1, d: 'ok' }, { a: ' ', b: '1', c: 1, d: 'ok' }, { same: true })
  assert.deepEqual(
    r.issues.map((x) => x.code),
    ['empty', 'type', 'identical', 'extra'],
  )
})
test('missing parent expands into string paths', () => {
  const r = S.compare({ a: { n: 'yes', o: 'no' }, empty: {} }, {})
  assert.deepEqual(
    r.issues.map((x) => x.path),
    ['/a/n', '/a/o', '/empty'],
  )
})
test('missing output cannot replace existing values or patch array entries', () => {
  const result = S.missingKeys(
    { a: { x: 1, y: 2 }, b: ['x'], c: 't' },
    { a: { x: 3 }, b: [], c: null },
  )
  assert.equal(JSON.stringify(result), '{"a":{"y":2}}')
})
test('slash, tilde, dot and empty keys round trip', () => {
  const path = '/a.b/~1~0/'
  const b = S.setText({}, path, 'yes')
  assert.equal(S.lookup(b, path), 'yes')
  assert.equal(b['a.b']['/~'][''], 'yes')
})
test('untrusted keys stay own properties', () => {
  const t = S.setText({}, '/__proto__/msg', 'hi')
  assert.equal(Object.getPrototypeOf(t), Object.prototype)
  assert.equal({}.msg, undefined)
  assert.equal(S.lookup(t, '/__proto__/msg'), 'hi')
  assert.equal(JSON.stringify(S.missingKeys(t, {})), '{"__proto__":{"msg":"hi"}}')
})
test('persistent update makes undo possible', () => {
  const t = { x: ['a'], y: {} },
    b = S.setText(t, '/x/0', 'z')
  assert.equal(t.x[0], 'a')
  assert.equal(b.x[0], 'z')
  assert.equal(t.y, b.y)
  assert.throws(() => S.setText(t, '/x/2', 'z'))
})
test('invalid input types stop the check', () =>
  assert.throws(() => S.compare({}, []), /top-level/))
test('format specifier mismatch', () => assert.equal(check('{n, number}', '{n, date}').errors, 1))
