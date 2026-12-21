<script setup lang="ts">
import { ref } from 'vue'
import type { FileValue } from '../../shared/config.ts'
import { ApiError } from '../api.ts'
import { toast } from '../store.ts'
import { isPdf, uploadFile } from '../upload.ts'

const model = defineModel<FileValue | null>({ default: null })
const fileInput = ref<HTMLInputElement | null>(null)
const uploading = ref(false)

async function onFile(e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0]
  ;(e.target as HTMLInputElement).value = ''
  if (!file) return
  if (!isPdf(file)) return toast('Ese archivo no es un PDF.', 'error')
  uploading.value = true
  try {
    model.value = await uploadFile(file)
  } catch (err) {
    toast(err instanceof ApiError ? err.message : 'No se pudo subir el archivo.', 'error')
  } finally {
    uploading.value = false
  }
}

function sizeOf(bytes: number) {
  const mb = bytes / 1024 / 1024
  return mb >= 1
    ? `${mb.toLocaleString('es', { maximumFractionDigits: 1 })} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`
}
</script>

<template>
  <div class="file-input">
    <input ref="fileInput" type="file" accept="application/pdf,.pdf" hidden @change="onFile" />

    <div v-if="model" class="file-filled">
      <div class="file-name">
        <a :href="model.url" target="_blank" rel="noopener" title="Abrir el archivo">{{ model.name }}</a>
        <span v-if="model.size" class="muted small">{{ sizeOf(model.size) }}</span>
      </div>
      <div class="image-actions">
        <button type="button" class="btn small" :disabled="uploading" @click="fileInput?.click()">
          {{ uploading ? 'Subiendo…' : 'Cambiar' }}
        </button>
        <button type="button" class="btn small ghost danger" :disabled="uploading" @click="model = null">Quitar</button>
      </div>
    </div>

    <button v-else type="button" class="drop" :disabled="uploading" @click="fileInput?.click()">
      <span class="drop-icon" aria-hidden="true">＋</span>
      {{ uploading ? 'Subiendo…' : 'Subir un PDF' }}
    </button>
  </div>
</template>
