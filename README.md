# Obelion PMO — prototype

A clickable, fully working prototype of the Obelion PMO workspace, rebuilt with a Notion-style design system and light/dark themes.

Everything works in the browser: approving gates, moving backlog items, creating tasks, dragging cards, assigning roles, editing KPIs, adding milestones, releases, RAID entries and clients. Changes are saved in the browser (`localStorage`), so each person who opens the link gets their own copy of the demo data. **Settings → Reset demo data** restores the original sample data.

## Run it locally

```bash
npm install
npm run dev
# open http://localhost:3000
```

Requires Node 20 or newer.

## Put it on GitHub and Vercel

1. Create an empty repository on GitHub (no README), then from this folder:
   ```bash
   git init
   git add .
   git commit -m "Obelion PMO prototype"
   git branch -M main
   git remote add origin https://github.com/<you>/<repo>.git
   git push -u origin main
   ```
2. In Vercel: **Add New → Project → Import** the repository. Vercel detects Next.js; keep the defaults and press **Deploy**. No environment variables are needed.
3. Every push to `main` redeploys; every pull request gets its own preview link.

## What's where

```
src/
  app/
    globals.css          Design tokens (light + dark) and Tailwind theme mapping
    layout.tsx           Root layout, no-flash theme script
    page.tsx             Home — "Needs you", KPIs off target, milestones, activity
    tasks/               My tasks — Table, Board (drag and drop), Calendar
    projects/[id]/       Project page with tabs: Overview, Backlog, Milestones,
                         Releases, RAID, KPIs, People, Settings
    roadmap/             Cross-project timeline (months / quarters)
    clients/             Client list and detail
    settings/            Theme (light / dark / system), team, reset demo data
    design-system/       Live token and component reference
  components/
    ui.tsx               Design-system components (Button, Tag, Tabs, Modal, …)
    shell.tsx            Sidebar, top bar, ⌘K search, toasts
    task-modal.tsx
    project/             Project tab components
  lib/
    types.ts             Data model and the single lifecycle (PHASES)
    seed.ts              Demo data — edit freely, bump SEED_VERSION to refresh browsers
    selectors.ts         Every count and status the UI shows is computed here
    store.tsx            App state, actions and browser persistence
    theme.tsx            Theme preference
    dates.ts             One date format everywhere ("30 Sep 2026")
```

## Design system

- **Tokens** are CSS variables in `src/app/globals.css`. `:root` holds light values and `.dark` overrides them. Tailwind classes such as `bg-bg`, `text-muted`, `border-line`, `bg-tone-red-bg text-tone-red` map to them, so every component switches theme automatically.
- **Type:** Inter (self-hosted via `@fontsource-variable/inter`). Title 36/700, heading 20/600, body 14, caption 12.
- **Colour:** warm greys, one blue accent. Status colours always come with a word (a tag says "Overdue", it's never just orange).
- **Brand:** `public/brand/` holds the Obelion PMO logo for light and dark backgrounds and the app icon. `src/app/icon.svg` is the favicon (it follows the browser's light/dark setting) and `src/app/apple-icon.png` is the home-screen icon.
- **Components** live in `src/components/ui.tsx`; `/design-system` shows them in both themes.

## Product rules the prototype enforces

1. **One number, one definition.** Screens never count things themselves; they call `lib/selectors.ts`, so "3 of 24 done" is the same on every page.
2. **KPIs have a direction.** "Lower is better" metrics (e.g. incident response time) show real progress instead of 100%.
3. **One lifecycle** for items, releases and gates: Requirements → Design → Development → Testing → UAT → Pre-release → Released. Each step is approved by one role (`GATE_APPROVER` in `lib/types.ts`).
4. **Separation of duties.** If the Tech Lead also holds QA, DevOps or Business Lead, those roles are flagged as self-approval and the lead is warned on Home.
5. **Past milestones show as Missed**, never under "Upcoming".
6. **Empty states explain and offer the next action.**
7. **No developer or internal text** in the product UI.

## Moving from prototype to product

The UI reads and writes only through `useStore()` in `lib/store.tsx`. To connect a real backend, replace the bodies of the actions there with API calls (or server actions) and load the initial state from the server instead of `createSeed()`. The screens don't need to change.
