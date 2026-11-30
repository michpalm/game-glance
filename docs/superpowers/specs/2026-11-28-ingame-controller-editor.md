# In-game controller editor (spec, 2026-11-28)

Status: design picked by Michael (mockup round 6, option 6A, 2026-11-28 "go with the proposed suggestion").
Mockups: https://claude.ai/artifact/7teLj6HRHqN7QHRDXboLxz

## Goal

Edit the running game's controller layout, button by button, inside the Game Glance in-game menu, without leaving for
Steam's controller configurator. Same look as Steam's own View Layout; it opens inside our menu window like the in-game
Achievements page does (In game › game › Controller).

## What the person sees

1. **Layout view (6A).** Steam's generic controller drawing in the middle of the menu panel. Around it, as in Steam's
   View Layout: Left Bumper L1, Left Trigger L2, L4, L5, Select on the left; Right Bumper R1, Right Trigger R2, R4, R5,
   Start on the right; trackpads under them; Directional pad, Left joystick, Gyro, Right joystick, Face buttons in a
   row at the bottom. Each label shows what the input does now, with Steam's glyph chip. Focus moves over the labels.
2. **A on a label (6B).** The drawing and labels shift left; the right 40% holds that input's presses (regular, long,
   double) and a picker with Gamepad, Keyboard, Mouse and Steam tabs. Choosing writes at once; B goes back to 6A.
3. **Sections (joysticks, D-pad, gyro, triggers).** A opens the same side panel with "Works as" (Steam's modes as a ‹ ›
   picker) and the main settings for that mode.
4. **Edit in Steam.** A row in the side panel opens Steam's own editor for what we don't cover (action sets, layers,
   mode shifts, virtual menus, chords, fine-tuning).

## How it works

Steam's editor is `controllerConfiguratorStore` in SharedJSContext (chunk read on the Ally, Steam beta 2026-11-28):

- `LoadEditingConfiguration(appId, controllerIndex)` → `SteamClient.Input.StartEditingControllerConfigurationForAppIDAndControllerIndex`;
  the layout lands in `m_mapLoadedConfigs` and is read through the getter `EditingConfiguration` (`sets[]`, each with
  `layers[]`, source groups, inputs, activators, bindings).
- Changes go through the store's own methods so Steam keeps its state: `SetControllerInputBinding(appId, {action_set_key,
  action_set_layer_key, source_binding_key, input_key, activator_index, binding_index, modeid, source_mode, new_binding})`,
  `SetControllerSourceMode(appId, {…, new_mode})`, `SetControllerInputActivator`, `SetControllerMiscSettings`.
  Edits to an autosaved layout are saved by Steam (`autosave://` URL); others through `SaveEditingConfiguration`.
- Controller list: `controllerConfiguratorStore.m_controllerList` (Ally: "Asus Rog Ally Controller", type 120, index 15).
- The drawing: Steam's generic controller art (Steam draws it for the Ally too).

Every call is guarded (store and method present, right types); anything missing hides the page and the Controller tile
falls back to Steam's page, as today.

## Not in the first version

Action sets and layers, mode shifts, radial/touch menus, chords, haptics per binding, fine-tuning sliders, community
layouts. All reachable through "Edit in Steam".

## Open questions (device checks, need Michael's OK to use the Ally)

1. The exact shape of `EditingConfiguration` for the WoW layout (read-only read of the store after Steam has loaded it).
2. Whether loading the layout ourselves while a game runs has side effects (Steam's own page does the same call).
3. Whether binding writes take effect in the running game at once (Steam's own editor does).
4. Where Steam's drawing comes from (an SVG in its code or an image), so we can reuse it rather than redraw it.

## Testing

Pure model (config → callouts; choice → the store call's arguments) test-first with a fixture captured from the Ally.
Device check on the Ally only with Michael's OK, on a game he isn't playing.
