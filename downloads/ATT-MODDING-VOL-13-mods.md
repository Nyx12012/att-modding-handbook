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

This file is volume 13 of 13: Mod catalog, one entry per mod. Links written as (see `path`) name a handbook page. A page that is not in this file is in one of the other volumes:

- `ATT-MODDING-VOL-01-start-setup.md`: Getting started and setting up
- `ATT-MODDING-VOL-02-server.md`: Server mods
- `ATT-MODDING-VOL-03-client.md`: PC client mods
- `ATT-MODDING-VOL-04-systems-1.md`: Game systems and content, part 1 of 2
- `ATT-MODDING-VOL-05-systems-2.md`: Game systems and content, part 2 of 2
- `ATT-MODDING-VOL-06-quest.md`: Quest mods
- `ATT-MODDING-VOL-07-porting.md`: Porting PC mods to Quest
- `ATT-MODDING-VOL-08-launcher-integration.md`: Launcher addons, bots and outside programs
- `ATT-MODDING-VOL-09-hosting-testing.md`: Hosting and testing
- `ATT-MODDING-VOL-10-traps-1.md`: Traps and dead ends, part 1 of 2
- `ATT-MODDING-VOL-11-traps-2.md`: Traps and dead ends, part 2 of 2
- `ATT-MODDING-VOL-12-history-reference.md`: History, studies and reference tables

---

# alta-jsapi

File: `mods/alta-jsapi.md`

Official JS Alta API client.

- Author: Alta
- Kind: library
- Platform: PC
- Version: 1.1.7
- Status: Discontinued
- Repository: none public

## What it does

alta-jsapi was Alta's own JavaScript client for the Alta web API, the cloud service behind accounts, server listings, bans and player reports on official servers. It does nothing today, because the hosts it talks to are gone.

## How it works

It is a library for outside programs, not a game mod. It wraps the HTTP endpoints of the old web API. The description here rests on reading its source (GPL) in a surviving fork. The parts still worth reading are the data shapes:

- A JWT policy vocabulary of 14 policies, the claims Alta used to say what an account or a server was allowed to do.
- The Bans API shape: a ban targets a user id, an IP address or a device id (bit flags), at server, global or public scope, with a duration and an optional per-server scope.
- The UserReports ticket schema, the fields a player report carried.

The final version, 1.1.7, records the web API endpoint move of February 2023. That move is what broke older tools built on the previous endpoints, [att-voodoo](https://github.com/mdingena/att-voodoo) among them.

## What it teaches

It is a template for moderation data, not code to run. If you build bans, reports or role policies for a community server, the Alta shapes are a tested starting point: target kinds as flags, scope separate from duration, and reports as tickets with a fixed field set. Take the schemas and not the auth design: it used one shared API key and kept refresh tokens in plain text on disk. For how console clients prove who they are on a community server, see auth and tokens (see `integration/auth-and-tokens.md`). For the libraries that work today, see client libraries (see `integration/client-libraries.md`).

## What it needs

The Alta web API, which no longer resolves. Nothing can replace it without rebuilding the service.

## Status

Discontinued. The upstream repository still exists and its source can be read. It is useful as archaeology only, alongside Town-Crier, the official Discord bot that used the same web API.


---

# ApiDiff

File: `mods/apidiff.md`

Compares the public surface and assembly identity of a PC library with its Quest build and PC twin build.

- Author: Shadow
- Kind: tool
- Platform: PC
- Status: Public source
- Repository: none public

## What it does

ApiDiff answers one question for a library port: will a mod written against the PC library compile and bind against the Quest build without a single change? It takes the original PC DLL and one or more other builds of the same library (the Quest DLL and the PC twin built from the port's shared source) and prints every public type or member that is missing or extra in each. When nothing differs it prints `ALL GREEN` and exits 0.

It is a gate in the build of a library port. The recorded results are 73 of 73 members for [CustomRecipesAPI Quest](https://github.com/TownshipHarbor/CustomRecipesAPI) and 24 of 24 for [CustomSkillsAPI Quest](https://github.com/TownshipHarbor/CustomSkillsAPI).

## How it works

A small .NET console tool built on [Mono.Cecil](https://github.com/jbevain/cecil). The command line is `ApiDiff <pc.dll> <other.dll> [more...]`. For each DLL it builds a list of surface strings covering the public and protected API:

- types, with their base type
- fields, with constant values
- methods, with the static flag, return type, parameter types and optional default values
- events

A Quest build references proxy types, so its signatures name `Il2CppSystem.Object` where the PC build names `System.Object`, or `Il2CppAlta.X` and `Il2Cpp.X` where the PC build names `Alta.X` and `X`. ApiDiff maps the `Il2CppSystem.`, `Il2CppAlta.` and `Il2Cpp.` prefixes back before comparing, so only real differences show. The copy in the [CustomSkillsAPI Quest](https://github.com/TownshipHarbor/CustomSkillsAPI) port also compares assembly identity (name and version) and fails when a build differs from the PC DLL; the earlier [CustomRecipesAPI Quest](https://github.com/TownshipHarbor/CustomRecipesAPI) copy compares the surface only. Identity matters because a library port must keep the PC `AssemblyName`, otherwise a dependant's reference to the library would not resolve to the Quest file at all.

It runs offline on the PC and reads metadata only. It never loads the DLLs into a runtime.

## What it teaches

A Quest port of a library is only useful if the mods that depend on it can be ported without touching their calls. That gives two rules: keep the PC assembly name, and keep every public signature, with the IL2CPP namespace prefix as the only allowed difference. ApiDiff is the cheap proof of both. It does not prove the members work on the headset; that is the job of the Quest member checker, quest-dumpcheck and questlint, which run in the same build.

The port method and where ApiDiff sits in the gate order are on a port, step by step (see `porting/step-by-step.md`) and the porting toolkit (see `porting/toolkit.md`). Two library ports it guarded are written up in the Custom Recipes API (see `porting/case-studies/customrecipesapi.md`) and Custom Skills API (see `porting/case-studies/customskillsapi-and-handonside.md`) case studies.

## What it needs

The .NET SDK and the [Mono.Cecil](https://github.com/jbevain/cecil) package. Inputs are the original author's PC release DLL and the port's own Quest and twin builds. No game files are needed.

## Status

Public source, no release of its own. It is the `apidiff` tool in the public porting kit, and a copy sits in the `tools\ApiDiff` folder of each library port's source.


---

# ArmorRestored

File: `mods/armorrestored.md`

Restores the old leather, metal and Wyrm armor (and more in 0.5.x): wearable pieces that cut damage, armor stands, recipes, loot.

- Author: Fizzjay (0.5.x, the Quest port of VMan's armor mod); Shadow (0.2.x)
- Kind: client+server
- Platform: PC+Quest
- Version: 0.5.1
- Status: Public release
- Repository: https://github.com/Nyx12012/ArmorRestored

## What it does

The armor from the game's 0.0.32 build comes back: leather, metal and Wyrm sets, eight pieces each (helmet, chest plate, two shoulder pads, two gauntlets, two tassets). A player puts a piece on by holding it where it goes and letting go, and takes it off by closing an empty hand on it for a moment. Everyone sees what everyone wears, and worn armor stays on through death, leaving and restarts.

Each piece covers only its own damage zone and takes a share off hits there, with the old build's numbers per damage type. The game has no leg zones and the hips are one zone, so one tasset covers them and the second adds nothing. Armor does not wear out. Leather drops as Rare loot and metal as Epic; Wyrm stays out of the loot unless the server turns `wyrm_loot` on.

The 0.5.x line is VMan's armor mod, with its Quest port by Fizzjay. It ships a PC build and a Quest build of its own and adds armor stands. Its README lists six sets (leather, metal, Wyrm, Hebios, wood and mushroom, 48 pieces), 24 crafting recipes for the leather, metal and wood sets, and durability with an admin repair command. This page describes 0.2.x from its README and source, and 0.5.x from that README and the 0.5.1 builds.

## How it works

In the 0.2.x line one DLL goes on the server and on every PC player. Protection is decided on the server, so it holds for any player. The client draws worn pieces wired to the body from `PlayerCharacter.CustomizationHandler.RootBone`. Items use hashes `52830` to `52853` and the mod talks over its own message `137`. The join is gated: the server speaks first (`Here`), the client acks, registers its items and then says hello. The server waits longer once it has the ack, because client registration alone takes about five seconds. A player's copy stays idle on servers that do not announce armor. Settings live in `UserData\ArmorRestored\settings.txt` (`join`, `loot`, `wyrm_loot`, `own_helmet`, `debug`). An `armor` console module gives, wears, strips and test-hits through the game's own damage code.

The 0.5.x line is on wire 6, which is not compatible with 0.2.x: a 0.5.x server refuses a 0.2.1 client at the join, with a message. In 0.5.1 pickups are tracked from a `SpawnManager.SpawnLocal` postfix, the Quest build learns of wheel controllers from a `QuickAccessMenuController.InitializeControllerExtension` postfix and reads players from `Player.AllPlayers`, Quest textures are baked at build time, and the stand pose comes from `Item.customPositions` set from measured joints.

## What it teaches

- Let the server speak first, and give a modded client an ack so the server can wait as long as registration really takes. See designing a two-sided mod (see `server/two-sided-mods.md`).
- A client-built item must match the server's down to the grab mode, or the server refuses every grab.
- A player has two skeletons with the same bone names, and searching by name finds the ghost hands first.
- A table message that describes several players has to be split to stay under the 1100 byte limit, and only a test with two wearers sends it.
- `PlayerHealth.ReceiveDamage` drops all damage during spawn protection, so a protection test straight after a join measures nothing.

The techniques are set out in the armor case study (see `porting/case-studies/armor.md`). Numbers are listed in the hash registry (see `reference/hash-ranges.md`) and the message number registry (see `reference/message-numbers.md`).

## What it needs

[TavernLib](https://github.com/ModdingTavern/TavernLib) on the server. The 0.2.x DLL goes on the server and every PC player. Quest players use the 0.5.x Quest build.

## Status

0.2.0 and 0.2.1 are released with public source. 0.5.1 is verified on a local test server and verified live on a headset, and its Quest build is on the Quest Download board.


---

# AssetsTools.NET

File: `mods/assetstools-net.md`

A library for reading and writing Unity asset files and bundles outside the editor.

- Author: nesrak1
- Kind: external
- Platform: PC+Quest
- Status: Public release
- Repository: https://github.com/nesrak1/AssetsTools.NET

## What it does

AssetsTools.NET, by nesrak1, opens Unity serialized files (`globalgamemanagers`, level files, `.assets`) and asset bundles from plain .NET code, without the Unity editor. It reads the type trees, lets you change field values and writes the file back, including recompressing a bundle. For a game whose Unity project is not available, it is the way to inspect or rewrite assets from a tool.

## How it works

It sits in three places in this handbook.

On the headset, [MelonLoader for Android](https://github.com/LemonLoader/MelonLoader) ([LemonLoader](https://github.com/LemonLoader/MelonLoader)) uses it to read the game's own asset files at startup. Setting up the loader is on Setting up for Quest modding (see `quest/setup.md`).

On the PC, [QuestBundle](https://github.com/TownshipHarbor/MetalHandleMoulds) is built on AssetsTools.NET 3.0.0. It takes a Windows asset bundle, rewrites `Metadata.TargetPlatform` from 19 (Windows standalone) to 13 (Android), repacks it with LZ4, then opens the original and the result with two separate managers and compares them field by field. It refuses bundles that hold classes whose layout differs per platform, because a platform flag alone cannot fix those. `--embedded` runs the same check on a bundle stored as a DLL resource.

Inside a mod, [SyncLib Quest](https://github.com/TownshipHarbor/SyncLib) embeds the `AssetsTools.NET.dll` 3.0.0 that PC [MelonLoader](https://github.com/LavaGang/MelonLoader) ships and loads it from an `AssemblyResolve` hook unless a copy is already loaded. On IL2CPP the Workshop MonoBehaviours in a bundle come up as missing scripts, so the mod reads their serialized settings from the bundle's type trees with AssetsTools.NET and matches them to the live prefab by child-index path.

## What it teaches

A bundle built for Windows is not wrong only in its flag: shaders and some texture formats are per platform, so a converted bundle still needs game shaders on the Quest side. See Assets on Quest (see `quest/assets-on-quest.md`). Comparing the converted file against the source with a second, independent load is what makes a rewrite trustworthy.

## What it needs

.NET. The public Quest port layout copies `AssetsTools.NET.dll` from the PC [MelonLoader](https://github.com/LavaGang/MelonLoader) folders into the build references, so a mod that embeds it compiles against the same copy the loader ships.

## Status

A public, maintained outside library. Used by this project in a shipped port, in a conversion tool and by the Quest loader itself.


---

# ATT Admin Bot

File: `mods/att-admin-bot.md`

A Discord bot that runs a self-hosted ATT server from slash commands: moderation, player tools, world and settings, plots and plot tree, ground cleanup rules, shop/sell/ATM with job-role prices, alchemy recipes, power control, plus an in-game tablet that mirrors most commands.

- Author: Shadow
- Kind: bot
- Platform: server only
- Version: 2.3.5
- Status: Public release
- Repository: https://github.com/Nyx12012/att-admin-bot

## What it does

Server owners run it next to their game server and manage everything from Discord: kick, ban (kept by the bot, since stock servers have no ban module), heal, teleport, spawn with a material, inventory views, world settings, and boot, shutdown and restart of the server itself. Staff can claim whole chunks as plots for players, and players can trust friends and set an arrival spot. A "plot tree" chunk (on by default, movable or off) sends anyone who owns a plot or is trusted on one to that plot when they walk into it, and leaves everyone else alone. Cleanup rules remove loose ground clutter by category (sticks, rocks, mushrooms, scraps and more), and every new rule starts in preview mode. With the server mod installed there is a shop, a sell desk, ATM withdrawals and mail, with prices that change by Discord role or game role. Alchemy lets the owner write recipes that turn carried items into items or buffs.

Players with the client mod get most of this on their Social Tablet in game, through a [Bot Menu bubble](https://github.com/Nyx12012/att-admin-bot).

## How it works

It is a Node program on `discord.js`, built on the [tavern-client](https://github.com/Nyx12012/tavern-client) package. It connects to the stock 1760 console WebSocket with the console token file (re-read on every connect), subscribes to 15 console events (`PlayerJoined`, `PlayerMovedChunk`, `TradeDeckUsed`, `BotCoreTablet` and others) and refreshes the roster with `player list` every minute.

Slash commands register per Discord server, so they appear at once. Each command file exports a builder, an access level (`everyone`, `admin`, `owner`, or a map per subcommand) and a `run` function; one registry checks permission, defers, runs and writes an audit line. Grants per command key can go to roles or users, and owner-only subcommands must be granted by name.

Some features are console tricks. Teleport to coordinates on stock uses `set-home`, `teleport <p> Home`, then restores the old home, and refuses a second teleport for the same player while one runs. Cleanup runs `select find`, then `select get` per candidate, keeps `ChunkingParent == 0`, and only then calls `wacky destroy-free <hash>`. What the stock console cannot do (offline ATM and mail lookups, sweeps, carried-item counts, stack sizes) comes from [BotCore.Server](https://github.com/Nyx12012/att-admin-bot), which the bot probes with `botcore version` on every connect and checks again every minute and before every spawn. The bot builds every tablet page itself and sends it through [BotCore](https://github.com/Nyx12012/att-admin-bot) over message 155; [BotCore.Client](https://github.com/Nyx12012/att-admin-bot) only renders it.

## What it teaches

- Read the result helper, never `Result ?? ResultString`: a blank `Result` hides the text. See the result envelope (see `server/result-envelope.md`).
- Validate player names with an allowlist and refuse quotes; never try to escape console text.
- One exclusive lock per money-moving key, refusing overlap instead of queueing.
- Sweeps must skip `ActionItem`, or they eat the player's summoned tablet.
- Build a release zip with a script only, never by hand, so live state never ships.

More in Discord bots (see `integration/discord-bots.md`), in-game bots (see `integration/in-game-bots.md`) and console traps (see `traps/console.md`).

## What it needs

Node 18.17 or newer, a Discord application, and [TavernLib](https://github.com/ModdingTavern/TavernLib) on the server (1.5.3 or newer for tablet pages limited to a role). [BotCore.Server](https://github.com/Nyx12012/att-admin-bot) is optional but needed for the economy and the tablet; [BotCore.Client](https://github.com/Nyx12012/att-admin-bot) on each PC player for the in-game menu.

## Status

Released, public source, at 2.3.5.


---

# ATT Prefab Editor

File: `mods/att-prefab-editor.md`

Server DLL, web panel, in-game client mod and workbench that let a server owner edit, spawn and capture prefab structures.

- Author: VMan, from an original by Shadow
- Kind: client+server
- Platform: PC
- Version: 1.0.0
- Status: Public release
- Repository: https://github.com/calebv2/ATT-Prefab-Editor

## What it does

A world editing kit by VMan, built from an original by Shadow, for people who host their own server. The server owner gets three ways into the same editor: a browser panel, an in-game flat freecam editor on the PC client, and a local workbench for writing and reading save strings by hand. A terminal console client is included for everything else.

From the in-game editor (F1) you can pick an object in the world, move and rotate it with a gizmo, copy it to a save string, paste a string back into the world, replace one object with another, and spawn a prefab with a ghost preview before you commit it. The web panel exposes the same operations from a desk.

## How it works

The server side holds only what editing needs: a small kernel, console auth, a console host, a provisioner, and the `edit` and `blueprint` modules. The kit ships as two DLLs, `PrefabEditorCore.dll` on the server and `PrefabEditor.dll` on the client, plus a Node.js panel.

The rule is client renders, server decides. The in-game editor is a second client of the server's `edit` module, calling the same `/api/edit/*` routes as the browser panel. The client paints through one detached camera over the desktop mirror, so the headset view is untouched. Selection raycasts, walks up to the `NetworkEntity` and its `PrefabRoot`, and sends that entity's `Identifier`. A gizmo previews locally and sends one `edit move` or `edit rotate` on release; a refusal rolls the preview back. Paste goes through `SpawnFromString` with `SaveMode.Base`, and replace spawns the new object before destroying the old one.

The panel listens on 1766, the console on 127.0.0.1:1764 and the workbench on 1767, all on loopback. The panel has no login of its own: it binds to loopback, checks the Host header and accepts JSON only. Console calls carry an RS256 token, and anyone who can read the console private key file is in effect a server admin. Release zips come with `SHA256SUMS`.

## What it teaches

- Chain your console auth with the token [TavernLib](https://github.com/ModdingTavern/TavernLib) already issues. An auth module that checks only its own tokens rejects the launcher's HS256 token on every poll, every two seconds, until the chained check is in. See auth and tokens (see `integration/auth-and-tokens.md`).
- Guard server code on `/start_server` in the command line, not on headless checks: a host who plays on the same machine shares one Mods folder, and console manager types exist in the client too.
- Pin prebuilt DLLs to one game build and say so in the README. Sweep for leaks before publishing. See packaging and release (see `setup/packaging-and-release.md`).

The picker, gizmo and transport are covered in depth in in-game editors (see `client/in-game-editors.md`), and the string format in save strings (see `systems/save-strings.md`).

## What it needs

Game build `main-1.7.2.1.42203`, [MelonLoader](https://github.com/LavaGang/MelonLoader) 0.7.2 on the server and 0.7.3 on the client, and Node.js LTS for the panel. The kit credits [att-string-transcoder](https://github.com/mdingena/att-string-transcoder) and att-liquids by mdingena, [attprefabulator](https://github.com/edencomputing/attprefabulator), and item images and slot references from other community members.

## Status

Public release (1.0.0) with source, by VMan.


---

# ATT Rendering Settings

File: `mods/att-rendering-settings.md`

An in-game overlay with sliders for far clip, fog, LOD bias, shadow distance and bloom.

- Author: Dosh
- Kind: client mod
- Platform: PC
- Version: 1.0.0
- Status: Public release
- Repository: none public

## What it does

A community client mod by Dosh for the PC build. Pressing Delete opens an IMGUI overlay with five sliders: camera far clip, fog, a LOD bias multiplier, shadow distance and bloom. It is widely installed among PC players who want more draw distance or fewer shadows. This page rests on reading its release DLL; no source was available.

## How it works

The ranges are generous: far clip from 100 to 10000, LOD multiplier from 0.5 to 15, shadow distance from 20 to 1500. The mod does not use Harmony. In `OnLateUpdate` it polls and rewrites all five values every frame, whether or not anything changed. Bloom is set through the post-processing stack (PPv2), and the mod caches the post-processing volumes it found and writes to the shared `PostProcessProfile`.

## What it teaches

Far clip, fog, LOD bias, shadow distance and bloom are the usual graphics levers on this game. Measured on a headset under a compositor frame lock, no single one of them is a clear win (verified live). See graphics and performance (see `client/graphics-and-performance.md`).

How it writes those values is the other lesson:

- An unconditional per-frame write wins every race against any other mod or the game itself. If you run a graphics mod beside it, your values will be overwritten one frame later. Write on change instead and check for drift on a slow timer.
- Cached volumes go stale when scenes change, so a cache needs refreshing on scene load.
- Writing to a shared profile changes every volume that uses it until the game restarts. Touch the per-volume `profile` property, never `sharedProfile`. See lighting, post-processing and recolour (see `client/lighting-post-recolour.md`).

If your mod changes any of the same settings, scan the Mods folder at startup and warn when this mod is present. The traps are listed in client mods and VR traps (see `traps/client-mods-and-vr.md`).

## What it needs

[MelonLoader](https://github.com/LavaGang/MelonLoader) on the PC client. Nothing on the server.

## Status

A community release (version 1.0.0 per its DLL). Treat it as reference only and do not redistribute the DLL.


---

# ATT Repair Shop Standalone

File: `mods/att-repair-shop-standalone.md`

A repair shop structure where NPC workers repair worn tools for coins.

- Author: VMan
- Kind: client+server
- Platform: PC
- Version: 0.2.30
- Status: Public release
- Repository: https://github.com/calebv2/ATT-Repair-Shop-Standalone

## What it does

An admin spawns a repair shop building with a keeper and a blacksmith. A player puts a worn tool in the intake, reads the quote on the board, pays in coins, and collects the repaired item once the workers have done the job at the forge and anvil. The workers are animated, and an admin can copy a player's body type and outfit onto them with console commands. If a coin payment sits idle for 30 seconds it is refunded.

This description rests on the release DLLs, the release README and our work on the Quest port.

## How it works

It is a two-sided mod with a client DLL and a server DLL, both named `RepairShop.dll`. It uses [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) for its numbers: the prefab is `ATT_RepairShop_Standalone`, and the server's [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) key is `ATT_RepairShop_Standalone (RepairShop)`. The client DLL carries three UnityFS asset bundles (the shop map, the UI and the worker props) and seven custom shaders.

The prefab is assembled at run time from game parts (this part is known from the Quest port, which rebuilds the shop the way the release DLL's installer does): the first `Smelter` donates an ore dock that becomes the storage, intake, coin and collection docks, and a hidden copy of the stock Repair Box `3458` provides the payment tray. The server guards its docks. A `RepairService` component keeps the shop's state and sends the board to clients as JSON in an entity message. The console has `repairshop outfit copy|status|reload|reset`.

There is no fixed spot in the world: admins spawn the shop and move it into place. The floor sits 0.31 m above the prefab root.

## What it teaches

- A structure made of many embedded entities is initialised by index on the client, so the order the server builds it in is part of the network contract.
- Workers built from game characters are a cheap way to give a building life without new AI.
- A shop that holds payment needs a timeout and a refund path, or coins vanish when a player walks away.

The Repair Shop port case study (see `porting/case-studies/repairshop.md`) and repair and durability (see `systems/repair-and-durability.md`) go deeper.

## What it needs

[MelonLoader](https://github.com/LavaGang/MelonLoader) and [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) 1.0.4 on the server and on every client. Do not install it beside another package that ships a `RepairShop.dll`: two DLLs with the same name cannot share a `Mods` folder.

## Status

Public release 0.2.30 by VMan, as DLLs with checksums. Quest players can use it through [Repair Shop Quest](https://github.com/TownshipHarbor/RepairShop).


---

# att-circuits

File: `mods/att-circuits.md`

Wires logic circuits into one save string offline.

- Author: mdingena
- Kind: library
- Platform: PC
- Version: 1.0.0
- Status: Public release
- Repository: https://github.com/mdingena/att-circuits

## What it does

att-circuits lets you build working contraptions out of the game's own interactive prefabs (levers, gates, lifts, drawbridges, lanterns, spawners) and wire them together in code, offline. The result is a single save string you spawn on a server. There is no game mod involved: the wiring is stored in the objects' save data.

## How it works

It is a Node library on top of [att-string-transcoder](https://github.com/mdingena/att-string-transcoder) (peer dependency `^3.0.0`). The description here rests on reading its source (MIT).

- `new Circuit()` creates a `Logic_Context` prefab internally.
- `circuit.createWire('boolean' | 'float' | 'integer' | 'vector3')` makes a typed wire, and `wire.connect(sender, receiver)` links two prefabs. It adds any missing `Logic*Sender`, `Logic*Receiver` or `LogicGateReceiver` component, checked against the transcoder's catalog, and writes the sender's `identifier` into the receiver's `sender` or `senders[]` field.
- `createOperator(op, isInversedOutput?)` adds a `Logic_Operator` (And, Or, Xor, Nand, Toggle, with an inverter flag) that is both a receiver and a bool sender, so gates chain.
- `circuit.setOrigin(prefab)` is mandatory. `circuit.toPrefab()` rebases every wired prefab on the origin and reparents it under the `Logic_Context`. It is one way.
- `prefab.toSaveString()` gives the string.

Identifiers are small integers from a per-circuit counter starting at 1, resolved by the context's `GlobalLogicManager` (hash 967932020). They are save data, not entity ids, so they survive a restart.

```js
import { Circuit } from 'att-circuits';
import { Prefab } from 'att-string-transcoder';
const lever = new Prefab('MRK_Small_Lever');
const gate = new Prefab('MRK_gate_02');
gate.setPosition({ x: 100, y: 0, z: 0 });
lever.setPosition({ x: 102, y: 0, z: 0.5 });
const circuit = new Circuit();
circuit.createWire('boolean').connect(lever, gate);
circuit.setOrigin(gate);
console.log(circuit.toPrefab().toSaveString());
```

## What it teaches

The game ships a whole visual programming kit as invisible prefabs: `Logic_Operator`, `TimerLogic`, `PlayerInAreaLogic`, `LogicBoolOneTimeActivate`, `Logic_Int_To_Bool`, `TeleportOnTrueLogic`. 92 prefabs carry logic components, and every `Trial_Spawner_*` both receives and sends a bool. Limits: one circuit is one context and one spawn string; every circuit's counter starts at 1, so whether two separately spawned circuits interfere is unknown, and mixing in captured pre-wired prefabs can collide identifiers; a typed receiver holds one sender; 11 logic components are known by hash but not decoded by the transcoder. The usage guide is the `example-puzzle.ts` file in att-string-workshop. Background: save strings (see `systems/save-strings.md`) and spawning (see `server/spawning.md`). The library credits poi for the reverse engineered logic knowledge.

More detail from the same reading. The undecoded components pass through as raw bits, and a wire never targets `LogicIntRangeReceiver` or `LogicFloatRangeReceiver`; to use one, clone a configured instance out of a live save string. Component versions are hardcoded (`LogicBoolSender` and `LogicGateReceiver` at version 2, the rest at 1). A cloud-era prefab catalog marks the puzzle prefabs `spawnable:false`, while a live measurement found 1,118 of 1,346 prefabs with `CanBeSpawnedThroughCommand=True`, so probe each prefab rather than trust the flag. Two probe strings were generated with 1.0.0: a `MRK_Small_Lever` opening `MRK_gate_02`, and a lever through a Toggle operator to a lantern. Tried later on the current game build, both spawned nothing, raw or quoted, so strings from that era are stale; a string exported from the current build with `select tostring` does spawn. Wiring a lever to a gate at runtime on the server works once the receiver's manager is set, as described in containers and fixtures (see `systems/containers-and-fixtures.md`). Whether pulling such a lever opens the gate has not been checked in VR.

## What it needs

Node and [att-string-transcoder](https://github.com/mdingena/att-string-transcoder) 3.x. Pin 3.1.2: the npm `3.2.0-beta.1` is older.

## Status

Public release, 1.0.0. Its 1.0.0 test strings spawn nothing on the current game build, so whether a string-spawned `Logic_Context` evaluates on a community server is still unproven.


---

# att-client

File: `mods/att-client.md`

Alta API/console client library.

- Author: mdingena
- Kind: library
- Platform: PC
- Version: 0.5.3
- Status: Discontinued
- Repository: none public

## What it does

att-client was a TypeScript library for bots and tools that drove official ATT servers through Alta's account service, web API and console, with typed commands and event subscriptions.

## How it works

It runs as an outside program on Node, not in the game. The description here rests on reading its source (MIT). The Alta hostnames are hard coded, and both the web API and the account host stopped resolving in July 2024, so it cannot connect to anything now.

What is still worth reading:

- `SubscriptionEventMessage.ts` is the best field level spec of the 22 console subscription events, for example `TradeDeckUsed`, `PopulationModified` and `InventoryChanged`, which carries a full item save string.
- `Workers.ts` is a 90 line concurrency pool for running many server connections.
- Sends during a reconnect wait on a halted Promise, a simple gate that avoids losing commands.

## What it teaches

The event spec stays useful because the console subscription names did not change. One trap the successor work found: `PlayerJoined` and `PlayerLeft` subscribe fine, but the game itself never raises them on a headless server. A server mod has to fire or synthesise them: [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.x fires them with a patch (stock 1.5.2 verified live), and the 1.4.x build lacked it. See the event feed (see `integration/event-feed.md`) and client libraries (see `integration/client-libraries.md`).

## What it needs

The dead Alta hosts. Pointing it at a community server takes more than a URL change, because a community server's console uses its own token login on the console port.

## Status

Discontinued. Our successor for community servers is [tavern-client](https://github.com/Nyx12012/tavern-client), which keeps the same idea against a server's own console port.


---

# att-liquids

File: `mods/att-liquids.md`

Effect, preset, visual chunk and appearance hashes for liquids.

- Author: mdingena
- Kind: library
- Platform: PC
- Version: 1.2.2
- Status: Public source
- Repository: none public

## What it does

att-liquids is a catalog of the hashes behind every liquid in the game, plus helpers that set a flask's contents on top of [att-string-transcoder](https://github.com/mdingena/att-string-transcoder). If you want to write a save string for a potion, a stew or a bucket of water, this is where the numbers come from.

## How it works

It is a Node library on top of the transcoder, read from its source (MIT). Its `src/types/*.ts` files hold four tables: 12 effects, 9 presets, 58 visual chunks and 47 visual appearances, each a name to hash map. The tables are small enough to copy into a tool as one data file (keep the attribution), and they include the effect hashes, so there is no need to harvest those from a live server.

## What it teaches

One trap. Its `setColor` writes colour channels as 0 to 255 integers. The game wants Unity floats from 0 to 1. A 0 to 255 colour still spawns, but every channel clamps to 1 and the potion renders white. Write colours in 0..1, and if any channel is above 1, divide all three by 255 together. Check by decoding the string and reading the r, g, b values. Use the package for its data and do your own colour path.

A related fact from the same research (not from this package): `LiquidContainer.contentLevel` above 1 gives a flask with several charges. See liquids and effects (see `systems/liquids-and-effects.md`), save strings (see `systems/save-strings.md`) and prefab data (see `reference/prefab-data.md`). The package credits poi for part of the reverse engineering.

## What it needs

[att-string-transcoder](https://github.com/mdingena/att-string-transcoder) for the helpers. The tables alone need nothing.

## Status

Public source by mdingena; the version described here is 1.2.2. The clamp behaviour behind the colour trap is verified live.


---

# att-meta-bot

File: `mods/att-meta-bot.md`

Sheets-driven Discord FAQ bot for the ATT Meta discord.

- Author: TrickWithAKnife
- Kind: bot
- Platform: server only
- Repository: none public

## What it does

att-meta-bot answered common questions in the ATT Meta Discord with curated answers shown as embeds. Its successor, TownLibrarian, moved the same content to slash commands.

## How it works

It is an outside program, a Discord bot with no connection to the game or to the Alta APIs. The description here rests on reading a preservation copy of its source. The content lives in one Google Sheet maintained by the community. The bot turns the sheet's rows into commands and embeds, and in TownLibrarian the sheet also drives slash command registration.

## What it teaches

Two lessons for anyone building a help bot. First, a sheet or a JSON file works well as a content system: non-programmers keep it current and the bot stays small. Second, Discord caps an application at about 100 global slash commands, so a bot that registers one command per FAQ entry runs out. Group entries under a few commands with an argument instead. The sheet itself is a community help corpus; ask its maintainers before mirroring it. For bots that drive a server, see Discord bots (see `integration/discord-bots.md`).

## What it needs

A Discord application and the Google Sheet it reads.

## Status

Its current state is not known here. Credited to TrickWithAKnife. The design is the useful part.


---

# ATT-Optimizations

File: `mods/att-optimizations.md`

A community pair of server performance mods for cave and forest pathfinding costs.

- Author: VMan
- Kind: server mod
- Platform: server only
- Version: 0.2.1 / 0.2.0
- Status: Public release
- Repository: https://github.com/calebv2/ATT-Optimizations

## What it does

ATT-Optimizations by VMan is a pair of dedicated server mods, Cave Performance (0.2.1) and Forest Performance (0.2.0). They go after the costs that make a busy server stall when players explore caves and load forest chunks: navigation graph updates, nearest-node lookups, flood fills and cave graph scans. This page rests on reading its source (research only).

## How it works

Both mods are [MelonLoader](https://github.com/LavaGang/MelonLoader) server mods that patch the game's A* pathfinding and cave generation code. The patch sites read in its source are `UpdateAreaPost`, `GetNearest`, `FloodFill`, the `MoveNext` of the `ScanAsync` iterator and `GeneratePathfinding`.

The changes found there:

- a fix for creatures that get stuck on a failed wander,
- a retry for a cave scan that fails,
- a 4 ms per-frame budget shared by cave generation work,
- a non-blocking pause lease on the path worker threads while a scan runs,
- `path_workers=2` for the pathfinding threads,
- Wyrm targets set to 75%.

## What it teaches

The stuck wander, the failed scan and the blocking pause of the path workers are bugs in the game's own code, not in any mod. The same code has other costs these mods leave alone, such as the blocking garbage collection the game runs after each cave scan.

> **Rule: Never run two pathfinding mods together**
>
> Two mods that patch these methods fight over the same patch sites. Run one mod that touches pathfinding or cave generation, never two.

See server performance (see `hosting/server-performance.md`) and why the server cannot use more cores (see `history/studies/server-multicore.md`).

## What it needs

[MelonLoader](https://github.com/LavaGang/MelonLoader) on a dedicated server.

## Status

Released publicly on its author's GitHub. Described here from its source only.


---

# att-string-transcoder

File: `mods/att-string-transcoder.md`

Decodes and encodes ATT save strings; its type files are the prefab and component hash catalogue.

- Author: mdingena
- Kind: library
- Platform: PC
- Version: 3.1.2 recommended
- Status: Public release
- Repository: https://github.com/mdingena/att-string-transcoder

## What it does

A TypeScript library for Node by mdingena that turns an ATT save string into a plain object you can read, and turns an object back into a string the server will spawn. It is the tool to reach for when you want to analyse what a chest, a door or a liquid container holds, or build a spawnable object by hand instead of copying strings out of a live world. Its README sends people who want to build string weapons to a companion project, att-string-workshop.

Everything below comes from reading its source, version 3.1.2.

## How it works

It runs outside the game, as an npm package. Nothing ships into a client or a server.

- `BinaryReader` and `BinaryWriter` read and write the bit stream. `SaveString` wraps a whole string.
- Each component the game saves has its own codec class with a documentation page: `Pickup`, `PickupDock`, `Door`, `SlidingDoor`, `Fire`, `Fuse`, `LiquidContainer`, `StatManager`, `WoodcutTree`, the `Logic` senders and receivers, `SpawnArea`, `PopulationSpawnArea`, `DurabilityModule`, `SentGift` and more. The 3.1.x line covers 171 components.
- `UnsupportedComponent` passes any component it does not know through untouched, so a round trip keeps data it cannot interpret.
- `ATTPrefabs.ts` lists 1,293 prefabs with name, hash and embedded savables. `ComponentHash.ts` is the component hash enum. `ATTPrefabHash` and `ATTPrefabName` give lookups both ways.

Those two type files are the most useful part for a modder who never touches a save string: they are a complete, machine-readable prefab and component catalogue. A small script can parse them to regenerate a tool's own prefab tables whenever the package updates.

## What it teaches

- Save strings are bit exact: one wrong bit breaks the string. The writer reproduces the game's bits, and it re-encodes minimally and canonically.
- It writes liquid colour values raw. A caller must keep each channel in the 0 to 1 range itself.
- An `InfoBoard` component holds only a file name, not the board text.
- Port no runtime from it into a mod: mine its data and its codec design. The prefab and component tables are where hashes come from, see prefab and component data (see `reference/prefab-data.md`) and save strings (see `systems/save-strings.md`).

## What it needs

Node 20.4 or newer. Pin version 3.1.2: the `3.2.0-beta.1` prerelease is older work and should be avoided.

## Status

Public release on npm under the MIT licence, with public source.


---

# att-string-workshop

File: `mods/att-string-workshop.md`

TypeScript modules exporting Prefab trees to one encode runner.

- Author: mdingena
- Kind: tool
- Platform: PC
- Version: 2.1.0
- Status: Public release
- Repository: none public

## What it does

att-string-workshop is a template project for generating many save strings at once. Each build is a TypeScript module that exports a `Prefab` tree; one runner encodes every module and prints the strings. It suits anyone who designs structures, puzzles or kits in code and wants to regenerate them all after a change.

## How it works

It runs on Node with ts-node, on top of [att-string-transcoder](https://github.com/mdingena/att-string-transcoder). The description here rests on reading its source. You write a module per object, build the tree with the transcoder's `Prefab` API and export it; one runner encodes them all.

The project includes `example-puzzle.ts`, which builds a lever and gate puzzle with [att-circuits](https://github.com/mdingena/att-circuits). It is the clearest usage guide that library has.

It also records a fact from the Alta era: the console had two spawn forms. `spawn string-raw` honours the position and rotation baked into the string, while `spawn string <player>` ignores them and places the object at the player. Pick the form by whether your string's coordinates matter.

## What it teaches

The batch pattern is worth copying: one file per object, one runner, output you can diff. If you copy the idea, pin dependency versions rather than "latest" (in particular the transcoder at 3.1.2), add tests that decode what you encode, and use a plain build step, because ts-node loaders are fragile on Node 20.6 and later. See save strings (see `systems/save-strings.md`), spawning (see `server/spawning.md`) and editor tooling (see `launcher/editor-tooling.md`).

## What it needs

Node and [att-string-transcoder](https://github.com/mdingena/att-string-transcoder).

## Status

Public release, 2.1.0, by mdingena. Described from its source (research only).


---

# ATT-Unity-Start-Guide

File: `mods/att-unity-start-guide.md`

A Unity builder window with static and grabbable templates and a prefab validator that feeds SyncLib.

- Author: VMan
- Kind: tool
- Platform: PC
- Status: Public source
- Repository: https://github.com/calebv2/ATT-Unity-Start-Guide

## What it does

A Unity editor kit by VMan for people who want to author custom items in Unity and register them at runtime through [SyncLib](https://github.com/MrDuckTheFifth/SyncLib). It gives a builder window with two starting templates, one for a static object and one for a grabbable item, and a "Validate prefabs" step that catches things the game will not accept before you export. Described here from reading its repository (research only).

## How it works

It works inside a Unity 2020.3.23f1 project, the exact editor version the game was built with, so exported AssetBundles load in the game. The grabbable template is a copy of the game's native handle prefab 19180 (a medium straight handle), which gives it working grab and physics wiring instead of building a pickup from scratch.

The validator rejects what a runtime-registered prefab cannot carry: custom scripts, its own Rigidbody, triggers, skinned meshes and arbitrary shaders (only shaders compiled into the game exist at runtime). Network numbers are left to [SyncLib](https://github.com/MrDuckTheFifth/SyncLib), which hands them out on the server.

## What it teaches

It is one route to custom items, and it rests on the idea that works on this game: copy a shipped prefab and change its look, rather than authoring a networked item from nothing. Whatever tool makes your items, keep their hashes apart from everyone else's so items from different tools never share one. Background: Custom objects with packs (see `systems/object-packs.md`), From a Blender model to an item (see `systems/models-from-blender.md`) and the hash registry (see `reference/hash-ranges.md`).

## What it needs

Unity 2020.3.23f1 for the author, and [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) on the server and every client that should see the items.

## Status

Public source with no release.


---

# att-voodoo

File: `mods/att-voodoo.md`

Third-party voice-command spellcasting for the unmodded game: an Electron app with a speech listener on the player's PC and a hosted bot that turned spoken requests into console commands on servers that made it a moderator.

- Author: mdingena
- Kind: external
- Platform: PC
- Status: Discontinued
- Repository: https://github.com/mdingena/att-voodoo

## What it does

Voodoo, by mdingena, gave the unmodded PC game a magic system without touching the game on either side. A player put material components in their belt docks near a conduit, spoke a phrase, and the spell happened: items appeared, stats changed, components were consumed. Spells were learned through a study loop, grouped into schools with their own experience, and upgraded along one shared saturating curve. Server owners only had to invite the Voodoo bot to their server group and promote it to moderator. This description rests on reading the client source and its guides; the hosted half is [att-voodoo-server](https://github.com/mdingena/att-voodoo-server).

## How it works

The client is an Electron and React app on the player's PC. Speech recognition runs in a separate C# listener (`VoodooListener.exe`) using Windows SAPI with a closed SRGS grammar (`grammar.xml`). The listener streams what it heard on stdout and keeps a small wake and suppress state machine so ordinary talk is not read as a cast. The player logged in with their Alta account, and the client sent predefined intents, never raw commands, to the hosted bot.

The bot was a moderator player on each server group, which on Alta's cloud meant console access through the cloud's relay of each server's WebSocket console. It translated an intent into console work: `select find` for the player's position, `player inventory` and `select tostring` to check that the required item really sat in the belt dock, then the effect as a save-string spawn (`spawn string-raw`) or a stat command (`player check-stat`, `set-stat`, `modify-stat` with a delta, a duration and a multiplier flag), with the console `repeat` command for bursts.

## What it teaches

A full gameplay system can run purely through the console with no game mod, as long as something with console rights sits in the middle. The security shape is the part to keep: players send named requests, the trusted side owns the translation into commands and checks the inputs itself (here, the belt item) before acting. On Alta's cloud the moderator role was console access, which is why one bot could serve every server that invited it. See the event feed (see `integration/event-feed.md`), Discord bots (see `integration/discord-bots.md`) and speech recognition input (see `systems/magic/incantation-and-voice.md`).

Design details worth reusing, from the source and guides. A cast is spoken as `<property> of <source>` while the matching components sit in the four belt docks, consumed left to right, within about 10 m of a conduit (`Green_Crystal_cluster_03`). There were 58 public spells whose definitions stayed secret: players found them through a study loop that reported each dock as MATCH, PARTIAL or MISMATCH, like Mastermind. Magic only converts items, never mints them, so it doubles as a sink. One saturating curve, `max - (max-min)*e^(-k*x)`, drives every upgrade and slot count, and the skill tree is data: `UpgradeConfig {name, description, isStepFunction, min, max, constant, unit, units}`. Each school has its own XP with a total and spent split, and a respec multiplies total XP by 0.9 unless it spends a `freeResets` charge. Spells are Instant or Prepared, cast from `castsFrom {eyes, mainHand, offHand, bothHands}`, with a palm or fingertip `dexterity`. The vendored Alta web API model DLLs name the whole dead cloud platform (controllers such as `ConnectConsole`, achievements, item ownership, voice tokens, per-server ports), which makes them a checklist of what the official cloud once did.

Before reusing code from any old ATT tool, check the licence of each folder, not only the root: one repository can mix licences, and vendored Alta DLLs are proprietary and never yours to ship. Reuse the design.

## What it needs

Alta's cloud for login, server discovery and the console relay, plus Windows speech recognition on the player's PC.

## Status

Discontinued. It stopped working in February 2023 when Alta changed the API it relied on, and Alta's cloud is now gone. The spellbook and book-of-blood data packages are not public.


---

# att-voodoo-server

File: `mods/att-voodoo-server.md`

Server half of att-voodoo (91 casts).

- Author: mdingena
- Kind: external
- Platform: server only
- Version: 1.3.1
- Status: Discontinued
- Repository: https://github.com/mdingena/att-voodoo-server

## What it does

att-voodoo-server was the cloud side of [att-voodoo](https://github.com/mdingena/att-voodoo), the voice driven magic system for unmodded ATT. The player's PC heard the incantation; this server checked the spell and made it happen on the game server through the console. It exports 91 casts: 58 real spells and 33 stubs (the source names the stub set anamnesis).

## How it works

It is an outside program (Node with Postgres). Its bot account joined a server group with the Moderator role, which gave it console access through Alta's cloud console relay. The description here rests on reading its source (MIT, May 2023). Every effect is one of two things: a save string spawned with `spawn string-raw`, or a stat command (`player check-stat`, `set-stat`, `modify-stat`).

Recipes worth knowing:

- Projectiles are a prefab with `NetworkRigidbody.velocity` set; bursts repeat the command with `repeat N 0.2`.
- A burning grass clump is `Grass_Clump` with a fire embedded entity carrying `HeatSourceBase`.
- Potions are `Potion_Medium` with `LiquidContainer` `presetHash` and `contentLevel`.
- Aim from the palm is the cross product of hand forward and hand up; finger aim is hand up.
- A pocket dimension is one banked save string per user, a simple vault.
- A soulbond is a stone whose last interactor id records the bond.

The economy uses a metal ladder (copper, iron, gold, silver, mythril), ingots that split into two ore, and a five alloy liquation table. Upgrades follow one curve, `max - (max - min) * e^(-c * level)`. Cast XP is `max(0, -10 + (n - 1) * 20)`, an upgrade costs 1000 XP and a respec returns 90 percent.

The exact names, for anyone reading the source: a spawn is `createString(PrefabData)` sent as `spawn string-raw`; the burning clump sets `embeddedEntities.Fire.components.HeatSourceBase`; trees come from the transcoder's `createRandomTree`; the pocket dimension is `pocket_dimension`; the soulbond stone is a `DebugPlayerStone` whose `Pickup.lastInteractorPlayerId` is the bond. The liquation table splits Electrum into gold and silver, Palladium into red iron and silver, RedIron into copper and iron, Valyan into mythril and silver, and Viridium into gold and mythril. Fuel tiers run grass clump, coal, `MRK_Fuel_Core`, `MRK_Molten_Core`. The prepared slot count follows the same curve as a step function (min 10, max 25, c 0.0000343) over total XP across schools, evicting the oldest prepared spell first, and the conduit radius is 10 m. A spell page is `{name, school, description, castsFrom, requiresPreparation, incantations[][], upgrades{attr: UpgradeConfig}, isDiscovered, spawn{from,distance,prefabData}?, preparationHeartCost?, verbalTrigger?}`.

## What it teaches

A spell can be pure data: the spell page schema (name, school, incantations, upgrades, spawn) drives everything. The two data packages with the phrases and tuning numbers were private, so those cannot be recovered. See magic and large systems (see `systems/magic/index.md`), server effects and custom stats (see `systems/magic/spells-and-effects.md`) and spawning (see `server/spawning.md`).

## What it needs

The Alta console relay and a Postgres database. The relay is gone.

## Status

Discontinued and archived. It stopped working with Alta's web API move in February 2023. Read as a design library.


---

# ATTAdminTools

File: `mods/attadmintools.md`

Vanish, freecam and camera diagnostics for admins.

- Author: unknown
- Kind: client+server
- Platform: PC
- Version: 1.0.0
- Repository: none public

## What it does

Three admin tools in one assembly: vanish (F2) hides a player from other players while they keep playing, freecam (F9) detaches the camera, and F10 and F11 print camera and controller diagnostics. The author string is the template placeholder `YourName`, so the author is unknown. This page is from reading its DLL only. There is no source, licence or repository.

## How it works

It has a client half and a server half, both [MelonLoader](https://github.com/LavaGang/MelonLoader) mods.

The vanish mechanism is the interesting part. All chunk-driven spawning of an entity toward a player passes through `Chunker.IChunker.StartSpawn(Player, bool, bool)`. The mod prefixes it and, for a vanished entity and a target who is not allowed to see it, sets the result to `false` and skips the original. Because every chunk crossing goes through that one call, the hiding holds as players move around. To hide or reveal at once it calls `ChunkerHelper.DespawnFor` and `ChunkerHelper.SpawnFor` over a snapshot copy of `Chunker.SpawnedForPlayers`, which avoids changing the collection while iterating it.

Commands travel as entity messages under a number cast into `EntityMessageType` that is not in the game's enum.

## What it teaches

- Per-player entity visibility is possible on a stock server through one chokepoint.
- Admin commands that arrive from a client need a server-side check tied to the player's identity: the connection's login and the server's own role list. A key that every copy of a mod shares is not an admin gate, and a grant held per session must be cleared when the player disconnects. See server trust (see `hosting/server-trust.md`) and security posture (see `integration/security-posture.md`).
- Do not find the local player's body as the nearest parentless `CharacterController`: that can be another player's body when two stand close.
- A hardcoded number outside an enum is free today and collides silently the day the game adds one. Claim numbers deliberately: see message numbers (see `reference/message-numbers.md`).

## What it needs

[MelonLoader](https://github.com/LavaGang/MelonLoader) on the client and the server. VanishQuickAccess is a separate DLL with the same placeholder author that adds an admin orb to the quick access wheel and expects this mod on the server.

## Status

Unknown origin, version 1.0.0. Studied for the vanish technique (research only).


---

# ATTChunkPotionRandomizer

File: `mods/attchunkpotionrandomizer.md`

Random timed stat buff each time a player enters a new chunk.

- Author: CG-Nik
- Kind: server mod
- Platform: server only
- Status: Public release
- Repository: none public

## What it does

Every time a player walks into a new chunk of the world, they get a random stat buff for a limited time, as if they had drunk a random potion. It is a small server-side fun mod by CG-Nik. This page is from reading its release DLL.

## How it works

It runs on the server only, so players need nothing installed.

Two native seams carry the whole mod:

- `player.ChunkManager.ChunkChanged` is a per-player event the game raises when that player's chunk changes. The mod subscribes to it for each player.
- On each change it picks a stat, fetches it by name with `StatManager.GetStat(name)`, and applies `ApplyTimedModifier(new StatModifier(...), seconds)`. The game itself expires the modifier when the time runs out.

There is no custom networking and no client half: stat changes on the server reach the player through the game's own replication.

## What it teaches

- A native per-player chunk change event exists. You do not need to poll positions to know when someone moves between chunks. Remember that a player's chunk and their body's chunk can differ, see the chunk grid (see `server/chunks.md`).
- Fetching a stat by name and applying a timed modifier is the short, native recipe for temporary effects. Stats, health and buffs (see `server/stats-health-buffs.md`) covers the stat model, and stat traps (see `traps/stats-health-buffs.md`) covers what goes wrong with timed effects.

## What it needs

[MelonLoader](https://github.com/LavaGang/MelonLoader) on the dedicated server. No other dependency is known.

## Status

Public release by CG-Nik under the MIT licence. Read for its seams (research only).


---

# attprefabulator

File: `mods/attprefabulator.md`

Browser or Electron UI to spawn, move, group, clone and save prefabs and run console commands.

- Author: Twidge
- Kind: external
- Platform: PC
- Version: 1.8.2
- Status: Public release
- Repository: https://github.com/edencomputing/attprefabulator

## What it does

Prefabulator by Twidge is a desktop or browser panel for building on a server without typing console commands. You find prefabs, spawn them, move and rotate them alone or in groups, clone them, snap groups to the ground and save builds. It also has a command terminal, player configuration (including `player set-home` options), server settings such as the community storage multiplier, and an experimental camera that follows your hand. This page is from reading its source, version 1.8.2.

## How it works

It is an outside program that talks to the server console, so nothing is installed in the game.

- Node with Express and Pug views, wrapped in Electron (`electron-start.js`) for the desktop build. Views include Builder, CommandTerminal, ConfigurePlayers, FindPrefabs, GroupPrefabs, HandCameraConfig, PlayerConfig, ServerConfig and SpawnPrefabs.
- Prefab data lives in `data/spawnables.db`.
- It pulls in alta-jsapi and Alta's JavaScript bot library from git, and holds a websocket listener on the console with a subscription picker.
- Builds are saved through prefab parentage: a group is a set of objects under a parent, which is how group moves, rotations and clones work. Clones spawn 1 m up so they do not intersect the original.

The release notes trace the features: websocket listener and console in 1.5, grouping and cloning in 1.6, snap to ground in 1.7, hand camera and touch input in 1.8.

## What it teaches

It is a good user experience reference for any admin panel: find, preview, group, then commit. See web admin panels (see `integration/admin-panels.md`) and two-step write traps (see `traps/admin-surfaces.md`). Its sign-in targets the old Alta cloud API, which is gone, so the auth path does not carry over; see auth and tokens (see `integration/auth-and-tokens.md`) and reaching the console (see `integration/console-transports.md`) for what a console client uses today.

## What it needs

Node, and console access to a server.

## Status

Public release with public source, under the ISC licence.


---

# Auto Join

File: `mods/auto-join.md`

Launcher flags so Steam's Play button joins a server straight away (--join-last, --join host:port, --home, --hide), with a Steam Launch Options button in the Community browser that shows lines to copy.

- Author: Shadow
- Kind: launcher addon
- Platform: PC
- Version: 1.2.0
- Status: Public release
- Repository: https://github.com/Nyx12012/-Client-Launcher-Addon-Auto-Join-Steam-Launch-Support

## What it does

Auto Join turns the client launcher into something Steam can start with a destination. Put the launcher in the game's Steam Launch Options with a flag and pressing Play does the rest:

- `--join-last` joins the server selected in the launcher, the last one you picked or joined.
- `--join host:port` joins that server. The port defaults to 1757 when you leave it out. A bare `--join` with nothing after it is refused.
- `--home` starts the game at its main menu with no join.
- `--hide` keeps the launcher out of sight for the whole session and closes it when the game exits.

A Steam Launch Options button in the Community browser prints the exact lines for the selected server, ready to copy. The released folder is named `autojoin`; the latest release is 1.2.0.

## How it works

It is a client launcher addon. The launcher reads no command line of its own (only the updater's finish flag), so the addon reads `sys.argv` itself and ignores anything it does not know, because Steam appends the game path. The Steam line is `"<launcher exe>" <flags> %command%`: the launcher starts instead of the game and drops the appended path.

The join path does not build its own launch. It wraps `tkinter.Tk.mainloop` as a one-shot for `ClientLauncher`, wraps `CommunityBrowser._build` to add its button, then presses the real Join with `_action_btn.invoke()` about 700 ms later. Password prompts, whitelist checks, the headless fallback and asset sync all still run exactly as if you had clicked. `--home` builds headless launch tokens with no join arguments.

`--hide` wraps `window_chrome._finish_dark_window` (bound by `launcher_window` at its own import, after addons load), holds back the show of every window, and wraps `messagebox` and `simpledialog` so no stray dialog appears. It then waits on the game process with `WaitForSingleObject` every 2 s and exits with it. If no game appears within 20 s it reveals the launcher, so a failed start is never invisible.

## What it teaches

- Press the real button. Driving the stock Join keeps every launcher flow, including ones added in later versions. A `.bat` that starts the game with saved tokens is the wrong route: it skips the auth handshake, so a password or whitelist change turns into a silent loading screen loop.
- Never call `os.kill(pid, 0)` on Windows to test a process: it terminates it. Use `OpenProcess(SYNCHRONIZE)` and `WaitForSingleObject(h, 0)`.
- From 1.8.4 the help book opens a separate `HelpTab` toplevel titled like the launcher, so a hidden launcher must hold that window too. Tk's `state()` on the root cannot see other toplevels; check each one through Win32.
- A hidden launcher left running keeps Steam on "Stop", which is why `--hide` exits with the game.

More in writing a launcher addon (see `launcher/writing-addons.md`) and the launcher addon traps (see `traps/launcher-addons.md`).

## What it needs

[TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) client 1.8.3 or later. Nothing on the server.

## Status

Public release. `--join` and `--join-last` (and the refusal of a bare `--join`) are verified live through Steam. `--hide` and `--home` are checked against the built launcher but not verified live through Steam.


---

# BetterFlyCam

File: `mods/betterflycam.md`

Tunes the game's native flycam: sensitivity, speed and a cinematic mode.

- Author: Tetonis
- Kind: client mod
- Platform: PC
- Version: 0.9.4
- Status: Public source
- Repository: none public

## What it does

BetterFlyCam by Tetonis improves the flycam the game already ships. Its patches cover look sensitivity, movement speed and a cinematic mode, which helps when you film or inspect a world from a free camera. Its source was later published as ATTBetterFlyCam. This page is from reading a compiled DLL, version 0.9.4.

## How it works

It is a PC client mod. It adds no camera of its own: it patches the game's `FlyCamPlayer` type, the camera that drives the native fly mode.

The game has a complete flatscreen and fly stack of its own: `PlayerMode.Fly`, `FlyCamPlayer`, `FlyCamHands` and `FlyCamInputController`, reached with the `/fly` command line flag. Fly mode is in the game's `forbiddenSaveModes`, so it writes no player save: it is a free camera, not a persisting character.

## What it teaches

That a published mod patches `FlyCamPlayer` is evidence the native fly stack still works on current builds and is worth building on, instead of writing a camera from scratch. [CircuitsVoiceChat](https://github.com/CircuitLord/CircuitsVoiceChat) also patches the native flycam types (`FlyCamHands.MuteOwnMic`). See flatscreen play and the flycam (see `client/flatscreen-and-flycam.md`) for the whole stack and for FlatscreenATTMod, which takes the other route of driving the normal player without a headset.

## What it needs

[MelonLoader](https://github.com/LavaGang/MelonLoader) on the PC client. No other dependency is known.

## Status

Public source: the code is readable on the author's GitHub. Whether a release build is published there was not recorded, and this page worked from a compiled DLL. Research only.


---

# BotCore.Client

File: `mods/botcore-client.md`

Gives players a Bot Menu bubble on the quick access wheel that opens the bot on their tablet.

- Author: Shadow
- Kind: client mod
- Platform: PC
- Version: 1.6.1
- Status: Public release
- Repository: https://github.com/Nyx12012/att-admin-bot

## What it does

Players see a Bot Menu bubble on the quick access wheel. It opens their own Social Tablet on a page served by [ATT Admin Bot](https://github.com/Nyx12012/att-admin-bot): Shop, Sell, Me (coins, withdraw, a link code for Discord), Plots, and for staff Players, Cleanup, Server, Commands and Spawn. Which pages a player sees is set by the server, by role.

## How it works

The client is a renderer: the bot builds every page and sends it through [BotCore.Server](https://github.com/Nyx12012/att-admin-bot) on custom message 155 (reliable channel; a version byte, a kind byte and a UTF-8 string, kinds Hello and Ask up, Menu and Answer down). The Hello carries the client version, and the server tells a client older than 1.6 to update instead of passing its asks to the bot. 8-bit message types need [TavernLib](https://github.com/ModdingTavern/TavernLib)'s patches on `MessageProcessor.ProcessSingleMessageFromData` and `OutgoingPacketManager.StartSerialize`, which the client checks.

The bubble is a `QuickAccessMenuAction`, hidden until the server answers. Tablet pages are injected into the player's own Social Tablet. The page title is a clone of the `Title` text on the tablet's Recent Players page, and each row is a clone of the tablet's `Add Friend Button`.

## What it teaches

- The server answers one tablet ask per player at a time, so the client ignores a press while an answer is pending and says so.
- A bot can build every page and the client only render it, so the tablet and Discord share one implementation and one permission check.

See tablet pages (see `client/tablet-pages.md`), quick access bubbles (see `client/quick-access-bubbles.md`), custom network messages (see `server/custom-messages.md`) and in-game bots (see `integration/in-game-bots.md`).

## What it needs

[BotCore.Server](https://github.com/Nyx12012/att-admin-bot) and [ATT Admin Bot](https://github.com/Nyx12012/att-admin-bot) on the server.

## Status

Public source in the bot's repository. The latest version released with the bot is 1.6.1: the Bot Menu bubble and the tablet pages.


---

# BotCore.Server

File: `mods/botcore-server.md`

Fills the gaps of the stock console: coin and mailbox lookups for offline players, heal and stats, ground sweep, carried-item take/count, tablet server half, autostart of the bot with the server.

- Author: Shadow
- Kind: server mod
- Platform: server only
- Version: 1.6.0
- Status: Public release
- Repository: https://github.com/Nyx12012/att-admin-bot

## What it does

On a stock [TavernLib](https://github.com/ModdingTavern/TavernLib) server the native `trade atm` and `trade post` commands fail for every player, because they look the player up through the game's dead web API. This mod makes them work, so a bot can run an ATM, a shop and mail. It also adds what the stock console lacks: heal, stats, ground sweeps, counting and taking carried items, stack sizes and ground height. It is the server half of the in-game tablet, and it can start the [ATT Admin Bot](https://github.com/Nyx12012/att-admin-bot) together with the server.

## How it works

A Harmony prefix on the private `UserInfoAccess.SearchForUserAsync` reads the lookup's private fields by reflection, resolves the player from the online list first and then from [TavernLib](https://github.com/ModdingTavern/TavernLib)'s `users.json`, fills `userInfo` and `hasSearched`, and returns `Task.FromResult(true)`. If nothing resolves, the lookup stays invalid, so `trade atm` returns 0 and `trade post` refuses instead of creating a phantom account.

Commands live in their own console module `botcore`, declared with `[Command]`: `version`, `user`, `heal`, `stats`, `ground`, `startfile`, `stack`, `carried`, `take`, `sweep count`, `sweep run`, `sweep near`, and the `tablet` verbs `status`, `roles`, `hello` and `answer`. Carried items are walked through `TotalDocks` with a seen set, so pouches clipped to a bag are counted. Stacks are one entity with a dock count, read from `QuantityStored`.

The tablet half handles message 155: it gates pages by rules in `UserData/BotCore/tablet.txt` and by roles read from [TavernLib](https://github.com/ModdingTavern/TavernLib)'s roles API by reflection, and it raises a `BotCoreTablet` console event for the bot. It pings that event every 5 seconds because the console keeps a dead subscriber until it next sends to it.

Autostart finds the bot folder under `UserData`, downloads a pinned Node build with a fixed SHA-256 when it finds no Node, installs packages, and starts the bot detached on a background thread. A lock per Discord token and a pid file per folder stop duplicate bots. A file in `UserData/BotCore` turns autostart off.

## What it teaches

- Never register a module named `player`: a second module with the same name replaces [TavernLib](https://github.com/ModdingTavern/TavernLib)'s whole module.
- A verb that matched no player says so, never an empty success: `heal` and `stats` answer `No connected players matched.`, and `carried`, `take` and `sweep near` answer `error no player`.
- A sweep must skip `ActionItem`, or it removes a summoned Social Tablet.
- Return refusal text rather than throwing: a thrown error reaches the console as a generic invocation message.

See modules and commands (see `server/modules-and-commands.md`), items and containers (see `server/items-and-containers.md`) and custom network messages (see `server/custom-messages.md`).

## What it needs

Stock [TavernLib](https://github.com/ModdingTavern/TavernLib); no other platform mod. Install the DLL in the server's `Mods` folder.

## Status

Released with the bot's public repository; the latest released version is 1.6.0.


---

# CaveLayer

File: `mods/cavelayer.md`

Shows Cave Layer N on a player's screen when they change cave layer, in both directions; leaving the caves is silent. Players install nothing.

- Author: Shadow
- Kind: server mod
- Platform: server only
- Version: 1.0.0
- Status: Public release
- Repository: none public

## What it does

The game never tells a player how deep they are in the caves. CaveLayer pops up "Cave Layer 1", "Cave Layer 2" and so on in the normal on-screen message box each time a player moves from one layer to another, going down or coming back up. Walking out of the caves into the overworld or a mine entrance shows nothing. The message stays for four seconds. Stock PC and Quest clients display it, because it uses the game's own player message path.

## How it works

It is a single server-side MelonMod, about 130 lines.

- At `OnApplicationLateStart` it subscribes `Player.OnPlayerAdded` and `Player.OnPlayerRemoved`, and only acts when `NetworkSceneManager.IsServer` is true.
- For each player it attaches a watcher to `player.ChunkManager.ChunkChanged`, an `Action<LocationChunk>` that fires on the main thread with the real chunk the body entered.
- On each change it resolves an `ICaveLayer` from the chunk with `GetComponent`, then `GetComponentInParent`, then `GetComponentInChildren` (hand-built special layers can hold the layer component on a parent).
- If the layer differs from the last one seen it calls `PlayerCommunicationManager.Instance.SendMessageToPlayer(player, "Cave Layer " + (LayerIdentifier + 1), 4f)`. Any chunk that is not a layer resets the remembered layer, so going back down announces again.
- Watchers live in a `Dictionary<uint, Watcher>` keyed on `player.Identifier`.

The number shown is `LayerIdentifier + 1` on purpose: the first layer is 0 internally and its `ChunkIdentifier` is `Cave Layer 0`, but players count from one.

## What it teaches

- A player's own entity sits in the global chunk. The body's chunk, which is what `ChunkManager` reports, is the one that moves. See the chunk grid (see `server/chunks.md`).
- `ChunkRegion == caves` is not a cave layer test: the three Mine Entrance chunks report `caves` too. Resolve `ICaveLayer` instead.
- `ConsoleEvents.PlayerMovedChunk` also reports chunk moves, but every `ConsoleEvents` handler runs on a background task, off the Unity thread, and carries only names. `ChunkChanged` is the safe hook.
- `PlayerChunkManager.HandleLeave` raises `ChunkChanged` again with the chunk the player already stands in, before `OnPlayerRemoved`. Without the last-layer check a disconnect would announce a layer.
- Never key per-player state on the `Player` object: destroyed Unity objects compare equal. Use `Identifier`.

The layer types are covered in caves, domains and custom worlds (see `systems/caves-domains-islands.md`); the message path in messaging players (see `server/messaging-players.md`).

## What it needs

[MelonLoader](https://github.com/LavaGang/MelonLoader) on a dedicated server. It references no other mod, so it does not depend on [TavernLib](https://github.com/ModdingTavern/TavernLib), though it runs fine beside it. Clients install nothing.

## Status

Public release, version 1.0.0, server only, shared with the community as a download. There is no public repository. Verified live on cave layers 1 to 3. Whether a hand-built special layer resolves on the first lookup is research only.


---

# ChunkVis

File: `mods/chunkvis.md`

Draws chunk borders (IMGUI transparency slider).

- Author: CG-Nik
- Kind: client mod
- Platform: PC
- Status: Public release
- Repository: none public

## What it does

ChunkVis shows the borders of the world's chunks around you, so you can see where one chunk ends and the next begins. A slider in a small on-screen window sets how transparent the borders are.

## How it works

It is a PC client mod for [MelonLoader](https://github.com/LavaGang/MelonLoader) that renders the borders on the client and uses Unity's IMGUI for the slider window. We know it from a survey of CG-Nik's published repositories only; its renderer was not read in detail, so this page does not name the members it uses.

## What it teaches

Chunk borders matter more than they look. The overworld is a 64 by 64 grid of 64 metre chunks, and some problems line up with them, such as the grass and terrain detail seam a graphics mod sees at chunk edges, or loose items that fall through the ground in particular chunks. Seeing the grid makes these quicker to confirm. See the chunk grid (see `server/chunks.md`) and graphics and performance (see `client/graphics-and-performance.md`).

## What it needs

[MelonLoader](https://github.com/LavaGang/MelonLoader) on the PC client. Nothing on the server.

## Status

Public release by CG-Nik under MIT. Research only: not run here.


---

# CircuitsVoiceChat

File: `mods/circuitsvoicechat.md`

The mod that made proximity voice work on community servers: Opus voice over the game's own network socket, 50 m range, mute, mouth animation, native mic picker.

- Author: CircuitLord
- Kind: client+server
- Platform: PC
- Version: 1.0.5 (1.0.8 in Shadow's fork)
- Status: Public release
- Repository: https://github.com/CircuitLord/CircuitsVoiceChat

## What it does

The game's own proximity chat runs on Vivox, a hosted service that needs Alta's backend, so on a community server nobody can hear anybody. CircuitsVoiceChat replaces it. Players within 50 m hear each other in 3D through the game's own audio output, mouths move while someone talks, the wrist mute and the native microphone picker in the game's settings work again, and each player can mute others (the mute list and an audible scope of everyone, friends or nobody plug into the game's own voice interface). For a long stretch it was the voice stack the community used, installed as an optional mod by [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher).

This description rests on reading its public MIT source and studying several of its release builds.

## How it works

One DLL serves both sides: it checks whether it runs headless and starts the client or the server half. Voice travels on the game's own KCP socket as message type 30, the slot the game already reserves for `MessageType.VoiceChat`, so no extra port is needed.

- **Client.** A Harmony postfix on `ConnectToServerUtility.SetupConnectionToServer` registers the type 30 handler. Unity audio is disabled in this build, so capture uses winmm `waveIn` (48 kHz, 16 bit mono, 4 buffers of 20 ms drained by an event thread into a ring). Frames go through Concentus Opus (VOIP mode, 24 kbps, inband FEC) with a hysteresis VAD, AGC and a peak limiter. Packets go out on the fastest unreliable channel, and the mod flushes that channel's `OutgoingPacketManager` after each send so batching does not delay voice.
- **Wire.** Client to server: talkspurt `u16`, sequence `u16`, length up to 512, Opus bytes. The server prepends a 32-bit sender id. No position is sent.
- **Server.** A postfix on `ServerHandler.ConnectionCreated` starts an in-process relay. It range-filters on the server's own head positions (hardcoded 50 m), applies a token bucket (55 burst, 50 per second) and talkspurt and sequence checks.
- **Playback.** Each remote speaker gets an `AkGameObj` parented to their avatar's head, and decoded PCM is fed to Wwise through `AkAudioInputManager.PostAudioInputEvent` and the [ModAudio soundbank](https://github.com/CircuitLord/CircuitsVoiceChat). A reorder buffer, an adaptive jitter target (40 to 240 ms), FEC and packet loss concealment smooth the stream.
- **Game seams.** `VivoxManager.Awake` is skipped, `IVoiceChat` is overridden through `InterfaceResolver`, `VoiceChatMouthController.LateUpdate` is driven from decoded loudness, and `KcpServer.Start` gets the Windows `SIO_UDP_CONNRESET` fix.

## What it teaches

It is the clearest picture of a working voice stack on this game, and its field bugs are lessons for any voice mod: a player who restarts the game is silent to those already online (a talkspurt watermark kept after leave), players go deaf after death or a cave teleporter (emitters stay bound to a destroyed listener), one failed audio post silences a speaker for the session, and one bad recipient aborts the relay loop. Versions 1.0.6 to 1.0.8, Shadow's fork builds, fixed these without changing the wire. Each is covered on measurement and voice traps (see `traps/measurement-and-voice.md`), and the whole design on proximity voice (see `systems/proximity-voice.md`).

Two structural limits remain: the server relay runs on the main thread, so a server hitch holds everyone's voice and releases it at once, and a relay must take the sender's identity from the connection on the server, never from anything the client sends (see server trust (see `hosting/server-trust.md`)).

## What it needs

[MelonLoader](https://github.com/LavaGang/MelonLoader), `Concentus.dll` in `UserLibs`, and the mod on both the server and every player's PC. Relay and clients should share a wire version (1.0.4 to 1.0.8 mix freely).

## Status

Public release under MIT. Upstream releases end at 1.0.5. Versions 1.0.6 to 1.0.8 are builds of Shadow's fork; they reach players as the copy bundled with the [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) (1.0.8 with launcher 1.8.4), while the launcher's install button pulls upstream 1.0.5. [TavernVoice](https://github.com/Nyx12012/TavernVoice) is built from it, and a [TavernVoice](https://github.com/Nyx12012/TavernVoice) server still bridges players who run this mod. The launcher's change from this mod to [TavernVoice](https://github.com/Nyx12012/TavernVoice) is merged on the 1.8.6 branch of the public [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) repository and is not yet in a release.


---

# CommunityMods

File: `mods/communitymods.md`

Sha256-pinned mod manifest registry.

- Author: ChatonIsHere
- Kind: tool
- Platform: PC
- Repository: none public

## What it does

CommunityMods is a public index of ATT mods. Each mod has a manifest that says where to download it and which file hash to expect, so a mod manager could list, install and check mods from one source.

## How it works

There is no backend. The registry is a set of static JSON manifests served from the repository's raw files. A manifest can point at several download sources, pins each file by sha256, and has a `parity_required` flag for mods that must be installed on both client and server. New mods arrive as pull requests checked against a schema. The description here rests on community research into the repository, not on running it.

## What it teaches

The format is sound: hash pinning and a parity flag are exactly what a launcher needs. The lesson is about adoption: a registry without a consumer that players already run gets no submissions. If you want an index, ship it inside something people use. See modpacks and profiles (see `launcher/modpacks.md`) and, for the Quest side, the mods board (see `quest/mods-board.md`).

## What it needs

Nothing at runtime: static JSON.

## Status

Public, by ChatonIsHere, with four mods listed at the time of the research. Whether it is still maintained is not known here.


---

# CookingLib

File: `mods/cookinglib.md`

A modding library: other mods register liquids, effects, stew recipes, infusions, cookables (items as stew ingredients), edibles, roasting rules, pot rules and changes to the game's own recipes, garnishes, stews, foods and liquids.

- Author: Shadow
- Kind: library
- Platform: PC
- Version: 0.3.0
- Status: Public release
- Repository: https://github.com/Nyx12012/CookingLib

## What it does

CookingLib adds nothing by itself. Other mods call it to add cooking content: new liquids and drink effects, stew recipes on the ordinary cooking pot, infusions (an item dropped into a liquid turns the whole container into another liquid, so coal in water gives black dye), any item as a stew ingredient, any item as food, roasting rules, pot rules (ingredient count, garnish count, stewing temperature), and edits to the game's own recipes, garnishes, stews, foods and liquids. The one thing it does on its own is keep stews in pots across a restart, which the game does not.

Most of it is server only, so unmodded players can still join. Shared liquids, shared effects and shared recipe pages need the mod on every player.

## How it works

One DLL runs on both sides. Mods register in three hooks: `CookingLib.Main.PreSetup` (effects), `Main.Setup` (everything else) and `Main.PostSetup` (read `Liquids.All` after this).

- Server-only liquids go by value and get an internal entry `cookinglib <id>` numbered above 65535, so a pot saves its base. Shared liquids are real `LiquidDefinition`s numbered 1 to 65535.
- Effects other than code effects are copies of game effects made with `Object.Instantiate`. Server-only effect numbers are multiples of 65536, which mask to 0 on the 16-bit wire, and a filter on `LiquidData.SerializeEffectsArray` strips them from what clients receive. Effect numbers are booked in `UserData\CookingLib-effects.txt` forever.
- Recipes go into the `StewRecipe` registry, with a page guard prefix on `StewRecipePageProvider.GetRandom`. Recipe numbers are an FNV hash of the id in 65536 to `int.MaxValue`.
- Cookables use a postfix on `CookingPot.InitializeAsServer` that listens to the pot volume's `IngredientAdded` event, a prefix and postfix on `StewManager` load, and an update tick that calls the game's own `StartStewing` and `CheckForRecipe`.
- Every change is a claim: if two mods set the same game value differently, the second is refused whole.

The full API (liquids, effects, recipes, events such as `StewEvents.Made` and `Drinks.Drank`, the `cookinglib` console commands) is on the cooking library (see `systems/cooking-library.md`).

## What it teaches

Copy asset names from a live dump, never from memory: the game spells one effect `Luminosiy indirect effect`. A bottle shows a liquid's tint, but a pot shows the look's depth colour, so pick a neutral look for dyes. A mod cannot add a saved component, so state rides in existing saved structures (a Tag marker effect in a liquid). `ISavable<T>` has no namespace, so a lookup by `Alta.Saving.ISavable` finds nothing. Background on cooking internals (see `systems/cooking.md`) and liquids and effects (see `systems/liquids-and-effects.md`).

> **Trap: Removing the library breaks a pot**
>
> **Cause.** A pot holding a cookable saves state only CookingLib understands.
>
> **Rule.** Empty those pots before removing the DLL.
>
> **Check.** Read the next save of that chunk in the server log.

## What it needs

[MelonLoader](https://github.com/LavaGang/MelonLoader), on the server; on players only for shared content. The `LiquidSpec.Thirst` field, contributed by TheRavenSeb, is read by Hydrate or Diedrate. [DyeingAPI](https://github.com/CG-Nik/DyeingAPI) version 7 is reported to match CookingLib liquids by colour (research only: from its change history). Building the client half of one source tree for Quest is covered in the step by step port (see `porting/step-by-step.md`).

## Status

Public release, version 0.3.0 with source. Version 0.2.1 was verified live on a test server, and 0.3.0 is verified on a local test server. Not tested: two players at once, and Quest players.


---

# CookingLIb_Quest

File: `mods/cookinglib-quest-raven.md`

A fork of CookingLib 0.2.1 for the Quest build, published as source.

- Author: TheRavenSeb
- Kind: quest port
- Platform: Quest
- Version: based on CookingLib 0.2.1
- Status: Public source
- Repository: https://github.com/TheRavenSeb/CookingLIb_Quest

## What it does

CookingLIb_Quest is TheRavenSeb's public attempt to bring [CookingLib](https://github.com/Nyx12012/CookingLib) 0.2.1 to the Quest build, so that cooking content written against the library could run on a headset. It is a fork of the whole PC source with the game namespaces renamed and a folder of generated proxy assemblies added. This page rests on reading its source at one commit (`d9160fc`).

## How it works

The fork keeps the source of the PC library, renames the `Alta.*` usings and references [Il2CppInterop](https://github.com/BepInEx/Il2CppInterop) proxy DLLs. Renaming usings is where a port starts, not where it ends: the IL2CPP rules every port meets are on IL2CPP rules (see `quest/il2cpp-rules.md`) and the Mono to IL2CPP translation table (see `porting/translation-table.md`).

## What it teaches

A port of a library does not need its server half: a Quest player never runs a server. One source tree that builds the client half for Quest with `#if QUEST` is easier to keep in step than a second copy of every file. That approach is described in the step by step port (see `porting/step-by-step.md`), the translations are in the Mono to IL2CPP translation table (see `porting/translation-table.md`), and licence and repository questions for any port of someone else's mod are on Publishing a port (see `porting/publishing-a-port.md`).

## What it needs

[LemonLoader](https://github.com/LemonLoader/MelonLoader) on the headset and the proxy assemblies for the game build.

## Status

Public source, no release. Research only: read at one commit, not built or run here. Later commits to the repository were not reviewed.


---

# Cpp2IL

File: `mods/cpp2il.md`

Rebuilds managed-looking assemblies from an IL2CPP build. The loader uses it to make the wrapper assemblies.

- Author: SamboyCoding
- Kind: external
- Platform: Quest
- Status: Public release
- Repository: https://github.com/SamboyCoding/Cpp2IL

## What it does

Cpp2IL, by SamboyCoding, reads an IL2CPP game (the native `libil2cpp.so` plus `global-metadata.dat`) and writes .NET assemblies that carry every type and member signature the metadata describes. It can also try to recover method bodies, but for modding the useful output is the signature-only "dummy" assemblies. The Quest build of this game is IL2CPP on arm64, so there is no managed game code on the headset and Cpp2IL is the first step in getting something a mod can compile against.

## How it works

[LemonLoader](https://github.com/LemonLoader/MelonLoader) runs the same pipeline as desktop [MelonLoader](https://github.com/LavaGang/MelonLoader)'s IL2CPP support: Cpp2IL with the `dummydll` processor, then the `attributeinjector` processor, then [Il2CppInterop](https://github.com/BepInEx/Il2CppInterop) turns those dummies into the wrapper assemblies (`Il2CppAssemblies`) that mods reference and that bridge calls into native code at runtime.

On this game the headset cannot run that pipeline itself. Generation reaches the interop step and is killed by the Horizon per-process memory cap at about 6.5 GB, around three minutes in. The way round it is to run the loader's own generator assemblies, Cpp2IL included, on the PC with the Unity 2020.3.23 dependencies. They produce the same 180 files, and a `Config.cfg` holding the SHA-512 of `libil2cpp.so` makes the headset see them as current and skip generation. The setup is on Setting up for Quest modding (see `quest/setup.md`).

## What it teaches

Cpp2IL output is a reconstruction from metadata. A member that exists there may still have been stripped of its native body, so a port checks members against a real dump of the Quest build as well: see quest-dumpcheck and Testing Quest mods (see `quest/testing-quest-mods.md`). Regenerate the proxies whenever the game binary changes; the hash in `Config.cfg` is what ties them to one build.

## What it needs

The game's `libil2cpp.so` and `global-metadata.dat`, pulled from your own install. On Windows the generator run needs the `windir` environment variable cleared.

## Status

A public outside tool, used here through the loader's generator. The pre-generated proxies it feeds are what every Quest mod in this handbook builds against.


---

# Crucible

File: `mods/crucible.md`

JSON packs that add custom materials, ingots and smelting recipes.

- Author: WatermelonFrogy
- Kind: library
- Platform: PC
- Version: 0.1
- Status: Public source
- Repository: https://github.com/WatermelonFrogy/Crucible

## What it does

A library by WatermelonFrogy for adding metals without writing code per metal: a JSON pack describes a material, its ingot and the smelting recipes that make it, and the library registers them on the server and on modded clients. Its README describes it as early development. Described here from reading its source.

## How it works

Crucible sits on two other libraries. Materials go through [MateriaLib](https://github.com/Circl-NoE/ATTMateriaLib) (1.3.0 or newer) and recipes through [CustomRecipesAPI](https://github.com/CG-Nik/CustomRecipesAPI); it registers prefabs into the game's prefab map and checks recipes against the smelter's rules.

Numbers are derived, not handed out. The material, ingot Item and ingot prefab numbers come from an FNV hash of the pack key, mapped into 10000 to 65534; recipe hashes use a separate wide range from 100000 up to the signed 32-bit limit. When a result is already taken it retries with a salt. Results are pinned in a lock file per pack (`crucible.lock.json`) so they stay put across restarts, and a pack can also set a number explicitly. A locked number that is found taken by something else is reassigned with a warning.

## What it teaches

- Item, prefab and material ids on this game are 16 bits on the wire, so those numbers stay under 65535; smelting recipe hashes must stay below 2^31.
- A smelting recipe's input set must be unique; two recipes with the same inputs fight.
- When a mod's build copies its DLL straight into the game's `Mods` folder, turn that step off for test builds so a test build never lands in a real install.
- A hashed allocator spreads its numbers across the whole range, so no block of numbers is safe from it. Any mod or tool that claims a block of hashes has to read Crucible's lock files first. See the hash registry (see `reference/hash-ranges.md`).

The metal model it builds on is covered in Smelting, moulds and metals (see `systems/smelting-and-metals.md`).

## What it needs

[MelonLoader](https://github.com/LavaGang/MelonLoader), [TavernLib](https://github.com/ModdingTavern/TavernLib), [MateriaLib](https://github.com/Circl-NoE/ATTMateriaLib) 1.3.0 or newer and [CustomRecipesAPI](https://github.com/CG-Nik/CustomRecipesAPI), on the server and every client.

## Status

Public source on GitHub, version 0.1, with no release seen. Research only: read, not run here.


---

# CrystalGatherer

File: `mods/crystalgatherer.md`

Crystals can be gathered with the Ore and Stone Gatherer skills.

- Author: MasterCats
- Kind: server mod
- Platform: PC
- Version: 1.1.0
- Status: Public release
- Repository: none public

## What it does

With the Ore Gatherer and Stone Gatherer skills unlocked, crystals now count as gatherable, so the skills' bonuses apply to them too. It is by MasterCats. This page is from reading its release DLL, version 1.1.0.

## How it works

It edits two native skills instead of adding new ones. The mod fetches the Ore and Stone `Gatherer` skills by hash (43020 and 38322) from the game's skill registry and appends the two crystal item hashes, 45754 and 7824, to the skill's private `validItems` data. Nothing else changes: the game's own gatherer logic now sees crystals as valid targets.

The pattern is the same as enhancedHunterSkills, which does this for the Feather Gatherer skill.

## What it teaches

Native skills are data you can edit at load time. When a feature fits an existing skill, rewriting that skill's item list is far smaller and safer than registering a new skill with [CustomSkillsAPI](https://github.com/CG-Nik/CustomSkillsAPI). See skills and progression (see `systems/skills-and-progression.md`) and progression traps (see `traps/progression-and-registries.md`).

Which side needs it follows from the game, not from the DLL. `validItems` is read in one place, `Gatherer.ValidatePickup`, the skill's check on a held pouch and the item type in it. By our reading of the game's code the server runs that check, and a client shows the skill's effects when the server's skill message arrives, not from its own copy of the list. So the server is the side that must carry the edit. That is from reading code, not from a test: a server-only install with an unmodded client has not been run here, so installing it on both sides is still the safe choice.

## What it needs

[MelonLoader](https://github.com/LavaGang/MelonLoader). No other dependency is known.

## Status

Released as a DLL. No repository is recorded. Research only: not run here.


---

# Crysteel

File: `mods/crysteel.md`

A custom metal (Crysteel) and weapons.

- Author: VMan
- Kind: client+server
- Platform: PC
- Version: 2.4
- Status: Public release
- Repository: none public

## What it does

Crysteel by VMan adds a new metal, Crysteel, with weapons made from it. Underneath it ships CustomIngots.API, a JSON driven system for defining ingots, materials and smelter recipes, so the metal is data rather than code. This description rests on reading the source in the public repository and testing with the author's release DLLs.

## How it works

It runs on the server and on each PC player. Ingots are registered by instantiating an existing ingot Item and writing the new material into the `Ingot` component found on the copy. Smelting is added as mould product recipes in all five smelter tiers (`SmelterUpgrades`).

## What it teaches

Defining metals as data rather than code is a pattern worth copying. Any mod that adds a metal by cloning an existing ingot must clone its `Ingot` too, and must keep its hashes in range; those rules are on smelting, moulds and metals (see `systems/smelting-and-metals.md`), and hash ranges are on the hash registry (see `reference/hash-ranges.md`).

## What it needs

[MelonLoader](https://github.com/LavaGang/MelonLoader) on the server and every player. CustomIngots.API ships with it.

## Status

Public release, version 2.4, with public source.


---

# CustomModelImporter

File: `mods/custommodelimporter.md`

Parses OBJ and FBX plus PNG at runtime for client-local props and full body replacement.

- Author: Zach
- Kind: client mod
- Platform: PC
- Version: 1.5.2
- Repository: none public

## What it does

A client mod by Zach that loads 3D models from files while the game runs. You can spawn a model as a prop in front of you or wear one as a full body replacement, with `cmi` console commands to drive it. No Unity editor is involved. Described here from reading the source of version 1.5.2; research only, not run here.

## How it works

It carries its own parsers: an FBX reader of about a thousand lines and an OBJ reader. Textures load from PNG. A `MaterialFactory` builds materials that work across shaders by filling whichever of `_MainTex`, `_BaseMap`, `_Color` and `_BaseColor` the chosen shader has, at render queue 2000, with a list of unlit shaders to fall back on. Props get non-convex mesh colliders up to about 20,000 triangles. Body replacement hides the player's native renderers and draws the imported model in their place.

Nothing is networked. The model exists only on the client that loaded it.

## What it teaches

It proves the runtime mesh route: static meshes do not need the Unity editor at all, so a mod can read a model file and build `Mesh`, `Texture2D` and `Material` objects on the spot. The limit is equally clear: other players, and every unmodded client, see nothing, because the game has no channel for sending art. A networked item needs a registered prefab on every side. Background: What a server can and cannot add (see `systems/custom-content-limits.md`), From a Blender model to an item (see `systems/models-from-blender.md`) and the custom models study (see `history/studies/custom-models-and-textures.md`).

Note that a non-convex mesh collider only works under a kinematic body; a moving item needs primitive or convex colliders.

## What it needs

[MelonLoader](https://github.com/LavaGang/MelonLoader) on the PC client.

## Status

Version 1.5.2 was read. Whether its package was ever public is not known, so this page does not describe it as available. Research only.


---

# CustomRecipesAPI

File: `mods/customrecipesapi.md`

API for custom moulds, smelting recipes, chisel shapes and press/ore dock filters, with setup events for dependant mods.

- Author: CG-Nik
- Kind: library
- Platform: PC
- Version: v10
- Status: Public release
- Repository: https://github.com/CG-Nik/CustomRecipesAPI

## What it does

CustomRecipesAPI by CG-Nik is a library other mods build on to add metalworking content: new moulds, smelting recipes, chisel shapes, and changes to which items the mould press and the smelter's ore docks accept. It raises setup events so a dependant mod registers at the right moment. [MetalHandleMoulds](https://github.com/CG-Nik/MetalHandleMoulds) and [Easycook](https://github.com/calebv2/Cooking-made-easy) are built on it. This page rests on reading the source of its `v10` release (MIT licensed).

## How it works

It runs on the server and on every PC player, mostly from `OnLateInitializeMelon`.

- Registry injection: it clones shipped definitions (`MouldDefinition` and others) and adds them to `HashedGeneralValue<T>.items` by reflection on private fields.
- Smelting: new `SmeltingRecipe` entries are appended to the `SmelterUpgrades` tiers, built with `new ItemCount()` and `new PrefabSpawnPosition()`.
- Dock filters: `itemsToAddToSmelter` and the press filters widen the live `PickupDock.Settings.IncludedItems` lists with `AddUnique`; it also bolts components onto `Item.components`.
- Spawn offsets: a Harmony prefix on `SpawnHelper.Spawn` walks the call stack for the smelter's `Smelter.<TrySmelt>d__` iterator, so it can move a smelted item to a per recipe offset.

## What it teaches

Dock accept filters are live, mutable lists: change them and every dock using those settings follows. Identifying a caller by stack frame works but is fragile, since a compiler or game update renames the iterator class. `SetUpSmeltingRecipe` and `AddSmeltingRecipeToSmelterUpgrades` add a recipe to the simple-server default set (`SmelterUpgrades` `5674`) unless told otherwise, and take an optional `SmelterUpgrades` argument for another set. A normal server's smelters unlock `defaultUpgrades` (`35404`), so a recipe added only to the default set may never reach them; pass `35404` as well (research only, not checked live with this library). The author notes that `SetUpRecipes` runs before [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) custom items exist. Background on registry injection (see `systems/registry-injection.md`) and smelting, moulds and metals (see `systems/smelting-and-metals.md`).

Moulds and chisel recipes are drawn by the client, so players need the mod; smelting over existing items is server only.

Details from reading the source (research only):

- `v10` finds the filters by `PickupDockSettings` name with `Resources.FindObjectsOfTypeAll`: `Mould Press Input Dock Standard`, `Mould Press Input Dock Hebios` and `Ore Dock`. An earlier version, read in a survey, reached the press input dock through the composite prefab instead: Standard Mould Press is prefab 13362 and the Hebios press 2594, `NetworkEntityParent.embeddedEntities` is a private `List<NetworkEntity>` of the sub-entities, and the input dock is embedded entity 36080 in both.
- It calls `MouldDefinition.CheckItems()` before it touches `items`, the same rule as touching `.All` before reading the dictionary.
- The caller check takes `new StackTrace().GetFrames()[2]`, reads that method's `DeclaringType` (the compiler-generated `<TrySmelt>d__NN` state machine) and tests that type's own `DeclaringType.Name == "Smelter"`. It singles out one caller of a hot shared method, async callers included. A fixed frame depth breaks if anything is inlined, and a check by type name must handle names of any length.
- Mould products are vanilla items, so an unmodded player could receive them. Whether an unmodded client refuses an item that its own copy of the press filter does not know is an open question.

## What it needs

[MelonLoader](https://github.com/LavaGang/MelonLoader) on the server and on every PC player. Quest players use [CustomRecipesAPI Quest](https://github.com/TownshipHarbor/CustomRecipesAPI), a port that copies game objects instead of constructing them; the CustomRecipesAPI case study (see `porting/case-studies/customrecipesapi.md`) covers what changed.

## Status

Public release, `v10` (assembly version 1.0.0), with public source under the MIT licence.


---

# CustomRecipesAPI Quest

File: `mods/customrecipesapi-quest.md`

The headset side of the recipe API by CG-Nik: custom moulds resolve by hash, mould presses accept newly mouldable items by hand, and custom chisel shapes and their book pages exist.

- Author: Shadow
- Kind: quest port
- Platform: Quest
- Version: 1.0.0
- Status: Public source
- Repository: https://github.com/TownshipHarbor/CustomRecipesAPI

## What it does

This is the Quest build of [CustomRecipesAPI](https://github.com/CG-Nik/CustomRecipesAPI). A Quest player never runs a server, so the port leaves out the library's one server-only patch and keeps the rest of the API. With it installed, a mould that a recipe mod added on the server shows up as a real mould on the headset, a mould press accepts the new items when the player docks them by hand, and custom chisel shapes and their pages in the chiseling book exist. On its own it changes nothing a player can see. It is there for dependants such as [MetalHandleMoulds Quest](https://github.com/TownshipHarbor/MetalHandleMoulds).

## How it works

The server keeps the original PC DLL. A `Mould` syncs to clients as a hash and the client resolves it, so the headset needs the `MouldDefinition` registry. `PickupDock.CheckAllowed` runs on the client when a player docks by hand, so the press filters (`PickupDockSettings.IncludedItems`) must hold the new entries there too. Smelting and the PC library's Harmony prefix on `SpawnHelper.Spawn` (which offsets smelted items) are server only, so the Quest build has no Harmony patch at all.

The public surface is the PC v10 surface member for member: 73 public members, the same assembly name, the same events (`PreSetUpRecipes`, `SetUpRecipes`, `PostSetUpRecipes`, `PostPatches`), even an empty `SpawnPatch` class kept for parity. Dependants compile against it unchanged.

Most game touches live in one platform file, `src/Plat.cs`. The PC library builds objects with `new ItemCount()` and `new PrefabSpawnPosition()`, which ends the game on IL2CPP. The port copies the game's own instead: `ItemCount` is a clone of smelting recipe 31642's first input, `PrefabSpawnPosition` a clone of chisel definition 46222's first prefab, a new `SmeltingRecipe` or `ChiselDefinition` is an `Instantiate` of those donors, and `MouldItemComponent` comes from the non-generic `ScriptableObject.CreateInstance` with an `Il2CppType`. Registry writes go into `HashedGeneralValue<T>.items`, and array fields get Il2Cpp arrays.

Setup runs at `OnLateInitializeMelon`, or at frame 300 if the loader never calls late init. Each event subscriber runs on its own: a failing dependant is logged by type and assembly and the rest continue. A ready line counts moulds, recipes, chisel shapes, pages and filter entries.

## What it teaches

- Port only what the client runs. Read which code paths are server only before translating anything.
- Never `new` a game type on Quest; clone an instance the game made. See the translation table (see `porting/translation-table.md`) and IL2CPP rules (see `quest/il2cpp-rules.md`).
- A library port must keep its API identical, and ApiDiff proves it on every build. See publishing a port (see `porting/publishing-a-port.md`).
- To test a press filter without docking by hand, call the client's own `CheckAllowed` and `DockInto`. See testing Quest mods (see `quest/testing-quest-mods.md`).

The full story is in the case study (see `porting/case-studies/customrecipesapi.md`).

## What it needs

[LemonLoader](https://github.com/LemonLoader/MelonLoader) on the headset. The server runs the PC [CustomRecipesAPI](https://github.com/CG-Nik/CustomRecipesAPI) v10 by CG-Nik.

## Status

Public source, no release. Its PC twin is verified on a local test server against the original PC server, with the same client state as the PC library. Not run on a headset.


---

# CustomSkillsAPI

File: `mods/customskillsapi.md`

Events and helpers to add custom profession skills and skill tree slots.

- Author: CG-Nik
- Kind: library
- Platform: PC
- Version: v5
- Status: Public release
- Repository: https://github.com/CG-Nik/CustomSkillsAPI

## What it does

A library by CG-Nik that lets other mods put real skills into the game's native profession trees. A skill mod registers a profession skill and a slot in a tree, and players see and buy it at the shrine like any stock skill. [StingerReadded](https://github.com/CG-Nik/StingerReadded) is built on it, and ExampleCustomSkills shows how to use it. This description rests on reading its tagged source.

## How it works

It runs on the server and on every client. Mods subscribe to ordering events: `PreSetUpProgressionSlots`, `SetUpProgressionSlots`, `PostSetUpProgressionSlots`, `PostAddProgressionSlots` and `PostAddInherits`.

`AddProfessionSkill(skill, Sprite[])` sets the skill's private `practiceGlyphSprites` and adds it to `HashedGeneralValue<ProfessionSkill>.items`. `AddProgressionSlot(skill, name, cost, deps, hash, position, path, icon)` builds a slot with `new ProgressionSlot(skill)`, then sets its private fields (`name`, `cost`, `dependencies` as a list of parent slot hashes, `hash`, `position`, `slotIcon`) by reflection and calls `Validate(tree)`. At `OnLateInitializeMelon` it runs the events, puts each slot into the tree's private `slotMap` and `Slots`, then calls `AddInherit(tree)` on each slot.

## What it teaches

- A slot is validated before it is in the tree, so its indent level is not parent plus one. A mod that depends on indent should read it, not assume it.
- Set hashes explicitly. A profession skill hash must fit 1 to 65535, and unlocked slots persist per player by slot hash, so a hash is forever. See the hash registry (see `reference/hash-ranges.md`).
- Objects imported from a bundle are new instances, so shared fields such as `inputStructure` or `targetImpactChannel` must be pointed back at the live game objects.
- `ProgressionPath` has an unused `DevDebug` value.

More in skills and progression (see `systems/skills-and-progression.md`) and registry injection (see `systems/registry-injection.md`).

## What it needs

[MelonLoader](https://github.com/LavaGang/MelonLoader) on PC, on the server and every client. Quest players use [CustomSkillsAPI Quest](https://github.com/TownshipHarbor/CustomSkillsAPI).

## Status

Public release with source, under the MIT licence. The source read here is the v5 tag (its `MelonInfo` version is 1.0.0).


---

# CustomSkillsAPI Quest

File: `mods/customskillsapi-quest.md`

Lets custom skill mods add profession skills and skill tree slots on a headset with the exact PC API.

- Author: Shadow
- Kind: quest port
- Platform: Quest
- Version: 1.0.0
- Status: Public source
- Repository: https://github.com/TownshipHarbor/CustomSkillsAPI

## What it does

The Quest build of [CustomSkillsAPI](https://github.com/CG-Nik/CustomSkillsAPI) by CG-Nik. A skill mod ported to Quest can add profession skills and tree slots on the headset through the same calls it makes on PC, so a Quest player sees the same tree as PC players on a server that runs the skill mod. [StingerReadded Quest](https://github.com/TownshipHarbor/StingerReadded) is the first dependant.

## How it works

It keeps the PC library's 24 public members, the same parameter types (a managed `List<uint>` for dependencies, `Sprite[]` for glyphs), the same assembly name and version, and the same order of operations. ApiDiff checks all of that against the PC DLL on every build.

The PC library calls `new ProgressionSlot(skill)` and writes private fields by reflection. Neither works on IL2CPP. The port clones the tree's first slot with `MemberwiseClone` and resets it to constructor state: path, skill, name, `cost = 1`, `hash = 0`, `indentLevel = -1`, zero position, no icon, and fresh Il2Cpp lists for `dependencies` and `inheritSlots`. The fresh lists matter: `AddInherit` writes into the parent's `inheritSlots`, so a list shared with the donor would corrupt it. Managed lists and arrays are copied into `Il2CppSystem.Collections.Generic.List<uint>` and an `Il2CppReferenceArray<Sprite>`. Skills go into `HashedGeneralValue<ProfessionSkill>.items`, and `slotMap` is a plain property on Quest.

Skill trees load on first ask, so if skills or trees are not ready at late start the setup retries every 60 frames, up to 3600 frames. Each event handler runs on its own, so one broken dependant does not stop the rest. The log ends with one line per slot and a ready count.

## What it teaches

- When a PC mod ships as several DLLs, port each one as its own Quest DLL with the same name and API. A library folded into one dependant's port leaves other mods nothing to build on. See the case study (see `porting/case-studies/customskillsapi-and-handonside.md`).
- After cloning a game object, give it fresh lists for every list the game will mutate. See the translation table (see `porting/translation-table.md`).
- The strongest parity proof is running the original author's PC dependant on the port's PC twin. For this port that dependant is CG-Nik's own [StingerReadded](https://github.com/CG-Nik/StingerReadded).

## What it needs

[LemonLoader](https://github.com/LemonLoader/MelonLoader) on the headset. The server runs the PC [CustomSkillsAPI](https://github.com/CG-Nik/CustomSkillsAPI) v5.

## Status

Public source, no release. Its PC twin is verified on a local test server together with the original PC skill mod. Not run on a headset.


---

# CustomTips

File: `mods/customtips.md`

Rewrites loading-screen tips through MelonPreferences.cfg.

- Author: CG-Nik
- Kind: client mod
- Platform: PC
- Status: Public release
- Repository: none public

## What it does

CustomTips replaces the tips shown on the loading screen with text you choose, for example a community's own rules or event dates.

## How it works

It is a PC client mod for [MelonLoader](https://github.com/LavaGang/MelonLoader). The tips come from [MelonLoader](https://github.com/LavaGang/MelonLoader)'s preferences file, `MelonPreferences.cfg`, so changing them is a text edit, with no rebuild. We know it from a survey of CG-Nik's published repositories only; the code was not read in detail, so this page does not name the game members it touches.

## What it teaches

It is the cheapest branding surface in the game: one config file, client side, and it can be set up the same day. Because it is client side, each player must install it and edit their own file, so it fits a modpack better than a server announcement. To put text in front of players from the server instead, see messaging players (see `server/messaging-players.md`). For config on the client, see MelonLoader on this game (see `client/melonloader-on-att.md`).

## What it needs

[MelonLoader](https://github.com/LavaGang/MelonLoader) on the PC client. Nothing on the server.

## Status

Public release by CG-Nik under MIT. Research only: not run here.


---

# DiscordNotifier

File: `mods/discordnotifier.md`

Posts joins, leaves, deaths, reports and bans to a Discord webhook from the server process, with no bot.

- Author: Shadow
- Kind: server mod
- Platform: server only
- Version: 1.0.0
- Status: Public release
- Repository: https://github.com/Nyx12012/Discord-Notifier

## What it does

For owners who want a log channel and nothing more. Drop the mod on the server, give it a Discord webhook, and joins, leaves, deaths, Social Tablet reports and bans appear in that channel. There is no bot process to run, no Discord application to create and no console token involved.

## How it works

Everything runs inside the dedicated server. A `GameBridge` class binds every game type it needs by name through reflection and never throws, so a game update degrades the mod instead of crashing it. Event handlers are attached with delegates built for the exact signature of each game event, because relaxed delegate binding fails silently under the server's Mono. A `Presence` class removes duplicate join and leave lines by player state rather than by a time window.

Posting happens on a worker thread with `HttpWebRequest` and `ServicePointManager.SecurityProtocol` set to TLS 1.2 (`(SecurityProtocolType)3072`, since the net35 enum has no name for it).

## What it teaches

- In-process TLS 1.2 works on the server's Mono 5.11 with UnityTLS. The old belief that the game's Mono could not do modern TLS was wrong until someone measured it. Valid chains pass, expired and wrong-name certificates are refused, revocation is not checked. `SslStream.CipherAlgorithm` reads `None`, so do not log it as proof of anything.
- Dedupe presence by state, not by time.
- The build script fails if the DLL references a game assembly directly, which keeps the mod working across game builds.

The full pattern is on webhooks from inside the server (see `integration/webhooks-from-the-server.md`).

## What it needs

A stock [TavernLib](https://github.com/ModdingTavern/TavernLib) server and a Discord webhook URL, kept private by the owner.

## Status

Released. It was verified live on a server before release.


---

# dncil

File: `mods/dncil.md`

A Python library that disassembles .NET method bodies. The port scanner reads instructions with it.

- Author: Mandiant
- Kind: external
- Platform: PC
- Status: Public release
- Repository: https://github.com/mandiant/dncil

## What it does

dncil, from Mandiant, decodes the CIL instruction stream of a .NET method body: headers, opcodes, operands and exception clauses. It does not read assembly metadata itself; it pairs with [dnfile](https://github.com/malwarefrank/dnfile), which finds the methods and their bodies. Together they let a Python script answer "which game members does this mod call" without .NET installed and without loading the assembly.

## How it works

The project's scanners use it the same way. [dnfile](https://github.com/malwarefrank/dnfile) opens the DLL and gives each method's RVA; a small reader over the PE image hands those bytes to `dncil`'s `CilMethodBody`, and the script walks the instructions, resolving `call`, `callvirt`, `newobj`, `ldfld` and `ldstr` operands back to metadata tokens.

- QuestPortCheck sizes a Quest port: every game type and member a PC mod uses is compared against the PC game assemblies and, optionally, the Quest proxies, and Harmony targets are taken from attributes and `AccessTools` lookups.
- questlint scans a built Quest DLL for IL2CPP rule breaks, such as constructing a game type with `new` or overriding a game virtual from an injected class.
- The same reading can list the custom network message numbers a mod uses, so two mods never claim the same number.

User strings come out as UTF-16LE and are decoded by the scanner, not by dncil.

## What it teaches

Reading IL is more honest than grepping a decompile or the raw bytes: a string search can miss a literal stored in the UTF-16 user string heap, and a decompile can hide which overload is called. See Reverse engineering the game (see `setup/reverse-engineering.md`) and the step by step porting method (see `porting/step-by-step.md`).

## What it needs

Python 3.9 or newer. Install with `pip install dnfile dncil`.

## Status

A public outside library. Used by this project's port checker and lint tools, which run on every port.


---

# dnfile

File: `mods/dnfile.md`

A Python library that parses .NET assemblies. The port scanner reads mods with it.

- Author: malwarefrank
- Kind: external
- Platform: PC
- Status: Public release
- Repository: https://github.com/malwarefrank/dnfile

## What it does

dnfile, by malwarefrank, parses the .NET metadata of a PE file in pure Python: the metadata tables (`TypeDef`, `MethodDef`, `MemberRef`, `TypeRef` and the rest), the string and user string heaps, and the method RVAs. It builds on `pefile`, which comes with it. Paired with [dncil](https://github.com/mandiant/dncil) for method bodies, it is what this project's Python scanners use to read mods and game assemblies without .NET.

## How it works

QuestPortCheck and questlint read assemblies with dnfile. QuestPortCheck opens them with `dnfile.dnPE(path, clr_lazy_load=True)` and then walks the tables itself.

The one thing that matters in practice is speed. In the port checker on the game's large assemblies, dnfile's resolved row properties, such as `row.MethodList` or `row.Owner`, cost about eight seconds each, and a scan that touches them for every type stalls for minutes. The checker instead reads the raw values on `row.struct` (the `*_Index` and `*_CodedIndex` fields), decodes coded indexes with a small function of its own and works out each type's method span from the next row. With that, a full scan of a mod against the game assemblies no longer stalls.

For a one-off question rather than a full scan, a walk over `TypeDef` rows and their `MethodList` gives method names per type without decompiling, which `ilspycmd -l` does not (it lists types only). `MethodList` is a plain list in the version we used, so `len()` works on it. Reading it after a plain `dnfile.dnPE(path)` load is fast enough for a few named types of `Root.Township.dll`, and for every type of a mod-sized DLL. A resolved walk of every type of a large game assembly was not timed outside the port checker, so if yours stalls, switch to the raw indexes.

## What it teaches

Lazy loading plus raw index reads is the pattern to copy for any metadata scan of a big Unity assembly. See Reverse engineering the game (see `setup/reverse-engineering.md`) for where scans like this fit next to a decompile, and the porting toolkit (see `porting/toolkit.md`) for the scripts that use it.

## What it needs

Python 3.9 or newer. Install with `pip install dnfile dncil`.

## Status

A public outside library. Used by the port checker and the IL2CPP lint.


---

# dnSpy

File: `mods/dnspy.md`

A .NET decompiler and debugger for reading the game assemblies on PC.

- Author: dnSpyEx
- Kind: external
- Platform: PC
- Status: Public release
- Repository: https://github.com/dnSpyEx/dnSpy

## What it does

dnSpy is a .NET decompiler, assembly editor and debugger with a graphical interface. The original project is archived; the maintained continuation is dnSpyEx. On this game it opens the PC and server assemblies in `<GAME_DIR>\A Township Tale_Data\Managed` (`Root.Township.dll` holds most of the game) and shows the decompiled C#, with search, cross references ("analyze") and a hex view of the metadata.

## How it works

The PC build is Mono, so every game method has a managed body that dnSpy can decompile. Point it at the `Managed` folder so it resolves references between the game assemblies and Unity's. Its debugger can attach to Unity Mono games, though this handbook does not document a debugging setup for this game.

It is no use on the Quest build: there the game is IL2CPP and has no managed bodies. Opening the generated proxy assemblies shows wrappers over native calls, not the game logic. For Quest work read the PC assemblies for behaviour and an IL2CPP dump for what exists; see The Quest build (see `quest/the-quest-build.md`).

## What it teaches

This project did its reading with the command line build of [ILSpy](https://github.com/icsharpcode/ILSpy), `ilspycmd`, rather than dnSpy, because one decompile of a whole assembly to a text file can be searched with `grep` and kept as a cache, and the same command runs in scripts. A graphical decompiler is fine for browsing, but the traps are the same with either: a type name given without its full namespace reads as "type does not exist", and string literals live in the UTF-16 user string heap, so a byte search misses them. Both are on Reverse engineering the game (see `setup/reverse-engineering.md`) and Build, reverse engineering and file scanning traps (see `traps/build-and-reverse-engineering.md`).

Describe behaviour and name members when you write about what you read. Do not publish decompiled game code.

## What it needs

Windows and the game installed. Nothing on the server or the headset.

## Status

A public outside tool. Not part of this project's own toolchain; [ILSpy](https://github.com/icsharpcode/ILSpy) and [ilspycmd](https://github.com/icsharpcode/ILSpy) are.


---

# DyeingAPI

File: `mods/dyeingapi.md`

Dye leather, canvas and rope by dunking them in a liquid; version 7 is reported to match custom liquids by colour, stews included.

- Author: CG-Nik
- Kind: library
- Platform: PC
- Version: v7
- Status: Public release
- Repository: https://github.com/CG-Nik/DyeingAPI

## What it does

DyeingAPI by CG-Nik lets players dye leather, canvas and rope by dunking them in a coloured liquid. The base mod adds the dye bases (colourless leather, canvas and rope) and a small set of recipes; in the version 4 build we decompiled, the base mod's only recipes turn leather, canvas and rope colourless in Water. CG-Nik's companion material pack adds one more, Teleport Potion to Pink. Other mods register more dye recipes through its API. The page rests on reading its public source and a decompiled release.

## How it works

It runs on both sides. The new materials come from [MateriaLib](https://github.com/Circl-NoE/ATTMateriaLib), which every player needs so they can see them. The dyeing itself is server side: a Harmony postfix on `LiquidContainerTrigger.OnTriggerEnter` looks up a registered `DyeRecipe` keyed by the dunked item's prefab, its current material and the liquid's `LiquidDefinition` hash, then swaps the material.

In more detail, from reading the source: the patch goes in on `ServerHandler.Initialized`, so it exists only on a server. The postfix reads the `LiquidContainer`'s private `content` field by reflection, takes the entering collider's `NetworkPrefab` (it must have a `PhysicalMaterialPart` on the same object), and calls `DyeRecipe.GetValidDyeRecipe(prefabHash, materialHash, LiquidContent.Liquid.Hash, liquidData)`. That method receives the `LiquidData` but never reads it, and the first matching recipe wins. On a match it calls `PhysicalMaterialPart.SetMaterial(output)`.

A recipe is a `DyeRecipe : HashedGeneralValue<DyeRecipe>` built with:

```csharp
new DyeRecipe(string name, int hash, List<uint> inputPrefabs, List<uint> inputMaterials,
    bool excludeInputMaterials, List<uint> liquids, uint outputMaterial);
```

`inputPrefabs` are `NetworkPrefab` hashes, `inputMaterials` is a whitelist of current materials (a blacklist when `excludeInputMaterials` is true), `liquids` are `LiquidDefinition` hashes and `outputMaterial` is a `PhysicalMaterial` hash. The constructor registers itself by reflecting the static private `items` dictionary of `HashedGeneralValue<DyeRecipe>`. Register recipes from the events on `Core`: `PreSetUpDyeRecipes`, `SetUpDyeRecipes`, `PostSetUpDyeRecipes`, fired in that order from [MateriaLib](https://github.com/Circl-NoE/ATTMateriaLib)'s `PostSetupMaterial`. The base mod creates its three materials (10201, 10202, 10203) with `LibMaterial` of `MaterialType.leather`, `canvas` and `rope` and grey tints, and its own recipes turn any other material of the dyeable prefabs back to colourless in Water 44872. The dyeable prefab lists are leather 23206, 47760 and 63204, canvas 34570 and rope 43836.

## What it teaches

Keying recipes on a `LiquidDefinition` hash leaves out every liquid that has no definition. Stews and liquids from [CookingLib](https://github.com/Nyx12012/CookingLib) that live only on the server have a null `Liquid`, and in version 4 dunking an item into one threw a null reference. According to the upstream history we checked, version 7 merged a change that matches liquids by colour instead, every custom liquid and stews included; we have not read version 7's source. [CookingLib](https://github.com/Nyx12012/CookingLib)'s `ColorsStews` option on a recipe is meant to pair with that change.

If you match by colour yourself on version 4, one design (research only, never built) is: guard against a null content (`liquidContent == null`) and take hash 0 when `liquidContent.Liquid` is null; give a recipe `liquidColors` (RGB 0 to 1, alpha ignored) with a `hueTolerance` (degrees, 15 is a sensible default), a `saturationTolerance` (0.15) and a `valueTolerance` (0.15); and compare a custom liquid (hash 0) by `LiquidData.TintedLiquidColor` in HSV. Hue wraps around, hue is skipped when either colour is too grey or dark (chroma below 0.1), saturation is skipped when value is below 0.1, and the closest recipe wins by the sum of squared normalised differences. Preset liquids still match by hash. The general point is on liquids and effects (see `systems/liquids-and-effects.md`): a mod reading liquids must handle the by-value ones.

The split between server-only recipes and client-side materials is a clean example of a two-sided mod (see `server/two-sided-mods.md`).

## What it needs

[MateriaLib](https://github.com/Circl-NoE/ATTMateriaLib) and [MelonLoader](https://github.com/LavaGang/MelonLoader), on the server and every player.

## Status

Public release, version 7 the latest we know of, with public source under the MIT licence.


---

# Easycook

File: `mods/easycook.md`

Raw food becomes cooked food in the smelter.

- Author: VMan
- Kind: server mod
- Platform: server only
- Version: 1.2.1
- Status: Public release
- Repository: https://github.com/calebv2/Cooking-made-easy

## What it does

Easycook by VMan (released as Cooking-made-easy) lets players put raw food into a smelter's ore slots and take out the cooked version. Any food the game can cook works, because the recipes are generated from the game's own data. This page rests on our study of its release and of the game code it relies on.

## How it works

It registers one `SmeltingRecipe` per `Cookable` in the game, from the raw prefab to that cookable's `cookedVersion`, into every `SmelterUpgrades` tier, through [CustomRecipesAPI](https://github.com/CG-Nik/CustomRecipesAPI), and adds the raw foods to that library's `itemsToAddToSmelter` list so the ore docks accept them. A postfix on `Smelter.Initialize` adds the cooked foods to the filters of the smelter's other (non-input) docks.

We looked into whether it needs anything on the player's side, and in our reading it does not:

- `Smelter.CheckSmelt` returns at once unless it runs on the server, and `SmelterUnlockManager.Awake` unlocks recipes only on the server.
- The smelter sends clients only `SyncIcons` and `SyncEffects`.
- The ore slots are `AutomaticDockArea`s whose colliders are disabled on clients, and `OnTriggerEnter` returns unless on the server. Ore slots are drop-in only, so a player's game never checks a filter there.
- The `Ore Dock` and `Fuel Dock` settings both have `isHandDockingAllowed` 0 and `isGrabbable` 0, and the automatic docks check the server's copy of the filter.
- Only `Smelter`, `SmelterSaveData`, `SmelterUnlockManager` and `SmelterUpgrades` read `SmeltingRecipe` at all.
- [CustomRecipesAPI](https://github.com/CG-Nik/CustomRecipesAPI)'s `itemsToAddToSmelter` widens `IncludedItems` on the shared `Ore Dock` settings (found by name) in `OnLateInitializeMelon`, so every ore dock that uses those settings follows.

The one-step test that would settle it: an unmodded client drops raw food plus coal into the hopper of a server running the mod.

That makes it server only by code, research only: it has not been confirmed with an unmodded player. Hand docks are different: they do need the client's filter to accept the item.

## What it teaches

To decide whether a mod needs a client half, read where the game makes the decision: here every part of smelting is on the server. Its recipe hashes start with `0xEC`, above 2^31, and a recipe hash that large can lose a smelt saved halfway; keep generated hashes below 2^31. Both points are on smelting, moulds and metals (see `systems/smelting-and-metals.md`).

## What it needs

[CustomRecipesAPI](https://github.com/CG-Nik/CustomRecipesAPI) and [MelonLoader](https://github.com/LavaGang/MelonLoader). Its release says to install the same DLL and [CustomRecipesAPI](https://github.com/CG-Nik/CustomRecipesAPI) on both sides; by our reading of the game code above, only the server needs them, which has not been tested with an unmodded player.

## Status

Public release, version 1.2.1.


---

# enhancedHunterSkills

File: `mods/enhancedhunterskills.md`

Adds seven items to the Feather Gatherer skill.

- Author: TheRavenSeb
- Kind: server mod
- Platform: PC
- Version: 1.0.1
- Status: Public release
- Repository: none public

## What it does

Extends the Feather Gatherer skill so that seven more items count as gatherable and get the skill's bonus. It is by TheRavenSeb. This page is from reading its release DLL, version 1.0.1.

## How it works

It does not add a skill. It looks up the native Feather `Gatherer` skill by its hash, 40172, in the game's skill registry, and rewrites the skill's private `Gatherer.validItems` list to include seven more item hashes. From then on the game's own gatherer code treats those items as valid.

The DLL does not say which side must run it, but the game does. `Gatherer.validItems` is read in one place, `Gatherer.ValidatePickup`, the skill's check on a held pouch and the item type in it. By our reading of the game's code the server runs that check, and a client shows the skill's effects when the server's skill message arrives, not from its own copy of the list. So the server is the side that must carry the edit. That is from reading code, not from a test: a server-only install with an unmodded client has not been run here. Mods that add new skills through [CustomSkillsAPI](https://github.com/CG-Nik/CustomSkillsAPI) do need both sides, so installing this one on both is still the safe choice.

## What it teaches

This is the lightest way to change progression: edit a native skill's data instead of adding new skills. It needs no asset bundle, no new hashes and no new tree slots. CrystalGatherer by MasterCats applies the same pattern to the Ore and Stone Gatherer skills. When you do need a new skill, [CustomSkillsAPI](https://github.com/CG-Nik/CustomSkillsAPI) is the library for that. See skills and progression (see `systems/skills-and-progression.md`) and registry injection (see `systems/registry-injection.md`).

## What it needs

[MelonLoader](https://github.com/LavaGang/MelonLoader). No other dependency is known.

## Status

Public release on the author's GitHub. Not run here.


---

# Enough Iron!

File: `mods/enough-iron.md`

Companion to MetalHandleMoulds, recommended so that handles cast in other metals are not drawn as iron; its author ships a Quest build as well.

- Author: Circl-NoE
- Kind: client+server
- Platform: PC+Quest
- Version: 1.0.1 (PC), 1.0.2-Q (Quest)
- Status: Public release
- Repository: https://github.com/Circl-NoE/EnoughIron

## What it does

Enough Iron!, by Circl-NoE, is the mod the author of [MetalHandleMoulds](https://github.com/CG-Nik/MetalHandleMoulds) recommends beside it. Without it, a handle cast in another metal is still drawn as iron. It is released under the MIT licence.

This page rests on its release notes and on how it is used next to [MetalHandleMoulds](https://github.com/CG-Nik/MetalHandleMoulds). Its source was not read for this handbook, so the mechanism is described only as far as those notes go.

## How it works

Its readme says it belongs on the client and on the server. What a mixed setup does, where only one side has it, was not tested.

The author publishes Quest builds beside the PC one. The Quest line started at 1.0.0-Q. Its 1.0.1-Q release put `MeltingModelPart` in the behaviour slot that `BasicMeltingModel` held, and filled in impactor and durability data to clear a console error. That melting model swap broke the Quest build, and 1.0.2-Q removes it again. The PC half is 1.0.1 beside both, so a PC server on 1.0.1 and a Quest player on 1.0.2-Q is the normal pairing. `BasicMeltingModel` and `MeltingModelPart` both derive from `MeltingModel` and add no network members, which fits the author's statement that the two builds are compatible; that rests on reading signatures, not on a run.

## What it teaches

- A fix that is right on PC can be wrong on Quest. The melting model change was taken back out of the Quest build one release later, while the PC build never needed it.
- A Quest build may carry its own version line. Version the two halves separately and say which pairs are meant to meet.

See smelting, moulds and metals (see `systems/smelting-and-metals.md`) for the game side, and the MetalHandleMoulds port (see `porting/case-studies/metalhandlemoulds.md`) for the mod it accompanies.

## What it needs

[MelonLoader](https://github.com/LavaGang/MelonLoader) on PC. On Quest, the community Quest client and [MetalHandleMoulds Quest](https://github.com/TownshipHarbor/MetalHandleMoulds) with [CustomRecipesAPI Quest](https://github.com/TownshipHarbor/CustomRecipesAPI), since it is only useful beside them.

## Status

Public release, PC and Quest. The Quest build is offered on the Quest mod board as an optional download. We have not run it on a headset ourselves.


---

# ExampleCustomRecipes

File: `mods/examplecustomrecipes.md`

Tutorial plus AssetBundle for CustomRecipesAPI.

- Author: CG-Nik
- Kind: client+server
- Platform: PC
- Status: Public release
- Repository: none public

## What it does

ExampleCustomRecipes is the worked example for [CustomRecipesAPI](https://github.com/CG-Nik/CustomRecipesAPI). It is a commented tutorial mod with an AssetBundle, showing how to use the API. It is meant to be read and copied, not played.

## How it works

It is a two-sided PC mod for [MelonLoader](https://github.com/LavaGang/MelonLoader) that calls [CustomRecipesAPI](https://github.com/CG-Nik/CustomRecipesAPI). We know it from a survey of CG-Nik's published repositories; we did not read this example's source. The API it demonstrates does four things: injects `MouldDefinition` entries into the game's registry, reaches the sub-entities of a composite prefab such as the mould press through `NetworkEntityParent.embeddedEntities`, widens dock accept lists with `PickupDock.Settings.IncludedItems`, and adds an `ItemComponent` to a live vanilla `Item`. The same author follows this pattern elsewhere: an API mod plus an example mod, as [CustomSkillsAPI](https://github.com/CG-Nik/CustomSkillsAPI) has ExampleCustomSkills.

## What it teaches

Read it before writing a recipe mod on the API. One rule from the API applies: call `MouldDefinition.CheckItems()` before touching its `items`. See crafting and recipes (see `systems/crafting-and-recipes.md`), smelting and moulds (see `systems/smelting-and-metals.md`) and registry injection (see `systems/registry-injection.md`). For a real content mod on the same API, see [MetalHandleMoulds](https://github.com/CG-Nik/MetalHandleMoulds), and for the Quest port of the API, the CustomRecipesAPI case study (see `porting/case-studies/customrecipesapi.md`).

## What it needs

[CustomRecipesAPI](https://github.com/CG-Nik/CustomRecipesAPI) and [MelonLoader](https://github.com/LavaGang/MelonLoader), on client and server.

## Status

Public release by CG-Nik under MIT. Not run by us.


---

# ExampleCustomSkills

File: `mods/examplecustomskills.md`

Commented tutorial mod and AssetBundle for adding custom skills.

- Author: CG-Nik
- Kind: external
- Platform: PC
- Version: master snapshot
- Status: Public release
- Repository: none public

## What it does

A teaching mod by CG-Nik that shows how to add your own skills to the game with [CustomSkillsAPI](https://github.com/CG-Nik/CustomSkillsAPI). It adds working example skills and explains each step in comments, so a modder can copy its shape. Its README points to [StingerReadded](https://github.com/CG-Nik/StingerReadded) as the second reference, for how to ship asset bundles in a real release. This page is from reading its source.

## How it works

The skills are authored in a Unity project and shipped as an AssetBundle (`AssetBundles/!examplecustomskills`, 285 KB, built with Unity 2020.3.23f1). The mod loads it with `AssetBundle.LoadFromFile` and `LoadAsset<ProfessionSkill>`, then hands the skill to the API.

The API registers the skill in `HashedGeneralValue<ProfessionSkill>` and builds a `ProgressionSlot` for it on a skill tree. The slot's private fields are set by reflection: `name`, `cost`, `dependencies` (a list of parent slot hashes), `hash`, `position` on the tree model and `slotIcon`, then `Validate(tree)` and `AddInherit(tree)`. Ordered events (`PreSetUpProgressionSlots` through `PostAddInherits`) let several skill mods coexist.

The example uses PowerHit skill hash 51076, PowerStinger skill hash 60198 and PowerStrike slot hash 7141. `inheritSlots` lets a modded slot become a prerequisite of a vanilla one.

## What it teaches

- A skill hash must be between 1 and 65535 and unique. If a slot has no dependencies the example's automatic hash is random, so always set hashes yourself: unlocked slots are saved per player by slot hash. With no manual `hash` the slot gets `skill.hash + sum(dependency hashes)`, or `skill.hash + Random(1..1000)` when it has no dependencies, so a dependency-free slot changes hash on every boot and its unlocks stop matching saved ones. A slot and its carrier skill with hashes above 65535 are verified live when the carrier is an inert skill that never reaches the practice glyph, charge-up or achievement paths, so the example's warning that a skill hash outside 1 to 65535 "will have bugs" still stands for a real skill.
- Bundle import creates new copies of everything the asset references. Shared objects such as `targetImpactChannel`, `inputStructure`, `practiceGlyphSprites`, `hitPositionEffect`, `hitPositionAndBladeAlignedEffect` and `targetAchievement` must be pointed back at the live game instances by reflection.
- Tree slot positions are in an oddly rotated world space on the tree model, so expect to adjust them by eye.

Skills and progression (see `systems/skills-and-progression.md`) and progression traps (see `traps/progression-and-registries.md`) go deeper. The Quest side of the API is in Custom Skills API and Hand On Side (see `porting/case-studies/customskillsapi-and-handonside.md`).

## What it needs

[CustomSkillsAPI](https://github.com/CG-Nik/CustomSkillsAPI) and [MelonLoader](https://github.com/LavaGang/MelonLoader). Custom skill mods must be installed on both the client and the server.

## Status

Public source under the MIT licence. Read as the reference for custom skills, not run here as a mod of its own.


---

# ExpressiveATT

File: `mods/expressiveatt.md`

Blendshape face editor with its own UDP sync relay (port 21156).

- Author: Foxydemon88
- Kind: client mod
- Platform: PC
- Version: 0.1.0
- Status: Public source
- Repository: none public

## What it does

ExpressiveATT lets a player change their avatar's facial expression. An on-screen editor sets the face, and a relay shares it with other players who run the mod. It is the renamed successor of FacialExpressionsMod.

## How it works

It is a PC client mod for [MelonLoader](https://github.com/LavaGang/MelonLoader). The description here rests on decompiling a 0.1.0 DLL of the earlier name. The editor is an IMGUI window. It drives the blendshape weights on the avatar's `SkinnedMeshRenderer`, including the blink target, so the face moves with no new art.

To share expressions it does not use the game's network. It runs its own UDP relay on port 21156, separate from the game server.

## What it teaches

Face blendshapes are reachable from a client mod, which opens emotes and lip sync without shipping assets. The relay is the part not to copy. It was built for a client and server on one PC, and a separate UDP port has to be opened and forwarded before it can work across the internet. The better route is a custom message on the game's own connection, carried by the server. See custom network messages (see `server/custom-messages.md`), two-sided mods (see `server/two-sided-mods.md`) and network ports (see `reference/ports.md`).

## What it needs

[MelonLoader](https://github.com/LavaGang/MelonLoader) on each PC client that wants to see expressions, and the relay reachable on UDP 21156.

## Status

Public source by Foxydemon88 under MIT. No release under the new name is recorded, and the only build we read is the 0.1.0 DLL from before the rename. Not run by us.


---

# FacialExpressionsMod

File: `mods/facialexpressionsmod.md`

Edit face blendshapes with an IMGUI editor, synced over its own UDP relay.

- Author: Foxydemon88
- Kind: client mod
- Platform: PC
- Version: 0.1.0
- Status: Public source
- Repository: none public

## What it does

Lets a player change their avatar's facial expression with an on-screen editor, including blinking, and shows the result to other players running the mod. It is by Foxydemon88 and was later continued as ExpressiveATT. This page is from reading a compiled DLL, version 0.1.0.

## How it works

It is a PC client mod. The face is a `SkinnedMeshRenderer` with blendshapes, and the mod writes blendshape weights directly, blink included. The editor is IMGUI, so it shows on the desktop mirror rather than inside the headset.

To share expressions it does not use the game's network. It runs its own UDP relay on port 21156 between copies of the mod. That design works when the processes can reach each other directly, such as on one PC, but it is not a transport a real community server can rely on: players would need to reach that port, and nothing ties a packet to a verified player.

## What it teaches

- Player faces are reachable: blendshape targets on the avatar's skinned mesh can be driven from a mod.
- Sync player state over the game's own message channel instead of a side socket. See custom network messages (see `server/custom-messages.md`) and the game channel link (see `integration/game-channel.md`), and networking traps (see `traps/networking-and-integration.md`) for why side relays fail.
- IMGUI does not reach a VR player's eyes. In-game UI surfaces (see `client/ui-surfaces.md`) lists what does.

## What it needs

[MelonLoader](https://github.com/LavaGang/MelonLoader) on each PC client that should see or send expressions.

## Status

No public release under this name is recorded: this page worked from a compiled DLL. The source is public under the MIT licence as the renamed successor, ExpressiveATT. Not run here.


---

# FastTale

File: `mods/fasttale.md`

Performance toggles for anti-aliasing, the Overview Camera, grass and bloom.

- Author: CircuitLord
- Kind: client mod
- Platform: PC
- Version: 1.0.3
- Status: Public release
- Repository: none public

## What it does

A community client mod by CircuitLord for the PC build with four performance toggles behind F2: MSAA, the Overview Camera, grass meshes and bloom. The choices are saved in MelonPreferences. This page rests on reading its release DLL (version 1.0.3).

## How it works

- **Overview Camera.** The game runs a second, non-stereo camera besides the eye camera. FastTale disables it.
- **Anti-aliasing.** It checks `antiAliasing` every frame and writes only when the value has drifted.
- **Grass.** It postfixes the setter of `ChunkPrefabPointer.PointerInstance.Spawned`, which fires once for each chunk prefab that streams in, and hides objects whose names match a grass pattern. The search calls `GetComponentsInChildren` on every chunk, which allocates.
- **Bloom.** It toggles Bloom on the post-processing volumes through `PostProcessVolume` and `PostProcessProfile`.

Keys are read through `Keyboard.current` from the Input System package, the input route that works on this game.

## What it teaches

FastTale is the source of two findings. It proved that the PPv2 post-processing stack is present and live on the PC build even though the renderer is built-in deferred. And it pointed at the Overview Camera as a cost. When we measured it later, turning the Overview Camera off moved the GPU figure by about 3.6 percent in one sweep, close to the noise floor, and our main thread measurements of it disagreed with each other: worth turning off as hygiene, not a hidden culprit. See graphics and performance (see `client/graphics-and-performance.md`).

Its write shape is the one to copy: check every frame, write only on drift. Compare ATT Rendering Settings, which writes unconditionally.

Two things to avoid copying:

- The grass name pattern matched zero objects on the current build. Grass has no known seam yet, and binding to `GrassClump` is wrong (it is a buried pickup). The chunk spawn hook itself is the right place to look.
- The grass and bloom states are not applied at startup, only when toggled.

F2 is also used by ATTAdminTools, so the two collide. See client mods and VR traps (see `traps/client-mods-and-vr.md`).

## What it needs

[MelonLoader](https://github.com/LavaGang/MelonLoader) on the PC client.

## Status

A community release, version 1.0.3. Its repository was reported as MIT licensed in a web check; it is not linked here because the exact location was not confirmed.


---

# Field Guide

File: `mods/field-guide.md`

An offline reference book in the launcher that starts empty and reads packs: pages, links, tags, search, sortable tables, per-server scoping and a Packs window.

- Author: Shadow
- Kind: launcher addon
- Platform: PC
- Version: 2.1.0
- Status: Public release
- Repository: https://github.com/Nyx12012/-Client-Addon-Field-Guide

## What it does

Field Guide is a book that lives in the client launcher, opened from a button beside [TavernKeeper](https://github.com/ModdingTavern/TavernLauncher). It ships with no content of its own. You add packs, each one JSON file (or a bundle of several), and the book shows their pages with `[[link]]` navigation between them, tags, `#tag` search and sortable tables embedded in pages. A pack can be scoped to particular servers so it only shows when that server is your current one.

The Packs window turns packs on and off, exports them, removes them (to a `removed` folder, never deleted), starts a new pack, and holds a personal My Notes pack.

## How it works

It is a client launcher addon. A format 2 pack carries `format`, `format_version`, `id`, `title`, `category`, `version`, `author`, `license`, `verified_against`, `verified_on`, `servers` and `home`, then pages with a `chapter` and sections that may hold a `table` with `columns`, `rows` and a `note`.

The pack reader, `pack.py`, imports no Tk and reads with `json.loads` only. A bad pack produces an explanation, never a traceback: it checks size (8 MB) before reading, caps pages at 5000, survives a 400 deep nesting bomb and non UTF-8 bytes. The navigation list fills in slices of 200 rows through `after()` so the window stays responsive. Importing a pack whose `id` is already installed replaces the installed copy. State lives in the launcher's data folder under `fieldguide`.

Per-server scoping uses the launcher's own idea of the current server: `last_ip` and `last_port` in its config, written on every select and join.

## What it teaches

- The frozen launcher exe does not include `tkinter.font`. Importing it works from source and fails in the exe, with the error only in the load errors log. Measure text with `tk.call("font", "measure", ...)`. See the addon traps (see `launcher/addon-traps.md`).
- Content under a share-alike licence needs attribution, which is why a pack carries `license`.

## What it needs

The [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) client 1.8.3 or later (tested on 1.8.4). Content packs are distributed separately from the addon.

## Status

Public release with source. Version 2.1.0 is verified live in a running launcher.


---

# FixtureLib

File: `mods/fixturelib.md`

Objects every world spawns once from a captured save string, again after a chunk or world wipe; players need nothing.

- Author: Shadow
- Kind: library
- Platform: server only
- Version: 1.0.1
- Status: Public release
- Repository: https://github.com/Nyx12012/FixtureLib

## What it does

FixtureLib gives a server mod world fixtures: a shrine, a sign, a kiosk that should exist in every world without an admin spawning it. A mod ships a `.fixture` file, the library places it once when its chunk first loads, and it comes back if the chunk or the world is wiped. Players install nothing.

An admin captures a fixture in game with `fixture capture`, then `fixture list`, `fixture where`, `fixture reset` and `fixture remove` manage them.

## How it works

Server only, `ApiVersion` 1. A prefix on `DynamicChunkContentManager.LoadEntities` adds each fixture as its own record (`ChunkSaveFormat.Version(rec.Versioning)`) when the chunk is fresh (`hasGenerated` false), or when the chunk already exists, `ExistingWorlds` is on and the fixture id is not yet on the world's placed list. A postfix then finds each placed copy (the same prefab within 1 m) and fires `OnPlaced` and the `Placed` event. A postfix on the private `CreateSave(bool)` commits pending ids to `FixtureLib-placed.txt` in the world's save folder, so a placement survives only once the game itself has saved.

The API: `Add`, `AddText`, `AddFolder`, `AddResources(assembly, prefix)`, `ToText`, `Remove`, `Has`, `List`, `Get`, `Count`, `IsPlaced`, `Reset`, `Find(id[, radius])`, `Capture(entity, out error)`, and `FixtureOptions { ExistingWorlds = true, OnPlaced }`. A `.fixture` file has the keys `chunk`, `save` and `existing`. Caves (whose chunks carry an `OffsetMatrix`) and the Global chunk are refused.

## What it teaches

> **Trap: Every start with a fixture broke the Global chunk**
>
> **Cause.** Version 1.0.0 disposed the record from `GetFromString` into `UnclearedPower2ArrayPool<uint>.Shared`. The pool rounds sizes up to a power of two, so the next request got a short array.
>
> **Rule.** Never Dispose a `GetFromString` save record.
>
> **Check.** Start twice with a fixture file and read the Global chunk load.

The chunk loader silently drops records of unregistered prefabs (`PrefabManager.Exists`). A captured file and an embedded copy have different ids, so keeping both spawns the fixture twice: delete the captured file once it is in your mod. Bind to a fixture later by prefab hash and position, never entity id. More on containers, fixtures and teleporters (see `systems/containers-and-fixtures.md`), save strings (see `systems/save-strings.md`) and the chunk grid (see `server/chunks.md`).

## What it needs

[MelonLoader](https://github.com/LavaGang/MelonLoader) on the server, and `.fixture` files embedded in the mod that uses it.

## Status

Public release with source: version 1.0.1 is released and tagged, and verified on a local test server. It fixes the pool bug described above.


---

# FlatscreenATTMod

File: `mods/flatscreenattmod.md`

Play with keyboard, mouse or gamepad while keeping the normal VR player and real servers.

- Author: Foxydemon88
- Kind: client mod
- Platform: PC
- Status: Public release
- Repository: none public

## What it does

Lets you play the VR game on a monitor with mouse and keyboard or a gamepad, as a normal player on a real server. It does not switch VR off or use the game's fly mode: the normal VR player is kept and desktop input is written into it. It is by Foxydemon88; this page describes version 1.4.0 from reading its DLL.

## How it works

The 1.4.0 mod uses two Harmony prefixes (`OpenXRInputController.UpdatePosition` and `CameraStabelizer.StabelizeCamera`, the game's spelling) and writes input into `PlayerInput` fields by reflection. The name `OpenXRInputPatches` is in the DLL, most likely its patch class (not confirmed by a decompile). It also draws its own OnGUI server browser overlay (`_serverBrowser`, with an `UpdateMainMenu()` method). It engages whether or not VR hardware is present. Its `EnsureCamera(force:true)` disables every other camera in the scene and never restores them, so another mod's camera, such as a freecam, goes dark.

## The device controller slot

A flatscreen input mod can instead plug into the game's own device slot: `PlayerInput.SetPlatformController(controller)`, where the controller is a `DeviceInputController` like the game's own flycam controller. Because the input arrives through that slot, the game does edge detection itself. A postfix on `SetPlatformController` re-wraps the controller when the game assigns a new one. To stay out of the way of a headset, sleep when `XRSettings.isDeviceActive` or a running XR display subsystem reports one. This route is verified live at the main menu.

The rest of what such a mod needs, from the game's side:

- Write the camera in world space at the rig root plus eye height. `VRTrackedDevice.UpdatePosition` only writes when a headset pose exists, so a rig-parented camera sits on the floor.
- Grabs go through `Interactor.StartInteract`.
- Stick walking needs `SmoothLocomotion.SetEnableController(true)`.
- `GameModeManager.CheckQuitKeyDuration` should be patched inert while flatscreen is active, because the Ctrl+Q quit chord overlaps common desktop key choices. The camera stabiliser should be made inert too.
- Linking against the game assemblies directly, rather than reflecting by name, leaves only a handful of private members to reach through `AccessTools`.

## What it teaches

- Use the game's device controller slot and the game does the input bookkeeping for you.
- Link against game assemblies rather than reflecting by name.
- A mod that disables other cameras must restore them, or every later camera mod goes dark.
- Flatscreen can never test velocity, gestures, finger poses or haptics, and its hand reaches only about half a metre. Check those in VR.

More in flatscreen play and the flycam (see `client/flatscreen-and-flycam.md`).

## What it needs

[MelonLoader](https://github.com/LavaGang/MelonLoader) on the PC client. Nothing on the server.

## Status

Version 1.4.0 is Foxydemon88's public release.


---

# FlycamBomb

File: `mods/flycambomb.md`

Flycam player asks the server to spawn and light dynamite at the flycam position.

- Author: TheRavenSeb
- Kind: client+server
- Platform: PC
- Status: Public release
- Repository: none public

## What it does

A small two-sided mod by TheRavenSeb. A player in flycam mode asks for it and a lit stick of dynamite appears at the flycam's position. This page describes three minimal example files (`Bomb.cs`, `BombClient.cs`, `BombServer.cs`) that show the same client and server split, not the release itself.

## How it works

A client cannot spawn anything. On a player's machine the game uses `ClientSpawnManager`, and a call into the server spawn path logs "Cant spawn as client" and returns null. So the work is split:

1. The client sends its flycam position as a UTF-8 string `x,y,z` on custom message type 31.
2. The server reads the sender from `connection.Player`, queues the request, and in `OnUpdate` calls `SpawnHelper.Spawn` with prefab hash 31326 (Dynamite), then `Fuse.TryLight()` on the result.

The same DLL decides which half it is by looking for `/start_server` in `Environment.GetCommandLineArgs()`. `ApplicationManager.IsHeadless` is not reliable for this: the launcher's show game option starts a server without `-batchmode` or `-nographics`.

## What it teaches

- Anything that creates objects belongs on the server. The client only asks. See spawning (see `server/spawning.md`) and designing a two-sided mod (see `server/two-sided-mods.md`).
- Message number 31 is used by other mods. Pick a free number and record it: message numbers (see `reference/message-numbers.md`) and custom messages (see `server/custom-messages.md`).
- The example has no admin check and no rate limit. A server running anything like it must check who is asking and how often, because any client can send the message. See server trust (see `hosting/server-trust.md`).

Flycam background is in flatscreen play and the flycam (see `client/flatscreen-and-flycam.md`).

## What it needs

[MelonLoader](https://github.com/LavaGang/MelonLoader) on both the server and the client. The example files call nothing from [TavernLib](https://github.com/ModdingTavern/TavernLib): they use the game's own networking types and Harmony, and message type 31 fits the stock 5-bit range. On a community server both ends run [TavernLib](https://github.com/ModdingTavern/TavernLib) anyway, since a client without it cannot join a server that has it. What the released build requires was not checked.

## Status

Public release by TheRavenSeb. The example files are built, not run.


---

# FPS counter

File: `mods/fps-counter.md`

On-screen FPS readout.

- Author: Wag-swag
- Kind: client mod
- Platform: PC
- Version: 1.0.2
- Repository: none public

## What it does

Shows the current frame rate inside VR, next to the player's own stat bars. It is by Wag-swag and calls itself "FPS Mod". This page is from reading its release DLL, version 1.0.2.

## How it works

It is a PC client mod. It searches for the player with `FindObjectsOfType<GameObject>()` twice a second until it finds them, then parents a `TextMesh` under the player's "Stat Bars" object. It recomputes the frame rate every 0.5 seconds from the scaled `deltaTime`. It also draws through `OnGUI`, building a string and a `Rect` on every GUI event.

## What it teaches

- The placement is a good idea. A `TextMesh` under "Stat Bars" is a readout that sits in the world with the player's own stat bars, so it needs no canvas, no event system and no render texture. See HUD, map overlays and nameplates (see `client/hud-and-overlays.md`) and UI surfaces (see `client/ui-surfaces.md`).
- A frame counter must cost less than what it measures. Scene-wide `FindObjectsOfType` calls are expensive, allocating in `OnGUI` every event costs frames, and scaled `deltaTime` is wrong whenever time scale is not 1. Graphics and performance (see `client/graphics-and-performance.md`) and measurement traps (see `traps/measurement-and-voice.md`) cover measuring frames properly.

## What it needs

[MelonLoader](https://github.com/LavaGang/MelonLoader) on the PC client.

## Status

A community release as a DLL, with no repository found. Read for the placement idea only, not run here.


---

# GourdHoops

File: `mods/gourdhoops.md`

Gourd canteens hang on the bag's potion hoops; one DLL for server and each player.

- Author: Shadow
- Kind: client+server
- Platform: PC
- Version: 1.0.0
- Status: Public release
- Repository: https://github.com/Nyx12012/-Server-Mod-GourdHoops

## What it does

In the stock game the potion hoops on a bag take potions only. With GourdHoops, a Gourd Canteen hangs there too, at the right offset so it sits on the hoop. Players with the mod can hang and take gourds; players without it still see hung gourds and can take them off, they just cannot hang one.

## How it works

One DLL, the same on the server and on each player. There is no Harmony. Every 2 seconds until it succeeds, it searches loaded assets with `Resources.FindObjectsOfTypeAll` for the `PickupDockSettings` named `Potion Hoops` and for the Gourd Canteen Item (`31744`, prefab `29032`). When both are found it:

- adds the gourd to the settings' `IncludedItems`;
- widens the dock's crafting size if the gourd is too big for it;
- appends a `CustomDockPositioning(dock, offset, 0)` to the gourd's `customPositions`, so it hangs in place.

The offset and other values live in `UserData/GourdHoops.txt`.

Numbers for testing: the hoops attachment is prefab `31418` (item `52126`), and the gourd (`29032`) has the same component set as Potion Medium (`23644`).

## What it teaches

`PickupDocker.DockInto` returns on a failed `CheckAllowed` only on the server. A player's game docks whatever the server says, which is why vanilla players see the gourds. The server is the only side that enforces a dock filter, so a filter change needs the server; the client half only makes the player's own hand try. See containers, fixtures and teleporters (see `systems/containers-and-fixtures.md`).

> **Trap: A registry breaks for good after one early lookup**
>
> **Cause.** `HashedGeneralValue<T>.Get(uint)` on a miss sets `isFail = items.Count == 0`. Called before items load, it marks the registry failed forever.
>
> **Rule.** Never call `Item.Get` from early mod code; find loaded assets instead, as this mod does.
>
> **Check.** Look up a known item after the world loads and confirm it resolves.

A flatscreen client cannot dock by hand, so check a hand hang in VR.

## What it needs

[MelonLoader](https://github.com/LavaGang/MelonLoader) on the server and each PC player. Quest players use GourdHoops Quest; the Gourd Hoops case study (see `porting/case-studies/gourdhoops.md`) covers the port.

## Status

Public release, version 1.0.0, with public source. Verified live in VR on a test server and on a local test server.


---

# GourdHoops Quest

File: `mods/gourdhoops-quest.md`

Lets a Quest player hang a Gourd Canteen on a bag's Potion Hoops, like PC players with GourdHoops.

- Author: Shadow
- Kind: quest port
- Platform: Quest
- Version: 1.0.0
- Status: Public release
- Repository: none public

## What it does

On a server running [GourdHoops](https://github.com/Nyx12012/-Server-Mod-GourdHoops), a Quest player can hang a Gourd Canteen on the Potion Hoops of a bag, exactly as a PC player with the mod can. Gourds hung by anyone already show for every player, because a client docks whatever the server tells it. What a client needs the mod for is the act of hanging one: its own dock check filters candidates with the stock rule, which leaves the gourd out.

## How it works

It is the client half of [GourdHoops](https://github.com/Nyx12012/-Server-Mod-GourdHoops) built from the same source, with the headset lines behind `#if QUEST` in one `Plat.cs`. On start it finds the `Potion Hoops` `PickupDockSettings` rule, adds the Gourd Canteen to its included items, widens the crafting size if needed, and gives the gourd a hang spot.

The PC mod makes that spot with `new Item.CustomDockPositioning(dock, offset, Vector3.zero)`. Constructing a game type exits the Quest game natively, so the port reuses the spot a game item already has for that dock: the Potion Medium item `37408` has a Potion Hoops spot at exactly zero offset and rotation. Only a custom offset in the config takes a `MemberwiseClone` of that spot with `dockType`, `storePosition` and `storeEuler` set. The new spot array comes from `Il2CppSystem.Array.CreateInstance`. Private fields such as `minimumCraftingSize`, `maximumCraftingSize` and `customPositions` are written through the proxy's properties, where PC goes through reflection.

## What it teaches

- Clone or reuse, never construct a game type. The questlint checker refuses `new Item.CustomDockPositioning` for this reason. See IL2CPP rules (see `quest/il2cpp-rules.md`).
- `HashedGeneralValue<T>.Get` called before items load marks the registry as failed for the rest of the session. Read loaded assets instead of calling `Item.Get` from early mod code.
- A flatscreen hand never docks on release, so test a dock change on the PC twin by calling `CheckAllowed` and `Pickup.DockInto` with the real held item. See testing Quest mods (see `quest/testing-quest-mods.md`).

The Gourd Hoops case study (see `porting/case-studies/gourdhoops.md`) walks through the port.

## What it needs

The server runs [GourdHoops](https://github.com/Nyx12012/-Server-Mod-GourdHoops) 1.0.0 and the Quest scene. The headset needs [LemonLoader](https://github.com/LemonLoader/MelonLoader).

## Status

Offered on the Quest Download board. Its PC twin is verified on a local test server; it has not been run on a headset.


---

# GrassFireMod

File: `mods/grassfiremod.md`

Voice and gesture triggered fire, animal and sword summons.

- Author: unknown
- Kind: client+server
- Platform: PC
- Version: 2.9.0
- Repository: none public

## What it does

An unidentified voice and gesture magic toy. Everything here comes from the string literals in its DLL, version 2.9.0: there is no source, no author string and no repository, and it has not been run. Treat each statement as a reading of strings, not as verified behaviour.

From those strings: raising the left hand casts a fireball of burning grass, raising the right hand summons an animal (a Spriggull), and raising both makes a wall of weapons (a "Sword (God Mode)") that a spoken "launch" sends forward. Options cover formations (floating lines or a circle, up to 400 objects), force, homing and an auto-delete timer.

## How it works

It appears to have a client half and a server half: the strings mention a server-side networked spawn of objects such as `Grass Fire`, `Grass Clump` and `Infinite Fire`. Speech recognition runs in a separate companion program, `GrassFireVoice.exe`, which talks to the mod by writing and reading text files (`GrassFire_cmd.txt`, `GrassFire_heard.txt`, `GrassFire_selection.txt`). Keys are F6 for a panel, F7 to enable and F8 for diagnostics. The config category is `GrassFireMod` and it logs to its own file in the [MelonLoader](https://github.com/LavaGang/MelonLoader) folder.

## What it teaches

It is in the same spirit as [att-voodoo](https://github.com/mdingena/att-voodoo): speech recognition does not run well inside the game, so both put it in an outside process and pass results in. File exchange is the simplest such bridge. Speech recognition input (see `systems/magic/incantation-and-voice.md`) covers why the in-process route is dead and what works instead.

A mod that can spawn hundreds of objects on request is also a reminder that a server should cap spawns per player, see server trust (see `hosting/server-trust.md`).

## What it needs

[MelonLoader](https://github.com/LavaGang/MelonLoader) and the companion voice program.

## Status

Unknown author and licence. Read only, never run here.


---

# GravityRandomizerATT

File: `mods/gravityrandomizeratt.md`

Chaos or event gravity randomiser.

- Author: CG-Nik
- Kind: external
- Platform: PC
- Status: Public release
- Repository: none public

## What it does

GravityRandomizerATT randomises gravity, as chaos material for play or a one-off event.

## How it works

It is a PC mod for [MelonLoader](https://github.com/LavaGang/MelonLoader). We know it from a survey of CG-Nik's published repositories only and did not read its code, so this page cannot say which side it runs on or which members it changes. Read its README before deciding where to install it. For how physics is split between server and clients in this game, see vehicles and networked physics (see `systems/vehicles-and-physics.md`).

## What it needs

[MelonLoader](https://github.com/LavaGang/MelonLoader).

## Status

Public release by CG-Nik under MIT. Not read in detail and not run by us.


---

# HandOnSideStructurePatch

File: `mods/handonsidestructurepatch.md`

Client mod that adds charge and execute sounds to the Hand On Side skill pose.

- Author: CG-Nik
- Kind: client mod
- Platform: PC
- Version: v2
- Status: Public release
- Repository: https://github.com/CG-Nik/HandOnSideStructurePatch

## What it does

A small client mod by CG-Nik. The game has a Hand On Side gesture pose that belongs to the cut Power Stinger skill, and it is missing the charge and execute sounds that other poses have. This mod fixes that, so a skill that uses the pose, such as the one [StingerReadded](https://github.com/CG-Nik/StingerReadded) brings back, sounds right when it charges and fires. This description rests on reading its tagged source and README.

## How it works

At `OnInitializeMelon` it finds Power Hit (skill 51076, the Raise Hand pose) and Power Stinger (skill 60198, the Hand On Side pose) through `ProfessionSkill.All`, then copies Raise Hand's `chargedDefaultEffect` and `executedDefaultEffect` onto Power Stinger's `SkillInputStructure` by reflection on private fields. It does nothing on a server: sounds are a client matter.

## What it teaches

The game already has per-skill gesture pose plumbing (`SkillInputStructure` with its own effects), so a custom skill can reuse a stock pose and borrow effects from another skill instead of shipping its own audio. See skills and progression (see `systems/skills-and-progression.md`).

It also assumes skills exist at `OnInitializeMelon`. That holds on PC; the Quest port had to retry later instead.

## What it needs

[MelonLoader](https://github.com/LavaGang/MelonLoader) on the PC client. Skill mods that use the pose list it as a client dependency. Quest players use [HandOnSideStructurePatch Quest](https://github.com/TownshipHarbor/HandOnSideStructurePatch).

## Status

Public release with source, under the MIT licence. The source read here is the v2 tag (its `MelonInfo` version is 1.0.0).


---

# HandOnSideStructurePatch Quest

File: `mods/handonsidestructurepatch-quest.md`

Gives the Hand On Side skill pose Raise Hand's charge and execute sounds on a headset.

- Author: Shadow
- Kind: quest port
- Platform: Quest
- Version: 1.0.0
- Status: Public source
- Repository: https://github.com/TownshipHarbor/HandOnSideStructurePatch

## What it does

The Quest build of [HandOnSideStructurePatch](https://github.com/CG-Nik/HandOnSideStructurePatch) by CG-Nik. A Quest player using a skill that relies on the Hand On Side pose, such as the Power Stinger that [StingerReadded Quest](https://github.com/TownshipHarbor/StingerReadded) brings back, hears the charge and execute sounds the pose lacks in the stock game.

## How it works

It does the same thing as the PC mod: copy `chargedDefaultEffect` and `executedDefaultEffect` from Power Hit 51076's input structure onto Power Stinger 60198's. Three things changed for IL2CPP.

- Skills come from `HashedGeneralValue<ProfessionSkill>.items` by hash and are cast with `TryCast<PowerStinger>()`, instead of a LINQ search over `ProfessionSkill.All` and a managed cast.
- The private fields are set as proxy properties, not by reflection.
- The PC mod assumes the skills exist at init. On the headset they may not, so it tries at init, at late start, then every 60 frames up to 3600 frames.

When the copy is done it logs `shared` if both structures now point at the same native object, checked by comparing `Pointer`. The server check is always false on Quest, since a headset is never a server.

## What it teaches

- Retry loops replace PC assumptions about init order. See the late, retried setup pattern in the translation table (see `porting/translation-table.md`).
- Compare IL2CPP objects by `Pointer`, not by managed reference.

It is a separate mod so other skill mods can depend on it. See the case study (see `porting/case-studies/customskillsapi-and-handonside.md`).

## What it needs

[LemonLoader](https://github.com/LemonLoader/MelonLoader) on the headset. It is client only; nothing changes on the server.

## Status

Public source, no release. Verified on a local test server together with [StingerReadded Quest](https://github.com/TownshipHarbor/StingerReadded). Never run on a headset.


---

# HarmonyX

File: `mods/harmonyx.md`

The runtime patching library MelonLoader ships. Prefix, postfix and transpiler patches on game methods.

- Author: BepInEx
- Kind: external
- Platform: PC+Quest
- Status: Public release
- Repository: https://github.com/BepInEx/HarmonyX

## What it does

HarmonyX is the BepInEx fork of Harmony, the library that changes a .NET method at runtime by wrapping it with your own code: a prefix that runs first and can skip the original, a postfix that runs after and can change the result, a transpiler that rewrites the IL, and a finalizer for exceptions. [MelonLoader](https://github.com/LavaGang/MelonLoader) ships it as `0Harmony.dll`, and almost every client and server mod in this handbook patches the game through it.

## How it works

On PC and on the dedicated server the game is Mono, and HarmonyX patches managed methods directly. Mods reference `MelonLoader\net35\0Harmony.dll` and declare patches with `[HarmonyPatch]` attributes or call `Patch()` by hand. Two details from this game:

- `UnpatchAll(string)` is obsolete in this build and fails to compile; use `UnpatchID` or `UnpatchSelf`.
- A `[HarmonyPatch]` class whose `Prepare()` subscribes `MelonEvents.OnUpdate` and returns false lets a mod apply its real patches on the first frame without touching its entry class.

On Quest, [LemonLoader](https://github.com/LemonLoader/MelonLoader) ships its own `net8\0Harmony.dll`, and patches go through [Il2CppInterop](https://github.com/BepInEx/Il2CppInterop), which detours the native method and calls your managed code through a trampoline. Prefixes and postfixes work; transpilers do not, since there is no IL to rewrite. The trampolines bring their own rules: never detour a method that takes a small struct by value (ARM64 passes it in registers and the trampoline reads it as a pointer), never patch out-struct parameters, and never hook a native method shorter than 16 bytes, because the inline hook spills into the next method.

## What it teaches

The patterns that work on Mono are on Harmony patterns that work (see `client/harmony-patterns.md`); the IL2CPP limits are on Harmony on Quest (see `quest/harmony-on-quest.md`). Server mods that touch Unity objects should patch in `OnLateInitializeMelon`, as Anatomy of a server mod (see `server/server-mod-anatomy.md`) explains.

## What it needs

Nothing to install: it comes with the loader on every platform. Reference the copy the loader ships and do not bundle your own.

## Status

A public, maintained outside library, in use on PC, server and Quest.


---

# Health Bar Mod

File: `mods/health-bar-mod.md`

Floating health bars and names over `HealthObject`s.

- Author: unknown
- Kind: client mod
- Platform: PC
- Version: 6.11.0
- Repository: none public

## What it does

Draws a floating health bar and a name over creatures and other things that have health, so you can see how hurt an enemy is. The author string is "Modder" and nothing else identifies the author. This page is from reading its DLL, version 6.11.0. There is no source or repository.

## How it works

It is a PC client mod. It finds objects that carry the game's `HealthObject` component and places a bar above each. It ships no art: the bar is the game's own `stat_bar_semiCircle` mesh, the one used for the player's stat bars, found at runtime with `Resources.FindObjectsOfTypeAll<Mesh>()` and reused.

## What it teaches

- Reusing a native mesh found by name is a clean way to make UI that matches the game without shipping assets. See HUD, map overlays and nameplates (see `client/hud-and-overlays.md`) and procedural art (see `client/procedural-art-and-vfx.md`).
- `HealthObject` is not only on creatures. Trees, branches and other resources carry it too, so filter by what you actually want or you will put bars on the whole forest. Item and entity traps (see `traps/items-entities-world.md`) collects traps of this kind.

## What it needs

[MelonLoader](https://github.com/LavaGang/MelonLoader) on the PC client.

## Status

Known to us as a DLL only. Whether and where it was published is not known. Research only: read for its technique, not run.


---

# HigherPhantomGuardChance

File: `mods/higherphantomguardchance.md`

Raises the drop chance of phantom guards.

- Author: CG-Nik
- Kind: server mod
- Platform: server only
- Status: Public release
- Repository: none public

## What it does

Makes phantom guards turn up more often from the loot roll that can produce them. It is a small server-side tweak by CG-Nik. This page is from reading its release DLL.

## How it works

It runs on the server only. Loot rolls in the game are `Distribution` assets held in the registry `HashedGeneralValue<Distribution>`. The mod looks up the distribution with hash 52318 through `HashedGeneralValue<Distribution>.All` and sets its `nullChance`, the chance that a roll produces nothing. The new value is not recorded here; given the mod's purpose it is presumably lower than the stock one, so the phantom guard comes up more often. Because loot is rolled on the server, players need nothing installed.

## What it teaches

- Drop chances are live-editable data. Changing a field on an existing `Distribution` at load is enough to retune loot.
- Editing an existing table is proven. Injecting a whole new loot table is not, so prefer tuning what exists. Registry injection (see `systems/registry-injection.md`) explains why adding registry entries alone is often not enough, and server and content dead ends (see `traps/dead-ends/server-and-content.md`) lists what has failed.

## What it needs

[MelonLoader](https://github.com/LavaGang/MelonLoader) on the dedicated server.

## Status

Public release by CG-Nik under the MIT licence. The exact repository name is not recorded here. Not run here.


---

# Hydrate or Diedrate Quest

File: `mods/hydrate-or-diedrate-quest.md`

A thirst bar and drinking for ATT; the Quest port is the client half (thirst bar cloned from hunger).

- Author: TheRavenSeb
- Kind: quest port
- Platform: PC+Quest
- Version: 0.0.3
- Status: Public release
- Repository: none public

## What it does

Hydrate or Diedrate by TheRavenSeb adds thirst to the game. Players get a thirst bar next to hunger, it drains over time, and drinking refills it. The PC mod carries both halves: the server half owns each player's thirst value, and the client half draws the bar. The Quest build, also by TheRavenSeb, is the client half only, so Quest players see and use thirst on a server that runs the PC server half. It was the first optional package offered on the Quest Download board.

This page rests on the author's DLLs and on reading a decompile of the PC build.

## How it works

The Quest build is a [LemonLoader](https://github.com/LemonLoader/MelonLoader) net8 mod. The thirst bar is a clone of the game's own hunger bar, which is the safe way to add UI on Quest because a mod there can never construct a game type. After the server approves the join, the client sends a hello on custom message type 40, five times, and the server half answers with the player's thirst state.

Drinking follows the game's own drink path: the gain is counted per unit of liquid drunk, and a drink is refused once the bar is full. The author's PC build 0.0.1 also has a `thirst` console module (`thirst set <players> <0-100>`, `thirst get <player>`, `thirst list`, `thirst drain <minutes>`) and slow health loss at zero thirst.

## What it teaches

- Message type 40 is claimed by more than one mod. A handler set on a type silently replaces the one before it, so never install two mods that use the same type together. See the message number registry (see `reference/message-numbers.md`).
- On a server without the server half, the Quest client waits for thirst state that never comes. A two-sided mod should handle the missing half, see designing a two-sided mod (see `server/two-sided-mods.md`).
- Guard a join hello with `Player.Current != null`, or it can be sent while the world is still loading.
- When add-on drinks register their thirst value, each needs its own liquid key. Several drinks keyed onto plain water (`44872`) overwrite each other and water's own value.

The port is written up in the Hydrate or Dierate case study (see `porting/case-studies/hydrateordierate.md`). Drink internals are in liquids, drinks and buff visuals (see `systems/liquids-and-effects.md`) and fishing, food and survival (see `systems/fishing-food-survival.md`).

## What it needs

The Quest DLL goes on the headset through the Download board (see `quest/mods-board.md`) on top of [LemonLoader](https://github.com/LemonLoader/MelonLoader). The server needs the PC build of the mod, which provides the server half.

## Status

Distributed by its author as DLLs. The Quest build 0.0.3 is offered on the Download board as an optional package, with its author's agreement.


---

# Il2CppDumper

File: `mods/il2cppdumper.md`

Reads an IL2CPP build and writes a text dump of every type and method plus dummy assemblies with the signatures.

- Author: Perfare
- Kind: external
- Platform: Quest
- Status: Public release
- Repository: https://github.com/Perfare/Il2CppDumper

## What it does

Il2CppDumper, by Perfare, takes an IL2CPP game binary and its `global-metadata.dat` and writes out what the build really contains: `dump.cs` (every type, field and method, each method with its `// RVA: 0x...` address), `DummyDll\` (metadata-only assemblies with the same signatures), `script.json` (addresses and sizes for disassemblers) and `stringliteral.json`. For the Quest build of this game it is the ground truth for what exists on the headset.

## How it works

You pull `base.apk` from your own headset over adb, take `libil2cpp.so` and `global-metadata.dat` out of it, and run Il2CppDumper (this project used v6.7.46, the net6 build). The Quest metadata is version 27 and the dumper settles on 27.1. The output is the "Quest dump" the porting pages refer to as `<QUEST_DUMP>`. Headset operations with adb (see `quest/headset-operations.md`) covers the pull.

The point of a second dump next to the [Il2CppInterop](https://github.com/BepInEx/Il2CppInterop) proxies is that the proxies are not the build. A method can exist in a proxy and have no native body on the headset, because the linker stripped it, and a call to it fails only on the device. Several tools check a built mod against the dump instead:

- quest-dumpcheck resolves every type, field and method a Quest mod references against `DummyDll\` with matching signatures and prints the missing ones with the overloads that do exist.
- Per-port member checks parse `dump.cs` RVAs to prove each called method has native code.
- `script.json` gives method sizes, which is how you find the getters too small to hook safely.

## What it teaches

Check stripped members against a dump of the real build, not against what compiles. See IL2CPP rules for this game (see `quest/il2cpp-rules.md`), Testing Quest mods (see `quest/testing-quest-mods.md`) and the Quest trap list (see `quest/quest-traps.md`).

## What it needs

Your own copy of the Quest game files and the .NET runtime the dumper build targets.

## Status

A public outside tool. Every Quest port in this handbook is checked against its output.


---

# Il2CppInterop

File: `mods/il2cppinterop.md`

Generates the managed wrapper assemblies a mod compiles against on IL2CPP and runs the bridge between managed code and the game.

- Author: BepInEx
- Kind: external
- Platform: Quest
- Status: Public release
- Repository: https://github.com/BepInEx/Il2CppInterop

## What it does

Il2CppInterop, maintained by BepInEx, is two things. At generation time it turns the signature-only assemblies from [Cpp2IL](https://github.com/SamboyCoding/Cpp2IL) into wrapper ("proxy") assemblies whose types look like the game's and forward every call into native IL2CPP code. At runtime, as `Il2CppInterop.Runtime.dll`, it is the bridge: object handles, casts between managed and native types, delegate conversion, injecting managed classes into the IL2CPP runtime, and the native detours Harmony uses. Every Quest mod for this game compiles against its output.

## How it works

On the headset [LemonLoader](https://github.com/LemonLoader/MelonLoader) ships Il2CppInterop 1.4.6 in its `net8` folder. A mod references `Il2CppInterop.Runtime.dll`, `Il2CppInterop.Common.dll` and the generated `Il2CppAssemblies`, all marked not to copy. Game types appear under new names: global types as `Il2Cpp.X`, namespaced ones with the prefix fused, as in `Il2CppAlta.*`. Proxy generation is done on a PC, because generating on the headset exceeds its memory cap.

What changes for mod code is the subject of the porting pages. The short list: create game objects by cloning or through the game, never `new` a game type; cast with `Cast<T>()` and `TryCast<T>()`; iterate Il2Cpp collections by index, not with LINQ; convert delegates with `DelegateSupport.ConvertDelegate`; reflection on private fields returns null because proxy fields are properties over native memory.

One limit of the interop layer itself matters for mod code: an injected class's override of a game virtual taking `bool` or `string` never binds, because the injector sees those as `Il2CppSystem.Boolean` and `Il2CppSystem.String`; the fix is to write the vtable entry by hand after registering the type.

## What it teaches

IL2CPP rules for this game (see `quest/il2cpp-rules.md`), the Mono to IL2CPP translation table (see `porting/translation-table.md`) and Harmony on Quest (see `quest/harmony-on-quest.md`) hold the full set, each with the failure it prevents.

## What it needs

Comes with [LemonLoader](https://github.com/LemonLoader/MelonLoader). The proxies must be regenerated for each game build.

## Status

A public, maintained outside library, in use by every Quest mod here.


---

# ILSpy

File: `mods/ilspy.md`

A .NET decompiler with a command line tool for decompiling whole assemblies to text.

- Author: icsharpcode
- Kind: external
- Platform: PC
- Status: Public release
- Repository: https://github.com/icsharpcode/ILSpy

## What it does

ILSpy is an open source .NET decompiler. It comes as a desktop browser and as [ilspycmd](https://github.com/icsharpcode/ILSpy), a command line tool installed as a dotnet global tool. For this game it turns the PC and server assemblies, chiefly `Root.Township.dll`, back into readable C#, and it is the decompiler this handbook's reverse engineering method is built on.

## How it works

The workflow is to decompile once and search the text many times. Run from the game's `Managed` folder, `ilspycmd "Root.Township.dll" > Root.Township.full.cs` takes about two minutes and gives a file of roughly 13 MB and 460,000 lines; one `grep -n` then answers most "does this type exist, what is the signature" questions. For a single type, `ilspycmd -t <Full.Type.Name> <dll>` prints just that type. `-l c` (or `i`, `s`, `d`, `e`) lists classes, interfaces, structs, delegates or enums, but types only, never methods.

Pin the version. This project installs `ilspycmd` 9.0.0.7889; installing the latest without a version failed with a `DotnetToolSettings.xml` error.

When decompiling a mod rather than the game, give ILSpy the references (`-r` the game's `Managed` folder and the loader's `net35` folder). Without them it cannot resolve parameter kinds and writes `ref` where the source had `out`, which makes a port's signatures wrong.

## What it teaches

- `-t` needs the exact full type name. Global-namespace types take the bare name (`Pickup`, `Player`). A wrong name reads exactly like a type that does not exist.
- A string literal that a byte search cannot find is often in the UTF-16 user string heap. Decompile and read it.
- Attribute arguments, such as the named arguments of the game's component lookup attributes, are visible in a decompile and not in a signature index. Decompile the type before writing a table that depends on them.

All three are on Reverse engineering the game (see `setup/reverse-engineering.md`) and Build, reverse engineering and file scanning traps (see `traps/build-and-reverse-engineering.md`). Describe what you read; do not publish decompiled game code.

## What it needs

The .NET SDK for the global tool. The game installed on the machine that runs it.

## Status

A public, maintained outside tool, used throughout this project.


---

# ilspycmd

File: `mods/ilspycmd.md`

Decompiles the game's managed assemblies to readable C#.

- Author: icsharpcode
- Kind: external
- Platform: PC
- Version: 9.0.0.7889
- Status: Public release
- Repository: https://github.com/icsharpcode/ILSpy

## What it does

ilspycmd is the command line front end of [ILSpy](https://github.com/icsharpcode/ILSpy). The PC build of the game is Mono, not IL2CPP, so its C# is fully recoverable, and ilspycmd turns `Root.Township.dll` and its siblings into readable source. It is the tool this handbook's reverse engineering rests on.

## How it works

It installs as a .NET global tool. Pin the version: a bare install of the latest failed with a `DotnetToolSettings.xml` error, while this works.

```powershell
dotnet tool install -g ilspycmd --version 9.0.0.7889
```

Three uses cover nearly everything:

- One type: `ilspycmd -t Alta.StatSystem.Stat Root.Township.dll`. `-t` needs the exact full name. Many core types (`Player`, `Pickup`, `PlayerController`) are in the global namespace and take the bare name. A wrong name reads like "type does not exist".
- A type list: `ilspycmd -l c Root.Township.dll` (`c` class, `i` interface, `s` struct, `d` delegate, `e` enum). It lists types only, never methods.
- The whole assembly to one file, run from the `Managed` folder: about two minutes and roughly 460,000 lines. One grep over it answers most "does this exist, what is its signature" questions.

From Windows PowerShell 5.1, `>` writes UTF-16. Capture output as ASCII instead:

```powershell
(& $ilspy -t Full.Type.Name $dll) -join "`n" | Out-File out.cs -Encoding ascii
```

## What it teaches

Keep the whole-assembly file out of source control and out of your plan's critical path: decompile caches in temp folders get cleaned. A text index of the game's types and members, kept with your project, is the durable answer. Count whole-word references (`grep -cw`) before trusting that a type is used. The decompile holds code only, so a missing GameObject or prefab name in it means nothing. To check a string literal inside a DLL, decompile the type rather than byte-scanning the file. See reverse engineering (see `setup/reverse-engineering.md`) and build and reverse engineering traps (see `traps/build-and-reverse-engineering.md`).

## What it needs

The .NET SDK (9 was used here).

## Status

A public tool by the [ILSpy](https://github.com/icsharpcode/ILSpy) project (the icsharpcode organisation on GitHub), used here at 9.0.0.7889. This page describes how this project uses it, not the tool's own documentation.


---

# Join_Leave_Alerts

File: `mods/join-leave-alerts.md`

Broadcasts a chat line to everyone when a player joins or leaves the server.

- Author: TheRavenSeb
- Kind: launcher addon
- Platform: server only
- Version: 1.0.0
- Status: Public release
- Repository: none public

## What it does

When a player joins, every player on the server sees `<name> has joined the game!` as a server message, and a matching line when someone leaves. Players install nothing. The description here comes from reading its release zip.

## How it works

It is a [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) server addon written in Python, not a DLL. The zip holds `author.json` (`name`, `author`, `version`), `server.py`, `logger.py` and `__init__.py`, which is the layout the launcher expects for a server addon.

The addon opens the server console over the websocket with the launcher's `WsConsoleClient`, then sends `websocket subscribe PlayerJoined` and `websocket subscribe PlayerLeft`. Each event that arrives carries the player's name, and the addon answers it with a console command:

```
player message * "<name> has joined the game!"
```

The `*` target sends the message to every connected player. The addon runs in the launcher, outside the game process.

## What it teaches

It is an example of the server addon seam in use by another author: a launcher addon that listens to the event feed and reacts with console commands. Any "do X when Y happens" feature that only needs stock commands can be built this way without touching C#. See writing a launcher addon (see `launcher/writing-addons.md`), the event feed (see `integration/event-feed.md`) for the subscription model, and messaging players (see `server/messaging-players.md`) for the other ways to put text in front of a player.

## What it needs

[TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) with server addon support on the server machine, and [TavernLib](https://github.com/ModdingTavern/TavernLib) on the server. The addon depends on the `PlayerJoined` and `PlayerLeft` console events, which the game declares but never fires on its own; [TavernLib](https://github.com/ModdingTavern/TavernLib)'s `ConsoleEventsPatch` fires them. On a build without a working patch the addon connects and then has nothing to announce; see join and leave events (see `integration/event-feed.md`). Players install nothing.

## Status

Public release 1.0.0 by TheRavenSeb, shipped as a zip.


---

# JumpMod

File: `mods/jumpmod.md`

Adds a jump to the PC client, in VR and on the keyboard.

- Author: unknown
- Kind: client mod
- Platform: PC
- Version: 3.4.0
- Repository: none public

## What it does

This client mod adds a jump, triggered from the VR controllers or from the keyboard. The description comes from reading its DLL only: there is no source, no URL and no author name in the file.

## How it works

It is a [MelonLoader](https://github.com/LavaGang/MelonLoader) client mod on PC and needs nothing on the server. It moves the local player up and back down along an arc in small steps, through the game's own locomotion code, so the move is smooth and has no teleport arc.

## What it teaches

Movement on this game is client authoritative: the client sends its own position, so a client mod can change how its player moves. See movement experiments (see `client/movement-experiments.md`).

The lesson is for the server side. Client-driven position changes like this exist in the wild, so a server that checks movement must judge what is impossible, not what is unusual. See server trust (see `hosting/server-trust.md`).

## What it needs

[MelonLoader](https://github.com/LavaGang/MelonLoader) on the PC client.

## Status

Version 3.4.0, author not named in the file. Whether and where it was published is not known. Research only: read from the DLL, not run.


---

# Launcher Themes

File: `mods/launcher-themes.md`

Reskins the whole launcher with 4 presets plus a Custom palette (launcher_theme.json), switching live.

- Author: Shadow
- Kind: launcher addon
- Platform: PC
- Version: 0.3.1
- Status: Public release
- Repository: https://github.com/Nyx12012/-Client-Addon-Launcher-Themes

## What it does

Launcher Themes recolours the whole client launcher. It has four presets and a Custom palette saved in `launcher_theme.json`, and switching between them applies live, without a restart. It also adds a Themes tab. It was published under the name Tavern Themes.

## How it works

It is a client launcher addon, and it has to work against a launcher that has no theming API. Addons load before any window code is imported, so at load it rewrites the colour constants in `tavern_shared.theme`; every window built afterwards picks them up.

That is not enough, because many colours are written as literals at call sites. So it also:

- sweeps the widget tree and re-issues the named ttk styles;
- runs a slow repeating sweep to catch dialogs that open later;
- treats each call-site literal as a pseudo-role and remaps it by value, keeping a `SEEN` map of every value a role has held so a second switch still finds it;
- wraps `_btn` and injects its button by finding a stock button by its text;
- reuses `window_chrome` so its own windows match the native dark frame.

## What it teaches

The big lesson is a crash. The launcher's help book (1.8.4 and later) is a Tkhtml widget, and calling `cget` on it for an option it does not have, such as `-background`, segfaults the entire launcher and leaves nothing in the addon error log. Any addon that walks the widget tree must only `cget` options listed in `widget.keys()`. That trap is on addon traps (see `launcher/addon-traps.md`) and launcher addon traps (see `traps/launcher-addons.md`).

The wider lesson is that recolouring by sweeping fights the launcher on every release. A theming hook in the launcher itself would be the lasting fix.

## What it needs

The [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) client.

## Status

Public release, published as Tavern Themes.


---

# LemonLoader

File: `mods/lemonloader.md`

The mod loader that runs MelonMods on IL2CPP Android games; the base of every Quest mod.

- Author: LemonLoader / LavaGang
- Kind: external
- Platform: Quest
- Version: 0.6.5.1
- Status: Public release
- Repository: https://github.com/LemonLoader/MelonLoader

## What it does

LemonLoader is the Android fork of [MelonLoader](https://github.com/LavaGang/MelonLoader). It runs inside an IL2CPP Android game and loads MelonMods and plugins from a folder on the device. On ATT it is what every Quest mod runs in. The release used here is 0.6.5.1 (March 2025), arm64 only, with [Il2CppInterop](https://github.com/BepInEx/Il2CppInterop) and .NET 8 tooling. Its runtime library is named `libcoreclr.so` but is in fact Mono. Its bootstrap, `libBootstrap.so`, is written in Rust.

## How it works on ATT

The community Quest build of ATT already carries LemonLoader, so a mod author or player installs mods, not the loader. Mods live in `Android/data/com.Alta.ATownshipTale/files/MelonLoader/com.Alta.ATownshipTale/Mods`, inside the game's own files folder. No storage permission is asked, and uninstalling the game removes its mods with it.

Logs are `MelonLoader/Latest.log` (pull it after every start, the `Logs/` folder rotates by name) and logcat tag `MelonLoader`. A good start prints `Assembly is up to date. No Generation Needed.` and then `N Mods loaded.`

## What it teaches

A loader built for many games still behaves differently per game, so read the log of a start before blaming your mod. The handbook covers writing for it in setting up for Quest modding (see `quest/setup.md`), Harmony on Quest (see `quest/harmony-on-quest.md`) and the Quest trap list (see `quest/quest-traps.md`).

## What it needs

The community Quest build of ATT (Unity 2020.3.23), which ships it. Mods compile against [Il2CppInterop](https://github.com/BepInEx/Il2CppInterop) proxies and use [HarmonyX](https://github.com/BepInEx/HarmonyX).

## Status

Public upstream project, in use on every modded Quest install.


---

# Live Info Boards

File: `mods/live-info-boards.md`

Turns the vanilla Info Board into a live notice board from `UserData/InfoBoards.json`.

- Author: VMan
- Kind: server mod
- Platform: server only
- Status: Public source
- Repository: https://github.com/calebv2/Live-Info-Boards

## What it does

A server owner places stock Info Boards in the world and writes their text in one config file, `UserData/InfoBoards.json`. Editing the file is meant to update the board within a second, with no restart (untested: see the status below), and a board can rotate through a list of messages on an interval. Unmodded players see the text: nothing is needed on the client.

A newly placed board appears in the file within about 5 s with a placeholder text. Boards are keyed by their position rounded to 0.1 m; a moved board keeps its entry once it has sat still for 3 s, and deleting a board removes its entry.

## How it works

Server only. The game stores an Info Board's text outside the board: its save data (`InfoBoardSaveData.identifier`) holds only a channel name, and the text sits in `InfoBoard/<identifier>` under the world's save folder, loaded at spawn or on `InfoBoard.ForceRefresh(identifier)`. The mod owns those channel files. It writes the configured channel into each board's save data, writes the text through the game's file API, confirms the write landed, then calls `ForceRefresh` so clients update. On a local test server, `ForceRefresh` did not show new text on a spawned board until the server restarted; whether a board baked into the scene refreshes live is unknown.

Channel names must match `^[A-Za-z0-9_-]{1,20}$`, so a channel can never become a path outside the save folder. Text is capped at 5000 characters. Boards that share a channel must agree on text and rotation, or the config is rejected, and one file write serves them all. Config writes go to a temp file and then replace the original.

## What it teaches

The stock board is already a server-to-vanilla text channel; the work is in owning the files safely. The game's own text length limit is unverified: builds of the mod have enforced 500 characters in one format and 5000 in another. The stock console route is `settings infoboard <identifier> <value>`. More on books, pages and info boards (see `systems/books-and-boards.md`) and messaging players (see `server/messaging-players.md`).

Three traps for any mod that owns board files: read the config only when it changes and scan boards on a slow timer (every 5 s is enough), make boards that share a channel write the file once rather than each rewriting it forever, and ignore unknown keys such as a `_comment` instead of letting one freeze every board.

## What it needs

[MelonLoader](https://github.com/LavaGang/MelonLoader) on the server.

## Status

Public source by VMan, no release. Built, not run as a whole.


---

# Macros (stock)

File: `mods/macros-stock.md`

The example addon that ships with the launcher: a TavernKeeper tab of saved console macros.

- Author: TheRavenSeb
- Kind: launcher addon
- Platform: PC
- Version: stock
- Status: Public release
- Repository: https://github.com/ModdingTavern/TavernLauncher

## What it does

Macros is the addon that ships with [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) as source. It adds a tab to the [TavernKeeper](https://github.com/ModdingTavern/TavernLauncher) window where you save named lists of console commands and run them against the connected server. It was written by TheRavenSeb and merged upstream. This page rests on reading its source in the launcher repository.

## How it works

It registers a [TavernKeeper](https://github.com/ModdingTavern/TavernLauncher) tab with `register_tab` and keeps its macros in `tavern_macros.json` in the launcher's data folder. On save, `_normalize_macros()` reduces each macro to `{name, commands}`.

Because it is the only stock example, it is also the reference for how a documented addon looks: folder layout, `author.json`, a `client.py` with a build function that takes `(parent, window)`.

## What it teaches

- Copy its idioms, not its registration call. The current source calls `register_tab` with three positional arguments. The shipped 1.8.3 client zip still passed `after="admin"`, which 1.8.3 itself does not accept: the tab raised a `TypeError` at import and never appeared. Release zips can drift from source, so check what actually shipped. See launcher versions (see `launcher/launcher-versions.md`).
- Its normaliser drops any extra key in `tavern_macros.json`. Another addon that wants per-macro data has to keep it in a sidecar file.
- Reach it, if you must, through `sys.modules.get("addons.macros.client")`; importing it loads an addon the user may have turned off.

More on writing a launcher addon (see `launcher/writing-addons.md`).

## What it needs

Nothing beyond the launcher and a console connection for the tab to be reachable.

## Status

Public release, part of the upstream launcher.


---

# MateriaLib

File: `mods/materialib.md`

Library for adding custom materials (metals, woods, leather, canvas, rope) with ingots, smelter tiers and loot distributions; v1.3.0 adds opt-in working durability multipliers.

- Author: Circl-NoE
- Kind: library
- Platform: PC
- Version: 1.3.0
- Status: Public release
- Repository: https://github.com/Circl-NoE/ATTMateriaLib

## What it does

MateriaLib, by Circl-NoE, lets a mod add new physical materials to the game: a metal with its own ingot that smelts at a chosen smelter tier and turns up in loot, or a new wood, leather, canvas or rope. Other libraries build on it, among them [DyeingAPI](https://github.com/CG-Nik/DyeingAPI) and [Crucible](https://github.com/WatermelonFrogy/Crucible). This page is written from reading its source.

## How it works

`LibMaterial` wraps a `PhysicalMaterial`. Its constructors clone Iron by default, or a base chosen by `MaterialType` (metal, wood, leather, canvas, rope), or a material you pass in. `Configure(MaterialConfig)` copies nullable overrides onto the physical material: damage, durability, density, weight, thermal values, hardness and more. `ReplaceAllMaterials` swaps the render materials per type. Fields set the `ingot`, `unlockAt` (0 for the default smelter, 1 to 3 for the gem tiers), `addToList` and a `DistributionConfig` for loot.

Setup runs in `OnLateInitializeMelon` through events on `Main`: `PreSetupMaterial`, `SetupMaterial`, `PostSetupMaterial`, `PostSetupIngots`. Each subscriber is called in its own try/catch, so one failing mod does not stop the rest. Afterwards the library registers each listed material, adds its ingot to the mould and to the smelter upgrade lists.

Version 1.3.0 adds `useDurabilityMultiplier`, a contribution from Shadow. The game never applies a material's durability multiplier. Postfixes on `DurabilityModule.UpdateMaterial`, `ISavable<DurabilityModuleSaveData>.Load` and `IEntityReplaceHandler.ReplacedWith` set base durability to the setting times the product of the opted-in part multipliers, then call the game's own `ReevaluateRemainingDurabilityFromIntegrity`. To opt a shipped material in, wrap it with `new LibMaterial(existing)`, set `addToList = false` and `useDurabilityMultiplier = true`, and add it to `LibMaterial.NewMaterials`. This needs no API change.

## What it teaches

- `MeltingPoint` and `InternalThermalConductivity` are never read by the game. Setting them does nothing. `InternalThermalConductivity` is read only by two `InternalConductivityMultiplier` getters that nothing calls, and the Recycler melts parts at `glowingEnd`, not at `MeltingPoint`.
- MateriaLib targets .NET Framework 4.8, so a net472 mod cannot reference it (MSB3274). Target net48 and declare `[assembly: MelonAdditionalDependencies("MateriaLib")]`.

See smelting, moulds and metals (see `systems/smelting-and-metals.md`) and repair and durability (see `systems/repair-and-durability.md`).

## What it needs

[MelonLoader](https://github.com/LavaGang/MelonLoader). MateriaLib must be on the client and the server.

## Status

Public release, MIT licensed, version 1.3.0. The durability opt-in that shipped in 1.3.0 is built, not run: no live test of it is recorded. Quest support is not recorded.


---

# MelonLoader

File: `mods/melonloader.md`

The mod loader for Unity games that the PC client and the dedicated server use.

- Author: LavaGang
- Kind: external
- Platform: PC
- Status: Public release
- Repository: https://github.com/LavaGang/MelonLoader

## What it does

MelonLoader, by LavaGang, loads mods into Unity games. On this game it runs on both the PC client and the dedicated server: it loads `Plugins\` (MelonPlugins, such as [TavernLib](https://github.com/ModdingTavern/TavernLib)) and `Mods\` (MelonMods), ships [HarmonyX](https://github.com/BepInEx/HarmonyX) for patching, and writes everything it does to `MelonLoader\Latest.log`. Every PC and server mod in this handbook is a MelonLoader mod. The Quest build uses the Android fork, [LemonLoader](https://github.com/LemonLoader/MelonLoader).

## How it works

Known working versions are 0.7.3 on the client and 0.7.2 or 0.7.3 on the server, with `Runtime Type: net35` on the game's Unity 2020.3.23 Mono. Mods are built for net35. This project writes C# 5 and compiles with the legacy Framework `csc.exe` against the game's `Managed\*.dll`, `MelonLoader\net35\MelonLoader.dll` and `0Harmony.dll`. Community mods built for net472 are reported to load on the same install; that was not tested here.

The facts about load order that matter:

- Every DLL in `Mods\` is loaded before any mod's `OnInitializeMelon` runs, so a stale old copy of your mod beside the new one is visible at init.
- Mods patch during loading, before any scene, so a prefix on a scene object's `Start` catches its first call.
- Mods are loaded once with `Assembly.LoadFrom` and the files stay open. A mod set changes only with the game closed.
- Plugins can patch after your mod's init, so a mod that depends on [TavernLib](https://github.com/ModdingTavern/TavernLib) behaviour re-checks later. On the server, patches that reach into Unity belong in `OnLateInitializeMelon`.
- `Latest.log` lists every loaded mod with file name, SHA256, version and author, which is the first thing to read when a mod "did nothing".
- Avoid a `Mods\Disabled\` folder: the loader scans subfolders that hold a `manifest.json`. A sibling `Mods-disabled\` is safe.

## What it teaches

Start with MelonLoader on this game (see `client/melonloader-on-att.md`) and Your first hour (see `start/first-hour.md`). The build setup is on Build environment for PC mods (see `setup/pc-environment.md`), and the server side on Anatomy of a server mod (see `server/server-mod-anatomy.md`). The launcher installs and switches mod sets for players; see TavernLauncher and TavernKeeper (see `launcher/launcher-overview.md`).

## Status

A public, maintained outside loader, the base of every PC and server mod here.


---

# MetalHandleMoulds

File: `mods/metalhandlemoulds.md`

Moulds for seven metal handles; six from the Standard Mould Press or loot, the knuckle handle only as a temporary Hebios mould.

- Author: CG-Nik
- Kind: client+server
- Platform: PC
- Version: v6
- Status: Public release
- Repository: https://github.com/CG-Nik/MetalHandleMoulds

## What it does

MetalHandleMoulds by CG-Nik lets players cast the game's handles in metal. It adds moulds for seven handles. Six can be pressed on the Standard Mould Press as temporary moulds or found as loot; the knuckle handle (Handle Fist) comes only as a temporary Hebios mould. This page rests on reading the source of its `v6` release (MIT licensed).

## How it works

It is a content mod on top of [CustomRecipesAPI](https://github.com/CG-Nik/CustomRecipesAPI) and runs on the server and every PC player. The mould definitions and their meshes come from an embedded asset bundle, `!metalhandlemoulds`, loaded with `AssetBundle.LoadFromStream`. Each mould is registered with the API's `SetUpMould`.

A calibration table holds each handle's hash and a smelter spawn offset, so a freshly cast handle appears in the right place instead of inside the mould. The offsets grow with the item's length and push the item down and back. Bundles can also sit in a folder, laid out as `Mods/<Name>/AssetBundles/!<lowercasename>`; a manifest is optional.

## What it teaches

It is a small, readable example of a content mod that leaves all registry work to a library and ships only data: definitions, meshes and offsets. Moulds are drawn by the client from the definition the server syncs, so players need the mod. Background on smelting, moulds and metals (see `systems/smelting-and-metals.md`).

The Quest port, [MetalHandleMoulds Quest](https://github.com/TownshipHarbor/MetalHandleMoulds), found that a bundle holding only MonoBehaviours and meshes is platform neutral: changing the bundle's platform field from PC to Android was enough. Quest has no `LoadFromStream`, so the port writes the bundle to `UserData` and loads it with `LoadFromFile`, and marks the definitions and meshes `DontUnloadUnusedAsset`. The Metal Handle Moulds case study (see `porting/case-studies/metalhandlemoulds.md`) and assets on Quest (see `quest/assets-on-quest.md`) cover it.

## What it needs

[CustomRecipesAPI](https://github.com/CG-Nik/CustomRecipesAPI) and [MelonLoader](https://github.com/LavaGang/MelonLoader), on the server and every PC player.

## Status

Public release, `v6` (assembly version 1.0.0), with public source under the MIT licence.


---

# MetalHandleMoulds Quest

File: `mods/metalhandlemoulds-quest.md`

Seven metal handle moulds (3401 to 3407) visible and pressable on a headset when the server runs the PC mod by CG-Nik.

- Author: Shadow
- Kind: quest port
- Platform: Quest
- Version: 1.0.0
- Status: Public source
- Repository: https://github.com/TownshipHarbor/MetalHandleMoulds

## What it does

The Quest build of [MetalHandleMoulds](https://github.com/CG-Nik/MetalHandleMoulds) by CG-Nik. On a server running the PC mod, a Quest player can press the six metal handle moulds at the Standard Mould Press, sees them drawn correctly, and finds the Knuckle (Fist) handle as a Hebios mould, side by side with PC players. Pressed moulds show the handle's own mesh, not a blank.

## How it works

The port repeats the PC mod's `SetUpRecipes` call for call through [CustomRecipesAPI Quest](https://github.com/TownshipHarbor/CustomRecipesAPI): the same `SetUpMould` arguments for moulds 3401 to 3407, with items found by hash (46034, 40154, 25450, 22576, 36240, 61562, 19208) instead of a LINQ search over `Item.All`.

The hard part was the asset bundle. The PC mod embeds a Windows bundle and loads it with `AssetBundle.LoadFromStream`, which is stripped on Quest, and Unity on Android refuses a Windows bundle anyway. That bundle turned out to hold only seven `MouldDefinition` MonoBehaviours, seven meshes, one `MonoScript` and the bundle table, built with the same Unity version as the Quest game. None of those are per-platform objects. So [QuestBundle](https://github.com/TownshipHarbor/MetalHandleMoulds) sets the bundle's target platform from 19 (StandaloneWindows64) to 13 (Android), repacks it with LZ4, reloads both and compares every object byte for byte. No Unity project of the author's was needed.

At runtime the bundle bytes are written to a file under `UserData/MetalHandleMoulds/` (through a temp file, rewritten only if the bytes changed, older copies deleted), loaded with `AssetBundle.LoadFromFile`, and each definition is read with `LoadAsset(name, Il2CppType.Of<MouldDefinition>())` and `TryCast`. Every definition and mesh gets `DontUnloadUnusedAsset` so a scene change does not drop it.

## What it teaches

- A bundle of only MonoBehaviour, MonoScript and Mesh objects is platform neutral except for one header field. Flip it, then prove byte equality. Anything with textures, shaders or audio must be baked or rebuilt. See assets on Quest (see `quest/assets-on-quest.md`).
- Mark every runtime-loaded asset `DontUnloadUnusedAsset`.
- A headless server never draws a mould's face, so compare graphics against the author's real client, not the server. See testing Quest mods (see `quest/testing-quest-mods.md`).

The full story is in the case study (see `porting/case-studies/metalhandlemoulds.md`).

## What it needs

[LemonLoader](https://github.com/LemonLoader/MelonLoader) and [CustomRecipesAPI Quest](https://github.com/TownshipHarbor/CustomRecipesAPI) on the headset. The server runs the PC [MetalHandleMoulds](https://github.com/CG-Nik/MetalHandleMoulds) v6 and [CustomRecipesAPI](https://github.com/CG-Nik/CustomRecipesAPI) v10. The author recommends [Enough Iron!](https://github.com/Circl-NoE/EnoughIron) (it has a Quest build too) so the handles are not drawn as iron.

## Status

Public source, no release. Verified on a local test server, where the port's mould list matched the server's line for line and pressed moulds were drawn exactly as on the author's PC client. Never run on a headset.


---

# MiniMapMod

File: `mods/minimapmod.md`

IMGUI minimap on the M key with live player dots and fog of war.

- Author: Foxydemon88
- Kind: client mod
- Platform: PC
- Version: 1.2.0
- Status: Public source
- Repository: none public

## What it does

Press M on the PC client and a minimap window opens, showing the world map with dots for the players and fog of war over the parts of the map you have not discovered. It draws with Unity's IMGUI, so it appears on the desktop mirror window only, not inside the headset. The description comes from reading a compiled DLL.

## How it works

It is a [MelonLoader](https://github.com/LavaGang/MelonLoader) client mod and touches nothing on the server. It reads the game's own map data rather than building its own:

- `MapBoard.WorldToMapPosition(Vector2)` turns a world position into map coordinates.
- `MapBoardDirectRenderer` supplies the map image.
- `MapManager.save.MapPieceStates`, a `Dictionary<Map, bool[]>`, holds which pieces of each map are discovered, and `MapManager.GetUndiscoveredMapPieces(map)` lists the rest, which drives the fog mask.

On top of that it uses a hardcoded affine calibration (three world reference points and four local bounds) to line the drawn map up with world positions, and a fixed map piece count.

## What it teaches

The map read seams are the valuable part: discovery state and world to map conversion are already in the game and can feed any map overlay, including one inside the headset. See HUD, map overlays and nameplates (see `client/hud-and-overlays.md`).

Two traps. IMGUI is invisible to a VR player, so it suits development tools, not player features (see in-game UI surfaces (see `client/ui-surfaces.md`)). And hardcoded calibration constants break silently when the map changes: derive the transform from `MapBoard` at runtime where you can.

## What it needs

[MelonLoader](https://github.com/LavaGang/MelonLoader) on the PC client.

## Status

Version 1.2.0 by Foxydemon88. The source is public under the MIT licence according to a later check of the author's repositories; whether a release build is published there was not recorded.


---

# ModAudio soundbank

File: `mods/modaudio-soundbank.md`

Minimal bank with events `Play_ModVoice` and `Play_ModStream` using an Audio Input source so mods can feed PCM into the game's Wwise.

- Author: CircuitLord
- Kind: library
- Platform: PC+Quest
- Version: 534-byte bank, Wwise bank version 135
- Status: Public release
- Repository: https://github.com/CircuitLord/CircuitsVoiceChat

## What it does

The game plays all its sound through Wwise and ships with Unity audio disabled, so a mod cannot use `AudioSource` to play anything. This tiny soundbank, made by CircuitLord for [CircuitsVoiceChat](https://github.com/CircuitLord/CircuitsVoiceChat), is the way in: it defines two events, `Play_ModVoice` and `Play_ModStream`, whose sound uses Wwise's Audio Input source. A mod posts one of those events on an emitter and then hands Wwise raw PCM from code. The result is real positional 3D audio on the game's own output device, with the game's mixing.

The bank is 534 bytes and written at Wwise soundbank version 135. Its Wwise project (`wwise/ModAudio`) is in the [CircuitsVoiceChat](https://github.com/CircuitLord/CircuitsVoiceChat) repository, and the bank is embedded as a resource in [TavernVoice](https://github.com/Nyx12012/TavernVoice) and QuestVoice.

## How it works

1. Keep the bank bytes as an embedded resource. Pin them with `GCHandle.Alloc(bytes, GCHandleType.Pinned)`.
2. Wait until `AkSoundEngine.IsInitialized()` returns true (the engine is not ready at mod init; retry every few seconds), then call `AkSoundEngine.LoadBankMemoryCopy(ptr, length, out bankId)`.
3. Create a GameObject with an `AkGameObj` where the sound should come from (for voice, parented to the speaker's head).
4. Call `AkAudioInputManager.PostAudioInputEvent("Play_ModVoice", emitter, ProvideSamples, ProvideFormat)`. Wwise then calls your format callback once and pulls samples (48 kHz mono in the voice mods) from your sample callback on its audio thread.
5. Volume per emitter goes through `AkSoundEngine.SetGameObjectOutputBusVolume`.

The same route works on Quest, where the build also runs Wwise with Unity audio off.

## What it teaches

- One byte decides whether game reverb reaches your sound. The game's `Init.bnk` has a single aux bus, `Cave_Reverb`, which cave chunks and trials assign to every environment-aware emitter. The voice sound in this bank ships with "use game-defined auxiliary sends" off; changing the byte at offset 445 from `0x00` to `0x02` turns it on. This is research only: the changed bank has not been run in game.
- A post can fail once while the engine is busy. Retry it, or the emitter stays silent for the session.
- Rebuilding the bank needs a Wwise version that writes bank version 135; the game's engine is 2019.2.8.

See voice and audio (see `systems/voice-and-audio.md`) for why Unity audio is unusable and proximity voice (see `systems/proximity-voice.md`) for the playback design.

## What it needs

Nothing but the game's own Wwise engine. The mod loading it supplies the PCM.

## Status

Public source under MIT, inside the [CircuitsVoiceChat](https://github.com/CircuitLord/CircuitsVoiceChat) repository, and shipped inside every [CircuitsVoiceChat](https://github.com/CircuitLord/CircuitsVoiceChat), [TavernVoice](https://github.com/Nyx12012/TavernVoice) and QuestVoice build.


---

# ModBubbles

File: `mods/modbubbles.md`

Lets players hide the bubbles other mods add to the quick access wheel, from a folder of toggles on the wheel itself.

- Author: Shadow
- Kind: client mod
- Platform: PC
- Version: 1.0.0
- Status: Public release
- Repository: https://github.com/Nyx12012/-Client-Mod-ModBubbles

## What it does

Every client mod that adds a bubble to the quick access wheel makes the wheel longer. ModBubbles adds one Mod Bubbles folder to the wheel. Inside it is a toggle for every other mod's bubble it has seen, and a hidden bubble stays off the wheel from its next open. The choice is kept per bubble name in `UserData\ModBubbles.cfg`.

## How it works

`QuickAccessMenuController.Activate()` is the only reader of the private `quickAccessMenus` array. ModBubbles uses Harmony id `tavern.modbubbles`:

- A prefix with `Priority.First` on `InitializeControllerExtension` notes which entries are the game's, per controller. A postfix with `Priority.Last` appends its own folder, a native `NestingMenuAction`, for the local player only.
- A prefix with `Priority.Last` on `Activate` composes the array to show (game entries, other mods' entries the player kept, and its own folder) and writes it in.
- A finalizer with `Priority.First` on `Activate` restores the full array afterwards, so nothing of the game or another mod is changed for good.

A bubble is named by its `DisplayName`, then its asset name, then its type name, so two bubbles with the same name share one toggle. If `InitializeControllerExtension`, `Activate` or `quickAccessMenus` is missing after a game update, the mod logs that it does nothing and patches nothing.

## What it teaches

- Compose at the one reader and restore after it. Never mutate another mod's state. See quick access bubbles (see `client/quick-access-bubbles.md`).
- `IsIgnored` removes a bubble; `IsValid` false only greys it.
- Limit: a mod that appends inside its own `Priority.First` prefix is counted as part of the game.
- Check every member you patch before patching any, and refuse cleanly when one is gone.

## What it needs

[MelonLoader](https://github.com/LavaGang/MelonLoader) on the PC client.

## Status

1.0.0 is publicly released with source.


---

# Modpacks

File: `mods/modpacks.md`

Keeps mods in packs (a folder plus pack.json each) that are Off, On everywhere or On for chosen servers, and at launch copies in the mods that apply and removes the ones it placed earlier that are no longer wanted.

- Author: Shadow
- Kind: launcher addon
- Platform: PC
- Version: 1.3.0
- Status: Public release
- Repository: https://github.com/Nyx12012/-Client-Addon-Modpacks

## What it does

Modpacks gives the client launcher mod profiles. Each pack is a folder under `<game>\Modpacks\` with a `pack.json`, and each can be Off, On everywhere, or On for chosen servers. Several packs stack. When you launch, the mods of every pack that applies to the server you are joining are copied into `Mods`, and the ones Modpacks placed earlier that are no longer wanted are taken out.

Packs can export and import as zip files, and can update themselves from a link in the list format of a community mod updater (`mods_updater`). When a mod shows up twice, a dialog says so in plain words ("Some mods are here twice") and offers Remove and play, Run anyway, or Close.

## How it works

It is a client launcher addon. It replaces `subprocess.Popen` globally with a subclass (guarded by a `_modpacks` flag so it never wraps twice) that applies packs before the game starts and can raise to veto the launch. Every launch path calls Popen on the Tk main thread, checked on 1.8.3 to 1.8.5.

A ledger records the path and SHA-256 of every file the addon placed, so it only ever removes its own files. Removal stages a file as `X.dll.modpacks-old` and cleans leftovers on the next apply. Removing a loose copy of a pack's mod stages it as `X.dll.modpacks-hold` first. A MelonInfo reader, checked against the hashes [MelonLoader](https://github.com/LavaGang/MelonLoader) writes to `Latest.log`, names the mods inside each DLL. Conflicts come back as a `Conflict` with a `.kind` of packs, loose, twice or unreadable.

Updates take https links only, with files on the list's own host, each checked by SHA-256 and staged in `Modpacks\_downloads`. Nothing changes unless every file verifies. A file the player changed is never overwritten.

The full design is on modpacks and profiles (see `launcher/modpacks.md`).

## What it teaches

- Copy files into `Mods` and track them. Per-profile `--melonloader.basedir` was rejected: a missing folder silently falls back to the game folder.
- A `Mods\Disabled\` subfolder is unsafe because [MelonLoader](https://github.com/LavaGang/MelonLoader) scans subfolders that have a `manifest.json`; a sibling folder is safe.
- The download link in a MelonInfo attribute was empty on every real mod checked, so it cannot drive updates.
- The rule for letting a server drive mod installs: a server may only add mods, never remove a player's own, never push code.

## What it needs

[TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) client 1.8.3 to 1.8.5. [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) and [CircuitsVoiceChat](https://github.com/CircuitLord/CircuitsVoiceChat) are managed by the launcher itself and never go in a pack.

## Status

Public release, 1.3.0. Verified live through community use of 1.3.0.


---

# Mono.Cecil

File: `mods/mono-cecil.md`

A library for reading and rewriting .NET assemblies. The surface diff tool is built on it.

- Author: jbevain
- Kind: external
- Platform: PC
- Status: Public release
- Repository: https://github.com/jbevain/cecil

## What it does

Mono.Cecil, by jbevain, reads and writes .NET assemblies as an object model: modules, types, methods, fields, attributes and IL bodies, without loading them into a running process. It can also change them and save the result. [MelonLoader](https://github.com/LavaGang/MelonLoader) ships a copy in its own folders, so anyone with a modded install already has it.

## How it works

Three uses are worth copying.

- ApiDiff builds the public and protected surface of a PC library and its Quest build (types with base types, fields with constants, methods with static flag, return and parameter types, optional defaults, events), maps the `Il2CppSystem.`, `Il2CppAlta.` and `Il2Cpp.` prefixes back, and prints what is missing or extra. A port of a library that other mods depend on should pass it before release.
- A text index of the game (game code with strings and calls, libraries with signatures only) can be generated with a small Cecil dumper compiled with Framework `csc`.
- A corrupted live deploy can be told apart from a bad build with Cecil: loading the DLL from disk and counting `MethodDefinition.RVA == 0` across `MainModule.GetTypes()` found zero, which pointed at the copy onto a memory-mapped file instead. See Deploying mods to a live server (see `hosting/deploying-mods.md`).

## What it teaches

Static checks on the built DLL catch what a compile does not: a changed public surface, a method without a body, a patch that did not apply. See Offline check suites (see `testing/offline-suites.md`) and the porting toolkit (see `porting/toolkit.md`).

## What it needs

.NET. Reference the `Mono.Cecil.dll` the loader ships, or the NuGet package for a standalone tool.

## Status

A public, maintained outside library. ApiDiff is built on it.


---

# NiceDeathFerns

File: `mods/nicedeathferns.md`

Removes the death fern plants from the world.

- Author: CG-Nik
- Kind: server mod
- Platform: server only
- Status: Public release
- Repository: none public

## What it does

Death ferns stop appearing in the world. It is a server mod; nothing is recorded about a client half. The description comes from reading its release DLL.

## How it works

It is a server-only [MelonLoader](https://github.com/LavaGang/MelonLoader) mod. A Harmony postfix on `NetworkPrefab.Initialize` looks at the prefab hash of each object as it is initialised, and destroys it when the hash is one of the three fern prefabs: `37642`, `24402` and `65004`. The removal happens world-wide, at the point each prefab is initialised.

## What it teaches

This is the world-content veto pattern: one postfix at the point every networked prefab passes through, and a short list of hashes to remove. The same shape works for any prefab a server owner wants out of the world. See entities, prefabs and hashes (see `server/entities-and-prefabs.md`) for why the prefab hash is the right key (it survives restarts, entity ids do not), and Harmony patterns (see `client/harmony-patterns.md`) for patching on the Mono build.

Keep a removal like this narrow. A postfix on `NetworkPrefab.Initialize` runs for every object in the world, so the test must be cheap and the hash list exact.

## What it needs

[MelonLoader](https://github.com/LavaGang/MelonLoader) on the server.

## Status

Public release by CG-Nik. Version not recorded. Read statically only, not run by us.


---

# NiceLilSpriggul

File: `mods/nicelilspriggul.md`

Neuters the spriggull flail attack.

- Author: Feien
- Kind: server mod
- Platform: server only
- Version: 1.0
- Status: Public release
- Repository: none public

## What it does

It neuters the spriggull's flail attack. The description comes from a survey of its release DLL and from a community server's logs; no source was read.

## How it works

It is a [MelonLoader](https://github.com/LavaGang/MelonLoader) mod with a Harmony patch on `Spriggull.InitializeAi`, the method that sets up a spriggull's behaviour. In the game's code `InitializeAi` is reached only from `Agent.InitializeAsServer`, so the patch does its work on the server and a copy on a client would have nothing to run. That is read from the game, not from the mod's DLL, and a server-only install was not tested here.

## What it teaches

Creature behaviour is patchable at its initialisation point, which makes a one-method mod enough to retune an enemy. See NPCs and enemies (see `systems/npcs-and-enemies.md`).

A second lesson comes from community server logs in general. A postfix on a creature's AI setup that throws a `NullReferenceException` on spawn waves, hundreds of times in one session, aborts that setup part way and leaves half-initialised creatures. It does not crash the server, but it is a steady fault. The rules that follow:

- A postfix on an AI or spawn initialiser must null-check everything it reads, because not every instance is fully built when the method returns.
- Wrap the body so one bad instance cannot break the next.
- When a creature behaves strangely on a modded server, search the log for patch class names before suspecting the game.

## What it needs

[MelonLoader](https://github.com/LavaGang/MelonLoader) on the server.

## Status

Public release 1.0 by Feien. Read statically only, not run by us.


---

# ObjectLogger

File: `mods/objectlogger.md`

Dumps the scene hierarchy to a text file on a key.

- Author: TheThinker
- Kind: client mod
- Platform: PC
- Version: 0.1.0
- Repository: none public

## What it does

One key press writes the active scene's object hierarchy, with the component type names on each object, to a text file. It is a developer tool, not a player feature. The description comes from reading its DLL.

## How it works

It is a small [MelonLoader](https://github.com/LavaGang/MelonLoader) client mod that touches no game types at all: it walks the active Unity scene's hierarchy, collects each object's name and component type names into a single `StringBuilder`, and writes the result to disk in one go. Only the active scene is covered, and only type names, with no field values, layers or positions.

## What it teaches

The idea is worth more than the tool. Decompiling the game shows you code, but not the names of objects placed in scenes or the shape of prefab hierarchies, and a lot of client modding depends on exactly those names (material names for a recolour, a child object to parent a HUD under). A runtime hierarchy dump closes that blind spot.

A stronger version would dump every loaded scene plus the `DontDestroyOnLoad` objects, write stable paths, and use a diffable format such as JSON so two dumps can be compared across game versions. See runtime probes and a game reference index (see `setup/runtime-probes.md`) and reverse engineering the game (see `setup/reverse-engineering.md`).

## What it needs

[MelonLoader](https://github.com/LavaGang/MelonLoader) on the PC client.

## Status

Version 0.1.0 by TheThinker. Not known to be published as a release. Read statically only.


---

# Open Folders

File: `mods/open-folders.md`

Adds a Mods Folder button after Mods, an Addons Folder button on the bottom row and an Open Addons Folder button under Save in the Addons window, always for the launcher that is running.

- Author: Shadow
- Kind: launcher addon
- Platform: PC
- Version: 1.2.0
- Status: Public release
- Repository: https://github.com/Nyx12012/-Client-Addon-OpenFolders

## What it does

Open Folders saves you hunting through Explorer. It adds three buttons: Mods Folder right after the stock Mods button, Addons Folder on the bottom row, and Open Addons Folder under Save in the Addons window. It works in both the client and the server launcher. Mods Folder opens the `Mods` folder next to the game set in that launcher, and the two addons buttons open the addons folder of the launcher that is actually running, not a guessed install path.

## How it works

It is a launcher addon with no console use. It wraps the theme's `_btn` builder and watches for the exact stock button text it anchors to; when that button is built it schedules its own with `after_idle` and packs it with `after=anchor`. Folders open with `os.startfile`. The addons folder is read from the loader module of the running launcher, `sys.modules["client.core.addon_loader"]` or the server one.

## What it teaches

The load order trap came from this addon. Addons load in alphabetical order, and `launcher_window` binds `_btn` when it is first imported. If an addon that sorts earlier imports `launcher_window` at load time, every later addon's `_btn` wrap is invisible to the main window. Version 1.0.1 fixed it by also wrapping `_btn` on `client.core.launcher_window`, `server.core.launcher_window` and `tavern_shared.addon_manager_window` when they are already in `sys.modules`, guarded against duplicate buttons. The rule for a public addon: never import `launcher_window` at load.

Two more habits: test with a real set of installed addons, since load order only bites there, and resize the Server window before checking its bottom row, because from 1.8.4 the stock window opens 39 px too short.

See addon traps (see `launcher/addon-traps.md`) and writing a launcher addon (see `launcher/writing-addons.md`).

## What it needs

[TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) 1.8.3 to 1.8.5 (tested), client or server.

## Status

Public release with source, version 1.2.0.


---

# Playtime Tracker

File: `mods/playtime-tracker.md`

Records real play sessions with no clicks (server, start, duration, in-world time, players seen) and shows a 14 day chart, per-server totals, streaks, longest session and CSV export.

- Author: Shadow
- Kind: launcher addon
- Platform: PC
- Version: 1.0.0
- Status: Public release
- Repository: https://github.com/Nyx12012/-Client-Launcher-Addon-Playtime-Tracker

## What it does

Playtime Tracker logs every session you play without you doing anything: which server, when it started, how long it lasted, how much of that was in the world, and which players were seen nearby. A Playtime button next to [TavernKeeper](https://github.com/ModdingTavern/TavernLauncher) opens a chart of the last 14 days, a per-server breakdown, streaks, your longest session and a CSV export.

## How it works

It is a client launcher addon. To see launches it swaps the `subprocess` global of `client.core.launcher_window` for a proxy. The `Popen` calls in that module are the only game launches, so the proxy catches every one and nothing else, gets the real process object back (so `poll()` is exact) and reads the argv, which already holds the resolved server address and port.

Sessions go into an append-only `playtime_sessions.jsonl` as `start`, `mark` and `end` rows that are folded together on read, with progress flushed every few minutes. If the launcher restarts during a game it matches the process by pid and creation time (`GetProcessTimes`), not pid alone. When a session ended while nothing was watching, it reconciles from the last end marker in the client's `unity-log.csv`, then from the file's modified time as a last resort, and records which source it used: `exit`, `reconciled-log`, `reconciled-mtime` or `reconciled-unknown`.

## What it teaches

- Watch the process, not the log. "The log went quiet" means idle, not ended. Wrapping `_do_launch` gives phantom sessions (it has six early returns), and `register_post_auth_hook` is skipped for localhost and headless launches.
- The launcher's log tailer replays about 50 old rows before it reports `watching`. Those rows are the previous session; ignore every line until the status arrives.
- Label honestly. The time is launcher-observed. "Players seen" means near you, not on the server, because the client log names other players only when their character links, and has no named leave line.

These are on addon traps (see `launcher/addon-traps.md`) and launcher addon traps (see `traps/launcher-addons.md`).

## What it needs

The [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) client. No server side.

## Status

Public release with source, version 1.0.0. Verified live.


---

# Poi's Township Toolbox

File: `mods/pois-township-toolbox.md`

Teleporter and info board save-string generators.

- Author: poi
- Kind: tool
- Platform: PC
- Status: Public release
- Repository: none public

## What it does

Poi's Township Toolbox is a web page that writes save strings for two objects the general tools could not handle: teleporters and info boards. You enter where a teleporter should send players, or what a board should show, and it gives you a string to spawn.

## How it works

It is a Blazor WebAssembly site that runs in the browser, built on a compiled PoiString. The description here rests on reading its source. The parts that matter are two components the [att-string-transcoder](https://github.com/mdingena/att-string-transcoder) does not decode field by field: `TeleportationPoint` (hash 3146178080) and `InfoBoard` (hash 3431876266).

The teleporter recipe is a raw uint template for prefab 49418, `MRK_TeleporterOut`:

1. The header, then position as three f32, rotation as four f32 and scale as one f32.
2. The component hash 3146178080, then a 128 field.
3. The destination as three f32 in the prefab's local space: take the world target minus the spawn position, inverse rotate it by the spawn rotation, round to metres.
4. A tail of `0x80000001`, unexplained, copied verbatim.

It also builds `Info_Board` (prefab 51114) with any channel string. Commented code names the map board fields (`mapHash`, `positionOffset`, `zoom`, `unlockPieceIndex`).

## What it teaches

Vanilla teleporter pads can be data driven: the destination lives in the string, so a server needs no polling or mod to move players. The local space step is the part that is easy to get wrong. See containers, fixtures and teleporters (see `systems/containers-and-fixtures.md`), books and boards (see `systems/books-and-boards.md`) and save strings (see `systems/save-strings.md`).

## What it needs

A browser. The output strings need a server that accepts string spawns.

## Status

Live as a hosted site at the time of our survey, by poi, from December 2023. The teleporter string is research only: generated, not run on a community server. Whether info board channels resolve without Alta's cloud is unknown.


---

# PoiString

File: `mods/poistring.md`

The original reverse engineered save-string codec, in C#.

- Author: poi
- Kind: library
- Platform: PC
- Status: Discontinued
- Repository: none public

## What it does

PoiString was the first codec for ATT save strings: it reads a string into a full prefab tree with typed components and writes it back. Friendly-Poistring is a companion repository from the same author. Later tools, including [att-string-transcoder](https://github.com/mdingena/att-string-transcoder), descend from this work.

## How it works

It is a C# library for net472, used by outside programs such as Poi's Township Toolbox. The description here rests on reading its source. It has about 36 typed component classes, a 157 entry component hash table, a catalog of 1,097 prefabs, and passes unknown data through as raw bits so nothing is lost.

Format facts it gets right: integers are stored excess 2^31 (sign bit flipped); strings are byte swapped per 32 bit word; a `TimeSpan` has its halves swapped; child entities are framed by an exists bit; dead embedded entities are skipped.

The component hash algorithm is the most useful thing in it. A component's hash is the classic .NET string `GetHashCode` of the component's type name: two djb2 accumulators starting at 5381, xor with a shift of 5, result `h1 + h2 * 1566083941`. `LiquidContainer` gives 4179293747 and `LogicBoolSender` gives 1257282635. We re-checked it on eight known hashes. With it you can derive any component hash from a live type name instead of a table.

## What it teaches

Beyond the hash rule: `spawn string-raw` honours baked position and rotation, `spawn string <player>` does not; use slot hashes, never insert hashes; and a food container's `foodChunks` array must exist even when empty. See save strings (see `systems/save-strings.md`) and prefab data (see `reference/prefab-data.md`). It credits a second contributor for part of the reverse engineering.

## What it needs

.NET Framework 4.7.2.

## Status

Discontinued, from December 2021, by poi. Superseded by [att-string-transcoder](https://github.com/mdingena/att-string-transcoder) (171 components and 1,293 prefabs against 157 and 1,097). It parses the version trailer but never uses it, so its output is not complete for modern strings. Read it for the algorithms, use the transcoder for work.


---

# Portal Gun

File: `mods/portal-gun.md`

Portal gun and linked doorways for ATT servers.

- Author: VMan
- Kind: client+server
- Platform: PC
- Version: 0.2.5
- Status: Public release
- Repository: https://github.com/calebv2/Portal-Gun

## What it does

A handheld portal gun and a placeable pair of linked doorways (Portal Doorways). The two doors link automatically in both directions, show a live per-eye view of the other side, and let players and items walk through. There is one linked doorway pair per world scene. It is a PCVR mod: both the server and every client run it.

This description rests on reading its public source and README.

## How it works

The mod has a client DLL and a server DLL (`PortalGun-Client.dll` and `PortalGun-Server.dll`, each installed renamed to `PortalGun.dll`) and keeps a `modHashIds.json` file. It registers its prefabs `PortalGun`, `PortalDoorA` and `PortalDoorB` through [SyncLib](https://github.com/MrDuckTheFifth/SyncLib), which gives the item numbers. The native code is split into door, gate, gun, grip, passage, reach and shot visual classes, with art from a Unity 2020.3.23f1 project.

On the PC client it patches the `SmoothLocomotion` movement methods (`ApplyMovement`, `HandleTeleport`, `RepositionCharacter(float)`, `CheckForInfiniteFall`, `IsCloseToGround`) and `Pickup.EnsureBestGrabFound`. Views use a per-eye portal shader at 512x512, and the player's arm is sliced at the portal plane with `SkinnedMeshRenderer.BakeMesh` and `Renderer.forceRenderingOff`. Doorway frames sit on the Ground collision layer. The gun's trigger is read from `RawInput.SecondaryAxis`.

## What it teaches

- Place doors in open space with both destinations loaded, at least 2.5 m apart. Doors laid flat unlink.
- After long hops of about 100 m the server keeps old gates alive, which shows up as extra portals.
- Its movement patches take structs by value, which is the reason a Quest port cannot keep them. See Harmony on Quest (see `quest/harmony-on-quest.md`).

## What it needs

[MelonLoader](https://github.com/LavaGang/MelonLoader) and [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) 1.0.4 on the server and every client.

## Status

Public release 0.2.5 by VMan with public source. Quest players can use it through [Portal Gun Quest](https://github.com/TownshipHarbor/PortalGun); the Portal Gun case study (see `porting/case-studies/portalgun.md`) explains that port.


---

# Portal Gun Quest

File: `mods/portal-gun-quest.md`

Lets a Quest player use VMan's portal gun and the linked Portal Doorways on a server running Portal Gun 0.2.5 and SyncLib, beside PC players. Portals show a live view, items and players pass through.

- Author: Shadow
- Kind: quest port
- Platform: Quest
- Version: 0.1.1
- Status: Public release
- Repository: https://github.com/TownshipHarbor/PortalGun

## What it does

The Quest client half of VMan's [Portal Gun](https://github.com/calebv2/Portal-Gun). A Quest player can hold and fire the gun, see a live view through the doorways and walk or throw items through them, on the same server as PC players. The server keeps VMan's DLL unchanged. On a server without [Portal Gun](https://github.com/calebv2/Portal-Gun) the mod stays idle.

## How it works

The headset has no [SyncLib](https://github.com/MrDuckTheFifth/SyncLib), so the port answers [SyncLib](https://github.com/MrDuckTheFifth/SyncLib)'s connection message `18` itself: a postfix on `JoinServerPipeline.ConnectionApprovedByServer` sets a handler that only stores the JSON under a lock, and `OnUpdate` parses the keys and registers the gun, gate and two doors at the server's numbers. It refuses partial lists and unregisters on a server that lacks the keys.

The gun is a clone of donor item `19180` (`Handle Medium Straight`) with its own visual and collider. The gate and doors are built from scratch, with `NetworkPrefab.entity` and `NetworkEntity.prefab` linked by hand and the behaviour arrays filled, which [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) does on PC. Other hooks: a `SpawnManager.SpawnLocal` postfix, a `SmoothLocomotion.RepositionCharacter(float)` prefix and a `Pickup.EnsureBestGrabFound` prefix. Entity messages go through `MessageHandler.SetHandler`.

Art comes from `tools/bake.py`, which reads VMan's Unity YAML prefabs, OBJ meshes and PNG textures and writes a compressed `PGQ1` pack drawn with `SimpleStandard`. The portal view is one mono off-axis camera into a 384x576 `RenderTexture`, drawn only within 30 m and in view. Passage is per frame: the player's capsule must fit the portal, and the colliders behind entry and exit are leased with `Physics.IgnoreCollision`.

## What it teaches

- Never patch a method with struct parameters on Quest; VMan's four other movement patches became per-frame ticks.
- Never lift `standableMask`: the game's fall rescue teleports the player.
- Mark every mod-made asset `DontUnloadUnusedAsset`, or it vanishes when the player leaves a server.
- Check streamed objects for null every tick; chunk streaming re-spawns gates.
- `LayerMask.value` and `forceRenderingOff` have no code on Quest, and flatscreen has no main camera.

See the Portal Gun case study (see `porting/case-studies/portalgun.md`), assets on Quest (see `quest/assets-on-quest.md`) and Harmony on Quest (see `quest/harmony-on-quest.md`).

## What it needs

Server: VMan's [Portal Gun](https://github.com/calebv2/Portal-Gun) server DLL 0.2.5 and [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) 1.0.4. Headset: [LemonLoader](https://github.com/LemonLoader/MelonLoader). If [Repair Shop Quest](https://github.com/TownshipHarbor/RepairShop) is also installed, it takes message `18` and forwards it to this mod. If [SyncLib Quest](https://github.com/TownshipHarbor/SyncLib) is installed, it takes the message after both and forwards it to both.

## Status

0.1.1 is live on the Quest Download board with public source. 0.1.0 was verified live on a headset; 0.1.1 fixes unloaded assets and a null portal and is verified on a local test server.


---

# Prefab Loader

File: `mods/prefab-loader.md`

Saves and rebuilds groups of objects with positions and rotations: capture nearby, save, rebuild in place or anchored to a player, then move, turn, snap to ground or delete the tracked group.

- Author: Shadow
- Kind: launcher addon
- Platform: PC
- Version: 1.2.0
- Status: Public release
- Repository: https://github.com/Nyx12012/Prefab-Loader

## What it does

Prefab Loader is a [TavernKeeper](https://github.com/ModdingTavern/TavernLauncher) tab for whole builds rather than single objects. Capture Nearby grabs the objects around a player, Save Collection writes them with positions and rotations, and a collection can be rebuilt at its original coordinates or anchored to a player with an XYZ offset. Once rebuilt, the group is tracked: Move, Turn (about the world vertical), Snap to Ground, Delete All, or Untrack.

It opens files from [attprefabulator](https://github.com/edencomputing/attprefabulator) (`{header, prefabs[]}`), flat `[{name, string}]` lists and its own rows. It writes a flat list with extra `position` and `rotation` keys, so the stock Save & Load tab can still open its files.

## How it works

Everything goes through the server console. Rebuilding uses `spawn string`, which spawns in front of the player and sets the current selection, so `select rotate exact` and `select move exact` chain on with no id lookup; the new id comes free in the reply. When a source has no position the item spawns at the player instead. One step walker, `_run_steps`, backs every group operation so Stop and the progress counter work everywhere and an interrupted group stays tracked. Delete, Move and Snap cost two console calls per item, Rebuild three, Turn four.

Capture skips docked children (`ChunkingParent` not 0, they ride inside the parent's string) and the respawn point, landmark and player character prefabs. See save strings (see `systems/save-strings.md`) and spawning (see `server/spawning.md`).

## What it teaches

- Version rot. Older tools threw away the component version table after `|` in a save string, so old files decode with today's layouts and quietly fail to spawn. Fresh captures are immune; old files can be repaired with [att-string-transcoder](https://github.com/mdingena/att-string-transcoder). Log the server's reply on every failure.
- `select rotate yaw` is object-local and wrong for tilted items. Group turn computes the new euler angles itself and uses `rotate exact`. Unity's `Quaternion.Euler(x,y,z)` is Ry*Rx*Rz, and the identity for a pure world yaw doubles as a unit test of the whole quaternion code.
- Never destroy a selection you could not confirm. Keep every glyph inside the Basic Multilingual Plane, since Tk 8.6 breaks on others.

## What it needs

The [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) client and a console connection to a server with the `select` and `spawn` modules.

## Status

Public release, verified live.


---

# Quest member checker

File: `mods/quest-member-checker.md`

Offline proof that a Quest DLL calls only members that have code in the Quest build, builds no game type and uses no reflection on game types.

- Author: Shadow
- Kind: tool
- Platform: PC
- Status: Public source
- Repository: none public

## What it does

A Quest mod compiles against [Il2CppInterop](https://github.com/BepInEx/Il2CppInterop) proxy assemblies, and the proxies are generous: they contain members the shipped Quest build stripped, so a call can compile cleanly and still have no native code behind it on the headset. The member checker catches that and a handful of other headset-only failures before a DLL leaves the PC. It prints `ALL GREEN` (exit 0) or `N FAILURE(S)` (exit 1) with one line per problem, for example `<where> calls <key>: no code for it in the Quest build`.

The checker is per port: each port keeps its own copy as `check\Check.cs`, built as a .NET 8 exe named `<Port>QuestCheck`, with its own allow-list.

## How it works

Usage is `<Port>QuestCheck <Quest.dll> <Il2CppAssemblies dir> <LemonLoader net8 dir> <dump.cs>`. An `AssemblyLoadContext` subclass resolves references from the proxy and net8 folders (later copies also from the mod's own folder, so a library sitting beside it resolves). The tool then uses ordinary .NET reflection on the mod and walks the raw IL of every method body, with an opcode table built from `System.Reflection.Emit.OpCodes`.

The checks:

- `MelonGame` is `("Alta", "Att_Quest")`, the headset's name, and the `MelonInfo` version is a plain `x.y.z`.
- Every `newobj` or `newarr` of a game-side type is on a per-port allow-list. `Activator.CreateInstance`, `Array.CreateInstance` and `GetUninitializedObject` are flagged. Constructing a game type through a proxy ends in a native exit.
- Every non-generic game or Unity member the mod calls has code in the Quest build. The [Il2CppDumper](https://github.com/Perfare/Il2CppDumper) `dump.cs` parser records `Class::Method` only when the line before it is `// RVA: 0x...` (a real body) or carries `Slot:` (virtual), plus fields. A getter or setter passes on a field of the same name. A short list of proven stand-ins (`GetIl2CppType`, `UnityEngine.Object::op_Implicit` and two delegate conversions) passes. In the [CustomRecipesAPI Quest](https://github.com/TownshipHarbor/CustomRecipesAPI) copy the two delegate conversions are `Alta.Networking.SerializeConnectionMethod::op_Implicit` and `Alta.Networking.ConnectionEventHandler::op_Implicit`, and the construction allow-list is just `new Il2CppReferenceArray<T>` from a pointer, `new UnityEngine.Color` and `new UnityEngine.Vector3`.
- From the [CustomRecipesAPI Quest](https://github.com/TownshipHarbor/CustomRecipesAPI) copy on: no reflection on game types (`GetField`, `GetMethod`, `GetValue`, `SetValue`, `MethodBase.Invoke`, `AccessTools.*`, generic `Object.Instantiate`, `ScriptableObject.CreateInstance` except its `Il2CppSystem.Type` overload) and no managed `is` or `as` on a game type, because a proxy object has its declared type and needs `TryCast`.
- Port-specific resource checks, such as the magic header of an embedded art pack.

Generic calls are listed rather than judged, for a hand check against the dump.

A port that builds meshes, textures and materials at run time needs a wider construction allow-list. The [Portal Gun Quest](https://github.com/TownshipHarbor/PortalGun) copy allows `new UnityEngine.GameObject`, `Mesh`, `Texture2D`, `Material` and `RenderTexture`, value structs such as `Vector3`, `Quaternion` and `Rect`, `Il2CppStructArray<T>`, and `Il2CppReferenceArray<T>` only when wrapped from a pointer (an array made by `Il2CppSystem.Array.CreateInstance`). No game class constructor is on the list.

## What it teaches

Compiling against the proxies proves almost nothing about Unity calls. Stripped members found by these offline checks (this one and quest-dumpcheck together) include `UnityEventBase.SetPersistentListenerState`, the `TextMesh` setters and the Perlin noise function. The checker asks whether native code exists by name; quest-dumpcheck asks whether the member exists in the real metadata with the right signature. Run both. Allow-lists stay per port, because what a port may legitimately construct differs.

See IL2CPP rules (see `quest/il2cpp-rules.md`), testing Quest mods (see `quest/testing-quest-mods.md`), the porting toolkit (see `porting/toolkit.md`) and the Quest trap list (see `quest/quest-traps.md`).

## What it needs

The .NET 8 SDK, the generated proxy assemblies, [LemonLoader](https://github.com/LemonLoader/MelonLoader)'s `net8` folder and an [Il2CppDumper](https://github.com/Perfare/Il2CppDumper) `dump.cs` of the same Quest build.

## Status

A gate in Quest port builds. No separate release: the public version is `tools\membercheck` in the porting toolkit (see `porting/toolkit.md`), with its allow-list in a file instead of in the code.


---

# quest-dumpcheck

File: `mods/quest-dumpcheck.md`

Checks that every type and member a built Quest mod references in a proxy assembly really exists in the Quest metadata.

- Author: Shadow
- Kind: tool
- Platform: Quest
- Status: Public source
- Repository: none public

## What it does

A Quest mod compiles against [Il2CppInterop](https://github.com/BepInEx/Il2CppInterop) proxy assemblies. A clean compile proves less than it seems: the proxies carry [Il2CppInterop](https://github.com/BepInEx/Il2CppInterop)'s unstripped copies of Unity methods that the Quest build of ATT dropped. Code that calls one builds fine and fails on the headset. This tool checks a built Quest mod against the real Quest metadata and lists every reference that is not there.

## How it works

It is a small .NET 8 console program using `System.Reflection.Metadata`, with no packages. It takes three folders:

```powershell
dotnet run -c Release -- <mod.dll> <QUEST_DUMP>\dump\DummyDll <port>\lemon\Il2CppAssemblies
```

First it indexes every type in the [Il2CppDumper](https://github.com/Perfare/Il2CppDumper) `DummyDll` output, which is the real metadata of the Quest build: names, base types, interfaces, fields and methods with their parameter types. Then, for every type the mod references from a proxy assembly, it maps the proxy name back (`Il2CppSystem.` to `System.`, `Il2CppAlta.` to `Alta.`, a bare `Il2Cpp.` prefix stripped) and requires the type. For every member reference it requires a field by name, or a method with the same name, generic arity and parameter types, searching base types and interfaces. A miss prints `MISSING METHOD Type::Name(params)` followed by the overloads that do exist.

Allowances cover what [Il2CppInterop](https://github.com/BepInEx/Il2CppInterop) adds: the `(IntPtr)` constructor, `GetIl2CppType` checked as `GetType`, a getter or setter that stands for a field of the same name, and proxy array types read as plain arrays. The last line is `N members found, M missing, K proxy types referenced`; exit 0 means nothing is missing.

## What it teaches

- Never trust a compile against proxies for Unity calls. `SetPersistentListenerState` and the `TextMesh` setters are known stripped members that compile fine.
- It checks existence and signatures, not memory layout. It complements the per-port Quest member checker, which asks whether native code exists for each member.

See testing Quest mods (see `quest/testing-quest-mods.md`) and the port review checklist (see `porting/checklist.md`).

## What it needs

The .NET 8 SDK and an [Il2CppDumper](https://github.com/Perfare/Il2CppDumper) dump of the Quest build.

## Status

Working tool, run on Quest port builds. It has no repository or release of its own; it ships as `tools\dumpcheck` in the Quest Port Kit on the porting toolkit (see `porting/toolkit.md`).


---

# QuestBundle

File: `mods/questbundle.md`

Marks a PC asset bundle for Android and proves every object is unchanged; refuses bundles that need a real Android rebuild.

- Author: Shadow
- Kind: tool
- Platform: PC
- Status: Public source
- Repository: https://github.com/TownshipHarbor/MetalHandleMoulds

## What it does

Many PC mods ship a Unity asset bundle, built for StandaloneWindows64. The Quest build will not load it: the bundle is marked for the wrong platform, and some of its data is in formats only a desktop GPU reads. QuestBundle turns such a bundle into one marked for Android, without opening Unity, when that is safe, and refuses when it is not. No bundle it produced has been loaded on a headset yet.

It was written for the Quest ports of [MetalHandleMoulds](https://github.com/CG-Nik/MetalHandleMoulds) and [SyncLib](https://github.com/MrDuckTheFifth/SyncLib), and ships as `tools/questbundle` inside the public source of [MetalHandleMoulds Quest](https://github.com/TownshipHarbor/MetalHandleMoulds) and [SyncLib Quest](https://github.com/TownshipHarbor/SyncLib).

## How it works

A .NET console tool on [AssetsTools.NET](https://github.com/nesrak1/AssetsTools.NET) 3.0.0. It runs on the PC.

`QuestBundle <PC bundle> <Android bundle out>` loads the bundle, accepts Unity `2020.3.23f1` only (the game's version), and rewrites `Metadata.TargetPlatform` in each assets file from 19 (StandaloneWindows64) to 13 (Android). It repacks the result with LZ4, then loads the original and the copy in two separate managers and compares them object for object, so the only change is the platform field. It refuses any bundle that holds per-platform data: textures, shaders, materials, audio and streamed resources. AssetBundle, MonoBehaviour, MonoScript and Mesh objects are portable this way.

`QuestBundle --embedded <dll> <resource name> <bundle>` checks that a built DLL embeds exactly that bundle as a resource, so the port's build can prove the DLL carries the converted file and not the PC one.

The [SyncLib Quest](https://github.com/TownshipHarbor/SyncLib) copy is a variant. [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) loads workshop bundles that contain textures, so instead of refusing textures this version decodes DXT1 and DXT5 (texture formats 10 and 12) into uncompressed RGBA32, drops the mip chain, reads image data from the bundle's resource stream when it lives there, and moves it inline. Textures already uncompressed are kept. Since texture objects change, this variant has no object-for-object proof. Any other texture format stops the tool with a message to rebuild the bundle for Android in Unity.

## What it teaches

Only a few object kinds differ per platform. A bundle of meshes and scripts is the same bytes on both, apart from one header field. Textures, shaders, materials and audio need a real Android build from the Unity editor (`BuildPipeline.BuildAssetBundles` with `BuildTarget.Android`), with the DXT decode as a narrow exception for simple textures. The Quest build also has no `AssetBundle.LoadFromStream`, so write the bundle to a file and load it from there.

More on assets on Quest (see `quest/assets-on-quest.md`), the porting toolkit (see `porting/toolkit.md`) and the Metal Handle Moulds (see `porting/case-studies/metalhandlemoulds.md`) and SyncLib (see `porting/case-studies/synclib.md`) case studies.

## What it needs

The .NET SDK and [AssetsTools.NET](https://github.com/nesrak1/AssetsTools.NET). The input bundle must come from the game's Unity version.

## Status

Public source inside the two ports' repositories, no separate release. It runs in both ports' builds. Both ports are verified on a local test server; neither is verified live on a headset yet.


---

# QuestForest

File: `mods/questforest.md`

Builds the PC overworld's Forest (birch, ash, redwood, walnut woods, paths, rivers, waterfalls, creatures, camps) on the Quest map for PC and Quest players together. The server generates once and saves the seed; players download it while joining.

- Author: Shadow
- Kind: client+server
- Platform: PC+Quest
- Version: 1.0.0
- Status: Public release
- Repository: https://github.com/Nyx12012/QuestForest

## What it does

The Quest map has none of the PC overworld's procedural Forest: no birch, ash, redwood or walnut woods, no river, waterfall or Hebios camps. QuestForest puts it back on a Quest-map server for everyone on it, PC and headset alike. Every client needs the mod. A player without it is turned away during the join with a short reason that says where to get it, instead of the game's generic error. The server owner gets `forest status` (with counts of players let in and turned away), `forest entrance` and `forest headset-reach`.

## How it works

There are two DLLs: `QuestForest.dll` for the server and PC clients, and `QuestForest.Quest.dll` for the headset. No meshes, textures or code from the game ship with it. About 200 KB of embedded data (505 objects: scene components, presets, river and foam prefabs, references by name) describes the Forest's setup, and every asset it points at already exists in the Quest build.

- The build runs in a prefix on `NetworkScene.Initialize`. The Forest and its atmosphere are appended to `NetworkScene.Embedded` as entities 4162 and 4163. Scene sync works by embedded index, so server and client must append in the same order.
- The game's own `ForestGenerator` bootup and join steps are never registered in this build. A postfix on `ForestGenerator.InitializeAsServer` queues both. The server generates once, saves the seed and reuses its caches after a restart.
- Clients never generate. They download the Forest caches from the server's web server on TCP 1761 (`/cache/`) and build each chunk's static content from the seed.
- A prefix on `AudioManager.DisableSound` keeps the sound sets a headless server would otherwise drop.
- The headset fills objects with `JsonUtility.FromJsonInternal`, because `FromJsonOverwrite` is stripped on Quest. It hooks `Execute` on all four Forest instruction types to bake platform parts at spawn, copy foliage materials so cards cut cleanly at shader LOD 250, and switch off impostor renderers, whose textures are placeholders on Quest.
- A prefix and postfix on `OptimisedChunkLoader.GetChunksToLoad` widen a headset player's load box to 100 m and the unload box to 160 m while they stand in the Forest. Outside it the stock box applies.
- The join check appends mark `0x51465231` to the join request, and a server join step refuses clients without it with code 1000, which the client does not retry.

## What it teaches

Most of the Quest construction rules in this handbook came out of this mod: never `new` a game type, look types up with `Assembly.GetType` per assembly, and cast to `Component` before calling `.gameObject`. See IL2CPP rules (see `quest/il2cpp-rules.md`), assets on Quest (see `quest/assets-on-quest.md`) and the forest and overworld case study (see `quest/forest-and-overworld.md`).

> **Trap: Failed join prerequisites, then lag and disconnects**
>
> **Cause.** Players cannot reach TCP 1761, so the cache download fails and the game retries the whole join up to 24 times.
>
> **Rule.** Forward TCP 1761 as well as the game port. A tunnel that carries only the game port will not work.
>
> **Check.** Server log shows `Success : False` for the Forest cache. See join triage (see `hosting/join-triage.md`) and ports (see `reference/ports.md`).

## What it needs

A server on the Quest map (`/questScene`) running [TavernLib](https://github.com/ModdingTavern/TavernLib). [MelonLoader](https://github.com/LavaGang/MelonLoader) on PC clients, [LemonLoader](https://github.com/LemonLoader/MelonLoader) on the headset. Headsets get the mod from the Quest Download board.

## Status

Released as 1.0.0: a public repository with a release for the server and PC, and the headset half on the Quest board. The README's licence line reads "All rights reserved", so the source is public to read but not licensed for reuse. Verified on real headsets and on a community-hosted server running the public build.


---

# questlint

File: `mods/questlint.md`

Static rules for Quest DLLs, each one a failure that is known to break a mod on a headset.

- Author: Shadow
- Kind: tool
- Platform: PC
- Status: Public source
- Repository: none public

## What it does

questlint reads a built Quest DLL on the PC and reports the mistakes that only show up on a headset, as a JSON list of findings with an `errors` count. Every rule exists because a headset run failed on it once. It runs as a gate in Quest port builds, beside the Quest member checker.

It exits 1 when `errors` is above zero. A second mode hands a PC DLL to the public QuestPortCheck; that path passes no game `Managed` folder, which the public checker requires, and has not been tried.

## How it works

Python with dnfile and dncil: a metadata and IL scan plus byte searches for attribute blobs and strings. It never loads the DLL. Rules only apply to DLLs that reference an `Il2Cpp*` assembly or `Il2CppInterop.Runtime`.

| Rule | Level | What it catches |
|---|---|---|
| `melon-game` | error | `MelonGame` still names `A Township Tale`; the Quest game is `Att_Quest`, so the mod is skipped as incompatible |
| `injected-override` | error, or check | a mod class derived from a game type overrides a virtual method taking `bool` or `string`; ClassInjector reads those as Il2CppSystem types and the override never binds |
| `constructs-game-type` | error | `newobj` of a game type, of `Il2CppReferenceArray`, or of `StreamWriter`/`StreamReader`; constructing a game type through a proxy ends in a native exit |
| `missing-generic` | check | `FromResult` on an Il2Cpp type, or `TaskCompletionSource` next to `Il2CppSystem`; IL2CPP keeps only generic instantiations the game itself used |
| `standard-shader` | error | the string `"Standard"` near `Shader.Find`; the built-in Standard shader draws black on Quest |

`injected-override` drops to "check" when the DLL contains `VirtualInvokeData` or `UnityVersionHandler`, meaning it writes its vtable entries itself, as TavernEssentials Quest does. Attribute types, delegates and the game's API data transfer models are exempt from `constructs-game-type`.

## What it teaches

Separate "error" from "check". Some patterns are wrong unless the mod has done the hard thing on purpose, and a lint that cannot tell the difference gets ignored. Known false positive: `"Township Tale/Cheap/SimpleStandard"`, the replacement for Standard, ends in `Standard` and trips the shader rule.

The fixes behind each rule: reuse or clone an instance the game made instead of `new`, write the vtable entry yourself for `bool` or `string` overrides, build pending tasks through the game's `AsyncTaskMethodBuilder<T>`, and use `Township Tale/Cheap/SimpleStandard`. See IL2CPP rules (see `quest/il2cpp-rules.md`), Harmony on Quest (see `quest/harmony-on-quest.md`), assets on Quest (see `quest/assets-on-quest.md`) and testing Quest mods (see `quest/testing-quest-mods.md`).

## What it needs

Python 3 with dnfile and dncil.

## Status

Used in Quest port builds. It is clean on several of our Quest mods and flags only the expected "check" items on others. No separate release: the public version is `quest_lint.py` in the porting toolkit (see `porting/toolkit.md`).


---

# QuestLogin

File: `mods/questlogin.md`

Remembers the player's name and logs in before Registration loads, straight to the main menu; a Log out row switches names.

- Author: Shadow
- Kind: quest mod
- Platform: Quest
- Version: 0.1.3
- Status: Public release
- Repository: none public

## What it does

The Quest build does not restore a saved session at start, so without help a player types their name on the Registration screen every time. QuestLogin remembers the name and logs in before Registration loads, so the game goes straight to the main menu. A Log out lever on the Mods board lets the player switch to another name. If a login fails, the reason appears on the Registration screen instead of a silent stall.

## How it works

It is a [LemonLoader](https://github.com/LemonLoader/MelonLoader) mod with two main Harmony patches on the game's login code:

- a skip prefix on `LoginManager.AutoLoginAsync` that calls `LoginAsync(storedName, ...)`, the same path the console `login` command uses;
- a postfix on `ProcessSuccessfulLogin` that stores the name.

Logging in before `LoginScreenManager.Awake` matters: Registration unhooks the game's normal startup actions when it loads, while a login that lands first goes on to the menu. A failed login's reason is written into the active `Generic Error` text renderer in Registration's Quest popups. The Quest main menu has no logout control, so the mod adds a `[QuestLogin] LogOut` preference, shown as a lever on the Mods board of TavernEssentials Quest; switching it on forgets the stored name and calls `LoginManager.Logout`, which loads Registration.

## What it teaches

- Do not read `task.Result` on the game's login task: it throws even on a good login.
- Names can carry a trailing no-break space, and Java's `trim` does not remove it. Trim it yourself on both sides of any boundary you control.

See the Quest build (see `quest/the-quest-build.md`) and joining community servers from Quest (see `quest/joining-community-servers.md`).

## What it needs

[LemonLoader](https://github.com/LemonLoader/MelonLoader) on the community Quest build.

## Status

Public release, version 0.1.3. It is a plain package, so every headset on the community Quest build gets it (see delivering mods (see `quest/mods-board.md`)). The source is not public.


---

# QuestOverworld

File: `mods/questoverworld.md`

Lets Quest players join a server running the PC overworld map: the headset loads the PC map's order and Forest and plays by the server's PC rules (trials, Metal Bow, Spyglass, gem alloys, full populations). PC players need nothing.

- Author: Shadow
- Kind: client+server
- Platform: Quest
- Version: 0.1.0
- Status: Public release
- Repository: https://github.com/Nyx12012/QuestOverworld

## What it does

A stock headset only joins Quest-map servers. With QuestOverworld on the server and on the headset, a Quest player can join a normal PC overworld server, Forest included, and play by that server's PC rules. PC players on the same server keep the stock game and install nothing. Headsets without the mod are turned away with a reason. It needs no new APK.

## How it works

The headset's Quest map and the PC overworld are the same world in almost every respect: the same terrain, the same streamed chunk content in all 4096 chunks, and 4162 embedded scene entities on both sides. The differences are the entity order, four managers with different hashes, the missing Forest, and two chunks (32-32 and 32-33) whose static content the headset skips.

Server half (`QuestOverworld.dll`, active only on `Overworld Chunked`):

- A postfix on [TavernLib](https://github.com/ModdingTavern/TavernLib)'s `ServerListingPayload.FromConfig` lists the server as `quest: true`, so it shows on the headset's server board. Setting `[QuestOverworld] ListForHeadsets`, default true.
- A prefix on `CheckIfPlayerIsAllowed` and `CheckIfPlayerIsAllowedCustom` adds PC to a Quest-only join target on the overworld. The server's own Target never gets the Quest bit, because that would turn on simple-server rules for everyone.
- A join check requires mark `0x514F5731` from headsets only (`PlayerMode` 40). PC players pass untouched.

Headset half (`QuestOverworld.Quest.dll`): before `NetworkScene.Initialize`, it checks an embedded row table against the live scene. On any mismatch it changes nothing and logs that the join will desync. Otherwise it rebuilds `NetworkScene.Embedded` in the PC map's order, gives the four managers the PC hashes, builds the Forest with [QuestForest](https://github.com/Nyx12012/QuestForest)'s builder and data, and unskips the two chunks. Everything waits for the server's marker.

## What it teaches

Headsets on the community Quest build list only servers whose listing says `quest: true`, so the server half works at the listing level. Never send platform `PC|Quest`, because `PlayerChunkManager.SetLoader` then picks no chunk loader and the join stalls. See joining community servers (see `quest/joining-community-servers.md`) and the forest and overworld case study (see `quest/forest-and-overworld.md`).

## What it needs

[TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.3 or newer on the server. Older versions send no `quest` field, so headsets never see the server. The server must be listed with no password. The headset half comes from the Quest Download board and needs [LemonLoader](https://github.com/LemonLoader/MelonLoader). The headset half of [QuestPCContent](https://github.com/Nyx12012/QuestPCContent) is recommended, because PC rules spawn combat trials that draw black on a stock headset.

## Status

Released as 0.1.0 under MIT. Verified live on a real headset: join, walking, frame rate and the Forest entrance. Not yet measured: the frame cost with a full PC population plus the Forest.


---

# QuestPCContent

File: `mods/questpccontent.md`

Gives Quest players on Quest-map servers the PC content the game's Quest server mode removes: combat trials at cave layers 20/40/60 (drawn properly on the headset), Metal Bow and Spyglass loot, full reward pages, birch repair boxes, gems for alloys, full creature populations, PC console rules.

- Author: Shadow
- Kind: client+server
- Platform: Quest
- Version: 1.0.0
- Status: Public release
- Repository: https://github.com/Nyx12012/QuestPCContent

## What it does

When a server runs the Quest map, the game switches on its simple-server mode. That mode replaces combat trials with plain cave layers, drops Metal Bow and Spyglass from loot, draws reward pages from a shorter list, makes repair boxes take oak instead of birch, unlocks alloys without gems, halves creature populations and locks some console modules. QuestPCContent undoes each of these behind its own switch: `Trials`, `PCLoot`, `PCRewards`, `BirchRepairBoxes`, `GemAlloys`, `FullCreatures` and `PCConsole`. Switches live under `[QuestPCContent]` in the preferences file or are set with `questpc switch <name> <on|off|auto>`. `BirchRepairBoxes` defaults to auto, which means on when [QuestForest](https://github.com/Nyx12012/QuestForest) runs, since the Forest is the only birch source on the Quest map. The console also gets `questpc status` and `questpc trial <players> <20|40|60>`.

## How it works

The server half keeps the game's `IsSimpleServer` flag on, because headsets still need two of its effects: far-away player markers and the explosion boulders. Instead it rewrites each of the 11 content checks it undoes. A Harmony transpiler swaps the method's single `INetworkScene.get_IsSimpleServer` call for `Sites.Read(scene, siteIndex)`, which returns the real flag unless that feature's switch is on. The transpiler asserts that it found exactly one read, and leaves the method alone otherwise. The boot log reports how many sites patched.

Cave layer kinds are recorded in the save. The game's `CaveLayerManager.layerPrefabs` is read on load but never written, so a postfix on the save writes it. An existing plain layer at 20, 40 or 60 stays plain, so the trial exit still meets the next layer's entrance. `save wipecaves` resets the records.

The headset half converts opaque `Standard` materials to `Township Tale/Cheap/SimpleStandard` in place when a trial chunk initializes. At the headset's shader LOD of 250, `Standard` has no multiview programs and draws black. The join check asks only headsets for mark `0x51504331`.

## What it teaches

A switch per site beats one global switch, which would only pick between two bad states. Trials draw black because of `Standard` at shader LOD 250, and raising the global LOD breaks foliage. See PC content on Quest (see `quest/pc-content-on-quest.md`), assets on Quest (see `quest/assets-on-quest.md`) and caves, domains and custom worlds (see `systems/caves-domains-islands.md`).

## What it needs

[TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.3 or newer on a `/questScene` server. The headset half comes from the Quest Download board on [LemonLoader](https://github.com/LemonLoader/MelonLoader) and also helps on [QuestOverworld](https://github.com/Nyx12012/QuestOverworld) servers. [QuestForest](https://github.com/Nyx12012/QuestForest) is optional and only drives the birch auto switch.

## Status

Released as 1.0.0 under MIT. The Quest half's source is not public. Verified on real headsets in the Wyrm Trial at layer 20, with no frame cost. Still unseen on a headset: the Turabada and Mini Dungeon trials, a trial fight, the Spyglass and the bow.


---

# QuestPortCheck

File: `mods/questportcheck.md`

One-command triage of a PC mod DLL into blocker / rewrite / risk / info for a Quest port.

- Author: Shadow
- Kind: tool
- Platform: PC+Quest
- Status: Public source
- Repository: none public

## What it does

Point it at a PC [MelonLoader](https://github.com/LavaGang/MelonLoader) mod for ATT and it tells you what will not carry over to the Quest build, sorted by how bad it is, before you start a port. It reads metadata and IL only and never loads or runs the DLL.

## How it works

It is a Python script built on [dnfile](https://github.com/malwarefrank/dnfile) and [dncil](https://github.com/mandiant/dncil):

```powershell
pip install dnfile dncil
python port_check.py MyMod.dll --managed "<GAME_DIR>\A Township Tale_Data\Managed" --quest-assemblies <LemonLoader Il2CppAssemblies folder>
```

`--managed` is your own PC install's `Managed` folder. `--quest-assemblies` is optional; with it, every game type and member the mod uses is also checked against the Quest proxies (global types appear as `Il2Cpp.X`, namespaced ones as `Il2CppNs.X`). Exit 0 means it is already a Quest build or nothing was found, 1 means findings, 2 means the DLL or a folder could not be read.

It has 29 rules in four groups:

- **Blockers:** libraries that need their own Quest build, types or members missing on Quest, game attributes such as the console's `[Command]` on mod code (the game builds its registries from its own native metadata), managed subclasses of game classes, game interfaces implemented by mod types, transpilers (Quest has no IL), patch targets missing on Quest.
- **Rewrites:** game delegates made from mod methods, signatures that cross as `Il2CppSystem` types, mod Unity components that need class injection and an `IntPtr` constructor, reflection on game types by name.
- **Risks:** per-frame callbacks, patches on getters, setters, small methods (24 bytes of IL or less), generic methods or state machines, which IL2CPP may inline or rename.
- **Info:** reference renames, the target framework, server-only code that needs no port, unreadable bodies.

### Reading the report

`--managed` must hold `Root.Township.dll`, or the tool stops with exit 2 and asks you to point it at the game's `Managed` folder. The first line names the DLL from its `MelonInfoAttribute` and `TargetFrameworkAttribute`: `<file>: <MelonInfo name> <version> by <author> (<TargetFramework>)`. If the DLL already references an `Il2Cpp*` assembly it prints "Quest (IL2CPP) build already ... Nothing to port." and exits 0. Otherwise a summary follows, either `PC build: needs a Quest port. N blockers, N rewrites, N risks.` or `PC build with nothing found that blocks a port: rebuild it against the Quest assemblies.`, then the findings under BLOCKERS, REWRITES, RISKS and INFO, each with up to four `in <method>` locations and "and N more".

How it judges a member:

- Each assembly the mod references is classed: the mod itself, the loader (`MelonLoader`, `0Harmony`, `Mono.Cecil`, `MonoMod.RuntimeDetour`, `MonoMod.Utils`, `Il2CppInterop.Runtime`, `Il2CppInterop.Common`), the runtime (`mscorlib`, `netstandard`, `System`, `System.*`, `Microsoft.*`, `Mono.*`), the game (anything `UnityEngine*` or `Unity.*`, or any DLL in `--managed`), and everything else is a library that needs its own Quest build.
- Proxy type names are compared with a leading `Il2Cpp.` taken off, or a leading `Il2Cpp` when a capital letter follows it, and a game assembly's Quest name is `Il2Cpp` plus its PC name, while Unity assemblies keep theirs. The INFO line per reference says which: `reference <ref> is Il2Cpp<ref> on Quest` or `keeps its name on Quest (a wrapper there)`.
- A member is looked up on its type, then on base types and interfaces up to depth 12, also across the mod's other game assemblies. A PC field matches a Quest property of the same name, because [Il2CppInterop](https://github.com/BepInEx/Il2CppInterop) exposes fields as properties; `get_`/`set_` match a property and `add_`/`remove_` an event. Constructors are never judged. Members it cannot find on PC either are counted in `N game members not found in the PC assemblies either; not judged`, never reported as missing.
- The signature rewrite fires only for a member the code really uses whose signature carries arrays, `object` or one of `System.Collections.*`, `Action`, `Func`, `Predicate`, `Comparison`, `EventHandler`, `Delegate`, `MulticastDelegate`, `Type`, `IO.Stream`, `MemoryStream`, `BinaryReader`, `BinaryWriter`, `Task` or `ValueTask`.
- Reflection calls (`Type.GetField` and its relatives, `Assembly.GetType`, the usual `AccessTools` look-ups such as `Field`, `Method`, `Property`, `Constructor` and `TypeByName`, and `Traverse.Create`, `Field`, `Property` and `Method`) are tied to a type by the last `ldtoken` before the call. A game type gives the "reflects on a game type by name" rewrite; a string or a type chosen at run time gives "reflection by name, check it doesn't reach a game type".

[HarmonyX](https://github.com/BepInEx/HarmonyX) targets come from `[HarmonyPatch]` on the class and on the method, merged with the method winning (first `System.Type` argument is the type, first string the method name, first enum the `MethodType`). A manual `harmony.Patch(AccessTools.Method(typeof(X), "Name"))` is caught through the reflection scan when the same method also calls `Harmony.Patch`. A patch class with `TargetMethod` gets an INFO line asking you to check that target by hand. Besides the risks above, a target named `Update`, `FixedUpdate`, `LateUpdate` or `OnGUI` gives `patches <X>, which runs every frame`. The INFO group also has `N method bodies couldn't be read and weren't checked` when any were skipped, and `patches N game methods: <list>` when it found a target.

## What it teaches

- On big DLLs [dnfile](https://github.com/malwarefrank/dnfile)'s resolved properties stall for minutes; reading raw `*_Index` and `*_CodedIndex` values with `clr_lazy_load=True` keeps a run to seconds.
- A server half needs no port: the report flags it so you can ignore it.
- On a typical client and server mod it found 2 blockers (console attributes in the server half), 12 rewrites and 1 risk.

The method is in porting PC mods to Quest (see `porting/index.md`), a port, step by step (see `porting/step-by-step.md`) and the porting toolkit (see `porting/toolkit.md`).

## What it needs

Python 3.9 or newer with [dnfile](https://github.com/malwarefrank/dnfile) and [dncil](https://github.com/mandiant/dncil), the PC game's `Managed` folder, and optionally the Quest proxy assemblies that [LemonLoader](https://github.com/LemonLoader/MelonLoader) generates.

## Status

Public source, no release. It has no repository of its own: it is the `port_check.py` in the Quest Port Kit on the porting toolkit (see `porting/toolkit.md`).


---

# QuestVoice

File: `mods/questvoice.md`

Proximity voice on the Quest build that talks to both PC voice mods (TavernVoice 2 and CVC 1.0.8): players within 50 m, name board mic icons, moving mouths, echo guard, settings on the Mods board.

- Author: Shadow
- Kind: quest mod
- Platform: Quest
- Version: 0.2.1
- Status: Public release
- Repository: none public

## What it does

Headset players hear and are heard by players within 50 m on servers running either PC voice mod, [TavernVoice](https://github.com/Nyx12012/TavernVoice) 2 or [CircuitsVoiceChat](https://github.com/CircuitLord/CircuitsVoiceChat) 1.0.8. Voice is on by default and voice activated. The wrist menu's mic button toggles it, and the main menu's Mods board holds the settings: voice on or off, microphone, volume, mic sensitivity, headphones and playback. Name boards show a microphone after the name: green while speaking, a red slash for muted, an orange slash for no mic. The slashes show on [TavernVoice](https://github.com/Nyx12012/TavernVoice) servers only. Other players' mouths move while they talk. An echo guard holds the mic shut while others speak unless you clearly talk over them, which matters when the headset plays through its speakers.

## How it works

Each join it negotiates the wire. It sends a [TavernVoice](https://github.com/Nyx12012/TavernVoice) session request on message type 36 a few times. A session answer means [TavernVoice](https://github.com/Nyx12012/TavernVoice), while type 30 voice or 10 s of silence means CVC. On an older community Quest build the [TavernVoice](https://github.com/Nyx12012/TavernVoice) path is not available and it stays on CVC.

- `Core` holds the protocols, Opus settings, voice detection, gain control, jitter buffer and echo gate, and uses no game types, so its logic can be tested on a PC.
- The microphone is AAudio on its own thread and does capture only. Encoding happens in the game's update. Decoding runs on its own thread through the Opus decoder in the game's Wwise library, with Concentus in the game's update as the fallback.
- Playback goes through the game's Wwise with CVC's soundbank, one emitter per speaker at their head, fading out at 50 m.
- The [TavernVoice](https://github.com/Nyx12012/TavernVoice) relay socket is polled on the main loop, never on a receive thread. It is a plain .NET UDP `Socket`, connected and non-blocking.
- Icons come from a postfix on `NameBoard.Setup`, tinted with `Unlit/Color`. Mouths: while a remote player talks, it disables the game's `VoiceChatMouthController` and drives its animator directly.

## What it teaches

Under [LemonLoader](https://github.com/LemonLoader/MelonLoader), a Mono garbage collection started on a thread the game's collector does not stop can abort the game. Make no Mono garbage off the main thread, and poll sockets in update. See proximity voice (see `systems/proximity-voice.md`), IL2CPP rules (see `quest/il2cpp-rules.md`) and the Quest trap list (see `quest/quest-traps.md`).

## What it needs

[LemonLoader](https://github.com/LemonLoader/MelonLoader) on the headset and microphone permission. A server running CVC or [TavernVoice](https://github.com/Nyx12012/TavernVoice), or nobody hears anything. The [TavernVoice](https://github.com/Nyx12012/TavernVoice) path also needs a current community Quest build. The protocol and soundbank follow CircuitLord's [CircuitsVoiceChat](https://github.com/CircuitLord/CircuitsVoiceChat) (MIT). Concentus by Logan Stromberg is bundled inside the DLL.

## Status

Live as 0.2.1 on the Download mods board (see `quest/mods-board.md`), with no public repository. Verified live on a real headset on a CVC server: several speakers, no bad packets, moving mouths. The [TavernVoice](https://github.com/Nyx12012/TavernVoice) path is verified on a local test server against PC [TavernVoice](https://github.com/Nyx12012/TavernVoice), not yet on a headset.


---

# RedCrystals

File: `mods/redcrystals.md`

Recolours the world's crystals red.

- Author: Tetonis
- Kind: client mod
- Platform: PC
- Version: 1.2
- Repository: none public

## What it does

The blue crystals in the overworld turn red, including the glow they cast. It is a visual change on one PC only: other players see the normal crystals. The description comes from reading its release zip, which holds `RedCrystals.dll` and four PNG textures.

## How it works

It is a [MelonLoader](https://github.com/LavaGang/MelonLoader) client mod. It waits for `OnSceneWasLoaded("Overworld Chunked")`, then finds the crystal materials by exact name, `Crystals Dynamic_Atlas_m` and `CoalBed_LIT_m`, including their `(Instance)` variants, and swaps `mainTexture` and the `_EmissionMap` texture for its own red ones (a 1024 atlas and a 256 texture).

Crystals also light their surroundings, so it hunts point lights whose colour is close to the crystal blue, about `(0.007, 0.626, 1.0)`, and recolours them. Because the world streams in by chunk, it rescans periodically to catch crystals that loaded after the first pass.

## What it teaches

This is a complete recolour recipe: a scene gate, exact material names, both the albedo and emission textures, the matching lights, and a rescan for streamed content. Material names and the light colour must match exactly, and the rescan is what makes it hold up as the player moves. See lighting, post-processing and recolour (see `client/lighting-post-recolour.md`) for a data-driven version and graphics levers and performance (see `client/graphics-and-performance.md`) for the cost of periodic scans.

Reuse the technique, not the files: the textures are the author's art.

## What it needs

[MelonLoader](https://github.com/LavaGang/MelonLoader) on the PC client.

## Status

Version 1.2 by Tetonis, shared as a zip, not on GitHub.


---

# Repair Shop Quest

File: `mods/repair-shop-quest.md`

Quest players see and use VMan's standalone repair shop: put a worn tool in the intake, read the quote, pay coins, collect the repaired item, watch the animated workers.

- Author: Shadow
- Kind: quest port
- Platform: Quest
- Version: 0.1.1
- Status: Public source
- Repository: https://github.com/TownshipHarbor/RepairShop

## What it does

The Quest client half of VMan's [ATT Repair Shop Standalone](https://github.com/calebv2/ATT-Repair-Shop-Standalone). On a server running VMan's server DLL, a Quest player sees the shop, uses its intake, quote board, coin payment and collection docks, and watches the keeper and blacksmith work, beside PC players. Nothing changes on the server.

## How it works

It takes [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) message `18` on join with a `Priority.Last` patch, so its handler is set after [Portal Gun Quest](https://github.com/TownshipHarbor/PortalGun)'s, then forwards the JSON to [Portal Gun Quest](https://github.com/TownshipHarbor/PortalGun) because a connection has only one handler for that message. On a headset that also has [SyncLib Quest](https://github.com/TownshipHarbor/SyncLib), that port hooks later still (Harmony priority -1000), owns the message and forwards to both. After 20 seconds with no message it logs that the server lacks [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) or another headset mod took the message.

The prefab is rebuilt exactly as VMan's installer builds it: the first `Smelter` donates an ore dock, each new dock gets a fresh `PickupDock` with 14 fields copied, a hidden copy of Repair Box `3458` gives the payment tray, and 76 inner entities are embedded in VMan's order, because the client initialises embedded entities by index.

The handshake is the console command `repairshop ping <nonce>` sent through `CommandSync`, with feature pings for the work and animation streams. The server answers with hidden player messages that a prefix on `PlayerMessageDisplay.Display` swallows and routes. The quote board arrives as JSON in entity message `96`. Workers are clones of `PlayerLikeSpectralGhost` `57494` with the ghost look skipped. VMan's worker animation runs from a manager tick instead of injected components, with stand-ins for stripped members.

Art is baked offline by `tools/bake`, a .NET 8 tool using [AssetsTools.NET](https://github.com/nesrak1/AssetsTools.NET): it pulls the three UnityFS bundles out of VMan's release client DLL, decodes DXT, bakes atlas transforms into UVs and writes an `RSQ1` pack. The public source carries no art; whoever builds it bakes it from VMan's release. Labels use TextMeshPro, and static parts merge to about 20 draw calls.

## What it teaches

- `TextMesh` setters other than text, font and alignment are stripped; build TextMeshPro labels on an active object, then reparent.
- `PhysicsScene.OverlapBox`, `Bounds.SqrDistance`, `MaterialPropertyBlock.isEmpty` and `AnimatorStateInfo.shortNameHash` are unusable on Quest.
- Embedded entity order is part of the wire.

The Repair Shop case study (see `porting/case-studies/repairshop.md`) covers all of it, and the translation table (see `porting/translation-table.md`) lists the stand-ins.

## What it needs

Server: VMan's `Server/RepairShop.dll` 0.2.30 and [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) 1.0.4. Headset: [LemonLoader](https://github.com/LemonLoader/MelonLoader).

## Status

0.1.1 is on the Quest Download board with public source. Its logic is verified on a local test server through a PC twin of the port against VMan's real server DLL; it is not yet checked on a headset, so workers mid-job and the collect grab are unconfirmed in VR.

Version 0.1.0 could not move its workers on a headset. Its worker setup looked for `NavMeshAgent` components, the Quest build has no such class, and the lookup threw each time the mod updated a worker. Intake, quote, payment and collection did not run through that code. Version 0.1.1 compiles the lookup out of the Quest build, and the porting kit's `dumpcheck` reports no missing type for it. That the workers now move is built, not run: no headset has run 0.1.1 yet. The detail is in the case study (see `porting/case-studies/repairshop.md`).


---

# Satchel

File: `mods/satchel.md`

A small leather hip bag item crafted on the Crafting Deck.

- Author: Cheeto35
- Kind: client+server
- Platform: PC
- Version: 1.0.0
- Status: Public release
- Repository: https://github.com/Cheeto35/Satchel

## What it does

A belt bag worn on the hip. It holds four items in a 2x2 grid, weighs half as much as the normal bag and has a charm slot. Players craft it on a Crafting Deck from 2 leather rolls, 3 leather strips and 2 metal bits, with a hammer. The README credits other community members for the design, the model and coding references.

This description rests on reading its source, which is MIT licensed.

## How it works

The same DLL runs on the server and every client. It adds content at fixed numbers registered straight into the game's tables on every machine: prefab `52400` (a clone of the stock Bag `35324` trimmed to 13 embedded entities), item `52401`, recipe `52402` and glyph `52403`. Because each machine builds the bag itself, the server spawns it with the plain stock spawn message and every client looks `52400` up locally. There is no wire protocol of its own.

The source splits into `Core` (ids, layout, mesh file, recipe spec), `Game` (glyph, model, prefab, recipe, commands, hip fit) and `Model` (`Satchel.meshes` and the glyph PNG). The hip pose comes from a Harmony postfix on `PickupDock.GetPositioning`: on a hip slot it turns the bag to face out from the body, 20 degrees towards the back, and places its handle at offset `(0, 0.18, 0.1)` on the belt. A postfix on `PickupDockVisualSettings.Evaluate` keeps the hip slot's bubble hidden while it holds the satchel. A reflection walk removes references to deleted objects from the trimmed prefab's components.

## What it teaches

- Fixed hashes avoid writing a network protocol, but every client must build an identical shape: same sub-entities, order, hashes and behaviours. A client that differs desyncs.
- The item's own dock positioning alone does not give this pose; the postfix does.
- Fixed numbers are forever once a save holds them. See the hash registry (see `reference/hash-ranges.md`).

## What it needs

[MelonLoader](https://github.com/LavaGang/MelonLoader), with the same DLL on the server and every PC player. What a PC player without the DLL meets on a Satchel server (whether the join works, and what a satchel looks like to them) is not known.

## Status

Public release 1.0.0 by Cheeto35, MIT. Quest players can use it through SatchelQuest; the Satchel case study (see `porting/case-studies/satchel.md`) explains why the hip postfix could not survive the port.


---

# SatchelQuest

File: `mods/satchelquest.md`

Quest players craft, wear on the hip and use Cheeto35's leather satchel (4 slots, half a bag's weight) on servers running Satchel, interchangeable with PC players' bags.

- Author: Shadow
- Kind: quest port
- Platform: Quest
- Version: 1.0.2
- Status: Public release
- Repository: none public

## What it does

The Quest port of Cheeto35's [Satchel](https://github.com/Cheeto35/Satchel). A Quest player can craft the satchel on the Crafting Deck, wear it on the hip, store items in it and hand it to PC players, on a server running Satchel. A bag made by a Quest player is the same item as one made on PC. On a server without Satchel the mod does nothing harmful.

## How it works

Satchel has no wire protocol: every machine registers the same fixed numbers, and the server spawns with the stock message. So the headset builds the identical prefab `52400`, item `52401`, recipe `52402` and glyph `52403` from the Quest Bag `35324`, with the same 13 embedded entities in the same order. The original files stay close to Cheeto35's, with a `QuestNames.cs` of global usings and a `Plat.cs` for the lines that differ.

To prove the shape, the headset prints fingerprint lines for every sub-entity, crafting part, item field and recipe piece, and compares them with Cheeto35's server lines baked into the DLL. On any difference it registers nothing and says why.

Other changes for IL2CPP:

- Two `new` calls in the original (the hip `Item.CustomDockPositioning` and the recipe page's `Glyph.Positioning`) become copies of game-made instances.
- Cheeto35's reflection walk that drops references to deleted objects becomes an IL2CPP runtime field walk, because .NET reflection over a proxy does not see native fields.
- The hip pose comes from an injected `HipTick` MonoBehaviour that sets it each frame.
- The dock bubble is hidden from a per-frame tick, because the headset draws bubbles in `EvaluateAndroid`, not `Evaluate`.
- Registration retries whenever the prefab map's count changes, since the Quest map fills in batches.

## What it teaches

- Never Harmony-patch a method with out-struct parameters on Quest. 1.0.0 kept the `PickupDock.GetPositioning` postfix and the game closed at the first dock with `InvalidProgramException`. See Harmony on Quest (see `quest/harmony-on-quest.md`).
- A ported draw patch can silently target a method the headset never calls.
- Look prefabs up by hash and never fail permanently on a miss at scene load.
- With fixed-hash content, refuse to register on a shape mismatch.

The Satchel case study (see `porting/case-studies/satchel.md`) has the full story.

## What it needs

The server and PC players run Cheeto35's `Satchel.dll` 1.0.0. The headset needs [LemonLoader](https://github.com/LemonLoader/MelonLoader).

## Status

1.0.2 is on the Quest Download board. It is verified live on a headset, with the shape check reporting the prefab and recipe the same as the server's; rejoining with the bag on the hip is not yet checked on a headset. The source is not public.


---

# Skill Tree Pages

File: `mods/skill-tree-pages.md`

Configurable learned-skill limit (1 to 64) and paged shrine orb holders with navigation panels, arrow animation and vibration.

- Author: VMan
- Kind: client+server
- Platform: PC
- Version: 0.3.1
- Status: Public release
- Repository: https://github.com/calebv2/Skill-Tree-Pages

## What it does

A mod by VMan that lifts the cap on how many skills a player can own. The server owner sets the limit, from 1 to 64, and shrines show the owned skills on pages of eight orb holders. Stone navigation panels on the profession shrines and the combat level shrine turn the pages, with an arrow press animation and controller vibration. This description rests on reading its source and release DLL.

## How it works

The DLL is `RevampedSkills.dll` (MelonInfo name "Revamped Skills - Shrine Only", 0.3.1) and it must be on the server and on every client. The limit lives in the server's `UserData/RevampedSkills.json` as `MaxOwnedSkills`.

Server and clients force `BoughtSkillVisualizer.crystalCount` to 64. A Harmony prefix on the shrine's `Serialize` writes a header of three unsigned ints (limit, page, extent) in front of the stock visuals message. The server picks the page from the shrine user's tracked hands near the previous and next touch points. The panel art comes from an embedded asset bundle.

In 0.3.1 the header goes out twice in each message. Its own PC client reads it twice too, so the pair stays consistent, but any other reader of the message must expect the repeat.

It does not need [SyncLib](https://github.com/MrDuckTheFifth/SyncLib): neither the DLL nor the source references it.

## What it teaches

- A reader that must interoperate with a mod that widens a message should parse what is really on the wire and tolerate repeated identical headers. See the Skill Tree Pages port (see `porting/case-studies/skilltreepages.md`).
- Widening a stock message makes stock clients unable to read it, so this is an all-or-nothing mod for every player. See designing a two-sided mod (see `server/two-sided-mods.md`).

More on the limit and shrines in skills and progression (see `systems/skills-and-progression.md`).

## What it needs

[MelonLoader](https://github.com/LavaGang/MelonLoader) on PC, on the server and every client. Quest players use [Skill Tree Pages Quest](https://github.com/TownshipHarbor/SkillTreePages).

## Status

Public release (0.3.1) with public source.


---

# Skill Tree Pages Quest

File: `mods/skill-tree-pages-quest.md`

On a server running Skill Tree Pages, a Quest player gets the higher skill limit, 64 paged orb holders and the stone page panel, side by side with PC players. Does nothing on other servers.

- Author: Shadow
- Kind: quest port
- Platform: Quest
- Version: 0.1.0
- Status: Public source
- Repository: https://github.com/TownshipHarbor/SkillTreePages

## What it does

The Quest client of [Skill Tree Pages](https://github.com/calebv2/Skill-Tree-Pages) by VMan. The PC mod needs every client modded because it widens a shrine message. This port lets a headset read that wider message, so a Quest player on such a server can buy skills up to the server's limit, sees the paged orb holders and gets the stone page panel. On a stock server it does nothing beyond a few info lines.

## How it works

The server is unchanged. On the headset a Harmony prefix and postfix sit on `BoughtSkillVisualizer.Serialize(Stream, PlayerProgressionManager)`, a prefix on `PlayerProgressionManager.IsSlotAvailable` sets `canBuyMoreSkills` from the server's limit, and a postfix on `JoinServerPipeline.ConnectionApprovedByServer` resets state per server. Patches are applied by hand and counted, never with a second `PatchAll`.

Each message is checked before anything is consumed. The port clones the stream and parses the PC layout on the clone: one to three identical copies of the 96-bit header (the PC mod sends two), the points bits, 64 holder slots, and the level bars that follow, with the message required to end within a few bits of where the layout says. On a shrine whose bar count it cannot work out, it checks the header and holders only, and only on a server it has already recognised. Only after the check passes does it read the header off the live stream, set `crystalCount` to 64 and call `PlaceOrbHolders`. Off-page holders have renderers and colliders hidden.

The PC panel bundle cannot load on Android, so a build step bakes its meshes into an embedded pack that is rebuilt at runtime with `new Mesh()`. The stone uses the shrine's own material, labels use the game's TextMeshPro, and presses trigger haptics.

Some PC members are missing on Quest: `BoughtSkillVisualizer` has no `Awake`, the game stream has no `TotalByteCount`, and `TextMesh` keeps only its text, font and alignment setters. Each has a workaround in the port.

## What it teaches

- A client-only port can detect a modded server per message and stay silent on stock servers.
- Never peek and rewind a game stream; parse a clone. See Quest traps (see `quest/quest-traps.md`).
- Check every member against the Quest dump before relying on it. See the Quest build (see `quest/the-quest-build.md`).

The full story is in the case study (see `porting/case-studies/skilltreepages.md`).

## What it needs

[LemonLoader](https://github.com/LemonLoader/MelonLoader) on the headset. The server runs [Skill Tree Pages](https://github.com/calebv2/Skill-Tree-Pages) 0.3.1 with its config file. No [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) is needed.

## Status

Public source, no release. Verified on a local test server, including in the Quest scene and against a stock server. Not yet checked on a headset.


---

# SmelterFuel

File: `mods/smelterfuel.md`

Gives each smelter fuel its own burn time instead of the flat 10 s; config file of `item hash = seconds`, hot reloaded.

- Author: Shadow
- Kind: server mod
- Platform: server only
- Version: 1.0.0
- Status: Public release
- Repository: none public

## What it does

In the stock game every smelter fuel burns for 10 seconds, so a stick is worth as much as a lump of coal. SmelterFuel gives each fuel its own time. The first start writes `UserData\SmelterFuel.txt`, one `item hash = seconds` line per fuel plus a `default` for anything not listed. The shipped defaults are 10 s for Coal, 100 s for an MRK Fuel Core, 1 s for a stick, and 2 or 3 s for coal ash and the woodcut wedges. A copper ingot takes 5 s, so a coal is worth about 2 ingots and it takes about 5 sticks to make 1 (a single fuel item alone covers only one ingot, because the second check comes a frame short). Save the file and the server picks the change up in a couple of seconds.

## How it works

Server only, players install nothing. The burn time is not a setting and not a per-item value: it is the private field `Smelter.debugFuelDuration`, `10.0` on the smelter prefab (`44646`), and only three methods read it: `Smelter.EvaluateFuel`, `RestockFuel` and `UpdateIcons`. The smelter never looks at what is in its fuel slot. The mod puts a Harmony prefix on each of the three that swaps the field to the docked fuel's time, and one shared postfix restores it. On the first smelt it logs every fuel the slot accepts, the nine Fuel-tagged items.

## What it teaches

Fuel items carry `Fuel` component values (coal 800, an MRK core 8000), but the smelter ignores them; only campfires use them. Fuel and recipe progress tick together, so speed upgrades and bellows never change ingots per fuel. `RestockFuel` destroys the fuel item on the first frame of a smelt, and leftover time carries across batches and saves. A patch that swaps a shared field for the length of one call, then restores it, is a clean way to make a prefab value per item. Details on smelting, moulds and metals (see `systems/smelting-and-metals.md`).

> **Trap: The fuel slot jams**
>
> **Cause.** A fuel set to 0 seconds never burns, and the dock becomes ungrabbable.
>
> **Rule.** Use small positive numbers.
>
> **Check.** Dock that fuel, smelt, and take it back out.

## What it needs

[MelonLoader](https://github.com/LavaGang/MelonLoader) on the server.

## Status

Public release, version 1.0.0, server only, shared with the community as a download. There is no public repository. Verified live.


---

# SpriggullHats

File: `mods/spriggullhats.md`

Puts a tiny Villager Top Hat (or the Battered Top Hat, or a plain procedural hat) on every Spriggull; only you see them.

- Author: Shadow
- Kind: client mod
- Platform: PC
- Version: 1.0.0
- Status: Public release
- Repository: https://github.com/Nyx12012/-Client-Mod-SpriggullHats

## What it does

A small, purely cosmetic client mod: every Spriggull you meet wears a tiny top hat. You can pick the Villager Top Hat, the Battered Top Hat or a plain hat drawn in code, and tune size, lift, forward offset and tilt while you play. Servers need nothing, and other players see nothing unless they run it too.

## How it works

Every two seconds the mod finds the birds with `FindObjectsOfType<Alta.Intelligence.SpriggullFlail>()`; the `Spriggull` agent class itself is not on the client prefab. The hat anchors on the head joint (`skin_head_jnt` under the body rig), which also owns the beak. The game's own festive ears child on the head droops down the back, so it is left out when the mod finds the top of the head; the anchor is the peak of head vertices near the eye joints.

The hat is a shipped cosmetic, loaded as data:

1. `new AddressableSession()`, then `Purchasable.Get<PlayerCosmeticDefinition>(session, hash)` with hash 64982 (Villager Top Hat) or 26131 (Battered Top Hat). It returns a task: poll it, time out after 30 seconds, keep the session alive.
2. Read the definition's private `pickup` field to get `CosmeticPickup.baseMaterial`, and create default arguments for its two colours.
3. Per mesh part, a new material from the base, with the primary and secondary colours applied and `_MainTex` and `_BumpMap` from the part. The result draws with `Custom/Cosmetics Raw`.
4. Place the LOD0 mesh rotated upright, bottom centre at the anchor.

Settings live in `UserData/SpriggullHats/settings.cfg`, reloaded every two seconds (`enabled`, `size`, `lift`, `forward`, `tilt`, `cosmetic` as 64982, 26131 or 0 for the procedural hat). The first hat writes a `rig.txt` with what it found, for tuning.

## What it teaches

Cosmetics are data, not prefabs, so you can draw any shipped cosmetic on anything without shipping art. Worn cosmetics are baked into one body mesh, so there is no separate hat to copy off a player: load the definition. Hot-reloaded settings make placement tuning in VR quick. See Hats and cosmetics (see `systems/hats-and-cosmetics.md`).

## What it needs

[MelonLoader](https://github.com/LavaGang/MelonLoader) on the PC client.

## Status

Public release, version 1.0.0. Verified live: the hat loads and renders correctly, and the default placement was tuned on a real client.


---

# SteadyCauldron

File: `mods/steadycauldron.md`

A set-down cauldron stands upright and stays put; two hands lift it; the freeze is saved with the world; players install nothing.

- Author: Shadow
- Kind: server mod
- Platform: server only
- Version: 1.0.0
- Status: Public release
- Repository: https://github.com/Nyx12012/-Server-Mod-SteadyCauldron

## What it does

Cauldrons tip over at a bump and spill the stew. With SteadyCauldron, a cauldron let go of within 1 m of the ground snaps down onto it, stands up straight and stays there. One hand will not move it; grab it with both hands and it comes free. A thrown cauldron flies as normal and settles where it stops, and one already lying on its side is stood back up the next time someone comes near. The README credits the idea and concept art to Hazy.

`UserData\SteadyCauldron.txt` holds `items` (default `45082`, the Cauldron Medium prefab; the README calls these item hashes, but the mod compares them with each entity's `Prefab.Hash`), `reach` in metres, `throw` (a release faster than this many metres a second counts as a throw), `upright` and `log`. Changes apply in a couple of seconds.

## How it works

Server only, with no Harmony. It scans entities for the configured prefab hashes. When one is released it raycasts down, stands the pot upright along its own up axis, and sets the synced `Rigidbody.isKinematic`, the same way the game holds planted crops still. `NetworkRigidbody` sends and saves `isKinematic`, so the freeze reaches every client and is stored with the world.

## What it teaches

The releasing player's own game ignores the server for about a second after letting go (`LerpAuthorityFromClient(-0.1f, 10f)` in `Pickup.FinishInteraction`), so a single write is lost on that player. The mod calls `WakeUp()` to resend for 4 s. `Pickup.Interact` clears kinematic on grab, but `MultiHandPickup.Interact` keeps a frozen two-hand item frozen while only one hand holds it, which is where the two-hand rule comes from. The planting outline is drawn by the player's game, so a server mod cannot show one. See vehicles and networked physics (see `systems/vehicles-and-physics.md`) and cooking internals (see `systems/cooking.md`).

Removing the mod leaves set-down cauldrons frozen until someone picks them up.

## What it needs

[MelonLoader](https://github.com/LavaGang/MelonLoader) on the server.

## Status

Public release, version 1.0.0, with public source under the MIT licence. Verified live: snaps onto terrain, and a pot lying upside down stood upright. Surviving a restart follows from the saved `isKinematic` field rather than a dedicated test, and whether the freeze holds on a pot over a fire is not proven.


---

# StingerReadded

File: `mods/stingerreadded.md`

Re-adds the cut Power Stinger skill and a Side Power Hit to the Melee tree.

- Author: CG-Nik
- Kind: client+server
- Platform: PC
- Version: v10
- Status: Public release
- Repository: https://github.com/CG-Nik/StingerReadded

## What it does

The game ships a Power Stinger skill that no player can get. StingerReadded by CG-Nik makes it obtainable at the Warrior Shrine on the Melee tree, and adds a new prerequisite skill before it, Side Power Hit: a Power Hit performed with the hand held at the side. This page rests on reading the source of its `v10` release (MIT licensed).

## How it works

It runs on the server and every player. The cut skill (`60198`) goes on the Melee tree as slot `60199`; Side Power Hit is a clone of Power Hit with the HandOnSide activation pose, on slot `51077`. Slots are added through [CustomSkillsAPI](https://github.com/CG-Nik/CustomSkillsAPI). Skill data is set by reflection on `PowerHit`, `PickupBasedSkill` and `ProfessionSkill` fields. Art comes from an asset bundle, `!stingerreadded`, loaded with `AssetBundle.LoadFromStream`, and pooled skill effects are changed by editing the template a pool spawns from (`PooledObjectDefinition.prefab`).

[HandOnSideStructurePatch](https://github.com/CG-Nik/HandOnSideStructurePatch) is a small client fix that gives the HandOnSide pose Power Hit's sounds.

## What it teaches

Skill logic runs on the server, but each client plays effects from its own copy of the skill asset, so a new skill or slot needs the mod on every player. Skill hashes travel in 16 bits. It is also a good reference for shipping asset bundles beside a mod. See skills and progression (see `systems/skills-and-progression.md`) and progression traps (see `traps/progression-and-registries.md`).

The Quest port, [StingerReadded Quest](https://github.com/TownshipHarbor/StingerReadded), split the two libraries out into their own ports, [CustomSkillsAPI Quest](https://github.com/TownshipHarbor/CustomSkillsAPI) and [HandOnSideStructurePatch Quest](https://github.com/TownshipHarbor/HandOnSideStructurePatch). A Quest player on those ports beside this PC mod is verified on a local test server, not yet on a headset. The Stinger Readded case study (see `porting/case-studies/stingerreadded.md`) and the Custom Skills API and Hand On Side case study (see `porting/case-studies/customskillsapi-and-handonside.md`) cover the port.

## What it needs

[CustomSkillsAPI](https://github.com/CG-Nik/CustomSkillsAPI) on the server and every player, [HandOnSideStructurePatch](https://github.com/CG-Nik/HandOnSideStructurePatch) on players, and [MelonLoader](https://github.com/LavaGang/MelonLoader).

## Status

Public release, `v10` (assembly version 1.0.0), with public source under the MIT licence.


---

# StingerReadded Quest

File: `mods/stingerreadded-quest.md`

Brings back Power Stinger and adds Side Power Hit to the Melee tree on a headset joined to a server running the PC mod by CG-Nik.

- Author: Shadow
- Kind: quest port
- Platform: Quest
- Version: 0.2.0
- Status: Public source
- Repository: https://github.com/TownshipHarbor/StingerReadded

## What it does

The Quest build of [StingerReadded](https://github.com/CG-Nik/StingerReadded) by CG-Nik. A Quest player on a server running the PC mod sees the two extra Melee slots at the shrine: Side Power Hit, a charged Power Hit variant, and the cut Power Stinger skill behind it. The skills charge, hit and are consumed by the server exactly as for PC players. On a stock server the extra slots stay unused and nothing breaks.

## How it works

The PC mod loads a bundle with `AssetBundle.LoadFromStream`, which is stripped on Quest. Reading the bundle showed that its Side Power Hit is the game's own Power Hit (51076) field for field, except name, hash 51077, glyphs, input structure, and a damage modifier of 1.8 instead of 1.5. So the headset does not need the bundle: it `Instantiate`s its own Power Hit and edits it. The `float[]` damage field is written as an `Il2CppStructArray<float>`.

Through [CustomSkillsAPI Quest](https://github.com/TownshipHarbor/CustomSkillsAPI) it adds slot 51077 (needs 7141) and slot 60199 (needs 51077), sets Power Stinger's target achievement to 7222, and shows the orb's visible child. That child is called `Orb windows` on PC and `Orb android` on Quest, found by scanning the Quest game data. The two slot icons were DXT5 textures; a build step decodes them to RGBA32 into an embedded `icons.bin`, rebuilt at runtime with `LoadRawTextureData` and kept with `DontUnloadUnusedAsset`. The pixels match exactly.

It stands aside, with a warning, on a server or when the PC `StingerReadded` melon is loaded.

## What it teaches

- A bundle asset that is a copy of a game asset can be rebuilt on the headset with `Instantiate`, skipping the bundle entirely.
- Object names can differ per platform; check the Quest data before `transform.Find`. See Quest traps (see `quest/quest-traps.md`).
- Port each PC DLL as its own Quest DLL. A port that folds a mod's libraries into itself leaves other mods that use those libraries nothing to build on. See assets on Quest (see `quest/assets-on-quest.md`) and the case study (see `porting/case-studies/stingerreadded.md`).

## What it needs

[LemonLoader](https://github.com/LemonLoader/MelonLoader) and [CustomSkillsAPI Quest](https://github.com/TownshipHarbor/CustomSkillsAPI) on the headset. [HandOnSideStructurePatch Quest](https://github.com/TownshipHarbor/HandOnSideStructurePatch) is strongly suggested: it brings the charge sounds. The server runs the PC [StingerReadded](https://github.com/CG-Nik/StingerReadded) v10 and [CustomSkillsAPI](https://github.com/CG-Nik/CustomSkillsAPI) v5.

## Status

Public source, no release. Verified on a local test server against the original PC server, including a stock server control and a run in the Quest scene. Never run on a headset.


---

# SyncLib

File: `mods/synclib.md`

Custom networked items and prefabs authored in Unity, with server-assigned hashes saved in `modHashIds.json` and synced to clients on message 18.

- Author: MrDuckTheFifth
- Kind: library
- Platform: PC
- Version: 1.0.4
- Status: Public release
- Repository: https://github.com/MrDuckTheFifth/SyncLib

## What it does

SyncLib by MrDuckTheFifth lets a modder add new items and network prefabs, built in Unity and loaded from asset bundles, with a few lines of code. The server hands out the numbers, saves them, and tells every client which number belongs to which item, so the same item is the same item on every machine and across restarts. Authors build content in a Unity 2020.3.23f1 project, ATT Workshop, whose marker components describe how a prefab should behave in game. Other mods, such as [ATT Repair Shop Standalone](https://github.com/calebv2/ATT-Repair-Shop-Standalone), depend on it. This page rests on reading the public source at version 1.0.4.

## How it works

It runs on the server and every player, through five Harmony patches:

- `NetworkScene.FirstInitialize` on the server registers content and assigns numbers, saved in `modHashIds.json` in the server's save folder;
- `ServerHandler.ConnectionCreated` and `Socket.CreateConnection` handle a new connection, and the server sends the whole number table as one JSON string on message `18`;
- the client registers the same content in a postfix on `PrefabManager.PrepareSpawnSetups`.

Prefabs join the game's table through `PrefabManager.AddToPrefabMap`. `WorkshopApplier` turns the Unity marker components into real game components, with field writes through Traverse. Joint entities are copied from shipped ones, the stick (`10650`) and the flint (`42570`).

More of the plumbing, from the same source reading:

- The fifth patch is on `GetComponentInParentAttribute.GetComponent`, part of making Workshop-built prefabs resolve their parent components.
- The marker types live in an embedded `ATT Workshop Utilities.dll` that SyncLib loads with `Assembly.Load` in `OnEarlyInitializeMelon`, next to an embedded `ExistingPrefabIDs.txt` list of shipped prefab numbers.
- Game ScriptableObjects are found by name with `FindScriptableObjectOfName<T>(string name, bool contains = false)`: `JointSlotType` and `JointInsertType` for joints, `PhysicalMaterial`, `Category`, `LootValue`, `PickupTag`, `DurabilitySettings`, `ImpactorValues` and `ImpactorSettings` for the rest. It turns the Workshop enum name into the asset name (a space before each capital that follows a lowercase letter or a digit, then `__` becomes `-`) and searches `Resources.FindObjectsOfTypeAll` for an exact name, or for a name containing it when `contains` is true. A name that matches nothing returns null and that setting is skipped without a log line, so check each Workshop setting in game.
- Private pickup fields `isTightGrab` and `jointType` are written with Harmony `Traverse`.
- A content mod subscribes `NetworkPrefabRegistry.RegisterPrefabs`, loads its object with `AssetBundle.LoadFromStream`, calls `mod.RegisterCustomPrefab(obj, "CustomPrefabId")`, then `prefab.RegisterCustomItem()` for inventory items. `RegisterCustomPrefab` returns null when registration fails (it logs why) and also, on a client, when the server's table does not list the id because the server lacks the mod, so handle null.

## What it teaches

- A runtime Item must set its own `hash` equal to its registry key, or the items after it in a bag shuffle on rejoin. The chain: saves write `item.Hash` (not the dictionary key), 0 reads back as null, `PickupDock.Load` with a null `dockedType` calls `AddEmptyChildAtIndex`, and `NetworkPrefab.ProcessEmptyIndices` then shifts every later child. Version 1.0.4 sets it, so do not run an older build. The trap is on progression and registries (see `traps/progression-and-registries.md`).
- An allocator for custom items has to skip shipped Item hashes as well as shipped prefab hashes, because a custom item's Item hash and prefab hash are the same number. Assigned hashes persist forever.
- An entity added to a prefab at runtime only initialises, saves and syncs once it is listed in `embeddedEntities`, and embedded hashes must be unique inside one prefab, so two joint slots cloned from the same donor need different ones (research only). The full rule list is on custom objects with packs (see `systems/object-packs.md`).
- Impactors cannot be built from scratch; clone a shipped weapon instead.
- A table that rides in one message meets the game's packet size wall as content grows; send it in chunks.
- Message 18 has one handler per connection, which matters when two mods want it.

What a content author or a host needs to know about 1.0.4, from reading its source (research only unless stated):

- **Numbers come from names.** A mod's key is `"{MelonInfo.Name}.{MelonInfo.Author}"` and an item's key is `"{id} ({MelonInfo.Name})"`. Renaming the mod, its author or an item id gives everything new numbers and orphans what saves hold.
- **The table must fit one packet.** In 1.0.4 the message 18 JSON has to fit a KCP payload of about 1,094 bytes, which about six one-item mods fill. The 1.1.1 build that ships inside a community content pack sends chunks instead; both wires are on custom network messages (see `server/custom-messages.md`).
- **Numbers count up from 1 per world.** The allocator skips shipped prefab hashes, and the same item can have a different number on another world, so resolve your items by key. It cannot see numbers other mods chose, so a mod that picks fixed numbers should refuse any number already listed in `modHashIds.json`.
- **Keep exceptions inside your handler.** The `RegisterPrefabs` handlers run as one chain, so an exception that leaves one mod's handler also stops the mods after it, and the server may then not load its save. A registration error is reported in a message box and the game quits, on a server too, so try a new content mod on a test server first.
- **Check Workshop settings in game.** Not every marker setting reaches the game component: the port case study (see `porting/case-studies/synclib.md`) lists what a 1.0.4 server builds. Custom impactors are described upstream as experimental.
- **Cloning a shipped prefab.** 1.0.1-beta refuses a clone of a shipped prefab (`AttachNetworkComponentsToBase` returns false on an existing `NetworkPrefab` or `NetworkEntity`), and `RegisterCustomItem` needs the Workshop item marker; 1.0.4 reuses components that are already there.

Verified live with 1.0.1-beta and its bundled example: the example sphere got hash 1 on both sides, spawned, and survived a client rejoin and a server restart.

See registry injection (see `systems/registry-injection.md`), custom network messages (see `server/custom-messages.md`), the message number registry (see `reference/message-numbers.md`) and custom objects with packs (see `systems/object-packs.md`).

## What it needs

[MelonLoader](https://github.com/LavaGang/MelonLoader), with the same version on the server and every player. Quest players use [SyncLib Quest](https://github.com/TownshipHarbor/SyncLib); the SyncLib case study (see `porting/case-studies/synclib.md`) covers the port.

## Status

Public release with source. Version 1.0.4 was the latest release on the author's repository when we last looked (October 2026), after four beta releases, and the released DLL matched the 1.0.4 source on every point we compared. A 1.1.1 build with a chunked wire ships inside a community content pack, so servers run either.


---

# SyncLib Quest

File: `mods/synclib-quest.md`

The headset half of SyncLib: reads the server's custom prefab registry, builds the same custom prefabs and items under the same hashes, and reports to 1.1.x servers which prefabs it can show.

- Author: Shadow
- Kind: quest port
- Platform: Quest
- Version: 0.1.0
- Status: Public source
- Repository: https://github.com/TownshipHarbor/SyncLib

## What it does

The Quest client of [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) by MrDuckTheFifth. [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) lets mods add custom networked items authored in Unity, with hashes the server assigns. With this port and Quest builds of the content mods, a headset on a [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) server builds the same custom prefabs and items under the same hashes as PC players, so it can see, grab and dock them.

## How it works

A Harmony postfix on `JoinServerPipeline.ConnectionApprovedByServer` at priority -1000 installs the handler for message 18. On Quest the handler is made with `DelegateSupport.ConvertDelegate<SerializeConnectionMethod>`. The string is read on the network thread, queued under a lock and parsed on the main thread. It speaks both wire formats: the single JSON message of 1.0.4, and the `SLCH1|` chunks of 1.1.x, checked with SHA-256. To a 1.1.x server it answers with an `SLPF1|` report listing the prefab hashes it can show, after waiting up to 3 seconds so other headset mods' prefabs count. A 1.1.x server spawns a custom prefab to a client only once its report lists it.

Embedded bundles are written to `persistentDataPath/SyncLibBundles` and loaded with `LoadFromFile`. The Workshop marker components inside them are missing scripts on IL2CPP, so their settings are read from the bundle's type trees with an embedded [AssetsTools.NET](https://github.com/nesrak1/AssetsTools.NET) and matched to the live prefab by child path. `Item` comes from `ScriptableObject.CreateInstance` with an `Il2CppType`; grab and dock data are clones of game donors. Built-in Standard and Legacy shaders, which draw black on Quest, are swapped for the game's cheap standard shader.

Message 18 is also used by [Portal Gun Quest](https://github.com/TownshipHarbor/PortalGun) and [Repair Shop Quest](https://github.com/TownshipHarbor/RepairShop). Since one `SetHandler` replaces another, this port runs last and forwards the assembled JSON to them.

For parity it copies several quirks of [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) 1.0.4, because the client prefab must match what the server built.

## What it teaches

- Copy the original's quirks when the other side expects them. See the case study (see `porting/case-studies/synclib.md`).
- IL2CPP cannot bind foreign MonoBehaviours; read their data instead. See assets on Quest (see `quest/assets-on-quest.md`).
- A shared message number needs one owner that forwards. See custom messages (see `server/custom-messages.md`).

## What it needs

[LemonLoader](https://github.com/LemonLoader/MelonLoader) on the headset. The server runs [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) 1.0.4 or 1.1.x. Each content mod needs a Quest build whose MelonInfo name equals the PC mod's name, because the server keys prefabs by mod name.

## Status

Public source, no release. Verified on a local test server against 1.0.4 and 1.1.1 servers, and offline against the real [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) DLLs. Never run on a headset. Workbench recipes from 1.1.x are not ported, so a server that requires them will refuse the headset.


---

# TabletUILib

File: `mods/tabletuilib.md`

Wheel bubble and Social Tablet page library derived from BetterCam, used by other mods.

- Author: SmoothieBrain
- Kind: external
- Platform: PC+Quest
- Version: 1.2.0
- Status: Public release
- Repository: https://github.com/SmoothieBrain/TabletUILib

## What it does

A library by SmoothieBrain that lets other mods add a bubble to the quick access wheel and pages to the Social Tablet without writing the injection code themselves. It grew out of the BetterCam mod and ships as two release DLLs, `TabletUILib-PC.dll` and `TabletUILib-Quest.dll`, so one mod design can reach both platforms.

This page rests on a static read of its 1.2.0 source and of both release DLLs. Nothing was built or run, and the points below describe that version only: they have not been re-checked against later releases.

## How it works

It is a client library with Harmony patches on `SocialTablet.StartFade(bool isFadingIn)` (to build its pages when the tablet appears), `QuickAccessMenuBubble.Run(Controller)` (to catch its wheel bubble), and `Window.SwitchToPanel` and `Window.FinishSwitch` (to route page switches). Every target and parameter name matched the Quest build's dump. It claims custom network messages 180 to 183, which clash with nothing in the message number registry (see `reference/message-numbers.md`).

Its pages refresh about every 0.25 s.

## What it teaches

Points worth knowing for anyone writing tablet UI:

- The game's `TextRenderer.text` setter runs `Regex.Unescape` and a full refresh with no unchanged check. A 0.25 s refresh that sets fifteen texts pays for all of them each time. Guard every assignment.
- Clearing `InstantiatedButtons` and running `MapButtons()` rebuilds the touch map; do it only when the buttons change, not on every refresh.
- In 1.2.0 the page index resets when a page title changes, and bubbles added after the player spawns only appear after the next join.
- The Quest build creates `new Il2CppReferenceArray<QuickAccessMenuAction>(managed[])` from a managed array. The same pattern has been seen to end in a native exit on Quest (cause never isolated), so treat it with care. See IL2CPP rules (see `quest/il2cpp-rules.md`).

The techniques underneath are covered on Tablet pages (see `client/tablet-pages.md`) and Quick access bubbles (see `client/quick-access-bubbles.md`).

## What it needs

On PC it needs [TavernLib](https://github.com/ModdingTavern/TavernLib). The Quest build is sideloaded onto the headset by hand.

## Status

Public release, 1.2.0, maintained by SmoothieBrain.


---

# Tavern Native Menu

File: `mods/tavern-native-menu.md`

Replaces the main-menu friends panels; claims message type 34 (not confirmed from its code).

- Author: wolftech07
- Kind: client mod
- Platform: PC
- Version: 1.0.2
- Status: Public source
- Repository: https://github.com/wolftech07/Wolf-s-core-mods

## What it does

A PC client mod by wolftech07 that replaces the friends panels in the game's main menu. This description rests on its public repository listing: we did not study its code, so how far it goes beyond the menu is not known here.

## How it works

It claims custom network message type 34. That is not confirmed from the code (research only), but a mod picking a new number should treat 34 as taken; see the message number registry (see `reference/message-numbers.md`). Custom message types above the game's own range only travel because [TavernLib](https://github.com/ModdingTavern/TavernLib) widens the message type field on both sides; see custom network messages (see `server/custom-messages.md`).

## What it teaches

Looking at the friends problem from the menu side shows where it sits: every in-world friends surface (nameplates, map landmarks, the Social Tablet, the postbox, friends-only voice) reads the game's `FriendshipManager`, and replacing main-menu panels does not reach those. A mod that wants friends to work in the world swaps the game's `ISocialClient` slot instead, as [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) does. The comparison is written up in friends, chat and cross-server identity (see `client/social-and-chat.md`).

## What it needs

Not known from the sources we have.

## Status

Public source, no release. Version 1.0.2 is the last one we saw.


---

# tavern-client

File: `mods/tavern-client.md`

A typed Node client for the 1760 WebSocket console of a self-hosted server that logs in, matches replies to commands, subscribes to events, keeps the connection alive and reconnects.

- Author: Shadow
- Kind: library
- Platform: server only
- Version: 1.0.1
- Status: Public release
- Repository: https://github.com/Nyx12012/tavern-client

## What it does

A bot built on this library is three calls: connect, send a command, listen for an event. It handles the parts of the 1760 console that are easy to get wrong: a wrong token that is never answered, a restarted server that sits on commands for minutes and then answers them all, replies that put their payload in either of two fields. It ships typed names for all 23 console events, helpers for `players()` and `message()`, and two examples (a CLI and a welcome bot).

## How it works

It is a TypeScript package (`tavern-client` on npm, MIT, Node 18 or later, one dependency: `ws`). Version 1.0.1 builds it as both ESM and CommonJS; 1.0.0 is ESM only. The `TavernClient` facade takes a host, a port (default 1760) and a token, either a string or a function called on every connection attempt so a replaced token file is picked up. `readToken()` reads `console_token.txt` from the launcher's app-data folder and strips the BOM.

On the wire it sends the raw token as the first frame, then commands as `{id, content}`, and matches each reply on `commandId`. Ten seconds of silence after the token is treated as a refusal (`TokenRefusedError`). Before reporting `ready` it primes the session with a `websocket subscriptions` round trip, and it re-sends subscriptions at 8, 20 and 40 seconds after each connect because a fresh session can ignore its first subscribe. A command with no answer rejects with `CommandTimeoutError`, whose message says the server may still run it; a late answer is matched from a memory of 1000 ids and emitted as a `late` event. A ping watchdog drops a silent socket, and reconnects back off from 1 second to a 30 second cap with jitter.

## What it teaches

A restarted server accepts the login at once, answers `Command not found` for about 30 seconds, then runs nothing for 45 seconds to over four minutes before running every queued command in order. Never blindly resend a command that changes something. Fall back from `Result` to `ResultString` on empty, not only on absent. Export both `import` and `require` conditions, or CommonJS bots crash with `ERR_PACKAGE_PATH_NOT_EXPORTED`. Player names and message text are checked before they reach a command line. See reaching the console (see `integration/console-transports.md`), the event feed (see `integration/event-feed.md`), client libraries (see `integration/client-libraries.md`) and the result envelope (see `server/result-envelope.md`).

## What it needs

Node 18 or later and a [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.x or [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) server with port 1760 reachable from the bot host, plus its console token. Keep 1760 off the internet.

## Status

Public release on npm and GitHub. Version 1.0.0 was verified live against a stock [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.2 server, including the silent refusal and a restart stall with every late answer matched. Version 1.0.1, which adds the CommonJS build, is on npm, and [ATT Admin Bot](https://github.com/Nyx12012/att-admin-bot) installs it from there. Take npm as the current version. The Python counterpart is [tavernpy](https://github.com/Nyx12012/tavernpy).


---

# TavernAnti

File: `mods/tavernanti.md`

Server-authoritative anti-cheat plugin: movement (speed, teleport, fly, hover, underground, water), interaction reach and rate, join-token claim guard, dev-tool access control, optional key proof, with a log/alert/kick/ban ladder, a console module and a Discord webhook. Default enforcement is log.

- Author: FTWImCody; fork and rework by Shadow
- Kind: server mod
- Platform: server only
- Version: 0.1.0
- Status: Public source
- Repository: https://github.com/Nyx12012/TavernAnti

## What it does

The game has no anti-cheat and player movement is client authoritative. TavernAnti adds server-side checks that work whether or not the cheater installs anything. It started as a plugin by FTWImCody under the Modding Tavern organisation. Shadow forked it and reworked it. The reworked source is public in that fork, and no release has been published.

Violations are weighted over a time window and climb a ladder: `log`, `alert`, `kick`, `ban` (through the [TavernLib](https://github.com/ModdingTavern/TavernLib) blacklist). The default is `log`. At `log` the dev-tool guard still refuses developer tools, server settings changes and player info rewrites from players who are not staff. Every other check refuses nothing until the owner runs `tavernanti enforcement alert`. The limits and thresholds are config values: `tavernanti settings` lists every one with its value on your server, and `tavernanti weight` lists the violation weights. The checks:

- **Movement**: speed over `max_player_speed_mps` (scaled by the server's Speed stat), teleports over `max_teleport_distance` pulled back, flying and hovering by a server gravity rule, underground and deep water. `movement_log_only` (on by default) keeps the speed, fly, hover, underground and water findings as log lines while you tune the limits. Teleport findings still count toward the score.
- **Interaction** reach and rate (`max_interacts_per_second`), and the game's log-only unauthorized writes turned into violations.
- **JoinGate**: a join guard. Stock [TavernLib](https://github.com/ModdingTavern/TavernLib) does not check that a join's id belongs to its token, so a server should run a join guard set to refuse, such as the one in [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) (`joinguard_mode=refuse`).
- Server-side checks on developer-tool commands and on grabs, and an optional **KeyGuard** (default off) with a key proof at login.

A `tavernanti` console module has `status`, `settings`, `set`, `enforcement`, `weight`, `reload`, `webhook`, `player`, `clear` and `keys`. The Discord webhook URL is set in the config file only, never on the console.

## How it works

A [MelonLoader](https://github.com/LavaGang/MelonLoader) plugin in `Plugins/`, gated on `NetworkSceneManager.IsServer && !IsLocalTest`. Config in `%AppData%\TheModdingTavern\TavernAnti\anticheat_config.json`. Its Harmony patches sit on the server's handling of player movement, the join check, action item spawns, developer-tool commands, server settings sync and the interaction handlers.

The fly rule compares a player's vertical speed with the server's own gravity while the player is clear of the nearest surface, and flags air time that gravity cannot explain. Grounding comes from downward raycasts. A pullback is `PlayerLocomotionController.MoveTo(pos, Reposition)` plus a server hold. Cost is about 1.3 to 1.4 ms per second per player. When the [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) join guard is present, the built-in join check stands down.

## What it teaches

- `LocomotionController.IsGrounded` is always true on the server. Raycast.
- The client drops server teleports for 2 s after its own, so pull back with a Reposition move and a hold.
- Server chunk prefabs keep water triggers but not their `LocomotionModifier`.
- After a flagged teleport, update the stored position or the player is locked out.
- Identity comes from the connection login. Never set `movement_checks` off.
- Clear per-player state when the player leaves, or a rejoining player is judged against a stale last position (a rubber band on rejoin) and the per-player dictionaries only grow.
- Do not clamp a move's delta time to a tiny floor: with a floor of 0.001 s, two moves in one tick inflate the computed speed about 1000 times and packet bursts become false positives (research only).
- Treat every claim in a join token as unproven unless a server-side check confirms it.

See server trust (see `hosting/server-trust.md`) and players, connections and identity (see `server/players-and-identity.md`).

## What it needs

[MelonLoader](https://github.com/LavaGang/MelonLoader) and [TavernLib](https://github.com/ModdingTavern/TavernLib) (a hard runtime dependency), server only. No built DLL has been published, so running it means building it from the public source.

## Status

Public source, no release. The reworked source is in Shadow's public fork. That source is verified on a local test server. An earlier revision was verified live except for slow climbs, which the public source handles. The upstream repository is public too.


---

# TavernEssentials

File: `mods/tavernessentials.md`

The all-in-one mod that gives dead Alta online features their job back on modded servers: cross-server friends with green names and map icons, a native Social Tablet, main-menu server boards with join, leave-to-menu, no more waiting on Alta's dead API, a Mods settings tab, Discord status.

- Author: Shadow
- Kind: client+server
- Platform: PC
- Version: 0.14.0 latest public
- Status: Public release
- Repository: https://github.com/ModdingTavern/TavernEssentials

## What it does

Alta's web services are gone, so the friends list, the main-menu server boards, the tablet, the postbox and the leave orb all stopped working. TavernEssentials (TE) gives those game screens their job back with nothing hosted. Friends made with a friend card are recognised on any server running TE, with green nameplates and map icons. The wall boards in the main menu list community servers and join them. The leave orb returns to the menu instead of quitting. A Mods tab on the Settings Panel shows other mods' MelonPreferences. Later versions add postbox mail to friends, join and log guards for servers, Discord status and an in-VR server settings board for staff.

## How it works

One DLL is both client and server mod; it decides at start from `ApplicationManager.IsHeadless` or the `/start_server` argument. Each feature lives in its own folder, has its own config switch and boots in its own try/catch. Config is one `key=value` file that gains missing keys on update.

In `Main.OnInitializeMelon` the server path starts Social, Discord (server side), LogGuard, JoinGuard, Names, Postbox and SettingsBoard (server side); the client path starts Social, Board, Backend, Postbox (client side), SettingsBoard (client side), ModSettings and Discord. A feature that does not belong to the current side logs that it stays off.

TE answers the game's own client slots rather than drawing new UI. Social swaps `ApiAccess.ApiClient.SocialClient` for its own `ISocialClient` and runs a signed protocol on message type 35: RSA identities, records co-signed by both players and the server. Board prefixes the game's eight server-list methods, and does [TavernLib](https://github.com/ModdingTavern/TavernLib)'s auth handshake on port 1762 from the menu. Backend prefixes the dead API calls (`RefreshLoginAsync`, analytics, status) so nothing waits on retries. The Mods tab subclasses the game's `ToggleGameSettingAccess` and `EnumSettingAccess` ScriptableObjects and adds a fifth panel on the padlocked lever.

### Settings

The file is `UserData\TavernEssentials\config.txt` (how new keys are appended is on Config and migration (see `server/config-and-migration.md`)). Besides the other `social_*` keys on friends and chat (see `client/social-and-chat.md`) and the other `board_*` keys on main menu and boards (see `client/main-menu-and-boards.md`):

| Key | Default | Side: what it does |
|---|---|---|
| `backend_enabled` | 1 | client: answer the dead Alta calls at once; 0 = they fail slowly |
| `backend_welcome` | 1 | client: one welcome line in the menu's inbox, once (`welcome-seen.txt`) |
| `backend_hide_achievements` | 1 | client: hide the town's tutorial (achievement) boards and the achievement popup, on your own screen only |
| `joinguard_mode` | `log` | server: `refuse`, `log` or `off` for a join whose id is not its token's; only `refuse` protects |
| `logguard_mode` | `on` | server: `on` hides join tokens and passwords in the logs; `off` logs them |
| `names_local` | 1 | server: name players from the logins and [TavernLib](https://github.com/ModdingTavern/TavernLib)'s accounts; 0 = ask the dead API |
| `postbox_enabled` | 1 | server: the friend wheel and the send check; client: away friends on the wheel |
| `mods_board` | 1 | client: the fifth Settings lever opens the Mods tab; 0 = it stays padlocked |
| `mods_hide` | empty | client: mods the tab leaves out, comma-separated |
| `discord_status` | 1 | client: Discord status names the server and the time there |
| `discord_players` | 1 | client: adds "(3 of 10)" when the list gives a limit |
| `discord_on_server` | 0 | server: 0 = a server process never connects to Discord |
| `settings_board` | 1 | server: staff get the settings board; client: 0 hides its bubble |
| `board_join_reasons` | 1 | client: a server's refusal shown on the loading screen, without the game's two minutes of retries |
| `social_recent_test` | 0 | client: 1 = Recent Players also lists a pretend player, Tester, to try a report alone |

### Server features and one client feature

- **JoinGuard.** Stock [TavernLib](https://github.com/ModdingTavern/TavernLib) does not check that a join's id belongs to its token, so a server should run this guard set to refuse (`joinguard_mode=refuse`). Why it is needed is on server trust (see `hosting/server-trust.md`).
- **LogGuard** (0.13.0). Prefixes on the server's log writers keep join tokens and passwords out of the logs (`logguard_mode=on`). Masking a real server log is not verified live.
- **Names.** A prefix on `UserInfoAccess.SearchForUserAsync` answers from the game's cache, then the logins (`Player.ConnectionToRemotePlayer.UserInfo`), then [TavernLib](https://github.com/ModdingTavern/TavernLib)'s accounts by reflection (`TavernServices.GetService<TavernManager>().UserConfig.LastRead.Users`, lower-case keys, `UserId` a ulong), and otherwise says "no such player" at once instead of waiting on the dead API.
- **Postbox.** The server fills the postbox wheel from `Social.ServerSide.FriendsHereOf` and refills it on every friends change (`ServerProtocol.FriendsChanged`, queued to `PostboxFeature.Refresh`). The client part (`StartClient`) runs only when the social feature is on with identity and friends. The full mechanism is on friends and chat (see `client/social-and-chat.md`).
- **Achievements hide** (client side, part of Backend). A postfix on `AchievementBoard.UpdatePlayer`, plus `FestiveFeature.Modify` for the Holiday board, and no `CallEffect` popup (`backend_hide_achievements=1`).

## What it teaches

- Answer the game's client slots; a swapped client fixes every screen that reads it.
- When an API answer is swallowed (`Window.ShowLoadingForTask`), prefix the button handler.
- Identity on a server is the login connection, never a value the client reports about itself.
- A menu feature is not proven until it has run after a return from a world.

See friends and chat (see `client/social-and-chat.md`), main menu and boards (see `client/main-menu-and-boards.md`), tablet pages (see `client/tablet-pages.md`), players and identity (see `server/players-and-identity.md`) and server trust (see `hosting/server-trust.md`).

## What it needs

[MelonLoader](https://github.com/LavaGang/MelonLoader) 0.7.3 on PC and stock [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.2 or later on the server (1.5.3 for tutorial-scene joins). Friend features need TE on the server too; boards, Backend, the Mods tab and Discord status work alone. Delete any older standalone friends or server board DLL that TE replaced: TE switches the clashing feature off if it finds one. [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) 1.8.5 bundles a copy. The Quest build is TavernEssentials Quest.

## Status

Public release, 0.14.0 the latest public version.


---

# TavernEssentials launcher bundle

File: `mods/tavernessentials-launcher-bundle.md`

A Main Menu button next to Join that starts the game with no server, shown only when TE is installed.

- Author: Shadow
- Kind: launcher addon
- Platform: PC
- Version: TavernLauncher 1.8.5
- Status: Public release
- Repository: https://github.com/ModdingTavern/TavernLauncher

## What it does

[TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) fills the main-menu server boards, but a player normally reaches the game through [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher), which always launches straight into a server. This adds a "Main Menu" button beside Join that starts the game at the menu instead, so the player can pick a server on the wall boards. The button only shows when `Mods/TavernEssentials.dll` exists. The launcher also bundles a copy of TE so players get it without a separate install.

## How it works

It started as a launcher addon and was then merged into the launcher core. `_do_launch_menu` is the headless launch path minus the server arguments: without `/join_local_server` the game falls through to `LoadMainMenuSceneAsync`. It logs `Menu running (PID n)` rather than `Game running`, so a log reader can tell the two apart.

The identity a menu launch carries matches no server's token, so a board join cannot reuse it. TE does the launcher's auth handshake itself on port 1762 and shares the launcher's per-server token cache. See main menu and boards (see `client/main-menu-and-boards.md`).

## What it teaches

When a feature moves from an addon into the core, keep the widget name (`_menu_btn`) so a player who still has the old addon installed ends up with one button managed by both, not two. See writing a launcher addon (see `launcher/writing-addons.md`) and launcher versions (see `launcher/launcher-versions.md`).

## What it needs

[TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) 1.8.5 and `TavernEssentials.dll` in the game's `Mods` folder.

## Status

Released in [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) 1.8.5. The button is not verified live.


---

# TavernEssentials Quest

File: `mods/tavernessentials-quest.md`

The Quest client half of TavernEssentials: friends (Social), postbox client, the Mods board, the Download board, the bug report, readable join refusals, hidden Talem and achievement boards.

- Author: Shadow
- Kind: quest port
- Platform: Quest
- Version: 0.14.0 Quest build
- Status: Public release
- Repository: none public

## What it does

This is the Quest build of [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials), installed on every modded headset. Players get cross-server friends and the postbox, a Mods board listing installed mods with their settings, a Download board for optional mods, a bug report page, and the real reason when a server refuses a join instead of the game's fixed "Request to join server was rejected". It hides the Talem store and achievement boards, which have nothing behind them.

## How it works

TE's shared core is compiled unchanged for Quest. Every file that touches the game has a Quest copy written for [Il2CppInterop](https://github.com/BepInEx/Il2CppInterop): no `new` of a game type (that ends the process), clones of shipped objects instead, `TryCast` for type tests, and value arrays.

The boards need class injection. The injected settings access classes override game virtuals that take `bool` or `string`, which the Quest class injector never binds, so the mod writes those vtable entries by hand after registering the class. The Quest settings panel has four panels, the fourth with no lever, and two padlocked levers: the Mods board took one, the Download board the other. The Download board is copied from the Invite Friend board, because wall boards are static batched and a copied frame draws nothing (seen on the PC menu; assumed to hold on the headset).

The mod reads [TavernLib](https://github.com/ModdingTavern/TavernLib)'s roles message (type 32) itself.

## What it teaches

- Never construct a game type on Quest; clone or reuse.
- Injected overrides with `bool` or `string` parameters need manual vtable writes.
- To hide a board the game turns back on after login, patch both the view model's `Start` and the async `LoggedIn` step.

See IL2CPP rules for this game (see `quest/il2cpp-rules.md`), delivering mods: the board and the catalog (see `quest/mods-board.md`) and main menu and boards (see `client/main-menu-and-boards.md`).

## What it needs

[LemonLoader](https://github.com/LemonLoader/MelonLoader) on the community Quest build, and a [TavernLib](https://github.com/ModdingTavern/TavernLib) server. Servers should run TE's join guard set to refuse (`joinguard_mode=refuse`).

## Status

Public release, installed on every modded headset with the community Quest build. The DLL is public; the source is not.


---

# TavernKeeper

File: `mods/tavernkeeper.md`

Tabbed admin window of the client launcher once connected to a server console: Players, World, Build, Server, Prefabs (Save & Load), plus addon tabs, console drawer and player sidebar.

- Author: ModdingTavern team
- Kind: launcher addon
- Platform: PC
- Version: part of TavernLauncher; overhaul merged on the 1.8.6 branch, not yet in a release
- Status: Public release
- Repository: https://github.com/ModdingTavern/TavernLauncher

## What it does

TavernKeeper is not a separate app. It is the admin window inside the [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) client, opened with the TavernKeeper button. You give it a server address and a console token, it connects to that server's console, and then shows tabs: Players, World, Build, Server and Prefabs (Save & Load), plus any tabs that addons register. A console drawer shows the raw traffic and a sidebar lists the players online.

It is the work of the ModdingTavern team. A new layout comes from an overhaul by Shadow on the 1.8.6 branch.

## How it works

The window connects over the console WebSocket on port 1760. Until the connection succeeds it shows only a connect form; the tabs are built after that, so an addon tab is unreachable without a running server and a token. A window is one connection for its life: to reconnect, close it and open a new one.

In the overhauled line each tab is a mixin (`tabs/spawn.py`, `select`, `move`, `settings`, `saveload`, `admin`), sharing state through `models.py`. `window.api` wraps commands and returns a `Result` that tells a timeout from an error; the older `window._send_and_capture` still works. Tab names sit in a scrolling `widgets.TabBar`. Red buttons ask for confirmation, and a tab whose build raises shows an error card instead of vanishing. The sidebar polls `player list-detailed` every 10 s. Stop runs `save now` then `quit`, since `quit` saves and a hard kill loses recent changes. Destroy works by id through `wacky destroy`. Prefabs keeps a per-server cache, and [Prefab Loader](https://github.com/Nyx12012/Prefab-Loader) is built in there. Stable tab keys (`admin`, `settings`, `spawn`, `saveload`) were kept so saved tab orders still work.

## What it teaches

- Probe every console command live before designing a tab. It changed the design here: every targeted command takes a player id as well as a name, `player ban` does not exist (Kick & Ban uses `player kick` with the account id), and player commands report success when they matched nobody.
- The window lifecycle traps for tab addons: `build_fn` re-runs on Reorder Tabs, `send()` is silent on a dead socket, never sleep on the Tk thread. See addon traps (see `launcher/addon-traps.md`) and writing a launcher addon (see `launcher/writing-addons.md`).
- The console token gives full control of the world. Keep 1760 on loopback or behind a firewall; see auth and tokens (see `integration/auth-and-tokens.md`).

## What it needs

A server with a reachable console on 1760 and a console token. A launcher-hosted server starts the console itself; others can start it with `debug remote-console`. See reaching the console (see `integration/console-transports.md`).

## Status

Public release, part of the upstream launcher. The overhaul is merged on the 1.8.6 branch of the public repository and is not yet in a release.


---

# TavernLauncher

File: `mods/tavernlauncher.md`

Python/Tkinter launcher that patches the game (core patch DLL, MelonLoader, TavernLib, CircuitsVoiceChat, TavernEssentials), authenticates a player against a server's 1762 service, launches the game, hosts dedicated servers with a console, whitelist, tickets and log archive, and loads Python addons.

- Author: ModdingTavern team
- Kind: tool
- Platform: PC
- Version: 1.8.5 (the 1.8.6 branch is not yet in a release)
- Status: Public release
- Repository: https://github.com/ModdingTavern/TavernLauncher

## What it does

TavernLauncher by the ModdingTavern team is how most PC players and server owners run A Township Tale now that the official backend is gone. It comes as two programs.

The Client launcher patches the player's own game install, signs the player in to a community server and starts the game straight into it. Players can also join a server by typing its address. The Server launcher hosts a dedicated server on a Windows PC, with a console, a whitelist, tickets and a log archive in its window ([TavernKeeper](https://github.com/ModdingTavern/TavernLauncher) is that admin window). Both load Python addons.

The patch step installs the launcher's core patch (`themoddingtavern.dll`, a replacement `Root.Township.dll`), [MelonLoader](https://github.com/LavaGang/MelonLoader), [TavernLib](https://github.com/ModdingTavern/TavernLib) and optional mods such as [CircuitsVoiceChat](https://github.com/CircuitLord/CircuitsVoiceChat) and [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials).

## How it works

Python with Tkinter, shipped as PyInstaller one-file exes (`TavernLauncher - Client.exe`, `TavernLauncher - Server.exe`).

- **Sign in.** The client authenticates against the server's auth service on TCP 1762, then starts the game with `/access_token`, `/join_local_server /dev_server_ip <ip> /dev_server_port 1757`. A game started any other way has no tokens and never tries to join.
- **Hosting.** When the Server launcher hosts, it binds 1762 itself in a daemon thread (`auth_service.py`) and starts the game with `/launcherauth`, so [TavernLib](https://github.com/ModdingTavern/TavernLib)'s own auth stays off. Closing the window kills logins for everyone.
- **Other ports.** The console over WebSocket on 1760, the community listing over HTTP on 1763.
- **Addons** are imported before the window code and use `register_tab`, `register_post_auth_hook`, `register_auth_handler` and `register_header_button`. The bundled `custom_models` addon serves two asset endpoints on 1762 before auth.

## What it teaches

- Read the source, not the exe, and identify builds by hash: release zips have drifted from tags.
- Every release can change join compatibility (1.8.1 was a hard break) or add hooks. Pin the launcher release, which carries its [TavernLib](https://github.com/ModdingTavern/TavernLib), rather than [TavernLib](https://github.com/ModdingTavern/TavernLib) alone.
- Pull requests go to the active version branch, and the build script must install `websocket-client`.
- Tkhtml in the 1.8.4 help book segfaults when an addon reads an option a widget lacks, and importing `launcher_window` at load breaks later addons.

See TavernLauncher and TavernKeeper (see `launcher/launcher-overview.md`), launcher versions (see `launcher/launcher-versions.md`), writing an addon (see `launcher/writing-addons.md`), addon traps (see `launcher/addon-traps.md`) and the join path (see `hosting/join-path-and-config.md`).

## What it needs

Windows and an install of the game. Building it needs Python 3.14.

## Status

Public release under MIT; 1.8.5 is the latest release and the 1.8.6 branch is the active line. Launcher to [TavernLib](https://github.com/ModdingTavern/TavernLib) pairings: 1.8.1 with v1.3, 1.8.2 with v1.4.1, 1.8.3 with v1.5.1, 1.8.4 with v1.5.2, 1.8.5 with v1.5.3. Shadow has contributed to it. The [TavernLib](https://github.com/ModdingTavern/TavernLib) overhaul (security fixes, named console tokens) and the change from [CircuitsVoiceChat](https://github.com/CircuitLord/CircuitsVoiceChat) to [TavernVoice](https://github.com/Nyx12012/TavernVoice) are merged on the 1.8.6 branch of the public repository and are not yet in a release.


---

# TavernLib

File: `mods/tavernlib.md`

The MelonLoader plugin every community ATT server and launcher client runs.

- Author: ModdingTavern team
- Kind: library
- Platform: PC
- Version: 1.5.3 stable; 1.5.4-preview1
- Status: Public release
- Repository: https://github.com/ModdingTavern/TavernLib

## What it does

TavernLib by the ModdingTavern team keeps A Township Tale playable after the official backend shut down. It replaces the dead Alta services: account sign-in on TCP 1762, `users.json` identities and roles, the join filter, the console token, the community server listing, offline cosmetics, scene selection, and the `player`, `chunks` and `document` console modules restored from the game. Every community server runs it, and so does every client patched by [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher).

For a mod author it is the baseline: never design a fallback for a server without it.

## How it works

A [MelonLoader](https://github.com/LavaGang/MelonLoader) plugin (`public class Tavern : MelonPlugin`) in `Plugins\TavernLib.dll`, so it is up before any mod. It runs against the launcher's core patch, a replacement `Root.Township.dll`.

- **Boot.** `OnEarlyInitializeMelon` sets up services; on a server (`/start_server`) it logs "Booting TavernLib in server mode", ensures the console token and starts `TavernManager`, which reads every config file then. `OnInitializeMelon` registers its command modules. `OnLateInitializeMelon` adds a MonoMod hook on `SelectionCommandModule.FindObjects`.
- **Join.** `AuthManager.ManageAuthRequest` answers on 1762; `PlayerJoinFilter.FilterInvalidTokens` checks joins against `users.json`. `/launcherauth` hands auth to the [Server launcher](https://github.com/ModdingTavern/TavernLauncher).
- **Messages.** `MessageExpanderPatch` prefixes `ProcessSingleMessageFromData` and `StartSerialize` to widen message types from 5 to 8 bits. TavernLib uses messages 32 and 33.
- **Configs** are JSON in `%APPDATA%\TheModdingTavern\` through `ServerConfigFile<T>`; services through `TavernServices`.
- **Roles** (1.5.3): the public `TavernLib.ModdingApi.Roles` API reads roles such as `admin`, `moderator` and `owner` from `users.json`.

## What it teaches

- Identity must come from the connection login, not from what the client sends about itself. Stock [TavernLib](https://github.com/ModdingTavern/TavernLib) does not check that a join's id belongs to its token, so a server should run a join guard set to refuse, for example the join guard of [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) with `joinguard_mode=refuse`.
- Its logs carry secrets: 1.5.1 logs the full join JWT, 1.5.3 logs the listing token every heartbeat. Never post them.
- `ServerConfigFile<T>` returns null on a failed read up to 1.5.1 and has a create race in 1.5.4. Never Harmony-patch its generic classes under Mono: one patch broke every join.
- Its boot read happens before any mod loads, so a mod can repair it afterwards but not patch it.

See TavernLib (see `server/tavernlib.md`), players, connections and identity (see `server/players-and-identity.md`), roles and permissions (see `server/roles-and-permissions.md`), custom network messages (see `server/custom-messages.md`) and version compatibility (see `hosting/version-compatibility.md`).

## What it needs

[MelonLoader](https://github.com/LavaGang/MelonLoader) and the launcher's core patch on the game.

## Status

Public release under MIT. Latest stable is v1.5.3; `v1.5.4-preview1` makes a `/questScene` server a simple server for Quest; the source of that change is on the `1.5.4` branch. Shadow contributed the [TavernLib roles API](https://github.com/ModdingTavern/TavernLib) and a tutorial scene fix; the [TavernLib overhaul](https://github.com/ModdingTavern/TavernLib) of security fixes and named console tokens is merged on the 1.8.6 branch of the public repository and is not yet in a release.


---

# TavernLib (MrDuck fork)

File: `mods/tavernlib-mrduck-fork.md`

An early TavernLib snapshot that carries a runtime custom-item library: create items and register prefabs as network prefabs at runtime, with a per-mod hash registry.

- Author: MrDuckTheFifth
- Kind: library
- Platform: PC
- Version: unversioned fork
- Status: Public source
- Repository: https://github.com/MrDuckTheFifth/TavernLib

## What it does

An early snapshot of [TavernLib](https://github.com/ModdingTavern/TavernLib), kept in MrDuckTheFifth's repository and last changed in July 2026, that carries a library for custom items made at runtime. Its plugin metadata credits "Tavern Team", so which parts are this repository's own work and which are upstream code of the time is not settled. A mod can create a new item, turn a `GameObject` into a network prefab the server and clients both know, and keep the hashes it was given stable across restarts and updates. This page rests on reading its public source; it has no release.

## How it works

The work lives under `Library/NetworkPrefabs`, on a base from before [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.3 (the auth-layer merge).

- `NetworkPrefabRegistry.CreateNewItem(string itemName, ItemSettings settings)` builds an item from an `ItemSettings` object: physical material, docking positions, stack sizes, weight, loot value and category, pickup tags and grab settings.
- `RegisterAsNetworkPrefab(this GameObject prefab, MelonMod mod, string CustomPrefabId, Item item, params Type[] AdditionalClasses)` is an extension method that registers a prefab under a mod and a custom id, with extra component types attached.
- A hash registry file records, per mod, the hashes it owns: `HashRegistryFile { FormatVersion, NextHashId, Mods[] }` with `ModHashRegistry { ModId, LastKnownVersion, Installed, ItemHashes }`. Keying hashes on the mod and its custom id is what keeps a saved item pointing at the same thing after a restart.
- The two sides agree on the item set through a JSON sync sent as custom message 18 (`NetworkPrefabManager.JsonSync = (MessageType)18`). Message numbers above 31 need [TavernLib](https://github.com/ModdingTavern/TavernLib)'s widened message field; 18 sits inside the vanilla range, in a gap the game does not use.
- `NetworkPrefabPatches` wires it in: postfixes on `Socket.CreateConnection(string, int)`, `PrefabManager.PrepareSpawnSetups`, `NetworkScene.InitializeAsServer` and `ServerHandler.ConnectionCreated(Connection)`. [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) 1.0.4 patches the same seams, except that on the server it hooks `NetworkScene.FirstInitialize(bool)` instead of `InitializeAsServer`.

The rest of the repo is the [TavernLib](https://github.com/ModdingTavern/TavernLib) of its day. `Tavern.cs` declares `MelonInfo(typeof(TavernLib.Tavern), "TavernLib", "0.0.1", "Tavern Team", ...)` on a `MelonPlugin`. `Services/` holds an auth manager that listens on TCP 1762 for a launcher-side payload, and the listing types: `ServerConfig`, read from `server-config.yaml` in the game root with YamlDotNet, and `ServerEntry` and `ServerListing`, which post a cut-down copy of it (`MinimalServerConfig`) to the community server listing. `Patches/` holds:

- `TeenyPatches`, an offline stand-in for the dead Alta API: cosmetics presets kept as `%APPDATA%\A Township Tale\presets\<id>.preset` files (prefixes on `UserApiClient.GetAllCosmeticsPresets`, `CreateCosmeticsPreset` and `DeleteCosmeticPreset`), patches on the game's cosmetics lists, a prefix on `ReturnToMainMenuAction.LetGoValid`, an `ApplicationStartupManager.RunStartupActions` prefix that joins a local server when a launch flag is set (default port 1757), patches on the console token check and the join check, `Player.SyncCosmetics`, and a postfix on `MenuSettings.LocalGameServerInfo` that sets `ConnectionInfo.Address` and `GamePort`.
- `CosmeticsPatches`, a postfix on `ServerHostingGameMode.OnStartSucceeded` that calls `Purchasable.LoadAllIntoRAM()` and logs how long the call took (the method returns a `Task`, which the patch does not await).
- `SecurityPatch`, a server-side check at connection setup that kicks a joiner whose request a normal client never makes.

## What it teaches

The same JSON sync on message 18 carried on in MrDuckTheFifth's [SyncLib](https://github.com/MrDuckTheFifth/SyncLib), and other mods such as [ATT Repair Shop Standalone](https://github.com/calebv2/ATT-Repair-Shop-Standalone) and [Portal Gun](https://github.com/calebv2/Portal-Gun) also handle message 18. A connection has one handler per message number, so mods that share a number have to agree on the format and pass messages on to each other; how the mods sharing 18 do that is recorded in the message registry, not on this page. Claim numbers in a shared map before shipping: see the message number registry (see `reference/message-numbers.md`). The per-mod hash file is a good model for any mod that mints hashes, since a save hash is forever (hash registry (see `reference/hash-ranges.md`)). Why registering a prefab is not the whole story for new art is covered in registry injection (see `systems/registry-injection.md`) and what a server can and cannot add (see `systems/custom-content-limits.md`).

## What it needs

[MelonLoader](https://github.com/LavaGang/MelonLoader) and its own copy of [TavernLib](https://github.com/ModdingTavern/TavernLib), which replaces the upstream library. Custom items need the fork on the server and on every client.

## Status

Public source, no release, last changed in July 2026. It is based on a [TavernLib](https://github.com/ModdingTavern/TavernLib) that predates 1.3, so it does not carry later upstream fixes.


---

# TavernLib overhaul

File: `mods/tavernlib-overhaul.md`

Security fixes and named console tokens for TavernLib, with commands that answer what they did. Merged on the 1.8.6 branch of the public repository, not yet in a release.

- Author: Shadow
- Kind: library
- Platform: server only
- Version: based on 1.5.4
- Status: Public source
- Repository: https://github.com/ModdingTavern/TavernLib

## What it does

Ten changes to [TavernLib](https://github.com/ModdingTavern/TavernLib) on top of 1.5.4. They are merged on the 1.8.6 branch of the public repository and are not yet in a release. For a server owner running it: a join can no longer claim another player's id; the nameboard shield (member status) comes only from `users.json` roles `dev`, `mod` and `supporter`; only `owner` or `moderator` can change server settings from the in-game board; bans and the whitelist hold on the game port as well as on the auth port, with new `player ban <name> [reason]`, `player unban <name>` and `player banlist`; and console commands that used to answer "Success" while doing nothing now answer data or a reason. Two new files appear next to `users.json`: `console_tokens.json` and `console_token_log.jsonl`.

## How it works

Each change was verified on a local test server.

- **Join id.** A join whose id does not belong to its token is refused. The join handler never rethrows.
- **Config files.** `ServerConfigFile<T>` writes `.tmp` then `File.Replace` with a `.bak`, under one lock. `Update(Func<T, bool> change)` reads, changes and writes only when changed. An unreadable file keeps the last good copy and [TavernLib](https://github.com/ModdingTavern/TavernLib) refuses joins until it is fixed. Every model carries `[JsonExtensionData]`; new ids are highest plus one.
- **Logs.** No join tokens or credentials in the log.
- **Bans.** The game-port check takes the address from kcp2k, since `Connection.IpAddress` is null on a server.
- **Settings.** A postfix on `ServerSettingsSync.IsServerSyncPermitted` decides on the login connection's roles.
- **Port 1762.** `JoinRules` (shared with the game port, honours `whitelist_enabled`) and `AuthLimits` (failure and socket limits per address).
- **Named console tokens.** `ConsoleAuth`, `ConsoleTokenStore` and a log, with a `token` command module (`create`, `edit`, `revoke`, `rotate`, `log`, `whoami`). The validator checks expiry and compares in constant time. Limited tokens are default deny through a postfix on `CommandPart.RequirementsAreMet`. `token rotate owner` bumps a generation claim.
- **Answers.** `CommandResultPatches` returns the command's own exception and refuses a player list that matched nobody. `GameCommandPatches` fixes stock commands such as `time ofday` and `world caves teleport`, applied in `OnLateInitializeMelon`.

### The token module

Verified on a local test server. The verbs below are those on the 1.8.6 branch, which is not yet in a release. Only the owner token (or the server itself) manages named tokens.

- `token whoami`: which token this console logged in with and what it may run. Every token may run it.
- `token list`: every named token. Machine shape `Result.tokens[]` with `id`, `name`, `preset`, `access`, `status`, `created`, `expires`, `last_used`, `sessions`.
- `token create <name> <access> [days] [preset]`: access is `full` or command and module paths split by commas, such as `"player kick,player list"`. Days 0 never expire.
- `token edit <id> <access> [days] [preset]`: days -1 keeps the expiry. A token cannot switch between full and limited; make a new one.
- `token revoke <id>`, `token rotate <id>` or `token rotate owner`, `token show <id>`: revoke and rotate close the token's sessions.
- `token log [id|owner] [count]`: the newest log lines, as `Result.entries[]`.

Errors start with `Refused:`. `create`, `rotate` and `show` put the token text on the last line. `repeat` and every `token` command can never be granted to a named token, because `repeat` can run other commands. Named tokens work on port 1760 only: 1758 runs every command as the server, whatever token logged in. Granting `websocket subscribe` lets a token watch every command anyone runs. The permission postfix cost about 32 microseconds per command for a named token (35 for the owner) when measured on a local test server.

The public types, by name: `TavernLib.Backend.RemoteConsole.ConsoleAuth` (`Secret`, `CurrentOwnerToken()`, `EnsureOwnerToken()`, `WriteOwnerToken(string)`, `Mint(ConsoleToken)`, `Validate(...)`, `TokenIdOf(UserInfoWithPermissions)`, `B64Url(byte[])`); `ConsoleTokenStore` (`OwnerGeneration`, `Load()`, `EnsureLoaded()`, `Find(string id)`, `All`, `Update(Func<ConsoleTokenList, bool>)`, `Touch(string id)`, `Allows(string id, CommandPart part)`, `NeverGranted(string path)`, `PathOf(CommandPart)`, `NormalizePath(string)`) with models `ConsoleTokenList`, `ConsoleToken` and `ConsoleTokenFile : ServerConfigFile<ConsoleTokenList>`; `ConsoleTokenLog` (`Write(type, tokenId, address, command, result, reason)`, `Tail(tokenId, count)`, `Redact(text)`). `ConsoleTokenPatches` holds a prefix on the login check plus a postfix that keeps the verdict, the postfix on `CommandPart.RequirementsAreMet`, the command log on `TryLogConsoleCommandExecutionWithEventStream`, and an NLog filter that drops the game's refused-token lines. On the launcher side, `build_console_token` reads the owner generation.

## What it teaches

Prove each bug on stock before fixing it. Mono's `ReadAsync` ignores its cancellation token, so idle sockets need their own timer. `repeat` can run other commands and must never be granted to a limited token. Patches that reach Unity belong in `OnLateInitializeMelon`. See roles and permissions (see `server/roles-and-permissions.md`), players and identity (see `server/players-and-identity.md`), auth and tokens (see `integration/auth-and-tokens.md`), security posture (see `integration/security-posture.md`) and the result envelope (see `server/result-envelope.md`).

## What it needs

It replaces [TavernLib](https://github.com/ModdingTavern/TavernLib) on the server. Owner token rotation also needs a matching change in [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher), which is on the same 1.8.6 branch. [Tokens window](https://github.com/ModdingTavern/TavernLauncher) is the launcher side for managing named tokens.

## Status

Merged on the 1.8.6 branch of the public repository and not yet in a release. Verified on a local test server. Not fixed by it: `max_players` is still unenforced and the community listing is still plain HTTP.


---

# TavernLib roles API

File: `mods/tavernlib-roles-api.md`

Lets any server mod ask a player's users.json roles and hear when they change, without restarting the server.

- Author: Shadow
- Kind: library
- Platform: server only
- Version: shipped in TavernLib 1.5.3
- Status: Public release
- Repository: https://github.com/ModdingTavern/TavernLib

## What it does

Before this API, a server mod that wanted to know whether a player was a moderator had to read `users.json` itself, and a role change only took effect after a restart. Since [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.3 the static class `TavernLib.ModdingApi.Roles` answers that question and raises an event when roles change. A server owner edits a player's `roles` in `users.json`, saves, and within about two seconds the server and the player's client both know.

## How it works

The public surface is small:

```csharp
public static class Roles
{
    public static readonly TavernEvents.TavernEvent<RolesChange> RolesChanged;
    public static bool HasRole(Connection connection, string role);
    public static IReadOnlyList<string> GetRoles(Connection connection);
    public static IReadOnlyList<string> GetRoles(string username);
}
```

`HasRole` is case-insensitive and keys on `connection.UserInfo.Username`. `RolesChange` carries `Username`, `OldRoles` and `NewRoles`.

Underneath, `Roles` keeps its own immutable snapshot of every user's roles. Once a second, from `MelonEvents.OnUpdate`, it checks the file's modification time, and reloads only after the stamp has held still for one tick, so a half-written file is not read. A broken file logs one warning and the old roles stay. Old and new role sets are compared, so a rewrite that changes nothing stays silent. On a real change it re-sends message 32 (the roles message [TavernLib](https://github.com/ModdingTavern/TavernLib)'s client uses to show the settings board to moderators) to every online connection with that username, then raises `RolesChanged` on the main thread; a handler that throws is caught and logged. It runs only on a server; on a client the snapshot is empty.

## What it teaches

Never share the auth code's mutable config object: the auth path changes it on pool threads, so a separate immutable copy is the only safe thing to read from the main thread. Key on the login connection's username, never on anything the client sends about itself after joining. Settle-then-swap on a file's timestamp is a cheap, reliable hot reload. See roles and permissions (see `server/roles-and-permissions.md`), players and identity (see `server/players-and-identity.md`) and config and migration (see `server/config-and-migration.md`). [TavernLib overhaul](https://github.com/ModdingTavern/TavernLib) uses `HasRole` to gate server settings.

## What it needs

[TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.3 or later on the server. A mod that must also run on older servers can look the type up by reflection and fall back to reading `users.json`.

## Status

Released as part of [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.3, written by Shadow and merged upstream. Verified on a local test server: a role added in the file reached the client milliseconds after the reload, and broken JSON warned once and kept the old roles.


---

# TavernModels

File: `mods/tavernmodels.md`

Upload an AssetBundle on the server launcher; clients download it before launch; a plugin swaps its mesh onto a copy of a shipped prefab.

- Author: Teeny
- Kind: launcher addon
- Platform: PC
- Version: 1.0.0
- Status: Discontinued
- Repository: none public

## What it does

A launcher addon plus game plugin by Teeny that tried to give a server custom models. The server owner uploaded a Unity AssetBundle in the server app of [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher); players' launchers downloaded it before starting the game; a plugin in the game pasted the bundle's mesh onto a copy of a shipped prefab. It was removed from the launcher before any release. Described here from a decompile of the plugin and the old launcher code.

## How it works

Two halves:

- **Launcher side.** A pre-launch downloader: the client launcher asked the server's launcher for a manifest on port 1762 and downloaded the listed bundles before the game started.
- **Game side.** `TavernModels.dll` FNV-hashed `"custom:" + filename` into a 16-bit prefab number, copied a shipped prefab under that number and replaced its mesh with the one from the bundle. No `Item` was created for the copy.

Two launcher hooks from that era survive in [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) 1.8.5: `register_auth_handler` (runs before auth, not rate limited) and `register_post_auth_hook(fn(host, log_fn))`, which runs on the client after auth and before launch and is skipped on localhost.

## What it teaches

- Numbers derived from file names orphan saves: rename the file and every saved copy points at a number nobody registers.
- A prefab with no `Item` is not a full item: it cannot dock, stack or carry item data.
- Transport only through the launcher leaves out anyone who starts the game another way.
- Endpoints that run before auth with no throttle are an attack surface.

The approach that works registers both halves with fixed numbers and checks at join that the client carries the same content: see Custom objects with packs (see `systems/object-packs.md`) and the dead ends for server content (see `traps/dead-ends/server-and-content.md`).

## What it needs

The [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) server app and client launcher of that time, and the plugin on every client.

## Status

Discontinued. It was in the launcher for about six weeks and was deleted before it reached a release tag.


---

# tavernpy

File: `mods/tavernpy.md`

An async Python client for the 1760 console that connects, sends commands and receives game events, with reconnects handled.

- Author: Shadow
- Kind: library
- Platform: server only
- Version: 1.0.0
- Status: Public release
- Repository: https://github.com/Nyx12012/tavernpy

## What it does

The Python way to drive a stock community server from a bot or a script. It is the rebuilt successor of the py-tale library, which talked to Alta's cloud and died with it. `Console` is one connection to one server; `Tavern` holds one `Console` per server and keeps py-tale's method names (`create_console`, `send_command_console`, `console_sub` and the rest), so old py-tale code ports with few changes.

## How it works

It is an asyncio package on `aiohttp` (`tavernpy` on PyPI, MIT, Python 3.11 or newer). The wire logic matches [tavern-client](https://github.com/Nyx12012/tavern-client): the raw token as the first frame, silence read as a refusal after 10 seconds (`ConsolePermissionsDenied`), commands correlated by id, a `websocket subscriptions` priming round trip before `ready`, and subscriptions re-sent at 8, 20 and 40 seconds after each connect. A down server is retried every 10 seconds.

```python
import asyncio
from tavernpy import Console

console = Console("<SERVER_HOST>", token_file="console_token.txt")

@console.on("PlayerJoined")
async def welcome(event):
    await asyncio.sleep(30)
    await console.message(event.data["user"]["username"], "Welcome to the server!")
```

Event names match case-insensitively and unknown names pass through, so events added by server mods work. `command()` returns a `Reply` that keeps `result`, `result_string` and `error` apart, with `ok`, `check()`, `text`, `json()` and `roster()`. An optional `poll_join_leave` mode polls `player list` for servers that do not send join and leave events, and stops at the first real one. `trace=` or `TAVERN_TRACE` logs every frame with the token masked.

## What it teaches

After a restart a server runs no command for one to four minutes, then answers them all; late replies must still be matched, or subscribes look lost: a client that drops answers arriving after its own timeout loses them. Welcome a player on `PlayerJoined`, not on `PlayerStateChanged`, and wait about 30 seconds, since a message shown in the first 15 seconds is not displayed. Refuse quotes and control characters in names and text before building a command line. See client libraries (see `integration/client-libraries.md`), the event feed (see `integration/event-feed.md`) and the console binder (see `server/console-binder.md`).

## What it needs

Python 3.11 or newer, `aiohttp`, and a [TavernLib](https://github.com/ModdingTavern/TavernLib) server with port 1760 reachable and its console token.

## Status

Public release 1.0.0 on PyPI and GitHub, every feature verified live against stock [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.2 except the join and leave polling mode and player names with spaces, which were tested offline only.


---

# TavernVoice

File: `mods/tavernvoice.md`

Proximity voice for servers and players. The server starts a small relay beside the game so voice survives server hitches; players who cannot reach the relay port still talk through the game connection.

- Author: Shadow
- Kind: client+server
- Platform: PC
- Version: 2.0.3
- Status: Public release
- Repository: https://github.com/Nyx12012/TavernVoice

## What it does

Players within range (50 m by default) hear each other in 3D through the game's own audio, with moving mouths, mute, the native mic picker and an F5 settings window. On top of what [CircuitsVoiceChat](https://github.com/CircuitLord/CircuitsVoiceChat) offered it adds: voice that keeps flowing while the server hitches, mic icons on name boards (green while speaking, a red slash when muted, an orange slash when there is no mic), voice that follows a player into the character customizer, a `tavernvoice` console module for server owners, and a bridge so players still on [CircuitsVoiceChat](https://github.com/CircuitLord/CircuitsVoiceChat) can talk with TavernVoice players on a TavernVoice server.

## How it works

The same DLL runs both halves. The server half runs only when `/start_server` is on the command line, because `IsDummyLocalServer` and `IsHeadless` both mislead (the menu's dummy server and "show game" servers).

- **Relay.** The server mod unpacks an embedded Go program, `TavernVoiceRelay.exe`, under a hash name in `UserData`, and starts it with the port (UDP 1759), its own process id and a random key. The relay waits on its parent and exits with it, is respawned with backoff if it dies, and never decodes audio. It runs natively on Windows and under Wine, where it uses raw Winsock because Go's `net` UDP fails there.
- **Sessions.** On `ServerHandler.PlayerJoined` the server sends each player a token and tag in message type 36 on the fast unreliable channel (the reliable channel waits behind the world download). It sends the relay the roster over loopback and feeds it head positions 4 times a second. The relay forwards voice from bound endpoints to others in range. If the server freezes, positions go stale but voice keeps flowing.
- **Fallback.** A client that cannot reach the relay within 3 s sends voice through the game connection as type 36 and probes the relay with backoff. This path stalls with the server, like [CircuitsVoiceChat](https://github.com/CircuitLord/CircuitsVoiceChat) did. It needs [TavernLib](https://github.com/ModdingTavern/TavernLib)'s 8-bit message-type patch.
- **Audio.** Capture, Opus and playback are [CircuitsVoiceChat](https://github.com/CircuitLord/CircuitsVoiceChat)'s pipeline (winmm, Concentus, Wwise Audio Input through the [ModAudio soundbank](https://github.com/CircuitLord/CircuitsVoiceChat)); receive moved to a background thread.
- **Patches.** Vivox classes, `NameBoard.Setup` for icons, `PlayingToCustomizationTransition.TransitionToDestinationState` for the customizer anchor.
- **Config.** MelonPreferences category `TavernVoice` (`RelayPort`, `RelayEnabled`, `RangeMeters`, `PositionRateHz`, `InGameFallback`, `CvcBridge`). Clients take the port from the session.

Wire formats and states are on proximity voice (see `systems/proximity-voice.md`); ports on network ports (see `reference/ports.md`); type 36 on message numbers (see `reference/message-numbers.md`).

## What it teaches

A separate process is the only thing immune to server hitches: an in-process thread still stops for Mono's garbage collector. Stamp voice with `connection.UserInfo.Identifier`, never the client-rewritable player field. A forward sequence jump should resync, not mute the rest of a sentence. Rebind emitters when the listener set dips after death or teleport. See measurement and voice traps (see `traps/measurement-and-voice.md`).

## What it needs

[MelonLoader](https://github.com/LavaGang/MelonLoader), stock [TavernLib](https://github.com/ModdingTavern/TavernLib), and two files on the server and on every player's PC: `Mods/TavernVoice.dll` and `UserLibs/Concentus.dll` ([CircuitsVoiceChat](https://github.com/CircuitLord/CircuitsVoiceChat)'s build). Open UDP 1759 on the server for lag-proof voice. Remove any `CircuitsVoiceChat*.dll`: TavernVoice refuses to run beside it.

## Status

Public release, latest 2.0.3. Verified on a local test server (a 2 s server block gave a 26 ms worst voice gap on the relay path against about 2 s in-game) and verified live in two-player tests over the internet. Quest players talk to it through QuestVoice. The [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) change from [CircuitsVoiceChat](https://github.com/CircuitLord/CircuitsVoiceChat) to TavernVoice is merged on the 1.8.6 branch of the public repository and is not yet in a release. Built from CircuitLord's MIT source, credited in its licence.


---

# The Lucky Spriggull

File: `mods/the-lucky-spriggull.md`

Coin slot machine structure with betting, payouts and bonus boosts done by the server.

- Author: EpicSn1pez02
- Kind: client+server
- Platform: PC
- Version: 2.0.0
- Status: Public source
- Repository: https://github.com/EpicSn1pez02/TheLuckySpriggull

## What it does

A coin slot machine that admins place in the world. Players put coins in the slot, pull the lever and watch the reels spin, with bulbs, fireworks and a Winnings bubble to collect from. The server decides bets, spins, payouts and bonus boosts, and its payout setting sets the prizes; by default 20x, 5x, 3x and 2x.

This description comes from studying its client half. Its own README was not read for this page.

## How it works

The machine is prefab `21251`, built in code on both the server and the client rather than loaded from a bundle. Its docks are grafted from stock parts: the ATM Coin Bank, the Trade Deck and the Gacha Handle, in a fixed order (in, out, signal, bet, then the handle). Because both sides build it, the embedded entities, their order, hashes and network behaviours are part of the network contract: the coin slot, the Winnings bubble, the result signal and the lever only sync when the client's copy matches the server's. On PC the client smooths its metal textures and book drawings by reading pixels back, with plain textures as a fallback. Admins spawn it with `spawn <player> 21251`.

## What it teaches

- A structure built in code on every machine needs no asset bundle, but any change to what it copies, its order or what it strips breaks older clients.
- Keeping the money logic on the server means a client only draws.

## What it needs

`TheLuckySpriggull.dll` 2.0.0 on the server and every PC player. Other dependencies are not recorded here.

## Status

Public source by EpicSn1pez02; whether there is a packaged release is not known.


---

# TheServerModlib

File: `mods/theservermodlib.md`

Starter kit with command router, spawn utility, reflection helper, two examples and infinite shops.

- Author: unknown
- Kind: server mod
- Platform: server only
- Status: Public source
- Repository: none public

## What it does

A template for starting a server mod, titled "ATTModSDK" in its README. It gives you the plumbing most server mods rewrite (commands, spawning, reflection), two example mods, and an infinite server-owned shop built from the game's own trade vendor. The description comes from reading its source zip; no author is named in it.

## How it works

It is a [MelonLoader](https://github.com/LavaGang/MelonLoader) server mod in source form:

- `CommandRouter.Register(name, help, handler)` routes typed commands, with an F2 command bar.
- `SpawnUtil` wraps the game's in-process spawn: it checks that the code runs on the host, looks up the prefab, and spawns near a player through `SpawnInternal` on a scene entity's spawner.
- `ReflectUtil` wraps Harmony's `Traverse` for private fields.
- `dumpprefabs <text>` searches live prefabs by name, because prefab hashes can change between game versions.
- Examples: `CoinSpawner` and `PlacerOrbs` (retargets placer orbs).

`ServerOwnedShops` is the most reusable part. It spawns a TradeVendor booth (prefab `30016`) and takes it over: sets `Owner` to a sentinel, calls `taxManager.CancelTimer()`, sets prices by `ForceAmount(n)` on the private `coinCounter` and `itemCounter`, stocks it with `pickup.DockInto(null, stockDock, 1, true)` plus `ForceLastInteractedPlayerID(...)`, and restocks on `stockDock.ItemUndocked`. Players buy through the native booth with no new UI.

## What it teaches

Native-UX shops are possible: drive a stock booth from the server instead of inventing an interface. And never trust a prefab hash copied from an old note: look it up on the running build. See spawning and save strings (see `server/spawning.md`), entities, prefabs and hashes (see `server/entities-and-prefabs.md`) and modules and console commands (see `server/modules-and-commands.md`) for the console route most community servers use.

## What it needs

[MelonLoader](https://github.com/LavaGang/MelonLoader) on the server.

## Status

Public source, apparently a GitHub zip, with no release. Research only: read from its source, not run.


---

# Toggle Mods

File: `mods/toggle-mods.md`

A window that lists the mods in Mods and Mods-disabled and moves them between the two with os.rename, never overwriting, applied on the next game start.

- Author: Shadow
- Kind: launcher addon
- Platform: PC
- Version: 1.0.0
- Status: Public release
- Repository: https://github.com/Nyx12012/-Client-Addon-ToggleMods

## What it does

Toggle Mods opens a window that lists every mod in the game's `Mods` folder and in a sibling `Mods-disabled` folder, each with a checkbox. Tick or untick, press Apply, and the files move; the change takes effect the next time the game starts. It counts `*.dll` files and subfolders that carry a manifest. Config text files and folders that are not mods are never moved. A mod present in both folders shows locked in red, since moving either copy would overwrite the other.

## How it works

It is a launcher addon for the client and the server launcher. Apply moves each file with `os.rename` between `Mods` and `Mods-disabled`, which never overwrites. Mod folders whose names start with `~` or `.` are skipped. If a move fails, for example because the game still holds the file open, a red status line names that mod and it stays where it was; the other changes still apply.

Its button packs after Mods Folder (from [Open Folders](https://github.com/Nyx12012/-Client-Addon-OpenFolders)) when that exists, or after Mods, so the order comes out right whichever idle callback runs first.

## What it teaches

- Use a sibling folder, not `Mods\Disabled\`: [MelonLoader](https://github.com/LavaGang/MelonLoader) also scans subfolders that have a `manifest.json`.
- [MelonLoader](https://github.com/LavaGang/MelonLoader) holds mod files open while the game runs, so mod sets change only with the game closed.
- A Tk `BooleanVar` that nothing references is garbage collected and its checkbox shows unticked. The locked rows hit this; keep a reference.

See addon traps (see `launcher/addon-traps.md`). For whole sets of mods, see [Modpacks](https://github.com/Nyx12012/-Client-Addon-Modpacks).

## What it needs

[TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) 1.8.3 to 1.8.5, and the game closed when you apply.

## Status

Public release with source, version 1.0.0. Turning a mod off and back on with the real 1.8.4 exe was verified.


---

# Tokens window

File: `mods/tokens-window.md`

Server launcher window to create and edit named console tokens with chosen permissions. Needs TavernLib 1.5.4, which is not released.

- Author: Shadow
- Kind: launcher addon
- Platform: PC
- Status: Public source
- Repository: https://github.com/ModdingTavern/TavernLauncher

## What it does

The Tokens window is a server launcher window for named console tokens. Instead of one all-powerful console token, a server owner creates tokens by name, ticks the commands each one may use, and hands a limited token to a helper or a tool.

## How it works

It lives in the [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) server as `server/core/tokens_window.py`. It asks the running server for its real command tree with `help modules` and shows it as a tree of checkboxes. It hides commands that make no sense to grant: `token` and `repeat`, client-only commands, commands not allowed over the remote console, and permission-only commands outside the named-token roles. Console calls run on a worker thread with a queue that Tk polls, because calling `after` from a thread fails when Tk is not in its main loop. Tokens are stored in `console_tokens.json`; token fields are snake_case while the help JSON is PascalCase.

## What it teaches

- The window only edits a file. Enforcement has to live in [TavernLib](https://github.com/ModdingTavern/TavernLib), as a postfix on `CommandPart.RequirementsAreMet`. `repeat` can run other commands, so the window never offers it.
- Named tokens come from the [TavernLib overhaul](https://github.com/ModdingTavern/TavernLib), merged on the 1.8.6 branch of the public repository and not yet in a release. No released [TavernLib](https://github.com/ModdingTavern/TavernLib) carries them, so the window shows "needs 1.5.4".
- Tests that touch tokens write the real `console_tokens.json`; back it up and restore it.

See auth and tokens (see `integration/auth-and-tokens.md`) and roles and permissions (see `server/roles-and-permissions.md`).

## What it needs

A server running the [TavernLib overhaul](https://github.com/ModdingTavern/TavernLib) (on the 1.8.6 branch, not yet in a release). No released [TavernLib](https://github.com/ModdingTavern/TavernLib) has named tokens.

## Status

Public source, no release. Verified on a local test server.


---

# Town-Cleanup

File: `mods/town-cleanup.md`

Python launcher addon that sends `wacky destroy-free` on a timer to clear dropped items from a server.

- Author: Ravens-TavL-addons
- Kind: launcher addon
- Platform: server only
- Version: v1.0.3
- Status: Public release
- Repository: https://github.com/Ravens-TavL-addons/Town-Cleanup

## What it does

Town-Cleanup by Ravens-TavL-addons is a [TavernKeeper](https://github.com/ModdingTavern/TavernLauncher) addon for server owners. It is meant to clear dropped items from a server on a timer, so a busy town does not fill up with litter. This page rests on reading its public source at v1.0.3. Research only: the addon was not run.

## How it works

It runs inside [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) on the server side. It opens a websocket console client to the server and sends `wacky destroy-free {item}` for each configured item, from a background thread started when the addon loads.

`wacky destroy-free` is not in the stock game assembly. It comes from the patched game assembly that the launcher loads on servers it runs, described there as destroying all objects of a type that are unchilded. So the addon depends on a launcher-run server. Its exact matching rules (exact or case-folded names) were not verified.

## What it teaches

These lessons apply to any addon that works from a background thread:

- A thread started at load can fail before its loop is ever reached, for example on a name that is not assigned yet. A daemon thread in a windowed launcher has no visible stderr, so such a crash leaves no trace. Catch exceptions on your own threads and write them to your own log file. See addon traps (see `launcher/addon-traps.md`) and launcher addon traps (see `traps/launcher-addons.md`).
- Never log the console token. If an addon's log holds it, redact it before sharing that log.
- Check that a console command exists on the server you target before relying on it; stock and launcher servers differ.
- A destructive job such as item cleanup is safer with a dry run that only counts, a protect list, and a guard that skips parts mounted on structures.

## What it needs

[TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) running the server, with its console websocket.

## Status

Published by its author as v1.0.3.


---

# Town-Crier

File: `mods/town-crier.md`

The official ATT Discord bot, run by Alta: live server list, account linking, playtime and supporter role sync.

- Author: Alta staff
- Kind: bot
- Platform: server only
- Status: Discontinued
- Repository: none public

## What it does

Town-Crier was the official ATT Discord bot, run by Alta. It showed the live server list with who was on each server, linked Discord accounts to game accounts, reported playtime, kept supporter roles in sync and searched the old wiki.

## How it works

It is an outside program that used only the Alta web API and Discord. It never touched a game server's console. The description here rests on reading a surviving fork of its source (GPL; the upstream repository was deleted). The fork has 161 commits, mostly by Alta staff.

Its features, as a checklist:

- A live server list with per-server rosters and a supporter badge. PvP rosters were hidden from non-moderators.
- Account linking through a short lived token issued by the platform.
- Playtime and account lookup commands.
- Supporter role sync with expiry tracked by day.
- Wiki search.
- A command that kicks bot accounts, with dry run as the default.
- Reaction roles and activity roles.

alta-jsapi, Alta's client for the same web API, survives too and documents its data shapes.

## What it teaches

The feature list is a good scope for a community server's bot, and the dry run default on a destructive command is a habit worth copying (see persistence and safety (see `server/persistence-and-safety.md`)). A community bot today has to work from the server's console instead of a cloud API; see Discord bots (see `integration/discord-bots.md`) and [ATT Admin Bot](https://github.com/Nyx12012/att-admin-bot) for one built that way.

## What it needs

The Alta web API, which no longer exists.

## Status

Discontinued. Read for its design: the code is GPL, so reusing it would bring the GPL's terms with it.


---

# TownshipGI

File: `mods/townshipgi.md`

Approximate real-time global illumination and moonlight for the PC client.

- Author: CircuitLord
- Kind: client mod
- Platform: PC
- Version: 0.1.0
- Repository: none public

## What it does

Adds real-time approximate global illumination (bounce light) to the world, and a moonlight system for the night. It is a client-only visual mod. The description comes from a static read of its DLL and its shader bundle.

## How it works

It is a [MelonLoader](https://github.com/LavaGang/MelonLoader) client mod of about 3,700 lines with no Harmony patches at all. It ships a 25 KB bundle, `townshipgi.bundle`, with three shaders: `Hidden/TownshipGIVolume` (required), plus Probes and Moon (optional).

- Camera discovery without naming game types: it enumerates `Camera.allCameras` and picks the stereo camera that clears to skybox or solid colour at the lowest depth.
- It injects a CommandBuffer per eye, with a `MaterialPropertyBlock` carrying `_ForceEye`, and a `GI_MONO` keyword plus explicit inverse matrices for flatscreen.
- The fullscreen pass is a `DrawProcedural` of a single three-vertex triangle at `CameraEvent.BeforeForwardAlpha`, blending in the shader, with the buffer rebuilt only when the pass or stereo mode changes.
- Settings are ten MelonPreferences entries with a readable description on every key, read live through `.Value`, and sub-modules such as the moonlight own their own preferences.

## What it teaches

It is a complete example of VR post effect plumbing: stereo-safe, no Blit, no patches, and settings that explain themselves. See lighting, post-processing and recolour (see `client/lighting-post-recolour.md`).

Two limits apply to any effect of this kind. Work done on the main thread every frame, such as a light probe solver, is where the frame cost goes (graphics levers and performance (see `client/graphics-and-performance.md`)). And a client time-of-day override loses to the server: `FixedDaytime` in the server config re-asserts `DayTimeManager.isUpdatingDaytime`, silently undoing client changes, so day and night belong on the server.

## What it needs

[MelonLoader](https://github.com/LavaGang/MelonLoader) on the PC client, with the shader bundle beside the DLL.

## Status

Version 0.1.0 beta by CircuitLord. Whether and where it was published is not known. Research only: read statically, not run.


---

# TownwatcherBot

File: `mods/townwatcherbot.md`

Discord bot skeleton plus a Python console websocket client for event watching.

- Author: Tavern-Watcher
- Kind: bot
- Platform: server only
- Version: unversioned
- Status: Public release
- Repository: none public

## What it does

A small Discord bot that watches a server and posts what happens there as embeds, coloured by kind of event: a player killed, chunk changes, inventory tracking, trade deck activity. The bot side is a starting point to build on; the part most worth reading is the console client underneath. The description comes from reading its source.

## How it works

It is an outside program in Python, not a game mod. The `TownTale` package holds the console client (`client.py`), a logger and the bot entry points.

The client opens a websocket to the server console on port 1760 and speaks its JSON framing directly. Each command goes out as:

```
{"id": 1, "content": "websocket subscribe PlayerJoined"}
```

Replies come back as typed messages such as `SystemMessage`, and the client matches each reply to its command by `commandId`. Subscriptions use `websocket subscribe <Event>`, after which event messages arrive unprompted on the same socket.

## What it teaches

It shows the console wire format plainly: an incrementing id per command, a `content` string, and replies keyed by `commandId`. That is enough to write a console client in any language. See reaching the console (see `integration/console-transports.md`), the event feed (see `integration/event-feed.md`), client libraries (see `integration/client-libraries.md`) and Discord bots (see `integration/discord-bots.md`).

Keep console tokens and bot tokens in configuration that never enters a repository. A console token carries the policy of whoever it was issued to. See auth and tokens (see `integration/auth-and-tokens.md`).

## What it needs

Python, a Discord bot application, and a console token for the server it watches.

## Status

Public source by Tavern-Watcher, unversioned. Research only: read from its source, not run.


---

# TutorialWorld

File: `mods/tutorialworld.md`

Makes both the client and a local server pick the Tutorial scene instead of the overworld.

- Author: Circl
- Kind: client+server
- Platform: PC
- Version: built for Root.Township 0.0.39.2
- Repository: none public

## What it does

A tiny community mod that sends a local server, and the client that joins it, into the game's Tutorial scene instead of the overworld. The author field inside the DLL names Circl, and that field is the only credit we have for it. The Tutorial scene is a void with a spawn point and a few islands, which makes it a quiet place to build or test. This description rests on reading the DLL (about 5 KB, built against game assembly version 0.0.39.2) by metadata and IL only; no source or release notes were seen.

## How it works

Two [HarmonyX](https://github.com/BepInEx/HarmonyX) postfixes, both setting `SceneIndex = 1`:

- On the client, after the `JoinedServerGameMode(GameServerInfo)` constructor, so every join loads scene 1.
- On the server, after `MenuSettings.LocalGameServerInfo`, so the local server starts in scene 1.

`SceneIndex` is an ordinal into the private array `MenuSettings.gameScenes[]`, where 0 is the overworld and 1 is Tutorial. It is not Unity's build index, which numbers scenes differently.

## What it teaches

These are the two seams any mod that picks a scene has to cover: the client's join and the local server's start. Two lessons come with them:

- Because the client postfix applies to every join, a client with it installed cannot join a normal overworld server. Remove it when you are done, or use a design where the server announces the scene.
- A forced scene on the default local profile writes into the overworld's save folder. Give it its own folder or back up first.

See worlds and scenes (see `systems/worlds-and-scenes.md`).

## What it needs

[MelonLoader](https://github.com/LavaGang/MelonLoader) and [HarmonyX](https://github.com/BepInEx/HarmonyX), with the same DLL on the local server and the PC client.

## Status

Unknown. Only the DLL was seen; no repository was found. It targets an older game build, so check it loads before relying on it.


---

# UnityExplorer

File: `mods/unityexplorer.md`

In-game inspector and C# console; its `Scripts/startup.cs` auto-run makes it a runtime probe channel and, on the flatscreen client, a hand-driven inspector (F7 frees the cursor).

- Author: sinai-dev
- Kind: external
- Platform: PC
- Version: 4.9.0 Mono + UniverseLib 1.5.1
- Status: Public release
- Repository: https://github.com/sinai-dev/UnityExplorer

## What it does

UnityExplorer by sinai-dev is a general Unity runtime inspector: an object explorer, a component inspector and a C# console that compiles and runs code inside the game. For this game it answers what static reading cannot, such as the names of GameObjects, which cameras exist and what layers they draw, because the decompile holds code only.

## How it works

The Mono build for [MelonLoader](https://github.com/LavaGang/MelonLoader) (4.9.0 with UniverseLib 1.5.1 here) sits in `Mods/sinai-dev-UnityExplorer/`. Two ways to use it:

- **Self-arming scripts.** A file named `Scripts/startup.cs` runs automatically at launch; any other `.cs` in `Scripts/` is inert until evaluated. That makes it a runtime probe: copy the script in, launch once, read the output from `UserData/`, remove the script. In VR this is the only route, since the game's VR input module takes the mouse and the overlay cannot be clicked.
- **By hand on a flatscreen client.** With FlatscreenATTMod, F7 frees the cursor. Object Search can return nothing: keep "Searching for" on UnityObject, put `UnityEngine.GameObject` in the class filter and the name in "Name contains", or go straight to the C# console (`GameObject.Find("...").SetActive(false)` works).

## What it teaches

`startup.cs` is loaded into the console's input field, which has a 16000 character limit, and then evaluated from that truncated text. A long but valid script fails with `CS1039 Unterminated string literal` near character 16000, and an offline compile never shows it. The way out is the overload `Evaluate(string input, bool supressLog)`, which compiles its argument directly: a small bootstrap reads the real body from a sibling file and passes it to that overload by reflection, one frame later via `Application.onBeforeRender`. The script body is compiled as a void method under C# 5, so `return <expr>`, `using` directives, interpolation and `?.` all fail. F7 also clashed with the older flatscreen mod's menu key. See runtime probes (see `setup/runtime-probes.md`) and client traps (see `traps/client-mods-and-vr.md`).

## What it needs

[MelonLoader](https://github.com/LavaGang/MelonLoader) on the PC client, and UniverseLib 1.5.1 beside it.

## Status

A public tool by sinai-dev, verified live on the PC client. This page covers how to use it with this game.


---

# VanishQuickAccess

File: `mods/vanishquickaccess.md`

Adds an Admin bubble with nested bubbles to the quick access wheel.

- Author: unknown
- Kind: client mod
- Platform: PC
- Version: 1.0.0
- Repository: none public

## What it does

Adds an "Admin" bubble to the VR quick access wheel. Opening it fans out four child bubbles for admin actions, so an admin can use them in the headset without a keyboard. It pairs with ATTAdminTools, which does the work. The description comes from reading its DLL; the author field is the template placeholder `YourName`.

## How it works

It is a [MelonLoader](https://github.com/LavaGang/MelonLoader) client mod. It puts a Harmony prefix (not a postfix) on `InitializeControllerExtension` and appends a new entry to the `quickAccessMenus` array there. Because it runs before the method, the game's own `InitializeForPlayer` loop then sets up the new entry along with the native ones.

It never edits an existing `QuickAccessMenuAction`. Those are shared ScriptableObjects, so changing one changes it for every wheel that uses it. For the icon it borrows a native prefab, and the child bubbles are built with `Settings.MenuPrefabDefinition` plus `AddNested`.

## What it teaches

This is where the append-not-mutate rule for the wheel comes from: add your own actions to the array, and leave the shared assets alone. `CloseAndClear()` releases everything passed to `AddNested`, so the mod only has to drop its own references. The mod does not subscribe the game's own `newBubbleMarked += CheckClose`, so its submenu stays open until the whole wheel closes; adding that subscription gives the native auto-collapse. See quick access bubbles (see `client/quick-access-bubbles.md`).

## What it needs

[MelonLoader](https://github.com/LavaGang/MelonLoader) on the PC client, and ATTAdminTools for the actions behind the bubbles.

## Status

Version 1.0.0, author not attributable. Whether it was published as a release is not known. Research only: read statically, not run.


---

# ViridiumBuff

File: `mods/viridiumbuff.md`

Buffs Viridium damage (1.75 to 2) and durability (1.5 to 4.5).

- Author: CG-Nik
- Kind: server mod
- Platform: server only
- Version: 1.0.0
- Status: Public release
- Repository: https://github.com/CG-Nik/ViridiumBuff

## What it does

ViridiumBuff, by CG-Nik, makes Viridium a stronger metal: its damage multiplier goes from 1.75 to 2 and its durability multiplier from 1.5 to 4.5. It is a server-only mod, so players install nothing. This page is written from reading its source.

## How it works

In `OnLateInitializeMelon`, and only when `NetworkSceneManager.IsServer` is true, it finds Viridium (material hash 16222, named Orchi Alloy in the game data) and writes the private `damageMultiplier` and `durabilityMultiplier` fields of its `PhysicalMaterial` by reflection.

The damage change applies as it is. The base game never applies a material's durability multiplier (see repair and durability (see `systems/repair-and-durability.md`)), so today Viridium wears like any other metal, and the durability value counts only on a server that also has a per-material durability fix.

[MateriaLib](https://github.com/Circl-NoE/ATTMateriaLib) 1.3.0 has that fix. To use it, wrap the existing material in a `LibMaterial` with `addToList = false` and `useDurabilityMultiplier = true`, add it to `LibMaterial.NewMaterials`, declare `[assembly: MelonAdditionalDependencies("MateriaLib")]`, and target net48. That pairing is a change to the mod's source, not part of release 1.0.0.

## What it teaches

- A field that exists on a game type is not proof the game reads it. Check for a reader before you tune a value.
- With a working multiplier, 4.5 makes Viridium 4.5 times tougher than it is today, not three times tougher than an old 1.5.
- If a project's post-build step copies into the game's `Mods` folder, build it against a scratch game path.
- A tuning mod that writes a material only when its own setting differs from the game value leaves changes made by other mods, such as this one, in place.

## What it needs

Released version: [MelonLoader](https://github.com/LavaGang/MelonLoader) on the server. With the durability change: [MateriaLib](https://github.com/Circl-NoE/ATTMateriaLib) 1.3.0 or newer, which must then be on the server and on clients.

## Status

Public release 1.0.0, MIT licensed. The [MateriaLib](https://github.com/Circl-NoE/ATTMateriaLib) opt-in described above is not part of that release.


---

# WaypointMinimap

File: `mods/waypointminimap.md`

Minimap plus world beacons with distance labels and saved waypoints.

- Author: TheThinker
- Kind: client mod
- Platform: PC
- Version: 1.0.0
- Repository: none public

## What it does

Two features in one PC client mod. A minimap window on the desktop mirror, and waypoints: glowing beacon columns placed in the world, each with a label showing its distance, saved between sessions. The description comes from reading its DLL and that of its earlier draft, WaypointMinimap 0.1.0.

## How it works

It is a [MelonLoader](https://github.com/LavaGang/MelonLoader) client mod and needs nothing on the server.

The minimap half is an IMGUI window (window id `88323`) calibrated against six reference vectors, with `TownshipMapPieceCount = 17` map pieces.

The waypoint half is its own:

- Each beacon is `GameObject.CreatePrimitive(PrimitiveType.Cylinder)` with its collider destroyed, so it stays out of physics and out of editor raycast picking, and an emissive material from `Shader.Find("Standard")` with `_EMISSION` on.
- The distance label is a `TextMesh` on a bare GameObject, turned to the camera with `LookAt` and then `Rotate(0, 180, 0)` so the text is not mirrored.
- Waypoints are saved in `MelonLoader/Waypoints.txt`.

## What it teaches

The beacon and billboard technique is reusable for any world marker, and unlike the IMGUI minimap the beacons are visible in the headset. The label update is guarded with `if (tm.text != next)`, because every assignment to `TextMesh.text` rebuilds the mesh. See HUD, map overlays and nameplates (see `client/hud-and-overlays.md`).

General rules for a mod of this kind: parse a saved file line by line with a guard, so one bad line does not break loading; exclude Shift when checking a plain key, or Shift+N also fires the N action. WaypointMinimap writes the same `Waypoints.txt`, so run only one of the two.

## What it needs

[MelonLoader](https://github.com/LavaGang/MelonLoader) on the PC client.

## Status

Version 1.0.0 by TheThinker, which supersedes WaypointMinimap 0.1.0. Research only: read statically, not run.

