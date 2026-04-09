export function getYoutubeEmbedUrl(url: string): string | null {
  if (!url.trim()) {
    return null
  }

  try {
    const parsed = new URL(url)

    if (parsed.hostname.includes('youtu.be')) {
      const id = parsed.pathname.replace('/', '')
      return id ? `https://www.youtube.com/embed/${id}` : null
    }

    if (parsed.hostname.includes('youtube.com')) {
      const id = parsed.searchParams.get('v')
      if (id) {
        return `https://www.youtube.com/embed/${id}`
      }

      const shorts = parsed.pathname.match(/\/shorts\/([^/?]+)/)
      if (shorts?.[1]) {
        return `https://www.youtube.com/embed/${shorts[1]}`
      }

      const embed = parsed.pathname.match(/\/embed\/([^/?]+)/)
      if (embed?.[1]) {
        return `https://www.youtube.com/embed/${embed[1]}`
      }
    }
  } catch {
    return null
  }

  return null
}
