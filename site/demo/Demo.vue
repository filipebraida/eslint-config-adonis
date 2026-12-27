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
  <div class="demo" data-demo :data-fixed="version === 'after'">
    <div class="demo-bar" aria-live="polite">
      <span>{{ file }}</span>
      <span data-count>{{ version === 'before' ? `${before.length} errors` : 'No errors' }}</span>
    </div>
    <!-- The errors stay when they are fixed: they explain what changed in the code. -->
    <ul role="list">
      <li v-for="report in before" :key="report.rule" class="demo-row" data-row>
        <p class="demo-head">
          <span class="demo-line">Line {{ report.line }}<b class="demo-fixed">&nbsp;✓</b></span>
          <a :href="withBase(report.page)">adonis/{{ report.rule }}</a>
        </p>
        <p class="demo-problem">{{ report.problem }}</p>
        <p class="demo-advice">{{ report.advice }}</p>
      </li>
    </ul>
  </div>
</template>
