// Surface card: 14px radius, 1px border, soft shadow; border and glow brighten on hover.
export default function Card({ className = '', children, ...props }) {
  return (
    <div
      className={`rounded-card border border-border bg-surface p-5 shadow-[0_1px_2px_rgb(0_0_0/0.3)] transition duration-150 hover:border-accent/40 hover:shadow-[0_0_24px_rgb(139_92_246/0.08)] sm:p-6 ${className}`}
      {...props}
    >
      {children}
    </div>
  )
}
