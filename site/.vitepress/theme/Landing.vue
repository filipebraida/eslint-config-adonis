<script setup lang="ts">
import { Content, useData, withBase } from 'vitepress'
import { ref } from 'vue'

import Demo from '../../demo/Demo.vue'

const { frontmatter } = useData()
const version = ref<'before' | 'after'>('before')
</script>

<template>
  <main v-if="frontmatter.home" class="home">
    <section class="home-hero">
      <p class="home-note">{{ frontmatter.home.note }}</p>
      <h1>{{ frontmatter.home.title }}</h1>
      <p class="home-text">{{ frontmatter.home.text }}</p>
      <div class="home-start">
        <a class="home-button" :href="withBase(frontmatter.home.start.link)">{{ frontmatter.home.start.text }}</a>
        <code>{{ frontmatter.home.command }}</code>
      </div>
    </section>

    <section class="home-demo">
      <div>
        <header>
          <div>
            <h2>{{ frontmatter.home.code.title }}</h2>
            <p>{{ frontmatter.home.code.text }}</p>
          </div>
          <div class="home-versions" role="group" aria-label="Version of the code">
            <button
              v-for="name in ['before', 'after'] as const"
              :key="name"
              type="button"
              :aria-pressed="version === name"
              @click="version = name"
            >
              {{ frontmatter.home.demo[name] }}
            </button>
          </div>
        </header>
        <div :data-version="version"><Content class="vp-doc" /></div>
      </div>
      <div>
        <h2>{{ frontmatter.home.demo.title }}</h2>
        <p>{{ frontmatter.home.demo.text }}</p>
        <Demo :version="version" />
      </div>
    </section>

    <section class="home-features">
      <header>
        <h2>{{ frontmatter.home.features.title }}</h2>
        <a :href="withBase(frontmatter.home.start.link)">{{ frontmatter.home.features.all }} →</a>
      </header>
      <a
        v-for="feature in frontmatter.home.features.items"
        :key="feature.title"
        :href="withBase(feature.link)"
        class="home-feature"
      >
        <span class="home-feature-title">{{ feature.title }}</span>
        <span class="home-feature-text">{{ feature.text }}</span>
        <span aria-hidden="true" class="home-feature-arrow">→</span>
      </a>
    </section>

    <section v-if="frontmatter.home.agents" class="home-agents">
      <div>
        <h2>{{ frontmatter.home.agents.title }}</h2>
        <ul>
          <li v-for="item in frontmatter.home.agents.items" :key="item.title">
            <h3>
              <a v-if="item.link" :href="withBase(item.link)" target="_self">{{ item.title }}</a>
              <template v-else>{{ item.title }}</template>
            </h3>
            <p>{{ item.text }}</p>
          </li>
        </ul>
        <p>{{ frontmatter.home.agents.text }}</p>
        <code>{{ frontmatter.home.agents.line }}</code>
        <a :href="withBase(frontmatter.home.agents.more.link)">{{ frontmatter.home.agents.more.text }} →</a>
      </div>
    </section>
  </main>
</template>
