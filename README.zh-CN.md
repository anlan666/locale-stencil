# Locale Stencil · 找出翻译文件里的错误

[在线体验](https://anlan666.github.io/locale-stencil/?lang=zh) · [English](README.md) · [示例](examples)

页面右上角可切换中英文。文中的英文按钮名对应英文界面。

源文是 `Hello {{user.name}}`，译文写成了 `你好 {{name}}`。句子看起来通顺，界面却可能显示不出用户名。打开示例，在 `/profile/welcome` 把译文修正为 `你好 {{user.name}}`，点 **Apply edit**，错误数会从 4 降为 3。可撤销并另存译文。切换条目前请先应用编辑。

解压源码后可直接打开 `docs/index.html`。选择两份 JSON 文件，或者展开编辑区同时粘贴。单个文件上限 8 MiB。命令行使用 Node.js 20+。

```sh
node cli.js examples/en.json examples/zh.json
node cli.js examples/en.json examples/zh.json --format missing > gaps.json
node --test
```

示例包含故意设置的错误，返回码 1。正常为 0，输入无效为 2。可通过 `--fail-review` 拦截待核对项，`--same-text` 检查相同文本。补缺文件使用源语言文本，跳过已存在数组内部的缺失项以及类型冲突，请勿直接覆盖目标语言文件。

支持嵌套键、空译文、常见花括号、i18next、printf 和部分 ICU 语法。中文与英文复数分类不同，默认允许分类差异，保留 other、显式数字和命名选择项。需要全部分类时传 `--strict-branches`。检查器比较整条消息的参数集合，不能保证每个分支中的位置和出现次数完全一致。

<!-- portable -->

## 打包为单个网页

在仓库根目录用 Node.js 20 或更新版本运行下面的命令。生成的 `locale-stencil.html` 自带脚本、样式、图标和 MIT 许可证。可以复制到另一台机器离线使用，外部文档链接仍需要联网。

```sh
node scripts/standalone.js > locale-stencil.html
node --test
```

<!-- related -->

## 相关工具

[用 Rowpair 按键核对两份 CSV 翻译表](https://github.com/anlan666/rowpair) · [浏览全部十款工具](https://anlan666.github.io/anlan3422/?lang=zh)
