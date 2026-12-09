const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
])

const ALLOWED_EXTENSIONS_REGEX = /\.(jpe?g|png|webp)$/i
export const MAX_MEAL_IMAGE_BYTES = 5 * 1024 * 1024 // 5 MB

/**
 * Validates that an uploaded meal photo is JPG, PNG, or WEBP and under 5 MB.
 * Returns a friendly error message if invalid, or null if valid.
 */
export function validateMealImageFile(file: File): string | null {
  const hasValidMime = ALLOWED_MIME_TYPES.has(file.type.toLowerCase())
  const hasValidExt = ALLOWED_EXTENSIONS_REGEX.test(file.name)

  if (!hasValidMime && !(file.type === "" && hasValidExt)) {
    return "Please upload a JPG, PNG, or WEBP image."
  }

  if (file.size > MAX_MEAL_IMAGE_BYTES) {
    return "Image is larger than 5 MB. Please choose a smaller photo."
  }

  return null
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result ?? ""))
    reader.onerror = () => reject(new Error("Failed to read image file"))
    reader.readAsDataURL(file)
  })
}

/**
 * Resizes and compresses an image client-side so its longest dimension is at most 1024px.
 * Falls back safely to the original file if Canvas APIs are unavailable (e.g. in jsdom tests).
 */
export async function compressMealImage(
  file: File,
  maxDimension = 1024
): Promise<{ file: File; previewUrl: string }> {
  const originalDataUrl = await readFileAsDataUrl(file).catch(() => "")

  if (
    typeof document === "undefined" ||
    typeof Image === "undefined" ||
    !originalDataUrl
  ) {
    return { file, previewUrl: originalDataUrl }
  }

  return new Promise((resolve) => {
    const img = new Image()

    img.onload = () => {
      const { naturalWidth, naturalHeight } = img
      if (!naturalWidth || !naturalHeight) {
        resolve({ file, previewUrl: originalDataUrl })
        return
      }

      const scale = Math.min(
        1,
        maxDimension / Math.max(naturalWidth, naturalHeight)
      )
      const targetWidth = Math.max(1, Math.round(naturalWidth * scale))
      const targetHeight = Math.max(1, Math.round(naturalHeight * scale))

      const canvas = document.createElement("canvas")
      canvas.width = targetWidth
      canvas.height = targetHeight

      const ctx = canvas.getContext("2d")
      if (!ctx) {
        resolve({ file, previewUrl: originalDataUrl })
        return
      }

      ctx.drawImage(img, 0, 0, targetWidth, targetHeight)

      const outputMime =
        file.type === "image/png" ? "image/png" : "image/jpeg"
      const compressedDataUrl = canvas.toDataURL(outputMime, 0.8)

      canvas.toBlob(
        (blob) => {
          if (!blob) {
            resolve({ file, previewUrl: compressedDataUrl || originalDataUrl })
            return
          }
          const compressedFile = new File([blob], file.name, {
            type: outputMime,
            lastModified: Date.now(),
          })
          resolve({
            file: compressedFile,
            previewUrl: compressedDataUrl || originalDataUrl,
          })
        },
        outputMime,
        0.8
      )
    }

    img.onerror = () => {
      resolve({ file, previewUrl: originalDataUrl })
    }

    img.src = originalDataUrl
  })
}
