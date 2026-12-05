// Small fetch wrapper for the backend. Adds the saved JWT and handles 401 (signed out / expired token).
const TOKEN_KEY = 'devprofile_token'

export const getToken = () => localStorage.getItem(TOKEN_KEY)
export const setToken = (t) => localStorage.setItem(TOKEN_KEY, t)
export const clearToken = () => localStorage.removeItem(TOKEN_KEY)

// The auth context registers a function here so a 401 anywhere signs the user out of the UI.
let onUnauthorized = () => {}
export function setUnauthorizedHandler(fn) {
  onUnauthorized = fn
}

export async function api(path, { method = 'GET', body, headers = {} } = {}) {
  const token = getToken()
  const isForm = body instanceof FormData // file uploads: let the browser set Content-Type
  const res = await fetch(`/api${path}`, {
    method,
    headers: {
      ...(body && !isForm ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body && !isForm ? JSON.stringify(body) : body,
  })

  if (res.status === 401) {
    clearToken()
    onUnauthorized()
    throw new Error('Please sign in again.')
  }
  if (!res.ok) {
    // Spring puts a short reason in "message" or "error"; fall back to the status text.
    const data = await res.json().catch(() => ({}))
    throw new Error(data.message || data.error || res.statusText || 'Request failed')
  }
  if (res.status === 204) return null
  const type = res.headers.get('Content-Type') || ''
  return type.includes('application/json') ? res.json() : res.text()
}
