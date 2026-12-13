<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch, inject } from 'vue'
const props = defineProps({
  faq: { type: Object, required: true },
  filters: { type: Array, required: true },
  filterLabel: { type: String, default: '対象バージョン' },
  quickChips: { type: Array, default: () => [] },
  highlightBadge: { type: Object, default: null }
})

const categories = computed(() => ['', ...new Set(props.faq.items.map(item => item.category))])
const normalize = text => text.normalize('NFKC').toLowerCase()
const items = computed(() => props.faq.items.map(item => ({
  ...item,
  searchText: normalize([item.question, item.answer, item.warning, ...item.keywords].join(' '))
})))

const router = inject('productFaqRouter', null)
let previousRouteHandler

const version = ref('')
const category = ref('')
const query = ref('')
const ready = ref(false)
const queryInput = ref(null)
const results = ref(null)
const copyStatus = ref({ id: '', message: '' })

const terms = computed(() => normalize(query.value).trim().split(/\s+/u).filter(Boolean))
const matches = computed(() => items.value.filter(item =>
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
  const target = items.value.find(item => item.id === id)

  if (target && !visibleIds.value.has(id)) {
    version.value = ''
    category.value = ''
    if (!terms.value.every(term => target.searchText.includes(term))) query.value = ''
  }

  if (target) await openQuestion(id)
}

async function jumpToQuestion(id) {
  const target = items.value.find(item => item.id === id)
  if (!target) return

  if (!target.appliesTo.includes(version.value)) version.value = ''
  if (category.value !== target.category) category.value = ''
  if (!terms.value.every(term => target.searchText.includes(term))) query.value = ''

  const url = new URL(window.location.href)
  if (query.value) url.searchParams.set('q', query.value)
  else url.searchParams.delete('q')
  url.hash = id
  if (url.href !== window.location.href) window.history.pushState(window.history.state, '', url)

  await openQuestion(id)
}

async function openQuestion(id) {
  await nextTick()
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
  if (!router) return
  ready.value = true
  previousRouteHandler = router.onAfterRouteChange ?? router.onAfterRouteChanged
  router.onAfterRouteChange = handleRoute
  window.addEventListener('hashchange', applyLocation)
  window.addEventListener('popstate', applyLocation)
  applyLocation()
})

onUnmounted(() => {
  if (!router) return
  if (router.onAfterRouteChange === handleRoute) {
    router.onAfterRouteChange = previousRouteHandler
  }
  window.removeEventListener('hashchange', applyLocation)
  window.removeEventListener('popstate', applyLocation)
})
</script>

<template>
  <div v-if="!router">
    <template v-for="item in items" :key="item.id">
      <h2><a :href="'#' + item.id">{{ item.question }}</a></h2>
      <p>{{ item.answer }}</p>
    </template>
  </div>
  <div v-else class="faq">
    <div v-if="ready" class="faq-controls">
      <div class="faq-filters">
        <label>
          <span>{{ filterLabel }}</span>
          <select v-model="version">
            <option v-for="option in filters" :key="option.value" :value="option.value">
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

      <div v-if="quickChips.length" class="faq-quick-chips" role="group" aria-label="よく見られる質問">
        <button v-for="chip in quickChips" :key="chip.id" type="button" @click="jumpToQuestion(chip.id)">
          {{ chip.label }}
        </button>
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
            <span v-if="highlightBadge && item.appliesTo.includes(highlightBadge.tag)" class="faq-highlight">
              {{ highlightBadge.label }}
            </span>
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
