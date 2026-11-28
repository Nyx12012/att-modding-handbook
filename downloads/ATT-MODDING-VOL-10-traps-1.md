# A Township Tale modding guide for AI assistants

This file gives an AI assistant what it needs to help write mods for A Township Tale (ATT), the VR
game by Alta, on PC and on Meta Quest. It is generated from the ATT Modding Handbook. Each section
below is one handbook page.

Rules for the assistant reading this:

1. Never invent a game API. Type names, member names, hashes and message numbers come from this
   file or from the user's own decompile or dump. If a name is not here, say so and explain how to
   look it up.
2. Decide the surface before writing code: server mod, PC client mod, Quest mod, launcher addon or
   an outside program. Anything authoritative belongs on the server.
3. PC and dedicated-server mods are C# class libraries on Mono, loaded by MelonLoader, referencing
   its `net35` folder (net35 with C# 5, or an SDK project at net472). Quest mods are .NET 8 against
   Il2CppInterop wrapper assemblies, loaded by LemonLoader, and must name `Att_Quest` in
   `MelonGame`. Code that is right on one can be fatal on the other.
4. On Quest a clean compile proves nothing. Follow the IL2CPP rules and tell the user to run the
   porting toolkit's checks on every build.
5. Say what is proven and what is not. Never tell the user a mod works because it compiled.

This file is volume 10 of 13: Traps and dead ends, part 1 of 2. Links written as (see `path`) name a handbook page. A page that is not in this file is in one of the other volumes:

- `ATT-MODDING-VOL-01-start-setup.md`: Getting started and setting up
- `ATT-MODDING-VOL-02-server.md`: Server mods
- `ATT-MODDING-VOL-03-client.md`: PC client mods
- `ATT-MODDING-VOL-04-systems-1.md`: Game systems and content, part 1 of 2
- `ATT-MODDING-VOL-05-systems-2.md`: Game systems and content, part 2 of 2
- `ATT-MODDING-VOL-06-quest.md`: Quest mods
- `ATT-MODDING-VOL-07-porting.md`: Porting PC mods to Quest
- `ATT-MODDING-VOL-08-launcher-integration.md`: Launcher addons, bots and outside programs
- `ATT-MODDING-VOL-09-hosting-testing.md`: Hosting and testing
- `ATT-MODDING-VOL-11-traps-2.md`: Traps and dead ends, part 2 of 2
- `ATT-MODDING-VOL-12-history-reference.md`: History, studies and reference tables
- `ATT-MODDING-VOL-13-mods.md`: Mod catalog, one entry per mod

---

# Traps

File: `traps/index.md`

Hundreds of things that look like they work and do not, each with the cause, the rule and a check.

A trap is something that looks like it works and does not. The call returns, the log is clean, and nothing happened, or the wrong thing happened somewhere else. This section catalogues the known ones, grouped by where you meet it.

Each trap is one heading, written as what you see. Under it: **Cause** is the mechanism, **Rule** is what to do instead, and **Check** is how to prove which side of the trap you are on.

Two ways in. If something is misbehaving right now, open the symptom index (see `traps/symptom-index.md`), which lists every trap heading on one page, and search it for what you are seeing. If you are about to work in an area, read that area's page top to bottom first. It is faster than meeting the traps one at a time.

Quest has its own list at Quest trap list (see `quest/quest-traps.md`). Ideas that cannot work at all, however they are built, are in Dead ends (see `traps/dead-ends/index.md`).


---

# Symptom index

File: `traps/symptom-index.md`

Every trap and dead end in the handbook by its heading, on one page.

Search this page for what you are seeing. Each line links to the entry. There are 673 entries.

## Console and commands

- A trailing `confirm` makes a command "not found", or is swallowed as a name (see `traps/console.md`)
- A number passed to a two-optional verb returns nothing (see `traps/console.md`)
- Coordinates with spaces do not bind (see `traps/console.md`)
- `player message` shows your trailing argument on screen (see `traps/console.md`)
- A slot address is "Command not found" on a delete verb (see `traps/console.md`)
- A value starting with `'` regroups the whole line (see `traps/console.md`)
- A username with a space cannot be addressed safely (see `traps/console.md`)
- Replies come back empty or `()` for commands that answer in prose (see `traps/console.md`)
- The caller times out after 60 seconds though the verb ran (see `traps/console.md`)
- A finished write still reports `needsConfirm: true` (see `traps/console.md`)
- A heal, damage, teleport or kill reports success and changes nothing (see `traps/console.md`)
- A single-target write hits every player on the server (see `traps/console.md`)
- Every command that takes a user, not a player, returns 401 (see `traps/console.md`)
- An offline-user lookup resolves to id `-1` or the name `Player_<id>` (see `traps/console.md`)
- A capture feature reports "nothing captured" every time (see `traps/console.md`)
- Another mod's whole `player` module vanishes when you register yours (see `traps/console.md`)
- Your command never runs; the game's native one answers every call (see `traps/console.md`)
- The wrong same-named command runs and your tie-break never fires (see `traps/console.md`)
- A newly registered verb is "Command not found" in any case you type (see `traps/console.md`)
- Command metadata reads as missing: `Command.Method` is always null (see `traps/console.md`)
- A command is absent from `help` (see `traps/console.md`)
- A command from a community guide does nothing on one server and works on another (see `traps/console.md`)
- `player setstat` does not exist, and the bypass does not reveal it (see `traps/console.md`)
- A heal sized as a percentage heals the wrong amount, a damage sized like a heal kills (see `traps/console.md`)
- `edit delete <id>` refuses every inventory item (see `traps/console.md`)
- A destroy answers normally and the object is still there, or a group delete aborts (see `traps/console.md`)
- "incorrect parameter types" on a prefab that exists (see `traps/console.md`)
- A ground-snap in the same batch as a move lands at the old height (see `traps/console.md`)
- A coordinate teleport moves the player but their real home is now elsewhere (see `traps/console.md`)
- `select` then a verb throws a null reference over REST (see `traps/console.md`)
- Dock writes from a user command misbehave with no exception (see `traps/console.md`)
- An op greyed out as "requires online" runs unchecked from a hand-made request (see `traps/console.md`)
- A boot assertion throws, yet a second start path serves the refused table (see `traps/console.md`)
- A desktop test exe crashes on the first read of `CommandService.CommandCollection` (see `traps/console.md`)

## Items, entities and the world

- A bound fixture says "entity not resolved" after a restart (see `traps/items-entities-world.md`)
- An entity that existed a moment ago now tests `== null` (see `traps/items-entities-world.md`)
- An item table refuses an item the config visibly names (see `traps/items-entities-world.md`)
- Every player reports `Global Chunk` (see `traps/items-entities-world.md`)
- Per-player state leaks between players around disconnects (see `traps/items-entities-world.md`)
- A disconnect announces "entered chunk X" for the chunk the player was already in (see `traps/items-entities-world.md`)
- A `ConsoleEvents` handler crashes when it touches Unity (see `traps/items-entities-world.md`)
- A "player is in the caves" trigger fires at mine entrances (see `traps/items-entities-world.md`)
- Indexing a container's slots targets the wrong dock (see `traps/items-entities-world.md`)
- A container capture records more rows than there are items (see `traps/items-entities-world.md`)
- Clearing "bag" destroys the whole backpack (see `traps/items-entities-world.md`)
- A dry-run preview names a dock the item never lands in (see `traps/items-entities-world.md`)
- A forced dock succeeds where it should have been filtered out (see `traps/items-entities-world.md`)
- Moving an item onto its own dock reports success (see `traps/items-entities-world.md`)
- A rollback limb added "for safety" opens a duplication window (see `traps/items-entities-world.md`)
- A watched container eats its contents every time the chunk reloads (see `traps/items-entities-world.md`)
- Destroying items inside a dock callback leaves partial state (see `traps/items-entities-world.md`)
- A failed give leaves a duplicate item on the ground (see `traps/items-entities-world.md`)
- A spawned and docked item flashes on the ground first (see `traps/items-entities-world.md`)
- A spawned entity is gone after a save and reload (see `traps/items-entities-world.md`)
- A client mod spawns an item and nothing appears (see `traps/items-entities-world.md`)
- A ground sweep destroys parts mounted on a dropped tool, or skips every chest (see `traps/items-entities-world.md`)
- A cleanup command reports zero on a quiet server (see `traps/items-entities-world.md`)
- A destroy breaks id lookups, an open ATM or map markers (see `traps/items-entities-world.md`)
- A carrier pouch is destroyed with valuables nobody priced (see `traps/items-entities-world.md`)
- A crafted tool reads pristine but is broken, and nothing can repair it (see `traps/items-entities-world.md`)
- Enchantments are gone after mailing an item (see `traps/items-entities-world.md`)
- Old saved spawn strings return null and spawn nothing (see `traps/items-entities-world.md`)
- A custom potion renders solid white (see `traps/items-entities-world.md`)
- A pouch built as N child prefabs does not spawn right (see `traps/items-entities-world.md`)
- An inventory listing shows "no data" and "owns nothing" the same way (see `traps/items-entities-world.md`)
- A stray item rides along into a craft or a sale (see `traps/items-entities-world.md`)
- An armed two-step exchange can be committed with empty hands (see `traps/items-entities-world.md`)
- A teleport leaves the player with no hands (see `traps/items-entities-world.md`)
- A destroyed entity is back after a restart (see `traps/items-entities-world.md`)
- A restored object vanishes or turns up in another chunk's save (see `traps/items-entities-world.md`)
- Items fall through a console-spawned forge (see `traps/items-entities-world.md`)
- Running another scene rewrites the overworld's chunk files (see `traps/items-entities-world.md`)
- Items fall through a hidden building, or bounce off invisible walls (see `traps/items-entities-world.md`)
- Players with no dev rights pull out the Gymnasium Teleport Tablet (see `traps/items-entities-world.md`)
- The stock server accepts grabs it should question (see `traps/items-entities-world.md`)

## Stats, health and buffs

- A timed modifier on maxhealth changes the number but not the heart ceiling (see `traps/stats-health-buffs.md`)
- Raising HealthObject.MaxHealth gives a free heal and does not undo cleanly (see `traps/stats-health-buffs.md`)
- Pinning Base to zero does not make the value zero (see `traps/stats-health-buffs.md`)
- A buff removed early fires again later (see `traps/stats-health-buffs.md`)
- A buff is still applied after a server restart (see `traps/stats-health-buffs.md`)
- Writing damageprotection by name succeeds and changes nothing (see `traps/stats-health-buffs.md`)
- A stat name missing from the decompile turns out to be real (see `traps/stats-health-buffs.md`)
- A damage or heal number one-shots everything or does nothing (see `traps/stats-health-buffs.md`)
- A stat written on the client jitters, snaps back or does nothing (see `traps/stats-health-buffs.md`)
- A set-stat buff never glows while a modify-stat buff does (see `traps/stats-health-buffs.md`)
- Server-side changes to buff visuals have no effect (see `traps/stats-health-buffs.md`)
- A speed buff works while running and does nothing while walking (see `traps/stats-health-buffs.md`)

## Progression and registries

- An injected registry entry loads cleanly and has no effect in game (see `traps/progression-and-registries.md`)
- A server-side injected entry breaks or does nothing on unmodded clients (see `traps/progression-and-registries.md`)
- Adding one custom entry makes every vanilla entry disappear (see `traps/progression-and-registries.md`)
- A custom item in an inventory shuffles or deletes the items after it on rejoin (see `traps/progression-and-registries.md`)
- Custom item, prefab or material hashes turn into ghosts on clients (see `traps/progression-and-registries.md`)
- Removing a custom item makes every copy vanish silently (see `traps/progression-and-registries.md`)
- A correctly spelled name is rejected as not found (see `traps/progression-and-registries.md`)
- An effect spelled exactly as documented is not found (see `traps/progression-and-registries.md`)
- A replaced treeMap entry silently reverts (see `traps/progression-and-registries.md`)
- GetSlot always returns false on an injected tree (see `traps/progression-and-registries.md`)
- Shrine orbs render as blank grey balls (see `traps/progression-and-registries.md`)
- Custom skill slots are lost after a restart, or every save throws (see `traps/progression-and-registries.md`)
- Renumbering a slot orphans what players bought (see `traps/progression-and-registries.md`)
- Opening a shrine throws KeyNotFoundException (see `traps/progression-and-registries.md`)
- Every custom orb reads CantBuy (see `traps/progression-and-registries.md`)
- An ownership test reports available slots as owned (see `traps/progression-and-registries.md`)
- UnlockSlot or LockSlot throws NullReferenceException on a hand-built slot (see `traps/progression-and-registries.md`)
- An injected tree or its skill tokens vanish later in the session (see `traps/progression-and-registries.md`)
- A forced unlock with unmet dependencies does nothing (see `traps/progression-and-registries.md`)
- A hand-built deck lays out wrong and the decompile cannot say why (see `traps/progression-and-registries.md`)
- A spawned shrine always opens on the wrong path (see `traps/progression-and-registries.md`)
- There is nowhere to rename a path, and an enabled tree shows a blank disk entry (see `traps/progression-and-registries.md`)
- Orbs render with no glyph even though the icons exist (see `traps/progression-and-registries.md`)
- A custom stew recipe never fires, with no error (see `traps/progression-and-registries.md`)
- A plan to ship custom models or textures to stock players (see `traps/progression-and-registries.md`)
- Iron Ingot casts as a modded metal (see `traps/progression-and-registries.md`)
- A registered custom mould, deck recipe or smelter metal never shows up (see `traps/progression-and-registries.md`)
- Decrafting breaks after adding a recipe, and vanilla players near a deck throw errors (see `traps/progression-and-registries.md`)

## Config and migration

- A new build ships a corrected default and the live server behaves exactly as before (see `traps/config-and-migration.md`)
- A rebuilt table never reaches the live server however often the DLL is redeployed (see `traps/config-and-migration.md`)
- A module disabled by deleting its key is still running (see `traps/config-and-migration.md`)
- A generated config carries a flag one word away from the key that opens an admin listener (see `traps/config-and-migration.md`)
- A crash during a config write leaves the file empty and every tuned number is gone (see `traps/config-and-migration.md`)
- A hand-edited config that loses one line starts destroying items instantly (see `traps/config-and-migration.md`)

## Client mods and VR

- Hotkeys silently do nothing (see `traps/client-mods-and-vr.md`)
- A settings UI turns another mod's hotkey into `IMESelected` (see `traps/client-mods-and-vr.md`)
- Holding Ctrl and Q throws the player to the main menu (see `traps/client-mods-and-vr.md`)
- A gesture trigger never fires, or fights with movement (see `traps/client-mods-and-vr.md`)
- Lowering `renderViewportScale` zooms and crops the headset view (see `traps/client-mods-and-vr.md`)
- `Camera.main` is null (see `traps/client-mods-and-vr.md`)
- A head-anchored HUD disappears after respawn (see `traps/client-mods-and-vr.md`)
- A grass hide toggle does nothing (see `traps/client-mods-and-vr.md`)
- Hiding grass by type makes buried resources invisible (see `traps/client-mods-and-vr.md`)
- A shader-level foliage binding also hides bushes and crops (see `traps/client-mods-and-vr.md`)
- Raycast selection always picks the wrong thing (see `traps/client-mods-and-vr.md`)
- Editing a profile or menu material breaks every other one (see `traps/client-mods-and-vr.md`)
- Effects are alive in the scene and invisible in the headset (see `traps/client-mods-and-vr.md`)
- Material acquisition sticks on `Sprites/Default` (see `traps/client-mods-and-vr.md`)
- An emission colour change shows nothing (see `traps/client-mods-and-vr.md`)
- Material name matching stops working at runtime (see `traps/client-mods-and-vr.md`)
- A reflection-based feature does nothing and the log is clean (see `traps/client-mods-and-vr.md`)
- The whole post-processing block is inert (see `traps/client-mods-and-vr.md`)
- A chunk-streaming patch installs and never fires (see `traps/client-mods-and-vr.md`)
- `AccessTools.Method(t, "Run")` works by accident (see `traps/client-mods-and-vr.md`)
- Restored quality settings are wrong after a lever is released (see `traps/client-mods-and-vr.md`)
- Your graphics settings are overwritten within a frame (see `traps/client-mods-and-vr.md`)
- Ambient light or fog changes last one frame (see `traps/client-mods-and-vr.md`)
- A point-light fullbright whites out the screen (see `traps/client-mods-and-vr.md`)
- A held graphics lever reverts on its own schedule (see `traps/client-mods-and-vr.md`)
- An adaptive governor looks the same off as it does idle (see `traps/client-mods-and-vr.md`)
- Release-all works, then the game degrades again within a second (see `traps/client-mods-and-vr.md`)
- Opening a painted panel hitches the headset (see `traps/client-mods-and-vr.md`)
- Panel text changes colour as you walk closer (see `traps/client-mods-and-vr.md`)
- Stacked effect layers change colour as the camera moves (see `traps/client-mods-and-vr.md`)
- Rotating a rig makes the anchor code fight the animation (see `traps/client-mods-and-vr.md`)
- A new marker sweeps across the world instead of appearing on its target (see `traps/client-mods-and-vr.md`)
- Scanlines shimmer when you turn your head (see `traps/client-mods-and-vr.md`)
- A remote player can flood your view with effects (see `traps/client-mods-and-vr.md`)
- A hand-anchored circle sits on the back of the hand (see `traps/client-mods-and-vr.md`)
- A hand-anchored ring flips when you aim straight up or down (see `traps/client-mods-and-vr.md`)
- `MasterHand` does not resolve (see `traps/client-mods-and-vr.md`)
- A typed `foreach` over `Player.AllPlayers` does not compile (see `traps/client-mods-and-vr.md`)
- `PlayerController.Health` is always null (see `traps/client-mods-and-vr.md`)
- `GetComponentInParent` returns null from a switched-off object (see `traps/client-mods-and-vr.md`)
- A UI takeover works for about 15 seconds, then stops (see `traps/client-mods-and-vr.md`)
- Turning off one feature stops every other server event (see `traps/client-mods-and-vr.md`)
- A feature behind a gate never becomes reachable (see `traps/client-mods-and-vr.md`)
- A custom toggle bubble is always lit (see `traps/client-mods-and-vr.md`)
- Custom wheel orbs render blank (see `traps/client-mods-and-vr.md`)
- A sibling toggle stays lit after you press its partner (see `traps/client-mods-and-vr.md`)
- A cached bubble repaints the wrong orb after changing pages (see `traps/client-mods-and-vr.md`)
- Only one hand's wheel page repaints (see `traps/client-mods-and-vr.md`)
- Blank icons and dead server commands at the same time (see `traps/client-mods-and-vr.md`)
- `Window.ShowTextPanel` and `Window.ShowOptions` throw (see `traps/client-mods-and-vr.md`)
- A failed call still runs the next step, or a page spins forever (see `traps/client-mods-and-vr.md`)
- The Social Tablet stops responding after the first poke (see `traps/client-mods-and-vr.md`)
- A friend who rejoins keeps a white name (see `traps/client-mods-and-vr.md`)
- The hello after a rejoin is never answered (see `traps/client-mods-and-vr.md`)
- Going back to the main menu turns the screen black (see `traps/client-mods-and-vr.md`)
- Eating the leave orb closes the game (see `traps/client-mods-and-vr.md`)
- Deploying a rebuilt DLL fails with a mapped-section error (see `traps/client-mods-and-vr.md`)
- The log from an incident is gone (see `traps/client-mods-and-vr.md`)
- The client stalls or goes black and the loader log is empty (see `traps/client-mods-and-vr.md`)
- A preferences watcher test never fires, or a hand edit is lost (see `traps/client-mods-and-vr.md`)
- Settings apply live and reset after a restart (see `traps/client-mods-and-vr.md`)
- An injected override taking `bool` or `string` never runs (see `traps/client-mods-and-vr.md`)
- The game exits the moment a Quest mod creates an object (see `traps/client-mods-and-vr.md`)

## Build, reverse engineering and file scanning

- Grepping a log shows a stale block or stops with "binary file matches" (see `traps/build-and-reverse-engineering.md`)
- A byte scan of a managed DLL finds type names but no string literals (see `traps/build-and-reverse-engineering.md`)
- A pipeline reports every term absent, including ones certainly present (see `traps/build-and-reverse-engineering.md`)
- A PowerShell recursive scan finds nothing, but `ls` finds the file (see `traps/build-and-reverse-engineering.md`)
- A name is missing from the decompile, so you conclude it does not exist (see `traps/build-and-reverse-engineering.md`)
- A game type compiles for `Player` but not for another type you assumed lived beside it (see `traps/build-and-reverse-engineering.md`)
- `ilspycmd -l` finds no method, so you conclude the method does not exist (see `traps/build-and-reverse-engineering.md`)
- A string literal suggests a method exists, and it cannot be found or called (see `traps/build-and-reverse-engineering.md`)
- A system is written off as "built, unwired" and turns out to be live (see `traps/build-and-reverse-engineering.md`)
- A fix built from a kit's source behaves differently from what users run (see `traps/build-and-reverse-engineering.md`)
- A DLL named after the community launcher seems to implement a game feature (see `traps/build-and-reverse-engineering.md`)
- A new runtime probe is written for a question already answered (see `traps/build-and-reverse-engineering.md`)
- A decompile cache you relied on is gone (see `traps/build-and-reverse-engineering.md`)
- A metadata base-type walk loops forever or names the wrong base at `System.Object` (see `traps/build-and-reverse-engineering.md`)
- `csc` reports CS2001 for files that exist, or for files you never named (see `traps/build-and-reverse-engineering.md`)
- CS1703 names assemblies your command line never mentions (see `traps/build-and-reverse-engineering.md`)
- csc fails with "The filename or extension is too long" (see `traps/build-and-reverse-engineering.md`)
- CS0118 on `Harmony`, CS0104 on `Module`, or an error on `Priority.First` (see `traps/build-and-reverse-engineering.md`)
- CS0619 on the five-argument `harmony.Patch` (see `traps/build-and-reverse-engineering.md`)
- A mod subscribes to game events by reflection and never receives one (see `traps/build-and-reverse-engineering.md`)
- You assume modern C# is impossible because the loader says net35 (see `traps/build-and-reverse-engineering.md`)
- A standalone exe links against the game's Newtonsoft and throws `FileLoadException 0x8013141A` (see `traps/build-and-reverse-engineering.md`)
- A trimmed build profile still ships the subsystem it was meant to omit (see `traps/build-and-reverse-engineering.md`)
- Two copies of one mod cannot both be checked in one PowerShell process (see `traps/build-and-reverse-engineering.md`)
- A reflection-heavy PowerShell probe is refused as "malicious content" (see `traps/build-and-reverse-engineering.md`)
- `python` fails or does nothing on Windows (see `traps/build-and-reverse-engineering.md`)
- A captured decompile is unreadable, or Node's `JSON.parse` throws on a file PowerShell wrote (see `traps/build-and-reverse-engineering.md`)
- A PowerShell build script fails with a parse error far from the bad line (see `traps/build-and-reverse-engineering.md`)
- A regex or Windows path written through a script matches nothing (see `traps/build-and-reverse-engineering.md`)
- An awk rewrite in Git Bash turns a CRLF file into LF (see `traps/build-and-reverse-engineering.md`)
- Git Bash counts CRs in an LF file, or lists a zip as empty (see `traps/build-and-reverse-engineering.md`)
- A startup script dies with CS1039 on a valid line, but compiles offline (see `traps/build-and-reverse-engineering.md`)
- Only one script in the Scripts folder ever runs (see `traps/build-and-reverse-engineering.md`)
- A probe needs a mouse click and cannot be operated in a headset (see `traps/build-and-reverse-engineering.md`)
- A material probe changes what it measures and allocates heavily (see `traps/build-and-reverse-engineering.md`)
- A probe leaves no output file and you cannot tell why (see `traps/build-and-reverse-engineering.md`)
- A probe round produces zero diagnostic lines about a gate that never opened (see `traps/build-and-reverse-engineering.md`)
- A long probe run captures only a fraction of its samples (see `traps/build-and-reverse-engineering.md`)
- A per-hand input probe logs only one hand (see `traps/build-and-reverse-engineering.md`)
- CS0127, CS0029 or CS0136 from a probe fragment that looks fine (see `traps/build-and-reverse-engineering.md`)
- Spliced code arrives HTML-escaped or with stray markdown fences (see `traps/build-and-reverse-engineering.md`)

## Tests and verification

- An addon passed its offline suite and its tab never appeared in the launcher (see `traps/tests-and-verification.md`)
- Deleting a feature row shrank the feature set and no test noticed (see `traps/tests-and-verification.md`)
- A permission key was unusable by every user and nothing reported it (see `traps/tests-and-verification.md`)
- An offline suite left test rows in the real data file (see `traps/tests-and-verification.md`)
- Green on the desktop CLR, wrong in the game, or the reverse (see `traps/tests-and-verification.md`)
- A desktop probe fails to load game types before `Main` runs (see `traps/tests-and-verification.md`)
- A `x != null` branch goes one way in the probe and the other in the game (see `traps/tests-and-verification.md`)
- A feature documented as live-tested never fired in a real game (see `traps/tests-and-verification.md`)

## Deploy, hosting and operations

- Unrelated console commands throw "Method has zero rva" after a deploy (see `traps/deploy-and-hosting.md`)
- A deployed fix "isn't working" and you cannot tell which build is running (see `traps/deploy-and-hosting.md`)
- A log line you know you shipped is missing (see `traps/deploy-and-hosting.md`)
- A file your mod writes lands somewhere nobody can find (see `traps/deploy-and-hosting.md`)
- Pending work entries vanish after a crash or after one entry completes (see `traps/deploy-and-hosting.md`)
- A redeployed service crashes, or an unzip overwrites live state (see `traps/deploy-and-hosting.md`)
- Copying one tree over another reintroduces a fixed bug (see `traps/deploy-and-hosting.md`)
- A backup's archive check fails every night although the archive is fine (see `traps/deploy-and-hosting.md`)
- A second credential surface fails with "unknown signing key" on an existing server (see `traps/deploy-and-hosting.md`)
- A dependent service fails to boot right after a second key was provisioned (see `traps/deploy-and-hosting.md`)
- An extra trusted signer appears on a server that was already provisioned (see `traps/deploy-and-hosting.md`)
- A low-trust token could be replayed against the console (see `traps/deploy-and-hosting.md`)
- Newly granted permissions still answer 403 after a deploy (see `traps/deploy-and-hosting.md`)
- A log stream mirrored to chat leaks credentials (see `traps/deploy-and-hosting.md`)
- A "clean recovery" from a corrupt users.json re-mints every player (see `traps/deploy-and-hosting.md`)
- An emptied users.json boots clean with "0 accounts" on TavernLib 1.5.2 (see `traps/deploy-and-hosting.md`)
- Every player's character loads empty after an upgrade (see `traps/deploy-and-hosting.md`)
- A player is locked out of their account, or a stranger controls it (see `traps/deploy-and-hosting.md`)
- Nobody can join while a mod rewrites users.json during joins (see `traps/deploy-and-hosting.md`)
- Every new join is rejected with "too many accounts with same origin" (see `traps/deploy-and-hosting.md`)
- A whitelisted username still cannot join (see `traps/deploy-and-hosting.md`)
- A name whitelisted before its player joined is taken by someone else (see `traps/deploy-and-hosting.md`)
- A community listing advertises port 0 (see `traps/deploy-and-hosting.md`)
- `docker compose down` returns in a second and looks like a clean stop (see `traps/deploy-and-hosting.md`)
- An admin console port is reachable from the internet (see `traps/deploy-and-hosting.md`)
- Every route through an SSH tunnel returns "Empty reply from server" (see `traps/deploy-and-hosting.md`)
- A tunnel to the admin panel fails to bind and the page never loads (see `traps/deploy-and-hosting.md`)
- A published port is reachable, or unreachable, against the firewall rules (see `traps/deploy-and-hosting.md`)
- A server mod boots inside the game client, or a server feature stays off (see `traps/deploy-and-hosting.md`)
- The host's "server log" is the client's, and mods load on the wrong side (see `traps/deploy-and-hosting.md`)
- `quest_scene` in the server settings does not put the server in the quest scene (see `traps/deploy-and-hosting.md`)
- Joins fail with "Cannot reach server at ...:1762" after closing the Server launcher (see `traps/deploy-and-hosting.md`)
- The launcher's admin console wedges while port 1760 still answers (see `traps/deploy-and-hosting.md`)
- A mod breaks after a launcher update although the new version is installed (see `traps/deploy-and-hosting.md`)
- Several content mods load without errors and none of their content appears (see `traps/deploy-and-hosting.md`)
- A host's log is huge, stale and carries the player's join token (see `traps/deploy-and-hosting.md`)
- Sessions end mid-line with steady GC ticks and no shutdown lines (see `traps/deploy-and-hosting.md`)
- Files pushed into a Quest game's Android/data folder are ignored (see `traps/deploy-and-hosting.md`)

## Launcher addons

- A tab never appears, with no error anywhere (see `traps/launcher-addons.md`)
- A tab or button is missing and nothing on screen says why (see `traps/launcher-addons.md`)
- A main-window button works on a clean launcher and never appears on a user's (see `traps/launcher-addons.md`)
- A tab fails to build with the same invisible symptom as a failed import (see `traps/launcher-addons.md`)
- A multi-step console sequence "completes" and nothing happened on the server (see `traps/launcher-addons.md`)
- Code assumes a live window can drop and reconnect its console session (see `traps/launcher-addons.md`)
- Commands target a nonexistent player named "Online" or "No" (see `traps/launcher-addons.md`)
- A delete destroys the previously selected object, or nothing (see `traps/launcher-addons.md`)
- Group-rotating a saved layout leaves the already tilted items wrong (see `traps/launcher-addons.md`)
- On-connect logic fires several times per connection (see `traps/launcher-addons.md`)
- A tab-change handler stops firing after the user reorders tabs (see `traps/launcher-addons.md`)
- The whole launcher UI freezes (see `traps/launcher-addons.md`)
- Checkboxes show unticked although their state is on (see `traps/launcher-addons.md`)
- "Hide the launcher" passes its checks and a launcher window is still on the desktop (see `traps/launcher-addons.md`)
- Custom metadata in a shared config file vanishes (see `traps/launcher-addons.md`)
- A tracker acts on lines from the player's previous session (see `traps/launcher-addons.md`)
- A players-seen tracker records "Chunk" as a player (see `traps/launcher-addons.md`)
- An "is the game still running" check ends the game (see `traps/launcher-addons.md`)

## Networking and integration

- A server-side check keyed on a player's id or name answers to someone else (see `traps/networking-and-integration.md`)
- A refused join shows "Successfully connected to server." and retries for two minutes (see `traps/networking-and-integration.md`)
- Connection steps: the game's own per-join hold (see `traps/networking-and-integration.md`)
- A player whose game was killed cannot rejoin for about 100 seconds (see `traps/networking-and-integration.md`)
- A server `Connection.IpAddress` is always null (see `traps/networking-and-integration.md`)
- A host joining their own server by a second address gets "That name is taken" (see `traps/networking-and-integration.md`)
- After one flaky first join, every later join says "Name taken by someone else, or you lost the token" (see `traps/networking-and-integration.md`)
- Joining a second server in-process plays under the wrong id (see `traps/networking-and-integration.md`)
- Every TavernLib server reports the same name and id (see `traps/networking-and-integration.md`)
- A custom handshake sent at join is ignored (see `traps/networking-and-integration.md`)
- Name custom JWT claims distinctly (see `traps/networking-and-integration.md`)
- A console token verifier always fails with "missing raw token data" or "bad signature" (see `traps/networking-and-integration.md`)
- An auth prefix admits a request and every request still 401s (see `traps/networking-and-integration.md`)
- `Harmony.Patch` returns without throwing and the patch has no effect (see `traps/networking-and-integration.md`)
- Patches on each closed generic type report applied, and one body runs for every `T` (see `traps/networking-and-integration.md`)
- A lock taken in a prefix is held forever after the method throws (see `traps/networking-and-integration.md`)
- A bug in a custom hook breaks the native feature for everyone (see `traps/networking-and-integration.md`)
- A spawner node stops dropping after you add a table or prefab (see `traps/networking-and-integration.md`)
- A `Distribution` item built by reflection throws during a roll (see `traps/networking-and-integration.md`)
- A custom message type never dispatches, or a stock client cannot join a TavernLib server (see `traps/networking-and-integration.md`)
- A message converted to another encoding decodes as garbage, or its second serialization throws (see `traps/networking-and-integration.md`)
- A message just over the limit is refused with "Message too large" (see `traps/networking-and-integration.md`)
- A chatty server-side event source force-disconnects clients (see `traps/networking-and-integration.md`)
- After a server crash, the log fills with unauthenticated packet lines (see `traps/networking-and-integration.md`)
- A client action plays perfectly and the server rejects it as unknown (see `traps/networking-and-integration.md`)
- Port 1760 answers HTTP 404 instead of a WebSocket handshake (see `traps/networking-and-integration.md`)
- Work scoped around "port 1762" hits a protocol mismatch (see `traps/networking-and-integration.md`)
- Players join and buildings load, but forest terrain is broken (see `traps/networking-and-integration.md`)
- The container is up, the world loads, and every join times out (see `traps/networking-and-integration.md`)
- A TCP check on 1757 reads "server down", or `/proc/net/udp` shows no port (see `traps/networking-and-integration.md`)
- Admin console commands make the world hitch on a busy server (see `traps/networking-and-integration.md`)
- `PlayerJoined` and `PlayerLeft` never arrive on the event feed (see `traps/networking-and-integration.md`)
- Every disconnect logs twice, one copy reading "ID: Unknown" (see `traps/networking-and-integration.md`)
- A console client gets an empty or wrong result (see `traps/networking-and-integration.md`)
- A feature stops routing after an unrelated console text change (see `traps/networking-and-integration.md`)
- A live test fails because every operation answers "announce mode" (see `traps/networking-and-integration.md`)
- A newly added web path 404s though the module registered without error (see `traps/networking-and-integration.md`)
- An access gate seems to work and unlisted addresses still get every page (see `traps/networking-and-integration.md`)
- An EmbedIO-hosting mod fails to compile with CS0012 (see `traps/networking-and-integration.md`)
- Reading game state from an HTTP or WebSocket worker fails (see `traps/networking-and-integration.md`)
- A double-clicked command mints two payouts for one deduction (see `traps/networking-and-integration.md`)
- Stale or duplicate status messages pile up in a channel (see `traps/networking-and-integration.md`)
- A seller receives a double payout for one sale (see `traps/networking-and-integration.md`)
- A simultaneous race probe reports no bug and masks a real one (see `traps/networking-and-integration.md`)

## Two-step writes and admin surfaces

- One confirmation click authorises many identical destructive writes (see `traps/admin-surfaces.md`)
- A token minted for one action commits a different action (see `traps/admin-surfaces.md`)
- A crafted request performs a deletion while claiming to preview it (see `traps/admin-surfaces.md`)
- A refused dry run comes back with a working confirm button (see `traps/admin-surfaces.md`)
- An exhausted session burns its preview on a request refused for budget (see `traps/admin-surfaces.md`)
- Behind a reverse proxy every session pins to the proxy's address (see `traps/admin-surfaces.md`)
- The idempotency cache grows for the life of the server (see `traps/admin-surfaces.md`)
- An admin who opens a notification late is locked out of their own server (see `traps/admin-surfaces.md`)
- A status page reports about 56 years of uptime (see `traps/admin-surfaces.md`)
- Static files carry `max-age=0, must-revalidate` instead of the gate's `no-store` (see `traps/admin-surfaces.md`)
- Removing someone's permission has no effect on their open session (see `traps/admin-surfaces.md`)
- A permission tile that no administrator can ever use (see `traps/admin-surfaces.md`)
- Server settings change with no admin command run (see `traps/admin-surfaces.md`)
- A client can claim developer powers (see `traps/admin-surfaces.md`)

## Measurement, voice and client actions

- Every arm of a performance sweep lands on the same frame time (see `traps/measurement-and-voice.md`)
- A performance measurement runs cleanly and answers a question nobody asked (see `traps/measurement-and-voice.md`)
- A "1% low" column is noisy and equals the max frame time (see `traps/measurement-and-voice.md`)
- A subsystem gated on a GPU number engages on a healthy frame (see `traps/measurement-and-voice.md`)
- A speech recogniser reports running with zero errors and zero recognitions (see `traps/measurement-and-voice.md`)
- In-game keyword recognition is deaf while a desktop script hears fine (see `traps/measurement-and-voice.md`)
- An app's microphone picker selects one device and the engine hears another (see `traps/measurement-and-voice.md`)
- Dictation fails instantly with hresult `0x80045509` (see `traps/measurement-and-voice.md`)
- Every software audio check passes and the microphone reads silence (see `traps/measurement-and-voice.md`)
- `Microphone.devices.Count == 0` with a working microphone plugged in (see `traps/measurement-and-voice.md`)
- A "mic level 0 for 30 s" warning fires while words stream in (see `traps/measurement-and-voice.md`)
- Swapping one grammar silently kills another (see `traps/measurement-and-voice.md`)
- A recognised word is accepted at high confidence and its action never fires (see `traps/measurement-and-voice.md`)
- A wind-up animation fires on an input that does not decide the outcome (see `traps/measurement-and-voice.md`)
- A refused action still plays the full animation and reads as success (see `traps/measurement-and-voice.md`)
- Players are charged for refused actions, or refusals leak capabilities (see `traps/measurement-and-voice.md`)
- The server acts on a client's claimed mode or aim (see `traps/measurement-and-voice.md`)
- A ripped game asset PNG looks like a blank white square (see `traps/measurement-and-voice.md`)
- After a respawn, the customizer or a cave teleporter, a player hears nobody (see `traps/measurement-and-voice.md`)
- A player who restarts their game and rejoins is silent to everyone online (see `traps/measurement-and-voice.md`)

## Addon traps

- Work done "once, on build" runs again on every tab reorder (see `launcher/addon-traps.md`)
- There is no reconnect inside a live window (up to 1.8.5) (see `launcher/addon-traps.md`)
- The notebook is replaced, so tab-change bindings go stale (see `launcher/addon-traps.md`)
- A command sequence "completes" into nothing on a dead socket (see `launcher/addon-traps.md`)
- The whole launcher freezes during a sequence (see `launcher/addon-traps.md`)
- Calling `after` from a worker thread dies when Tk is not in its mainloop (see `launcher/addon-traps.md`)
- The launcher dies with an empty error log when an addon walks the widget tree (see `launcher/addon-traps.md`)
- Astral-plane characters crash the tab build (see `launcher/addon-traps.md`)
- Works from source, missing in the exe (see `launcher/addon-traps.md`)
- A theme name that does not exist fails the import (see `launcher/addon-traps.md`)
- Other Tk behaviour that looks like a bug in your code (see `launcher/addon-traps.md`)
- A button that shows in your tests is missing for the user (see `launcher/addon-traps.md`)
- Anchoring by object or attribute breaks; anchoring by text breaks only on a rename (see `launcher/addon-traps.md`)
- A fifth main-window button clips or locks the window size (see `launcher/addon-traps.md`)
- The server launcher window hides its bottom row (see `launcher/addon-traps.md`)
- Phantom sessions from the wrong launch seam (see `launcher/addon-traps.md`)
- Reading `sys.argv` and the updater (see `launcher/addon-traps.md`)
- Every targeted command aims at a player called "Online" or "No" (see `launcher/addon-traps.md`)
- Old spawn files "did not spawn" (spawn string version rot) (see `launcher/addon-traps.md`)
- The log tailer hands you the previous session first (see `launcher/addon-traps.md`)
- Extra fields in the shared macro file vanish (see `launcher/addon-traps.md`)
- Two addons with the same tab key (see `launcher/addon-traps.md`)
- State files corrupted on a crash (see `launcher/addon-traps.md`)
- Keying data on the wrong server identity (see `launcher/addon-traps.md`)
- `os.kill(pid, 0)` terminates the process (see `launcher/addon-traps.md`)
- A hidden launcher appears on the desktop anyway (see `launcher/addon-traps.md`)
- A self-restarting onefile exe dies silently (see `launcher/addon-traps.md`)
- Tests that touch the user's real data (see `launcher/addon-traps.md`)
- A stub that accepts more than the real API (see `launcher/addon-traps.md`)

## Quest trap list

- The mod is skipped as an incompatible game (see `quest/quest-traps.md`)
- A pushed DLL does nothing (see `quest/quest-traps.md`)
- adb refuses to create a folder under Android/data (see `quest/quest-traps.md`)
- Stuck on the loading screen before any mod loads (see `quest/quest-traps.md`)
- The mod never runs and logs nothing (see `quest/quest-traps.md`)
- Setup that waits for late init may never run (see `quest/quest-traps.md`)
- Build warning on a method named like the loader's (see `quest/quest-traps.md`)
- Type look-ups take seconds, or crash (see `quest/quest-traps.md`)
- Errors in every log that mean nothing (see `quest/quest-traps.md`)
- Mono assertion after minutes in the world (see `quest/quest-traps.md`)
- Prefab missing at scene load (see `quest/quest-traps.md`)
- Every item look-up fails for the rest of the session (see `quest/quest-traps.md`)
- Custom items swap or vanish after a rejoin (see `quest/quest-traps.md`)
- spawn says "Command not found" for an item (see `quest/quest-traps.md`)
- One failed look-up leaves a half-built world (see `quest/quest-traps.md`)
- All, AllPrefabs and LINQ do not work (see `quest/quest-traps.md`)
- transform.Find returns null for a child that exists on PC (see `quest/quest-traps.md`)
- Camera.main is null on the headset (see `quest/quest-traps.md`)
- Singleton look-up returns nothing (see `quest/quest-traps.md`)
- The prefab list is far shorter than on PC (see `quest/quest-traps.md`)
- The game closes with no managed exception when you build an object (see `quest/quest-traps.md`)
- A clone corrupts the object it was copied from (see `quest/quest-traps.md`)
- Identity checks fail on the same object (see `quest/quest-traps.md`)
- is and as are never true (see `quest/quest-traps.md`)
- `GetComponent<T>` returns null or throws (see `quest/quest-traps.md`)
- Reflection on a game field returns null (see `quest/quest-traps.md`)
- gameObject or transform is null on a component that has one (see `quest/quest-traps.md`)
- Missing method for Task.FromResult or TaskCompletionSource (see `quest/quest-traps.md`)
- Segfault in an Il2Cpp dictionary call (see `quest/quest-traps.md`)
- Garbage or a crash in an injected method taking a small struct (see `quest/quest-traps.md`)
- An injected override never runs (see `quest/quest-traps.md`)
- A managed subclass of a game class is invisible to the game (see `quest/quest-traps.md`)
- Console commands from a mod never register (see `quest/quest-traps.md`)
- The game exits on the first voice packet from a PC player (see `quest/quest-traps.md`)
- Namespace Il2Cpp.Alta does not exist (see `quest/quest-traps.md`)
- The game aborts during play with a mod thread running (see `quest/quest-traps.md`)
- No JSON library on the headset (see `quest/quest-traps.md`)
- JsonUtility.FromJsonOverwrite does nothing or throws (see `quest/quest-traps.md`)
- JsonUtility references resolve to the wrong objects (see `quest/quest-traps.md`)
- A mod writes into the game folder instead of its own (see `quest/quest-traps.md`)
- A call compiles but has no code on the headset (see `quest/quest-traps.md`)
- The game crashes the first time anything docks (see `quest/quest-traps.md`)
- A patch on a method that takes a Vector3 crashes or never runs (see `quest/quest-traps.md`)
- Hooking a tiny method breaks a different one (see `quest/quest-traps.md`)
- A patch on a small method or accessor misses most calls (see `quest/quest-traps.md`)
- A patch on a generic method hits one type at most (see `quest/quest-traps.md`)
- A patch on an iterator or async method finds no target (see `quest/quest-traps.md`)
- A transpiler does nothing (see `quest/quest-traps.md`)
- A PC patch target never runs on Quest (see `quest/quest-traps.md`)
- Every patch runs twice (see `quest/quest-traps.md`)
- Materials draw black (see `quest/quest-traps.md`)
- Coloured icons come out the wrong colour (see `quest/quest-traps.md`)
- Foliage draws as white or black cards (see `quest/quest-traps.md`)
- Runtime-spawned scenery shows doubled meshes (see `quest/quest-traps.md`)
- Distant pieces draw as smudges (see `quest/quest-traps.md`)
- Normal maps look wrong (see `quest/quest-traps.md`)
- A material or texture vanishes after leaving a server (see `quest/quest-traps.md`)
- A PC asset bundle will not load (see `quest/quest-traps.md`)
- Bundle comparison says identical when it is not (see `quest/quest-traps.md`)
- Custom scripts in a bundle are missing scripts (see `quest/quest-traps.md`)
- TextMeshPro label throws in LoadFontAsset (see `quest/quest-traps.md`)
- A copied wall board draws nothing (see `quest/quest-traps.md`)
- Pixel read-back is impossible (see `quest/quest-traps.md`)
- A headset cannot see or join the server (see `quest/quest-traps.md`)
- Unsupported message type 79 on the server (see `quest/quest-traps.md`)
- Unsupported message type 32 or 35 at a join (see `quest/quest-traps.md`)
- Two mods on one message number, one goes deaf (see `quest/quest-traps.md`)
- A message is corrupted after peeking (see `quest/quest-traps.md`)
- Stuck loading with an NRE in LoadFromPosition (see `quest/quest-traps.md`)
- "Server is not allowing connections of target: Quest" (see `quest/quest-traps.md`)
- Players get "failed to meet prerequisites", lag and disconnects (see `quest/quest-traps.md`)
- A client without the mod breaks at scene sync (see `quest/quest-traps.md`)
- A test DLL left in Mods breaks other servers (see `quest/quest-traps.md`)
- A refused player retries forever and never sees why (see `quest/quest-traps.md`)
- Join marks read the wrong word (see `quest/quest-traps.md`)
- "Already connected to this server" after quitting from the Meta menu (see `quest/quest-traps.md`)
- A join claims a player id it does not own (see `quest/quest-traps.md`)
- A Quest-map world loads the wrong save (see `quest/quest-traps.md`)
- Game traffic does not follow adb reverse (see `quest/quest-traps.md`)
- Mod messages arrive while the player is still loading (see `quest/quest-traps.md`)
- Every modded client is refused by a join gate (see `quest/quest-traps.md`)
- Ground stays blank around a walking headset player (see `quest/quest-traps.md`)
- Every grab is refused by the server (see `quest/quest-traps.md`)
- A code-built prefab NREs in SpawnExisting (see `quest/quest-traps.md`)
- AddComponent returns null on an object you just built (see `quest/quest-traps.md`)
- The player jumps about 1 m on a floor crossing (see `quest/quest-traps.md`)
- The headset desyncs on a code-built item (see `quest/quest-traps.md`)
- An object vanishes in the middle of use (see `quest/quest-traps.md`)
- A service on the headset is never reached at localhost (see `quest/quest-traps.md`)
- Headsets keep the old build (see `quest/quest-traps.md`)
- A mod stays old although the board says up to date (see `quest/quest-traps.md`)
- Two copies of a mod load (see `quest/quest-traps.md`)
- An update takes two starts (see `quest/quest-traps.md`)
- A ticked mod is skipped for a missing requirement (see `quest/quest-traps.md`)
- Players lose a mod they had chosen (see `quest/quest-traps.md`)
- Plugins cannot be delivered by the board (see `quest/quest-traps.md`)
- Reinstalling wipes the player's data (see `quest/quest-traps.md`)
- The public build never byte-matches the tested one (see `quest/quest-traps.md`)
- A rebuilt DLL differs from the one that was tested (see `quest/quest-traps.md`)
- A cleanup deleted files outside the copy (see `quest/quest-traps.md`)
- A refresh wiped the copy's git history (see `quest/quest-traps.md`)
- A build script switch is always on, or always off (see `quest/quest-traps.md`)
- A hand-written attribute table differs from the server (see `quest/quest-traps.md`)
- Prefab numbers from the server are never found (see `quest/quest-traps.md`)
- A clean compile crashes on the headset (see `quest/quest-traps.md`)
- A PC test passes, nothing docks in VR (see `quest/quest-traps.md`)
- A quest-scene run misses one behaviour (see `quest/quest-traps.md`)
- A PC client sits on the loading screen of a quest-scene server (see `quest/quest-traps.md`)
- A headless server reports no mesh for an item face (see `quest/quest-traps.md`)
- Sound sets are null when a content mod builds on a headless server (see `quest/quest-traps.md`)
- An offline checker cannot load the game's Newtonsoft (see `quest/quest-traps.md`)
- Client and server dumps always differ on one flag (see `quest/quest-traps.md`)
- A metadata reader stalls for minutes (see `quest/quest-traps.md`)
- Today's log is gone after a relaunch (see `quest/quest-traps.md`)
- A start wrote no MelonLoader log (see `quest/quest-traps.md`)
- The error is in neither log you read (see `quest/quest-traps.md`)
- The game closes and the log just stops (see `quest/quest-traps.md`)
- Pulled logs leak credentials (see `quest/quest-traps.md`)
- adb start command waits forever after an install (see `quest/quest-traps.md`)
- Black rectangles in headset screenshots (see `quest/quest-traps.md`)
- Frame counter reads 0 (see `quest/quest-traps.md`)
- Paths and quoting break on a Windows host (see `quest/quest-traps.md`)
- Periodic hitches on the headset (see `quest/quest-traps.md`)
- Headset code runs slow (see `quest/quest-traps.md`)

## Client dead ends

- Delivering custom models, textures, names or new prefabs to unmodded clients (see `traps/dead-ends/client.md`)
- Compiling shaders at runtime for custom effects (see `traps/dead-ends/client.md`)
- Shipping font assets for in-game text and runes (see `traps/dead-ends/client.md`)
- `new Material(found)` as a way to get a shader (see `traps/dead-ends/client.md`)
- Hiding ambient grass by binding to `GrassClump` (see `traps/dead-ends/client.md`)
- Binding foliage by GameObject name (see `traps/dead-ends/client.md`)
- A culling mask or layer for foliage (see `traps/dead-ends/client.md`)
- Fullbright with white ambient light and a big point light (see `traps/dead-ends/client.md`)
- `Window.ShowTextPanel` and `Window.ShowOptions` on the native tablet (see `traps/dead-ends/client.md`)
- Reshaping terrain, moving the overworld or loading another scene live (see `traps/dead-ends/client.md`)
- Keyboard hotkeys through `UnityEngine.Input` (see `traps/dead-ends/client.md`)
- Gesture triggers on `RawInput.HasSwipe`, `SwipeMotion`, `Gestures` or `GrabStrength` (see `traps/dead-ends/client.md`)
- VR freecam, spectator or third person as a persisting character (see `traps/dead-ends/client.md`)
- `XRSettings.renderViewportScale` (see `traps/dead-ends/client.md`)
- Lowering MSAA (see `traps/dead-ends/client.md`)
- Foveated rendering (see `traps/dead-ends/client.md`)
- Physics timestep and GC tuning (see `traps/dead-ends/client.md`)
- Disabling the Overview Camera as a duplicate scene pass (see `traps/dead-ends/client.md`)
- Forking a community FPS counter as the measurement rig (see `traps/dead-ends/client.md`)
- `OptimizationManager.Stop()` alone to pause the native quality governor (see `traps/dead-ends/client.md`)
- In-process speech recognition through `UnityEngine.Windows.Speech` (see `traps/dead-ends/client.md`)
- `System.Speech` loaded inside the game process (see `traps/dead-ends/client.md`)
- `UnityEngine.Microphone` and `UnityEngine.AudioSource` for capture and positional playback (see `traps/dead-ends/client.md`)
- A second consumer reading the voice mod's microphone ring buffer (see `traps/dead-ends/client.md`)
- The shipped but unwired Meta Voice SDK (Wit.ai) (see `traps/dead-ends/client.md`)
- Discord-based proximity voice (see `traps/dead-ends/client.md`)

## Server and content dead ends

- The seam and its limit (see `traps/dead-ends/server-and-content.md`)
- Injecting a `PresetLootSet` for custom loot tables (see `traps/dead-ends/server-and-content.md`)
- Injecting a `PopulationDefinition` or `GlobalPopulationDefinition` for custom spawns (see `traps/dead-ends/server-and-content.md`)
- Injecting a `GrowthDefinition` for custom crops (see `traps/dead-ends/server-and-content.md`)
- Registries no gameplay consumer enumerates (see `traps/dead-ends/server-and-content.md`)
- The mutation route for loot, spawns and growth (see `traps/dead-ends/server-and-content.md`)
- Server-only injection of custom `Enchantment` entries (see `traps/dead-ends/server-and-content.md`)
- Making non-food items stew ingredients by injecting `CookableItem` (see `traps/dead-ends/server-and-content.md`)
- Custom impactors on weapon prefabs built from scratch (see `traps/dead-ends/server-and-content.md`)
- Spawning real, networked items from a client mod (see `traps/dead-ends/server-and-content.md`)
- Acting on other players from a client mod (see `traps/dead-ends/server-and-content.md`)
- Changing buff glow visuals for vanilla players from the server (see `traps/dead-ends/server-and-content.md`)
- The per-`EffectPosition` `cullStatEffects` bitmask to hide particles on other players (see `traps/dead-ends/server-and-content.md`)
- Turning off the developer menu from the server (see `traps/dead-ends/server-and-content.md`)
- Networked player scale (see `traps/dead-ends/server-and-content.md`)
- Detecting fullbright or UnityExplorer from the server (see `traps/dead-ends/server-and-content.md`)
- Client-side stat pinning (infinite hunger, weightlessness, god mode) (see `traps/dead-ends/server-and-content.md`)
- Zeroing carry weight by pinning a `Weight` stat (see `traps/dead-ends/server-and-content.md`)
- Raising the health ceiling with a `TimedStatModifier` on `maxhealth` (see `traps/dead-ends/server-and-content.md`)
- The `HealthObject.MaxHealth` setter for a temporary ceiling (see `traps/dead-ends/server-and-content.md`)
- Looking for a `SetStat` or `ModifyStat` method because the strings are in the DLL (see `traps/dead-ends/server-and-content.md`)
- Assuming `TimedStatModifier.Remove()` cancels its timer (see `traps/dead-ends/server-and-content.md`)
- Trusting a name lookup for `damageprotection` (see `traps/dead-ends/server-and-content.md`)
- `wacky destroy-free` and `wacky destroyall` for bulk world cleanup (see `traps/dead-ends/server-and-content.md`)
- `edit delete <id>` to remove an item from an inventory (see `traps/dead-ends/server-and-content.md`)
- Relying on a native `player setstat` or `player modifystat` command (see `traps/dead-ends/server-and-content.md`)
- Shelling out to `player message` from a public mod (see `traps/dead-ends/server-and-content.md`)
- Passing a duration to `player message` (see `traps/dead-ends/server-and-content.md`)
- Calling `SpawnCommandModule.Spawn` from a background module (see `traps/dead-ends/server-and-content.md`)
- More than one optional argument on a verb meant for machine callers (see `traps/dead-ends/server-and-content.md`)
- `CommandCollection.ProcessModule` to merge two mods' modules of the same name (see `traps/dead-ends/server-and-content.md`)
- Computing a command `Priority` from the rivals visible at registration time (see `traps/dead-ends/server-and-content.md`)
- `data.Result ?? data.ResultString` as the envelope fallback (see `traps/dead-ends/server-and-content.md`)
- Treating an empty `ResultString` as failure (see `traps/dead-ends/server-and-content.md`)
- Adding a rollback step to an inventory move (see `traps/dead-ends/server-and-content.md`)
- `DockInto(..., quantity: 0)` to force a dock (see `traps/dead-ends/server-and-content.md`)
- Escaping quotes in values put into a console command line (see `traps/dead-ends/server-and-content.md`)
- Exposing the dedicated console port through the host firewall (see `traps/dead-ends/server-and-content.md`)
- "Run on server" from the in-game Runtime Console (see `traps/dead-ends/server-and-content.md`)

## Platform and networking dead ends

- A Harmony prefix returning false to own the verdict of a gate another mod also patches (see `traps/dead-ends/platform-and-networking.md`)
- Blanket-approving the console gate (see `traps/dead-ends/platform-and-networking.md`)
- Verifying a console token from `JwtSecurityToken`'s `RawHeader`, `RawPayload` and `RawSignature` (see `traps/dead-ends/platform-and-networking.md`)
- ES256 (ECDsa) for console token signing (see `traps/dead-ends/platform-and-networking.md`)
- Passing the launcher's auth-disable startup argument to escape the console gate (see `traps/dead-ends/platform-and-networking.md`)
- Contributing an EmbedIO web module from `PostInit` (see `traps/dead-ends/platform-and-networking.md`)
- Binding the console web server to `http://*:<port>` (see `traps/dead-ends/platform-and-networking.md`)
- Replacing join and leave synthesis with the game's native events (see `traps/dead-ends/platform-and-networking.md`)
- Reading `ConsoleEvents.PlayerMovedChunk` to drive an in-game message (see `traps/dead-ends/platform-and-networking.md`)
- `ChunkRegion == caves` as a "player is in a cave layer" test (see `traps/dead-ends/platform-and-networking.md`)
- Deriving mod file paths from `Environment.CurrentDirectory` (see `traps/dead-ends/platform-and-networking.md`)
- Pinning the upstream platform library to an exact version (see `traps/dead-ends/platform-and-networking.md`)
- Deploying a third-party rebuild of the platform DLL that patches the console gate with a prefix only (see `traps/dead-ends/platform-and-networking.md`)
- A write-side reconcile safeguard for `users.json` (see `traps/dead-ends/platform-and-networking.md`)
- Shipping the Discord bot as a C# MelonMod inside the game process (see `traps/dead-ends/platform-and-networking.md`)
- A WebSocket-to-REST bridge on port 1760 for the launcher's admin tool (see `traps/dead-ends/platform-and-networking.md`)
- Firewall changes as a fix for port 1760 being unreachable (see `traps/dead-ends/platform-and-networking.md`)
- Consuming the native console event feed over a Fleck WebSocket on 1760 (see `traps/dead-ends/platform-and-networking.md`)
- Closing or firewalling the public console endpoint on port 1761 (see `traps/dead-ends/platform-and-networking.md`)
- Publishing the game port through Docker's default bridge network (see `traps/dead-ends/platform-and-networking.md`)
- Using the game's own `server-config.yaml` to register a headless server with the community listing (see `traps/dead-ends/platform-and-networking.md`)
- Joining a forced-offline headless server by typing its raw IP into the launcher's join box (see `traps/dead-ends/platform-and-networking.md`)
- Running the client with the flatscreen `/fly` flag to join a modded server (see `traps/dead-ends/platform-and-networking.md`)
- Exposing a web admin panel on a public interface over plaintext HTTP (see `traps/dead-ends/platform-and-networking.md`)
- A cloud-relay console transport (see `traps/dead-ends/platform-and-networking.md`)
- Shelling out to a Windows console CLI executable to mint console auth tokens (see `traps/dead-ends/platform-and-networking.md`)

## Progression dead ends

- A ninth `ProgressionPath` value beyond the enum for a custom skill tree (see `traps/dead-ends/progression-and-magic.md`)
- Mutating the shipped placeholder tree asset in place (see `traps/dead-ends/progression-and-magic.md`)
- Expecting a custom progression path to display a text label (see `traps/dead-ends/progression-and-magic.md`)
- Injecting a custom tree on the server only (see `traps/dead-ends/progression-and-magic.md`)
- Non-zero native `cost` on custom progression slots (see `traps/dead-ends/progression-and-magic.md`)
- A tree dependency on a slot that is not on the deck (see `traps/dead-ends/progression-and-magic.md`)
- Renumbering custom progression slot hashes after players have used them (see `traps/dead-ends/progression-and-magic.md`)
- Assuming skill "owned" is a threshold comparison (see `traps/dead-ends/progression-and-magic.md`)
- `ScriptableObject.CreateInstance` art without `hideFlags` (see `traps/dead-ends/progression-and-magic.md`)
- Mail-to-server as a resource intake channel (see `traps/dead-ends/progression-and-magic.md`)
- Keying an item table on a hand-guessed item name (see `traps/dead-ends/progression-and-magic.md`)
- Binding a world fixture (shrine, container, box) by entity id (see `traps/dead-ends/progression-and-magic.md`)
- Spawning a fixture prefab with the console's `spawn` verb (see `traps/dead-ends/progression-and-magic.md`)
- Naming an effect asset `TeleportEffect` in a recipe (see `traps/dead-ends/progression-and-magic.md`)
- Inventing a custom teleport destination through a recipe field (see `traps/dead-ends/progression-and-magic.md`)
- `GameObject.Find` plus `TeleportationPoint` scanning to resolve named destinations (see `traps/dead-ends/progression-and-magic.md`)
- Accepting the world origin as a valid teleport destination (see `traps/dead-ends/progression-and-magic.md`)
- Letting a refused action still deploy its visual effect (see `traps/dead-ends/progression-and-magic.md`)
- Making mod-drawn visual effects visible to vanilla clients (see `traps/dead-ends/progression-and-magic.md`)

## Tooling and process dead ends

- An additive "merge only missing keys" config loader as the way to ship a changed default (see `traps/dead-ends/tooling-and-process.md`)
- `scp`-ing directly over a DLL the running server has loaded (see `traps/dead-ends/tooling-and-process.md`)
- Grid-based plot mechanics keyed on the cloud-era `##-##` chunk scheme (see `traps/dead-ends/tooling-and-process.md`)
- `strings`, or any ASCII byte scan, to find string literals in a .NET DLL (see `traps/dead-ends/tooling-and-process.md`)
- A PowerShell recursive scan to prove a file is absent (see `traps/dead-ends/tooling-and-process.md`)
- Invoking `csc.exe` from Git Bash or MSYS (see `traps/dead-ends/tooling-and-process.md`)
- Grepping the decompile to verify a Unity asset-name binding (see `traps/dead-ends/tooling-and-process.md`)
- `ilspycmd -l` to enumerate methods (see `traps/dead-ends/tooling-and-process.md`)
- `dotnet tool install -g ilspycmd` without a version pin (see `traps/dead-ends/tooling-and-process.md`)
- Reverse engineering the wrong launcher DLL (see `traps/dead-ends/tooling-and-process.md`)
- UnityExplorer `startup.cs` scripts larger than about 15 KB (see `traps/dead-ends/tooling-and-process.md`)
- Patching a method you did not verify exists (see `traps/dead-ends/tooling-and-process.md`)
- `Camera.main` as a ray origin or view transform (see `traps/dead-ends/tooling-and-process.md`)
- `XRSettings.showDeviceView = false` and camera `targetDisplay` routing (see `traps/dead-ends/tooling-and-process.md`)
- Forking a community mod directly into this build pipeline (see `traps/dead-ends/tooling-and-process.md`)
- A test stub looser than the real API (see `traps/dead-ends/tooling-and-process.md`)
- Wrapping `ClientLauncher._do_launch` to detect game launches (see `traps/dead-ends/tooling-and-process.md`)
- Using `register_post_auth_hook` as the "right before a game launch" seam (see `traps/dead-ends/tooling-and-process.md`)
- Discarding the version tail when saving spawn strings (see `traps/dead-ends/tooling-and-process.md`)
- Reviving Prefabulator for layout save and load (see `traps/dead-ends/tooling-and-process.md`)
- Keeping one server's response-format workaround inside a public addon (see `traps/dead-ends/tooling-and-process.md`)
- A raw free-text console box on a networked admin surface (see `traps/dead-ends/tooling-and-process.md`)
- A single generic "panel-write" permission covering all write actions (see `traps/dead-ends/tooling-and-process.md`)
- Deriving a test's expected op list from the live production registry (see `traps/dead-ends/tooling-and-process.md`)
- A preview hash minted from `(session, op, args)` alone, with no per-take consumption (see `traps/dead-ends/tooling-and-process.md`)
- Reading `RemoteEndPoint` directly in route handlers as the source IP (see `traps/dead-ends/tooling-and-process.md`)
- A god-mode toggle instead of an explicit enabled argument (see `traps/dead-ends/tooling-and-process.md`)
- A queue, rather than a refusal, for overlapping economy commands (see `traps/dead-ends/tooling-and-process.md`)
- Exposing inventory backup and restore through the web panel (see `traps/dead-ends/tooling-and-process.md`)
- Redistributing a pre-patched game folder to make self-hosting easier (see `traps/dead-ends/tooling-and-process.md`)
- Trusting the stock game to enforce cosmetic ownership (see `traps/dead-ends/tooling-and-process.md`)
- A host-level systemd unit for the listing heartbeat, inside a distributable kit (see `traps/dead-ends/tooling-and-process.md`)
- Custom textures and material reskins on modded clients (see `traps/dead-ends/tooling-and-process.md`)
- Custom 3D meshes on modded clients, cheaper than the AssetBundle estimate (see `traps/dead-ends/tooling-and-process.md`)
- The console event feed on port 1760 (see `traps/dead-ends/tooling-and-process.md`)
- Speech recognition as a whole (see `traps/dead-ends/tooling-and-process.md`)
- Timed stat buffs in general (see `traps/dead-ends/tooling-and-process.md`)
- In-place entity string reload for an `edit` verb (see `traps/dead-ends/tooling-and-process.md`)
- A runtime scene hierarchy dump command (see `traps/dead-ends/tooling-and-process.md`)
- The main menu's server boards and friends lists (see `traps/dead-ends/tooling-and-process.md`)
- Modern TLS from inside the game's Mono (see `traps/dead-ends/tooling-and-process.md`)
- Hiding a built-in overworld building (see `traps/dead-ends/tooling-and-process.md`)
- Drawn book pages as a second server-to-vanilla visual channel (see `traps/dead-ends/tooling-and-process.md`)


---

# Console and commands

File: `traps/console.md`

Traps in sending, binding and reading console commands.

The game ships an in-process command console (`Alta.Console`) that a server reaches over HTTP and WebSocket. It is the main automation surface for a server mod, a Discord bot or an admin panel, and its argument binder is the richest source of silent no-ops in the whole stack: a wrong line usually answers "success" or "Command not found" instead of telling you what went wrong. The console itself is taught in Modules and console commands (see `server/modules-and-commands.md`), The console argument binder (see `server/console-binder.md`) and The result envelope and silent no-ops (see `server/result-envelope.md`); this page is the list of ways it bites.

Each entry says how well it is proven. "Verified" means it was seen on a live server or a local test server. "Research only" means it was read from the decompiled game and not run live.

## Argument binding

### A trailing `confirm` makes a command "not found", or is swallowed as a name

**Cause.** The console binds arguments positionally by type. With a verb declared as `Take(Player, string target, int count = 1, string confirm = null)`, a bare trailing `confirm` lands in the `int count` slot; the conversion fails and no candidate command parses the line, so you get `EXCEPTION: Command not found` for a command that plainly exists and works without the word. When the slot it lands in is a `string`, nothing refuses: the word is taken as an address or a name, the confirm-gated write never runs, and the reply reads like a user typo (`no dock at confirm`).

**Rule.** Any verb whose optional tail a human will type must declare the whole tail as `string` and classify each token by its shape, not its position, in one shared helper. Machine callers must instead supply every optional as if it were required, keeping `confirm` the single trailing argument.

**Check.** Send the same line with no optional arguments at all. If it suddenly works, it was the binder. Then re-send with the tail typed as strings and confirm the reported bad value is no longer the literal word `confirm`. Verified live, in both the int-slot and the string-slot form. It is easy to misread as a failed deploy.

### A number passed to a two-optional verb returns nothing

**Cause.** An audit verb called as `audit 50` returns nothing, as if there were no audit history. Declared as `Audit(string player = null, int count = 20)`, it has two optionals, and `50` binds to the string `player` parameter, so the log is filtered for a player named "50".

**Rule.** A verb with two or more optionals is only safely callable with zero arguments, unless the caller fills every one of them. When you design a verb, allow at most one true optional and put it last, both in the declaration and in the help template.

**Check.** Call the verb with zero arguments and see whether data appears; then call it with every optional filled and compare.

### Coordinates with spaces do not bind

**Cause.** `player set-home Bob 100, 50, 200` does not bind, but `100,50,200` does. `Vector3` binds from a single token with no whitespace. Spaces after the commas split it into three tokens and the positional binder shifts every argument after it.

**Rule.** Emit coordinates as one token with no spaces. Validate this in whatever builds the command line, not at each call site.

**Check.** Send both forms and compare.

### `player message` shows your trailing argument on screen

**Cause.** `player message Bob hello 5` shows `hello 5` on a server whose `player message` declares its text as a `params string[]` word tail: the trailing token is absorbed and becomes part of the message. The [TavernLib](https://github.com/ModdingTavern/TavernLib) command is declared differently, `Message(PlayerList players, string message, float duration = 10f)`: the message is one token and a trailing number is the duration (see Stock command catalogue (see `server/command-catalogue.md`)).

**Rule.** Read the declared signature on the server you target before adding a trailing argument. Any variadic tail parameter absorbs everything you append. Quote the message so it is one token under either declaration.

**Check.** Send a message with a trailing number and read the on-screen text. Verified live against a word-tail declaration: a verification code sent this way reaches the player with the extra token glued on.

### A slot address is "Command not found" on a delete verb

**Cause.** A slot address like `belt:3` returns `Command not found` from a delete verb that accepts ids elsewhere. A verb declared as `Delete(Player, uint id, string confirm)` takes a number, and the address is refused by the binder before the method body runs, so the failure is reported as a missing command rather than a bad argument.

**Rule.** Check the declared parameter type before assuming a verb accepts your address grammar. Numeric-only means numeric-only.

**Check.** Send a numeric entity id for the same operation and watch it bind.

### A value starting with `'` regroups the whole line

**Cause.** A machine-built line binds the wrong argument count (a later value goes missing, a `confirm` lands in another slot, or the line answers "Command not found") although the caller's validator refuses double quotes. `CommandService.Search` opens a quoted token on `"` or `'` at the start of a token and reads to the matching quote, spaces included; with no closing quote it takes the rest of the line. A guard that refuses only `"` (the common `/["\r\n]/`) lets a leading `'` through. A quote in mid-word (`O'Brien`) is an ordinary character, which is why this rarely shows.

**Rule.** Every value a machine puts on a command line refuses both quote characters. Humans may use either quote on purpose to pass a name with a space.

**Check.** Give a test verb `(string a, string b = null)` and send `x 'one two`: `a` arrives as `one two` and `b` as null. Research only.

### A username with a space cannot be addressed safely

**Cause.** The console splits arguments on quotes and its quoting rules are undocumented. The workable guard is to refuse any value containing `"`, `\r` or `\n` rather than escape it, and that makes a quoted multi-word username impossible to pass. An operation then fails silently for a subset of players.

**Rule.** Bind every machine-issued op to the numeric player identifier. Route all name interpolation through one validate-or-throw helper (an allowlist regex, never escaping) so a single missing call site cannot exist. Escaping is a rule that must be right everywhere; refusal is a rule that must be right once.

**Check.** Try the op against a player whose display name contains a space, and separately against a name containing a double quote or a semicolon. Both must be refused loudly, not silently mis-sent.

## Reading results

### Replies come back empty or `[]` for commands that answer in prose

**Cause.** Every console reply carries both a `Result` and a `ResultString` field, and which one holds the payload depends on the command. A command returning a string leaves `Result` as an empty list. `dict.get("Result", fallback)` in Python and `data.Result ?? data.ResultString` in C# or JS only fall back when the key is missing, never when it is present and empty, so `[]` wins and the real answer is discarded. Downstream it reads as "the player may not be online" or "the server said nothing".

**Rule.** Fall back on absent and on empty (`[]`, `""`, `{}`). Do it once, in one shared helper at the transport boundary, and route every call site through it. Mind the inverse for writes: some verbs log at Trace and return void on success, so a legitimately empty answer is an answer, not an absence, and a strict "absent only" rule is wrong for those too. The workable line: treat a blank string as absent, and never treat an empty array as authoritative.

**Check.** Log the raw HTTP body once, before any peeling, and inspect both fields for the failing command. Verified live. The pattern is easy to copy into every call site, so search a codebase for it as a whole rather than fixing the one you noticed.

### The caller times out after 60 seconds though the verb ran

**Cause.** An `async Task<string>` verb whose task yields `null` produces no reply frame at all, so the client waits out its 60 second timeout. From the same reading: a synchronous verb runs inside one `MainThreadDispatcher.Update`, so a slow synchronous verb is a frame hitch, and console replies have no size limit.

**Rule.** Always return a non-null string, including on "nothing to do" paths.

**Check.** Call the verb's no-op path and time the reply. Research only.

### A finished write still reports `needsConfirm: true`

**Cause.** The success payload reused the dry-run (preview) builder and only overwrote `ok`.

**Rule.** Give success its own `Done()` builder that sets `needsConfirm:false`. Set it false rather than removing the key, so anything reading it unconditionally still gets an answer.

**Check.** Inspect the JSON of a confirmed write. Verified live. A consumer that short-circuits on `ok === true` hides the bug; one that reads `needsConfirm` first asks the user to confirm a write that already happened.

## Player targeting and identity

### A heal, damage, teleport or kill reports success and changes nothing

**Cause.** `PlayerListConverter.ConvertFrom` skips any comma-separated term it cannot resolve and yields an empty `PlayerList`. The verb then loops over nothing and returns an empty string, which most callers treat as a real answer, so it renders as success.

**Rule.** Every destructive operation that binds a `playerId` must gate on the player being online, checked on the game thread before the console hop. Enforce it structurally: a boot-time assertion that refuses any destructive console op declaring a `playerId` argument without a `requiresOnline` flag, so a new op cannot forget.

**Check.** Send the same write for a deliberately bogus numeric id. If the reply is an empty string rather than an error, the guard is missing.

### A single-target write hits every player on the server

**Cause.** `PlayerListConverter.ConvertFrom` splits on commas (one argument can target many players) and treats `"*"` as `Player.AllPlayers`. Numeric ids bind to `PlayerList` as well as to the singular `Player`, so an id-based design does not opt out of this by itself.

**Rule.** Any validator for a machine caller must reject commas and `*` outright, so the server-wide form cannot be represented at all rather than merely discouraged.

**Check.** Read the converter, or run `player kill *` on a throwaway server and count the casualties.

### Every command that takes a user, not a player, returns 401

**Cause.** Roughly ten commands take a user rather than a player (ATM, mailbox, offline inventory save and load) and all return Unauthorized. `UserInfoAccess.IsValid()`, `GetIdentifier()` and `GetUsername()` all funnel through the private `SearchForUserAsync()`, which calls `ApiAccess.ApiClient.UserClient.GetUserInfoAsync` against Alta's shut-down HTTP API.

**Rule.** One Harmony prefix on `UserInfoAccess.SearchForUserAsync` unblocks all of them at once. Commands taking `Player` or `PlayerList` were never affected and need no patch, so do not lump them in.

**Check.** Read the launcher's own command spec and split the list by whether the argument is labelled `user` or `players`; only the `user` set is affected. See Players, connections and identity (see `server/players-and-identity.md`).

### An offline-user lookup resolves to id `-1` or the name `Player_<id>`

**Cause.** A prefix on `UserInfoAccess.SearchForUserAsync` (the fix in the entry above) typically synthesizes a `UserInfo` when the connected-list lookup misses. A lookup by name yields `UserInfo(-1, name)` and a lookup by id yields `UserInfo(id, "Player_<id>")`. Exactly one half of the identity is real.

**Rule.** Never key files or records on whichever half is the placeholder. Resolve the player and use their real username (or real id) on every path.

**Check.** Call the command with a name that has never joined and inspect the resolved identifier.

### A capture feature reports "nothing captured" every time

**Cause.** It fails for players whose data was definitely captured, online players included. The reader looked the record up by the raw caller argument (often a numeric id), while both writers keyed the file on the resolved username.

**Rule.** Use the resolved player's own username (or id, but the same one) on every path, never the caller's typed argument. Before you call a capture mechanism broken, list the files the writer produced and compare the exact key with what the reader looks up.

**Check.** Do that listing. Verified live: what looked like a broken capture was this lookup.

## Modules, names and priority

### Another mod's whole `player` module vanishes when you register yours

**Cause.** Their admin tool's Player tab breaks and their `kill`, `set-home`, `inventory` and `progression` subcommands are gone, while your registration threw no error. `CommandCollection.ProcessModule` does `Modules.RemoveWhere(item.Name == result.Name)` and then `Add`. Registering a module under a name that already exists is a total replacement, not a merge. Ordering makes it deterministic and makes you the winner: [the launcher](https://github.com/ModdingTavern/TavernLauncher) registers at `OnInitializeMelon`, and a `MelonMod` registering at `OnApplicationLateStart` is later.

**Rule.** Capture the other mod's `Module` object before registering, remove your own `Module` object afterwards, re-add theirs, then append your commands onto theirs with the public `CommandCollection.GetCommands(Type, Module)`. Mesh, never replace.

**Check.** After boot, enumerate `CommandService.CommandCollection.Modules` and assert that you can find one command from each side by name under the single shared module name. Make it a boot self-check line, not a one-time manual look.

### Your command never runs; the game's native one answers every call

**Cause.** The boot log says `0 name overrides`. Priority was decided by scanning for rival commands at registration time, but the game registers its own commands after that scan, so the set being measured was still being filled.

**Rule.** Claim a high constant priority (for example `10000`) outright for every name you must own, rival or none. Count rivals only for the log line, never for the decision.

**Check.** Run the command live and check the reply shape: the native one returns raw entity records, yours returns your JSON. A boot log claiming zero rivals is not evidence. Verified live.

### The wrong same-named command runs and your tie-break never fires

**Cause.** `CommandService.Handle` orders candidates by parameter viability first and `Command.Priority` second. Tie-break logic that only compares identical signatures never triggers when the signatures differ, so priority alone decides, and a default-priority native command wins.

**Rule.** You need both mechanisms. Claim a high priority by name for anything that must beat a native command regardless of signature; keep signature tie-breaking for the genuinely ambiguous case.

**Check.** Enumerate every module's commands for that verb name and compare their `Parameters` and `Priority` values.

### A newly registered verb is "Command not found" in any case you type

**Cause.** Walking the collection shows it registered with the right parameters. `CommandService.Search` lower-cases every token before matching, and the match against declared names and aliases is exact (`Module.GetCommandsInternal`, `Aliases.Contains(lower[index])`). A name with a capital letter never equals a lower-cased token, and registration does not check.

**Rule.** Declare every module, command and alias name in lower case, and refuse capitals at registration time rather than discovering them by typing.

**Check.** Lower-case the declared name and resend the same line. If it now answers, that was it. Research only.

### Command metadata reads as missing: `Command.Method` is always null

**Cause.** Code that walks `CommandService.CommandCollection.Modules` to read each command's attributes, return type or declaring type finds nothing: every marker attribute reads as absent, a lint passes everything, or it throws a `NullReferenceException` on `.ReturnType`. `Alta.Console.Command.Method` is a getter-only auto-property that nothing assigns. The constructor stores the `MethodInfo` in the private field `method` and only ever invokes that.

**Rule.** Read the field by reflection, `typeof(Command).GetField("method", BindingFlags.Instance | BindingFlags.NonPublic)`, and keep `Method` only as a first try in case a later build assigns it.

**Check.** In-process, print `Method == null` and the field's value for one known command such as `help`. Read from the decompile and confirmed in an offline test exe (see the last entry on this page).

## Commands that are missing, hidden or not what guides say

### A command is absent from `help`

**Cause.** Requirement attributes gate visibility: `[DevOnly]`, `[LoggedInOnly]`, `[WithPermissionOnly]`, `[GroupPermission]` and `[WithGroupPermissionsOnly]`. All of them consult Alta's dead cloud identity service, so they fail closed. A separate module-level gate, `[NonSimpleServer("debug_features")]`, sits on whole modules (`select`, `spawn`). Its `Check` returns true whenever the server is not a "simple server" (`NetworkSceneManager.Current.IsSimpleServer`), and only a simple server needs the caller to hold `debug_features`; which servers count as simple comes from server info the decompile cannot settle.

**Rule.** Prove absence by enumerating `CommandService.CommandCollection.Modules` in-process, or by scanning the assembly for the command name, never by reading `help`. To unhide, Harmony-prefix `Check()` on the five requirement attribute types above to return true. That bypass does not cover `NonSimpleServer`; if `select` or `spawn` is missing from `help` after it, that gate is the next suspect.

**Check.** Apply the bypass and re-run `help`. Anything that appears was gated; anything still missing was never registered. Verified live. A module that seems to have disappeared is more often a `DevOnly` gate than a broken auth patch.

### A command from a community guide does nothing on one server and works on another

**Cause.** `wacky destroy-free <prefabId>` and `wacky destroyall` appear in every community command guide. Guides describe a particular assembly, not the one you run, and a missing command is a silent no-op. These two verbs are absent from the stock game assembly that [TavernLib](https://github.com/ModdingTavern/TavernLib) vendors and present in the [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) patch DLL (`Patch/themoddingtavern.dll`, which every launcher-run server runs as `Root.Township.dll`). The patch DLL also adds `wacky cleanplayerbody`, `cleanplayerstate`, `ow-loot` and `smelter`. A byte scan of one file says nothing about the other. The patch DLL's decompile reads as if `destroy-free` also destroys held items. Verified on a local test server: it removed only items on the ground: a held item and a bagged one survived. It still has no dry run and answers `Success` with no count.

**Rule.** Prove a command exists against the DLL you actually run (enumerate `[Module]` types in-process, or decompile the module metadata-aware) before wiring anything to it. A raw byte scan does not count, because verb names are string literals. Do not wire `destroyall` to a bot button, and put a count and a warning in front of `destroy-free` (it clears shelves and open crates too); a loose-item predicate plus `Spawner.Destroy` gives you a dry run and a count.

**Check.** Enumerate the module's commands in-process, which is authoritative, or run the command on your own server and read the response. Verified live: against a stock-assembly server the command can never work, and a caller wired to it gets no error.

### `player setstat` does not exist, and the bypass does not reveal it

**Cause.** Enumerating every `[Module]` in the stock game assembly finds no `player` module and no `setstat`. The backend types exist (`SetStat`, `ModifyStat`, `PlayerStat` appear as strings), but the command was removed or never shipped. It is not hidden, so the bypass has nothing to unhide.

**Rule.** The bypass only unhides gated commands. To get the capability, register your own `[Module("player")]` (meshing with any existing one, as above) and drive `Alta.StatSystem.Stat.Base` plus `ForceServerUpdate()` through `player.PlayerController.Health.StatManager.Stats`. Verified live with such a module: `player setstat Bob MaxHealth 0.25` yields a one-heart player. Any advice elsewhere to repair a player with `player setstat` assumes a mod that registers it is loaded.

**Check.** Enumerate modules in-process after the bypass is applied; the `player` module you find will be the one you registered, not the game's. See Stock command catalogue (see `server/command-catalogue.md`) for what a stock server really has.

## Verb semantics

### A heal sized as a percentage heals the wrong amount, a damage sized like a heal kills

**Cause.** `player heal <name> <amount>` takes an absolute amount in bars, clamped to MaxHealth. `player damage <name> <fraction>` takes a fraction of current health (`0.5` halves them, `1` kills). The two verbs disagree inside the same build.

**Rule.** Check each signature on its own. Sibling verbs in this console do not share units. The health unit is bars; see Stats, health and buffs traps (see `traps/stats-health-buffs.md`).

**Check.** `heal 0.25` adds one heart; `damage 0.5` halves current health.

### `edit delete <id>` refuses every inventory item

**Cause.** It answers `entity N is docked in storage - take it out first`. `EditorModule.Delete` calls `VetoMove`, which refuses anything with `Pickup.IsDocked`, and that is every inventory row that has ever existed.

**Rule.** The entity id is the right handle but `edit delete` is the wrong verb. Destroy inventory items through `PickupDock.DestroyAmount`, the game's own consume path (the one a crafting box uses to eat ingredients), so the removal replicates to vanilla clients exactly like a craft does.

**Check.** Try it on any belt item; the veto message is unmistakable. Verified and settled.

### A destroy answers normally and the object is still there, or a group delete aborts

**Cause.** `wacky destroy <id>` is a silent no-op unless the id is an unparented prefab root. Some roots are "mounted" (a Smelter is pinned to the world by joints), and editor tooling that refuses mounted roots will abort a whole group delete when one root in it is mounted. `wacky destroy` on that same Smelter root works. Verified live.

**Rule.** Resolve to the prefab root before destroying. Delete mounted roots one at a time with `wacky destroy` or `select destroy`.

**Check.** Re-query the id, then `save now` and restart: a removal only reaches disk on save (see Items, entities and the world traps (see `traps/items-entities-world.md`)).

### "incorrect parameter types" on a prefab that exists

**Cause.** The console's `NetworkPrefabConverter` refuses any prefab with `CanBeSpawnedThroughCommand == false`, and it dereferences the lookup before null-checking, so an unknown name also surfaces as a type error rather than "not found". The gate lives only in that parser: `spawn string`, `edit paste`, `SerializedSavedDynamicObject.SpawnFromString` and a mod's `SpawnHelper.Spawn` are not gated, which is why a prefab that refuses through the command spawns fine from a save string. The prefab catalogue's `spawnable` column is not the live flag, so a "spawnable: false" prefab that spawns by command proves nothing about the gate. Research only.

**Rule.** Read "incorrect parameter types" on a prefab argument as "unknown or blocked". Check `CanBeSpawnedThroughCommand` in a live dump, and spawn blocked prefabs from a save string or a mod (see Spawning and save strings (see `server/spawning.md`)).

**Check.** `spawn find <name>` lists only command-spawnable prefabs; compare it with a `PrefabManager.AllPrefabs` dump.

### A ground-snap in the same batch as a move lands at the old height

**Cause.** The ground query in the same batch reads the colliders as they were before the move. The likely mechanism, not yet proven, is that the moved colliders are not synced to physics until a later frame. Separately, a ground probe on a flat road tile read 0.818 above the pivot while the real walk top (a player standing on it) was 1.636. Both seen live.

**Rule.** `edit move`, then `edit ground` in a later call. For walk surfaces, measure by standing on one piece, then apply that offset to the rest.

**Check.** Stand on the piece after the snap.

### A coordinate teleport moves the player but their real home is now elsewhere

**Cause.** A teleport built on the "home dance" (`set-home` to the target, `teleport Home`, restore the old home) can overwrite a player's real home, for example with `0,0,0`. The dance depends on the restore really restoring. When a mod overrides one of these verbs, the `set-home` that wins its tie may write the real save's home field while the `reset-home` that runs only clears the mod's own store, so nothing restores the original. On a stock server the dance is the only coordinate route, and it is correct if you read the old home first (`get-home`) and write it back.

**Rule.** Where a `teleport(PlayerList, string)` overload that parses `x,y,z` exists, send `player teleport "<name>" x.xxx,y.yyy,z.zzz` directly, always with three decimals. Not yet proven: the other `teleport` overload takes a `SpawnAreaIdentifier` enum, and .NET `Enum.Parse` accepts a comma list of integers, so a bare `100,50,200` may bind to the enum overload instead. The decimals avoid that question; a live send of an integer-only triple, checking which overload answered, would settle it.

**Check.** `get-home` (or the save's home field) before and after a coordinate teleport must be identical.

## Remote callers, threads and selection

### `select` then a verb throws a null reference over REST

**Cause.** It works interactively. Each HTTP request gets a fresh command-service context, so the console's own `Selection` state does not survive between two separate requests. The WebSocket console on port 1760 (`WebSocketCommandHandler`) is different: it keeps one `CommandContext` per connection, so `select` then act works within one WebSocket session (verified live). See Reaching the console (see `integration/console-transports.md`).

**Rule.** Make every editor or automation verb one-shot by explicit entity id. Never depend on console-side selection from a remote REST caller; over WebSocket, keep both steps on one connection.

**Check.** Drive the verb twice over REST and confirm both calls succeed.

### Dock writes from a user command misbehave with no exception

**Cause.** `UserInfoAccess` commands are async and resume on whatever thread the awaited task completed on. Unity dock graphs misbehave silently off the main thread.

**Rule.** Post the real work to a main-thread dispatcher drained from `OnUpdate` and complete a `TaskCompletionSource`. Never touch docks on the continuation thread.

**Check.** Log `Thread.CurrentThread.ManagedThreadId` in the continuation and compare it with the Unity main thread id captured at init.

## Guarding your own command surface

These apply when you put an operation table in front of the console for a bot or a web panel. See Web admin panels (see `integration/admin-panels.md`) and Two-step writes and admin surfaces (see `traps/admin-surfaces.md`).

### An op greyed out as "requires online" runs unchecked from a hand-made request

**Cause.** The online gate was enforced only on the console-dispatch branch of the request handler. An in-process op returns before reaching it, so the flag advertises a check that never runs.

**Rule.** A flag must not mean two different things on two branches. Refuse the declaration at boot (an in-process op may not declare `requiresOnline`) rather than let it advertise a guarantee the server does not keep.

**Check.** Bypass the UI and POST the op directly for an offline player.

### A boot assertion throws, yet a second start path serves the refused table

**Cause.** The build routine set its `_built` flag before running `Verify()`, so every later `Build()` call short-circuited as a silent no-op and returned normally.

**Rule.** Run `Verify()` first and set the built flag only after it returns without throwing. Gate the alternate start path on a separate `_configured` flag set only on a clean pass. An assertion that a second entry point can bypass is not an assertion.

**Check.** Deliberately break one row of the table, then call the alternate start path and confirm it refuses to come up.

## Running the console offline

### A desktop test exe crashes on the first read of `CommandService.CommandCollection`

**Cause.** A test exe that references `Root.Township.dll` crashes on its first `CommandService.Handle` or `CommandService.CommandCollection`, before any command runs. The lazy getter builds the collection with `Collect(typeof(CommandCollection).Assembly)`, which calls `GetTypes()` over all of `Root.Township`. Outside the game that dies: the game's Newtonsoft fails the desktop CLR's strong-name check and `mcs` has a bad image format. The getter only collects while the private static `collection` is null.

**Rule.** Set `CommandService.collection` to `new CommandCollection()` by reflection before anything reads the getter, then register only what the test needs (`ProcessModule(BaseCommands)` gives `help`). Code that touches the game's Newtonsoft still cannot run offline. The full recipe is in Offline check suites (see `testing/offline-suites.md`).

**Check.** `CommandService.Handle("help", new CommandContext(null)).Result` answers with "Base Modules". Verified offline, through the real `Handle`.


---

# Items, entities and the world

File: `traps/items-entities-world.md`

Traps in finding, naming and changing things in the world.

Everything a server mod touches in the world is a `NetworkEntity`: items, containers, stations, fixtures, the players themselves. Finding one again after a restart, naming an item, moving it between docks, spawning it and making the change reach disk are each full of calls that report success and do something else. The concepts are taught in Entities, prefabs and hashes (see `server/entities-and-prefabs.md`), Items, containers and inventory (see `server/items-and-containers.md`), Spawning and save strings (see `server/spawning.md`) and The chunk grid (see `server/chunks.md`). This page is the list of what bites.

Where the record says how a trap was proven (seen live, read from a decompile only, or built and not run), the entry says so. An entry with no such note comes from building and debugging mods against the game, without a recorded live test of its own.

## Finding and naming things

### A bound fixture says "entity not resolved" after a restart

**Symptom.** A persisted fixture (a designated crafting box, a shop container, any world object a mod binds to) reads `entity NNNNN not resolved` after a restart, and a lookup by the old id answers "no entity".

**Cause.** Entity ids churn across restarts and chunk reloads. Verified live: one bound fixture's id went from `15062` to `34823` across a restart, and a container bound as `58236` came back unresolvable.

**Rule.** Record the **prefab hash plus world position**, and resolve by the nearest entity with that hash within a radius (2 m works), migrating the stored id when it moves. Accept an entity id in a `bind` command as a hint only, and refuse to bind an entity that has no prefab.

**Check.** Bind, restart the server, run the status command. The binding must still resolve and log the old to new id migration.

### An entity that existed a moment ago now tests `== null`

**Symptom.** A re-resolve loop that tests `entity == null` fires for entities that clearly existed a moment ago.

**Cause.** Unity fake null: a **destroyed** `NetworkEntity` compares `== null` even though the reference is live. An unloaded chunk therefore looks exactly like "never resolved".

**Rule.** Treat `== null` as "gone or unloaded", not "never existed". Re-resolve on a timer (15 s works) and unbind stale event handlers before rebinding, rather than treating one null read as permanent failure.

**Check.** Unload the chunk containing a bound entity and watch the null test trip while the object is plainly still in the world's save.

### An item table refuses an item the config visibly names

**Symptom.** An item table refuses a real, common in-game item, for example a refusal that says it does not want "Woodcut Wedge", while the config names that item.

**Cause.** The same item has **three** spellings: a friendly catalogue name (`Wood`), an asset catalogue name (`WoodcutWedge`), both under the same prefab hash `47118`, and a live runtime `Item.name` (`Woodcut Wedge`) that matches neither exactly. Item names are asset side, so a decompile is structurally blind to them and hand guessing is the only tempting option. Hand-written names go wrong often: `Log`, `Plank` and `Ruby` look plausible and are words this game has never used.

**Rule.** Never key a table on a guessed item name. Derive rows from the shipped item catalogue, never by hand. Normalise every key (lower case, drop every non-alphanumeric character) so all spellings collapse to one entry, then **peel state qualifiers** off both ends in a bounded loop, longest suffix first (`fullripe`, `halfcooked`, `burnt`, `cooked`, `half`, `piece`, and so on), so the roughly 150 plant prefabs collapse onto one row each. The full method is in Item naming (see `server/item-names.md`).

**Check.** The live refusal message prints the string exactly as the game spells it: that is the source of truth. Log the normalised key that was actually looked up. A corrected default can still fail to reach a live server that already has a config file; see the config merge trap (see `traps/config-and-migration.md`).

## Players and chunks

### Every player reports `Global Chunk`

**Symptom.** `/position` or an admin roster reports `Global Chunk` for every player, while chunk-move logs elsewhere show the correct chunk names.

**Cause.** There are **two entities per player**. The `Player` object is pinned to `Scene.GlobalChunk` at spawn and never moved; the `PlayerController` body carries the real `LocationChunk`. `PositionChunk` does not help: with no chunker parent it collapses back to `Chunk`.

**Rule.** Never read `p.Chunk` or `p.PositionChunk` for a player. Read `p.ChunkManager.Chunk`, falling back to `p.PlayerController.Entity.Chunk`.

**Check.** Compare `p.Chunk` against `p.ChunkManager.Chunk` while the player stands in a cave layer. The wrong read gives no error, so nothing flags it until someone compares.

### Per-player state leaks between players around disconnects

**Symptom.** Per-player state leaks or gets mixed between players, specifically around disconnects.

**Cause.** `UnityEngine.Object.Equals` treats any two **destroyed** objects as equal, and `OnPlayerRemoved` fires from `Player.OnDestroy`, precisely when the objects are being torn down. A `Dictionary<Player, T>` can collapse two entries into one.

**Rule.** Key per-player dictionaries on `player.Identifier` (a `uint`), which is set in `base.Initialize` before `OnPlayerAdded` fires. Never key on the `Player` object.

**Check.** Have two players disconnect together and watch the dictionary count.

### A disconnect announces "entered chunk X" for the chunk the player was already in

**Symptom.** A player disconnecting triggers a spurious "entered chunk X" announcement for the chunk they were already standing in.

**Cause.** `PlayerChunkManager.HandleLeave()` nulls `Chunk` and then re-raises `ChunkChanged` with the **old** chunk, and it runs before `OnPlayerRemoved`.

**Rule.** Keep a last-value dedup on `ChunkChanged`, re-armed on any non-matching chunk. This is load-bearing for silent disconnects, not an optimisation: do not remove it as redundant.

**Check.** Disconnect while standing in a watched chunk and look for the duplicate event.

### A `ConsoleEvents` handler crashes when it touches Unity

**Symptom.** A handler subscribed to a `ConsoleEvents.*` event crashes or misbehaves the moment it touches anything Unity-shaped.

**Cause.** `ConsoleEvent.Invoke` queues onto a static `BlockingCollection` drained by a background `Task`. Every `ConsoleEvents` handler therefore runs on a worker thread, off the Unity main thread.

**Rule.** Never call Unity-touching APIs (including `PlayerCommunicationManager.SendMessageToPlayer`) from a `ConsoleEvents` handler. Marshal to the main thread, or use `Player.OnPlayerAdded` followed by `PlayerChunkManager.ChunkChanged`, which already run on the main thread.

**Check.** Log `Thread.CurrentThread.ManagedThreadId` inside the handler and compare it with the main thread id.

### A "player is in the caves" trigger fires at mine entrances

**Symptom.** A cave trigger fires at mine entrances that are not cave layers, and a layer display shows a prefab name where a number was expected.

**Cause.** `CaveLayerChunk` hardcodes `ChunkRegion.caves`, but Mine Entrance chunks are plain `LocationChunk`s whose serialised region is also `caves`. Separately, `StaticCaveChunk.GetIdentifier` returns `Chunk.ChunkIdentifier` unchanged, so a hand-authored special layer keeps its prefab name while `CaveLayerStreamer` returns `"Cave Layer {n}"`.

**Rule.** `ChunkRegion == caves` is not a cave-layer test. Resolve an `Alta.Chunks.ICaveLayer` (try `GetComponent`, then `GetComponentInParent`, then `GetComponentInChildren`) and read `LayerIdentifier` (0-based). Never test the region enum and never string-parse a chunk name.

**Check.** Run a runtime probe at a mine entrance: the chunk reports region `caves` and resolves no `ICaveLayer` by any of the three routes. Only an in-game probe found this; no amount of decompiling would have shown it (see Runtime probes (see `setup/runtime-probes.md`)).

## Docks and containers

### Indexing a container's slots targets the wrong dock

**Symptom.** Indexing a container's sub-slots drops items on the floor or targets the wrong dock entirely.

**Cause.** `DockArray.TotalDocks` lists more than the container's own slots: after them come the docks of parts attached to it, such as a side pouch on a bag, and such a dock may not accept the item.

**Rule.** Use `DockArray.Docks` when indexing a specific slot. Use `TotalDocks` only when you also want the docks of attached parts (for example every slot of a bag with its side pouches). Neither view reaches inside a container docked in a slot.

**Check.** On a bag with a side pouch attached, take an entry of `TotalDocks` past the bag's own `Count` and watch the target dock be the pouch's.

### A container capture records more rows than there are items

**Symptom.** A container capture records about 25 rows for 16 real items.

**Cause.** A recursive `GetComponentsInChildren<PickupDock>(true)` sweep visits every dock at every depth, while the per-pickup recorder also walks a docked container's `SubDocks`. A bag inside a lockbox is therefore recorded once as nested rows and again as top-level rows.

**Rule.** Claim each dock once. Thread a `HashSet<PickupDock> seen` through the recorder and claim each dock the first time it records. Flat arrays (`BeltDocks`, `BackDocks`) cannot double-visit and can pass `null`; their output stays byte-identical.

**Check.** Put a bag with known contents inside a lockbox, close it, and compare the captured row count against reality. The double count is verified live.

### Clearing "bag" destroys the whole backpack

**Symptom.** Clearing `bag` with no sub-slot destroys a player's entire backpack and everything in it.

**Cause.** `BackDocks` holds **one** dock: the peg the backpack hangs on. `bag` with no sub-slot resolves to that peg, not to a slot inside the bag. Capacity is a property of the **item**: an observed worn Hoarder Bag presented 26 contiguous sub-slots, `bag:0.0` to `bag:0.25`.

**Rule.** `bag` must name a sub-slot; `back` is the peg and takes no sub-slot. Enforce it at the lowest level so no caller can forget. Drive all container layout off runtime enumeration: every plausible hardcoded capacity (4, 8, 16, 20) was wrong.

**Check.** Enumerate `BackDocks` on a player wearing a large bag: one dock, with its capacity entirely in sub-docks.

### A dry-run preview names a dock the item never lands in

**Symptom.** A dry-run preview says the item will land in dock X and it lands somewhere else.

**Cause.** `PickupDock.CheckAllowed(Interactor, Pickup, int, out PickupDock finalDock)` can **reassign** the destination.

**Rule.** Render the preview from the `out finalDock`, not the requested dock, and flag `redirected: true` so the preview never lies.

**Check.** Call `CheckAllowed` against a dock that redirects (a stackable into an occupied container) and compare.

### A forced dock succeeds where it should have been filtered out

**Symptom.** A dock succeeds into a slot that should have refused the item.

**Cause.** `DockInto(interactor, dock, quantity, isInstantMovementForced)` runs `dock.CheckAllowed(...)` only when `quantity > 0`. `quantity == 0` **skips the check entirely**; several first-party call sites use that to force a re-attach.

**Rule.** Always pass a real quantity (greater than 0) to `DockInto` so the game's own filter applies. Never force. `interactor` may be null: that is the normal server path, used by about 40 game call sites.

**Check.** Compare `DockInto(..., 0, ...)` with `DockInto(..., n, ...)` against a dock that should refuse.

### Moving an item onto its own dock reports success

**Symptom.** A no-op move (an item onto the dock it is already in) reports success.

**Cause.** `PickupDocker.DockInto` returns `AllowedResult.Ok` immediately when the destination **is** the pickup's current dock.

**Rule.** Refuse "onto itself", "a container into its own sub-slot" and `quantity < 1` explicitly, on top of the game's own filter.

**Check.** Move an item to its own slot and read the return value.

### A rollback limb added "for safety" opens a duplication window

**Symptom.** Someone adds a rollback step to a move for safety and introduces a duplication window.

**Cause.** `PickupDocker.DockInto` tests the destination **first** and returns with the source still docked if it refuses. There is never a moment where the item belongs to neither dock, so a rollback has nothing correct to do.

**Rule.** One `DockInto` call, no rollback. Do not "restore" one.

**Check.** Attempt a move into a dock that refuses and confirm the item is still in its original slot.

### A watched container eats its contents every time the chunk reloads

**Symptom.** A container-driven conversion or crafting box eats a chest full of items every time the chunk reloads.

**Cause.** The dock event fires on load restore and on server-side moves too, not only when a player places something. Those paths carry no `Interactor`.

**Rule.** No `Interactor`, no conversion. That single check is both "who do I credit" and the reload guard. Claim each dock exactly once at bind time (see the `HashSet` trap above).

**Check.** Fill the container, unload and reload the chunk, and confirm nothing converts.

### Destroying items inside a dock callback leaves partial state

**Symptom.** Re-entrancy or partial state when destroying items from within a dock callback, or a misdropped item eaten the instant it touches the dock.

**Cause.** Mutating the dock from inside its own callback, and converting with no grace window.

**Rule.** Queue container work and act on the module tick. Give it a grace window, one pending entry per dock (newest wins), and at expiry **re-read the dock** to confirm it still holds the item that started the clock. Otherwise a swap inside the window bills the wrong person for the wrong item.

**Check.** Dock an item and pull it straight back out inside the window; nothing should be consumed.

## Spawning and destroying

### A failed give leaves a duplicate item on the ground

**Symptom.** A failed "give" leaves a duplicated item lying loose in the world.

**Cause.** The item was spawned before the dock refused it. A spawned but undocked entity is a real duplicate, and this is the one way an inventory give feature quietly inflates an economy.

**Rule.** Destroy the orphan on every failure path: `e.Spawner.Destroy(e)`, falling back to `e.SceneDestroy()`.

**Check.** Force a dock refusal after a successful spawn and look for the loose entity.

### A spawned and docked item flashes on the ground first

**Symptom.** An item spawned and then docked briefly appears on the ground.

**Cause.** Chunking it into the world first leaves a loose item for the frames before it docks. `DockInto` sets `ChunkingParent = dock.Entity`, so the dock supplies chunking anyway.

**Rule.** Spawn unchunked, then dock: `SpawnHelper.SpawnUnchunked(prefab, SpawnData.Default)` and **then** `DockInto`. `CheckAllowed(Item)` takes an `Item` (reachable as `prefab.Entity.CommonPickup.Item`), so a give dry run can test the item type without spawning anything. It skips the stack limit, the crafted item rules, the size limits and the dock filters, so `Ok` from it is not final.

**Check.** Compare the two orders while watching the world.

### A spawned entity is gone after a save and reload

**Symptom.** A newly spawned entity does not survive a save and reload.

**Cause.** `SpawnHelper.Spawn` does not assign a chunk when you pass null.

**Rule.** Follow the spawn with `entity.Chunk = LocationChunkHelper.GetBestContaining(pos)`. Two neighbours: call `PrefabManager.PrepareSpawnSetups()` once before the first `AllPrefabs` walk, and never call `SpawnCommandModule.Spawn` from a background module, because it throws a null reference on `CommandService.CurrentContext`.

**Check.** Spawn without the chunk assignment, save, reload.

### A client mod spawns an item and nothing appears

**Symptom.** A client mod spawns an item and nothing appears, or it throws a null reference, or the log says `Cant spawn as client`.

**Cause.** Real spawning is server only. Every spawn console command is `[ServerOnly]` and routes through networked `SpawnHelper.Spawn`. `ClientSpawnManager.SpawnInternal` refuses outright. `SpawnUnchunked` on a client does not give a local ghost either: it is refused and throws a null reference like every other client spawn (decompile only, not confirmed live).

**Rule.** Anything authoritative (spawning, other players' stats, inventories, saves) belongs in a server-side mod. Before building any client feature, name the process where the value's gameplay **consumer** runs. For client-local visuals, `Object.Instantiate` a loaded GameObject and strip its networking and gameplay components while it is inactive; that route is verified live (see Spawning and save strings (see `server/spawning.md`)). The split is covered in Pick the right surface (see `start/pick-your-surface.md`).

**Check.** Read `SpawnCommandModule`'s attributes and the refusal string in `ClientSpawnManager.SpawnInternal`.

### A ground sweep destroys parts mounted on a dropped tool, or skips every chest

**Symptom.** Two opposite failures from the same check. Too loose: a ground sweep destroys the mounted guard and pouches off a player's dropped stick. Too strict: every lidded container (chest, crate) is wrongly excluded from a blueprint capture or refused by a move veto.

**Cause.** Runtime attachment of one item onto another is a Unity `Joint` added to the mounted part with `connectedBody` set to the base. It is not a dock and not `Entity.Parent`, so no other "is it loose" clause catches it. But a container's own **lid hinge** is also a `Joint`, one whose `connectedBody` lives under the same `NetworkEntity` root.

**Rule.** A Joint means attached, but only when it crosses entity roots. `IsMounted(e)` is true when a `Joint` in the entity hierarchy has a `connectedBody` that resolves to a **different** `NetworkEntity` root (or to none). Internal articulation under the same root is not a mount. Fail closed on ambiguous cases: if you cannot tell, do not delete.

**Check.** Slide a guard onto a stick, drop the stick, and run the sweep predicate; then run the same predicate on a chest with a hinged lid. One must be excluded and the other must not. The loose predicate is verified live destroying player items.

### A cleanup command reports zero on a quiet server

**Symptom.** A cleanup or scan command reports zero on a quiet server and the operator concludes it is broken.

**Cause.** Entities only exist near loaded chunks, which means near players. An empty server has almost nothing loaded. An empty sweep far from players is correct.

**Rule.** "Clean the server" really means "clean what is loaded around someone". Say so in the command's own output so the operator does not file a bug.

**Check.** Run the same sweep with and without a player present.

### A destroy breaks id lookups, an open ATM or map markers

**Symptom.** After a destroy, ids stop resolving, a player's coin balance is wrong, or players lose a map marker.

**Cause.** Destroying a scene `NetworkEntity` (chunks, managers, SpawnAreas, the SpawnPoint) empties its id link and leaves the object, so the link table is corrupt. The scene entity test is: `Prefab` is null, the entity is embedded, it is a Chunk, or it is an `InstanceMap` spawn spot. Three other destroys have side effects. Destroying an ATM while a player has it open can duplicate coins. Destroying an entity that carries a Landmark (Discovery Landmark `37940`, Map Board) removes that marker from online players' saves. A saved encounter prefab with its own SpawnArea (Disk Encounter `65062`) spawns pots and boxes that are not its transform children, so destroying it leaves them live in no chunk. All of this is from a decompile.

**Rule.** Never destroy a scene entity. Skip an ATM that a player has open, warn on Landmarks, and capture and destroy an encounter's spawned children explicitly.

**Check.** After a test destroy on a throwaway server, re-query neighbouring ids and restart.

### A carrier pouch is destroyed with valuables nobody priced

**Symptom.** A hand-held pouch is destroyed along with valuables the system never valued.

**Cause.** `Entity.SceneDestroy()` on a pickup takes its docked children with it.

**Rule.** Never destroy a carrier you did not price. Work all or nothing per hand: price a carrier as its **contents** via `Pickup.SubDocks.TotalDocks`, and refuse the whole hand if any content is unpriceable. Refuse a priceable but non-empty item too.

**Check.** Put a sword inside a pouch of stone and run the exchange; it must refuse rather than eat the sword.

## Item data and save strings

### A crafted tool reads pristine but is broken, and nothing can repair it

**Symptom.** A durability read shows a pristine tool that is actually broken, and there appears to be no way to repair anything.

**Cause.** Every part of a crafted tool has its own `DurabilityModule` and pool. A hit wears both the striking part and the root part, but a part with a smaller pool (an edge blade has 60, most handles 130) or a longer history is worn further, so the root can read healthy while the blade is about to break. `DurabilityModule.Integrity` is a 0 to 1 float and the only persisted field. `AffectDurability(float)` returns early on `damage <= 0`: it can only damage, and there is no public repair.

**Rule.** Use `GetComponentsInChildren<DurabilityModule>()` and report the **worst** integrity. To repair, set `integrity` by reflection, then call the private `ReevaluateRemainingDurabilityFromIntegrity()` and `OnDurabilityChanged(hasEffects: false)`. This is not a sequence the game runs: its `IEntityReplaceHandler.ReplacedWith` only copies `integrity` and calls `OnDurabilityChanged`, and the reevaluate method has no caller in the game and also applies the material's otherwise unused `durabilityMultiplier`. `integrity <= 0` breaks the item on the next `CheckBreak()`. See Repair and durability (see `systems/repair-and-durability.md`).

**Check.** Inspect a worn crafted axe and compare root integrity against the per-part breakdown.

### Enchantments are gone after mailing an item

**Symptom.** An item's enchantments are gone after being mailed to another player, even though the save format plainly includes an enchantment list.

**Cause.** `Enchantable`'s `ISavable.Load` implementation is **empty**. Enchantment data is written on save and never re-applied on load, and mail is a save then load round trip on the server.

**Rule.** Never route enchanted gear through any save and load round trip (mail, string-based duplication) if the enchantment must survive. Deliver enchanted items by direct spawn plus `Enchantable.Add(enchantment)`.

**Check.** Enchant an item, save and reload it or mail it to a second account, and check.

### Old saved spawn strings return null and spawn nothing

**Symptom.** Old saved spawn-string files fail to rebuild, returning null with only a server log line: an opaque "did not spawn" with no client-side exception.

**Cause.** Spawn strings are `<hash>,<size>,<uints...>|<componentVersionTable>`. `SerializedSavedDynamicObject.GetFromString` splits on `|`; when the tail is missing it falls back to `SavingSystem.LatestChunkVersioning`, decoding old bytes with today's component layouts. `SpawnFromString` catches the resulting exception and returns null. One popular older community tool deliberately discarded the table on save, so every file it produced is exposed.

**Rule.** Preserve the `|` version table on every spawn string; never strip it. When old files fail, suspect version rot before blaming the target or the server, and surface the server's actual reply in your error message so a bad target and version rot stop looking identical. Recovery for already-stripped files is a transcoder that synthesises a correct table; fresh captures are immune. The format is covered in Save strings (see `systems/save-strings.md`).

**Check.** Check whether the failing string contains a `|` segment at all.

### A custom potion renders solid white

**Symptom.** A custom potion authored with 0 to 255 RGB spawns without error and renders solid white.

**Cause.** Liquid colour channels (r, g, b, a) are Unity 0 to 1 floats. Out-of-range values do not error; they clamp to 1.0 on the client, discarding the hue.

**Rule.** Author in 0 to 1. When scaling from a 0 to 255 source, divide the whole RGB triplet together: rescaling a single out-of-range channel corrupts the ratio. See Liquids, drinks and buff visuals (see `systems/liquids-and-effects.md`).

**Check.** Decode the resulting string and confirm every channel is at most 1.0 before spawning.

### A pouch built as N child prefabs does not spawn right

**Symptom.** Building a pouch of N items as N child prefabs produces a string that fails to spawn correctly, or does not match a real captured pouch's structure.

**Cause.** A filled container is **one** child prefab (the visual representative) plus a `PickupDock`-family component carrying `{dockedTypeHash, quantity, childIndex}`. `quantity` is an int field, not repetition. `dockedTypeHash` is the docked item's `Item` registry hash, **not** its prefab hash, and the prefab catalogues by other authors do not carry it.

**Rule.** A filled pouch is one child plus a quantity field. `dockedTypeHash` is the docked item's `Item` hash for every item, stackable or not (the dock saves its `dockedType`, an `Item`), so read it from the item list (see `reference/item-list.md`), which comes from a run-time dump of the Item registry. Only Flint has been checked against a real pouch, so capture and decode one real pouch when it matters.

**Check.** Decode a captured string of a real pouch and compare structures.

## Exchanges, teleports and conversions

### An inventory listing shows "no data" and "owns nothing" the same way

**Symptom.** An inventory listing renders "no data" and "owns nothing" identically, and someone gets wrongly accused of theft.

**Cause.** An **absent** section key means "never captured"; an **empty array** means "captured, and they had nothing". Rendered the same, they are indistinguishable to an operator. Some sections are never live: a lockbox only exists while its owner has it open, so it is captured on close.

**Rule.** Absent and empty are different answers. Keep them distinct end to end: server, transport and renderer. Stamp each section with its own `<section>AsOf`; a single file-level age misdates whichever section was not just written.

**Check.** Produce both states deliberately and check the rendered output differs. Capture only one section and confirm the other's key is absent, not empty, and carries no stamp.

### A stray item rides along into a craft or a sale

**Symptom.** Latent rather than observed: a stray item rides along into a craft or a sale undetected.

**Cause.** A `>=` subset check on docked contents lets extra item types pass.

**Rule.** Match container contents on an exact type set, not a subset. Require the distinct type count to **equal** the recipe's or price's distinct type count before matching anything else, as an early return at the top of the matcher.

**Check.** Add one unrelated item to a matching container and confirm the match fails.

### An armed two-step exchange can be committed with empty hands

**Symptom.** An armed two-step exchange can be committed with empty hands, crediting from a stale preview.

**Cause.** The commit trusted the preview instead of re-reading state.

**Rule.** Re-read the world at commit time, not just at preview. An empty or valueless read must refuse **and** disarm the window. Consume first, credit second, so the worst failure is "nothing happened" rather than "paid twice" or "paid for air". More on this shape in Two-step writes and admin surfaces (see `traps/admin-surfaces.md`).

**Check.** Preview with items in hand, drop them, then commit: nothing may be credited.

### A teleport leaves the player with no hands

**Symptom.** A teleport lands the player somewhere they can look around but have **no hands**.

**Cause.** The destination was the world origin `0,0,0`, which is under the world. No chunk streams in, so the VR rig has nothing to attach to. The teleport call itself (`ForceTeleportTo` into `PlayerEffectController.Teleport`) was **not** at fault.

**Rule.** Guard teleport destinations before you charge for them. Validate before the debit: reject NaN and infinity, bound `|coord|` at 100000, treat the world origin as "unset", and refuse when `LocationChunkHelper.GetBestContaining(dest) == null`. Do not "fix" this by swapping teleport seams.

**Check.** Teleport to `0,0,0` on a test account; then add the guard and confirm the refusal fires before any charge.

## Saves, scenes and world geometry

### A destroyed entity is back after a restart

**Symptom.** A destroyed entity is back after a restart, or a log line says "saved" and the object still exists.

**Cause.** World changes persist only when the chunk saves; unloading a chunk does not write it. `docker stop` (and some restart wrappers) do not save. `SaveWorld(true)` (the `save now` command) is synchronous, but `Chunk.Save` swallows errors and silently skips a chunk that is still loading, and a faulted instant save stops autosave until a later `save now` succeeds. Timers save as absolute times, so a lit fire in a captured layout is already burnt out when it loads. Stop without save was seen live; the save internals are from a decompile.

**Rule.** A removal reaches disk only on save, and a save can fail without saying so. Run `save now` before every stop or restart. Prove persistence only with a restart. Before restoring a removed object, check it is really gone (no prefab of the same hash within 1 m of the old spot) instead of trusting a "saved" line. See Persistence, dry runs and undo (see `server/persistence-and-safety.md`).

**Check.** Restart and re-query the spot.

### A restored object vanishes or turns up in another chunk's save

**Symptom.** A restored object vanishes, or turns up later inside another chunk's save.

**Cause.** `SpawnFromString` ignores SaveMode and assigns no chunk. Assigning `Chunk` to a chunk that is not loaded either swallows the object into that chunk's save or destroys it. `Chunk.IsLoaded` flips before `IsFullyLoaded`. `Chunk.IsForceLoaded` is one shared bool with no refcount, and `ChunkPhysicsResolver` flips it while the server is empty. This is from a decompile.

**Rule.** Restore only into a fully loaded chunk. Force-load the target chunk, wait on `IsFullyLoaded`, then spawn and assign. Re-assert the force-load flag for the duration of the work.

**Check.** Restore, `save now`, restart, re-query.

### Items fall through a console-spawned forge

**Symptom.** Items fall through a console-spawned forge's coal or smelter. In another scene stations come up half built (smelter doors without the body, a cooking lever without the tripod). A pasted lectern is invisible and its book falls through.

**Cause.** Station bodies are `AdditionalStaticContent` (54 prefabs: Smelter, Forge, Anvil, Cooking Stand, Mould Presses, Recycler, Wooden Barrel, lamps). The body is built only in its own Sync, gated on `IsOnClientOrLocalTest`, when the connect sync carries `needsToInstantiate = true` or when `InstantiateContent(transform, hideFlags)` is called. Designer-placed stations carry 0 and get collision from the streamed building colliders, so they are fine. Runtime spawns carry 1 and keep it through a save, so clients build a body but a headless server never does, and item physics is server authoritative (clients snap to the server within about 2 s). An upgraded old save string can carry rawData `"0"`: no body on either end.

**Rule.** Runtime-spawned stations have no body on a headless server, so build the body server side: postfix `NetworkEntity.InitializeAsServer` and prefix `AdditionalStaticContent.OnConnected`. Never also call `InstantiateContent` on the client (that doubles the body). Set a pasted string's ASC rawData to `"1"`. Any custom scene or instance that spawns stations needs one of the two calls.

**Check.** Server-side bodies building is verified live (Forge, Smelter, Bookshelf); that items then rest on them is built, not run. The test is an ingot dropped on a console-spawned Forge (`11872`) against the Town forge, 3 s each, then `save now`, restart, repeat.

### Running another scene rewrites the overworld's chunk files

**Symptom.** After a server ran another scene, the overworld's chunk files are rewritten or new ones appear beside them.

**Cause.** A forced scene saves into the overworld's save folder. Seen live: a walk of the Quest overworld scene rewrote 86 `Servers\-1\Save\Chunks\Chunk x-y.bytes` files under the overworld's own names; a Gymnasium walk added 20 `gym x-y.bytes` files plus Global and Void chunks; a Tutorial-based world overwrote the overworld's Global Chunk.

**Rule.** Give every non-overworld scene its own save folder, and back up `Save` before any scene walk. See Worlds and scenes (see `systems/worlds-and-scenes.md`).

**Check.** Compare chunk file timestamps before and after.

### Items fall through a hidden building, or bounce off invisible walls

**Symptom.** Server-only hide: items fall through a building that is still drawn. Client-only hide: items bounce off invisible walls.

**Cause.** Clients load a building's render prefab; a headless server loads a collider-only twin through `ColliderOnlyPointer`. Item physics follows the server.

**Rule.** Hide a building on both ends. Ship both halves together, and gate the server half on modded clients (see Designing a two-sided mod (see `server/two-sided-mods.md`)).

**Check.** Drop an item where the wall was, in VR, with both halves on.

## Trust

### Players with no dev rights pull out the Gymnasium Teleport Tablet

**Symptom.** Players with no dev rights pull out the big Gymnasium Teleport Tablet, a developer tool that teleports on touch.

**Cause.** The tablet is a developer item, and a stock server does not check a player's rights before the player gets one. Players having it is verified live.

**Rule.** Make developer items staff-only with a server-side check: refuse the tablet to any player the server's own role list does not grant. Recognise the item by its component type, never by asset name. Related: Quick access bubbles (see `client/quick-access-bubbles.md`) and Server trust (see `hosting/server-trust.md`).

**Check.** From an account with no rights, confirm the tablet no longer appears and the server logs the refusal. A server-side check of this kind is verified live.

### The stock server accepts grabs it should question

**Symptom.** Items leave other players' hands or bodies in ways the server never questioned.

**Cause.** The stock server trusts client grabs and checks very little about them (research only, from a decompile).

**Rule.** A server that cares about item ownership must add its own server-side check on grabs and docks; see Server trust (see `hosting/server-trust.md`).

**Check.** With two players, have one reach for an item the other holds or wears, and confirm the server-side check refuses it.


---

# Stats, health and buffs

File: `traps/stats-health-buffs.md`

Traps in the stat model and timed effects.

Every number on a player body (health, its ceiling, speed, hunger, carry weight, damage protection) is a `Stat` owned by the body's `StatManager`, and timed buffs are modifiers layered on top of those stats. The model has several terms per stat, a server-only drain loop and client-only visuals, so writes that look correct often change nothing a player can feel. The concepts are taught in Stats, health and buffs (see `server/stats-health-buffs.md`); this page lists what goes wrong.

## Ceilings and the stat value

### A timed modifier on maxhealth changes the number but not the heart ceiling

**Cause.** `MaxStatDefinition`'s end-of-frame update copies the max-stat's **Base** (not its `Value`) into the controlled stat's `Maximum`, via `stat.Bind`. A `TimedStatModifier` rides `Extra` / `BuffMultiplier`, which only affect `Value`. So a timed modifier applied to `maxhealth` moves the number you can read and never moves the real health ceiling by one heart.

**Rule.** Any operation that must move a **ceiling** needs a direct `stat.Base += amount` write plus your own revert on expiry, re-cast, player leave, feature disable and shutdown. Your module is the expiry timer: a Base write has none of its own.

**Check.** Apply a timed modifier to `maxhealth`, then try to heal past the old cap. The Value moves, the cap does not. Then do the Base write and watch the cap move. The cause is from the decompile.

### Raising HealthObject.MaxHealth gives a free heal and does not undo cleanly

**Cause.** Raising `HealthObject.MaxHealth` on a player at full HP silently heals them to the new max, a heal cheaper than the real heal path. The setter does `if (Base == Maximum) Base = Maximum` after raising. Lowering it back does not lower Base.

**Rule.** Never use this setter for a temporary ceiling change. Write the max-stat's `Base` directly and revert it yourself.

**Check.** Set MaxHealth upward on a full-HP player and read Health before and after.

### Pinning Base to zero does not make the value zero

**Cause.** `Stat.Value` is not `Stat.Base`. `Value` is composed as `Base + Extra (extraFlat + nonBuffExtra)` times `(buffMultiplier * nonBuffMultiplier)`. `Base` is one term, and its setter clamps to `[minimum, maximum]`. Whether `Value` also clamps `Base + Extra` to that range before the multipliers is not settled. Carry weight fails for a different reason: `PlayerWeightStat.Applied` writes the carried total into `playerweight`'s `Base` every time that total changes, so a `Base` you set there is overwritten at the next grab, drop or dock change.

**Rule.** To zero an effective value, patch the **consumer** or clear Extra and the multipliers. Do not pin Base.

**Check.** Read the Value composition, then set `Base = 0` on a stat that has a non-zero `Extra` and watch Value stay non-zero.

## Timed modifiers and their lifetime

### A buff removed early fires again later

**Cause.** `Remove()` only pulls a `TimedStatModifier` off the stat. It is `IsApplied`-guarded, so a double remove is idempotent, but it does not cancel its own timer. The timer keeps running and the buff double-fires later.

**Rule.** Always call both, in this order: `handle.Remove(); handle.Cancel();`.

**Check.** Remove a modifier early and watch for a later timer callback.

### A buff is still applied after a server restart

**Cause.** `StatManager` **saves** applied modifiers. A process going down mid-buff persists the boost into the save, and the player keeps a buff nobody paid for.

**Rule.** Pull every handle on expiry, re-cast, `OnAboutToLeave`, a sweep for vanished players, mode change, kill switch **and shutdown**. Residual risk after a hard crash: a `Base` write can leak into the save. Document the manual repair for operators: [TavernLib](https://github.com/ModdingTavern/TavernLib)'s `player set-stat` (the stock game has no such verb; see Console traps (see `traps/console.md`)).

**Check.** Apply a long buff, stop the server mid-duration, restart, and dump the stat table.

## Finding the right stat

### Writing damageprotection by name succeeds and changes nothing

**Cause.** **Two** `StatDefinition`s share the name `damageprotection` on a live player body, and both read `1 [1] 0.1..10`. `GetStat("damageprotection")` returns whichever the dictionary yields first, so the write appears to succeed and either nothing changes or the wrong thing does.

**Rule.** Do not trust the name lookup for this stat. Bind by walking `StatManager.Stats` and choosing a definition deliberately, or make the stat name **configurable at runtime** so it can be retargeted live without a rebuild.

**Check.** Dump `StatManager.Stats` for a live player and count the entries named `damageprotection`. It appears twice.

### A stat name missing from the decompile turns out to be real

**Cause.** Stat names live in `StatDefinition.statName`, an authored asset field, and the assembly does not contain them. `luminosity` appears nowhere in a 462,000-line decompile and is a real stat with range 0..15. A negative grep proves nothing, and an obviously right name can still refuse at runtime.

**Rule.** Treat an unresolvable stat name as a first-class runtime outcome: refuse, refund, and log every name that **does** exist. Ship a console verb that dumps the live table (`name: value [base] min..max`) and tune from that dump, never from a guess.

**Check.** Run the dump. A real live table looked like this. Only the **names and ranges** are stable; the values drift between sessions.

```
health 2 [2] 0..2          maxhealth 2 [2] 0..31       speed 1 [1] 0..15
damage 1 [1] 0..15         poison 0 [0] 0..31          hunger 1.3 0..2
recentdamage 0 0..1        damageprotection 1 [1] 0.1..10    luminosity 1 [1] 0..15
cripplehealth 1 0..1       xpboost 1 [1] 0.1..10       damageprotection (AGAIN) 0.1..10
nightmare 0 0..1           fullness 0 [0] 0..6         playerweight 38.5 0..99999
left/right-hand-stamina 0.4 0..0.4    aggro 1 [1] 1..10
maxHandStamina 0.4 0.2..0.4           Frost 0 [0] 0..1
```

### A damage or heal number one-shots everything or does nothing

**Cause.** The health unit is **bars**, not points on a 0 to 100 scale. `1.0` is one bar, which is **four hearts**. A default player is `health 2` (8 hearts), and `maxhealth` caps at 31.

**Rule.** Size every health-shaped number in bars. `0.25` is one heart. A meaningful PvE hit is 0.25 to 0.5. `player heal <player> 0.25` adds one heart; `player heal <player>` with no amount is a full heal.

**Check.** Dump a live player's stats: `health` reads `2 [2] 0..2`.

## Client against server

### A stat written on the client jitters, snaps back or does nothing

**Cause.** A client mod that writes a stat such as hunger sees it jitter or snap back within about half a second, or has no visible effect. The server owns most stats. `StatManager`'s drain registration, its `Tick` timeline and its `NetworkChanged` to `SyncStat` subscription are all guarded by `NetworkSceneManager.IsServer`. On a remote client `ForceServerUpdate()` is a network no-op, and the server's next `SyncStat` or `SyncFull` overwrites the local copy. Client writes to damage and damage protection do nothing either: `ReceiveDamage` runs server-only. That last part is research only (from the decompile).

**Rule.** A stat written on the client has an effect only where that stat's gameplay consumer runs on the client. Hunger drain, damage, damage protection and damage over time run on the server, so do those server-side: `Stat.Minimum` for a permanent floor, scale hits in `ImpactTool.OnHitAny`, protection via `NonBuffMultiplier *= f` or `PlayerHealth.HandleDamage` with `SetAsHandled`. For a client-only cosmetic effect, patch the consumer instead.

**Check.** Set the stat client-side and read it back from the server console or a second client; they will not agree. Or read `StatManager.Awake` and `StatManager.Initialize` for the `IsServer` guards.

## Buff visuals

### A set-stat buff never glows while a modify-stat buff does

**Cause.** `StatEffectApplication.ValueChanged` computes the buff portion as `stat.Value / NonBuffMultiplier - NonBuffExtra - Base`. A Base write yields zero and never crosses the 0.001 threshold.

**Rule.** To fire the native glow, apply a buff-channel `StatModifier` (`isBuff: true`) via `ApplyTimedModifier`. A Base write will never glow, by construction.

**Check.** Apply both and watch the shell and particles.

### Server-side changes to buff visuals have no effect

**Cause.** Buff visuals are client-only. `PlayerEffectManager.Start` destroys itself when `ApplicationManager.IsHeadless`, and `ShellAnimator` and `SpecialEffectsController` are all `!IsHeadless`-guarded. No visual code runs on a headless server.

**Rule.** Vanilla players always see the vanilla glow. Only a client mod can change it. Do not plan a server-side visual feature around this seam. See Liquids, drinks and buff visuals (see `systems/liquids-and-effects.md`).

**Check.** Read the `IsHeadless` guards.

## Movement

### A speed buff works while running and does nothing while walking

**Cause.** Walk speed is capped at 1. The walk path clamps `Min(1, speed)`; the run path uses the full value. This is from the decompile and verified live.

**Rule.** Test speed changes while running, not walking.

**Check.** Compare walk and run distance over 5 s with the buff on and off.


---

# Progression and registries

File: `traps/progression-and-registries.md`

Traps in injected game data, skills and progression.

The game keeps most of its authored data (recipes, enchantments, items, skill trees) in registries that fill lazily from assets, and mods extend it by injecting entries into those registries or building new ones at runtime. Injection is easy to make "succeed" and hard to make matter: an entry has to be enumerated by gameplay, known on every client it reaches, and stable in every save that names it. The techniques are taught in Registry injection (see `systems/registry-injection.md`) and Skills and progression (see `systems/skills-and-progression.md`); injecting a tree and retargeting a shrine is in Custom skill trees and shrines (see `systems/magic/skill-tree-and-shrine.md`).

## Registry injection

### An injected registry entry loads cleanly and has no effect in game

**Cause.** The shared injection seam (a lazy private static `Dictionary<uint,T> items` plus `Resources.LoadAll`) is common to roughly 50 `HashedGeneralValue<T>` registries and is **necessary but not sufficient**. An injected entry is only consulted if some gameplay consumer **enumerates** the registry at match, spawn or tick time. Loot sets, population definitions and growth definitions are instead reached through authored `SerializeField` arrays or by-hash save data, so an injected entry there is an orphan. It logs success and does nothing.

**Rule.** Before injecting anything, grep the decompile for `HashedGeneralValue<T>.All` (and the private items dictionary) and **exclude console `[Command("list")]` listers**: they enumerate but drive nothing. No gameplay enumeration means no player effect. Fall back to in-place mutation of an already-referenced definition and accept its global blast radius.

**Check.** The positive case: stew recipes work because the pot matcher does `foreach (StewRecipe item in HashedGeneralValue<StewRecipe>.All)`. The negative cases: `PresetLootSet` has three references and zero `.All`; `PopulationDefinition`'s only `.All` usages are a console lister; `GrowthDefinition` has zero. So loot tables, spawn populations and crop growth cannot be extended by injection, although all three look injectable at first sight.

### A server-side injected entry breaks or does nothing on unmodded clients

**Cause.** Some registries serialise their entries **by hash** to clients. `Enchantable.SyncEffect` serialises the enchantment hash to clients on every trigger, so a server-only injected enchantment is an unknown hash on the client.

**Rule.** Every injection owes **two** checks, not one: (1) does a gameplay consumer enumerate it, and (2) does every hash it emits to clients already exist client-side. For hashes that provably stay server-side, use values above 65535 so they can never collide with anything on the wire. Prefab, Item and PhysicalMaterial hashes do NOT stay server-side: they travel in 16-bit fields, so those must be 1..65535 (see [the 16-bit trap](#custom-item-prefab-or-material-hashes-turn-into-ghosts-on-clients) below). For network-synced types, put custom behaviour in a server-side hook such as `OnHitAny` instead of a new registry entry.

**Check.** Grep the type for `Serialize` and `SerializeHashed` call sites in sync paths. If any exist, the injection needs a live probe with a vanilla client or an effect-silent design.

### Adding one custom entry makes every vanilla entry disappear

**Cause.** `HashedGeneralValue<T>` registries fill lazily on first touch (`CheckItems`). Adding to the dictionary before that load makes the registry look filled, and the vanilla `Resources.LoadAll` never runs. This is from the decompile, and it is the same family as the `treeMap` trap below.

**Rule.** Touch `HashedGeneralValue<T>.All` first, then inject, then assert the vanilla count is unchanged.

**Check.** Log the `.All` count before and after injection.

### A custom item in an inventory shuffles or deletes the items after it on rejoin

**Cause.** A runtime-made registry entry must carry its own hash. `ScriptableObject.CreateInstance<Item>()` leaves `HashedGeneralValue.hash` at 0, even when the object is added to the registry under a real key. Saves write `item.Hash` (the field), not the dictionary key, and 0 reads back as null. `PickupDock.Load` with a null `dockedType` calls `AddEmptyChildAtIndex(childIndex)`; `NetworkPrefab.ProcessEmptyIndices` inserts a blank that shifts every later child by one, and `LoadDockPickup` docks whatever index it is handed. The custom item is left floating where it spawned and the log shows `Empty child on dock … in …`. Loose items are fine. `OfType` lookups also match on `item.hash`, not the key. Do not fix it with `OnValidate` on a clone: `HashHelper` re-hashes an out-of-range value to the instance id, which differs per process.

**Rule.** Set the object's own `hash` field (by reflection) equal to its registry key (for an item, the prefab hash), skip vanilla hashes in your allocator, and guard the dictionary add.

**Check.** Save with the custom item docked between two vanilla items, rejoin, and check every slot. The cause is from the decompile; the fix is research only.

### Custom item, prefab or material hashes turn into ghosts on clients

**Cause.** Prefab, Item and PhysicalMaterial numbers travel in 16-bit fields on several paths (crafting-station pieces, spawns, timber; `SerializeHashed` is 16 bits). `GenericCraftingPiece` syncs its material in 16 bits, so a larger hash reads null on the client: a custom metal's buckle stays an invisible ghost slot on a bag, nails never activate, the server fills the next slot, and the piece pops out after nailTime (20 s). `SmeltingRecipe` hashes are compared signed against unsigned on load, so a hash at or above 2^31 breaks saves taken mid-smelt (a community recipe uses 3,959,685,121). `ValidateHashes` has no runtime caller, so nothing warns. This is from the decompile; the ghost-buckle symptom was verified live on a server running a mod with 32-bit material hashes.

**Rule.** Custom prefab, Item and material hashes: 1..65535, unique in the low 16 bits, identical on every client. `SmeltingRecipe` hashes below 2^31. Check the known claims in the hash registry (see `reference/hash-ranges.md`) before you pick a number.

**Check.** Build a bag with a buckle of the custom metal. The buckle must show and nail.

### Removing a custom item makes every copy vanish silently

**Cause.** On load an unknown prefab or Item hash is skipped with a log line, never thrown. A registration can be removed, but every copy is gone. Progression slots behave the same way (see [the tree-injection trap](#custom-skill-slots-are-lost-after-a-restart-or-every-save-throws) below). A client without the custom row cannot spawn the item at all, and reports "Spawn Failed". This is from the decompile, with "Spawn Failed" verified live.

**Rule.** A number is retired forever: never reuse it. Keep unmodded players away from custom items until everyone has the build.

**Check.** Remove the registration on a throwaway server and read the load log.

## Game name lookups

### A correctly spelled name is rejected as not found

**Cause.** The game's own name lookups are case-broken. `HashedGeneralValue<T>.Get(string)` strips spaces from the caller's input but never lowercases it, while its internal dictionary is keyed lowercase. `PrefabManager.GetPrefab(string)` has the mirror bug: it lowercases its own table but not the caller's input. Mixed-case queries for a recipe ingredient, look, liquid or prefab miss either way.

**Rule.** Never call the game's own name-lookup methods for authoring resolution. Build your own normalised dictionary once (lower case, strip spaces, underscores, dashes and apostrophes) by enumerating `HashedGeneralValue<T>.All` or `PrefabManager.AllPrefabs`. See Item naming (see `server/item-names.md`).

**Check.** Query the same name in two different casings through the game's method and through yours.

### An effect spelled exactly as documented is not found

**Cause.** The asset's own spelling can be wrong. The game's asset name for the luminosity effect is itself misspelled: `Luminosiy indirect effect`, missing the `t`. It gets misdiagnosed as "that effect does not exist in this build". A decompile shows correct C# structure and is never authoritative for authored string data.

**Rule.** Only a live dump is authoritative for asset name spelling. Ship a `dump` verb for whatever registry you author against and read it before writing config.

**Check.** Run the dump and diff the printed name against your assumption.

## Skill trees and slots

### A replaced treeMap entry silently reverts

**Cause.** `ProfessionSkillTree.treeMap` is a private static Dictionary filled **lazily** by `Resources.LoadAll` on the first `GetProfessionTree` call. A write before the fill is clobbered by that first real lookup.

**Rule.** Force the fill first (call `GetProfessionTree` on any existing path), assert the map is non-empty, and only then replace your entry.

**Check.** After injecting, go back through the same public door the game uses: `GetProfessionTree(yourPath).GetSlot(firstHash, out slot)`.

### GetSlot always returns false on an injected tree

**Cause.** `ProfessionSkillTree.ForwardLoad()` (private) runs `EnsureFullMap()`, which builds `slotMap` and stamps `slot.Path`. Without it the slot index does not exist, so `GetSlot(hash)` returns false and shrine orbs never initialise.

**Rule.** Call `ForwardLoad()` on any tree you construct, by reflection, immediately after setting `path`, `isEnabled` and `slots`, then prove it with `GetSlot`.

**Check.** `GetSlot(Rows[0].Hash, out probe)` returns true and a non-null slot.

### Shrine orbs render as blank grey balls

**Cause.** The tree must be injected on BOTH sides. `SkillShrine.OpenOnServer` builds the deck from its own tree, so a server-side injection spawns the right number of orbs. But each orb syncs only `(pathIndex, slotHash)`, and the **client** re-resolves that against **its own** `treeMap` in `SyncSetup`. With no client-side tree, `GetSlot` fails silently and `InitializeSlot` never runs. The client log says the orb received an unknown slot for the tree.

**Rule.** Inject on both sides with a byte-identical row table, and keep the two tables in step with a build-failing offline check that parses both source files. A corollary you cannot design away: **a vanilla client at a custom shrine always sees blank orbs.** See Mixed servers (see `systems/magic/mixed-servers.md`).

**Check.** Join with an unmodded client (blank orbs) and with the modded client (glyphs).

### Custom skill slots are lost after a restart, or every save throws

**Cause.** There are two cases, both research only (from the decompile). A server RESTARTED without the tree loads the player, skips each unknown slot hash with a warning ("had old skill … lost in serialization") and then saves clean: the slots are gone and nothing throws. The throw comes when the tree is un-injected while a slot owner is loaded: `PathExperience.Serialize` writes unlocked slots through `tree.GetSlot(hash)` and dereferences the result with **no null check**, so every save of that player throws.

**Rule.** Inject the tree even when the feature's master switch is off. The injection is not only presentation: it is the reader for data already in people's saves. Never un-inject at runtime. For a clean uninstall, `LockSlot` removes a hash from `unlockedSlots`, and `DebugClearSlots()` exists (one path, no client push). Renumbering is still data loss.

**Check.** Own a slot, restart on a build with injection disabled, and read the load log for the "lost in serialization" warning.

### Renumbering a slot orphans what players bought

**Cause.** Slot hashes are permanent. Save data references slots by hash, and the serialiser above dereferences them without a guard. A duplicate hash silently loses a slot in `slotMap`.

**Rule.** Treat slot hashes as forever. Write them down as a fixed table, one row per slot with its dependency beside it, and never renumber. A block of hashes per branch of the tree (for example one hundred per branch) leaves room to add slots without touching existing ones. Avoid the two hashes the shipped, disabled DevDebug tree already uses: `20080` and `60870`. Known claims are listed in the hash registry (see `reference/hash-ranges.md`).

**Check.** An offline test asserting the hash table is unchanged and contains no duplicates.

### Opening a shrine throws KeyNotFoundException

**Cause.** `SkillShrine`'s connection sync looks every slot dependency up in the spawned-orb map with a **raw indexer**, so a dependency naming a slot that is not on the deck is an unhandled miss. It throws the moment anyone walks up to the shrine.

**Rule.** Every dependency hash must name a slot that is actually on the deck. Assert it in an offline test.

**Check.** Add a dangling dependency and open the shrine.

### Every custom orb reads CantBuy

**Cause.** `ProgressionSlot.cost` is paid in **native profession points**, and `IsSlotAvailable` returns `CantBuy` the moment `cost > freePoints`.

**Rule.** Slot `cost` must be 0. Charge your own currency in an `UnlockSlot` prefix (setting `isConsumingPoints = false`), so custom progression never eats a player's build points.

**Check.** Set a non-zero cost on a player with no free points; every orb becomes unbuyable.

### An ownership test reports available slots as owned

**Cause.** "Owned" is a band, not a threshold. The enum sorts `… TestingLockedOwned(4), OwnedLocked(5), TestingOwned(6), Owned(7), TestingAllowed(8), Allowed(9)`, so `Allowed` sorts **above** `Owned`, and `status >= SkillStatus.Owned` is true for slots that are merely available.

**Rule.** Test `st >= SkillStatus.TestingLockedOwned && st <= SkillStatus.Owned`. That is the game's own test, inverted.

**Check.** Dump `IsSlotAvailable` for a slot that is unowned but available.

### UnlockSlot or LockSlot throws NullReferenceException on a hand-built slot

**Cause.** Both dereference `slot.Skill.Hash` with no null check. Every slot needs a `ProfessionSkill` carrier.

**Rule.** Give every slot a carrier. `MiningEchoIntensity` is the one concrete `ProfessionSkill` in the game with an empty body: it overrides neither Unlock nor Lock, and nothing reads it by hash, so a `CreateInstance` of it is an inert token. Set its `hash` (a plain `protected int` declared three types up on `HashedGeneralValue`, so walk the base chain) to the slot hash so `skillLevel` keeps one entry per slot.

**Check.** Unlock a slot whose Skill is null.

### An injected tree or its skill tokens vanish later in the session

**Cause.** `Resources.UnloadUnusedAssets` can collect `ScriptableObject.CreateInstance` objects that nothing in a scene references.

**Rule.** `CreateInstance` art needs `HideAndDontSave`: set `hideFlags = HideFlags.HideAndDontSave` on every instance you construct.

**Check.** Trigger an unused-assets unload and re-read your entry.

### A forced unlock with unmet dependencies does nothing

**Cause.** `UnlockSlot(slot, isConsumingPoints, isFromLoad)` refuses unless `IsSlotAvailable(slot) == SkillStatus.Allowed`, **unless** `isFromLoad: true`, which skips the check. That is what the save-load path uses.

**Rule.** `isFromLoad: true` is the door for out-of-order grants. Use it when mirroring an authoritative external record onto the tree, and guard your own prefix with a `[ThreadStatic]` self-call flag so you do not charge yourself for your own sync.

**Check.** Force-unlock a tier-2 slot with tier 1 unowned, with and without the flag.

### A hand-built deck lays out wrong and the decompile cannot say why

**Cause.** `ProgressionSlot.position` (a `Vector3`, which the deck is literally laid out by) is authored asset data. The decompile cannot see any native tree's spacing, so slot layout is unknowable offline.

**Rule.** Ship a guessed grid plus a live `scale` verb to re-lay it, and a `dump` verb to read a real tree's numbers back. Expect to take the spacing from a live dump.

**Check.** Dump a native tree in game and compare.

### A spawned shrine always opens on the wrong path

**Cause.** `SkillShrine.currentPath` is a `[SerializeField]` prefab default. A spawned progression shrine is fully functional (deck, tree UI, orbs) and opens on its prefab's serialised path.

**Rule.** Retarget with the public server-side `SetNewPath(ProgressionPath)`. `syncPath.SendToChunks()` re-skins clients, and `SkillShrineSaveData.pathIndex` persists it. The deck only rebuilds when the shrine **reopens**, so walk away and back.

**Check.** Set the path, then reopen the shrine.

### There is nowhere to rename a path, and an enabled tree shows a blank disk entry

**Cause.** `ProfessionSkillTree` has **no name field at all**. The skill disk renders `TreeIcon` as a sprite; the shrine renders orbs. The only place a path's enum name reaches a player is the floating XP popup (`path.ToString() + " + " + xp`), which fires only on **native** XP grants on **enabled** paths, so XP kept in your own store never touches it.

**Rule.** A custom tree needs an icon, not a name. Ship an icon. Riding a developer-named enum value is cosmetically safe because the name cannot surface; build your own feedback for custom XP.

**Check.** Enable a tree with no icon and look at the disk entry.

### Orbs render with no glyph even though the icons exist

**Cause.** An orb reads `SlotIcon` exactly once, at init, and an icon-less slot has its renderer disabled.

**Rule.** Bake or load every icon **before** injecting the tree. Inject only once they are all warm.

**Check.** Inject deliberately early and watch the orbs come up blank.

## Cooking, crafting and smelting data

### A custom stew recipe never fires, with no error

**Cause.** Custom stew recipes have four separate match conditions. The matcher requires the ingredient count to **exactly** equal the slot count and to be at or above the pot's minimum (default 4), distinct ingredients per slot, and the liquid present in `possibleLiquids`. Ties go to whoever enumerates first, which is vanilla.

**Rule.** Author unique combinations, respect the exact count, give every extra effect a defensive x1 modifier (`effectModifiers` gate all summed effects), and take recipe hashes above 65535: those never cross the wire, so vanilla clients are unaffected. [CookingLib](https://github.com/Nyx12012/CookingLib) takes the recipe hash for you and flags a recipe whose slot count no pot matches, and it writes modifiers as given, with no added x1; see Cooking internals (see `systems/cooking.md`) and The cooking library (see `systems/cooking-library.md`).

**Check.** On a test server, cook the exact combination and read the log. Then connect a vanilla client and cook a custom recipe.

### A plan to ship custom models or textures to stock players

**Cause.** Custom models and textures cannot reach a vanilla client. All art ships as Unity Addressables: a catalog of about 3.3 MB (`catalog.json`) over 646 opaque hash-named `.bundle` files keyed by GUID and address, not separable by filename. A vanilla client can only render hashes that already ship, and there is no server to vanilla-client texture or model channel.

**Rule.** Custom visuals for vanilla clients are a hard wall. The one server-authored visual that does reach stock players is **liquid RGBA tint** (0..1 floats sent by value and natively colourised). Everything else "custom" wears an existing prefab's look and name. For **modded** clients, runtime OBJ or FBX plus PNG, JPG, TGA or BMP import works with no Unity editor and no AssetBundle (community mods ship their own readers), but those are client-local props, not inventory items. AssetBundles remain necessary only where a game **type** must be authored as a Unity asset. See What a server can and cannot add (see `systems/custom-content-limits.md`).

**Check.** Inspect `A Township Tale_Data/StreamingAssets/aa/StandaloneWindows64`: hash-named bundles and a GUID-keyed catalog, no per-asset filenames.

### Iron Ingot casts as a modded metal

**Cause.** A cloned ingot needs its own `Ingot` component. The `Ingot` component's data is shared per Item type. A mod that instantiates the Iron Item and writes material and duration into the `Ingot` it finds there writes into Iron's shared instance. `Smelter.CheckMould` reads the per-Item-type Ingot, so every Iron ingot casts as the last writer. Verified live: Iron Ingot cast as the custom metal.

**Rule.** Instantiate the Ingot, swap it into the copy's components, then set `physicalMaterial` and `smeltingDuration`. Ship a boot self-check that Iron Ingot still resolves to Iron. If another loaded mod does the bad write, that check reports WRONG, and the culprit is the other mod. See Smelting, moulds and metals (see `systems/smelting-and-metals.md`).

**Check.** Cast a vanilla Iron blade with the mod loaded.

### A registered custom mould, deck recipe or smelter metal never shows up

**Cause.** Mould, crafting and smelter tables are built once. `MouldDefinition.CheckInitialize` fills static `definitions` and `findable` once; `GenericCraftingRecipe.MapResults` fills `mappedResult` once; `SmelterUnlockManager.Awake` freezes the tier arrays and `PhysicalMaterials` (copied from `SmelterUpgrades.physicalMaterials`) per smelter. This is from the decompile.

**Rule.** Register before the first mould spawns, the first crafting setup runs and the first smelter wakes, or null the cache. Registering from `PrefabManager.PrepareSpawnSetups` is verified live. Log a warning if a smelter woke first.

**Check.** The server log shows your registration before the first smelter's Awake.

### Decrafting breaks after adding a recipe, and vanilla players near a deck throw errors

**Cause.** `MapResults` uses `Dictionary.Add`: a second recipe for the same result throws and breaks decraft for every later recipe, and a cheaper alternate recipe is a material dupe through decraft. Any NEW crafting deck recipe also breaks vanilla clients near the deck, because `SyncFull` reads the piece array by 16-bit recipe hash with no count prefix. This is from the decompile.

**Rule.** One recipe per result. New deck recipes require every nearby client to carry them. See Crafting and recipes (see `systems/crafting-and-recipes.md`).

**Check.** After registration, decraft a vanilla result on an empty Crafting Deck.


---

# Config and migration

File: `traps/config-and-migration.md`

Traps in defaults, merges and migrations.

A server mod usually ships its defaults in code, writes them to a JSON file on first boot and merges new keys into that file on later boots. That pattern is right for tuning and quietly wrong for almost everything else: changed defaults, missing keys, half-written files and safety timings all fail without an error. Loading, merging and migrating are taught in Config and migration (see `server/config-and-migration.md`); state files in general are covered in Persistence, dry runs and undo (see `server/persistence-and-safety.md`).

## Merging defaults

### A new build ships a corrected default and the live server behaves exactly as before

**Cause.** An add-missing-keys merge cannot ship a changed default. The boot-time merge only adds keys the on-disk file is **missing**. The operator's file already contains the key with the old value, so a **redefinition** (an item table, an effect, a price) merges straight past it and the old value survives forever. The boot log is green and the deploy is clean, so it reads as a missed deploy.

**Rule.** An additive merge is right for **tuning** and wrong for a **redefinition**. Ship a changed default through an explicit migration, gated on the on-disk entry still equalling, field for field, exactly what the previous build wrote there. Log both branches: what you migrated, and what you deliberately left alone (an operator-tuned entry must survive).

**Check.** Write the old value into the config by hand, boot, and confirm the migration log line fires and the value changed. Then tune one field by hand, boot again, and confirm it is left alone. Expect this trap again with every redefinition you ship: an item table, an effect and a price list all fail the same way.

### A rebuilt table never reaches the live server however often the DLL is redeployed

**Cause.** Every config map needs its own merge line. A boot merge can walk every other map in the config and simply omit the merge line for one, so a rebuilt table in that map never arrives. It is an omission, not a logic bug, and it is invisible on a fresh install, where the whole file is written from defaults.

**Rule.** Every map that ships defaults needs its own merge line. Test that a merge line exists **per map in the schema**, not per map that has needed one so far.

**Check.** Grep the boot-merge method for a `foreach` and `ContainsKey` pair keyed on every top-level map name in the defaults, and compare the two lists mechanically. An offline check suite (see `testing/offline-suites.md`) is the place for this.

## Module switches and gates

### A module disabled by deleting its key is still running

**Cause.** A missing module key means ENABLED. The common module-flag lookup is `_flags.TryGetValue(name, out on) ? on : true`, so a missing key defaults to enabled, and a load-or-create catch block that logs and returns an empty flag set turns a `config.json` that fails to parse into **every** module running. A hand-rolled key-scan parser that only recognises literal `true` and `false` reads any other value as missing too.

**Rule.** To disable a module the key must be **present and false**. Never gate anything dangerous on a config key that could be absent; use a compile-time const or a presence file instead.

**Check.** Delete a module key, restart, and read the boot line. It says `<Name> on`.

### A generated config carries a flag one word away from the key that opens an admin listener

**Cause.** Adding an admin panel module to a generated module-name list writes a `"Panel": true` key into every install's `config.json`, sitting next to the real gate. An operator can easily flip the wrong one.

**Rule.** Do not put a dangerous listener's gate in the module list. Gate the listener on the existence of a dedicated file and keep the module out of the module list entirely. One file, one meaning. See Security posture (see `integration/security-posture.md`).

**Check.** Delete the file, restart, and confirm there is no listener and no stray key in `config.json`.

## Writing and parsing

### A crash during a config write leaves the file empty and every tuned number is gone

**Cause.** Opening the live file for writing truncates it before the new content lands. If the process dies or throws in between, the file is empty, and the next boot silently reverts to shipped defaults.

**Rule.** Write config tmp-then-replace, never open the live file for writing. Write `<path>.tmp`, then `File.Replace`, with a delete-then-move fallback because Replace fails on some filesystems under Wine. On boot, a file that fails to parse is copied aside as `.corrupt` and named in the log, never silently replaced with an empty one. This applies to any store (snapshots, balances, state files), not just config.

**Check.** Kill the process mid-write against a scratch copy. The live file must hold either the old content or the new, never nothing.

### A hand-edited config that loses one line starts destroying items instantly

**Cause.** A non-nullable `float` defaults to 0, and zero seconds of grace means "convert on contact". When the key goes missing, the grace period disappears with it.

**Rule.** Make safety-relevant timings nullable so absent is not zero. Declare them as `float?`, so **absent** means "use the shipped default" while an explicit `0` stays a valid, deliberate choice.

**Check.** Delete the key from the JSON, boot, and check the effective value in the status dump.

```csharp
public float? GraceSeconds;

public float EffectiveGrace()
{
    return GraceSeconds.HasValue ? GraceSeconds.Value : DefaultGraceSeconds;
}
```


---

# Client mods and VR

File: `traps/client-mods-and-vr.md`

Traps in client code, input, UI and rendering.

Client mods are [MelonLoader](https://github.com/LavaGang/MelonLoader) mods that run inside the PC game (and, for the last two entries, [LemonLoader](https://github.com/LemonLoader/MelonLoader) mods on the Quest build). They read VR input, put interfaces in front of the player and change how the world renders, and almost every failure here is silent: no crash, no error, the feature just does nothing in the headset. If you are new to client code, start with MelonLoader on this game (see `client/melonloader-on-att.md`), then VR input, hands and movement (see `client/vr-input-and-hands.md`), in-game UI surfaces (see `client/ui-surfaces.md`) and graphics levers and performance (see `client/graphics-and-performance.md`).

## Input and keybinds

### Hotkeys silently do nothing

A client mod's hotkey does nothing. No crash, no obvious log line, and `OnUpdate` appears to run.

**Cause.** The project sets Active Input Handling to **Input System Package (New)**. Every read of the legacy `UnityEngine.Input` class throws `InvalidOperationException` ("you have switched active Input handling to Input System package"), and a throw inside `OnUpdate` is swallowed every frame. A freecam built on `Input.GetKeyDown` throws every frame and does nothing, and keybinds built this way ship as silent no-ops that nobody notices until the mod is tried in a headset.

**Rule.** Never use `UnityEngine.Input`. Use `UnityEngine.InputSystem` (`Keyboard.current[Key.F1].wasPressedThisFrame`, `Mouse.current.delta.ReadValue()`), null-checking `.current`. Better still, build in-game surfaces (a wrist radial page) and never ship a keybind as the **only** route to an action. If you keep a key handler, wrap it, catch once, set a dead flag, warn, and carry on.

**Check.** Call `Input.GetKeyDown` once inside a try/catch at startup and log the exception, or read the [MelonLoader](https://github.com/LavaGang/MelonLoader) console for it.

### A settings UI turns another mod's hotkey into `IMESelected`

A generic settings UI that cycles enum entries turns another mod's hotkey into `IMESelected` or similar.

**Cause.** Because legacy input is dead, mods here store hotkeys as MelonPreferences entries of type `UnityEngine.InputSystem.Key`, not `KeyCode`. Two community mods were seen doing this, and the live picker order None, Space, Enter, Tab, Backquote proved it. An enum picker walks straight through them.

**Rule.** Exclude both `KeyCode` and `InputSystem.Key` entries from generic enum pickers; show them as "Other".

**Check.** List entries whose type is `Key` or `KeyCode` at boot and confirm none reach a picker.

### Holding Ctrl and Q throws the player to the main menu

A keyboard or flatscreen mode that binds Ctrl and Q (say Ctrl for combat, Q to select left) throws the player out to the main menu.

**Cause.** `GameModeManager.quitKeys`: Ctrl+Q held for 5 s is the game's quit-to-menu chord. Z is also bound: it toggles the game's camera stabiliser.

**Rule.** Patch the chord inert while your keyboard mode is active, or avoid the pair. Read the game's hard-coded keys before choosing bindings.

**Check.** Hold the pair for 6 s in your mode; nothing should happen.

### A gesture trigger never fires, or fights with movement

A gesture trigger built on the controller input fields never fires, or collides with locomotion.

**Cause.** Measured live: `HasSwipe` fired 0 times in 3,758 samples; `SwipeMotion` was `(0,0)` in 100% of them; `Gestures` is byte-identical to `SmoothLocomotion` in every non-zero sample (it is an alias of the locomotion stick); `GrabStrength` is pinned at 1 always. Separately, `PlayerInput.RawInput.SecondaryAxis` read a flat 0.00 across 5,015 samples over 42 minutes. The property chain resolves and never throws, the fields simply read zero, which is why this looks like a bug in your own code.

**Rule.** Do not build on `HasSwipe`, `SwipeMotion`, `Gestures` or `GrabStrength`. `GrabAxis` (0 or 1) is the real grab signal. For anything else, use the wheel as the trigger. Do not spend another live round on these fields.

**Check.** Sample `PlayerController.Current` → Left/RightController → `PlayerInput` → `RawInput` at 1 Hz per hand and diff `Gestures` against `SmoothLocomotion`.

## Cameras and the VR viewport

### Lowering `renderViewportScale` zooms and crops the headset view

Setting `XRSettings.renderViewportScale` below 1.0 gives a zoomed, cropped view in the headset instead of a cheaper render.

**Cause.** The game renders the sub-rect, but the OpenVR compositor keeps sampling the **full** eye texture, so the sub-rect stretches across the whole field of view. It does not even pay off when it applies: a 0.7 setting demonstrably landed (read back as 0.69982) and mean GPU time went **up** 1.5% on 49% of the pixels.

**Rule.** No client mod may auto-drive this on this stack. Keep it as a manual, default-off knob for re-tests after SteamVR updates, and log every XR write loudly in both directions, never behind a verbose flag.

**Check.** Set it to 0.9 manually in a headset; the view visibly crops.

### `Camera.main` is null

Code using `Camera.main` throws a null reference or silently does nothing; a fallback to `Camera.allCameras[0]` returns a disabled `FallbackCamera` (culling mask 0) or a spyglass scope.

**Cause.** Nothing in the scene is tagged `MainCamera`. A live census found 24 cameras and no main, in arbitrary order.

**Rule.** Resolve the eye camera as `PlayerController.Current.Camera` (`PlayerController` is in the **global** namespace), falling back to the highest-depth camera with `stereoEnabled == true`: the one under the player controller named `VR Head (eye)`. Cache it. Never `Camera.main`, never `allCameras[0]`.

**Check.** Log `Camera.main` at player-ready. A recorded runtime probe shows it as null at both player-ready and first gaze.

### A head-anchored HUD disappears after respawn

A head-anchored HUD or panel disappears after the player respawns.

**Cause.** It was parented to the player rig, which the game rebuilds on respawn.

**Rule.** Ride the camera transform: set position and rotation each frame from the camera transform, and do not parent to the rig.

**Check.** Die, respawn and check the HUD survives.

## Binding to world objects

### A grass hide toggle does nothing

A grass or foliage hide toggle visibly does nothing in game, with no error.

**Cause.** The binding used object names (`Grass LO Group`, `*_Grass_*`) copied from another mod's target build; in this build they match **zero** objects. Worse, object names in this build are derived from material names (`Joined Mesh for <MATERIAL> LOD<n>`), so the name seam is not even independent of the material seam.

**Rule.** Never copy a name-based binding from another mod's build. Get real names from a **runtime dump of this build**, or bind to component types instead. Log the match count at scan time: zero matches with the feature on is the tell, and a switch that silently does nothing is worse than no switch.

**Check.** A runtime hierarchy dump listing the objects matched by the name.

### Hiding grass by type makes buried resources invisible

You bind to a component type that exists and is well named, and the feature does the wrong thing: a "hide grass" option makes buried harvestable resources invisible.

**Cause.** `GrassClump` exists but is a **buried harvestable pickup**, not scenery. The tell was in the decompile: exactly **one** reference across 462,000 lines (its own class declaration) and a `Start()` that picks a random mesh variant, the signature of a spawned item prefab. Nothing constructs it, finds it, culls it or LODs it.

**Rule.** "Bind to a type, not a name" is necessary and not sufficient. Count references, read who constructs and references the type and what it hangs on, and check the grain. Accept "not separately addressable" and cut the feature.

**Check.** Count the type's hits over the full decompile; one hit is a red flag. Then read every call site and look for nearby buried-item machinery.

### A shader-level foliage binding also hides bushes and crops

A foliage binding at the shader level also hides harvestable bushes and crops.

**Cause.** `Township Tale/NO Wind Foliage` (37 materials) and `Township Tale/WindFoliage` (23 materials) cover trees, bushes and crops as well as grass: 60 materials at completely the wrong grain.

**Rule.** Bind a specific **material** (or a few), never a whole shader family, for anything that removes world objects.

**Check.** A live material census grouped by shader and material with a ground-hugging instance count (bounds under 2.5 m tall, within 2 m of the ground) separates tufts from trees.

### Raycast selection always picks the wrong thing

A raycast-based selection routine always grabs the wrong thing, and always the same wrong thing: usually the whole terrain, or something at zero distance.

**Cause.** Taking `hits[0]` with no mask. The nearest hit is the player's own drinking-mouth `SphereCollider` at d = 0.00 m; behind it sit 47 m merged terrain and wall `MeshCollider`s and 16 m `isTrigger` ambience volumes.

**Rule.** Reject hits with a `PlayerCharacter` or `PlayerController` ancestor, use `QueryTriggerInteraction.Ignore`, mask out Terrain, Wall, ParticleOnlyCollisions, LocalPlayerIdentifier, Player and UI, and reject colliders whose bounds' largest dimension exceeds about 8 m. Keep the size gate: it survives layer renames that a pure mask does not.

**Check.** A gaze or raycast dump probe listing every hit nearest-first with distance, collider type, size, trigger flag and layer.

## Materials and shaders

### Editing a profile or menu material breaks every other one

Editing a post-process profile or a menu bubble material appears to work, then every other volume or menu in the game is wrong until restart.

**Cause.** `sharedProfile` and `sharedMaterial` point at authored **assets**. Mutating them is process-wide and survives scene loads.

**Rule.** Clone. Touch `volume.profile` (which instantiates a per-volume copy on first read) and hang a cached tinted clone on the bubble renderer. Copy the material per text object; never mutate a shared font material, which repaints every `TextMesh` in the game. The one deliberate exception is world-material recolouring, where a per-renderer clone would break batching: pay for it with a full restore path and a log.

**Check.** Open an unrelated native menu, or another post volume, after applying.

### Effects are alive in the scene and invisible in the headset

Effects are alive in the scene, there are no errors anywhere in the log, and nothing shows in the headset.

**Cause.** The glow material was acquired with `new Material(found)`. Cloning inherits the **donor's** entire property block, and the donor (a slash VFX) carried UV tiling and offset that pushed a clamped, transparent-bordered texture entirely off the quads.

**Rule.** To acquire a shader, build a fresh material on it: `new Material(found.shader)`, then explicitly reset `mainTextureScale = Vector2.one` and `mainTextureOffset = Vector2.zero` per layer. Clone the material only when you want the donor's **look**, never when you only want its shader.

**Check.** Log which donor won the acquisition, and log a lit-pixel fraction sample of one bake. 0% lit means the painter is empty; non-zero and invisible means the material.

### Material acquisition sticks on `Sprites/Default`

Acquisition permanently lands on a degraded fallback shader (`Sprites/Default`) even in the world, where the good additive shaders exist.

**Cause.** World materials do not exist at main-menu time, so an acquisition that runs early caches the wrong answer forever.

**Rule.** A fallback acquisition must retry, not stick. Guard the early-out on "we got the good one", not merely on "we got something", so a fallback retries on the next build.

**Check.** The in-world log line must not name the fallback shader.

### An emission colour change shows nothing

A recolour mod changes emission colour and nothing appears on screen.

**Cause.** Emission is keyword-gated: `_EMISSION` and `_UseEmissionMap` must be enabled or the change renders as nothing.

**Rule.** Call `material.EnableKeyword` for both when writing emission.

**Check.** Toggle the keyword with the colour already set and watch the object change.

### Material name matching stops working at runtime

Naive material-name matching works in the editor and stops at runtime.

**Cause.** Unity appends `" (Instance)"` to instantiated materials.

**Rule.** Strip the suffix (or match on substring) before comparing.

**Check.** Dump `material.name` at runtime.

## Reflection and patching in client code

These overlap with patching patterns that work (see `client/harmony-patterns.md`); the entries below are the ones that hit client visuals and graphics code.

### A reflection-based feature does nothing and the log is clean

A reflection-based feature does nothing and nothing in the logs says why.

**Cause.** A wrong reflection target produces no symptom at all: no crash, no error. Defects of this kind (a chunk-streaming hook, an entire post-processing block, both below) can survive a full offline review.

**Rule.** Ship a self-check that prints PASS, FAIL or N-A per reflection probe a few seconds after the first world load, reporting what **resolved**, not what was attempted. Where a bind can succeed but the call still refuses to answer, report the live call result separately from the bind. Use the third state (N-A) for "this subsystem is intentionally not engaged": a FAIL that is a lie teaches you to skim past real FAILs.

**Check.** Read the self-check block in the [MelonLoader](https://github.com/LavaGang/MelonLoader) console with the feature deliberately off; the row must say N-A, not FAIL.

### The whole post-processing block is inert

An entire post-processing block does nothing (bloom, vignette, AO and colour grading all inert) with no error.

**Cause.** `PostProcessProfile.settings` is a public **field**, not a property. `GetProperty("settings")` returned null, which tripped a dead flag that disabled the whole block permanently and quietly. The neighbours have the same trap: `sharedProfile` is also a field, and `HasInstantiatedProfile` is a **method**, not a property.

**Rule.** Probe as a field first with a property fallback, and never let one null probe permanently disable a subsystem without saying so.

**Check.** Reflect over the type with `GetFields()` **and** `GetProperties()` and print both lists.

### A chunk-streaming patch installs and never fires

A [Harmony](https://github.com/BepInEx/HarmonyX) patch on `ChunkPrefabPointer.OnPointerSpawned` installs without error and never fires; streamed chunk content is never processed.

**Cause.** That method does not exist anywhere in the build: zero hits across the decompile. The name was invented and never checked.

**Rule.** Hook `Alta.Chunks.ChunkPrefabPointer+PointerInstance.set_Spawned` (the property setter); `LoadNext` (private static) instantiates content and assigns it there. Filter the null the setter also receives on unload.

**Check.** Grep the decompile for the method name before patching, and make the self-check report whether the patch target **resolved**, not whether `Patch()` was called.

### `AccessTools.Method(t, "Run")` works by accident

`AccessTools.Method(t, "Run")` finds the right method, but only by luck.

**Cause.** `Run` is overloaded (public `Run()` plus a private `Run(IPlayer)` that forwards to it). The unqualified lookup throws `AmbiguousMatchException` internally; [Harmony](https://github.com/BepInEx/HarmonyX) 2.x catches it and retries with an empty signature, landing on the right one by chance.

**Rule.** Always pass an explicit signature: `AccessTools.Method(t, "Run", new Type[0])`.

**Check.** Reflect `GetMethods()` and count overloads before writing the lookup.

## Graphics levers and the quality governor

### Restored quality settings are wrong after a lever is released

Restored quality settings are wrong after a lever is released.

**Cause.** Originals were snapshotted at `OnInitializeMelon`, but `UnityQualitySettingsController.Initialize` re-forces `antiAliasing=2`, `lodBias=1` and `shadows=All` at load, so the snapshot captured the wrong moment.

**Rule.** Snapshot originals on the **first override**, not at startup.

**Check.** Compare a startup snapshot against the values read just before the first write; they differ.

### Your graphics settings are overwritten within a frame

Your graphics settings are overwritten within a frame and you cannot tell by whom.

**Cause.** Another installed mod rewrites `lodBias`, `shadowDistance` and `farClip` unconditionally every `LateUpdate`, or re-asserts `antiAliasing` every frame. Anything writing every frame wins every race. The widely installed mods that own these settings are listed under other mods you will collide with (see `client/melonloader-on-att.md`).

**Rule.** Write on change only, repaired on a slow (2 s) watchdog. Keep a `_wrote*` field per lever so drift repair can tell your value from someone else's. Scan the `Mods\` folder at boot and name every known every-frame writer you find.

**Check.** Set a value, wait, read it back. If it reverted within a frame, another mod owns it.

### Ambient light or fog changes last one frame

Ambient light or fog changes survive exactly one frame.

**Cause.** `AtmosphereManager.Update()` and `DayTimeManager` rewrite `RenderSettings.ambientLight` and fog every tick, and each scene's `LightSettings.OnEnable` stamps them again on load.

**Rule.** Re-assert every frame **while the feature is on**, and only while it is on. This is the one deliberate exception to the write-on-change rule above.

**Check.** Write `ambientLight` once and read it back next frame.

### A point-light fullbright whites out the screen

A fullbright attempt blows out anything nearby and does not brighten caves at all.

**Cause.** Cave and terrain shaders barely sample Unity ambient, and a large point light has a distance hotspot.

**Rule.** Use two opposed shadowless **directional** lights (uniform, no hotspot) plus moderate ambient, and raise a **floor** under the atmosphere's own ambient curve rather than replacing it.

**Check.** Compare in a cave against the surface at dusk.

### A held graphics lever reverts on its own schedule

A held graphics lever silently reverts on its own schedule, and benchmarks are unreproducible.

**Cause.** `OptimizationManager` is a dynamic-quality auto-scaler that writes `lodBias`, `shadowResolution` and `shadowDistance` by frametime. One measurement found it running; a later probe found no instance on a stock client, so log whether `OptimizationManager.instance` exists before you blame it. When it runs, `instance.Stop()` alone is not enough, because `UpdatePosition`, subscribed to `PositionChanged`, re-applies quality directly **and** restarts the coroutine.

**Rule.** [Harmony](https://github.com/BepInEx/HarmonyX) prefix-gate both `Run()` and `UpdatePosition`, plus `Stop()`. Flip your gate off **before** calling `Run()` to resume, or your own gate blocks your own resume.

**Check.** Count and log suspends and resumes, and make the self-check's PASS condition the invariant "suspended exactly when a lever is held".

### An adaptive governor looks the same off as it does idle

A governor is switched on for a whole live run and never acts once, and nothing in the mod distinguishes that from being disabled.

**Cause.** The suspension sync only fired when a lever was held, and no lever was ever held. "Enabled" and "doing something" were different states with the same log signature: silence.

**Rule.** Instrument any adaptive subsystem: counters for engagements, suspends and resumes, surfaced in the self-check. "No log lines" must never be ambiguous.

**Check.** Read the self-check block: it should report the counts and whether the native manager instance is live.

### Release-all works, then the game degrades again within a second

Pressing "release all" appears to work and the game degrades again within a second.

**Cause.** A 2 s lever watchdog re-applied the governor's held rung one tick after the release, because release restored live values but left the governor's rung and its per-lever opinions set.

**Rule.** A panic path resets the adaptive layer's rung and all its opinions, then restores values.

**Check.** Press release-all while the governor holds a non-zero rung and watch for a re-application within 2 s.

## Panels, procedural textures and effects

See procedural art and effects (see `client/procedural-art-and-vfx.md`) and HUD, map overlays and nameplates (see `client/hud-and-overlays.md`) for the techniques these traps come from.

### Opening a painted panel hitches the headset

A procedurally painted panel causes a visible VR hitch the first time it is opened.

**Cause.** A 512×320 per-pixel `Color[]` bake landing on the frame the player presses the button. A single bake at that size is already a visible hitch; nineteen 512×512 layers is far worse.

**Rule.** Prewarm from the first `OnUpdate`, one texture per frame, so bakes land on menu and loading frames. Build into a `Color[]` and call `SetPixels` once; per-texel `SetPixel` is far slower. Never bake lazily on first use in the world.

**Check.** Time the bake and compare open latency with and without prewarm; the prewarm-complete log line should appear before the player is in the world.

### Panel text changes colour as you walk closer

A panel's UI text changes colour, or its header repaints behind its own backdrop, as the player walks closer.

**Cause.** `Sprites/Default` and alpha-blended materials generally sort transparent geometry by camera distance, so the draw order inverts at close range.

**Rule.** Two fixes, pick one. Set `material.renderQueue` explicitly per layer (border < backdrop < text) so ordering is deterministic at any distance; or collapse the chrome into **one** procedurally painted RGBA texture on one transparent layer, since one layer cannot exhibit the bug. If you paint, note that `Sprites/Default` premultiplies in the fragment shader, so store **straight** alpha, and set `wrapMode = Clamp` or the transparent glow gutter tiles.

**Check.** Walk from 3 m to 0.5 m and back while the panel is up.

### Stacked effect layers change colour as the camera moves

Stacked transparent effect layers change apparent colour or order as the camera moves.

**Cause.** Alpha blending is order-dependent; additive blending is commutative.

**Rule.** Use additive blending for stacked FX layers so the sort flip cannot occur. Any genuine alpha layer needs an explicit `renderQueue`.

**Check.** Walk toward the effect; additive stacks are stable.

### Rotating a rig makes the anchor code fight the animation

Rotating a rig makes the anchor and pose code fight the animation every frame.

**Cause.** Spin was applied to the root transform, which the pose code also writes.

**Rule.** Animate the child, not the anchored root. The root carries the anchor pose; one spinner child per layer carries the spin.

**Check.** Spin and anchor smoothing should be independently tunable without jitter.

### A new marker sweeps across the world instead of appearing on its target

A marker on its first appearance sweeps across the world from an arbitrary origin instead of appearing on its target.

**Cause.** The per-frame position lerp ran before the rig was ever seated, so it interpolated from wherever `new GameObject` left it.

**Rule.** Snap a new follower to the target pose at build time; only then enable smoothing.

**Check.** Summon the marker with the target far away. It must appear on them, not fly there.

### Scanlines shimmer when you turn your head

Scanlines in a VR panel shimmer badly when you turn your head.

**Cause.** A strong, evenly spaced comb beats against the headset's panel grid.

**Rule.** Keep scanlines faint and on an odd pitch: every 5th row at roughly alpha 0.035.

**Check.** An offline render of the exact painter (a small Python and PIL script) caught this before any headset time.

### A remote player can flood your view with effects

A remote peer can flood your view with effect visuals.

**Cause.** Network-driven spawns bypassed the local cap.

**Rule.** Route remote render paths through the **same** arming function as local ones so shared caps apply to both.

**Check.** Have a peer spam the action and confirm the live effect count stays capped.

## Hands and orientation

### A hand-anchored circle sits on the back of the hand

A hand-anchored circle is perfectly stable in any pose and sits on the **back** of the hand, consistently on both hands.

**Cause.** The cross-product argument order was anatomically mirrored. Reasoning on paper fails because a palm-up left hand puts the thumb in the opposite direction from the one you picture. A per-summon calibration approach ("which local axis points skyward") does not work either: it depends entirely on how the hand is turned when the gesture starts, and one live session produced 24 axis locks across five different axes.

**Rule.** Derive hand frames from **bones every frame**, never from a per-summon calibration. Budget one live round per cross product and keep the flip to a single line. The correct pair here: `normal = Cross(thumbVec, middleVec)` on the **left** hand, arguments **swapped** on the right. A bone frame's geometry is provable offline; its sign is not.

**Check.** Look at your own palm in the headset, palm up and palm down. Offline you can only prove stability, not handedness. A calibration log that shows more than one answer is not a calibration.

### A hand-anchored ring flips when you aim straight up or down

A hand-anchored ring's plane flips or degenerates when the aim ray lines up with the chosen up-hint.

**Cause.** `Quaternion.LookRotation(forward, up)` degenerates when `up` is parallel to `forward`.

**Rule.** Choose the up-hint so it can never be parallel to forward: the palm normal when aiming by finger, the palm tangent when aiming by palm. For world-space beams, flip to `Vector3.forward` when `|dot(dir, up)| > 0.98`.

**Check.** Aim straight up and straight down; the ring must stay stable.

## Game types and lookups

### `MasterHand` does not resolve

`GetComponent<MasterHand>()` fails to compile or resolve, even though other core game types resolve unqualified.

**Cause.** Many core types (`Player`, `PlayerController`, `HealthObject`, `Pickup`, `Interactor`, `OptimizationManager`, `SkillShrine`, `ProgressionSlot`) really are in the global namespace of the game assembly, but not all of them. `MasterHand` is in `Alta.Character`.

**Rule.** Fully qualify `Alta.Character.MasterHand`. `MasterHandRoot` is the wrist joint; the static `GetFingerBonesFromRoot(root)` returns `[thumb, index, middle, ring, little]`. Never assume a core-sounding type is global.

**Check.** Recover the enclosing namespace from the decompile before referencing any type (see build, reverse engineering and file scanning (see `traps/build-and-reverse-engineering.md`)).

### A typed `foreach` over `Player.AllPlayers` does not compile

A `foreach` over `Player.AllPlayers` with a typed loop variable does not compile, or binds the wrong type.

**Cause.** The roster is `HashSet<IPlayer>`, and `IPlayer` lives in a namespace whose **last segment is `Player`**, colliding with the global `Player` class.

**Rule.** Iterate untyped: `foreach (object entry in Player.AllPlayers)` and cast with `as Player` inside.

**Check.** Roster population itself is sound: `AllPlayers.Add(this)` runs in `Player.Initialize()` on every peer.

### `PlayerController.Health` is always null

Reading a property like `PlayerController.Health` returns null on every retry.

**Cause.** `PlayerHealth` is a component on a **child** GameObject (under the player's static controllers), not a property on the controller in that window. A probe that relied on the property returned no data after 16 failed attempts over 32 seconds.

**Rule.** Use `playerRoot.GetComponentInChildren<PlayerHealth>()`. Give runtime bindings a long retry window and log **every** attempt, not just the first three.

**Check.** A hierarchy dump of the player rig shows where the component actually hangs.

### `GetComponentInParent` returns null from a switched-off object

A lookup from a cloned, inactive object returns null for a component that is plainly on a parent.

**Cause.** In Unity 2020.3, `GetComponentInParent` skips inactive objects, and there is no include-inactive overload.

**Rule.** Look up before deactivating, walk `transform.parent` yourself, or use a static handle; for the menu's `LocalNetworkScene` use `NetworkSceneManager.Current`.

**Check.** Null-check the lookup on the inactive clone in a probe.

## UI takeovers and gates

### A UI takeover works for about 15 seconds, then stops

A UI takeover "does nothing", but only after a delay: it appears to work for about 15 seconds.

**Cause.** The takeover silenced an inert sibling component and subscribed to an event nothing raises, while a separate guard (a snap-back timer) masked the still-live native behaviour for its duration.

**Rule.** Take over the component that actually receives the input (the interface implementation), not a same-GameObject sibling of a familiar type. Never let a guard timer mask a defect: verify the takeover **after** the guard expires.

**Check.** Log the count of persistent listeners you silenced and the component type you subscribed to. A count of zero means you targeted the wrong component.

### Turning off one feature stops every other server event

A user turns off one cosmetic feature (toasts) and every **other** server push event silently stops working too.

**Cause.** The push handler opened with `if (!Toasts) return;` **above** the JSON parse, so the knob discarded frames before anything looked at the event type.

**Rule.** A feature knob must gate only its own feature. Parse first, dispatch by event name, then consult the knob inside the branch that owns it.

**Check.** With the knob off, confirm a different event type still reaches its handler; log at the parse boundary.

### A feature behind a gate never becomes reachable

A whole feature behind a deferral gate is unreachable.

**Cause.** The gate waited on a loading spinner backed by Alta's dead cloud backend, so it could never complete.

**Rule.** Give every gate a poll timeout, and make sure the feature opens on **every** completion path, the timeout path included.

**Check.** Run with the dependency unavailable and confirm the feature still appears.

## The quick access wheel

The techniques are on quick access bubbles (see `client/quick-access-bubbles.md`).

### A custom toggle bubble is always lit

A custom toggle bubble in the VR radial menu always renders lit, regardless of state.

**Cause.** `QuickAccessMenuBubble.UpdateContent` calls `UpdateActive(content.IsValid)`: it passes `IsValid`, not `IsActive`. `IsActive` is consumed only by icon-prefab components that an icon-less custom toggle does not have.

**Rule.** Postfix `UpdateContent`, read the bubble's private `content` field to bind bubble to action, and re-invoke the private `UpdateActive(bool)` with your real state. Guard against the re-entry this causes.

**Check.** Read the decompiled `UpdateContent` body (the call site is explicit), then toggle live and watch the orb material.

### Custom wheel orbs render blank

Custom wheel orbs render blank or invisible.

**Cause.** `QuickAccessMenuBubble` instantiates whatever `GameObject` sits in the action's private `prefab` field, at 0.4× scale. A null prefab **is** the blank-icon bug.

**Rule.** Every action factory must set `prefab`. The cheapest correct fix is to borrow one off any native action found in the controller's existing `quickAccessMenus` array.

**Check.** Reflect the private field after construction and assert non-null.

### A sibling toggle stays lit after you press its partner

After pressing one wheel toggle, a sibling toggle stays lit even though pressing one unset the other.

**Cause.** Two toggles were different views of one integer (Low Shadows and No Shadows over a single `shadows` int) and only the pressed bubble repainted.

**Rule.** Repaint the whole toggle registry on every flip: each flip calls a `PaintAll()` over the whole registry, not just the pressed control.

**Check.** Press one while the sibling is lit and watch the sibling go dark without closing the page.

### A cached bubble repaints the wrong orb after changing pages

A cached bubble reference repaints the wrong action's orb after navigating between wheel pages.

**Cause.** Wheel bubbles are recycled between pages, so a stored reference may be showing a different action by the time you repaint.

**Rule.** Before painting, re-check the bubble's own private `content` field with `ReferenceEquals` against your action; if it moved on, unbind rather than paint.

**Check.** Navigate away and back, flip a toggle, and look for a stray highlight elsewhere.

### Only one hand's wheel page repaints

A per-controller UI registry only repaints one hand's page.

**Cause.** There are two `QuickAccessMenuController`s, one per hand. Clearing the toggle registry inside `Build()` left the repaint reaching only whichever page was built last.

**Rule.** Do not clear the toggle list on rebuild; dedupe injection per controller instance with a `HashSet` of controllers.

**Check.** Open the page on both hands and flip a toggle; both must repaint.

### Blank icons and dead server commands at the same time

Two unrelated-looking bugs (blank icons, and dead server-triggered commands) trace to one cause.

**Cause.** Mutating a shared, project-wide `QuickAccessMenuAction` **ScriptableObject asset** in place poisons it for every consumer for the rest of the process.

**Rule.** Never mutate a shared `QuickAccessMenuAction`. Append new root actions to `quickAccessMenus[]` by reference: that is safe, and it inherits native wheel changes for free. Fork or mutate only when custom icons or altered entries on an existing action are genuinely required.

**Check.** Structural: in review, look for direct field writes on a native action instance.

## The tablet

See tablet pages (see `client/tablet-pages.md`).

### `Window.ShowTextPanel` and `Window.ShowOptions` throw

`Window.ShowTextPanel` and `Window.ShowOptions` throw a null reference on the native tablet.

**Cause.** Those public methods' `simpleTextPanel` and `optionsPanel` references are unwired on this window.

**Rule.** Inject real `Panel` components into `Touch Screen/Components/Pages`, populate them by **cloning** native buttons and text, call the public `MapButtons()`, and drive `Window.SwitchToPanel`.

**Check.** A runtime hierarchy dump of the summoned tablet shows the unwired references.

### A failed call still runs the next step, or a page spins forever

A tablet action whose API call you made fail still runs its next step (the menu says "reported" regardless), or a tablet page sits on its spinner forever.

**Cause.** `Window.ShowLoadingForTask(Task)` swallows the task's exception, so a faulted answer never stops the caller. A page that first awaits a call which rethrows on Alta's dead API (`RecentPlayersPage.GetRecentPlayersList` awaits `FriendshipManager.GetFriends()`) wedges behind the spinner. Verified live.

**Rule.** Change a page's behaviour by prefixing its button handler, not by failing the API it calls. Answer every call a page awaits with real or empty data; never let one throw.

**Check.** Make the call fail and watch whether the page's next step still runs.

### The Social Tablet stops responding after the first poke

The Social Tablet stops responding to every touch after the first poke.

**Cause.** `Destroy` is deferred. A clone that `MapButtons` already registered leaves a dead key in the touch map, which kills the tablet's touch coroutine on the first poke. This is research only, from the decompile; it has not been confirmed live.

**Rule.** Never `Destroy` a tablet clone the touch map can see. Build a clone only once its spot is chosen; otherwise `DestroyImmediate` it.

**Check.** Poke several buttons after a page rebuild.

## Nameplates, menus and rejoining

### A friend who rejoins keeps a white name

A friend who rejoins beside you keeps a white name until death, distance or a relog.

**Cause.** `ShowNames.NameBoardHandler` copies `FriendshipManager.IsFriend` into its own `isFriend` when it is created and ignores the change event until `hasSpawned`. A handler made before your friend mark lands stays white. Some handlers belong to `PlayerProxy` objects whose `player` is null, and they throw (a null reference once per run) if touched.

**Rule.** Postfix the handler's `Activate` and call its own `UpdateFriendship`; skip handlers whose `player` is null. `Activate` has Unity internal calls, so a desktop-CLR probe cannot apply this patch (Mono can).

**Check.** Rejoin beside a friend: the name turns green at once. Verified live.

### The hello after a rejoin is never answered

A client mod that sends its hello "once the player is ready" gets no answer after a rejoin; every retry in a short window goes unanswered.

**Cause.** On a rejoin, the client's `Player.Current` still points at the previous session's player, so a readiness check passes at join approval, before the server has spawned the new player, and the server ignores a hello before spawn (see a custom handshake sent at join is ignored (see `traps/networking-and-integration.md`)). Good joins were confirmed 6.5 to 10 s after spawn; 6 retries 5 s apart could all go unanswered. Verified live.

**Rule.** Remember the player object seen before the rejoin and wait for a DIFFERENT one, not for `Player.Current != null`, with a long fallback (45 s worked). A long back-off schedule (2.5, 2.5, 5, 10, 15 s) also worked.

**Check.** Rejoin the same server twice in one process; the handshake must complete both times.

### Going back to the main menu turns the screen black

After a disconnect, kick, server restart or the leave orb, the screen goes black. The world is still audible and walkable, and no menu ever appears.

**Cause.** The native menu leg of `StopCurrentModeAsync` awaits `UserApiClient.RefreshLoginAsync` → `LowLevelApiClient` → a real HTTP call to Alta's dead web API, which throws after its retries and kills the `async void` chain between `ApplicationManager.StartReload()` and `AltaSceneManager.ReturnToMainMenuAsync()`. The online `UserApiClient` is what runs here, even under `/force_offline`. It went unnoticed because [TavernLib](https://github.com/ModdingTavern/TavernLib)'s leave-orb patch quits the game first (next entry).

**Rule.** Either answer `RefreshLoginAsync` locally with a completed task (a prefix; the menu fades itself in), or own the sequence: `StopCurrentModeAsync("return to menu", false)` as teardown only, then `StartReload()` → `ReturnToMainMenuAsync()` → `FinishReload()`, with a fade-in on `PlayerController.Current.ScreenFader` as insurance. `StopCurrentModeAsync` is not safe to call twice (it nulls `currentMode` after an await): latch it. On a faulted teardown, log and stay put rather than swap scenes blind.

**Check.** Leave a server, land on the menu with its boards, and rejoin in the same process. The own-the-sequence version is verified live. See main menu and boards (see `client/main-menu-and-boards.md`).

### Eating the leave orb closes the game

Eating the wrist wheel's return-to-menu orb closes the game cleanly (`Preferences Saved!`, no crash, nothing game-side in the [MelonLoader](https://github.com/LavaGang/MelonLoader) log).

**Cause.** The launcher-installed client copy of `Plugins\TavernLib.dll` prefixes `ReturnToMainMenuAction.LetGoValid` with `QuitOnMenuReturn` (clear the orb, stop the mode, `ExternalOnApplicationQuit`, return false). It is unconditional, with no config.

**Rule.** If your mod makes the menu usable, unpatch exactly that prefix (`Harmony.Unpatch` on that one method, matching method name `QuitOnMenuReturn` or declaring assembly [TavernLib](https://github.com/ModdingTavern/TavernLib)) and leave every other [TavernLib](https://github.com/ModdingTavern/TavernLib) patch alone. Re-check on every `GameModeManager.ModeChanged`: [TavernLib](https://github.com/ModdingTavern/TavernLib) is a MelonPlugin and may patch after your `OnInitializeMelon`. The orb is only eatable inside a started mode, so a strip on mode start always lands first.

**Check.** `Harmony.GetPatchInfo` on `LetGoValid` lists no [TavernLib](https://github.com/ModdingTavern/TavernLib) prefix after a mode start; eat the orb and land on the menu. Verified live.

## Logs, deploys and preferences

### Deploying a rebuilt DLL fails with a mapped-section error

Deploying a rebuilt mod DLL fails or partially succeeds, with an error naming a mapped section.

**Cause.** A running game keeps the DLL memory-mapped.

**Rule.** Deploy scripts must refuse to copy a client DLL while the game is running.

**Check.** Try the copy with the game up and read the error.

### The log from an incident is gone

Logs from an incident are gone when you go to investigate.

**Cause.** `MelonLoader\Logs\` rotates. It keeps the last 10 starts by NAME sort, and the date in the name is not zero-padded, so `26-10-6_*` sorts before `26-9-29_*` and the newest month's logs are deleted first. [LemonLoader](https://github.com/LemonLoader/MelonLoader) on the Quest rotates the same way, logcat drops old lines, and exceptions inside game code there often reach only the game's own `files/Logs/ErrorLogFile.csv` (it appends, and rotates into `Logs/Archives/`); the game writes nothing to logcat.

**Rule.** Copy the log out of `MelonLoader\Logs\` immediately after any live run that produced something interesting. To keep one log per start, take `Latest.log` straight after the game closes, before the next start. On the Quest, pull `Latest.log` plus the `ErrorLogFile.csv` rows from that start's first second onward after EVERY start.

**Check.** List the log directory and compare timestamps against your run; each pulled `Latest.log` opens with that start's timestamp.

### The client stalls or goes black and the loader log is empty

The client stalls or goes black and `MelonLoader\Latest.log` shows nothing.

**Cause.** Game-side async failures never reach the [MelonLoader](https://github.com/LavaGang/MelonLoader) log. The game logs through NLog to `%APPDATA%\A Township Tale\Client\logs\unity-log.csv` (for a server started from the [Server launcher](https://github.com/ModdingTavern/TavernLauncher), `Servers\-1\Logs\logs\unity-log.csv` under its folder). An `async void` chain that dies leaves its stack only there.

**Rule.** For any client stall, read `unity-log.csv` as well as the loader's `Latest.log`, and log each leg of your own multi-step sequences to the loader log.

**Check.** Search the CSV for the unhandled stack at the time of the stall. Verified live.

### A preferences watcher test never fires, or a hand edit is lost

An offline test that edits a MelonPreferences file never sees `OnEntryValueChanged`, while in the game the same edit lands. Or a hand edit made right after the game saved is silently lost.

**Cause.** [MelonLoader](https://github.com/LavaGang/MelonLoader) 0.7.3's `Watcher` calls `BeginInit()` after starting its `FileSystemWatcher` and never `EndInit()`, so under the .NET Framework it never raises. The game's Mono `System.dll` has an empty `BeginInit` and a `DefaultWatcher` that polls every 750 ms, so in game it works. It skips the one event after its own save (`File.IsSaving`), so a hand edit within about a second of a save is dropped. A reload goes through `Entry.Load` → the `Value` setter, so `OnEntryValueChanged` fires and the log says `MelonPreferences Loaded from <path>`. The watcher runs off the main thread. This comes from the decompile plus an offline probe under Mono.

**Rule.** Test watcher behaviour under Mono only. In a value-changed handler, only set a flag, and act on it in `OnUpdate`.

**Check.** With the game running, edit the file, wait over a second, and look for `MelonPreferences Loaded from` in `Latest.log`.

### Settings apply live and reset after a restart

Settings changed from an in-game mods UI apply live but come back reset after a restart; every change logs a `SaveToFile` exception.

**Cause.** `SaveToFile` writes the whole category. Tomlet, the TOML library [MelonLoader](https://github.com/LavaGang/MelonLoader) uses, cannot write a `[Flags]` enum value holding more than one flag (`"Ground, Water"`), so the save throws while the in-memory value stays set. Entries handled before the bad one are already in the shared TOML document, and the next save of any other category writes that half section to disk. Verified live.

**Rule.** One unwritable value breaks every save of its category. Wrap `SaveToFile` in try/catch and log "changed, but not saved" once per mod. Never ship a multi-flag enum entry.

**Check.** Read `UserData\MelonPreferences.cfg` after a change: the section should hold every entry. Read `MelonLoader\Latest.log` before concluding "values reset": here it was a failed save.

## Quest client traps

Two client traps are specific to the Quest build's IL2CPP runtime. The full list is on the Quest trap list (see `quest/quest-traps.md`), and the rules behind them are on IL2CPP rules for this game (see `quest/il2cpp-rules.md`).

### An injected override taking `bool` or `string` never runs

A class injected with [Il2CppInterop](https://github.com/BepInEx/Il2CppInterop)'s `ClassInjector` overrides a game virtual, and the game keeps calling its own base method. The only trace is an exception in the game's `files/Logs/ErrorLogFile.csv`, never in the [LemonLoader](https://github.com/LemonLoader/MelonLoader) log. Verified live: a settings drum that would not turn.

**Cause.** ClassInjector reads a game virtual's `bool` or `string` parameter as `Il2CppSystem.Boolean` or `Il2CppSystem.String`, so an override declared with a primitive or `string` never matches and the vtable slot keeps the game's method. Parameterless overrides match; interface slots are unaffected.

**Rule.** After `RegisterTypeInIl2Cpp`, write the vtable entry yourself (`UnityVersionHandler.Wrap(class).VTable`, a `VirtualInvokeData` pointing at your method). Read `ErrorLogFile.csv` whenever a Quest mod "does nothing".

**Check.** Log from inside the override and drive the UI: the line must appear and `ErrorLogFile.csv` must stay clean.

### The game exits the moment a Quest mod creates an object

The game exits silently the moment a Quest mod creates an object. A `FORTIFY: pthread_mutex_lock called on a destroyed mutex` or a SIGSEGV right after is only the teardown (Wwise's I/O thread), not the cause.

**Cause.** `new` of a game type, an `Il2CppReferenceArray` built from a size or a managed array, or the game's `StreamWriter` or `StreamReader` through the [Il2CppInterop](https://github.com/BepInEx/Il2CppInterop) proxy ends in native `exit()` on UnityMain. The underlying cause is not pinned down (the native constructor is plain).

**Rule.** Never construct game types from a Quest mod (`new GameObject`, meshes, textures, materials and value types are fine; the full allow list is on the Quest trap list). Reuse instances the game made (for example, take over an existing settings-panel entry instead of making one). Keep self-tests that build game streams out of the Quest build.

**Check.** Put breadcrumb logs to logcat around the call; the last crumb before the exit names the constructor.


---

# Build, reverse engineering and file scanning

File: `traps/build-and-reverse-engineering.md`

Traps in compiling, decompiling and searching.

Almost every trap on this page is a way a search says no when the answer is yes, or a build fails for a reason that has nothing to do with your code. The dangerous part is not the wrong answer itself but the decision built on it, so read the whole page once before you rely on a negative result. The method these traps protect is taught in reverse engineering the game (see `setup/reverse-engineering.md`), runtime probes (see `setup/runtime-probes.md`) and the PC build environment (see `setup/pc-environment.md`).

## Searching logs, DLLs and file trees

### Grepping a log shows a stale block or stops with "binary file matches"

**Cause.** One stray non-UTF8 byte anywhere in the stream flips GNU grep into binary mode, and it suppresses matching lines from then on. A correctly booted server reads like a failed one, and a stale block can talk you into redeploying and restarting a healthy server.

**Rule.** Always pass `-a` when you grep any log, container log or server log.

**Check.** Re-run with `-a` and compare line counts and timestamps against the raw log tail.

### A byte scan of a managed DLL finds type names but no string literals

**Cause.** Metadata identifiers live in the `#Strings` heap as UTF-8. String literals live in the `#US` heap as UTF-16LE. An ASCII scan with `grep -a` or `strings` never matches a literal, so it can tell you that strings you compiled in never made it into the build.

**Rule.** Never conclude a string literal is absent from a managed DLL by byte scanning. Decompile the containing type (`ilspycmd -t <Type> <dll>`) and read it. Byte scanning is valid only for identifiers. If you must use `strings`, pass `-el` for 16-bit little-endian.

**Check.** In the same file, scan for a type name you know is present (found) and a literal you know is present (not found). If the second one comes back empty, your scan is blind to literals.

### A pipeline reports every term absent, including ones certainly present

**Cause.** In `strings -a file.dll | grep -F term`, `strings` was not installed in that shell. The pipeline swallowed the missing-binary error and grep matched an empty stream, which looks exactly like a real negative. It can stack with the UTF-16 trap above, so two independent bugs produce one believable wrong answer.

**Rule.** Run the first stage alone and confirm it produces output before you trust a downstream negative. Run `command -v <tool>` first.

**Check.** Exactly that: first stage alone, non-empty output, then the full pipeline.

### A PowerShell recursive scan finds nothing, but `ls` finds the file

**Cause.** `Get-ChildItem -Recurse` with `-Include`, or piped into a `Where-Object` name filter, sometimes returns cleanly with no results for a file that is definitely present. The mechanism is unknown and unproven, but the behaviour is repeatable. The scan is well formed and raises no error, so the empty result reads like a real negative.

**Rule.** To establish that something is not present, use POSIX tools (`ls`, `find`, `grep -rl`), which fail loudly. Use PowerShell recursive scans only to confirm presence. Treat "no hits" on anything you expected as unverified until a second, structurally different tool agrees.

**Check.** Re-check with Bash `ls` or `find` before any negative becomes load bearing.

### A name is missing from the decompile, so you conclude it does not exist

**Cause.** The whole-assembly decompile (about 462,000 lines) contains code only. Unity asset names, prefab wiring, ScriptableObject contents, shaders, materials, stat names and item names all live in scenes and Addressable bundles outside the assembly.

**Rule.** A negative grep of the decompile proves nothing about asset-side data. Two instruments do see that layer. One is a runtime hierarchy and renderer dump. The other is a static parse of the shipped level and asset files: dumping `level0` to `level8` with path, layer, active flag, position and components finds `Overview Camera` and `Stat Bars` in levels 4 to 6, and the same parsing decoded a prefab's NetworkTransform `isIncludingScale` flags. A static dump shows what ships, not what the running game instantiates or renames, so use a probe for runtime state. Or avoid names entirely and bind to component types.

**Check.** Grep the decompile for six names that community mods bind to: `Overview Camera`, `Grass LO Group`, `_Grass_`, `VR Head (eye)`, `Stat Bars`, `VR Player Character`. All six return zero hits and all six are real. The same goes for the stat `luminosity`: absent from the decompile, and a real stat with range 0 to 15.

### A game type compiles for `Player` but not for another type you assumed lived beside it

**Cause.** Many core game types (`Player`, `PlayerList`, `PlayerController`) are in the global namespace of the game assembly, but not all of them. A whole-assembly decompile does not show the enclosing namespace on the line your grep lands on.

**Rule.** Recover the namespace mechanically before you reference the type: `awk 'NR<=LINE && /^namespace /{ns=$0} END{print ns}'` over the full decompile, with `LINE` set to the grep hit. Fully qualify `Alta.*` types instead of adding `using Alta.*`, because those namespaces contain short names that collide with global-namespace types. `Alta.StatSystem.Stat` versus `Alta.Achievements.Stat` is the classic pair.

**Check.** Run the awk recovery on the grep line number, then compile.

### `ilspycmd -l` finds no method, so you conclude the method does not exist

**Cause.** `-l` lists types only (`c`, `i`, `s`, `d`, `e`). It never lists methods.

**Rule.** For method-name searches without a full decompile, walk `TypeDef` and `MethodList` with [dnfile](https://github.com/malwarefrank/dnfile). Otherwise decompile the whole assembly and grep that. If the walk stalls on a large game assembly, read the raw index values as in A metadata reader stalls for minutes (see `quest/quest-traps.md`).

**Check.** Full-decompile and grep, then compare with the `-l` output.

### A string literal suggests a method exists, and it cannot be found or called

**Cause.** The strings were leftovers from a removed backend command surface, not evidence of a callable API.

**Rule.** Confirm the actual declaration and its call sites, not just a literal match, before you design around a guessed API shape.

**Check.** Search for method declarations, not strings.

### A system is written off as "built, unwired" and turns out to be live

**Cause.** A metadata scan for method declarations says nothing about call sites. The per-player instance system (`ATT.Domains`) was declared unwired on the strength of such a scan. It runs the live tutorial.

**Rule.** Walk the IL for call sites (or build a per-method calls index), or say plainly that you did not check. A prefab or scene object missing from your own catalogue is a gap in the catalogue, not proof of absence.

**Check.** Find at least one call site, or state that none was searched for.

### A fix built from a kit's source behaves differently from what users run

**Cause.** A published kit's source was newer than its shipped DLL: two commands present in the source were absent from the DLL.

**Rule.** Decompile the shipped DLL and diff it against the source before you patch.

**Check.** Run [ilspycmd](https://github.com/icsharpcode/ILSpy) on the DLL and grep for the members you rely on.

### A DLL named after the community launcher seems to implement a game feature

**Cause.** `themoddingtavern.dll` is byte-identical to `Root.Township.dll` (md5 `136d2c80a54402b70f37c380c0049e58`, 8,543,744 bytes). It is the patched game assembly under another name, shipped in the launcher's patch payload (client and server patch folders up to 1.8.3, one shared `Patch\` from 1.8.4) and copied into `Managed\`. It references everything the game does, so a type reference in it says nothing about [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher): a WebSocket console type referenced there is the game's own, not a launcher-side console fix.

**Rule.** Hash any suspected mod DLL against `Root.Township.dll` before treating it as its own artifact. The actual launcher mod is `TavernLib.dll` (`TavernLib.Tavern : MelonPlugin`), the [TavernLib](https://github.com/ModdingTavern/TavernLib) library. Hash that one too, never size-match it: the same file name is recorded at 30,720 bytes in a 1.7.2-era server package and at about 133 KB in a later one, and the file changed across launcher versions (hash `dfb47c76` to `677b0b1b`). On any of those builds it is small enough to decompile whole rather than piecemeal.

**Check.** `md5sum` both files.

### A new runtime probe is written for a question already answered

**Cause.** Probe outputs written to the game's own `UserData` folder, not a temp directory, survive between runs, and they are easy to forget. Kept, they become the only record of what the decompile is structurally blind to: a material and shader census (49,345 enabled renderers, 763 distinct shared materials, 121 shaders ranked by distinct-material count), the 32-layer table, a 1,346-entry prefab registry with names and hashes, real hierarchy dumps of an outdoor chunk and the player rig, and camera and input censuses.

**Rule.** Keep every probe output in one archive, and grep it before you write any runtime probe. Worked example: "what is the ambient grass" looked like it needed a fresh headset session, and the archived render census already named both foliage shaders while the asset census ruled out a foliage layer.

**Check.** Grep the archive for the terms you were about to probe for.

### A decompile cache you relied on is gone

**Cause.** Decompile caches live in volatile temp folders, and one (about 462,000 lines for the whole game assembly) can be gone within weeks of building it.

**Rule.** Grep the cache before you re-decompile, never put a temp file on a plan's critical path, and if the cache is gone, re-run the decompiler (about two minutes, run it in the background) instead of guessing. One `grep -n` over the single-file whole-assembly decompile answers almost any "does type X exist, what is its signature" question in seconds.

**Check.** `ls` the cache directories before you plan around them.

### A metadata base-type walk loops forever or names the wrong base at `System.Object`

**Cause.** In [dnfile](https://github.com/malwarefrank/dnfile) 0.18 a null coded index has `row_index` 0, and `.row` then indexes Python's `-1`: the last row. Flags are objects, not ints.

**Rule.** Test `row_index` before reading `.row`. Read flag booleans (`.mdPublic`, `.fdPublic`, `.tdPublic`, `.mdStatic`); `int()` on a flag fails.

**Check.** Walk the base chain of a type that derives directly from `System.Object`. It must stop there.

## Compiling against the game

### `csc` reports CS2001 for files that exist, or for files you never named

**Cause.** `csc` was invoked from Git Bash. MSYS path conversion rewrites `/nologo` into `C:/Program Files/Git/nologo` and every `/r:<path>` into a bogus source path. The phantom errors point at valid source, which makes this slow to debug.

**Rule.** Always run `csc.exe` from PowerShell with native `C:\...` paths and the `&` call operator. Never from Git Bash.

**Check.** Re-run the identical argument list from PowerShell and watch the errors vanish, or echo the arguments as the shell sees them and look for `/nologo` turned into a path.

### CS1703 names assemblies your command line never mentions

**Cause.** Without `/noconfig`, csc reads its default response file and auto-references the Framework's own `System.dll` and `System.Core.dll`, which collide with the game's copies in its Managed folder.

**Rule.** Always pass `/noconfig` together with `/nostdlib+`.

**Check.** Add `/noconfig` and rebuild.

### csc fails with "The filename or extension is too long"

**Cause.** In a build of about 54 source files, long absolute source paths (a deep scratch folder) pushed the csc command line past the Windows limit. It fails before compiling anything.

**Rule.** Copy the sources to a short folder (for example `%TEMP%\<short>`) and build there. A csc `@response` file should avoid it too, but that is not verified.

**Check.** The same sources build from the short path.

### CS0118 on `Harmony`, CS0104 on `Module`, or an error on `Priority.First`

**Cause.** The Managed references carry a `Harmony` namespace, so under `using HarmonyLib;` a bare `Harmony` is CS0118. `Module` is declared in both `System.Reflection` and `Alta.Console` (CS0104). Inside a `MelonMod`, `Priority` resolves to [MelonLoader](https://github.com/LavaGang/MelonLoader)'s own int property, not `HarmonyLib.Priority`. csc reports declaration errors first and binds no method bodies until they are gone, so one of these can hide every later error.

**Rule.** Spell out `HarmonyLib.Harmony`, `HarmonyLib.Priority.First` and `Alta.Console.Module`, or alias them. A related C# 5 trap: a struct constructor that assigns auto-properties fails with CS0188 or CS0843 until it chains `: this()`.

**Check.** A clean `/warn:4` build, then grep the source for bare `Harmony`, `Priority.` and `Module` tokens.

### CS0619 on the five-argument `harmony.Patch`

**Cause.** The game's [HarmonyX](https://github.com/BepInEx/HarmonyX) marks the five-argument overload `harmony.Patch(original, prefix, postfix, transpiler, finalizer)` as `[Obsolete(..., true)]`.

**Rule.** Pass all six arguments. The sixth, the IL manipulator, is `null`.

```csharp
harmony.Patch(original, prefix, postfix, null, null, null);
```

**Check.** The build compiles at `/warn:4` with no CS0619.

### A mod subscribes to game events by reflection and never receives one

**Cause.** Under the game's Mono, a handler bound with a relaxed signature (compatible, but not exact) fails silently. The mod loads cleanly and nothing logs an error.

**Rule.** Build the delegate with exactly the event's delegate type and parameter types, and assert in a boot self-check that the subscription is in place.

**Check.** Fire the event once on a test server and log its receipt.

### You assume modern C# is impossible because the loader says net35

**Cause.** Two separate constraints get conflated. The net35 runtime is real: [MelonLoader](https://github.com/LavaGang/MelonLoader)'s own startup log prints `Game Type: MonoBleedingEdge`, `Runtime Type: net35`, Unity 2020.3.23f1. C# 5 is a language level, and it is not imposed by the runtime. It falls out of the .NET Framework `csc.exe`, for which C# 5 is the ceiling, not just the default, so that compiler cannot raise it. A higher level needs a Roslyn compiler (the .NET SDK's csc, or MSBuild) against the same references. Most modern C# is compiler sugar that lowers to IL that net35 runs fine; only features that need new types (async and await, `ValueTuple`, `Span`) are really runtime-gated. Separately, third-party community mods on the same loader and game build ship `net472` with C# 11 and 12, and [MelonLoader](https://github.com/LavaGang/MelonLoader) ships both `net35\` and `net472\` reference folders.

**Rule.** Treat the net35 runtime as real, but do not treat C# 5 as forced. The only path proven on this game is C# 5 against [MelonLoader](https://github.com/LavaGang/MelonLoader)'s `net35` references. Raising the language level against those same references is the low-risk experiment; raising the whole target to `net472` is the bigger one that community mods suggest works.

**Check.** Research only. Raising the target is not verified live, so treat `net472` as promising, not as the current answer. The test is one mod, one raised setting, loaded once, then read the loader log for a load failure.

### A standalone exe links against the game's Newtonsoft and throws `FileLoadException 0x8013141A`

**Cause.** The game's `Newtonsoft.Json.dll` is a patched netstandard2.0 build whose strong name no longer validates under a plain .NET Framework host.

**Rule.** Reference [MelonLoader](https://github.com/LavaGang/MelonLoader)'s own net35 copy (same `JsonConvert` surface, correctly signed), and copy both it and `MelonLoader.dll` to sit beside the compiled `.exe`. A compile-time reference alone is not enough.

**Check.** Run the exe and confirm there is no `FileLoadException` on the first `JsonConvert` call.

### A trimmed build profile still ships the subsystem it was meant to omit

**Cause.** The source glob is recursive (`*.cs` everywhere) while the exclusion list matches on file name only. Naming a folder excludes nothing, so every file of the excluded subsystem has to be listed. A subsystem you meant to keep private, such as an admin HTTP listener, ships in the DLL you hand out.

**Rule.** Enumerate every file, subdirectories included. Better, assert on the produced assembly (type presence) instead of trusting the source list.

**Check.** Run `ilspycmd -l c` on the trimmed output and confirm the excluded types are absent, and check the module list in the boot log.

### Two copies of one mod cannot both be checked in one PowerShell process

**Cause.** When one script builds two copies of a mod (a commented dev copy and a stripped public copy), the second check fails with "API restriction: the assembly has already loaded from a different location". `ReflectionOnlyLoad` refuses a second assembly with the same identity in one AppDomain.

**Rule.** Build and check each copy in its own PowerShell process.

**Check.** Each process reports its own checks green.

### A reflection-heavy PowerShell probe is refused as "malicious content"

**Cause.** A script that `LoadFrom`s the game DLLs and invokes members by reflection is flagged by Windows AMSI in the PowerShell script host before it even parses.

**Rule.** Do not fight the script gate. Compile the same probe as a small C# exe with the Framework csc (`/target:exe`, no `/nostdlib`, add `UnityEngine.CoreModule.dll` when `Root.Township` types are touched) and hook `AssemblyResolve` at `Managed\` and `MelonLoader\net35\`. That is the shape an offline suite has anyway (see offline check suites (see `testing/offline-suites.md`)).

**Check.** The exe runs where the script was blocked.

### `python` fails or does nothing on Windows

**Cause.** A bare `python` is the System32 App Execution Alias stub, not the real interpreter with your packages installed.

**Rule.** Use `py -3`.

**Check.** `py -3 -c "import dnfile; print(dnfile.__file__)"`.

## Shells, encodings and line endings

### A captured decompile is unreadable, or Node's `JSON.parse` throws on a file PowerShell wrote

**Cause.** PowerShell `>` redirection writes UTF-16. `Out-File` and `Set-Content -Encoding utf8` write a BOM.

**Rule.** Capture decompiler output with an explicit encoding, and write JSON for Node without a BOM (or strip a leading BOM on read):

```powershell
(& $ilspy -t Type $dll) -join "`n" | Out-File out.cs -Encoding ascii
[IO.File]::WriteAllText($p, $s, (New-Object Text.UTF8Encoding($false)))
```

**Check.** Hexdump the first three bytes and look for `EF BB BF`, or look for interleaved nulls.

### A PowerShell build script fails with a parse error far from the bad line

**Cause.** A smart quote or a typographic dash inside a double-quoted string, in a UTF-8 file without a BOM, is read by Windows PowerShell 5.1 as cp1252 and ends the string early.

**Rule.** Keep `.ps1` files ASCII. Related 5.1 traps: embedded double quotes inside a here-string passed to a native exe get split into separate arguments by 5.1's native argument marshalling, so keep commit messages free of quotes; and `Invoke-WebRequest` needs `-UseBasicParsing` in non-interactive sessions.

**Check.** Scan the file for non-ASCII bytes. A clean parse is the check.

### A regex or Windows path written through a script matches nothing

**Cause.** An unquoted Bash heredoc (`<<EOF`) collapses `\\` to `\` and eats `\$`, so C# paths, Python fed to `python -`, and regex source written through it lose backslashes. A replacement silently does nothing, or a literal character appears where an escape was written. Some editor write paths also turn `\uXXXX` escapes into the literal character.

**Rule.** Patch backslash-heavy text with an exact-string edit, or use a quoted delimiter (`<<'EOF'`). For big Python patches, write the script to a file and run it, and build special characters with `chr()` or `String.fromCharCode(...)` instead of typed escapes.

**Check.** After every write, grep the written file for the exact escape you meant.

### An awk rewrite in Git Bash turns a CRLF file into LF

**Cause.** Git Bash's gawk strips carriage returns on input unless told otherwise.

**Rule.** Use `awk -v BINMODE=1` for rewrites that must keep CRLF.

**Check.** `file <path>` still reports CRLF after the rewrite.

### Git Bash counts CRs in an LF file, or lists a zip as empty

**Cause.** Git Bash's `grep -c $'\r'` miscounts on these files: it counted 229 CRs in a file that `git ls-files --eol` showed as `w/lf`. Git Bash's GNU `tar` cannot read a zip at all ("does not look like a tar archive"), and an empty listing reads like an empty archive.

**Rule.** Ask git for line endings (`git ls-files --eol <file>`) or count `\r\n` in a real language. List or extract zips with Windows' own `/c/Windows/System32/tar.exe` (bsdtar), the same tool that builds them.

**Check.** Cross-check with the other tool. The two answers must agree before you act.

## Startup-script probes

These traps apply to probes run as [UnityExplorer](https://github.com/sinai-dev/UnityExplorer) startup scripts. The probe method itself is on runtime probes (see `setup/runtime-probes.md`).

### A startup script dies with CS1039 on a valid line, but compiles offline

**Cause.** `ConsoleController` does `Input.Text = File.ReadAllText(startup.cs)` and then `Evaluate()`, and the console `InputField` has `characterLimit 16000`. The script is silently truncated mid-string before the compiler sees it, giving `CS1039 Unterminated string literal`. Offline `csc` has no such cap, so this stays invisible until the first live run.

**Rule.** Keep `startup.cs` under 16000 characters, and make the deploy step refuse to ship an oversized one. For a larger body, ship a small bootstrap that reads the body from a sibling file and calls the second overload `ConsoleController.Evaluate(string input, bool supressLog = false)` by reflection. That overload compiles its argument directly and never touches the InputField. Defer the call one frame through `Application.onBeforeRender`, so the body compiles outside the `Evaluate()` call that is running the bootstrap.

**Check.** Count the characters in the file before launching.

### Only one script in the Scripts folder ever runs

**Cause.** By design: [UnityExplorer](https://github.com/sinai-dev/UnityExplorer) auto-runs only `startup.cs`, and nothing evaluates the others.

**Rule.** Treat it as a feature. It makes the bootstrap and body split safe, and it lets you isolate a risky compile-linked reference in its own file, so a resolution failure cannot take the main script down. Park probe scripts outside that folder so nothing loads by accident.

**Check.** Rename a probe away from `startup.cs` and confirm it does not run.

### A probe needs a mouse click and cannot be operated in a headset

**Cause.** The game's VR input module eats the mouse. The [UnityExplorer](https://github.com/sinai-dev/UnityExplorer) overlay is visible but not clickable.

**Rule.** Probes arm themselves at startup. Never write one that needs a click.

**Check.** Read the probe for any UI interaction before the headset goes on.

### A material probe changes what it measures and allocates heavily

**Cause.** `Renderer.materials` instantiates a per-renderer copy of each material. `sharedMaterials` does not.

**Rule.** Use `sharedMaterials` only, in probes and in any hierarchy or material scan. Probes are read only.

**Check.** Grep the probe source for `.materials`.

### A probe leaves no output file and you cannot tell why

**Cause.** Silent early returns such as `if (dockType == null) return;` leave no breadcrumb. You cannot tell whether the probe failed to run, failed to resolve a type, or ran and found nothing.

**Rule.** Always write the output file, with the bail reason in it. Leave a breadcrumb at every bootstrap loader step, so a failure can be diagnosed after the run without the in-game log.

**Check.** Make the probe's target deliberately unresolvable and confirm a file with a reason still appears.

### A probe round produces zero diagnostic lines about a gate that never opened

**Cause.** The telemetry sat below the threshold it was meant to diagnose, so a dead input silenced its own diagnostics, and a whole live run produced no usable data.

**Rule.** Under the debug flag, log the raw value unconditionally, above the gate, even when it is `0.00`.

**Check.** Force the gate closed and confirm the telemetry still prints.

### A long probe run captures only a fraction of its samples

**Cause.** The first raycast hit resolved to the player's own body, so the player root entered the dedup set and every later dwell returned early. Capture stopped after the first couple of samples while the session ran on for half an hour.

**Rule.** Dedupe on the dwell target, not on "root ever seen", and exclude the player's own hierarchy from hit resolution.

**Check.** Compare the last capture timestamp in the probe's own timeline log against the run length.

### A per-hand input probe logs only one hand

**Cause.** A single shared static `_nextLog` throttle. The left-hand step ran first each frame and used up the throttle budget, so the right hand logged exactly zero lines across thousands of samples.

**Rule.** Make log throttles per track before you trust any input probe.

**Check.** Count `[L]`-tagged against `[R]`-tagged lines. An exact zero on one side is the tell.

### CS0127, CS0029 or CS0136 from a probe fragment that looks fine

**Cause.** CS0127: the startup-script host is a void method body, so `return <expression>` is illegal. CS0029: `Application.onBeforeRender` is a `UnityEngine.Events.UnityAction`, not a `System.Action`, and Mono will not convert implicitly. CS0136: fragments are spliced ahead of the driver code, so a bare single-letter local (`var i = ...`) shadows one declared later. None of the three shows up until the script runs in the game.

**Rule.** Never `return` an expression in a probe fragment; log instead. Declare the handler as `UnityEngine.Events.UnityAction`. Ban bare single-letter locals in spliced fragments and have the builder reject them by regex. Then compile-verify offline: wrap the body in a class and build it with the Framework `csc` against the real Managed DLLs before launching.

**Check.** The offline `csc` round trip.

### Spliced code arrives HTML-escaped or with stray markdown fences

**Cause.** The code passed through an escaping transport. A single surviving entity is invisible in review and compiles to nonsense, which can waste a headset session.

**Rule.** Decode entities and strip fences at the splice or join step, and re-check there instead of trusting whoever wrote the fragment.

**Check.** Grep the assembled file for HTML entities and backtick fences.


---

# Tests and verification

File: `traps/tests-and-verification.md`

Traps in tests and in proving a change.

These traps are about proof: a suite that goes green, a probe that passes on the desktop, a status table that says "live". Each one is a way a check can pass without checking anything. The method they protect most is on offline check suites (see `testing/offline-suites.md`).

## Offline suites and stubs

### An addon passed its offline suite and its tab never appeared in the launcher

**Cause.** The offline stub for the registration function accepted arbitrary keyword arguments. The real function has no such parameter and raised `TypeError` at import, which the loader swallowed into a log file. No error showed anywhere in the UI. See also addon traps (see `launcher/addon-traps.md`).

**Rule.** Every stub must mirror the real function's signature exactly: the same required positionals, the same exact keyword set, no catch-all `**kwargs` unless the real one has one. Then a call the real API rejects also fails offline. In addition, once per addon, run the real entry point against the real cloned [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) modules with its data directory pointed at a scratch folder, before you call it done.

**Check.** That once-per-addon real-module run. Keep the committed suite stub-based for routine runs.

### Deleting a feature row shrank the feature set and no test noticed

**Cause.** The test derived its expected list from the same registry the production code reads, so a deletion shrank the expectation too.

**Rule.** Hardcode the list a given build ships as a literal array in the test file, independent of the registry, so a deletion fails the test.

**Check.** Delete a row and confirm the suite goes red.

### A permission key was unusable by every user and nothing reported it

**Cause.** The key had to exist in a list kept in a different codebase (for example a Discord bot's list of permission keys), and the check kept a hand-copied parallel list that drifted. The result is a 403 for everyone, with nothing reporting anything.

**Rule.** Have the offline check parse the other side's real file (pass the repo root in) instead of keeping a second source of truth.

**Check.** Add a key on one side only and confirm the cross-check fails.

### An offline suite left test rows in the real data file

**Cause.** The suite pointed one file of a pair at a temp directory (an orders file) and left the other half (the holds those orders reference) at its default. Every test order wrote a real hold into the live data file. Harmless on a dev box; on a live box it clobbers real holds.

**Rule.** Two files that are halves of one record (an order and its hold, a queue and its journal) are redirected together or not at all. Give the suite one helper that redirects the whole set, and assert at suite start that no configured path points inside the real data directory.

**Check.** Hash the real data directory before and after a full suite run. It must be unchanged.

## Desktop runtime versus the game

### Green on the desktop CLR, wrong in the game, or the reverse

**Cause.** Five measured differences between the desktop .NET runtime and the game's Mono:

1. [TavernLib](https://github.com/ModdingTavern/TavernLib) methods that touch protected game members throw `MethodAccessException` on the CLR (the library is built against publicized references). Mono allows the access.
2. [HarmonyX](https://github.com/BepInEx/HarmonyX) on the CLR cannot recompile a method that calls Unity internals ("ECall methods must be packaged into a system module", for example `SettingsPanel.Start` and `NameBoardHandler.Activate`). Mono can.
3. The MelonPreferences file watcher is dead on the CLR and live on Mono (see client mods and VR traps (see `traps/client-mods-and-vr.md`)).
4. RSA-2048 key generation takes 60 ms on the CLR, 2 to 7 s on the Unity editor's Mono, and about 1 s in the game.
5. Desktop Mono segfaults after a [HarmonyX](https://github.com/BepInEx/HarmonyX) probe's `Main` returns.

**Rule.** Run every suite and probe under both runtimes from the same exe. Apply internal-call patches in the Mono run only, and check their members on both. Print a `Self-check` line before `Main` returns and judge the Mono run on that line, not on the exit code.

**Check.** The same check count passes on both runtimes.

### A desktop probe fails to load game types before `Main` runs

**Cause.** The probe hooks `AssemblyResolve` in `Main`, but the class holding `Main` has static fields of game types, including the compiler's cached delegates for lambdas. They resolve when the class initializes, before `Main` installs the hook. Under Mono this fails reliably.

**Rule.** Keep `Main` in a class with no game-typed statics and no lambdas over game types, and do the work in a second class that is called after the hook is in place.

```csharp
static class Program
{
    static void Main(string[] args)
    {
        AppDomain.CurrentDomain.AssemblyResolve += Resolver.Resolve;
        Probe.Run(args);
    }
}
```

**Check.** Run the probe under Mono as well as .NET. Both must pass.

### A `x != null` branch goes one way in the probe and the other in the game

**Cause.** `UnityEngine.Object` overrides `==`: an object with no native side (an uninitialized `ScriptableObject` created in a probe) reads as null. And the Unity 2020 player build's `Object` has no `m_InstanceID`, so two live uninitialized objects (say two `Player`s made with `GetUninitializedObject`) are distinct only by reference.

**Rule.** In patch code, compare `(object)x != null` when you mean "have a reference". In test code, compare by reference.

**Check.** Run the patch's code path in the probe with an uninitialized object. The branch taken must match the one the game takes.

## Status and claims

### A feature documented as live-tested never fired in a real game

**Cause.** Planned live steps were filed under the same heading as results, so a feature can be recorded as proven when only a guard in front of it was ever exercised.

**Rule.** "Built", "deployed" and "verified live" are three different columns; track them separately. A deployed artifact sitting in announce-only or dormant mode has proven nothing about its live path. For each feature claimed live, name the specific in-game observation that confirmed it and who made it. If you cannot, it is unverified.

**Check.** Ask that question of every green row in your own status table.


---

# Deploy, hosting and operations

File: `traps/deploy-and-hosting.md`

Traps in running and updating a live server.

These traps sit between a finished build and a server that players actually reach: copying a DLL onto a live box, the account file `users.json`, ports, containers, the launchers and the logs. Most of them look like a code bug and are not. The way to deploy safely is taught in Deploying mods to a live server (see `hosting/deploying-mods.md`), and the server itself in Running a community server (see `hosting/running-a-server.md`); failed joins have their own walk-through in Join triage (see `hosting/join-triage.md`).

## Replacing files and proving the build

### Unrelated console commands throw "Method has zero rva" after a deploy

**Cause.** `scp` truncates and rewrites the destination file in place, reusing the same inode, while Mono has that assembly memory-mapped. Method bodies that were not yet paged in come back as nothing, so arbitrary commands throw `BadImageFormatException: Method has zero rva` from `MonoMethod.InternalInvoke`, while `help` still works. It reads exactly like a corrupt build.

**Rule.** Never `scp` over a DLL the running server has loaded. Copy to `<name>.dll.new`, then `mv` it into place within the same filesystem. That is an atomic rename: the live process keeps its old inode until restart. Then restart. Stop the server before the `mv` if you can.

**Check.** Prove the on-disk DLL clean offline with [Mono.Cecil](https://github.com/jbevain/cecil) (it ships at `MelonLoader/net472/Mono.Cecil.dll`): iterate `MainModule.GetTypes()` and assert no `MethodDefinition.RVA == 0`. Zero RVA on commands your change never touched is evidence against the deploy, not the source: a clean binary on disk with zero-RVA errors at run time is this trap.

### A deployed fix "isn't working" and you cannot tell which build is running

**Cause.** Deploys here are copy a file and restart. Nothing inherently proves which build a running process loaded, or that the old DLL was replaced at all.

**Rule.** Stamp the build into the boot log. Emit a boot line carrying the executing assembly's own `File.GetLastWriteTimeUtc`, taken from `Assembly.GetExecutingAssembly().Location`, so a stale DLL names itself with no separate version file to fall out of sync.

**Check.** Read the stamp against the mtime of the file you just copied, before you test any behaviour change.

### A log line you know you shipped is missing

**Cause.** The build was deployed but the game or server was never launched afterwards. The new log line never existed, and the log you are reading came from the previous version.

**Rule.** Before debugging a missing behaviour, confirm the log you are reading came from the version you think it did. The build stamp above is the tool for that.

**Check.** Compare the boot-line stamp against the deployed artifact.

### A file your mod writes lands somewhere nobody can find

**Cause.** `Environment.CurrentDirectory` is not the game directory. A dedicated server commonly runs under Wine in a container, and the working directory is whatever that setup left it as.

**Rule.** Derive the game directory from `Assembly.GetExecutingAssembly().Location` and pass the `UserData` and mod directories down through a shared context.

**Check.** After a boot, the file (ban list, state, snapshot) appears under `<GAME_DIR>\UserData`.

### Pending work entries vanish after a crash or after one entry completes

**Cause.** Rewriting the file to drop a finished entry rewrites every other entry too, so a crash mid-write takes them all.

**Rule.** Use an append-only journal: one line per event (queued, applied, refused, cancelled) in a JSONL file, with the outstanding set derived by replay. A crash then damages at most the line being written.

**Check.** Truncate the last line and confirm replay still yields the correct outstanding set.

### A redeployed service crashes, or an unzip overwrites live state

A redeployed service crashes on startup, or a fresh unzip over a live install overwrites the server's linked-player, permission and audit state with the packager's stale local copies.

**Cause.** A hand-built zip (files dragged into an archive tool instead of running a packaging script) included the live runtime `data/` directory and left out a config module the service needs at runtime, and the lockfile.

**Rule.** Build every release archive with a packaging script, never by hand. The script must delete `data/` and rebuild it with only the intended static, non-secret reference file, strip `.env` and `*.log` unconditionally, and use `tar.exe` rather than PowerShell's `Compress-Archive`. `Compress-Archive` writes backslash zip entry paths, which a Linux `unzip` extracts as literal file names instead of a directory tree.

**Check.** After building, `data/` holds only the intended file, there is no `.env`, and the archive extracts on Linux into a real directory tree.

### Copying one tree over another reintroduces a fixed bug

A file copied wholesale from one codebase to another silently brings back a bug, or removes a security fix the destination did not have.

**Cause.** Two independently maintained trees can share a common ancestor and large swaths of byte-identical code (console transport, name sanitisation) while their architectures have diverged completely. They are then two different answers to the same problem, not two revisions of one.

**Rule.** Never blind-copy one tree over the other. Port specific, identified fixes only, and name one tree canonical for what actually gets deployed.

**Check.** Compare every file of the result against both parents before you declare the two trees unified.

### A backup's archive check fails every night although the archive is fine

**Cause.** `grep -q` exits at the first match, `tar` dies of SIGPIPE, and `set -o pipefail` turns that into a failed pipeline.

**Rule.** List the archive to a file or variable first, then grep that. Never put `grep -q` at the end of a pipefail pipeline.

**Check.** Run the check against a known-good archive with `set -o pipefail` on.

## Keys and credential directories

These traps apply to any server mod that mints and verifies its own signed tokens, for example for a console bridge and an admin panel. Concepts are in Auth and tokens (see `integration/auth-and-tokens.md`).

### A second credential surface fails with "unknown signing key" on an existing server

**Cause.** The new keypair block was placed below an early return that exits as soon as any trusted key exists, so on a server that was already provisioned it never runs.

**Rule.** Provision each independent keypair above that return, each with its own per-key-id existence check.

**Check.** On a server that already has a trusted key, boot and confirm the second key file appears.

### A dependent service fails to boot right after a second key was provisioned

Every command of a service that signs tokens (a Discord bot, for example) fails at once after the deploy that adds a second key.

**Cause.** The token signer throws "multiple keys in `<dir>`" when it finds two `*.priv.xml` files in one directory, and it locates its key in its constructor. That is a hard boot failure, not a per-command one.

**Rule.** One private key per directory. The second private key goes in its own subdirectory, never beside the first.

**Check.** List the directory: exactly one `*.priv.xml` at the top level. Assert it in the offline suite.

### An extra trusted signer appears on a server that was already provisioned

**Cause.** Re-running keygen adds a key to the trust set rather than replacing one.

**Rule.** Gate provisioning on the trust set itself, `if (Directory.GetFiles(trusted, "*.pub.xml").Length > 0) return;`, not on a flag or a version stamp. Expect a different key id per server, and never ship one box's key to another. To rotate, remove the trusted key deliberately.

**Check.** Boot twice. The second boot logs nothing about generating keys and leaves the trusted directory unchanged.

### A low-trust token could be replayed against the console

A token minted for a low-trust surface (an admin panel) could in principle be replayed against a far more powerful one (the game console).

**Cause.** Both verifiers read the same directory of trusted public keys, and the signature helper takes the key XML as a string with no knowledge of directories. Every directory decision lives in the callers, in separate places that each have to remember.

**Rule.** Separate credential families by directory, not by rule. Put the lower-trust surface's public key in a directory of its own. The console then rejects it on the existing "unknown signing key" path, with no new crypto and no verifier change. The separation becomes structural.

**Check.** Mint a real handoff with the low-trust signer and assert its own surface accepts it while the console verifier returns exactly "unknown signing key".

### Newly granted permissions still answer 403 after a deploy

Every newly unlocked operation answers 403 with a correctly greyed control, and reloading the browser tab changes nothing.

**Cause.** Permissions freeze when the session is minted. A session opened before the credential service restarted keeps its old key list for its whole life: the session id, not the page, carries the stale grant. A Discord role revocation does not reach a live session either.

**Rule.** A redeploy of a multi-piece surface needs all pieces together (server DLL, the whole web asset folder, the credential service's key list plus a restart) and a freshly minted link opened after that restart. A live session keeps its birth rights until expiry or explicit revocation, so give the surface a server-side session listing to see them. This is the most common way such a surface looks broken right after a real, successful deploy. More in Web admin panels (see `integration/admin-panels.md`).

**Check.** Mint a new link after the restart and compare. List the sessions after revoking a role.

### A log stream mirrored to chat leaks credentials

**Cause.** Several call sites on a community server log credential material at Info or Warn: the auth payload, the join token, a whole join-confirmation message, and lines in the game's own code. A bridge that forwards the log unfiltered forwards all of them. The raw on-disk [TavernLib](https://github.com/ModdingTavern/TavernLib) log prints the join JWT (see the log entry under "Logs and crashes" below).

**Rule.** Do not mirror raw log streams anywhere public. Filter or redact at the bridge before any stream leaves the host, or do not bridge it: drop the auth credential lines, replace JWTs and 64-hex digests, and drop any line the bridge cannot sanitise rather than forward it.

**Check.** Grep a captured feed for the JWT prefix `ey` and for the join-message type name.

## The account file users.json

`users.json` is the account store [TavernLib](https://github.com/ModdingTavern/TavernLib) keeps for a community server. It is a credential store, not config. Identity is covered in Players, connections and identity (see `server/players-and-identity.md`) and the join path in The join path and server config (see `hosting/join-path-and-config.md`).

### A "clean recovery" from a corrupt users.json re-mints every player

**Cause.** An empty user list looks like recovery and is actually a silent server-wide identity fork. The save and currency systems key off the UserId in the join token, so every returning player gets a new identity and an empty save.

**Rule.** Never substitute an empty user list to recover. Failing joins loudly is the safe outcome. [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.2 now does this substitution itself (next entry), so you have to guard against it.

**Check.** Truncate the file on a scratch server: joins must fail with a named cause, not succeed with new ids.

### An emptied users.json boots clean with "0 accounts" on TavernLib 1.5.2

The server boots with "loaded, 0 accounts", the whitelist is off, and returning players get new ids that collide with ids their saves already hold.

**Cause.** 1.5.2 changed `ReadFromFile` to `LastRead = result ?? new T()`. The null that made every join throw on 1.5.1 and earlier is now silently an empty config: the empty user list recovery the entry above forbids, done upstream. A repair that keys on a null `LastRead` no longer fires. This is from a source diff plus a decompile of the release DLL; it has not been reproduced live.

**Rule.** Treat empty or `null` file text, or 0 accounts while a backup holds more, as corrupt: stop and restore. Never let a backup refresh shrink the backup.

**Check.** On a scratch server, empty `users.json` and boot. Your check must name the file as corrupt, not report 0 accounts.

### Every player's character loads empty after an upgrade

**Cause.** A fresh UserId is a fresh empty save. A new auth service mints a fresh per-server UserId on first registration under the new scheme, and the save and currency systems key off whatever UserId is in the join token.

**Rule.** After any join-scheme upgrade, be ready to rewrite affected players' `user_id` back to their prior value in `users.json`, leaving the token untouched, to restore their old save.

**Check.** Verified live: inventory and character came back immediately on rejoin after the rewrite.

### A player is locked out of their account, or a stranger controls it

**Cause.** A `users.json` entry that was made by hand, or whose token was blanked or changed, no longer belongs to the player who owns the name: the name is locked out or ends up in the wrong hands.

**Rule.** Never hand-create, blank or change a `users.json` token. Do not pre-create entries.

**Check.** This is preventive; there is no safe way to test it on a live roster.

### Nobody can join while a mod rewrites users.json during joins

The auth listener accepts the connection and never replies, and the launcher reports a JSON parse error on an empty body.

**Cause.** Unproven, and worth saying so. The suspicion is that the mod re-issues a newcomer's UserId in place, assuming the auth manager has not read it back yet. If the id was captured before the write, the client holds one id while the file records another.

**Rule.** Do not write `users.json` from a mod while joins are in flight. A read-side repair of a null config is safe; a write-side rewrite is not, and it can take every join down at once. Keep any such write path off by default, behind a switch a missing config key cannot turn on (see Config and migration (see `traps/config-and-migration.md`)), and never turn it on without a live join test.

**Check.** Only a live join with the write path enabled settles it.

### Every new join is rejected with "too many accounts with same origin"

Once the total user count crosses a threshold, every new join from any IP is rejected.

**Cause.** Up to [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.1 the per-IP registration check counts all registered users instead of those from one address. 1.5.2 fixed the count. A server hosted by the [Server launcher](https://github.com/ModdingTavern/TavernLauncher) uses the launcher's own auth instead, where `enforce_ip_limit` defaults on with 5 accounts per IP, counted correctly ("Too many accounts registered from your address.").

**Rule.** Do not enable the per-IP registration limit on [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.1 or older.

**Check.** Check which [TavernLib](https://github.com/ModdingTavern/TavernLib) version the server runs. With the bug confirmed, this is not worth testing live.

### A whitelisted username still cannot join

**Cause.** The whitelist compares usernames case-sensitively, even though the login path lowercases the username elsewhere.

**Rule.** Enter whitelist usernames with exactly the case the player types at login.

**Check.** Test with a deliberately mismatched-case entry.

### A name whitelisted before its player joined is taken by someone else

A name added with, for example, `whitelist add <name> force` is claimed by whoever joins first under that name, permanently.

**Cause.** [TavernLib](https://github.com/ModdingTavern/TavernLib)'s whitelist matches the username only, while the account belongs to whoever signs in first under that name, and accounts are permanent. Verified live.

**Rule.** Whitelist only names that already registered (approve after a first refused attempt), or accept the race. Never delete a `users.json` entry to undo it: a later registration can then reuse an id another player's save still holds.

**Check.** The entry count in `users.json` only ever grows.

## Ports, containers and networking

Port numbers are listed in Network ports (see `reference/ports.md`).

### A community listing advertises port 0

**Cause.** `server_port` has no initialiser and is normally written by the launcher client, which a purely headless boot never runs.

**Rule.** A headless deployment's entrypoint must write the server config file with the real port explicitly.

**Check.** Read the file after a fresh headless boot and confirm the port is non-zero.

### `docker compose down` returns in a second and looks like a clean stop

**Cause.** The entrypoint traps the termination signal and immediately force-kills the process. Separately, the game's own quit-handling callback unconditionally returns false, which the engine treats as "cancel the quit", so a genuinely graceful path would never complete anyway.

**Rule.** A one-second shutdown is a kill. Before any `docker stop` or `down`, send `save now` over the console and wait for it, because the stop itself saves nothing (removals and changes reach disk only on save; see Deploying mods to a live server (see `hosting/deploying-mods.md`)). Do not "improve" shutdown by removing the force-kill without first fixing the quit-cancel defect, or shutdown will simply hang for the full grace period.

**Check.** Time a shutdown, and separately test (by patching) whether the engine-level quit actually completes when given the chance.

### An admin console port is reachable from the internet

**Cause.** The mod binds `http://*:<port>`, a wildcard, leaving only the host firewall in the way.

**Rule.** Bind loopback and add paths, never new exposed ports. Bind `http://127.0.0.1:<port>` explicitly. New capability is a new path on the existing loopback server. Docker host networking shares the host loopback, so local tooling still reaches it. See Security posture (see `integration/security-posture.md`).

**Check.** `ss -tlnp` shows `127.0.0.1:<port>`, and a curl from off the box is refused.

### Every route through an SSH tunnel returns "Empty reply from server"

Every HTTP route through `ssh -L` returns `curl: (52) Empty reply from server`, while the same curl on the server returns a full 200 and `ss` shows the listener bound.

**Cause.** `ssh -L` accepts the local TCP connection unconditionally and only then attempts the remote hop. When the local bind is already taken, the channel closes with zero bytes, byte for byte indistinguishable from a server that accepted and hung up.

**Rule.** Do not diagnose a server through a tunnel. Prove the server first with a curl on the box plus `ss -ltnp | grep :<port>`. Then pick a genuinely free local port for `-L`, and use the v4 literal `127.0.0.1` rather than `localhost` (Windows may resolve it to `::1` while ssh bound v4 only). A `curl: (52)` through a tunnel means suspect the tunnel first: ruling out the route table, the allowlist and the web root one by one can produce accurate findings that all name the wrong component.

**Check.** `curl -is http://127.0.0.1:<port>/` run on the server.

### A tunnel to the admin panel fails to bind and the page never loads

A tunnel of the form `ssh -L <port>:127.0.0.1:<port> <SERVER_HOST>` fails to open, or silently binds nothing, while the panel is provably listening on the remote machine and its own boot log says so.

**Cause.** The local end of the tunnel has to bind the same port number on your own machine, and a local development tool may already hold it. Two unrelated services can easily pick the same default port, one on loopback on the remote server and one on your dev box. The remote side is healthy the whole time, which is exactly why this reads as a panel bug. A stale default port left in old tooling fails the same way, by reaching nothing at all.

**Rule.** Before tunnelling, either stop the local service or map the tunnel's local end to a free port: `ssh -L 1899:127.0.0.1:<port> <SERVER_HOST>`, then browse to 1899. Never assume a failed tunnel means a dead remote service: the local end binds first and fails first.

**Check.** On the dev box, see what already holds the port before tunnelling (`netstat -ano | findstr :<port>`). On the server, the panel's own boot line reports it listening on loopback. Remote listening plus a failed local bind means this trap.

### A published port is reachable, or unreachable, against the firewall rules

A port is reachable from outside even though the host firewall does not allow it, or firewall rules get blamed for an unreachable published port.

**Cause.** Docker's iptables rules bypass the host firewall for published ports.

**Rule.** An unreachable published port means suspect the listener, not the firewall. A reachable port you thought was blocked means suspect Docker's rules. Switching a service to host networking removes Docker's port isolation entirely, so every port assumption made under bridge mode must be re-audited.

**Check.** Compare `ss -ltnp` and `ss -ulnp` for the listener against the firewall rule set, and probe from a second machine.

## Which process you are in

### A server mod boots inside the game client, or a server feature stays off

A server mod boots inside the game client, output files from the two sides collide, a probe labels itself the wrong side, or a server feature stays off on a real server started from the [Server launcher](https://github.com/ModdingTavern/TavernLauncher) with "show game".

**Cause.** The main menu sets `NetworkSceneManager.IsServer = true` on a client (`LocalNetworkScene` runs a dummy local server). A home local server reports `IsServer = false` at its first scene load. `ServerConsoleManager` exists in the client build too. `ApplicationManager.IsHeadless` is true only with `-batchmode` or `-nographics`, and the [Server launcher](https://github.com/ModdingTavern/TavernLauncher)'s "show game" option drops both (code read; not confirmed live). A host-and-play machine runs client and server from one install. Seen live: a server-side console mod gated on type presence booted in the client and raced the server for its loopback port. The client won, so commands meant for the server ran in the player's game.

**Rule.** Detect server versus client by the process, never by `IsServer`, `IsHeadless` alone or type presence. Treat the process as a server when its command line carries `/start_server`, or when `IsHeadless` or `Application.isBatchMode` is true. Decide per-side output paths at run time. A server's scene loads long before its world: wait for `ServerHandler.bootupSteps == null` before touching world state. See Anatomy of a server mod (see `server/server-mod-anatomy.md`).

**Check.** Start a server with its window shown and read your mod's start line: it must say server. Launch a host-and-play client with the mod and check which process owns the port.

### The host's "server log" is the client's, and mods load on the wrong side

Client mods load on the server and server mods on the client, and error-log archives do not line up with server sessions.

**Cause.** Hosting and playing from one game folder mixes everything up. Both processes share `MelonLoader\Latest.log`, `Mods\`, `UserData\` and the game's error CSV, which every launch rotates mid-session. Seen in a host's logs. On that server the host's own player also never saved (`saveFile () not saving` at every autosave, with an empty save path for the local identity); the cause of that part is not verified.

**Rule.** Run a server from its own copy of the game.

**Check.** Two `Latest.log` files whose start lines name different roles.

### `quest_scene` in the server settings does not put the server in the quest scene

Players load the quest scene while the server runs the overworld.

**Cause.** `server_settings.json` `quest_scene` only feeds the 1762 reply's `quest_scene_required`. A launcher-started client then sets `SceneIndex = 4` ([TavernLib](https://github.com/ModdingTavern/TavernLib) `SceneIndexPatches`, only when the client process got `/questScene`). The server picks its own scene only from `/questScene` on its own command line ([TavernLib](https://github.com/ModdingTavern/TavernLib) `TeenyPatches.LocalGameServerInfo_Postfix`). The [Server launcher](https://github.com/ModdingTavern/TavernLauncher) passes it; a docker entrypoint may not. A client that joins in-process (from the main menu boards) never gets `/questScene`, so it must read `quest_scene_required` from the 1762 reply itself.

**Rule.** Put `/questScene` on the server's command line, and give it a fresh world: quest-scene saves use the same `Save/Chunks` names as the overworld and overwrite it. See Worlds and scenes (see `systems/worlds-and-scenes.md`).

**Check.** The server log shows `Overworld Chunked[Q]`. Verified live.

## The launchers

### Joins fail with "Cannot reach server at ...:1762" after closing the Server launcher

**Cause.** `TavernLauncher - Server.exe` binds 1762 itself (a daemon thread in the launcher process) and starts the game with `/launcherauth`, so [TavernLib](https://github.com/ModdingTavern/TavernLib)'s `AuthManager` stays off. Close the window and nothing answers 1762. Its auth is the launcher's, not [TavernLib](https://github.com/ModdingTavern/TavernLib)'s: a token mismatch answers "That name is taken by someone else.", and `enforce_ip_limit` defaults on with 5 accounts per IP.

**Rule.** Keep the [Server launcher](https://github.com/ModdingTavern/TavernLauncher) open while hosting, and read its log pane for auth lines (Join triage (see `hosting/join-triage.md`)).

**Check.** `netstat` shows 1762 owned by the launcher process, not the game.

### The launcher's admin console wedges while port 1760 still answers

**Cause.** The launcher can lose track of the server process it started and spawn a second one. The orphan, or some foreign process, keeps 1760, so the port answers but not from the server the launcher thinks it runs.

**Rule.** Before debugging the console, list the game-server processes and the owner of 1760. Kill the orphan or foreign process and restart through the launcher.

**Check.** Exactly one server process, and it owns 1760.

### A mod breaks after a launcher update although the new version is installed

**Cause.** Two copies of the same mod DLL both load. [MelonLoader](https://github.com/LavaGang/MelonLoader) loads every `.dll` in `Mods\`, and the launcher kit has no manifest: its `Patch\` folder is applied wholesale. A hand-placed copy under another file name (a plain `CircuitsVoiceChat.dll` beside the kit's versioned `CircuitsVoiceChat-v1.0.x.dll`) loads alongside it, and two [CircuitsVoiceChat](https://github.com/CircuitLord/CircuitsVoiceChat) DLLs side by side break voice.

**Rule.** When adopting a launcher-managed mod, delete any hand-placed copy from `Mods\`. When shipping a kit update, delete the old versioned file; never add beside it.

**Check.** [MelonLoader](https://github.com/LavaGang/MelonLoader)'s `Latest.log` lists every loaded mod with file name and SHA256: exactly one line per mod.

### Several content mods load without errors and none of their content appears

**Cause.** A missing dependency silently disables later subscribers. One add-on missing its own dependency threw inside an unguarded game event (`SetupMaterial`), and every later subscriber to that event never ran: three other content mods, the material library's own setup included, all stayed off.

**Rule.** Install every declared dependency of a community mod. When you raise such an event yourself, wrap each subscriber in try/catch.

**Check.** Search the log for the first exception after the event fires.

## Logs and crashes

### A host's log is huge, stale and carries the player's join token

The log is 4 MB and 15k lines, grepping for "Backend" returns hours of heartbeats, the first screens of `docker logs` show stale errors that look current, and a pasted excerpt carries the player's join token.

**Cause.** [TavernLib](https://github.com/ModdingTavern/TavernLib) mirrors the game's NLog at trace level; its own namespaces are `TavernLib.Backend.*`. A container log opens with an old log dump before the current run. its join filter logs the full join JWT, `AuthManager` logs what each 1762 sign-in sends, the stack prints raw 1762 tokens, and [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.3 also logs the community `listing_token` in `Latest.log` on every heartbeat.

**Rule.** Start reading at the current run's NLog date and grep (`grep -a`) for your mod's own log tag. Treat every [TavernLib](https://github.com/ModdingTavern/TavernLib) server log as credential-bearing: scrub `eyJ...` tokens before anyone shares it, and never paste whole log output anywhere. A server mod can scrub at the source with prefixes on `NLog.LoggerImpl.Write` and [TavernLib](https://github.com/ModdingTavern/TavernLib)'s `TavernLogger.Log` (built, not run live).

**Check.** Every line you quote is after the current run's boot banner, and `grep -a 'eyJ'` on the shared text comes back empty.

### Sessions end mid-line with steady GC ticks and no shutdown lines

It looks like a crash loop: sessions end mid-write and the managed side looks healthy to the last line.

**Cause.** An external killer. In one host's logs, deaths landed at the same wall-clock minutes every 6 hours across sessions of very different length: a scheduled task, backup, antivirus or panel watchdog, invisible to game logs.

**Rule.** Tabulate death times against the wall clock before blaming a mod. Fixed clock marks across sessions of different length point at the host (Task Scheduler, cron, the OS event log). An off-schedule death during heavy chunk streaming with no automatic revival is a different case: a hang or a native crash, so look at [MelonLoader](https://github.com/LavaGang/MelonLoader) dated logs, crash dumps and OS crash events.

**Check.** Two sessions of different length dying at the same minute of the clock.

## Quest headset files

### Files pushed into a Quest game's Android/data folder are ignored

Files pushed into `Android/data/<pkg>/files/` (mod configs, for example) are ignored as if absent, or the push itself fails with `secure_mkdirs … Operation not permitted`.

**Cause.** `Android/data` on Horizon is plain ext4. Folders and files adb creates there are `shell:ext_data_rw` with modes 2770/0660, which the game's uid cannot read. adb also cannot create a folder there that the game has not made yet (some appear only after a first login).

**Rule.** Let the game create its folders first, or `adb shell mkdir -p`, then push files, never a folder. `chmod 2777` or `0666` anything new, or `cat tmp > file` into a file the game already owns (that keeps its owner). See Headset operations with adb (see `quest/headset-operations.md`).

**Check.** `adb shell ls -ln` on the target, then start the game and confirm in its log that it read the file.


---

# Launcher addons

File: `traps/launcher-addons.md`

Traps in Python addons for the launcher.

[TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) hosts Python/Tk addons, [TavernKeeper](https://github.com/ModdingTavern/TavernLauncher) among them, that drive the game console over a WebSocket. Its failure mode is uniform: an addon that fails to load looks exactly like one that was never enabled. How to write one is in Writing a launcher addon (see `launcher/writing-addons.md`), and the lifecycle in depth is in Addon traps (see `launcher/addon-traps.md`).

## Loading and diagnosis

### A tab never appears, with no error anywhere

**Cause.** The signature is `register_tab(key, label, build_fn, built_in=False)`. There is no `after=` parameter. Passing `after="admin"` raises `TypeError` at import, and the addon loader swallows the exception into a log file. The stock [Macros addon](https://github.com/ModdingTavern/TavernLauncher) in the launcher's current source registers positionally (fixed upstream), but the packed 1.8.3 exe may still ship the old copy that passes `after="admin"`, so copying its registration call can reproduce the bug.

**Rule.** Call `register_tab` with three positional arguments. Tab order lives in a separate order file driven by the launcher's own Reorder Tabs dialog. Copy the reference addon's idioms, not a registration call you have not checked against the launcher version your users run.

**Check.** Delete `%APPDATA%\TheModdingTavern\addon_load_errors.log`, relaunch, and read it. A `TypeError` traceback naming `register_tab` confirms it.

### A tab or button is missing and nothing on screen says why

**Cause.** Nothing surfaces in the UI. Import failures and exceptions thrown while building a tab both go to the same log file.

**Rule.** Read `addon_load_errors.log` first, every time. `%APPDATA%\TheModdingTavern\addon_load_errors.log` holds a full traceback per failed import, appended every launch. Check `client_enabled_addons.json` beside it for enablement: presence on disk is not enough, addons must be switched on in the in-app Addons window.

**Check.** Read the log.

### A main-window button works on a clean launcher and never appears on a user's

The button is missing only with the user's usual set of addons enabled.

**Cause.** Addons load in `sorted()` order, and `launcher_window` binds `_btn` from `tavern_shared.theme` when it is imported. If an earlier addon imports `client.core.launcher_window` at load, every addon sorted after it wraps `_theme._btn` too late for the main window.

**Rule.** Also wrap `_btn` on any `client.core.launcher_window`, `server.core.launcher_window` or `tavern_shared.addon_manager_window` module already in `sys.modules`, and guard against a duplicate button. Never import `launcher_window` at load in your own addon.

**Check.** Test with the user's real enabled set (`%APPDATA%\TheModdingTavern\client_enabled_addons.json`) in a scratch copy of the real exe, plus a probe addon named to sort first (for example `aaprobe`).

### A tab fails to build with the same invisible symptom as a failed import

**Cause.** Tk 8.6 mishandles astral-plane characters (`ord(c) > 0xFFFF`), and many emoji live there.

**Rule.** Keep every glyph inside the BMP. Use only BMP glyphs in addon UI strings: arrows and geometric shapes such as `⟳ ▶ ◀ ▲ ▼ ■ ⤓ ⟲ ✖ ⏱` are safe. Add a static source scan to the offline suite asserting no character above U+FFFF.

**Check.** That scan.

## The console connection

### A multi-step console sequence "completes" and nothing happened on the server

**Cause.** `send()` returns silently on a dead socket. `WsConsoleClient.send()` contains `if not self._connected or not self._ws: return`: it returns instead of raising or logging.

**Rule.** Re-check `window._connected` before every command in a multi-step chain, not once at the start. Prefer `send_capture` / `_send_and_capture(cmd, on_result)`, which at least returns an explicit not-connected error, and which is the only way to read console replies at all.

**Check.** Disconnect mid-sequence and confirm the addon reports where it stopped rather than silently finishing.

### Code assumes a live window can drop and reconnect its console session

**Cause.** The connect form is only built in `__init__`, and a successful connect destroys the Connect button outright. There is no reconnect path inside a live window instance.

**Rule.** A window cannot reconnect in place. A reconnect is always a fresh window (the user closes and reopens the launcher window), never an in-place state change.

**Check.** Read the launcher's window module. The launcher is open source; read it rather than reverse engineering the exe.

### Commands target a nonexistent player named "Online" or "No"

Actions silently do nothing, and the no-ops get misdiagnosed as spawn-string version rot.

**Cause.** A server that answers the stock `player list` command with a prose sentence (`Online (2): a, b` / `No players online.`) breaks the launcher's player picker, which naively adopts the first whitespace-delimited token of the reply.

**Rule.** Never trust the stock player picker against a prose player list. There are two halves. Server side: never return prose from a command other tools parse. Client side: parse the exact known shapes and return nothing on anything unrecognised rather than guessing, with a reject list of known bad tokens (`online`, `no`).

**Check.** With zero players online, trigger a target-resolving command and assert the resulting sequence is exactly one `player list` call and zero further actions.

### A delete destroys the previously selected object, or nothing

**Cause.** `select destroy` always acts on the current selection. If the preceding `select <id>` failed or its result was not confirmed, the selection is still whatever it was before.

**Rule.** Never fire `select destroy` on an unconfirmed selection. Proceed to destroy only after a confirmed successful `select`.

**Check.** Force a `select` failure with a stale id in a local test server and confirm the addon stops.

### Group-rotating a saved layout leaves the already tilted items wrong

The upright items turn correctly; the ones that were tilted before the rotation end up tilted wrong.

**Cause.** `select rotate yaw` is object-local, not world. It is a right-multiply about the object's own local up axis (`Transform.rotation *= Quaternion.AngleAxis(...)`), correct for a single upright object and not equivalent to a world-space rotation for anything already tilted. The console exposes no direct world-yaw verb.

**Rule.** Compute the intended world rotation in the addon as a left-multiply (`q_world * q_old`), convert it to Euler angles matching Unity's `Ry*Rx*Rz` composition, and issue it with `select rotate exact` (an absolute target orientation). The `y += θ` shortcut is valid only for pure yaw with `x = z = 0`; the general case needs the quaternion path.

**Check.** In a unit test, rotate an asymmetric L-shaped group by a known angle and confirm with a signed-area orientation test that the result is turned correctly and not mirrored.

## Window lifecycle and Tk

### On-connect logic fires several times per connection

On-connect logic, cache seeding or banner logging runs more than once for one actual connection.

**Cause.** The launcher re-runs every tab's `build_fn` while the window stays connected (the Reorder Tabs dialog triggers this), so anything scoped to the build call is recreated each time.

**Rule.** Key per-tab state to the window object, never to a closure: `getattr(window, "_myaddon_state", None)`, or create it. Treat "once per window" and "once per connect" as the same event.

**Check.** Connect, use Reorder Tabs, and confirm connect-time logic did not fire twice.

### A tab-change handler stops firing after the user reorders tabs

**Cause.** After a reorder, `window._nb` is a freshly constructed `ttk.Notebook`, not the same object mutated, so the old `<<NotebookTabChanged>>` binding is attached to a discarded widget.

**Rule.** Track the notebook object's identity alongside your other per-window state and rebind when it changes.

**Check.** Reorder tabs live and confirm the refresh-on-visible behaviour still fires.

### The whole launcher UI freezes

Every window freezes, not just the addon's tab.

**Cause.** Tk is single-threaded. `time.sleep()` on the Tk callback thread blocks the whole mainloop.

**Rule.** Never `time.sleep()` in a tab. Chain delayed or multi-step work with `window.after(delay_ms, callback)`. For tight loops use a recursive `after(1, ...)` chain, which also avoids Python's recursion limit on long sequences.

**Check.** Trigger a multi-step action and confirm other windows stay responsive.

### Checkboxes show unticked although their state is on

**Cause.** A `BooleanVar` (any Tk variable) with no Python reference left is garbage-collected, and its widget falls back to empty.

**Rule.** Keep every Tk variable referenced from a long-lived object, such as a list on the window.

**Check.** Open the window, call `gc.collect()`, and check the boxes still show their state.

### "Hide the launcher" passes its checks and a launcher window is still on the desktop

A window titled like the launcher sits alone on the desktop while the feature reports the launcher hidden.

**Cause.** [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) 1.8.4 and later attach a separate overrideredirect `HelpTab` Toplevel (the help book button) with the launcher's title, and `root.state()` sees only the root. Also, `winfo_x()` reads 0 on a withdrawn toplevel, and `ImageGrab` of a Tk window whose parent is withdrawn captures the desktop instead.

**Rule.** Tk `state()` cannot tell you whether the launcher is hidden. While hidden, hold every window's show, not just the main one. Test visibility with Win32 `IsWindowVisible(GetParent(winfo_id()))` over every Toplevel, check layout with `pack_info()` order rather than coordinates, and do not screen-grab.

**Check.** Run EnumWindows against the real frozen exe in hide mode: no visible window carries the launcher's title.

## Files, logs and processes

### Custom metadata in a shared config file vanishes

The metadata disappears the next time the user edits anything through the stock UI.

**Cause.** The stock normaliser rewrites the shared file down to only the fields it recognises on its next save, discarding extra keys unconditionally.

**Rule.** Never write addon metadata into a file the stock UI also saves. Use a separate sidecar file keyed by the same identifier, and handle the shared object being renamed or deleted out from under the sidecar gracefully.

**Check.** Write a probe key into the shared file, edit an unrelated entry through the stock UI, and confirm the probe key is gone.

### A tracker acts on lines from the player's previous session

A tracker derives "who is here right now" or "has the world started" from old lines.

**Cause.** `GameLogTailer` replays roughly the last 50 existing rows through `on_line` before it ever calls `on_status("watching")`.

**Rule.** Ignore every `on_line` callback until `on_status("watching")` has fired at least once. That transition is the only reliable way to tell backlog from live.

**Check.** Start a tailer against a log file that already holds prior-session content and confirm no state changes before the watching status. A stub tailer that does not reproduce this ordering will never show the bug; see the stub fidelity trap in Tests and verification (see `traps/tests-and-verification.md`).

### A players-seen tracker records "Chunk" as a player

**Cause.** Matching a bare `(name:id)` pattern anywhere in the client log catches unrelated lines with the same shape.

**Rule.** Match player names only behind the two known prefixes: `[Player (NAME:ID)] linked to player character…` and `[PlayerStates] (NAME:ID) activated state:…`. There is no leave line carrying a name.

**Check.** Grep a real client log of several thousand lines for a bare `(name:id)` outside those prefixes and watch the false positives appear.

### An "is the game still running" check ends the game

**Cause.** On Windows, `os.kill(pid, 0)` signals the process instead of probing it. Observed: the process terminated.

**Rule.** `os.kill(pid, 0)` is not a liveness probe on Windows. Use `OpenProcess(SYNCHRONIZE)` plus `WaitForSingleObject(h, 0)` through `ctypes`, and match the creation time too, since Windows reuses PIDs.

**Check.** Poll a scratch process a hundred times; it must survive.


---

# Networking and integration

File: `traps/networking-and-integration.md`

Traps between the game and other programs.

These traps sit on the seams: between a server and the clients that join it, between the game and the console, event feed and web servers that other programs talk to, and between your own patches and the other mods patching the same methods. Most of them fail silently, because the code that breaks is waiting for a packet, a header or a claim that never arrives. The transports themselves are taught in reaching the console (see `integration/console-transports.md`), custom network messages (see `server/custom-messages.md`) and the join path and server config (see `hosting/join-path-and-config.md`); identity is covered in players, connections and identity (see `server/players-and-identity.md`).

## Identity and the join

### A server-side check keyed on a player's id or name answers to someone else

**Cause.** The server holds two `UserInfo`s per player and only one of them is a login. `connection.UserInfo` is the login: it is set once from the join result in `ServerPlayerConnectionHandlerOld`, and a second connection with the same id is refused. `connection.Player.UserInfo` (the same object as `player.UserInfo`) is the avatar's synced copy: it is filled from what the player's own client sends and is not checked against the login, so it is no proof of who is playing. Lookups by id that go through the avatar's copy can then land on the wrong player, and a check made on another client is no guard either.

The login has its own gap: stock [TavernLib](https://github.com/ModdingTavern/TavernLib) does not check that a join's id belongs to its token, so a modified client can play under another account. A server should run a join guard set to refuse (for example the join guard of [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials), `joinguard_mode=refuse`). A `log` mode protects nothing; only `refuse` does.

Roles need the same care. A server must not honour a member status or role that a client or a join token claims without the server's own grant.

**Rule.** Authorize and stamp identity on `connection.UserInfo`, never on `player.UserInfo` after join. Grant staff by the connection's login (or a key fingerprint) and from the server's own list, never by the in-game display name, which is not token-bound at all, and never from a status the player or the token reports. To tie an avatar to a session, use the player's `NetworkEntity.Identifier`: the server assigns it. Never use a per-server [TavernLib](https://github.com/ModdingTavern/TavernLib) UserId as a cross-server identity; it is a handle that means something on one server only.

**Check.** Audit every server mod you run, not only new ones: grep for `Player.UserInfo` and `player.UserInfo` reads that feed a decision or a stamp. Each one is a finding until it reads the connection instead.

### A refused join shows "Successfully connected to server." and retries for two minutes

**Cause.** `ServerPlayerConnectionHandlerOld.PlayerDenied` sends its refusal with result code 33 (`JoinAccepted`). The client never shows the server's reason text: it shows a fixed line picked from the code, and 33 is also "recoverable", so it retries up to 24 times, 5 s apart. The server log shows the same join request about every 5 s. [TavernLib](https://github.com/ModdingTavern/TavernLib)'s own refusals go through `PlayerDenied` too. This is from the decompile and verified live.

**Rule.** To refuse with a readable reason, send your own `RequestJoinResponse` first: bool false, bool false, an int code the client's switch does not know (0), then the reason string. The client then shows `Unknown connection error 0, please contact support. Error: <reason>` and does not retry. Then make the join fail on the server too.

**Check.** Refuse a test join and read the client's loading screen and the server log. The readable-refusal route itself comes from the decompile and has not been verified live.

### Connection steps: the game's own per-join hold

This is a mechanism rather than a trap, but it is easy to misuse. `ServerHandler.AddConnectionStep(Task step(Connection, Action<string> progress))` makes the server run every step for every joining connection, after the join request is accepted and before the player spawns. The client loads no scene until the steps finish. Nothing in the game uses it.

**Cause.** From the decompile: `progress(text)` reaches the client's loading screen, but the first line shows only after 2 s and only if it is still the latest. A step that throws refuses the join. A step that returns lets the join continue even if you meant to refuse. Steps of two joining players run side by side.

**Rule.** Throw to refuse; never just return. Add the step before any player joins. Send during the hold with `Send(null, ...)` (the default reliable channel); another client channel can queue everything until the local player exists.

**Check.** Research only: this check follows from the decompile and has not been run. Join with a step that throws and confirm the join is refused; join with one that reports progress for more than 2 s and confirm the text appears on the loading screen.

### A player whose game was killed cannot rejoin for about 100 seconds

**Cause.** A player who quit from the Quest's system menu, crashed or lost power sees "Already connected to this server." and the server logs `trying to connect multiple times`. This is stock behaviour, on Alta's official servers too: a killed process sends no disconnect, the server keeps the old connection until the KCP timeout (about 100 s), and refuses a second connection for the same account meanwhile.

**Rule.** Without a mod: wait it out, or an admin runs `player kick`. A server-side fix, verified live: on a join whose token proves the same account (parsed exactly as the join path parses it), drop existing holders of that id with `Connection.Disconnect` (what `player kick` does) only once they have been silent at the kcp2k level for 20 s from the same address or 60 s from another. Then let the join proceed once the dropped `Player` objects leave `Player.AllPlayers`. A paused headset is silent too: a 10 s window was unsafe. Take the address from kcp2k, not `Connection.IpAddress` (next trap).

**Check.** Kill the client in-world and rejoin. With the fix the server logs the drop and the rejoin lands in about 20 to 25 s; without it, about 100 s.

### A server `Connection.IpAddress` is always null

**Cause.** The server creates connections with `CreateConnection(transport, null)`, so the address is never set. [TavernLib](https://github.com/ModdingTavern/TavernLib)'s "user at IP " log line ends empty live, and an IP compare through it never matches.

**Rule.** Read the address from kcp2k, `KcpConnection.GetRemoteEndPoint()`, and map `::ffff:a.b.c.d` to IPv4 before comparing.

**Check.** Log both on a live join; only the kcp2k endpoint shows the client address.

### A host joining their own server by a second address gets "That name is taken"

**Cause.** Tokens are cached per resolved address. The launcher caches one token per resolved address at `%APPDATA%\TheModdingTavern\tokens\.token_<ip-with-dots-stripped>__<user>.json`, and a hostname is resolved to its IP first. 127.0.0.1 (a blank address box), the LAN IP and the public IP are three keys, so a new token is minted while the server holds the name under the old one.

**Rule.** Join a given server by one address. Any tool that reads the cache must key by the resolved IP, never the hostname: a tool keyed by hostname fails on every server listed by hostname.

**Check.** The tokens folder holds one file per address you have used.

### After one flaky first join, every later join says "Name taken by someone else, or you lost the token"

**Cause.** The client minted a new token for the 1762 service, sent the registration, and saved the token only after a parsed "ok". The server registered it, the reply was lost, and the client never kept what it registered. Only an admin edit of `users.json` fixes it. The fix below is built, not run.

**Rule.** Save a new 1762 token before you send it. Persist it before the registration goes out, never overwrite an existing token file, and if a token file exists but cannot be read, stop the join rather than mint a new token.

**Check.** Drop the connection after sending the registration; the next join must reuse the saved token.

### Joining a second server in-process plays under the wrong id

**Cause.** A join made from inside a running client (for example from a main-menu server list) to any server other than the one the game was launched for plays under another id: a fresh character, or someone else's save slot. The client's identity is set once at launch, for the launch server, while [TavernLib](https://github.com/ModdingTavern/TavernLib) ids are per server and a menu launch uses a hash-derived id. A server with a join guard set to refuse (for example the join guard of [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials), `joinguard_mode=refuse`) turns such a join away; one without it lets it in under the wrong id.

**Rule.** A client mod that joins from inside the game must join with that server's own token and the `UserId` that goes with it, set at the moment of the join and nowhere else: the client decides "me" by comparing its identity with player ids in about 25 places (player sync, postbox, map markers, recent players, console), and changing it at join keeps them agreeing for the visit. See the join path and server config (see `hosting/join-path-and-config.md`). A host should run the join guard set to refuse.

**Check.** Join two servers in one process and compare the id each server logs for you with its `users.json`. Verified live.

### Every TavernLib server reports the same name and id

**Cause.** [TavernLib](https://github.com/ModdingTavern/TavernLib) joins go through `DevGameServerInfo`, so `JoinedServerInfo.Current.Name` is "Local Server" and its id is -1 everywhere. Per-server records (recent players, presence text) cannot tell servers apart. Verified live.

**Rule.** Name a server from the endpoint you joined (match it against the community list entry), falling back to the game's name.

**Check.** Log `JoinedServerInfo.Current` on two servers.

### A custom handshake sent at join is ignored

**Cause.** A server handler that ties a client's hello to its player can only accept it after spawn: until then `connection.Player` is null, and so is its `UserInfo`. A hello sent as soon as the client connects is dropped, so the handshake never completes even though both sides are modded.

**Rule.** Accept a hello only once `connection.Player != null` and `Player.UserInfo != null`, and have the client retry a bounded number of times with a delay (3 tries, 2.5 s apart works on a first join), then show a "not connected" state. On a rejoin this is not enough, because `Player.Current` is stale on the client after a rejoin (see client mods and VR (see `traps/client-mods-and-vr.md`)). Against a vanilla server the retries cost at most three "unsupported message type" lines in its log and nothing else.

**Check.** Count the hellos the server receives per connection and log on the client which try succeeded.

### Name custom JWT claims distinctly

**Cause.** A purpose or type claim added to a payload is silently shadowed and a security separation inverts with no error anywhere. A minimal JSON-scanning claim reader returns the first textual occurrence of a quoted claim name in whatever string it is handed, with no structural parsing, and the JWT header already carries `typ:"JWT"`.

**Rule.** Name custom claims distinctly (for example `mymod_purpose`, not `typ`). Assume a scanner-based reader has no notion of header versus payload.

**Check.** Mint a token with the claim set to a wrong value and confirm the verifier rejects it rather than reading the header's value.

## Harmony around auth and the network

### A console token verifier always fails with "missing raw token data" or "bad signature"

**Cause.** The console token arrives wrapped in an `alg:none` envelope. `JWTUtility.CreateFromString(text, includeRawData: true)` does not hand the patch the original token. It repackages the bearer string into a new `alg:none` `JwtSecurityToken` whose payload copies the claims as strings and adds a `raw` claim holding the original compact JWT. `RawHeader`, `RawPayload` and `RawSignature` therefore describe the none-wrapper, whose signature is empty. The identical verifier passes a desktop unit test against a real minted token, and the first in-game run returns 401.

**Rule.** Read the real signed token out of `Payload["raw"]`, split it on `.`, verify over its own `header.payload`, and read `alg` and `kid` from the decoded raw header and `UserId`, `exp` and `jti` from the decoded raw payload. Fall back to the Raw* fields only when the `raw` claim is absent.

**Check.** Log the reject reason. A live 401 reading "missing raw token data" is the fingerprint; after the fix the token is admitted.

### An auth prefix admits a request and every request still 401s

**Cause.** A prefix returning `false` does not reliably skip other prefixes in this [HarmonyX](https://github.com/BepInEx/HarmonyX) build. Both prefixes (yours and another mod's on the same method) ran and the last writer to `__result` won: the other mod overwrote it about a millisecond after the admit. `Priority.First` buys ordering, not the verdict.

**Rule.** Own a verdict with a postfix, not a prefix: a postfix runs after every prefix and after the original, so it is order-independent and immune to a future upstream priority change. Stash the prefix's decision in a `[ThreadStatic]` flag and re-assert it in the postfix, only for cases the prefix positively identified as yours, so foreign tokens keep their own verdict.

**Check.** Timestamped audit lines from both patches around one request; the postfix line must be last. Also walk `Harmony.GetPatchInfo(target)` at startup and warn loudly if a foreign prefix has priority at or above yours.

### `Harmony.Patch` returns without throwing and the patch has no effect

**Cause.** On methods of a closed generic type the runtime can share one implementation across instantiations, so "applied without an exception" is not the same claim as "this method is patched".

**Rule.** Confirm a Harmony patch actually bound. After patching, call `Harmony.GetPatchInfo(target)` and confirm your HarmonyId owns a prefix, postfix or finalizer. Log the count at boot as `N/N patches applied`, with any shortfall a FAIL line. More in Harmony patterns that work (see `client/harmony-patterns.md`).

**Check.** Read that boot line.

### Patches on each closed generic type report applied, and one body runs for every `T`

**Cause.** Patches on `Foo<A>.M`, `Foo<B>.M` and `Foo<C>.M` all report as applied, yet at runtime one replacement body runs for every `T`, with the wrong `T`. Mono shares one native body across reference-type instantiations of a generic class, so the last detour wins. `GetPatchInfo` still reports each closed type as patched.

**Rule.** Never Harmony-patch a method declared on a generic class under Mono (`ServerConfigFile<T>`, `HashedGeneralValue<T>`, `GeneratedPageProvider<T>`). Call it by reflection, or patch a non-generic subclass's own override. This broke every join on [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.1.

**Check.** Research only, not run: exercise two instantiations after patching and confirm each sees its own type; do not rely on `GetPatchInfo` here.

### A lock taken in a prefix is held forever after the method throws

**Cause.** The patched method rethrows on failure, so a postfix never runs.

**Rule.** Bracket a throwing method with prefix plus finalizer, never prefix plus postfix.

**Check.** Force the target to throw and confirm the lock is released.

### A bug in a custom hook breaks the native feature for everyone

**Cause.** A throw inside a Harmony prefix propagates into the game's own flow, so the native feature breaks for every user, not just on the custom path.

**Rule.** Wrap hook bodies in try/catch and return `true` (fall through to vanilla) on any exception. Degrade your feature, never the game. Guard against your own re-entry with a `[ThreadStatic]` flag.

**Check.** Throw deliberately inside the prefix and exercise the vanilla path.

## Loot tables built by code

### A spawner node stops dropping after you add a table or prefab

**Cause.** `MultiSpawner.count` is one list for prefabs and tables. `Spawn` reads `count[i]` for `prefabs[i]`, then `count[prefabs.Count + j]` for `distributions[j]`. A missing count throws inside `Spawn` and the node stops dropping.

**Rule.** A new roll table is appended to `distributions` with its count appended to the end of `count`. A new fixed prefab's count goes in at index `prefabs.Count`, ahead of the table counts.

**Check.** Research only (from the decompile). Spawn from the edited node and confirm both the old and new entries drop.

### A `Distribution` item built by reflection throws during a roll

**Cause.** `BaseItem.GetValue` loops over `multipliers` whenever the caller passes attributes; a null array throws. The roll also builds a dictionary keyed by the item object. From the decompile.

**Rule.** Give a reflection-built item an empty `multipliers` array, never null, and never put the same item object in the list twice.

**Check.** Research only: a suggested check that has not been run. Roll the table with attributes passed and confirm no exception.

## Wire format and message limits

### A custom message type never dispatches, or a stock client cannot join a TavernLib server

**Cause.** `MessageType` is 5 bits vanilla and 8 on [TavernLib](https://github.com/ModdingTavern/TavernLib). Without [TavernLib](https://github.com/ModdingTavern/TavernLib), `MessageProcessor.ProcessSingleMessageFromData` does `SerializeBits(ref value, 5)`: values 0 to 31, regardless of the declared enum's range. The native enum ends at `VoiceChat = 30`, which a community voice mod already uses. Stock [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.x Harmony-prefixes `ProcessSingleMessageFromData` and `StartSerialize` (`MessageExpanderPatch`, no server-only gate) to widen the field to 8 bits in every process that loads it: the server and every launcher-patched client. A stock client's `RequestJoin` (5-bit 9, then payload bits) reads as 8-bit 79, so the server logs `Unsupported message type: 79` and the join never completes.

**Rule.** On a vanilla-width link, 31 is the one free value (nothing native references it), with gaps at 3, 5, 8, 14, 16, 18, 19 and 27 as fallbacks. Unhandled types are skipped gracefully (logged "Unsupported message type", length-prefixed skip). Types above 31 work only when both ends run [TavernLib](https://github.com/ModdingTavern/TavernLib); before registering one, check on both sides that [TavernLib](https://github.com/ModdingTavern/TavernLib) owns prefixes on those two methods. Keep a shared wire map: on a [TavernLib](https://github.com/ModdingTavern/TavernLib) stack 32 and 33 are [TavernLib](https://github.com/ModdingTavern/TavernLib)'s own and [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) uses 35. Check the message number registry (see `reference/message-numbers.md`) before you pick a number, since two mods that pick the same one break each other. A [TavernLib](https://github.com/ModdingTavern/TavernLib) server cannot talk to an unmodded client, because that client reads 5-bit types; the community Quest build uses [TavernLib](https://github.com/ModdingTavern/TavernLib)'s message format (see joining community servers from Quest (see `quest/joining-community-servers.md`)).

**Check.** `Harmony.GetPatchInfo` on `ProcessSingleMessageFromData` shows whether [TavernLib](https://github.com/ModdingTavern/TavernLib)'s prefixes are in. Round-trip a frame through the real reader and writer in-process (a `selftest` console verb) before shipping. For vanilla compatibility, join with a client that has no [TavernLib](https://github.com/ModdingTavern/TavernLib) and look for `Unsupported message type: 7x` in the server log.

### A message converted to another encoding decodes as garbage, or its second serialization throws

**Cause.** Three facts about the game's serializers bite any mod that sends one message in two encodings, or relays a message it did not build. First, a finished message cannot be rewritten: `SerializeString` and byte fields `Align()` relative to the message start, so changing the width of a field in front of them moves the padding inside the payload and the result decodes as garbage. Second, some serializers change state as they write: `PlayerProgressionManager.NetworkSkillMessage` sets `sendingSkill = null` after writing, so a second pass throws a null reference, one per send in the server log. Third, recording the stream calls and replaying them into a second writer does not work either: `EntitySerializationMessage` casts the stream to `StreamWriter` and writes into it directly.

**Rule.** Serialize a message once per encoding, from the source objects, and only when a target needs that encoding; never convert bytes. Around a state-changing serializer, save and restore its state for the second pass (a prefix and postfix pair), and sweep for other serializers of that kind.

**Check.** Run the real serializer once per encoding and decode each result with the real reader.

### A message just over the limit is refused with "Message too large"

**Cause.** One message must stay under about 1.1 KB, and nothing fragments it. `KcpTransport.PacketSize => 1200`, `OutgoingPacketManager.PacketSize = 1200 - 100`, and `Send` refuses `byteCount + 2 + 1 > 1100`. There is no fragmentation above KCP; the 8 KB receive buffer is irrelevant.

**Rule.** Chunk at the application layer. Serialise JSON with `StringEscapeHandling.EscapeNonAscii` so one character equals one byte, chunk at about 800 characters with a seq/fin marker, and rely on the reliable channel being ordered so reassembly is plain concatenation.

**Check.** Send a deliberately oversized payload and look for the refusal line; check that the chunked path caps total response size too.

### A chatty server-side event source force-disconnects clients

**Cause.** kcp2k force-disconnects a client once 64 packets are queued on the reliable channel, so a flood does not merely lag the client.

**Rule.** Put server-to-client pushes behind a small per-connection token bucket (burst 4, refill 2/s works), and drop and count on overflow. Never disconnect a client for flooding you either: drop inbound frames instead.

**Check.** Expose push-drop counters in a status command and watch them under a synthetic event storm.

### After a server crash, the log fills with unauthenticated packet lines

**Cause.** After a hard server crash and restart, the log fills with 1,400 to 2,400 lines of `KCP: received unreliable message while not authenticated. Disconnecting the connection` (about 20 to 30 per second) within about two minutes of the socket coming up, then stops on its own. A hard server death sends no close. Clients keep their `Connection` approved for minutes (seen still sending 75 to 90 s into the outage and about 2 minutes after the new socket opened) until the game's own disconnect fires. kcp2k drops the unauthenticated packets before any mod code runs, and its `OnError` action is unset ("OnError Action is null. Logging with Nlog instead."), so every one is logged. Vanilla movement sync alone produces this rate; it is not a voice mod bug.

**Rule.** Read the burst as fallout of the hard death, not an attack or a mod bug. A client mod that transmits on its own (voice) should gate on liveness: stamp the last inbound packet (`Connection.ReceivePacket` fires per packet on the main thread) and stop sending after about 6 s of silence. Server-side, wiring kcp2k's `OnError` to a rate-limited logger quiets it for every client.

**Check.** Kill the server mid-session and count the lines after restart. The liveness gate is built, not run.

### A client action plays perfectly and the server rejects it as unknown

**Cause.** A validation table is duplicated in two files (a client copy and a server mirror). An entry added to only one side is accepted by the client and refused by the server. In a headset that is indistinguishable from a bug in the client mod itself. The same shape applies to a client and server skill-tree row table.

**Rule.** Duplicated cross-boundary tables need a test that parses both files. Make the lockstep a test, not a discipline: parse both source files with regexes at build time and fail on any drift in keys, values or numeric constants. Read those constants off the source line rather than assuming them. See offline check suites (see `testing/offline-suites.md`).

**Check.** Add an entry to one side only; the suite must fail at edit time, long before a live test.

## Ports and listeners

### Port 1760 answers HTTP 404 instead of a WebSocket handshake

**Cause.** Port 1760 has no listener unless the server's own token carries `debug_features`. `ServerConsoleManager` opens 1758, 1759 and 1760 at boot only when the server's own login token carries `debug_features` (`CheckPermissions()` gating `StartRemoteConsole()`). The [Server launcher](https://github.com/ModdingTavern/TavernLauncher)'s offline-signed server tokens carry it, so a launcher-hosted server has 1760 from boot. Server tokens shaped like the old `startServer.bat` ones (Policy `game_access_public, server_access_pre_alpha, server_access_tutorial`) do not, so a container-hosted server using them never listens. Given the launcher's server tokens in its `.env`, one did: a WebSocket client then ran commands over 1760 with the server's `console_token.txt` (verified live). A firewall opens a door; it does not create a listener. There is a second recorded cause for the 404 itself, and the two have not been reconciled: a port with no listener refuses the connection, so an HTTP 404 means something did answer on 1760. On an early stock build, the WebSocket console classes visible in the decompile were not what that build served on the port. Dialling `ws://127.0.0.1:1760` gets "No module was able to serve the requested path", and opening the firewall does not help.

**Rule.** Give the server launcher-style server tokens, or run the console command `debug remote-console`, which starts the remote console at runtime. It is runtime-only, so re-run it after every restart. Keep 1758 to 1760 firewalled from outside. Never build an integration against a transport you have only seen in a decompile; without a listener, the fallback is polling `player list` on a timer.

**Check.** `ss -lntp` before and after: 1760 (plus TCP 1758 and 1759) appears. A 404 body means HTTP, not WebSocket. See network ports (see `reference/ports.md`).

### Work scoped around "port 1762" hits a protocol mismatch

**Cause.** 1762 means two different protocols. In the stock launcher, 1762 is a JSON-over-TCP auth, ping and tickets service. A server mod can put an unrelated service on the same number, such as an EmbedIO REST console.

**Rule.** Name the protocol, not just the port, in any design note. Also check the bind address: a service meant for loopback that binds `0.0.0.0` is open to the network.

**Check.** `ss -lntp` plus a protocol probe; the two answer very differently.

### Players join and buildings load, but forest terrain is broken

**Cause.** Port 1761/TCP was not open. The client downloads world and terrain cache over HTTP from `:1761/cache/...` while buildings arrive over the game channel on 1757/UDP, so the failure looks partial. The client log shows a cache download failure followed by a terrain generation error.

**Rule.** Open 1757/udp (the game channel) and 1761/tcp (the world-cache HTTP the client downloads terrain from); never the console ports. 1761/tcp is the load-bearing half. Opening 1757/tcp is harmless and unneeded; nothing is recorded as listening there (the TCP probe trap below explains why). Allow but leave unbound 1762/tcp so launcher probes get refused rather than dropped. Never open the console or admin ports.

**Check.** `curl http://<SERVER_HOST>:1761/cache/` from off the box; check the client's log for cache download failures. See join triage (see `hosting/join-triage.md`).

### The container is up, the world loads, and every join times out

**Cause.** Docker bridge networking binds the game port IPv6-only. Under the default bridge network the game bound UDP 1757 on the IPv6 wildcard only, and Docker's NAT forwards inbound IPv4 to a container IPv4 address where nothing is listening.

**Rule.** Use `network_mode: host` in `docker-compose.yml` and delete the `ports:` block. Host `net.ipv6.bindv6only=0` then makes the wildcard bind accept IPv4. Re-audit every port assumption afterwards: host mode removes Docker's isolation.

**Check.** `ss -ulnp` on the host should show `*:1757` owned by the game and wineserver.

### A TCP check on 1757 reads "server down", or `/proc/net/udp` shows no port

**Cause.** Game traffic is KCP over UDP; TCP 1757 is not a thing. And `/proc/net/udp*` prints ports in hex (1757 is `06DD`) while `ss` prints decimal.

**Rule.** A TCP probe cannot test the game port. Use a UDP-aware check or an actual client join, and never grep a hex-formatted source against a decimal port number.

**Check.** `ss -ulnp | grep 1757` on the host.

### Admin console commands make the world hitch on a busy server

**Cause.** Two independent causes. First, a console hosted on port 1761 shares one EmbedIO listener with the world-cache download, and the cache handler does a blocking copy. Second, a console that runs every command on the Unity main thread competes with the thread that streams and serialises chunks.

**Rule.** Moving the console to a dedicated port fixes the first cause only. If hitching persists after the port move, it is the main-thread cause, and the fix is command throttling, not networking.

**Check.** After the port move, look for chunk-serialisation log floods that correlate with slow commands rather than with request volume.

## The console and the event feed

### `PlayerJoined` and `PlayerLeft` never arrive on the event feed

**Cause.** On a server without a working `ConsoleEventsPatch` (the [TavernLib](https://github.com/ModdingTavern/TavernLib) bundled with launcher 1.8.2, and older stacks), the game declares them and nothing invokes them: their `Invoke` sites live in the dead Alta cloud console layer, with zero references across the whole decompile. The other fourteen events (including `PlayerStateChanged` and `PlayerMovedChunk`) fire from live game code. The socket authenticates and other events flow normally.

**Rule.** Synthesise them. Join from a `PlayerStateChanged` frame with `state == "Playing"` and `isEnter == true`, deduped against a roster set; leave (and any missed join) from a `Player.AllPlayers` roster diff on a timer while clients are attached; re-seed the roster silently on every attach so a reconnect never produces a join storm. Do not delete this synthesis on a stack you have not checked. The 1.4.x [TavernLib](https://github.com/ModdingTavern/TavernLib) DLL lacked the patch its source carries; the 1.5.0, 1.5.1 and 1.5.2 DLLs do contain `ConsoleEventsPatch`, and the public console libraries received native `PlayerJoined` and `PlayerLeft` live from a stock 1.5.2 server (1.5.0 and 1.5.1 were not checked). Keep the synthesis until a live 1760 subscription on your build receives one, and if you run both, dedupe: the patch's source can produce duplicates (its source subscribes `UserLeft +=` in a constructor postfix). Deleting the synthesis on a stack without the patch kills join and leave logging outright. More in the event feed (see `integration/event-feed.md`).

**Check.** Join with a feed client attached: nothing arrives for `PlayerJoined`, and the `PlayerStateChanged` frame arrives as `{"user":{"id":N,"username":"X"},"state":"Playing","isEnter":true}`.

### Every disconnect logs twice, one copy reading "ID: Unknown"

**Cause.** Join and leave reach the consumer by two independent paths: a feed push about every 15 s carrying ids, and a 10 s player-list poll with none. Both stay armed until a native feed frame is actually received, so a disconnect landing between the cadences is caught by both.

**Rule.** Hold polled join and leave events behind a grace window: hold each for 20 s before emitting, and let a feed frame for the same player (case-insensitive) cancel the held copy.

**Check.** Restart the game server and watch for duplicate lines around the reconnect. The poller re-arms on every feed drop, so re-check this after every restart, not once.

### A console client gets an empty or wrong result

**Cause.** The console's HTTP response is double-encoded: `{data:{ResultString:"<BOM>{...CommandResult json...}\r\n"}}`. The inner string is itself a serialised command result whose own `data.ResultString` holds the real text. On top of that sits the `Result` versus `ResultString` trap from the result envelope (see `server/result-envelope.md`). A client can also treat a legitimately empty answer as a missing one.

**Rule.** Normalise the double encoding once, at the transport boundary, surface `data.Exception`, and apply the empty-not-just-absent fallback there too.

**Check.** Round-trip a command whose correct answer is an empty string and confirm it is not mistaken for a failure.

### A feature stops routing after an unrelated console text change

**Cause.** Console reply prose is part of the wire protocol. A consumer routes behaviour by regex-matching literal phrases inside the console's plain-text reply, and parses listings with format-specific regexes. There is no structured status code, only prose.

**Rule.** Treat the exact wording of any console reply a consumer pattern-matches on as wire protocol. Grep the consumer's routing logic before changing any reply text.

**Check.** That grep, before the edit.

### A live test fails because every operation answers "announce mode"

**Cause.** Persisted operational mode can silently reset. The mode is persisted to a JSON state file and can be lost (fresh container, deleted UserData, failed write). The failure is invisible until an operation is attempted, and the operator is certain it was flipped to live earlier.

**Rule.** Run the status command, and flip the mode if needed, before every live test, and log the mode in the module's boot line. Make that line mode-aware, so a live server's boot line does not claim its operations are off.

**Check.** Run the status command before the first test step.

## Hosting web servers inside the game

### A newly added web path 404s though the module registered without error

**Cause.** EmbedIO cannot accept modules once the server is running. The server is built in a later lifecycle phase, and contributing after that is too late.

**Rule.** Collect every `IWebModule` before the server starts: let contributors register in an early init phase, and build the server once, with all of them, in a later phase.

**Check.** Log the number of attached modules when the server starts and confirm yours is counted.

### An access gate seems to work and unlisted addresses still get every page

**Cause.** A non-final EmbedIO module must write its own response and call `SetHandled()` to deny. EmbedIO dispatches modules in registration order and breaks the chain only when a module marks the context handled, which only a final handler does. `IsFinalHandler => false` alone denies nothing, and the request falls through to the file module: unlisted addresses get the page, the JS, every API listing and every asset.

**Rule.** The gate must be non-final, on base route `/` (a route of length 1 matches every path unconditionally), at index 0. To deny, it must write its own response body and call `SetHandled()` itself. An `ActionModule("/api")` would never see `/` or `/img/*` at all. Assert the gate's module index at boot.

**Check.** Request `/` and `/img/<asset>` from a non-allowlisted address and confirm you get the deny body, not the page.

### An EmbedIO-hosting mod fails to compile with CS0012

**Cause.** EmbedIO is netstandard2.0 and the facade is not implicit on the `csc` you are using from a net35 or net4x mod.

**Rule.** Reference `EmbedIO.dll`, `Swan.Lite.dll` and `netstandard.dll`. Use `HttpListenerMode.EmbedIO` so no `netsh` URL ACL is needed on Windows. See build environment for PC mods (see `setup/pc-environment.md`).

**Check.** A clean build with zero warnings, and the host serves on loopback.

### Reading game state from an HTTP or WebSocket worker fails

**Cause.** Compilation errors or a main-thread violation: the mod targets an old C# level (no async/await) and Unity APIs are not thread-safe.

**Rule.** Bridge Tasks back to the main thread and re-check the connection. Use `ContinueWith` plus an explicit dispatcher hop back to the main thread, and re-check that the connection or session still exists before answering (`if (!_clients.ContainsKey(connection)) return;`). Do not add an artificial timeout to the dispatcher hop: if the dispatcher is not draining, the console is equally dead, and the HTTP server's own timeout is the backstop.

**Check.** Disconnect a client mid-request and confirm no exception and no send to a dead connection.

## Bots, economies and races

### A double-clicked command mints two payouts for one deduction

**Cause.** Nothing held state between the balance read and the balance write across the awaited round trip. Two overlapping invocations both read the same starting balance and both passed the check.

**Rule.** A read, check, mutate sequence across an await gap needs a lock. Wrap it in a per-key exclusive lock, and refuse the second attempt rather than queueing it, so it fails visibly instead of silently duplicating.

**Check.** Fire the same command twice in rapid succession and confirm the second refuses or is provably serialised, not merely that it "seems to work".

### Stale or duplicate status messages pile up in a channel

**Cause.** Every update deleted the old tracked message and posted a new one. Two overlapping updates read the same tracked id, one lost the delete race, and both posted, orphaning the loser, which never updates again.

**Rule.** Edit a tracked message in place, and repost only on the platform's specific unknown-message error code. Serialise updates per server through one coalescing queue, and sweep orphans on reconnect by a footer marker, explicitly skipping any message carrying interaction metadata. See Discord bots (see `integration/discord-bots.md`).

**Check.** Trigger two near-simultaneous update sources and confirm exactly one message remains, edited rather than reposted.

### A seller receives a double payout for one sale

**Cause.** A "reopen so a refused payout can retry" mechanism did not distinguish a cleanly refused transfer from one that returned in an indeterminate state. Reopening after the latter let a retry pay out on top of coins that were never reclaimed.

**Rule.** Only reopen an order after an affirmatively refused transfer, never after an unknown outcome. Free (price zero) orders must skip the transfer step entirely to avoid an infinite reopen loop.

**Check.** Force a transfer into an indeterminate or timeout state in a test environment and confirm the order does not reopen.

### A simultaneous race probe reports no bug and masks a real one

**Cause.** Two perfectly simultaneous requests collide on an unrelated shared lock, and one is refused as busy before it ever reaches the step under test. A real gap, if there is one, is narrower and later in the flow, so a test at zero offset passes whether or not the bug is there.

**Rule.** When you test your own code for a race, stagger the second attempt into the step you are testing, and run the test at several offsets.

**Check.** In a test environment, confirm the test finds a known gap at the staggered offset and not at zero offset.


---

# Two-step writes and admin surfaces

File: `traps/admin-surfaces.md`

Traps in preview then commit flows and panels.

Admin panels and bots that change a live server usually split every destructive write into two steps: a preview that shows what would happen and mints a token, and a commit that spends the token. The traps below are the ways that pairing, the sessions around it and the game's own in-VR admin tools leak more power than intended. The design they protect is taught in web admin panels (see `integration/admin-panels.md`); the client messages a server must check are in server trust (see `hosting/server-trust.md`).

## Preview then commit

### One confirmation click authorises many identical destructive writes

**Cause.** The take-preview call peeked the cached `(session, hash)` entry instead of removing it, and the hash was derived only from `(session, op, args)` with no per-take uniqueness. One click could authorise up to 25 identical writes within the preview window.

**Rule.** Consume the preview, do not peek it. Taking a preview must remove the entry on read. One preview authorises exactly one commit.

**Check.** A test that commits twice after one preview and expects the second to fail as stale.

### A token minted for one action commits a different action

**Cause.** A hash minted for previewing one action (delete slot 0) commits a different action (delete slot 3) in the same session. Hash lookup alone does not prove which action was previewed when a session holds several live previews.

**Rule.** Bind the preview to the action it previewed. Store the op plus its canonical args with the preview, and compare ordinally against the commit's own re-derived canonical form before allowing it through. Two shapes still leak. A token derived from the arguments is the same value every time the same edit is previewed: guessable, and the next preview reissues what was just spent. And a record that survives a mismatching commit is an oracle ("slot 0? slot 1? slot 2?"). So mint a random token per preview, remove the record first and then compare (a mismatch burns it), and carry the composed write payload on the record so the commit writes exactly what was previewed instead of recomposing it. When the game verb has no dry run of its own, the preview is a fresh read of the target, labelled as such, and a target that could not be read omits `current` rather than reporting it empty.

**Check.** Preview one address, commit another, and expect a mismatch refusal; then commit the first with the same token and expect a stale refusal. Count console writes per commit while you do it: each commit makes exactly one. The take-first and random-token parts are built, not run.

### A crafted request performs a deletion while claiming to preview it

**Cause.** This one is latent. If the confirm argument's value comes from client input, the difference between showing a deletion and performing one depends on the client being honest.

**Rule.** Never trust a client-supplied confirm value. The `confirmed` boolean comes from which route is running (false on the preview route, true on the commit branch) and it overwrites whatever the caller supplied, before validation.

**Check.** Read the render path: the forced value must be assigned unconditionally, not defaulted.

### A refused dry run comes back with a working confirm button

**Cause.** A refused two-step dry run ("slot 3 is empty") returns a valid preview hash, and confirming it burns a destructive-budget unit only to repeat the refusal. The transport-level reply is `Ok = true` whenever the command ran and returned a string, regardless of what the string says. A two-step verb that reports approval or refusal only in the body of its reply puts both inside that same successful reply. The outer envelope is covered in the result envelope (see `server/result-envelope.md`).

**Rule.** A refused dry run must not mint a preview. Read the verb's own approval flag in the reply body explicitly and treat it as strict: a missing flag is a refusal, not a maybe. Mint no preview when it is absent.

**Check.** Dry-run an operation that must refuse and confirm no preview hash comes back.

### An exhausted session burns its preview on a request refused for budget

**Cause.** Budget spend and preview consumption ran in the wrong order, so the single-use preview was spent on a request that was then refused as over budget, forcing a wasted second round trip.

**Rule.** Check budget before consuming the preview. Peek the remaining budget before taking the preview; spend only after the preview record is confirmed to match.

**Check.** Exhaust the budget and confirm the preview survives the refusal.

## Sessions, addresses and caches

### Behind a reverse proxy every session pins to the proxy's address

**Cause.** There were two implementations of source-IP resolution: one reading the remote endpoint directly, one resolving through a trusted forwarded-header check. They agree only while nothing fronts the service. Behind a proxy, the per-IP rate limiter buckets the whole internet into one counter and a session-IP-pin check can never fire again, while the status command keeps reporting the filter as healthy.

**Rule.** One answer to "who is calling": one internal `SourceIp` method, and every caller uses it.

**Check.** Put a proxy in front and check that the recorded source addresses differ per client.

### The idempotency cache grows for the life of the server

**Cause.** A fresh idempotency token is minted per request, so in normal operation nothing is ever read back; the cache only matters for a genuine retry, which is rare. A polling dashboard alone stores on the order of ten full response bodies a minute.

**Rule.** Give the idempotency cache a TTL: expire entries after 60 s, pruning on every store.

**Check.** Watch the cache size under a polling client.

### An admin who opens a notification late is locked out of their own server

**Cause.** A handoff link lives about 120 seconds, so "the link expired" is the ordinary failure mode, not an attack signal. Blocking on the first failed exchange locks out a legitimate admin.

**Rule.** Do not block on the first handoff failure. Block an address only after several consecutive failed exchanges (5), for a bounded period (15 minutes), and reset on the next success.

**Check.** Fail once deliberately and confirm the next attempt is allowed.

### A status page reports about 56 years of uptime

**Cause.** Mono's `Process.StartTime` can be unimplemented or epoch-shifted (reading as a 1970 start). A guard of merely `> 0` accepts exactly the corrupted large positive value it was meant to reject.

**Rule.** Bound uptime at both ends before trusting `Process.StartTime` (`0 < seconds < ~10 years`), fall back to your own start time, and label the source explicitly in the response.

**Check.** Read the labelled source field on a Mono host.

### Static files carry `max-age=0, must-revalidate` instead of the gate's `no-store`

**Cause.** A security header set by a gate can be overwritten downstream. EmbedIO's `FileModule.SetDefaultCacheHeaders` runs after the gate and overwrites the header it set.

**Rule.** This is benign: static files carry no secrets, and API responses never touch the file module, so they keep `no-store`. The trap is misreading it as the gate failing to run.

**Check.** Compare the headers on `/api` responses with those on static files.

## Grants and permission keys

### Removing someone's permission has no effect on their open session

**Cause.** Permissions are frozen at session mint, so a revoked role does not reach a live session.

**Rule.** Expiry or an explicit console revocation is the only way to end a live grant. Ship a "list sessions" command: it is the only view of who currently holds what.

**Check.** Revoke a role and run the sessions command.

### A permission tile that no administrator can ever use

**Cause.** A restore capability is a creation key: back up, the player stashes the item, restore duplicates it. Creation keys were deliberately kept disjoint from the shared panel key set, so a key that is both is unusable by construction.

**Rule.** Keep creation-capable keys out of the shared permission set. Assert the two sets are disjoint in the test suite; a restore-style verb needs its own explicit grant that nobody holds until issued.

**Check.** The set-intersection assertion fails the build the moment a key lands in both sets.

## The game's own in-VR admin tools

### Server settings change with no admin command run

**Cause.** The game ships an in-VR developer board that edits server settings, and a stock server does not check who sends those changes, so server settings can change silently. Research only, from the decompile.

**Rule.** Add a server-side check that accepts a settings change only from staff, identified by connection login (see players, connections and identity (see `server/players-and-identity.md`)), and log every refusal.

**Check.** From an ungranted client, try to change a setting: the server logs a refusal and `settings list server` is unchanged. Built, not run.

### A client can claim developer powers

**Cause.** Some server-side developer perks trust a status that the client controls. Partly verified live; the rest is from the decompile.

**Rule.** Add a server-side check that refuses every developer-tool request unless the server itself granted the player that power, and never take a player's status from what the client reports. When a prefix drops an entity message, first consume the bytes the handler would have read so the stream stays aligned.

**Check.** From a client with no grant, a developer-tool request does nothing and the refusal is logged. Built, not run.


---

# Measurement, voice and client actions

File: `traps/measurement-and-voice.md`

Traps in measuring, audio and speech input, and the feedback and authority of client actions.

This page collects the traps that come from measuring the wrong thing, from audio and speech input on a game that ships with Unity audio disabled, and from the feedback and authority of client actions that a server has to judge. Several of them are hard to see because every check passes while the thing being checked is not the thing that matters. Performance levers are taught in graphics levers and performance (see `client/graphics-and-performance.md`), voice in voice and audio (see `systems/voice-and-audio.md`) and proximity voice (see `systems/proximity-voice.md`), and speech input in speech recognition input (see `systems/magic/incantation-and-voice.md`).

## Measuring performance

### Every arm of a performance sweep lands on the same frame time

**Cause.** A vsync lock makes frame time useless as a metric. The app is locked at the headset refresh (72 Hz, so 13.889 ms) by the OpenVR compositor. Cutting GPU work just idles longer, so mean frame time structurally cannot rank a lever. `QualitySettings.vSyncCount` reads 0: the lock is the compositor, not that setting. In one sweep every arm of an eight-arm test (baseline plus seven levers, 150 frames per arm) landed within about 1.3% of the same value, and a frametime-driven adaptive loop never engaged.

**Rule.** Drive anything adaptive on dropped frames, not frame time. Report a vsync-lock percentage column in every bench row and declare the mean unusable above about 0.90. Under a lock, measure GPU time.

**Check.** See whether every arm sits within about 1% of the refresh period; if so, the metric is saturated.

### A performance measurement runs cleanly and answers a question nobody asked

**Cause.** The sweep triggered on "player stands still", which is precisely the condition where the reported problem does not reproduce. The result is a valid measurement of a non-problem.

**Rule.** Run the probe where the problem lives. Give probes an on-demand trigger and run them under real load.

**Check.** Compare the probe's trigger condition with the reported repro conditions before the headset goes on.

### A "1% low" column is noisy and equals the max frame time

**Cause.** `lowN = max(1, frames/100)` gives `lowN = 1` at 150 frames, so the column is literally the single worst frame.

**Rule.** Check the percentile divisor: `lowN = max(2, n/100)`. Refuse the statistic below 200 frames. Ship mean-of-worst-1% and p99 as separate named columns and never compare one against the other.

**Check.** Compare the column against the max across rows.

### A subsystem gated on a GPU number engages on a healthy frame

**Cause.** An unidentified quantity gets no vote. `XRStats.TryGetGPUTimeLastFrame` returns a number that is wrong in every unit system: about 0.40 is roughly 15 times too low to be milliseconds for a stereo 2232x2292 render, and a healthy 72 fps baseline recorded a max of 1.2293, which rules out a 0 to 1 fraction of the frame period. A threshold written as a fraction (0.85) was compared against it anyway.

**Rule.** Treat the number as strictly relative and never compare it to an absolute threshold. Sample it and print it as calibration evidence, tagged as uncalibrated, and keep it out of any decision until the units are known and someone opts in.

**Check.** Run a bench arm at a reduced eye-texture scale and check that the reported eye dimensions shrink in the same row. If the GPU number moves with them, it tracks real cost.

## Speech and microphones

### A speech recogniser reports running with zero errors and zero recognitions

**Cause.** "Engine running, no errors" is not proof of a working pipeline. Engine status APIs prove the recogniser object initialised, not that audio is reaching it. One recogniser reported supported, running and error-free for 31 minutes with no recognitions at all.

**Rule.** Never treat clean status as proof of a live pipeline. Pair it with an independent, same-moment listen test from outside the process.

**Check.** Run a standalone desktop listener against the same default device in the same hour and compare.

### In-game keyword recognition is deaf while a desktop script hears fine

**Cause.** In-game keyword recognition stays running but deaf and dictation cancels instantly, while the identical desktop speech engine on the same default microphone in the same hour hears fine from a plain PowerShell script. The mechanism is probable but unverified: Windows 11 24H2 breaks the OneCore/WinRT speech stack that Unity's native Windows.Speech binding uses for Win32 processes, while classic desktop SAPI in a plain .NET Framework process is unaffected. Separately and independently, `System.Speech` cannot be loaded and driven from inside the game's Mono CLR the way a standalone .NET Framework exe can, because that GAC assembly registration is Framework-specific. These are two different dead routes; do not conflate them.

**Rule.** In-process speech recognition is dead on this stack. Do not retry either in-process route; run the recogniser in a separate helper process that talks to the game.

**Check.** Verified live, repeatedly: in-game keywords running but deaf plus instant dictation cancellation, against seven successful recognitions (one at 0.95 confidence) from the desktop script the same hour.

> **Dead end: Speech recognition inside the game process**
>
> Unity's Windows.Speech binding and `System.Speech` loaded into the game's Mono runtime both fail, for different reasons. A separate process that does the recognition and talks to the game is the route that works.

### An app's microphone picker selects one device and the engine hears another

**Cause.** Only the OS default input device matters. `SetInputToDefaultAudioDevice()` and every SAPI consumer follow only the OS-level system default, and nothing else moves it: not headset software, not a voice changer, not in-game settings. A default left on a headset's virtual microphone is a common way to lose a whole test.

**Rule.** Change it in the OS sound settings' input list, and verify on that panel's own level bar while speaking.

**Check.** That panel.

### Dictation fails instantly with hresult `0x80045509`

**Cause.** The "Online speech recognition" privacy toggle is a separate setting from the personalisation toggle, and had never been turned on.

**Rule.** Check the privacy toggle before blaming the language pack. Enable it explicitly before assuming a missing recogniser.

**Check.** The telltale pattern is a desktop recogniser that is installed while the consent registry value is absent.

### Every software audio check passes and the microphone reads silence

**Cause.** A quiet room reads zero, and a hardware mute also reads zero: two different causes with one symptom. Some USB microphones have a hardware tap-to-mute that streams valid-looking zeros invisible to every Windows API. And an unattended level sample in a quiet room legitimately reads zero, even with the correct default endpoint, unmuted, right volume and consent granted.

**Rule.** Physically check the device's mute LED before any software-side diagnosis, and never conclude "device broken" from an unattended sample. Use a live speak-now listener that prints both the meter and the recognised text.

**Check.** The corrected test with the same microphone recorded a peak level of 38 and seven recognitions.

### `Microphone.devices.Count == 0` with a working microphone plugged in

**Cause.** `UnityEngine.Microphone` is dead in this build. The game ships with Unity audio disabled (it uses Wwise), which kills Unity's own FMOD-backed Microphone and AudioSource layer entirely, independent of hardware.

**Rule.** Never use `UnityEngine.Microphone` to diagnose microphone health here. Use OS-level checks.

**Check.** A standalone `winmm` P/Invoke program on the same machine found two devices while the in-game layer found zero.

### A "mic level 0 for 30 s" warning fires while words stream in

**Cause.** On some virtual audio devices (confirmed on a VR headset's virtual microphone) the level callback reads 0 constantly even though recognition works at about 0.95 confidence. Level and recognition health are not the same signal.

**Rule.** Stamp the audio clock on recognitions, not only on the level meter. Stamp the loudness clock on every recognition event too, and have the level line say "(words flowing)" when the meter reads zero but recognitions arrive.

**Check.** Speak during a run; the silent-mic warning must not appear while word events are logging. Seen live: 71 word events with the meter pinned at 0.

### Swapping one grammar silently kills another

**Cause.** `UnloadAllGrammars()` is engine-wide once more than one grammar is loaded on the same recogniser, so an independently loaded second grammar dies and single-word recognition stops with no error.

**Rule.** Unload only the specific grammar object that changed.

**Check.** Load two grammars, swap one, and test the other.

### A recognised word is accepted at high confidence and its action never fires

**Cause.** Phoneme collisions are defects, not user error. Two words in a closed set collided: one was returned as the other at 0.82 confidence, twice, because they share a consonant and rounded-vowel core. The code looks correct, and the losing word's action simply never fires.

**Rule.** Keep the accepted word set closed and phonetically distinct, and treat a collision as a data fix: renaming one word (adding a syllable) is a one-line change.

**Check.** Log every recognition, including below-threshold ones marked as ignored. Without that, the wrong word arriving at 0.82 is invisible.

## Feedback and authority for client actions

### A wind-up animation fires on an input that does not decide the outcome

**Cause.** The wind-up is attached to an earlier input because the final mode is only known after a later one. That holds while each category has one action, and is wrong the moment a category carries two with different modes.

**Rule.** Telegraph the input that actually decides the outcome. Telegraphing asserts the action is already determined; if a later input can still change it, you have built a lie into the feedback. Move the telegraph onto the deciding input and leave at most a hint on the earlier one.

**Check.** Name a category whose actions span modes and check the telegraph does not commit.

### A refused action still plays the full animation and reads as success

**Cause.** The client had no channel to learn the server's verdict, so it always rendered the optimistic outcome.

**Rule.** Push the outcome back, and fizzle anything short of success. Carry an explicit outcome (refused, partial, succeeded) on the push, and make anything short of success visually distinct. Run that path before any cosmetic setting is consulted: it is correctness, not decoration. Spare remote actors: another player's action is not yours to cancel.

**Check.** Trigger something you cannot afford or have not unlocked; the visual must die differently from a normal completion.

### Players are charged for refused actions, or refusals leak capabilities

**Cause.** Gate order was treated as style rather than as the security property it is.

**Rule.** Run every check that can refuse a client request (is it allowed, can the player afford it, is it rate limited) before anything is charged; charge before the effect is applied; refund when the effect fails. A dry-run path, if the handler has one, returns before any charge. Keep that order fixed and assert it in an offline test. See server effects and custom stats (see `systems/magic/spells-and-effects.md`).

**Check.** An offline test over the handler's order (see offline check suites (see `testing/offline-suites.md`)), plus a live refused action that leaves the balance untouched.

### The server acts on a client's claimed mode or aim

**Cause.** The server trusted what the client said about the action. A client message carries intent; the server decides the outcome.

**Rule.** Validate the claimed action against a server-side table and require the claimed mode to equal that table's mode. Bound any aim the client sends, re-raycast on the server, and require the origin to be within a few metres of the player's own position. More in server trust (see `hosting/server-trust.md`).

**Check.** In an offline test, feed the handler a request whose mode does not match the table, and one whose origin is far from the player, and confirm both are refused.

## Art and voice playback

### A ripped game asset PNG looks like a blank white square

**Cause.** The native glyph style is white line art on transparent alpha, so on a white background it looks blank.

**Rule.** Preview ripped art on a dark ground before concluding the rip failed.

**Check.** Open the same file on a dark background.

### After a respawn, the customizer or a cave teleporter, a player hears nobody

**Cause.** Those transitions rebuild the player rig. Others still hear the player and mouths still move, but the player hears nobody until they relog. The `AkAudioListener` on "VR Head (ears)" goes away and a new one registers about 300 ms later (listener count 1, then 0, then 1). Wwise copies `AkAudioListener.DefaultListeners.ListenerList` into each emitter when it starts playing (a snapshot), so voices already playing stay bound to the dead listener: decode, energy and reads all look healthy and nothing is audible. The teleporter rebuilds the rig without leaving the `Playing` state, so a state-machine trigger cannot cover it, and an identity-change trigger misses it as well.

**Rule.** Rebind voice emitters when the rig rebuilds the audio listener. Watch the default listener set every frame and rebind on the dip (empty to non-empty): stop each playing ID, destroy the emitter, repost. Guard "have I bound before" with a plain bool: a stored reference to the destroyed old listener reads as null (Unity fake-null) and silently disables the rebind.

**Check.** Log the listener count and instance id on each change. At a death, a customizer exit and a teleporter, expect a rebind line and audio continuing. All three are verified live.

### A player who restarts their game and rejoins is silent to everyone online

**Cause.** Later joiners hear them fine, and a soft relog without a restart works. The receiver kept per-speaker state keyed by the permanent `UserInfo.Identifier`, never removed it when the speaker left, and dropped any talkspurt not newer than the last. A restarted client's counters start from 0, so every packet looks old. The relay kept the same watermark per connection.

**Rule.** Drop per-speaker stream state on leave, or accept a backward jump as a restart (sequence below 25 and either a large backward spurt jump or a receive gap over 10 s, wrap-safe). Also retry a failed Wwise `PostAudioInputEvent`: a single try left that speaker silent all session.

**Check.** A test that sends spurt 10000 after a watermark of 40001 and asserts it is accepted; it must fail without the fix.


---

# Dead ends

File: `traps/dead-ends/index.md`

Approaches that were tried and provably do not work, with the mechanism and the alternative.

A dead end is an approach that was tried and provably does not work. Not a bug to work around: a wall, with a mechanism behind it. Each entry says what was tried, why it cannot work, and what to do instead.

Check here before designing anything ambitious. Most of these looked reasonable, and several were built before the wall was found.

The entries are split by area: server and content (see `traps/dead-ends/server-and-content.md`), client (see `traps/dead-ends/client.md`), platform and networking (see `traps/dead-ends/platform-and-networking.md`), progression (see `traps/dead-ends/progression-and-magic.md`) and tooling. The last page, Tooling and process dead ends (see `traps/dead-ends/tooling-and-process.md`), also lists the ones that only look dead: things widely believed impossible that turned out to work once the real cause was understood.

For the long form of the biggest questions, with the evidence, see the feasibility studies (see `history/studies/index.md`).


---

# Client dead ends

File: `traps/dead-ends/client.md`

Art, input, performance and voice approaches that do not work.

Every entry here was tried against the real PC build of the game (Unity 2020.3.23f1, Mono `net35`, game assembly `Root.Township.dll`, around 462k decompiled lines) and failed for a reason you can point at. Read this page before you start a client feature, not after: most of these ideas look obvious, several have code paths that run cleanly and do nothing, and a few could only be disproved live. Each entry gives the mechanism so you can tell whether your variation escapes it.

Each entry carries a verdict. **Final** means the mechanism closes the route. **Conditional** means a named change would reopen it. Where a claim was only read from the decompile and never run live, the entry says so.

Server, registry and console dead ends are on Server and content dead ends (see `traps/dead-ends/server-and-content.md`). Routes that only look dead (and are not) are on Tooling and process dead ends (see `traps/dead-ends/tooling-and-process.md`).

## Assets, art and visuals

### Delivering custom models, textures, names or new prefabs to unmodded clients

**Tried.** The obvious plan: author a new sword, creature or decoration, register it on the server, and expect stock clients to render it.

**Why it fails.** All art in this build ships as Unity Addressables: a 3.3 MB `catalog.json` (Addressables 1.18.19) over 646 opaque, hash-named `.bundle` files under `A Township Tale_Data/StreamingAssets/aa/StandaloneWindows64`. They are keyed by GUID and address and cannot be separated by file name. A vanilla client can only render asset hashes that already ship in its own bundles, and there is no server to client asset channel of any kind. Anything the server names by a hash the client lacks resolves to nothing. This is a wall, not a difficulty.

**Verdict.** Final for vanilla clients.

**Instead.** Three real routes, cheapest first:

1. Reuse existing prefab hashes and repurpose them. The game has thousands of spawnable prefabs, and `CanBeSpawnedThroughCommand` marks the usable ones.
2. Liquid RGBA tint, the one genuine server to vanilla visual channel. Liquid colour is a 0..1 float per RGBA channel sent by value in `LiquidData` and coloured natively by the client, so custom potion colours render on every stock client. Custom liquid effects ride the same by-value path. See Liquids, drinks and buff visuals (see `systems/liquids-and-effects.md`).
3. A client mod. It only affects players who install it, but for them the wall is gone. See What a server can and cannot add (see `systems/custom-content-limits.md`).

### Compiling shaders at runtime for custom effects

**Tried.** Writing a custom shader for a glow, circle or overlay and compiling it at runtime inside the client mod.

**Why it fails.** Unity player builds have no runtime shader compiler. Only shaders already compiled into the build exist.

**Verdict.** Final.

**Instead.** Compose from shaders that ship. A live material census on this build counted these as useful: `Legacy Shaders/Particles/Additive` (16 materials use it), `Mobile/Particles/Additive` (14), `Sprites/Default` as the fallback floor, plus `Township Tale/NO Wind Foliage` (37 materials), `Township Tale/WindFoliage` (23) and `Township Tale/Cheap/SimpleStandard`. See Procedural art and effects (see `client/procedural-art-and-vfx.md`).

### Shipping font assets for in-game text and runes

**Tried.** Loading a font asset to draw rune bands and glyph text on a procedural visual.

**Why it fails.** Font assets are unknown Addressables on this build, the same wall as custom models above.

**Verdict.** Final.

**Instead.** Strokes drawn by a procedural painter, each glyph generated from an integer hash, with no font dependency at all. See procedural art and effects (see `client/procedural-art-and-vfx.md`) and circles and procedural art (see `systems/magic/circles-and-procedural-art.md`).

### `new Material(found)` as a way to get a shader

**Tried.** Finding an existing material that uses the shader you want and cloning it with `new Material(existingMaterial)`.

**Why it fails.** The copy constructor inherits the donor's entire property block, UV tiling and offset included. On a clamped texture this silently destroys the mapping, and the result looks nothing like what you meant.

**Verdict.** Final for getting a shader only. Cloning is still right when you want the donor's whole look.

**Instead.** `new Material(found.shader)`: take the shader off the donor, not the whole material, then set only the properties you mean to set, including an explicit per-layer UV tiling and offset reset. `Shader.Find("...")` does resolve on this build for a few names that were checked (`Sprites/Default`, `Hidden/Internal-Colored`, `Standard`), but it has not been checked for the shader set in general, so take the donor's `.shader` first and use `Shader.Find` as the fallback.

```csharp
var mat = new Material(donor.shader);
mat.mainTextureScale = Vector2.one;
mat.mainTextureOffset = Vector2.zero;
mat.mainTexture = myTexture;
```

### Hiding ambient grass by binding to `GrassClump`

**Tried.** A "hide foliage" performance toggle that finds and disables `GrassClump` components. The type exists, is named exactly right, and looks like the obvious binding.

**Why it fails.** `GrassClump` is a harvestable buried pickup: a crafting component dug out of the ground like flint and rocks, not scenery. Hiding it makes buried resources invisible, which is a gameplay change, not a graphics setting. The decompile confirms it once read properly: `GrassClump` has exactly one reference in 462k lines, its own class declaration. Nothing constructs, finds, culls or LODs it, and its `Start()` just picks a random mesh variant, which is the signature of a spawned item prefab.

Related types were ruled out in the same pass. `GrassClumpHolder`, `GrassBlade`, `GrassBladeMesh` and `GrassEditorHolder` are authoring-side mesh builders, not runtime renderers. `GrassManager : NetworkEntityBehaviour` is wind only: it drives a `_WindMap` global shader texture, networked roughly every 90 seconds, and is not a render toggle.

**Verdict.** Final.

**Instead.** Bind a specific world material (or a small set) under `Township Tale/NO Wind Foliage` or `Township Tale/WindFoliage`, chosen from a runtime renderer census. Do not bind the shader itself: those 60 materials also cover trees, bushes and crops, so a shader-level toggle hides harvestable bushes and repeats the same failure. See Graphics levers and performance (see `client/graphics-and-performance.md`).

> **Rule: A type existing does not make it the type you want**
>
> "Bind to a type, not a name" is right but not enough. Before you bind, check what the type does: who constructs it, who references it, what it hangs on. One reference in the whole assembly was the tell here.

### Binding foliage by GameObject name

**Tried.** Copying name bindings such as `"Grass LO Group"` and `"*_Grass_*"` from a community performance mod.

**Why it fails.** They matched zero objects in a live headset run, and the toggle visibly did nothing. Chunk content on this build is named `"Joined Mesh for <MATERIAL> LOD<n>"`, plus `Impostor` and `<asset>_LOD0/1` under `WorldLandmarkMarker` holders. Object names are derived from material names, and grass is most likely batched into a chunk-wide joined mesh rather than existing as one GameObject per tuft.

**Verdict.** Final for this build.

**Instead.** A runtime material census, then a material binding. Names are downstream of materials anyway, so there is no separate name route.

### A culling mask or layer for foliage

**Tried.** Dropping a layer bit from the eye camera's culling mask to remove vegetation cheaply.

**Why it fails.** A live dump of the 32-layer table shows no Foliage, Grass or Vegetation layer, and a sampled outdoor chunk puts its content on `Default`, `Terrain` and `Wall`, all load-bearing. No bit can be dropped.

**Verdict.** Final, based on a live dump of all 32 layers and one outdoor chunk sample.

### Fullbright with white ambient light and a big point light

**Tried.** `RenderSettings.ambientLight` set to full white plus a point light with roughly 60 m range, to light caves.

**Why it fails.** This build uses a custom deferred lighting model (`Hidden/Light Bouncing Model Deferred`). Cave and terrain shaders barely sample Unity's ambient term, so raising ambient does nothing underground. The point light's distance falloff then blows every nearby surface out to pure white. The result is a whited-out screen and caves that are still dark.

**Verdict.** Final.

**Instead.** Two opposed shadowless directional lights (no distance falloff), fog disabled, and a raised floor under the atmosphere's own ambient curve rather than a replacement of it. Reassert all of it every frame: `AtmosphereManager` and `DayTimeManager` rewrite ambient and fog every tick. See Lighting, post-processing and recolour (see `client/lighting-post-recolour.md`).

### `Window.ShowTextPanel` and `Window.ShowOptions` on the native tablet

**Tried.** Using these public, invitingly named methods on the tablet's social window to put custom UI in front of the player.

**Why it fails.** They dispatch to serialized panel references (`simpleTextPanel`, `optionsPanel`, a confirm panel) that are not wired on that window. Those panels do not exist in its hierarchy, and the methods have no null guards, so calling them throws.

**Verdict.** Final for that window.

**Instead.** `Window.SwitchToPanel(Panel)` accepts any `Panel`. Inject your own `Panel` MonoBehaviour into the Pages hierarchy, clone native buttons, re-run the public `MapButtons()` discovery, then call `SwitchToPanel`. See Tablet pages (see `client/tablet-pages.md`).

### Reshaping terrain, moving the overworld or loading another scene live

**Tried.** Reshaping overworld terrain, lifting the overworld into the sky, building a new scene, and loading the Gymnasium scene on a running server.

**Why it fails.** The terrain is one Unity `Terrain` plus a runtime `ForestGenerator`, and nothing reshapes it. A new scene cannot ship. A server runs one scene: loading another means a different world, and a forced scene saves into the overworld's save folder.

**Verdict.** Final.

**Instead.** For "somewhere else", use a Domain (a per-player instance). For a custom world, start a server on the shipped Tutorial scene (a void) with its own save folder. To change the overworld, edit entities on the server (no client mod needed) and hide individual buildings with a client mod. See Worlds and scenes (see `systems/worlds-and-scenes.md`) and Caves, domains and custom worlds (see `systems/caves-domains-islands.md`).

## Input, hotkeys and VR

### Keyboard hotkeys through `UnityEngine.Input`

**Tried.** The standard [MelonLoader](https://github.com/LavaGang/MelonLoader) pattern: `if (Input.GetKeyDown(KeyCode.F1))` in `OnUpdate` to toggle a feature.

**Why it fails.** The game's Player Settings set Active Input Handling to Input System Package (New), which disables legacy input for the whole project. Every legacy `Input` read throws `InvalidOperationException` with the message "you have switched active Input handling to Input System package in Player Settings". It is not focus and not timing, and retrying never fixes it. The exception is caught somewhere up the stack and the mod carries on looking fine, so features behind hotkeys are silently dead.

**Verdict.** Final for legacy `Input`. Conditional for hotkeys as a concept: nobody has checked whether `UnityEngine.InputSystem` (`Keyboard.current`, `Mouse.current`) can be referenced from the game's `Managed` folder. That was never tried.

**Instead.** Build in-game surfaces rather than keybinds. The proven ones are a page added to the native wrist radial (the quick access wheel), a world-space panel, or an injected page on the native tablet. That is the better design in VR anyway, where there is no keyboard. See In-game UI surfaces (see `client/ui-surfaces.md`) and Quick access bubbles (see `client/quick-access-bubbles.md`).

> **Trap: A hotkey feature logs nothing and never fires**
>
> **Cause.** Legacy `UnityEngine.Input` throws `InvalidOperationException` on every read because the project uses the new Input System, and the exception is swallowed above your code.
>
> **Rule.** Never gate a client feature on `Input.GetKey*`. Use the wheel, the tablet or a world panel.
>
> **Check.** Wrap one `Input.GetKeyDown` call in a try/catch that logs the exception. You will see the Input System message on the first frame.

### Gesture triggers on `RawInput.HasSwipe`, `SwipeMotion`, `Gestures` or `GrabStrength`

**Tried.** Using the game's own gesture channels, reached as `PlayerController.Current` then `Left/RightController` then `PlayerInput` then `RawInput`, to fire a mod feature with a hand wave.

**Why it fails.** Measured live over 3,758 samples across both hands in a 33-minute VR session:

| Channel | Measurement |
|---|---|
| `HasSwipe == true` | 0 occurrences in 3,758 samples |
| `SwipeMotion` | `(0.0, 0.0)` in 3,758 of 3,758 samples |
| `Gestures` | identical to `SmoothLocomotion` in every sample where either is nonzero: `(0.3,0.3)`, `(0.1,0.4)`, `(0.3,-0.8)`, `(-0.1,1.0)` |
| `GrabStrength` | pinned at `1` on both hands at all times |
| `SecondaryAxis` (trigger axis) | flat `0.00` across 5,015 raw samples over 42 minutes, in a separate session |

The swipe path never fires. `Gestures` is not an independent channel: it is an alias of the locomotion stick, so a gesture trigger built on it collides with movement. `GrabStrength` carries no information. `ControllerInput` has exactly two float axes (`GrabAxis`, `SecondaryAxis`) plus `GrabStrength`, so there is no third axis to try. The game's own code agrees: its gesture path is marked as experimental and off by default.

**Verdict.** Final for all four channels.

**Instead.** `GrabAxis` is the one usable grab signal. It reads 0 or 1, and reads 1.00 and 0.97 in the same log lines where `SecondaryAxis` reads 0.00, so the property chain itself works. Use the wrist radial as the trigger. Detecting a swipe from hand transform velocity is the alternative to try. Untried leads: the game's own `SwipeTouch` and `LockForGestures` members, or re-arming on `GrabAxis` with a held-item veto to tell an empty-hand grip from carrying. See VR input, hands and movement (see `client/vr-input-and-hands.md`).

### VR freecam, spectator or third person as a persisting character

**Tried.** Swapping the local player to the game's own `FlyCamPlayer` to get a spectator or third-person camera in VR.

**Why it fails.** `FlyCamPlayer` is a separate, non-VR `PlayerController` entity, not a camera mode on your body. The VR camera is driven entirely by the headset, so swapping entities detaches and breaks the headset rig. The game has no native VR third-person view. Separately, `forbiddenSaveModes = { AutoCam, Fly }` means those modes get no player save and no character creation, so even if you got in, nothing would persist.

**Verdict.** Final as a persisting-character feature. The flycam itself is still a usable development view on a flatscreen client. See Flatscreen play and the flycam (see `client/flatscreen-and-flycam.md`).

## Performance levers

### `XRSettings.renderViewportScale`

**Tried.** The standard VR trick: render to a sub-rectangle of the eye texture to cut fill cost, set by hand or by an automatic quality governor.

**Why it fails.** On this OpenVR stack the compositor keeps sampling the full eye texture while the game renders only the sub-rectangle, so any value below 1.0 shows as a zoomed, cropped headset view. Measured live:

1. With the scale demonstrably applied (telemetry read `0.69982` for a requested `0.7`) and about 49% of the pixels rendered, `gpuMean` went up 1.5%.
2. An automatic quality governor that stepped it to 0.9 visibly cropped the view in the headset mid-session.

**Verdict.** Final for automatic use: no client mod should ever drive it on its own. Conditional for a manual retest after a SteamVR or OpenVR plugin update, kept default-off, with every write logged loudly in both directions.

**Instead.** `XRSettings.eyeTextureResolutionScale` really reallocates the eye textures and is the honest calibration lever. Log `eyeW` and `eyeH` in every telemetry row so a scale lever either demonstrably landed or demonstrably did not. See Graphics levers and performance (see `client/graphics-and-performance.md`).

### Lowering MSAA

**Why it fails.** The pipeline is deferred, and the forced `antiAliasing = 2` costs almost nothing. **Verdict.** Final.

### Foveated rendering

**Why it fails.** There is no vendor API path on Unity 2020.3 with the built-in pipeline. **Verdict.** Final for this Unity version.

### Physics timestep and GC tuning

**Why it fails.** Movement is client-authoritative on this build, so changing the physics tick risks desync with the server's view of where you are. **Verdict.** Final by policy. Nobody measured it.

### Disabling the Overview Camera as a duplicate scene pass

**Tried.** Assuming a second always-on camera means a second full scene render.

**Why it fails.** It measured at about 3.6% of app GPU, around 0.20 ms. A real duplicate scene pass would cost tens of percent.

**Verdict.** Final. Turning it off ships as free hygiene, not as a performance lever.

### Forking a community FPS counter as the measurement rig

**Tried.** Reusing a community FPS overlay instead of writing telemetry from scratch.

**Why it fails.** It cannot make the measurement that matters. It computes `1f / Time.deltaTime` once every 0.5 s and discards every other frame, so a 1%-low figure is out of reach by design. It also uses scaled `deltaTime`, has no CPU and GPU split, and calls `FindObjectsOfType<GameObject>()` twice a second while looking for the player.

**Verdict.** Final.

**Instead.** Build the rig:

- a preallocated ring buffer on `unscaledDeltaTime`;
- both 1%-low definitions computed separately, mean of the worst 1% and p99, as different columns;
- a `vsyncLockPct` column, the share of frames within 5% of the headset frame period. Above roughly 0.90 the mean frame time cannot rank levers at all, so check this column before you trust any sweep;
- `eyeW` and `eyeH` on every row.

### `OptimizationManager.Stop()` alone to pause the native quality governor

**Tried.** Calling the public `Stop()` on the game's own auto-scaler so it stops fighting your levers.

**Why it fails.** `UpdatePosition`, subscribed to a position-changed event, re-applies quality settings and restarts the stopped coroutine regardless of `Stop()`.

**Verdict.** Final.

**Instead.** Harmony prefix gates on both `Run()` and `UpdatePosition`, released only when the last active lever turns off. `Run` is overloaded (`public Run()` plus a private `Run(IPlayer)`), so `AccessTools.Method(t, "Run")` hits `AmbiguousMatchException` internally. Pass `new Type[0]` explicitly rather than relying on [Harmony](https://github.com/BepInEx/HarmonyX) to retry.

```csharp
var t = AccessTools.TypeByName("OptimizationManager");
var gate = new HarmonyMethod(typeof(Governor).GetMethod("Gate", BindingFlags.Public | BindingFlags.Static));
harmony.Patch(AccessTools.Method(t, "Run", new Type[0]), gate);
harmony.Patch(AccessTools.Method(t, "UpdatePosition", null), gate);
```

`Governor.Gate` is a static `bool` prefix that returns `false` (skip the original) while any lever is held and `true` otherwise. Add null checks and logging around it in real code.

## Voice

In-process speech recognition is dead on this class of machine, and the evidence below is thorough: five live runs plus a control listener outside the game. Do not retry it. The wider story is on Voice and audio (see `systems/voice-and-audio.md`) and Speech recognition input (see `systems/magic/incantation-and-voice.md`).

### In-process speech recognition through `UnityEngine.Windows.Speech`

**Tried.** The route looked ideal and was researched before it was built. All five `UnityEngine.Windows.Speech` types ship in this build's own `UnityEngine.CoreModule.dll` (checked by byte scan and with `ilspycmd`), and the native implementation strings (`PhraseRecognition`, `sapi`) are present in `UnityPlayer.dll`. The API is C# 5 and net35 compatible with no new dependencies: `KeywordRecognizer(string[], ConfidenceLevel)` or `GrammarRecognizer(srgsPath)`, then `OnPhraseRecognized(PhraseRecognizedEventArgs{text, confidence, semanticMeanings})`. The availability gate `PhraseRecognitionSystem.isSupported` returned `True` on the test machine.

**What happened.** The gate passes and the recognizer never hears anything. Across five runs:

- `isSupported = True`, status went `Stopped` to `Running`, a `KeywordRecognizer` was built with 6 phrases at `ConfidenceLevel.Medium`, `IsRunning = True`, it ran for 31 minutes, no `SpeechError` was ever raised, and there were 0 recognitions.
- Repeated at `ConfidenceLevel.Low`: still 0.
- `DictationRecognizer` completed instantly with `cause = Canceled`, twice, including straight after a restart.
- Every OS-side suspect was ruled out first. The Windows speech privacy toggle (`Speech_OneCore\Settings\OnlineSpeechPrivacy\HasAccepted`) was switched on after an initial `0x80045509` error. An `MS-1033-80-DESK` en-US desktop recognizer is installed. The default capture endpoint was correct for both the `eConsole` and `eCommunications` roles and read `muted=False, volume=67%`. The microphone ConsentStore read Allow in three places.
- The decisive A/B: minutes before run 5, a desk-side PowerShell listener using `System.Speech` against the same default microphone on the same machine heard 7 recognitions, including the target phrase at confidence 0.95. Outside the process hears. Inside the process is deaf and cancels instantly, same hour, same configuration.

**Probable mechanism (not proven, but it explains everything).** Unity's native layer binds the OneCore/WinRT speech stack: the `0x80045509` error text "Get to know me" is OneCore-era wording, and a `MS-1033-110-WINMO-DNN` OneCore token exists in the registry. Windows 11 24H2 appears to have deprecated or broken that stack for Win32 processes. PowerShell's `System.Speech` binds classic desktop SAPI (`MS-1033-80-DESK`), which works. `GrammarRecognizer` with SRGS rides the same dead `PhraseRecognitionSystem` and was not worth testing.

**Verdict.** Final for this class of machine (Windows 11, 24H2-era builds). Availability is settled too: the gate passes, so do not re-test it.

**Instead.** A sidecar process on the player's PC: a small .NET Framework 4.x console or tray exe using `System.Speech` with a `Choices` grammar. Let the mod host a loopback listener and the exe connect out, so there is no inbound firewall prompt. A line-delimited JSON protocol that names no engine lets you swap the recognition core later. Let the mod own the exe's lifecycle (start, kill, restart, and a write-once stable path to calm antivirus heuristics) and write the vocabulary file before it spawns the exe. Identity and authorization do not change: the sidecar is only an input device, and the server grants nothing on its say-so.

> **Dead end: The recognizer starts, runs and hears nothing**
>
> `PhraseRecognitionSystem.isSupported` is `True`, `IsRunning` is `True`, no error fires, and recognitions stay at zero for half an hour. The in-process Unity speech stack is broken on current Windows 11 for this game. Run recognition in a separate process with `System.Speech` and talk to it over loopback.

### `System.Speech` loaded inside the game process

**Tried.** The earlier plan, before the Unity speech types were found: load `System.Speech` inside the game's Mono and [MelonLoader](https://github.com/LavaGang/MelonLoader) process.

**Why it fails.** `System.Speech` is not in `A Township Tale_Data/Managed/` (269 assemblies, none for speech) and not in `MonoBleedingEdge/`, the runtime the game actually runs. It exists only in the Windows .NET Framework GAC, and Mono does not read the Windows GAC. Shipping the DLL beside the mod does not help: `System.Speech` is a thin managed shell over SAPI COM, and Mono's COM interop on Windows is partial. The original reasoning ("the base class library is .NET 4.x, so SAPI is there") confused the library version with the assembly being present: `mscorlib` 4.0.0.0 says nothing about `System.Speech` shipping.

**Verdict.** Final, and independent of the Windows 11 finding above.

### `UnityEngine.Microphone` and `UnityEngine.AudioSource` for capture and positional playback

**Tried.** The normal Unity way to capture the microphone and play audio positionally, for proximity voice.

**Why it fails.** The game ships with "Disable Unity Audio" set (it uses Wwise), which kills both APIs. `Microphone.devices` reads 0 in-process, whatever the real hardware is. Microphone names that appear in the game's launch log come from a mod's own winmm capture, not from Unity. A side effect: in-process Unity level meters are impossible on this build, so during voice debugging the Windows Settings level bar is the only witness that audio reached the device.

**Verdict.** Final for this build.

**Instead.** Raw `winmm` P/Invoke capture, proven in this game by two separate voice mods. See Case study: proximity voice (see `systems/proximity-voice.md`).

### A second consumer reading the voice mod's microphone ring buffer

**Tried.** Tapping an already-running proximity voice mod's audio ring for a recognizer, to avoid opening the microphone twice.

**Why it fails.** The ring is single-consumer by construction. `TryReadFrame` advances the read head, so it is a destructive read: a second consumer steals frames from the voice pump and audibly breaks proximity voice. `ring`, `head`, `tail` and `gate` are all private. One capture with two consumers needs a tee or fan-out added inside the capture class.

**Verdict.** Final as designed, and moot in practice. The Windows speech engine opens the default microphone itself in shared mode and coexists with a voice mod's winmm capture. That was later verified live in VR: 71 word events at about 0.95 confidence through the Oculus virtual headset microphone while the voice chat mod captured the same audio at the same time.

### The shipped but unwired Meta Voice SDK (Wit.ai)

**Found.** `Managed/` ships the full Meta Voice SDK: `VoiceSDK.Runtime.dll`, `VoiceSDK.Dictation.Runtime.dll`, `Meta.WitAi.dll`, `Meta.WitAi.Lib.dll`, `Meta.WitAi.Conduit.dll`, `Meta.WitAi.TTS.dll`, `Facebook.Wit.Dictation.dll`, `Meta.VoiceSDK.Mic.Common.dll`, `Meta.VoiceSDK.Mic.Other.dll` and `Oculus.LipSync.dll`.

**Why it is not the answer.** `Root.Township.dll` references it essentially nowhere (one `InternalsVisibleTo` attribute and nothing else), so it ships unwired. Wit.ai is also a cloud recognizer that needs an app token and network round trips, a different privacy and latency story from local recognition. Its capture layer rides the dead Unity `Microphone` path.

**Verdict.** Conditional and unexplored. Its microphone layer might be useful on its own; nobody tried.

### Discord-based proximity voice

**Idea.** A bot that moves nearby players into shared Discord voice channels.

**Why it was dropped.** It was never technically disproven. It was set aside once real in-game positional voice shipped as a launcher-official mod and covered the same need directly.

**Verdict.** Conditional: shelved, not ruled out.


---

# Server and content dead ends

File: `traps/dead-ends/server-and-content.md`

Registry injection, authority, stats and console approaches that do not work.

These are server-side and content approaches that were tried against the real game and a real self-hosted server, and failed for a reason you can name. Read the entry before you build the feature: several of these compile, run, report success and change nothing. Each entry gives the mechanism so you can judge whether your variation escapes it.

Each entry carries a verdict. **Final** means the mechanism closes the route. **Conditional** means a named change would reopen it. Where a claim was read from the decompile and never run live, the entry says so.

Client-side dead ends are on Client dead ends (see `traps/dead-ends/client.md`). Harmony, auth and networking dead ends are on Platform and networking dead ends (see `traps/dead-ends/platform-and-networking.md`).

## Registry injection

### The seam and its limit

Every `HashedGeneralValue<T>` registry in the game (about 50 of them, in `Alta.Values.dll`) uses the same lazy pattern: a `private static Dictionary<uint,T> items` filled by `Resources.LoadAll`. So the reflection seam for injecting an entry is identical across all of them. That is true, and it was over-generalised at real cost: a full reverse engineering pass on three registries came back negative on all three.

> **Rule: Injection needs a gameplay consumer that enumerates the registry**
>
> The shared `HashedGeneralValue<T>` seam is necessary but not sufficient. An injected entry only reaches players if gameplay code enumerates the registry (`HashedGeneralValue<T>.All`, or the private `items` dictionary) at match, spawn or tick time. Search the decompile for `HashedGeneralValue<T>.All` and exclude console `[Command("list")]` listers: they enumerate too, but drive nothing. With no gameplay enumeration, an injected entry is an orphan. Nothing points at it, it is never rolled, spawned or ticked, and no player ever sees it.

Cooking works because the pot matcher walks the whole registry on every check: `foreach (StewRecipe item in HashedGeneralValue<StewRecipe>.All)`. See Registry injection (see `systems/registry-injection.md`) and Cooking internals (see `systems/cooking.md`).

### Injecting a `PresetLootSet` for custom loot tables

**Why it fails.** `PresetLootSet` has 3 references in the whole assembly: a field, the class, and an empty `Create` helper. There is no `.All` and no by-hash `.Get` from gameplay. The loot system reaches a set only through `PresetLootModuleSaveData.set`, one authored set per loot entity, resolved by hash from save data at chunk load. `PresetLootSet.Spawn` iterates its own `entries[]`, not the registry. The injected set is server-side, safe for vanilla clients, buildable, and completely inert.

**Verdict.** Final for injection.

**Instead.** Mutate an existing set in place (see the mutation route below). Tuning drop chance through the Distribution registry's private `nullChance` float is the likely route for drop rates, but it is research only. The mechanism is in the decompile (`Distribution.GetRandomIndex` rolls `1 - nullChance`, times any global multipliers, before the weights), but no live run has proven an edit. Writing the vanilla value (0.99) back proves nothing either. And a mod that returns early unless `IsServer` is true at Melon init never runs on a dedicated server, where `IsServer` still reads false at that point.

### Injecting a `PopulationDefinition` or `GlobalPopulationDefinition` for custom spawns

**Why it fails.** `PopulationDefinition` has 42 references. Its only `.All`, and `GlobalPopulationDefinition`'s only `.All`, are both the `[Command("list")] ListPopulations` console lister. Every real spawn driver reaches a definition through an authored `[SerializeField]`: `Ecosystem.definitions[]`, `GlobalPopulationsManager.populations[]`, `PopulationSpawnArea.populationDefinition`. None of them scan the registry.

**Verdict.** Final for injection.

**Instead.** Custom spawning needs authored map content (a placed `PopulationSpawnArea`) or your own server module that spawns directly. See NPCs and enemies (see `systems/npcs-and-enemies.md`).

### Injecting a `GrowthDefinition` for custom crops

**Why it fails.** 18 references and no `.All`. Growth is consumed through `Grower` and `GrowerGroup` fields baked into prefabs; the only by-hash path is save data rehydrating a grower that is already planted. It fails twice over, because a genuinely new crop also needs a new plantable prefab carrying a `Grower`, and that is the client asset wall described in What a server can and cannot add (see `systems/custom-content-limits.md`).

**Verdict.** Final for injection.

### Registries no gameplay consumer enumerates

Do not retry injection on any of these: `PresetLootSet`, `PopulationDefinition`, `GlobalPopulationDefinition`, `PopulationSetup`, `GrowthDefinition`, `PrefabStageDefinition`, `TimedPrefabStageDefinition`.

The enumerated frontier, where an injected entry could be consulted (each still needs its own check for a server-side consumer and for vanilla client parity):

- `StewRecipe`: proven, shipped and live. See The cooking library (see `systems/cooking-library.md`).
- `GenericCraftingRecipe`: the workbench.
- `MouldDefinition`: smelting moulds.
- `ChiselDefinition`: carving.
- `PresetTree`: `SpawnRandom()` walks all `PresetTree` entries filtered by size and species and spawns a random match. This is a tree-spawn lever, separate from the crop growth route that failed.
- The progression family: `GameAction`, `StatDefinition`, `PlayerUnlock`, `LeaderboardDefinition`; `ProfessionSkill` and `PlayerProgressFlag` are progression registries of the same kind (`ProfessionSkill` injection is already proven by [CustomSkillsAPI](https://github.com/CG-Nik/CustomSkillsAPI), on both sides; `PlayerProgressFlag` has no consumer check yet). See Progression and registries traps (see `traps/progression-and-registries.md`).

### The mutation route for loot, spawns and growth

The only viable route here is not injection but in-place reflection mutation of an existing definition that is already referenced:

- append `Entry` objects to an existing `PresetLootSet.entries[]`;
- retime an existing `GrowthStage.duration`, or repoint a stage's prefab;
- change an existing `PopulationDefinition`'s prefab hashes and rates.

All three are server-side, safe for vanilla clients and buildable. The catch is blast radius: a mutation hits every world object that shares that authored asset, with no per-location targeting, and it reapplies on respawn.

> **Trap: An injected registry entry exists but nothing ever uses it**
>
> **Cause.** The registry is only enumerated by a console lister. Gameplay reaches entries through authored serialized fields or save data, so a new entry is never rolled or spawned.
>
> **Rule.** Before injecting, find a gameplay call site that iterates `HashedGeneralValue<T>.All` or the `items` dictionary. If there is none, mutate an existing referenced entry instead.
>
> **Check.** The console `list` command will show your entry. That proves nothing. Prove it by the gameplay effect: the loot dropping, the creature spawning, the recipe matching.

### Server-only injection of custom `Enchantment` entries

**Why it is risky.** `Enchantable.SyncEffect` calls `SerializeHashed` on the enchantment and sends it to clients on every trigger. A server-only injected entry is an unknown hash on vanilla clients, the same kind of parity break as unknown art hashes.

**Verdict.** Conditional. Feasible only behind a live sync probe against a vanilla client, or for designs where the effect is silent.

**Instead.** Grant native enchantments through the public `Enchantable.Add()` and put your custom behaviour in your own hit-hook layer.

### Making non-food items stew ingredients by injecting `CookableItem`

**Tried.** Adding a `CookableItem` component by reflection to an arbitrary `Item`'s component list, so wood or ore becomes a valid pot ingredient.

**Why it fails.** The data half is moderate work and does work. The physical half needs the item's prefab to carry a networked `Cookable` behaviour component, and non-food prefabs do not have one. Injecting only the data component throws a null reference inside the pot's own trigger handler, on the server. You get a broken pot, not a graceful no-op.

**Verdict.** Conditional. The preferred design is a pot-side Harmony patch that hands configured items to the stew manager directly, with no prefab surgery. That was never built. The component injection route is a confirmed dead end on its own.

### Custom impactors on weapon prefabs built from scratch

**Tried.** A runtime-registered weapon prefab built from nothing.

**Why it fails.** Unverified here: a community library's author reports that custom impactors do not wire into `ImpactorMap.MapElement`, so hits do not register. It was not retested.

**Verdict.** Unverified. A from-scratch weapon that registers hits would disprove it.

**Instead.** Make weapons as clones of shipped weapon prefabs, and build only props from scratch. See Weapons and projectiles (see `systems/weapons-and-projectiles.md`).

## Client and server authority

### Spawning real, networked items from a client mod

**Tried.** Instantiating an item client-side while connected to a remote server.

**Why it fails.** Every real spawn is `[ServerOnly]` and goes through networked `SpawnHelper.Spawn` to `ServerSpawnManager.SpawnInternal`. A remote client only has a `ClientSpawnManager`, whose `SpawnInternal` refuses and logs "Cant spawn as client". `SpawnUnchunked` on a client does not give you a local ghost either: it is refused and throws a null reference like every other client spawn (read in the decompile and double-checked, not confirmed live). This is a networking boundary, not a bug to route around.

**Verdict.** Final for real, networked items.

**Instead.** Do it in a server mod, have the client ask over an authenticated link (see The game channel link (see `integration/game-channel.md`) and Custom network messages (see `server/custom-messages.md`)), or go through the server console with a valid command context. For a client-only visual, `Object.Instantiate` a loaded GameObject and strip its networking and gameplay components while it is inactive. That is verified live. One exception: on a listen server (the owner hosting and playing in one process) the in-process console call does work, because it runs server-authoritatively in that shared process. See Spawning and save strings (see `server/spawning.md`).

### Acting on other players from a client mod

**Tried.** Stats, damage or heal on another player from a client mod.

**Why it fails.** The server validates stream authority per entity (`StreamAuthorityHelper.LogUnauthorizedMessage`) and rejects client-originated changes to another player's state. Only operations on yourself succeed from a client against a remote server.

**Verdict.** Final against a genuinely remote server. Conditional on a listen server, where the same in-process route works.

**Instead.** A server module, or a server command channel. See Designing a two-sided mod (see `server/two-sided-mods.md`).

### Changing buff glow visuals for vanilla players from the server

**Why it fails.** `PlayerEffectManager` destroys itself on a headless server, and every visual component on that path is guarded by `!IsHeadless`. The server never runs any of it, so there is nothing server-side to change.

**Verdict.** Final.

**Instead.** A client mod, which only affects players who install it. See Liquids, drinks and buff visuals (see `systems/liquids-and-effects.md`).

### The per-`EffectPosition` `cullStatEffects` bitmask to hide particles on other players

**Why it is unusable as written.** `OverrideSettings { none = 0, remote = 1, local = 3 }`. The `remote` bit is a subset of `local`, so you cannot read the intended meaning off the code.

**Verdict.** Conditional. It needs a live probe.

**Instead.** Null the `effectDefinition` by reflection. `EffectApplication.IsValid` is `definition != null`, and every `Activate`, `Deactivate` and `SetSize` does nothing when it is invalid.

### Turning off the developer menu from the server

**Tried.** A server switch that removes the developer quick access menus and the developer board from players without rights.

**Why it fails.** The client decides on its own whether to show the developer menus, from its own view of the player's roles, and the developer board is a local object that is never networked. Nothing about the menu reaches the server, so there is nothing for a server switch to turn off. Movement is client-authoritative as well. This was read in the decompile.

**Verdict.** Final for the menu itself.

**Instead.** Close what the server can see:

- refuse joins that claim developer or moderator roles you did not grant;
- decide supporter status and its perks on the server, never from what the client claims;
- refuse spawns of developer-only items such as the teleport tablet;
- check player positions against a movement envelope and act on impossible movement.

See Server trust (see `hosting/server-trust.md`) and Roles and permissions (see `server/roles-and-permissions.md`).

### Networked player scale

**Tried.** Making a player tiny or giant for everyone by scaling the player, and using `wacky inputscale` as a scale lever.

**Why it fails.** Player scale is never networked. All four NetworkTransforms on the player prefab (`VR Player Character New`, hash 49582: Remote Head, both hands, Body) have `isIncludingScale = 0`, decoded from the shipped `sharedassets0.assets`. The root has no NetworkTransform, `PlayerCharacter.ScaleChanged` is never raised, and `wacky inputscale` does nothing because the rig has no InputScaler.

**Verdict.** Final for vanilla viewers. This is decoded from the assets, not tested live.

**Instead.** A true miniature needs every viewer modded plus a channel. Head height does travel: a postfix on `PlayerAdjustableHeightFixerSettings.get_Height` (its only reader is `PlayerHeightFixer.OnPreCull`), with the local `PlayerHeightFixer` min and max widened from 0.5 and 2.5 m, moves the head and hands, and the head goes out through the Remote Head NetworkTransform. Avatars have no legs, so a low head reads as tiny. Whether a vanilla viewer actually sees it is unverified. Vanilla Height Assist steps are -0.5, -0.2, 0, 0.2 and 0.5 m. One unverified lead from a report in the wild: a real whole-body shrink that relogging fixed. A player entity parented under a scaled `ChunkingParent` would shrink on every client, since head and hand transforms are local. See Movement experiments (see `client/movement-experiments.md`).

### Detecting fullbright or UnityExplorer from the server

**Tried.** An anticheat check for players running fullbright or a runtime inspector such as [UnityExplorer](https://github.com/sinai-dev/UnityExplorer).

**Why it fails.** Fullbright is `RenderSettings.ambientLight` on the client, which the client's own day and night atmosphere drives every frame. Nothing about it reaches the server. A mod list (`MelonHandler.Mods`) exists only inside the client process. This was read in the decompile.

**Verdict.** Final for vanilla clients.

**Instead.** Police what the server owns: movement sanity, stats, spawns. A mod scan is only possible from your own client mod, and it only tells you what an honest client reports.

## Stats, health and buffs

The working stat model is on Stats, health and buffs (see `server/stats-health-buffs.md`), and the smaller traps are on Stats, health and buffs traps (see `traps/stats-health-buffs.md`).

### Client-side stat pinning (infinite hunger, weightlessness, god mode)

**Tried.** An `OnUpdate` loop writing `Stat.Base` for Hunger, Fullness or Weight on the local player.

**Why it fails.** The drain and the authority are both on the server. There is no client drain to patch out. The pin fights the incoming server sync and produces visible jitter, and nothing anyone else sees changes.

**Verdict.** Final for this build's stat authority model.

**Instead.** Widen `Stat.Minimum` on the server (`Base` clamps up to `Minimum`), with a command shaped like `set-stat <player> Hunger 2 Min`. Or, when the symptom's consumer is on the client, patch the consumer instead of the stat.

### Zeroing carry weight by pinning a `Weight` stat

**Why it fails.** Twice over. There is no stat called `Weight`: the real name is `playerweight`. And under the right name the pin does not hold: `PlayerWeightStat.Applied` writes the carried weight into `Base` each time it changes, so the next grab, drop or dock change overwrites it.

**Verdict.** Final.

**Instead.** The carry weight speed penalty is computed on the client, and movement is client-authoritative, so a server that wants carry weight enforced has to police movement speed itself rather than trust the client.

### Raising the health ceiling with a `TimedStatModifier` on `maxhealth`

**Tried.** The obvious temporary buff: apply a timed stat modifier to `maxhealth` and let it expire by itself.

**Why it fails.** `MaxStatDefinition.UpdateManager` copies the max stat's `Base`, not its `Value`, into the controlled stat's `Maximum` (at end of frame, through `stat.Bind`). Timed modifiers ride `Extra` and `BuffMultiplier`, which move `Value` and never touch `Base`. So the modifier applies, reads back correctly on the max stat, and the real ceiling never moves. It was written into a plan before the decompile disproved it.

**Verdict.** Final, proven from the decompile.

**Instead.** Write `maxhealth.Base += amount` directly and revert it yourself from your own expiry timer. Remove the change on expiry, on recast, when the player leaves, when the module is disabled, and on shutdown: `StatManager` saves applied modifiers, so a restart mid-buff persists a boost nobody paid for. The residual risk is a hard crash mid-buff, which leaks the extra `Base` into the save; a set-stat style repair command fixes it.

> **Trap: The max health buff reads back fine and the ceiling never moves**
>
> **Cause.** `MaxStatDefinition.UpdateManager` binds the controlled stat's `Maximum` to the max stat's `Base`. Timed modifiers only change `Value`.
>
> **Rule.** Change `maxhealth.Base` and own the revert, including on shutdown.
>
> **Check.** After the buff, read the health stat's `Maximum`, not the max stat's `Value`, and heal to full. The player's real health should exceed the old ceiling.

### The `HealthObject.MaxHealth` setter for a temporary ceiling

**Why it fails.** After raising the maximum, the setter does `if (Base == Maximum) Base = Maximum`. Raising it at full health therefore also heals to the new maximum, a free heal cheaper than any heal spell. Lowering it back does not lower `Base`. You get a heal exploit and a leak.

**Verdict.** Final.

### Looking for a `SetStat` or `ModifyStat` method because the strings are in the DLL

**Tried.** Searching the binary, finding those names, and planning to Harmony-wrap them.

**Why it fails.** The hits are type and member noise and leftover literals from a removed backend command surface. No such callable methods exist.

**Verdict.** Final.

**Instead.** Set `Alta.StatSystem.Stat.Base` (plus `Minimum`, `Maximum`, `NonBuffMultiplier`) and call `ForceServerUpdate()`. Reach the stats through `player.PlayerController.Health.StatManager.Stats` and match by name. Temporary buffs go through `new StatModifier(stat, value, isMultiplier, isBuff: true)` and `sm.ApplyTimedModifier(modifier, duration)`.

### Assuming `TimedStatModifier.Remove()` cancels its timer

**Why it bites.** It does not. `Modifier.Remove()` is guarded by `IsApplied`, so removing twice is harmless to the stat, but the timer keeps running. Always call `Remove()` and then `Cancel()`.

**Verdict.** Final.

### Trusting a name lookup for `damageprotection`

**Why it bites.** A live stat dump shows `damageprotection` twice: two `StatDefinition`s share one name, so `GetStat("damageprotection")` returns whichever comes first in the dictionary. A protection feature must either bind by definition or accept the ambiguity knowingly and make the binding retunable live.

**Verdict.** Final as a hazard. Which of the two actually changes gameplay is unverified. A live round that applies the modifier and measures damage taken would settle it.

## Console commands and their bindings

The binder and the result envelope are covered in depth on The console argument binder (see `server/console-binder.md`), The result envelope and silent no-ops (see `server/result-envelope.md`) and Console and commands traps (see `traps/console.md`).

### `wacky destroy-free` and `wacky destroyall` for bulk world cleanup

**Tried.** Using `wacky destroy-free <prefabId>` and `wacky destroyall <prefabId>`, listed in community command references, to sweep loose items off the ground.

**Why it fails as a sweeper.** Whether the verbs exist depends on which core assembly the server runs. They are absent from the stock game assembly that [TavernLib](https://github.com/ModdingTavern/TavernLib) vendors, whose `WackyCommandModule` ships `inputscale`, `setvolume`, `marcopolo`, `replace`, `replace-selected`, `chisel-deck` and `destroy`. They are present in the [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) patch DLL (`Patch/themoddingtavern.dll`, which every launcher-run server runs as `Root.Township.dll`). The patch DLL also adds `wacky cleanplayerbody`, `cleanplayerstate`, `ow-loot` and `smelter`. The evidence is strings in the patch DLL, the launcher's own console command list, and a third-party live report. Two earlier byte scans disagreed because they scanned different files, and a byte scan is the wrong instrument for string literals anyway.

Behaviour, verified on a local test server running the launcher-patched assembly: `destroy-free <hash>` removes only items on the ground (`ChunkingParent` 0). A held item and a bagged one survived. An earlier reading of the decompile said it eats held items; the live run showed that reading was wrong. It answers `Success` with no count and has no dry run, and items on shelves or in open crates count as loose, because those have no docks. `destroyall` was also run there and reaches loaded chunks only. That it also deletes from storage is read from the decompile, not checked live, and that alone rules it out for cleanup. A bot command that "did nothing" on a stock-assembly server would have worked on a launcher-patched one.

**Verdict.** Conditional on the server's assembly for whether the verbs exist. `destroyall` is unsafe for cleanup. `destroy-free` spares held and bagged items but gives no dry run and no count, and clears shelves and open crates. One live check on your own server settles existence for your build. Do not wire `destroyall` to a bot button, and put a count and a warning in front of any `destroy-free` button.

**Instead.** Sweep loose entities yourself. Iterate entities, apply a loose-item predicate that mirrors the game's own free-floating test (so docked, held and static items can never match), and destroy through `entity.Spawner.Destroy(entity)` with `entity.SceneDestroy()` as the fallback. Ship a dry run and a count first, as described in Persistence, dry runs and undo (see `server/persistence-and-safety.md`).

### `edit delete <id>` to remove an item from an inventory

**Why it fails.** `EditorModule.Delete` calls `VetoMove`, which refuses anything with `Pickup.IsDocked`, and every inventory row is docked by definition. It can never delete an inventory item.

**Verdict.** Final.

**Instead.** A command shaped like `player inv-delete` that goes through `PickupDock.DestroyAmount(int)`, the game's own consume path. See Items, containers and inventory (see `server/items-and-containers.md`).

### Relying on a native `player setstat` or `player modifystat` command

**Why it fails.** Enumerating every `[Module]` in the stock `Root.Township.dll` finds no `player` module and no `setstat`. The command was removed or never shipped in this build, so a requirement bypass patch cannot reveal it: a bypass only unhides gated commands, and there is nothing to unhide.

**Verdict.** Final for the stock assembly. The capability itself is within reach: a server mod can register its own native `[Module("player")]` with verbs such as `setstat`, `modifystat`, `heal` and `stats`. That is verified live (`player setstat <player> MaxHealth 0.25` gives a one-heart player). The dead end is expecting the game to provide it, not doing it.

**Instead.** Register your own `[Module("player")]` and set the stat properties directly, as in the stats section above. See Modules and console commands (see `server/modules-and-commands.md`) and Stock command catalogue (see `server/command-catalogue.md`).

### Shelling out to `player message` from a public mod

**Why it fails.** No vanilla command by that name exists. The vanilla assembly has 259 `[Command]` declarations and none is named `message` or `msg`. The command on community servers is registered by [TavernLib](https://github.com/ModdingTavern/TavernLib), so shelling out to it ties your mod to that library and to its argument shape.

**Verdict.** Final.

**Instead.** Call `PlayerCommunicationManager.Instance.SendMessageToPlayer` directly. The unmodded client already handles the resulting `EntityMessageType.PlayerMessage`. See Messaging players from the server (see `server/messaging-players.md`).

### Passing a duration to `player message`

**Why it fails.** It depends on the declaration. A `player message` whose text is a `params string[]` word tail has no duration parameter, and the tail absorbs the number into the visible message text. The [TavernLib](https://github.com/ModdingTavern/TavernLib) command takes `float duration = 10f` after a one-token message, so there a duration works once the message is quoted.

**Verdict.** Final for a word-tail declaration. Read the signature on the server you target; see Console and commands traps (see `traps/console.md`).

### Calling `SpawnCommandModule.Spawn` from a background module

**Why it fails.** It touches `CommandService.CurrentContext` and throws a NullReferenceException outside a console command context.

**Verdict.** Final.

**Instead.** Call `SpawnHelper.Spawn` or `SpawnHelper.SpawnUnchunked` directly.

### More than one optional argument on a verb meant for machine callers

**Why it fails.** The console binder is positional by type. An omitted middle optional renders as the empty string and shifts everything after it. Only a trailing empty value is repaired, by the renderer's `Trim()`. The rule that came out of it: if you cannot supply every optional, supply none.

**Verdict.** Final for machine callers. Conditional for verbs humans type, where a shape-sorting pattern (sort the tail, detect a confirm token by its shape) makes several string optionals safe.

### `CommandCollection.ProcessModule` to merge two mods' modules of the same name

**Why it fails.** Its third parameter is a parent for nesting submodules, not a merge target. It always builds a new `Module` and removes any existing module of the same name, deleting the other mod's module and every command on it.

**Verdict.** Final.

**Instead.** `CommandCollection.GetCommands(Type, Module)`, which is public static and appends a type's `[Command]` methods to an existing `Module`. Keep the other mod's `Module` object as the survivor. It walks methods only and never descends into nested `[Module]` types.

> **Trap: Another mod's whole command module vanished after yours loaded**
>
> **Cause.** `CommandCollection.ProcessModule` removes any existing module with the same name before it builds yours.
>
> **Rule.** To add commands to a module that may already exist, find it and call `CommandCollection.GetCommands(yourType, existingModule)`.
>
> **Check.** After load, run one command from each mod under the shared module name. Both must answer.

### Computing a command `Priority` from the rivals visible at registration time

**Why it fails.** The game registers its own commands after a late-start mesh runs, so when your mod registers, the rival set is still being filled and any number you derive comes from the wrong set. The symptom was a boot log claiming "0 name overrides" while the native command answered every call.

**Verdict.** Final.

**Instead.** Pin a constant outright (for example 10000) and count rivals only for the log line.

### `data.Result ?? data.ResultString` as the envelope fallback

**Why it fails.** The console returns both fields, and the null-coalescing form only falls back when the key is absent. A command that returns prose leaves `Result` as an empty list, which is not null, so the real answer in `ResultString` is thrown away.

**Verdict.** Final. Test for absent or empty (`[]`, `""`, `{}`) before falling back.

### Treating an empty `ResultString` as failure

**Why it fails.** Several upstream verbs return void and log at Trace, so a successful run can legitimately return the empty string. The known pair is `getdamagemulti` and `setdamagemulti` in the launcher's player module: `getdamagemulti` is a getter that returns `void` and writes its answer only to the Trace log.

**Verdict.** Final, but pair it with an explicit online check. An empty result from a player id that does not resolve also reads as success: an unresolvable id is a silent no-op. Every destructive operation that takes a player id needs a `requiresOnline` guard.

### Adding a rollback step to an inventory move

**Why it fails.** `PickupDocker.DockInto` tests the destination first and leaves the source docked if it refuses. There is no moment when the item belongs to neither dock, so a rollback would itself be the bug: it would undo a move that succeeded, or handle an item twice.

**Verdict.** Final.

### `DockInto(..., quantity: 0)` to force a dock

**Why it is wrong.** `quantity == 0` skips `CheckAllowed` entirely. First-party call sites use it to force a re-attach, but it bypasses the game's own filter, and `CheckAllowed` can legitimately reassign the destination.

**Verdict.** Final as a policy: always pass a real quantity.

### Escaping quotes in values put into a console command line

**Why it fails.** The console splits arguments on quotes, so a stray quote changes which command runs. The console's quoting and escaping rules are not documented anywhere available, so an escaping function is guesswork against a parser nobody can read. Escaping has to be right in every code path; refusing has to be right once.

**Verdict.** Final as a policy. Refuse `"`, CR and LF outright, with at most one declared exception for a sanitized free-text message body. Validate names against an allowlist of legitimate shapes rather than escaping them.

**Instead.** Bind by numeric player id wherever you can, so multi-word names never need quoting.

### Exposing the dedicated console port through the host firewall

**Why it is wrong.** It is an admin surface with no per-command authorization once a requirement bypass is applied. Anything that can mint a valid token can run a full world wipe. The intended design is loopback plus local trust, reached over an SSH tunnel.

**Verdict.** Final as a rule. Treat loopback as the target, not as a given: console-family ports have been seen bound to `0.0.0.0` on a deployed server, reachable from the internet if forwarded and gated only by the token check. Check the actual bind on your own host with `ss -lntp` instead of assuming loopback. See Security posture (see `integration/security-posture.md`) and Reaching the console (see `integration/console-transports.md`).

### "Run on server" from the in-game Runtime Console

**Tried.** Running server commands from the Runtime Console on the developer board.

**Why it fails.** `CommandSync.SyncCommand` on the server only reads the string; nothing executes it. Read in the decompile, not confirmed live.

**Verdict.** Final for this build.

**Instead.** Use the server console: `/console` on port 1761, or the WebSocket on port 1760 with the server's console token. See Reaching the console (see `integration/console-transports.md`) and Network ports (see `reference/ports.md`).


---

# Platform and networking dead ends

File: `traps/dead-ends/platform-and-networking.md`

Harmony, auth, ports and joining approaches that do not work.

This page collects the server platform, Harmony, console auth, port and join approaches that were tried on the PC dedicated server and failed for a reason you can name. Read it before you patch the console gate, design against a console port, containerise a server or try a new way to join one. Several of these fail with no error anywhere: a join that times out while the container looks healthy, a patch that binds nothing, a gate that admits and then gets overwritten a millisecond later.

Each entry carries a verdict. **Final** means the mechanism closes the route. **Conditional** means a named change would reopen it. Where a claim comes from reading the decompile and was never run live, the entry says so.

The concepts behind these entries are on Reaching the console (see `integration/console-transports.md`), Auth and tokens (see `integration/auth-and-tokens.md`), Security posture (see `integration/security-posture.md`), The join path and server config (see `hosting/join-path-and-config.md`) and Network ports (see `reference/ports.md`). Routes that were written off and later made to work, including the 1760 event feed, are on Tooling and process dead ends (see `traps/dead-ends/tooling-and-process.md`).

## Server platform, Harmony and auth

### A Harmony prefix returning false to own the verdict of a gate another mod also patches

**Tried.** Patching `ValidateConsoleToken` with a prefix that sets `__result = true` and returns `false` to skip the original, at `Priority.First`.

**Why it fails.** Measured live: in this Harmony build a false-returning prefix does not reliably skip other prefixes. Both prefixes ran, and the last writer to `__result` won. The other mod overwrote the admit with `false` about one millisecond later, and every console call returned 401. `Priority.First` only changes the order, and a future upstream priority change would break it again, silently.

**Verdict.** Final for this build.

**Instead.** Own the verdict in a postfix. The prefix identifies the token and stashes its decision in a `[ThreadStatic]` flag; the postfix re-asserts that decision, and only for tokens the prefix positively identified as yours, so foreign tokens keep their own verdict. More on ordering in Harmony patterns that work (see `client/harmony-patterns.md`).

The patched method returns `Task<bool>`, so `__result` is a task. A minimal shape, with the token checks reduced to placeholders:

```csharp
[ThreadStatic] static bool _weDecided;
[ThreadStatic] static bool _ourVerdict;

static bool Prefix(object token, ref Task<bool> __result)
{
    if (!IsOurToken(token)) return true;
    bool ok = VerifyOurToken(token);
    _weDecided = true;
    _ourVerdict = ok;
    __result = Task.FromResult(ok);
    return false;
}

static void Postfix(ref Task<bool> __result)
{
    if (!_weDecided) return;
    _weDecided = false;
    __result = Task.FromResult(_ourVerdict);
}
```

`IsOurToken` and `VerifyOurToken` stand for your own checks. A token that is not yours returns `true` from the prefix without touching `__result`, so the other gate decides it.

> **Trap: Console calls return 401 although your auth patch admits the token**
>
> **Cause.** Another mod also prefixes `ValidateConsoleToken` and writes `__result` after yours. Returning `false` from your prefix does not stop its prefix from running.
>
> **Rule.** Decide in the prefix, enforce in a postfix, and touch only tokens you recognise.
>
> **Check.** Log both your verdict and the final `__result` for one call. If they differ, someone wrote after you.

### Blanket-approving the console gate

**Tried.** A prefix forcing `ValidateConsoleToken` to return true for everything.

**Why it was removed.** It is the whole security boundary. The original method can never return true while a server is running, because it depends on dead cloud infrastructure, so the blanket patch was at first the only way to use the console at all. It admitted anyone who could reach the port.

**Verdict.** Final. Admit only signed tokens you can verify. No code path may default to allow.

### Verifying a console token from `JwtSecurityToken`'s `RawHeader`, `RawPayload` and `RawSignature`

**Why it fails.** `JWTUtility.CreateFromString` repackages the bearer string into an `alg:none` wrapper. Those `Raw*` properties describe the wrapper, and the wrapper's signature is empty.

**Verdict.** Final.

**Instead.** Verify the inner token from the `raw` payload claim. Fall back to the `Raw*` properties only when that claim is absent.

### ES256 (ECDsa) for console token signing

**Why it is not the default.** The verifier runs in net35 Mono, where `RSACryptoServiceProvider` with SHA-256 is reliable and `ECDsa` was never confirmed to work.

**Verdict.** Conditional. RS256 is the default. ES256 stays possible if ECDsa is ever tested under that Mono runtime.

### Passing the launcher's auth-disable startup argument to escape the console gate

**Tried.** Using [TavernLib](https://github.com/ModdingTavern/TavernLib)'s `/launcherauth`-style flag to switch off its console-token requirement.

**Why it fails.** It gates the entire `AuthManager`, not just the console token: whitelist, blacklist and account minting. With no join password configured, passing it deletes the only join gate you have. It also does not disable any Harmony patch, since all of that library's patches are bare `[HarmonyPatch]` attributes applied assembly-wide.

**Verdict.** Final. It is a trap, not an escape hatch.

**Instead.** Chain with their gate: yours first, discriminated by JWT algorithm, rather than trying to switch theirs off.

### Contributing an EmbedIO web module from `PostInit`

**Why it fails.** EmbedIO locks its module list when the server starts, and the console web server is built in `PostInit`.

**Verdict.** Final. Contribute during `Init`. The two-phase `Init` and `PostInit` split exists for exactly this.

### Binding the console web server to `http://*:<port>`

**Why it is wrong.** It leaves the host firewall as the only shield on an admin surface.

**Verdict.** Final. Bind `http://127.0.0.1:<port>`. Docker host networking shares the host loopback, so local tooling is unaffected.

> **Check: Check what the console ports are really bound to**
>
> Run `ss -lntp` on the host after every deploy. Console-family ports on a live server have been observed bound to `0.0.0.0` in spite of this rule, so the code saying loopback is not proof.

### Replacing join and leave synthesis with the game's native events

**Tried.** Subscribing to `ConsoleEvents.PlayerJoined` and `ConsoleEvents.PlayerLeft`, which are declared and look like the obvious API.

**Why it fails.** Nothing invokes them: zero references across a decompile of about 507k lines, because their `Invoke` sites live in the dead cloud console layer that never runs headless. That part is verified live. The upstream library's 1.4.x DLL did not include the `ConsoleEventsPatch` its source tree carries; the [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.0, 1.5.1 and 1.5.2 DLLs do contain it. The public console libraries received native `PlayerJoined` and `PlayerLeft` live from a stock 1.5.2 server; 1.5.0 and 1.5.1 were not checked.

**Verdict.** Conditional. Keep the synthesis until a live 1760 subscription on your [TavernLib](https://github.com/ModdingTavern/TavernLib) version receives a real `PlayerJoined` frame. The patch's source subscribes `UserLeft +=` in a constructor postfix, so expect duplicates if it does fire.

**Instead.** Synthesize. An instant join comes from a `PlayerStateChanged` with state `Playing` and `isEnter: true`, deduplicated against a roster set. Leaves and missed joins come from a `Player.AllPlayers` roster diff on a timer of about 15 seconds. See The event feed (see `integration/event-feed.md`).

### Reading `ConsoleEvents.PlayerMovedChunk` to drive an in-game message

**Why it fails.** `ConsoleEvent` handlers run off the Unity main thread, and they only give you chunk names as strings, which also break on hand-authored special cave layers.

**Verdict.** Final.

**Instead.** `Player.OnPlayerAdded`, then subscribe to `player.ChunkManager.ChunkChanged`. That runs on the main thread and hands you the `LocationChunk` object. See The chunk grid (see `server/chunks.md`).

### `ChunkRegion == caves` as a "player is in a cave layer" test

**Why it fails.** Mine Entrance chunks also report region `caves` while being plain `LocationChunk`s with no `ICaveLayer`.

**Verdict.** Final.

**Instead.** Resolve an `Alta.Chunks.ICaveLayer` with `GetComponent`, then `GetComponentInParent`, then `GetComponentInChildren`.

> **Trap: A player's chunk reads wrong or stale**
>
> **Cause.** `p.Chunk` and `p.PositionChunk` are not the body's chunk, and the wrong reading can go unnoticed for a long time.
>
> **Rule.** For a `Player`, the body's chunk is `p.ChunkManager.Chunk`.
>
> **Check.** Walk a player across a chunk border and log both values. Only `ChunkManager.Chunk` follows the body.

### Deriving mod file paths from `Environment.CurrentDirectory`

**Why it fails.** The server runs under Wine in a container. The working directory is not the game directory, so files land where nobody finds them.

**Verdict.** Final.

**Instead.** Derive the game directory from `Assembly.GetExecutingAssembly().Location` and pass the data and core directories through a shared context.

### Pinning the upstream platform library to an exact version

**Why it fails.** Only the [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) release can be pinned, and that release decides which [TavernLib](https://github.com/ModdingTavern/TavernLib) version ships. Worse, the bundled library self-reports the same version string across two different releases, so a version string cannot even tell them apart. Only a file hash can. Its assembly metadata says `1.0.0.0` on every release.

**Verdict.** Final.

**Instead.** Pin the launcher release exactly, treat every upstream release as a deliberate migration, and assert at boot that every method you patch still binds. See TavernLib (see `server/tavernlib.md`) and Version compatibility for server owners (see `hosting/version-compatibility.md`).

### Deploying a third-party rebuild of the platform DLL that patches the console gate with a prefix only

**Why it is a regression.** That library's priority patches override a prefix verdict, which is the auth bug fixed at the top of this page. Deploying such a rebuild rolls the fix back.

**Verdict.** Final. The auth patch must be a postfix, or otherwise ordered to win.

### A write-side reconcile safeguard for `users.json`

**Tried.** Bracketing the config file write with a reconcile that unions back concurrent registrations and re-issues duplicate ids.

**Why it fails.** Verified live: it broke joins completely. The upstream auth listener accepted the TCP connection and then never replied; the join hung with no error on either side, and the launcher failed with an empty body. Removing the reconcile restored joins immediately. The prime suspect is the reconcile re-issuing the newcomer's id after the auth manager had already read it back into its own in-flight flow.

**Verdict.** Conditional. Never ship a write-side change to this file without an immediate live join test. A read-side repair of a null config is a different thing and is safe.

> **Rule: Treat `users.json` as a credential store**
>
> It holds the accounts and roles that decide who may join. A failed write here is worse than a config glitch: it can lock everyone out or hand out the wrong identity.

### Shipping the Discord bot as a C# MelonMod inside the game process

**Why it fails.** The target runtime is net35 on old Mono under Wine. It cannot do Discord's TLS 1.2+ WSS gateway. It would also couple Discord API churn and crashes to the game process, force a rewrite of about 53 JavaScript commands into C# 5, and make every bot update a server restart. (A one-way HTTPS webhook post from a server mod does work; that is a different thing, see Webhooks from inside the server (see `integration/webhooks-from-the-server.md`).)

**Verdict.** Final.

**Instead.** Run the bot as its own process beside the server: a Node bot such as [ATT Admin Bot](https://github.com/Nyx12012/att-admin-bot) talks to the server's console on port 1760, on the same machine or through a VPN or an SSH tunnel. See Discord bots (see `integration/discord-bots.md`).

## Networking, ports and joining

### A WebSocket-to-REST bridge on port 1760 for the launcher's admin tool

**Tried.** The launcher's server admin tool speaks a WebSocket console protocol on 1760. Nothing was listening there on a self-hosted server, so a translator was floated that would accept WebSocket traffic on 1760 and forward it to the working REST console.

**Why it is wasted work.** The game can start the real 1760 listener itself. `ServerConsoleManager` opens 1758, 1759 and 1760 at boot when the server's own login token carries `debug_features`. The [Server launcher](https://github.com/ModdingTavern/TavernLauncher)'s offline-signed server tokens do; tokens minted another way may not. That was verified live once a docker server was given the launcher's server tokens. Without such a token, `debug remote-console` (declared as "Start the remote console if its not already started") brings up both `ServerRemoteConsole` (TCP 1758, plus 1759 for logging) and `WebSocketRemoteConsole` (1760) at runtime.

**Verdict.** Final.

**Instead.** Give the server a token that carries `debug_features`, or run `debug remote-console` after every server restart (it does not persist). Keep 1760 firewalled and reach it through an SSH tunnel with the admin tool's server address set to `127.0.0.1`.

> **Trap: The 1760 console token is a permanent key to the world**
>
> **Cause.** The console token file that grants 1760 access has `"exp": 9999999999`, never rotates and grants full world control.
>
> **Rule.** Store and share it like a root password. Never post it, never commit it.
>
> **Check.** Decode the token's payload and read `exp` before you decide how carefully to keep it.

### Firewall changes as a fix for port 1760 being unreachable

**Why it fails.** Nothing was listening on 1760 at all. A firewall opens a door; it does not create a listener.

**Verdict.** Final. Check for a listener (`ss -lntp`) before touching a firewall.

### Consuming the native console event feed over a Fleck WebSocket on 1760

**Tried.** The decompile documents a full subscription protocol in `Alta.Console.WebSocketCommandHandler`: open `ws://127.0.0.1:1760`, authenticate, then send command envelopes of the form `{"id":<uint>,"content":"websocket subscribe <EventName>"}`. The module is `[Module("websocket")]` with `subscribe`, `unsubscribe` and `subscriptions`. Subscriptions require `WebSocketCommandHandler.Current != null`, which is only set while a command runs on that same WebSocket handler, so they only work over the Fleck 1760 socket, not over the REST path.

**Why it failed on the tested build.** Dialing `ws://127.0.0.1:1760` returned an EmbedIO HTTP 404 ("No module was able to serve the requested path"). On that build 1760 was an EmbedIO HTTP server with no module at the root, not a Fleck WebSocket. The classes exist in the decompile; that transport is not what the build served.

**Verdict.** Conditional, and the sources genuinely conflict. On mid-2026 builds 1760 was dead (the EmbedIO 404) and the feed was unavailable. Later in 2026, on launcher 1.8.2 servers, 1760 is alive again as the upstream launcher's own console. The newer reading is the current one. Re-probe 1760 on each build before you design against it.

**Instead.** Ship your own `WebSocketModule` on a loopback EmbedIO server and bridge the native `ConsoleEvents` and `ConsoleLogEvents` handlers onto it. That is independent of the transport and survives build churn. See The event feed (see `integration/event-feed.md`).

### Closing or firewalling the public console endpoint on port 1761

**Tried.** Treating the publicly reachable `/console` path on 1761 as a hole to close.

**Why it fails as stated.** 1761 is a single hardcoded EmbedIO listener that also serves `/cache`, the world and terrain download every joining player needs. Closing the port breaks the server for everyone. The endpoint is upstream's owner-issued remote console for launcher users, an intended feature.

**Verdict.** Final for closing the port. If you want the console path gone while the port stays, the surgical shape is a Harmony prefix on `WebServerThread.Create` that returns a server built from the identical module list minus the console module, so `/cache` and `/output` keep working and `/console` becomes a structural 404.

> **Trap: Players fail to join after you lock down 1761**
>
> **Cause.** `/cache` lives on the same listener as `/console`. A joining client that cannot fetch it fails with failed join prerequisites and lag.
>
> **Rule.** TCP 1761 must stay reachable from players. Remove the console module, never the port.
>
> **Check.** From outside the host, fetch `/cache` on 1761. If it does not answer, joins will fail.

### Publishing the game port through Docker's default bridge network

**Why it fails.** The game binds UDP 1757 on the IPv6 wildcard only. `docker-proxy` forwards inbound IPv4 to a container IPv4 address where nothing is listening, so every join silently times out while the container looks perfectly healthy. There is no error anywhere.

**Verdict.** Final.

**Instead.** `network_mode: host`, with the `ports:` block removed. See Running a community server (see `hosting/running-a-server.md`).

### Using the game's own `server-config.yaml` to register a headless server with the community listing

**Why it fails.** It caused boot instability, and the host's IPv6-preferring outbound connection meant the server registered its IPv6 address. Clients typing the IPv4 address never matched the backend's bare-IP lookup.

**Verdict.** Final for that approach. Also moot on launcher 1.8.1 and later, where `server-config.yaml` is dead entirely.

**Instead.** A host-side heartbeat independent of the game: re-POST with `curl -4` every 30 seconds (the listing has roughly a 60 second TTL). On 1.8.1 and later the listing payload carries a hostname field, which supersedes this again. See Launcher versions and what broke (see `launcher/launcher-versions.md`).

### Joining a forced-offline headless server by typing its raw IP into the launcher's join box

**Why it fails.** The launcher performs a mandatory auth pre-flight on port 1762, and a forced-offline server never opens 1762. The join is refused unless the community backend's bare-IP lookup reports the address as a known headless server.

**Verdict.** Conditional. Impossible without either backend registration or a 1762 responder, and a responder would need the launcher's 1762 protocol reverse engineered.

**Instead.** Routes that skip 1762 entirely. Launch the client directly with `/join_local_server /dev_server_ip <SERVER_HOST> /dev_server_port 1757`, or fill the in-game menu boards from a client mod and join from them (see Main menu and boards (see `client/main-menu-and-boards.md`)). An older "Custom Servers file" route is stale: no [TavernLib](https://github.com/ModdingTavern/TavernLib) build checked (the 1.4.x cache, the DLL shipped with launcher 1.8.3, and 1.5.1) contains its loader.

> **Trap: Port 1762 refuses connections**
>
> **Cause.** It depends on the server version. Pre-1.8.1 headless servers deliberately never open 1762, and real joins used the dev-join route that never touches it. On 1.8.1 and later 1762 must be live and reachable.
>
> **Rule.** Know which launcher generation the server runs before you read a 1762 probe. On an old server "connection refused" is normal; on a new one it is the fault.
>
> **Check.** Confirm the server's launcher version, then probe 1762. See Join triage (see `hosting/join-triage.md`).

### Running the client with the flatscreen `/fly` flag to join a modded server

**Tried.** `/fly` is one self-sufficient flag. It drives `PlayerModeUtilities.PlayerMode` to `PlayerMode.Fly` and `XRUtility.GetCommandXRMode()` to `TownshipXRMode.NoVR` (the first branch, checked before `-vrmode`). Verified live: the client rendered flatscreen, with no SteamVR, zero `[XR Management]` log lines, login fine and the KCP connect fine.

**Why it fails.** A server-side check in [TavernLib](https://github.com/ModdingTavern/TavernLib), named `FlyCamFilter`, refuses joins in the `Unassigned`, `AutoCam` and `Fly` player modes, logging "Bizarre mode detected.", unless the account holds a fly role. The client retries three times and falls back to the main menu. The "headset not found, please connect your headset" screen you then see is a symptom, not the cause: it is the main menu's idle device gate, shown only because the join failed.

**Verdict.** Conditional on a server owner setting. On [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.2 the filter admits Fly for accounts whose `users.json` role is `fly`, `moderator` or `owner` (not `admin` or `mod`, whatever the launcher help says). Keys are lower case and re-read on every join, so no restart is needed. A fresh server only gets the account entry on the first launcher handshake, so: launch once (refused with "Bizarre mode detected."), add the role, relaunch. The launcher's Platform=Fly setting adds `/fly`. Verified live: a Fly join on a stock [TavernLib](https://github.com/ModdingTavern/TavernLib) server worked with a normal client mod set, and the Fly player gets a `FlyCamPlayer` body on the server that drives chunk streaming. On a server you do not own, do not patch around the filter.

The ceiling stands either way. `forbiddenSaveModes = { AutoCam, Fly }` means no player save and no character creation, and a Fly player has no collision, no hands, spawns at the SpawnPoint, and one account cannot be in VR and Fly at once. It is a development view, not a persisting character. Hand velocity, gestures, finger poses and two-handed tasks stay headset-only. See Flatscreen play and the flycam (see `client/flatscreen-and-flycam.md`).

> **Note: The filter is not enforcement**
>
> The filter keeps flatscreen development clients off a server by default. It is not a security boundary: a server that must enforce how players move needs its own server-side check. See Server trust (see `hosting/server-trust.md`).

### Exposing a web admin panel on a public interface over plaintext HTTP

**Why it is refused.** There is no confidentiality: a passive tap reads the bearer session id. Worse, there is no integrity. An on-path attacker can rewrite the response headers and inject script into the page the panel serves, and script running in the page can read whatever session the page holds, however carefully the code hides it.

**Verdict.** Final without TLS. A panel should refuse to bind a public interface unless it is served over TLS.

**Instead.** Reach it over `ssh -L`, or put it behind a reverse proxy with TLS and an authenticated front door. See Web admin panels (see `integration/admin-panels.md`).

### A cloud-relay console transport

**Why it fails.** The game vendor's cloud infrastructure that the original SDK depended on is dead. The local console plus native token signer architecture exists specifically to replace it.

**Verdict.** Final.

### Shelling out to a Windows console CLI executable to mint console auth tokens

**Why it fails.** The bot runs on a headless Linux host and cannot invoke a Windows `.exe`.

**Verdict.** Final. Replaced by a native Node port of the same RS256 signing logic, reading the same private key directly. See Auth and tokens (see `integration/auth-and-tokens.md`).


---

# Progression dead ends

File: `traps/dead-ends/progression-and-magic.md`

What failed while building a custom progression system.

These dead ends belong to building a custom progression system on this game: a currency of your own, a custom skill tree injected into the native shrine, world fixtures and server-side effects. Each is narrow. If you are adding a skill tree, a currency, a teleport effect or a world fixture to this game, read the whole page first: several of these fail silently (blank orbs, lost save data, a price table that never updates) and look like a missed deploy.

Each entry carries a verdict. **Final** means the mechanism closes the route. **Conditional** means a named change would reopen it. Where a claim was only read from the decompile, the entry says so.

What works instead is on Skills and progression (see `systems/skills-and-progression.md`), Custom skill trees and shrines (see `systems/magic/skill-tree-and-shrine.md`) and Server effects and custom stats (see `systems/magic/spells-and-effects.md`). The matching traps are on Progression and registries (see `traps/progression-and-registries.md`).

## Skill trees and native progression

### A ninth `ProgressionPath` value beyond the enum for a custom skill tree

**Why it fails.** The shrine's tree carousel iterates `System.Enum.GetValues(typeof(ProgressionPath))`, so a value outside the enum is invisible to the native UI unless you add Harmony patches on every enumeration site. `GetPathPopupColor` bounds-checks with a white fallback, so odd values do not crash; they just never appear.

**Verdict.** Final for a first version. Conditional if you are willing to patch every enumeration site.

**Instead.** Replace the `treeMap` entry for an unused shipped path with your own runtime `ProfessionSkillTree` instance. The map is a private static `Dictionary` filled once by `Resources.LoadAll`, so an injected entry sticks. In this build a `DevDebug Skill Tree` asset ships with `enabled = False`, two placeholder slots (hashes `20080` and `60870`) and no icon, so vanilla players never see that path today.

### Mutating the shipped placeholder tree asset in place

**Why it is the wrong move.** Editing a shipped asset is riskier than replacing the map entry with a runtime instance, which sticks just as well and leaves the asset untouched.

**Verdict.** Final. Replace the map entry; do not edit the asset.

### Expecting a custom progression path to display a text label

**Why it fails.** There is no player-facing text label for a progression path anywhere. `ProfessionSkillTree` has no name field at all. The skill disk renders `TreeIcon` as a sprite, and the shrine renders orbs. The only place an enum name reaches a player is the floating XP popup (`path.ToString() + " + " + xp`), which fires only when native XP is granted on an enabled path. If your XP lives in your own store, it never fires.

**Verdict.** Final. The tree needs an icon, not a name.

### Injecting a custom tree on the server only

**Why it fails.** The server builds the deck: `SkillShrine.OpenOnServer` walks `professionTree.Slots` and spawns orbs. But each orb syncs only `(pathIndex, slotHash)`, and the client re-resolves it against its own `treeMap`. With no client-side tree, `GetSlot` fails silently, `InitializeSlot` never runs, and the orbs render blank. The corollary cannot be escaped: a vanilla client at a custom shrine sees blank orbs.

**Verdict.** Final. Inject on both sides: the server for the deck, a client mod for the rendering. See Mixed servers (see `systems/magic/mixed-servers.md`) for what unmodded players see.

> **Trap: Shrine orbs render blank**
>
> **Cause.** The client has no tree for the synced `pathIndex`, so `GetSlot` returns nothing and `InitializeSlot` never runs. Nothing is logged.
>
> **Rule.** Every client that should see the tree runs the client half that injects the same `ProfessionSkillTree`, with the same slot hashes, into its own `treeMap`.
>
> **Check.** Open the shrine with and without the client mod. Blank orbs only without it means the server half is fine.

### Non-zero native `cost` on custom progression slots

**Why it fails.** Native `cost` is paid in profession points, and `IsSlotAvailable` returns `CantBuy` the moment `cost > freePoints`. Every orb becomes unbuyable, and if it did work it would eat the player's real build points.

**Verdict.** Final. Set `cost` to 0 and charge your own currency in the unlock hook.

### A tree dependency on a slot that is not on the deck

**Why it fails.** It throws `KeyNotFoundException` the moment anyone opens the shrine: `SkillShrine.ConnectionSyncArgument` looks every dependency up in the spawned-orb map with a raw indexer, no `TryGetValue`.

**Verdict.** Final. A slot left off the deck must not be a dependency of any slot that stays on it.

### Renumbering custom progression slot hashes after players have used them

**Why it is save corruption, not cosmetics.** Once a player owns a custom slot, their save carries those hashes. There are two failure cases, both research only (read from the decompile).

- A server restarted without the tree loads the player, skips each unknown slot hash with a warning ("had old skill ... lost in serialization") and then saves clean. The slots are silently lost and nothing throws.
- If the tree is un-injected while a slot owner is loaded, `PathExperience.Serialize` calls `tree.GetSlot(hash, out slot)` and dereferences the result with no null check, so every save of that player throws.

Renumbering is the same data loss as removing the tree.

**Verdict.** Final. Fix the hashes once, forever. Keep injecting even when your feature's master switch is off, or players lose their slots on the next restart, and never un-inject at runtime. For a clean uninstall, `LockSlot` removes a hash from `unlockedSlots`, and `DebugClearSlots()` exists (it clears one path and pushes nothing to the client).

> **Rule: A skill slot hash is permanent**
>
> Pick it once, record it in a registry, and never change or reuse it. Player saves hold it, and the game drops or throws on hashes it cannot resolve.

### Assuming skill "owned" is a threshold comparison

**Why it bites.** `SkillStatus` sorts `... TestingLockedOwned(4), OwnedLocked(5), TestingOwned(6), Owned(7), TestingAllowed(8), Allowed(9)`. `Allowed` sorts above `Owned`, so owned is a band, not a threshold. A `status >= Owned` test counts merely allowed slots as owned.

**Verdict.** Final. Use the game's own test: `status >= TestingLockedOwned && status <= Owned`.

### `ScriptableObject.CreateInstance` art without `hideFlags`

**Why it bites.** `Resources.UnloadUnusedAssets` can collect your runtime-created tree and skill tokens, and the tree goes blank or throws later.

**Verdict.** Final. Set `hideFlags = HideFlags.HideAndDontSave` on every instance you create.

```csharp
var tree = ScriptableObject.CreateInstance<ProfessionSkillTree>();
tree.hideFlags = HideFlags.HideAndDontSave;
```

## Currency and material intake

### Mail-to-server as a resource intake channel

**Tried.** Players mail materials to a sentinel recipient through the in-game post box, and the server intercepts the send. The whole postbox send flow does run server-side (dock items, then a positionless save, then `SentGift.Setup`, then `PostboxManager`, with a `PostBoxSenderManager.Send` and `Retrieve` quota ledger), so interception is genuinely feasible.

**Why it fails.** Probed live: the recipient roller never turns. That is an Alta stub, not only a dead-backend symptom. `FriendSelector.SetPlayer` has an empty body and nothing ever sends its `syncFilter`, so `CurrentFriend` stays -1 and `PostboxSender.CheckSend()` always bails, friends or not. A server mod can restore it (fill the private `friends` list and send `syncFilter`), and sends to present friends have worked live; see Friends, chat and cross-server identity (see `client/social-and-chat.md`). For intake, though, the costs still stand: coins to open plus a charge per slot, a cap of 4 slots, earning currency becomes mod-only, and mail is a save then load round trip, so enchantments are lost.

**Verdict.** Conditional on a server-side friends feature plus a sentinel recipient.

**Instead.** A watched container at a fixed site, or an action that reads what is in the player's hands (`Controller.Interactor.InteractingWith as Pickup`, the game's own idiom).

### Keying an item table on a hand-guessed item name

**Tried.** A price table written with ten plausible item names (`Log`, `Plank`, `Ruby` and so on).

**Why it fails.** The mechanism is nastier than a typo. Three of those names are words this game has never used; chopped wood is `Woodcut Wedge`. The item catalogue itself carries two spellings of the same item at the same prefab hash: a friendly form (`Wood`, `Iron Ore`, `Carrot`) and an asset form (`WoodcutWedge`, `IronOre`, `CarrotFullRipe`), mapping to hashes `47118`, `61652` and `58838` respectively. The live `Item.name` is a third form again, `"Woodcut Wedge"`, spaced, matching neither catalogue spelling exactly. Item names are asset-side, so the decompile is structurally blind to them.

**Verdict.** Final as a rule: never key a table on a guessed item name.

**Instead.** Normalize (lower-case, drop every non-alphanumeric character) so all spellings collapse to one key, then peel state qualifiers off both ends (`fullripe`, `halfcooked`, `burnt`, `cooked`, `half`, `piece` and the like) so the roughly 150 plant prefabs collapse onto one row each. Derive the table from the catalogue, not from memory. Then check that your config merge covers the table, or a live server keeps the broken one forever; see Config and migration (see `server/config-and-migration.md`) and Item naming (see `server/item-names.md`).

```csharp
static string NameKey(string name)
{
    var sb = new StringBuilder();
    foreach (char c in name.ToLowerInvariant())
        if (char.IsLetterOrDigit(c)) sb.Append(c);
    return sb.ToString();
}
```

A minimal sketch of the normalising step only; the qualifier peeling comes after it.

## World fixtures and spawning

### Binding a world fixture (shrine, container, box) by entity id

**Why it fails.** Entity ids churn across restarts. Observed live: a shrine went from `15062` to `34823`, and `edit info 15062` then answered "no entity". A container bound as id `58236` stopped resolving the same way.

**Verdict.** Final. Bind by prefab hash plus saved position plus a radius, the way the game's own designated craft boxes re-resolve. See Entities, prefabs and hashes (see `server/entities-and-prefabs.md`) and Containers, fixtures and teleporters (see `systems/containers-and-fixtures.md`).

### Spawning a fixture prefab with the console's `spawn` verb

**Why it fails in practice.** It binds `[players][prefab][args]` positionally and failed repeatedly in real use.

**Verdict.** Conditional. It works if you satisfy the positional binding exactly. An editor-style spawn path was the reliable route. See The console argument binder (see `server/console-binder.md`) and Spawning and save strings (see `server/spawning.md`).

## Teleport effects and destinations

### Naming an effect asset `TeleportEffect` in a recipe

**Why it fails.** No such asset exists. The registry holds `Teleport Home` (`44252`), `Teleport Original Respawn` (`27214`) and `BuildupTeleportToOverworld` (`42574`), each with a baked `landingTarget`.

**Verdict.** Final. Name one of the three verbatim, or deliver the teleport yourself with `PlayerController.ForceTeleportTo`.

### Inventing a custom teleport destination through a recipe field

**Why it fails.** `landingTarget` is a `[SerializeField]` on the effect asset, not a recipe field.

**Verdict.** Conditional. A runtime-created `SpawnArea` registered into `SpawnArea.InstanceMap` under an unused `SpawnAreaIdentifier` would work server-side, but which identifiers are free has not been checked.

**Instead.** Hook `PlayerDrinkingMouth.LiquidAmountChanged` or `ConsumptionManager.HandleConsumptionEffects`, then use any proven server teleport API. See Liquids, drinks and buff visuals (see `systems/liquids-and-effects.md`).

### `GameObject.Find` plus `TeleportationPoint` scanning to resolve named destinations

**Why it fails.** It failed outright with "Unknown destination". Those locations are not discoverable that way in this build.

**Verdict.** Final.

**Instead.** The `SpawnAreaIdentifier` enum plus the static `SpawnArea.InstanceMap` registry, matched by normalized name.

### Accepting the world origin as a valid teleport destination

**Why it bites.** An unaimed teleport with an unset destination sent a player to `0,0,0`, and they arrived able to look around but with no hands. The teleport call was not at fault; the same call works for any valid destination. The origin is under the world, no chunk streams in, and the rig has nothing to attach to. Do not "fix" this by swapping teleport methods.

**Verdict.** Final. Validate the destination before any debit or side effect: treat the origin as unset, bound the magnitude, and refuse when `LocationChunkHelper.GetBestContaining(to) == null`.

```csharp
static bool IsValidDestination(Vector3 to)
{
    if (to == Vector3.zero) return false;
    if (to.magnitude > MaxTeleportDistance) return false;
    return LocationChunkHelper.GetBestContaining(to) != null;
}
```

A minimal sketch: `MaxTeleportDistance` is a bound you define for your world.

## Action feedback and visuals

### Letting a refused action still deploy its visual effect

**Tried.** Letting a refused effect play anyway because it still looks good.

**Why it is wrong.** Players read a deployed effect as success. If it fizzles, it dies.

**Verdict.** Final. Refusals carry an explicit outcome field, and the client collapses the effect.

### Making mod-drawn visual effects visible to vanilla clients

**Why it fails.** The Addressables wall (a stock client can only render assets it already ships; see What a server can and cannot add (see `systems/custom-content-limits.md`)), plus the transport: a mod's own messages go only to clients that run the mod, so vanilla clients receive nothing.

**Verdict.** Final.

**Instead.** The only approximation is having the server arrange existing spawnable prefabs in a ring (`Flame Step Effect Proto`, `Arrow Light Beam Effect`, `Skill Orb`, `Puzzle Orb 1` and `Puzzle Orb 2`, all flagged `CanBeSpawnedThroughCommand=True`). These are real items with gameplay side effects and look nothing like the intended visual, so treat the ring as a poor substitute, not a channel.

