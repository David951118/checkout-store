import { useEffect, useId, type ReactNode } from 'react'
import { Icon } from './Icon'

interface BackdropProps {
  title: string
  children: ReactNode
  /** Omit it for a sheet the user is not allowed to dismiss. */
  onClose?: () => void
  /** `drawer` docks the sheet to the right edge on large screens (the cart). */
  variant?: 'sheet' | 'drawer'
}

/**
 * Material-style backdrop: a dimmed back layer with a front sheet that slides
 * up from the bottom on phones and is centered on larger screens.
 */
export function Backdrop({ title, children, onClose, variant = 'sheet' }: BackdropProps) {
  const titleId = useId()

  useEffect(() => {
    document.body.classList.add('no-scroll')
    return () => document.body.classList.remove('no-scroll')
  }, [])

  useEffect(() => {
    if (!onClose) return
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', closeOnEscape)
    return () => document.removeEventListener('keydown', closeOnEscape)
  }, [onClose])

  return (
    <div className={`backdrop backdrop--${variant}`} data-testid="backdrop" onClick={onClose}>
      <section
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(event) => event.stopPropagation()}
      >
        <header className="sheet__header">
          <h2 id={titleId}>{title}</h2>
          {onClose && (
            <button type="button" className="icon-button" aria-label="Close" onClick={onClose}>
              <Icon name="close" />
            </button>
          )}
        </header>
        <div className="sheet__body">{children}</div>
      </section>
    </div>
  )
}
