import type { Collection } from '../shared/config.ts'
import type { Locales } from '../shared/i18n.ts'
import { emptyData } from '../shared/validate.ts'
import type { AdminEntry } from './api.ts'

/** Entradas creadas con "Nuevo" desde que se abrió el panel. */
const createdHere = new Set<string>()
export const markCreated = (id: string) => createdHere.add(id)

/**
 * ¿Es una entrada creada con "Nuevo" en esta visita que nunca se guardó y sigue vacía? Solo esas se
 * descartan al salir: una creada por un asistente también está en la versión 1, pero trae contenido.
 */
export const isUntouched = (collection: Collection, entry: AdminEntry, locales: Locales | null) =>
  collection.type === 'list' &&
  createdHere.has(entry.id) &&
  entry.version === 1 &&
  !entry.publishedAt &&
  JSON.stringify(entry.data) === JSON.stringify(emptyData(collection.fields, locales))
