import { MenuPreferences } from '../menu/components/MenuPreferences';
import { toaster } from '@decky/api';
import { HERO_FIT_COPY, HERO_FIT_LABELS, HERO_FITS, HeroFit } from '../home/heroFit';
import { RECOMMENDED_ROW_COPY, RECOMMENDED_ROW_LABELS, RECOMMENDED_ROWS, RecommendedRow } from '../home/recommendedRow';
import { PAGE_SHADINGS, PAGE_SHADING_COPY, PageShading } from '../home/pageShading';
import { TITLE_SIZES, TITLE_SIZE_COPY, TitleSize } from '../home/titleSize';
import { ACCENT_MODE_COPY, ACCENT_MODE_LABELS, ACCENT_SWATCHES, AccentMode } from '../home/accentChoice';
import { ButtonItem, DropdownItem, Navigation, PanelSection, PanelSectionRow, TextField, ToggleField } from '@decky/ui';
import type { Tier } from '../logic/progress';
import type { HomeBack } from '../home/homeBack';
import { COVER_CORNERS, COVER_SHAPES, type CoverCorners, type CoverShape } from '../home/coverLook';
import { ReactElement, useEffect, useMemo, useState } from 'react';
import { cache, overrides } from '../data/cache';
import { useCurrentGame } from '../data/currentGame';
import { fetchAll, useFetchAll } from '../data/fetchAll';
import { PROFILE_STYLES, PROFILE_STYLE_LABELS, settings, useSettings } from '../data/settings';
import { UpdatesSection } from './UpdatesSection';
import { everyPageAvailable, GAME_INFO_NOTE, homeRows, HomeRow, matchLine, slotChoices, slotLabel, slotValue, slotValueLabel, StatusRow, statusRows } from '../data/settingsCategories';
import { SLOT_INDEXES, type StatId } from '../logic/infoSlots';
import { checkOverride } from '../logic/hltbId';
import { PLUGIN_NAME } from '../constants';
import { RECENT_ROW, ROW_SORTS, RowSort, rowSortLabel, sortByLabel, steamHomeCollections } from '../home/collections';
import { RowStyle } from '../home/recentsLayout';
import { tr } from '../i18n/steamText';
import { previewScreensaver, screensaverAvailable } from '../screensaver/steamScreensaver';

export function SettingsPanel() {
    const { enabled, autoPreload, libraryPage, mediaPage, downloadsPage, storagePage, settingsPage, spotlightHome, wishlistDeals, cleanPage, infoSlots, homeStatusBar, homeExpandedControls, chromeEveryPage, profileStyle, statusAvatar, gameLogo, titleSize, accentMode, accentColor, storePill, familyPill, playerCountPill, homeRow, homeRowSort, homeRowStyle, homeGrayUninstalled, heroFit, pageShading, feedTabs, screensaver, recommendedRow, coverShape, coverCorners, hltbTier, homeBack } = useSettings();
    // Read when the panel opens, so a collection made since shows up.
    const collections = useMemo(steamHomeCollections, []);
    const rowChosen = collections.some((c) => c.id === homeRow) ? homeRow : RECENT_ROW;
    const { game, hltb } = useCurrentGame();
    const fetching = useFetchAll();
    const [input, setInput] = useState('');
    const [overrideId, setOverrideId] = useState<number | null>(null);

    useEffect(() => {
        if (!game) return;
        overrides.get(game.appId).then(setOverrideId, () => setOverrideId(null));
    }, [game?.appId]);

    const match = matchLine(overrideId, hltb);

    const save = async () => {
        if (!game) return;
        const checked = checkOverride(input, game.appId);
        if ('error' in checked) {
            toaster.toast({ title: PLUGIN_NAME, body: checked.error });
            return;
        }
        const id = checked.id;
        await overrides.set(game.appId, id);
        setOverrideId(id);
        setInput('');
        toaster.toast({ title: PLUGIN_NAME, body: `Using HowLongToBeat #${id} for ${game.name}.` });
    };

    const remove = async () => {
        if (!game) return;
        await overrides.remove(game.appId);
        setOverrideId(null);
    };

    // Home's rows, in settingsCategories' order: each only while the row it depends on is on.
    const homeRowControl: Record<HomeRow, ReactElement> = {
        spotlightHome: (
            <ToggleField
                label="Spotlight Home"
                description="Replaces Steam's Home screen. Off returns Steam's own Home."
                checked={spotlightHome}
                onChange={(value) => settings.setSpotlightHome(value)}
            />
        ),
        gamesRow: (
            <DropdownItem
                label="Games row"
                description="Your recent games, All installed games (Steam and non-Steam together), or one of your collections."
                menuLabel="Games row"
                rgOptions={[{ data: RECENT_ROW, label: tr('recentGames') }, ...collections.map((c) => ({ data: c.id, label: `${c.name} (${c.count})` }))]}
                selectedOption={rowChosen}
                onChange={(option) => settings.setHomeRow(String(option.data))}
            />
        ),
        rowSort: (
            <DropdownItem
                label={sortByLabel()}
                menuLabel={sortByLabel()}
                rgOptions={ROW_SORTS.map((s) => ({ data: s, label: rowSortLabel(s) }))}
                selectedOption={homeRowSort}
                onChange={(option) => settings.setHomeRowSort(option.data as RowSort)}
            />
        ),
        rowStyle: (
            <DropdownItem
                label="Games row style"
                description="Steam: the first game stays wide and selection moves along the row. Spotlight: the selected game stays wide at the left. Minimal: all cards stay small."
                menuLabel="Games row style"
                rgOptions={[{ data: 'steam', label: 'Steam' }, { data: 'spotlight', label: 'Spotlight' }, { data: 'minimal', label: 'Minimal' }]}
                selectedOption={homeRowStyle}
                onChange={(option) => settings.setHomeRowStyle(option.data as RowStyle)}
            />
        ),
        grayUninstalled: (
            <ToggleField
                label="Gray out uninstalled games"
                description="Shows uninstalled Steam games in gray until selected. Turn off to keep their artwork in color."
                checked={homeGrayUninstalled}
                onChange={(value) => settings.setHomeGrayUninstalled(value)}
            />
        ),
        homeBack: (
            <DropdownItem
                label="B on the games row"
                description="Open menu: B opens the menu, as before 4.0. Go to first game: B jumps back to the start of the row."
                menuLabel="B on the games row"
                rgOptions={[{ data: 'menu', label: 'Open menu' }, { data: 'rowStart', label: 'Go to first game' }]}
                selectedOption={homeBack}
                onChange={(option) => settings.setHomeBack(option.data as HomeBack)}
            />
        ),
        recommendedRow: (
            <DropdownItem
                label="Recommended row"
                description={RECOMMENDED_ROW_COPY[recommendedRow]}
                menuLabel="Recommended row"
                rgOptions={RECOMMENDED_ROWS.map((row) => ({ data: row, label: RECOMMENDED_ROW_LABELS[row] }))}
                selectedOption={recommendedRow}
                onChange={(option) => settings.setRecommendedRow(option.data as RecommendedRow)}
            />
        ),
        wishlistDeals: (
            <ToggleField
                label="Show wishlist deals"
                description="Sends your Steam ID to Steam's public store to find games on sale from your wishlist. Off by default."
                checked={wishlistDeals}
                onChange={(value) => settings.setWishlistDeals(value)}
            />
        ),
        news: (
            <ToggleField
                label="What's new"
                description="News and events from your games, and recently updated games."
                checked={feedTabs.news}
                onChange={(value) => settings.setFeedTab('news', value)}
            />
        ),
        friends: (
            <ToggleField
                label="Friends"
                description="What your friends are playing, and what is trending among them."
                checked={feedTabs.friends}
                onChange={(value) => settings.setFeedTab('friends', value)}
            />
        ),
        recommended: (
            <ToggleField
                label="Recommended"
                description="Games from your library to play next."
                checked={feedTabs.recommended}
                onChange={(value) => settings.setFeedTab('recommended', value)}
            />
        ),
    };

    // The status bar and footer's rows, in the same order; each only while the row it depends on is on.
    const statusRowControl: Record<StatusRow, ReactElement> = {
        statusBar: (
            <ToggleField
                label="Status bar"
                description="Clock, battery and connection at the top-right. Moving up to Steam's own top bar hides it."
                checked={homeStatusBar}
                onChange={(value) => settings.setHomeStatusBar(value)}
            />
        ),
        statusAvatar: (
            <DropdownItem
                label="Status bar profile style"
                description="Show a presence dot or an avatar with a coloured ring."
                rgOptions={PROFILE_STYLES.map(style => ({ data: style, label: PROFILE_STYLE_LABELS[style] }))}
                selectedOption={profileStyle ?? (statusAvatar ? 'square' : 'dot')}
                onChange={option => settings.setProfileStyle(option.data)}
            />
        ),
        expandedControls: (
            <ToggleField label="Expanded Home controls" description="Matching controller prompts and individually selectable status items."
                checked={homeExpandedControls} onChange={value => settings.setHomeExpandedControls(value)} />
        ),
        everyPage: (
            <ToggleField label="On every page" description="Use the status bar and footer on every Steam page, not only Home."
                disabled={!everyPageAvailable({ enabled, spotlightHome, homeStatusBar, homeExpandedControls })}
                checked={chromeEveryPage} onChange={value => settings.setChromeEveryPage(value)} />
        ),
    };

    return (
        <>
            <PanelSection title="Pages">
                <PanelSectionRow>
                    <ToggleField label="Library page (preview)" description="Game Glance's Library in place of Steam's, to try out. Steam's stays one button away (Y)."
                        checked={libraryPage} onChange={(value) => settings.setLibraryPage(value)} />
                </PanelSectionRow>
                <PanelSectionRow>
                    <ToggleField label="Media page" description="Game Glance's screenshots and recordings in place of Steam's Media."
                        checked={mediaPage} onChange={(value) => settings.setMediaPage(value)} />
                </PanelSectionRow>
                <PanelSectionRow>
                    <ToggleField label="Downloads page" description="Game Glance's Downloads in place of Steam's."
                        checked={downloadsPage} onChange={(value) => settings.setDownloadsPage(value)} />
                </PanelSectionRow>
                <PanelSectionRow>
                    <ToggleField label="Storage page" description="Navigate's Storage opens Game Glance's Storage. Off: Steam's own Storage settings."
                        checked={storagePage} onChange={(value) => settings.setStoragePage(value)} />
                </PanelSectionRow>
                <PanelSectionRow>
                    <ToggleField label="Settings page (in progress)" description="Game Glance's Settings in place of Steam's. Steam's pages stay one button away."
                        checked={settingsPage} onChange={(value) => settings.setSettingsPage(value)} />
                </PanelSectionRow>
            </PanelSection>
            <PanelSection title="Home">
                {homeRows({ spotlightHome, feedTabs }, rowChosen !== RECENT_ROW).map((row) => (
                    <PanelSectionRow key={row}>{homeRowControl[row]}</PanelSectionRow>
                ))}
            </PanelSection>
            <PanelSection title="Game page">
                {enabled && (
                    <PanelSectionRow>
                        <ToggleField
                            label="Clean look"
                            description="One row at the bottom: Play, your stats and the store, over the full art. No description or HowLongToBeat cards."
                            checked={cleanPage}
                            onChange={(value) => settings.setCleanPage(value)}
                        />
                    </PanelSectionRow>
                )}
                {enabled && (
                    <>
                        <PanelSectionRow>
                            <div style={{ fontWeight: 'bold' }}>Game info</div>
                            <div style={{ opacity: 0.7, fontSize: '12px' }}>{GAME_INFO_NOTE}</div>
                        </PanelSectionRow>
                        {SLOT_INDEXES.map((slot) => (
                            <PanelSectionRow key={slot}>
                                <DropdownItem
                                    label={slotLabel(slot)}
                                    menuLabel={slotLabel(slot)}
                                    rgOptions={slotChoices(slot).map((id) => ({ data: id ?? 'none', label: slotValueLabel(id) }))}
                                    selectedOption={slotValue({ infoSlots }, slot) ?? 'none'}
                                    onChange={(option) => settings.setInfoSlot(slot, option.data === 'none' ? null : (option.data as StatId))}
                                />
                            </PanelSectionRow>
                        ))}
                        {infoSlots.featured === 'hltb' && (
                            <PanelSectionRow>
                                <DropdownItem
                                    label="HowLongToBeat time"
                                    description="Which time the featured HowLongToBeat stat shows. A game without it shows the next it has."
                                    menuLabel="HowLongToBeat time"
                                    rgOptions={[{ data: 'main', label: 'Main' }, { data: 'mainExtras', label: 'Main + Extras' }, { data: 'completionist', label: '100%' }]}
                                    selectedOption={hltbTier}
                                    onChange={(option) => settings.setHltbTier(option.data as Tier)}
                                />
                            </PanelSectionRow>
                        )}
                    </>
                )}
                {game ? (
                    <>
                        <PanelSectionRow>
                            <div>{game.name}</div>
                            <div style={{ opacity: 0.7, fontSize: '12px' }}>{match}</div>
                        </PanelSectionRow>
                        {hltb?.status === 'found' && (
                            <PanelSectionRow>
                                <ButtonItem
                                    layout="below"
                                    onClick={() => Navigation.NavigateToExternalWeb(`https://howlongtobeat.com/game/${hltb.gameId}`)}
                                >
                                    Open on HowLongToBeat
                                </ButtonItem>
                            </PanelSectionRow>
                        )}
                        <PanelSectionRow>
                            <TextField label="HowLongToBeat link or ID" value={input} onChange={(e) => setInput(e.target.value)} />
                        </PanelSectionRow>
                        <PanelSectionRow>
                            <ButtonItem layout="below" onClick={save}>Use this game</ButtonItem>
                        </PanelSectionRow>
                        {overrideId !== null && (
                            <PanelSectionRow>
                                <ButtonItem layout="below" onClick={remove}>Remove override</ButtonItem>
                            </PanelSectionRow>
                        )}
                    </>
                ) : (
                    <PanelSectionRow>Open a game page first.</PanelSectionRow>
                )}
            </PanelSection>
            <PanelSection title="Status bar & footer">
                {statusRows({ spotlightHome, homeStatusBar }).length === 0
                    ? <PanelSectionRow>Turn on Spotlight Home to use the status bar and footer.</PanelSectionRow>
                    : statusRows({ spotlightHome, homeStatusBar }).map((row) => <PanelSectionRow key={row}>{statusRowControl[row]}</PanelSectionRow>)}
            </PanelSection>
            <MenuPreferences />
            <PanelSection title="Screensaver">
                {!screensaverAvailable() ? (
                    <PanelSectionRow>Needs a newer Steam client, one with the screensaver (Settings → Customization → Screensaver).</PanelSectionRow>
                ) : (
                    <>
                        <PanelSectionRow>
                            <ToggleField
                                label="Game Glance screensaver"
                                description="Steam's Game Slideshow with the games of your Games row and their custom art, filling the screen. Turn off the logo, status bar and stats for only the art. Off returns Steam's own."
                                checked={screensaver.enabled}
                                onChange={(value) => settings.setScreensaver({ enabled: value })}
                            />
                        </PanelSectionRow>
                        {screensaver.enabled && (
                            <>
                                <PanelSectionRow>
                                    <ToggleField
                                        label="Logo"
                                        description="The game's logo at the bottom-left, as on Home (its name when it has none)."
                                        checked={screensaver.logo}
                                        onChange={(value) => settings.setScreensaver({ logo: value })}
                                    />
                                </PanelSectionRow>
                                <PanelSectionRow>
                                    <ToggleField
                                        label="Status bar"
                                        description="Clock, battery and connection at the top-right."
                                        checked={screensaver.statusBar}
                                        onChange={(value) => settings.setScreensaver({ statusBar: value })}
                                    />
                                </PanelSectionRow>
                                <PanelSectionRow>
                                    <ToggleField
                                        label="Stats"
                                        description="A small card at the bottom-right: your play time, the HowLongToBeat time you are working toward and your achievements."
                                        checked={screensaver.stats}
                                        onChange={(value) => settings.setScreensaver({ stats: value })}
                                    />
                                </PanelSectionRow>
                                <PanelSectionRow>
                                    <ButtonItem layout="below" onClick={previewScreensaver}>Preview</ButtonItem>
                                </PanelSectionRow>
                            </>
                        )}
                    </>
                )}
            </PanelSection>
            <PanelSection title="General">
                <PanelSectionRow>
                    <ToggleField label="Game Glance" checked={enabled} onChange={(value) => settings.setEnabled(value)} />
                </PanelSectionRow>
                <PanelSectionRow>
                    <ToggleField
                        label="Pre-load new games automatically"
                        description="Checks for new installs every 30 minutes and fetches their game info."
                        checked={autoPreload}
                        onChange={(value) => settings.setAutoPreload(value)}
                    />
                </PanelSectionRow>
                <PanelSectionRow>
                    <ButtonItem
                        layout="below"
                        description={
                            fetching.running
                                ? `${fetching.found} found so far. You can close this menu.`
                                : 'Fills in times and descriptions for every installed game, about one per second.'
                        }
                        onClick={() => (fetching.running ? fetchAll.stop() : void fetchAll.start())}
                    >
                        {fetching.running
                            ? `Stop (${fetching.done} / ${fetching.total || '…'})`
                            : 'Pre-load game info for installed games'}
                    </ButtonItem>
                </PanelSectionRow>
                <PanelSectionRow>
                    <ButtonItem
                        layout="below"
                        onClick={async () => {
                            await cache.clear();
                            toaster.toast({ title: PLUGIN_NAME, body: 'Cached data cleared.' });
                        }}
                    >
                        Clear cached data
                    </ButtonItem>
                </PanelSectionRow>
            </PanelSection>
            <PanelSection title="Personalize">
                <PanelSectionRow>
                    <ToggleField
                        label="Game logo"
                        description="Shows the game's logo instead of its name, on Home and the game page. A game without a logo keeps its name."
                        checked={gameLogo}
                        onChange={(value) => settings.setGameLogo(value)}
                    />
                </PanelSectionRow>
                <PanelSectionRow>
                    <ToggleField label="Store pill" description="The game's store (Steam, GOG, Epic...) beside the Play row, on Home and the game page." checked={storePill} onChange={(value) => settings.setStorePill(value)} />
                </PanelSectionRow>
                <PanelSectionRow>
                    <ToggleField label="Family Sharing pill" description="Whose library a shared game comes from, on Home and the game page." checked={familyPill} onChange={(value) => settings.setFamilyPill(value)} />
                </PanelSectionRow>
                <PanelSectionRow>
                    <ToggleField label="Player count" description="How many people are playing now, from Steam." checked={playerCountPill} onChange={(value) => settings.setPlayerCountPill(value)} />
                </PanelSectionRow>
                <PanelSectionRow>
                    <DropdownItem
                        label="Title size"
                        description={TITLE_SIZE_COPY[titleSize].description}
                        menuLabel="Title size"
                        rgOptions={TITLE_SIZES.map((size) => ({ data: size, label: TITLE_SIZE_COPY[size].label }))}
                        selectedOption={titleSize}
                        onChange={(option) => settings.setTitleSize(option.data as TitleSize)}
                    />
                </PanelSectionRow>
                <PanelSectionRow>
                    <DropdownItem
                        label="Accent color"
                        description={ACCENT_MODE_COPY[accentMode]}
                        menuLabel="Accent color"
                        rgOptions={(['adaptive', 'custom'] as const).map((mode) => ({ data: mode, label: ACCENT_MODE_LABELS[mode] }))}
                        selectedOption={accentMode}
                        onChange={(option) => settings.setAccent({ accentMode: option.data as AccentMode })}
                    />
                </PanelSectionRow>
                <PanelSectionRow>
                    <DropdownItem
                        label={accentMode === 'custom' ? 'Your color' : 'Color when the art has none'}
                        menuLabel="Color"
                        rgOptions={ACCENT_SWATCHES.map((swatch) => ({ data: swatch.color, label: swatch.name }))}
                        selectedOption={accentColor}
                        onChange={(option) => settings.setAccent({ accentColor: option.data as string })}
                    />
                </PanelSectionRow>
                <PanelSectionRow>
                    <DropdownItem
                        label="Cover shape"
                        description="The shape of the covers in the Home row."
                        menuLabel="Cover shape"
                        rgOptions={COVER_SHAPES.map((shape) => ({ data: shape, label: shape === 'square' ? 'Square' : 'Portrait' }))}
                        selectedOption={coverShape}
                        onChange={(option) => settings.setCoverShape(option.data as CoverShape)}
                    />
                </PanelSectionRow>
                <PanelSectionRow>
                    <DropdownItem
                        label="Cover corners"
                        description="How round the covers in the Home row are."
                        menuLabel="Cover corners"
                        rgOptions={COVER_CORNERS.map((corners) => ({ data: corners, label: { round: 'Round', half: 'Half', square: 'Square' }[corners] }))}
                        selectedOption={coverCorners}
                        onChange={(option) => settings.setCoverCorners(option.data as CoverCorners)}
                    />
                </PanelSectionRow>
                <PanelSectionRow>
                    <DropdownItem
                        label="Hero art"
                        description={HERO_FIT_COPY[heroFit]}
                        menuLabel="Hero art"
                        rgOptions={HERO_FITS.map((fit) => ({ data: fit, label: HERO_FIT_LABELS[fit] }))}
                        selectedOption={heroFit}
                        onChange={(option) => settings.setHeroFit(option.data as HeroFit)}
                    />
                </PanelSectionRow>
                <PanelSectionRow>
                    <DropdownItem
                        label="Page shading"
                        description={PAGE_SHADING_COPY[pageShading].description}
                        menuLabel="Page shading"
                        rgOptions={PAGE_SHADINGS.map((mode) => ({ data: mode, label: PAGE_SHADING_COPY[mode].label }))}
                        selectedOption={pageShading}
                        onChange={(option) => settings.setPageShading(option.data as PageShading)}
                    />
                </PanelSectionRow>
            </PanelSection>
            <UpdatesSection />
        </>
    );
}
