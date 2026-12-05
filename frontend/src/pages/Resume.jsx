import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import Button from '../components/Button'
import Card from '../components/Card'
import Skeleton from '../components/Skeleton'
import { useToast } from '../components/Toast'
import { api } from '../lib/api'
import { useAuth } from '../lib/AuthContext'

// The input page saves the request here; we cache the result so a refresh doesn't generate (and save) again.
export const REQUEST_KEY = 'devprofile_resume_request'
const RESULT_KEY = 'devprofile_resume_result'

const PLATFORM_NAMES = { github: 'GitHub', leetcode: 'LeetCode', codeforces: 'Codeforces' }
const PROFILE_URLS = {
  github: (u) => `github.com/${u}`,
  leetcode: (u) => `leetcode.com/u/${u}`,
  codeforces: (u) => `codeforces.com/profile/${u}`,
}
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

// "2024-03-01" -> "Mar 2024". Split the string instead of new Date() to avoid time zone shifts.
const month = (d) => {
  if (!d) return ''
  const [y, m] = d.split('-')
  return `${MONTHS[Number(m) - 1]} ${y}`
}
const dateRange = (it) => (it.startDate ? `${month(it.startDate)} – ${it.endDate ? month(it.endDate) : 'Present'}` : month(it.endDate))

const readJson = (key) => {
  try {
    return JSON.parse(sessionStorage.getItem(key))
  } catch {
    return null
  }
}

const Icon = ({ d, className = 'h-5 w-5' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    <path d={d} />
  </svg>
)
const ICONS = {
  alert: 'M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0zM12 9v4M12 17h.01',
  refresh: 'M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5',
  file: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h5',
  user: 'M20 21a8 8 0 0 0-16 0M12 13a5 5 0 1 0 0-10 5 5 0 0 0 0 10z',
}

export default function Resume() {
  const { user } = useAuth()
  const toast = useToast()
  const [request] = useState(() => readJson(REQUEST_KEY))
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(null) // null = not loaded yet
  const [viewing, setViewing] = useState(null) // saved resume being shown instead of the latest
  const latest = useRef(null)
  const started = useRef(false) // React dev mode runs effects twice; this stops a double POST

  const loadSaved = useCallback(() => {
    api('/resumes').then(setSaved).catch(() => setSaved([]))
  }, [])

  const generate = useCallback(async () => {
    setLoading(true)
    setError('')
    setViewing(null)
    try {
      const res = await api('/resume', { method: 'POST', body: request })
      latest.current = res
      setData(res)
      sessionStorage.setItem(RESULT_KEY, JSON.stringify({ request: JSON.stringify(request), data: res }))
      if (user) loadSaved() // the backend saved a new copy for signed-in users
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }, [request, user, loadSaved])

  // First visit: use the cached result if it was made from the same request, otherwise generate.
  useEffect(() => {
    if (!request || started.current) return
    started.current = true
    const cached = readJson(RESULT_KEY)
    if (cached && cached.request === JSON.stringify(request)) {
      latest.current = cached.data
      setData(cached.data)
    } else {
      generate()
    }
  }, [request, generate])

  useEffect(() => {
    if (user) loadSaved()
    else setSaved(null)
  }, [user, loadSaved])

  const openSaved = async (id) => {
    try {
      const res = await api(`/resumes/${id}`)
      setViewing(res)
      setData(res.data)
    } catch (e) {
      toast.error(e.message)
    }
  }

  const showLatest = () => {
    setViewing(null)
    setData(latest.current)
  }

  if (!request && !viewing) {
    return (
      <section className="mx-auto max-w-5xl py-10 sm:py-14">
        <Card className="animate-enter mx-auto max-w-md text-center">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-surface-2 text-accent-2"><Icon d={ICONS.file} /></span>
          <h1 className="mt-4 text-lg font-semibold">No resume yet</h1>
          <p className="mt-1 text-sm text-muted">Add your accounts or LinkedIn PDF, then generate your resume.</p>
          <Link to="/" className="mt-5 inline-flex h-10 items-center justify-center rounded-control bg-brand px-4 text-sm font-medium text-white transition duration-150 hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
            Go to input page
          </Link>
        </Card>
        {user && saved?.length > 0 && <div className="mx-auto mt-6 max-w-md"><SavedList saved={saved} onOpen={openSaved} activeId={null} /></div>}
      </section>
    )
  }

  const errors = Object.entries(data?.errors || {})

  return (
    <section className="space-y-6 py-10 sm:py-14">
      <header className="animate-enter flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight sm:text-[32px]">Your <span className="text-brand">resume</span></h1>
          <p className="mt-1 text-sm text-muted">
            {viewing ? `Saved resume from ${new Date(viewing.createdAt).toLocaleString()}` : 'One page, ready to read.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          {viewing && request && <Button variant="secondary" onClick={showLatest}>Show latest</Button>}
          <Link to="/" className="inline-flex h-10 items-center rounded-control px-4 text-sm font-medium text-muted transition duration-150 hover:bg-surface-2 hover:text-text focus-visible:outline-2 focus-visible:outline-accent">
            Edit inputs
          </Link>
          {request && (
            <Button onClick={generate} disabled={loading}>
              <Icon d={ICONS.refresh} className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              {loading ? 'Generating…' : 'Regenerate'}
            </Button>
          )}
        </div>
      </header>

      <div className={`grid gap-6 ${user ? 'lg:grid-cols-[1fr_260px]' : ''}`}>
        <div className="min-w-0 space-y-4">
          {/* Platform errors: small notices, the resume still shows */}
          {!loading && errors.length > 0 && (
            <div className="animate-enter space-y-2">
              {errors.map(([id, msg]) => (
                <div key={id} role="status" className="flex items-start gap-2 rounded-control border border-medium/40 bg-medium/10 px-3 py-2 text-sm">
                  <span className="mt-0.5 text-medium"><Icon d={ICONS.alert} className="h-4 w-4" /></span>
                  <span><span className="font-medium">{PLATFORM_NAMES[id] || id}:</span> {msg}. Left out of this resume.</span>
                </div>
              ))}
            </div>
          )}

          {/* Dark canvas that holds the white paper */}
          <div className="rounded-card border border-border bg-surface/60 p-3 sm:p-8">
            {loading ? (
              <PaperSkeleton />
            ) : error ? (
              <div className="mx-auto max-w-sm py-16 text-center">
                <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-hard/10 text-hard"><Icon d={ICONS.alert} /></span>
                <p className="mt-4 font-medium">Could not generate your resume</p>
                <p className="mt-1 text-sm text-muted">{error}</p>
                <Button className="mt-5" onClick={generate}>Try again</Button>
              </div>
            ) : (
              data && <Paper data={data} />
            )}
          </div>
        </div>

        {user && (
          <aside className="animate-enter">
            <SavedList saved={saved} onOpen={openSaved} activeId={viewing?.id} />
          </aside>
        )}
      </div>
    </section>
  )
}

function SavedList({ saved, onOpen, activeId }) {
  return (
    <Card className="p-4 sm:p-5">
      <h2 className="text-sm font-semibold">Saved resumes</h2>
      {saved === null ? (
        <div className="mt-3 space-y-2">
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-9 w-full" />
        </div>
      ) : saved.length === 0 ? (
        <p className="mt-2 text-xs text-muted">Resumes you generate while signed in appear here.</p>
      ) : (
        <ul className="mt-3 max-h-80 space-y-1 overflow-y-auto">
          {saved.map((r) => (
            <li key={r.id}>
              <button
                type="button"
                onClick={() => onOpen(r.id)}
                className={`w-full rounded-control px-3 py-2 text-left text-sm transition duration-150 focus-visible:outline-2 focus-visible:outline-accent ${activeId === r.id ? 'bg-accent/15 text-text' : 'text-muted hover:bg-surface-2 hover:text-text'}`}
              >
                <span className="font-mono text-xs">{new Date(r.createdAt).toLocaleString()}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

function PaperSkeleton() {
  return (
    <div className="mx-auto aspect-[210/297] w-full max-w-[794px] rounded-sm bg-surface-2/60 p-[6%]">
      <div className="flex items-center gap-4">
        <Skeleton className="h-16 w-16 rounded-full bg-border" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-6 w-1/2 bg-border" />
          <Skeleton className="h-3 w-1/3 bg-border" />
        </div>
      </div>
      <div className="mt-8 space-y-3">
        {['w-[90%]', 'w-[75%]', 'w-[85%]', 'w-[60%]', 'w-[80%]', 'w-[70%]'].map((w) => <Skeleton key={w} className={`h-3 bg-border ${w}`} />)}
      </div>
    </div>
  )
}

// Auto-fit limits for the paper font, in cqw (1% of the paper width). On a 210mm A4 page,
// 1.75cqw = 10.5pt (readable max) and 1.0cqw = 6pt (smallest we shrink to before clipping).
const MIN_FONT = 1.0
const MAX_FONT = 1.75

// The paper. Font size is tied to the paper's width (cqw = 1% of the container width) and
// everything inside uses "em", so the whole page scales like a picture and always stays one A4 page.
function Paper({ data }) {
  const paperRef = useRef(null)
  const contentRef = useRef(null)

  // Auto-fit: binary-search the largest font size whose content still fits the fixed A4 height.
  // Short resumes grow (up to MAX_FONT) to fill the page; long ones shrink so nothing is cut off.
  // useLayoutEffect runs before the browser paints, so the user never sees the wrong size.
  useLayoutEffect(() => {
    const paper = paperRef.current
    const content = contentRef.current
    const fit = () => {
      const cs = getComputedStyle(paper)
      const available = paper.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom)
      let lo = MIN_FONT
      let hi = MAX_FONT
      for (let i = 0; i < 10; i++) {
        const mid = (lo + hi) / 2
        paper.style.fontSize = `${mid}cqw`
        if (content.offsetHeight <= available) lo = mid
        else hi = mid
      }
      paper.style.fontSize = `${lo}cqw`
    }
    fit()
    // Re-fit when the paper is resized or when web fonts finish loading (they change text width).
    const observer = new ResizeObserver(fit)
    observer.observe(paper)
    document.fonts?.ready.then(fit)
    return () => observer.disconnect()
  }, [data])

  const platforms = data.platforms || {}
  const items = data.items || []
  const byType = (t) => items.filter((it) => it.type === t)
  const experience = byType('EXPERIENCE').slice(0, 4)
  const education = byType('EDUCATION').slice(0, 3)
  const certs = byType('CERTIFICATION').slice(0, 4)
  const projects = (platforms.github?.projects || []).slice(0, 3)
  // Skills: LinkedIn skills first, then languages from GitHub, without duplicates.
  const skills = [...new Set([...byType('SKILL').map((s) => s.title), ...Object.values(platforms).flatMap((p) => p.topLanguages || [])])].slice(0, 16)
  const bullets = (data.bullets || []).slice(0, 4)
  const name = data.name || Object.values(platforms).find((p) => p.name)?.name || 'Your name'
  const photo = data.photoUrl || null
  const links = Object.entries(platforms).map(([id, p]) => PROFILE_URLS[id]?.(p.username)).filter(Boolean)

  return (
    <div className="@container mx-auto w-full max-w-[794px]">
      <article
        ref={paperRef}
        className="animate-enter aspect-[210/297] w-full overflow-hidden rounded-sm bg-white px-[7%] py-[6%] text-[#1f2330] shadow-[0_10px_40px_rgb(0_0_0/0.45)]"
        style={{ lineHeight: 1.45 }} // font size is set by the auto-fit above
      >
        <div ref={contentRef}>
        {/* Header */}
        <header className="flex items-center gap-[1.4em] border-b border-[#e3e5ec] pb-[1.2em]">
          {photo ? (
            <img src={photo} alt="" referrerPolicy="no-referrer" className="h-[5.5em] w-[5.5em] shrink-0 rounded-full object-cover" />
          ) : (
            // Guests: neutral grey placeholder where the photo goes
            <div className="grid h-[5.5em] w-[5.5em] shrink-0 place-items-center rounded-full bg-[#eceef3] text-[#a3a9b8]">
              <Icon d={ICONS.user} className="h-[2.4em] w-[2.4em]" />
            </div>
          )}
          <div className="min-w-0">
            <h2 className="truncate text-[2.2em] font-bold leading-tight tracking-tight text-[#11141c]">{name}</h2>
            <p className="mt-[0.3em] text-[0.95em] text-[#5a6072]">
              {data.email ? data.email : <span className="inline-block h-[0.9em] w-[12em] rounded-full bg-[#eceef3] align-middle" aria-label="Email hidden" />}
              {links.map((l) => <span key={l}> · {l}</span>)}
            </p>
          </div>
        </header>

        {bullets.length > 0 && (
          <PaperSection title="Highlights">
            <ul className="list-disc space-y-[0.2em] pl-[1.2em]">
              {bullets.map((b, i) => <li key={i}>{b}</li>)}
            </ul>
          </PaperSection>
        )}

        <div className="grid grid-cols-[1fr_32%] gap-[2em]">
          <div className="min-w-0">
            <PaperSection title="Experience" empty={experience.length === 0}>
              {experience.map((it, i) => <Entry key={i} item={it} />)}
            </PaperSection>
            <PaperSection title="Projects" empty={projects.length === 0}>
              {projects.map((p) => (
                <div key={p.name} className="mb-[0.7em]">
                  <p className="font-semibold text-[#11141c]">
                    {p.name}
                    <span className="font-normal text-[#5a6072]">{[p.language, p.stars > 0 && `★ ${p.stars}`].filter(Boolean).map((s) => ` · ${s}`)}</span>
                  </p>
                  {p.description && <p className="line-clamp-2 text-[#3d4252]">{p.description}</p>}
                </div>
              ))}
            </PaperSection>
            <PaperSection title="Education" empty={education.length === 0}>
              {education.map((it, i) => <Entry key={i} item={it} />)}
            </PaperSection>
          </div>

          <div className="min-w-0">
            <PaperSection title="Coding stats" empty={Object.keys(platforms).length === 0}>
              {Object.entries(platforms).map(([id, p]) => <StatBlock key={id} id={id} p={p} />)}
            </PaperSection>
            <PaperSection title="Skills" empty={skills.length === 0}>
              <div className="flex flex-wrap gap-[0.4em]">
                {skills.map((s) => <span key={s} className="rounded-full bg-[#f0f1f5] px-[0.7em] py-[0.15em] text-[0.9em]">{s}</span>)}
              </div>
            </PaperSection>
            {certs.length > 0 && (
              <PaperSection title="Certifications">
                {certs.map((c, i) => (
                  <div key={i} className="mb-[0.5em]">
                    <p className="font-semibold text-[#11141c]">{c.title}</p>
                    <p className="text-[0.9em] text-[#5a6072]">{[c.organization, month(c.startDate)].filter(Boolean).join(' · ')}</p>
                  </div>
                ))}
              </PaperSection>
            )}
          </div>
        </div>
        </div>
      </article>
    </div>
  )
}

// Empty sections show a short "Not added yet" line instead of disappearing.
function PaperSection({ title, empty = false, children }) {
  return (
    <section className="mt-[1.3em]">
      <h3 className="mb-[0.5em] text-[0.85em] font-bold uppercase tracking-[0.12em] text-[#6d28d9]">{title}</h3>
      {empty ? <p className="italic text-[#8a90a0]">Not added yet</p> : children}
    </section>
  )
}

function Entry({ item }) {
  return (
    <div className="mb-[0.8em]">
      <div className="flex items-baseline justify-between gap-[1em]">
        <p className="min-w-0 truncate font-semibold text-[#11141c]">{item.title}</p>
        <p className="shrink-0 text-[0.9em] text-[#5a6072]">{dateRange(item)}</p>
      </div>
      {(item.organization || item.location) && (
        <p className="text-[0.95em] text-[#5a6072]">{[item.organization, item.location].filter(Boolean).join(' · ')}</p>
      )}
      {item.description && <p className="mt-[0.2em] line-clamp-3 whitespace-pre-line text-[#3d4252]">{item.description}</p>}
    </div>
  )
}

function StatBlock({ id, p }) {
  const c = p.competitive
  const rows = id === 'github'
    ? [['Contributions', p.totalContributions], ['Longest streak', `${p.longestStreak} days`], ['Active days', p.activeDays]]
    : [['Solved', c?.solvedCount], c?.rating > 0 && ['Rating', `${c.rating}${c.maxRating > c.rating ? ` (max ${c.maxRating})` : ''}`], c?.rank && ['Rank', c.rank]]
  return (
    <div className="mb-[0.8em]">
      <p className="font-semibold text-[#11141c]">{PLATFORM_NAMES[id] || id} <span className="font-normal text-[#5a6072]">@{p.username}</span></p>
      {rows.filter((r) => r && r[1] != null).map(([label, value]) => (
        <p key={label} className="flex justify-between text-[0.92em]">
          <span className="text-[#5a6072]">{label}</span>
          <span className="font-mono tabular-nums">{value}</span>
        </p>
      ))}
    </div>
  )
}
