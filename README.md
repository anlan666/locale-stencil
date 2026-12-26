# Locale Stencil

**The translation looks right. Will it still render the user's name?** Compare two JSON catalogs, repair individual messages in a browser and run the same checks in CI.

[Open the bilingual example](https://anlan666.github.io/locale-stencil/) · [中文说明](README.zh-CN.md) · [Example catalogs](examples) · [MIT](LICENSE)

| English source | Chinese translation | Result |
|---|---|---|
| `Hello {{user.name}}` | `你好 {{name}}` | 🔴 Changed argument |
| `%1$d of %2$d` | `进度 %1$d` | 🔴 Second value lost |
| `{n, plural, one {# message} other {# messages}}` | `{n, plural, other {# 条消息}}` | 🟢 Locale-specific plural allowed |
| `Invite {email}` | `邀请 {email}` | 🟢 Argument preserved |

## Fix one mistake

Open the demo. Select `/profile/welcome`, replace the target with `你好 {{user.name}}` and choose **Apply edit**. The error count drops from four to three. Undo the edit or save a new translation. Originals stay untouched.

For an offline run, extract the [ZIP](https://github.com/anlan666/locale-stencil/archive/refs/heads/main.zip) and open `docs/index.html`. Drop a source and translation on the two cards, or paste both in the JSON panel. Opened files are limited to 8 MiB each. Only **Apply edit** commits a field to the local working copy. Switching findings discards unsaved typing.

## Run in CI

Node.js 20+, zero dependency installation. The examples intentionally fail the check.

```sh
node cli.js examples/en.json examples/zh.json
node cli.js examples/en.json examples/zh.json --format json > findings.json
node cli.js examples/en.json examples/zh.json --format missing > gaps.json
node --test
```

Exit 0 for no errors, 1 for errors and 2 for invalid input. Add `--fail-review` to also fail on extra keys and requested reviews. Use `--same-text` for untranslated candidates or `--strict-branches` to require all source selector labels. The missing-only output contains **source text** for absent keys, including whole missing groups. It skips edits inside existing arrays and type conflicts. It is a review aid, not a translated replacement.

## Rules and limits

- Walk nested objects and arrays, using escaped JSON Pointer paths so that dots in a key remain literal. Check missing, extra, blank and changed-type entries. Non-string scalar values are checked for type only.
- Recognize `{name}`, `${name}`, common [i18next interpolation](https://www.i18next.com/translation-function/interpolation) including unescaped values, and common numeric and string printf forms. Positional printf arguments may reorder. Dynamic widths and mixed implicit/explicit indexing are outside scope.
- Recognize a subset of [ICU MessageFormat](https://unicode-org.github.io/icu/userguide/format_parse/messages/). Compare argument sets across the full message. Require `other`, explicit number choices and named select labels. Plural categories can differ across languages by default. Repeated identical named tokens collapse to a set. A token moved between two branches can go unnoticed.
- Literal braces, custom delimiters and framework-specific syntax may require manual review. The checker never evaluates interpolation expressions or renders HTML.

Please include a small invented source and target, plus the expected finding, when reporting a missed pattern.

<!-- portable -->

## Carry a single HTML file

Open the demo in [English](https://anlan666.github.io/locale-stencil/?lang=en) or [简体中文](https://anlan666.github.io/locale-stencil/?lang=zh). Switch languages from the header. With Node.js 20+ you can also turn a reviewed checkout into one self-contained file. Keep it on a USB drive or use it on a machine without internet access.

```sh
node scripts/standalone.js > locale-stencil.html
node --test
```

Open `locale-stencil.html` in a modern desktop browser. Each script, the stylesheet, the icon and the MIT license are included. The builder reads the checked-in files only. It has no access to a browser session. Documentation links still need a network connection.

<!-- related -->

## Related tools

Use [Rowpair](https://github.com/anlan666/rowpair) to match the contents of two CSV translation exports. [Browse all ten demos](https://anlan666.github.io/anlan3422/).
