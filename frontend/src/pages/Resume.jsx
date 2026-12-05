import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Button from '../components/Button'
import Card from '../components/Card'
import Skeleton from '../components/Skeleton'
import { useToast } from '../components/Toast'
import { api } from '../lib/api'
import { useAuth } from '../lib/AuthContext'
import { ALL_SECTIONS_ON, PLATFORM_NAMES, SECTIONS, buildResume, dateRange, month } from '../lib/resumeData'

// The input page saves the request here; we cache the result so a refresh doesn't generate (and save) again.
export const REQUEST_KEY = 'devprofile_resume_request'
const RESULT_KEY = 'devprofile_resume_result'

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
  download: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3',
}
const TEMPLATES = [['classic', 'Classic'], ['modern', 'Modern']]

export default function Resume() {
  const { user } = useAuth()
  const toast = useToast()
  const [request] = useState(() => readJson(REQUEST_KEY))
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(null) // null = not loaded yet
  const [viewing, setViewing] = useState(null) // saved resume being shown instead of the latest
  const [template, setTemplate] = useState('classic') // template 1 is the default
  const [sections, setSections] = useState(ALL_SECTIONS_ON) // { experience: true, ... }
  const [downloading, setDownloading] = useState(false)
  const latest = useRef(null)
  const started = useRef(false) // React dev mode runs effects twice; this stops a double POST
  const [params, setParams] = useSearchParams()
  const savedParam = params.get('saved') // /resume?saved=12 opens saved resume 12 (link from the Profile page)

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
    } else if (!savedParam) {
      generate() // don't generate a new one when the user came to look at a saved resume
    }
  }, [request, generate, savedParam])

  useEffect(() => {
    if (user) loadSaved()
    else setSaved(null)
  }, [user, loadSaved])

  const openSaved = useCallback(async (id) => {
    try {
      const res = await api(`/resumes/${id}`)
      setViewing(res)
      setData(res.data)
    } catch (e) {
      toast.error(e.message)
      setParams({}, { replace: true }) // e.g. it was deleted: drop the bad ?saved= from the URL
    }
  }, [toast, setParams])

  useEffect(() => {
    if (user && savedParam) openSaved(savedParam)
  }, [user, savedParam, openSaved])

  const downloadPdf = async () => {
    setDownloading(true)
    try {
      // Dynamic import: the PDF library is only downloaded the first time someone clicks this button.
      const { downloadResumePdf } = await import('../components/ResumePdf')
      await downloadResumePdf(data, template, sections)
      toast.success('PDF downloaded')
    } catch (e) {
      toast.error(`Could not create the PDF: ${e.message}`)
    } finally {
      setDownloading(false)
    }
  }

  const showLatest = () => {
    setViewing(null)
    setData(latest.current)
  }

  if (!request && !viewing && !(savedParam && user)) {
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
  // Nothing came back at all (no inputs, or every platform failed): explain instead of showing an empty page silently.
  const isEmpty = data && Object.keys(data.platforms || {}).length === 0 && (data.items || []).length === 0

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
          <Button variant="secondary" onClick={downloadPdf} disabled={!data || loading || !!error || downloading}>
            <Icon d={ICONS.download} className="h-4 w-4" />
            {downloading ? 'Preparing…' : 'Download PDF'}
          </Button>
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

          {!loading && !error && isEmpty && (
            <div role="status" className="animate-enter flex flex-wrap items-center gap-3 rounded-control border border-border bg-surface-2 px-4 py-3 text-sm">
              <span className="text-accent-2"><Icon d={ICONS.file} className="h-4 w-4" /></span>
              <span className="min-w-0 flex-1">Your resume is empty for now. Add a username or your LinkedIn PDF to fill it in.</span>
              <Link to="/" className="font-medium text-accent-2 hover:underline focus-visible:outline-2 focus-visible:outline-accent">Add details</Link>
            </div>
          )}

          <ResumeControls template={template} onTemplate={setTemplate} sections={sections} onSections={setSections} />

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
              data && <Paper data={data} template={template} sections={sections} />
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

// Template switcher and section on/off chips. Both the preview and the PDF follow these.
function ResumeControls({ template, onTemplate, sections, onSections }) {
  return (
    <Card className="animate-enter flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:p-5">
      <div className="flex shrink-0 rounded-control border border-border bg-surface-2 p-1" role="radiogroup" aria-label="Template">
        {TEMPLATES.map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={template === id}
            onClick={() => onTemplate(id)}
            className={`rounded-[8px] px-3 py-1.5 text-sm font-medium transition duration-150 focus-visible:outline-2 focus-visible:outline-accent ${template === id ? 'bg-brand text-white' : 'text-muted hover:text-text'}`}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2" aria-label="Sections">
        {SECTIONS.map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-pressed={sections[key]}
            // Copy the object with one key flipped; React needs a new object to notice the change.
            onClick={() => onSections({ ...sections, [key]: !sections[key] })}
            className={`rounded-full border px-3 py-1 text-xs font-medium transition duration-150 focus-visible:outline-2 focus-visible:outline-accent ${sections[key] ? 'border-accent/60 bg-accent/15 text-text' : 'border-border text-muted line-through hover:text-text'}`}
          >
            {label}
          </button>
        ))}
      </div>
    </Card>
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
function Paper({ data, template, sections }) {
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
  }, [data, template, sections]) // template and toggles change the content height too

  const r = buildResume(data)
  const modern = template === 'modern'
  const side = sideBlocks(r, sections, modern)
  const main = {
    summary: r.summary && (
      <PaperSection title="Summary">
        <p className="whitespace-pre-line text-[#3d4252]">{r.summary}</p>
      </PaperSection>
    ),
    highlights: sections.highlights && r.bullets.length > 0 && (
      <PaperSection title="Highlights">
        <ul className="list-disc space-y-[0.2em] pl-[1.2em]">
          {r.bullets.map((b, i) => <li key={i}>{b}</li>)}
        </ul>
      </PaperSection>
    ),
    experience: sections.experience && (
      <PaperSection title="Experience" empty={r.experience.length === 0}>
        {r.experience.map((it, i) => <Entry key={i} item={it} />)}
      </PaperSection>
    ),
    projects: sections.projects && (
      <PaperSection title="Projects" empty={r.projects.length === 0}>
        {r.projects.map((p) => (
          <div key={p.name} className="mb-[0.7em]">
            <p className="font-semibold text-[#11141c]">
              {p.name}
              <span className="font-normal text-[#5a6072]">{[p.language, p.stars > 0 && `★ ${p.stars}`].filter(Boolean).map((x) => ` · ${x}`)}</span>
            </p>
            {p.description && <p className="line-clamp-2 text-[#3d4252]">{p.description}</p>}
          </div>
        ))}
      </PaperSection>
    ),
    education: sections.education && (
      <PaperSection title="Education" empty={r.education.length === 0}>
        {r.education.map((it, i) => <Entry key={i} item={it} />)}
      </PaperSection>
    ),
  }

  return (
    <div className="@container mx-auto w-full max-w-[794px]">
      <article
        ref={paperRef}
        className={`animate-enter aspect-[210/297] w-full overflow-hidden rounded-sm text-[#1f2330] shadow-[0_10px_40px_rgb(0_0_0/0.45)] ${modern ? 'py-[5%]' : 'bg-white px-[7%] py-[6%]'}`}
        // Modern: a hard-stop gradient paints the dark sidebar the full page height, so the
        // content itself stays as tall as its text and the auto-fit keeps working.
        style={{ lineHeight: 1.45, background: modern ? 'linear-gradient(to right, #11141c 34%, #ffffff 34%)' : undefined }}
      >
        {modern ? (
          <div ref={contentRef} className="grid grid-cols-[34%_1fr]">
            <div className="min-w-0 px-[2.2em] text-[#c9cedb]">
              <div className="mb-[1.4em] h-[0.35em] w-[4em] rounded-full bg-brand" />
              <PhotoOrPlaceholder photo={r.photo} dark />
              <h2 className="mt-[0.8em] text-[1.8em] font-bold leading-tight tracking-tight text-white">{r.name}</h2>
              {r.headline && <p className="mt-[0.2em] text-[1.05em] font-medium text-[#c9cedb]">{r.headline}</p>}
              <div className="mt-[0.4em] space-y-[0.1em] text-[0.9em] break-all">
                {r.email ? <p>{r.email}</p> : <span className="inline-block h-[0.9em] w-[10em] rounded-full bg-[#232838] align-middle" aria-label="Email hidden" />}
                {r.links.map((l) => <p key={l} className="text-[#8d95aa]">{l}</p>)}
              </div>
              {side.stats}
              {side.skills}
              {side.certifications}
            </div>
            <div className="min-w-0 px-[2.6em]">
              {main.summary}
              {main.highlights}
              {main.experience}
              {main.projects}
              {main.education}
            </div>
          </div>
        ) : (
          <div ref={contentRef}>
            <header className="flex items-center gap-[1.4em] border-b border-[#e3e5ec] pb-[1.2em]">
              <PhotoOrPlaceholder photo={r.photo} />
              <div className="min-w-0">
                <h2 className="truncate text-[2.2em] font-bold leading-tight tracking-tight text-[#11141c]">{r.name}</h2>
                {r.headline && <p className="mt-[0.2em] text-[1.05em] font-medium text-[#5a6072]">{r.headline}</p>}
                <p className="mt-[0.3em] text-[0.95em] text-[#5a6072]">
                  {r.email ? r.email : <span className="inline-block h-[0.9em] w-[12em] rounded-full bg-[#eceef3] align-middle" aria-label="Email hidden" />}
                  {r.links.map((l) => <span key={l}> · {l}</span>)}
                </p>
              </div>
            </header>
            {main.summary}
            {main.highlights}
            <div className="grid grid-cols-[1fr_32%] gap-[2em]">
              <div className="min-w-0">
                {main.experience}
                {main.projects}
                {main.education}
              </div>
              <div className="min-w-0">
                {side.stats}
                {side.skills}
                {side.certifications}
              </div>
            </div>
          </div>
        )}
      </article>
    </div>
  )
}

function PhotoOrPlaceholder({ photo, dark = false }) {
  if (photo) return <img src={photo} alt="" referrerPolicy="no-referrer" className="h-[5.5em] w-[5.5em] shrink-0 rounded-full object-cover" />
  // Guests: neutral grey placeholder where the photo goes
  return (
    <div className={`grid h-[5.5em] w-[5.5em] shrink-0 place-items-center rounded-full ${dark ? 'bg-[#232838] text-[#8d95aa]' : 'bg-[#eceef3] text-[#a3a9b8]'}`}>
      <Icon d={ICONS.user} className="h-[2.4em] w-[2.4em]" />
    </div>
  )
}

// Stats, skills and certifications: right column in Classic, dark sidebar in Modern.
function sideBlocks(r, sections, dark) {
  return {
    stats: sections.stats && (
      <PaperSection title="Coding stats" empty={r.stats.length === 0} dark={dark}>
        {r.stats.map((st) => <StatBlock key={st.id} st={st} dark={dark} />)}
      </PaperSection>
    ),
    skills: sections.skills && (
      <PaperSection title="Skills" empty={r.skills.length === 0} dark={dark}>
        <div className="flex flex-wrap gap-[0.4em]">
          {r.skills.map((sk) => <span key={sk} className={`rounded-full px-[0.7em] py-[0.15em] text-[0.9em] ${dark ? 'bg-[#232838] text-[#c9cedb]' : 'bg-[#f0f1f5]'}`}>{sk}</span>)}
        </div>
      </PaperSection>
    ),
    certifications: sections.certifications && r.certs.length > 0 && (
      <PaperSection title="Certifications" dark={dark}>
        {r.certs.map((c, i) => (
          <div key={i} className="mb-[0.5em]">
            <p className={`font-semibold ${dark ? 'text-white' : 'text-[#11141c]'}`}>{c.title}</p>
            <p className={`text-[0.9em] ${dark ? 'text-[#8d95aa]' : 'text-[#5a6072]'}`}>{[c.organization, month(c.startDate)].filter(Boolean).join(' · ')}</p>
          </div>
        ))}
      </PaperSection>
    ),
  }
}

// Empty sections show a short "Not added yet" line instead of disappearing.
function PaperSection({ title, empty = false, dark = false, children }) {
  return (
    <section className="mt-[1.3em]">
      <h3 className={`mb-[0.5em] text-[0.85em] font-bold uppercase tracking-[0.12em] ${dark ? 'text-[#22d3ee]' : 'text-[#6d28d9]'}`}>{title}</h3>
      {empty ? <p className={`italic ${dark ? 'text-[#8d95aa]' : 'text-[#8a90a0]'}`}>Not added yet</p> : children}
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

// Counts the first number in a value up from 0 once, e.g. "120 days" or "1500 (max 1600)".
// Text without a number (like a rank) is shown as is. Skipped for people who prefer less motion.
function CountUp({ value, duration = 900 }) {
  const text = String(value)
  const match = text.match(/^\d+/) // only a number at the start; the rest of the text stays as is
  const target = match ? Number(match[0]) : 0
  const [n, setN] = useState(() =>
    match && !window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : target,
  )

  useEffect(() => {
    if (n === target) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return setN(target)
    let frame
    const start = performance.now()
    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration)
      setN(Math.round(target * (1 - (1 - t) ** 3))) // ease-out: fast at first, slows near the end
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame) // stop if the block disappears mid-count
  }, [target, duration]) // "n" is left out on purpose: re-running on every frame would restart the count

  return match ? `${n}${text.slice(match[0].length)}` : text
}

function StatBlock({ st, dark }) {
  const mute = dark ? 'text-[#8d95aa]' : 'text-[#5a6072]'
  return (
    <div className="mb-[0.8em]">
      <p className={`font-semibold ${dark ? 'text-white' : 'text-[#11141c]'}`}>{st.label} <span className={`font-normal ${mute}`}>@{st.username}</span></p>
      {st.rows.map(([label, value]) => (
        <p key={label} className="flex justify-between text-[0.92em]">
          <span className={mute}>{label}</span>
          <span className="font-mono tabular-nums"><CountUp value={value} /></span>
        </p>
      ))}
    </div>
  )
}
