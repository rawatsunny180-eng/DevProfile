const variants = {
  primary: 'bg-brand text-white hover:brightness-110',
  secondary: 'bg-surface-2 border border-border text-text hover:border-accent/50',
  ghost: 'text-muted hover:text-text hover:bg-surface-2',
}

export default function Button({ variant = 'primary', className = '', type = 'button', ...props }) {
  return (
    <button
      type={type}
      className={`inline-flex h-10 items-center justify-center gap-2 rounded-control px-4 text-sm font-medium transition duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:pointer-events-none disabled:opacity-50 ${variants[variant]} ${className}`}
      {...props}
    />
  )
}
