import { Icon } from './Icon'

interface QuantityStepperProps {
  /** Used by assistive technology: "Quantity of <label>". */
  label: string
  value: number
  max: number
  onChange: (value: number) => void
}

/** Minus / plus control for the units of a product, between 1 and `max`. */
export function QuantityStepper({ label, value, max, onChange }: QuantityStepperProps) {
  const unavailable = max < 1

  return (
    <div className="stepper" role="group" aria-label={`Quantity of ${label}`}>
      <button
        type="button"
        aria-label="Remove one unit"
        disabled={unavailable || value <= 1}
        onClick={() => onChange(value - 1)}
      >
        <Icon name="minus" size={16} />
      </button>
      <output aria-live="polite">{unavailable ? 0 : value}</output>
      <button
        type="button"
        aria-label="Add one unit"
        disabled={unavailable || value >= max}
        onClick={() => onChange(value + 1)}
      >
        <Icon name="plus" size={16} />
      </button>
    </div>
  )
}
