// Small fetch wrapper for the backend. Adds the saved JWT and handles 401 (signed out / expired token).
const TOKEN_KEY = 'devprofile_token'

// Backend base URL, fixed at build time. On Render set VITE_API_URL=https://<backend>.onrender.com/api.
// Locally it is empty, so calls go to /api and the Vite dev proxy (or nginx in Docker) forwards them.
export const API_BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '')

export const getToken = () => localStorage.getItem(TOKEN_KEY)
export const setToken = (t) => localStorage.setItem(TOKEN_KEY, t)
export const clearToken = () => localStorage.removeItem(TOKEN_KEY)

// The auth context registers a function here so a 401 anywhere signs the user out of the UI.
let onUnauthorized = () => {}
export function setUnauthorizedHandler(fn) {
  onUnauthorized = fn
}

// Turns an error response into a sentence a person can act on.
// Server crashes (5xx) never show their technical text; 4xx keeps the backend's own reason when it sends one.
function friendlyMessage(status, data) {
  if (status === 413) return 'That file is too large. Please choose a smaller one.'
  if (status === 429) return 'Too many requests. Please wait a moment and try again.'
  if (status >= 500) return 'Something went wrong on our side. Please try again in a moment.'
  if (status === 404 && !data.message) return 'Not found. It may have been deleted.'
  return data.message || 'Something went wrong. Please try again.'
}

// quiet401: a 401 just means "not signed in" (used for the startup /me check), so no "sign in again" message.
export async function api(path, { method = 'GET', body, headers = {}, quiet401 = false } = {}) {
  const token = getToken()
  const isForm = body instanceof FormData // file uploads: let the browser set Content-Type
  let res
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method,
      headers: {
        ...(body && !isForm ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
      body: body && !isForm ? JSON.stringify(body) : body,
    })
  } catch {
    // fetch only throws when there is no response at all (offline, backend down).
    throw new Error("Can't reach the server. Check your connection and try again.")
  }

  if (res.status === 401) {
    if (token) clearToken() // the saved token is expired or invalid: drop it
    // "Session expired" only applies when a signed-in user's token stopped working.
    const expired = !!token && !quiet401
    if (expired) onUnauthorized()
    const data = expired ? {} : await res.json().catch(() => ({}))
    const err = new Error(expired ? 'Please sign in again.' : data.message || 'Not signed in')
    err.status = 401
    throw err
  }
  if (!res.ok) {
    // Spring puts a short reason in "message" or "error"; fall back to the status text.
    const data = await res.json().catch(() => ({}))
    throw new Error(friendlyMessage(res.status, data))
  }
  if (res.status === 204) return null
  const type = res.headers.get('Content-Type') || ''
  return type.includes('application/json') ? res.json() : res.text()
}
