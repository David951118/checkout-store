const STEPS = ['Details', 'Summary', 'Result']

/** Where the customer is in the payment: details, summary or result. */
export function CheckoutSteps({ current }: { current: 1 | 2 | 3 }) {
  return (
    <ol className="steps" aria-label="Payment progress">
      {STEPS.map((label, index) => {
        const number = index + 1
        const state = number < current ? 'done' : number === current ? 'current' : 'next'
        return (
          <li
            key={label}
            className={`steps__item steps__item--${state}`}
            aria-current={state === 'current' ? 'step' : undefined}
          >
            <span className="steps__number">{number}</span>
            {label}
          </li>
        )
      })}
    </ol>
  )
}
