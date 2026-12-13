<script setup>
import ProductFaq from './ProductFaq.vue'
import faq from '../../../mesheraser/faq/faq.public.json'

const filters = [
  { value: '', label: 'すべて' },
  { value: 'trial', label: '購入前・無料お試し版' },
  { value: 'full', label: '製品版（v1.2.0）' },
  { value: 'update', label: '旧版移行・認証' },
  { value: 'upcoming', label: '今後の予定（Public Test中）' }
]

const quickChips = [
  { id: 'FAQ-01', label: '無料版で試せる？' },
  { id: 'FAQ-06', label: 'v1.1.1以降の再認証' },
  { id: 'FAQ-09', label: 'なめらかカットの違い' },
  { id: 'FAQ-07', label: '旧版からの移行' }
]

const highlightBadge = { tag: 'upcoming', label: '今後の予定（Public Test中）' }
</script>

<template>
  <ProductFaq :faq="faq" :filters="filters" filter-label="対象で絞る"
    :quick-chips="quickChips" :highlight-badge="highlightBadge" />
</template>
