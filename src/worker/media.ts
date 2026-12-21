/**
 * Qué archivos se pueden subir. Un campo de imagen solo admite imágenes y uno de archivo solo PDF:
 * el panel dice para qué campo es la subida y aquí se comprueba.
 */
const MAX_UPLOAD_BYTES = 15 * 1024 * 1024
const PDF = 'application/pdf'
const IMAGE_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
  'image/gif': 'gif',
}

export type UploadKind = 'image' | 'file'

/** La extensión con que se guarda, o por qué no se puede subir (mensaje para la persona editora). */
export async function checkUpload(file: File, kind: UploadKind): Promise<{ ext: string } | { error: string }> {
  if (kind === 'file') {
    if (file.type !== PDF) return { error: 'Solo se pueden subir archivos PDF.' }
    if (file.size > MAX_UPLOAD_BYTES) return { error: 'El archivo pesa demasiado (máximo 15 MB).' }
    // El tipo lo declara quien sube: se mira que el contenido empiece como un PDF de verdad.
    if ((await file.slice(0, 5).text()) !== '%PDF-')
      return { error: 'Ese archivo no es un PDF válido. Vuelve a exportarlo como PDF e intenta otra vez.' }
    return { ext: 'pdf' }
  }
  const ext = Object.hasOwn(IMAGE_TYPES, file.type) ? IMAGE_TYPES[file.type] : undefined
  if (!ext) return { error: 'Solo se pueden subir imágenes JPG, PNG, WebP, AVIF o GIF.' }
  if (file.size > MAX_UPLOAD_BYTES) return { error: 'La imagen pesa demasiado (máximo 15 MB).' }
  return { ext }
}
