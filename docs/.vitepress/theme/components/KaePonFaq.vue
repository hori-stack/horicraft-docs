<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRouter } from 'vitepress'
import faq from '../../../kaepon/faq/faq.public.json'

const versions = [
  { value: '', label: 'すべて' },
  { value: 'v2', label: 'v2（開発中）' },
  { value: 'v1', label: `v1（BOOTH ${faq.meta.currentVersion}）` }
]
const categories = ['', ...new Set(faq.items.map(item => item.category))]
const normalize = text => text.normalize('NFKC').toLowerCase()
const items = faq.items.map(item => ({
  ...item,
  searchText: normalize([item.question, item.answer, item.warning, ...item.keywords].join(' '))
}))

const router = useRouter()
let previousRouteHandler

const version = ref('')
const category = ref('')
const query = ref('')
const ready = ref(false)
const queryInput = ref(null)
const results = ref(null)
const copyStatus = ref({ id: '', message: '' })

const terms = computed(() => normalize(query.value).trim().split(/\s+/u).filter(Boolean))
const matches = computed(() => items.filter(item =>
  (!version.value || item.appliesTo.includes(version.value)) &&
  terms.value.every(term => item.searchText.includes(term))
))
const categoryCounts = computed(() => {
  const counts = new Map([['', matches.value.length]])
  for (const item of matches.value) {
    counts.set(item.category, (counts.get(item.category) ?? 0) + 1)
  }
  return counts
})
const visibleIds = computed(() => new Set(matches.value
  .filter(item => !category.value || item.category === category.value)
  .map(item => item.id)))

function setVisibleOpen(open) {
  for (const detail of results.value.querySelectorAll('details')) {
    if (visibleIds.value.has(detail.id)) detail.open = open
  }
}

function clearSearch() {
  query.value = ''
  queryInput.value.focus()
}

async function applyLocation() {
  const url = new URL(window.location.href)
  query.value = url.searchParams.get('q') ?? ''
  const id = url.hash.slice(1)
  const target = items.find(item => item.id === id)

  if (target && !visibleIds.value.has(id)) {
    version.value = ''
    category.value = ''
    if (!terms.value.every(term => target.searchText.includes(term))) query.value = ''
  }

  await nextTick()
  if (!target) return

  const detail = document.getElementById(id)
  if (detail) {
    detail.open = true
    detail.scrollIntoView({ block: 'start' })
  }
}

async function copyQuestion(id) {
  const url = new URL(window.location.href)
  url.search = ''
  url.hash = id

  try {
    await navigator.clipboard.writeText(url.href)
    copyStatus.value = { id, message: 'URLをコピーしました。' }
  } catch {
    copyStatus.value = { id, message: 'コピーできませんでした。リンクを開き、アドレスバーからコピーしてください。', url: url.href }
  }
}

watch([terms, visibleIds], ([activeTerms], [previousTerms]) => {
  if (activeTerms.length || previousTerms.length) setVisibleOpen(activeTerms.length > 0)
}, { flush: 'post' })

async function handleRoute(href) {
  await previousRouteHandler?.(href)
  if (results.value) await applyLocation()
}

onMounted(() => {
  ready.value = true
  previousRouteHandler = router.onAfterRouteChange ?? router.onAfterRouteChanged
  router.onAfterRouteChange = handleRoute
  window.addEventListener('hashchange', applyLocation)
  window.addEventListener('popstate', applyLocation)
  applyLocation()
})

onUnmounted(() => {
  if (router.onAfterRouteChange === handleRoute) {
    router.onAfterRouteChange = previousRouteHandler
  }
  window.removeEventListener('hashchange', applyLocation)
  window.removeEventListener('popstate', applyLocation)
})
</script>

<template>
  <div class="faq">
    <div v-if="ready" class="faq-controls">
      <div class="faq-filters">
        <label>
          <span>対象バージョン</span>
          <select v-model="version">
            <option v-for="option in versions" :key="option.value" :value="option.value">
              {{ option.label }}
            </option>
          </select>
        </label>

        <label for="faq-query">FAQを検索</label>
        <div class="faq-input">
          <input id="faq-query" ref="queryInput" v-model="query" type="text"
            placeholder="機能名・エラーの文言" autocomplete="off"
            @keydown.esc.prevent="clearSearch">
          <button type="button" aria-label="検索語をクリア" :disabled="!query"
            @click="clearSearch"><span aria-hidden="true">×</span></button>
        </div>
      </div>

      <div class="faq-categories" role="group" aria-label="カテゴリ">
        <button v-for="name in categories" :key="name" type="button"
          :aria-pressed="category === name" @click="category = name">
          {{ name || 'すべて' }}
          <span class="faq-count">{{ categoryCounts.get(name) ?? 0 }}</span>
        </button>
      </div>

      <div class="faq-toolbar">
        <span role="status">{{ visibleIds.size }} 件の質問</span>
        <div class="faq-actions">
          <button type="button" :disabled="!visibleIds.size" @click="setVisibleOpen(true)">すべて開く</button>
          <button type="button" :disabled="!visibleIds.size" @click="setVisibleOpen(false)">すべて閉じる</button>
        </div>
      </div>

      <p v-if="!visibleIds.size">条件に一致する質問が見つかりませんでした。</p>
    </div>

    <div ref="results" class="faq-results">
      <details v-for="item in items" v-show="visibleIds.has(item.id)" :id="item.id" :key="item.id">
        <summary>
          <span class="faq-question">
            <span>{{ item.question }}</span>
            <small>{{ item.targetVersion }}</small>
          </span>
        </summary>
        <div class="faq-answer">
          <p>{{ item.answer }}</p>
          <aside v-if="item.warning" class="faq-warning" aria-label="注意">
            <strong>注意</strong>
            <p>{{ item.warning }}</p>
          </aside>
          <p v-if="item.referenceUrl">
            <a :href="item.referenceUrl" target="_blank" rel="noopener noreferrer">
              {{ item.referenceLabel || '関連情報（別タブで開く）' }}
            </a>
          </p>
          <div v-if="ready" class="faq-copy">
            <button type="button" @click="copyQuestion(item.id)">この質問のURLをコピー</button>
            <span role="status">
              {{ copyStatus.id === item.id ? copyStatus.message : '' }}
              <a v-if="copyStatus.id === item.id && copyStatus.url" :href="copyStatus.url">質問のリンクを開く</a>
            </span>
          </div>
        </div>
      </details>
    </div>
  </div>
</template>
