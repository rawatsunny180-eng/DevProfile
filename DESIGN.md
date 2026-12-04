# DevProfile design spec (dark theme)

Read this file only in frontend steps (10-14). Goal: a polished, modern dark UI that looks like a real product, not a template. Calm, high-contrast, a little futuristic.

## Colors (define as CSS variables, use via Tailwind theme)
| Token | Value | Use |
|---|---|---|
| --bg | #0A0C12 | page background (never pure black) |
| --surface | #11141C | cards |
| --surface-2 | #171B26 | raised cards, inputs |
| --border | #232838 | 1px borders |
| --text | #E7E9F1 | main text |
| --muted | #8D95AA | secondary text |
| --accent | #8B5CF6 | primary actions, focus ring |
| --accent-2 | #22D3EE | gradient partner, highlights |
| --easy | #22C55E | Easy problems |
| --medium | #F59E0B | Medium problems |
| --hard | #F43F5E | Hard problems |

Signature gradient: `linear-gradient(135deg, #8B5CF6, #22D3EE)`. Use it sparingly: logo, primary button, hero numbers, active nav indicator.
Background: subtle radial glow (violet at top-left, cyan at bottom-right, 8-12% opacity) behind the page, plus a very faint noise or grid overlay.

## Typography
- UI: Inter (400, 500, 600, 700). Numbers and code: JetBrains Mono. Load from Google Fonts.
- Page title 28-32px/700, section title 18px/600, body 14-15px, caption 12px muted.
- Big stat numbers 36-44px/700 with tabular numerals.

## Shape and depth
- Radius 14px for cards, 10px for inputs and buttons, full for chips.
- Cards: `--surface` background, 1px `--border`, soft shadow. On hover: border brightens toward accent and a faint glow appears.
- Glassy top bar: `backdrop-blur`, translucent surface, bottom border.
- Spacing on an 8px grid. Generous padding (20-24px in cards). Max content width 1200px.

## Components
- **Sidebar** (desktop): logo, nav (Dashboard, Profile, Resume, Connections), user chip at the bottom. Active item has the gradient indicator bar. Becomes a bottom tab bar on mobile.
- **Stat card**: label, big number, small trend or sub-label, tiny sparkline. Platform icon top right.
- **Activity heatmap**: GitHub-style 7x(~20) grid, 5 violet intensity levels, tooltip with date and count.
- **Difficulty ring**: radial chart with Easy/Medium/Hard segments in the three difficulty colors, total solved in the center.
- **Streak badge**: flame icon, current and longest streak, subtle pulse when the streak is active today.
- **Platform connection card**: logo, username input, status chip (Connected / Syncing / Error), "Sync now" button, last synced time.
- **Buttons**: primary (gradient fill, white text), secondary (surface-2 with border), ghost. Visible focus ring in accent.
- **Inputs**: surface-2, border, accent focus ring, label above, inline error text in `--hard`.
- **Skeleton loaders** for every data card. Friendly empty states with an icon and a call to action. Toasts for success and error.
- **Timeline** for experience and education: vertical line with dots, cards on the right.

## Libraries
Tailwind CSS, lucide-react (icons, no emoji as icons), Recharts (charts), Framer Motion (animation), @react-pdf/renderer (resume), React Router. shadcn/ui components are welcome for dialogs, tabs and toasts, restyled to these tokens.

## Motion
- Page and card enter: fade + 8px rise, 200-300ms, slight stagger between cards.
- Numbers count up once on first load. Hover transitions 150ms.
- Respect `prefers-reduced-motion`: turn off animations.

## Pages
1. **Login / Register**: centered card over the glow background, logo above, gradient heading, social-proof line underneath.
2. **Dashboard**: greeting, 4 stat cards (GitHub streak, LeetCode solved, Codeforces rating, total active days), heatmap, difficulty ring, recent activity list, connection status.
3. **Profile**: two-column editor. Forms on the left, live preview card on the right. Timeline sections for experience, education, certifications, skills as chips.
4. **Resume**: template picker (2-3 templates), section toggles, live preview on the right, "Download PDF" button. The resume itself is light (white paper) for printing, shown on a dark canvas.
5. **Public profile** `/u/:username`: hero with name, headline and links; stat cards; heatmap; experience timeline; "Download resume" button. This is the page recruiters see, so it gets the most polish.

## Rules
- Contrast: text on surfaces must pass WCAG AA. Muted text never goes darker than #8D95AA.
- Fully responsive: test at 375px, 768px and 1280px.
- No horizontal scroll. No lorem ipsum. Use realistic sample data while building.
- Avoid: default browser blue links, pure black or pure white backgrounds, heavy drop shadows, more than two accent colors, emoji as icons, rainbow charts.
