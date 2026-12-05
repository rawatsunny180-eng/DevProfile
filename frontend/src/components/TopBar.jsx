import { Link } from 'react-router-dom'
import { api } from '../lib/api'
import { useAuth } from '../lib/AuthContext'
import Button from './Button'
import GoogleSignIn from './GoogleSignIn'

// Glassy top bar: Google sign-in for guests, photo + name + sign out for signed-in users.
export default function TopBar() {
  const { user, loading, signOut } = useAuth()

  const handleSignOut = async () => {
    await api('/auth/logout', { method: 'POST' }).catch(() => {}) // nothing to undo on the server; ignore errors
    window.google?.accounts.id.disableAutoSelect() // stop Google from signing straight back in
    signOut()
  }

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-surface/70 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-3 px-4 sm:px-6">
        <Link to="/" className="flex shrink-0 items-center gap-2 rounded-control focus-visible:outline-2 focus-visible:outline-accent">
          <span className="grid h-8 w-8 place-items-center rounded-control bg-brand font-mono text-sm font-bold text-white">{'</>'}</span>
          {/* Below 400px only the logo shows, so Google's wide button still fits next to it */}
          <span className="hidden text-lg font-bold tracking-tight min-[400px]:inline">Dev<span className="text-brand">Profile</span></span>
        </Link>
        {loading ? null : user ? (
          <div className="flex min-w-0 items-center gap-2">
            <Link to="/profile" className="rounded-control px-3 py-2 text-sm font-medium text-muted transition duration-150 hover:bg-surface-2 hover:text-text focus-visible:outline-2 focus-visible:outline-accent">
              Profile
            </Link>
            {user.pictureUrl ? (
              // no-referrer: Google photo URLs often fail to load when a referrer is sent
              <img src={user.pictureUrl} alt="" referrerPolicy="no-referrer" className="h-8 w-8 shrink-0 rounded-full border border-border" />
            ) : (
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-surface-2 text-sm font-semibold">
                {(user.name || user.email || '?')[0].toUpperCase()}
              </span>
            )}
            <span className="hidden truncate text-sm sm:inline">{user.name || user.email}</span>
            <Button variant="ghost" onClick={handleSignOut}>Sign out</Button>
          </div>
        ) : (
          <GoogleSignIn />
        )}
      </div>
    </header>
  )
}
