import { PROFILE_STYLES, PROFILE_STYLE_LABELS } from '../../data/settings';
import { Focusable, NavEntryPositionPreferences } from '@decky/ui';
import type { ReactElement } from 'react';
import { LuArrowUpRight, LuChevronRight, LuPlay } from 'react-icons/lu';
import { everyPageAvailable, GAME_INFO_NOTE, homeRows, ROW_STYLE_LABELS, slotChoices, slotLabel, slotValue, slotValueLabel, statusRows, type CategoryId } from '../../data/settingsCategories';
import { ROW_SORTS, rowSortLabel, sortByLabel, type RowSort } from '../../home/collections';
import { HERO_FIT_COPY, HERO_FIT_LABELS, HERO_FITS, type HeroFit } from '../../home/heroFit';
import { RECOMMENDED_ROW_COPY, RECOMMENDED_ROW_LABELS, RECOMMENDED_ROWS, type RecommendedRow } from '../../home/recommendedRow';
import { PAGE_SHADING_COPY, PAGE_SHADINGS, type PageShading } from '../../home/pageShading';
import { TITLE_SIZE_COPY, TITLE_SIZES, type TitleSize } from '../../home/titleSize';
import { COVER_CORNERS, COVER_SHAPES, type CoverCorners, type CoverShape } from '../../home/coverLook';
import type { Tier } from '../../logic/progress';
import { HOME_BACKS, type HomeBack } from '../../home/homeBack';
import { ROW_STYLES, type RowStyle } from '../../home/recentsLayout';
import { SLOT_INDEXES } from '../../logic/infoSlots';
import { GAME_INFO_VIEW, HOME_ROW_VIEW, VERSIONS_VIEW } from '../views';
import type { PageProps, SlotPickerProps } from './gameGlanceTypes';
import { MenuAction } from './MenuAction';
import { Crumb, SegmentRow, ColorRow, ToggleRow } from './SettingRows';
import { ACCENT_MODE_COPY, ACCENT_MODE_LABELS, ACCENT_SWATCHES, type AccentMode } from '../../home/accentChoice';

const rows = (children: ReactElement[] | ReactElement) => <Focusable className="gg-plugin-rows" flow-children="column">{children}</Focusable>;
const error = (text: string) => text ? <p className="gg-menu-error" role="alert">{text}</p> : null;

export function HomePage({ v, a }: PageProps) {
    const s = v.settings;
    const shown = homeRows(s, v.collectionRow);
    const has = (row: (typeof shown)[number]) => shown.includes(row);
    return <>
        <Crumb parent="Game Glance" title="Home" />
        {rows(<>
            <ToggleRow id="gg:home:spotlightHome" label="Spotlight Home" description="Replaces Steam's Home screen. Off returns Steam's own Home."
                checked={s.spotlightHome} onChange={value => a.run(a.store.setSpotlightHome(value))} />
            {has('gamesRow') && <h3>Games row</h3>}
            {has('gamesRow') && <MenuAction id="gg:home:games" className="gg-plugin-picker" onAction={() => a.open(HOME_ROW_VIEW)}>
                <span>Games</span><span className="gg-plugin-value">{v.rowName}<LuChevronRight aria-hidden="true" /></span>
            </MenuAction>}
            {has('rowSort') && <SegmentRow<RowSort> id="gg:home:sort" label={sortByLabel()} options={ROW_SORTS}
                labels={Object.fromEntries(ROW_SORTS.map(sort => [sort, rowSortLabel(sort)])) as Record<RowSort, string>}
                value={s.homeRowSort} onSelect={value => a.run(a.store.setHomeRowSort(value))} />}
            {has('rowStyle') && <SegmentRow<RowStyle> id="gg:home:rowStyle" label="Style" options={ROW_STYLES} labels={ROW_STYLE_LABELS}
                description="Steam: the first game stays wide. Spotlight: the selected game stays wide at the left. Minimal: all cards stay small."
                value={s.homeRowStyle} onSelect={value => a.run(a.store.setHomeRowStyle(value))} />}
            {has('grayUninstalled') && <ToggleRow id="gg:home:grayUninstalled" label="Gray out uninstalled games"
                description="Shows uninstalled Steam games in gray until selected." checked={s.homeGrayUninstalled}
                onChange={value => a.run(a.store.setHomeGrayUninstalled(value))} />}
            {has('homeBack') && <SegmentRow<HomeBack> id="gg:home:homeBack" label="B on the games row"
                description="Open menu: B opens the menu, as before 4.0. Go to first game: B jumps back to the start of the row."
                options={HOME_BACKS} labels={{ menu: 'Open menu', rowStart: 'Go to first game' }} value={s.homeBack} onSelect={value => a.run(a.store.setHomeBack(value))} />}
            {has('news') && <h3>Feed</h3>}
            {has('news') && <ToggleRow id="gg:home:news" label="What's new" description="News and events from your games, and recently updated games."
                checked={s.feedTabs.news} onChange={value => a.run(a.store.setFeedTab('news', value))} />}
            {has('friends') && <ToggleRow id="gg:home:friends" label="Friends" description="What your friends are playing, and what is trending among them."
                checked={s.feedTabs.friends} onChange={value => a.run(a.store.setFeedTab('friends', value))} />}
            {has('recommended') && <ToggleRow id="gg:home:recommended" label="Recommended" description="Games from your library to play next."
                checked={s.feedTabs.recommended} onChange={value => a.run(a.store.setFeedTab('recommended', value))} />}
            {has('recommendedRow') && <SegmentRow<RecommendedRow> id="gg:home:recommendedRow" label="Recommended row" options={RECOMMENDED_ROWS}
                labels={RECOMMENDED_ROW_LABELS} description={RECOMMENDED_ROW_COPY[s.recommendedRow]}
                value={s.recommendedRow} onSelect={value => a.run(a.store.setRecommendedRow(value))} />}
            {has('wishlistDeals') && <ToggleRow id="gg:home:wishlistDeals" label="Show wishlist deals"
                description="Sends your Steam ID to Steam's public store to find games on sale from your wishlist. Off by default."
                checked={s.wishlistDeals} onChange={value => a.run(a.store.setWishlistDeals(value))} />}
        </>)}
        {error(v.error)}
    </>;
}

export function HomeRowPicker({ v, a }: PageProps) {
    return <>
        <Crumb parent="Home" title="Games row" />
        <Focusable className="gg-plugin-list" flow-children="column">{v.rowChoices.map(choice =>
            <MenuAction key={choice.id} id={`gg:home:row:${choice.id}`} className="gg-plugin-picker" selected={choice.id === v.rowChosen}
                onAction={() => { a.run(a.store.setHomeRow(choice.id)); a.back(); }}>{choice.label}</MenuAction>)}
        </Focusable>
    </>;
}

export function GameInfoPicker({ v, a, slot }: SlotPickerProps) {
    const current = slotValue(v.settings, slot);
    return <>
        <Crumb parent="Game page" title={slotLabel(slot)} />
        <Focusable className="gg-plugin-list" flow-children="column">{slotChoices(slot).map(choice =>
            <MenuAction key={choice ?? 'none'} id={`${GAME_INFO_VIEW}:${slot}:${choice ?? 'none'}`} className="gg-plugin-picker" selected={choice === current}
                onAction={() => { a.run(a.store.setInfoSlot(slot, choice)); a.back(); }}>{slotValueLabel(choice)}</MenuAction>)}
        </Focusable>
    </>;
}

export function GamePage({ v, a }: PageProps) {
    const game = v.game;
    return <>
        <Crumb parent="Game Glance" title="Game page" />
        {rows(<>
            <SegmentRow<'full' | 'clean'> id="gg:game-page:look" label="Look" options={['full', 'clean']} labels={{ full: 'Full', clean: 'Clean' }}
                description="Full: description and featured cards. Clean: one row at the bottom over the full art."
                value={v.settings.cleanPage ? 'clean' : 'full'} onSelect={value => a.run(a.store.setCleanPage(value === 'clean'))} />
            <h3>Game info</h3>
            <p className="gg-plugin-note">{GAME_INFO_NOTE}</p>
            {SLOT_INDEXES.map(slot => <MenuAction key={slot} id={`gg:game-page:slot:${slot}`} className="gg-plugin-picker" onAction={() => a.open(`${GAME_INFO_VIEW}:${slot}`)}>
                <span>{slotLabel(slot)}</span><span className="gg-plugin-value">{slotValueLabel(slotValue(v.settings, slot))}<LuChevronRight aria-hidden="true" /></span>
            </MenuAction>)}
            {v.settings.infoSlots.featured === 'hltb' && <SegmentRow<Tier> id="gg:game-page:hltbTier" label="HowLongToBeat time"
                description="Which time the featured HowLongToBeat stat shows. A game without it shows the next it has."
                options={['main', 'mainExtras', 'completionist']} labels={{ main: 'Main', mainExtras: 'Main + Extras', completionist: '100%' }}
                value={v.settings.hltbTier} onSelect={value => a.run(a.store.setHltbTier(value))} />}
            <h3>HowLongToBeat match</h3>
            {game ? <div className="gg-plugin-card">
                <div className="gg-plugin-card-title"><span>{game.name}</span><span className="gg-plugin-dim">{game.match}</span></div>
                <Focusable className="gg-plugin-buttons" flow-children="row">
                    <MenuAction id="gg:game-page:change" onAction={a.changeMatch}>Change match</MenuAction>
                    {game.matched && <MenuAction id="gg:game-page:open" onAction={a.openHltb}><LuArrowUpRight aria-hidden="true" />Open on HowLongToBeat</MenuAction>}
                    {game.override && <MenuAction id="gg:game-page:remove" onAction={a.removeOverride}>Remove override</MenuAction>}
                </Focusable>
            </div> : <p className="gg-plugin-note">Open a game page first.</p>}
        </>)}
        {error(v.error)}
    </>;
}

export function StatusBarPage({ v, a }: PageProps) {
    const s = v.settings;
    const shown = statusRows(s);
    return <>
        <Crumb parent="Game Glance" title="Status bar & footer" />
        {shown.length === 0 ? <p className="gg-plugin-note">Turn on Spotlight Home to use the status bar and footer.</p> : rows(<>
            <ToggleRow id="gg:status-bar:statusBar" label="Status bar" description="Clock, battery and connection at the top-right of Home."
                checked={s.homeStatusBar} onChange={value => a.run(a.store.setHomeStatusBar(value))} />
            {shown.includes('statusAvatar') && <SegmentRow id="gg:status-bar:statusAvatar" label="Profile style"
                options={PROFILE_STYLES} labels={PROFILE_STYLE_LABELS} value={s.profileStyle ?? (s.statusAvatar ? 'square' : 'dot')}
                onSelect={value => a.run(a.store.setProfileStyle(value))} />}
            {shown.includes('expandedControls') && <h3>Controls</h3>}
            {shown.includes('expandedControls') && <ToggleRow id="gg:status-bar:expandedControls" label="Expanded Home controls"
                description="Matching controller prompts and individually selectable status items." checked={s.homeExpandedControls}
                onChange={value => a.run(a.store.setHomeExpandedControls(value))} />}
            {shown.includes('everyPage') && <ToggleRow id="gg:status-bar:everyPage" label="On every page"
                description="The status bar and footer on every Steam page, not only Home." checked={s.chromeEveryPage}
                disabled={!everyPageAvailable(s)} onChange={value => a.run(a.store.setChromeEveryPage(value))} />}
        </>)}
        {error(v.error)}
    </>;
}

export function MenuPage({ v, a }: PageProps) {
    return <>
        <Crumb parent="Game Glance" title="Menu" />
        {rows(<>
            <ToggleRow id="gg:menu:enabled" label="Game Glance menu" description="Replaces the Home and quick access menus. Off closes this menu and returns Steam's own."
                checked={v.menuEnabled} disabled={!v.menuReady} onChange={value => a.run(a.setMenuEnabled(value))} />
            <ToggleRow id="gg:menu:restyle-steam-settings" label="Restyle Steam's menus" description="Apply the Game Glance theme to Steam's context menus."
                checked={v.restyleSteamSettings} disabled={!v.menuReady || !v.menuEnabled} onChange={value => a.run(a.setRestyleSteamSettings(value))} />
            <h3>Social</h3>
            <SegmentRow<'compact' | 'radial'> id="gg:menu:keyboard" label="Keyboard" description="The keyboard for the message field."
                options={['compact', 'radial']} labels={{ compact: 'Compact', radial: 'Radial' }} value={v.socialKeyboard}
                onSelect={value => a.run(a.setSocialKeyboard(value))} />
        </>)}
        {error(v.error)}
    </>;
}

export function ScreensaverPage({ v, a }: PageProps) {
    const saver = v.settings.screensaver;
    const preview = saver.enabled && v.screensaverAvailable
        ? <MenuAction id="gg:screensaver:preview" onAction={a.preview}><LuPlay aria-hidden="true" />Preview</MenuAction> : undefined;
    return <>
        <Crumb parent="Game Glance" title="Screensaver" aside={preview} />
        {!v.screensaverAvailable ? <p className="gg-plugin-note">Needs a newer Steam client, one with the screensaver (Settings → Customization → Screensaver).</p> : rows(<>
            <ToggleRow id="gg:screensaver:enabled" label="Game Glance screensaver"
                description="Steam's Game Slideshow with the games of your Games row and their custom art. Off returns Steam's own."
                checked={saver.enabled} onChange={value => a.run(a.store.setScreensaver({ enabled: value }))} />
            {saver.enabled && <h3>Show over the art</h3>}
            {saver.enabled && <Focusable className="gg-plugin-switches" flow-children="grid" navEntryPreferPosition={NavEntryPositionPreferences.MAINTAIN_X}>
                <ToggleRow id="gg:screensaver:logo" label="Logo" checked={saver.logo} onChange={value => a.run(a.store.setScreensaver({ logo: value }))} />
                <ToggleRow id="gg:screensaver:statusBar" label="Status bar" checked={saver.statusBar} onChange={value => a.run(a.store.setScreensaver({ statusBar: value }))} />
                <ToggleRow id="gg:screensaver:stats" label="Stats" checked={saver.stats} onChange={value => a.run(a.store.setScreensaver({ stats: value }))} />
            </Focusable>}
            {saver.enabled && <p className="gg-plugin-note">Logo at the bottom-left, status bar at the top-right, and a stats card with play time, HowLongToBeat and achievements. Turn all three off for only the art.</p>}
        </>)}
        {error(v.error)}
    </>;
}

export function GeneralPage({ v, a }: PageProps) {
    const s = v.settings;
    const f = v.fetching;
    return <>
        <Crumb parent="Game Glance" title="General" />
        {rows(<>
            <ToggleRow id="gg:general:enabled" label="Game Glance" description="Off turns Game Glance off everywhere: game page, Home, menu and screensaver."
                checked={s.enabled} onChange={value => a.run(a.store.setEnabled(value))} />
            {/* Which parts of Steam Game Glance replaces (Michael, 2026-11-29). The Library's own options live in its Options menu only. */}
            <h3>Pages</h3>
            <ToggleRow id="gg:general:libraryPage" label="Library page (preview)" description="Game Glance's Library in place of Steam's, to try out. Steam's stays one button away (Y)."
                checked={s.libraryPage} onChange={value => a.run(a.store.setLibraryPage(value))} />
            <ToggleRow id="gg:general:mediaPage" label="Media page" description="Game Glance's screenshots and recordings in place of Steam's Media."
                checked={s.mediaPage} onChange={value => a.run(a.store.setMediaPage(value))} />
            <ToggleRow id="gg:general:downloadsPage" label="Downloads page" description="Game Glance's Downloads in place of Steam's."
                checked={s.downloadsPage} onChange={value => a.run(a.store.setDownloadsPage(value))} />
            <ToggleRow id="gg:general:storagePage" label="Storage page" description="Navigate's Storage opens Game Glance's Storage. Off: Steam's own Storage settings."
                checked={s.storagePage} onChange={value => a.run(a.store.setStoragePage(value))} />
            <ToggleRow id="gg:general:settingsPage" label="Settings page (in progress)" description="Game Glance's Settings in place of Steam's. Steam's pages stay one button away."
                checked={s.settingsPage} onChange={value => a.run(a.store.setSettingsPage(value))} />
            <h3>Data</h3>
            <ToggleRow id="gg:general:autoPreload" label="Pre-load new games automatically" description="Checks for new installs every 30 minutes and fetches their game info."
                checked={s.autoPreload} onChange={value => a.run(a.store.setAutoPreload(value))} />
            <p className="gg-plugin-note">{f.running ? `${f.found} found so far. You can close this menu.` : 'Fills in times and descriptions for every installed game, about one per second.'}</p>
            <Focusable className="gg-plugin-buttons" flow-children="row">
                <MenuAction id="gg:general:preload" onAction={a.togglePreload}>{f.running ? `Stop (${f.done} / ${f.total || '…'})` : 'Pre-load installed games'}</MenuAction>
                <MenuAction id="gg:general:clearCache" onAction={a.clearCache}>Clear cached data</MenuAction>
            </Focusable>
            <h3>Updates</h3>
            <p className="gg-plugin-note">{v.update.line}</p>
            <Focusable className="gg-plugin-buttons" flow-children="row">
                {v.update.available && <MenuAction id="gg:general:update" disabled={v.update.installing} onAction={a.installUpdate}>{`Update to ${v.update.available}`}</MenuAction>}
                <MenuAction id="gg:general:check" disabled={v.update.checking} onAction={a.checkUpdate}>Check for updates</MenuAction>
                <MenuAction id="gg:general:versions" onAction={() => a.open(VERSIONS_VIEW)}>Choose version</MenuAction>
            </Focusable>
        </>)}
        {error(v.error)}
    </>;
}

/** Game Glance › Personalize: how Home and the game page look (moved out of General in 4.1, plus the Home row's covers). */
export function PersonalizePage({ v, a }: PageProps) {
    const s = v.settings;
    return <>
        <Crumb parent="Game Glance" title="Personalize" />
        {rows(<>
            <ToggleRow id="gg:personalize:gameLogo" label="Game logo" description="The game's logo instead of its name. A game without one keeps its name."
                checked={s.gameLogo} onChange={value => a.run(a.store.setGameLogo(value))} />
            <SegmentRow<TitleSize> id="gg:personalize:titleSize" label="Title size" description={TITLE_SIZE_COPY[s.titleSize].description}
                options={TITLE_SIZES} labels={{ small: TITLE_SIZE_COPY.small.label, medium: TITLE_SIZE_COPY.medium.label, large: TITLE_SIZE_COPY.large.label }}
                value={s.titleSize} onSelect={value => a.run(a.store.setTitleSize(value))} />
            <SegmentRow<AccentMode> id="gg:personalize:accentMode" label="Accent color" description={ACCENT_MODE_COPY[s.accentMode]}
                options={['adaptive', 'custom']} labels={ACCENT_MODE_LABELS} value={s.accentMode} onSelect={value => a.run(a.store.setAccent({ accentMode: value }))} />
            <ColorRow id="gg:personalize:accentColor" label={s.accentMode === 'custom' ? 'Your color' : 'Color when the art has none'} swatches={ACCENT_SWATCHES}
                value={s.accentColor} onSelect={color => a.run(a.store.setAccent({ accentColor: color }))} />
            <SegmentRow<CoverShape> id="gg:personalize:coverShape" label="Cover shape" description="The shape of the covers in the Home row."
                options={COVER_SHAPES} labels={{ portrait: 'Portrait', square: 'Square' }} value={s.coverShape} onSelect={value => a.run(a.store.setCoverShape(value))} />
            <SegmentRow<CoverCorners> id="gg:personalize:coverCorners" label="Cover corners" description="How round the covers in the Home row are."
                options={COVER_CORNERS} labels={{ round: 'Round', half: 'Half', square: 'Square' }} value={s.coverCorners} onSelect={value => a.run(a.store.setCoverCorners(value))} />
            <SegmentRow<HeroFit> id="gg:personalize:heroFit" label="Hero art" description={HERO_FIT_COPY[s.heroFit]} options={HERO_FITS}
                labels={HERO_FIT_LABELS} value={s.heroFit} onSelect={value => a.run(a.store.setHeroFit(value))} />
            <SegmentRow<PageShading> id="gg:personalize:pageShading" label="Page shading" description={PAGE_SHADING_COPY[s.pageShading].description}
                options={PAGE_SHADINGS} labels={{ bottom: PAGE_SHADING_COPY.bottom.label, none: PAGE_SHADING_COPY.none.label }}
                value={s.pageShading} onSelect={value => a.run(a.store.setPageShading(value))} />
            <ToggleRow id="gg:personalize:storePill" label="Store pill" description="The game's store (Steam, GOG, Epic...) beside the Play row. Off also hides the store version choice it opens."
                checked={s.storePill} onChange={value => a.run(a.store.setStorePill(value))} />
            <ToggleRow id="gg:personalize:familyPill" label="Family Sharing pill" description="Whose library a shared game comes from. Off also hides the choice of copy it opens."
                checked={s.familyPill} onChange={value => a.run(a.store.setFamilyPill(value))} />
            <ToggleRow id="gg:personalize:playerCountPill" label="Player count" description="How many people are playing now, from Steam."
                checked={s.playerCountPill} onChange={value => a.run(a.store.setPlayerCountPill(value))} />
        </>)}
        {error(v.error)}
    </>;
}

/** General › Choose version: every published version inside the menu. Picking one hands over to Decky's own prompt. */
export function VersionPicker({ v, a }: PageProps) {
    const x = v.versions;
    return <>
        <Crumb parent="General" title="Choose version" />
        {rows(<>
            <ToggleRow id="gg:versions:prereleases" label="Show prereleases" description="Optional test builds, labelled prerelease."
                checked={x.showPrereleases} onChange={a.setShowPrereleases} />
            <p className="gg-plugin-note">{x.note}</p>
        </>)}
        <Focusable className="gg-plugin-list" flow-children="column">{x.choices.map(choice =>
            <MenuAction key={choice.version} id={`gg:versions:v:${choice.version}`} className="gg-plugin-picker" selected={choice.installed}
                disabled={choice.installed || x.loading || x.installing} onAction={() => a.installVersion(choice.version)}>{choice.label}</MenuAction>)}
        </Focusable>
        <Focusable className="gg-plugin-buttons" flow-children="row">
            <MenuAction id="gg:versions:refresh" disabled={x.loading || x.installing} onAction={a.refreshVersions}>Refresh versions</MenuAction>
        </Focusable>
        {error(v.error)}
    </>;
}

export const CATEGORY_PAGES: Record<CategoryId, (props: PageProps) => ReactElement> = {
    home: HomePage, 'game-page': GamePage, 'status-bar': StatusBarPage, menu: MenuPage, screensaver: ScreensaverPage, general: GeneralPage, personalize: PersonalizePage,
};
