function say(english, translated) {
  return LocaleUI.text(english, translated)
}

const LocaleUI = (() => {
  // Capture the original interface before app.js reads files or builds tables.
  // Never search through transcripts, file names, imported rows or editor text.
  const labels = {
    'Local processing · No uploads': '本机处理 · 文件不上传',
    Documentation: '使用说明',
    'Report an issue': '反馈问题',
    Example: '示例',
    'Filter findings': '筛选问题',
    'Key, code or argument': '键名、错误码或变量',
    'Source JSON': '原文 JSON',
    'Target JSON': '译文 JSON',
    'Find what got lost in translation.': '译文里漏掉了什么？',
    'Compare JSON locales, fix one message at a time and save a corrected copy. Key paths use JSON Pointer.':
      '对比两份 JSON 语言文件，逐条修复并另存译文。键路径使用 JSON Pointer。',
    Source: '原文',
    'en.json · example': 'en.json · 示例',
    'Load source': '加载原文',
    Translation: '译文',
    'zh.json · example': 'zh.json · 示例',
    'Load target': '加载译文',
    'Paste or inspect JSON': '粘贴或查看 JSON',
    'Apply both': '同时应用',
    'Flag identical text': '标记完全相同的文本',
    'Require all source plural branches': '要求保留原文的全部复数分支',
    'Named plural categories can differ between languages.': '不同语言的复数类别可能不同。',
    Findings: '检查结果',
    'Load more': '加载更多',
    'Apply edit': '应用修改',
    'Undo edit': '撤销修改',
    'Only missing or existing text values can be edited here. Use the JSON panel for structural changes.':
      '这里只能编辑缺失的文本或已有字符串。修改结构请使用 JSON 面板。',
    'Downloads may contain the original locale text. Review before sharing.':
      '下载文件可能包含原始文本，分享前请检查。',
    Report: '检查报告',
    'Missing keys': '缺失的键',
    'Save translation': '保存译文',
    'Locale Stencil · MIT · No telemetry': 'Locale Stencil · MIT · 无遥测',
    'Choose both locale files or use the JSON panel.': '请选齐两份语言文件或使用 JSON 面板。',
    Errors: '错误',
    Review: '需复核',
    'Missing paths': '缺失路径',
    'Comparable strings': '对照字符串',
    'No findings in view': '当前没有问题',
    'Check your filter or save the translation.': '检查筛选条件或保存译文。',
    'No findings match.': '没有符合条件的问题。',
    'Use a JSON object for each locale': '每份语言文件都需要是 JSON 对象。',
    'Waiting for file': '等待选择文件',
    'Source · editor': '原文 · 编辑器',
    'Target · editor': '译文 · 编辑器',
    'Select Apply both to check the edited JSON.': '点击“同时应用”检查编辑后的 JSON。',
    missing: '缺少',
    extra: '多余',
    empty: '空译文',
    type: '类型',
    identical: '原样',
    syntax: '语法',
    arguments: '变量',
    branch: '分支',
    'Key is absent': '缺少此键',
    'Empty object is absent': '缺少空对象',
    'Only in translation': '仅译文中存在',
    'Translation is blank': '译文为空',
    'Same text as source': '与原文相同',
  }
  const toggle = document.getElementById('language')
  const url = new URL(location.href)
  const preference = url.searchParams.get('lang')
  let chinese =
    preference === 'zh' || (!preference && navigator.language?.toLowerCase().startsWith('zh'))
  const text = (en, zh) => (chinese ? (zh ?? (Object.hasOwn(labels, en) ? labels[en] : en)) : en)
  const slots = []
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  for (let node = walk.nextNode(); node; node = walk.nextNode()) {
    if (node.parentElement.closest('script,textarea,style,code,pre,noscript,svg')) continue
    const original = node.data
    const key = original.trim().replace(/\s+/g, ' ')
    if (!Object.hasOwn(labels, key)) continue
    // Preserve whitespace around inline code, labels and buttons.
    const zh =
      original.slice(0, original.indexOf(original.trim())) +
      labels[key] +
      original.slice(original.trimEnd().length)
    const target = node
    slots.push(() => {
      if (target.isConnected) target.data = chinese ? zh : original
    })
  }
  for (const el of document.querySelectorAll('[placeholder],[aria-label]')) {
    for (const attr of ['placeholder', 'aria-label']) {
      const original = el.getAttribute(attr)
      if (original && Object.hasOwn(labels, original))
        slots.push(() => el.setAttribute(attr, text(original)))
    }
  }
  function apply() {
    document.documentElement.lang = chinese ? 'zh-CN' : 'en'
    toggle.textContent = chinese ? 'English' : '中文'
    toggle.lang = chinese ? 'en' : 'zh-CN'
    for (const change of slots) change()
  }
  let refresh = () => {}
  toggle.onclick = () => {
    chinese = !chinese
    if (location.protocol === 'http:' || location.protocol === 'https:') {
      url.searchParams.set('lang', chinese ? 'zh' : 'en')
      try {
        history.replaceState(null, '', url)
      } catch {}
    }
    apply()
    refresh()
  }
  apply()
  return {
    text,
    onChange(handler) {
      refresh = handler
    },
  }
})()
