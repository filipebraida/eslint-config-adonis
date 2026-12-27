<script setup lang="ts">
import { withBase } from 'vitepress'

import recorded from './record.json'
import './demo.css'

defineProps<{ version: 'before' | 'after' }>()

/** What `../../scripts/record_demo.js` kept of each version of the code. */
interface Report {
  line: number
  rule: string
  page: string
  problem: string
  advice: string
}
const { file, before } = recorded as { file: string; before: Report[] }
</script>

<template>
  <div class="demo" data-demo aria-live="polite">
    <div class="demo-bar">
      <span>{{ file }}</span>
      <span data-count>{{ version === 'before' ? `${before.length} errors` : 'No errors' }}</span>
    </div>
    <!-- Hidden, not gone: the page keeps its height when the errors leave. -->
    <ul role="list" :class="{ 'demo-room': version === 'after' }" :aria-hidden="version === 'after'">
      <li v-for="report in before" :key="report.rule" class="demo-row" data-row>
        <p class="demo-problem">
          <span class="demo-line">{{ report.line }}</span> {{ report.problem }}
        </p>
        <p class="demo-advice">{{ report.advice }}</p>
        <a :href="withBase(report.page)">adonis/{{ report.rule }}</a>
      </li>
    </ul>
  </div>
</template>
