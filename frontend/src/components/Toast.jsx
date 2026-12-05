import { createContext, useCallback, useContext, useState } from 'react'

// Toasts: call toast.success('Saved') or toast.error('Something broke') from any component via useToast().
const ToastContext = createContext(null)

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])

  const show = useCallback((type, message) => {
    const id = crypto.randomUUID()
    setToasts((list) => [...list, { id, type, message }])
    setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), 4000)
  }, [])

  const [toast] = useState(() => ({
    success: (msg) => show('success', msg),
    error: (msg) => show('error', msg),
  }))

  return (
    <ToastContext.Provider value={toast}>
      {children}
      {/* aria-live makes screen readers announce new toasts */}
      <div aria-live="polite" className="fixed inset-x-4 bottom-4 z-50 flex flex-col items-center gap-2 sm:inset-x-auto sm:right-6 sm:items-end">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="animate-enter flex w-full max-w-sm items-center gap-3 rounded-control border border-border bg-surface-2 px-4 py-3 text-sm shadow-lg"
          >
            <span className={`h-2 w-2 shrink-0 rounded-full ${t.type === 'success' ? 'bg-easy' : 'bg-hard'}`} />
            {t.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export const useToast = () => useContext(ToastContext)
