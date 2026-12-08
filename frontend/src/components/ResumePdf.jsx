// The downloadable resume PDF, built with @react-pdf/renderer.
// react-pdf has its own building blocks (Document, Page, View, Text) instead of HTML tags,
// and styles are plain JS objects (sizes in points; an A4 page is 595 x 842 pt).
// Resume.jsx imports this file only when "Download PDF" is clicked, so the big library isn't in the main bundle.
import { Defs, Document, Font, Image, LinearGradient, Link, Page, Path, Rect, Stop, StyleSheet, Svg, Text, View, pdf } from '@react-pdf/renderer'
import { CLASSIC_LEVELS, MODERN_LEVELS, buildClassic, buildResume, dateRange, educationParts, month } from '../lib/resumeData'
import { API_BASE } from '../lib/api'

// Don't split words with hyphens at line ends.
Font.registerHyphenationCallback((word) => [word])

const C = {
  ink: '#11141C', text: '#3D4252', muted: '#5A6072', faint: '#8A90A0', line: '#E3E5EC', chip: '#F0F1F5',
  violet: '#6D28D9', dark: '#11141C', darkText: '#C9CEDB', darkMuted: '#8D95AA', darkChip: '#232838', cyan: '#22D3EE',
}
const USER_ICON = 'M20 21a8 8 0 0 0-16 0M12 13a5 5 0 1 0 0-10 5 5 0 0 0 0 10z'

// Fixed sizes. Text is shortened (fit levels in resumeData.js) only when a page would overflow.
const s = StyleSheet.create({
  page: { fontFamily: 'Helvetica', fontSize: 9.5, lineHeight: 1.4, color: C.text },
  classicPage: { paddingHorizontal: 40, paddingVertical: 36 },
  modernPage: { flexDirection: 'row' },
  bold: { fontFamily: 'Helvetica-Bold', color: C.ink },
  muted: { color: C.muted },
  small: { fontSize: 8.5 },
  section: { marginTop: 12 },
  heading: { fontFamily: 'Helvetica-Bold', fontSize: 8, letterSpacing: 1.2, color: C.violet, marginBottom: 5 },
  entry: { marginBottom: 7 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between' },
  bullet: { flexDirection: 'row', marginBottom: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap' },
  chip: { borderRadius: 8, paddingVertical: 1.5, paddingHorizontal: 6, marginRight: 3, marginBottom: 3, fontSize: 8.5 },
  // Education columns: flexible left cell, fixed-width MARKS and YEAR cells on the right.
  eduRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 4 },
  eduMarks: { width: 70, textAlign: 'right' },
  eduYear: { width: 34, textAlign: 'right' },
  colHead: { fontFamily: 'Helvetica-Bold', fontSize: 7, letterSpacing: 1.2, color: C.violet }, // like s.heading, smaller
})

function Photo({ src, size, dark }) {
  const box = { width: size, height: size, borderRadius: size / 2 }
  if (src) return <Image src={src} style={{ ...box, objectFit: 'cover' }} />
  // Guests, or a photo that failed to load: neutral placeholder with a user icon
  return (
    <View style={{ ...box, backgroundColor: dark ? C.darkChip : '#ECEEF3', alignItems: 'center', justifyContent: 'center' }}>
      <Svg viewBox="0 0 24 24" width={size * 0.45} height={size * 0.45}>
        <Path d={USER_ICON} stroke={dark ? C.darkMuted : '#A3A9B8'} strokeWidth={2} fill="none" />
      </Svg>
    </View>
  )
}

// Grey bar where the email goes for guests.
const EmailBar = ({ dark }) => <View style={{ width: 110, height: 7, borderRadius: 4, backgroundColor: dark ? C.darkChip : '#ECEEF3', marginVertical: 3 }} />

function Section({ title, dark, children }) {
  return (
    <View style={s.section}>
      <Text style={[s.heading, dark && { color: C.cyan }]}>{title.toUpperCase()}</Text>
      {children}
    </View>
  )
}

// Education as three columns: "Degree · School" | MARKS | YEAR. A missing value leaves its cell empty.
function EducationTable({ items }) {
  return (
    <View>
      <View style={[s.eduRow, { marginBottom: 2 }]}>
        <View style={{ flex: 1 }} />
        <Text style={[s.colHead, s.eduMarks]}>MARKS</Text>
        <Text style={[s.colHead, s.eduYear]}>YEAR</Text>
      </View>
      {items.map((it, i) => {
        const e = educationParts(it)
        return (
          <View key={i} style={s.eduRow} wrap={false}>
            <View style={{ flex: 1, paddingRight: 8 }}>
              <Text style={s.bold}>{e.left}</Text>
              {it.description && <Text style={{ marginTop: 1 }}>{it.description}</Text>}
            </View>
            <Text style={s.eduMarks}>{e.marks}</Text>
            <Text style={[s.eduYear, s.muted, s.small]}>{e.year}</Text>
          </View>
        )
      })}
    </View>
  )
}

function Entry({ item }) {
  return (
    <View style={s.entry} wrap={false}>
      <View style={s.rowBetween}>
        <Text style={[s.bold, { flex: 1, paddingRight: 8 }]}>{item.title}</Text>
        <Text style={[s.muted, s.small]}>{dateRange(item)}</Text>
      </View>
      {(item.organization || item.location) && <Text style={s.muted}>{[item.organization, item.location].filter(Boolean).join(' · ')}</Text>}
      {item.description && <Text style={{ marginTop: 1 }}>{item.description}</Text>}
    </View>
  )
}

// One object per section so both templates can place them wherever they want.
// Sections that are switched off or have no content are null (not rendered).
function sectionBlocks(r, on, dark) {
  const ink = dark ? { color: '#FFFFFF' } : null
  const mute = dark ? { color: C.darkMuted } : s.muted
  return {
    summary: r.summary && (
      <Section title="Summary">
        <Text>{r.summary}</Text>
      </Section>
    ),
    highlights: on.highlights && r.bullets.length > 0 && (
      <Section title="Highlights">
        {r.bullets.map((b, i) => (
          <View key={i} style={s.bullet}>
            <Text style={{ width: 10 }}>•</Text>
            <Text style={{ flex: 1 }}>{b}</Text>
          </View>
        ))}
      </Section>
    ),
    experience: on.experience && r.experience.length > 0 && (
      <Section title="Experience">
        {r.experience.map((it, i) => <Entry key={i} item={it} />)}
      </Section>
    ),
    projects: on.projects && r.projects.length > 0 && (
      <Section title="Projects">
        {r.projects.map((p) => (
          <View key={p.name} style={s.entry} wrap={false}>
            <Text style={s.bold}>
              {p.name}
              <Text style={[s.muted, { fontFamily: 'Helvetica' }]}>{[p.language, p.stars > 0 && `${p.stars} stars`].filter(Boolean).map((x) => ` · ${x}`).join('')}</Text>
            </Text>
            {p.description && <Text>{p.description}</Text>}
          </View>
        ))}
      </Section>
    ),
    education: on.education && r.education.length > 0 && (
      <Section title="Education">
        <EducationTable items={r.education} />
      </Section>
    ),
    additional: on.additional && r.additional.length > 0 && (
      <Section title="Additional information">
        {r.additional.map(([label, text]) => (
          <Text key={label}><Text style={s.bold}>{label}:</Text> {text}</Text>
        ))}
      </Section>
    ),
    stats: on.stats && r.stats.length > 0 && (
      <Section title="Coding stats" dark={dark}>
        {r.stats.map((st) => (
          <View key={st.id} style={s.entry} wrap={false}>
            <Text style={[s.bold, ink]}>
              {st.label} <Text style={[mute, { fontFamily: 'Helvetica' }]}>@{st.username}</Text>
            </Text>
            {st.rows.map(([label, value]) => (
              <View key={label} style={[s.rowBetween, s.small]}>
                <Text style={mute}>{label}</Text>
                <Text style={[{ fontFamily: 'Courier' }, dark && { color: C.darkText }]}>{String(value)}</Text>
              </View>
            ))}
          </View>
        ))}
      </Section>
    ),
    skills: on.skills && r.skills.length > 0 && (
      <Section title="Skills" dark={dark}>
        <View style={s.chips}>
          {r.skills.map((sk) => (
            <Text key={sk} style={[s.chip, { backgroundColor: dark ? C.darkChip : C.chip }, dark && { color: C.darkText }]}>{sk}</Text>
          ))}
        </View>
      </Section>
    ),
    certifications: on.certifications && r.certs.length > 0 && (
      <Section title="Certifications" dark={dark}>
        {r.certs.map((c, i) => (
          <View key={i} style={{ marginBottom: 5 }} wrap={false}>
            <Text style={[s.bold, ink]}>{c.title}</Text>
            <Text style={[mute, s.small]}>{[c.organization, month(c.startDate)].filter(Boolean).join(' · ')}</Text>
          </View>
        ))}
      </Section>
    ),
    achievements: on.achievements && r.achievements.length > 0 && (
      <Section title="Achievements" dark={dark}>
        {r.achievements.map((a, i) => (
          <View key={i} style={{ marginBottom: 5 }} wrap={false}>
            <Text style={[s.bold, ink]}>{a.title}</Text>
            {(a.organization || a.startDate) && <Text style={[mute, s.small]}>{[a.organization, month(a.startDate)].filter(Boolean).join(' · ')}</Text>}
            {a.description && <Text style={s.small}>{a.description}</Text>}
          </View>
        ))}
      </Section>
    ),
  }
}

// Template 1 (Classic): ATS-friendly. One column, black text, no photo or colour, so resume
// scanners read it in order. Sizes here match the Classic web preview (Resume.jsx, ClassicPaper).
const a = StyleSheet.create({
  page: { fontFamily: 'Helvetica', fontSize: 10, lineHeight: 1.35, color: '#000000', paddingHorizontal: 40, paddingVertical: 36 },
  bold: { fontFamily: 'Helvetica-Bold' },
  italic: { fontFamily: 'Helvetica-Oblique' },
  name: { fontFamily: 'Helvetica-Bold', fontSize: 17, lineHeight: 1.2, textAlign: 'center' },
  contact: { textAlign: 'center', marginTop: 3 },
  link: { color: '#000000', textDecoration: 'none' },
  section: { marginTop: 9 },
  // Thin full-width line under each heading.
  heading: { fontFamily: 'Helvetica-Bold', fontSize: 10.5, letterSpacing: 0.5, borderBottomWidth: 0.75, borderBottomColor: '#000000', paddingBottom: 1, marginBottom: 4 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between' },
  entry: { marginBottom: 4 },
  bullet: { flexDirection: 'row' },
  skills: { flexDirection: 'row', flexWrap: 'wrap' },
})

const ClassicSection = ({ title, children }) => (
  <View style={a.section}>
    <Text style={a.heading} minPresenceAhead={30}>{title.toUpperCase()}</Text>
    {children}
  </View>
)

const Bullet = ({ children, style }) => (
  <View style={[a.bullet, style]}>
    <Text style={{ width: 11 }}>•</Text>
    <Text style={{ flex: 1 }}>{children}</Text>
  </View>
)

function Classic({ r, on }) {
  return (
    <Page size="A4" orientation="portrait" style={a.page}>
      <Text style={a.name}>{r.name}</Text>
      {r.contact.length > 0 && (
        <Text style={a.contact}>
          {r.contact.map(([text, href], i) => (
            <Text key={text}>
              {i > 0 && ' | '}
              {href ? <Link src={href} style={a.link}>{text}</Link> : text}
            </Text>
          ))}
        </Text>
      )}
      {r.summary && (
        <ClassicSection title="Summary"><Text>{r.summary}</Text></ClassicSection>
      )}
      {on.education && r.education.length > 0 && (
        <ClassicSection title="Education">
          {r.education.map((e, i) => (
            <View key={i} style={a.entry} wrap={false}>
              <View style={a.rowBetween}>
                <Text style={[a.bold, { flex: 1, paddingRight: 8 }]}>{e.degree}</Text>
                <Text>{e.year}</Text>
              </View>
              {e.line && <Text>{e.line}</Text>}
            </View>
          ))}
        </ClassicSection>
      )}
      {on.skills && r.skills.length > 0 && (
        <ClassicSection title="Skills">
          {/* Four bullets per row keeps the list short; it still reads left to right, row by row. */}
          <View style={a.skills}>
            {r.skills.map((sk) => <Bullet key={sk} style={{ width: '25%', paddingRight: 4 }}>{sk}</Bullet>)}
          </View>
        </ClassicSection>
      )}
      {on.experience && r.experience.length > 0 && (
        <ClassicSection title="Experience">
          {r.experience.map((it, i) => (
            <View key={i} style={a.entry} wrap={false}>
              <View style={a.rowBetween}>
                <Text style={[a.bold, { flex: 1, paddingRight: 8 }]}>{it.title}</Text>
                <Text>{it.dates}</Text>
              </View>
              {it.org && <Text>{it.org}</Text>}
              {it.bullets.map((b, j) => <Bullet key={j}>{b}</Bullet>)}
            </View>
          ))}
        </ClassicSection>
      )}
      {on.projects && r.projects.length > 0 && (
        <ClassicSection title="Projects">
          {r.projects.map((p, i) => (
            <View key={p.name} style={a.entry} wrap={false}>
              <Text style={a.bold}>{i + 1}. {p.name}</Text>
              {p.tech && <Text style={a.italic}>Tech Stack: {p.tech}</Text>}
              {p.description && <Text>{p.description}</Text>}
            </View>
          ))}
        </ClassicSection>
      )}
      {on.stats && r.stats.length > 0 && (
        <ClassicSection title="Coding Stats">
          {r.stats.map((st) => <Bullet key={st}>{st}</Bullet>)}
        </ClassicSection>
      )}
      {on.certifications && r.certs.length > 0 && (
        <ClassicSection title="Certifications">
          {r.certs.map((c, i) => <Bullet key={i}>{c}</Bullet>)}
        </ClassicSection>
      )}
      {on.achievements && r.achievements.length > 0 && (
        <ClassicSection title="Achievements">
          {/* "\n" puts the description on its own line inside the same bullet */}
          {r.achievements.map((a, i) => <Bullet key={i}>{a.description ? `${a.line}\n${a.description}` : a.line}</Bullet>)}
        </ClassicSection>
      )}
      {on.additional && r.additional.length > 0 && (
        <ClassicSection title="Additional Information">
          {r.additional.map(([label, text]) => <Text key={label}><Text style={a.bold}>{label}:</Text> {text}</Text>)}
        </ClassicSection>
      )}
    </Page>
  )
}

// Count pages in a finished PDF file. Every page object contains "/Type /Page" (the page list says "/Pages").
const countPages = (bytes) => (new TextDecoder('latin1').decode(bytes).match(/\/Type\s*\/Page(?!s)/g) || []).length

const classicDoc = (r, sections) => (
  <Document title={`${r.name} – Resume`} author={r.name}>
    <Classic r={r} on={sections} />
  </Document>
)

// Build the Classic PDF at the lowest fit level that fits one A4 page: level 0 = full text.
// render(doc) turns a document into PDF bytes; it is passed in so the Node check script can use its own.
// If even the last level overflows, that last level is returned anyway.
export async function fitClassic(data, sections, render) {
  for (let level = 0; ; level++) {
    const doc = classicDoc(buildClassic(data, level), sections)
    const bytes = await render(doc)
    if (countPages(bytes) <= 1 || level === CLASSIC_LEVELS.length - 1) return { bytes, level }
  }
}

// Template 2: dark sidebar with the brand gradient bar, white main column.
function Modern({ r, on }) {
  const side = sectionBlocks(r, on, true)
  const main = sectionBlocks(r, on, false)
  return (
    <Page size="A4" orientation="portrait" style={[s.page, s.modernPage]}>
      {/* Background only: absolutely positioned from top 0 to bottom 0, so the dark sidebar colour
          covers the full page height however short its content is. */}
      <View style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: '34%', backgroundColor: C.dark }}>
        <Svg width="100%" height={5}>
          <Defs>
            <LinearGradient id="brand" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor="#8B5CF6" />
              <Stop offset="1" stopColor="#22D3EE" />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="5" fill="url(#brand)" />
        </Svg>
      </View>
      {/* Sidebar content in normal flow (not absolute), so if it gets too tall it makes a second
          page, which fitModern notices and fixes by shortening. */}
      <View style={{ width: '34%', color: C.darkText, paddingHorizontal: 22, paddingTop: 31, paddingBottom: 30 }}>
        <Photo src={r.photo} size={64} dark />
        <Text style={[s.bold, { color: '#FFFFFF', fontSize: 17, lineHeight: 1.2, marginTop: 12 }]}>{r.name}</Text>
        {r.headline && <Text style={{ fontSize: 10.5, color: C.darkText, marginTop: 2 }}>{r.headline}</Text>}
        <View style={{ marginTop: 6 }}>
          {r.email ? <Text style={[s.small, { color: C.darkText }]}>{r.email}</Text> : <EmailBar dark />}
          {r.links.map((l) => <Text key={l} style={[s.small, { color: C.darkMuted }]}>{l}</Text>)}
        </View>
        {side.stats}
        {side.skills}
        {side.certifications}
        {side.achievements}
      </View>
      <View style={{ flex: 1, paddingHorizontal: 28, paddingTop: 24, paddingBottom: 30 }}>
        {main.summary}
        {main.highlights}
        {main.experience}
        {main.projects}
        {main.education}
        {main.additional}
      </View>
    </Page>
  )
}

// Download the photo first, through our backend proxy (GET /api/photo), because Google may block the
// browser from reading the image directly. If that fails (not a Google photo, offline, or a format
// react-pdf can't draw), return null so the PDF shows the placeholder instead of failing.
async function loadPhoto(url) {
  try {
    const res = await fetch(`${API_BASE}/photo?url=${encodeURIComponent(url)}`, { signal: AbortSignal.timeout(8000) })
    const blob = await res.blob()
    if (!res.ok || !['image/jpeg', 'image/png'].includes(blob.type)) return null
    return await new Promise((resolve) => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result) // "data:image/jpeg;base64,..."
      reader.onerror = () => resolve(null)
      reader.readAsDataURL(blob)
    })
  } catch {
    return null
  }
}

// Modern version of fitClassic: lowest fit level whose PDF is one page. photo = data URL or null.
export async function fitModern(data, sections, photo, render) {
  for (let level = 0; ; level++) {
    const r = { ...buildResume(data, level), photo }
    const doc = (
      <Document title={`${r.name} – Resume`} author={r.name}>
        <Modern r={r} on={sections} />
      </Document>
    )
    const bytes = await render(doc)
    if (countPages(bytes) <= 1 || level === MODERN_LEVELS.length - 1) return { bytes, level }
  }
}

export async function downloadResumePdf(data, template, sections) {
  // Both templates: try full text first, shorten only if it doesn't fit one page.
  const toBytes = async (doc) => new Uint8Array(await (await pdf(doc).toBlob()).arrayBuffer())
  let bytes
  if (template === 'modern') {
    const photo = data.photoUrl ? await loadPhoto(data.photoUrl) : null // loaded once, reused for every try
    ;({ bytes } = await fitModern(data, sections, photo, toBytes))
  } else {
    ;({ bytes } = await fitClassic(data, sections, toBytes)) // Classic has no photo
  }
  const blob = new Blob([bytes], { type: 'application/pdf' })
  const r = { name: data.name || 'Your name' } // only used for the file name below
  // Trigger the browser download with a temporary link.
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${r.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'resume'}-resume.pdf`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
