import { lstat, mkdir, readFile, realpath, writeFile } from 'node:fs/promises'
import { basename, dirname, extname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { faqProducts } from './faq-products.mjs'
import { renderInternalFaq } from './faq-internal-html.mjs'
import { containsPrivateData } from './faq-privacy.mjs'

const repoRoot = fileURLToPath(new URL('..', import.meta.url))
const itemKeys = ['id', 'category', 'targetVersion', 'question', 'answer', 'warning', 'referenceLabel', 'updatedAt']
const metaUrlKeys = ['boothUrl', 'publicFaqUrl', 'guideUrl']
const authParam = /^(?:access[_-]?token|api[_-]?key|auth(?:orization)?|credentials?|id[_-]?token|jwt|pass(?:word|wd)|secret|session(?:[_-]?id)?|token)$/i

function pickStrings(record, keys, id) {
  return Object.fromEntries(keys.map(key => {
    const value = record[key]
    if (value != null && typeof value !== 'string') {
      throw new Error('文字列が必要です: ' + id + '.' + key)
    }
    return [key, value ?? null]
  }))
}

function requireStrings(record, keys, id) {
  for (const key of keys) {
    if (!record[key]?.trim()) throw new Error('必須項目が空です: ' + id + '.' + key)
  }
}

function validatePublicStrings(record, id) {
  for (const [key, value] of Object.entries(record)) {
    for (const text of Array.isArray(value) ? value : [value]) {
      if (typeof text !== 'string') continue
      const field = id + '.' + key
      if (containsPrivateData(text)) throw new Error('公開できない形式を検出しました: ' + field)
      if (metaUrlKeys.includes(key) || key === 'referenceUrl') continue
      const links = text.normalize('NFKC').match(/https?:\/\/[^\s<>"'「」『』]+/gi) ?? []
      for (const link of links) validateHttps(link, field)
    }
  }
}

function validateHttps(value, field) {
  if (value == null || value === '') return null
  const url = typeof value === 'string' && value.startsWith('https://') && URL.canParse(value)
    ? new URL(value)
    : null
  if (!url || url.username || url.password ||
      [...url.searchParams.keys(), ...new URLSearchParams(url.hash.slice(1)).keys()]
        .some(key => authParam.test(key.normalize('NFKC')))) {
    throw new Error('認証情報を含まない HTTPS URL が必要です: ' + field)
  }
  if (containsPrivateData(url.href)) throw new Error('公開できない形式を検出しました: ' + field)
  return url.href
}

function buildPublicFaq(sourceData, spec) {
  if (sourceData?.meta?.product !== spec.product) {
    throw new Error('指定製品と台帳の製品名が一致しません: meta.product')
  }
  if (!Array.isArray(sourceData.items) || !sourceData.items.length) {
    throw new Error('FAQ 項目が必要です: items')
  }

  const meta = pickStrings(sourceData.meta, spec.metaKeys, 'meta')
  requireStrings(meta, spec.metaKeys, 'meta')
  validatePublicStrings(meta, 'meta')
  for (const key of metaUrlKeys.filter(key => key in meta)) {
    meta[key] = validateHttps(meta[key], 'meta.' + key)
  }

  const ids = new Set()
  const items = sourceData.items.map((record, index) => {
    const id = record?.id
    if (typeof id !== 'string' || !/^FAQ-\d{2,}$/.test(id)) {
      throw new Error('FAQ の ID が不正です: items[' + index + '].id')
    }
    if (ids.has(id)) throw new Error('FAQ の ID が重複しています: ' + id + '.id')
    ids.add(id)
    const item = pickStrings(record, itemKeys, id)
    requireStrings(item, ['category', 'targetVersion', 'question', 'answer', 'updatedAt'], id)
    if (!Array.isArray(record.appliesTo) || !record.appliesTo.length ||
        !record.appliesTo.every(value => spec.appliesTo.includes(value))) {
      throw new Error('対象区分が不正です: ' + id + '.appliesTo')
    }
    if (!Array.isArray(record.keywords) || !record.keywords.every(word => typeof word === 'string' && word.trim())) {
      throw new Error('検索キーワードが不正です: ' + id + '.keywords')
    }
    const publicItem = { ...item, appliesTo: record.appliesTo, keywords: record.keywords, referenceUrl: record.referenceUrl }
    validatePublicStrings(publicItem, id)
    publicItem.referenceUrl = validateHttps(publicItem.referenceUrl, id + '.referenceUrl')
    return publicItem
  })

  return { meta, items }
}

function isWithin(root, path) {
  const child = relative(root, path)
  return !isAbsolute(child) && child !== '..' && !child.startsWith('..' + sep)
}

async function resolveInternalOutput(path, source) {
  const requested = resolve(path)
  const parent = await realpath(dirname(requested))
  const output = join(parent, basename(requested))
  const existing = await lstat(output).catch(error => {
    if (error.code !== 'ENOENT') throw error
    return null
  })
  if (extname(output).toLowerCase() !== '.html' || isWithin(repoRoot, requested) ||
      isWithin(await realpath(repoRoot), output) || (existing && !existing.isFile()) ||
      !relative(await realpath(source), output)) {
    throw new Error('リポジトリ外の HTML ファイルを指定してください: --internal-html')
  }
  if (existing?.nlink > 1) throw new Error('ハードリンクには出力できません: --internal-html')
  return output
}

async function main() {
  let values
  try {
    ({ values } = parseArgs({
      options: {
        source: { type: 'string' },
        product: { type: 'string', default: 'kaepon' },
        'internal-html': { type: 'string' }
      }
    }))
  } catch {
    throw new Error('不正なオプションです: --source / --product / --internal-html')
  }

  const { source, product, 'internal-html': internalHtml } = values
  if (!source) throw new Error('FAQ 台帳を指定してください: --source')
  if (!Object.hasOwn(faqProducts, product)) throw new Error('未登録の製品です: --product')

  let sourceData
  try {
    sourceData = JSON.parse((await readFile(source, 'utf8')).replace(/^\uFEFF/, ''))
  } catch {
    throw new Error('FAQ 台帳の読み込みに失敗しました: --source')
  }

  const spec = faqProducts[product]
  const faq = buildPublicFaq(sourceData, spec)
  const output = join(repoRoot, spec.output)
  if (internalHtml !== undefined) {
    const htmlPath = await resolveInternalOutput(internalHtml, source)
    const html = renderInternalFaq(faq, sourceData.items)
    await writeFile(htmlPath, html, 'utf8')
  }
  await mkdir(dirname(output), { recursive: true })
  await writeFile(output, JSON.stringify(faq, null, 2) + '\n', 'utf8')
  console.log(faq.meta.product + ' の公開用 FAQ を ' + faq.items.length + ' 件同期しました。')
  if (internalHtml !== undefined) console.log('ローカル確認用 HTML を生成しました。')
}

try {
  await main()
} catch (error) {
  console.error(error.code ? 'FAQ の入出力に失敗しました: ' + error.code : error.message)
  process.exitCode = 1
}
