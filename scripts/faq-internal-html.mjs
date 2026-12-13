const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '\r': '&#13;' }
const escape = value => String(value ?? '').replace(/[&<>"'\r]/g, char => entities[char])

const targetLabels = {
  v1: 'v1',
  v2: 'v2（開発中）',
  trial: '購入前・無料お試し版',
  full: '製品版',
  update: '旧版移行・認証',
  upcoming: '今後の予定（Public Test中）'
}

function renderCard(item, record, publicFaqUrl) {
  for (const key of ['replyShort', 'csNote']) {
    if (record[key] != null && typeof record[key] !== 'string') {
      throw new Error('文字列が必要です: ' + item.id + '.' + key)
    }
  }
  const reply = record.replyShort ?? ''
  const memo = record.csNote ?? ''
  const url = new URL(publicFaqUrl)
  url.hash = item.id
  const search = [item.id, item.category, item.targetVersion, item.question, item.answer, item.warning,
    ...item.keywords, reply, memo].join(' ')

  return [
    '<article id="' + escape(item.id) + '" data-category="' + escape(item.category) +
      '" data-targets="' + escape(item.appliesTo.join(' ')) + '" data-search="' + escape(search) +
      '" data-reply="' + escape(reply) + '" data-url="' + escape(url.href) + '">',
    '  <p class="meta">' + escape([item.id, item.category, item.targetVersion].join(' ／ ')) + '</p>',
    '  <h2>' + escape(item.question) + '</h2>',
    '  <p class="text">' + escape(item.answer) + '</p>',
    item.warning ? '  <aside><strong>注意</strong><p class="text">' + escape(item.warning) + '</p></aside>' : '',
    item.referenceUrl ? '  <p><a href="' + escape(item.referenceUrl) + '">' + escape(item.referenceLabel || '関連情報') + '</a></p>' : '',
    memo.trim() ? '  <aside class="memo"><strong>CS確認メモ</strong><p class="text">' + escape(memo) + '</p></aside>' : '',
    '  <div class="actions">',
    '    <button type="button" data-copy="reply"' + (reply.trim() ? '' : ' disabled') + '>返信用の短文をコピー</button>',
    '    <button type="button" data-copy="url"' + (reply.trim() ? '' : ' disabled') + '>短文＋FAQ URLをコピー</button>',
    '  </div>',
    '  <p class="copy-status" role="status"></p>',
    '  <label class="copy-fallback" hidden>コピー用テキスト<textarea readonly rows="4"></textarea></label>',
    '</article>'
  ].filter(Boolean).join('\n')
}

export function renderInternalFaq({ meta, items }, records) {
  const categories = [...new Set(items.map(item => item.category))]
  const targets = [...new Set(items.flatMap(item => item.appliesTo))]
  const cards = items.map((item, index) => renderCard(item, records[index], meta.publicFaqUrl))
  const option = (value, label = value) => '<option value="' + escape(value) + '">' + escape(label) + '</option>'

  return `<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(meta.product)} FAQ｜運営・CS返信用</title>
<style>
:root {
  color-scheme: light;
  --bg: #f4f4f4; --panel: #fff; --text: #161616; --muted: #444; --border: #757575;
}
@media (prefers-color-scheme: dark) {
  :root:not([data-theme]) {
    color-scheme: dark;
    --bg: #121212; --panel: #1f1f1f; --text: #f5f5f5; --muted: #ccc; --border: #999;
  }
}
:root[data-theme="dark"] {
  color-scheme: dark;
  --bg: #121212; --panel: #1f1f1f; --text: #f5f5f5; --muted: #ccc; --border: #999;
}
* { box-sizing: border-box; }
body { margin: 0; background: var(--bg); color: var(--text); font: 1rem/1.65 system-ui, sans-serif; }
main { width: min(calc(100% - 2rem), 64rem); margin: 2rem auto 4rem; }
header, article { overflow-wrap: anywhere; }
h1 { margin: 0 0 .5rem; font-size: clamp(1.5rem, 4vw, 2.25rem); }
h2 { margin: .25rem 0 .75rem; font-size: 1.15rem; }
p { margin: 0 0 .75rem; }
a { color: inherit; text-underline-offset: .2em; }
.toolbar, .filters, .actions { display: flex; flex-wrap: wrap; gap: .75rem; }
.toolbar { justify-content: space-between; align-items: start; }
.filters { margin: 1.25rem 0 .75rem; }
.filters label { flex: 1 1 11rem; min-width: 0; }
.filters .search { flex-grow: 2; }
label { display: block; font-weight: 650; }
input, select, button, textarea {
  min-height: 44px; border: 1px solid var(--border); border-radius: .35rem;
  padding: .4rem .65rem; font: inherit; background: var(--panel); color: var(--text);
}
input, select, textarea { display: block; width: 100%; }
button { cursor: pointer; font-weight: 650; }
button[data-copy="reply"] { background: var(--text); color: var(--panel); }
button:hover { text-decoration: underline; }
:focus-visible { outline: 2px solid var(--text); outline-offset: 2px; }
article { margin: 0 0 .75rem; padding: 1rem; background: var(--panel); border: 1px solid var(--border); border-radius: .5rem; }
.meta, #count { color: var(--muted); }
.meta { margin: 0; font-size: .9rem; }
.text { white-space: pre-wrap; }
aside { border-inline-start: 4px solid var(--border); padding: .5rem .75rem; margin: .75rem 0; background: var(--bg); }
aside p { margin: .25rem 0 0; }
.memo { border-inline-start-color: var(--text); }
.actions { margin-top: 1rem; }
.copy-status { margin: .5rem 0 0; }
.copy-status:empty { margin: 0; }
.copy-fallback { margin-top: .5rem; }
[hidden] { display: none !important; }
</style>
</head>
<body>
<main>
  <header>
    <div class="toolbar">
      <h1>${escape(meta.product)} FAQ</h1>
      <label for="theme">テーマ
        <select id="theme">
          <option value="">端末設定</option><option value="light">明るい</option><option value="dark">暗い</option>
        </select>
      </label>
    </div>
    <p>運営・CS返信用／ローカル専用</p>
    <p><strong>自動生成・手編集禁止（正本: FAQ台帳.json）</strong></p>
    <p>${escape(meta.currentVersion)} ／ 更新日 ${escape(meta.updatedAt)} ／ <a href="${escape(meta.publicFaqUrl)}">公開FAQ</a></p>
  </header>
  <div class="filters" role="search" aria-label="FAQの絞り込み">
    <label class="search">FAQを検索<input id="query" type="search" placeholder="質問・機能名・FAQ番号"></label>
    <label>カテゴリ<select id="category">${option('', 'すべて')}${categories.map(value => option(value)).join('')}</select></label>
    <label>区分<select id="target">${option('', 'すべて')}${targets.map(value => option(value, targetLabels[value])).join('')}</select></label>
  </div>
  <p id="count" role="status">${items.length} 件の質問</p>
  <p id="empty" hidden>条件に一致する質問がありません。</p>
  <div id="cards">
${cards.join('\n')}
  </div>
</main>
<script>
const $ = id => document.getElementById(id)
const theme = $('theme')
const themeKey = 'horicraft-internal-faq-theme'
function applyTheme() {
  if (theme.value) document.documentElement.dataset.theme = theme.value
  else delete document.documentElement.dataset.theme
}
try { theme.value = localStorage.getItem(themeKey) ?? '' } catch {}
applyTheme()
theme.addEventListener('change', () => {
  applyTheme()
  try { localStorage.setItem(themeKey, theme.value) } catch {}
})

const normalize = value => value.normalize('NFKC').toLowerCase()
const cards = [...$('cards').querySelectorAll('article')].map(card => ({
  card,
  text: normalize(card.dataset.search),
  targets: card.dataset.targets.split(' ')
}))
function filter() {
  const terms = normalize($('query').value).trim().split(/\\s+/u).filter(Boolean)
  const category = $('category').value
  const target = $('target').value
  let count = 0
  for (const { card, text, targets } of cards) {
    card.hidden = !((!category || card.dataset.category === category) &&
      (!target || targets.includes(target)) && terms.every(term => text.includes(term)))
    if (!card.hidden) count++
  }
  $('count').textContent = count + ' 件の質問'
  $('empty').hidden = count > 0
}
$('query').addEventListener('input', filter)
$('category').addEventListener('change', filter)
$('target').addEventListener('change', filter)
filter()

$('cards').addEventListener('click', async event => {
  const button = event.target.closest('button[data-copy]')
  if (!button) return

  const card = button.closest('article')
  const status = card.querySelector('.copy-status')
  const fallback = card.querySelector('.copy-fallback')
  const field = fallback.querySelector('textarea')
  const value = card.dataset.reply + (button.dataset.copy === 'url' ? '\\n詳細: ' + card.dataset.url : '')
  fallback.hidden = true

  try {
    await navigator.clipboard.writeText(value)
    status.textContent = 'コピーしました。'
  } catch {
    field.value = value
    fallback.hidden = false
    field.focus()
    field.select()
    let copied = false
    try { copied = document.execCommand('copy') } catch {}
    if (copied) {
      fallback.hidden = true
      button.focus()
    }
    status.textContent = copied ? 'コピーしました。' : '選択したテキストを手動でコピーしてください。'
  }
})
</script>
</body>
</html>
`
}
