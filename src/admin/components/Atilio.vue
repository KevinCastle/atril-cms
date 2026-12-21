<script lang="ts">
export type Mood = 'saluda' | 'borrador' | 'cambios' | 'publicado' | 'celebra' | 'alerta' | 'vacio' | 'tapado'
</script>

<script setup lang="ts">
/**
 * Atilio, el atril del panel. Su lámpara dice lo mismo que el estado: encendida si algo se ve en el
 * sitio, apagada si no. Es un refuerzo visual (aria-hidden): el estado siempre va también en texto.
 */
import { computed } from 'vue'

const props = withDefaults(defineProps<{ mood?: Mood; lamp?: boolean; head?: boolean }>(), {
  mood: 'publicado',
  lamp: undefined,
  head: false,
})
const lit = computed(() => props.lamp ?? !['borrador', 'vacio', 'alerta'].includes(props.mood))
const mouth = computed(
  () =>
    ({
      saluda: 'M69 88q11 11 22 0',
      borrador: 'M74 91q6 3 12 0',
      cambios: 'M71 90q9 6 18 0',
      publicado: 'M69 88q11 11 22 0',
      celebra: 'M68 86h24q-2 14-12 14t-12-14z',
      alerta: 'M72 94q8-7 16 0',
      vacio: 'M75 92h10',
      tapado: 'M71 90q9 6 18 0',
    })[props.mood],
)
/** Hacia dónde mira: a la hoja cuando hay trabajo pendiente en ella. */
const gaze = computed(() => (['borrador', 'cambios', 'vacio'].includes(props.mood) ? 3 : 0))
</script>

<template>
  <svg
    class="atilio"
    :class="[`es-${mood}`, { lit }]"
    :viewBox="head ? '22 2 116 130' : '10 0 140 200'"
    aria-hidden="true"
    focusable="false"
  >
    <g v-if="!head" class="line" stroke-width="7">
      <path d="M80 126V160M80 158L50 193M80 158L110 193M80 158V195" />
    </g>

    <g class="body">
      <!-- Lámpara -->
      <path class="line" stroke-width="5" d="M118 48C124 26 110 10 90 15" />
      <circle class="bulb" cx="84" cy="25" r="6" />
      <path class="shade" d="M64 25a20 16 0 0 1 40 0z" />

      <!-- Atril -->
      <path class="desk" d="M28 53q-1-9 8-9h88q9 0 8 9l-6 61q-1 8-9 8H43q-8 0-9-8z" />
      <path class="beam" d="M68 44h32l18 78H50z" />
      <rect class="ledge" x="26" y="117" width="108" height="12" rx="6" />

      <!-- Cara -->
      <ellipse class="cheek" cx="48" cy="87" rx="7" ry="4.500" />
      <ellipse class="cheek" cx="112" cy="87" rx="7" ry="4.500" />
      <g class="eyes">
        <g :transform="`translate(0 ${gaze})`">
          <ellipse cx="62" cy="74" rx="5.500" ry="7.500" />
          <ellipse cx="98" cy="74" rx="5.500" ry="7.500" />
          <circle class="glint" :cx="64" :cy="71 + gaze" r="2" />
          <circle class="glint" :cx="100" :cy="71 + gaze" r="2" />
        </g>
      </g>
      <path v-if="mood === 'alerta'" class="brow" d="M53 62l13-5M107 62l-13-5" />
      <path class="mouth" :class="{ open: mood === 'celebra' }" :d="mouth" />

      <g v-if="!head">
        <!-- Brazos detrás de la hoja -->
        <path v-if="mood === 'tapado'" class="line" stroke-width="6" d="M36 116C18 108 22 84 42 80M124 116C142 108 138 84 118 80" />
        <template v-else>
          <path v-if="mood === 'celebra'" class="line" stroke-width="6" d="M40 124C22 120 16 104 17 90" />
          <path v-else class="line" stroke-width="6" d="M42 126C28 138 36 152 56 150" />
          <path v-if="mood === 'saluda' || mood === 'celebra'" class="line wave" stroke-width="6" d="M120 124C138 120 144 104 143 90" />
          <path v-else class="line" stroke-width="6" d="M118 126C132 138 124 152 104 150" />
        </template>

        <!-- La hoja: lo que estás editando -->
        <g class="sheet">
          <rect class="paper" x="56" y="129" width="48" height="40" rx="3" />
          <path v-if="mood === 'borrador'" class="text faint" d="M63 139h34M63 148h22" />
          <path v-else-if="mood === 'alerta'" class="text wrong" d="M63 139h34M63 148h34M63 157h16" />
          <template v-else-if="mood === 'cambios'">
            <path class="mark" d="M62 148h30" />
            <path class="text" d="M63 139h34M63 148h28M63 157h20" />
          </template>
          <path v-else-if="mood !== 'vacio'" class="text" d="M63 139h34M63 148h34M63 157h20" />
        </g>
        <g v-if="mood === 'borrador'" class="pencil">
          <path d="M92 158l16-20" />
          <path class="tip" d="M89 162l3-4" />
        </g>
      </g>
    </g>
  </svg>
</template>

<style scoped>
.atilio { display: block; overflow: visible; }
.line { fill: none; stroke: var(--atilio-line, #14261f); stroke-linecap: round; stroke-linejoin: round; }
.desk { fill: #ffc83d; }
.ledge { fill: #d99a12; }
.beam { fill: #fff3c4; opacity: 0; transition: opacity 0.35s; }
.shade { fill: #2a8262; }
.bulb { fill: #a9b8b0; transition: fill 0.25s; }
.lit .bulb { fill: #fff; stroke: #ffb300; stroke-width: 3; }
.lit .beam { opacity: 0.6; }
.cheek { fill: #f2845c; opacity: 0.65; }
.eyes { fill: #14261f; transform-box: fill-box; transform-origin: center; animation: blink 6s infinite; }
.glint { fill: #fff; }
.mouth, .brow { fill: none; stroke: #14261f; stroke-width: 4; stroke-linecap: round; stroke-linejoin: round; }
.mouth.open { fill: #14261f; }
.paper { fill: #fff; stroke: #14261f; stroke-width: 3; }
.text { fill: none; stroke: #7d9187; stroke-width: 3; stroke-linecap: round; }
.text.faint { stroke-dasharray: 1 7; }
.text.wrong { stroke: #b3261e; }
.mark { fill: none; stroke: #ffc83d; stroke-width: 9; }
.pencil { fill: none; stroke: #f2845c; stroke-width: 6; stroke-linecap: round; }
.pencil .tip { stroke: #14261f; stroke-width: 4; }

.sheet { transform-box: fill-box; transform-origin: center; transition: transform 0.28s cubic-bezier(0.3, 1.4, 0.5, 1); }
.es-tapado .sheet { transform: translateY(-74px) scale(1.55, 1.1); }
.wave { transform-origin: 120px 124px; }
.es-saluda .wave { animation: wave 0.5s 0.5s 4 alternate ease-in-out; }
.es-celebra .body { animation: hop 0.5s 2 cubic-bezier(0.3, 0, 0.4, 1); }

@keyframes blink { 0%, 96%, 100% { transform: none; } 98% { transform: scaleY(0.1); } }
@keyframes wave { to { transform: rotate(16deg); } }
@keyframes hop { 40% { transform: translateY(-14px); } }
@media (prefers-reduced-motion: reduce) {
  .eyes, .es-saluda .wave, .es-celebra .body { animation: none; }
  .sheet { transition: none; }
}
</style>
