<script setup lang="ts">
import { ref, watch } from 'vue'
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router'
import extensions from 'atril-site-panel'
import { api } from './api.ts'
import Atilio from './components/Atilio.vue'
import { clearSession, contentGroups, session, toasts } from './store.ts'

const route = useRoute()
const router = useRouter()
const menuOpen = ref(false)
watch(() => route.fullPath, () => (menuOpen.value = false))

async function logout() {
  await api.post('/logout').catch(() => {})
  clearSession()
  router.push({ name: 'login' })
}
</script>

<template>
  <div v-if="route.meta.public" class="bare">
    <RouterView />
  </div>

  <div v-else-if="session.user" class="shell" :class="{ 'menu-open': menuOpen }">
    <header class="topbar">
      <button class="icon-btn menu-toggle" aria-label="Menú" :aria-expanded="menuOpen" @click="menuOpen = !menuOpen">
        <svg viewBox="0 0 24 24" width="22" height="22"><path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" stroke-width="2" stroke-linecap="round" /></svg>
      </button>
      <RouterLink to="/" class="brand"><Atilio head class="brand-mark" />{{ session.site?.name }}</RouterLink>
    </header>

    <nav class="sidebar" aria-label="Contenido">
      <RouterLink to="/" class="brand brand-side">
        <Atilio head class="brand-mark" />
        <span>{{ session.site?.name }}</span>
      </RouterLink>

      <div v-for="g in contentGroups" :key="g.title" class="nav-group">
        <p class="nav-title">{{ g.title }}</p>
        <RouterLink
          v-for="[name, c] in g.items"
          :key="name"
          :to="`/c/${name}`"
          class="nav-link"
          :class="{ active: route.params.collection === name }"
        >
          {{ c.label }}
        </RouterLink>
      </div>

      <div v-for="g in extensions.nav ?? []" :key="g.title" class="nav-group">
        <p class="nav-title">{{ g.title }}</p>
        <RouterLink
          v-for="l in g.links"
          :key="l.to"
          :to="l.to"
          class="nav-link"
          :class="{ active: route.path === l.to || route.path.startsWith(`${l.to}/`) }"
        >
          {{ l.label }}
        </RouterLink>
      </div>

      <div class="nav-foot">
        <a v-if="session.site?.url" :href="session.site.url" target="_blank" rel="noopener" class="nav-link">
          Ver el sitio ↗
        </a>
        <RouterLink to="/cuenta" class="nav-link" active-class="active">Mi cuenta</RouterLink>
        <button class="nav-link as-link" @click="logout">Salir</button>
      </div>
    </nav>

    <main class="main">
      <RouterView :key="route.path" />
    </main>
  </div>

  <div class="toasts" role="status" aria-live="polite">
    <div v-for="t in toasts" :key="t.id" class="toast" :class="t.kind">
      <Atilio head :mood="t.kind === 'error' ? 'alerta' : 'publicado'" />
      <span>{{ t.text }}</span>
    </div>
  </div>
</template>
