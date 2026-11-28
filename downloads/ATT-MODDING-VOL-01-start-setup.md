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

This file is volume 1 of 13: Getting started and setting up. Links written as (see `path`) name a handbook page. A page that is not in this file is in one of the other volumes:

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
- `ATT-MODDING-VOL-13-mods.md`: Mod catalog, one entry per mod

---

# Start here

File: `start/index.md`

How the game is built, which surface to mod, and the ecosystem around it.

If the game's internals are new to you, read this section first and in order. It gives the facts every later page assumes: what runs where, which loader loads what, and which of the five places a feature can live in.

How the game is built (see `start/how-the-game-is-built.md`) is the runtime in one page: a Unity game on Mono for PC and the dedicated server, the same game compiled with IL2CPP for Quest, and community servers on [TavernLib](https://github.com/ModdingTavern/TavernLib) in place of the official ones. Pick the right surface (see `start/pick-your-surface.md`) is the decision that saves the most time, because a feature built on the wrong side either cannot work or cannot be trusted. Your first hour (see `start/first-hour.md`) takes you from nothing to a mod that loads and logs. The modding ecosystem (see `start/ecosystem.md`) maps the libraries, loaders, launcher and tools other modders already use, so you build on them instead of beside them.

The glossary (see `start/glossary.md`) is the page to come back to when a later page uses a word you do not know.


---

# How the game is built

File: `start/how-the-game-is-built.md`

The runtime facts everything else assumes, on PC, on the dedicated server and on Quest.

A Township Tale is a Unity game by Alta that ships in two very different builds: a Mono build for Windows (which is also the dedicated server) and an IL2CPP build for Meta Quest. Alta's cloud is gone, so every running server today is community hosted and everything the cloud used to do has been rebuilt by the community. This page collects the facts that the rest of the handbook takes for granted: engine and runtime, loaders, version numbers, the machines involved, what replaced the dead services, and which process is the authority for what. Read it once before your first build, and come back to the table at the end when you need a number.

Game updates have stopped. That matters more than it sounds: the game's own mechanisms will not move under you, so the right long-term answer is almost always to use the game's native way of doing something and wrap it in a library, rather than patch around it.

## The PC build

The PC client and the dedicated server are the same Windows executable. Everything below was read from a live install and its [MelonLoader](https://github.com/LavaGang/MelonLoader) log, and is verified.

- **Engine:** Unity `2020.3.23f1`.
- **Scripting backend:** Mono (MonoBleedingEdge), x64. There are 269 real managed DLLs in `A Township Tale_Data\Managed\` and no `GameAssembly.dll` or `il2cpp_data`, so the game's code is ordinary .NET IL you can decompile and reference.
- **Main game assembly:** `Root.Township.dll`, about 8.5 MB and about 9,123 types (about 462,000 lines when decompiled to one file). Other gameplay code lives in `Alta.*` and `Township.*` assemblies; many registries, for example, sit in `Alta.Values.dll`.
- **Game build string:** `main-1.7.2.1.42203`. The same string is reported by the PC client, the dedicated server and the store Quest build.
- **Render pipeline:** the built-in pipeline in deferred mode, with a custom deferred shader (`Hidden/Light Bouncing Model Deferred`). There is no URP, no HDRP and no post-processing Volume on the eye camera.
- **Input:** Active Input Handling is set to the Input System package (new). Every read of the legacy `UnityEngine.Input` class throws `InvalidOperationException`. Use `UnityEngine.InputSystem` (`Unity.InputSystem.dll` is in `Managed`).
- **Art:** Unity Addressables `1.18.19`: a 3.3 MB `catalog.json` over 646 bundles with opaque hash names under `A Township Tale_Data\StreamingAssets\aa\StandaloneWindows64`. Bundles cannot be told apart by file name.
- **Audio:** Wwise, with Unity audio disabled.
- **Cameras:** `Camera.main` is null in a running game (a runtime probe counted 24 cameras). The real eye camera is the `Camera` named `VR Head (eye)` under the player controller with `stereoEnabled == true`.

> **Trap: A client mod's hotkeys never fire and nothing is logged**
>
> **Cause.** The game uses the new Input System, so `Input.GetKeyDown` and every other legacy `UnityEngine.Input` read throws `InvalidOperationException`. Inside `OnUpdate` that exception repeats every frame and the feature silently does nothing.
>
> **Rule.** Read devices through `UnityEngine.InputSystem`: `Keyboard.current[Key.F1].wasPressedThisFrame`, `Mouse.current.rightButton.isPressed`, `Mouse.current.delta.ReadValue()`. Null-check `.current`, since the device may be absent. Better still, for a VR player, build an in-game surface instead of a hotkey.
>
> **Check.** The [MelonLoader](https://github.com/LavaGang/MelonLoader) log shows the `InvalidOperationException` once you wrap the read in a try/catch and log it.

> **Note: The decompile cannot see asset names**
>
> GameObject names, prefab names and scene hierarchy live in scenes and bundles, not in the assembly. Six names that community mods bind to (`Overview Camera`, `Grass LO Group`, `_Grass_`, `VR Head (eye)`, `Stat Bars`, `VR Player Character`) give zero hits across the whole decompile, and all six are real. A negative grep of the decompile proves nothing about a name. Use a runtime probe or a parse of the shipped level files, and prefer binding to a component type. See runtime probes (see `setup/runtime-probes.md`).

## MelonLoader on PC and on the server

PC mods load through [MelonLoader](https://github.com/LavaGang/MelonLoader) `v0.7.3`. Its startup log prints `Game Type: MonoBleedingEdge` and `Runtime Type: net35`. The community launcher installs it for you when it patches a game folder.

- A mod is a `MelonMod` subclass in a DLL dropped into the game's `Mods\` folder. The assembly carries `[assembly: MelonGame("Alta", "A Township Tale")]` and `[assembly: MelonInfo(typeof(YourMod), name, version, author)]`.
- [TavernLib](https://github.com/ModdingTavern/TavernLib) is a [MelonLoader](https://github.com/LavaGang/MelonLoader) **plugin**, not a mod: it lives in `Plugins\TavernLib.dll` and loads before mods. It can still apply some of its patches after your mod's `OnInitializeMelon`, so a mod that checks or removes one of [TavernLib](https://github.com/ModdingTavern/TavernLib)'s patches re-checks later (for example on `GameModeManager.ModeChanged`), not once at init.
- Patching uses [Harmony](https://github.com/BepInEx/HarmonyX) (`0Harmony.dll`, shipped with [MelonLoader](https://github.com/LavaGang/MelonLoader)).
- The house target for every mod in this handbook is **net35 with C# 5 syntax**, compiled by the .NET Framework `csc.exe` against the game's own `Managed\` DLLs plus `MelonLoader\net35\MelonLoader.dll` and `0Harmony.dll`. That rules out `$"..."` interpolation, `?.`, `out var`, expression-bodied members, `nameof`, local functions and tuples. Verified on every mod we build.
- The net35 runtime is real, but C# 5 is only the ceiling of the Framework compiler. Most newer syntax is compiler sugar that runs fine on net35; only features that need new runtime types (async and await, `ValueTuple`, `Span<T>`) are truly gated. Community mods built for net472 with C# 11 and 12 output load on this same install, and SDK-style net472 builds of the same shape have run on a local test server (see build environment for PC mods (see `setup/pc-environment.md`)). [MelonLoader](https://github.com/LavaGang/MelonLoader) ships both `net35\` and `net472\` reference folders.

> **Rule: Never Harmony-patch a method of a generic class under Mono**
>
> Mono shares one native body across reference-type instantiations of a generic class, so detours meant for different instantiations land on the same body. Patching methods of [TavernLib](https://github.com/ModdingTavern/TavernLib)'s generic config class this way broke every join on stock [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.1. Patch a non-generic caller instead.

The full build recipe is on build environment for PC mods (see `setup/pc-environment.md`), and the callback order on MelonLoader on this game (see `client/melonloader-on-att.md`).

## The dedicated server

There is no separate server binary. A dedicated server is the Windows game executable started headless with `-batchmode -nographics` and `/start_server -1 false 1757`, where `1757` is the base game port. [MelonLoader](https://github.com/LavaGang/MelonLoader) loads server mods from that install's `Mods\` folder, exactly as on a client.

There are two common ways to run one:

- **On Windows, with the community [Server launcher](https://github.com/ModdingTavern/TavernLauncher).** [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) has a Server half that patches a game folder and starts a local server, with its own auth service on port 1762.
- **On Linux, under Wine inside Docker.** There is no native Linux server. The game runs headless under Wine; the container must use `network_mode: host`, because under Docker's default bridge network the game bound UDP 1757 on the IPv6 wildcard only and every IPv4 join silently timed out. Verified on two independent servers.

Game binaries never go into a repository or a kit: every operator patches their own copy of the game. Free to play is not free to redistribute.

> **Trap: My server mod thinks it is running on a client**
>
> **Cause.** None of the obvious side tests is safe at load time. `NetworkSceneManager.IsServer` is set to `true` on a client by the main menu and reads `false` on a dedicated server during Melon init. `RuntimeInfo.IsDedicatedServer` exists but has the same timing problem. `ApplicationManager.IsHeadless` (true under `-batchmode` or `-nographics`, cached once) is `false` on a server started with its window shown, which the [Server launcher](https://github.com/ModdingTavern/TavernLauncher)'s "show game" option does.
>
> **Rule.** Decide the side from the process: look for `/start_server` in `Environment.GetCommandLineArgs()`. [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) decides it from the process too, with `ApplicationManager.IsHeadless` or the game's `CommandLineArguments.Contains(CommandLineArguments.StartServerArgument)`; see project layout (see `setup/project-layout.md`).
>
> **Check.** Log the decision at startup on both a client and a server and read both logs.

Things worth knowing about a running server before you write code for it:

- Server load is about 1.4 to 2.1 GB of working set; a flatscreen client takes 1.3 to 3.3 GB.
- The console answers `Command not found` for [TavernLib](https://github.com/ModdingTavern/TavernLib) commands for about 30 s after a start, then runs nothing at all for 45 s to about 4 minutes while the server swaps to the game scene, then runs every queued command in order. See reaching the console (see `integration/console-transports.md`).
- The server kicks an idle player after about 10.5 minutes (`being AFK`). On a scratch world, `settings changesetting server HasAFKTimer false` then `settings save` turns that off.
- A player who quits a headset from the system menu leaves a ghost connection: the server refuses rejoins ("Already connected to this server") until the KCP timeout of about 100 s, or a `player kick`.
- Entity ids change on every restart. Prefab hashes and hashes written into saves are forever. See entities, prefabs and hashes (see `server/entities-and-prefabs.md`).

## The Quest build

The Quest build reports the same game build string but is a different runtime. Everything a PC mod relies on at the binary level is different.

- **Package:** `com.Alta.ATownshipTale`, label `Att_Quest`, versionName `main-1.7.2.1.42203`, versionCode `42203`.
- **Backend:** IL2CPP, arm64-v8a only. No managed game DLLs, no Mono in the stock build. `libil2cpp.so` is about 113 MB and `global-metadata.dat` is version 27 (about 20.5 MB).
- **Package shape:** one APK of about 115 MB (`minSdk 29`, `targetSdk 32`) plus an OBB of about 640 MB, `main.42203.com.Alta.ATownshipTale.obb`. Addressables `1.18.19` with one local catalog and 544 local bundles.
- **VR stack:** OVRPlugin 1.82.0 over OpenXR. Seen working on Quest 3 and Quest 3S; other models untested.
- **Scenes:** the Quest build has 8 scenes and no PC `Overworld Chunked`. Its overworld is scene index 4 (`Overworld Chunked[Q]`, the file `level5`), so a Quest client can only join a server running scene index 4. Verified by joins.
- **Types:** compared with PC, the Quest build drops server hosting, SteamVR and the PC console modules, and adds `QuestLoader`, `OculusWrapper`, `QuestShopController` and `Alta.Platform.Oculus`. The PC decompile answers most Quest questions; a dump of the Quest metadata confirms member names.
- **Shaders:** the built-in `Standard` shader draws black on the headset, and there is no runtime shader compile. The game's own `Township Tale/Cheap/SimpleStandard` works.

Quest mods load through [LemonLoader](https://github.com/LemonLoader/MelonLoader) `0.6.5.1` ([MelonLoader for Android](https://github.com/LemonLoader/MelonLoader), last release March 2025, arm64 only) with [Il2CppInterop](https://github.com/BepInEx/Il2CppInterop). A Quest mod is a net8.0 `MelonMod` compiled against [Il2CppInterop](https://github.com/BepInEx/Il2CppInterop) proxy assemblies generated from the game, with `[assembly: MelonGame("Alta", "Att_Quest")]`. A PC mod's `MelonGame("Alta", "A Township Tale")` is skipped there as an incompatible game, and porting is always a recompile against the proxies, never a binary patch. The community Quest build ships [LemonLoader](https://github.com/LemonLoader/MelonLoader) already working on this game, and the interop proxies are pregenerated on a PC, because the headset runs out of memory generating them. Details are in the Quest build (see `quest/the-quest-build.md`) and setting up for Quest modding (see `quest/setup.md`).

> **Quest: Every Quest client in use is the community Quest build**
>
> A shipped Unity build cannot be retargeted, so nobody can build a Quest client from the PC game. The stock Oculus login is dead (the SDK reports no signed-in user, verified live), so the store build cannot reach any server on its own. Every Quest client in use is the community Quest build. It uses [TavernLib](https://github.com/ModdingTavern/TavernLib)'s 8-bit message format, so message numbers above 31 work on Quest as they do on PC.

A second Quest build exists, `main-1.7.3.0.42394` (a "Quest supporter branch" APK). It adds owner-locked bags and a bag summon action. No PC or server 1.7.3.0 exists, so its bag locks cannot work on any community server: the server owns the lock, the save and the prefabs. Research only; nothing has been run on it.

## Version numbering

Three version lines matter, and they move independently.

- **The game:** frozen at `main-1.7.2.1.42203` on PC, server and Quest. The community Quest build works only with the 42203 game build.
- **The launcher and its server library:** [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) and [TavernLib](https://github.com/ModdingTavern/TavernLib) are released as a pair. Each launcher release bundles the [TavernLib](https://github.com/ModdingTavern/TavernLib) it was cut against, and you can only pin the launcher. [TavernLib](https://github.com/ModdingTavern/TavernLib)'s own version string is unreliable (the launcher 1.8.2 server package bundles a [TavernLib](https://github.com/ModdingTavern/TavernLib) that reports `v1.4.0` and lacks the 1.4.1 join and leave event fix) and its assembly metadata says `1.0.0.0` on every release, so identify a build by file hash and size.
- **The community Quest build:** numbered builds (build 12 was the first public one).

| Launcher | [TavernLib](https://github.com/ModdingTavern/TavernLib) | What changed for modders |
|---|---|---|
| 1.8.1 | 1.3 | Hard break: join auth on TCP 1762 became mandatory, per-user tokens in `users.json`, JSON configs, native listing. |
| 1.8.2 | 1.4.1 | Upstream ships its own WebSocket console on 1760, join and leave events and a `player` module. |
| 1.8.3 | 1.5.1 | Launcher addons folder in the release. [TavernLib](https://github.com/ModdingTavern/TavernLib) logs full join tokens at normal verbosity, and `enforce_ip_limit` still miscounts. |
| 1.8.4 | 1.5.2 | Blank `users.json` tokens now deny the join, blacklist names compare case-insensitively, the IP limit counts correctly; adds a GC timer setting and a log archiver. |
| 1.8.5 | 1.5.3 | Listings carry a `quest` field (a Quest server board); bundles [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials). Logs the listing token on every heartbeat, so never paste a raw log. |
| preview | 1.5.4-preview1 | `/questScene` makes a "simple server" (Quest rules on the server). The source of the change is on the `1.5.4` branch. |

The full matrix is on runtime and version matrix (see `reference/runtime-and-versions.md`) and the history on launcher versions and what broke (see `launcher/launcher-versions.md`).

## The physical topology

Several machines and roles are easy to conflate when you start.

- **The build box.** A Windows PC with a full game install. The compiler needs the game's own `Managed\*.dll` as references, so nothing compiles without an install. It is also where you decompile and probe.
- **The dedicated server.** The game exe run headless, on Windows through the [Server launcher](https://github.com/ModdingTavern/TavernLauncher) or on Linux under Wine in Docker. Server mods go in its `Mods\`.
- **The PC VR client.** The player's PC, patched by the [TavernLauncher Client](https://github.com/ModdingTavern/TavernLauncher). Client mods go in its `Mods\`. The launcher and its admin tool ([TavernKeeper](https://github.com/ModdingTavern/TavernLauncher)) live here too.
- **The Quest headset.** The community Quest build with [LemonLoader](https://github.com/LemonLoader/MelonLoader) inside it. Mods sit in the game's own app storage on the headset.
- **Outside programs.** Bots, web panels and scripts that talk to a server's console over the network. They never run inside the game.

### What died and what replaced it

Alta shut down its hosted backend: accounts and login, the server list, the cloud console relay, voice and the status service. What runs today:

| Alta service | Replacement today |
|---|---|
| Account login and join auth | [TavernLib](https://github.com/ModdingTavern/TavernLib)'s auth service on TCP 1762 inside the server process, or the [Server launcher](https://github.com/ModdingTavern/TavernLauncher)'s own auth service when it hosts. Each player gets a per-server `user_id` and a per-server account in `users.json`. |
| Server list | A community listing API on port 1763 run by the [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) project. Servers post a heartbeat about every 3 s; launchers and the Quest board read it. |
| Cloud console relay | The game's own remote console, opened by [TavernLib](https://github.com/ModdingTavern/TavernLib) servers as a WebSocket on 1760 with a `console_token.txt`. |
| Voice | [CircuitsVoiceChat](https://github.com/CircuitLord/CircuitsVoiceChat) (shipped as an official optional mod with the launcher, on stock message 30), and later proximity voice mods such as [TavernVoice](https://github.com/Nyx12012/TavernVoice). |
| Web API for the Quest client | A stand-in that ships with the community Quest build. |

Expect errors about Alta's web API in every healthy log: the game still calls it at start. In late 2026 Alta's web API domain lapsed and every such call started returning a parked page, which the game then logged in full (most of a client log). Answering those calls inside the game process with a 401 stops the flood, on the client and on the server alike (verified on a local test server).

## Who is authoritative for what

One sentence carries most of it: **the server counts and decides; the client renders and asks.**

- **Server only:** spawning real items (every real spawn command is `[ServerOnly]` and routes through the networked `SpawnHelper.Spawn`; `ClientSpawnManager.SpawnInternal` refuses with "Cant spawn as client"), stats, health, money, XP and progression, inventories and containers, the save, chunk streaming, entity iteration, and any operation on another player (the server validates stream authority and logs `StreamAuthorityHelper.LogUnauthorizedMessage`).
- **Client authoritative, by the game's design:** the player's own movement (the server only checks that the sender owns the entity, which is why movement checks belong on a server-side check), cosmetics ownership, and interaction filters (a filter only enforces on the grabber's own client).
- **Purely local:** anything a client draws, its graphics settings, and any stat value it "pins". A pinned stat changes nothing anyone else sees and the server re-asserts it.
- **Identity:** authorize on the login the server recorded at join (`connection.UserInfo`, set once), never on data the player's own client syncs after join. Stock [TavernLib](https://github.com/ModdingTavern/TavernLib) does not check that a join's id belongs to its token, so a server should run a join guard set to refuse (for example the join guard of [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials), `joinguard_mode=refuse`).

> **Rule: Find the consumer before you write anything**
>
> The game refuses quietly rather than loudly: a client-side spawn logs one line and produces nothing, and a client-side stat write looks fine until someone else looks. Before building a feature, find the code that consumes the value in the decompile and see which process it runs in. That one check decides the surface. See pick the right surface (see `start/pick-your-surface.md`).

## The network in one paragraph

Game traffic is KCP over UDP on 1757. The game serialises its `MessageType` in 5 bits (legal 0 to 31; the stock enum ends at `VoiceChat = 30`, and 3, 5, 8, 14, 16, 18, 19, 27 and 31 are unused). [TavernLib](https://github.com/ModdingTavern/TavernLib) Harmony-prefixes `MessageProcessor.ProcessSingleMessageFromData` and `StartSerialize` to widen the field to 8 bits on the server and on every launcher-patched client. Because both ends widen it, a client without [TavernLib](https://github.com/ModdingTavern/TavernLib) cannot even join a [TavernLib](https://github.com/ModdingTavern/TavernLib) server: its 5-bit `RequestJoin` (type 9) is read as 79. An unknown message type is dropped gracefully with one `Unsupported message type` log line, no disconnect. One message is capped at about 1100 bytes with no fragmentation above KCP, and overflowing the reliable channel (64 queued packets) force-disconnects the player. See custom network messages (see `server/custom-messages.md`).

## Facts you will look up

| Fact | Value |
|---|---|
| Unity version | `2020.3.23f1` (PC, server and Quest) |
| Game build | `main-1.7.2.1.42203` (Quest versionCode `42203`) |
| PC backend | Mono (MonoBleedingEdge) x64, 269 managed DLLs |
| Quest backend | IL2CPP arm64-v8a, metadata v27 |
| PC loader | [MelonLoader](https://github.com/LavaGang/MelonLoader) `0.7.3`, runtime type `net35` |
| Quest loader | [LemonLoader](https://github.com/LemonLoader/MelonLoader) `0.6.5.1` with [Il2CppInterop](https://github.com/BepInEx/Il2CppInterop), mods target net8.0 |
| PC `MelonGame` | `("Alta", "A Township Tale")` |
| Quest `MelonGame` | `("Alta", "Att_Quest")` |
| Quest package | `com.Alta.ATownshipTale` |
| Mod language level (PC) | C# 5 on net35 with Framework `csc.exe`, or modern C# in an SDK-style net472 project |
| Main assembly | `Root.Township.dll` |
| Render pipeline | Built-in, deferred |
| Input | Input System package; legacy `UnityEngine.Input` throws |
| Audio | Wwise |
| Addressables | `1.18.19`; 646 bundles on PC, 544 on Quest |
| Quest join scene | Scene index 4 only |
| Server start arguments | `-batchmode -nographics /start_server -1 false 1757` |
| Side test | `/start_server` in `Environment.GetCommandLineArgs()` |
| Game port | 1757 UDP (KCP) |
| World download | 1761 TCP (`/cache`), hardcoded, must stay open |
| Join auth | 1762 TCP ([TavernLib](https://github.com/ModdingTavern/TavernLib) or the [Server launcher](https://github.com/ModdingTavern/TavernLauncher)) |
| Community listing | 1763 TCP, outbound |
| Remote console | 1758 and 1759 TCP, WebSocket console on 1760 |
| Message type width | 5 bits stock, 8 bits with [TavernLib](https://github.com/ModdingTavern/TavernLib) and on the community Quest build |
| Message size cap | about 1100 bytes |
| Console token file | `%APPDATA%\TheModdingTavern\console_token.txt` |
| [TavernLib](https://github.com/ModdingTavern/TavernLib) location | `Plugins\TavernLib.dll` (a plugin, not a mod) |

Every port, with its owner and firewall advice, is on network ports (see `reference/ports.md`).


---

# Pick the right surface

File: `start/pick-your-surface.md`

Server mod, client mod, launcher addon, outside program or Quest mod: where a feature belongs.

"A mod" for A Township Tale can mean five different things, with different languages, different powers and different deploy stories. Naming which one you are on is the first step of any design, because the game enforces the boundaries between them and it enforces them quietly. A feature built on the wrong surface usually does not crash: it logs one line, or appears to work for the person who built it, and does nothing for anyone else. This page lays out the surfaces, the one law that routes most features, the walls no surface can cross, and a short list of questions that settles where an idea belongs.

## The surfaces

| | Server mod | PC client mod | Launcher addon | Outside program | Quest mod |
|---|---|---|---|---|---|
| Runs in | the dedicated server process | the player's PC game | the [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) desktop app | its own process (bot, panel, script) | the game on the headset |
| Language | C# `MelonMod`, net35, C# 5 | C# `MelonMod`, net35, C# 5 | Python 3 (Tkinter) | anything that speaks WebSocket | C# `MelonMod`, net8.0 on [Il2CppInterop](https://github.com/BepInEx/Il2CppInterop) |
| Loaded from | server `Mods\*.dll` | client `Mods\*.dll` | launcher `addons/<name>/` | wherever you run it | the headset's [LemonLoader](https://github.com/LemonLoader/MelonLoader) `Mods/` |
| Authority | total: it is the authority | its own screen and its own body | none: it speaks the console | whatever the console token allows | its own screen and its own body |
| Reaches players without your mod | yes, by construction | no, only players who install it | not applicable (admin tool) | yes, through the server | no, only headsets that install it |
| Deploy | copy the DLL, restart the server | copy the DLL, restart the game | copy the folder, enable it in the app, restart the launcher | start it | push or deliver the DLL, restart the game |
| Blast radius on error | the whole server | one player | one admin's tool | what its commands touch | one headset |

Hosting itself (Docker and Wine, firewall, `users.json`, listing) is a sixth layer that is not a mod at all. It has total power over the process and the credential store; see running a community server (see `hosting/running-a-server.md`).

### Server mods

A `MelonMod` loaded into the dedicated server. All real power lives here: the server owns spawning, stats, saves, money, inventories, entity iteration, chunk streaming and every change any player can see. Much of it needs no Harmony at all: `Alta.Networking.Socket.Current` publicly exposes `ConnectionCreated`, `SocketDestroyed` and `Connections`; `ImpactTool.OnHitAny` is a static event on every melee, mine or forge hit; `PlayerCharacter.Health.Killed` fires on death; `PlayerProgressionManager.GainExperience(IPlayer, ProgressionPath, int)` is a public static server-gated grant. The console is a server mod's remote control: a `[Module]` class with `[Command]` methods becomes a command beside the stock ones. Every server in this ecosystem runs [TavernLib](https://github.com/ModdingTavern/TavernLib), and public server mods target stock [TavernLib](https://github.com/ModdingTavern/TavernLib) only.

Start at anatomy of a server mod (see `server/server-mod-anatomy.md`) and modules and console commands (see `server/modules-and-commands.md`).

### PC client mods

A `MelonMod` in the player's own `Mods\`. It can do anything local: draw UI, swap materials on its own renderers, read input, move its own player, change graphics settings, and hook the client's own network connection to talk to a server mod. It cannot do anything authoritative, and the game enforces this, not convention:

- **Spawning real items is server only.** `ClientSpawnManager.SpawnInternal` refuses with "Cant spawn as client". `SpawnUnchunked` on a client is refused too (read in the decompile, not tried live). For a client-only visual, `Object.Instantiate` a loaded GameObject and strip its networking and gameplay components while it is inactive (verified).
- **Operations on other players are server only.** The server validates stream authority; only operations on yourself work from a client.
- **Your own movement is client authoritative.** The server only checks that a player owns the body it moves, so any movement rule that must hold is a server-side check.
- **Stats are server authoritative.** A value pinned on the client is local, invisible to others, and re-asserted.

Do not build keybind features: legacy `UnityEngine.Input` throws on this game, and a VR player has no keyboard anyway. Build an in-game surface. Start at MelonLoader on this game (see `client/melonloader-on-att.md`) and in-game UI surfaces (see `client/ui-surfaces.md`).

### Launcher addons

[TavernKeeper](https://github.com/ModdingTavern/TavernLauncher) is the admin panel inside [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher), written in Python and Tkinter and packed into the launcher executable. The launcher is open source, so read its source rather than reverse-engineer the exe. Addons live in `addons/<name>/` with `author.json`, `__init__.py` and `client.py` or `server.py`; client and server addons have separate enable files under `%APPDATA%\TheModdingTavern`, and an addon must also be switched on in the in-app Addons window. An addon has no authority of its own: it orchestrates console commands, which makes it right for bulk admin work, layout building and macros. Its traps are its own (a failed import is invisible except in `addon_load_errors.log`, `time.sleep()` freezes the whole app, a fire-and-forget send returns silently when the socket is dead). See writing a launcher addon (see `launcher/writing-addons.md`) and addon traps (see `launcher/addon-traps.md`).

### Outside programs

Bots, web panels and scripts that drive a server through its console. A [TavernLib](https://github.com/ModdingTavern/TavernLib) server opens the game's WebSocket console on port 1760; a client sends the contents of `console_token.txt` as its first frame, then JSON commands, and can subscribe to 23 events (player joins and leaves, kills, inventory changes, logs and more) with `websocket subscribe <EventName>`. The public client libraries [tavernpy](https://github.com/Nyx12012/tavernpy) and [tavern-client](https://github.com/Nyx12012/tavern-client) handle the awkward parts (silent token refusal, the stall after a server restart, late replies). Power equals the token: the stock console token runs every command, so keep 1760 off the internet. See reaching the console (see `integration/console-transports.md`), the event feed (see `integration/event-feed.md`) and client libraries (see `integration/client-libraries.md`).

### Quest mods

A net8.0 `MelonMod` loaded by [LemonLoader](https://github.com/LemonLoader/MelonLoader) on the community Quest build, compiled against [Il2CppInterop](https://github.com/BepInEx/Il2CppInterop) proxies of the IL2CPP game. Its powers are those of a PC client mod (local only), but the rules are stricter: never construct a game type with `new` (clone an instance the game made), stripped Unity methods compile but do not exist on the headset, the built-in `Standard` shader draws black, and some Harmony patches cannot be made at all. A Quest headset only joins a server on scene index 4. Players get Quest mods through an in-game download board; an outside author cannot publish to that board directly. See the Quest build (see `quest/the-quest-build.md`), IL2CPP rules (see `quest/il2cpp-rules.md`) and porting PC mods to Quest (see `porting/index.md`).

## The authority law

> The server counts and decides; the client renders and asks.

| Feature kind | Surface | Why |
|---|---|---|
| Spawning items, loot, prefabs, structures | server | a client spawn is refused; use a stripped local clone for visuals only |
| Stats, health, money, XP, progression | server | stat authority is on the server; client pins are local |
| Anything that touches another player | server | stream authority rejects client operations on foreign entities |
| Inventories, containers, save state | server | the server owns the save; the client holds a view |
| Anticheat, movement sanity, ownership checks | server | self-movement and interaction filters are client side, so a client cannot police itself |
| HUD, menus, panels, toasts, nameplates | client | purely local rendering |
| Graphics, performance levers, freecam | client | the consumer is the local renderer |
| Custom meshes and textures for players who install your mod | client | there is no server to client art channel |
| Bulk admin workflows, layouts, macros | launcher addon or outside program | orchestration over the console |
| Discord presence, web panels, event logging | outside program | it talks to the console; it never needs to be in the game |
| Identity, auth, backups, listing, firewall | hosting | outside the game process entirely |

Picking wrong costs days because the failures are quiet. The cheap check is always the same: find the consumer of the value in the decompile and see which process it runs in.

> **Trap: A server-side check that a client can walk past**
>
> **Cause.** Some checks look server side but are not. Interaction filters on a grab only enforce on the grabber's own client, and some stock server messages are accepted from a client without an ownership or distance check.
>
> **Rule.** A rule that must hold against a modified client is enforced by the server itself, with a server-side check that refuses the request.
>
> **Check.** Read server trust (see `hosting/server-trust.md`) for what a server must validate.

## The hard walls

Some things no surface can do on a player who has not installed a client mod. State these precisely, because "custom items" is the single most common request.

**There is no server to stock-client art channel.** All art ships as Addressables bundles keyed by GUID. A client without your mod can only render prefab hashes that already ship. Custom item models, custom item names and brand-new prefabs cannot reach it. Everything custom a server can do on its own wears an existing prefab's look and name.

**The one visual exception is liquid tint.** Liquid colour is sent by value as 0..1 floats across RGBA and coloured natively by the game, so a custom potion colour renders on every client, and custom liquid effects ride the same by-value data. Use 0..1: 0 to 255 values spawn but clamp to 1 and the potion renders white (verified). See liquids, drinks and buff visuals (see `systems/liquids-and-effects.md`).

**Client side, custom art is cheap.** A client mod can load meshes and PNG textures at runtime, build meshes and materials live and spawn them as props, with no Unity editor and no AssetBundle (binary glTF verified on a local test server; OBJ and FBX with PNG, JPG, TGA or BMP textures research only). Those are client-local props for players with the mod, not real inventory items. AssetBundles stay necessary only where a game type must be authored as a Unity asset (for example a `ProfessionSkill` ScriptableObject). See what a server can and cannot add (see `systems/custom-content-limits.md`) and custom models and textures (see `history/studies/custom-models-and-textures.md`).

Other walls and near walls:

- **Terrain and world mesh edits** are client data. "My own part of the map" is possible only as new placements of existing prefabs on existing terrain. See save strings (see `systems/save-strings.md`).
- **Voice commands inside the game process** are dead: the in-process speech route was disproven. A separate sidecar process is the only route. See speech recognition input (see `systems/magic/incantation-and-voice.md`).
- **Freecam and spectator modes** exist natively (`FlyCamPlayer`, reachable from a `/fly` argument), but `forbiddenSaveModes = { AutoCam, Fly }`: no player save and no character creation in them. It is a dev flycam, not a persisting character. See flatscreen play and the flycam (see `client/flatscreen-and-flycam.md`).
- **New effect types** need a new subclass and therefore both sides; new applications of existing effects are free.
- **Bag locks from the Quest 1.7.3.0 build** cannot work on any server: no PC or server build has the code.

## The modded-client boundary

Every feature sits on one side of a line: it works for a player who has only the launcher's stock install, or it needs your client mod. Decide which side your headline feature is on before you build it.

Note what "stock" means here. Every community server runs [TavernLib](https://github.com/ModdingTavern/TavernLib) and widens message types to 8 bits, so a truly unmodded client cannot join at all. The baseline player is a launcher-patched client: [MelonLoader](https://github.com/LavaGang/MelonLoader), [TavernLib](https://github.com/ModdingTavern/TavernLib) and whatever the launcher bundles, and nothing of yours. Public mods in this ecosystem say per server what they need: any client, or a modded client.

What reaches that baseline player, with how far each lever is proven:

| Lever | Reaches a stock client | Proof |
|---|---|---|
| Custom cooking recipes (registry injection) | yes, server side by value | verified on a local test server |
| Crafting stations (dock X, get Y) | yes | built, not run |
| Custom liquid colours and effects | yes | verified live |
| Save-string world placement (decor, landmarks) | yes | verified live |
| Native enchant reward gear | yes, but it does not survive save and load | research only |
| HUD toasts, in-game menus and panels | no, needs a client mod | by construction |
| Custom item models, names, new prefabs | no, a hard wall | impossible without a client mod |

Two lessons generalise. First, "built and deployed" is not "works": a step list is not a result. Track "deployed" and "verified live" as separate columns. Second, anything shipped inside the community launcher is not yours to claim: proximity voice reached every player on this stack because the launcher bundled a voice mod, not because of anything a server mod did.

Where a modded client pays off is as a renderer and input device over a server-authoritative backend: HUDs, menus, in-world panels, cosmetics rendering, performance controls. The transport is the game's own connection with a custom message type (graceful on both sides: an unknown type logs `Unsupported message type` once and is skipped, no disconnect). See designing a two-sided mod (see `server/two-sided-mods.md`).

> **Rule: One DLL can be both halves**
>
> Some features must run on both sides. A custom skill tree, for example, needs the server to enable the tree and grant and persist unlocks, and the client so the player can see it. One DLL in both `Mods\` folders works; branch on the process (`/start_server` in the command line), never on `NetworkSceneManager.IsServer` read at load.

## Registry injection: necessary but not sufficient

This is the most useful piece of theory on the server side: a registry you can inject into is not a registry anything reads, and features scoped on injectability alone can turn out inert.

About 50 game registries derive from `HashedGeneralValue<T>` and share a lazy `private static Dictionary<uint,T> items` filled by `Resources.LoadAll` (in `Alta.Values.dll`). A server mod can build `T` objects and inject them into that dictionary by reflection. Examples include `StewRecipe`, `PresetLootSet`, `PopulationDefinition`, `GrowthDefinition`, `SmeltingRecipe`, `GenericCraftingRecipe`, `MouldDefinition`, `ProfessionSkill`, `PlayerUnlock`, `StatDefinition`, `Enchantment` and `Item`.

> An injected entry only reaches players if a gameplay consumer enumerates the registry (`HashedGeneralValue<T>.All`, or the private `items` dictionary) at match, spawn or tick time. Console `[Command("list")]` listers enumerate too but drive nothing, so exclude them. No gameplay enumeration means your entry is an orphan: never consulted, zero effect.

| Registry | Verdict | Why |
|---|---|---|
| `StewRecipe` | works | the pot matcher iterates `HashedGeneralValue<StewRecipe>.All` |
| `PresetLootSet` (loot tables) | inert | no `.All` use; reached only through authored per-entity save data |
| `PopulationDefinition` (spawns) | inert | both `.All` uses are a console lister; spawners read authored serialized arrays |
| `GrowthDefinition` (crops) | inert | no `.All` use; consumed through prefab-baked `Grower` fields, and a new crop needs a new plantable prefab anyway |

Two escape hatches work: mutating an existing, already referenced definition in place (append to an existing `PresetLootSet.entries[]`, retime an existing `GrowthStage.duration`), which has a global blast radius and wants an announce-first rollout; and editing values inside an entry the game already uses (loot chance through `HashedGeneralValue<Distribution>.All` and its private `nullChance`, research only).

The second half of the rule is the **parity check**: confirm that every hash your entry emits to clients already exists client side. An injected `Enchantment` is fine to create, but `Enchantable.SyncEffect` sends it hashed to every client, where it is an unknown hash. Prefab, item and physical material hashes travel in 16-bit fields and must be 1 to 65535 with unique low 16 bits; skill hashes must be 1 to 65535 (the skill message is `SerializeBits(hash, 16)`) and a brand new skill hash means every client in the chunk needs the mod; `SmeltingRecipe` hashes must stay below 2^31; hashes that provably stay on the server should sit above 65535 so they can never collide with anything on the wire. Custom skills are the proven case with client support: [CustomSkillsAPI](https://github.com/CG-Nik/CustomSkillsAPI) injects real `ProfessionSkill` entries and builds `ProgressionSlot`s at runtime.

Full detail is on registry injection (see `systems/registry-injection.md`), skills and progression (see `systems/skills-and-progression.md`) and the message number registry (see `reference/message-numbers.md`).

## Deciding a surface

Run a feature idea through these questions in order. The first answer that bites usually settles it.

1. **Does it change anything another player can see or keep?** Items, stats, money, the world, another player's body: server mod. No client surface can do it.
2. **Where does the consumer of the value run?** Write the sentence "the consumer of this value runs in the ___ process" and check it in the decompile. Server consumer: server. Local renderer or local input: client.
3. **Must it work for players who installed nothing of yours?** Then the mechanic lives on the server and its visuals reuse hashes the client already ships, or liquid tint. If it needs new art, a new prefab or a new item name on screen, it needs a client mod, and you have chosen a modded-client feature.
4. **Is it a rule that must hold against a cheater?** Server, even if the stock game seems to enforce it on the client.
5. **Is it orchestration of things the console can already do?** A launcher addon for an admin at the launcher, an outside program for bots, panels, Discord and logging. Neither needs a DLL in the game.
6. **Does it need to run on a headset?** A Quest build of the client half, and a server that runs scene index 4. Check early whether it hits an IL2CPP rule (construction of game types, stripped methods, patches that cannot be made); see porting PC mods to Quest (see `porting/index.md`).
7. **Does it inject into a registry?** Grep for gameplay enumeration of that registry and run the parity check before scoping anything on it.
8. **Does it need a network message?** Pick a number nobody uses from the message number registry (see `reference/message-numbers.md`). The community Quest build uses [TavernLib](https://github.com/ModdingTavern/TavernLib)'s message format, but a number above 31 still reaches a headset only if your Quest mod registers a handler for it.

> **Check: Prove the surface before the feature**
>
> Before the real work, build the smallest version that crosses the boundary you depend on: one server command that changes one value and one client that observes it, or one injected entry that a gameplay path actually consults. Run it on a local server (see your first hour (see `start/first-hour.md`)). If the smallest version does not cross, the full feature will not either.

## Where to go next

- The runtime facts behind all of this: how the game is built (see `start/how-the-game-is-built.md`).
- The people and libraries the surfaces rest on: the modding ecosystem (see `start/ecosystem.md`).
- Approaches that were tried on each surface and do not work: dead ends (see `traps/dead-ends/index.md`).


---

# The modding ecosystem

File: `start/ecosystem.md`

The libraries everyone builds on, who maintains them and where mods are published.

This page maps the people and projects a mod for A Township Tale (ATT) ends up depending on: the community organisation that keeps servers alive, the libraries other authors built that your mod may need, how mods reach players on PC and on Quest, and the licence and credit rules that decide whether you may reuse, fork or port someone's work. Read it before you pick a dependency or before you publish anything built on another person's code.

## How the ecosystem came to exist

Alta announced the end of service for ATT around 2026-06-25, and its hosted backends (accounts, server list, voice, auth) went dark on 2026-07-17. Nothing official was released with the shutdown: no source, no self-hosting tools, no licence grant. Everything that lets people still play together was rebuilt by the community on top of the game as it shipped. The game itself no longer receives updates, so the game build every mod targets is fixed (see the runtime and version matrix (see `reference/runtime-and-versions.md`)).

The scale is small and worth designing for. A survey on 2026-09-03 counted 12 public self-hosted servers with 0 to 2 concurrent players each, roughly 15 to 20 people shipping code, about 864 lifetime downloads of the client launcher zip and about 317 of the server zip. Eleven of the twelve servers ran the same server library version. Design for tens of authors, not thousands. The dominant failure mode of earlier community projects was abandonment: several API client libraries and helper projects died when their author moved on or when Alta's web API moved.

## The Modding Tavern organisation

The `ModdingTavern` organisation on GitHub is a team of maintainers (not a solo project) who coordinate in Discord. Its repositories are MIT licensed. They hold the pieces every community server and almost every 2026 mod assumes.

- [TavernLib](https://github.com/ModdingTavern/TavernLib) is the server and client foundation, a [MelonLoader](https://github.com/LavaGang/MelonLoader) plugin (it loads from `Plugins\`, not `Mods\`). It runs join auth on TCP 1762, handles the community server listing, gates console tokens, keeps accounts in `users.json`, and widens the network message type field from 5 bits to 8 bits, which is what makes custom message numbers 32 to 255 possible. Every community server runs it, and our public mods target stock [TavernLib](https://github.com/ModdingTavern/TavernLib) only. See TavernLib (see `server/tavernlib.md`).
- [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) is the community launcher: two Windows executables (`TavernLauncher - Client.exe` and `TavernLauncher - Server.exe`), Python and Tkinter packed with PyInstaller, about 10,000 lines. It patches the game, installs [MelonLoader](https://github.com/LavaGang/MelonLoader), [TavernLib](https://github.com/ModdingTavern/TavernLib) and the optional voice mod, lists community servers, performs the 1762 handshake before a join, and hosts dedicated servers. It is also the distribution channel for most players. See the launcher overview (see `launcher/launcher-overview.md`).
- [TavernKeeper](https://github.com/ModdingTavern/TavernLauncher) is not a separate app. It is the tabbed admin window inside the client launcher, connected to a server's console over WebSocket on port 1760, and it is where most Python launcher addons put their tabs. See writing a launcher addon (see `launcher/writing-addons.md`).
- [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) (TE) is a public client and server mod by Shadow (friends across servers, main-menu server boards, Social Tablet pages, a settings board). Since launcher 1.8.5 the launcher installs it from GitHub releases, with a bundled copy as fallback. It targets stock [TavernLib](https://github.com/ModdingTavern/TavernLib) only.
- [TavernAnti](https://github.com/Nyx12012/TavernAnti) is a server-side anti-cheat (movement, height and fly rules) in the same organisation. It is by FTWImCody. Shadow's fork holds a reworked version: its source is public, and no release has been published.

Contributions go in as pull requests. Target the active version branch (it has been `1.8.4`, then `1.8.5`, then `1.8.6` for the launcher, and the matching `1.5.x` branch for the library), never `main`: a pull request to `main` is asked to retarget. Keep one concern per pull request, say what you tested, and coordinate privately before opening a public pull request that exposes an unfixed security hole on running servers. Zero GitHub issues were filed across the four repositories in their first nine weeks: the conversation happens in Discord.

> **Trap: A version string does not tell you which build is installed**
>
> **Cause.** The [TavernLib](https://github.com/ModdingTavern/TavernLib) bundled in the launcher 1.8.2 server package reported itself as `v1.4.0` and lacked `ConsoleEventsPatch`, the patch that makes `PlayerJoined` and `PlayerLeft` console events fire at all (the game declares them but never fires them itself). 1.4.0 and 1.4.1 both print `v1.4.0`.
>
> **Rule.** Identify a [TavernLib](https://github.com/ModdingTavern/TavernLib) build by its file hash, not its version string. You cannot pin [TavernLib](https://github.com/ModdingTavern/TavernLib) alone through the launcher: the launcher release decides which [TavernLib](https://github.com/ModdingTavern/TavernLib) it bundles.
>
> **Check.** `MelonLoader\Latest.log` lists every loaded mod and plugin with its SHA256, name, version and author.

## Libraries by other authors that mods depend on

These are the shared APIs. A mod that uses one inherits its install rules: if a library has to be on both the client and the server, so does every player of a mod built on it.

| Library | Author | What it gives a mod | Where it must be installed | Licence seen |
|---|---|---|---|---|
| [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) | MrDuckTheFifth | Custom networked items and prefabs at runtime, built in a Unity 2020.3.23f1 "[ATT Workshop](https://github.com/MrDuckTheFifth/SyncLib)" project and shipped as an AssetBundle; server-assigned hashes kept in `modHashIds.json` | server and every client | check the repository |
| [CustomSkillsAPI](https://github.com/CG-Nik/CustomSkillsAPI) | CG-Nik | Custom `ProfessionSkill` entries and `ProgressionSlot` positions in skill trees | server and every client | MIT |
| [CustomRecipesAPI](https://github.com/CG-Nik/CustomRecipesAPI) | CG-Nik | Custom moulds and smelting recipes, widened dock filters | server and every client | MIT |
| [DyeingAPI](https://github.com/CG-Nik/DyeingAPI) | CG-Nik | Dunk an item in a liquid to dye it; adds Colorless Leather, Canvas and Rope bases | the API on both sides; mods using it only on the server | MIT |
| [MateriaLib](https://github.com/Circl-NoE/ATTMateriaLib) | Circl-NoE | Custom physical materials and a working durability multiplier | server and every client | MIT |
| [HandOnSideStructurePatch](https://github.com/CG-Nik/HandOnSideStructurePatch) | CG-Nik | Fixes the hand-at-side skill gesture and adds charge and execute sounds | client only | MIT |
| [Crucible](https://github.com/WatermelonFrogy/Crucible) | WatermelonFrogy | JSON content packs for materials, ingots and smelting recipes | server and every player, with identical packs and lock files | check the repository |
| [TabletUILib](https://github.com/SmoothieBrain/TabletUILib) | SmoothieBrain | Quick access bubbles and Social Tablet pages | PC and Quest builds exist | public |
| [CookingLib](https://github.com/Nyx12012/CookingLib) | Shadow | Custom liquids, stews and infusions on a normal pot, one DLL on both sides | per recipe; see the cooking library (see `systems/cooking-library.md`) | public release 0.3.0 |
| [FixtureLib](https://github.com/Nyx12012/FixtureLib) | Shadow | Objects every world spawns once and gets back after a wipe | server only | public release 1.0.1 |

The CG-Nik suite follows an "API plus Example" pattern: ExampleCustomSkills and ExampleCustomRecipes are commented tutorials with their own AssetBundles. Each API README says it is unofficial and that it "needs to be on both the Client and the Server".

Outside the game, a few libraries carry most of the tooling:

- [att-string-transcoder](https://github.com/mdingena/att-string-transcoder) (mdingena, MIT) decodes and encodes save strings, and its type files are the prefab and component hash catalogue that most tools are built from. Use 3.1.2; npm `3.2.0-beta.1` is older, not newer.
- [att-circuits](https://github.com/mdingena/att-circuits) (mdingena, MIT) wires levers, gates and logic prefabs into one offline save string. att-liquids (mdingena) holds the liquid effect and preset hashes. The game wants liquid colour channels from 0 to 1, not 0 to 255.
- [attprefabulator](https://github.com/edencomputing/attprefabulator) (Twidge, ISC) is a dead prefab tool against Alta's cloud console, still useful as a UX reference.
- [tavern-client](https://github.com/Nyx12012/tavern-client) (npm) and [tavernpy](https://github.com/Nyx12012/tavernpy) (PyPI) by Shadow are client libraries for the [TavernLib](https://github.com/ModdingTavern/TavernLib) console on 1760. See client libraries (see `integration/client-libraries.md`).

Voice is its own branch of the ecosystem. [CircuitsVoiceChat](https://github.com/CircuitLord/CircuitsVoiceChat) (CircuitLord, MIT) replaced Alta's Vivox with Opus on the game's own connection and ships with the launcher as an official optional mod; [TavernVoice](https://github.com/Nyx12012/TavernVoice) by Shadow is a proximity voice mod with a UDP relay. The launcher change from [CircuitsVoiceChat](https://github.com/CircuitLord/CircuitsVoiceChat) to [TavernVoice](https://github.com/Nyx12012/TavernVoice) is merged on the 1.8.6 branch of the public [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) repository and is not yet in a release. See voice and audio (see `systems/voice-and-audio.md`).

### Dependency chains you will meet

Dependency mods are declared with `MelonAdditionalDependencies`, which makes [MelonLoader](https://github.com/LavaGang/MelonLoader) load them first. [Crucible](https://github.com/WatermelonFrogy/Crucible), for example, declares `[assembly: MelonAdditionalDependencies("MateriaLib", "CustomRecipesAPI")]`.

- [Crucible](https://github.com/WatermelonFrogy/Crucible) needs [TavernLib](https://github.com/ModdingTavern/TavernLib), [MateriaLib](https://github.com/Circl-NoE/ATTMateriaLib) 1.3.0 or newer and [CustomRecipesAPI](https://github.com/CG-Nik/CustomRecipesAPI).
- [MetalHandleMoulds](https://github.com/CG-Nik/MetalHandleMoulds) needs [CustomRecipesAPI](https://github.com/CG-Nik/CustomRecipesAPI). [Easycook](https://github.com/calebv2/Cooking-made-easy) also builds on [CustomRecipesAPI](https://github.com/CG-Nik/CustomRecipesAPI).
- [StingerReadded](https://github.com/CG-Nik/StingerReadded) needs [CustomSkillsAPI](https://github.com/CG-Nik/CustomSkillsAPI) on both sides and [HandOnSideStructurePatch](https://github.com/CG-Nik/HandOnSideStructurePatch) on the client.
- [DyeingAPI](https://github.com/CG-Nik/DyeingAPI) needs [MateriaLib](https://github.com/Circl-NoE/ATTMateriaLib). [ViridiumBuff](https://github.com/CG-Nik/ViridiumBuff) as released needs only [MelonLoader](https://github.com/LavaGang/MelonLoader).
- [Portal Gun](https://github.com/calebv2/Portal-Gun) and [ATT Repair Shop Standalone](https://github.com/calebv2/ATT-Repair-Shop-Standalone) by VMan need [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) on the server and every client. [Skill Tree Pages](https://github.com/calebv2/Skill-Tree-Pages) (assembly name `RevampedSkills`) does not, but needs the same build on the server and every client.

> **Trap: Two mods that claim the same message number break each other quietly**
>
> **Cause.** `SetHandler` keeps one handler per message number per connection, and a second registration overwrites the first without an error. [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) and the early [TavernLib (MrDuck fork)](https://github.com/MrDuckTheFifth/TavernLib) both used message 18; several unrelated mods have claimed 31, 36 and 40.
>
> **Rule.** Look a number up in the message number registry (see `reference/message-numbers.md`) before you use it, and put your own sub-channels inside your frame.
>
> **Check.** With both mods installed, each one's traffic still arrives. A port that must share a number by design (the Quest ports that speak [SyncLib](https://github.com/MrDuckTheFifth/SyncLib)'s wire on 18) forwards from a single handler instead of replacing it.

## Who builds what

A rough author map, by the handles the projects use. It is a snapshot, not a roster.

- **ModdingTavern team**: [TavernLib](https://github.com/ModdingTavern/TavernLib), [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher), [TavernKeeper](https://github.com/ModdingTavern/TavernLauncher). Teeny wrote a `custom_models` addon (TavernModels); it sat on a development branch and was removed before any tagged launcher release.
- **CG-Nik**: thirteen MIT ATT repositories, including [CustomSkillsAPI](https://github.com/CG-Nik/CustomSkillsAPI), [CustomRecipesAPI](https://github.com/CG-Nik/CustomRecipesAPI), [DyeingAPI](https://github.com/CG-Nik/DyeingAPI), [StingerReadded](https://github.com/CG-Nik/StingerReadded), [HandOnSideStructurePatch](https://github.com/CG-Nik/HandOnSideStructurePatch), [MetalHandleMoulds](https://github.com/CG-Nik/MetalHandleMoulds), [ViridiumBuff](https://github.com/CG-Nik/ViridiumBuff), NiceDeathFerns, ATTChunkPotionRandomizer, HigherPhantomGuardChance, ChunkVis, CustomTips and GravityRandomizerATT, plus a [TavernLib](https://github.com/ModdingTavern/TavernLib) pull request that turns a `/questScene` server into a simple server Quest players can join.
- **VMan**: [Portal Gun](https://github.com/calebv2/Portal-Gun), [Skill Tree Pages](https://github.com/calebv2/Skill-Tree-Pages), [ATT Repair Shop Standalone](https://github.com/calebv2/ATT-Repair-Shop-Standalone), [Easycook](https://github.com/calebv2/Cooking-made-easy).
- **MrDuckTheFifth**: [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) and an early [TavernLib](https://github.com/ModdingTavern/TavernLib) clone, [TavernLib (MrDuck fork)](https://github.com/MrDuckTheFifth/TavernLib).
- **Cheeto35**: [Satchel](https://github.com/Cheeto35/Satchel), a hip bag.
- **TheRavenSeb**: the stock launcher addon [Macros (stock)](https://github.com/ModdingTavern/TavernLauncher), the Join_Leave_Alerts server addon, enhancedHunterSkills, the released FlycamBomb, Hydrate or Diedrate Quest and [CookingLIb_Quest](https://github.com/TheRavenSeb/CookingLIb_Quest).
- **CircuitLord**: [CircuitsVoiceChat](https://github.com/CircuitLord/CircuitsVoiceChat), TownshipGI, and the performance mod FastTale.
- **Foxydemon88**: FlatscreenATTMod, MiniMapMod, ExpressiveATT.
- **Circl-NoE**: [MateriaLib](https://github.com/Circl-NoE/ATTMateriaLib), [Enough Iron!](https://github.com/Circl-NoE/EnoughIron). **WatermelonFrogy**: [Crucible](https://github.com/WatermelonFrogy/Crucible). **SmoothieBrain**: [TabletUILib](https://github.com/SmoothieBrain/TabletUILib). **EpicSn1pez02**: [The Lucky Spriggull](https://github.com/EpicSn1pez02/TheLuckySpriggull). **Tetonis**: BetterFlyCam, RedCrystals.
- **mdingena**: [att-string-transcoder](https://github.com/mdingena/att-string-transcoder), [att-circuits](https://github.com/mdingena/att-circuits), att-liquids, the dead att-client and [att-voodoo](https://github.com/mdingena/att-voodoo). **poi**: PoiString, the original save-string reverse engineering that the transcoder grew from.
- More from a 2026-09-03 survey: TheRavenSeb also keeps community Discord bot templates and a fork of att-client for non-Alta backends. **ChatonIsHere** runs the CommunityMods registry (static JSON manifests), a separate launcher mod manager on fork branches, and a Docker host for the server. ATTModSDK is another "make modding easier" starter repository.
- **Shadow** (this handbook's project): [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials), [TavernVoice](https://github.com/Nyx12012/TavernVoice), [CookingLib](https://github.com/Nyx12012/CookingLib), [FixtureLib](https://github.com/Nyx12012/FixtureLib), launcher addons such as [Modpacks](https://github.com/Nyx12012/-Client-Addon-Modpacks), and the Quest ports of other authors' mods. Every mod is listed in the mod catalog (see `mods/index.md`).

## How mods reach players on PC

There is no package manager. A GitHub release with a zip is the norm, and most players install through the launcher.

1. **The launcher stack.** [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) copies its patched `Root.Township.dll` (shipped as `themoddingtavern.dll`) over the game's own in `Managed`, installs [MelonLoader](https://github.com/LavaGang/MelonLoader) (architecture read from the game exe), puts `TavernLib.dll` into `Plugins\`, and installs [CircuitsVoiceChat](https://github.com/CircuitLord/CircuitsVoiceChat) with `Concentus.dll`. Since 1.8.5 it also installs [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials). These fetches are network first from GitHub releases with a bundled fallback.
2. **Mods.** A mod DLL goes loose into the game's `Mods\` folder. A release that ships a folder with `AssetBundles/!<lowercasename>` inside (the CG-Nik layout) goes in as the whole folder, not its contents. API DLLs go loose on every machine their README names.
3. **Two-sided mods** need the same build on the server and every client. A server install is the client list minus client-only patches.
4. **Launcher addons** are Python folders copied into `addons\` next to the launcher exe, then ticked in the Addons window and enabled by a full launcher restart. The launcher's updater file-syncs `addons/` from its own release zip, so a hand-copied addon is kept forever and updated never. See the addon catalogue (see `launcher/addon-catalogue.md`).
5. **Mod sets** change only with the game closed: [MelonLoader](https://github.com/LavaGang/MelonLoader) 0.7.3 loads each mod once and keeps the file open. [Modpacks](https://github.com/Nyx12012/-Client-Addon-Modpacks) and [Toggle Mods](https://github.com/Nyx12012/-Client-Addon-ToggleMods) switch sets by changing the files in `Mods\`, never through a `Mods\Disabled\` subfolder ([MelonLoader](https://github.com/LavaGang/MelonLoader) scans subfolders that hold a `manifest.json`); a sibling `Mods-disabled\` folder is safe. See modpacks and profiles (see `launcher/modpacks.md`).

> **Rule: Pin a version and a hash for anything your tooling downloads**
>
> The launcher fetches [MelonLoader](https://github.com/LavaGang/MelonLoader), [TavernLib](https://github.com/ModdingTavern/TavernLib) and [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) from `releases/latest`, and the SHA-256 it computes is used to skip unchanged files, not to pin a version. A server owner who wants a reproducible install pins the launcher version, the [TavernLib](https://github.com/ModdingTavern/TavernLib) version and the [TavernLib](https://github.com/ModdingTavern/TavernLib) file hash together. An explicit older pin is not upgraded by bumping anything else.

Two attempts at a central index exist: CommunityMods (static JSON manifests, sha256-pinned, schema-validated pull requests) and a launcher mod manager on a fork branch. Neither is where most players get their mods. GitHub Releases has a 2 GiB per-file limit and no total size or bandwidth cap, which is enough for every mod in this ecosystem. Third-party mod sites hand a takedown button to someone else on a stack that was never legally blessed.

## How mods reach players on Quest

The Quest build is IL2CPP and has no [MelonLoader](https://github.com/LavaGang/MelonLoader): mods run through [LemonLoader](https://github.com/LemonLoader/MelonLoader) 0.6.5.1 with [Il2CppInterop](https://github.com/BepInEx/Il2CppInterop), as it ships inside the community Quest build. A PC mod cannot simply be copied to a headset; it has to be ported and recompiled. See the Quest build (see `quest/the-quest-build.md`) and porting PC mods to Quest (see `porting/index.md`).

Players of the community Quest build get Quest mods without a PC through a mods board in the game's main menu. See delivering mods: the board and the catalog (see `quest/mods-board.md`).

Quest ports of other authors' PC mods are published as source in the `TownshipHarbor` organisation (public since 2026-11-24): [CustomRecipesAPI Quest](https://github.com/TownshipHarbor/CustomRecipesAPI), [CustomSkillsAPI Quest](https://github.com/TownshipHarbor/CustomSkillsAPI), [HandOnSideStructurePatch Quest](https://github.com/TownshipHarbor/HandOnSideStructurePatch), [MetalHandleMoulds Quest](https://github.com/TownshipHarbor/MetalHandleMoulds), [StingerReadded Quest](https://github.com/TownshipHarbor/StingerReadded), [SyncLib Quest](https://github.com/TownshipHarbor/SyncLib), [Skill Tree Pages Quest](https://github.com/TownshipHarbor/SkillTreePages), [Repair Shop Quest](https://github.com/TownshipHarbor/RepairShop), [Portal Gun Quest](https://github.com/TownshipHarbor/PortalGun) and others. Most of these are verified on a local test server but not yet on a headset; each case study says which. A port keeps the original's wire format, message numbers and fixed hashes, so a Quest player and a PC player can share one server. See publishing a port (see `porting/publishing-a-port.md`).

## Licences in general terms

Read the licence before you read the code. A licence file (or a `license` field in `package.json`) on the repository is the only grant you have.

| Status | What you may do | Examples at the last survey |
|---|---|---|
| MIT | Use, fork, port and redistribute with attribution; keep the copyright notice | the ModdingTavern repositories, all thirteen CG-Nik ATT mods, Foxydemon88's three, CircuitLord's two, [MateriaLib](https://github.com/Circl-NoE/ATTMateriaLib), [Satchel](https://github.com/Cheeto35/Satchel), [att-string-transcoder](https://github.com/mdingena/att-string-transcoder), [att-circuits](https://github.com/mdingena/att-circuits) |
| ISC | Same in practice as MIT | [attprefabulator](https://github.com/edencomputing/attprefabulator) |
| GPL-3.0 | Copyleft: linking or copying makes your work GPL too | a folder vendored inside an otherwise MIT project counts, so check subfolders too |
| No licence | All rights reserved by default: read it, learn the seam, then reimplement or ask the author | check each repository today |
| Unknown | Treat as no licence | DLLs with no source, URL or author, including ones built from the unedited [MelonLoader](https://github.com/LavaGang/MelonLoader) template author string `YourName` |

Licences change. Many community mods were first published with no licence and gained one later, so check the repository today rather than trusting an old copy.

> **Trap: A licence file that still says [year] [fullname]**
>
> **Cause.** Some repository snapshots carry the MIT template text with the placeholder holder `Copyright (c) [year] [fullname]` left unfilled.
>
> **Rule.** Treat it as MIT and credit the author named in the assembly's `MelonInfo` by their public handle.
>
> **Check.** Compare with the licence shown on the author's current repository.

Some things are never yours to redistribute whatever the licence says: game binaries and publicized copies of game assemblies (`Root.Township.dll`, `Alta.*.dll`, `kcp2k.dll`), Alta's own DLLs vendored inside old tools, other authors' DLLs bundled inside a kit, and art or images harvested from community spreadsheets whose licence is unknown. Build against the game with a `Directory.Build.props` that sets a `GamePath` property and HintPaths, so no game binary ever sits in your repository. See the build environment (see `setup/pc-environment.md`).

## Crediting and asking permission

Read a mod's identity from evidence before you credit it:

1. Look for `.git/config` and read the remote URL. It shows where the code came from, not whether it is public.
2. Grep the source for `MelonInfo`: it gives the name, version and author string.
3. For a DLL with no source, read its printable UTF-16 string literals. Title strings, log prefixes and config category names usually identify it.
4. Look for `LICENSE*` and for a `license` field in `package.json`.
5. Record the evidence, not just the conclusion.

Then follow these rules:

- Credit by the public handle the project uses, never by a real name found in a licence, an assembly field or a commit email.
- Keep the original copyright notice in anything you fork. A rewrite keeps the original author first in the `MelonInfo` author string and in the README, and leaves the choice of licence to the original author.
- Ask before you port or republish anything without a licence. Several authors in this community have said yes when asked; a "yes" in a chat is still worth writing into your README.
- Report bugs to the author first, with a fix if you have one, so the fix ships in the original rather than in a fork.
- Ports keep the original's numbers. A port that changes a hash or a message number splits the player base; see the message number registry (see `reference/message-numbers.md`).

Some community DLLs carry cheat features. This handbook takes only the defensive lesson from them: which client claims a server must check for itself. See server trust (see `hosting/server-trust.md`).


---

# Your first hour

File: `start/first-hour.md`

From nothing to a mod that loads and logs on a local server.

This page takes you from an empty folder to a server mod that loads on a local dedicated server, writes a line to the log, and answers a console command of its own. Every step uses the same recipe the mods in this handbook are built with. It skips everything you do not need on day one; the toolchain (see `setup/pc-environment.md`) and hosting (see `hosting/running-a-server.md`) sections have the depth.

The point of the first hour is not the mod. It is a loop you trust: edit, build, copy, start, read the log, send a command. Every later feature goes through that loop, so make it boring now.

## What is known to work together

| Piece | Version |
|---|---|
| Game | `main-1.7.2.1.42203` (PC, frozen) |
| Unity | `2020.3.23f1` |
| [MelonLoader](https://github.com/LavaGang/MelonLoader) | `0.7.3`, runtime type `net35` (installed by the launcher) |
| [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) with [TavernLib](https://github.com/ModdingTavern/TavernLib) | 1.8.4 with 1.5.2, or 1.8.5 with 1.5.3 |
| Compiler | .NET Framework `csc.exe` (C# 5), shipped with Windows |
| [tavernpy](https://github.com/Nyx12012/tavernpy) (for the console step) | `1.0.0`, Python 3.11 or newer |

The console client libraries were verified live against stock [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.2, and [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.3 was checked compatible with the same stack.

## Before you start

- A Windows PC with your own install of the game. The compiler needs the game's `Managed\` DLLs, so nothing builds without one.
- The [TavernLauncher Client](https://github.com/ModdingTavern/TavernLauncher) and Server halves.
- Python 3.11 or newer for the console step (`pip install tavernpy`).
- A decompiler such as [ILSpy](https://github.com/icsharpcode/ILSpy) for when you start reading the game. Not needed for this page.

Write paths below as `<GAME_DIR>` for the game folder the launcher patched (the one holding `A Township Tale.exe`).

## 1. Patch the game and check the loader

Run the [TavernLauncher Client](https://github.com/ModdingTavern/TavernLauncher) and let it patch your install. A patched folder contains `A Township Tale.exe`, `version.dll` (the [MelonLoader](https://github.com/LavaGang/MelonLoader) proxy), `A Township Tale_Data\`, `MelonLoader\`, `Plugins\TavernLib.dll`, `UserLibs\`, `Mods\` and `UserData\`. The patcher also replaces `A Township Tale_Data\Managed\Root.Township.dll` with the launcher's patched copy of the game's core assembly, and [TavernLib](https://github.com/ModdingTavern/TavernLib) goes in `Plugins\` because it is a [MelonLoader](https://github.com/LavaGang/MelonLoader) plugin, not a mod.

Start the game once through the launcher and quit. Then open `<GAME_DIR>\MelonLoader\Latest.log` and confirm three things near the top: the Unity version `2020.3.23f1`, `Game Type: MonoBleedingEdge` with `Runtime Type: net35`, and the game build. Those three facts date every note you will ever read about this game, including this one.

> **Trap: The game logs nothing useful when started from a shortcut**
>
> **Cause.** Login tokens are passed on the command line by the launcher. Started from Steam, a VR library or a desktop shortcut, the client logs `No valid command line arguments found.` then `No refresh token found. Login attempt aborted.` and never tries to join.
>
> **Rule.** Always start the game through the [TavernLauncher Client](https://github.com/ModdingTavern/TavernLauncher).
>
> **Check.** A healthy launch logs `Logging in with Tokens from command line` and `[LoginManager] Automatic login successful.`

## 2. Run a local dedicated server

Use the Server half of [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) on the same PC. Point its exe path at a second copy of the game folder, not the one your client plays from (written `<SERVER_GAME_DIR>` below), then patch and start a server. It runs the same game executable headless with `/start_server`, and when it hosts it runs its own join auth service on TCP 1762 in a background thread and starts the game with `/launcherauth`, so [TavernLib](https://github.com/ModdingTavern/TavernLib)'s own auth stays off. Closing the [Server launcher](https://github.com/ModdingTavern/TavernLauncher) window therefore stops logins.

> **Trap: Client and server share one game folder**
>
> **Cause.** A client and a server started from the same install write the same `MelonLoader\Latest.log`, load each other's mods and rotate the shared error log mid-session.
>
> **Rule.** Give the server its own copy of the game folder and its own `Mods\`.
>
> **Check.** The server's `Latest.log` says `Booting TavernLib in server mode` and lists only the server's mods.

Wait for it to be ready. The launcher pane can say "Server ready" about a minute before the game logs `Bootup status: Ready`; wait for the second. The server's game log is a CSV, `%APPDATA%\A Township Tale\Servers\-1\Logs\logs\unity-log.csv`; [MelonLoader](https://github.com/LavaGang/MelonLoader)'s own log is `MelonLoader\Latest.log` in `<SERVER_GAME_DIR>` (with dated copies under `MelonLoader\Logs\`).

Two things this gives you for free:

- **A console on port 1760.** A [Server launcher](https://github.com/ModdingTavern/TavernLauncher) server signs its own login token offline with the `debug_features` policy, and that is what makes the game open its remote console ports (1758, 1759 and the WebSocket console on 1760) at boot.
- **A console token.** The server writes `console_token.txt` in `%APPDATA%\TheModdingTavern\` (the [Server launcher](https://github.com/ModdingTavern/TavernLauncher) rewrites it on every start). It is an HS256 token with the `server_owner` role that never expires and runs every console command. Treat it like a password.

Never test on a server people play on. A local server is somewhere to fail safely.

> **Note: A server with no console on 1760**
>
> A server whose own login token lacks `debug_features` (for example one started by an older Docker kit) never opens 1760, and a firewall rule cannot create a listener. The no-restart fix is one console command, `debug remote-console`, which starts the remote console. It lasts until the next restart. See reaching the console (see `integration/console-transports.md`).

## 3. Write the smallest server mod

This is the starting template we use for new mods, trimmed to a server-only mod. It logs one line when [MelonLoader](https://github.com/LavaGang/MelonLoader) loads it and registers one console module with one command. The template itself builds and loads on a local test server; this variant swaps its side test for the command line check below and has not been compiled as written.

```csharp
using System;
using Alta.Console;
using MelonLoader;

[assembly: MelonInfo(typeof(HelloTavern.Mod), "HelloTavern", HelloTavern.Mod.Version, "you")]
[assembly: MelonGame("Alta", "A Township Tale")]

namespace HelloTavern
{
    public class Mod : MelonMod
    {
        public const string Version = "0.1.0";
        internal static MelonLogger.Instance Log;
        static bool registered;

        public override void OnInitializeMelon()
        {
            Log = LoggerInstance;
            Log.Msg("HelloTavern " + Version + " loaded, server=" + IsServerProcess());
        }

        public override void OnUpdate()
        {
            if (registered || !IsServerProcess()) return;
            registered = true;
            CommandService.CommandCollection.Collect(typeof(Mod).Assembly);
        }

        static bool IsServerProcess()
        {
            foreach (string a in Environment.GetCommandLineArgs())
                if (a == "/start_server") return true;
            return false;
        }
    }

    [Module("hellotavern", "HelloTavern")]
    public static class Commands
    {
        [Command("status", "What HelloTavern is doing")]
        public static string Status()
        {
            return "HelloTavern " + Mod.Version + " is running";
        }
    }
}
```

Why it is shaped this way:

- **C# 5 only.** String concatenation instead of `$"..."`, no `?.`, no `nameof`. The Framework compiler stops at C# 5.
- **The side comes from the process.** `/start_server` on the command line is the reliable test. `NetworkSceneManager.IsServer` is wrong at load on both sides (the main menu sets it to true on a client; a dedicated server reads false during init), which is why this variant does not use the template's `IsServer` gate.
- **Registration is one call.** The console only scans the game's own assembly; `CommandService.CommandCollection.Collect(Assembly)` is public and picks up your `[Module]` classes, which then bind typed arguments and show in `help` like native commands.
- **The module name is yours alone.** Registration replaces a module with the same name wholesale, so naming yours `player` would silently delete the stock `player` commands. Lower case, unique, and never `help` or `mods`.
- **The command returns a string for every outcome.** A void command answers an empty result that a tool cannot tell from "nothing happened".

The template registers on the first `OnUpdate`, after [TavernLib](https://github.com/ModdingTavern/TavernLib) and the game have set up the console. Because registration order decides which of two same-named modules survives, a unique module name keeps the timing from mattering.

## 4. Build it

Put the source in `src\Main.cs` and this script beside it as `build.ps1`. It is the house recipe: Framework `csc.exe`, `/nostdlib+` against the game's own `Managed\` folder so the compile surface equals the runtime surface, plus [MelonLoader](https://github.com/LavaGang/MelonLoader) and Harmony.

```powershell
$ErrorActionPreference = 'Stop'
$game = '<GAME_DIR>'
$mgd  = Join-Path $game 'A Township Tale_Data\Managed'
$ml   = Join-Path $game 'MelonLoader\net35'
$csc  = 'C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$out  = Join-Path $here 'build'
New-Item -ItemType Directory -Force $out | Out-Null
$refs = @(Get-ChildItem (Join-Path $mgd '*.dll') | ForEach-Object { "/r:$($_.FullName)" })
$refs += "/r:$(Join-Path $ml 'MelonLoader.dll')"
$refs += "/r:$(Join-Path $ml '0Harmony.dll')"
$src = @(Get-ChildItem (Join-Path $here 'src') -Filter '*.cs' | ForEach-Object { $_.FullName })
& $csc /target:library /nostdlib+ /noconfig /unsafe- /warn:4 "/out:$(Join-Path $out 'HelloTavern.dll')" $refs $src
if ($LASTEXITCODE -ne 0) { throw "csc failed ($LASTEXITCODE)" }
Get-Item (Join-Path $out 'HelloTavern.dll') | Select-Object Name, Length
```

Referencing every DLL in `Managed\` (about 269 `/r:` arguments) is deliberate: it saves you chasing the transitive assemblies the compiler would otherwise ask for one at a time.

> **Trap: CS1703, or CS2001 for files you never named**
>
> **Cause.** Without `/noconfig`, csc reads its default response file, references the Framework's own `System.dll` and `System.Core.dll` on top of the game's, and fails with CS1703 (an assembly with the same identity already imported). Run from Git Bash instead of PowerShell, MSYS path conversion rewrites `/nologo` and `/r:<path>` into bogus file paths and csc reports CS2001 "source file could not be opened".
>
> **Rule.** Keep `/noconfig` and `/nostdlib+`, and run csc from PowerShell with native Windows paths through the `&` call operator.
>
> **Check.** The same command compiles from PowerShell.

> **Note: Trying a newer compiler**
>
> Community mods built for net472 with modern C# load on this [MelonLoader](https://github.com/LavaGang/MelonLoader), and SDK-style net472 projects against the same references have run on a local test server (Recipe 2 on the build environment (see `setup/pc-environment.md`)). While your mod is this small is the cheapest moment to try: build the same file with the SDK, load it, read the log.

## 5. Install it on the server

Stop the server, copy `build\HelloTavern.dll` into `<SERVER_GAME_DIR>\Mods\` (the folder next to the game exe the [Server launcher](https://github.com/ModdingTavern/TavernLauncher) is pointed at; its Mods window installs into the same folder), and start the server again.

> **Trap: Unrelated commands throw BadImageFormatException after a deploy**
>
> **Cause.** Copying over a DLL that a running server has loaded rewrites the file in place, and Mono has it memory mapped. Arbitrary commands then fail with `BadImageFormatException: Method has zero rva` while `help` still works. It looks exactly like a corrupt build and it is not.
>
> **Rule.** Never overwrite a loaded DLL. Stop the server first, or copy to `HelloTavern.dll.new` and rename it over the old name (an atomic rename on the same file system), then restart.
>
> **Check.** Zero rva errors on commands your change never touched point at the deploy, not the source. A restart is the whole fix. See deploying mods to a live server (see `hosting/deploying-mods.md`).

## 6. Prove it loaded

Open the server's `MelonLoader\Latest.log` and look for two things:

- [MelonLoader](https://github.com/LavaGang/MelonLoader)'s own load line, `Melon Assembly loaded: '.\Mods\HelloTavern.dll'`, followed by its `SHA256 Hash` line. The hash tells you which build is actually running, which matters the first time a stale DLL fools you.
- Your own line, `HelloTavern 0.1.0 loaded, server=True`.

If [MelonLoader](https://github.com/LavaGang/MelonLoader) reports `0 Mods loaded`, the file is not where the server looks. If your line says `server=False` on the server, the process was started without `/start_server` and is not the dedicated server you think it is.

> **Check: Load proof**
>
> Both lines present in the server's `Latest.log`, with `server=True`. On a client the same DLL logs `server=False` and registers nothing.

## 7. Call a command

Send one stock command and then your own. This uses [tavernpy](https://github.com/Nyx12012/tavernpy); [tavern-client](https://github.com/Nyx12012/tavern-client) is the Node equivalent.

```python
import asyncio
from tavernpy import Console

console = Console("127.0.0.1", command_timeout=300)

async def main():
    async with console:
        print(await console.players())
        reply = await console.command("help hellotavern")
        print(reply.text)
        reply = await console.command("hellotavern status")
        print(reply.ok, reply.text)

asyncio.run(main())
```

With no token given, `Console` reads `%APPDATA%\TheModdingTavern\console_token.txt`; pass `token_file=` to use another copy. This script follows the library's documented API and has not been run as written. `help hellotavern` calls the game's own `help` module, whose default verb (`BaseCommands.Inspect(string[] path)`) lists a module's commands and hides verbs whose requirements are not met; `help full hellotavern` shows them all. Expected output: an empty player list (or yours, if you joined), the help text for your module, and `HelloTavern 0.1.0 is running`.

The long `command_timeout` is not a typo. Right after a server starts, [TavernLib](https://github.com/ModdingTavern/TavernLib) commands answer `Command not found` for about 30 s, then the console runs nothing at all for 45 s to about 4 minutes while the server swaps to the game scene, then every queued command runs in order. The library matches late replies to their command, so a patient script just works. Do not resend a command that changes something after a timeout: the server may still run the first one.

> **Trap: A wrong token gets no answer at all**
>
> **Cause.** The 1760 console does not reject a bad token; it stays silent and keeps the socket open.
>
> **Rule.** Treat silence after the token as a refusal (the libraries do after 10 s; [tavernpy](https://github.com/Nyx12012/tavernpy) raises `ConsolePermissionsDenied` and [tavern-client](https://github.com/Nyx12012/tavern-client) rejects with `TokenRefusedError`). Copy a fresh `console_token.txt`; the [Server launcher](https://github.com/ModdingTavern/TavernLauncher) rewrites it on every start.
>
> **Check.** With the right token the first frame back is a system message reading `Connection Succeeded, Authenticated as: (Server:0)`.

> **Trap: My script talks to the wrong console**
>
> **Cause.** A PC game client opens its own console on `127.0.0.1:1760` too. A script that connects to the default host while your client is running may be talking to the client, not the server.
>
> **Rule.** Close the game client while you work with the local server's console, or be explicit about which process owns the port. Which of the two gets 1760 when both run on one PC has not been established.
>
> **Check.** `hellotavern status` answers from the server; on the client the module was never registered and answers `Command not found`.

The [TavernKeeper](https://github.com/ModdingTavern/TavernLauncher) admin tool inside the launcher speaks the same console, if you prefer to type commands by hand. Reading command results correctly has its own rules (`Result` versus `ResultString`, empty answers that mean success); see the result envelope (see `server/result-envelope.md`) before you write a tool that parses them.

## What goes wrong in the first hour

| What you see | Usual cause |
|---|---|
| `0 Mods loaded` | DLL in the wrong folder, or in `Plugins\` instead of `Mods\` |
| Your load line never appears | Built against the wrong `MelonLoader` folder, or `MelonGame` does not read `("Alta", "A Township Tale")` |
| CS1056 or other syntax errors on valid modern C# | The Framework compiler is C# 5 |
| CS1703 | `/noconfig` missing |
| CS2001 for files you never named | csc run from Git Bash |
| CS0104 on `Module` | You added `using System.Reflection;`, which also has a `Module` |
| `help hellotavern` says `Command not found` long after start | Registration never ran (the side test said client), or another mod registered the same module name after yours |
| A command never answers | Sent during the post-start stall; wait, the reply arrives late |
| `BadImageFormatException: Method has zero rva` | The DLL was overwritten while the server ran |

## Next steps

- If you are writing a client mod, wire an in-game surface, not a hotkey: in-game UI surfaces (see `client/ui-surfaces.md`).
- Give your command real arguments without tripping the positional binder: modules and console commands (see `server/modules-and-commands.md`) and the console argument binder (see `server/console-binder.md`).
- Decompile `Root.Township.dll` once and keep the output somewhere permanent: reverse engineering the game (see `setup/reverse-engineering.md`).
- Decide where your real feature belongs before writing it: pick the right surface (see `start/pick-your-surface.md`).
- Write down every verdict as you get it, especially the negative ones. The most valuable thing this project produced was the list of what definitively does not work: traps (see `traps/index.md`).


---

# Glossary

File: `start/glossary.md`

The terms this handbook uses, one line each.

The words this handbook uses for the game, its network, its data and the tools around it, in alphabetical order. Each entry links to the page that explains it in full where one exists. Mod and library names link to the mod catalog (see `mods/index.md`).

## A

**Addressables**: the Unity system that delivers the game's art, a `catalog.json` over 646 hash-named bundles on PC. See what a server can and cannot add (see `systems/custom-content-limits.md`).

**Alta**: the studio that made the game. Its hosted backend (accounts, server list, voice, auth) is gone, and its domain has lapsed.

**APK**: the Android package of the Quest build, the form in which players install the community Quest build. See the Quest build (see `quest/the-quest-build.md`).

**AppData folder**: `%APPDATA%\TheModdingTavern\`, where [TavernLib](https://github.com/ModdingTavern/TavernLib) and [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) keep `users.json`, per-server tokens, enabled addon lists and `addon_load_errors.log`.

**Assembly (item)**: an item built from docked parts, such as a blade, guard and handle. See smelting, moulds and metals (see `systems/smelting-and-metals.md`).

**AssetBundle**: a Unity file of prefabs, meshes and textures a mod ships and loads itself, built with Unity 2020.3.23f1. See assets on Quest (see `quest/assets-on-quest.md`).

**ATT**: A Township Tale, Alta's VR crafting and survival game, on PC and on Meta Quest.

**Auth service**: the JSON-over-TCP service on port 1762 that pings, authenticates and issues tickets before a join; not HTTP. See the join path and server config (see `hosting/join-path-and-config.md`).

**author.json**: the manifest of a launcher addon (`name`, `author`, `version`, optional `required_mods_*` and `required_plugins_*`). See writing a launcher addon (see `launcher/writing-addons.md`).

## B

**Board**: a panel in the game's main menu built by a mod, such as a server browser, a settings board or the Quest mods board. See main menu and boards (see `client/main-menu-and-boards.md`).

**Bot item code**: the number a Discord bot uses for an item; it is the prefab hash. Every one is on the prefab list (see `reference/prefab-list.md`).

**Built, not run**: proof level for code that compiles but has never run in the game.

## C

**Catalog**: the list of Quest mods the community Quest build installs and the Download board offers. See delivering mods: the board and the catalog (see `quest/mods-board.md`).

**Child dock**: an item attached at a slot of its parent; it travels inside the parent's save string.

**Chunk**: one cell of the world grid that the server streams, saves and unloads; skill and entity messages are sent "to chunks". The overworld terrain spans -2048 to 2048 on x and z. See the chunk grid (see `server/chunks.md`).

**Clone, never construct**: the Quest rule that a mod copies an existing game object instead of calling `new` on a game type. See IL2CPP rules (see `quest/il2cpp-rules.md`).

**Component hash**: the number naming a savable component type, equal to .NET's dual-djb2 `string.GetHashCode` of the type name. See prefab and component data (see `reference/prefab-data.md`).

**Console**: the dedicated server's command interface, reached over WebSocket on port 1760. See reaching the console (see `integration/console-transports.md`).

**Console module**: a named group of console commands, such as `player` or `select`. See modules and console commands (see `server/modules-and-commands.md`).

**Console token**: the credential a console client presents; the launcher's is HS256 with a `server_owner` claim and never expires. See auth and tokens (see `integration/auth-and-tokens.md`).

**contentLevel**: how full a liquid container is; `99999999` gives an infinite liquid.

**Cross-instance trap**: assets loaded from a bundle are new instances, so shared references (impact channels, input structures, glyphs) must be re-pointed at the live ones.

**CVC**: [CircuitsVoiceChat](https://github.com/CircuitLord/CircuitsVoiceChat), the community voice mod on message 30 that the launcher offers as an official optional mod. See voice and audio (see `systems/voice-and-audio.md`).

## D

**Dead end**: an approach that was tried and provably does not work. See the dead ends (see `traps/dead-ends/index.md`).

**`debug remote-console`**: the console command that starts the 1760 WebSocket console on a server that did not start it; runtime only.

**Decay class**: the settings a loose item's despawn timer comes from, such as `Common Resource` with 30 to 45 minutes. See durability and decay classes (see `reference/item-classes.md`).

**Dedicated server**: the PC game started headless with `/start_server`, by the server launcher or under Wine in Docker. See running a community server (see `hosting/running-a-server.md`).

**dockedTypeHash**: the item hash a `PickupDock` saves for its docked item (the `Item` named by the docked pickup's own `Pickup`); not the prefab hash. For every item, stackable or not, it is the item hash on the item list (see `reference/item-list.md`).

**Dry run**: a mode that counts or announces what a destructive feature would do without doing it. See persistence, dry runs and undo (see `server/persistence-and-safety.md`).

**Dual-djb2**: the classic .NET string hash (two djb2 halves combined), used for component hashes.

**Durability class**: the settings a tool part's durability comes from, such as `4 - Strong Durability` with a pool of 130. See durability and decay classes (see `reference/item-classes.md`).

## E

**Embedded entity**: a sub-entity inside a composite prefab, addressed by its own hash.

**Entity**: a live object in the world with a session-scoped id. See entities, prefabs and hashes (see `server/entities-and-prefabs.md`).

**Entity id**: the id of a live entity; it changes on every restart, so never store it.

**Event feed**: a subscription to what happens on a server, such as `PlayerJoined` or `InventoryChanged`. See the event feed (see `integration/event-feed.md`).

## F

**Fixed hashes**: custom item hashes baked into a mod rather than assigned per server, so a port must keep them exactly.

**Flatscreen client**: the game run on a monitor without a headset, for development and testing. See flatscreen play and the flycam (see `client/flatscreen-and-flycam.md`).

**Fly mode**: the game's own spectator camera, with no body or hands (`PlayerMode.Fly`, launch flag `/fly`); it writes no player save.

## G

**Game channel**: a custom message type carrying framed traffic between a game mod and another process. See the game channel link (see `integration/game-channel.md`).

**Game reference dump**: the game's types, members, string literals and scene trees exported as searchable text for your own use; it is derived from the game, so it is never published. See runtime probes (see `setup/runtime-probes.md`).

**global-metadata.dat**: the IL2CPP metadata file of the Quest build (version 27).

## H

**HandOnSide**: a skill gesture with the hand held at the side, fixed by [HandOnSideStructurePatch](https://github.com/CG-Nik/HandOnSideStructurePatch).

**Harmony**: the patching library mods use to prefix, postfix or transpile game methods ([HarmonyX](https://github.com/BepInEx/HarmonyX), `0Harmony.dll`). See Harmony patterns that work (see `client/harmony-patterns.md`).

**Hash forever**: a hash or slot id written into a save is permanent and can never be reused or changed. See hash ranges (see `reference/hash-ranges.md`).

**`HashedGeneralValue<T>`**: the game's hash-keyed registries (items, skills, moulds, materials, recipes) that mods inject into. See registry injection (see `systems/registry-injection.md`).

## I

**Identifier**: the id the console returns for a spawned entity.

**IL2CPP**: Unity's ahead-of-time backend that compiles C# to native code; the Quest build uses it. See IL2CPP rules (see `quest/il2cpp-rules.md`).

**[Il2CppInterop](https://github.com/BepInEx/Il2CppInterop)**: the layer that generates managed proxies so a Quest mod can call IL2CPP game types ([Il2CppInterop](https://github.com/BepInEx/Il2CppInterop)). See setting up for Quest modding (see `quest/setup.md`).

**Interop assemblies**: the generated proxy DLLs for the Quest build, pregenerated for this game (about 180 files).

**Item code**: the community's word for a prefab hash, the number `spawn` and Discord bots take. See item codes and item hashes (see `reference/item-numbers.md`).

**Item hash**: the number on an item's own `Item` asset, also called the item registry hash. It is never equal to the item's code. See item codes and item hashes (see `reference/item-numbers.md`).

**Item registry**: the game's table of item types; it has 456 entries and 259 of them are stackable. The whole table is the item list (see `reference/item-list.md`).

## J

**Join filter**: [TavernLib](https://github.com/ModdingTavern/TavernLib)'s in-game gate that checks a joiner against `users.json`. Stock [TavernLib](https://github.com/ModdingTavern/TavernLib) does not check that a join's id belongs to its token, so a server should also run a join guard set to refuse (for example the join guard of [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials), `joinguard_mode=refuse`). See the join path and server config (see `hosting/join-path-and-config.md`).

**Join triage**: diagnosing a failed join in order, cheapest check first. See join triage (see `hosting/join-triage.md`).

## K

**KCP**: the reliable-UDP protocol carrying game traffic on UDP 1757.

## L

**Launcher addon**: a Python folder loaded by [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher), with `client.py` and/or `server.py`. See writing a launcher addon (see `launcher/writing-addons.md`).

**[LemonLoader](https://github.com/LemonLoader/MelonLoader)**: the Android build of [MelonLoader](https://github.com/LavaGang/MelonLoader) used on Quest, 0.6.5.1 as it ships inside the community Quest build ([LemonLoader](https://github.com/LemonLoader/MelonLoader)). See setting up for Quest modding (see `quest/setup.md`).

**Liquid**: contents of a container with effects, colour and level. See liquids, drinks and buff visuals (see `systems/liquids-and-effects.md`).

**Liquid effect**: a hashed behaviour of a liquid, such as Heal 48456 or Feed 3280.

**Liquid preset**: a named liquid recipe hash, such as HealthPotion 15340 or Water 44872.

**Listing**: the community server list the launcher shows; servers post a heartbeat every 3 s.

**Logic_Context**: the invisible prefab that folds a circuit of logic senders and receivers into one save string; its wiring is save data and survives a restart.

## M

**MelonInfo**: the assembly attribute holding a [MelonLoader](https://github.com/LavaGang/MelonLoader) mod's name, version and author; the first place to look for who wrote a mod.

**[MelonLoader](https://github.com/LavaGang/MelonLoader)**: the mod loader on PC, v0.7.3 with a net35 runtime ([MelonLoader](https://github.com/LavaGang/MelonLoader)). See MelonLoader on this game (see `client/melonloader-on-att.md`).

**Message type**: the numbered channel of a network message; stock reads 5 bits (0 to 31), [TavernLib](https://github.com/ModdingTavern/TavernLib) widens it to 8 bits and the community Quest build uses the same 8-bit format. See custom network messages (see `server/custom-messages.md`).

**MessageExpanderPatch**: the [TavernLib](https://github.com/ModdingTavern/TavernLib) patch that widens the message type field to 8 bits by prefixing `ProcessSingleMessageFromData` and `StartSerialize`; a log showing `TavernLib v0.0.1` is an early build without it.

**modHashIds.json**: the per-server file where [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) keeps the hashes it assigned; keep it forever.

**Modpack**: a named set of mods the launcher can switch to. See modpacks and profiles (see `launcher/modpacks.md`).

**Mods board**: the main-menu board that lists installed mods with their settings, part of [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) on PC and of TavernEssentials Quest in the headset. On Quest, optional catalog mods are ticked on its sibling, the Download board. See delivering mods (see `quest/mods-board.md`).

**Mono**: the scripting backend of the PC build, which keeps real managed DLLs that can be decompiled and patched.

**Mould**: a smithing cast that turns molten metal into a part. See smelting, moulds and metals (see `systems/smelting-and-metals.md`).

## N

**Native**: done the game's own way with its own components and messages; preferred because the game no longer changes.

**net35 / C# 5**: the compile target and language level of our PC mods. See the PC build environment (see `setup/pc-environment.md`).

**numbers.lock.json**: a pack's list of the item and message numbers it has claimed.

**Numbers registry**: the list of message and item numbers that known mods have claimed, used to find a free one. See the message number registry (see `reference/message-numbers.md`).

## P

**Pack**: a data bundle that declares custom items with their own numbers and models. See custom objects with packs (see `systems/object-packs.md`).

**Parity check**: confirming every hash a server sends to clients exists on the client side.

**PC twin**: the source of a Quest port built for PC as well, so its logic can be tested on a PC server before it goes to a headset. See the porting kit (see `porting/toolkit.md`) and testing Quest mods (see `quest/testing-quest-mods.md`).

**Physical material**: what a part is made of, such as Iron or Oak, with multipliers for damage, weight and forging. All 29 are on physical materials (see `reference/physical-materials.md`).

**PickupDock**: the component that holds docked items; it stores `dockedTypeHash` and `quantity`. See items, containers and inventory (see `server/items-and-containers.md`).

**Plugins folder**: the game folder [MelonLoader](https://github.com/LavaGang/MelonLoader) loads plugins from; [TavernLib](https://github.com/ModdingTavern/TavernLib) lives there, mods live in `Mods\`.

**Port (of a mod)**: a PC mod rebuilt for the Quest build against the interop proxies, keeping the original's wire and hashes. See porting PC mods to Quest (see `porting/index.md`).

**Pouch**: a container holding N of one item as one child plus a `quantity`, not N children.

**Prefab**: a template for a game object, identified by a hash. See entities, prefabs and hashes (see `server/entities-and-prefabs.md`).

**Prefab hash**: the number naming a prefab in save strings and in `spawn` commands, such as `Iron_Ore` 61652; permanent once a save holds it. All 1,346 are on the prefab list (see `reference/prefab-list.md`).

**ProgressionSlot**: a position in a skill tree that holds a skill, keyed by its slot hash. See skills and progression (see `systems/skills-and-progression.md`).

**Proof level**: how a claim is known: verified live, verified on a local test server, built not run, or research only.

## Q

**Quest**: the Meta Quest standalone build of the game, IL2CPP arm64. See the Quest build (see `quest/the-quest-build.md`).

**`/questScene`**: the [TavernLib](https://github.com/ModdingTavern/TavernLib) launch flag that runs a server on scene index 4, the overworld the Quest build has.

## R

**`repeat`**: a native console verb that runs a command a number of times at an interval.

**Registry injection**: adding entries to a `HashedGeneralValue<T>` registry at runtime; it works only where a game consumer enumerates the registry. See registry injection (see `systems/registry-injection.md`).

**Research only**: proof level for a finding from reading code or notes that never ran.

**Result envelope**: the object a console command returns; a success status can still mean nothing happened. See the result envelope and silent no-ops (see `server/result-envelope.md`).

**Role**: a free string such as `owner` or `moderator` that [TavernLib](https://github.com/ModdingTavern/TavernLib) attaches to an account and sends to clients on message 32. See roles and permissions (see `server/roles-and-permissions.md`).

**Root.Township.dll**: the main game assembly on PC; the launcher replaces it with its patched copy, `themoddingtavern.dll`.

## S

**Savable**: a component that writes its state into a save string.

**Save string**: the text encoding of a prefab with its components and docked children; the format behind every object. See save strings (see `systems/save-strings.md`).

**SceneIndex**: an ordinal into the game's scene list: 0 overworld, 1 tutorial, 4 Quest overworld. See worlds and scenes (see `systems/worlds-and-scenes.md`).

**[Server launcher](https://github.com/ModdingTavern/TavernLauncher)**: `TavernLauncher - Server.exe`, which hosts a local dedicated server and its console, players and tokens windows.

**Server mod**: a [MelonLoader](https://github.com/LavaGang/MelonLoader) mod that runs on the dedicated server, the authoritative side. See anatomy of a server mod (see `server/server-mod-anatomy.md`).

**SetHandler**: the call that registers a message handler; one per number per connection, and a second call overwrites the first silently.

**Simple server**: a [TavernLib](https://github.com/ModdingTavern/TavernLib) server on `/questScene` that Quest players can join; the game changes caves, repair boxes, loot, the smelter and console gates on it.

**Skill**: a profession ability with a hash from 1 to 65535, because the skill message sends it in 16 bits. See skills and progression (see `systems/skills-and-progression.md`).

**Skill tree**: a profession's tree of slots, shown on a shrine in the world.

**SkillInputStructure**: the gesture that activates a skill, such as `DownwardSwing` or `HandPosition`.

**Slot**: a named attachment point on a prefab where a child docks; its slot hash is declared by the parent.

**`spawn string` / `spawn string-raw`**: console verbs that spawn a save string; `string` spawns at a player and ignores the baked position, `string-raw` honours it and returns the Identifier.

**Spawnable**: a prefab the console may spawn; the live authority is `CanBeSpawnedThroughCommand` on the server. See spawning and save strings (see `server/spawning.md`).

**Stock**: unmodified, as shipped by Alta or as released upstream, such as a stock client or stock [TavernLib](https://github.com/ModdingTavern/TavernLib).

**Stock gap**: a number free in the 5-bit stock message enum: 3, 5, 8, 14, 16, 18, 19, 27 and 31.

**strengthMultiplier**: a liquid effect's strength; negative makes a debuff and 0 turns it off.

## T

**[TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) (TE)**: Shadow's public client and server mod for friends, boards and the main menu ([TavernEssentials](https://github.com/ModdingTavern/TavernEssentials)).

**[TavernKeeper](https://github.com/ModdingTavern/TavernLauncher)**: the tabbed admin window inside the client launcher, connected to a server's console ([TavernKeeper](https://github.com/ModdingTavern/TavernLauncher)). See TavernLauncher and TavernKeeper (see `launcher/launcher-overview.md`).

**[TavernLauncher](https://github.com/ModdingTavern/TavernLauncher)**: the community launcher that patches and starts the game and hosts servers ([TavernLauncher](https://github.com/ModdingTavern/TavernLauncher)). See TavernLauncher and TavernKeeper (see `launcher/launcher-overview.md`).

**[TavernLib](https://github.com/ModdingTavern/TavernLib)**: the community library every server runs: join auth, listing, console tokens and 8-bit message types ([TavernLib](https://github.com/ModdingTavern/TavernLib)). See TavernLib (see `server/tavernlib.md`).

**TavernToken**: a player's account secret for one server, kept by the launcher and checked against `users.json` at join.

**themoddingtavern.dll**: the launcher's patched copy of `Root.Township.dll`, copied over the game's own; not a mod.

**TheModdingTavern**: the organisation behind [TavernLib](https://github.com/ModdingTavern/TavernLib) and [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher), also the name of their AppData folder.

**TownshipHarbor**: the organisation that publishes Quest ports of other authors' PC mods as source.

**Transcoder**: [att-string-transcoder](https://github.com/mdingena/att-string-transcoder), the library that decodes and encodes save strings.

**Trap**: a catalogued silent failure: something that looks like it works and does not. See the traps (see `traps/index.md`).

**Two-sided mod**: a mod with a server half and a client half that speak an agreed wire. See designing a two-sided mod (see `server/two-sided-mods.md`).

## U

**Unity hash**: a name some people use for an item's prefab hash or its item hash. See item codes and item hashes (see `reference/item-numbers.md`).

**UserId**: [TavernLib](https://github.com/ModdingTavern/TavernLib)'s per-server account number; saves and native money key on it.

**users.json**: [TavernLib](https://github.com/ModdingTavern/TavernLib)'s account file (usernames, UserIds, tokens, roles); a credential store, never shared.

## V

**Vanilla**: the unmodified game, or a player without mods.

**Vanilla-safe**: a change a stock client can still join and play with.

**Verified live**: proof level for something that ran on a real server or a headset.

**Verified on a local test server**: proof level for something that ran on a local dedicated server, not yet in VR or on a headset.

**Visual chunk / appearance**: the hashed pieces that make up how a liquid looks.

## W

**Whitelist**: a list of accounts allowed to join; [TavernLib](https://github.com/ModdingTavern/TavernLib) gates on non-empty whitelist entries in `users.json`.

**Wire contract**: the exact bytes two halves of a mod agree on for a message number; a message number is a contract, not a namespace.


---

# Toolchain

File: `setup/index.md`

Building, reverse engineering and releasing mods on PC.

Everything needed to build, read and release a mod for the PC client or the dedicated server. Quest has its own setup page, Setting up for Quest modding (see `quest/setup.md`), because almost nothing here carries over.

Build environment for PC mods (see `setup/pc-environment.md`) comes first: what you compile against, two build recipes, why net35 and C# 5 are separate constraints, and a minimal mod with a build stamp.

The game is closed source, so half the work is reading it. Reverse engineering the game (see `setup/reverse-engineering.md`) covers decompiling and searching without fooling yourself, and Runtime probes (see `setup/runtime-probes.md`) covers the questions static reading cannot answer and how to keep the answers so nobody has to ask twice.

The last two pages are about shape and shipping: Project layout for one, two and three targets (see `setup/project-layout.md`) lays out a mod that has a server half, a PC client half and a Quest build, and Packaging and releasing a mod (see `setup/packaging-and-release.md`) covers what goes in a release so the mistakes do not reach users.


---

# Build environment for PC mods

File: `setup/pc-environment.md`

The compiler, the references and the project file for a net35 mod.

This page sets up the build for a PC mod: a [MelonLoader](https://github.com/LavaGang/MelonLoader) mod or plugin that runs in the game client, on the dedicated server, or both. It covers what you compile against, the two build recipes that are known to produce DLLs the game loads, the language level you can use, what our build scripts guard against, and how to check that the DLL you publish carries none of the game's own code. Quest mods use a different toolchain entirely: see Setting up for Quest modding (see `quest/setup.md`).

If you have not yet read How the game is built (see `start/how-the-game-is-built.md`), the short version is that the PC game and the dedicated server are Unity 2020.3.23f1 on Mono (MonoBleedingEdge, x64), not IL2CPP, with [MelonLoader](https://github.com/LavaGang/MelonLoader) 0.7.3 reporting `Runtime Type: net35`. Everything below follows from that.

## What you compile against

The rule that makes every other decision easy: compile against the game's own assemblies, so the compile surface is the runtime surface.

On a PC install the managed code lives in `<GAME_DIR>\A Township Tale_Data\Managed\`. There are about 269 real managed DLLs there and no `GameAssembly.dll`. The ones a mod usually touches:

- `Root.Township.dll`: the main game assembly, 8,543,744 bytes and 9,123 types at the time of our survey. Many core types (`Player`, `PlayerList`, `PlayerController`, `HealthObject`, `Pickup`, `NetworkSceneManager`) are in the global namespace. Many are not.
- `Alta.*.dll`: the engine-side libraries (`Alta.Values.dll`, `Alta.Global.Runtime.dll`, `Alta.Build.dll` and others).
- `Township.Core.Runtime.dll` and the other `Township.*` assemblies.
- `UnityEngine.*Module.dll`, `Unity.InputSystem.dll`, and the game's own `mscorlib.dll`, `System.dll`, `System.Core.dll`.

From the loader you need `<GAME_DIR>\MelonLoader\net35\MelonLoader.dll` and `<GAME_DIR>\MelonLoader\net35\0Harmony.dll` ([HarmonyX](https://github.com/BepInEx/HarmonyX)). [MelonLoader](https://github.com/LavaGang/MelonLoader) also ships a `net472` reference folder; the house builds use `net35`.

If the server runs the community launcher, its `Root.Township.dll` is the launcher's patched copy (shipped in the launcher's patch folders as `themoddingtavern.dll` and renamed on install). It is byte-identical to the `Root.Township.dll` in a launcher-patched `Managed` folder, so compiling against your installed copy is compiling against what the server runs. See Reverse engineering the game (see `setup/reverse-engineering.md`) for why that matters when you read code.

> **Rule: Game binaries never go in your repository**
>
> Reference the game's DLLs from the reader's own install through a path property or a script parameter. The game is free to play, not free to redistribute. Operators and modders supply their own game files.

## Recipe 1: Framework csc against the whole Managed folder

Our own PC client and server mods are built this way, and it is verified across dozens of them. (The PC test builds of our Quest ports are the exception; they use Recipe 2.) The compiler is the legacy .NET Framework compiler that ships with Windows, `%WINDIR%\Microsoft.NET\Framework64\v4.0.30319\csc.exe`, not the .NET SDK, not MSBuild and not a `.csproj`.

```powershell
$game = '<GAME_DIR>'
$mgd  = Join-Path $game 'A Township Tale_Data\Managed'
$ml   = Join-Path $game 'MelonLoader\net35'
$csc  = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'

$refs = @(Get-ChildItem (Join-Path $mgd '*.dll') | ForEach-Object { "/r:$($_.FullName)" })
$refs += "/r:$(Join-Path $ml 'MelonLoader.dll')", "/r:$(Join-Path $ml '0Harmony.dll')"
$src  = @(Get-ChildItem $PSScriptRoot -Recurse -Filter '*.cs' | ForEach-Object { $_.FullName })

$cscArgs = @('/target:library','/nostdlib+','/noconfig','/unsafe-','/warn:4','/out:MyMod.dll') + $refs + $src
& $csc $cscArgs
if ($LASTEXITCODE -ne 0) { throw "csc failed ($LASTEXITCODE)" }
```

That is roughly 269 `/r:` arguments. csc handles it, and referencing the whole folder means you never chase a missing transitive assembly.

What each flag is for:

- `/nostdlib+`: do not reference the Framework's `mscorlib`. The game's own `mscorlib.dll` comes in with the folder sweep. This is what makes the compile surface real.
- `/noconfig`: required. Without it csc reads its default response file, adds the Framework's own `System.dll` and `System.Core.dll`, and fails with `CS1703` (an assembly with the same identity has already been imported). Nothing on your command line mentions those assemblies, which is why the error is so confusing.
- `/target:library`: [MelonLoader](https://github.com/LavaGang/MelonLoader) mods are DLLs.
- `/unsafe-`: house policy, no pointer code.
- `/warn:4`: the house bar is zero warnings at the highest level. A script at `/warn:1` cannot see the warnings it is supposed to be free of; if you inherit one, raise the flag first, then fix what appears.
- `/langversion:5`: not needed in mod builds, because Framework csc cannot go above C# 5 anyway. It is used when compile-checking [UnityExplorer](https://github.com/sinai-dev/UnityExplorer) probe scripts, where it does real work (see Runtime probes (see `setup/runtime-probes.md`)).

> **Trap: Phantom CS2001 \"source file could not be opened\" for files you never named**
>
> **Cause.** csc was run from Git Bash or another MSYS shell. MSYS path conversion rewrites `/nologo` into something like `C:/Program Files/Git/nologo` and every `/r:<path>` into a bogus source path. The errors look exactly like a broken source file. The source file is fine.
>
> **Rule.** Run csc from PowerShell, with native `C:\...` paths and the `&` call operator.
>
> **Check.** The same arguments compile from PowerShell.

### Two ways to reach game code

**Reflection by name.** The mod has no compile-time references to game DLLs beyond [MelonLoader](https://github.com/LavaGang/MelonLoader) and Harmony. It finds game types at run time (`AccessTools.TypeByName`, `Assembly.GetType`) and names its Harmony targets as strings. It needs no publicized game assembly and survives shape changes in parts of the game it does not touch. It suits small Harmony-only patch mods.

**Compile-time references.** Required as soon as you define a type that carries game attributes with typed game parameters, for example an `[Alta.Console.Module]` class whose `[Command]` methods take `Player` or `PlayerList` (see Modules and console commands (see `server/modules-and-commands.md`)). csc will name missing transitive assemblies (`PlayerController` needs `Alta.Build.dll` for its `IBuild*Bakeable` interfaces). The whole-folder sweep above makes this a non-issue.

A server mod that patches Unity-touching game code should apply its Harmony patches once game types exist, from `OnLateInitializeMelon` or a handler on `MelonEvents.OnApplicationLateStart`, not from a static constructor or the earliest callback. Anatomy of a server mod (see `server/server-mod-anatomy.md`) has the details.

## Recipe 2: an SDK-style project at net472

The community standard, and the shape most mods by other authors use, is an SDK-style `.csproj` targeting `net472` (or `net48`) with `LangVersion latest`, referencing the game folder through a property so no binaries sit in the repository. [TavernLib](https://github.com/ModdingTavern/TavernLib), [CustomRecipesAPI](https://github.com/CG-Nik/CustomRecipesAPI), [MetalHandleMoulds](https://github.com/CG-Nik/MetalHandleMoulds) and [Crucible](https://github.com/WatermelonFrogy/Crucible) are built this way, with modern syntax up to collection expressions, and they run on this game's [MelonLoader](https://github.com/LavaGang/MelonLoader). Community repositories usually put the `GamePath` property and the `HintPath` references in a `Directory.Build.props`; [Crucible](https://github.com/WatermelonFrogy/Crucible) also takes `-p:GamePath=...` and `-p:CopyToMods=false` on the command line.

Here is a minimal project, the shape of the PC build of one of our Quest ports. That build loaded and passed its checks on a local test server:

```xml
<Project Sdk="Microsoft.NET.Sdk">
  <PropertyGroup>
    <TargetFramework>net472</TargetFramework>
    <AssemblyName>MyMod</AssemblyName>
    <RootNamespace>MyMod</RootNamespace>
    <Version>0.1.0</Version>
    <LangVersion>latest</LangVersion>
    <TreatWarningsAsErrors>true</TreatWarningsAsErrors>
    <EnableDefaultItems>false</EnableDefaultItems>
    <Deterministic>true</Deterministic>
    <DebugType>none</DebugType>
    <GamePath Condition="'$(GamePath)' == ''">&lt;GAME_DIR&gt;</GamePath>
  </PropertyGroup>
  <ItemGroup>
    <Compile Include="src\**\*.cs" />
    <Reference Include="$(GamePath)\MelonLoader\net35\MelonLoader.dll" Private="false" />
    <Reference Include="$(GamePath)\MelonLoader\net35\0Harmony.dll" Private="false" />
    <Reference Include="$(GamePath)\A Township Tale_Data\Managed\Root.Township.dll" Private="false" />
    <Reference Include="$(GamePath)\A Township Tale_Data\Managed\Alta.Values.dll" Private="false" />
    <Reference Include="$(GamePath)\A Township Tale_Data\Managed\Alta.Global.Runtime.dll" Private="false" />
    <Reference Include="$(GamePath)\A Township Tale_Data\Managed\Township.Core.Runtime.dll" Private="false" />
    <Reference Include="$(GamePath)\A Township Tale_Data\Managed\UnityEngine.CoreModule.dll" Private="false" />
  </ItemGroup>
</Project>
```

Replace the `GamePath` default with your install folder (the placeholder is written `&lt;GAME_DIR&gt;` only so the file stays valid XML; the real value is a plain path with no brackets), or pass `-p:GamePath=...` to `dotnet build`. Add a `Reference` for each further game assembly you touch. `Private="false"` matters: it stops the build copying the game's DLLs into your output folder, where they would end up in your release zip.

With `EnableDefaultItems` off, the `Compile` item is the only thing that brings sources in. A project with that switch off and no `Compile` item builds an empty DLL without complaint.

> **Note: Which recipe to pick**
>
> Recipe 1 is what our own PC mods use and is the most tested path here. Recipe 2 is what the rest of the community uses, it lets you write modern C#, and our own net472 builds of this shape (the PC test builds of our Quest ports) have run on a local test server. We have not moved the house builds over, so the house C# 5 rule below still describes our own source, not a limit of the game.

## net35 and C# 5 are two separate constraints

People conflate these, and the confusion costs time.

**The runtime.** [MelonLoader](https://github.com/LavaGang/MelonLoader)'s log says `Game Type: MonoBleedingEdge  Runtime Type: net35`. That is a real, logged fact. But the game's own `mscorlib.dll` has identity `Version=4.0.0.0`, and the base class library behaves like .NET 4.x: `string.Join(string, IEnumerable<string>)`, the classic net35 gap, compiles and runs, and `Task.FromResult` exists at run time. Do not hunt for net35 workarounds to library methods that are right there.

**The language.** C# 5 is the ceiling of Framework csc, not a property of the runtime. If you build with Recipe 1, you write C# 5. That means none of:

- string interpolation `$"..."` (fails `CS1056`), raw strings
- `?.`, `?[`, `??=`
- `nameof`
- `out var`, expression-bodied members, local functions
- tuples and deconstruction, `default` literals, throw expressions
- pattern matching (`is T x`, `is null`, `is not`, switch expressions)
- exception filters (`catch ... when`)
- file-scoped namespaces, `global using`, `using static`, records, `init`, `required`, target-typed `new()`
- digit separators, binary literals, ranges and index-from-end

Most of that is compiler sugar that lowers to IL a net35 Mono executes without trouble: interpolation becomes `string.Format`, `?.` becomes branches. That is why Recipe 2 works. The features that are truly gated by the runtime are the ones that need new types: `ValueTuple`, `Span<T>`, `IAsyncEnumerable<T>`. `async` and `await` compile under C# 5 against the game's library (whether the game's Mono runs them well has not been tested here), and our house pattern for asynchronous work in a client mod is a coroutine; for HTTP that is `UnityEngine.Networking.UnityWebRequest` inside a coroutine started with `MelonCoroutines.Start(IEnumerator)`, checking `req.result == UnityWebRequest.Result.Success`, which brings the continuation back on the main thread.

Checking `req.result` rather than `isNetworkError` and `isHttpError` also avoids their `CS0618` obsolete warnings, which keeps a zero-warning build. A JSON POST in that shape (C# 5; cut down from a working client transport and not compiled in this exact form):

```csharp
IEnumerator Post(string url, string body)
{
    UnityWebRequest req = new UnityWebRequest(url, "POST");
    req.uploadHandler = new UploadHandlerRaw(Encoding.UTF8.GetBytes(body));
    req.downloadHandler = new DownloadHandlerBuffer();
    req.SetRequestHeader("Content-Type", "application/json");
    req.timeout = 6;
    yield return req.SendWebRequest();
    if (req.result == UnityWebRequest.Result.Success)
        MelonLogger.Msg(req.downloadHandler.text);
    else
        MelonLogger.Warning("POST failed: " + req.error);
    req.Dispose();
}
```

`timeout` is whole seconds; set it so a dead endpoint fails fast. Start the coroutine with `MelonCoroutines.Start(Post(url, json))`.

If you fork a community mod written in modern C# and want it in a Recipe 1 build, you will have to down-port it. That cost is a real argument for reimplementing a feature from the game's seams rather than forking.

> **Trap: A client mod's hotkeys never fire and OnUpdate throws every frame**
>
> **Cause.** The game sets Unity's Active Input Handling to the Input System package. Every read of legacy `UnityEngine.Input` (`Input.GetKeyDown`, `KeyCode`) throws `InvalidOperationException`. Inside `OnUpdate` it throws silently every frame and the mod does nothing.
>
> **Rule.** Use `UnityEngine.InputSystem` from `Unity.InputSystem.dll`: `Keyboard.current[Key.F1].wasPressedThisFrame`, `Mouse.current.rightButton.isPressed`, `Mouse.current.delta.ReadValue()`, `Mouse.current.scroll.ReadValue().y` (sign only, 120 per notch on Windows). Null-check `.current`. `MelonPreferences` stores the `Key` enum by name. In VR, prefer an in-game surface over a hotkey at all; see VR input, hands and movement (see `client/vr-input-and-hands.md`).
>
> **Check.** The [MelonLoader](https://github.com/LavaGang/MelonLoader) log shows no `InvalidOperationException` from your `OnUpdate`.

### Compile errors that point at the wrong thing

- `CS0118` on a bare `Harmony` under `using HarmonyLib;`: the game's references carry a `Harmony` namespace too. Write `HarmonyLib.Harmony`.
- `CS0104` ambiguous `Module`: it exists in both `System.Reflection` and `Alta.Console`. Fully qualify it.
- `CS0188` or `CS0843` in a struct constructor that assigns auto-properties: under C# 5 the constructor must chain `: this()`.
- One declaration error hides the rest. csc reports declaration errors first and binds no method bodies until those are gone, so a clean second run can still surface a fresh batch.
- Ambiguity errors, or the wrong type bound silently, after adding `using Alta.Something;`: short names in `Alta.*` collide with global-namespace game types. Fully qualify `Alta` types instead of importing their namespaces. Reverse engineering the game (see `setup/reverse-engineering.md`) explains how to find the namespace.

## A minimal mod and a build stamp

The smallest useful mod writes one line with a build stamp, so you always know which build is running. Deploys are often "copy a file and restart", and a stale DLL is otherwise indistinguishable from a broken one.

```csharp
using System;
using System.IO;
using System.Reflection;
using MelonLoader;

[assembly: MelonInfo(typeof(HelloMod.Mod), "HelloMod", "0.1.0", "you")]
[assembly: MelonGame("Alta", "A Township Tale")]

namespace HelloMod
{
    public class Mod : MelonMod
    {
        public override void OnInitializeMelon()
        {
            LoggerInstance.Msg("HelloMod 0.1.0 loaded, build " + BuildStamp());
        }

        static string BuildStamp()
        {
            try
            {
                string loc = Assembly.GetExecutingAssembly().Location;
                if (string.IsNullOrEmpty(loc) || !File.Exists(loc)) return "unknown";
                return File.GetLastWriteTimeUtc(loc).ToString("yyyy-MM-dd HH:mm") + "Z";
            }
            catch (Exception) { return "unknown"; }
        }
    }
}
```

That is C# 5 and builds with either recipe. Your first hour (see `start/first-hour.md`) walks the same mod onto a local server.

> **Check: The build is the one that loaded**
>
> 1. Drop the DLL into `<GAME_DIR>\Mods\` (or the server's `Mods` folder).
> 2. Start the game or server once.
> 3. Open `<GAME_DIR>\MelonLoader\Latest.log` and find your `MelonInfo` name, version and the build stamp line.
> 4. The same log's first lines name the Unity version, runtime type and game build. Write those three facts next to any note you take, because they date it.

## What the house build scripts guard against

Each of our mods has a `build.ps1` in its own folder, with `$ErrorActionPreference = 'Stop'` and the Recipe 1 call. They differ from mod to mod, and each difference worth copying is a guard:

- **A compile profile beats a fork.** A server mod can build a full and a cut-down profile from the same source tree, the cut-down one adding a `/define:` symbol and an exclusion list, so a security fix reaches both builds by construction.
- **An exclusion list that matches on file name only needs every file listed.** A script that globs `*.cs` recursively and drops a file when its `Name` is in the list leaves in any file of an excluded subsystem you forgot to name. Miss one and the DLL you hand to another server operator quietly ships a subsystem (an admin listener, say) they never asked for. Treat that list as a security property and review it with every new file.
- **Both profiles stage under the same file name.** The server's `Mods` folder expects that name; the profile is told apart by staging folder and a boot log line, never by renaming the file.
- **Take the game folder as a parameter** (`-GameDir`) instead of a fixed path, so the script works on anyone's install.
- **Warn about a superseded mod.** When an older mod drives the same levers, the build can warn while that DLL is still in `Mods\`.
- **Keep client-only mods out of server bundles.** A client admin mod has no business in a server package; the build stages it for clients only.
- **A sidecar executable can ship inside the DLL** as a resource. The build compiles the EXE first if it is stale and embeds it with `/res:path,LogicalName`; the mod extracts it to `UserData\<name>\` at boot, and only rewrites it when the embedded bytes differ.
- **Scripted builds that default their output to a pinned release folder** can overwrite a tested zip. Give the script an explicit output folder parameter and use it whenever a release in the default folder must stay as it is, and compare the pinned file's hash before and after.
- **Check the warning level.** A script at `/warn:1` or `/warn:2` hides warnings; the zero-warning bar only means something at `/warn:4`.

For laying out a mod with a server half, a client half and a Quest build, see Project layout (see `setup/project-layout.md`).

## Checking a public DLL carries no game code

Neither recipe copies game code into your DLL by itself: a `/r:` or a `Reference` is a pointer, not an inclusion. Game code reaches a release in other ways:

- the build copied referenced DLLs into the output folder and the zip picked them up (`Private="false"` prevents it in Recipe 2);
- a game DLL, a publicized game assembly or a decompile was committed into the repository (a `Dependencies/` folder of game DLLs or a publicized `Root.Township` must never be republished);
- decompiled game method bodies were pasted into your source, or game assets (an audio bank, a texture) were embedded as resources. An MIT licence on your mod does not cover any of that.

A checklist we recommend before you publish, assembled from those cases (it is not a script we run):

1. List what the DLL defines: `ilspycmd -l c MyMod.dll` (and `-l s`, `-l e` for structs and enums). Every type should be in your own namespaces.
2. Decompile it whole (`ilspycmd MyMod.dll`) and read the embedded resource list and the referenced assemblies. Resources should be only the ones you put there.
3. List the release zip and the repository for `*.dll` files that are not yours. In the repository, a `.gitignore` covering `bin/`, `obj/` and your build folder keeps outputs out.
4. Check your source for anything lifted from a decompile. Describe game behaviour in your own code; never paste the game's method bodies.

Do not use a byte grep for any of this. String literals in a .NET DLL are UTF-16 and invisible to it; see Reverse engineering the game (see `setup/reverse-engineering.md`).

Packaging and releasing a mod (see `setup/packaging-and-release.md`) covers the rest of a release: README, versions, hashes of the tested build.

## Desktop helper programs that load game DLLs

Sometimes you want a small console program that loads the game's assemblies outside the game: an offline test, a data dump. Two traps:

> **Trap: A PowerShell reflection script that loads game DLLs is blocked before it runs**
>
> **Cause.** AMSI flags a reflection-heavy PowerShell script (`LoadFrom` plus reflected `Invoke`) as malicious content before it parses.
>
> **Rule.** Write the same thing as a C# console program built with Framework csc: `/target:exe`, without `/nostdlib`, adding `UnityEngine.CoreModule.dll` when you touch `Root.Township` types. Hook `AppDomain.AssemblyResolve` to try the exe's folder, then `Managed`, then `MelonLoader\net35`.
>
> **Check.** The exe runs and prints.

> **Trap: FileLoadException 0x8013141A when a desktop program loads Newtonsoft.Json**
>
> **Cause.** The game's own `Newtonsoft.Json.dll` in `Managed` is a patched build whose strong name no longer validates on the desktop CLR. The in-game Mono never validates, so the game does not care.
>
> **Rule.** Reference [MelonLoader](https://github.com/LavaGang/MelonLoader)'s copy (`MelonLoader\net35\Newtonsoft.Json.dll`, correctly signed) and copy it, with `MelonLoader.dll`, next to your exe. A `/r:` alone is not enough. Do not turn off strong-name checks with `sn.exe -Vr`, which is a machine-wide security setting. If the code under test calls `JsonConvert` through the game's copy, split fetch and parse from the mapping and drive the mapping directly.
>
> **Check.** The exe loads with [MelonLoader](https://github.com/LavaGang/MelonLoader)'s copy beside it.

Offline check suites (see `testing/offline-suites.md`) builds on these programs to test real mod source without the game.

## Smaller traps around the build

- Bare `python` in some Windows PowerShell setups resolves to a zero-byte stub in `system32`: no output, no work, exit code 0. Use `py -3` or a full interpreter path, and check that the output file exists instead of trusting the exit code.
- Windows PowerShell 5.1 `>` writes UTF-16, and `Out-File -Encoding utf8` writes a BOM that Node's `JSON.parse` rejects. For JSON read by Node, use `[IO.File]::WriteAllText($p, $s, (New-Object Text.UTF8Encoding($false)))`.
- A rebuilt .NET DLL is never byte-identical to the last one even from the same source, because each build gets a fresh module GUID (MVID) unless the build is deterministic. To judge "same source, same build" with Recipe 1, compare sizes, not hashes. Recipe 2 with `Deterministic` on does reproduce byte for byte, apart from a version suffix covered in Packaging and releasing a mod (see `setup/packaging-and-release.md`).
- Never copy a DLL over one a running server has loaded. Copy to `<name>.dll.new`, then rename. Deploying mods to a live server (see `hosting/deploying-mods.md`) has the full procedure. For an offline "is this DLL intact" check, load `MelonLoader\net472\Mono.Cecil.dll` and look for any `MethodDefinition` with `RVA == 0` that should have a body.

More build traps, each with cause and check, are on Build, reverse engineering and file scanning (see `traps/build-and-reverse-engineering.md`). Version pairings of game, loader and libraries are in the runtime and version matrix (see `reference/runtime-and-versions.md`).


---

# Reverse engineering the game

File: `setup/reverse-engineering.md`

Decompiling, searching and reading the game without fooling yourself.

The game has no modding API of its own. Every mod starts by reading the game's code to find the type, member and call path it needs. On PC this is easy to start and easy to get wrong: the code decompiles to readable C#, and the same search that answers most questions in seconds will also, in a few specific situations, return a clean and believable empty result that is false. This page is the working method: what you are reading, how to decompile it, the search loop, and the cases where a search lies.

Questions only a running game can answer (scene objects, live values, what a camera is really called) are on Runtime probes and a game reference index (see `setup/runtime-probes.md`).

## What you are reading

The PC client and the dedicated server run on Mono (MonoBleedingEdge, x64). `<GAME_DIR>\A Township Tale_Data\Managed\` holds about 269 real managed DLLs and there is no `GameAssembly.dll` or `il2cpp_data`, so the game's C# is fully recoverable as source. The Quest build of the same version is IL2CPP on arm64 and needs a different toolchain: see The Quest build (see `quest/the-quest-build.md`).

The facts below were taken from the [MelonLoader](https://github.com/LavaGang/MelonLoader) log and the files on disk at the time of our survey. Re-check them against your own `MelonLoader\Latest.log` before trusting a number.

| Fact | Value |
|---|---|
| Engine | Unity 2020.3.23f1 |
| Loader | [MelonLoader](https://github.com/LavaGang/MelonLoader) 0.7.3, `Runtime Type: net35` |
| Game build surveyed | `main-1.7.2.1.42203` |
| Render pipeline | built-in, deferred, custom deferred shader `Hidden/Light Bouncing Model Deferred` |
| Main assembly | `Root.Township.dll`, 8,543,744 bytes, 9,123 types |
| Full decompile | about 12.9 MB, about 462,000 lines in one file |

### The launcher's patched assembly is the game assembly

The community launcher ships a file called `themoddingtavern.dll` in its patch payload (separate Client and Server patch folders in the 1.8.1 to 1.8.3 kits, one shared `Patch\` folder from 1.8.4). It is byte-identical to the `Root.Township.dll` of a launcher-patched install (on the build we checked, md5 `136d2c80a54402b70f37c380c0049e58`), because the launcher installs it into `Managed\` under the game's own file name. Two consequences:

- "`themoddingtavern.dll` references type X" tells you nothing. It references everything the game does. A whole investigation was once lost reading a websocket console type reference inside it as evidence of a launcher feature.
- Every decompile of the `Root.Township.dll` in a launcher-patched install is already a decompile of the patched assembly.

Hash a suspicious DLL against `Root.Township.dll` before treating it as its own artifact.

The patched assembly is not the stock one, and that matters for console work: verbs such as `wacky destroy-free` and `destroyall` are absent from the stock (unpatched) game assembly and present in the launcher's patch DLL. Two byte scans once disagreed about whether those verbs exist because they scanned different files. Always decompile the file your server actually runs.

### The server library is small enough to read whole

The real launcher mod is [TavernLib](https://github.com/ModdingTavern/TavernLib) (`TavernLib.Tavern : MelonPlugin`), which ships next to the patched assembly. It is small enough to decompile in one go. Do not identify it by size: one release was 30,720 bytes and another about 133 KB, so a size (and a line count derived from it) names a build, not the library. Hash it. Namespaces worth knowing inside it: `Patches` (CommandSecurity, ConsoleEvents, Teeny, PlayerJoinFilter, SelectFix), `ModulePorts` (chunk and player command modules), `Backend.Auth`, `Backend.Api`, `Backend.Server.Configs` and `ModdingApi.TavernModAttribute`. TavernLib (see `server/tavernlib.md`) covers what it does.

## Decompiling with ilspycmd

The primary tool is [ilspycmd](https://github.com/icsharpcode/ILSpy), the command-line front end of [ILSpy](https://github.com/icsharpcode/ILSpy), installed as a .NET global tool. It emits real, readable C#. [dnSpy](https://github.com/dnSpyEx/dnSpy) or the [ILSpy](https://github.com/icsharpcode/ILSpy) GUI are fine for browsing, but the command line gives you files you can search.

```powershell
dotnet tool install -g ilspycmd --version 9.0.0.7889
```

Pin the version. A bare `dotnet tool install -g ilspycmd` (implicit latest) failed on our setup with a `DotnetToolSettings.xml` error. The host SDK was .NET 9. The binary lands in `%USERPROFILE%\.dotnet\tools\ilspycmd.exe`.

The three invocations that matter, run from the `Managed` folder so sibling assemblies resolve:

```bash
~/.dotnet/tools/ilspycmd.exe "Root.Township.dll" > Root.Township.full.cs
~/.dotnet/tools/ilspycmd.exe -t Alta.StatSystem.Stat "Root.Township.dll"
~/.dotnet/tools/ilspycmd.exe -l c "Root.Township.dll"
```

**Whole assembly to one file.** About two minutes; run it in the background. One file of about 462,000 lines answers almost every "does type X exist, what is the signature of Y, who references Z" question with one `grep`. It is worth the two minutes every time.

**One type.** `-t` needs the exact full name. Global-namespace types use the bare name (`Pickup`, `Player`, `PlayerController`, `NetworkSceneManager`). A wrong name produces "type not found", which reads exactly like "the type does not exist".

**List types.** `-l` takes `c` (class), `i` (interface), `s` (struct), `d` (delegate) or `e` (enum). It lists types only, never methods. If you need a method name across an assembly without decompiling it, walk the metadata with [dnfile](https://github.com/malwarefrank/dnfile) instead: `TypeDef` rows and their `MethodList` (already a materialized list in the version we used; take its `len()`). That is proven for a few named types of `Root.Township.dll` and for mod-sized DLLs. For every type of a large game assembly, the port checker measured about eight seconds per resolved property and reads the raw index values instead: see A metadata reader stalls for minutes (see `quest/quest-traps.md`).

> **Trap: PowerShell turns the decompile into UTF-16**
>
> **Cause.** Windows PowerShell 5.1 `>` redirection writes UTF-16. Most downstream tools misread the result.
>
> **Rule.** Capture with `(& $ilspy -t Full.Type.Name $dll) -join "`n" | Out-File out.cs -Encoding ascii`, or run the whole-assembly command from a POSIX shell.
>
> **Check.** The first bytes of the file are not `FF FE`.

> **Trap: dnfile loops forever walking base types**
>
> **Cause.** In dnfile 0.18 a null coded index still returns a row: row index 0 maps to Python index -1, the last row. A base-type walk that reaches `System.Object` never stops.
>
> **Rule.** Test `row_index` before reading `.row`. Flags are objects: read `.mdPublic`, `.fdPublic`, `.tdPublic`, `.mdStatic` as booleans; `int()` on them fails.
>
> **Check.** A walk from a known type ends at `System.Object`.

## Keep the decompile, and do not depend on it

The full decompile is big and slow enough to keep, and a cache kept in a temporary folder is cleaned away without warning. The operating rule has two sides:

1. **Search an existing decompile before you re-decompile.** Re-deriving a fact you already have costs time, and the second answer is often worse than the first.
2. **Assume it is gone.** Never put a cache file on a plan's critical path; be ready to re-run the command.

Keep your own decompile somewhere permanent on your machine, never in a source repository. Game binaries and decompiled game source stay out of repositories for licensing reasons. A derived text index of signatures and names is a different matter, and a better long-term answer: Runtime probes and a game reference index (see `setup/runtime-probes.md`) describes one.

## The grep loop

The loop is boring and it works:

```bash
grep -n "class GrassClump" Root.Township.full.cs
grep -cw "GrassClump" Root.Township.full.cs
grep -n "public .* MoveTo(" Root.Township.full.cs
grep -n "HashedGeneralValue<StewRecipe>.All" Root.Township.full.cs
```

Three refinements turn a search into evidence.

**A reference count is a verdict.** `grep -cw "GrassClump"` over the whole decompile returns exactly one hit: its own class declaration. Nothing constructs it, finds it, culls it or LODs it. It is a buried harvestable pickup (it picks a random mesh in `Start()`, the signature of a spawned item prefab), not the scenery grass a graphics mod wanted to hide. A plain substring grep of the same name returns 4, because it also matches the sibling type `GrassClumpHolder` and two `.Track("...GrassClumpHolder.cs")` source-path literals. That difference was missed once and a wrong binding shipped in a client mod. Use `-w`, and count references before you believe a type does what its name says.

**Search for the enumeration, not just the type.** The game has about 50 `HashedGeneralValue<T>` registries: loot sets, population definitions, growth definitions, crafting recipes, stew recipes, professions, stat definitions and more. They share one injection seam, a lazy `private static Dictionary<uint,T> items` filled by `Resources.LoadAll`. Being injectable is necessary but not enough: an entry you add only reaches players if gameplay code enumerates the registry at match, spawn or tick time. Grep for `HashedGeneralValue<X>.All`. If the only hits are console `[Command("list")]` listers, your injected entry will be an orphan: present and never consulted. `PresetLootSet`, `PopulationDefinition` / `GlobalPopulationDefinition` and `GrowthDefinition` were all ruled out this way, after long investigations that the grep would have short-cut. See Registry injection (see `systems/registry-injection.md`).

**Who calls X, exhaustively.** Grep the whole-assembly decompile, or scan IL. An IL scan that matches method tokens is fast and needs no resolver. A scan that calls `ResolveMethod` must guard against re-entry and skip `0x2B` (MethodSpec) tokens. `Type.GetMethods` misses constructors; scan `GetConstructors` too. And a scan of method declarations tells you nothing about call sites: the per-player instance system `ATT.Domains` was once written off as unwired from such a scan, and it runs the live tutorial.

## Namespace recovery and why you fully qualify

A grep hit at line 316912 of the decompile does not tell you which namespace you are in, and you need that to name the type. Walk back to the nearest preceding `namespace` line (ilspycmd writes top-level namespace declarations at column 0):

```bash
awk 'NR<=316912 && /^namespace /{ns=$0} END{print ns}' Root.Township.full.cs
```

Many core types are in the global namespace (`Player`, `PlayerList`, `PlayerController`, `HealthObject`, `Pickup`, `NetworkSceneManager`). It is tempting to assume they all are. They are not: `MasterHand` lives in `Alta.Character`, and that assumption cost a compile round trip.

Run the namespace check on every type before you reference it, and fully qualify `Alta` types in your source instead of adding `using Alta.Something;`. Short names inside `Alta.*` collide with global-namespace types you already use. A `using` turns a clean compile into an ambiguous-reference error, or worse, binds the wrong type without a word. Fully qualified names are verbose and unambiguous. (A Quest port adds a different twist on namespaces: see IL2CPP rules for this game (see `quest/il2cpp-rules.md`).)

## The limits of static analysis

Each of these returns a clean, empty, believable result.

### The decompile cannot see asset names

The decompile contains code only. It is structurally blind to everything authored in the Unity editor: GameObject names, prefab names, scene hierarchy, material names. Six object names that community mods bind to, all real (`"Overview Camera"`, `"Grass LO Group"`, `"_Grass_"`, `"VR Head (eye)"`, `"Stat Bars"`, `"VR Player Character"`), return zero hits across the whole decompile.

So a decompile grep can never verify a name binding, and a negative result there means nothing. Three instruments do see that layer:

- runtime probes from inside the game (Runtime probes (see `setup/runtime-probes.md`));
- a static dump of the shipped level files: parsing `level0` to `level8` into GameObject trees (path, layer, active flag, local position, components) finds `Overview Camera` and `Stat Bars` in levels 4 to 6; `level3` is the main menu;
- decoding serialized MonoBehaviour fields straight from `resources.assets` and `sharedassets0.assets`.

The last one works for shipped prefab defaults such as `Smelter.debugFuelDuration`, dock settings and `AdditionalStaticContent.needsToInstantiate`. Two layout rules: base-class serialized fields come first (a `Smelter`'s `entity` reference sits before its own fields), and script bools are aligned to 4 bytes. Decoded values matched live behaviour (the 10 second smelter fuel time). The same parsing decoded the player prefab's `NetworkTransform` `isIncludingScale` flags and the cosmetics `PurchasableMap`. Static dumps show what ships, not what the running game instantiates, renames or builds at run time; station layouts and run-time objects need a probe.

### A byte grep of a DLL finds identifiers, not string literals

Type, method and field names sit in the DLL's metadata as UTF-8, so `grep -a` finds them. String literals sit in the `#US` heap as UTF-16LE, so an ASCII scan reads every one as absent.

One sweep reported every expected log string missing from a freshly built DLL for two compounding reasons: `strings` was not installed in that shell (the missing-command error vanished inside the pipeline and `grep` matched nothing), and the default ASCII mode would have missed UTF-16 anyway (`strings -el` is needed).

To see what is inside a DLL, yours or the game's, decompile it: `ilspycmd -t <Type> <dll>` shows the literals. Byte scans are only for quick existence checks of an identifier or a file marker. To map literals to methods without decompiling, use a strings index (the game as text (see `setup/runtime-probes.md`)).

### Existence is not use

A type that exists may not be the type you want. Before you bind to one:

1. Count its whole-word references. One hit means nothing in the game uses it the way you assume.
2. Read who constructs it, who references it and what it hangs on. A type reached only from `Start()` on a spawned prefab is content, not infrastructure.
3. Check the grain. Binding by shader is usually too coarse: the two foliage shaders cover trees, bushes and crops as well as grass.
4. Accept "not separately addressable" as a result and cut the feature. A switch that silently does nothing is worse than no switch.

For calibration, the grass family: `GrassClumpHolder`, `GrassBlade`, `GrassBladeMesh` and `GrassEditorHolder` are authoring-side mesh builders, not runtime renderers; `GrassManager : NetworkEntityBehaviour` drives only wind (a `_WindMap` global shader texture, networked about every 90 seconds); the buried-pickup machinery is `SpawnBuried : IDigable`, `BuriedItemTag : ItemComponent`, `BasicDigable` and `DiggingImpactor`. None of them is a render toggle.

### Declarations are not behaviour

A decompile tells you what code exists and, with care, what calls what. It does not tell you which console modules actually register in a given process, what a verb prints, which side a component runs on, or what a value is at run time. Those need a probe or a live test. When a static reading and a live result disagree, the live result wins and the reading had a gap.

## Search tools that lie

These are the false negatives that have actually cost us time. Each one looked like a well-formed search with a clean, empty answer.

> **Trap: A PowerShell recursive scan says a file is missing that is right there**
>
> **Cause.** `Get-ChildItem -Recurse -Include ...` on a plain directory path, and `Get-ChildItem $p -Recurse | Where-Object { $_.Name -match ... }`, both have returned nothing for mod DLLs that were present, and anything concluded from that empty result is wrong.
>
> **Rule.** Prove absence with POSIX tools that fail loudly: `ls`, `find`, `grep -rl`. Use PowerShell scans only to confirm presence. Treat "no hits" on anything you expected as unverified until a second tool agrees.
>
> **Check.** A plain `ls` of the folder.

> **Trap: grep over a server log shows an old boot block**
>
> **Cause.** One stray binary byte switches GNU grep into binary mode: it prints `binary file matches` and stops emitting lines. What you see is a stale prefix of the log, so a good deploy reads as a failed one. This cost about an hour of redeploying a server that had booted correctly. `docker compose logs | grep` is the usual place it happens.
>
> **Rule.** Always `grep -a` on container and server logs.
>
> **Check.** Compare the line counts of `grep -a` and plain `grep`.

> **Trap: A command result reads as empty when it has an answer**
>
> **Cause.** Console replies carry both `Result` and `ResultString`, and which one holds the payload depends on the command. `dict.get("Result", fallback)` and `Result ?? ResultString` fall back only when the key is missing, so an empty list or string wins and the real answer is dropped.
>
> **Rule.** Fall back on empty, not only on absent. See The result envelope and silent no-ops (see `server/result-envelope.md`).
>
> **Check.** Feed the parser a reply with an empty `Result` and a filled `ResultString`.

Git Bash adds its own set:

- `grep -c $'\r'` counts carriage returns in files that have none; ask `git ls-files --eol <file>` instead.
- GNU `tar` cannot read a `.zip`. Use Windows' own `tar.exe` (bsdtar) from `System32`.
- `git show <ref>:<path>` is mangled by MSYS path conversion when the ref contains `/`. Set `MSYS_NO_PATHCONV=1`. Combined with a `|| true` fallback, a "zero files dropped" check once passed without checking anything.
- `timeout` in Git Bash can resolve to Windows' `timeout.exe`, so `timeout 300 python x.py` silently runs nothing.
- Bare `python` in some Windows PowerShell setups is a zero-byte stub: no output, exit 0. Use `py -3`.

And two that are about reasoning rather than tools: a prefab or scene object missing from your own catalogue is a gap in the catalogue, not proof the object does not exist; and a scan of method declarations is not a scan of call sites.

> **Check: Prove a search really ran**
>
> A negative answer counts only when the same search can produce a positive one.
>
> 1. Plant or pick a known positive and run the identical command on it first: grep a type you know exists, `ls` a file you know is there, search a log line you just caused.
> 2. Check the tool exists in this shell (`command -v strings`, `Get-Command python`) before trusting a pipeline built on it.
> 3. Check the file you searched is the file that runs: hash the DLL the server actually loads.
> 4. For an "absent" result on something you expected, repeat with a second, different tool.
> 5. Write the command next to the verdict, so whoever reads it can re-run it on the next game build.

## Rules for reading game code into a mod

- Describe behaviour and name members in your notes and your source; never paste the game's method bodies into a mod or a public repository.
- Bind to a component type, never to an asset name, and verify the type with the checks above. The fuller argument, with the runtime evidence, is on Runtime probes (see `setup/runtime-probes.md`).
- Write every verdict down as you get it, especially the negative ones, with the command that produced it and the game build it was taken on. A list of things that definitively do not work, and why, is worth more than most code.

The traps on this page, plus more, each with a check, are collected on Build, reverse engineering and file scanning (see `traps/build-and-reverse-engineering.md`). Approaches that looked promising and are not are on Tooling and process dead ends (see `traps/dead-ends/tooling-and-process.md`).


---

# Runtime probes and a game reference index

File: `setup/runtime-probes.md`

Finding out what static reading cannot show, and keeping the answers.

A decompile tells you what code exists. It cannot tell you what a scene contains, what a GameObject is called, what a registry holds at run time, which camera renders the player's eyes, or which console modules actually registered. For those you ask the running game, with a probe. This page covers the two probe channels ([UnityExplorer](https://github.com/sinai-dev/UnityExplorer) scripts and small probe mods), keeping the answers they produce and the rule about them, why you bind by type, and how to turn the game into a searchable text index so mod work can continue on a machine with no game installed.

Static reading comes first: see Reverse engineering the game (see `setup/reverse-engineering.md`).

## Probe channel 1: UnityExplorer startup scripts

[UnityExplorer](https://github.com/sinai-dev/UnityExplorer) 4.9.0 (Mono build, with UniverseLib 1.5.1) installs as a [MelonLoader](https://github.com/LavaGang/MelonLoader) mod in `<GAME_DIR>\Mods\sinai-dev-UnityExplorer\`. Besides its inspector, it compiles and runs C# from its `Scripts\` folder. The file `Scripts\startup.cs` runs automatically once at launch, and that is the probe channel.

### How a probe runs

1. Copy your script to `Mods\sinai-dev-UnityExplorer\Scripts\startup.cs`.
2. Launch the game once. The script arms itself. Never write a probe that needs a click: in VR the game's input module eats the mouse, so the [UnityExplorer](https://github.com/sinai-dev/UnityExplorer) overlay is visible and unclickable.
3. Read the output the script wrote into `<GAME_DIR>\UserData\`.
4. Delete `startup.cs`, or better, have the probe delete it at arm time so it runs exactly once. Otherwise it runs on every launch.

Only `startup.cs` runs by itself. Any other `.cs` in `Scripts\` is inert until something evaluates it. That property is what makes the bootstrap pattern below safe, and it lets you isolate a risky part of a probe in its own file.

> **Trap: CS1039 Unterminated string literal on a perfectly valid line of startup.cs**
>
> **Cause.** [UnityExplorer](https://github.com/sinai-dev/UnityExplorer)'s `ConsoleController` loads `startup.cs` into its console InputField, whose `characterLimit` is 16000, then calls `Evaluate()`, which re-reads the truncated text. The compiler gets a script cut off mid-line and reports an error on whatever line sits near character 16000. Offline compilation has no cap, so this is invisible until the first live run.
>
> **Rule.** Keep `startup.cs` under about 15 KB. For anything bigger, use a bootstrap that hands the real body to the overload `public static void Evaluate(string input, bool supressLog = false)` on the same class, which compiles its argument directly and never touches the text box.
>
> **Check.** The bootstrap's breadcrumb file in `UserData\` shows the body path was read and the body armed.

### The bootstrap and body split

A small `startup.cs` reads the real probe from a sibling file and passes it to `Evaluate(string, bool)` by reflection. It defers that by one frame through `Application.onBeforeRender`, so the body compiles outside the `Evaluate()` call that is running the bootstrap (no re-entrancy). `File.ReadAllText` strips a BOM, so a BOM'd body file is fine. A bootstrap of about 4.5 KB handing off a body of about 106 KB is verified live.

```csharp
string bodyPath = @"<GAME_DIR>\Mods\sinai-dev-UnityExplorer\Scripts\probe-body.cs";
UnityEngine.Events.UnityAction fire = null;
fire = delegate {
    UnityEngine.Application.onBeforeRender -= fire;
    string body = System.IO.File.ReadAllText(bodyPath);
    System.Type cc = null;
    foreach (System.Reflection.Assembly a in System.AppDomain.CurrentDomain.GetAssemblies()) {
        try { cc = a.GetType("UnityExplorer.CSConsole.ConsoleController"); } catch (System.Exception) { }
        if (cc != null) break;
    }
    System.Reflection.MethodInfo mi = cc.GetMethod("Evaluate",
        System.Reflection.BindingFlags.Public | System.Reflection.BindingFlags.Static,
        null, new System.Type[] { typeof(string), typeof(bool) }, null);
    mi.Invoke(null, new object[] { body, false });
};
UnityEngine.Application.onBeforeRender += fire;
```

Two details are not decoration. Read every file you will need before evaluating anything, because a body that self-deletes its scripts at arm time removes sibling files before `Evaluate` returns. And write a breadcrumb file at every step (`UserData\<probe>-bootstrap.txt`), so a failure can be diagnosed after the run without the in-game log, which you cannot read from inside a headset.

### The host contract

The script host is a void method body, compiled by Mono at C# 5 against the game's net35 libraries. Two mistakes each cost a live launch, because neither shows until the script runs:

- `CS0127`: `return <expression>` fails, because the host is `void`. Log instead.
- `CS0029`: `Application.onBeforeRender` takes `UnityEngine.Events.UnityAction`, not `System.Action`, and Mono will not convert.

Also: no `using` directives (fully qualify everything), no string interpolation, no `?.`, no `nameof`.

Compile-check every probe before you launch it. Wrap the body in a class and build it with Framework csc against the game's own DLLs at `/langversion:5`, where a C# 6 construct genuinely fails:

```powershell
& $csc /nologo /noconfig /nostdlib+ /target:library /langversion:5 /warn:2 `
  "/r:$mgd\mscorlib.dll" "/r:$mgd\System.dll" "/r:$mgd\System.Core.dll" `
  "/r:$mgd\UnityEngine.dll" "/r:$mgd\UnityEngine.CoreModule.dll" `
  "/r:$mgd\UnityEngine.PhysicsModule.dll" "/r:$mgd\UnityEngine.XRModule.dll" `
  /out:probe-check.dll probe-check.cs
```

Add the other `UnityEngine.*Module.dll` files the probe touches. The same three build rules apply as for mods (PowerShell, not Git Bash; `/noconfig` or `CS1703`; `/nostdlib+` with the game's `mscorlib`): see Build environment for PC mods (see `setup/pc-environment.md`).

### Assembling large probes

A large probe is easier to keep as fragment files spliced into a driver at marker comments (for example `// <<<BLOCK_*>>>`). Whether a script does the splicing or you do it by hand, refuse to launch the result on any of these:

- a `using` directive in a fragment;
- `$"`, `?.` or `nameof(`;
- `return <expr>`;
- anything other than exactly one `onBeforeRender +=`, subscribing the declared `UnityAction`;
- a bare single-letter local (`var i = ...`) in a fragment: fragments splice ahead of the driver and shadow a later declaration, `CS0136`;
- HTML entities or stray markdown fences, which appear when code passes through a transport that escapes it;
- a bootstrap over the 16000-character cap.

### Driving UnityExplorer by hand

On the flatscreen client (see Flatscreen play and the flycam (see `client/flatscreen-and-flycam.md`)) you can use the inspector directly. In 4.9:

- Object Search can return nothing, even with an empty name. Keep "Searching for" on UnityObject (choosing Class hides the name row and searches C# type names), put `UnityEngine.GameObject` in the class filter and the name in "Name contains". When in doubt, use the C# Console tab: `GameObject.Find("...").SetActive(false)` worked where Object Search did not.
- F7 frees the cursor; the mouse still turns the camera. Backspace in a [UnityExplorer](https://github.com/sinai-dev/UnityExplorer) field can leave the cursor unlocked for the session. Holding Ctrl+Q for 5 seconds is the game's quit-to-menu chord.
- `Camera.main` is null in fly mode too, as everywhere else in this game (see below).

## Probe channel 2: a probe mod

When a probe needs to run on the dedicated server, on every launch of a test, or in both the menu and the game, write it as a small [MelonLoader](https://github.com/LavaGang/MelonLoader) mod instead. Three kinds are worth having:

- A dump probe writes what only a running game knows into `UserData\` as text, on the client and on the server. What to dump is under [the runtime half](#the-runtime-half-a-dump-probe-mod) below.
- A server timing probe records player loop time, the game's own update-module timers, named hooks, and cost per message type and per command. Replace usernames with a placeholder such as `<player>` before the report is written. A killed server never runs `OnApplicationQuit`, so rewrite the report periodically instead of at exit.
- A client timing probe times the main thread with PlayerLoop markers and per-camera timing. On a PC with many mods installed, the first such measurement showed that mods, not the game, were eating the frame. See Graphics levers and performance (see `client/graphics-and-performance.md`) and Server performance (see `hosting/server-performance.md`).

A probe mod is built like any other mod (Build environment for PC mods (see `setup/pc-environment.md`)). The design rules below apply to both channels.

### Probe design rules

Each of these exists because a probe once gave a wrong or empty answer.

- **Probe with a clean `Mods` folder.** A content mod that edits a shipped list in place (smelter tiers, drop tables, fuel times) changes the dump with no mark. On one PC, 17 of about 31 installed mods would have. A local server started from the same install shares the client's `Mods` folder, so do not probe there either.
- **Take the side from the process**, never from `IsServer` or from whether a type is present. On a server, wait until `ServerHandler.bootupSteps` is null before reading world state.
- **A launcher direct-join never loads the main menu.** A pass that reads menu-time state needs a launch that lands in the menu (or must write the menu files from the game pass).
- **Always write the output file, even when nothing was found, with the reason.** One harvester returned early in two places without writing anything, so a missing file could not tell "the type did not resolve" from "there was nothing to harvest".
- **Do not let a dedup cache jam the probe.** A gaze probe skipped "roots already seen"; its first raycast hit the player's own body, every later sample returned early, and 2 of 12 planned samples landed.
- **Isolate risky references.** A part of a probe that compile-links something fragile (one linked `UnityEngine.Windows.Speech`, whose struct event payload cannot be bound by reflection) goes in its own file, so its failure cannot take the rest down.
- **Read only.** Read `sharedMaterials`, never `.materials`: the latter instantiates a copy per renderer and changes what you were measuring.
- **Trigger on the right condition.** A performance sweep triggered on "player stands still" measured exactly the moment when nothing is wrong. Give probes an on-demand trigger.
- **Search a dump for `eyJ` before committing or sharing it.** Dumps can contain JWT-shaped join tokens.

A skeleton that honours the "always write, with the reason" rule (C# 5; the probing itself is yours):

```csharp
using System;
using System.IO;
using MelonLoader;
using MelonLoader.Utils;

public static class ProbeOut
{
    public static void Write(string name, string body, string bail)
    {
        string dir = Path.Combine(MelonEnvironment.UserDataDirectory, "my-probe");
        Directory.CreateDirectory(dir);
        string head = "ran " + DateTime.UtcNow.ToString("u") + "\r\n"
            + (bail == null ? "result: ok\r\n" : "result: bailed: " + bail + "\r\n");
        File.WriteAllText(Path.Combine(dir, name + ".txt"), head + (body ?? ""));
    }
}
```

Use `MelonEnvironment.UserDataDirectory`, never a path built from `Application.dataPath`, or your files land in the game's install folder.

## The probe archive, and the rule about it

> **Rule: Search the existing probe outputs before you write a new probe**
>
> Probe outputs are the only record of what the decompile is structurally blind to. It is easy to start writing a new probe for a question that earlier outputs already answer. Keep outputs somewhere permanent, not only in the game's `UserData`, and search them first.

What a first round of probes recorded on the PC client (verified live):

| Topic | What was recorded |
|---|---|
| Environment | loaded assemblies and mods (131 mod-candidate assemblies, 312 loaded, 49,043 types harvested, no type-load problems) |
| Rendering | material and shader census: 49,345 enabled renderers, 763 distinct shared materials, 121 distinct shaders ranked, with names such as `Township Tale/WindFoliage` and `Township Tale/NO Wind Foliage`; quality, shadows, lights, fog, sun |
| Assets | the 32-layer table (Default, TransparentFX, Ignore Raycast, Water, UI, Terrain, Player, Ground, GroundOverlay, Interact Trigger, Wall, Tight Grip, Hand Triggers, BlockTeleport, HiddenFromPlayerHMD, OnlyOnPlayerHMD, TerrainWallOnly, AI, ParticleOnlyCollisions, DefaultOnly, NotInteractingWithPlayerBody, CharacterPart and others), `Shader.Find` checks, the 1,346-entry prefab registry summary, 93 `QuickAccessMenuAction` instances |
| Performance | a graphics-lever sweep: vsync-locked at 72 Hz, neither CPU- nor GPU-bound in that scene; the app GPU column's units are unidentified, so read it as relative only |
| Input | per-hand raw input over 3,758 samples: `HasSwipe` always false, `SwipeMotion` always (0,0), `Gestures` byte-identical to `SmoothLocomotion` (an alias of the stick), `GrabStrength` pinned at 1, `GrabAxis` the real grab signal |
| Movement | walk about 2.84 m/s, run 3.5 to 4.0, sprint 6.0 to 6.5; a teleport reads as one very fast step |
| Hierarchy trees | full hierarchy dumps of an outdoor chunk and of the player rig, with components, layers, colliders and ordered raycast hits |
| Voice recognition | `PhraseRecognitionSystem.isSupported` true, 31 minutes running, 0 recognitions, no error |
| Player health | `PlayerController.Health` is null; health is on a child, `GetComponentInChildren<PlayerHealth>()` |
| Cameras | `Camera.main` is null: nothing is tagged MainCamera; 24 cameras |
| Prefabs | all 1,346 `NetworkPrefab` names and hashes, with `canBeSpawnedThroughCommand` |
| Cave chunks | 28 chunk transitions with `Alta.Chunks.ICaveLayer`, `CaveLayerChunk`, `LocationChunk` |
| Foliage | terrain detail prototypes, the eye camera's `cullingMask` (`0xFFFDFFFF` observed), renderers near the player by shader and material |
| Skill tree | skill tree asset state per `ProgressionPath` (for example Forging enabled with 7 slots; Chiselling disabled with 3 slots, no icon, no model) |

Two of those are worth reading as method.

**`Camera.main` is null.** Any mod doing `Camera.main.transform.forward` throws or silently does nothing. The camera you want is the `Camera` under the player controller named `VR Head (eye)` with `stereoEnabled == true`. Reject `Stabelized VR Camera` (`stereoEnabled` false) and `FallbackCamera` (depth -100).

**The raycast dump explains a bug that looked like logic.** A selection routine taking `hits[0]` with no layer mask selects, most likely first: your own mouth (a `SphereCollider` at 0.00 m on the drinking-mouth bone), a whole 47 m terrain chunk collider, or a 16 m ambience trigger volume. Nothing in the decompile shows that; one hit dump shows it at once. Use a layer mask from the layer table.

## Bind by type, not by name

> **Rule: Bind to a component type, never to an asset name**
>
> Names live in scenes and prefabs, which the decompile cannot see and the developers can rename in any patch without touching code. A type name is in the assembly, searchable and checkable offline. A community mod's grass switch bound by name (`"Grass LO Group"`, `"_Grass_"`) matched zero objects at run time and silently did nothing.

That rule is right and not enough: a type existing does not make it the type you want. `GrassClump` exists and was the wrong binding (it is a buried harvestable, so hiding it would have hidden resources). Before binding, count references, read who constructs it, check the grain, and accept "not separately addressable" as an answer. The full checklist is on Reverse engineering the game (see `setup/reverse-engineering.md`).

Where you must use a name (some objects have no distinguishing type), find it in a scene dump or a probe output first, look it up again after every game update, and make the mod log loudly when it matches nothing.

## The game as text

A decompile in a temp folder gets cleaned, cannot go in a repository, and is useless on a machine without the game. The answer is a reference index: the game's internals as plain text, kept in your own workspace repository, holding no game binary and no decompiled method body. It contains signatures, names, string literals, call lists, scene trees and runtime evidence. With it, work on a laptop or a cloud machine with no game, no compiler and no server can still answer "does this member exist" and check mod source by name.

### What goes in it

- **Signatures**, one file per assembly (about 29 MB over 229 files for this game): every type and member signature of `Root.Township`, `Alta.*`, `Township.*`, [TavernLib](https://github.com/ModdingTavern/TavernLib), [MelonLoader](https://github.com/LavaGang/MelonLoader) 0.7.3, [HarmonyX](https://github.com/BepInEx/HarmonyX) 2.10.2, the Unity modules, `mscorlib` and `System`. Beside each of the game's own assemblies, a strings file maps every string literal to the method that loads it, which cures the UTF-16 blind spot of byte scans. A manifest names each source file, its version and its sha256.
- **Call lists**: for each method with a body, the methods it calls, the objects it constructs, the delegates it takes and the fields it reads (`rd`) and writes (`wr`), in first-use order, non-System targets only.
- **Scene trees**: the shipped `level0` to `level8` as GameObject trees (path, layer, active, local position, components).
- **Runtime evidence**: the probe archive above, a tablet dump, an effects catalogue, and the output of a dump probe mod.

A line format simple enough to grep works well:

```
T public class MouldDefinition : Alta.HashedGeneralValue<MouldDefinition>  [TypeConverter(typeof(Alta.HashedGeneralValueConverter<MouldDefinition>))]
  M private static System.Threading.Tasks.Task<string> ListAvailableTutorials()  [Command("list", "Lists all available micro tutorials")]
```

A `T <access> <kind> <FullName> : <bases> [Attr(args)]` line opens a type; indented lines under it are members: `F` field, `P` property, `E` event, `M` method, `V` enum value (`V Left = 0`). List private members, because Harmony targets and reflection need them. Property and event accessors, static constructors, backing fields, lambda bodies and `<>c` classes can be left out; keep iterator and async state machines (`<Foo>d__12`), because their `MoveNext` is a real patch target. Nested types get their own `T Outer.Inner` line, generics are written `Foo<T>`.

A call-list entry can look like `M MouldDefinition::CheckInitialize()` followed by `  -> rd ...`, `  -> wr ...` and `  -> call Alta.HashedGeneralValue<MouldDefinition>::get_All()`. Keep the type arguments of generic targets, so "who enumerates this registry" becomes one query. There are no branches in it: "reads X right before calling Y" is a hint, not an `if`.

### How to build it

The dumper can be a small C# program on [Mono.Cecil](https://github.com/jbevain/cecil) (the copy in [MelonLoader](https://github.com/LavaGang/MelonLoader)'s net35 folder runs fine on the desktop CLR), compiled with Framework csc. Give it an output folder, search folders for references, switches for string literals and call lists, and the DLLs to read. Split "game code" (`Root.Township`, `Alta.*`, `Township.*`, `CrossGameplayApi`, `AltaPlatformSdk`, `AltaSocketsNETFramework`, [MelonLoader](https://github.com/LavaGang/MelonLoader), [HarmonyX](https://github.com/BepInEx/HarmonyX), [TavernLib](https://github.com/ModdingTavern/TavernLib): signatures, strings and calls) from "libraries" (signatures only, skipping pure Framework noise and unused Unity modules). Put the assembly version, source size and sha256 in every file's header, so a stale index is visible. A diff of the signature files between two game builds is itself a change log. Keep a build date out of the header, or every rebuild on the same game build shows up as a change.

The scene trees come from a parser of the shipped level files. Those files are Unity 2020.3 SerializedFiles, format 22, with no type trees, so the parser reads the header, type table, object table and script references itself. Two details a parser of your own must get right: bools in script data are padded to 4 bytes, and 2020.3 UnityEvent persistent calls carry an extra `m_TargetAssemblyTypeName` field. Keep the whole-assembly decompile and any compilable stub assemblies out of the index: both would be game code or binaries.

### Querying it

Parse the index once into a cache (kept out of version control) and query that. The queries that earn their keep:

- a type or member by name, or by `Type.Member`, with an exact-match switch;
- every implementer of an interface (for example `IDigable`);
- every member carrying an attribute (for example `Command`);
- the method that loads a string literal (for example `kicked for`);
- the callers of a method, the writers of a field, and the callees of a method, for example who calls `HashedGeneralValue<MouldDefinition>::get_All`.

Plain `grep` over the signature files works just as well for most of these. For an object name, grep the scene trees; for a shader or a layer, grep the runtime evidence.

What the index cannot tell you: behaviour (there are no bodies; whether `Kill()` checks a permission is not in it, the strings file narrows it and a decompile settles it), asset names outside the nine shipped scenes (prefab hierarchies are streamed; the prefab list has names and hashes, and two real hierarchies are in the probe archive), and anything the running game decides, such as which console modules register or what a verb prints.

### The runtime half: a dump probe mod

A dump probe mod fills the runtime evidence. Have it write, as text under `UserData\`:

- the environment: game and Unity version, `MenuSettings.gameScenes[]` as scene index to scene name, the 32 layers and the collision matrix, registered Melons, loaded assemblies;
- every `GlobalSettings` instance, one file per type;
- every `HashedGeneralValue<T>` and `SimpleHashedGeneralValue<T>` registry with value name, hash, description and serialized fields, one file per type (the `PhysicalMaterial` registry holds the metal numbers, `Item` the item to prefab hash map, `MouldDefinition` the ingots each mould allows);
- a render summary, and the console modules and commands actually registered, with their owning assembly;
- every `NetworkPrefab` with hash, name, spawnable-by-command, server-only, child count and components (the 8 blacksmithing tutorial step markers and `SnowfallEffect` have no chunker);
- optionally, full prefab hierarchies, one file per prefab (thousands of files, so behind a switch);
- its own log. On a server, write the same set with a prefix that marks the side.

Read the switches (menu pass, game pass, hierarchies, materials, a start delay) from a small `key=value` file in `UserData\`. The client's `PrepareSpawnSetups` loads every prefab asset, which takes a few seconds and some memory. Registries not loaded at the menu show up in the game pass. Values are read by reflection, so private fields only appear when they carry `[SerializeField]`. A launcher direct-join skips the menu, so the game pass writes the menu files too.

> **Trap: The probe keeps rewriting its output on every launch**
>
> **Cause.** A probe mod runs every time it is installed, and a log it appends to keeps growing.
>
> **Rule.** Move an old output folder aside before a run, and remove the probe DLL from `Mods` after it.
>
> **Check.** `Mods` no longer lists the probe in the next [MelonLoader](https://github.com/LavaGang/MelonLoader) log.

### Refreshing after a game or launcher update

1. Rebuild the signature files with the dumper.
2. Re-dump the scene trees.
3. Build and install the dump probe mod; run one menu pass and one pass joined to a test server.
4. Copy its output into the index's runtime evidence, then remove the probe DLL from `Mods`.
5. Commit the index. The headers now carry the new version and hashes, and the diff tells you what changed.

## Checking mod source against the index

With the index in place, three checks run with no game and no compiler.

**A C# 5 lint.** A regex pass, with comments and strings stripped, that flags every construct Framework csc will reject: `?.`, `?[`, `??=`, `nameof`, `using static`, `is not` and `is null`, type patterns, exception filters, switch expressions, deconstruction, tuples, the `default` literal, throw expressions, file-scoped namespaces, target-typed `new()`, records, `init`, `required`, `with {`, digit separators, binary literals, ranges, index-from-end, `global using`, `readonly struct` and `ref struct`, `ValueTuple`, `Span<`, `IAsyncEnumerable<`, `$"`, raw strings, `out var`, expression-bodied members and local functions. It warns on `in` parameters, `stackalloc`, `async`/`await`, `dynamic` and `IsNullOrWhiteSpace`. It can also carry house rules that come from traps elsewhere in this handbook: legacy `UnityEngine.Input` (error) and `KeyCode.` (warning); `.PositionChunk` on a player (use `player.ChunkManager.Chunk`); a player's identity read from anywhere but the connection (warning: authorise on `connection.UserInfo`); `ShowLoadingForTask(` (warning: swallows errors); `[HarmonyPatch(typeof(Generic<...>)...)]` (error: on Mono the last detour wins with the wrong type argument, call by reflection instead); `BepInEx` (error: this game runs [MelonLoader](https://github.com/LavaGang/MelonLoader)); `Player.Current` (warning: stale on rejoin).

**A reference check.** It resolves every `Type.Member`, `new Type(`, `typeof(Type)`, base type, attribute, `[HarmonyPatch(typeof(X), "m")]`, `AccessTools.Method/Field/Property(typeof(X), "m")`, `TypeByName("N")`, `Type.GetType("N")`, `GetMethod("m")` on a known type, and `Traverse.Create(typeof(X)).Field("f")` against the index, walking base types. It knows a variable's type when the file declares it once, and it should flag a bare name that two imported namespaces both declare (the `CS0104` `Module` case, which a first version of such a check easily misses). It cannot see overloads, generic constraints or accessibility, and it misses members after `new X(...)` and chains through method calls, so a clean run is not a compile. Calibrate it: it should report zero false errors on real mods that compile, and catch every line of a planted file with `Player.Currnt`, `[HarmonyPatch(typeof(Player),"Kil")]`, `$"..."`, `?.`, `out var`, a local function and an `=>` member.

**A DLL reader.** Built on [dnfile](https://github.com/malwarefrank/dnfile), metadata and IL operands only, never executing anything. For a mod DLL you were sent, or one you are about to publish, it prints the sha256, the assembly identity, referenced assemblies with versions (which tells you the game build it was compiled against), the decoded `MelonInfo`, `MelonGame` and `HarmonyPatch` attributes, every type it defines, every external type grouped by assembly, every non-System member it calls, embedded resources, the PDB path (the author's machine path leaks here), and risk flags: legacy input, `System.Net`, `Process`, `Assembly.Load`, file deletes and moves, AssetBundle loads, reflective `Invoke` and `SetValue`, registry access, P/Invoke, `Application.Quit`. Checked against the index, it proves every game member the DLL references exists in your game build.

> **Check: A check that can fail**
>
> Before you trust any of these checks, plant known-bad lines (a misspelled member, a C# 6 construct, a wrong Harmony target name) in a scratch file and confirm each one is reported. Then run it on a mod that compiles and confirm it reports nothing. A check that has never failed has not been shown to work.

Code written away from the game is still uncompiled. Mark it as uncompiled, then build every touched project and run its checks on a machine with the game before anything ships. Offline check suites (see `testing/offline-suites.md`) covers the suites.

Item hashes, prefab names and component ids from these dumps feed Prefab and component data (see `reference/prefab-data.md`).


---

# Project layout for one, two and three targets

File: `setup/project-layout.md`

How to lay out a mod that has a server half, a PC client half and a Quest build.

A mod for this game can have up to three targets: the dedicated server (PC Mono, headless), the PC client (the same Mono build with a headset) and the Quest client (IL2CPP, a different build target of the same game version). This page shows the folder and project shapes that held up across our own mods and fifteen Quest ports, what each target needs from the build, and the checks that keep two halves of one mod from drifting apart. Read the PC build environment (see `setup/pc-environment.md`) first for the compiler and references, and Designing a two-sided mod (see `server/two-sided-mods.md`) for what each half should own.

## Pick the shape before the first file

Decide three things up front, because each one changes the folder:

1. Which processes load the code: server only, client only, or both.
2. Whether both sides can run one DLL, or need separate DLLs with their own versions.
3. Whether a Quest build exists now or later. A Quest build means one shared source with a compile define, and that is much cheaper to set up on day one than to retrofit.

The Quest is never a server. A Quest build is always the player half only, and the server half stays a PC mod. If you are not sure which side a feature runs on, find which side consumes the data (look for `IsServer` guards and for what the server actually syncs to players), then test with an unmodded client. Reading the code that way can contradict a mod's own release notes: a mod whose notes say both sides can turn out, by its code, to need only the server (research only until the one-step test with an unmodded client confirms it).

## Server only

The simplest shape, and the one server owners adopt most easily, because players install nothing.

```
FixtureLib-repo/
  FixtureLib/
    FixtureLib.cs
    build.ps1
  tests/FixtureProbe/
  tools/check_style.py
  docs/API.md
  CHANGELOG.md
  README.md
  LICENSE
  .gitignore
```

That is the published layout of [FixtureLib](https://github.com/Nyx12012/FixtureLib): one source file, a build script beside it, a test probe mod, a style checker, an API document for other mod authors and a changelog. The build compiles with the .NET Framework `csc` against the game's `Managed` folder and writes `FixtureLib\build\FixtureLib.dll`.

Two variations are worth knowing:

- **Bind by name, reference nothing.** [DiscordNotifier](https://github.com/Nyx12012/Discord-Notifier) resolves every game type through a `GameBridge` that binds by name and never throws, and its `build.ps1` fails if the DLL references a game assembly at all. The mod then survives changes to types it does not touch. Use this when you only patch or read a few members. You cannot use it once you declare console modules with game-typed parameters (an `[Module]` class whose `[Command]` methods take `Player`), because those need compile-time references.
- **One source, two profiles.** A large server mod can build a full and a cut-down profile from one tree: the cut-down one adds a `/define:` symbol and leaves a list of source files out of the compile. A security fix then reaches both builds by construction. Both profiles stage under the same DLL name in separate staging folders, because a server's `Mods` folder expects that name; the profile is told apart by folder and by a boot log line, never by file name.

> **Trap: A cut-down build ships a file it was meant to leave out**
>
> **Cause.** The source list is a recursive `*.cs` glob and the exclusion test compares file names only (`$excludes -notcontains $_.Name`). Excluding a folder by name does nothing; every file must be listed by name.
>
> **Rule.** List every excluded file individually, and treat the list as a security property.
>
> **Check.** Read the referenced types of the cut-down DLL, or grep its strings for a type from each excluded file. None may be present.

## Client only

A client mod has the same shape as a server mod. The differences are in the build script: it usually offers to copy the DLL into the game's `Mods` folder. Pick one switch for that (an opt-in `-Deploy`, say) and keep the same name and polarity in every script. A `-GameDir` parameter instead of a hard-coded path is the better pattern for a public repo.

Two habits from client builds carry over everywhere:

- If an older mod drives the same levers, have the build warn when that DLL is still in `Mods`. Two mods on the same graphics settings make every benchmark a coin flip.
- If you ship a helper executable, embed it (`/res:<path>,<LogicalName>`) and extract it to `UserData\<Mod>\` at boot, rewriting only when the embedded bytes differ. Players still install one DLL.

> **Note: One Mods folder on a local install**
>
> A PC client and a local dedicated server started from the same install share one `Mods` folder, so they load each other's mods and write to the same `MelonLoader\Latest.log`. That is convenient for a two-sided mod (one DLL covers both) and confusing when you read logs. Keep a separate server install when you need clean logs.

## Both sides, one DLL

Most of our two-sided mods ship one DLL that goes on the server and in every player's game, and decide at boot which side they are on. [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) does this. [GourdHoops](https://github.com/Nyx12012/-Server-Mod-GourdHoops) also ships one DLL for both sides, but it runs the same code on each and never checks which side it is on.

Keep the side in one static flag, set once in `OnInitializeMelon`:

```csharp
static bool IsServer()
{
    if (CommandLineArguments.Contains(CommandLineArguments.StartServerArgument)) return true;
    if (!ApplicationManager.IsHeadless) return false;
    foreach (string a in Environment.GetCommandLineArgs())
        if (a.IndexOf("join", StringComparison.OrdinalIgnoreCase) >= 0) return false;
    return true;
}
```

The last loop matters: a headless process that was told to join a server is a headless client, not a server. Everything server-only then starts with `if (!Mod.IsServer) return;`, and console commands that only mean something on the server answer with a refusal instead of doing nothing.

Organise the source by feature, not by side. [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) has one folder per feature (`Shared`, `Social`, `Board`, `Backend`, `Guard`, `Names`, `Postbox`, `SettingsBoard`, `ModSettings`, `Discord`) and its build compiles `Main.cs` plus every `.cs` under those folders. Keep the mod's name and version as constants in one class so a rename is one edit.

The build script is also where structural rules live. Two examples:

- [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) must keep loading when [TavernLib](https://github.com/ModdingTavern/TavernLib) changes, so it checks every [TavernLib](https://github.com/ModdingTavern/TavernLib) fact at run time and the build refuses a DLL that references [TavernLib](https://github.com/ModdingTavern/TavernLib) at compile time. It also refuses `Newtonsoft` outside `Board\`.
- A mod that references a library such as [CookingLib](https://github.com/Nyx12012/CookingLib) at compile time but treats it as optional at run time can have its build take the library's path as a parameter, read the assembly version with `AssemblyName.GetAssemblyName` and refuse anything older than the version it needs. The same build can check that an embedded helper executable is present as a manifest resource.

> **Rule: A check that could not run is a failure**
>
> Both checks above read the built assembly's references inside a `try`, throw if reading failed, and throw again if the reference list came back empty. A check that silently skips reads as a pass.

## Both sides, separate DLLs

Split the halves when they update on different schedules or when players and servers install from different places. Our public bot's in-game half went this way: the old `BotCore.dll` became [BotCore.Server](https://github.com/Nyx12012/att-admin-bot) and [BotCore.Client](https://github.com/Nyx12012/att-admin-bot), each with its own version, so one half can update while the other stays.

Separate DLLs need three things a single DLL gets for free:

- **Refuse the old combined assembly.** [BotCore.Server](https://github.com/Nyx12012/att-admin-bot) refuses to boot while an assembly named `BotCore` is still loaded, so a forgotten old DLL cannot run beside the new one.
- **Probe the other side's version.** The bot asks which [BotCore.Server](https://github.com/Nyx12012/att-admin-bot) it is talking to, repeats the probe while the answer is unknown, and tells the user when an older server makes a feature degrade (items arriving one by one under a server older than 1.6, for example).
- **Keep old clients working.** Add, never rename, anything an older half depends on. Old config counts too: [BotCore.Server](https://github.com/Nyx12012/att-admin-bot) still reads an `admin` line from an older `tablet.txt`, as `players`.

The release notes for a split mod must then say which half changed. See Packaging and releasing a mod (see `setup/packaging-and-release.md`).

## Values both halves must agree on

A two-sided mod always has a few values that must be identical on both sides: the custom message number, a wire format, a table of names. Get one wrong and the symptom is usually silence, not an error.

- **Message numbers.** [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) talks on message type 35 and [TavernVoice](https://github.com/Nyx12012/TavernVoice) on 36; a second mod on the same number clashes with it. Claim yours from the message number registry (see `reference/message-numbers.md`) and keep it forever. Both halves should also check at boot that [TavernLib](https://github.com/ModdingTavern/TavernLib)'s 8-bit message patch is present, because without it no custom type above the stock range arrives.
- **Settings both sides read.** The [GourdHoops](https://github.com/Nyx12012/-Server-Mod-GourdHoops) README tells owners that the server and the players should use the same `items` and `docks` values. When a value only changes how something looks locally (its `offset`), say so.
- **Tables written twice.** When the server and the client each keep a hand-written copy of a table (the actions a server accepts, say), an entry added to one side only makes valid actions bounce. The fix is a test, not discipline: a check that parses both source files and fails on any drift.

Best of all is one constant in a shared file compiled into both halves. When the halves live in different codebases (a C# mod and a JavaScript bot, say), have the check parse the other side's real file rather than keeping a hand-copied list, which drifts: a check against its own copy of a bot's permission list can pass while the real bot would refuse every user a key.

> **Trap: The lockstep check passes and the halves still differ**
>
> **Cause.** A guard that cannot fail looks exactly like a guard that passed. A parser that matches nothing finds no differences.
>
> **Rule.** Prove the guard. Have its test plant realistic single-entry drifts, one file at a time, and require each one to be refused, and have any exporter refuse to write output when the sources disagree.
>
> **Check.** Change one entry on one side only and watch the check go red, then put it back.

When you generate a data file from those sources, stamp it with a digest of the source bytes, not the repository head. A head stamp changes on every unrelated commit, so the file never regenerates byte-identical from unchanged source and you lose the cheapest drift check there is.

## PC and Quest from one source

A Quest build compiles the same C# against different references: [LemonLoader](https://github.com/LemonLoader/MelonLoader)'s `net8` folder and the [Il2CppInterop](https://github.com/BepInEx/Il2CppInterop) proxy assemblies, instead of the PC `Managed` folder. Most of the logic is the same, so the shape that worked for every port is one `src\` folder with a `QUEST` define, plus a PC build of the same source (`TWIN`) that a local test server can run. See Setting up for Quest modding (see `quest/setup.md`) for the references and A port, step by step (see `porting/step-by-step.md`) for the method.

The standard port folder:

| Path | What |
|---|---|
| `src\` | shared C#: `#if QUEST` for the headset, the rest for the PC twin |
| `quest\<Name>.csproj` and `QuestNames.cs` | the net8 [LemonLoader](https://github.com/LemonLoader/MelonLoader) project |
| `twin\<Name>.Twin.csproj` (or a `csc` response file) | PC build of the same source |
| `check\` | the Quest member checker for this port |
| `tools\` | ApiDiff, [QuestBundle](https://github.com/TownshipHarbor/MetalHandleMoulds), art bake scripts |
| `test\` | test mods (PC and Quest builds) and fixture mods |
| `build.ps1` | every gate in order, prints short hashes |
| `handoff\` | the tested headset DLLs; `handoff\server\` holds what the test server runs |
| `docs\` | hand-off notes, the headset checklist, a diff against the PC source |
| `dev\` | publishing scripts, for ports that have their own |

Keep the platform differences in as few places as possible. GourdHoops Quest has two files: `GourdHoops.cs`, the same logic as PC 1.0.0, and `Plat.cs`, which holds every line that differs. The attributes are the first difference, because the Quest game has a different `MelonGame` name and a mod gated on the PC name is skipped there as an incompatible game:

```csharp
#if QUEST
using Il2CppAlta.Inventory;
#else
using Alta.Inventory;
#endif

[assembly: MelonInfo(typeof(GourdHoops.Mod), "GourdHoops", GourdHoops.Mod.Version, "Shadow")]
#if QUEST
[assembly: MelonGame("Alta", "Att_Quest")]
#else
[assembly: MelonGame("Alta", "A Township Tale")]
#endif
```

`Plat.cs` then carries the Quest versions of asset lookup (`Resources.FindObjectsOfTypeAll(Il2CppType.Of<T>())` plus `TryCast`), identity by native pointer, array creation through `Il2CppSystem.Array.CreateInstance`, and the settings path in `MelonEnvironment.UserDataDirectory`. A larger port of a two-sided library goes further: most client files stay the same, some change, a few are added (the platform file, game data lookups, stand-ins for server calls), and every server and server-side Harmony file is dropped, because a Quest is never a server.

Keep the `#if` blocks simple. Our publishing script reduces each file to its Quest branch by reading only `#if QUEST`, `#if !QUEST`, `#else` and `#endif`, and refuses any other directive or an unbalanced block. That restriction is what lets a public Quest repository carry only headset code; see Publishing a port (see `porting/publishing-a-port.md`).

### The Quest project file

Lifted from our port projects, every one of which builds this way:

- `Sdk="Microsoft.NET.Sdk"`, `TargetFramework` `net8.0`, `DefineConstants` `QUEST`, `Nullable` disabled, `LangVersion` latest for libraries, `TreatWarningsAsErrors` true, `Optimize` true.
- `EnableDefaultItems` false with an explicit `Compile Include="..\src\**\*.cs"` and `QuestNames.cs`, so the project compiles exactly the shared source and nothing that happens to sit in the folder.
- `Deterministic` true, `DebugType` none, `DebugSymbols` false, `GenerateDocumentationFile` false. `NoWarn` `CS0105` (duplicate usings from the global usings) or `MSB3277;CS1701;CS1702`. `AllowUnsafeBlocks` only when native pointers are used.
- Every reference is `Private="false"`, so no loader or proxy DLL is ever copied into the output.

The reference folders are two overridable properties, so one project builds from a workspace with its own folder layout and from a public clone with a `lemon\` folder beside it:

```xml
<LemonNet8 Condition="'$(LemonNet8)' == ''">..\lemon\net8</LemonNet8>
<LemonProxies Condition="'$(LemonProxies)' == ''">..\lemon\Il2CppAssemblies</LemonProxies>
<Reference Include="$(LemonNet8)\MelonLoader.dll;$(LemonNet8)\0Harmony.dll;$(LemonNet8)\Il2CppInterop.Runtime.dll;$(LemonNet8)\Il2CppInterop.Common.dll" Private="false" />
<Reference Include="$(LemonProxies)\*.dll" Private="false" />
```

`QuestNames.cs` lets the PC source's `using` lines compile unchanged. The proxies put `Alta.Inventory` types in `Il2CppAlta.Inventory`, so the file adds global usings for the proxy namespaces and declares the PC namespaces as empty:

```csharp
global using Il2Cpp;
global using Il2CppAlta;
global using Il2CppAlta.Inventory;
global using Il2CppInterop.Runtime;
global using Il2CppInterop.Runtime.InteropTypes.Arrays;
namespace Alta { }
namespace Alta.Inventory { }
```

### The PC twin

The twin is the same `src\` built for PC [MelonLoader](https://github.com/LavaGang/MelonLoader) with `TWIN` defined: a `net472` (or `net48`) project with a `GamePath` property and references to `MelonLoader\net35\MelonLoader.dll` plus only the `Managed` DLLs it needs (`Root.Township`, `Alta.Values`, `Alta.Global.Runtime`, `Township.Core.Runtime`, `UnityEngine.CoreModule`). Mods held to C# 5 build the twin with the Framework `csc` and a response file (`/nostdlib+ /target:library /optimize+ /warnaserror+`, every `Managed\*.dll` as `/r:`). Nothing Quest runs on a PC, so the twin is how all port logic outside the `#if QUEST` blocks gets tested before a headset sees it; see Testing Quest mods (see `quest/testing-quest-mods.md`).

> **Quest: A clean Quest compile proves little**
>
> The proxy assemblies hold [Il2CppInterop](https://github.com/BepInEx/Il2CppInterop)'s unstripped copies of Unity methods the Quest build dropped, so code that compiles can still call nothing on the headset. Every Quest build in this layout runs the member checker against the real IL2CPP dump from `build.ps1` before anything goes to a headset. The newer quest-dumpcheck checks member signatures against the dump's metadata. Run it on every new Quest build. The rules behind those checks are on IL2CPP rules for this game (see `quest/il2cpp-rules.md`).

## Reference folders

Game binaries never go into a repository. Every layout above reaches the game's DLLs through a path the builder sets:

- PC build scripts set `$game` at the top (or take `-GameDir`) and reference every DLL in `<GAME_DIR>\A Township Tale_Data\Managed` plus `MelonLoader\net35\MelonLoader.dll` (and `0Harmony.dll` when the mod patches). The public READMEs say "set `$game` at the top".
- The community standard for SDK projects is a `Directory.Build.props` with a `<GamePath>` property and `HintPath` references into the game folder. Use it if you build with `dotnet` rather than the Framework `csc`.
- Quest projects reference `..\lemon\net8` and `..\lemon\Il2CppAssemblies`. In a public clone those are folders the builder fills from their own [LemonLoader](https://github.com/LemonLoader/MelonLoader) install. A workspace with many ports can make them directory junctions to one shared copy instead of copying 178 proxy DLLs per port.
- A port that depends on another ported library references `..\lib\<Library>.dll`.

Put all of them in `.gitignore`. The port template ignores `bin/ obj/ build/ lemon/ lib/ *.pack` (the last is baked art from another author's release, which is not ours to redistribute).

> **Trap: A recursive delete empties the shared proxy folder**
>
> **Cause.** `shutil.rmtree` (and most recursive deletes) follow a directory junction into its target, so cleaning a public copy that links `lemon\` deletes the real proxies.
>
> **Rule.** Remove every junction or symlink with `os.rmdir` before any recursive delete, and never descend into one when walking the tree. A junction is a directory with the reparse-point attribute (`os.lstat(p).st_file_attributes & 0x400`).
>
> **Check.** After a clean, the junction target still has its file count.

## Output names

- **The DLL name is the install instruction.** Players and owners drop a file into `Mods`, so keep the name stable across versions and profiles. Do not put the version in the DLL name; put it in the zip name (`MyMod-1.3.2.zip`).
- **A ported library keeps the PC name.** [CustomRecipesAPI Quest](https://github.com/TownshipHarbor/CustomRecipesAPI), [SyncLib Quest](https://github.com/TownshipHarbor/SyncLib) and [CustomSkillsAPI Quest](https://github.com/TownshipHarbor/CustomSkillsAPI) set `AssemblyName` to `CustomRecipesAPI`, `SyncLib` and `CustomSkillsAPI`, so mods that depend on the library resolve it on the headset under the name they were built against. A ported mod takes `<Name>Quest` (`GourdHoopsQuest`, `StingerReaddedQuest`).
- **A library port keeps the PC API.** Other mods' calls must compile unchanged, so library ports run ApiDiff on the public and protected surface of the PC DLL, the Quest DLL and the twin. [CustomRecipesAPI Quest](https://github.com/TownshipHarbor/CustomRecipesAPI) matches 73 of 73 members and [CustomSkillsAPI Quest](https://github.com/TownshipHarbor/CustomSkillsAPI) 24 of 24. The same rule applies on PC: when another author compiles against a member of your library, keep its shape: a property stays a property.
- **Build output goes to `build\`, release staging to `dist\`.** Keep the two apart, so a build never overwrites something you already tested and pinned. See Packaging and releasing a mod (see `setup/packaging-and-release.md`).

## What goes wrong

- **The proxy folders drift.** A lint tool that defaults to an older proxy set checks against the wrong game while builds use a newer one. Pass the folder explicitly to every tool rather than trusting defaults.
- **A PowerShell switch is shadowed.** A build script that used `$probe` as a local variable while also declaring a `-Probe` switch always (or never) built the probe, because PowerShell names ignore case. Never reuse a parameter name as a local.
- **A mod method hides a loader method.** A mod's own `Register` hid `MelonBase.Register` on [LemonLoader](https://github.com/LemonLoader/MelonLoader)'s `MelonBase`. With warnings as errors the build stops; without them the wrong method runs. Rename it.
- **A data path writes the real game folder.** A mod that builds paths from `Application.dataPath` writes into the game install even under a test profile. Use the [MelonLoader](https://github.com/LavaGang/MelonLoader) user-data directory.
- **The build was never the one you ran.** Log a build stamp at boot (assembly version plus the DLL's own last write time from `Assembly.GetExecutingAssembly().Location`), so a stale DLL names itself. More in Deploying mods to a live server (see `hosting/deploying-mods.md`).

Build and compiler traps beyond layout are collected on the build trap list (see `traps/build-and-reverse-engineering.md`).


---

# Packaging and releasing a mod

File: `setup/packaging-and-release.md`

What goes in the zip, the README and the release, and the mistakes that reach users.

This page is the release checklist we arrived at over every public mod, launcher addon, library and Quest port we have published. It covers the public repository, the licence, the README, the zip, version numbers and hashes, update notes, code style and working with other authors. Every rule here exists because its absence reached a user or nearly did. Folder shapes are on Project layout for one, two and three targets (see `setup/project-layout.md`); releasing a Quest port of someone else's mod has its own page, Publishing a port (see `porting/publishing-a-port.md`).

## What a release is made of

A release on this ecosystem is four things that must agree:

1. A public repository with the source, a `README.md`, a `LICENSE`, a `.gitignore` and a build script that compiles against the builder's own game install.
2. A tag (`v1.0.0` or `V1.3.0`; pick one style and keep it).
3. A GitHub release on that tag carrying a zip, and for a library the DLL itself (plus its XML documentation if other authors compile against it).
4. The exact DLL you tested, inside that zip, with its hash written down.

Players mostly install through [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) or by hand into `Mods`. The launcher installs some mods ([MelonLoader](https://github.com/LavaGang/MelonLoader), [TavernLib](https://github.com/ModdingTavern/TavernLib), [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials), and [TavernVoice](https://github.com/Nyx12012/TavernVoice) on the 1.8.6 branch of the public repository, which is not yet in a release) from each repository's `releases/latest`, which makes the "latest" flag part of your release, not a detail.

## Start the public repository clean

Make every public release a fresh-history extraction into a small repository of its own. Never make a working repository public.

- **History carries what the tree no longer shows.** Private commits usually carry a personal email, and a repository whose history once held tokens can never be made public. A fresh repository with one initial commit has neither.
- **Commit with a repo-local identity.** Set `user.name` and `user.email` in the public repository's own config, so the public name is the only name on it.
- **Scan before the first commit.** A publishing script should check every text file outside `.git`, `obj`, `bin`, `build`, `lemon` and `lib` for long dashes, comments, absolute drive paths in `.csproj`, `.ps1` and `.py` files, and a case-insensitive list of private words (your local user folder, workspace names, internal tool names). Have it print one clear verdict and exit 1 on problems. A missing `.gitignore` is also a failure.
- **Build scripts must not name your machine.** Public build scripts take the game path from a `$game` line at the top (the README says to set it) or a `-GameDir` parameter. Quest project files reference `..\lemon\` and `..\lib\`, never a drive letter.

> **Trap: A refresh of the public copy wipes its git history**
>
> **Cause.** A publishing script that clears the output folder completely before copying deletes `.git` with it.
>
> **Rule.** The copy step keeps `.git` (and `.gitignore`), and refuses to clear a non-empty folder whose README does not start with the expected title, so it can never empty the wrong folder.
>
> **Check.** `git status` in the public copy after a refresh shows only the files you changed.

## The licence

Most of our own public mods are MIT from the first public commit, with the `LICENSE` at the repository root. Launcher addons carry no licence file inside the addon folder; the repository root `LICENSE` covers them.

Someone else's code is a different question, and the answer is always in their repository, not in your assumptions:

- **MIT (or similar):** you may build on it. Keep their copyright line and credit them in the README.
- **No licence:** all rights reserved. Study the technique and write your own, or ask the author. Many community mods were first published this way and gained a licence later, so check the repository today.
- **GPL:** viral; anything built from it inherits the licence. A project under a permissive licence can still vendor a GPL folder, so check subfolders too.
- **Vendored game DLLs:** never ship them. Alta's assemblies are proprietary; a repository references the builder's own install instead.

## The README

Keep it short and concrete. The house shape, taken from [GourdHoops](https://github.com/Nyx12012/-Server-Mod-GourdHoops) and [FixtureLib](https://github.com/Nyx12012/FixtureLib):

1. **What it does**, in two or three sentences a player understands.
2. **Install, by side.** The first line says where it goes. "It goes on the server and in each player's game", then one numbered step per side naming the file and the folder. Or "Put `FixtureLib.dll` in `Mods` on the server and restart it. Players need nothing, unless the fixture is an item from another mod they need anyway." Then the requirement: "Needs [MelonLoader](https://github.com/LavaGang/MelonLoader), which TheModdingTavern launcher installs."
3. **What a player without the mod sees.** For a two-sided mod this is the question owners ask first. [GourdHoops](https://github.com/Nyx12012/-Server-Mod-GourdHoops): players without it still see gourds on other people's hoops and can take one off, they just cannot hang one; if the server lacks it, a hung gourd pops back off.
4. **How to remove it, and what stays.** "Delete `GourdHoops.dll`. Gourds already on a hoop stay there." If removal can damage a save (a mod that writes its own hashes into player saves cannot simply be deleted once players own its items), ship an uninstall guide and script with it (an `UNINSTALL.md` and an `uninstall.ps1`, for example).
5. **Settings**: the file it writes on first start, each key in one line, whether a change needs a restart, and which values server and players must keep equal.
6. **Good to know**: the facts people trip on. [GourdHoops](https://github.com/Nyx12012/-Server-Mod-GourdHoops) says its `items` key wants the item hash, not the prefab hash, and gives both numbers for the gourd.
7. **Commands**, as a table, if it has console commands.
8. **For mod authors**, if it is a library: the one line that uses it, and a link to a fuller `docs/API.md`.
9. **Build**: which script, which compiler, where to set the game path, where the DLL lands.
10. **Licence**: one line.

> **Rule: Say which side each file goes on, and get it right**
>
> Owners install each half in a different place: the server's `Mods`, every player's `Mods`, a headset, a bot folder. A README that says "both" for a server-only mod makes every player install something useless; one that says "server" for a two-sided mod makes the feature silently absent. Work out the side from the code (which side consumes the data, where the `IsServer` guards are) and test it with an unmodded client before you write the line. Library READMEs that require both sides should say so plainly, as the [CustomSkillsAPI](https://github.com/CG-Nik/CustomSkillsAPI) README does for custom skill mods.

## The zip

Build the zip with a script, never by hand, and lay it out so that unzipping into the right folder is the install:

- A single-DLL mod ships `Mods/<Name>.dll`, `README.md` and `LICENSE`.
- A mod with optional extra DLLs ships one `<Name>-<version>` folder holding the main DLL, a subfolder with the optional DLLs, the README, any uninstall guide and script, and the licence.
- A launcher addon zip has the addon folder as its top folder, so the user copies that folder into `addons\` next to the launcher exe, ticks it in the Addons window, saves and restarts. See Writing a launcher addon (see `launcher/writing-addons.md`).

The start of a packing script shows what a packer should refuse to do:

```powershell
if (Test-Path $folder) { throw "$folder already exists; a release folder is never overwritten" }
if (Test-Path $zip) { throw "$zip already exists; a release zip is never overwritten" }
if (-not (Test-Path $Dll)) { throw "no DLL at $Dll" }

$text = [System.Text.Encoding]::UTF8.GetString([System.IO.File]::ReadAllBytes($Dll))
if (-not $text.Contains([char]$Version.Length + $Version + [char]6 + 'Shadow')) { throw "the DLL's MelonInfo does not say version $Version" }
```

It takes the DLL and the version as mandatory parameters, refuses to overwrite an existing release, and checks that the version string compiled into the DLL's `MelonInfo` attribute is the version being packed (the attribute blob stores each string with a length prefix, which is what the `[char]` bytes match). It then checks the shipped text files for long dashes (and the uninstall script for comments), refuses to pack if an optional DLL is missing, copies, zips and prints the DLL's size and SHA-256.

> **Trap: The zip unpacks as flat files with backslashes in their names**
>
> **Cause.** Windows PowerShell 5.1 `Compress-Archive` writes backslash entry names. Linux `unzip` extracts `lib\file.js` as one file with a backslash in its name instead of a folder. Our launcher addon zips use forward-slash paths for the same reason.
>
> **Rule.** Build archives with `tar.exe -a` (bsdtar, on Windows 10 and later) or another tool you have checked writes forward slashes.
>
> **Check.** List the archive's entries and confirm there is no backslash in any name; extract it once on Linux if a server will unpack it.

> **Trap: A hand-built package overwrites a server's live state**
>
> **Cause.** A zip put together by hand can include the packager's runtime `data/` folder and leave out required files such as a config module or the lockfile. Unzipped over a live install, it replaces the server's live state (linked players, permissions, audit log) with stale local copies.
>
> **Rule.** Always run the packaging script. Have it rebuild `data/` with only the intended static files, strip `.env` and `*.log` every time, and decide the file list itself.
>
> **Check.** After packing, list the archive: no `.env`, no logs, `data/` holds only what you meant.

## Version numbers

- Keep the version in one constant (`internal const string Version = "1.3.2";`) and use it in `MelonInfo`, the boot log line and anything the mod reports. Keep the `MelonInfo` version a plain `x.y.z`; a Quest port's checker can assert it.
- Bump on every release that changes the DLL, and never re-release different bytes under a version that is already out.
- Write a `CHANGELOG.md` for libraries. Other authors read it to decide whether to update.

> **Trap: The version string says one thing and the DLL is another**
>
> **Cause.** Version strings are text a build writes, not proof. The [TavernLib](https://github.com/ModdingTavern/TavernLib) bundled with one launcher's server package reported `v1.4.0` and lacked a fix that its own project file listed. Only the DLL hash told the releases apart.
>
> **Rule.** Treat the SHA-256 of the DLL as its identity. Publish it in the release notes and log a build stamp at boot (version plus the DLL's own last write time), so a running process names its build.
>
> **Check.** Hash the DLL in the release asset and compare it with the hash you tested.

> **Trap: A preview becomes what everyone installs**
>
> **Cause.** GitHub makes a new release the repository's `latest` unless it is flagged as a prerelease. An installer that fetches whatever `releases/latest` returns then pulls the preview onto every machine, while the copy it bundles as a fallback is still the last stable build. Hashing downloads only to skip unchanged files does not catch this: nothing compares what arrived with what was meant.
>
> **Rule.** Flag every preview, beta and release candidate as a prerelease. Only a build you want on every server gets `latest`.
>
> **Check.** Open `releases/latest` for your repository and confirm it is the version you expect.

## Never rebuild what you tested

The DLL that passed your tests is the DLL you release. Not a rebuild from the same source, not the one in another output folder: the same file, byte for byte.

1. Every build script prints the DLL's size and SHA-256. Write the short hash into the test notes.
2. Test that file. When a release depends on a human test run, do not rebuild between the run and the release, even for a typo fix; a fix means a new build and a new run.
3. Pack that file. The packer takes its path as a parameter.
4. After publishing, download the release asset and compare its hash.

A staging script can enforce this mechanically: it stages a DLL only if its SHA-256 equals the tested one, and refuses otherwise.

> **Trap: The release DLL is not the one in the project's bin folder**
>
> **Cause.** A development copy can have byte-identical source to the release repository while its project's `bin\Release` DLL is an older pre-release build, with a different author string or a different reference. That DLL may have been tested too, but it is not the release.
>
> **Rule.** Name one file as the release DLL (for example the release repository's own `build\<Name>.dll`, built by that repository's `build.ps1`), run the full test on that exact file, and pack that path.
>
> **Check.** The hash in the test log, the hash printed by the packer and the hash of the downloaded asset are the same.

> **Trap: A build overwrites a pinned, tested artifact**
>
> **Cause.** A scripted edit meant to add an output-folder parameter to a build script can match nothing and say nothing. The next build then writes over the pinned, tested zip. Even rebuilt from the same files, its hash changes, so the test record no longer matches it.
>
> **Rule.** Build scripts whose default output is a pinned release folder are always called with an explicit output folder. Every scripted patch asserts it matched exactly once before it writes.
>
> **Check.** Hash the pinned files before and after a build session.

### The commit suffix in the informational version

The .NET SDK appends the git commit to `AssemblyInformationalVersion` whenever a project builds inside a git repository (Source Link's default, `IncludeSourceRevisionInInformationalVersion=true`). The DLL then contains `1.0.0+<commit>`, and two builds of identical source in two repositories never match byte for byte. This bites SDK-built projects (every Quest port is one); PC mods built with the Framework `csc` command line do not get it, because nothing in that build adds one.

It bites in two places. A build made in a private workspace carries the workspace commit, so a stranger building the public copy can never reproduce the tested DLL. And once the public copy is a git repository itself, the SDK stamps that repository's commit into the public build too.

```powershell
dotnet build quest\GourdHoopsQuest.csproj -c Release -o build -p:IncludeSourceRevisionInInformationalVersion=false
```

Either build the release with the property set to `false`, so anyone can reproduce it from the tag, or keep the suffix and say the release was built from a specific commit. To show that a public copy is the same code as a tested build that carries a suffix, build the workspace project twice (with and without the property) and require the with-commit build to equal the tested DLL and the without-commit build to equal the public build. MSBuild reads environment variables as properties, so a publishing script can set `IncludeSourceRevisionInInformationalVersion=false` in the environment of every public build.

## Say which side changed

Every update says, first, which parts changed: one line per part, updated (old version to new, short hash) or no change. Use the parts the mod actually has: Server, Client (PC), Client (Quest), Bot or addon. Put the same lines at the top of the release notes and of any test checklist.

```
Server       no change (1.2.0, <short hash>)
Client (PC)  1.2.0 to 1.3.0 (<short hash>)
Bot          3.0.0 to 3.1.0
```

That is the shape for a bot update where the in-game client half moved and the server half did not. Written as prose in the middle of the notes, the same information is easy to miss, and each half installs in a different place. A two-sided mod that ships one DLL still says so: "one DLL, install it on the server and on every player's game".

## The house style for public code

Our public mods, addons and packs follow one style, and we recommend it to anyone publishing in this ecosystem. It is a choice, not a requirement of the game:

- No code comments and no docstrings. The README and the code say what they need to.
- No em or en dashes (U+2014, U+2013) anywhere: code, UI strings, README, pack text. Do not substitute a spaced double hyphen in prose either.
- A simple README in the shape above.
- No `__pycache__`, no stray build output, no private infrastructure (hosts, tokens, server names).

Enforce it with a test, not by eye. For Python: tokenize and fail on any comment token, walk the AST and fail on any docstring, and scan every shipped file for both dash characters. For C# the build script scans lines:

```powershell
$dashes = @([string][char]0x2014, [string][char]0x2013)
$style = @()
foreach ($f in $src) {
    $n = 0
    foreach ($line in [System.IO.File]::ReadAllLines($f)) {
        $n++
        if ($line.Contains('//') -or $line.Contains('/*')) { $style += "${f}:${n}: comment" }
        foreach ($d in $dashes) { if ($line.Contains($d)) { $style += "${f}:${n}: em or en dash" } }
    }
}
if ($style.Count -gt 0) { throw ("public style check failed:`n" + ($style -join "`n")) }
```

Build the dash characters from code points as above. A dash typed literally into a lint script can be rewritten by an editor or a copy step, and then the check looks for the wrong character. Note that a plain `//` scan also hits URLs in string literals, so allow URLs explicitly. A source tree that keeps comments during development can still publish clean: a publishing script can strip C# comments with a string-aware pass (it understands `"..."`, `@"..."`, `$"..."` with `{}` holes and char literals, and drops a line that held only a comment).

## How much proof before a release

Say in the README or release notes what the release has been through, in plain words: verified live, verified on a local test server, or built, not run. Our own practice:

- Mods that change gameplay are tested on a local test server before release, then checked in VR for what only a headset shows (touch, reach, feel).
- Libraries may ship without a live run, with feedback from the authors who use them as the test. That is a deliberate trade: waiting for a live run should not block every dependant.
- Quest ports are published as source first. A release with the tested DLL waits until that build has run on a headset.
- Destructive features ship with a dry-run, count or announce-only mode first. See Persistence, dry runs and undo (see `server/persistence-and-safety.md`).

## Working with other authors

The community is small: about fifteen to twenty people ship code, and the core libraries are maintained by a team that coordinates in Discord. A few habits keep it working.

**Upstream changes go as pull requests to the active version branch.** [TavernLib](https://github.com/ModdingTavern/TavernLib) and [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) are maintained by the ModdingTavern team, not by us, and pull requests go to the version branch in use at the time (for example `1.8.6` for the launcher), never to `main`; a pull request to `main` is asked to retarget. Rebase onto the fresh version branch before each new contribution. Send one pull request per concern, lead with what is already fixed, and say what was tested and how. For a security hole, contact the maintainers and agree on disclosure before opening a public pull request that describes it.

**Fork to contribute, not to compete.** A long-lived fork of a shared library splits its users. When you need a fix in someone else's mod, tell the author and share your notes or your work: a fix made in the original reaches every user. Rewrite someone's mod only with the author's agreement.

**Ask before you publish a port.** A Quest port, a rewrite or a repackage of another author's mod is published only with that author's permission, even when the licence would allow it:

- Where the original is MIT, the port is MIT with the original copyright kept. Where the original has no licence, the port has none either, and it goes public only with the author's explicit agreement.
- The port's repository uses the original mod's name, links the original, names the author and the original version, says "Quest port by Shadow" in the credits, and carries an unofficial, fan-made disclaimer.
- The README says what the server runs: for a port, that is usually the original author's own PC DLL, unchanged.

The full procedure, including repository creation and the front page of a ports organisation, is on Publishing a port (see `porting/publishing-a-port.md`).

**Keep the API other mods compile against.** When another author builds against your library, a renamed member or a property turned into a method breaks their mod on your next release. Add, never rename. Library ports go further and diff the whole public surface against the PC build; see Project layout (see `setup/project-layout.md`).

## Re-releasing and checking what you published

Once a release is out, check it as a stranger would see it: the repository tree equals your local folder file for file (a `LICENSE` that differs only in line endings is fine and worth noting), the tag points at the commit you meant, and the release asset's digest equals your local zip.

If you must reword or repair a release in place under the same tag, the sequence is `git tag -f`, a force push of that one tag, and `gh release upload --clobber` for the asset. Then check the tag commit and the asset digest again. Only do this for a release nobody can have installed yet; otherwise publish a new patch version.

## Release checklist

1. Public repository is a fresh extraction with a repo-local identity; scan for private words, absolute paths, comments and dashes passes; `.gitignore` present.
2. `LICENSE` at the root from the first public commit; other authors' licences and credits honoured.
3. README states what it does, where each file goes, what unmodded players see, how to remove it, settings, build and licence.
4. Version bumped in the one constant; `MelonInfo` shows plain `x.y.z`; changelog updated for a library.
5. The tested DLL's SHA-256 is recorded; no rebuild since the test; the packer takes that exact path and checks the version inside it.
6. SDK-built DLLs: informational version suffix handled, so a public build can be reproduced or the commit is stated.
7. Zip built by script, forward-slash entries, no `.env`, logs or runtime data.
8. Release notes open with the which-side-changed lines and the proof level.
9. Previews flagged as prereleases; `latest` is the build you want everywhere.
10. After publishing: tag commit, repository tree and asset digest checked against local.

