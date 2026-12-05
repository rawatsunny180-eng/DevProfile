import { Link } from 'react-router-dom'
import { useAuth } from '../lib/AuthContext'
import Button from './Button'

// Glassy top bar. The Google sign-in button is added here in Step 11.
export default function TopBar() {
  const { user, signOut } = useAuth()
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-surface/70 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between px-4 sm:px-6">
        <Link to="/" className="flex items-center gap-2 rounded-control focus-visible:outline-2 focus-visible:outline-accent">
          <span className="grid h-8 w-8 place-items-center rounded-control bg-brand font-mono text-sm font-bold text-white">{'</>'}</span>
          <span className="text-lg font-bold tracking-tight">Dev<span className="text-brand">Profile</span></span>
        </Link>
        {user && (
          <div className="flex items-center gap-2">
            <span className="hidden text-sm text-muted sm:inline">{user.name || user.email}</span>
            <Button variant="ghost" onClick={signOut}>Sign out</Button>
          </div>
        )}
      </div>
    </header>
  )
}
