// Grey pulsing block shown while data loads. Size it with classes, e.g. <Skeleton className="h-6 w-32" />.
export default function Skeleton({ className = '' }) {
  return <div className={`animate-pulse rounded-control bg-surface-2 ${className}`} />
}
