// Copies text to the clipboard. Falls back to execCommand when the async
// Clipboard API is unavailable (non-secure context) or blocked by permissions.
export async function copyText(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text)
      return
    } catch {
      // Try the legacy path below instead of failing the copy.
    }
  }
  if (!copyWithTextarea(text)) throw new Error('复制失败')
}

function copyWithTextarea(text: string): boolean {
  const area = document.createElement('textarea')
  area.value = text
  area.setAttribute('readonly', '')
  area.style.position = 'fixed'
  area.style.top = '0'
  area.style.left = '-9999px'
  area.style.opacity = '0'
  const previous = document.activeElement as HTMLElement | null
  document.body.appendChild(area)
  try {
    area.select()
    area.setSelectionRange(0, text.length)
    return document.execCommand('copy')
  } catch {
    return false
  } finally {
    area.remove()
    previous?.focus?.()
  }
}
