import { readFile, writeFile } from 'node:fs/promises'
import { parseArgs } from 'node:util'

const { values: { source } } = parseArgs({
  options: { source: { type: 'string' } }
})

if (!source) {
  throw new Error('使い方: node scripts/sync-faq.mjs --source <FAQ台帳.json>')
}

const sourceData = JSON.parse((await readFile(source, 'utf8')).replace(/^\uFEFF/, ''))
const metaKeys = ['product', 'currentVersion', 'v2Status', 'boothUrl', 'publicFaqUrl', 'updatedAt']
const itemKeys = ['id', 'category', 'targetVersion', 'question', 'answer', 'warning', 'referenceLabel', 'updatedAt']

function pickStrings(record, keys) {
  return Object.fromEntries(keys.map(key => {
    const value = record[key]
    if (value != null && typeof value !== 'string') {
      throw new Error(`文字列である必要があります: ${key}`)
    }
    return [key, value ?? null]
  }))
}

function validateHttps(value, label) {
  if (value == null || value === '') return null

  const url = typeof value === 'string' && value.startsWith('https://') && URL.canParse(value)
    ? new URL(value)
    : null
  if (!url || url.username || url.password) {
    throw new Error(`認証情報を含まない HTTPS URL が必要です: ${label}`)
  }
  return url.href
}

const meta = pickStrings(sourceData.meta, metaKeys)
meta.boothUrl = validateHttps(meta.boothUrl, 'boothUrl')
meta.publicFaqUrl = validateHttps(meta.publicFaqUrl, 'publicFaqUrl')

const ids = new Set()
const items = sourceData.items.map(record => {
  const item = pickStrings(record, itemKeys)
  if (!/^FAQ-\d{2,}$/.test(item.id) || ids.has(item.id)) {
    throw new Error('FAQ の ID が不正か重複しています')
  }
  ids.add(item.id)

  if (!item.question?.trim() || !item.answer?.trim() || !item.category?.trim()) {
    throw new Error(`質問・回答・カテゴリは必須です: ${item.id}`)
  }
  if (!Array.isArray(record.appliesTo) || !record.appliesTo.length ||
      !record.appliesTo.every(version => version === 'v1' || version === 'v2')) {
    throw new Error(`対象バージョンが不正です: ${item.id}`)
  }
  if (!Array.isArray(record.keywords) || !record.keywords.every(word => typeof word === 'string')) {
    throw new Error(`検索キーワードが不正です: ${item.id}`)
  }

  return {
    ...item,
    appliesTo: record.appliesTo,
    keywords: record.keywords,
    referenceUrl: validateHttps(record.referenceUrl, item.id)
  }
})

const output = new URL('../docs/kaepon/faq/faq.public.json', import.meta.url)
await writeFile(output, JSON.stringify({ meta, items }, null, 2) + '\n', 'utf8')
console.log(`公開用 FAQ を ${items.length} 件同期しました。`)
