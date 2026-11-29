import { useState } from 'react'
import { FALLBACK_IMAGE, imageSrcSet, imageUrl } from '../utils/image'

interface ProductImageProps {
  url: string
  /** Width, in CSS pixels, the image takes on the widest layout. */
  width: number
  /** How wide the image is rendered, for the browser to pick a size. */
  sizes: string
  className?: string
  /** Images above the fold are loaded right away; the rest when they get close. */
  eager?: boolean
}

/**
 * Product photo: responsive sizes, reserved 4:3 space (no layout shift) and a
 * placeholder if the photo cannot be loaded. Decorative: the name is next to it.
 */
export function ProductImage({ url, width, sizes, className, eager = false }: ProductImageProps) {
  const [failed, setFailed] = useState(false)

  return (
    <img
      className={className}
      src={failed ? FALLBACK_IMAGE : imageUrl(url, width)}
      srcSet={failed ? undefined : imageSrcSet(url, [width / 2, width, width * 2])}
      sizes={sizes}
      alt=""
      width={width}
      height={(width * 3) / 4}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      onError={() => setFailed(true)}
    />
  )
}
