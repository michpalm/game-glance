# Game Glance 4.1 Personalize Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship the 4.1 round: logo shadow and lift (#98), a Personalize settings page, cover corners (#99), square
covers, the HowLongToBeat tier pick (#97), battery % following Steam (#96), the B button choice (#93), and Scheduled /
Unscheduled updates on Downloads.

**Architecture:** Four new settings in `src/data/settings.ts`, each with a pure `xxxOf()` reader in its own small
module like `src/home/titleSize.ts`. Look changes are CSS rules driven by custom properties; behaviour changes are pure
helpers (tested) wired into the existing components. Downloads reads two more `downloadsStore` lists through the
existing guarded bindings.

**Tech Stack:** TypeScript, React (Decky / @decky/ui), Vitest (`npm test` = `vitest run`), Steam CEF.

**Spec:** `docs/superpowers/specs/2026-11-25-gg-4-1-personalize-design.md`

## Global Constraints

- Every Steam read and call is guarded; a missing store or setting leaves today's behaviour.
- CEF probes are read-only; no Steam function is called before its source is read.
- New settings get defaults and readers in `src/data/settings.ts` like the existing ones (`xxxOf(raw?.xxx)`).
- Moved setting rows keep their ids, setters and copy; no migration.
- TDD; the whole suite (`npm test`) and `npx tsc --noEmit` stay green.
- Commit identity: `git -c user.name="Michael Palma" -c user.email="18511803+michpalm@users.noreply.github.com" commit`;
  every message ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Never push.
- Device: reload the plugin only with no Game Glance page or menu open (`.gg-gm`, `.gg-storage`, `.gg-ach`, `.gg-dl`,
  `.gg-library`, `.gg-media`, `.gg-settings`, `.gg-menu`), with a 40 s kill. Back up the Ally's bundle first.

## Review Focus

1. A game with no wide art at all in Square mode: the cover must still be a square (portrait cropped), never blank.
2. A custom capsule that never loads (bad file, offline) in Square mode: falls back to the wide crop, no endless
   measure, no layout jump.
3. HowLongToBeat tier chosen but the game lacks that time (common for 100%): falls back in Main → Main + Extras →
   100% order and the label names the tier shown; no tier at all shows "—".
4. `settingsStore` without `m_BatteryPreferences` (older or future Steam): the percentage shows, nothing throws.
5. B in "Open menu" mode while the feed, tabs or action row has focus: still goes back to the row (only the row's own
   B changes).

Each line has its test in the owning task (marked **RF1..RF5**).

---

### Task 1: The four new settings

**Files:**
- Create: `src/home/coverLook.ts`, `src/home/homeBack.ts`
- Modify: `src/logic/progress.ts` (export `tierOf`), `src/data/settings.ts`
- Test: `tests/home/coverLook.test.ts`, `tests/home/homeBack.test.ts`, `tests/logic/progress.test.ts`,
  `tests/data/settings.test.ts`

**Interfaces:**
- Produces:
  - `type CoverShape = 'portrait' | 'square'`, `COVER_SHAPES`, `coverShapeOf(v: unknown): CoverShape` (default `'portrait'`)
  - `type CoverCorners = 'round' | 'half' | 'square'`, `COVER_CORNERS`, `coverCornersOf(v: unknown): CoverCorners`
    (default `'round'`), `COVER_CORNER_UNITS: Record<CoverCorners, number> = { round: 8, half: 4, square: 0 }`
  - `type HomeBack = 'menu' | 'rowStart'`, `HOME_BACKS`, `homeBackOf(v: unknown): HomeBack` (default `'menu'`)
  - `tierOf(v: unknown): Tier` (default `'main'`) in `src/logic/progress.ts`
  - `Settings` gains `coverShape`, `coverCorners`, `hltbTier: Tier`, `homeBack`; setters `setCoverShape`,
    `setCoverCorners`, `setHltbTier`, `setHomeBack(value): Promise<void>` following `setTitleSize`.

- [ ] **Step 1: Failing tests.** For each reader: valid values pass through; `undefined`, `''`, `'Square'`, `3`
  give the default. Settings test: a stored `{ coverShape: 'square', coverCorners: 'half', hltbTier: 'completionist', homeBack: 'rowStart' }`
  loads as given; missing keys load the defaults; `setHltbTier('mainExtras')` emits and persists `{ hltbTier: 'mainExtras' }`.
- [ ] **Step 2: Run** `npx vitest run tests/home/coverLook.test.ts tests/home/homeBack.test.ts tests/logic/progress.test.ts tests/data/settings.test.ts` — Expected: FAIL (modules/fields missing).
- [ ] **Step 3: Implement** the modules, the `DEFAULTS` entries, the `pick` readers and the four setters.
- [ ] **Step 4: Run** the same command — Expected: PASS. Then `npm test` and `npx tsc --noEmit` — Expected: green.
- [ ] **Step 5: Commit** `Settings: cover shape and corners, HowLongToBeat tier, Home B`.

### Task 2: Personalize category and page

**Files:**
- Modify: `src/data/settingsCategories.ts`, `src/menu/components/GameGlancePages.tsx`,
  `src/menu/components/GameGlanceViews.tsx` (ICONS), `src/menu/components/gameGlanceTypes.ts` (actions),
  `src/components/SettingsPanel.tsx` (Decky)
- Test: `tests/data/settingsCategories.test.ts`, the existing GameGlancePages / SettingsPanel tests (find with
  `grep -rl "GeneralPage\|CATEGORY_PAGES" tests`)

**Interfaces:**
- Consumes: Task 1 settings and setters.
- Produces: `CategoryId` gains `'personalize'`, last in `CATEGORY_IDS`; `CATEGORY_LABELS.personalize = 'Personalize'`;
  `PersonalizePage({ v, a }: PageProps)` registered in `CATEGORY_PAGES`.

- [ ] **Step 1: Failing tests.**
  - `CATEGORY_IDS` ends with `'personalize'`; `categorySummary('personalize', …)` is `'Logo, title, color, art and covers'`;
    `categorySummary('general', …)` is `'Data and updates'`.
  - PersonalizePage renders rows with focus ids in this order: `gg:personalize:gameLogo`, `…:titleSize`,
    `…:accentMode`, `…:accentColor`, `…:coverShape`, `…:coverCorners`, `…:heroFit`, `…:pageShading`, `…:storePill`,
    `…:familyPill`, `…:playerCountPill`; crumb parent "Game Glance", title "Personalize".
  - GeneralPage no longer renders any of those rows.
  - Cover shape row: label "Cover shape", segments Portrait · Square, description "The shape of the covers in the Home row.";
    Cover corners row: label "Cover corners", segments Round · Half · Square, description "How round the covers in the Home row are.";
    selecting calls `setCoverShape` / `setCoverCorners`.
  - Decky's panel lists the Personalize category with the same rows.
- [ ] **Step 2: Run** those test files — Expected: FAIL.
- [ ] **Step 3: Implement.** Move the rows' JSX from GeneralPage into PersonalizePage unchanged except the id prefix
  (`gg:general:` → `gg:personalize:`; check no test or focus-restore code keys on the old ids). Icon: `LuPalette`
  from `react-icons/lu`.
- [ ] **Step 4: Run** — Expected: PASS; `npm test`, `npx tsc --noEmit` green.
- [ ] **Step 5: Commit** `Settings: Personalize page holds the look options`.

### Task 3: Logo shadow and lift (#98)

**Files:**
- Modify: `src/home/homeCss.ts` (`.gh-logo` ~366; `titleBlockLayout`), `src/styles/themeCss.ts` (`.gg-logo`;
  `PAGE_LAYOUT.titleGap` line 171)
- Test: `tests/home/homeCss.test.ts`, the themeCss test (`grep -rl "themeCss" tests`)

**Interfaces:**
- Produces: `LOGO_SHADOW` constant (exported from `src/home/homeCss.ts`, used by both files) built from the 1080p
  values `drop-shadow(0 2px 2px rgba(0,0,0,.65)) drop-shadow(0 2px 10px rgba(0,0,0,.55)) drop-shadow(0 0 32px rgba(0,0,0,.4))`
  through each file's own size helper (`k()` on Home, `d()` on the page).

- [ ] **Step 1: Failing tests.**
  - Both `.gh-logo` and `.gg-logo` rules contain three `drop-shadow(` and no `drop-shadow(0 4px 24px`.
  - `titleBlockLayout(n)` for each title-line count: logo slot top and eyebrow top are 32 less than before (capture
    today's numbers in the test as literals), actions top unchanged.
  - `PAGE_LAYOUT.titleGap` is 68 (36 + 32 at 1080p; confirm `d(1)` is 1 px at 1080p first, else convert).
  - The open motion's page target (`openTargets` uses `L.titleGap`) moves with it: an existing openTargets test's
    title block bottom shifts by 32 × d.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement.** Home: raise the title slot and eyebrow 32 px and add the same to the actions' margin so
  the Play row stays put. Text titles (no logo) keep their text shadow.
- [ ] **Step 4: Run** — Expected: PASS; full suite green.
- [ ] **Step 5: Ally check:** a bright-art game (AC Origins 582160) on Home and its page: shadow on the letters only,
  no edge darkening, logo higher, Home → page open motion lands without a jump. Screenshot both.
- [ ] **Step 6: Commit** `Logo: letter shadow and more room above Play (#98)`.

### Task 4: Cover corners (#99)

**Files:**
- Modify: `src/home/homeCss.ts` (`.gh-cap` ~494 and the wide card / Library card rules), the component that sets
  Home's CSS variables (`grep -n "TITLE_SCALE_VAR" src/home` shows the pattern)
- Test: `tests/home/homeCss.test.ts`, `tests/home/coverLook.test.ts`

**Interfaces:**
- Consumes: `COVER_CORNER_UNITS`, `coverCornersOf` (Task 1).
- Produces: `COVER_RADIUS_VAR = '--gh-cover-radius'`; `coverRadiusPx(corners: CoverCorners, k: (n: number) => number): number`.

- [ ] **Step 1: Failing tests.** `coverRadiusPx('round', k)` = `k(8)`, `'half'` = `k(4)`, `'square'` = 0.
  `.gh-cap`, the wide card and the Library card use `border-radius: var(--gh-cover-radius, <k(8)>px)`; feed cards
  and chips do not.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement**; set the variable on Home's root from `settings.coverCorners`.
- [ ] **Step 4: Run** — PASS; suite green.
- [ ] **Step 5: Commit** `Home: cover corners setting (#99)`.

### Task 5: Square covers

**Files:**
- Modify: `src/home/recentsLayout.ts` (`recentsGeometry`), `src/home/coverLook.ts`, `src/home/RecentsRow.tsx`
  (GameCapsule art), the hook that feeds capsule urls (`grep -rn "capsuleUrls" src/home`)
- Test: `tests/home/recentsLayout.test.ts`, `tests/home/coverLook.test.ts`

**Interfaces:**
- Consumes: `coverShape` (Task 1); `capsuleUrls`, `landscapeUrls`, `customArtVersion` from `src/home/artwork.ts`.
- Produces:
  - `recentsGeometry(scale: number, shape: CoverShape = 'portrait'): RecentsGeometry` — square: `capsuleW === capsuleH`;
    `wideW`, `top` unchanged; `step`/`grow` follow.
  - `isSquareArt(natural: { width: number; height: number } | null): boolean` — true for aspect 0.97..1.03.
  - `squareCover(input: { custom: { url: string; natural: { width: number; height: number } | null } | null; landscape: string[]; portrait: string[] }): { url: string; fit: 'whole' | 'crop' } | null`
    — custom square → whole; else first landscape → crop; else first portrait → crop; else null.
  - `rememberSquare(appId: number, version: number, square: boolean)` / `knownSquare(appId, version): boolean | undefined`
    (session memo, like `knownLogo`).

- [ ] **Step 1: Failing tests.**
  - geometry: `recentsGeometry(1, 'square').capsuleW === recentsGeometry(1, 'square').capsuleH`; portrait unchanged
    from today's numbers; `step` = `capsuleW + gap` in both.
  - `isSquareArt({width:1024,height:1024})` true, `{1000,1030}` true, `{600,900}` false, `null` false.
  - `squareCover`: custom 1024² → `{ url: custom, fit: 'whole' }`; custom 600×900 → first landscape, `'crop'`;
    custom with `natural: null` (not loaded / failed) → landscape crop (**RF2**); no landscape → portrait crop (**RF1**);
    nothing → null.
  - memo: a remembered answer is returned only for the same art version.
- [ ] **Step 2: Run** — FAIL.
- [ ] **Step 3: Implement.** Measure the custom capsule once per art version with an `Image` (onload/onerror; error
  counts as not square), then cache. Crops use `background-size: cover; background-position: center`; whole uses
  `contain`. Square applies to every non-selected card, the Library card, and all cards in the Minimal style; the
  selected card stays wide. Portrait mode is untouched.
- [ ] **Step 4: Run** — PASS; suite green.
- [ ] **Step 5: Ally check:** Square on, a game with a custom square cover (Michael's SteamGridDB pick) shows whole;
  others show their header's centre; scrolling, drag and L1/R1 land on cards. Screenshot.
- [ ] **Step 6: Commit** `Home: square covers, custom square art shown whole`.

### Task 6: HowLongToBeat tier (#97)

**Files:**
- Create: `src/logic/hltbTier.ts`
- Modify: `src/logic/cleanInfo.ts` (`cleanStats`, `homeCleanStats`), `src/home/chips.ts`, `src/home/useHomeData.ts`
  (cache read at ~288 returns all three times), `src/screensaver/stats.ts`, `src/menu/components/GameGlancePages.tsx`
  (GamePage row), Decky panel's Game page section
- Test: `tests/logic/hltbTier.test.ts`, `tests/logic/cleanInfo.test.ts`, `tests/home/chips.test.ts`, the GamePage test

**Interfaces:**
- Consumes: `hltbTier` setting, `setHltbTier` (Task 1); `HltbTimes`, `Tier` from `src/logic/progress.ts`.
- Produces:
  - `HLTB_TIER_LABEL: Record<Tier, string> = { main: 'HLTB main', mainExtras: 'HLTB + Extras', completionist: 'HLTB 100%' }`
    (moved from `src/screensaver/stats.ts`, which imports it).
  - `featuredHltb(times: HltbTimes | null, chosen: Tier): { tier: Tier; hours: number } | null` — chosen first, then
    the others in main → mainExtras → completionist order; a time counts when > 0.
  - `cleanStats(..., tier: Tier = 'main')`, `homeCleanStats(..., tier: Tier = 'main')`; chips input
    `hltbTimes: HltbTimes | null` beside `hltbMainHours` (which `playNext` keeps using).

- [ ] **Step 1: Failing tests.**
  - `featuredHltb({main:30,mainExtras:52,completionist:86}, 'completionist')` → `{ tier:'completionist', hours:86 }`.
  - `featuredHltb({main:30,mainExtras:52,completionist:null}, 'completionist')` → `{ tier:'main', hours:30 }` (**RF3**).
  - `featuredHltb({main:null,mainExtras:12,completionist:null}, 'main')` → `{ tier:'mainExtras', hours:12 }`.
  - all null → null; `null` times → null.
  - cleanStats with tier `'completionist'`: the hltb stat's label `'HLTB 100%'`, value the formatted 86 h, progress
    played/86; with no times its value `'—'` and label of the chosen tier.
  - GamePage: row "HowLongToBeat time" (id `gg:game-page:hltbTier`), segments Main · Main + Extras · 100%, shown only
    when `infoSlots.featured === 'hltb'`; selecting calls `setHltbTier`.
- [ ] **Step 2: Run** — FAIL.
- [ ] **Step 3: Implement**; pass `settings.hltbTier` everywhere the featured HowLongToBeat stat is built (Clean page,
  Home chip, screensaver). The Full look's three-column card is unchanged.
- [ ] **Step 4: Run** — PASS; suite green.
- [ ] **Step 5: Commit** `HowLongToBeat: pick the featured time (#97)`.

### Task 7: Battery percentage follows Steam (#96)

**Files:**
- Modify: `src/home/statusItems.ts`, `src/home/StatusBar.tsx` (line ~214)
- Test: `tests/home/statusItems.test.ts`, the StatusBar test

**Interfaces:**
- Produces: `showBatteryPercent(store: unknown = globalThis.settingsStore): boolean` — reads
  `m_BatteryPreferences.m_currentValue.bShowBatteryPercentage`; returns it when boolean, else `true`; never throws.

- [ ] **Step 1: Failing tests.** `{ m_BatteryPreferences: { m_currentValue: { bShowBatteryPercentage: false } } }` →
  false; `true` → true; `{}`, `undefined`, a getter that throws → true (**RF4**). StatusBar with false renders the icon
  and no `%` text; the aria-label still carries the percentage.
- [ ] **Step 2: Run** — FAIL.
- [ ] **Step 3: Implement**; read at render so returning to Home after changing Steam's setting shows the new state.
- [ ] **Step 4: Run** — PASS; suite green.
- [ ] **Step 5: Commit** `Status bar: battery percentage follows Steam's setting (#96)`.

### Task 8: B on the games row (#93)

**Files:**
- Modify: `src/home/homeBack.ts`, `src/home/RecentsRow.tsx` (`onCancel` ~200), `src/menu/components/GameGlancePages.tsx`
  (HomePage), Decky panel's Home section
- Test: `tests/home/homeBack.test.ts`, the RecentsRow and HomePage tests

**Interfaces:**
- Consumes: `homeBack`, `setHomeBack` (Task 1).
- Produces: `rowBackAction(mode: HomeBack, at: number): 'steam' | 'first' | 'none'` — menu → `'steam'`;
  rowStart with `at > 0` → `'first'`; rowStart at 0 → `'none'`.

- [ ] **Step 1: Failing tests.** The three cases above. RecentsRow: `'steam'` leaves the cancel event unhandled (no
  `preventDefault`/`stopPropagation`); `'first'` handles it and selects index 0; `'none'` handles it and changes
  nothing. The action row's, tabs' and feed's B still go back to the row in both modes (**RF5**, `focusZones.onBack`
  unchanged). HomePage: row "B on the games row" (id `gg:home:homeBack`), segments Open menu · Go to first game.
- [ ] **Step 2: Run** — FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** — PASS; suite green.
- [ ] **Step 5: Ally check:** Open menu mode: B on the row opens the menu (Game Glance's when on, Steam's when off);
  Go to first game mode: B jumps to the first game, then does nothing.
- [ ] **Step 6: Commit** `Home: choose what B does on the games row (#93)`.

### Task 9: Downloads — Scheduled and Unscheduled

**Files:**
- Modify: `src/downloads/steamDownloads.ts`, `src/downloads/downloadsModel.ts`, `src/downloads/DownloadsPage.tsx`,
  `src/i18n/steamText.ts`
- Test: `tests/downloads/steamDownloads.test.ts`, `tests/downloads/downloadsModel.test.ts`, `tests/downloads/downloadsPageView.test.ts`

**Interfaces:**
- Produces:
  - `DownloadsInput` gains `scheduled: RawItem[]`, `unscheduled: RawItem[]` (read from `ScheduledTransfers`,
    `UnqueuedTransfers` via `items()`; missing → []). `RawItem` gains `deferred_time?: unknown`.
  - `DownloadsView` gains `scheduled: WaitingRow[]`, `unscheduled: WaitingRow[]`;
    `interface WaitingRow { appId: number; name: string; line: string; at: number | null; error: boolean; canRemove: boolean }`
    — `at` = `deferred_time` (seconds) for scheduled, null otherwise; `canRemove` true only for scheduled.
  - phrases: `sectionScheduled: p('Downloads_Section_Scheduled', 'Scheduled')`,
    `sectionUnscheduled: p('Downloads_Section_NotQueued', 'Unscheduled')`,
    `scheduledFor: p('Downloads_ScheduledFor_Verbose', 'Scheduled for %1$s')`,
    `downloadNow: p('Downloads_MoveToTop_Tooltip', 'Download now')`, `retry: p('Downloads_Retry_Tooltip', 'Retry')`.

- [ ] **Step 1: Failing tests.**
  - bindings: a store with both lists (plain arrays and the beta's `Map` keyed `'0'`) reads them; a store without them
    gives `[]`; a getter that throws gives `null` from `read()` as today.
  - model: scheduled rows keep Steam's order, `at` from `deferred_time`; an item with `update_result` ≠ 0 has
    `error: true`; unscheduled rows `canRemove: false`; an item already in the queue or completed never shows in
    these lists; the size line uses the same byte formatting as queue rows.
  - page: sections appear between the queue and COMPLETED, titled from `tr('sectionScheduled')` /
    `tr('sectionUnscheduled')`, hidden when empty; a scheduled row's line reads "Scheduled for <date> <time>" (24 h
    when `friendSettings.b24HourClock`); the row button says Download now (Retry on error) and calls
    `bindings.resume(appId)`; Remove appears on scheduled rows only and calls `bindings.remove(appId)`.
- [ ] **Step 2: Run** — FAIL.
- [ ] **Step 3: Implement**; add the new rows' focus ids (`downloads:scheduled:<id>`, `downloads:unscheduled:<id>`)
  to the page's focus order between queue and done.
- [ ] **Step 4: Run** — PASS; suite green.
- [ ] **Step 5: Device check when a game has a waiting update** (both lists were empty on 2026-11-25): rows show,
  Download now starts it. If none turns up, say so in the hand-over.
- [ ] **Step 6: Commit** `Downloads: Scheduled and Unscheduled updates`.

### Task 10: Whole-round device pass

- [ ] Build, back up the Ally bundle, install, reload (rules above). Check Personalize in the menu (grid card, page,
  every row works), corners × shape combos on Home in handheld and docked, and the Clean page with each tier.
- [ ] `npm test` and `npx tsc --noEmit` green; note anything unchecked (PS5/Deck stable, HDR) in the hand-over.
