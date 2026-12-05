// The downloadable resume PDF, built with @react-pdf/renderer.
// react-pdf has its own building blocks (Document, Page, View, Text) instead of HTML tags,
// and styles are plain JS objects (sizes in points; an A4 page is 595 x 842 pt).
// Resume.jsx imports this file only when "Download PDF" is clicked, so the big library isn't in the main bundle.
import { Defs, Document, Font, Image, LinearGradient, Page, Path, Rect, Stop, StyleSheet, Svg, Text, View, pdf } from '@react-pdf/renderer'
import { PDF_LIMITS, buildResume, dateRange, month } from '../lib/resumeData'

// Don't split words with hyphens at line ends.
Font.registerHyphenationCallback((word) => [word])

const C = {
  ink: '#11141C', text: '#3D4252', muted: '#5A6072', faint: '#8A90A0', line: '#E3E5EC', chip: '#F0F1F5',
  violet: '#6D28D9', dark: '#11141C', darkText: '#C9CEDB', darkMuted: '#8D95AA', darkChip: '#232838', cyan: '#22D3EE',
}
const USER_ICON = 'M20 21a8 8 0 0 0-16 0M12 13a5 5 0 1 0 0-10 5 5 0 0 0 0 10z'

// Fixed sizes (no auto-fit like the preview). Together with PDF_LIMITS this keeps the content on one page.
const s = StyleSheet.create({
  page: { fontFamily: 'Helvetica', fontSize: 9.5, lineHeight: 1.4, color: C.text },
  classicPage: { paddingHorizontal: 40, paddingVertical: 36 },
  modernPage: { flexDirection: 'row' },
  bold: { fontFamily: 'Helvetica-Bold', color: C.ink },
  muted: { color: C.muted },
  small: { fontSize: 8.5 },
  section: { marginTop: 12 },
  heading: { fontFamily: 'Helvetica-Bold', fontSize: 8, letterSpacing: 1.2, color: C.violet, marginBottom: 5 },
  empty: { fontFamily: 'Helvetica-Oblique', color: C.faint },
  entry: { marginBottom: 7 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between' },
  bullet: { flexDirection: 'row', marginBottom: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap' },
  chip: { borderRadius: 8, paddingVertical: 1.5, paddingHorizontal: 6, marginRight: 3, marginBottom: 3, fontSize: 8.5 },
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

function Section({ title, empty = false, dark, children }) {
  return (
    <View style={s.section}>
      <Text style={[s.heading, dark && { color: C.cyan }]}>{title.toUpperCase()}</Text>
      {empty ? <Text style={[s.empty, dark && { color: C.darkMuted }]}>Not added yet</Text> : children}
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
// Sections that are switched off are null; Highlights and Certifications also hide when empty.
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
    experience: on.experience && (
      <Section title="Experience" empty={r.experience.length === 0}>
        {r.experience.map((it, i) => <Entry key={i} item={it} />)}
      </Section>
    ),
    projects: on.projects && (
      <Section title="Projects" empty={r.projects.length === 0}>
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
    education: on.education && (
      <Section title="Education" empty={r.education.length === 0}>
        {r.education.map((it, i) => <Entry key={i} item={it} />)}
      </Section>
    ),
    stats: on.stats && (
      <Section title="Coding stats" empty={r.stats.length === 0} dark={dark}>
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
    skills: on.skills && (
      <Section title="Skills" empty={r.skills.length === 0} dark={dark}>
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
  }
}

// Template 1: white page, header on top, two columns. Matches the web preview.
function Classic({ r, on }) {
  const b = sectionBlocks(r, on, false)
  return (
    // A4 portrait = 595 x 842 pt. No wrap={false} on Page: react-pdf then shrinks the page height
    // to the content (it came out shorter than wide). One page is kept by the caps in PDF_LIMITS.
    <Page size="A4" orientation="portrait" style={[s.page, s.classicPage]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: C.line, paddingBottom: 12 }}>
        <Photo src={r.photo} size={54} />
        <View style={{ marginLeft: 14, flex: 1 }}>
          <Text style={[s.bold, { fontSize: 20, lineHeight: 1.2 }]}>{r.name}</Text>
          {r.headline && <Text style={[s.muted, { fontSize: 10.5, marginTop: 1 }]}>{r.headline}</Text>}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', marginTop: 3 }}>
            {r.email ? <Text style={s.muted}>{r.email}</Text> : <EmailBar />}
            {r.links.map((l) => <Text key={l} style={s.muted}> · {l}</Text>)}
          </View>
        </View>
      </View>
      {b.summary}
      {b.highlights}
      <View style={{ flexDirection: 'row' }}>
        <View style={{ flex: 1, paddingRight: 20 }}>
          {b.experience}
          {b.projects}
          {b.education}
        </View>
        <View style={{ width: '32%' }}>
          {b.stats}
          {b.skills}
          {b.certifications}
        </View>
      </View>
    </Page>
  )
}

// Template 2: dark sidebar with the brand gradient bar, white main column.
function Modern({ r, on }) {
  const side = sectionBlocks(r, on, true)
  const main = sectionBlocks(r, on, false)
  return (
    <Page size="A4" orientation="portrait" style={[s.page, s.modernPage]}>
      {/* Absolutely positioned from top 0 to bottom 0: the dark sidebar always covers the full
          page height, however short its content is. The main column leaves room for it with marginLeft. */}
      <View style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: '34%', backgroundColor: C.dark, color: C.darkText }}>
        <Svg width="100%" height={5}>
          <Defs>
            <LinearGradient id="brand" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor="#8B5CF6" />
              <Stop offset="1" stopColor="#22D3EE" />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="5" fill="url(#brand)" />
        </Svg>
        <View style={{ paddingHorizontal: 22, paddingTop: 26 }}>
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
        </View>
      </View>
      <View style={{ flex: 1, marginLeft: '34%', paddingHorizontal: 28, paddingTop: 24, paddingBottom: 30 }}>
        {main.summary}
        {main.highlights}
        {main.experience}
        {main.projects}
        {main.education}
      </View>
    </Page>
  )
}

// Download the photo first, through our backend proxy (GET /api/photo), because Google may block the
// browser from reading the image directly. If that fails (not a Google photo, offline, or a format
// react-pdf can't draw), return null so the PDF shows the placeholder instead of failing.
async function loadPhoto(url) {
  try {
    const res = await fetch(`/api/photo?url=${encodeURIComponent(url)}`, { signal: AbortSignal.timeout(8000) })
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

export async function downloadResumePdf(data, template, sections) {
  const r = buildResume(data, PDF_LIMITS)
  r.photo = r.photo ? await loadPhoto(r.photo) : null
  const Template = template === 'modern' ? Modern : Classic
  const doc = (
    <Document title={`${r.name} – Resume`} author={r.name}>
      <Template r={r} on={sections} />
    </Document>
  )
  const blob = await pdf(doc).toBlob()
  // Trigger the browser download with a temporary link.
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${r.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'resume'}-resume.pdf`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
