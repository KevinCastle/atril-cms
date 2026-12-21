<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { api } from '../api.ts'
import Atilio from '../components/Atilio.vue'
import { contentGroups, session, timeAgo } from '../store.ts'

type Summary = Record<string, { total: number; pending: number; live: number; updatedAt: string | null }>
const summary = ref<Summary | null>(null)
onMounted(async () => (summary.value = await api.get<Summary>('/overview')))

const firstName = computed(() => session.user?.name.split(' ')[0])
const of = (name: string) => summary.value?.[name]
const pending = computed(() =>
  Object.entries(session.collections)
    .map(([name, c]) => ({ name, label: c.label, count: of(name)?.pending ?? 0, list: c.type === 'list' }))
    .filter((p) => p.count),
)
/** ¿Hay algo que ya se vea en el sitio? */
const live = computed(() => Object.values(summary.value ?? {}).some((s) => s.live))
const started = computed(() => Object.values(summary.value ?? {}).some((s) => s.total))
</script>

<template>
  <div class="page">
    <header class="welcome">
      <Atilio :mood="pending.length ? 'cambios' : 'saluda'" :lamp="live" class="welcome-atilio" />
      <div class="welcome-text">
        <h1>Hola, {{ firstName }}</h1>
        <template v-if="pending.length">
          <p>Tienes cambios que todavía no se ven en el sitio:</p>
          <ul class="pending">
            <li v-for="p in pending" :key="p.name">
              <RouterLink :to="`/c/${p.name}`">{{ p.label }}<template v-if="p.list"> ({{ p.count }})</template></RouterLink>
            </li>
          </ul>
        </template>
        <p v-else-if="started">Todo está publicado. Elige qué quieres editar.</p>
        <p v-else>Elige qué quieres editar.</p>
      </div>
    </header>

    <div class="program">
      <section v-for="g in contentGroups" :key="g.title">
        <h2>{{ g.title }}</h2>
        <ul class="card program-list">
          <li v-for="[name, c] in g.items" :key="name">
            <RouterLink :to="`/c/${name}`" class="program-item">
              <span class="program-title">{{ c.label }}</span>
              <span v-if="of(name)?.pending" class="badge changed">{{ c.type === 'list' ? `${of(name)!.pending} sin publicar` : 'Sin publicar' }}</span>
              <span v-if="c.description" class="program-desc">{{ c.description }}</span>
              <span v-if="summary" class="program-meta muted small">
                <template v-if="c.type === 'list'">{{ of(name)?.total ?? 0 }} {{ of(name)?.total === 1 ? c.singular : c.label.toLowerCase() }}<template v-if="of(name)?.updatedAt">, </template></template>
                <template v-if="of(name)?.updatedAt">{{ c.type === 'list' ? 'editado' : 'Editado' }} {{ timeAgo(of(name)!.updatedAt) }}</template>
                <template v-else-if="c.type === 'single'">Sin empezar</template>
              </span>
            </RouterLink>
          </li>
        </ul>
      </section>
    </div>
  </div>
</template>
