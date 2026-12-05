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
]
export const ALL_SECTIONS_ON = Object.fromEntries(SECTIONS.map(([k]) => [k, true]))

// How many entries of each list to show. The preview can shrink its font, so it allows more.
export const PREVIEW_LIMITS = { experience: 4, education: 3, certs: 4, projects: 3, skills: 16, bullets: 4, text: 0, projectText: 0, summary: 0, headline: 0 }
// The PDF uses fixed font sizes, so lists and long text are capped tighter to always fit one A4 page.
export const PDF_LIMITS = { experience: 3, education: 2, certs: 3, projects: 2, skills: 14, bullets: 3, text: 140, projectText: 120, summary: 200, headline: 80 }

// Cut long text at a word boundary and add "…". max = 0 means no cut.
const clip = (s, max) => {
  if (!s || !max || s.length <= max) return s
  return s.slice(0, s.lastIndexOf(' ', max) > 0 ? s.lastIndexOf(' ', max) : max).trimEnd() + '…'
}

// Label/value rows for one platform's stats block.
const statRows = (id, p) => {
  const c = p.competitive
  const rows = id === 'github'
    ? [['Contributions', p.totalContributions], ['Longest streak', p.longestStreak != null && `${p.longestStreak} days`], ['Active days', p.activeDays]]
    : [['Solved', c?.solvedCount], ['Rating', c?.rating > 0 && `${c.rating}${c.maxRating > c.rating ? ` (max ${c.maxRating})` : ''}`], ['Rank', c?.rank]]
  return rows.filter(([, v]) => v != null && v !== false && v !== '')
}

export function buildResume(data, limits = PREVIEW_LIMITS) {
  const platforms = data.platforms || {}
  const items = data.items || []
  const byType = (t) => items.filter((it) => it.type === t)
  const withText = (it) => ({ ...it, description: clip(it.description, limits.text) })

  return {
    name: data.name || Object.values(platforms).find((p) => p.name)?.name || 'Your name',
    email: data.email || null, // null for guests: show a placeholder
    photo: data.photoUrl || null,
    // From the Profile page; null for guests or when blank, so nothing is shown.
    headline: clip(data.headline?.trim(), limits.headline) || null,
    summary: clip(data.summary?.trim(), limits.summary) || null,
    links: Object.entries(platforms).map(([id, p]) => PROFILE_URLS[id]?.(p.username)).filter(Boolean),
    bullets: (data.bullets || []).slice(0, limits.bullets).map((b) => clip(b, limits.text)),
    experience: byType('EXPERIENCE').slice(0, limits.experience).map(withText),
    education: byType('EDUCATION').slice(0, limits.education).map(withText),
    certs: byType('CERTIFICATION').slice(0, limits.certs),
    // Project descriptions get their own, shorter PDF limit (120) so the section stays compact.
    projects: (platforms.github?.projects || []).slice(0, limits.projects).map((p) => ({ ...p, description: clip(p.description, limits.projectText) })),
    // Skills: LinkedIn skills first, then languages from GitHub, without duplicates.
    skills: [...new Set([...byType('SKILL').map((s) => s.title), ...Object.values(platforms).flatMap((p) => p.topLanguages || [])])].slice(0, limits.skills),
    stats: Object.entries(platforms).map(([id, p]) => ({ id, label: PLATFORM_NAMES[id] || id, username: p.username, rows: statRows(id, p) })),
  }
}
