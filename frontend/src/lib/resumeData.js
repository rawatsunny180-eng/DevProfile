// Turns the POST /api/resume response into the pieces a resume shows.
// Shared by the web preview (Resume.jsx) and the PDF (ResumePdf.jsx) so both always show the same data.

export const PLATFORM_NAMES = { github: 'GitHub', leetcode: 'LeetCode', codeforces: 'Codeforces' }
const PROFILE_URLS = {
  github: (u) => `github.com/${u}`,
  leetcode: (u) => `leetcode.com/u/${u}`,
  codeforces: (u) => `codeforces.com/profile/${u}`,
}
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

// "2024-03-01" -> "Mar 2024". Split the string instead of new Date() to avoid time zone shifts.
export const month = (d) => {
  if (!d) return ''
  const [y, m] = d.split('-')
  return `${MONTHS[Number(m) - 1]} ${y}`
}
// One education row, split into the three resume columns:
// left = "Degree · School", marks = grade, year = end year (or start year if there is no end date).
// LinkedIn stores "school only" entries with the school as the degree too, so a degree
// equal to the school is shown once: e.g. "IIT Delhi" instead of "IIT Delhi · IIT Delhi".
// A missing value is '' so the PDF and the preview leave that cell empty.
export const educationParts = (it) => {
  const same = it.title?.trim().toLowerCase() === it.organization?.trim().toLowerCase()
  return {
    left: [same ? null : it.title, it.organization].filter(Boolean).join(' · '),
    marks: it.grade || '',
    year: (it.endDate || it.startDate)?.slice(0, 4) || '',
  }
}
export const dateRange = (it) => (it.startDate ? `${month(it.startDate)} – ${it.endDate ? month(it.endDate) : 'Present'}` : month(it.endDate))

// The sections a user can switch on and off, in display order.
export const SECTIONS = [
  ['highlights', 'Highlights'],
  ['experience', 'Experience'],
  ['projects', 'Projects'],
  ['education', 'Education'],
  ['stats', 'Coding stats'],
  ['skills', 'Skills'],
  ['certifications', 'Certifications'],
  ['achievements', 'Achievements'],
  ['additional', 'Additional information'],
]
export const ALL_SECTIONS_ON = Object.fromEntries(SECTIONS.map(([k]) => [k, true]))

// Label/value rows for one platform's stats block.
const statRows = (id, p) => {
  const c = p.competitive
  const rows = id === 'github'
    ? [['Contributions', p.totalContributions], ['Longest streak', p.longestStreak != null && `${p.longestStreak} days`], ['Active days', p.activeDays]]
    : [['Solved', c?.solvedCount], ['Rating', c?.rating > 0 && `${c.rating}${c.maxRating > c.rating ? ` (max ${c.maxRating})` : ''}`], ['Rank', c?.rank]]
  return rows.filter(([, v]) => v != null && v !== false && v !== '')
}

// "Additional Information" lines as [label, text]; an empty field is left out (guests have none).
// At tighter fit levels a long list is cut at the last comma that fits, e.g. at 20 chars
// "English (Fluent), Hindi (Fluent)" -> "English (Fluent)". A list with no comma that fits is cut by shorten().
const additional = (data, chars) =>
  [['Languages', data.languages], ['Interests', data.interests]]
    .map(([label, v]) => [label, cutList(v?.trim(), chars)])
    .filter(([, v]) => v)
const cutList = (s, chars) => {
  if (!s || s.length <= chars) return s
  const cut = s.lastIndexOf(',', chars)
  return cut > 0 ? s.slice(0, cut).trim() : shorten(s, 1, chars)
}

// Everything the Modern template shows, at one fit level (MODERN_LEVELS below). Level 0 = full text.
// Higher levels are used only when the page overflows.
export function buildResume(data, level = 0) {
  const L = MODERN_LEVELS[Math.min(level, MODERN_LEVELS.length - 1)]
  const platforms = data.platforms || {}
  const items = data.items || []
  const byType = (t) => items.filter((it) => it.type === t)
  const short = (s) => shorten(s, L.sent, L.chars)
  // Multi-line descriptions: keep up to L.bullets lines and shorten each line at sentence ends.
  const lines = (s) => (s || '').split('\n').map((l) => l.trim()).filter(Boolean).slice(0, L.bullets).map(short).join('\n') || null
  const withText = (it) => ({ ...it, description: lines(it.description) })

  return {
    name: data.name || Object.values(platforms).find((p) => p.name)?.name || 'Your name',
    email: data.email || null, // null for guests: show a placeholder
    photo: data.photoUrl || null,
    // From the Profile page; null for guests or when blank, so nothing is shown.
    headline: short(data.headline?.trim()) || null,
    summary: shorten(data.summary?.trim(), L.sent + 1, L.chars * 1.5) || null,
    links: Object.entries(platforms).map(([id, p]) => PROFILE_URLS[id]?.(p.username)).filter(Boolean),
    bullets: (data.bullets || []).slice(0, L.bullets).map(short),
    experience: byType('EXPERIENCE').slice(0, L.experience).map(withText),
    education: byType('EDUCATION').slice(0, L.education).map(withText),
    certs: byType('CERTIFICATION').slice(0, L.certs),
    // Achievements: date is kept in startDate (month and year only).
    achievements: byType('ACHIEVEMENT').slice(0, L.achievements).map((it) => ({ ...it, description: short(it.description?.trim()) || null })),
    // GitHub descriptions are cleaned (no emojis or links) before shortening.
    projects: (platforms.github?.projects || []).slice(0, L.projects).map((p) => ({ ...p, description: short(cleanText(p.description)) || null })),
    // Skills: LinkedIn skills first, then languages from GitHub, without duplicates.
    skills: [...new Set([...byType('SKILL').map((s) => s.title), ...Object.values(platforms).flatMap((p) => p.topLanguages || [])])].slice(0, L.skills),
    stats: Object.entries(platforms).map(([id, p]) => ({ id, label: PLATFORM_NAMES[id] || id, username: p.username, rows: statRows(id, p) })),
    additional: additional(data, L.chars),
  }
}

// ---------------- Classic (ATS) template ----------------

// Clean a GitHub description: drop links, emojis and ":emoji:" codes, and squeeze spaces.
// e.g. "🚀 Fast API :zap: see https://x.dev  now" -> "Fast API see now"
export const cleanText = (s) =>
  (s || '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1') // markdown link [text](url) -> text
    .replace(/(https?:\/\/|www\.)\S+/gi, '')
    .replace(/:[a-z0-9_+-]+:/gi, '')
    // \p{Extended_Pictographic} matches emoji; FE0F/200D/skin tones/flags are the invisible parts of combined emoji
    .replace(/[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{1F3FB}-\u{1F3FF}️‍⃣]/gu, '')
    .replace(/\s+/g, ' ')
    .replace(/\s+([.,;:!?])/g, '$1') // "word ." left behind by a removed link -> "word."
    .trim()

// Shorten text to at most `sentences` sentences and `chars` characters, cutting only between sentences.
// Only when the first sentence alone is too long is it cut at a word boundary (then "…" is added).
// Infinity for both = full text.
export const shorten = (s, sentences, chars) => {
  if (!s) return s
  // A sentence ends at . ! or ? followed by a space, so "v2.5" or "Node.js" are not split.
  const parts = s.split(/(?<=[.!?])\s+/).filter(Boolean)
  if (parts.length <= sentences && s.length <= chars) return s
  let out = ''
  for (const p of parts.slice(0, sentences)) {
    const next = out ? `${out} ${p}` : p
    if (next.length > chars) break
    out = next
  }
  if (out) return out
  const cut = parts[0].lastIndexOf(' ', chars)
  return `${parts[0].slice(0, cut > 0 ? cut : chars).replace(/[\s,;:–-]+$/, '')}…`
}

// Fit levels (used by Classic and Modern): level 0 shows everything in full. Each next level is used only when the page
// still overflows, and shortens text (by sentences) and lists a bit more.
// sent/chars = per text block, bullets = per job, others = how many entries (achievements shrink like certs).
export const CLASSIC_LEVELS = [
  { sent: Infinity, chars: Infinity, bullets: Infinity, experience: 4, education: 3, projects: 3, certs: 4, achievements: 4, skills: 16 },
  { sent: 3, chars: 300, bullets: 5, experience: 4, education: 3, projects: 3, certs: 4, achievements: 4, skills: 16 },
  { sent: 2, chars: 200, bullets: 4, experience: 4, education: 3, projects: 3, certs: 4, achievements: 4, skills: 16 },
  { sent: 1, chars: 160, bullets: 3, experience: 3, education: 3, projects: 2, certs: 3, achievements: 3, skills: 14 },
  { sent: 1, chars: 120, bullets: 2, experience: 3, education: 2, projects: 2, certs: 3, achievements: 3, skills: 12 },
  { sent: 1, chars: 90, bullets: 2, experience: 2, education: 2, projects: 2, certs: 2, achievements: 2, skills: 10 },
]

// Modern uses the same levels plus two last ones of its own: its narrow sidebar holds the skills,
// stats, certifications and achievements, so with very long lists it needs fewer entries.
export const MODERN_LEVELS = [
  ...CLASSIC_LEVELS,
  { sent: 1, chars: 80, bullets: 1, experience: 2, education: 2, projects: 2, certs: 2, achievements: 2, skills: 8 },
  { sent: 1, chars: 70, bullets: 1, experience: 2, education: 1, projects: 1, certs: 1, achievements: 1, skills: 6 },
]

// "8.2" -> "CGPA: 8.2". Anything else ("86%", "CGPA 8.2") is shown as typed.
// Classic education date: an end date still in the future means the degree is ongoing,
// e.g. "2027-01-01" -> "Jan 2027 (pursuing)". A past end date shows only its year, e.g. "2023".
// "YYYY-MM-DD" strings compare correctly as plain text, so no Date parsing is needed.
const eduDate = (it) => {
  const today = new Date().toISOString().slice(0, 10)
  if (it.endDate && it.endDate > today) return `${month(it.endDate)} (pursuing)`
  return (it.endDate || it.startDate)?.slice(0, 4) || ''
}

// Everything the Classic template shows, at one fit level. Both the preview and the PDF use this.
export function buildClassic(data, level = 0) {
  const L = CLASSIC_LEVELS[Math.min(level, CLASSIC_LEVELS.length - 1)]
  const platforms = data.platforms || {}
  const items = data.items || []
  const byType = (t) => items.filter((it) => it.type === t)
  const short = (s) => shorten(s, L.sent, L.chars)
  const url = (id) => platforms[id]?.username && PROFILE_URLS[id](platforms[id].username)

  return {
    name: (data.name || Object.values(platforms).find((p) => p.name)?.name || 'Your name').toUpperCase(),
    // Contact line parts: [text, link or null]. Phone/location/email are null for guests, so they are skipped.
    contact: [
      [data.location?.trim(), null],
      [data.phone?.trim(), null],
      [data.email, data.email && `mailto:${data.email}`],
      [url('github'), url('github') && `https://${url('github')}`],
      [url('leetcode'), url('leetcode') && `https://${url('leetcode')}`],
    ].filter(([t]) => t),
    // Summary gets one sentence more than other text, since it is a single block.
    summary: shorten(data.summary?.trim(), L.sent + 1, L.chars * 1.5) || null,
    education: byType('EDUCATION').slice(0, L.education).map((it) => {
      const same = it.title?.trim().toLowerCase() === it.organization?.trim().toLowerCase()
      // One line: bold degree, then "School | Date | Grade" with empty parts skipped. Grade is shown as typed.
      return {
        degree: it.title || it.organization,
        rest: [same ? null : it.organization, eduDate(it), it.grade?.trim()].filter(Boolean).join(' | '),
      }
    }),
    skills: [...new Set([...byType('SKILL').map((s) => s.title), ...Object.values(platforms).flatMap((p) => p.topLanguages || [])])].slice(0, L.skills),
    experience: byType('EXPERIENCE').slice(0, L.experience).map((it) => ({
      title: it.title,
      dates: dateRange(it),
      org: [it.organization, it.location].filter(Boolean).join(' | '),
      // One bullet per description line; a leading "-", "*" or "•" typed by the user is dropped.
      bullets: (it.description || '').split('\n').map((b) => b.replace(/^\s*[-*•]\s*/, '').trim()).filter(Boolean).slice(0, L.bullets).map(short),
    })),
    projects: (platforms.github?.projects || []).slice(0, L.projects).map((p) => ({
      name: p.name,
      tech: p.language || null,
      description: short(cleanText(p.description)) || null,
    })),
    stats: Object.entries(platforms).map(([id, p]) => {
      const rows = statRows(id, p).map(([label, v]) => `${label}: ${v}`).join(', ')
      return `${PLATFORM_NAMES[id] || id} (@${p.username})${rows ? ` – ${rows}` : ''}`
    }),
    certs: byType('CERTIFICATION').slice(0, L.certs).map((c) => [c.title, c.organization].filter(Boolean).join(' – ')),
    // One bullet each: "Title – Organization · Mon YYYY", with the description (if any) below it.
    achievements: byType('ACHIEVEMENT').slice(0, L.achievements).map((it) => ({
      line: [it.title, [it.organization, month(it.startDate)].filter(Boolean).join(' · ')].filter(Boolean).join(' – '),
      description: short(it.description?.trim()) || null,
    })),
    additional: additional(data, L.chars),
  }
}
