<script setup lang="ts">
import { useRoute } from 'vitepress'
import DefaultTheme from 'vitepress/theme-without-fonts'
import { nextTick, onMounted, watch } from 'vue'

import PageMarkdown from './PageMarkdown.vue'

const route = useRoute()

/** Scrolls the menu, not the page, to the line of the page that is open. */
async function showCurrent() {
  await nextTick()
  const menu = document.querySelector('.VPSidebar')
  const line = menu?.querySelector('.VPSidebarItem.is-link.is-active')
  if (!menu || !line) return
  const [around, own] = [menu.getBoundingClientRect(), line.getBoundingClientRect()]
  if (own.top >= around.top + 72 && own.bottom <= around.bottom) return
  menu.scrollTop += own.top - around.top - around.height / 2
}

onMounted(showCurrent)
watch(() => route.path, showCurrent, { flush: 'post' })
</script>

<template>
  <DefaultTheme.Layout>
    <template #doc-before>
      <PageMarkdown />
    </template>
  </DefaultTheme.Layout>
</template>
