<script setup>
import ProductFaq from './ProductFaq.vue'
import faq from '../../../kaepon/faq/faq.public.json'

const filters = [
  { value: '', label: 'すべて' },
  { value: 'v2', label: 'v2（開発中）' },
  { value: 'v1', label: `v1（BOOTH ${faq.meta.currentVersion}）` }
]
</script>

<template>
  <ProductFaq :faq="faq" :filters="filters" />
</template>
