import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { api, clearToken, getToken, setToken, setUnauthorizedHandler } from './api'

// Holds the signed-in user for the whole app. Any component can read it with useAuth().
const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  // true while we check a saved token on startup, so pages don't flash "signed out".
  const [loading, setLoading] = useState(!!getToken())

  const signOut = useCallback(() => {
    clearToken()
    setUser(null)
  }, [])

  // Save a token from the backend (Step 11: Google sign-in) and load the user.
  const signIn = useCallback(async (token) => {
    setToken(token)
    setUser(await api('/me'))
  }, [])

  useEffect(() => {
    setUnauthorizedHandler(() => setUser(null))
    if (!getToken()) return
    // Startup check of a saved token: a 401 here just means "not signed in", so stay quiet.
    api('/me', { quiet401: true })
      .then(setUser)
      .catch(() => signOut())
      .finally(() => setLoading(false))
  }, [signOut])

  return (
    <AuthContext.Provider value={{ user, loading, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
