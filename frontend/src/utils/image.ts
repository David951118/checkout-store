const PHOTO_HOST = 'https://images.unsplash.com/'

/** Shown when a product photo cannot be loaded. */
export const FALLBACK_IMAGE = '/images/placeholder.svg'

const resizable = (url: string): boolean => url.startsWith(PHOTO_HOST)

/**
 * The photo host resizes and re-encodes on the fly, so every screen downloads
 * only the pixels it needs, in the best format the browser supports.
 */
export const imageUrl = (url: string, width: number): string =>
  resizable(url)
    ? `${url}?auto=format&fit=crop&w=${width}&h=${Math.round((width * 3) / 4)}&q=70`
    : url

export const imageSrcSet = (url: string, widths: number[]): string | undefined =>
  resizable(url) ? widths.map((width) => `${imageUrl(url, width)} ${width}w`).join(', ') : undefined
