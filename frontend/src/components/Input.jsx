import { useId } from 'react'

// Label above, accent focus ring, inline error in the "hard" red.
export default function Input({ label, error, className = '', ...props }) {
  const id = useId() // unique id links the <label> to the <input> for screen readers
  return (
    <div className={className}>
      {label && <label htmlFor={id} className="mb-1.5 block text-sm font-medium">{label}</label>}
      <input
        id={id}
        aria-invalid={!!error}
        className={`h-10 w-full rounded-control border bg-surface-2 px-3 text-sm text-text placeholder:text-muted outline-none transition duration-150 focus:border-accent focus:ring-2 focus:ring-accent/30 ${error ? 'border-hard' : 'border-border'}`}
        {...props}
      />
      {error && <p className="mt-1.5 text-xs text-hard">{error}</p>}
    </div>
  )
}
