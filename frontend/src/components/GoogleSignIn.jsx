import { useEffect, useRef } from 'react'
import { api } from '../lib/api'
import { useAuth } from '../lib/AuthContext'
import { useToast } from './Toast'

const CLIENT_ID = import.meta.env.GOOGLE_CLIENT_ID

// Load Google's script once, even if several buttons are on the page.
let scriptPromise
function loadGoogle() {
  scriptPromise ??= new Promise((resolve, reject) => {
    const s = document.createElement('script')
    s.src = 'https://accounts.google.com/gsi/client'
    s.async = true
    s.onload = () => {
      // initialize() should run only once. Google calls onCredential after the user picks an account.
      window.google.accounts.id.initialize({ client_id: CLIENT_ID, callback: (r) => onCredential?.(r) })
      resolve(window.google)
    }
    s.onerror = reject
    document.head.appendChild(s)
  })
  return scriptPromise
}
let onCredential // the latest mounted button sets this; all buttons do the same thing

// Google's own "Sign in with Google" button. Sends Google's ID token to our backend and receives our JWT.
export default function GoogleSignIn() {
  const ref = useRef(null)
  const { signIn } = useAuth()
  const toast = useToast()

  useEffect(() => {
    if (!CLIENT_ID) return
    onCredential = async ({ credential }) => {
      try {
        const res = await api('/auth/google', { method: 'POST', body: { idToken: credential } })
        await signIn(res.token)
        toast.success('Signed in')
      } catch (e) {
        toast.error(e.message)
      }
    }
    let cancelled = false
    loadGoogle()
      .then((google) => {
        if (!cancelled && ref.current) {
          google.accounts.id.renderButton(ref.current, { theme: 'filled_black', size: 'large', shape: 'pill', text: 'signin_with' })
        }
      })
      .catch(() => toast.error('Could not load Google sign-in'))
    return () => { cancelled = true }
  }, [signIn, toast])

  if (!CLIENT_ID) {
    return <span className="text-xs text-muted" title="Set GOOGLE_CLIENT_ID in .env">Google sign-in not set up</span>
  }
  return <div ref={ref} className="min-h-10" />
}
