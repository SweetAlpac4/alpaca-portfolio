export async function compressImage(file: File, maxSize = 1600, quality = .82): Promise<Blob> {
  const bitmap = await createImageBitmap(file)
  let canvas: HTMLCanvasElement
  try {
    canvas = document.createElement('canvas')
    const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height))
    canvas.width = Math.max(1, Math.round(bitmap.width * scale))
    canvas.height = Math.max(1, Math.round(bitmap.height * scale))
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Canvas is not available')
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  } finally {
    // The canvas owns the drawn pixels; the decoded upload can be released now.
    bitmap.close()
  }
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Image compression failed')), 'image/webp', quality)
  })
}
