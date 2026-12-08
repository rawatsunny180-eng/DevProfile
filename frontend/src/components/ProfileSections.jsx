import { useCallback, useEffect, useId, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Button from './Button'
import Card from './Card'
import Input from './Input'
import Skeleton from './Skeleton'
import { useToast } from './Toast'
import { api } from '../lib/api'
import { useAuth } from '../lib/AuthContext'
import { REQUEST_KEY } from '../pages/Resume'

// Small inline SVG icons (same style as the Resume page).
const Icon = ({ d, className = 'h-4 w-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    <path d={d} />
  </svg>
)
const ICONS = {
  up: 'M18 15l-6-6-6 6',
  down: 'M6 9l6 6 6-6',
  left: 'M15 18l-6-6 6-6',
  right: 'M9 18l6-6-6-6',
  edit: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z',
  trash: 'M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6',
  x: 'M18 6 6 18M6 6l12 12',
  plus: 'M12 5v14M5 12h14',
  file: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6',
}

// The usernames are not here: they are typed in the "Coding accounts" card at the top of Home.
const EMPTY_PROFILE = { headline: '', summary: '', phone: '', location: '', languages: '', interests: '' }

// Labels for the three timeline sections. "org" is the label for the organization field.
const TIMELINES = [
  { type: 'EXPERIENCE', title: 'Experience', item: 'role', titleLabel: 'Job title', org: 'Company', titlePh: 'Backend Engineer Intern', orgPh: 'Razorpay' },
  { type: 'EDUCATION', title: 'Education', item: 'education', titleLabel: 'Degree', org: 'School', titlePh: 'B.Tech, Computer Science', orgPh: 'IIT Delhi' },
  { type: 'CERTIFICATION', title: 'Certifications', item: 'certification', titleLabel: 'Certificate', org: 'Issuer', titlePh: 'AWS Cloud Practitioner', orgPh: 'Amazon Web Services' },
  { type: 'ACHIEVEMENT', title: 'Achievements', item: 'achievement', titleLabel: 'Title', org: 'Organization or event', titlePh: 'Winner, Smart India Hackathon', orgPh: 'Ministry of Education' },
]

// Items with the same sortOrder keep their creation order (lower id first).
const byOrder = (a, b) => a.sortOrder - b.sortOrder || a.id - b.id

// The backend's PUT /api/items/{id} wants the full item, not just the changed field.
const toRequest = (item) => ({
  type: item.type, title: item.title, organization: item.organization || null, location: item.location || null,
  startDate: item.startDate || null, endDate: item.endDate || null, description: item.description || null,
  grade: item.grade || null, sortOrder: item.sortOrder,
})

const monthYear = (d) => (d ? new Date(`${d}T00:00:00`).toLocaleDateString(undefined, { month: 'short', year: 'numeric' }) : '')

function Textarea({ label, className = '', ...props }) {
  const id = useId()
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">{label}</label>
      <textarea
        id={id}
        rows={4}
        className="w-full resize-y rounded-control border border-border bg-surface-2 px-3 py-2 text-sm text-text placeholder:text-muted outline-none transition duration-150 focus:border-accent focus:ring-2 focus:ring-accent/30"
        {...props}
      />
    </div>
  )
}

// Square icon-only button with an accessible label.
function IconButton({ icon, label, className = '', ...props }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`grid h-8 w-8 place-items-center rounded-control text-muted transition duration-150 hover:bg-surface-2 hover:text-text focus-visible:outline-2 focus-visible:outline-accent disabled:pointer-events-none disabled:opacity-30 ${className}`}
      {...props}
    >
      <Icon d={ICONS[icon]} />
    </button>
  )
}

// The signed-in part of the Home page. `names` are the usernames from Home's "Coding accounts" card.
export default function ProfileSections({ names }) {
  const { user, signOut } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [profile, setProfile] = useState(null) // null = still loading
  const [items, setItems] = useState([])
  const [saved, setSaved] = useState([])
  const [savingProfile, setSavingProfile] = useState(false)

  useEffect(() => {
    if (!user) return
    // Load everything at once; Promise.all waits for all three requests.
    Promise.all([api('/profile'), api('/items'), api('/resumes')])
      .then(([p, i, r]) => {
        // Replace nulls from the backend with '' so the inputs stay "controlled".
        setProfile(Object.fromEntries(Object.keys(EMPTY_PROFILE).map((k) => [k, p?.[k] ?? ''])))
        setItems(i)
        setSaved(r)
      })
      .catch((e) => {
        toast.error(e.message)
        setProfile(EMPTY_PROFILE)
      })
  }, [user, toast])

  const saveProfile = async (e) => {
    e.preventDefault() // stop the browser from reloading the page on form submit
    setSavingProfile(true)
    try {
      // Merge in the usernames from the top card so they are saved too.
      await api('/profile', { method: 'PUT', body: { ...profile, ...names } })
      toast.success('Profile saved')
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSavingProfile(false)
    }
  }

  // ---- items (each change is saved right away) ----
  const ofType = useCallback((type) => items.filter((i) => i.type === type).sort(byOrder), [items])

  const addItem = async (type, fields) => {
    const list = ofType(type)
    const sortOrder = list.length ? list[list.length - 1].sortOrder + 1 : 0 // new items go last
    const created = await api('/items', { method: 'POST', body: toRequest({ ...fields, type, sortOrder }) })
    setItems((all) => [...all, created])
  }

  const updateItem = async (item) => {
    const updated = await api(`/items/${item.id}`, { method: 'PUT', body: toRequest(item) })
    setItems((all) => all.map((i) => (i.id === updated.id ? updated : i)))
  }

  const deleteItem = async (item) => {
    try {
      await api(`/items/${item.id}`, { method: 'DELETE' })
      setItems((all) => all.filter((i) => i.id !== item.id))
      toast.success('Deleted')
    } catch (e) {
      toast.error(e.message)
    }
  }

  // Move one item up (-1) or down (+1): swap it, then number the whole list 0..n-1 and save the ones that changed.
  const moveItem = async (item, dir) => {
    const list = ofType(item.type)
    const from = list.findIndex((i) => i.id === item.id)
    const to = from + dir
    if (to < 0 || to >= list.length) return
    const swapped = [...list]
    ;[swapped[from], swapped[to]] = [swapped[to], swapped[from]]
    const renumbered = swapped.map((i, idx) => ({ ...i, sortOrder: idx }))
    // Only save items whose number actually changed.
    const changed = renumbered.filter((r) => r.sortOrder !== list.find((i) => i.id === r.id).sortOrder)
    // Update the screen first so it feels instant, then save.
    setItems((all) => all.map((i) => renumbered.find((r) => r.id === i.id) || i))
    try {
      await Promise.all(changed.map((i) => api(`/items/${i.id}`, { method: 'PUT', body: toRequest(i) })))
    } catch (e) {
      toast.error(e.message)
    }
  }

  const deleteResume = async (id) => {
    try {
      await api(`/resumes/${id}`, { method: 'DELETE' })
      setSaved((list) => list.filter((r) => r.id !== id))
      toast.success('Saved resume deleted')
    } catch (e) {
      toast.error(e.message)
    }
  }

  const deleteAccount = async () => {
    try {
      await api('/me', { method: 'DELETE' })
      sessionStorage.removeItem(REQUEST_KEY) // don't regenerate a resume for a deleted account
      window.google?.accounts.id.disableAutoSelect() // stop Google from signing straight back in
      signOut()
      toast.success('Your data was deleted')
      navigate('/')
    } catch (e) {
      toast.error(e.message)
    }
  }

  if (!profile) return <PageSkeleton />

  const set = (key) => (e) => setProfile((p) => ({ ...p, [key]: e.target.value }))

  return (
    <section className="pt-4">
      <h2 className="animate-enter text-[28px] font-bold tracking-tight sm:text-[32px]">Profile</h2>
      <p className="mt-1 text-sm text-muted">Everything here is used when your resume is generated.</p>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        {/* Left: editors */}
        <div className="flex min-w-0 flex-col gap-6">
          <Card className="animate-enter">
            <form onSubmit={saveProfile}>
              <h2 className="text-lg font-semibold">Basic info</h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <p className="mb-1.5 text-sm font-medium">Name</p>
                  <p className="flex h-10 items-center rounded-control border border-border bg-surface-2/50 px-3 text-sm">{user.name || user.email}</p>
                  <p className="mt-1.5 text-xs text-muted">From your Google account.</p>
                </div>
                <Input label="Headline" className="sm:col-span-2" value={profile.headline} onChange={set('headline')} maxLength={255} placeholder="Full-stack developer · Java, React" />
                <Textarea label="Summary" className="sm:col-span-2" value={profile.summary} onChange={set('summary')} maxLength={5000} placeholder="Two or three lines about what you build and what you are looking for." />
                <Input label="Phone" value={profile.phone} onChange={set('phone')} maxLength={50} placeholder="+91 98765 43210" />
                <Input label="Location" value={profile.location} onChange={set('location')} maxLength={255} placeholder="Bengaluru, India" />
                {/* Shown on the resume under "Additional Information". Both optional. */}
                <Input label="Languages" value={profile.languages} onChange={set('languages')} maxLength={200} placeholder="English (Fluent), Hindi (Fluent)" />
                <Input label="Interests" value={profile.interests} onChange={set('interests')} maxLength={200} placeholder="Drawing, Football" />
              </div>
              <div className="mt-5 flex justify-end">
                <Button type="submit" disabled={savingProfile}>{savingProfile ? 'Saving…' : 'Save profile'}</Button>
              </div>
            </form>
          </Card>

          {TIMELINES.map((t, idx) => (
            <TimelineSection
              key={t.type}
              config={t}
              items={ofType(t.type)}
              onAdd={(fields) => addItem(t.type, fields)}
              onUpdate={updateItem}
              onDelete={deleteItem}
              onMove={moveItem}
              delay={(idx + 1) * 60}
            />
          ))}

          <SkillsSection items={ofType('SKILL')} onAdd={(title) => addItem('SKILL', { title })} onUpdate={updateItem} onDelete={deleteItem} onMove={moveItem} />

          <DangerZone onConfirm={deleteAccount} />
        </div>

        {/* Right: live preview and saved resumes. Sticky on desktop so it stays in view while editing. */}
        <div className="flex min-w-0 flex-col gap-6 lg:sticky lg:top-24 lg:self-start">
          <PreviewCard user={user} profile={profile} names={names} items={items} ofType={ofType} />
          <SavedResumes saved={saved} onDelete={deleteResume} />
        </div>
      </div>
    </section>
  )
}

function PageSkeleton() {
  return (
    <section className="pt-4">
      <Skeleton className="h-8 w-40" />
      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex flex-col gap-6">
          <Skeleton className="h-80 rounded-card" />
          <Skeleton className="h-48 rounded-card" />
        </div>
        <Skeleton className="h-72 rounded-card" />
      </div>
    </section>
  )
}

// Add/edit form for experience, education, certifications and achievements.
function ItemForm({ config, initial, onSave, onCancel }) {
  const [f, setF] = useState({ title: '', organization: '', location: '', startDate: '', endDate: '', description: '', grade: '', ...initial })
  const edu = config.type === 'EDUCATION' // education: no Start field, plus a Grade field
  const ach = config.type === 'ACHIEVEMENT' // achievement: one month/year date (kept in startDate), no location
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (key) => (e) => setF((x) => ({ ...x, [key]: e.target.value }))

  const submit = async (e) => {
    e.preventDefault()
    if (!f.title.trim()) return setError(`${config.titleLabel} is required`)
    // Skipped for education: an imported start date may be stored but is hidden, so the error would be confusing.
    if (!edu && !ach && f.startDate && f.endDate && f.endDate < f.startDate) return setError('End date is before start date')
    setBusy(true)
    try {
      await onSave({ ...f, title: f.title.trim() })
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="animate-enter rounded-control border border-border bg-surface-2/40 p-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label={config.titleLabel} value={f.title} onChange={set('title')} maxLength={255} placeholder={config.titlePh} autoFocus />
        <Input label={config.org} value={f.organization || ''} onChange={set('organization')} maxLength={255} placeholder={config.orgPh} />
        {ach ? (
          // type="month" gives "2024-03"; the backend wants a full date, so the 1st of the month is saved.
          <Input label="Date" type="month" value={f.startDate?.slice(0, 7) || ''} onChange={(e) => setF((x) => ({ ...x, startDate: e.target.value ? `${e.target.value}-01` : '' }))} />
        ) : edu ? (
          <>
            <div className="grid grid-cols-2 gap-3">
              <Input label="Location" value={f.location || ''} onChange={set('location')} maxLength={255} placeholder="Remote" />
              <Input label="Grade" value={f.grade || ''} onChange={set('grade')} maxLength={50} placeholder="CGPA 8.2 or 86%" />
            </div>
            <Input label="End" type="date" value={f.endDate || ''} onChange={set('endDate')} />
          </>
        ) : (
          <>
            <Input label="Location" value={f.location || ''} onChange={set('location')} maxLength={255} placeholder="Remote" />
            <div className="grid grid-cols-2 gap-3">
              <Input label="Start" type="date" value={f.startDate || ''} onChange={set('startDate')} />
              <Input label="End" type="date" value={f.endDate || ''} onChange={set('endDate')} />
            </div>
          </>
        )}
        <Textarea label="Description" className="sm:col-span-2" rows={3} value={f.description || ''} onChange={set('description')} maxLength={5000} placeholder="What you did and the impact, one point per line." />
      </div>
      {!ach && <p className="mt-2 text-xs text-muted">Leave End empty if it is ongoing.</p>}
      {error && <p className="mt-2 text-xs text-hard">{error}</p>}
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="ghost" onClick={onCancel}>Cancel</Button>
        <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save'}</Button>
      </div>
    </form>
  )
}

function TimelineSection({ config, items, onAdd, onUpdate, onDelete, onMove, delay }) {
  const toast = useToast()
  const [editing, setEditing] = useState(null) // item id being edited, 'new' for the add form, or null

  return (
    <Card className="animate-enter" style={{ animationDelay: `${delay}ms` }}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">{config.title}</h2>
        {editing !== 'new' && (
          <Button variant="secondary" onClick={() => setEditing('new')}><Icon d={ICONS.plus} /> Add</Button>
        )}
      </div>

      {editing === 'new' && (
        <div className="mt-4">
          <ItemForm
            config={config}
            onCancel={() => setEditing(null)}
            onSave={async (fields) => {
              await onAdd(fields)
              setEditing(null)
              toast.success(`${config.title} added`)
            }}
          />
        </div>
      )}

      {items.length === 0 && editing !== 'new' ? (
        <p className="mt-4 rounded-control border border-dashed border-border p-6 text-center text-sm text-muted">
          No {config.item} added yet. Click Add to create one.
        </p>
      ) : (
        // Timeline: a vertical line on the left (border-l) with a dot per item.
        <ol className="mt-5 border-l border-border pl-5">
          {items.map((item, idx) => (
            <li key={item.id} className="relative pb-5 last:pb-0">
              <span className="absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full bg-brand ring-4 ring-surface" />
              {editing === item.id ? (
                <ItemForm
                  config={config}
                  initial={item}
                  onCancel={() => setEditing(null)}
                  onSave={async (fields) => {
                    await onUpdate({ ...item, ...fields })
                    setEditing(null)
                    toast.success('Saved')
                  }}
                />
              ) : (
                <div className="flex gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{item.title}</p>
                    {(item.organization || item.location || item.grade) && (
                      <p className="text-sm text-muted">{[item.organization, item.location, item.grade].filter(Boolean).join(' · ')}</p>
                    )}
                    {/* Education shows only End, since its Start field is hidden. */}
                    {item.type === 'ACHIEVEMENT' ? item.startDate && (
                      <p className="mt-0.5 font-mono text-xs text-muted">{monthYear(item.startDate)}</p>
                    ) : item.type === 'EDUCATION' ? item.endDate && (
                      <p className="mt-0.5 font-mono text-xs text-muted">{monthYear(item.endDate)}</p>
                    ) : (item.startDate || item.endDate) && (
                      <p className="mt-0.5 font-mono text-xs text-muted">
                        {monthYear(item.startDate) || '?'} – {item.endDate ? monthYear(item.endDate) : 'Present'}
                      </p>
                    )}
                    {item.description && <p className="mt-2 whitespace-pre-line text-sm text-text/90">{item.description}</p>}
                  </div>
                  <div className="flex shrink-0 flex-col items-center sm:flex-row sm:items-start">
                    <IconButton icon="up" label="Move up" disabled={idx === 0} onClick={() => onMove(item, -1)} />
                    <IconButton icon="down" label="Move down" disabled={idx === items.length - 1} onClick={() => onMove(item, 1)} />
                    <IconButton icon="edit" label="Edit" onClick={() => setEditing(item.id)} />
                    <IconButton icon="trash" label="Delete" className="hover:text-hard" onClick={() => onDelete(item)} />
                  </div>
                </div>
              )}
            </li>
          ))}
        </ol>
      )}
    </Card>
  )
}

// Skills are chips: type and press Enter to add, click a chip's name to edit it, arrows to reorder.
function SkillsSection({ items, onAdd, onUpdate, onDelete, onMove }) {
  const toast = useToast()
  const [text, setText] = useState('')
  const [editingItem, setEditingItem] = useState(null)
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    const title = text.trim()
    if (!title) return
    setBusy(true)
    try {
      if (editingItem) await onUpdate({ ...editingItem, title })
      else await onAdd(title)
      setText('')
      setEditingItem(null)
    } catch (err) {
      toast.error(err.message)
    } finally {
      setBusy(false)
    }
  }

  const startEdit = (item) => {
    setEditingItem(item)
    setText(item.title)
  }

  return (
    <Card className="animate-enter" style={{ animationDelay: '240ms' }}>
      <h2 className="text-lg font-semibold">Skills</h2>
      {/* flex-wrap: on phones the buttons drop below the input instead of squeezing it */}
      <form onSubmit={submit} className="mt-4 flex flex-wrap items-end gap-2">
        <Input label={editingItem ? `Edit "${editingItem.title}"` : 'Add a skill'} className="min-w-[12rem] flex-1" value={text} onChange={(e) => setText(e.target.value)} maxLength={255} placeholder="Spring Boot" />
        <Button type="submit" disabled={busy || !text.trim()}>{editingItem ? 'Update' : 'Add'}</Button>
        {editingItem && <Button variant="ghost" onClick={() => { setEditingItem(null); setText('') }}>Cancel</Button>}
      </form>

      {items.length === 0 ? (
        <p className="mt-4 text-sm text-muted">No skills yet. Add languages, frameworks and tools you use.</p>
      ) : (
        <ul className="mt-4 flex flex-wrap gap-2">
          {items.map((item, idx) => (
            <li
              key={item.id}
              className={`flex items-center rounded-full border bg-surface-2 py-0.5 pl-1 pr-1 text-sm ${editingItem?.id === item.id ? 'border-accent' : 'border-border'}`}
            >
              <IconButton icon="left" label={`Move ${item.title} left`} className="h-6 w-6" disabled={idx === 0} onClick={() => onMove(item, -1)} />
              <button type="button" onClick={() => startEdit(item)} className="rounded px-1 hover:text-accent-2 focus-visible:outline-2 focus-visible:outline-accent" title="Edit">
                {item.title}
              </button>
              <IconButton icon="right" label={`Move ${item.title} right`} className="h-6 w-6" disabled={idx === items.length - 1} onClick={() => onMove(item, 1)} />
              <IconButton icon="x" label={`Delete ${item.title}`} className="h-6 w-6 hover:text-hard" onClick={() => onDelete(item)} />
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

function DangerZone({ onConfirm }) {
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)

  const confirm = async () => {
    setBusy(true)
    await onConfirm()
    setBusy(false)
  }

  return (
    <Card className="border-hard/30 hover:border-hard/50 hover:shadow-none">
      <h2 className="text-lg font-semibold">Delete my data</h2>
      <p className="mt-1 text-sm text-muted">Removes your account, profile, timeline, skills and saved resumes. This cannot be undone.</p>
      {confirming ? (
        <div role="alertdialog" aria-label="Confirm delete" className="animate-enter mt-4 rounded-control border border-hard/40 bg-hard/10 p-4">
          <p className="text-sm font-medium">Are you sure? Everything will be deleted and you will be signed out.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => setConfirming(false)} disabled={busy}>Cancel</Button>
            <Button className="!bg-hard !bg-none" onClick={confirm} disabled={busy}>{busy ? 'Deleting…' : 'Yes, delete everything'}</Button>
          </div>
        </div>
      ) : (
        <Button variant="secondary" className="mt-4 text-hard hover:!border-hard/60" onClick={() => setConfirming(true)}>
          <Icon d={ICONS.trash} /> Delete my data
        </Button>
      )}
    </Card>
  )
}

// Updates live as the form on the left changes (it reads the same state).
function PreviewCard({ user, profile, names, items, ofType }) {
  const skills = ofType('SKILL')
  const counts = TIMELINES.map((t) => ({ label: t.title, n: items.filter((i) => i.type === t.type).length }))
  const handles = [
    ['GitHub', names.githubUsername],
    ['LeetCode', names.leetcodeUsername],
    ['Codeforces', names.codeforcesHandle],
  ].filter(([, v]) => v)

  return (
    <Card className="animate-enter">
      <p className="text-xs font-medium uppercase tracking-wider text-muted">Live preview</p>
      <div className="mt-4 flex items-center gap-3">
        {user.pictureUrl ? (
          <img src={user.pictureUrl} alt="" referrerPolicy="no-referrer" className="h-12 w-12 rounded-full border border-border" />
        ) : (
          <span className="grid h-12 w-12 place-items-center rounded-full bg-surface-2 font-semibold">{(user.name || user.email || '?')[0].toUpperCase()}</span>
        )}
        <div className="min-w-0">
          <p className="truncate font-semibold">{user.name || user.email}</p>
          <p className="truncate text-sm text-muted">{profile.headline || 'Add a headline'}</p>
        </div>
      </div>
      {(profile.location || profile.phone) && (
        <p className="mt-3 text-xs text-muted">{[profile.location, profile.phone].filter(Boolean).join(' · ')}</p>
      )}
      {profile.summary && <p className="mt-3 line-clamp-4 text-sm text-text/90">{profile.summary}</p>}
      {handles.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {handles.map(([name, v]) => (
            <span key={name} className="rounded-full border border-border px-2 py-0.5 font-mono text-xs text-muted">{name}: <span className="text-accent-2">{v}</span></span>
          ))}
        </div>
      )}
      <div className="mt-4 grid grid-cols-3 gap-2 border-t border-border pt-4 text-center">
        {counts.map((c) => (
          <div key={c.label}>
            <p className="font-mono text-xl font-bold tabular-nums">{c.n}</p>
            <p className="text-xs text-muted">{c.label}</p>
          </div>
        ))}
      </div>
      {skills.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-1.5">
          {skills.slice(0, 12).map((s) => (
            <span key={s.id} className="rounded-full bg-accent/15 px-2 py-0.5 text-xs text-text">{s.title}</span>
          ))}
          {skills.length > 12 && <span className="px-1 text-xs text-muted">+{skills.length - 12}</span>}
        </div>
      )}
    </Card>
  )
}

function SavedResumes({ saved, onDelete }) {
  return (
    <Card className="animate-enter" style={{ animationDelay: '60ms' }}>
      <h2 className="text-lg font-semibold">Saved resumes</h2>
      {saved.length === 0 ? (
        <div className="mt-4 text-center">
          <span className="mx-auto grid h-10 w-10 place-items-center rounded-full bg-surface-2 text-accent-2"><Icon d={ICONS.file} className="h-5 w-5" /></span>
          <p className="mt-2 text-sm text-muted">No saved resumes yet. Each resume you generate is saved here.</p>
          <a href="#generate" className="mt-3 inline-block text-sm font-medium text-accent-2 hover:underline">Generate one</a>
        </div>
      ) : (
        <ul className="mt-3 divide-y divide-border">
          {saved.map((r) => (
            <li key={r.id} className="flex items-center gap-2 py-2.5">
              <span className="min-w-0 flex-1 truncate font-mono text-sm">{new Date(r.createdAt).toLocaleString()}</span>
              <Link
                to={`/resume?saved=${r.id}`}
                className="rounded-control px-2.5 py-1.5 text-sm font-medium text-accent-2 transition duration-150 hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-accent"
              >
                View
              </Link>
              <IconButton icon="trash" label="Delete saved resume" className="hover:text-hard" onClick={() => onDelete(r.id)} />
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
