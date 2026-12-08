import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Button from '../components/Button'
import Card from '../components/Card'
import GoogleSignIn from '../components/GoogleSignIn'
import Input from '../components/Input'
import ProfileSections from '../components/ProfileSections'
import { useToast } from '../components/Toast'
import { api } from '../lib/api'
import { useAuth } from '../lib/AuthContext'
import { REQUEST_KEY } from './Resume'

const STORAGE_KEY = 'devprofile_usernames'
const EMPTY = { githubUsername: '', leetcodeUsername: '', codeforcesHandle: '' }
const TYPES = { EXPERIENCE: 'Experience', EDUCATION: 'Education', CERTIFICATION: 'Certification', ACHIEVEMENT: 'Achievement', SKILL: 'Skill' }

const loadSaved = () => {
  try {
    return { ...EMPTY, ...JSON.parse(localStorage.getItem(STORAGE_KEY)) }
  } catch {
    return EMPTY
  }
}

// Small inline icons (no icon library installed yet).
const Icon = ({ d, className = 'h-5 w-5' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    <path d={d} />
  </svg>
)
const ICONS = {
  info: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 16v-4M12 8h.01',
  upload: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12',
  trash: 'M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6',
  edit: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z',
  plus: 'M12 5v14M5 12h14',
  alert: 'M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0zM12 9v4M12 17h.01',
  close: 'M18 6 6 18M6 6l12 12',
}

export default function Home() {
  const { user } = useAuth()
  const toast = useToast()
  const [names, setNames] = useState(loadSaved)
  const [items, setItems] = useState(null) // null = nothing uploaded yet
  const [editing, setEditing] = useState(null) // key of the item being edited
  const [fileName, setFileName] = useState('')
  const [uploading, setUploading] = useState(false)
  const [dragOver, setDragOver] = useState(false)
  const [skipSignIn, setSkipSignIn] = useState(false) // "Continue without photo and email", this visit only
  const navigate = useNavigate()
  const fileRef = useRef(null)
  const dialogRef = useRef(null)

  // Signed in: show only the usernames saved in the profile (never this browser's guest values).
  // Signed out: go back to this browser's saved values.
  useEffect(() => {
    if (!user) {
      setNames(loadSaved())
      return
    }
    setNames(EMPTY) // clear guest values while the profile loads
    api('/profile')
      .then((p) => setNames({
        githubUsername: p?.githubUsername ?? '',
        leetcodeUsername: p?.leetcodeUsername ?? '',
        codeforcesHandle: p?.codeforcesHandle ?? '',
      }))
      .catch(() => {})
  }, [user])

  const setName = (key) => (e) => {
    const next = { ...names, [key]: e.target.value }
    setNames(next)
    if (!user) localStorage.setItem(STORAGE_KEY, JSON.stringify(next)) // remember guests' values across refreshes
  }

  const upload = async (file) => {
    if (!file) return
    if (!file.name.toLowerCase().endsWith('.pdf')) return toast.error('Please choose a PDF file')
    if (file.size > 5 * 1024 * 1024) return toast.error('File is larger than 5 MB')
    const form = new FormData()
    form.append('file', file)
    setUploading(true)
    try {
      const res = await api('/import/linkedin', { method: 'POST', body: form })
      // Give each item a local key so React can track rows while they are edited or removed.
      setItems(res.items.map((it) => ({ ...it, key: crypto.randomUUID() })))
      setFileName(file.name)
      setEditing(null)
      if (res.warning) toast.error(res.warning)
      else toast.success(`Found ${res.items.length} items`)
    } catch (e) {
      toast.error(e.message)
    } finally {
      setUploading(false)
      fileRef.current.value = '' // allows choosing the same file again
    }
  }

  const updateItem = (key, field, value) =>
    setItems((list) => list.map((it) => (it.key === key ? { ...it, [field]: value } : it)))
  const removeItem = (key) => setItems((list) => list.filter((it) => it.key !== key))
  const addItem = () => {
    const key = crypto.randomUUID()
    setItems((list) => [...(list || []), { key, type: 'EXPERIENCE', title: '', organization: '', location: '', startDate: null, endDate: null, description: '' }])
    setEditing(key)
  }

  // Save the request and let the resume page call the API (it shows the skeleton and caches the result).
  const generate = () => {
    const linkedinItems = (items || [])
      .filter((it) => it.title?.trim()) // the backend needs a title on every item
      .map(({ key, ...it }) => ({ ...it, startDate: it.startDate || null, endDate: it.endDate || null }))
    const blank = (s) => s.trim() || null
    sessionStorage.setItem(REQUEST_KEY, JSON.stringify({
      githubUsername: blank(names.githubUsername),
      leetcodeUsername: blank(names.leetcodeUsername),
      codeforcesHandle: blank(names.codeforcesHandle),
      linkedinItems,
    }))
    navigate('/resume')
  }

  return (
    <section className="space-y-6 py-10 sm:py-14">
      <div className="mx-auto max-w-3xl space-y-6">
      <header className="animate-enter text-center">
        <h1 className="text-3xl font-bold tracking-tight sm:text-[32px]">
          Your coding profile, <span className="text-brand">in one place</span>
        </h1>
        <p className="mx-auto mt-3 max-w-md text-muted">
          Add any of your accounts and your LinkedIn PDF. Everything is optional.
        </p>
      </header>

      {/* Usernames */}
      <Card className="animate-enter">
        <h2 className="text-lg font-semibold">Coding accounts</h2>
        <p className="mt-1 text-xs text-muted">
          {user ? 'Showing the usernames saved to your account.' : 'Saved in this browser as you type.'}
        </p>
        <div className="mt-5 grid gap-4 sm:grid-cols-3">
          <Input label="GitHub" placeholder="octocat" value={names.githubUsername} onChange={setName('githubUsername')} autoComplete="off" />
          <Input label="LeetCode" placeholder="neal_wu" value={names.leetcodeUsername} onChange={setName('leetcodeUsername')} autoComplete="off" />
          <Input label="Codeforces" placeholder="tourist" value={names.codeforcesHandle} onChange={setName('codeforcesHandle')} autoComplete="off" />
        </div>
      </Card>

      {/* LinkedIn upload */}
      <Card className="animate-enter">
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-semibold">LinkedIn profile</h2>
          <button
            type="button"
            onClick={() => dialogRef.current.showModal()}
            aria-label="How to get your LinkedIn PDF"
            className="rounded-full p-1 text-muted transition duration-150 hover:text-accent-2 focus-visible:outline-2 focus-visible:outline-accent"
          >
            <Icon d={ICONS.info} className="h-4 w-4" />
          </button>
        </div>
        {/* A <label> around the hidden file input makes the whole box clickable. */}
        <label
          onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => { e.preventDefault(); setDragOver(false); upload(e.dataTransfer.files[0]) }}
          className={`mt-4 flex cursor-pointer flex-col items-center justify-center gap-2 rounded-card border border-dashed px-4 py-8 text-center transition duration-150 focus-within:border-accent ${dragOver ? 'border-accent bg-accent/5' : 'border-border bg-surface-2 hover:border-accent/50'}`}
        >
          <input ref={fileRef} type="file" accept="application/pdf,.pdf" className="sr-only" onChange={(e) => upload(e.target.files[0])} />
          <span className="text-accent-2"><Icon d={ICONS.upload} className="h-6 w-6" /></span>
          <span className="text-sm font-medium">
            {uploading ? 'Reading your PDF…' : fileName ? `Uploaded ${fileName}. Choose another file?` : 'Drop your LinkedIn PDF here, or click to choose'}
          </span>
          <span className="text-xs text-muted">PDF, up to 5 MB</span>
        </label>

        {/* Review list */}
        {items && (
          <div className="mt-6">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Review {items.length} items</h3>
              <Button variant="ghost" onClick={addItem}><Icon d={ICONS.plus} className="h-4 w-4" /> Add item</Button>
            </div>
            {items.length === 0 && <p className="mt-3 text-sm text-muted">No items. Add one or upload another file.</p>}
            <ul className="mt-3 space-y-2">
              {items.map((it) => (
                <li key={it.key} className="rounded-control border border-border bg-surface-2 p-3">
                  {editing === it.key ? (
                    <ItemEditor item={it} onChange={(f, v) => updateItem(it.key, f, v)} onDone={() => setEditing(null)} />
                  ) : (
                    <div className="flex items-start gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="text-xs text-muted">{TYPES[it.type] || it.type}</p>
                        <p className="truncate text-sm font-medium">{it.title || <span className="text-hard">Missing title</span>}</p>
                        {(it.organization || it.startDate) && (
                          <p className="truncate text-xs text-muted">
                            {[it.organization, [it.startDate, it.endDate || (it.startDate && 'Present')].filter(Boolean).join(' – ')].filter(Boolean).join(' · ')}
                          </p>
                        )}
                      </div>
                      <button type="button" onClick={() => setEditing(it.key)} aria-label="Edit item" className="rounded-control p-2 text-muted hover:bg-surface hover:text-text focus-visible:outline-2 focus-visible:outline-accent">
                        <Icon d={ICONS.edit} className="h-4 w-4" />
                      </button>
                      <button type="button" onClick={() => removeItem(it.key)} aria-label="Remove item" className="rounded-control p-2 text-muted hover:bg-surface hover:text-hard focus-visible:outline-2 focus-visible:outline-accent">
                        <Icon d={ICONS.trash} className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
      </Card>
      </div>

      {/* Profile editor, only for signed-in users. It saves the usernames typed above. */}
      {user && <ProfileSections names={names} />}

      <div className="mx-auto max-w-3xl space-y-6">
      {/* Guest warning, right above Generate. Disappears when signed in. */}
      {!user && !skipSignIn && (
        <div role="alert" className="animate-enter rounded-card border border-medium/40 bg-medium/10 p-4 sm:p-5">
          <div className="flex gap-3">
            <span className="text-medium"><Icon d={ICONS.alert} /></span>
            <p className="text-sm">Without Google sign-in, your photo and email won't appear on your resume.</p>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3 sm:pl-8">
            <GoogleSignIn />
            <Button variant="secondary" onClick={() => setSkipSignIn(true)}>Continue without photo and email</Button>
          </div>
        </div>
      )}

      {/* sticky bottom-4: stays pinned to the bottom of the screen while scrolling, so it's reachable anywhere on the page */}
      <div id="generate" className="sticky bottom-4 z-30 scroll-mb-4">
        <Button onClick={generate} disabled={uploading} className="h-12 w-full text-base shadow-lg shadow-black/40">
          Generate resume
        </Button>
      </div>
      </div>

      {/* Native <dialog>: showModal() adds a backdrop and traps focus; Esc closes it. Clicking the backdrop closes it too. */}
      <dialog
        ref={dialogRef}
        onClick={(e) => e.target === dialogRef.current && dialogRef.current.close()}
        className="m-auto w-[min(92vw,440px)] rounded-card border border-border bg-surface p-0 text-text backdrop:bg-black/60 backdrop:backdrop-blur-sm"
      >
        <div className="p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Get your LinkedIn PDF</h2>
            <button type="button" onClick={() => dialogRef.current.close()} aria-label="Close" className="rounded-control p-1 text-muted hover:text-text focus-visible:outline-2 focus-visible:outline-accent">
              <Icon d={ICONS.close} />
            </button>
          </div>
          <ol className="mt-4 space-y-3">
            {[
              'Open your LinkedIn profile page.',
              'Click the "More" button below your name.',
              'Choose "Save to PDF". LinkedIn downloads the file.',
              'Upload that file here.',
            ].map((step, i) => (
              <li key={i} className="flex gap-3 text-sm">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand font-mono text-xs font-bold text-white">{i + 1}</span>
                <span className="pt-0.5">{step}</span>
              </li>
            ))}
          </ol>
          <Button className="mt-6 w-full" onClick={() => dialogRef.current.close()}>Got it</Button>
        </div>
      </dialog>
    </section>
  )
}

// Inline form for one review item.
function ItemEditor({ item, onChange, onDone }) {
  const set = (field) => (e) => onChange(field, e.target.value)
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div>
        <label className="mb-1.5 block text-sm font-medium" htmlFor={`type-${item.key}`}>Type</label>
        <select
          id={`type-${item.key}`}
          value={item.type}
          onChange={set('type')}
          className="h-10 w-full rounded-control border border-border bg-surface px-3 text-sm text-text outline-none focus:border-accent focus:ring-2 focus:ring-accent/30"
        >
          {Object.entries(TYPES).map(([v, label]) => <option key={v} value={v}>{label}</option>)}
        </select>
      </div>
      <Input label="Title" value={item.title || ''} onChange={set('title')} error={item.title?.trim() ? '' : 'Title is needed'} />
      <Input label="Organization" value={item.organization || ''} onChange={set('organization')} />
      <Input label="Location" value={item.location || ''} onChange={set('location')} />
      <Input label="Start date" type="date" value={item.startDate || ''} onChange={set('startDate')} />
      <Input label="End date (empty = present)" type="date" value={item.endDate || ''} onChange={set('endDate')} />
      <div className="sm:col-span-2">
        <label className="mb-1.5 block text-sm font-medium" htmlFor={`desc-${item.key}`}>Description</label>
        <textarea
          id={`desc-${item.key}`}
          rows={3}
          value={item.description || ''}
          onChange={set('description')}
          className="w-full rounded-control border border-border bg-surface px-3 py-2 text-sm text-text outline-none focus:border-accent focus:ring-2 focus:ring-accent/30"
        />
      </div>
      <div className="sm:col-span-2 flex justify-end">
        <Button variant="secondary" onClick={onDone}>Done</Button>
      </div>
    </div>
  )
}
