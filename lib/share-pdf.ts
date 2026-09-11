/**
 * Save-or-share a generated jsPDF document.
 *
 * On phones (iOS Safari, Android Chrome) the Web Share API opens the native
 * share sheet with the actual PDF file attached, so it can go straight to
 * WhatsApp/email without the "blob:" URL mess. Desktop browsers (no file
 * sharing support) fall back to a normal download.
 */
export async function sharePdf(
  doc: { output(type: 'blob'): Blob; save(filename: string): void },
  filename: string,
  title: string
): Promise<void> {
  const blob = doc.output('blob')

  // Share sheet on phones only - desktop browsers (incl. Windows Chrome,
  // which technically supports file sharing) should just download
  // iPadOS reports a Mac user agent, so also treat a touch-screen "Mac" as mobile
  const isMobile =
    typeof navigator !== 'undefined' &&
    (/iPhone|iPad|iPod|Android/i.test(navigator.userAgent) ||
      (/Macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1))

  if (isMobile && typeof navigator.share === 'function' && 'canShare' in navigator) {
    const file = new File([blob], filename, { type: 'application/pdf' })
    if (navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title })
        return
      } catch (err) {
        // User dismissed the share sheet - nothing else to do
        if ((err as DOMException)?.name === 'AbortError') return
        // Anything else (share failed mid-flight): fall through to download
      }
    }
  }

  doc.save(filename)
}
