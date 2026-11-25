# Game Glance 4.1: Personalize, covers, logo and Downloads updates

Status: draft for Michael's review, 2026-11-25. Branch `feature/4.1-personalize` (from rc.4, 204cee7). Mockups: canvas
https://claude.ai/artifact/1PfiVzU9cUmmzs4K9kBrMo (boards named below).

## Why

Users asked for a handful of look and behaviour options after 4.0 (#93, #96, #97, #98, #99), and Downloads hides
updates Steam has scheduled or is waiting on. Each is small; together they risk bloating General. So the look options
get their own place (Personalize) and the rest go where they act.

Goals: fix the five issues, show waiting updates, offer square covers. Non-goals: new art sources for portrait or
hero art, a SteamGridDB API client, corner options for anything but the Home row. Anti-goals: a logo shadow that
darkens the screen edges (what 4.0 removed on purpose); covers that cut custom square art; more rows in General.

## Approaches (square art, the one open "how")

- **Chosen: read Steam's own custom art.** The SteamGridDB Decky plugin writes into Steam's custom art slots, which
  Game Glance already reads (`src/home/artwork.ts`). A custom portrait capsule whose image is square is shown whole;
  everything else is a centred square crop of the wide art (custom wide art first, then the library header): mockup
  option C.
- Rejected: fetch square grids from SteamGridDB ourselves: needs each user's API key and a new download path, and
  Michael scoped square art to users of the plugin.
- Rejected: crop the tall cover (A) or fit it on a blurred fill (B): Michael picked C after seeing all three.

## The parts

### 1. Logo shadow and position (#98), game page and Home

- Replace the single soft shadow with a letter-hugging stack on both logos: `.gh-logo` (`src/home/homeCss.ts`
  ~366) and `.gg-logo` (`src/theme/themeCss.ts` ~985), scaled by the existing size helpers:
  `drop-shadow(0 1px 1px rgba(0,0,0,.65)) drop-shadow(0 1px 5px rgba(0,0,0,.55)) drop-shadow(0 0 16px rgba(0,0,0,.4))`
  at the 1080p reference (the mockup values were at half size; double the offsets and blurs).
- Raise the logo and the line under it by 32 px at 1080p (16 px in the half-size mockup) on the game page, and the
  same on Home, so the gap to the Play row grows. Nothing else moves. The Home → page open motion
  (`src/home/openMotion.ts`, `openTargets.ts`) must keep matching: both ends move together.
- No option. Text titles (no logo) keep today's text shadow.
- Boards: "#98 Game page — proposed", "#98 Home — same shadow and spacing".

### 2. Personalize (settings)

- A seventh card in the menu's Game Glance grid (`GameGlanceGrid`, `CATEGORY_IDS` in
  `src/data/settingsCategories.ts`), last, labelled **Personalize**, summary "Logo, title, color, art and covers".
  General's summary becomes "Data and updates".
- Its page (crumb "Game Glance › Personalize") holds, in order: Game logo, Title size, Accent color (+ its colour
  row), Cover shape (new), Cover corners (new), Hero art, Page shading, Store pill, Family Sharing pill, Player count
  pill. These rows move out of General unchanged (same ids' setters, same copy); General keeps the rest.
- The same category appears in Decky's panel (`src/components/SettingsPanel.tsx`), which shares the categories.
- Settings keys and saved values do not change for moved rows; no migration.
- Boards: "Settings — Game Glance grid gets a Personalize card", "Settings — Personalize page in the menu".

### 3. Cover corners (#99)

- New setting `coverCorners: 'round' | 'half' | 'square'`, default `'round'` (today's 8 units, 12.8 px on the Ally);
  half = 4 units; square = 0.
- Applies to the Home row only: the game covers (`.gh-cap`), the wide selected card and the Library card, plus their
  focus ring and blur layers that inherit the radius. Feed cards, pills and the game page keep theirs.
- Personalize row "Cover corners", segments Round · Half · Square, description "How round the covers in the Home row are."
  (the mockup's "covers and cards" is wrong).

### 4. Square covers

- New setting `coverShape: 'portrait' | 'square'`, default `'portrait'`. Personalize row "Cover shape".
- Square: every unselected cover in the Home row is 1:1 (width = today's cover height); the selected card stays wide
  as today; the Library card turns square too. In the Minimal row style all cards are square. The row layout (`src/home/recentsLayout.ts`) takes the cover width from the shape, so scrolling, drag,
  bumper steps and the Library card keep working.
- Art per game, in order: (1) the custom portrait capsule when its image is square (aspect within 0.97..1.03),
  drawn whole; (2) the wide art (custom wide art, then the library header), cropped to its centre square;
  (3) today's fallback (portrait art cropped to a square) when there is no wide art.
- The aspect is known only after the image loads; measure it the way logos are measured (`src/home/logo.ts`) and
  remember it with the art version (`rt_custom_image_mtime`) so a game's cover doesn't jump on every visit.
- Michael has checked that the SteamGridDB plugin can set a square image as the cover (2026-11-25).
- Portrait mode is unchanged, including a square custom capsule (Steam's own behaviour).

### 5. HowLongToBeat stat in the Clean look (#97)

- New setting `hltbTier: 'main' | 'mainExtras' | 'completionist'`, default `'main'`: which HowLongToBeat time the
  single featured stat shows wherever HowLongToBeat is featured (Clean page, Home's featured chip, the screensaver's
  stat; my call, so one choice means the same everywhere). The Full look's card still shows all three, as today.
- Row in Game page settings, under Look, shown only while HowLongToBeat is featured: "HowLongToBeat time", segments
  Main · Main + Extras · 100%.
- A game without that tier's time falls back to the next available tier in Main → Main + Extras → 100% order, and
  the label says which tier is shown.

### 6. Battery percentage (#96)

- No new Game Glance setting. The status bar's percentage follows Steam's own "Show battery percentage"
  (`settingsStore.m_BatteryPreferences.m_currentValue.bShowBatteryPercentage`), read live so toggling it in Steam
  updates Home without a restart. The battery icon always shows.
- When the setting can't be read (older Steam), show the percentage as today.
- Michael confirmed 2026-11-25: follow Steam's setting even though it is off by default, so most users lose the
  percentage until they switch it on in Steam. Say so in the release notes.

### 7. B button on Home (#93)

- New setting `homeBack: 'menu' | 'rowStart'`, default `'menu'` (my call: the issue asks for the pre-4.0 behaviour
  back; 4.0 today does neither). In Home settings: "B on the games row", segments Open menu · Go to
  first game.
- Open menu: B on the games row is no longer swallowed (`RecentsRow` `onCancel`), so Steam opens its menu as before
  4.0 (Game Glance's menu when that is on).
- Go to first game: B moves the selection to the first game; on the first game B does nothing.
- B in the feed, tabs and action row keeps today's path back to the row (`focusZones.onBack`).

### 8. Downloads: scheduled and unscheduled updates

Read from Steam's own code on the Ally, 2026-11-25 (stable chunk `chunk~2dcc5aaf7.js` and beta `chunk~5ad53110ba.js`,
same logic in both):

- `downloadsStore.ScheduledTransfers`: items with `queue_index === -1`, a `deferred_time` and not `completed`,
  sorted by `deferred_time`. `UnqueuedTransfers`: not `active`, not `completed`, `queue_index == -1`, no
  `deferred_time`, sorted by name. Items have the same shape as the queued ones Game Glance already reads (`appid`,
  `deferred_time` in Unix seconds, `update_type_info`, `buildid`, `target_buildid`, `update_result`,
  `update_error`), so the existing item model and byte sums apply. Read them through the same guarded `items()`
  (the beta keeps per-client maps; `'0'` is the local client).
- Steam's page has four sections in this order: Queued (with Active on top), **Scheduled**, **Unscheduled**
  (`#Downloads_Section_Scheduled`, `#Downloads_Section_NotQueued`; English "Scheduled" and "Unscheduled"),
  Completed. Game Glance adds the two between its queue and Completed, titled with Steam's localized strings (as
  other page text uses `tr`), hidden when empty.
- A scheduled item shows its time as Steam does: "Scheduled for <date> <time>" (`#Downloads_ScheduledFor_Verbose`),
  24-hour clock when the user's friend setting says so.
- Both sections' button is Steam's "Download now" (`#Downloads_MoveToTop_Tooltip`; "Retry" on an error), which
  calls `SteamClient.Downloads.ResumeAppUpdate(appid)`: the existing `resume` binding. No new Steam call.
- Steam offers "Remove from list" on scheduled items but not on unscheduled ones; Game Glance does the same with
  its existing `remove` binding.
- On the Ally both lists were empty at probe time; check with a real waiting update (the mockup's Board:
  "Downloads — scheduled and waiting updates", whose section name "Not queued" becomes "Unscheduled").

## Constraints

- Every Steam read and call is guarded; a missing store or setting leaves today's behaviour.
- CEF probes are read-only; no Steam function is called before its source is read.
- New settings get defaults and readers in `src/data/settings.ts` like the existing ones (`xxxOf(raw?.xxx)`).
- TDD; the whole suite stays green. Ally-check each part; PS5/Deck for TV size and stable Steam.

## Left to the builder

Exact helper names, where the aspect cache lives, the order of tasks, and test layout.
