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

# Anatomy of a server mod

File: `server/server-mod-anatomy.md`

What a server mod is, when its code runs and where Unity-touching patches must go.

A server mod is ordinary [MelonLoader](https://github.com/LavaGang/MelonLoader) code running inside the game's own dedicated server. This page covers what that process looks like, the order in which your code gets control, which callback is safe for which job, the rule about patches that reach Unity, logging, the files a server writes, and a complete minimal mod. Read it before your first server mod and again when a server hangs at boot with nothing in the log.

## What a server mod is

The dedicated server is the game itself started with `/start_server`, usually headless (batch mode). On Linux hosts it commonly runs under Wine in a container. It loads [MelonLoader](https://github.com/LavaGang/MelonLoader) like a client does, then [TavernLib](https://github.com/ModdingTavern/TavernLib) as a plugin from `Plugins\TavernLib.dll`, then your mod as a `MelonMod` DLL from the server's `Mods\` folder.

- The server is authoritative. Anything players must not be able to fake (stats, inventory, permissions, spawning) belongs here.
- Players need nothing installed for a server-only mod. A mod that sends its own network messages needs a client half too; see designing a two-sided mod (see `server/two-sided-mods.md`).
- The runtime is the game's old Mono. [MelonLoader](https://github.com/LavaGang/MelonLoader) prints `Runtime Type: net35`. Server mods on this site are compiled as C# 5 against net35 references with the Framework `csc.exe`; [TavernLib](https://github.com/ModdingTavern/TavernLib) itself is built with modern Roslyn as a net472-style project and loads on the same install, so the C# 5 discipline is probably over-conservative, but newer compiler output has not been proven for other server mods. See the PC build environment (see `setup/pc-environment.md`).
- Every community server runs [TavernLib](https://github.com/ModdingTavern/TavernLib), so you may reference it and use its API directly. See TavernLib (see `server/tavernlib.md`).

Which surface a feature belongs on is covered on pick the right surface (see `start/pick-your-surface.md`). Hard limits on what a server alone can add (no new art, for one) are on what a server can and cannot add (see `systems/custom-content-limits.md`).

### Assembly attributes

```csharp
[assembly: MelonInfo(typeof(MyServerMod.Entry), "MyServerMod", "0.1.0", "you")]
[assembly: MelonGame(null, null)]
[assembly: RuntimeCompatibility(WrapNonExceptionThrows = true)]
```

`MelonGame(null, null)` loads on any game. `RuntimeCompatibility(WrapNonExceptionThrows = true)` is worth carrying because the target runtime is old Mono under Wine. If your mod needs a library mod loaded first, declare it: `[assembly: MelonAdditionalDependencies("SomeLibrary")]`, or `MelonOptionalDependencies` when you can run without it.

### Telling server from client

The same DLL can be dropped on a client by mistake, and a two-sided mod ships code for both. [TavernLib](https://github.com/ModdingTavern/TavernLib) decides with `CommandLineArguments.Contains(CommandLineArguments.StartServerArgument)`, which tests for `/start_server`. Use the same test. A cheaper hint on a client: `TavernServices.GetService<TavernManager>()` is null there (and logs an error line saying so, which is normal).

## The boot sequence

In order, as it affects a server mod:

1. **[TavernLib](https://github.com/ModdingTavern/TavernLib), as a plugin, boots first.** In `OnEarlyInitializeMelon` it reads every config file (`users.json`, `server_settings.json`, `tavern_server.json`, `whitelist_requests.json`), starts roles and backups, and sets up its services. In `OnInitializeMelon` it registers its `player`, `chunks` and `document` console modules. Its class-level Harmony patches are applied when the plugin loads. All of this happens before any MelonMod exists, so a mod can never patch [TavernLib](https://github.com/ModdingTavern/TavernLib)'s first config read; it can only repair afterwards.
2. **[MelonLoader](https://github.com/LavaGang/MelonLoader) loads mods** ("Loading Mods" in the log). Class-level `[HarmonyPatch]` attributes in your mod are applied now, before any scene is loaded.
3. **Your `OnInitializeMelon`** runs.
4. **Your `OnLateInitializeMelon`** runs.
5. **`MelonEvents.OnApplicationLateStart`** fires once the application has started. A large mod can do its whole boot here: game types, networking and the console are all up.
6. **Per frame, `OnUpdate`** on the main thread.
7. **At quit, `OnApplicationQuit`.**

Per-scene callbacks also exist, but a server loads its world scene once; most server mods never need them.

### Which callback is safe for what

| Callback | Use it for | Do not |
|---|---|---|
| `OnInitializeMelon` | Reading your own config, subscribing to `MelonEvents`, registering console commands ([TavernLib](https://github.com/ModdingTavern/TavernLib) registers its own at this point, and it works) | Touch scene objects, players or the world |
| `OnLateInitializeMelon` | Applying Harmony patches on game methods that reach Unity, by hand with `HarmonyInstance.Patch(...)` | Assume the world scene is loaded |
| `OnApplicationLateStart` | A full boot that needs game types, networking and the console ready; meshing commands into another mod's module | Compute command priorities from what is registered now (more registers later) |
| `OnUpdate` | Draining a main-thread work queue, timed scans with a next-run timestamp | Allocate or do real work every frame |
| `OnApplicationQuit` | Shutting modules down in reverse order, `CommandService.CommandCollection.Unload(assembly)` | Rely on `Unload` for correctness after a mesh |

A safe shape for a large mod: `OnInitializeMelon` does exactly one thing, `MelonEvents.OnApplicationLateStart.Subscribe(Boot, 0, false)`, and all of `Boot()` sits in one try/catch so a failure logs instead of taking the server down. It is sometimes said that the console command collection does not exist yet at mod init; [TavernLib](https://github.com/ModdingTavern/TavernLib) registering successfully at `OnInitializeMelon` contradicts that, so treat late start as the conservative choice, not a requirement.

## Unity-touching patches go in late initialisation

> **Trap: The server logs nothing and never loads the scene**
>
> **Cause.** Class-level `[HarmonyPatch]` attributes are applied when the plugin or mod loads, before Unity has registered its internal calls. Patching JIT-compiles the target method, and an engine call it reaches (we saw `Component.get_transform`) then stays a `MissingMethodException` for the whole process. The server hangs silently. Verified on a local test server: about ten minutes of silence from a [TavernLib](https://github.com/ModdingTavern/TavernLib) build that patched game commands this way. That case was a plugin. A mod's attribute patches are also applied during "Loading Mods", before any scene, so we apply the same rule to mods, but a hang from a mod has not been reproduced.
>
> **Rule.** Apply patches on game methods that reach Unity in `OnLateInitializeMelon`, by hand with `HarmonyInstance.Patch(...)`. Do not put `[HarmonyPatch]` on those classes at all, or [MelonLoader](https://github.com/LavaGang/MelonLoader)'s automatic `PatchAll` applies them early anyway.
>
> **Check.** The server reaches its scene and your boot line logs that the patch is bound (`Harmony.GetPatchInfo(target)` is not null).

Patches whose targets are console-only code (`CommandService.HandleMatchedCommand`, `PlayerListConverter.ConvertFrom`, `CommandPart.RequirementsAreMet`) were fine applied at load. When in doubt, patch late: it costs nothing. The overhaul of [TavernLib](https://github.com/ModdingTavern/TavernLib) does it this way:

```csharp
public override void OnLateInitializeMelon()
{
    SetupSelectionFixPatch();
    GameCommandPatches.Apply(HarmonyInstance);
}
```

The general Harmony rules that hold on this game's Mono build are on Harmony patterns that work (see `client/harmony-patterns.md`). Four bite server mods often enough to repeat here:

- **A prefix returning `false` does not stop other prefixes from writing `__result`.** Both ran, and the last writer won (one prefix admitted a valid console token and another refused it a millisecond later). To own a verdict, use a postfix: it runs after every prefix and the original. Override only cases you positively identified, so other mods keep theirs.
- **A patch on a method that rethrows needs a prefix plus a finalizer**, never prefix plus postfix: a postfix does not run on a throw.
- **Never patch a method on a generic class** such as `ServerConfigFile<T>`. Mono shares one native body across reference-type instantiations, and three postfixes for three `T` broke every join. Call such methods by reflection.
- **Harmony binds hook arguments by name.** A parameter named differently from the original gives "IL Compile Error (unknown location)". Copy the original names.

And always ask Harmony whether the patch bound. "No exception" is not "patched".

## Threads

Unity and game APIs are main-thread only. A server mod picks up off-thread work from web servers, websockets, timers and async console commands (a command taking `UserInfoAccess` resumes off the main thread after its `await`). Queue that work and run it on the main thread from `OnUpdate`. A dispatcher that works is a locked `Queue<Action>` with `Post(Action)` callable from any thread and `Drain(64)` called once per frame, each item run outside the lock in its own try/catch; the bound keeps a burst from stalling one frame. There is deliberately no timeout on work awaiting the main thread: if the game loop is frozen, the console is equally dead.

Two more game facts bite almost every server mod that walks the players:

- **`Player.PlayerCharacter` is a hard cast.** A moderator who joins in fly mode (which [TavernLib](https://github.com/ModdingTavern/TavernLib) lets in for `fly`, `moderator` or `owner`) is a `FlyCamPlayer`, and a loop over `Player.AllPlayers` that touches `PlayerCharacter` then dies for every player. Use `player.PlayerController as PlayerCharacter` and skip nulls.
- **`Connection.IpAddress` is null on a server.** The real client address lives in kcp2k (`TransportConnection`, then `internalConnection`, then `GetRemoteEndPoint`; map an IPv4-mapped address back to IPv4).

## Paths

Resolve your folders from your own assembly, never from `Environment.CurrentDirectory`. Under Wine in a container the working directory is not the game directory, and a file written relative to it lands somewhere nobody finds.

```csharp
string modsDir  = Path.GetDirectoryName(Assembly.GetExecutingAssembly().Location);
string gameDir  = Directory.GetParent(modsDir).FullName;
string userData = Path.Combine(gameDir, "UserData");
```

Keep your mod's own files under `UserData\<YourMod>\`.

## Logging

There are three logs, and they hold different things.

- **The [MelonLoader](https://github.com/LavaGang/MelonLoader) log**: `MelonLoader\Latest.log` and `MelonLoader\Logs\<timestamp>.log` in the game folder. Your `LoggerInstance.Msg/Warning/Error` lines go here, prefixed with your mod name. A server's says "Booting [TavernLib](https://github.com/ModdingTavern/TavernLib) in server mode". If a client and a server run from the same install, they clobber the same `Latest.log`.
- **The game's NLog CSV**: `unity-log.csv`. On a launcher-hosted server it is under `%APPDATA%\A Township Tale\Servers\-1\Logs\logs\`. After `Setting up Custom Logging` the game logs only there, so `Player.log` is useless for join forensics. [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.2 and later archive it into `Archives\` at boot and past 10 MB, keeping 20.
- **Standard output**: the game's `Running Command <text>` lines for console commands go to the server's stdout, not to [MelonLoader](https://github.com/LavaGang/MelonLoader)'s log. On a container host that means `docker logs`.

House rules that have paid for themselves:

- **Stamp the build into the boot line.** Log the version and the DLL's own modification time (`File.GetLastWriteTimeUtc(Assembly.GetExecutingAssembly().Location)`) in one line, along with what came up: `MyServerMod 0.1.0 (dll 2026-08-17 09:41Z) up: patch bound, 3 commands`. A stale deploy then names itself. `Latest.log` also lists every loaded mod with its SHA256.
- **Prefix per feature** (`[Config]`, `[Spawn]`) so one log stays searchable per part of the mod.
- **Search the [MelonLoader](https://github.com/LavaGang/MelonLoader) log with `grep -a`.** The log picks up binary bytes and grep otherwise prints only "Binary file matches", which reads exactly like "the line is not there".
- **Never log secrets.** Stock [TavernLib](https://github.com/ModdingTavern/TavernLib) and the game already log credential material (the join JWT, the 1762 payload, refused console tokens). Never pass a secret as a console command argument, because the command text is logged. Scrub before sharing any log.
- **Audit destructive actions** to your own append-only file, dry runs included. See persistence, dry runs and undo (see `server/persistence-and-safety.md`).

## Files a server writes

| Path | Written by | What |
|---|---|---|
| `%APPDATA%\A Township Tale\Servers\-1\Save` | the game | The world save. Back it up before scene or mod experiments; forcing a scene saves into it. |
| `%APPDATA%\A Township Tale\Servers\-1\Logs\logs\unity-log.csv` | the game | Game log (launcher-hosted layout). |
| `%APPDATA%\A Township Tale\Servers\-1\Backups` | [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.3+ `ServerBackup`, headless only | Timed zips `ServerBackup_yyyy-MM-dd_HH-mm-ss.zip`. |
| `%APPDATA%\TheModdingTavern\*.json` | [TavernLib](https://github.com/ModdingTavern/TavernLib) or [the Server launcher](https://github.com/ModdingTavern/TavernLauncher) | `users.json`, `server_settings.json`, `tavern_server.json`, `whitelist_requests.json`. |
| `%APPDATA%\TheModdingTavern\console_token.txt`, `server_secret.key` | [TavernLib](https://github.com/ModdingTavern/TavernLib) (headless) or [the Server launcher](https://github.com/ModdingTavern/TavernLauncher) | The console credential pair. |
| `MelonLoader\Latest.log`, `MelonLoader\Logs\` | [MelonLoader](https://github.com/LavaGang/MelonLoader) | Your log lines. |
| `UserData\<YourMod>\` | your mod | Your config and state. |

On a server started by `TavernLauncher - Server.exe`, the launcher owns the [TavernLib](https://github.com/ModdingTavern/TavernLib) files and [TavernLib](https://github.com/ModdingTavern/TavernLib) only reads them. Do not write them from a mod while the server runs: stock [TavernLib](https://github.com/ModdingTavern/TavernLib) rewrites `users.json` on every 1762 join with no lock, and a mod-side lock cannot cover it. Details are on the join path and server config (see `hosting/join-path-and-config.md`).

Write your own files tmp-then-replace (`File.WriteAllText(tmp)`, then `File.Replace`, falling back to delete and move because `File.Replace` fails on some filesystems under Wine). An in-place write that throws leaves an empty file, and an empty config reads as "defaults" on the next boot. Config merging and shipping changed defaults are on config and migration (see `server/config-and-migration.md`).

## A minimal complete server mod

This mod refuses server settings changes from players who are not `owner` or `moderator` in `users.json`, a server-side check every server should make (see roles and permissions (see `server/roles-and-permissions.md`)), and adds one console command that reports it is active. It needs [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.3 or later for the roles API. It is assembled from patterns that have run on a server (the patch body follows the server settings check in the [TavernLib overhaul](https://github.com/ModdingTavern/TavernLib), rewritten as C# 5), but this exact file has not been compiled. The game namespaces come from the game's type index: `Player` is in the global namespace, `IPlayer` in `Alta.Networking.Scripts.Player`, `Connection` in `Alta.Networking`, and `ServerSettingsSync` in `ATT.Character.QuickAccessMenu`.

```csharp
using System.Reflection;
using System.Threading.Tasks;
using Alta.Console;
using Alta.Networking;
using Alta.Networking.Scripts.Player;
using ATT.Character.QuickAccessMenu;
using HarmonyLib;
using MelonLoader;
using TavernLib.ModdingApi;

[assembly: MelonInfo(typeof(SettingsGuard.Entry), "SettingsGuard", "0.1.0", "you")]
[assembly: MelonGame(null, null)]

namespace SettingsGuard
{
    public class Entry : MelonMod
    {
        public override void OnInitializeMelon()
        {
            CommandService.CommandCollection.Collect(typeof(Entry).Assembly);
        }

        public override void OnLateInitializeMelon()
        {
            MethodInfo target = AccessTools.Method(typeof(ServerSettingsSync), "IsServerSyncPermitted");
            HarmonyInstance.Patch(target, null, new HarmonyMethod(typeof(Entry), "Postfix"));
            bool bound = Harmony.GetPatchInfo(target) != null;
            LoggerInstance.Msg("SettingsGuard 0.1.0 up, patch bound: " + bound);
        }

        static void Postfix(IPlayer player, ref Task<bool> __result)
        {
            Player p = player as Player;
            Connection c = p == null ? null : p.ConnectionToRemotePlayer;
            bool allowed = c != null && (Roles.HasRole(c, "owner") || Roles.HasRole(c, "moderator"));
            if (!allowed) __result = Task.FromResult(false);
        }
    }

    [Module("settingsguard", "Server settings guard")]
    public static class GuardCommands
    {
        [Command("status", "Say whether the guard is active")]
        public static string Status() { return "settingsguard: active"; }
    }
}
```

What each choice is for:

- The check uses `ConnectionToRemotePlayer`, the login connection, never `Player.UserInfo`, which the player's own client can rewrite after join. See players and identity (see `server/players-and-identity.md`).
- The postfix only ever turns a yes into a no, so it owns the verdict without fighting other mods that patch the same method.
- The patch is applied by hand in `OnLateInitializeMelon`, and the boot line says whether it bound.
- The command module name is lower case and unique, and the command returns a string, so a caller gets an answer. Registration and naming are on modules and console commands (see `server/modules-and-commands.md`).

> **Check: Prove it loaded**
>
> 1. Start the server and find `SettingsGuard 0.1.0 up, patch bound: True` in `MelonLoader\Latest.log`.
> 2. On the console, `help settingsguard` lists `status`, and `settingsguard status` answers `settingsguard: active`.
> 3. Send a settings change from a client whose user has no role, then read the setting back: it must be unchanged. The stock settings board is hidden from players without `moderator` or `owner`, so this step needs a test client that sends the change itself; with a moderator, the same change must still go through.

Deploying the DLL to a server that is already running has its own trap (never overwrite a DLL the server has loaded); see deploying mods to a live server (see `hosting/deploying-mods.md`).

## Growing past one file

When a server mod grows into many features, a shape that holds up is one kernel and many modules: one entry point that resolves paths, loads one config file, boots modules in a fixed and commented order, registers every console command itself (registration is per assembly), and logs one boot line naming each module "on", "off" or "FAILED". A module that throws in its init is marked failed and skipped, not allowed to abort the boot. A self-check runs last and turns silent failures (a patch that did not bind, a command module someone else deleted) into loud lines. That design is covered on organising a large server mod (see `server/large-mod-architecture.md`).


---

# The console argument binder

File: `server/console-binder.md`

How the console turns text into typed arguments, and how it fails silently.

Every console command on an ATT server, stock or modded, arrives as one line of text. The game's `Alta.Console` framework splits that line into tokens, picks a command, and converts each token into the C# type the command method declares. That conversion step is the binder. It is positional and typed, it has no keyword arguments, and when it fails it usually tells you "Command not found" for a command that exists. Read this page before you declare a command with optional parameters, and before you write any tool that builds command lines.

Declaring the module and registering it is covered in Modules and console commands (see `server/modules-and-commands.md`). Reading the reply is covered in The result envelope and silent no-ops (see `server/result-envelope.md`). The binding traps also appear, one per heading, in Console and commands traps (see `traps/console.md`).

## Where the line comes from

The binder does not care which transport carried the line, but you need to know the shapes to test it. The details are on Reaching the console (see `integration/console-transports.md`).

- **Stock WebSocket console, port 1760.** This is the console a [TavernLib](https://github.com/ModdingTavern/TavernLib) or [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) server exposes. Send the console token text as the first frame, then requests shaped `{"id":<uint>,"content":"<command>"}`. A non-numeric `id` never gets a reply. Replies are `{"type":"CommandResult","commandId":<id>,"data":{"Result":...,"ResultString":...,"Exception":...}}`. Verified live by [tavern-client](https://github.com/Nyx12012/tavern-client) and [tavernpy](https://github.com/Nyx12012/tavernpy).
- **REST `/console`, port 1761.** `POST /console` with a bearer token and a JSON body `{"content":"player list","id":"<random>"}`. The game's own token gate consults Alta's dead identity service and refuses everyone, so this path works only behind an auth patch. [TavernLib](https://github.com/ModdingTavern/TavernLib) is one: its prefix on `ServerConsoleManager.ValidateConsoleToken` is the console-token check that guards 1760, and in its source `AltaConsoleModule.OnRequestAsync` calls that same validator, so the 1760 token should open REST too. That is read from source; REST with the stock console token has not been tested live. Port 1761 also serves `/cache`, the world and terrain download, so it must stay open.
- **A dedicated loopback console port.** A server mod can host a second `AltaConsoleModule("/console")` on a loopback port of its own and write the live port to a file, so local clients read the file rather than hardcoding the port.

Every console path runs `CommandService.Handle` on the Unity main thread. A WebSocket connection keeps one `CommandContext` per socket, so `select <id>` followed by `select tostring` works inside one WebSocket session. The REST path builds a fresh context per request and loses the selection.

## The tokenizer

The tokenizer is `CommandService.Search`. Its rules, read from the decompile:

- Tokens are split on spaces.
- A token that **starts** with `"` or `'` runs to the matching quote, spaces included. `player kill "Bob Smith"` binds one name.
- `\"` and `\'` escape a quote inside a quoted token.
- A quote in the middle of a word is an ordinary character, so `O'Brien` is one token.
- An opening quote that never closes takes the rest of the line.
- Every typed token is lower-cased before it is matched against module, command and alias names. The match is exact (`Module.GetCommandsInternal`, `Aliases.Contains(lower[index])`).

> **Trap: A command with a capital letter answers \"Command not found\" in every case**
>
> **Cause.** The typed line is lower-cased before matching, and the match against declared names is exact. `[Module("Loud")]` or `[Command("doThing")]` registers without complaint and can never be reached.
>
> **Rule.** Every module, command and alias name is lower case.
>
> **Check.** `help yourmodule` lists the verb, and typing it in any case reaches it.

The quote rules matter for anything that builds a command line from data. A value that starts with a quote regroups the line, which changes which tokens reach which parameters and can change which command runs. See [Values that reach a command line](#values-that-reach-a-command-line) below.

## Positional binding by type

After the tokenizer, the command's parameters are matched left to right against the remaining tokens. Each token is converted with `TypeDescriptor.GetConverter(parameterType).ConvertFromString`. The rules:

- There is **no keyword binding** and **no way to skip an argument**.
- An omitted optional receives `Type.Missing`, and only trailing optionals can be omitted. Leaving out a middle optional does not make it "stay default": every token after it binds one parameter too early.
- A `string` that is the **last** parameter takes the whole rest of the line. So does a trailing array, including `params string[]`. A mod verb that wants free-form arguments can take one `string args = null` and parse it itself.
- A `string` in the middle takes exactly one token, and it accepts any token at all.
- If a conversion fails, the candidate does not parse. If no candidate parses, the reply is `Command not found`.

### Overload selection

Two commands may share a name. `CommandService.Handle` orders the candidates by **parameter viability first** and `Command.Priority` second, and runs the best one. So two verbs with the same name and different signatures both stay callable, and whichever actually parses the line wins. [TavernLib](https://github.com/ModdingTavern/TavernLib) relies on this: it declares `player teleport` twice, once as `(PlayerList players, Player targetPlayer)` and once as `(PlayerList players, SpawnAreaIdentifier target = SpawnAreaIdentifier.RespawnPoint)`.

Only identical signatures need a tie-break, and `Priority` is a public settable `int`. When the signatures differ but a bare name argument is viable for both, priority alone decides, and a default-priority native command beats yours. How to pin a priority safely (a constant, never computed from the rivals you can see at startup) is on Modules and console commands (see `server/modules-and-commands.md`).

## The types the binder accepts

The native converters, from the decompile of the game build this project works against. Rows marked live were exercised on a running server; the rest are source reads.

| Declared type | Binds from | Notes |
|---|---|---|
| `Player` | a username or a numeric id | Resolved against `Player.AllPlayers`, the live connected list. Also tries the name with spaces and underscores stripped. Live. |
| `PlayerList` | comma-separated names or ids, or `*` | `*` is `Player.AllPlayers`. Matches `UserInfo.Identifier.ToString()`, so numeric ids work. **Skips** any term it cannot resolve. Live. |
| `UserInfoAccess` | a username or a numeric id | A possibly-offline account. Async, and resolved through Alta's shut-down web API. See the result envelope page (see `server/result-envelope.md`). |
| `UserList` | comma-separated ids or names | One `UserInfoAccess` per term, none resolved at bind time. |
| `int`, `uint`, `float`, `bool` | one token | A failed conversion kills the candidate. Live. |
| `Vector3` | `100,50,200` with no spaces | The game adds this converter with `TypeDescriptor.AddAttributes` in `CommandService`'s static constructor. `100, 50, 200` is three tokens and will not bind. Live. |
| `string` | one token; as the last parameter, the rest of the line | A middle `string` swallows anything, including a `confirm` word. |
| `params string[]` | the rest of the line, as words | |
| `NetworkPrefab` | a prefab name or hash | Null for a prefab whose `CanBeSpawnedThroughCommand` is false, which reads back as "incorrect parameter types". |
| `Item`, `StatDefinition`, `Festivity`, `GameAction` and other hashed registries | a name or a hash, any case | `HashedGeneralValueConverter<T>`: lower-cases, tries `uint` first, logs "Couldnt find item of type" and returns null on a miss. |
| `Stat` | a stat name, any case | Looked up on `PlayerConverter.Last`, a static set by the most recent `Player` conversion. |
| `Chunk` | `global`, or a word of the chunk's identifier | First chunk whose `ChunkIdentifier` matches `\b<word>\b`, ignoring case. The word goes into the regex unescaped. Null on a miss. |
| any `enum` | a member name, any case | Stock `EnumConverter`. Case-insensitivity was verified offline against the converter. |

`StatList` and `Forest` have converters too; their token shapes are not recorded. A mod adds its own converter with `[TypeConverter]` on its own type, or with `TypeDescriptor.AddAttributes` for an existing type, the way the game adds `Vector3`.

> **Trap: A stat command reads or writes the wrong player's stat**
>
> **Cause.** The `Stat` converter does not know which player it is for. It reads `PlayerConverter.Last`, a static set by the most recent `Player` conversion anywhere. Without a `Player` parameter before it, it reads a player left over from an earlier command, or null.
>
> **Rule.** Any command with a `Stat` parameter declares a `Player` parameter before it.
>
> **Check.** Run the command for player A, then for player B with the same stat, and compare against `player check-stat`.

## How binding fails, with real examples

Three declarations of a two-step inventory verb (a preview, then the same line with `confirm`) show the usual ways binding goes wrong. In each, the reply points somewhere else.

### The loud failure: "Command not found"

```csharp
public static string Take(Player player, string target, int count = 1, string confirm = null)
```

The intended two-step form is `items take Bob 5953 confirm`. The binder took `Bob` as `player`, `5953` as `target`, then tried `confirm` as `int count`. That conversion fails, no candidate parses, and the console answers:

```
EXCEPTION: Command not found
```

The command exists. Only the argument shapes did not line up. On a live server this looks like a failed deploy.

### The silent failure: a confirmation that reads like a typo

```csharp
public static string Give(Player player, string prefabName, string countArg = null,
                          string address = null, string confirm = null)
```

`items give Bob Iron_Ore 5 confirm` binds `5` to `countArg` and `confirm` to `address`. The command runs, finds no dock called `confirm`, and reports "no dock at confirm". The write never happened, and the reply looks like a mistyped address. A string-typed optional swallows anything.

### The read verb that filters by the wrong thing

```csharp
public static string Audit(string player = null, int count = 20)
```

`items audit 50` binds `50` to the string `player` and filters the audit log for a player named "50". It returns an empty result, which reads as "no audit history".

### The other shapes of failure

- **An optional before `params T[]` cannot take zero arguments.** With nothing after the command, it answers "Command not found". Pass a harmless first token.
- **A converter that returns null** (an unknown prefab, item or chunk) does not say why. A `NetworkPrefab` miss reads as "incorrect parameter types"; a hashed-registry miss logs "Couldnt find item of type".
- **A converter that throws** falls through to "Command not found".
- **A wrong id type.** A verb declared with a `uint id` refuses a slot address such as `belt:3` at the binder, so a sensible request gets "Command not found".
- **An exception inside a synchronous command** reaches the console as "Exception has been thrown by the target of an invocation.", because `HandleMatchedCommand` keeps reflection's `TargetInvocationException`. Return error text instead of throwing. The [TavernLib overhaul](https://github.com/ModdingTavern/TavernLib), merged on the 1.8.6 branch of the public repository and not yet in a release, unwraps it.

> **Rule: A caller that cannot supply every optional argument must supply none**
>
> The binder can only leave trailing optionals out. If a caller will ever supply only the last optional, the verb may have exactly one optional, and it must be the last declared parameter and the last token on the rendered line.

## Two fixes, and when to use each

### For a human typing: sort the tail by shape

Declare every optional as `string`, take them all, and classify them yourself:

```csharp
public static string Take(Player player, string target,
                          string countArg = null, string confirm = null)
{
    bool confirmed;
    List<string> tail = SplitTail(out confirmed, countArg, confirm);
    // ...
}

private static List<string> SplitTail(out bool confirmed, params string[] raw)
{
    confirmed = false;
    List<string> rest = new List<string>();
    for (int i = 0; i < raw.Length; i++)
    {
        string t = raw[i] == null ? null : raw[i].Trim();
        if (string.IsNullOrEmpty(t)) continue;
        if (IsConfirmWord(t)) { confirmed = true; continue; }
        rest.Add(t);
    }
    return rest;
}

private static bool IsConfirmWord(string s)
{
    return s != null && s.Trim().Equals("confirm", StringComparison.OrdinalIgnoreCase);
}
```

With every optional typed `string`, the middle one becomes omittable: by the binding rules above, `items give Bob Iron_Ore belt:3` lands both tokens in string slots, and the sort finds the address by its shape whatever slot it took. A different route to the same end is a dedicated `Confirm` parameter type with its own converter, which a `string` parameter cannot swallow (built, not run).

### For a machine caller: supply every optional

A bot or web panel is not a person typing. It knows the count because it has the stack on screen. Declare the "optional" arguments as required in the caller's operation table, and keep `confirm` as the single trailing optional.

A panel can enforce that at boot: its operation registry refuses to start if any console operation declares more than one optional argument, or if the optional is not both the last declared argument and the last template token.

```csharp
string optionalName = null;
for (int i = 0; i < op.Args.Length; i++)
{
    if (op.Args[i].Required) continue;
    if (optionalName != null)
        problems.Add(op.Name + ": more than one optional argument");
    optionalName = op.Args[i].Name;
    if (i != op.Args.Length - 1)
        problems.Add(op.Name + ": optional argument '" + op.Args[i].Name
                     + "' is not the last declared argument");
}
if (optionalName != null && !op.Template.TrimEnd().EndsWith("{" + optionalName + "}"))
    problems.Add(op.Name + ": optional but the template does not end with it");
```

The template check is load-bearing. A renderer that substitutes an omitted optional as the empty string and then trims the finished line repairs the trailing case and nothing else, which is why one optional at the end is the only shape the table may express. More on panels: Web admin panels (see `integration/admin-panels.md`).

## Values that reach a command line

Because a leading quote regroups the line, a value carrying a quote can change which command runs. Put every value you interpolate into a command line through a guard that **refuses** rather than escapes:

```javascript
/["'\r\n]/.test(value)  ->  reject
```

A guard that refuses only `"` and line breaks is not enough: `'` also opens a quoted token, so a value that starts with `'` passes it and regroups the line. Escaping has to be right everywhere; refusal has to be right once. The one declared exception is a free-text message body, which is sanitised instead of refused, and only where the argument spec says so.

The public client libraries take the sanitising route for the two values they interpolate. [tavernpy](https://github.com/Nyx12012/tavernpy) and [tavern-client](https://github.com/Nyx12012/tavern-client) require a player name to match `[A-Za-z0-9 _.\-]{1,32}` and send it quoted; message text drops control characters (below 0x20, and 0x7F), `"` and `\`, is cut to 500 characters, and is refused if nothing is left. [tavernpy](https://github.com/Nyx12012/tavernpy) raises `BadPlayerNameException`; [tavern-client](https://github.com/Nyx12012/tavern-client) rejects with `unsafe player name`.

### Commas and the `*` wildcard

`PlayerListConverter.ConvertFrom` splits on commas, so one argument can target several players (`player kill Alice,Bob`), and it treats `*` as every connected player. A server-wide write is one stray character away. A machine caller should refuse commas and `*` in any player identifier unless it wants a multi-target write. A validator that accepts only a positive integer that fits in `int` makes the server-wide form unrepresentable.

> **Rule: Bind players by numeric id, not by name**
>
> Usernames can contain spaces. Once quotes are refused, a name with a space is unaddressable. A numeric id is one token, cannot carry a quote, and binds to both `Player` and `PlayerList`. Get ids from `player list` on a stock server (it answers `[{id, username}]`).

## Proving a command binds

> **Check: Is it binding, or is it missing?**
>
> 1. Send the same line with **no** optional arguments. If it suddenly works, the optionals are shifting.
> 2. Check each token against the parameter types in order. A token that cannot convert to its slot's type gives "Command not found".
> 3. Run `help <module>`. If the verb is listed, the command exists and the failure is binding. `help` respects requirement gates, so a gated verb is hidden from it; on the WebSocket, `help modules` returns the whole module, command and parameter tree as JSON.
> 4. For a two-step verb, send the preview form, then the `confirm` form, and check that the second reply describes a write, not an address or a filter.


---

# The result envelope and silent no-ops

File: `server/result-envelope.md`

Reading a command result correctly, and the cases where success means nothing happened.

A console reply is not a string. It is a `CommandResult` envelope with three fields, and which field carries the answer depends on what the command method returns. Get the fallback wrong and every prose answer reads as empty. Get the emptiness rule wrong in the other direction and a write that touched nobody reads as success. This page covers reading the envelope, parsing the prose replies that many commands give, the two ways a command resolves a player, and the commands whose names promise more than they do.

How a line becomes typed arguments is on The console argument binder (see `server/console-binder.md`). The transports are on Reaching the console (see `integration/console-transports.md`).

## What a command method turns into

The console turns the method's return value into a `CommandResult` like this (game framework, read from the decompile):

| The method returns | The reply carries |
|---|---|
| `string` | the string in `ResultString`, and `Result` an empty list |
| `void` or null | `CommandResult.VoidResult`, whose text is `Success` |
| any other object | a `DynamicCommandResult`: the object as JSON in `Result`; a lazy `IEnumerable` is flattened |
| `Task<string>` | the awaited string; a null result gives `DynamicCommandResult{Result=null}` and no useful reply |
| a thrown error | `Exception`, an object `{ClassName, Message}` or a string |

For an enumerable, `ResultString` holds a useless .NET type name. An empty `player list` on a stock server is `Result: []` with `ResultString` set to `System.Collections.Generic.List`1[System.Object]`. Verified live.

On the stock WebSocket console (port 1760) the reply is one layer:

```json
{"type":"CommandResult","commandId":7,
 "data":{"Result":[],"ResultString":"...","Exception":null,"Command":"..."}}
```

Correlate on `commandId`. A refused command carries `Exception` as `{"ClassName":"System.Exception","Message":"[CommandService.Handle] Command not found"}`. The frame's `type` can arrive as a name or as an integer index into `["SystemMessage","Subscription","CommandResult"]`; accept both.

### The REST envelope is double-encoded

Through the REST `/console` module the body is BOM-prefixed and double-encoded:

```json
{"data": {"ResultString": "<BOM>{...CommandResult json...}\r\n"}}
```

The inner string is itself a serialised `CommandResult` whose own `data.ResultString` holds the real answer. Peel until the inner string no longer parses as a `CommandResult`. Six levels is more than enough: bound the loop at 6. Normalise once, at the transport boundary: strip the BOM, turn `\r\n` into `\n`, peel. Do not do it again in each parser.

## Result and ResultString

Both fields arrive on every reply, and which one carries the payload depends on the command.

> **Rule: Fall back from Result to ResultString on absent and on empty, never on absent alone**
>
> `dict.get("Result", dict.get("ResultString"))` in Python and `data.Result ?? data.ResultString` in C# or JavaScript fall back only when the key is missing. When `Result` is present and equal to `[]`, they return the empty list and throw away the real answer. The shape is easy to copy from file to file, so when you find it once, search the whole codebase for it. The symptom is that exactly the commands whose output is prose appear to return nothing, or `[]`.

The corrected decision, in Python:

```python
rs = d.get("Result")
if rs is None or rs == [] or rs == "" or rs == {}:
    rs = d.get("ResultString")
if not isinstance(rs, str):
    return json.dumps(rs, indent=2) if rs is not None else "(no output)"
inner = rs.lstrip("﻿").strip()
if inner.startswith("{") and "CommandResult" in inner:
    node = json.loads(inner); continue
return rs.replace("\r\n", "\n").rstrip()
```

In C#, test for empty explicitly: an empty `JArray`, an empty string and an empty object. A reader whose first test falls back only on null or absent can still work when a later branch prefers `ResultString` for text, but it is fragile: if you copy code from such a reader, copy the whole reader or none of it.

A minimal reader that tests emptiness first (written for this page from the rule above, not shipped code):

```csharp
static JToken Payload(JObject obj)
{
    JToken result = obj["Result"];
    return IsEmpty(result) ? obj["ResultString"] : result;
}

static bool IsEmpty(JToken t)
{
    if (t == null || t.Type == JTokenType.Null) return true;
    if (t.Type == JTokenType.Array || t.Type == JTokenType.Object) return !t.HasValues;
    return t.Type == JTokenType.String && t.ToString().Length == 0;
}
```

The rest of the envelope rules:

- **`Exception`, when present and not null, is the real error.** Surface it verbatim. It is where "Command not found" arrives, and "Command not found" almost always means an argument failed to bind, not that the command is missing.
- **Some failures arrive in `ResultString`** as an exception-shaped text such as `System.Exception: ...` with `Result` null. Both public client libraries promote that to an error.
- **A bare .NET type name** (`System.*`) in `ResultString` next to a real `Result` is noise. Blank it.
- **Pass structured results through intact.** Flattening them to `"[object Object]"` broke every consumer written against the old cloud's structured replies.
- **Return text for every outcome from your own verbs.** A `void` command gives the caller nothing to read. If you want a JSON list that a human console also reads well, the [TavernLib overhaul](https://github.com/ModdingTavern/TavernLib) (merged on the 1.8.6 branch of the public repository, not yet in a release) uses `Lines<T>`, a `List<T>` subclass whose `ToString()` is one line per item or `None`.

## An empty or "Success" reply is an answer

Nearly every upstream `player` verb in [TavernLib](https://github.com/ModdingTavern/TavernLib) returns `void` and logs at Trace. On the stock WebSocket console that comes back as the text `Success`; through a REST console path it can arrive as an empty `ResultString`. Either way, a successful run carries no data. Treating empty as failure makes every successful call of those verbs look broken. `setdamagemulti` and `getdamagemulti` are two of them: `getdamagemulti` is a `void` getter, so its value goes to the server log, not to you.

But treating empty as success has its own trap, covered next. The two rules pull in opposite directions, and the resolution is to check the target before the command, not to read meaning into the reply.

## Silent no-ops: unresolvable player ids

> **Trap: A green tick for a heal or set-stat, and nothing changed**
>
> **Cause.** `PlayerListConverter.ConvertFrom` skips any term it cannot resolve. An offline or simply wrong id gives an empty `PlayerList`. Every `set-stat`, `cripple`, `kill` or `teleport` verb then loops over nobody, and a `void` verb answers `Success` (or empty). There is no exception, no message and no log line.
>
> **Rule.** Your own `PlayerList` verbs answer explicitly when nobody matched. For any upstream verb, check that the player is online on the game thread before the console hop.
>
> **Check.** Send the verb to an offline id. The reply must not read as success.

In your own `PlayerList` verbs, end every one in a single helper, and close the silence there:

```csharp
public static string Heal(PlayerList players, float amount = -1f)
{
    List<string> lines = new List<string>();
    foreach (Player player in players) { /* heal, then lines.Add(...) */ }
    return Join(lines);
}

private static string Join(List<string> lines)
{
    return lines.Count == 0
        ? "No connected players matched."
        : string.Join("\n", lines.ToArray());
}
```

Copy that guard into any new `PlayerList` verb. The [TavernLib overhaul](https://github.com/ModdingTavern/TavernLib) goes further and refuses an empty list for every command; it is merged on the 1.8.6 branch of the public repository and not yet in a release.

### The online check for verbs you do not own

`Join()` only helps for your own verbs. For an upstream verb, and for any caller that must tell "not online" apart from "did nothing" as a status rather than as prose, check on the game thread before sending the command, because that is the only place the difference is still visible. A tool in front of the console (a web panel, a bot) does it in two steps: post a check of `Player.AllPlayers` for the target id to the game thread, and only when it answers "online" send the command; otherwise answer "that player is not online" without sending anything.

Make the check impossible to forget. If your tool keeps a table of the operations it offers, assert at boot that every destructive operation that binds a player id also requires the player online, and refuse to start when one does not. Every destructive operation that takes a player id needs an explicit online check. More on this design: Web admin panels (see `integration/admin-panels.md`) and Two-step writes and admin surfaces (see `traps/admin-surfaces.md`).

## Parsing prose replies

Many commands answer with human prose, not JSON, and on those parsing the prose is the API. Your regexes become part of the contract, and any reword on the server is a breaking change with no compiler error.

Stock [TavernLib](https://github.com/ModdingTavern/TavernLib) answers the player listing verbs as structured data:

| Command | Stock [TavernLib](https://github.com/ModdingTavern/TavernLib) |
|---|---|
| `player list` | `Result [{id, username}]` (verified live) |
| `player list-detailed` | a list of `UserInfoDetailed` |
| `player detailed <player>` | `{id, username, Position:[x,y,z], ..., Chunk}` (source read) |

Other server mods can register verbs of the same name that answer in prose, sometimes without ids. A client that talks to more than one kind of server has to parse both shapes or detect which server it is on. When a prose listing carries no ids, ask for a detailed listing that does, rather than resolving names yourself.

When a prose line carries a name followed by tagged fields, anchor on the first tag. For a line such as `  Alice Smith  id=123  @ 1.5,2,3`:

```javascript
const lineRe   = /^\s*(.+?)\s+id=(-?\d+)\b/;
const posMatch = text.match(/@\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/);
```

The non-greedy `(.+?)` before `\s+id=` is deliberate: names can contain spaces, so anchoring on the `id=` token is the only reliable split.

### Load-bearing phrases

When a caller decides whether to send a second, writing command from the wording of the first reply (for example "the player is offline, so queue the edit instead"), that wording is a contract. Mark it in the source next to each return statement, for example with a `LOAD-BEARING WORDING` comment, or someone will improve the sentence and break a write path.

Prose parsing breaks on pluralisation (`1 edit queued` against `2 edits queued`), a locale-dependent number format, a trailing period, `\r\n` against `\n`, and the BOM. Match a distinctive substring, not a whole line, and normalise at the transport boundary once. Where you own both ends, **return JSON as text**: a reader that tries a JSON parse on any payload starting with `{` or `[` gets structure for free. The server never formats prose for a machine; the client renders.

## The two user resolution paths

There are exactly two ways a console command resolves a user, and confusing them wastes weeks. Both are read from the decompile of the game; the consequences were seen live.

**Path 1: `Player` and `PlayerList` parameters.** `PlayerConverter.ConvertFrom` matches against `Player.AllPlayers`, the live connected list, locally: by username, by numeric id, and by a space and underscore stripped form of the name. A connected player's `IPlayer.UserInfo` is a `UserInfoAndRole` wrapping a real `UserInfo`. This path works with Alta's services gone and was never broken. It only ever sees connected players. About 50 commands use it.

**Path 2: `UserInfoAccess` parameters.** This is the type for a possibly-offline account. `UserInfoAccess.IsValid()`, `GetIdentifier()` and `GetUsername()` all funnel through one private method, `SearchForUserAsync()`, which calls `ApiAccess.ApiClient.UserClient.GetUserInfoAsync(name|id)`, Alta's web API, which is gone. On a self-hosted server these commands fail: "Unauthorized" on older stacks, and "Failed sending request" for every user on [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.4 (seen on a local test server).

The commands on path 2:

```
trade atm add      trade atm get      trade atm set
trade post         trade post-string  trade postbox
users statistics   save player-wipe   social listfriends
player inventory save                 player inventory load
player progression offlinelevels      wacky cleanup
```

The economy commands, the ATM and mail verbs, are the ones that really drove the need for a resolver. Player targeting was always fine.

`player username` and `player id` are a separate case: they call `GetUserInfoAsync` directly and bypass `UserInfoAccess`, so a resolver patch does not cover them. [TavernLib](https://github.com/ModdingTavern/TavernLib)'s `users.json` maps every username that ever joined to a user id, which is the natural source for answering both. Check whether those two still fail on your [TavernLib](https://github.com/ModdingTavern/TavernLib) version before patching them yourself, or two patches will collide.

### The resolver seam

The data shapes:

```csharp
public class UserInfo { public int Identifier; public string Username; }
```

`UserInfo` lives in `Alta.Api.DataTransferModels.Models.Responses` with a constructor `UserInfo(int, string)`. `UserInfoAccess` holds the private fields `isByUsername` (bool), `userIdentifier` (int), `username` (string), `hasSearched` (bool) and `userInfo` (`UserInfo`), plus static `nameCache` and `idCache` dictionaries.

One Harmony prefix on `UserInfoAccess.SearchForUserAsync` unblocks every path 2 command at once. Stock [TavernLib](https://github.com/ModdingTavern/TavernLib) does not patch it (checked on 1.4.1; the overhaul left it out). A prefix that does it (verified live):

```csharp
static bool SearchPrefix(object __instance, ref Task __result)
{
    bool   byName = (bool)  _fiIsByUsername.GetValue(__instance);
    string uname  = (string)_fiUsername.GetValue(__instance);
    int    uid    = (int)   _fiUserIdentifier.GetValue(__instance);
    string arg    = byName ? uname : uid.ToString(CultureInfo.InvariantCulture);

    object resolved = ResolveConnectedPlayer(arg) ?? Synthesize(byName, uname, uid);
    _fiUserInfo.SetValue(__instance, resolved);
    _fiHasSearched.SetValue(__instance, true);
    __result = Task.FromResult(true);
    return false;
}
```

`ResolveConnectedPlayer` creates a `PlayerConverter` by reflection, calls its `ConvertFrom(ITypeDescriptorContext, CultureInfo, object)` overload, and reads `IPlayer.UserInfo.UserInfo`. On a [TavernLib](https://github.com/ModdingTavern/TavernLib) server, resolve in this order before synthesising anything: the game's cache, then connected logins, then `TavernServices.GetService<TavernManager>().UserConfig.LastRead.Users` (lower-case keys, `UserId` a `ulong`, read by reflection), then answer "no such player" at once.

> **Trap: An offline lookup gives a usable name and a useless id, or the other way round**
>
> **Cause.** When the argument was a name that is not connected, the synthesised identity is `UserInfo(-1, <name>)`: identifier -1. When it was an id, it is `UserInfo(<id>, "Player_<id>")`: a placeholder name.
>
> **Rule.** Code that keys storage on the username must not be handed the id path, and code keyed on the id must not be handed the name path. Key on the resolved player's own fields, never on the raw caller argument.
>
> **Check.** Run the command once by name and once by id for the same offline player and compare what it reads or writes.

That mismatch can make a feature look completely dead, even for online players: a reader that looks a record up by `user.ProvidedArgument()`, the raw caller argument (often a numeric id), never finds what writers keyed on the username. Before concluding a capture mechanism is broken, prove the reader and the writer agree on the key.

### Path 2 commands resume off the main thread

`UserInfoAccess` commands are `async` and resume on whatever thread the awaited task completed on. Unity object graphs, docks in particular, misbehave silently off the main thread. Post the real work back:

```csharp
public static async Task<string> SetSlot(UserInfoAccess user, string section, int index, string itemHash)
{
    if (!(await user.IsValid())) CommandService.ThrowError("Invalid player", new object[0]);
    int id = await user.GetIdentifier();
    Player player = Player.GetPlayer(id);
    return await OnMainThread(delegate { return EditDock(player, section, index, itemHash); });
}
```

`EditDock` stands for your own dock code. `OnMainThread` posts an action to a queue drained from `OnUpdate` and completes a `TaskCompletionSource`. Nothing throws when you get this wrong. Identity rules beyond the console are on Players, connections and identity (see `server/players-and-identity.md`).

## Commands that cannot do what their name suggests

Each of these was a real bug or a real misread. Sources are noted per item.

- **A generic entity delete can never remove an inventory item.** Every inventory row is docked by definition (`Pickup.IsDocked`), so a delete verb that refuses docked entities, as a world editor's delete sensibly does, refuses every one. The entity id is the right handle; a world delete is the wrong verb. Remove inventory items through `PickupDock.DestroyAmount`, the game's own consume path (the one crafting uses to eat ingredients), so the removal replicates to vanilla clients like a craft does. If your verb takes a `uint` id, a slot address such as `belt:3` is refused by the binder with "Command not found".
- **`wacky destroy-free` and `destroyall` exist only on launcher-patched servers.** They are absent from the stock game assembly and present in the [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) patch DLL that launcher-run servers load as `Root.Township.dll`, which also adds `wacky cleanplayerbody`, `cleanplayerstate`, `ow-loot` and `smelter`. Run on a local test server, `destroy-free` removed only items on the ground: a held item and a bagged one survived. It has no dry run and no count, and it clears shelves and open crates, which have no docks. Do not wire it to a bot button without a count and a warning in front. For "remove loose world items", use a sweeper with a loose-item predicate that calls `entity.Spawner.Destroy(entity)` with `entity.SceneDestroy()` as a fallback (see finding loose items (see `server/spawning.md`)). One live check on your own server settles which assembly you have.
- **The game's own `player inventory` returns raw entity records.** It answers `{LeftHand, RightHand, Belt, Back, All}` of `EntityInfo{Name, Identifier, RootIdentifier, PrefabHash, ChunkingParent}`, with no offline fallback, no lockbox and no stable slot addressing. `All` repeats the left hand and includes container children, so de-duplicate by `Identifier`. `player inventory load` refuses an online player. It also registers after a late-start registration, so it beats a newly registered rival unless you pin a constant priority.
- **`player message` duration depends on whose verb it is.** [TavernLib](https://github.com/ModdingTavern/TavernLib)'s verb is `Message(PlayerList players, string message, float duration = 10f)`: the message is one token, so quote a multi-word message (the public client libraries send `player message "<name>" "<text>"`, verified live). A server mod that registers its own `player message` taking `params string[]` words and no duration appends a trailing number to the on-screen text instead: `player message Bob hello 5` shows "hello 5". Know which verb the server answers with before you send a duration.
- **A message within about 15 seconds of `PlayerJoined` is not shown**, because the player is still loading. 25 to 30 seconds works; wait 30 to be safe.
- **`spawn <player> <prefab>` with an offline target spawns at the world spawn**, not at the player. A count above 1 only pouches stackables.
- **`trade post` is `(UserInfoAccess, NetworkPrefab, params string[])`.** The count is the first int of at least 1 among the params, so keep the order `<code> [texture] <amount> [forged]`. The gold pouch is `61648`.
- **`trade atm add` returns the new balance, and 0 for an invalid user.** Verify every ATM change against the returned number.
- **`player setstat` is not in the stock game assembly.** No `[Module]` in `Root.Township.dll` is a `player` module, and `debug modify` and `debug set` do not set stats. The stat backend exists (`Alta.StatSystem.Stat.Base` plus `ForceServerUpdate()`, reached through `player.PlayerController.Health.StatManager.Stats`), so a mod can add the verb; on a [TavernLib](https://github.com/ModdingTavern/TavernLib) server use its `player set-stat`.
- **`Pickup.DockInto(interactor, dock, quantity, isInstantMovementForced = false)` with `quantity` 0 skips the permission check.** With a quantity above 0 it runs `dock.CheckAllowed(...)` and the server aborts on anything but `Ok`; with 0 it skips that, which is how several game call sites force a dock. Always pass a real quantity. `CheckAllowed` also has an `out PickupDock finalDock` and can redirect the item, so a dry run that shows the requested dock instead of `finalDock` lies. `interactor` may be null on the server path.
- **`PickupDocker.DockInto` tests the destination first**, so a refused move leaves the source docked. There is no moment when the item belongs to neither dock; do not add a rollback branch "for safety", it would be the bug.
- **Absent is not empty in payloads either.** In an inventory JSON, let an absent section key means "never captured" and an empty array means "captured, and they had nothing". Render them the same and an admin reads "we have no data" as "they own nothing", which is how people get wrongly accused. Keep the two apart and age-stamp each section.

> **Trap: Commands answer \"Command not found\", then nothing, for minutes after a restart**
>
> **Cause.** A restarted stock server accepts the console login at once, but [TavernLib](https://github.com/ModdingTavern/TavernLib) commands are missing for about 30 seconds, and then no command runs at all for 46 to 258 seconds while the world scene loads. Queued commands then run in order and answer under their own ids.
>
> **Rule.** Keep late replies and match them by id. Never blindly resend a command that changes something: the server may still run the first one.
>
> **Check.** Restart a test server, send a harmless command, and watch the answer arrive late under the original id. Verified live.

## Checklists

### Calling a console command from code

- Read the console port from configuration. Do not hardcode it.
- Refuse `"`, `'`, `\r` and `\n` in every interpolated value. Refuse commas and `*` in any player identifier unless you want a multi-target write.
- Bind players by numeric id, not by name.
- Supply every optional argument, or none.
- On REST, peel the envelope: BOM, outer `data`, inner `CommandResult`, in a loop bounded at 6.
- Read `Result` and `ResultString`; fall back when `Result` is absent or empty (`[]`, `""`, `{}`).
- Surface `Exception` verbatim. "Command not found" usually means an argument failed to bind.
- Treat an empty or `Success` reply as an answer, and pair it with an online check, or a write that hit nobody reads as success.
- Pass structured results through intact.

### Adding a console command

- Return `string` or `Task<string>` for every outcome, including "nothing matched". A `void` verb gives the caller nothing.
- Count your optionals. More than one, and only the all-or-none call is safe. If a human types it, make the whole optional tail `string` and sort it by shape.
- The `confirm` token is the last parameter and the last thing on the line.
- A destructive verb that touches a player checks the player is online, on the game thread, before anything else.
- A destructive verb ships a dry run, count or announce-only mode first, and its success reply must say that no confirmation is outstanding. A success built by reusing the preview builder and flipping only the success flag still claims one is.
- A `UserInfoAccess` parameter is async: marshal Unity work back to the main thread.
- Registering into an existing module name, or outranking a native command: see Modules and console commands (see `server/modules-and-commands.md`).

### Debugging "the command did nothing"

1. Did it bind? Send the line with no optional arguments. If it suddenly works, it is the binder.
2. Did the player resolve? List players and compare the id you sent, exactly.
3. Is the payload in the other field? Log the raw reply once, before any peeling.
4. Is there an `Exception` you are swallowing?
5. Is a rival command answering? Enumerate `CommandService.CommandCollection.Modules` in-process and look for two commands with your verb's name.
6. Is the command in this build at all? `help`, then enumerate in-process. `help` hides gated commands, so absence from `help` proves nothing alone.
7. Grepping a container's logs for the answer? Use `grep -a`. A stray binary byte puts grep in binary mode and it prints "binary file matches" instead of your lines.


---

# Players, connections and identity

File: `server/players-and-identity.md`

Who a player is on the server, which identity fields can be trusted and how to resolve a user.

A server mod that does anything per player has to answer three questions: which object represents the player, which of its identity fields the player's own client cannot change, and how to turn a name or an id typed by an admin into that player. This page covers all three on a community server running [TavernLib](https://github.com/ModdingTavern/TavernLib), plus the ground rules that apply before you call any game API. If you only need to gate something on staff, read this page first and then Roles and permissions (see `server/roles-and-permissions.md`).

## Ground rules before you touch a player

These hold for every call on this page.

- **Check authority yourself.** Almost everything that changes world state is server only. Some game methods guard themselves (`HealthObject.ReceiveDamage` returns at once when not on the server), some are gated only on the console command that calls them, and a few live helpers carry no guard at all. Test `NetworkSceneManager.IsServer` (or `Alta.Networking.Socket.Current.IsServer`) before you touch anything shared.
- **Stay on the main thread.** Unity and game objects are main thread only. Console commands are handed to the main thread by the game, but code after an `await` can resume on a pool thread, and HTTP or socket handlers are never on it. Post the work back to a queue you drain in `OnUpdate`. Docks in particular misbehave silently off the main thread: nothing throws.
- **Mind the namespaces.** `Player`, `PlayerController` and `PlayerCommunicationManager` are in the global namespace, not under `Alta.*`. `PlayerCharacter` is the exception: it is `Alta.Character.PlayerCharacter`. `IPlayer` lives in `Alta.Networking.Scripts.Player`. `Player.Current` and `Connection.Player` are typed `IPlayer`, not `Player`: cast to `Player` when you need members such as `StateManager`.
- **Register late.** Game types, the console command collection and networking do not exist at mod init. Do your setup from `MelonEvents.OnApplicationLateStart` or later (see Anatomy of a server mod (see `server/server-mod-anatomy.md`)).

## The player object and the connection

A joined player is two objects, and they carry different identities.

**The `Player`** is a network entity in the scene. It holds the avatar, its controller and the game state for that person:

| Member | What it is |
|---|---|
| `Player.AllPlayers` | Every player currently in the scene. |
| `Player.OnPlayerAdded`, `Player.OnPlayerRemoved` | Static `Action<Player>` events. |
| `player.Identifier` | `uint`, the entity id (`NetworkEntity.Identifier`). Set in `base.Initialize`, before `OnPlayerAdded` fires. Server assigned, valid for this session only. |
| `player.UserInfo` | The avatar's synced copy of the user (`Identifier` is an `int`, plus `Username` and `MemberStatus`). |
| `player.PlayerController` | The body: `Health`, `PlayerFeetPosition`, `ForceTeleportTo(Vector3)`, `MessageDisplay`, `LeftController` and `RightController`. |
| `player.PlayerCharacter` | The character. A hard cast, see the traps below. |
| `player.ChunkManager.Chunk` | The player's current chunk (see The chunk grid (see `server/chunks.md`)). |
| `player.ConnectionToRemotePlayer` | The server's connection to that player's client. |
| `player.Kick(string)` | Disconnects the player with a reason. |
| `Player.Get(userId)`, `Player.GetPlayer(id or name)` | Static lookups over the online players. |

**The `Connection`** is the network session. Its `UserInfo` is set once, from the join result, when the server accepts the join. That login copy is what the server decided at join time. The avatar's `Player.UserInfo` is a separate copy that the game keeps in sync with the client afterwards, and that difference is the whole security story on this page.

From a connection you reach the player with `connection.Player`, and from a player you reach the connection with `player.ConnectionToRemotePlayer`. A server-side `Connection.IpAddress` is always null, because the game creates server connections with `CreateConnection(transport, null)`. The real address lives in the kcp2k transport: `TransportConnection`, then its `internalConnection`, then `GetRemoteEndPoint`, mapping an IPv4-mapped address back to IPv4.

## Which identity fields you can trust

| Field | Set by | Trust it for |
|---|---|---|
| `connection.UserInfo.Username` | The join, checked against `users.json` and the account token | Authorization. This is the one field a client cannot change on stock [TavernLib](https://github.com/ModdingTavern/TavernLib). |
| `connection.UserInfo.Identifier` | The join, not checked against the token on stock [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.x | Nothing on stock 1.5.x. Map the username to `users.json` yourself. |
| `player.UserInfo` (id, name, member status) | The player's own client, any time after join | Display only. |
| `UserInfo.MemberStatus` (nameboard shield) | The join token, not verified on stock | Nothing. Never key powers on it. |
| `PlayerMode` | The client | Nothing. |
| `player.Identifier` (entity id) | The server | Tying an avatar to a session. Never persist it. |
| `users.json` `user_id` | The server's account store | The key game saves and money use on this server. An index, not a credential. |

### Run a join guard on stock TavernLib

Stock [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.x does not check that a join's id belongs to its token; only the username is bound to the token. A modified client could therefore play under another account. Run a join guard set to refuse, for example the join guard of [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) with `joinguard_mode=refuse`. The [TavernLib overhaul](https://github.com/ModdingTavern/TavernLib) binds the id to the token; it is merged on the 1.8.6 branch of the public repository and is not yet in a release.

> **Trap: A player's id does not match their account**
>
> **Cause.** On stock [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.x the server does not check that `connection.UserInfo.Identifier` belongs to the join's token; only the username is checked.
>
> **Rule.** Run a join guard set to refuse. In your own code, trust only `connection.UserInfo.Username`: look its entry up in `users.json` (keys are lower-cased) and use that entry's `user_id` as the account id.
>
> **Check.** Compare `connection.UserInfo.Identifier` with the `users.json` `user_id` for the same name on every join and log a mismatch.

### `Player.UserInfo` is not proof of identity

The avatar's copy of the user is filled from what the player's own client sends and is not checked against the login. Treat it as display data: a role, a ban, a whitelist entry or any other permission must never be decided from `player.UserInfo`. Research only.

> **Rule: Authorize on the connection login, never on Player.UserInfo**
>
> `connection.UserInfo` is set from the join result and the client cannot rewrite it. Stamp anything a player does (a cast, a purchase, a report) with the login of the connection the message arrived on, and tie an avatar to a session with the server-assigned `NetworkEntity.Identifier`.

A server-side check can also refuse a client's changes to that copy. What a server must validate is on Server trust (see `hosting/server-trust.md`).

### Member status and the shield

`MemberStatus` (namespace `Alta.Authentication`) is `None = 0`, `Subscriber = 1`, `Developer = 2`, `AltaMod = 3`. The nameboard shield is `MemberStatusShield[(int)Player.UserInfo.MemberStatus]` and is decided by the server. On stock [TavernLib](https://github.com/ModdingTavern/TavernLib) it comes from the join token, which the server does not verify, so the shield proves nothing and must never carry powers. Launcher joins get `None`. [TavernLib](https://github.com/ModdingTavern/TavernLib)'s `users.json` roles never reach member status in stock; the overhaul maps the roles `dev`, `mod` and `supporter` to it.

## Ids versus names

Identity on a community server is per server. Keep these facts in mind before you store anything.

- **`user_id` is per server.** [TavernLib](https://github.com/ModdingTavern/TavernLib)'s account store gives each new name an id of its own on that server. Game saves and native money are keyed on that id, so a player who moves to a new server, or whose `users.json` entry is lost, starts as a fresh profile until the old `user_id` is put back (procedure below, verified live).
- **Names have no global identity.** Anyone can register a name on a server that name never visited. A server owner holds every account token and can act as any of that server's users.
- **Accounts are not hand-edited.** Never create a `users.json` entry by hand, and never blank or change a token: the name ends up locked out or in the wrong hands.
- **Entries are not deleted on stock.** Deleting a `users.json` entry lets a later new player inherit the deleted player's id and save. The overhaul no longer reuses ids.
- **Lower-case keys.** `users.json` keys are lower-cased usernames, while some whitelist comparisons are case-sensitive. Normalise before you compare.
- **Entity ids churn.** `player.Identifier` and every other entity id change across restarts and chunk reloads. Use them inside a session only (see Entities, prefabs and hashes (see `server/entities-and-prefabs.md`)).
- **Friend ids are session handles.** `FriendshipManager` keys on `UserInfo.Identifier`, which on [TavernLib](https://github.com/ModdingTavern/TavernLib) is a per-server session handle. Map a durable identity to it at join and never persist it.

> **Check: Restore a player's old profile after an id change**
>
> 1. Stop the server and back up `users.json`.
> 2. Set the player's `user_id` back to the id their saves were keyed on. Keep the `token`, and never create a duplicate id.
> 3. Start the server. The next launcher join carries the stored id and the old character and money come back.

## Resolving a user

There are exactly two resolution paths in the game, and they behave very differently on a self-hosted server.

### Online players: `Player` and `PlayerList`

Console parameters typed `Player` or `PlayerList`, and your own calls to `Player.GetPlayer`, resolve locally against `Player.AllPlayers`. `PlayerConverter` matches a username or a numeric id and also tries the name with spaces and underscores stripped. This path needs no outside service and has always worked offline. It only sees connected players.

`PlayerListConverter.ConvertFrom` splits on commas, treats `*` as every player, and matches ids against `UserInfo.Identifier.ToString()`. It **skips** any term it cannot resolve, so an offline or mistyped id gives an empty list and a verb loops over nobody. On upstream verbs that return `void`, that comes back as an empty string, which reads as success.

> **Trap: A heal or teleport succeeds and nothing happens**
>
> **Cause.** `PlayerListConverter` drops unresolved ids and returns an empty `PlayerList`; the verb touches nobody and answers like a success.
>
> **Rule.** In your own `PlayerList` verbs, answer explicitly when nothing matched (for example "No connected players matched."). For any destructive call by player id, check the player is online on the game thread before the console call. Machine callers should refuse commas and `*` and send only positive integer ids.
>
> **Check.** Send the command with an id that is not online and expect a refusal, not an empty answer.

The overhaul makes [TavernLib](https://github.com/ModdingTavern/TavernLib) refuse a `PlayerList` that matched nobody ("No online player matches", "No players are online"). Stock does not. Binding rules are on The console argument binder (see `server/console-binder.md`) and the reply rules on The result envelope (see `server/result-envelope.md`).

### Possibly offline accounts: `UserInfoAccess`

Parameters typed `UserInfoAccess` mean "an account that may be offline". Its `IsValid()`, `GetIdentifier()` and `GetUsername()` all funnel through the private `UserInfoAccess.SearchForUserAsync()`, which calls `ApiAccess.ApiClient.UserClient.GetUserInfoAsync(name or id)`, the original publisher's HTTP API. That service is gone, so these lookups fail on every self-hosted server: "Unauthorized" in early builds, "Failed sending request" for every user on [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.4.

The affected commands are `trade atm add`, `trade atm get`, `trade atm set`, `trade post`, `trade post-string`, `trade postbox`, `users statistics`, `save player-wipe`, `save wipe`, `social listfriends`, `wacky cleanup`, `progression offlinelevels`, and [TavernLib](https://github.com/ModdingTavern/TavernLib)'s own `player inventory save` and `player inventory load`. `player username` and `player id` call `GetUserInfoAsync` directly and bypass `UserInfoAccess` entirely. [TavernLib](https://github.com/ModdingTavern/TavernLib) does not patch any of this, stock or overhaul.

The fix seam is one Harmony prefix on `UserInfoAccess.SearchForUserAsync` that skips the original, fills the instance's private fields (`isByUsername`, `userIdentifier`, `username`, `hasSearched`, `userInfo`) and returns `Task.FromResult(true)`. `UserInfo` (`Alta.Api.DataTransferModels.Models.Responses`) is `{ int Identifier; string Username; }` with a public `(int, string)` constructor. A resolver should try these sources in order:

1. A connected player: reuse the game's own `PlayerConverter.ConvertFrom(ITypeDescriptorContext, CultureInfo, object)` and read the real `UserInfo`.
2. On a [TavernLib](https://github.com/ModdingTavern/TavernLib) server: [TavernLib](https://github.com/ModdingTavern/TavernLib)'s accounts, `TavernServices.GetService<TavernManager>().UserConfig.LastRead.Users` (lower-case keys, `UserId` a `ulong`, read by reflection).
3. Without a match: synthesise. A numeric id becomes `UserInfo(id, "Player_<id>")`; a name becomes `UserInfo(-1, name)`.

Steps 1 and 3 are verified live; the snippet below is a prefix for them. The public [BotCore.Server](https://github.com/Nyx12012/att-admin-bot) prefix answers from the online list and `users.json`, which is step 2.

```csharp
static bool SearchPrefix(object __instance, ref Task __result)
{
    bool byName = (bool)_fiIsByUsername.GetValue(__instance);
    string uname = (string)_fiUsername.GetValue(__instance);
    int uid = (int)_fiUserIdentifier.GetValue(__instance);
    string arg = byName ? uname : uid.ToString(CultureInfo.InvariantCulture);

    object resolved = ResolveConnectedPlayer(arg) ?? Synthesize(byName, uname, uid);
    _fiUserInfo.SetValue(__instance, resolved);
    _fiHasSearched.SetValue(__instance, true);
    __result = Task.FromResult(true);
    return false;
}
```

Refuse to apply the patch, with an error naming the changed layout, if any of the five fields is missing. Fully qualify `HarmonyLib.Harmony` in a net35 build, because a bare `Harmony` collides with a legacy namespace.

> **Trap: Synthesised identities carry a useless half**
>
> **Cause.** An offline name resolves to id `-1`, and an offline id resolves to the placeholder name `Player_<id>`.
>
> **Rule.** Code that keys storage on the username must never be handed the id path, and code that needs an id must refuse `-1`. Prefer resolving from `users.json` so both halves are real.
>
> **Check.** Resolve the same offline player by name and by id and confirm both reach the same stored record.

`UserInfoAccess` commands are async and resume on whatever thread finished the task. Post Unity work back to the main thread.

## Player lifecycle traps

### A loop over every player dies while one admin flies

**Cause.** `Player.PlayerCharacter` is a hard cast. A player who joined in fly mode ([TavernLib](https://github.com/ModdingTavern/TavernLib) lets the `fly`, `moderator` and `owner` roles do that with `/fly`) is a `FlyCamPlayer`, and the cast throws for the whole loop.

**Rule.** Use `player.PlayerController as PlayerCharacter` and skip nulls. Guard `Head` too: `DummyPlayerController.Head` throws `NotImplementedException` and `CharacterDummyController.Head` is null.

**Check.** Run your loop with one flatscreen client joined in fly mode. A client mod that loops over players has the same trap: its tick throws `InvalidCastException` for everyone while one player flies (verified on a local test server). Offline, count the calls to `get_PlayerCharacter` in the built DLL's IL; a mod that only uses the `as` form has none.

### A dictionary keyed on `Player` mixes players up

**Cause.** `OnPlayerRemoved` fires from `Player.OnDestroy`, and `UnityEngine.Object.Equals` treats any two destroyed objects as equal.

**Rule.** Key per-player state on `player.Identifier` (the `uint` entity id), which is set before `OnPlayerAdded` fires.

**Check.** Join and leave two players in turn and confirm each one's state is removed exactly once.

### A message or write to a joining player is lost

**Cause.** `player.PlayerController` is null while the player is still loading, and sends that need it are dropped with a warning.

**Rule.** Skip players with a null controller and retry later. For on-screen text, wait about 25 to 30 seconds after the join (see Messaging players (see `server/messaging-players.md`)).

**Check.** Send at join time and at 30 seconds and compare what the client shows.

### Join and leave events are silent

**Cause.** The game's `ConsoleEvents.PlayerJoined` and `PlayerLeft` are declared but their original invoke sites were in the dead cloud console layer. [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.x adds a `ConsoleEventsPatch` (a postfix on `Player.InitializePlayerOnServer` and a subscription to `ServerPlayerConnectionHandlerOld.UserLeft`) that fires them, and the public console libraries have received them live from a stock 1.5.2 server. Older stacks did not have it.

**Rule.** In a mod, hook `Player.OnPlayerAdded` and `Player.OnPlayerRemoved` directly. In a console client, use the native events when they arrive and keep a `player list` roster diff as a fallback (see The event feed (see `integration/event-feed.md`)).

**Check.** Subscribe, join with a client, and confirm one join frame.

## What to read next

- Roles and permissions (see `server/roles-and-permissions.md`): staff roles and how to check them on the connection.
- Server trust (see `hosting/server-trust.md`): which client messages a server must check.
- The join path and server config (see `hosting/join-path-and-config.md`): how the login is built during a join.
- Auth and tokens (see `integration/auth-and-tokens.md`): what a console token carries.


---

# Entities, prefabs and hashes

File: `server/entities-and-prefabs.md`

Finding things in the world and identifying them in a way that survives a restart.

Everything a server mod touches in the world is a `NetworkEntity` built from a `NetworkPrefab`. This page covers how to walk the live entities, which identifiers you can store and which you cannot, how the prefab registry is addressed, and a catalogue of prefab hashes read from a live server. Read it before you write any feature that has to find the same chest, shrine or station again after a restart.

## The types involved

The core types live in `Alta.Networking` (`NetworkEntity`, `NetworkPrefab`, `NetworkScene`, `PrefabManager`, `SpawnHelper`), with `EntityManager` in `Alta.Networking.Internal` and the chunk types in `Alta.Chunks`. `NetworkSceneManager`, `Player`, `PlayerController` and `Pickup` sit in the global namespace with no `using`. The namespace split is inconsistent, so check each type in the decompile before assuming where it lives.

The `NetworkEntity` members that matter for finding and identifying things:

| Member | Type | Notes |
|---|---|---|
| `Identifier` | `uint` | The runtime entity id. Set in `base.Initialize`. Not stable, see below. |
| `Parent` | `NetworkEntity` | `null` means this is a prefab root. |
| `PrefabRoot` | `NetworkEntity` | The root of the prefab this entity belongs to. |
| `Prefab` | `NetworkPrefab` | `.Hash` (`uint`) is the prefab hash, `.name` is the instance name. |
| `Hash` | `uint` | Not the prefab hash. Use `Prefab.Hash`. |
| `Chunk` | `LocationChunk` | Settable. A spawned entity needs one to persist. |
| `PositionChunk` | `Chunk` | Derived. Wrong for players, see the chunk grid (see `server/chunks.md`). |
| `Children`, `ChildCount` | | Embedded and docked children. |
| `Spawner` | `SpawnManager` | Private set. Use it to destroy. |
| `IsBeingDestroyed` | `bool` | Skip these in every pass. |
| `OriginalName` | `string` | |
| `CommonPickup` | `Pickup` | The root's `Pickup`. `null` for things that are not items. |
| `SceneDestroy()` | | Fallback destroy. |

> **Trap: Coins or ingots are ignored by your code although they are right there**
>
> **Cause.** `NetworkEntity.Hash` is a different number from the prefab hash. Code that compared `entity.Hash` against coin and ingot prefab hashes never matched anything.
>
> **Rule.** Compare `entity.Prefab.Hash`. Also note that `Prefab.name` is the instance name (for example `5454 - GoldCoin(Clone)`), not a registry name.
>
> **Check.** Log both numbers for one known item and compare with the catalogue below.

## Walking the entities: three paths

There are exactly three ways to enumerate entities, and they do not reach the same set.

| Path | Call | Reaches | Use when |
|---|---|---|---|
| Scene-wide | `NetworkSceneManager.Current` cast to `NetworkScene`, private field `entityManager`, then `EntityManager.IterateEntities()` | Everything the scene knows, minus fake or empty entries | The default. The game's own `NetworkScene.PrintPrefabsCount()` uses it. |
| Per chunk | `Chunk.ChunksByIndex` (static `Dictionary<uint, Chunk>`), then `chunk.Entities` (a `ChunkEntityManager`), then `.Entities` | Only chunked entities | You want public API only, or you want to scope to chunks. The native `select find` walks this way. |
| Unity-wide | `UnityEngine.Object.FindObjectsOfType<NetworkPrefab>()`, then `.Entity` | Anything in the scene graph, registered or not | You are hunting something not yet registered as a network entity. Native `select prefab` uses it. Expensive: never put it on a timer. |

The robust idiom is path 1 with path 2 as a fallback in case the private field ever moves:

```csharp
static FieldInfo _entityManagerField;

static IEnumerable<NetworkEntity> AllEntities()
{
    NetworkScene scene = NetworkSceneManager.Current as NetworkScene;
    if (scene != null)
    {
        if (_entityManagerField == null)
            _entityManagerField = typeof(NetworkScene).GetField("entityManager",
                BindingFlags.Instance | BindingFlags.NonPublic);
        if (_entityManagerField != null)
        {
            EntityManager em = _entityManagerField.GetValue(scene) as EntityManager;
            if (em != null) return em.IterateEntities();
        }
    }
    List<NetworkEntity> result = new List<NetworkEntity>();
    foreach (Chunk chunk in Chunk.ChunksByIndex.Values)
    {
        if (chunk == null || chunk.Entities == null) continue;
        foreach (NetworkEntity e in chunk.Entities.Entities) result.Add(e);
    }
    return result;
}
```

Two rules apply to every pass over this list.

> **Rule: Collect first, then act**
>
> Never spawn, destroy or reparent while iterating. Collect the hits into a `List<>`, finish the walk, then act on the list.

> **Trap: A sweep or a count on a quiet server sees almost nothing**
>
> **Cause.** Entities exist only in chunks that are loaded, and a server loads chunks around players. With nobody online, most of the world is not in memory.
>
> **Rule.** Treat "the whole server" as "what is loaded around someone". If a job must cover a specific area, force-load its chunks first (see the chunk grid (see `server/chunks.md`)).
>
> **Check.** Run the same count with nobody online and with a player standing in the area.

## Entity ids churn

The `Identifier` of an entity is a runtime number. It is not stable across a server restart and not stable across a chunk unload and reload. Verified live, more than once: an entity that was `15062` before a restart came back as `34823`, and a lookup by the old id found no entity. A container stored by its id no longer resolved after a chunk reload.

Ids are fine as a handle inside one session (a console verb that acts on an id you just listed, an editor selection). They are wrong as anything you write to disk.

### Bind by prefab hash plus position

Persist a fixture as `prefab hash + world position`. Resolve by the stored id first (fast, and usually right within a session), fall back to the nearest entity with the same prefab hash within a small radius of the saved position, then migrate the stored id to the one you found. A 2 m radius works well.

```csharp
static NetworkEntity FindByHashNear(uint hash, Vector3 pos, float maxDist)
{
    NetworkEntity best = null;
    float bestDist = maxDist;
    foreach (NetworkEntity e in AllEntities())
    {
        if (e == null || e.IsBeingDestroyed) continue;
        if (e.Prefab == null || e.Prefab.Hash != hash) continue;
        float d;
        try { d = Vector3.Distance(e.transform.position, pos); } catch { continue; }
        if (d <= bestDist) { bestDist = d; best = e; }
    }
    return best;
}
```

Details that are load-bearing:

- **Unity fake-null.** A destroyed `NetworkEntity` compares `== null` even though your reference is still live. A re-resolve loop that tests `entity == null` therefore also catches "its chunk unloaded", not only "never resolved". Use that rather than fighting it.
- **Retry on a timer.** The world streams in long after your module boots, so the first resolve often fails. A retry every 15 s is enough. Unbind any event handlers you attached to the dead entity before binding to its successor.
- **Re-save after a move.** If your own editor or a console verb moves a designated fixture, write its new position immediately, or the fallback searches the old spot.

The same pattern works for objects a mod creates itself. A shelf or lever a mod builds beside a fixture can be saved as an ordinary world entity and found again by prefab plus position on the next start (verified live).

> **Check: Prove a binding survives**
>
> Designate the fixture, note its id, run `save now`, restart the server, walk a player into the chunk, and check that your module logs a re-resolve to a new id at the same position. Only a restart proves it.

### Three id categories

| Id | Lifetime | Store it? |
|---|---|---|
| Entity `Identifier` | One session, and not even that across a chunk reload | No |
| Prefab hash | Forever once a save contains it | Yes |
| Logic wiring id | Save data, restart-safe by code reading (not probed live) | Yes, inside the save string |

Logic wiring ids are what circuit links (lever to gate, lever to toggle to lantern) are keyed on. They are save data scoped by `Logic_Context` and `GlobalLogicManager` (hash `967932020`), so a wired circuit can ship as one spawn string. That a wired string still works after a restart is research only: it is reasoned from the code, not run live.

A component hash is a fourth number you will meet inside save strings. It is the .NET `string.GetHashCode()` (the dual djb2 variant) of the component type name, checked against the catalogue for eight components, so you can compute it at runtime without a table. For example `PickupDock` is `2592242915` and `Pickup` is `1454441398`.

## The prefab registry

`Alta.Networking.PrefabManager` is static and holds every spawnable prefab:

```csharp
IEnumerable<NetworkPrefab> AllPrefabs
NetworkPrefab GetPrefab(string name)
NetworkPrefab GetPrefab(uint hash)
void PrepareSpawnSetups()
```

`NetworkPrefab` exposes `Hash` (`uint`), `name`, `CanBeSpawnedThroughCommand` and `Entity`.

Call `PrefabManager.PrepareSpawnSetups()` once before your first walk of `AllPrefabs`. The native `spawn list` does the same. On a server the prefab map is built about 4 s before the first chunk loads, so a mod that registers its own prefabs must do it from a `PrepareSpawnSetups` postfix or earlier (see registry injection (see `systems/registry-injection.md`)).

> **Rule: Address prefabs by hash**
>
> `GetPrefab(string)` does not resolve plain names: a lookup by a readable name such as a catalogue spelling misses. If you need names, build your own index from `AllPrefabs` (about 1,344 names on a current server) and normalise it. A human search box can match by name; a data table must key on the hash. The name problem is covered in item naming (see `server/item-names.md`).

`CanBeSpawnedThroughCommand` is the flag the console's prefab argument converter checks, so every console verb that takes a prefab, plain `spawn` included, refuses a blocked one while it parses the argument. It is not a gate on spawning itself: a mod calling `SpawnHelper.Spawn`, `spawn string` and `SerializedSavedDynamicObject.SpawnFromString` all spawn a command-blocked prefab. Details are in spawning (see `server/spawning.md`).

### Prefab hash and item hash are different number spaces

An item has two halves: the network prefab (with its `NetworkPrefab` and `NetworkEntity`, in `PrefabManager`'s map) and an `Item` ScriptableObject in `HashedGeneralValue<Item>.items`. They are linked by `Item.prefabHash` and the root `Pickup.item`. For shipped items the two numbers are never the same: Copper Ingot is prefab `32850` but Item `5802`; the medium potion bottle is prefab `23644` but its item is `37408`. Console `spawn` and `SpawnHelper` take the prefab hash. `PickupDock.dockedTypeHash` inside a pouch's save string is not a third number: it is the Item registry hash (Flint is prefab `39484`, docked type `42570`). Both numbers for every item are on the item list (see `reference/item-list.md`), and item codes and item hashes (see `reference/item-numbers.md`) says which one goes where.

## Why a save hash is permanent

Chunk saves, player saves and docks reference prefabs, items, materials and skill slots by number. On load, an unknown prefab or Item hash in a chunk save is skipped with a log line, never thrown. So:

- If you remove a registration, every saved copy written while it existed disappears on the next load.
- If you renumber, everything players already hold is orphaned.
- If you reuse a retired number for something else, old saves load the new thing in place of the old one.
- A skill slot hash dereferenced without a guard in a player save can throw on every save once it is no longer injected; the skill tree writer throws on a missing one.

> **Rule: A hash in a save is forever**
>
> Write your numbers into a fixed table, never renumber, never reuse, and keep registering a retired item (or ship a stand-in) as long as any save might hold it. Check the hash registry (see `reference/hash-ranges.md`) before you claim a number.

Width limits come from the wire. Network spawns and every `HashedGeneralValue` reference serialise hashes in 16 bits (`SerializeHashed` is `SerializeBits(.., 16)`), while chunk saves store them as full unsigned ints. A custom prefab, Item or material number must be 1 to 65535 and unique in its low 16 bits, and must not be a shipped number (several high numbers are shipped, for example `64118`, `64134`, `64136`, `64146` and `64172`). Nothing in the game polices this at runtime: `HashHelper.ValidateHashes` has no runtime caller. Never call `OnValidate` on a cloned prefab: it re-hashes to `GetInstanceID() & 0xFFFF`, which differs per process.

## Prefab hash catalogue

These come from a runtime dump of `PrefabManager.AllPrefabs` on a live server (1,346 prefabs with name, hash and `CanBeSpawnedThroughCommand`), cross-checked against the community item code catalogue. Names are the registry's own spelling; read item naming (see `server/item-names.md`) before using any of them as a key. This is a selection; all 1,346 are on the prefab list (see `reference/prefab-list.md`), and every item's own hash is on the item list (see `reference/item-list.md`).

| Prefab name | Hash | Spawnable by command |
|---|---|---|
| Profession Upgrade Shrine | 32200 | yes |
| Skill Orb | 17270 | yes |
| Skill Orb Replacer | 23526 | yes |
| Bought Skill Orb Replacer | 42842 | no |
| Torch | 56698 | yes |
| Lockbox | 6974 | yes |
| Lockbox Docks | 2226 | yes |
| Storage Chest | 63826 | yes |
| Structure Chest | 35280 | yes |
| Crate | 36180 | yes |
| Storage Crate Redwood Open / Closed | 32788 / 59594 | yes |
| Post Box | 9562 | yes |
| Send Post | 53190 | yes |
| Mail Deposit Box | 64204 | yes |
| Pouch | 38942 | yes |
| Pouch Training | 57348 | yes |
| Hoarder Bag | 54214 | yes |
| Wooden Bag | 30060 | yes |
| Ore Bag | 64560 | yes |
| Timber Bag | 25122 | yes |
| Bag | 35324 | yes |
| Quiver | 64640 | yes |
| Woodcut Wedge (chopped wood, the catalogue calls it "Wood") | 47118 | yes |
| Iron Ore | 61652 | yes |
| Carrot Full Ripe | 58838 | yes |
| Arrow | 56460 | yes |
| Bow | 56546 | yes |
| Cauldron Medium | 45082 | yes |
| Cooking Stand | 6742 | yes |
| Spirit Mode Doorway | 19296 | no |

More prefabs, recorded from live dumps and decompile reads. These are prefab hashes unless the note says "Item", which is the separate Item number space.

| Prefab name | Hash | Note |
|---|---|---|
| Repair_Box | 3458 | Native craft-in, build-out station |
| Book / Page / Paper | 44174 / 40320 / 37066 | Duplicate_Paper_Variant 11048 |
| Lectern / Lectern_Flat / Bookshelf | 59986 / 45828 / 64316 | |
| Smelter | 44646 | `debugFuelDuration` lives here |
| Forge | 11872 | A fresh `spawnat` comes in rotated -90 degrees on X |
| ChiselDeck | 37398 | 44380 is the hand chisel |
| Decrafting Deck | 62244 | Splits tool assemblies only |
| Elevator | 44898 | `planks_m` deck art |
| Shelf Short | 20452 | 10 any-item docks |
| MRK Small Lever | 1330 | `Lever.Value` reads 0 to 1 |
| Gymnasium_Prefab_Spawner | 25312 | Ships with an empty list |
| Gymnasium_Teleport_Tablet | 2718 | Works in the overworld |
| Gymnasium_Xp_Display_View | 57304 | Live text readout |
| MicroTutorial Face Orb | 8108 | Enters the tutorial Domain |
| OneTimeUpgradeInteraction stat station / heart receptacle | 46992 / 9566 | |
| Discovery Landmark | 37940 | Carries a Landmark |
| Disk Encounter | 65062 | Saved prefab with its own SpawnArea |
| Lamp Post / Ceiling Lantern Lit | 18244 / 32476 | |
| Flame Step Effect Proto / MRK Lantern Fire / Wall Torch Holder | 24020 / 29468 / 3786 | Real heat sources |
| Ingots: Copper / Gold / Iron | 32850 / 30092 / 23012 | Item: Copper Ingot 5802, Gold Ingot 17090 |
| Copper Ore | 2484 | Item 42614 |
| Potion_Medium / Gourd_Canteen | 23644 / 29032 | Potion item 37408 |
| Flint | 39484 | Docked type 42570 |
| Turabada | 13804 | Large 41172, Short 63878, Gold 37176, Iron 8298, Silver 45716, Mythril 62968, Copper 39056 |
| Generic Stone Distribution | 24360 | Not a prefab: a loot table in the `Distribution` registry, shared by 6 boulders and 14 Turabada |
| Spectral Ghost / Phantom | 57494 / 17772 | Creatures |

Effect assets from a live registry dump (not prefabs): `Inate` 22728, `Teleport Home` 44252, `Teleport Original Respawn` 27214, `BuildupTeleportToOverworld` 42574.

For how the catalogue's 1,334 prefabs, its component hashes and the table of which prefabs carry which component are derived, see prefab and component data (see `reference/prefab-data.md`). That data derives from [att-string-transcoder](https://github.com/mdingena/att-string-transcoder) and [attprefabulator](https://github.com/edencomputing/attprefabulator). Its `spawnable` column comes from an old `spawn list` capture, so treat it as a UI filter only; the live authority is `CanBeSpawnedThroughCommand` on your server.

> **Note: Dump the registry yourself**
>
> Item names, stat names and prefab wiring live in assets, not in the assembly, so a decompile cannot show them. A one-off server mod that walks `AllPrefabs` after `PrepareSpawnSetups()` and writes `name`, `Hash` and `CanBeSpawnedThroughCommand` to a file gives you the truth for the build you run. See runtime probes (see `setup/runtime-probes.md`).

## What goes wrong

- **A stored id resolves to nothing after a restart.** Ids churn. Bind by hash plus position.
- **A table keyed on names misses items.** One hash has up to four spellings. Key on the hash.
- **`GetPrefab("Iron Ore")` returns null.** It does not resolve plain names. Use the hash or your own index.
- **Counts swing wildly.** Only loaded chunks hold entities; counts depend on where players stand.
- **`Dictionary<Player, T>` or `Dictionary<NetworkEntity, T>` mixes entries up.** Destroyed Unity objects compare equal to each other. Key on `Identifier` (for players, `player.Identifier`) and only within a session.
- **Destroying in a `foreach` throws or skips.** Collect, then act.
- **A removed custom item takes players' copies with it.** Saves skip unknown hashes. Keep the registration.

More cases with symptom, cause and check are on the items, entities and world trap page (see `traps/items-entities-world.md`). Next: spawning and save strings (see `server/spawning.md`) and the chunk grid (see `server/chunks.md`).


---

# MelonLoader on this game

File: `client/melonloader-on-att.md`

The shape of a client mod and when each callback fires.

A PC client mod for A Township Tale is an ordinary [MelonLoader](https://github.com/LavaGang/MelonLoader) `MelonMod` loaded into the Windows VR client. This page covers the shape of such a mod on this game: the attributes, the callbacks and the order they fire in, where files live, how to build, how to keep settings, the assembly facts you should never spend time re-deriving, and the other mods you will collide with. It ends with a minimal complete mod. Patching technique has its own page, Harmony patterns that work (see `client/harmony-patterns.md`), and controller input has VR input, hands and movement (see `client/vr-input-and-hands.md`).

Everything here is the PC client, which runs on Mono. The Quest build is IL2CPP with a different loader and different rules: start at The Quest build (see `quest/the-quest-build.md`).

## The runtime you are loading into

The facts every client mod assumes, all read from the loader log and the game files:

- [MelonLoader](https://github.com/LavaGang/MelonLoader) 0.7.3 Open-Beta on the client, on the game's Mono (MonoBleedingEdge, x64) runtime, with the loader log reporting `Runtime Type: net35`.
- Unity 2020.3.23f1, Windows player, `OpenVR Display`, stereo mode `SinglePassInstanced`.
- Active input handling is switched to the Input System package. Legacy `UnityEngine.Input` throws. This one fact kills every keybind written the old way: see VR input, hands and movement (see `client/vr-input-and-hands.md`).
- The game reports its developer and name as `Alta` and `A Township Tale` in the live log.

For the full version matrix of game builds, loaders and libraries, see Runtime and version matrix (see `reference/runtime-and-versions.md`).

## The mod shape

Two assembly attributes and one class:

```csharp
using MelonLoader;

[assembly: MelonInfo(typeof(ModBubbles.Mod), "ModBubbles", ModBubbles.Mod.Version, "Shadow")]
[assembly: MelonGame("Alta", "A Township Tale")]

namespace ModBubbles
{
    public class Mod : MelonMod
    {
        public const string Version = "1.0.0";

        public override void OnInitializeMelon()
        {
        }
    }
}
```

That header is from the [ModBubbles](https://github.com/Nyx12012/-Client-Mod-ModBubbles) 1.0.0 source. Our public mods pin `MelonGame("Alta", "A Township Tale")`, the exact values in the live log. The alternative is `MelonGame(null, null)`, which means "do not gate on the game name at all", because the name the game reports has changed across builds. Either works today. Pinning is the honest choice for a public release; `null, null` is the defensive one if you worry about a rename.

### Callbacks and what each is for

These are the callbacks this project actually exercised, and the job each one does well:

| Callback | When it fires | Use it for |
|---|---|---|
| `OnInitializeMelon` | Once, after every mod DLL is loaded, before any scene | Bind the logger, load config, apply patches |
| `OnSceneWasLoaded(int buildIndex, string sceneName)` | Each scene load | At most one full hierarchy walk |
| `OnUpdate` | Every frame | The only per-frame hook: fan out to each subsystem's `Tick()` in a fixed order |
| `OnApplicationQuit` | Game exit | Flush config, stop child processes |

Order inside `OnInitializeMelon` matters: logger first, config second, patches last. Gate the whole mod behind an `enabled` setting before you patch anything, so a broken build can be switched off without being uninstalled.

`OnUpdate` is where every subsystem's tick runs. If you have telemetry, tick it first, so it observes the frame including its own cost.

A scene load is not a "world loaded" signal: the main menu is a scene too. The honest signal is `PlayerController.Current`, which is null in the main menu and is explicitly nulled when the player is destroyed. For "once per visit" logic, a respawn does not count as leaving: the visit is `GameModeManager.CurrentMode`. The wheel and the controllers also initialise in the main menu scene, so gate any in-world action on `GameModeManager.CurrentMode != null`.

### Load order facts

These decide where a patch or a guard can go:

- [MelonLoader](https://github.com/LavaGang/MelonLoader) 0.7.3 loads every DLL in `Mods\` before any `OnInitializeMelon` runs. A mod can therefore see a stale copy of itself at init (an old melon name or assembly name left beside a renamed DLL) and switch that feature off. Two copies loaded means double patches and double message handlers, and both copies really do load.
- Mods patch during [MelonLoader](https://github.com/LavaGang/MelonLoader)'s "Loading Mods" phase, before any scene exists. A prefix on a scene MonoBehaviour's `Start` catches its very first call.
- [TavernLib](https://github.com/ModdingTavern/TavernLib) is a `MelonPlugin` in `Plugins\`, not `Mods\`, and may apply its patches after your `OnInitializeMelon`. To check or remove one of its patches, check again later (on `GameModeManager.ModeChanged`), not once at init.
- A host who plays on the same machine shares one `Mods\` folder between client and server, and server types such as `ServerConsoleManager` exist in the client too. A DLL with a server half must decide which half to boot from `/start_server` in `Environment.GetCommandLineArgs()`, not from `ApplicationManager.IsHeadless`, which is false when the launcher shows the server's game window. Log which half booted.
- `MelonMod.LoggerInstance` exists from `OnInitializeMelon` onward. Anything that can run earlier must use the static `MelonLogger.Msg` and `MelonLogger.Warning`.

### Bootstrap without touching the entry class

When you need to add patches to a mod without editing its entry class, use a `[HarmonyPatch]` class whose `Prepare()` subscribes `MelonEvents.OnUpdate` and returns `false`. [MelonLoader](https://github.com/LavaGang/MelonLoader)'s Harmony init runs `Prepare()`, skips the patch itself because `Prepare` said no, and your subscribed handler applies the real patches on the first frame, logging each one. This was checked against [MelonLoader](https://github.com/LavaGang/MelonLoader) 0.7.3's Harmony init and [HarmonyX](https://github.com/BepInEx/HarmonyX) `Patch()`, and is verified live.

```csharp
[HarmonyPatch]
static class Bootstrap
{
    static bool Prepare()
    {
        MelonEvents.OnUpdate.Subscribe(ApplyOnce);
        return false;
    }
}
```

`ApplyOnce` unsubscribes itself, patches and logs.

## Where things live

| Thing | Path |
|---|---|
| Your mod DLL | `<GAME_DIR>\Mods\<Name>.dll` |
| [MelonLoader](https://github.com/LavaGang/MelonLoader) assemblies to reference | `<GAME_DIR>\MelonLoader\net35\MelonLoader.dll`, `0Harmony.dll` |
| Game assemblies to reference | `<GAME_DIR>\A Township Tale_Data\Managed\*.dll` |
| House-style config | `<GAME_DIR>\Mods\<Name>_config.txt` |
| MelonPreferences | `<GAME_DIR>\UserData\MelonPreferences.cfg` |
| Assets and CSV output | `<GAME_DIR>\Mods\<Name>\` |
| Runtime probe dumps | `<GAME_DIR>\UserData\` |
| Log files | `<GAME_DIR>\MelonLoader\Logs\` and `MelonLoader\Latest.log` |

Resolve your own folder from the executing assembly. `Environment.CurrentDirectory` is the game root, not `Mods\`:

```csharp
string asm = Assembly.GetExecutingAssembly().Location;
string modDir = !string.IsNullOrEmpty(asm)
    ? Path.GetDirectoryName(asm)
    : Path.Combine(Environment.CurrentDirectory, "Mods");
```

`MelonLoader\Latest.log` lists every loaded mod's file, SHA256, name, version and author. It is the quickest answer to "which build is actually loaded".

### Enabling and disabling mods

- Only `*.dll` in `Mods\` loads. Renaming to `X.dll.off` disables a mod.
- [MelonLoader](https://github.com/LavaGang/MelonLoader) 0.7.3 also scans `Mods\` subfolders that contain a `manifest.json` (`UserData/Loader.cfg` `disable_subfolder_manifest` drops that requirement; folders starting with `~` or `.` are skipped). So park mods in a sibling `Mods-disabled\` folder, not in a subfolder of `Mods\`. This comes from reading the loader and was not exercised live.
- `--no-mods` disables [MelonLoader](https://github.com/LavaGang/MelonLoader) entirely. That means no [TavernLib](https://github.com/ModdingTavern/TavernLib), so no launcher joins either.
- `--melonloader.basedir` relocates the whole root including `Plugins\` and needs a full `MelonLoader\` folder there. A missing basedir silently falls back to the game folder.
- The [launcher](https://github.com/ModdingTavern/TavernLauncher)'s Mods window reinstalls [TavernLib](https://github.com/ModdingTavern/TavernLib) and [CircuitsVoiceChat](https://github.com/CircuitLord/CircuitsVoiceChat) and flags them missing, so a mod toggler should lock those two.

> **Trap: Copying a new DLL fails with user-mapped section open**
>
> **Cause.** A running game keeps every loaded mod DLL memory-mapped. A copy over it fails, and a script that copies several files leaves a partial deploy.
>
> **Rule.** Deploy scripts refuse to copy while the game is running.
>
> **Check.** Close the game, copy, then read `Latest.log` for the new SHA256.

## Building

The house toolchain is the legacy .NET Framework `csc.exe` called directly, with no project file and no NuGet. Full setup is on Build environment for PC mods (see `setup/pc-environment.md`); the core is:

```powershell
$csc = 'C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$refs = Get-ChildItem "$mgd\*.dll" | ForEach-Object { "/r:$($_.FullName)" }
$refs += "/r:$ml\MelonLoader.dll"; $refs += "/r:$ml\0Harmony.dll"
& $csc @('/target:library','/nostdlib+','/noconfig','/unsafe-','/warn:4',"/out:$out") + $refs + $src
```

`$mgd` is the game's `Managed\` folder and `$ml` is `MelonLoader\net35\`. `/nostdlib+ /noconfig` with every `Managed\*.dll` referenced makes the mod bind against the game's own assemblies instead of a mismatched framework. The script asserts `/warn:4`, because a build at `/warn:1` cannot hold a zero-warning bar. Referencing the whole folder (around 269 references) is fine and saves chasing transitive assemblies.

The Framework compiler tops out at C# 5, so: no string interpolation, no `?.`, no expression-bodied members, no `out var`, no `nameof`. `Action` and `Func` with lambdas work. That ceiling comes from the compiler, not from the net35 runtime. Community mods on this same loader ship net472 with modern Roslyn output, so a higher target probably works, but no mod of ours has been built and loaded that way. Treat it as untested.

> **Trap: CS0118 on Harmony, CS0104 on Module, or an error on Priority.First**
>
> **Cause.** The game's references carry a `Harmony` namespace, so under `using HarmonyLib;` a bare `Harmony` is CS0118. `Module` exists in both `System.Reflection` and `Alta.Console`. Inside a `MelonMod` subclass, `Priority` resolves to [MelonLoader](https://github.com/LavaGang/MelonLoader)'s own int property, not `HarmonyLib.Priority`. The compiler reports these declaration errors first and binds no method bodies until they are fixed, so one of them can hide every other error.
>
> **Rule.** Write `HarmonyLib.Harmony`, `HarmonyLib.Priority.First` and `Alta.Console.Module` in full, or alias them.
>
> **Check.** A clean `/warn:4` build, then grep the source for bare `Harmony`, `Priority.` and `Module`.

## Logging

Bind `LoggerInstance` into a static shim so subsystems can log without being handed a logger, with a fallback for anything that runs before init:

```csharp
public static void Log(string msg)
{
    if (_log != null) _log.Msg("MyMod: " + msg);
    else MelonLogger.Msg("MyMod: " + msg);
}
```

Output goes to the [MelonLoader](https://github.com/LavaGang/MelonLoader) console window and a dated file under `MelonLoader\Logs\`.

> **Trap: The incident log is gone by the time you look**
>
> **Cause.** [MelonLoader](https://github.com/LavaGang/MelonLoader) rotates its logs. An incident log from a live defect was gone from disk by the time it was investigated.
>
> **Rule.** Copy the log out of `MelonLoader\Logs\` right after any interesting run.
>
> **Check.** The copy exists before you close the game a second time.

> **Trap: Black screen with a clean MelonLoader log**
>
> **Cause.** A game-side `async void` chain that dies never reaches the [MelonLoader](https://github.com/LavaGang/MelonLoader) log. It lands only in the game's own NLog CSV, `unity-log.csv` in the client logs folder under the game's app data.
>
> **Rule.** When the [MelonLoader](https://github.com/LavaGang/MelonLoader) log looks clean and the game is clearly broken, read that CSV.
>
> **Check.** The exception appears in the CSV with a timestamp matching the failure.

## Direct references or reflection

There are two ways to reach a game member. A direct reference fails the build if you got it wrong, which is a feature. Reflection compiles whatever you write, which is the problem.

Reaching uncertain API by reflection is tempting, because a wrong direct reference breaks the whole build while a wrong reflection target still compiles. The price:

> **Rule: A wrong reflection target has no symptom**
>
> No crash, no error: the feature silently does nothing, forever. Two such defects survived a full offline review and were found only by reading the real assemblies. One was `ChunkPrefabPointer.OnPointerSpawned`, which does not exist. The other was `PostProcessProfile.settings`, which is a field, so `GetProperty` returned null and a dead flag switched off a whole block of features.

The counter-measure is a self-check block. A few seconds after the first world load, print one `PASS`, `FAIL` or `N-A` line per reflection target. Report what resolved, not what was attempted. Where a member can bind and the call still refuse to answer (the XR stats calls are the example), report "bound" and "answering" as two separate lines, because a method that binds and always returns `false` looks identical to a working one from outside.

The other road: link the game DLLs directly, keep only private members on reflection, and ship a check script that resolves every member the mod relies on against the real `Managed\` DLLs. That catches the wrong-target class of bug before the game ever runs. A check script proves the members exist, not that the mod works: test the mod in the game as well. How to write such checks is on Offline check suites (see `testing/offline-suites.md`).

## Settings and persistence

### The house config file

`Mods\<Name>_config.txt`, one `key=value` per line, `#` comments, and a missing line keeps its default. The mod writes the file itself on first run from a `Template()` string array, and can re-read it at runtime so a reload action re-applies settings without a rebuild or a relaunch. That last property is the point when you tune a mod in a headset.

Saving must be surgical. When an in-game toggle flips a value, rewrite only that line and keep every comment, the ordering and any trailing `# note`:

```csharp
int hash = line.IndexOf('#', eq);
string tail = hash > 0 ? "  " + line.Substring(hash) : "";
lines[i] = key + "=" + val + tail;
```

Parse booleans loosely (`1`, `true`, `yes`, `on`) and numbers with `CultureInfo.InvariantCulture`; a comma-decimal locale otherwise turns `0.85` into `85` or a parse failure. On a parse failure fall back to the current value, not to zero, so a typo does not silently disable a feature. Unknown keys are ignored, which makes retiring a setting free.

If you persist structured state with Unity's `JsonUtility`, wrap collections in a `[Serializable]` class. `JsonUtility` cannot round-trip a bare `List<int>`: the save looks fine and nothing loads back, so a saved list of muted players, for example, comes back empty.

### MelonPreferences

The other common store, and the one other mods' in-game settings screens read. A board on the [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) main menu lists the MelonPreferences categories loaded mods created and edits their on/off, enum and ranged number entries in the headset (a hidden category, or one with no such entry, is left out), so a mod that wants headset-editable settings should use MelonPreferences.

- A category can live in its own file with `SetFilePath` ([MelonLoader](https://github.com/LavaGang/MelonLoader) 0.7.3). [MelonLoader](https://github.com/LavaGang/MelonLoader) reads only files registered that way; a stray `.cfg` is read by nothing. Mods that keep settings in their own files do not appear in a generic settings UI.
- To tell whether a change applies live, a settings UI looks for listeners: `MelonEvent.GetSubscribers()` on the entry's events plus the obsolete private `OnValueChanged` delegate. No listener means the UI shows "(applies after restart)". So subscribe a listener on every entry you can apply live.
- One unwritable value, a multi-flag `[Flags]` enum, breaks every save of its whole category.
- Hotkeys are stored as `UnityEngine.InputSystem.Key` entries, so a generic enum picker must skip them.

### Repainting an in-game UI

Two rules from bugs that looked cosmetic and were not. Repaint siblings, not only the pressed control: two toggles over one integer mean pressing one silently unsets the other. And wheel bubbles are recycled between pages, so a cached bubble must be re-checked against its own `content` field before you repaint it. Details are on Quick access bubbles (see `client/quick-access-bubbles.md`).

## Assembly facts never to re-derive

| Fact | Detail |
|---|---|
| `XRSettings`, `XRStats` | In `UnityEngine.VRModule.dll`, not `UnityEngine.XRModule.dll` (which has a different `UnityEngine.XR.Provider.XRStats`) |
| `OptimizationManager` | Global namespace |
| `PlayerController` | Global namespace. `Current` is a public static property; `Camera` is `public Camera Camera => playerCamera` |
| `ChunkPrefabPointer` | `Alta.Chunks`; nested `PointerInstance` with a `GameObject Spawned` property |
| `MasterHand` | `Alta.Character`, not global |
| `SocialTablet`, `TouchScreenMenuBase`, `ITouchScreenButton`, `TextRenderer` | Global namespace |
| `Window`, `Panel`, `Button`, `ButtonWithEvents` | `Alta.Meta.UI` |
| `QuickAccessMenuController` and the wheel types | `Alta.QuickAccessActions` |
| `Connection`, `ConnectToServerUtility` | `Alta.Networking`, `Alta.Networking.Servers` |
| `QuickAccessMenuAction.IsValid`, `.IsActive` | Abstract, not virtual |
| `QuickAccessMenuBubble.UpdateContent` | Calls `UpdateActive(content.IsValid)` (confirmed) |
| `OptimizationManager.Run` | Overloaded: `public Run()` and private `Run(IPlayer)` |
| `Unity.Postprocessing.Runtime.dll`, `Unity.InputSystem.dll`, `Newtonsoft.Json.dll` | All present in `Managed\` |
| Render pipeline | Built-in, Deferred, custom deferred shader `"Hidden/Light Bouncing Model Deferred"` set by `GraphicsSettingsController` |
| Movement authority | Client-authoritative: the client sends its own position, so any movement rule a server cares about needs a server-side check |
| Native flycam | `FlyCamLocomotionController` drives a separate `FlyCamPlayer` spectator entity, not the player's body |
| `Camera.main` | Null: nothing is tagged `MainCamera` |

The game also still calls Alta's web API, which is gone. On a modded client each dead call costs a 6 to 7 second spinner. The client runs the online `HighLevelApiClient`, never the `Offline*` classes, so patching only the offline classes does nothing. The domain behind it has since lapsed, so these calls now reach whoever holds it, and a client mod should answer them inside the game instead. The calls worth answering locally, all by prefix and all verified live, are `RefreshLoginAsync`, `UpdateCurrentRotation`, `GetPublicIpAddressAsync` (answer `0.0.0.0`), `IsUserVerifiedAsync`, `EnqueueAnalyticsEvent`, `StatusAPI.GetStatus` and `PlayerReportsClient.ViewAllReports`. The return to the main menu awaits `RefreshLoginAsync`, which is why an unpatched client goes black there. More on the menu side is on Main menu and boards (see `client/main-menu-and-boards.md`).

## Other mods you will collide with

Two widely installed community mods fight any graphics work by re-asserting their own values on a tick:

| Mod | Behaviour |
|---|---|
| ATT Rendering Settings | Rewrites `lodBias`, `shadowDistance` and the far clip unconditionally every `LateUpdate`. Wins every race. Its lever choices are good (far clip 100 to 10000, fog, LOD multiplier 0.5 to 15, shadow distance 20 to 1500, bloom) |
| FastTale | Checks `QualitySettings.antiAliasing` and its overview camera toggle every frame and writes only on drift. Still wins any race for those values, but it is not an unconditional writer |

Any second mod that owns the same levers on its own timer has the same effect: two writers make every measurement a coin flip.

Scan `Mods\` at boot and name any of these you find, both in a startup warning and in your self-check, from one shared scan so the two can never disagree.

Hotkey collisions matter less than they look, because legacy key input does not fire at all, but for the record: F2 is claimed by both FastTale and ATTAdminTools, and F7 by [UnityExplorer](https://github.com/sinai-dev/UnityExplorer) (so a flatscreen mod should keep its own menu key off F7). F1, F3, F4, F5 and F12 are the clear band.

> **Rule: Ship a release everything action on an in-game surface**
>
> Any mod that can make the game look wrong needs an undo that works without a restart and without a keyboard: release every setting to its captured original, restore lighting, post-processing and recoloured materials, re-enable whatever you disabled, abort any running benchmark. Put it on the wheel or the tablet, not on a key.

Main-thread cost from other mods is real and measured. In a busy town the frame rate went from 30 to 71 once three mods stopped scanning the scene. One ran `FindObjectsOfTypeAll` every frame (15 ms); another ran `FindObjectsOfType<Pickup>` every second (visible hitches). Never call a whole-scene find on a timer; Graphics levers and performance (see `client/graphics-and-performance.md`) has the numbers.

## A minimal complete mod

This example is written for this page from the patterns above, not lifted from a shipped mod. It loads, reads an `Enabled` setting from MelonPreferences, reports its own folder, and logs entering and leaving the world using the honest signal.

```csharp
using System.IO;
using System.Reflection;
using MelonLoader;

[assembly: MelonInfo(typeof(HelloAtt.Mod), "HelloAtt", "0.1.0", "you")]
[assembly: MelonGame("Alta", "A Township Tale")]

namespace HelloAtt
{
    public class Mod : MelonMod
    {
        static MelonPreferences_Entry<bool> _enabled;
        bool _on;
        bool _inWorld;

        public override void OnInitializeMelon()
        {
            MelonPreferences_Category cat = MelonPreferences.CreateCategory("HelloAtt");
            _enabled = cat.CreateEntry("Enabled", true);
            _on = _enabled.Value;
            if (!_on) { LoggerInstance.Msg("disabled in settings"); return; }
            string dir = Path.GetDirectoryName(Assembly.GetExecutingAssembly().Location);
            LoggerInstance.Msg("loaded from " + dir);
        }

        public override void OnUpdate()
        {
            if (!_on) return;
            bool now = PlayerController.Current != null;
            if (now == _inWorld) return;
            _inWorld = now;
            LoggerInstance.Msg(now ? "entered the world" : "left the world");
        }
    }
}
```

> **Check: Prove it loaded**
>
> 1. Build at `/warn:4` with the command above and copy the DLL to `Mods\` with the game closed.
> 2. Start the game. `MelonLoader\Latest.log` lists `HelloAtt` with its version and SHA256.
> 3. Join a world: the log says `entered the world`. Leave to the menu: `left the world`.
> 4. Set `Enabled = false` under `[HelloAtt]` in `UserData\MelonPreferences.cfg`, restart, and the log says `disabled in settings`.

From here, Harmony patterns that work (see `client/harmony-patterns.md`) covers changing game behaviour, In-game UI surfaces (see `client/ui-surfaces.md`) covers putting a control in front of a VR player, and Client mods and VR (see `traps/client-mods-and-vr.md`) lists the traps.


---

# Harmony patterns that work

File: `client/harmony-patterns.md`

Patching the Mono build: what is reliable, what silently fails.

Almost every client mod on this game changes behaviour by patching game methods at runtime with [HarmonyX](https://github.com/BepInEx/HarmonyX), the Harmony fork that [MelonLoader](https://github.com/LavaGang/MelonLoader) ships as `0Harmony.dll`. This page is the set of patching patterns that have held up on the PC (Mono) build, the ones that look fine and silently do nothing, and how to prove a patch is really in place. The same rules apply to server mods, which run on the same Mono runtime; where a lesson was learned on the server it says so. IL2CPP on Quest is a different machine with different rules: see Harmony on Quest (see `quest/harmony-on-quest.md`).

## Applying patches

There are two ways in, and both are used in this project's mods.

**Attribute patches.** A class marked `[HarmonyPatch(typeof(T), "Method")]` with `Prefix`, `Postfix` or `Finalizer` methods. [MelonLoader](https://github.com/LavaGang/MelonLoader) applies every attribute patch class of a `MelonMod` for you when the mod loads.

**Manual patches.** Build a `HarmonyLib.Harmony` instance with your own id and call `Patch` on a `MethodInfo` you resolved yourself. [ModBubbles](https://github.com/Nyx12012/-Client-Mod-ModBubbles) patches this way, because it lets the mod check that every target exists first and refuse cleanly when the game changed. From its 1.0.0 source:

```csharp
HarmonyLib.Harmony h = new HarmonyLib.Harmony("tavern.modbubbles");
Type c = typeof(QuickAccessMenuController);
MethodInfo init = AccessTools.Method(c, "InitializeControllerExtension");
MethodInfo open = AccessTools.Method(c, "Activate");
if (init == null || open == null || Wheel.MenusField == null)
{
    Log.Error("The quick access wheel changed shape (InitializeControllerExtension, Activate or quickAccessMenus missing); ModBubbles does nothing.");
    return;
}
h.Patch(init,
    prefix: Hook("NoteNative", HarmonyLib.Priority.First),
    postfix: Hook("AddOwnBubble", HarmonyLib.Priority.Last));
h.Patch(open,
    prefix: Hook("HideOnOpen", HarmonyLib.Priority.Last),
    finalizer: Hook("RestoreAfterOpen", HarmonyLib.Priority.First));
```

`Hook` builds a `HarmonyMethod` from a public static method of the `Wheel` class and sets its `priority` field. "Fail soft" is the point: a mod that cannot find its target logs one clear line and does nothing, instead of throwing during load.

> **Trap: Patches run twice**
>
> **Cause.** [MelonLoader](https://github.com/LavaGang/MelonLoader) already applies a `MelonMod`'s `[HarmonyPatch]` classes. A mod that also calls `PatchAll` in `OnInitializeMelon` applies them a second time. A third-party mod sent a network header twice per message this way.
>
> **Rule.** Use attribute patches or manual patches for a given class, never both, or make the patch body idempotent.
>
> **Check.** `Harmony.GetPatchInfo(target)` lists your id once; a wire log shows no duplicated bytes.

### Compile traps in the patch API

- The five-argument `Patch(original, prefix, postfix, transpiler, finalizer)` overload is marked `[Obsolete(..., true)]` in the game's [HarmonyX](https://github.com/BepInEx/HarmonyX), so it is error CS0619. Pass all six arguments (the sixth, the IL manipulator, is `null`) or use named arguments as above.
- `UnpatchAll(string)` is also an obsolete compile error. Use `UnpatchID` or `UnpatchSelf`.
- Spell `HarmonyLib.Harmony` in full: the game's references carry a `Harmony` namespace and a bare `Harmony` is CS0118. Inside a `MelonMod` subclass, write `HarmonyLib.Priority.First`, because `Priority` resolves to [MelonLoader](https://github.com/LavaGang/MelonLoader)'s int property.

## Finding the right method

Most patch failures are a wrong target, and a wrong target is often silent. The habits that prevent it:

**Resolve against the real assembly.** Read the member in the decompile before you patch it (see Reverse engineering the game (see `setup/reverse-engineering.md`)). Names that sound right are not evidence: `ChunkPrefabPointer.OnPointerSpawned` does not exist; the real chunk spawn seam is the setter `Alta.Chunks.ChunkPrefabPointer+PointerInstance.set_Spawned`, assigned from the private static `ChunkPrefabPointer.LoadNext`.

**Pass parameter types for anything overloaded.** `OptimizationManager.Run` has a `public Run()` and a private `Run(IPlayer)`. An unqualified `AccessTools.Method(t, "Run")` throws `AmbiguousMatchException` internally; Harmony 2.x happens to catch it and retry with an empty signature, so it lands on the right method by luck. Pass `new Type[0]` explicitly and stop depending on an exception path. When the target is found by name with no assembly reference, the shape is `AccessTools.TypeByName("kcp2k.KcpClientConnection")` then `AccessTools.DeclaredMethod(type, "RawSend", new[] { typeof(byte[]), typeof(int) })`.

**Use the accessor helpers for properties.** `AccessTools.PropertyGetter(typeof(PlayerAdjustableHeightFixerSettings), "Height")` returns the getter `get_Height`. A mod that offsets the player's view height patches exactly that, because it is the only reader that matters (below).

**Patch the method that is declared where the call lands.** A virtual call dispatches to the subclass override, so a patch on the base method does not see calls to an override. To cover every override of a server-side `Check`, resolve each target type by name and patch only the `Check` declared on it:

```csharp
foreach (MethodInfo mi in t.GetMethods(BindingFlags.Instance | BindingFlags.Public | BindingFlags.NonPublic))
    if (mi.Name == "Check" && mi.DeclaringType == t) harmony.Patch(mi, new HarmonyMethod(prefix));
```

**Check what the type does before you bind to it.** `GrassClump` sounds like grass and is a harvestable buried pickup. Find who constructs and references a type before you patch or hide it.

## Hook parameters bind by name

Harmony matches your hook's parameters to the original's by name, not by position.

> **Trap: IL Compile Error (unknown location) and nothing else**
>
> **Cause.** A hook parameter name that differs from the original's. A postfix `Connected(Connection c)` on `ConnectToServerUtility.SetupConnectionToServer` fails this way; the game's parameter is called `connection`.
>
> **Rule.** Copy the original parameter names exactly from the decompile.
>
> **Check.** The patch applies and `GetPatchInfo` lists it.

The special names this project relies on: `__instance` (the object), `__result` (the return value, `ref` to change it), `__exception` (in a finalizer) and `__state` (passed from a prefix to its postfix; a smelting mod used one shared postfix with `__state`). For a method returning a `Task` of a type you cannot name (protected or internal), [HarmonyX](https://github.com/BepInEx/HarmonyX) accepts `ref object __result`, on both the game's Mono and the desktop runtime.

### Exact signatures for reflected delegates

The same strictness applies outside Harmony. When a mod subscribes to a game event by reflection, Mono does not forgive a "compatible" handler.

> **Trap: Subscribed to a game event, never called, no error**
>
> **Cause.** Under the game's Mono, a handler bound with a relaxed signature (compatible parameter types, but not exactly the event's delegate type and parameter types) fails silently. The subscription appears to succeed and the handler never runs. [DiscordNotifier](https://github.com/Nyx12012/Discord-Notifier) hit this and now builds every game event delegate by exact signature.
>
> **Rule.** Build the delegate with exactly the event's delegate type and its exact parameter types, and assert in a boot self-check that the subscription is in place. One way to do that is `Delegate.CreateDelegate(eventInfo.EventHandlerType, ...)` against a method whose signature matches; the sources record the rule, not this exact call.
>
> **Check.** Fire the event once on a test server and log receipt.

## Prefixes

A prefix runs before the original. Returning `false` skips the original; setting `__result` supplies its return value. The uses that worked: answering a dead web call locally (`RefreshLoginAsync`, `GetPublicIpAddressAsync` and the others on MelonLoader on this game (see `client/melonloader-on-att.md`)), gating a method off while a flag is set, redirecting a page switch, and making a native button do something else.

The gate shape, for suspending the game's dynamic quality scaler:

```csharp
public static bool Suspended;
public static bool Gate() { return !Suspended; }

Type om = AccessTools.TypeByName("OptimizationManager");
MethodInfo run = AccessTools.Method(om, "Run", new Type[0]);
HarmonyMethod gate = new HarmonyMethod(typeof(QualityGate), "Gate");
h.Patch(run, prefix: gate);
h.Patch(AccessTools.Method(om, "UpdatePosition"), prefix: gate);

Suspended = false;
run.Invoke(inst, null);
```

Both entry points need the gate, because `OptimizationManager` is subscribed to `PositionChanged` and restarts itself through `UpdatePosition` even after `Stop()`. To resume, flip the gate off before calling `Run()`, or your own gate blocks the restart.

> **Trap: Your prefix decided, and the result is still wrong**
>
> **Cause.** A prefix returning `false` does not reliably stop other prefixes on the same target in this Harmony build. Two prefixes ran and the last one to write `__result` won. Seen live on the server: an auth prefix logged that it admitted a request and the request still failed about a millisecond later, because another mod's prefix overwrote the verdict. `Priority.First` buys ordering, not the verdict.
>
> **Rule.** Own a final verdict with a postfix: it runs after every prefix and after the original. Stash the prefix's decision in a `[ThreadStatic]` field and re-assert it in the postfix, only for cases you positively identified as yours, so other mods' cases keep their own verdict. At startup, walk `Harmony.GetPatchInfo(target)` and warn if a foreign prefix outranks yours.
>
> **Check.** Timestamped log lines from both patches around one call; the postfix line is last.

> **Rule: Wrap hook bodies and fall through to vanilla**
>
> A throw inside a prefix propagates into the game's own flow, so a bug in your hook breaks the native feature for every player. Wrap the body in try/catch and return `true` (run the original) on any exception. Degrade your feature, never the game. Guard against your own re-entry with a `[ThreadStatic]` flag.

## Postfixes

A postfix runs after the original and can read or replace `__result`. Two client cases show why a postfix is often the more robust choice.

**Re-asserting state the game keeps resetting.** `QuickAccessMenuBubble.UpdateActive()` reassigns `bubbleRenderer.sharedMaterial` from its own serialized fields every time it runs. A postfix on it always wins, so wheel skinning by postfix is safe: read the material the native code just assigned and hang a tinted clone of it (cached by instance id). Likewise `QuickAccessMenuBubble.UpdateContent` calls `UpdateActive(content.IsValid)`, so a toggle bubble never lights from `IsActive`; a postfix on `UpdateContent` reads the private `content` field and re-invokes the private `UpdateActive(bool)` with the real state, resolved with `AccessTools.Method(typeof(QuickAccessMenuBubble), "UpdateActive", new[] { typeof(bool) })`. Details on Quick access bubbles (see `client/quick-access-bubbles.md`).

**Patching the single reader.** To move the player's view up or down, postfix one getter:

```csharp
MethodInfo height = AccessTools.PropertyGetter(typeof(PlayerAdjustableHeightFixerSettings), "Height");
h.Patch(height, postfix: new HarmonyMethod(typeof(HeightOffset).GetMethod("AddOffset", BindingFlags.Public | BindingFlags.Static)));
```

The only reader of that getter is `PlayerHeightFixer.OnPreCull`, so one postfix moves the head and the hands together. Find the single reader first and patch there, rather than chasing every consumer. Built, not run.

> **Trap: A postfix that never runs when the original throws**
>
> **Cause.** A postfix is skipped when the patched method throws. A lock taken in a prefix and released in a postfix was held forever after one exception.
>
> **Rule.** Bracket anything that can throw with a prefix and a finalizer, never a prefix and a postfix.
>
> **Check.** Force the target to throw and confirm the cleanup ran.

## Finalizers

A finalizer runs whether the original returned or threw, receives the exception as `__exception`, and returns the exception to rethrow or `null` to swallow it. Two patterns.

**Temporary change with guaranteed restore.** [ModBubbles](https://github.com/Nyx12012/-Client-Mod-ModBubbles) hides bubbles for one wheel open without mutating any other mod's state. A `Priority.Last` prefix on `QuickAccessMenuController.Activate` writes a filtered array into the private `quickAccessMenus` field; a `Priority.First` finalizer on the same method writes the full array back and returns `__exception`. `Activate()` is the only reader of that field, so nothing of the game or another mod is changed for good, even if `Activate` throws. This is the released 1.0.0.

**Turning one specific fatal exception into a handled one.** A finalizer on `kcp2k.KcpClientConnection.RawSend(byte[], int)`, found by name, can swallow only "send queue full" socket errors. In C# 5:

```csharp
static Exception Finalizer(Exception __exception)
{
    SocketException socket = __exception as SocketException;
    if (socket == null || !IsSendQueueFull(socket)) return __exception;
    Interlocked.Increment(ref dropped);
    return null;
}
```

`IsSendQueueFull` matches `SocketError.NoBufferSpaceAvailable` and `SocketError.WouldBlock` (error codes 10055 and 10035). Everything else is rethrown untouched. Verified on a local test server.

## Transpilers

None of this project's mods use a transpiler, and no source in this handbook records one working or failing on this build. Every behaviour change so far was reachable with a prefix, postfix or finalizer on the right method, usually after a better search for the single reader or the declaring override. If you reach for a transpiler, treat it as unproven here, prove it with a call counter (below), and know that IL edits do not carry to the Quest build at all.

## Patching generics and small methods

### Never patch a method on a generic class under Mono

> **Trap: Patches on Foo of A, Foo of B and Foo of C all report applied, and one body runs for every T**
>
> **Cause.** Mono shares one native method body across the reference-type instantiations of a generic class, so the last detour wins for all of them, with the wrong `T`. `GetPatchInfo` still reports every closed type as patched. On the server this broke every join on [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.1: three postfixes on `ServerConfigFile<T>.ReadFromFile` for three different `T` landed on one body, and the users read stored the wrong type.
>
> **Rule.** Never patch a method declared on a generic class (`ServerConfigFile<T>`, `HashedGeneralValue<T>`, `GeneratedPageProvider<T>`). Call it by reflection instead, or patch a non-generic subclass's own override.
>
> **Check.** Exercise every instantiation after patching, not only one.

### Small methods and inlining

Mono's JIT can inline very small methods into their callers, and a patch on a method that was inlined never runs from those call sites. The working figure is Mono's 20-byte IL inline limit. `LiquidData.get_TintedLiquidColor`, the source of every liquid's colour, is 23 bytes of IL, just over that limit; a postfix there should count its calls, so an inlined target shows up as zero calls instead of as a mystery. The 20-byte figure was not measured on this game, so this is a design precaution (research only), not a measured result. For any short getter or one-line method, count calls in your hook and report the count in your self-check; prefer patching a larger caller when the target is tiny.

On Quest the equivalent rule is harsher (never hook an IL2CPP method under 16 bytes); see Harmony on Quest (see `quest/harmony-on-quest.md`).

## Patch timing

When a patch is applied decides what it can catch and whether it can break the process.

- [MelonLoader](https://github.com/LavaGang/MelonLoader) loads every mod DLL, then runs `OnInitializeMelon` for each, during "Loading Mods", before any scene. A patch applied there catches the first call of a scene MonoBehaviour's `Start`.
- [TavernLib](https://github.com/ModdingTavern/TavernLib) is a plugin and may patch after your init. If you need to inspect or remove one of its patches, check again on `GameModeManager.ModeChanged`.
- To patch on the first frame instead, use the `Prepare()` bootstrap on MelonLoader on this game (see `client/melonloader-on-att.md`).

> **Trap: A server logs nothing and never loads the scene after a plugin update**
>
> **Cause.** Attribute patches in a `MelonPlugin` are applied when the plugin loads, before Unity registers its native calls. Patching JIT-compiles the target, and an engine call it reaches (`Component.get_transform`) stays `MissingMethodException` for the whole process. Seen on the server with a [TavernLib](https://github.com/ModdingTavern/TavernLib) build.
>
> **Rule.** Apply patches on game methods that reach Unity in `OnLateInitializeMelon` with `harmony.Patch(...)`, with no class-level `[HarmonyPatch]` (a `PatchAll` would take it early). Console-only targets were fine at load. Server mod timing is covered on Anatomy of a server mod (see `server/server-mod-anatomy.md`).
>
> **Check.** The server reaches its scene load log line.

### Testing patches outside the game

Patching a method that contains Unity internal calls throws "ECall methods must be packaged into a system module" on the desktop .NET runtime, but works on Mono. [HarmonyX](https://github.com/BepInEx/HarmonyX) on the desktop runtime could not apply the `SettingsPanel.Start` patch for that reason. Members touching protected game members can also throw `MethodAccessException` on the desktop runtime where Mono allows them. So an offline probe that applies patches must run under Mono, and desktop Mono can segfault after the probe's `Main` returns: judge the run by its own self-check line, not its exit code.

## Proving a patch is in place

"`Patch` did not throw" is not the same claim as "this method is patched". Ask Harmony:

```csharp
harmony.Patch(target, prefix, postfix, null, finalizer, null);
if (!IsPatchedByUs(target)) { _log.Error("reported no patch after applying one."); return 0; }

static bool IsPatchedByUs(MethodBase target)
{
    Patches info = HarmonyLib.Harmony.GetPatchInfo(target);
    return info != null && (Owns(info.Prefixes) || Owns(info.Postfixes) || Owns(info.Finalizers));
}
```

`Owns` compares each `Patch.owner` with your Harmony id. Report the result to a boot self-check as `N/N patches applied`, with any shortfall a `FAIL` line. This is necessary but not sufficient: on a generic class `GetPatchInfo` lies, and on an inlined method it reports a patch that never runs. A call counter in the hook, printed in the self-check, closes both gaps.

A patch class that picks its targets in `TargetMethods()` (or by object or method name) can quietly match nothing after a game update, and the mod then loads and logs normally while doing nothing. Our survey of community flatscreen and admin mods found that failure shape in mods bound by name. Log how many methods `TargetMethods()` returned and treat zero as a failure; prefer binding to game types over names.

> **Check: A patch is really working**
>
> 1. `GetPatchInfo` lists your id on the target.
> 2. A call counter in the hook is above zero after the feature was exercised.
> 3. The visible effect happens in game, and stops when the mod is disabled.

## When Harmony is the wrong tool

- A mod that only needs a public event or list may need no patch at all. A server mod can follow connections with no Harmony: `ISocket` exposes `ConnectionCreated`, `SocketDestroyed` and `Connections` through `Alta.Networking.Socket.Current`. On the client, one postfix on `ConnectToServerUtility.SetupConnectionToServer` is enough. See Custom network messages (see `server/custom-messages.md`).
- [TavernLib](https://github.com/ModdingTavern/TavernLib) uses a MonoMod `Hook`, not Harmony, on `SelectionCommandModule.FindObjects`, because a Harmony patch did not work there. If a correct Harmony patch on a correct target still does nothing, a MonoMod detour is the fallback with precedent.
- Some multicast seams want a subscriber, not a patch. `SmoothLocomotion.MovementOverride` is a `Delegate.Combine` multicast where every subscriber runs and the last one's `bool` wins. A mod that adds its own delegate there must keep the earlier subscribers' answer (for swimming, return `climbing || swimming`, since the climber registers first) and should verify in its self-check that its delegate is last in the invocation list.

## Patch targets and the kind that fits

| Target | Kind | Why that kind |
|---|---|---|
| `QuickAccessMenuController.InitializeControllerExtension` | First prefix + Last postfix | Note the game's own entries before anyone appends; note the bubble prefab after |
| `QuickAccessMenuController.Activate` | Last prefix + First finalizer | Change the array for one open, always restore |
| `QuickAccessMenuController.InitializeControllerExtension` | Postfix | Append a root bubble without altering shared assets |
| `QuickAccessMenuBubble.UpdateContent` | Postfix | Re-invoke `UpdateActive(bool)` with the toggle's real state |
| `OptimizationManager.Run()`, `UpdatePosition` | Prefix gates | Suspend the auto-scaler while a setting is held |
| `ChunkPrefabPointer+PointerInstance.set_Spawned` | Postfix | Catch streamed chunk content (filter the null on unload) |
| `PlayerAdjustableHeightFixerSettings.get_Height` | Postfix | One reader moves head and hands |
| `LiquidData.get_TintedLiquidColor` | Postfix | Recolour every liquid at the source |
| `PlayerInput.SetPlatformController` | Postfix | Re-wrap the input controller whenever the game re-assigns it |
| `GameModeManager.CheckQuitKeyDuration`, `CameraStabelizer.StabelizeCamera` | Prefix (skip) | Hard-coded keys that a keyboard player hits by accident |
| `ReturnToMainMenuAction.LetGoValid` | Prefix (replace) | Own the leave sequence so the dead login call cannot black the screen |
| `KcpClientConnection.RawSend(byte[], int)` | Finalizer | Swallow one specific exception in code we do not own |

Proof levels differ. Verified live or on a local test server: the root bubble postfix on the wheel, the leave orb replacement in [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials), and the `RawSend` finalizer. Verified live at the main menu: the flatscreen input patches on `SetPlatformController` and the quit and stabiliser keys. Built, not run: the height getter postfix and the liquid colour postfix. More traps of this kind are on Client mods and VR (see `traps/client-mods-and-vr.md`) and Platform and networking dead ends (see `traps/dead-ends/platform-and-networking.md`).


---

# VR input, hands and movement

File: `client/vr-input-and-hands.md`

Reading the controllers and working with the player's hands and body.

This page is about the player as a client mod sees them: how input reaches the game, which input channels are real and which are dead, the XR settings and cameras that bite, the hand objects and bones, grabbing and docking, anchoring things to a hand or the head, and the hooks into locomotion and height. It assumes the mod shape on MelonLoader on this game (see `client/melonloader-on-att.md`) and the patching rules on Harmony patterns that work (see `client/harmony-patterns.md`). Everything here is the PC client; the Quest build differs, see The Quest build (see `quest/the-quest-build.md`).

## Legacy input is dead

`UnityEngine.Input` throws on this build. The game switched active input handling to the Input System package, so every legacy call raises:

```
You are trying to read Input using the UnityEngine.Input class, but you have
switched active Input handling to Input System package in Player Settings.
```

The consequences, all of them:

- `Input.GetKeyDown(...)` can never fire. F1, F3, F4, F5 and F12 hotkeys written that way are dead. It is not a window focus problem and alt-tabbing does not fix it.
- A native class that still calls legacy input is not proof that it works. Keybinds written on that belief are silent no-ops, and nothing in the log says so unless you catch the throw.
- A mod whose only panic button is a key has no panic button.

> **Rule: Every action must be reachable from an in-game surface**
>
> Put controls on the quick access wheel or the tablet (In-game UI surfaces (see `client/ui-surfaces.md`)). Keys are a convenience for flatscreen and desktop use, never the only way in.

If you keep a legacy key handler at all, wrap it so the first throw disables it for the session and says so once:

```csharp
void Keys()
{
    if (_inputDead) return;
    try { if (Down(KeyPanic)) Panic(); }
    catch (Exception e)
    {
        _inputDead = true;
        MelonLogger.Warning("legacy Input threw; hotkeys disabled for this session, "
               + "config and wheel still work: " + e.Message);
    }
}
```

The real fix is the Input System package, which is right there: `Unity.InputSystem.dll` is in `Managed\`, so a build that references the whole folder already has it. The call shape is:

```csharp
using UnityEngine.InputSystem;

if (Keyboard.current != null && Keyboard.current[Key.F1].wasPressedThisFrame) Toggle();
Mouse m = Mouse.current;
```

This is verified live: a client mod ported from legacy input to `Keyboard.current` and `Mouse.current` worked in game, and community mods read keys the same way. In a headset the keyboard is still out of reach, so the rule above stands.

> **Check: Keys really work**
>
> Search the [MelonLoader](https://github.com/LavaGang/MelonLoader) log for `legacy Input threw`. Then press the key in game with the window focused and watch for the action's own log line.

## The controller channels, measured

A 33-minute live dump (3,758 samples, both hands, sampled once a second per hand through `PlayerController.Current` -> `LeftController` / `RightController` -> `PlayerInput` -> `RawInput`) settled which raw channels carry a signal:

| Channel | Finding |
|---|---|
| `HasSwipe` | True 0 times in 3,758 samples. The swipe channel never fires |
| `SwipeMotion` | `(0, 0)` in 3,758 of 3,758 samples |
| `Gestures` | Byte-identical to `SmoothLocomotion` in every nonzero sample: an alias of the locomotion stick, not its own channel |
| `GrabStrength` | Pinned at `1` on both hands at all times. Useless |
| `GrabAxis` | The real grab signal: an analog 0..1 axis with 42 distinct values. It rails (3,119 samples at exactly 0, 599 at exactly 1) with about 40 analog values in between |
| `SecondaryAxis` | Always 0 |
| `SmoothRotationSpeed` | Strongly left-dominant, not left-only: 299 nonzero left samples, 40 right. Tracks locomotion |

What follows from it:

- Threshold `GrabAxis`; never test `== 1`, or you miss partial grips.
- Read `SmoothRotationSpeed` on both hands; skipping the right drops about 12% of the signal.
- A gesture trigger built on these channels either never fires (swipe) or collides with movement (`Gestures` is the stick).

> **Dead end: Gesture triggers on the raw input channels**
>
> The swipe channel is dead and the gesture channel is the locomotion stick. The wheel is the trigger. A gesture would have to be built on the hand transform's own velocity instead of these channels; no such gesture is verified, so treat it as research only.

### Where input enters the game

`PlayerInput` holds a platform device controller, and that slot is the clean seam for feeding input of your own. Install one with `PlayerInput.SetPlatformController(...)`, passing your own `DeviceInputController` subclass (like the game's own flycam controller) that wraps the original, so the game does its own edge detection. A postfix on `PlayerInput.SetPlatformController` re-wraps whenever the game assigns a controller again. One-shot buttons are consumed on read in `PopulateInput`. This route is proven only at the main menu. The older alternative, vetoing pose writes with prefixes on `OpenXRInputController.UpdatePosition` and `CameraStabelizer.StabelizeCamera` (the game's spelling) and writing `PlayerInput.TargetTransform` and `RawInput` by reflection every frame, has no edge detection and fights the game. If you do puppet `RawInput` directly (`Velocity`, `GrabAxis`, the `Grab`, `HardGrab`, `Teleport` and `MetaMenu` buttons), finish by calling the instance method `Event(playerInput)` on each button's `InputSource`, and raise events only when its `IsChanged` is set, the way `ControllerInput.SetAndCallEvents` does, not every frame (from the decompile, research only). Flatscreen use is covered on Flatscreen play and the flycam (see `client/flatscreen-and-flycam.md`).

## XR pitfalls

### Render scale below 1.0 breaks the view

> **Trap: Zoomed, cropped view in the headset after a render scale change**
>
> **Cause.** With `XRSettings.renderViewportScale` below 1.0 the game renders the sub-rectangle while the OpenVR compositor keeps sampling the full eye texture, so the sub-rectangle is stretched over the whole field of view. It does not even pay: at 0.7 (confirmed applied, read back as `0.69982`) the GPU time moved by 2.6% against a 2% noise floor in one measurement and went up 1.5% in another. A write of 0.9 left the view zoomed and cropped until the scale was restored.
>
> **Rule.** No mod may auto-drive `renderViewportScale`. Keep at most a manual setting, default off. Log every XR write loudly, never behind a verbose flag, in both directions including restores.
>
> **Check.** `eyeW` and `eyeH` and the visible field of view after the write.

`XRSettings.eyeTextureResolutionScale` is the other scale. It genuinely reallocates the eye textures, with a visible hitch every time it changes. It is a benchmark-only setting for calibrating GPU timings; never leave it on.

### There is no main camera

> **Trap: Camera-relative code does nothing, or follows the wrong camera**
>
> **Cause.** Nothing is tagged `MainCamera`, so `Camera.main` is null. A live dump found 24 cameras. A fallback to `Camera.allCameras[0]` returns `FallbackCamera` (culling mask 0, disabled) or a spyglass scope.
>
> **Rule.** Use `PlayerController.Current.Camera` (`PlayerController` is in the global namespace; `Current` is a public static property; `Camera` is `public Camera Camera => playerCamera`). Fall back to the highest-`depth` camera with `stereoEnabled == true`.
>
> **Check.** Log the name of the camera you resolved.

The cameras you will meet:

| Camera | Notes |
|---|---|
| `.../Height Fixer/VR Head (eye)` | The eye. Stereo, depth 0, fov 97.48, near 0.1, far 2200, cullingMask `0xFFFDFFFF`, `depthTextureMode` Depth, nonzero `layerCullDistances` (layer 0 at 100 m), `layerCullSpherical` true |
| `View Points/Overview Camera` | Non-stereo, fov 110, renders every frame in town |
| `FallbackCamera` | Disabled, depth -100, culling mask 0, `DontDestroyOnLoad`. What `allCameras[0]` hands you |
| `Stabelized VR Camera` | Disabled, non-stereo, 1920x1080 (the spelling is the game's) |
| `SpyGlass/SpyglassScope/Camera` | Stereo, depth 1, enabled but inactive in the hierarchy |

On the desktop the window mirrors the left eye (`gameViewRenderMode = LeftEye`).

### The compositor owns the frame lock

`QualitySettings.vSyncCount` is 0 while frames pace at about 71.5 fps against `XRDevice.refreshRate = 72`: the lock is the OpenVR compositor. Do not read `vSyncCount` as evidence of anything. `Application.targetFrameRate` is -1, the desktop mirror is 1920x1080 at 60, and the eye texture is 2232 x 2292 per eye at scale 1.0. What this means for performance work is on Graphics levers and performance (see `client/graphics-and-performance.md`).

### Detecting a headset

`XRDevice.isPresent` is an obsolete-as-error member on this Unity version and will not compile. Check `XRSettings.isDeviceActive`, or whether an XR display subsystem is running; a flatscreen mod can use the same test to stay asleep when a headset is present. `XRSettings` and `XRStats` live in `UnityEngine.VRModule.dll`, not `UnityEngine.XRModule.dll`.

## The player and the hands

The local player is `PlayerController.Current`, null in the main menu and nulled on destroy. Its two hands are `PlayerController.Current.LeftController` and `.RightController`. Each controller carries an `Interactor`, and what the hand is holding is `controller.Interactor.InteractingWith`, which you cast to `Pickup` for an item.

Two controllers exist, one per hand, and anything that initialises per controller (the quick access wheel is the main case) runs twice. Guard on `ctrl.PlayerController.IsLocalPlayer`, because remote players' rigs exist on your client too.

### Hand bones

The skeleton hangs off `Alta.Character.MasterHand`, which is not in the global namespace. It sits on the same GameObject as `Controller` and `Hand`:

```csharp
Alta.Character.MasterHand mh = ctrl.GetComponent<Alta.Character.MasterHand>();
Transform wrist = mh.MasterHandRoot;
Transform[] f = Alta.Character.MasterHand.GetFingerBonesFromRoot(mh.MasterHandRoot);
```

`MasterHandRoot` is `wrist_L_jnt` or `wrist_R_jnt`. `GetFingerBonesFromRoot` returns `[thumb, index, middle, ring, little]` (the child index map is `{4, 0, 2, 3, 1}`). Check the order by bone name (`thumb`, `middle`) instead of trusting the indices, and keep a fallback that finds `wrist_L_jnt` / `wrist_R_jnt` and their `thumbroot`, `middleroot` and `indexroot` children by name. Log which tier bound. The fingertip is the index root, then `GetChild(0)` twice (`index_01`, `index_02`), guarding each hop with `childCount`.

### A palm frame, and why its sign needs a headset

A palm frame derived from bones is stable from the first try. It may also come out mirrored, sitting on the back of the hand in every pose, and nothing offline can tell you.

```csharp
Vector3 m = f[2].position - w;
Vector3 t = f[0].position - w;
Vector3 n = isRightHand ? Vector3.Cross(m, t) : Vector3.Cross(t, m);
```

Here `w` is the wrist position. Centre is the wrist plus half of the wrist-to-middle vector, the normal is the cross product above (order swapped on the right hand), and the tangent is the normalised middle vector. This frame is verified live. Getting the cross order wrong mirrors the frame on both hands, which only a headset shows. Locking a skyward local axis of the wrist IK target instead is a dead end: it locks onto the wrong axis again and again. Budget one headset check for the sign of any bone-derived frame.

### Anchoring things to a hand or the head

> **Rule: Do not parent to the rig: pose your own root every frame**
>
> The game rebuilds the player rig on respawn, and anything parented to it dies with it. Keep your own root (`DontDestroyOnLoad` if it must survive scene loads), write its position and rotation from the hand or camera transform every frame, and animate a child, never the root.

For a hand, float the effect about 0.07 m off the palm along the normal and spin a child. For the head, a readout rides the eye camera without being parented to it:

```csharp
Transform t = cam.transform;
_root.transform.position = t.position + t.forward * 0.6f - t.up * 0.22f - t.right * 0.20f;
_root.transform.rotation = t.rotation;
```

Refresh the text a few times a second (4 Hz is enough), not every frame, and guard every text assignment because setting text is not free. World-anchored panels should face the head but stay fixed in the world, never head-locked, for comfort. More on HUD, map overlays and nameplates (see `client/hud-and-overlays.md`) and, for bone-anchored effects, Circles and procedural art (see `systems/magic/circles-and-procedural-art.md`).

The game itself has a per-hand light, `LightHands : ControllerExtension`, which rides both in-world hand rigs with modes Off, Strong (white, range 100) and Flickering (candle, range 10), and which a client mod can drive per hand.

## Grabbing, interacting and docking

- What a hand holds is `controller.Interactor.InteractingWith` (above); read it there rather than tracking grabs yourself.
- Grab Assist skips items moving faster than 0.1 m/s (`GrabAssistController.GetPickupTargetScore`). This comes from the decompile.
- If you read a stack cap, read the vanilla value from Settings, not from the getter, because another mod patches the getter to 10000.

> **Rule: Grabs and docks are client requests: the server must check them**
>
> A grab or a dock is a request from the client. A server that wants to protect what players hold and wear needs a server-side check. See Server trust (see `hosting/server-trust.md`).

Health is synced and `HealthObject.HealthChanged` fires on clients, so health bars and damage numbers can be client-only. `HealthObject` also sits on trees and resources, so filter before you decorate "players". Damage itself is server-only (`ReceiveDamage`), so a client-side damage or protection toggle does nothing on a remote server.

## Movement and locomotion hooks

Movement is client-authoritative: the client moves the player and the server sees the result. That is why a server cannot trust speed and why a speed check needs care (below).

The hooks that have been used or read:

- **Speed.** A server that cares about speed has to measure it itself, from positions over time (below).
- **Movement override.** `SmoothLocomotion.MovementOverride` is a `Delegate.Combine` multicast: every subscriber runs and the last one's `bool` wins. The climber registers first. A mod that adds its own delegate (for swimming, one returning `climbing || swimming`) should check at start that its delegate is last.
- **Falling.** `TreatAsGrounded` only resets `fallFromHeight`. A swimming mod that wants a drop into deep water not to hurt also has to prefix `TryApplyFallDamage` on the client, and that needs no server half. A server therefore cannot rely on fall damage having been applied.
- **Water.** The water seams are `DepthCheckLocoCheck.EnterDepth` and `LeaveDepth`; that class's private fields are `shallowActions`, `deepActions`, `isRaycasting`, `raycastHeight`, `raycastMask`, `minDepth`, `heightModifierForDepth` and `teleportBlock`. `SendToSafetyLocoAction.Begin` teleports only `IsLocalPlayer`, so water work needs no server half.
- **The infinite-fall rescue.** It runs on the client (`SmoothLocomotion.CheckForInfiniteFall` calling `MoveToSafety`), so a server cannot count on it. A second, server-side rescue respawns a player who is outside every chunk box (cave layers are 15 m slabs); that one is the only rescue a server controls.
- **Stick walking without a headset.** `SmoothLocomotion.SetEnableController(true)`. `IsProvidingPosition` is hard-coded true, so no headset is needed.
- **Feet.** `PlayerController.PlayerFeetPosition` is the anchor for effects at the player's feet.

Swimming and scale as worked experiments are on Movement experiments (see `client/movement-experiments.md`).

### The measured movement envelope

From raw position and time deltas in a live session:

| Mode | Speed |
|---|---|
| Standing | 0.00 m/s (median) |
| Walk | about 2.84 m/s (90th percentile) |
| Run (dominant bin) | 3.5 to 4.0 m/s |
| Sprint (clean cluster) | 6.0 to 6.5 m/s |
| 7 to 20 m/s | 2 to 3 samples, effectively empty |
| True teleport | one sample, about 152 to 164 m/s (18.20 m in 0.120 s) |

Vertical: up to about +5.7 m/s (the jump impulse), down to about -9.3 m/s (a short drop, not terminal velocity).

> **Trap: Sprints read as 20 to 31 m/s**
>
> **Cause.** The sampled player transform moves in steps of about 0.45 s: it stands still for 3 or 4 samples, then jumps 2.2 to 2.7 m. Each sample in the 20 to 31 m/s band is one row between zeros, and averaged over the step it is 5 to 6 m/s, a sprint. Bursts of 40 m/s and more over a few consecutive samples come from the same artifact.
>
> **Rule.** Measure speed over a window of at least 0.5 s, or from the locomotion body rather than the root, or a check flags every sprint. Do not hard-code any of the decimals above; re-derive them from your own log. Also discard any probe maximum that equals its own cutoff (one probe reported `maxSpeed=24.89` because it dropped everything over 25 m/s as a teleport).
>
> **Check.** Plot position over time before choosing a threshold.

## Height, scale and controller offsets

The player's head height is written by `PlayerHeightFixer.OnPreCull`, which reads `PlayerAdjustableHeightFixerSettings.Height`. A postfix on that getter can add an offset in metres; for offsets beyond the stock range, widen the local `PlayerHeightFixer`'s private `minHeight` / `maxHeight` (stock 0.5 / 2.5), for example to 0.3 / 4, while an offset is active. `ActualHeightFix` also moves the hands, through the SteamVR and OpenXR `UpdatePosition` paths and `PlayerInput.PositionPostProcessor`, so one patch shifts head and hands together. The head reaches other players through `copyTo` = Remote Head (a local NetworkTransform, up to 10 m), so every viewer sees the offset; body and hands keep their real size. The game's own Height Assist steps are -0.5, -0.2, 0, 0.2 and 0.5. This height offset approach is built, not run.

> **Dead end: Making other players see you scaled**
>
> Player scale is never networked. All four NetworkTransforms on `VR Player Character New` (prefab 49582: Remote Head, both hands, Body) have `isIncludingScale = 0`, the root has no NetworkTransform, `wacky inputscale` is a no-op, and `PlayerCharacter.ScaleChanged` is never raised. Avatars are legless, so a low head already reads as a small player: move head and hands instead. A rare true miniature after a teleport has been seen and is unexplained (research lead: the entity gets a scaled `ChunkingParent`).

Custom controller offsets (shifting where the hands sit relative to the tracked controllers, for a different controller model or grip angle) are not known to have been built. The seams that exist are the ones above: `PlayerInput.PositionPostProcessor` and the platform `UpdatePosition` paths (`OpenXRInputController.UpdatePosition`) that `ActualHeightFix` already goes through, and the `SetPlatformController` slot for replacing the input device wholesale. Treat any offset design as research only, and note one trap from the flatscreen work: `VRTrackedDevice.UpdatePosition` writes only when a headset pose exists, so anything parented to the rig without a headset sits at the floor.

## What goes wrong, in one list

- Keybinds through `UnityEngine.Input`: never fire.
- `Camera.main`: null. `Camera.allCameras[0]`: the wrong camera.
- `renderViewportScale` below 1.0: zoomed and cropped view.
- `GrabAxis == 1`: misses partial grips. `GrabStrength`: always 1.
- Swipe and gesture channels: dead or aliased to the stick.
- A bone-derived frame: sign unknowable until a headset round.
- Anything parented to the rig: dies on respawn.
- Wheel and controller setup: runs in the main menu and once per hand.
- Client-side speed numbers: sampled in 0.45 s steps.
- Client grabs and docks: requests the server must check itself.

The full list with causes and checks is on Client mods and VR (see `traps/client-mods-and-vr.md`), and the approaches that were tried and failed are on Client dead ends (see `traps/dead-ends/client.md`).


---

# What a server can and cannot add

File: `systems/custom-content-limits.md`

The hard wall on custom art, its exceptions, and what needs a client mod.

"Can my server add a new sword?" is the most common question a new modder asks, and the answer decides whether a feature is a server mod, a two-sided mod or impossible. This page draws the line exactly: why an unmodded client cannot be sent new art, the few channels that do reach it, what you can still build from the game's own parts, and what changes once players install a client mod, on PC and on Quest.

The rule of thumb that falls out of it: a server can change what the game *does* with the things it already ships, and it can recombine those things freely. It cannot give a stock client anything new to *look at*, with two small by-value exceptions.

## Why the server cannot push art

The game is Unity 2020.3.23f1 on the built-in deferred render pipeline (the world shader is `Hidden/Light Bouncing Model Deferred`; there is no URP or HDRP). Most shipped art is packed as Unity Addressables: a 3.3 MB `catalog.json` (Addressables 1.18.19) over 646 opaque, hash-named `.bundle` files under `<GAME_DIR>/A Township Tale_Data/StreamingAssets/aa/StandaloneWindows64`. The bundles are keyed by GUID and address and cannot be told apart by file name. Network prefabs themselves load from `Resources/Network Prefabs` (1,315 in `resources.assets`, 34 in `sharedassets0.assets`), not from the Addressables catalog.

A client can only render what is already inside its own install. There is no message, file transfer or asset channel of any kind that carries a model, texture, material, font or shader from the server to a client. When the server names a prefab, item or registry entry by a hash the client does not have, the client resolves it to nothing. This was established from the game files, and nothing found since has changed it.

So, for a player with nothing installed:

- custom item models, custom textures and brand-new prefabs cannot appear;
- custom item names cannot appear either, because the name lives in the client's copy of the item data;
- anything "custom" a server does wears a shipped prefab's look and name.

> **Dead end: Registering a new item on the server only**
>
> Author a new sword or creature, register it server-side, expect stock clients to render it. The client has no row for the new hash, so the spawn fails ("Spawn Failed" near the copy) or resolves to nothing. This is a wall, not a difficulty. Reuse shipped prefab hashes, use the by-value channels below, or require a client mod.

## The channels that do reach a stock client

Two pieces of visual data travel **by value**, so the stock client draws them with code it already has.

### Liquid colour and effects

Liquid contents are sent as data, not as an asset reference. A liquid's colour is four Unity floats (r, g, b and a, each 0..1) inside the liquid data, and the client colourises the liquid natively. Effects ride the same by-value data. That gives every stock player custom potion colours and custom potion effects with no client mod. Custom stews land in the same place, since a cooked stew's result is a custom liquid. Community custom potions render this way on stock clients, and hand-authored liquid strings spawn live (verified live); see save strings (see `systems/save-strings.md`) for the format and liquids, drinks and buff visuals (see `systems/liquids-and-effects.md`) for the effect side.

> **Trap: A custom potion renders pure white**
>
> **Cause.** The colour was authored as 0 to 255. Values over 1.0 do not error; every channel clamps to 1.0 on the client and the hue is lost.
>
> **Rule.** Author all four channels as 0..1 floats. When converting a 0 to 255 source, divide the whole RGB triplet by 255 together, never one channel alone. An alpha of 255 is 255 times over-saturated, not "opaque".
>
> **Check.** Decode the string and confirm every channel is at most 1.0 before spawning.

### Drawn pages of shipped pictograms

The page system (`Alta.Pages`) writes a page with no provider as provider 0, which serialises the literal glyph list by value. A server could therefore compose a book or paper page from the 434 shipped `Glyph_*` pictograms and a stock client would draw it. There is no alphabet among them: pictograms only. This is **research only**. It is read from the decompile, nothing in the shipped game ever creates a provider-0 page, and no live probe has confirmed it. The one probe that settles it: spawn a page, set a two-glyph provider-0 page server-side, and look at it with a stock client. Details are on books, pages and info boards (see `systems/books-and-boards.md`).

So far liquid tint is the one proven server-to-stock visual channel.

## What composing from shipped parts allows

Everything a stock client can render is still available to recombine. The game ships thousands of network prefabs, and `CanBeSpawnedThroughCommand` marks the ones the stock `spawn` command accepts (others can still be spawned from a save string or from a mod). That leaves a lot of room on a server with no client mod:

- **Structures and decor.** A save string describes a whole object tree: prefab, transform, components, child prefabs in slots. A structure is a list of save strings with positions. Every part is a shipped prefab, so every client sees it. Both halves (capture and spawn) are verified live. See save strings (see `systems/save-strings.md`) and spawning (see `server/spawning.md`).
- **Filled containers and potions.** Pouches with counts, potions with custom colours and effects, books in lecterns, moulds on racks.
- **Behaviour on existing data.** New stew recipes work for stock clients, because the pot's matcher walks the whole recipe registry and the result is a by-value liquid. A server-only [CookingLib](https://github.com/Nyx12012/CookingLib) stew was cooked in a stock cauldron and rendered on a stock flatscreen client on a local test server (verified), and the cauldron and bowl were still there after the mod was removed and the server restarted. Editing values inside entries the game already uses (a loot drop chance, a growth stage's duration, a population's rates) is also server-side data, with the caveats on registry injection (see `systems/registry-injection.md`).
- **Native displays.** Server messages to a player, Info Board text, the native teleport pads, touch stones that name the toucher. These are covered under messaging players (see `server/messaging-players.md`) and containers and fixtures (see `systems/containers-and-fixtures.md`).
- **Removing scenery.** `ModifiableStaticObject` and `DestroyableStaticObject` are saved natively and can be flipped from the server, so that change reaches stock clients. Hiding other static geometry needs a client mod. Merged statics cannot be moved at all: hide them and rebuild with prefabs.

What stays out of reach server-only: anything whose hash crosses the wire to a client that does not know it. That includes new item and prefab hashes, new deck recipes (a stock client near the deck throws, because the project stream reads its own piece array by a 16-bit recipe hash with no count prefix), new skill or tree slots (a blank orb or a null reference on the client), new cosmetics and custom enchantment entries. The general check is on registry injection (see `systems/registry-injection.md`).

> **Rule: Find the consumer before you write the feature**
>
> The game refuses quietly. Before building, find the code that consumes the value in the decompile and see which process runs it and what it sends to clients. A value only the server reads is free; a hash that reaches a client must exist on that client.

## What a client mod adds

For players who install a client mod, the art wall is gone. The cost is that the feature now needs that mod on every player who should see it, and usually on the server too.

**Textures and reskins.** A runtime `PNG -> Texture2D -> Material -> sharedMaterial` swap works with no bundle, no Addressables and no Unity editor: `ImageConversion.LoadImage` into a new `Texture2D`, a material on a shader the build already has, assigned to the renderer. It was verified on a local test server and on a PC client, first on a self-created quad and then as a look swap on cloned items. A community mod reskins world materials by name (strip Unity's `" (Instance)"` suffix first) and swaps `_MainTex` and `_EmissionMap`; emission is keyword-gated, so enable `_EMISSION` or the change renders as nothing. Mutate the shared material on purpose: a per-renderer clone repaints one rock and breaks batching. See lighting, post-processing and recolour (see `client/lighting-post-recolour.md`).

**Models.** Runtime mesh loading also needs no Unity editor. A small reader of your own can load binary glTF (`.glb`) and swap the look on a cloned shipped template (verified on a local test server). OBJ and FBX with PNG, JPG, TGA or BMP textures can also be parsed at runtime, far enough to replace a player's whole visible body (research only, from reading a community importer). Useful details from that importer: guard `MeshCollider` cooking above about 20,000 triangles, and set `renderQueue = 2000` so VR cameras do not drop the object as transparent. The full route is on from a Blender model to an item (see `systems/models-from-blender.md`).

**New items with their own numbers.** A new item is a clone of a shipped prefab registered under a new hash on the server and on every client, 1..65535 with unique low 16 bits. A loader can keep the template's colliders, impactors and docks so the item behaves natively, while only modded clients swap the look. Verified on a local test server: a clone registered on both sides spawned tinted and survived a restart and a rejoin. [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) is a public runtime library for this. See custom objects with packs (see `systems/object-packs.md`).

**AssetBundles.** Bundles built against the exact Unity 2020.3.23f1 editor load live (examples: [SyncLib](https://github.com/MrDuckTheFifth/SyncLib)'s example sphere, ExampleCustomSkills, [Metal Handle Moulds](https://github.com/CG-Nik/MetalHandleMoulds)). You only need one when a game *type* must be authored as a Unity asset, such as a `ProfessionSkill` ScriptableObject. Bundles cannot carry code.

**Skills, cosmetics, scenes.** A custom skill needs the mod on both sides ([CustomSkillsAPI](https://github.com/CG-Nik/CustomSkillsAPI) is the public precedent). A custom cosmetic must never enter the native outfit stream; the proven path is a separate skinned mesh wired to the player's bones over its own message, as [ArmorRestored](https://github.com/Nyx12012/ArmorRestored) does. A different world can be built on the shipped Tutorial scene with a client mod, and a player without the mod falls through an empty world. See hats and cosmetics (see `systems/hats-and-cosmetics.md`) and worlds and scenes (see `systems/worlds-and-scenes.md`).

**Far-visible landmarks (research only).** A spawned entity exists on a client only while the server has its chunk loaded for that player, so a tower you built is invisible from a distance. The design is a registry of stand-ins (prefab hash and position) pushed to modded clients, which copy the prefab's LOD0 mesh and renderer pairs with no colliders or scripts and hide the copy when the real entity is present. Clients can make the copies because `PrefabManager.RemoveAllMaterialsAndMeshesOnPrefabs` runs only on a headless server (called from `PrepareSpawnSetups` when `ApplicationManager.IsHeadless`): the dedicated server holds stripped templates, clients keep full ones. The stock lever is coarser: the server-only console command `quality dynamic-load-multiplier` (alias `dynamic-load-x`) scales every location chunk's load distance, overworld and caves, through `StreamingSettings.DynamicLoadDistanceMultiplier`.

**Visuals the server cannot touch.** `PlayerEffectManager` destroys itself on a headless server and every visual path under it is guarded by `!IsHeadless`, so buff glow and other effect visuals are client mod territory only.

> **Trap: Modded content seen by unmodded players**
>
> **Cause.** A client without the item's row cannot spawn it; an unknown hash resolves to nothing.
>
> **Rule.** Keep modded items away from unmodded players (including a stock Quest) until everyone has the build, and ship a join check that refuses a client missing the content.
>
> **Check.** Join with a client that lacks the mod and read its log for "Spawn Failed", "Missing hash" or "Unhandled prefab hash".

> **Note: Removing a custom item later**
>
> An unknown prefab or Item hash in a save is skipped with a log line, never thrown. Removing a registration therefore deletes every saved copy, and the number stays retired forever. See hash ranges (see `reference/hash-ranges.md`).

## Walls a client mod does not remove

- **Shaders.** Unity player builds cannot compile shaders at runtime. Compose from shaders already in the build: `Township Tale/Cheap/SimpleStandard` (the most common, and it has `_Color`), `Legacy Shaders/Particles/Additive`, `Mobile/Particles/Additive`, `Sprites/Default`, `Township Tale/NO Wind Foliage`, `Township Tale/WindFoliage`, `Standard`, `Unlit/Texture`. Many pickups use `Hidden/SimpleStandardAtlasedTexcoord` on shared atlas materials, which matters when you copy one.
- **Fonts.** Font assets are Addressables like everything else. Draw text and runes as procedural strokes instead; see procedural art and effects (see `client/procedural-art-and-vfx.md`).
- **A brand-new scene.** It needs a Unity project at 2020.3.23f1 plus the game's scaffolding (network scene root, chunk grid, spawn areas, pathfinding). Swap content on a shipped scene instead.
- **Terrain.** The overworld is one Unity `Terrain` plus a runtime `ForestGenerator`. Nothing reshapes it. "My own part of the map" means placing structures of shipped prefabs on the existing terrain.
- **From-scratch weapons.** Impact wiring (`ImpactorMap.MapElement`, `ImpactorSettings`, `ImpactTool` events) needs shipped assets; weapons are clones of shipped weapons with the look swapped. From-scratch prefabs are for props, containers and simple pickups.

AI mesh and texture generators fit only as offline authoring aids that produce a file you then load yourself. For creatures the mesh is the cheap part; rigging, animation and behaviour are the real cost.

## On Quest

The Quest build has the same wall and fewer ways round it. It ships 544 asset bundles under `assets/aa/Android/` against the PC's 646, so before you use a prefab in a server feature for Quest players, check its art exists on Quest. Network prefabs on Quest live in the OBB under `assets/bin/Data`, not in the Addressables catalog. The Quest overworld is also a different scene, so author coordinates per server.

> **Quest: No asset channel to a headset**
>
> A stock Quest runs no mods. Files reach a modded headset only as installed mod files (see the mods board (see `quest/mods-board.md`)). Never send Unity AssetBundles from a server to a headset: crash risk. Runtime `Mesh` plus `Texture2D` building does work on a headset; [ArmorRestored](https://github.com/Nyx12012/ArmorRestored) proved it there with `SimpleStandard`, `Il2CppSystem.Array.CreateInstance` arrays and its own message, server speaking first. A PC model loader written as a Mono mod does not run on Quest as it is; it needs a port. Asset handling is on assets on Quest (see `quest/assets-on-quest.md`) and PC content on Quest (see `quest/pc-content-on-quest.md`).

> **Note: Stock-header clients and TavernLib servers**
>
> [TavernLib](https://github.com/ModdingTavern/TavernLib) widens the message header to 8 bits so mods can use message numbers above 31. A client that still speaks the stock 5-bit header has its `RequestJoin` (type 9) read as type 72 to 79 and dropped; the client waits on "connecting" with no error. By the code this applies to any stock-header client, a stock PC client included, and the server logs a line such as "Unsupported message type: 79". The community Quest build uses [TavernLib](https://github.com/ModdingTavern/TavernLib)'s message format. See the join path (see `hosting/join-path-and-config.md`).

## The verdict table

| Kind of content | Server only, stock clients | With a client mod | Verdict |
|---|---|---|---|
| New 3D model on an item | No | Yes, runtime GLB or OBJ load on a cloned template | Client mod |
| New texture or reskin | No | Yes, PNG to `sharedMaterial` | Client mod |
| New item name | No, shows the template's name | Yes | Client mod |
| New prefab or item hash | No, spawn fails or shows nothing | Yes, registered on server and every client | Client mod everywhere |
| Potion or liquid colour and effects | Yes, by value | Not needed | Works for everyone |
| Page drawn from shipped pictograms | Probably, research only | Not needed | Research only |
| Structure or decor from shipped prefabs | Yes, save strings | Not needed | Works for everyone |
| New stew recipe | Yes | Not needed | Works for everyone |
| Tuning existing loot, growth, smelter data | Yes, with global blast radius | Not needed | Works, see registry injection |
| New deck (workbench) recipe | No, stock clients near the deck throw | Yes | Client mod |
| New skill or tree slot | No, blank orb or null reference | Yes, mod on both sides | Client mod |
| New metal or material hash | No | Yes; an alloy of existing ingots is server-side | Client mod for a new material |
| Custom cosmetic | No, never on the native outfit stream | Yes, own message and own renderer | Client mod |
| Buff and effect visuals | No, the server runs none of it | Yes | Client mod |
| Hide a building | Only `ModifiableStaticObject`/`DestroyableStaticObject` flips | Yes, per renderer | Mostly client mod |
| New scene | No | Content swap on the shipped Tutorial scene | Wall for a new scene |
| Reshaped terrain | No | No | Wall |
| New shader or font | No | No, compose from shipped shaders, draw strokes | Wall |

The full study behind this page, with its history, is custom models and textures (see `history/studies/custom-models-and-textures.md`). Failed approaches are collected on client dead ends (see `traps/dead-ends/client.md`) and server and content dead ends (see `traps/dead-ends/server-and-content.md`).


---

# The Quest build

File: `quest/the-quest-build.md`

What is different about the game on a headset.

The standalone Meta Quest version of A Township Tale is the same game as the PC client, built a different way and shipped with less content. Almost everything else in this section follows from the facts on this page: IL2CPP instead of Mono, an ARM64 Android process instead of a Windows one, a different loader, a smaller world. Read it before you write a Quest mod or start a port, and come back to it when something that works on PC does nothing on the headset.

## What the build is

| Fact | Value |
|---|---|
| Package | `com.Alta.ATownshipTale`, label `Att_Quest` |
| Version | versionName `main-1.7.2.1.42203`, versionCode `42203` |
| Engine | Unity 2020.3.23f1 |
| Scripting backend | IL2CPP, `arm64-v8a` only. No Mono, no armeabi |
| Native code | `lib/arm64-v8a/libil2cpp.so`, about 113 MB |
| Metadata | `global-metadata.dat` version 27 ([Il2CppDumper](https://github.com/Perfare/Il2CppDumper) settles on 27.1), about 20.5 MB |
| XR | OVRPlugin 1.82.0 over OpenXR |
| Assets | Addressables 1.18.19, one local catalog, 544 local bundles, no remote bundles |
| Install | one APK with no splits (`minSdk 29`, `targetSdk 32`, about 115 MB) plus an OBB of about 640 MB in `Android/obb/com.Alta.ATownshipTale/` |
| Audio | Wwise, with Unity audio disabled, as on PC |
| Devices seen | Quest 3 and Quest 3S on Horizon OS (Android 14). Other models untested |

The build string is the one the PC client and the dedicated server carry. That matters: a Quest client and a PC client of the same build use the same message formats and hashes, which is why one server can hold both, as long as it runs the Quest scene (below). Mixed rooms of headsets and PC players are verified.

There is no managed game code on the headset. On PC you can open `Root.Township.dll` in a decompiler and read method bodies. On Quest the same code is ARM64 machine code inside `libil2cpp.so`, and the names, types and string literals live in `global-metadata.dat`. A Quest mod never sees the game's IL. It calls the game through generated wrapper assemblies (see Setting up for Quest modding (see `quest/setup.md`)).

The game keeps its own files in `Android/data/com.Alta.ATownshipTale/files/`:

- `Logs/`: the game's CSV logs, `LogFile.csv` and `ErrorLogFile.csv`, rotated into `Logs/Archives/LogFile.N.csv`.
- `il2cpp/`: Unity's unpacked copy of the metadata plus 170 portable PDBs. Unity unpacks `global-metadata.dat` to `files/il2cpp/Metadata/` on first start and reads that copy from then on.
- `GameConfiguration.json`, and a `_backup` copy the game never reads.
- `player.prefs`, which holds login tokens. Treat it as a secret.

> **Trap: Uninstalling loses everything**
>
> **Cause.** An uninstall, a storage cleanup or a factory reset wipes `Android/data` and the OBB, which hold your names, tokens, mods and settings.
>
> **Rule.** Back up before any experiment that might end in an uninstall. The commands are on Headset operations with adb (see `quest/headset-operations.md`).
>
> **Check.** You have a copy of `files/` (minus crash tombstones) on your PC before you start.

## How it lines up with PC

Most Quest questions are answered by the PC decompile, and a dump of the Quest build confirms the names. The type delta between the two builds is small:

- The Quest build drops server hosting, SteamVR and the PC console modules.
- It adds `QuestLoader`, `OculusWrapper`, `QuestShopController` and the `Alta.Platform.Oculus` assembly, which takes the place of `Alta.Platform.Generic`.

On join the Quest declares `PlayerMode.MetaQuest`, value 40. Custom server joins go through `CheckIfPlayerIsAllowedCustom`, which never looks at the platform target, and [TavernLib](https://github.com/ModdingTavern/TavernLib)'s own check on the player mode lets the headset in.

The practical rule: read the PC decompile to understand behaviour, then check every name you depend on against the Quest dump. Wrapper assemblies can show members that the Quest build stripped, so a clean compile is not proof. The checks for that are `membercheck` and `dumpcheck` in the porting toolkit (see `porting/toolkit.md`).

### The supporter build 1.7.3.0

A second Quest APK exists: `main-1.7.3.0.42394`, a "Quest supporter branch" build with a Unity build date of 2024-09-11. We have read it but never run it, so everything here is research only.

Its code delta against 42203 is small. It adds bag locks (new types in `Alta.Inventory.Bag`: an owner-only bag and docks, a padlock you touch on the bag, saved as `BagLockSaveData{isLocked, ownerPlayerId}`, enforced on the server by `InitializeAsServer` and `CanPlayerInteractWithBag`), a wrist action that summons your own bag (`SummonBagQuickAccessAction` and `PlayerBagHelper`: within 20 m, 20 s cooldown, a server request `EntityMessageType.SummonBag = 17` appended to the enum so no other id moves), chunk save versions `Release1730` and `Release1800`, a smooth-locomotion climbing fix, more babu in the overworld and an analytics user id. Three new network prefabs for the bag lock live in its OBB.

Two more names belong to the bag lock: the type `AttachmentBagLockFilter` (fields `bagLock` and `craftingPart`, methods `Initialize` and `OnCrafted`; by its name it probably extends the lock to a bag's attachments, which has not been observed) and a new method `TradeVendor.ClearLockedBags`. Both are known from metadata names only. In that build `ChunkSaveVersion.Latest` equals `Release1730`, and `Release1800` is already declared one value above it.

None of this can work on a community server. There is no PC or server 1.7.3.0, the PC `Root.Township.dll` of 1.7.2.1 has no bag lock code, and the server owns the lock, the save and the prefabs. The 42394 APK also needs its own OBB (the 42203 OBB will not mount, it stops after the first scene). Build every Quest mod for 42203.

## What the Quest build lacks

**Scenes.** The Quest build has 8 scenes and no PC `Overworld Chunked`. The `gameScenes` list is the same on both builds, from `0 Overworld Chunked` to `4 Overworld Chunked[Q]`, so a Quest client can only join a server running scene index 4, the Quest map. On the headset that map is `level5`. A server runs it when started with `/questScene` (in server settings, `quest_scene: true`), and PC players can join such a server too: "Quest scene" is a property of the server, not of the client. Verified by joins.

**World content.** The Quest map is not the PC overworld with smaller textures. For example the PC overworld's procedural Forest (birch, ash, redwood and walnut trees, its river and its encounters) is not on the Quest map, and none of its objects are in the APK or the OBB, although 131 of the 132 `Alta.Forests` types are in the Quest code. Bringing content like that back is a mod with a server half: see PC content on Quest (see `quest/pc-content-on-quest.md`) and the forest and the overworld on Quest (see `quest/forest-and-overworld.md`).

**Chunk streaming.** The server picks a chunk loader per player platform in `PlayerChunkManager.SetLoader`. Quest players get `OptimisedChunkLoader`, which loads only chunks touched by a 20 by 20 by 20 m box around them, where PC players get static content three chunks out. The client cannot change what it is sent; any fix is on the server.

**Rendering.** There is no runtime shader compile, and the built-in `Standard` shader draws black on the headset (the Quest runs at shader LOD 250). The game's own `Township Tale/Cheap/SimpleStandard` works. Asset bundles built for PC do not load. See Assets on Quest (see `quest/assets-on-quest.md`).

**Platform services.** The store login, Meta friends and parties, the Talem store and the tutorial all depended on Alta's backend, which is gone.

## The dead backend and the community build

The stock Quest client logs in through the Oculus SDK, then Alta's web API, and neither path works any more. On an unmodified install the Oculus user refresh fails ("The user isn't signed in or their account state wasn't in a recoverable state") and the game stops at Registration (verified live on a headset). Copying `player.prefs` from another install does not get past it.

A Quest client cannot be made from the PC game: a shipped Unity build cannot be retargeted to Android. Quest players today run a community build: the same 42203 game, changed so that it logs in and joins community servers without Alta's backend, with the mod loader built in. What a player does with it is on Joining community servers from Quest (see `quest/joining-community-servers.md`).

Three consequences for a modder:

- **The wire is 8 bits wide.** [TavernLib](https://github.com/ModdingTavern/TavernLib) reads and writes network message types in 8 bits where the stock game uses 5, so an unmodified client cannot talk to any [TavernLib](https://github.com/ModdingTavern/TavernLib) server. The community build uses [TavernLib](https://github.com/ModdingTavern/TavernLib)'s message format, so on the wire it is the same as a launcher-run PC client and joins any [TavernLib](https://github.com/ModdingTavern/TavernLib) server running the Quest scene without a server mod. Each Quest join logs one harmless `Unsupported message type: 32`. Custom message numbers are therefore available on Quest exactly as on PC: see Custom network messages (see `server/custom-messages.md`) and the message number registry (see `reference/message-numbers.md`).
- **The loader is built in.** Every community build carries [LemonLoader](https://github.com/LemonLoader/MelonLoader) with its wrapper assemblies already generated, so mods load from the first start.
- **Mods arrive two ways.** A player either picks a mod on the in-game Download board, which installs mods from a catalog, or a modder pushes a DLL over adb. See the page on the board (see `quest/mods-board.md`).

## How mods load

[LemonLoader](https://github.com/LemonLoader/MelonLoader) is [MelonLoader](https://github.com/LavaGang/MelonLoader) for Android IL2CPP games. Its last release is 0.6.5.1 (2025-03-14), ARM64 only, built on [Il2CppInterop](https://github.com/BepInEx/Il2CppInterop) with .NET 8 tooling. Three things about it surprise PC modders:

- Its runtime, shipped as `libcoreclr.so`, is actually Mono (SGen). Your mod targets `net8.0` and runs on that Mono.
- Your mod never references the game's assemblies. It references wrapper ("proxy") assemblies that [Il2CppInterop](https://github.com/BepInEx/Il2CppInterop) generates from the game's metadata, kept in `MelonLoader/Il2CppAssemblies/`. Every call into the game crosses from managed code into native code.
- Generating those wrappers on the headset fails: it hits Horizon's per-process memory cap (about 6.5 GB) at `Writing xref cache`, about three minutes in. The community build ships them already generated. If the wrappers on a headset stop matching the game, the loader tries to generate them again and the game sits on the loading screen.

A stock [LemonLoader](https://github.com/LemonLoader/MelonLoader) install of this game does not work: the loader needed fixes for this game before it ran at all. They are in the community build, and you do not need to do anything about them.

Mods load from the top level of `Mods/` only, so `Mods/disabled/` parks a mod. The game attribute is different from PC: `[assembly: MelonGame("Alta", "Att_Quest")]`. A PC mod gated on `MelonGame("Alta", "A Township Tale")` is skipped as an incompatible game.

## What a Quest mod can and cannot do

Proven from a Quest mod on a headset:

- [HarmonyX](https://github.com/BepInEx/HarmonyX) prefixes and postfixes through [Il2CppInterop](https://github.com/BepInEx/Il2CppInterop)'s native detours ([HarmonyX](https://github.com/BepInEx/HarmonyX) as shipped in the loader).
- `new GameObject`, `AddComponent(type)`, `Object.Instantiate` of an object the game shipped, runtime `Mesh` and `Texture2D`, value arrays such as `new Il2CppStructArray<float>`, arrays made with `Il2CppSystem.Array.CreateInstance`, `JsonUtility.FromJsonInternal`.
- Your own classes registered into IL2CPP with `ClassInjector`, including classes that implement game interfaces.
- Custom network messages with `connection.SetHandler` and `connection.Send`.
- A mark appended to the join request in a postfix on `RequestJoinMessage.Serialize`, so a server can tell at join that the headset has the mod and refuse it with a reason when it does not ([QuestForest](https://github.com/Nyx12012/QuestForest) does this).
- Adding entries to `prefabMap` and the item tables through the wrappers ([ArmorRestored](https://github.com/Nyx12012/ArmorRestored) does this).
- The game's `Township Tale/Cheap/SimpleStandard` shader.

Cannot, or not without a different design:

- **Construct a game type.** `new` of a game class through a wrapper, or of an `Il2CppReferenceArray` built from a size or a managed array, ends in a native exit on the main thread. Clone or reuse instances the game made.
- **Transpile.** There is no IL to edit.
- **Register game attributes.** Console `[Command]` attributes on mod code do nothing: the game builds those registries from its own native metadata.
- **Patch everything.** Methods under 16 bytes, methods inlined by IL2CPP, methods taking small structs by value and out-struct parameters are unsafe or impossible to patch. See Harmony on Quest (see `quest/harmony-on-quest.md`).
- **Use generics the game never used.** IL2CPP keeps only the generic instantiations the game itself compiled.
- **Change server authority.** A Quest mod is a client mod. Anything the server decides (loot, chunk loading, stats, saves) needs a server half running on PC, which is just a normal server mod.
- **Ship loader plugins through the board.** The board delivers `Mods/*.dll` only.
- **Publish to the Download board yourself.** Its catalog is kept by a maintainer; you hand a mod over for listing.

The full rule list with the failure each rule prevents is on IL2CPP rules for this game (see `quest/il2cpp-rules.md`), and every Quest trap is on the Quest trap list (see `quest/quest-traps.md`).

## The differences that matter on every later page

1. Your mod targets `net8.0`, references the loader's `net8` folder and the wrappers, and names the game `Att_Quest`.
2. Game types arrive renamed: global ones as `Il2Cpp.<Name>`, namespaced ones under `Il2Cpp<Namespace>` (`Root.Township` becomes `Il2CppRoot.Township`). Fields often become properties. Reflection by name needs the new names.
3. Wrappers are new managed objects on every call. Compare `.Pointer`, never `ReferenceEquals`, and write `(object)x != null` when you mean "have a reference", because Unity's `==` applies to wrappers too.
4. A clean compile proves little. Run `quest_lint.py`, `membercheck` and `dumpcheck` from the porting toolkit (see `porting/toolkit.md`) on every build.
5. Only a Quest-scene server (scene index 4) can host Quest players, and a PC client on that scene is a faithful stand-in for most testing: the headset terrain matches the PC copy of the Quest map sample for sample. See Testing Quest mods (see `quest/testing-quest-mods.md`).
6. Logs on the headset carry credentials. Search them, never paste them whole.

The next step is Setting up for Quest modding (see `quest/setup.md`).


---

# IL2CPP rules for this game

File: `quest/il2cpp-rules.md`

The rules a Quest mod must follow, each with the failure it prevents.

The Quest game has no managed game code. A Quest mod is .NET 8 code that reaches the native game through wrapper assemblies generated by [Il2CppInterop](https://github.com/BepInEx/Il2CppInterop) and loaded by [LemonLoader](https://github.com/LemonLoader/MelonLoader). The compiler is happy with a lot of code that ends the game on the headset, usually with no managed exception at all. This page is every rule we have had to learn for this game, grouped by subject, each with the reason and a working example. Before and after pairs for porting sit on the translation table (see `porting/translation-table.md`); the checks that enforce these rules at your desk are in the porting toolkit (see `porting/toolkit.md`).

Each rule says how far it has been proven. "Verified live on a headset" means it ran on a real Quest. "Verified on a local test server" means the same source, built for PC, passed on a local test server: that proves logic and wire formats, never IL2CPP behaviour. "Built, not run" means it compiles and passes the offline checks.

## The model behind every rule

A wrapper object is a small managed object that holds a `Pointer` to a native object. Four consequences drive most of this page:

- You get a new wrapper on every call, so two wrappers of one native object are different C# objects.
- A wrapper has the type the member was declared with. A `Component` fetched as `Component` is never an instance of `SkinnedMeshRenderer` to C#, whatever the native object is.
- Every game field, public or private, shows up as a property of the same name. .NET reflection over a wrapper does not see native fields.
- The wrappers also contain methods the Quest build does not have: [Il2CppInterop](https://github.com/BepInEx/Il2CppInterop) rebuilds stripped Unity methods from Unity's managed source, so a clean compile proves nothing about what exists on the headset.

Names change too: a global game type is `Il2Cpp.<Name>`, `Alta.X` is `Il2CppAlta.X`, `ATT.X` is `Il2CppATT.X`, the game's own `System.*` is `Il2CppSystem.*`, and Unity types keep their names. See The Quest build (see `quest/the-quest-build.md`).

## Identity and the game attribute

> **Rule: Name the Quest game in MelonGame**
>
> `[assembly: MelonGame("Alta", "Att_Quest")]`. With the PC name `A Township Tale` the loader skips the mod as made for another game, and the only sign is that it is missing from the loaded list. `quest_lint.py` reports it as `melon-game`.

Keep the `MelonInfo` version a plain `x.y.z` and raise it for every new DLL: the Download board (see `quest/mods-board.md`) compares versions by semver, so new bytes under an old version never reach a headset.

Do not give a mod class a method named `Register`. On this loader it hides `MelonBase.Register` and the build fails with warnings as errors, or calls the wrong one.

## Creating objects

### Never construct a game type with new

> **Trap: The game closes the moment the mod creates an object**
>
> **Cause.** `new` of a game class through its wrapper ends in a native `exit()` on the main thread. There is no managed exception and nothing in the loader's log. A `FORTIFY: pthread_mutex_lock called on a destroyed mutex` line or a SIGSEGV right after is only the teardown, not the cause. Why the native constructor does this is not pinned down. Verified live on a headset with the game's own `StreamWriter` and with a settings panel entry. Every port since treats all game classes the same way: `StreamReader`, `GrabPoint`, `MethodSync`, `Item.CustomDockPositioning`, a `NetworkPrefab[]` made with `new`.
>
> **Rule.** Never construct a game type. Clone or reuse an instance the game made. The same applies to `Activator.CreateInstance`, `System.Array.CreateInstance` and `GetUninitializedObject` on game types, and to `new Il2CppReferenceArray<T>(...)` built from a size or a managed array.
>
> **Check.** `quest_lint.py` rule `constructs-game-type`, and the construction list of `membercheck`. See the porting toolkit (see `porting/toolkit.md`).

What you may construct, all verified live on a headset: `new GameObject`, `Mesh`, `Texture2D`, `Material` and `RenderTexture`, plain values such as `Vector3`, `Quaternion` and `Color`, `new Il2CppStructArray<T>(managedArray)`, an `Il2CppReferenceArray<T>` wrapped from a pointer (see Arrays below), and your own injected classes.

How to get a game object without constructing one:

| You need | Do this | Used for |
|---|---|---|
| Another asset or prefab like one the game has | `Object.Instantiate((Object)x)`, then `TryCast<T>()` | a `SmeltingRecipe` from recipe 31642, a `ChiselDefinition` from 46222, a liquid from Water 44872, an item prefab from donor 19180 |
| A plain game class (not a Unity object) | `MemberwiseClone()`, public on the wrapper, then `TryCast<T>()` and set every field | `ItemCount`, `PrefabSpawnPosition`, `ProgressionSlot`, `Item.CustomDockPositioning`, `Glyph.Positioning`, `EdibleObject.EatenStage` |
| A copy the game offers itself | `existing.Copy()` | `EffectDefinitionApplication` |
| A new ScriptableObject | `ScriptableObject.CreateInstance(Il2CppType.Of<T>())`, then `TryCast<T>()` | `MouldItemComponent`, an injected wheel bubble |
| A component | `go.AddComponent(Il2CppType.Of<T>())` | everything |
| An object that is already there | take it and reset its fields | a cloned prefab's own first `GrabPoint`, an existing settings panel entry |
| Hundreds of serializable objects | fill them with `JsonUtility.FromJsonInternal(json, target, target.GetIl2CppType())` | the forest data in [QuestForest](https://github.com/Nyx12012/QuestForest) |

The clone helper from [CustomRecipesAPI Quest](https://github.com/TownshipHarbor/CustomRecipesAPI), and one use of it (the PC original was `new ItemCount()`):

```csharp
static T Clone<T>(T value) where T : Il2CppSystem.Object
{
    Il2CppSystem.Object copy = value.MemberwiseClone();
    T typed = copy == null ? null : copy.TryCast<T>();
    if (typed == null) throw new InvalidOperationException("the copy of a " + typeof(T).Name + " came back empty");
    return typed;
}

internal static ItemCount NewItemCount()
{
    SmeltingRecipe donor = Need<SmeltingRecipe>(31642u, "smelting recipe 31642");
    Il2CppReferenceArray<ItemCount> input = donor.input;
    return Clone(input[0]);
}
```

Copies of game-made instances are verified live on a headset in SatchelQuest (a dock spot and the glyph positions), and [Portal Gun Quest](https://github.com/TownshipHarbor/PortalGun) reuses its cloned prefab's own grab point there. `ScriptableObject.CreateInstance` by type is verified live on a headset for game classes ([QuestForest](https://github.com/Nyx12012/QuestForest)) and for an injected class (a quick-access wheel action). Creating the game's `Item` this way is verified on a local test server only.

### Reset a clone to constructor state

> **Trap: Extra entries appear on the object you cloned from**
>
> **Cause.** `MemberwiseClone` copies references. The clone shares the donor's lists, and the game later writes into them. In [CustomSkillsAPI Quest](https://github.com/TownshipHarbor/CustomSkillsAPI) a cloned `ProgressionSlot` shared `inheritSlots` with its donor, and `AddInherit` writes the parent's list.
>
> **Rule.** After cloning, set every field to what the constructor would have left, and give the clone its own list for every list field that you or the game will change.
>
> **Check.** Compare the donor's list counts before and after setup.

```csharp
ProgressionSlot slot = Clone(tree.Slots[0]);
slot.Path = default(ProgressionPath);
slot.skill = skill;
slot.name = skill.name;
slot.cost = 1u;
slot.dependencies = new GameList.List<uint>();
slot.hash = 0u;
slot.indentLevel = -1;
slot.position = Vector3.zero;
slot.slotIcon = null;
slot.inheritSlots = new GameList.List<ProgressionSlot>();
```

`GameList` is an alias, `Il2CppSystem.Collections.Generic` on Quest and `System.Collections.Generic` in a PC build of the same source, so one source compiles for both.

> **Note: Constructing a core library list is not settled**
>
> The snippet constructs `Il2CppSystem.Collections.Generic.List<T>`. [CustomSkillsAPI Quest](https://github.com/TownshipHarbor/CustomSkillsAPI) does that and its own member check allows it, but it has not run on a headset yet. [QuestForest](https://github.com/Nyx12012/QuestForest), which has, names a constructed IL2CPP list among the constructions that can end the game, forbids it in its own audit and fills objects through `JsonUtility` instead. The toolkit's `membercheck` reports it as a constructed game type unless you add it to the allow file. Until a headset run settles it, treat a constructed core library list as built, not run, and prefer clearing and refilling a list the game made where one exists.

When a copy must own its data, prove it. A new liquid made by copying Water 44872 needs a `LiquidData` of its own, so check the copy and refuse to continue if it still points at Water's:

```csharp
LiquidDefinition holder = Plat.Copy(water);
LiquidData data = holder == null ? null : holder.Data;
if (data == null || Plat.Same(data, water.Data))
    throw new ArgumentException("copying Water did not give a liquid of its own, so nothing is changed");
```

A runtime-made registry entry also needs its own `hash` equal to its registry key, set together with its `Prefab`. An item left at hash 0 saves as 0, reads back as nothing, and shifts every later child in the dock it was in.

## Casts, type tests and identity

- **Casts.** `is` and `as` on a wrapper test the wrapper's declared type, so they are wrong for anything fetched as a base type. Use `x.TryCast<T>()` and test for null. This covers interfaces too: `m.TryCast<INetworkEntityBehaviour>() != null`. Before `InternalMessage.SendToServer`, cast the entity with `TryCast<INetworkEntity>()`.
- **Real type.** `o.GetIl2CppType().Name` gives the native class name, `GetIl2CppType().FullName` the exact type.
- **Identity.** Compare `a.Pointer == b.Pointer`. Never `ReferenceEquals`, never `==` between wrappers when you mean "the same object", never a managed `HashSet` or `Dictionary` keyed by a wrapper: key by `Pointer`.
- **Null.** Unity's overloaded `==` applies to wrappers of Unity objects. Write `(object)x == null` when the question is "do I have a reference at all".
- **Contains.** `List<T>.Contains` on a game list compares wrappers. Walk the list and compare pointers.

```csharp
internal static T As<T>(object value) where T : Il2CppObjectBase
{
    Il2CppObjectBase wrapper = value as Il2CppObjectBase;
    return wrapper == null ? null : wrapper.TryCast<T>();
}

internal static bool Same(UnityEngine.Object a, UnityEngine.Object b)
{
    if ((object)a == null || (object)b == null) return false;
    return a.Pointer == b.Pointer;
}
```

`membercheck` lists every `is` and `as` on a game type, and fails them with `--strict`.

## Fields, properties and reflection

- **Private fields are properties.** Write `component.definition = definition;` and `p.hash = (int)hash;`. `GetField(..., NonPublic)`, `AccessTools.FieldRefAccess` and `Traverse` on a wrapper return null or throw, so a port that keeps such calls compiles and does nothing.
- **A field can hide an inherited property.** Because fields become properties of the same name, a game class with a private field called `gameObject` or `transform` hides `Component.gameObject`. `StaticEnvironmentPieceInstance` has both as cache fields, and they are null on a prefab. Cast first: `((Component)piece.Prefab).gameObject`. Verified live on a headset, where it caused 73 unresolved assets in one run.
- **Reflection by name needs the Quest names.** Type names carry the `Il2Cpp` prefix.
- **Walking all fields.** When PC code truly walks every field of a component (one port removes references to deleted objects from every array and list field), do it through the runtime: `il2cpp_class_get_fields` per class up to `MonoBehaviour`, arrays rebuilt with `il2cpp_array_new` and stored with `il2cpp_gc_wbarrier_set_field`, lists compacted in place through `_items`, `_size` and `_version`. Verified live on a headset in SatchelQuest.
- **Game attributes on mod code do nothing.** The game builds its registries from its own native metadata, so a console `[Module]` or `[Command]` on a mod class is never seen. Attribute passes the game runs over its own prefabs, such as the `[GetComponent...]` fill, do not run for objects you build: write the assignments by hand. [SyncLib Quest](https://github.com/TownshipHarbor/SyncLib) does this from a table checked field by field against the server's dump. Read the attribute's named arguments in a decompile first (`Type = typeof(...)`, `IncludeInActive = true`), because a signature index does not carry them.
- **Reflection on your own mods is fine.** It is managed code. One port hands data to two other ports through their static fields this way.

`membercheck` lists reflection by name on game types.

### Looking a type up by name

Do not scan for types. `AccessTools.TypeByName` walks every loaded type: about 160 ms a call across some 32,000 wrapper types, and one mod made that call for each of 78 types. `Assembly.GetTypes()` is worse, because it throws a `TypeLoadException` on two Unity module wrappers on the headset (`UnityEngine.VirtualTexturingModule` and `UnityEngine.UIElementsModule`). Ask each loaded assembly for the one name, in a try, skip and log the assemblies that throw, and cache the answer per name:

```csharp
foreach (Assembly a in assemblies)
{
    Type t;
    try { t = a.GetType(fullName, false); }
    catch (Exception) { failed.Add(a.GetName().Name); continue; }
    if (t != null) return t;
}
```

Verified live on a headset: that change took the mod's setup from 16.4 s to about 2.6 s.

## Arrays and collections

### Arrays

A game `T[]` is an `Il2CppReferenceArray<T>` for reference types and an `Il2CppStructArray<T>` for values. Value arrays are made straight from a managed array. A reference array is made by the runtime and wrapped from its pointer, which is the one `new` of that type that is safe:

```csharp
internal static Il2CppReferenceArray<T> RefArray<T>(List<T> list) where T : Il2CppSystem.Object
{
    Il2CppSystem.Array arr = Il2CppSystem.Array.CreateInstance(Il2CppType.Of<T>(), list.Count);
    Il2CppReferenceArray<T> r = new Il2CppReferenceArray<T>(arr.Pointer);
    for (int i = 0; i < list.Count; i++) r[i] = list[i];
    return r;
}
```

```csharp
skill.damageModifierPerLevel = new Il2CppStructArray<float>(new float[] { damage });
mesh.vertices = new Il2CppStructArray<Vector3>(vertices);
```

Both kinds of array are verified live on a headset. To grow a game array field, build a new array one longer, copy, and assign the field. Allocate a buffer once when a call fills one every frame, for example `Physics.defaultPhysicsScene.OverlapCapsule(a, b, radius, buffer, -1, QueryTriggerInteraction.Ignore)`. `GetComponents` and `FindObjectsOfType` return an `Il2CppArrayBase<T>`, which `foreach` can walk.

### Lists and dictionaries

Game lists are `Il2CppSystem.Collections.Generic.List<T>`. LINQ and `foreach` do not compile over them: walk by index. Walk a dictionary with `.Values.GetEnumerator()` and `MoveNext()`, or use `ContainsKey` and the indexer. Change a game list in place (`Clear`, then `Add`) so that anything else holding the list sees the change. Copy a managed `List<uint>` into a game list element by element when a game field needs it.

> **Trap: Segfault inside a dictionary call**
>
> **Cause.** Calling an IL2CPP generic collection method with an enum key crashed the game on a headset: `Il2CppSystem.Collections.Generic.Dictionary<SoundEffect, SoundEffectSet>.ContainsKey`.
>
> **Rule.** Do not call generic collection methods keyed by an enum. Find the value another way: a sound set, for example, can be found with `Resources.FindObjectsOfTypeAll`.
>
> **Check.** Only a headset shows it.

### The game's registries

- Read `HashedGeneralValue<T>.items` after calling `HashedGeneralValue<T>.CheckItems()`, and `PrefabManager.prefabMap` after `PrefabManager.PrepareSpawnSetups()`. Both are static properties on the wrappers. Never use `.All` or `AllPrefabs` on Quest.
- After adding an item, set `HashedGeneralValue<Item>.itemsByName` to null (or add the name) so name lookups rebuild. Read back to verify: `PrefabManager.GetPrefab(hash)` must return the same pointer.
- Do not call `HashedGeneralValue<T>.Get(uint)` from early mod code. On a miss it sets `isFail = items.Count == 0`, so one call before the items load breaks every lookup for the session. This was found on PC and the code is the same on Quest.
- The prefab map fills in batches on Quest. One port failed with "no vanilla Bag prefab" at scene load while the map held 43, then 156, then 252 entries. Retry whenever the count changes, look up by hash and never fail for good on a miss. Verified live on a headset.

```csharp
internal static T Find<T>(uint hash) where T : HashedGeneralValue<T>
{
    HashedGeneralValue<T>.CheckItems();
    Il2CppSystem.Collections.Generic.Dictionary<uint, T> items = HashedGeneralValue<T>.items;
    return items != null && items.ContainsKey(hash) ? items[hash] : null;
}
```

## Generics

> **Rule: Only the generic instances the game itself used exist**
>
> IL2CPP compiles a generic method once for all reference type arguments and once more for each value type argument, and keeps only the copies the game needed. A call to an instance with no copy compiles against the wrappers and has no code on the headset.

- **Unity helpers.** Our ports do not use `GetComponent<T>`, `GetComponentsInChildren<T>`, `AddComponent<T>`, `FindObjectsOfType<T>`, `Resources.FindObjectsOfTypeAll<T>`, `Resources.Load<T>`, `Object.Instantiate<T>`, `ScriptableObject.CreateInstance<T>` or `LoadAsset<T>`. They use the overload that takes a type, pass `Il2CppType.Of<T>()`, and `TryCast<T>()` the result. That form is an ordinary method the offline checks can judge, where every generic call has to be looked up in the dump by hand. The generic form is not dead for every helper: `GetComponent<T>`, `GetComponentInChildren<T>`, `GetComponentsInChildren<T>` and `AddComponent<T>` with a class as `T` run on headsets in QuestVoice and TavernEssentials Quest. Treat the generic `Instantiate`, `CreateInstance`, `Load` and `LoadAsset` as unproven.
- **The game's own helpers.** `Item.GetComponent` is the game's method, not Unity's: call `item.GetComponent(Il2CppType.Of<T>(), null)` and `TryCast`. Do not use `SingletonBehaviour<T>.Instance`; use `FindObjectOfType`. An instance the game does use is fine once you have found it in the dump: `GlobalSettings<SmoothLocomotionSettings>.get_Instance` is there, and so is the `HashSet<IPlayer>` enumerator behind `Player.AllPlayers`.
- **Tasks.** There is no `Task.FromResult<TEnum>` and no `TaskCompletionSource<bool>` in the build. An `AsyncTaskMethodBuilder<T>` exists for every async result type the game has, so build pending tasks through those. `FromResult` with a reference type works, because reference instances share one copy of the code.

```csharp
internal static List<T> All<T>(Component c, bool inactive) where T : Component
{
    List<T> list = new List<T>();
    if (c == null) return list;
    foreach (Component x in c.GetComponentsInChildren(Il2CppType.Of<T>(), inactive))
    {
        T t = x == null ? null : x.TryCast<T>();
        if (t != null) list.Add(t);
    }
    return list;
}
```

`quest_lint.py` flags the known task cases as `missing-generic`. `membercheck` lists every generic call for you to look up in `dump.cs` by hand.

## Structs and value types

- Passing a `Vector3`, `Quaternion` or `Color` to an ordinary game or Unity method through a wrapper is fine.
- The trouble is in the other direction, when native code calls your managed code. [Il2CppInterop](https://github.com/BepInEx/Il2CppInterop) trampolines, for injected methods and patch detours alike, read an `Il2CppSystem.ValueType` argument from the raw register as if it were a pointer, but ARM64 passes structs of 16 bytes or less (`int?` is one) by value. The result is garbage or a crash. In an injected method take such a parameter as `long`: slots match by name and argument count, and the `long` form is what runs on a headset. Never patch a method with a struct parameter: see Harmony on Quest (see `quest/harmony-on-quest.md`).
- Some struct members have no code: the `LayerMask.value` setter (write `m_Mask`, untested because no port has needed it), `AnimatorStateInfo.shortNameHash` (read the field `m_Name`), `Bounds.SqrDistance` (do the min and max math yourself).
- Neither offline check verifies memory layout or struct sizes. Signature equality is as close as they get.

## Strings and text

- Strings cross the wrappers as managed `string`. `stream.SerializeString(ref text, (StringEncoding)0)` works as written.
- An injected override that takes a `string` or a `bool` never binds: see Your own types below.
- There is no managed Newtonsoft on the headset: the game's own copy is compiled into the native game. Parse with `System.Text.Json`, a small reader of your own, or a regex for a few keys. `JsonUtility.FromJsonOverwrite` has no native body on Quest; the icall `JsonUtility.FromJsonInternal(string, object, Type)` was kept and works.
- Player build `JsonUtility` references are `{"m_FileID":<instanceID>,"m_PathID":0}`, not the editor's `{"instanceID":n}`. With the editor form nothing matched and 385 references resolved to the wrong objects without an error.
- `ColorUtility.ToHtmlStringRGB` has no code. Format the hex yourself.
- Numbers print differently under Mono and .NET 8. A line for line compare between a PC server's log and a headset's must tolerate decimals.
- Object names in the Quest data are not always the PC names. The skill orb's visible child is `Orb windows` on PC and `Orb android` on Quest. Look in the Quest data before you call `transform.Find`.
- Use `MelonEnvironment.UserDataDirectory` for files. Do not compute a path from the assembly location.

## Delegates, events and threads

A game delegate is a native object. Convert a managed one with `DelegateSupport.ConvertDelegate`:

```csharp
internal static SerializeConnectionMethod ConnectionMethod(Action<Connection, GameStream> a)
{
#if QUEST
    return DelegateSupport.ConvertDelegate<SerializeConnectionMethod>(a);
#else
    return new SerializeConnectionMethod(a);
#endif
}
```

The same goes for Unity callbacks: `Application.add_onBeforeRender(DelegateSupport.ConvertDelegate<UnityAction>(new Action(BeforeRender)))`. Game events do not take method groups; convert first, then add.

> **Trap: Native exit on the first message from another player**
>
> **Cause.** An IL2CPP delegate created per call inside one of the game's own handlers. QuestVoice created one per speaker inside the handler for its message type, and the game exited on the first voice packet. Verified live on a headset.
>
> **Rule.** Create each delegate once, at init or from `OnUpdate`, and keep it in a static field so it is never collected. A message handler does no work: it reads the payload and queues it under a lock. The main loop parses.
>
> **Check.** A headset run with a second player. A PC build of the same source cannot show it.

```csharp
static void Receive(Connection c, GameStream s)
{
    string json = null;
    s.SerializeString(ref json, (StringEncoding)0);
    lock (_lock)
    {
        _pending = json;
        _hasPending = true;
    }
}
```

> **Rule: No thread of yours may create garbage while the game runs**
>
> The loader's runtime is Mono. A garbage collection started by a thread the game's own collector does not stop can land while that collector holds the world, and Mono then aborts the game. Keep worker threads allocation free (the microphone thread in QuestVoice only captures), do the allocating work in the game's update, and poll sockets on the main loop instead of running a receive thread. Verified live on a headset.

Two more:

- A method that hooks `AppDomain.AssemblyResolve` must not itself touch a type from the assembly it resolves. The JIT needs that assembly to compile the method, so the mod never runs. Put the hook in one method and the first use in another. Seen on a headset.
- A connection has one handler per message type and `SetHandler` replaces it without a word. Two mods on one number means the second takes the first's traffic. Pick a number no other mod claims (the message number registry (see `reference/message-numbers.md`) lists the known ones), and when two mods must share one, have a single mod own the handler, register last and forward.

In an API library, call each subscriber of your own events separately so one failing mod cannot stop the rest:

```csharp
foreach (Delegate d in action.GetInvocationList())
{
    try { ((Action)d)(); }
    catch (Exception ex) { Error(eventName + " handler " + Who(d) + " failed: " + ex); }
}
```

## Stripped members

> **Rule: Every game and Unity member you call must have code in the Quest build**
>
> IL2CPP strips what the game never called. The wrappers still show those members, some rebuilt from Unity's managed source, so the compiler cannot tell you. In the `dump.cs` that [Il2CppDumper](https://github.com/Perfare/Il2CppDumper) writes, a method with native code sits under a `// RVA: 0x...` line. `// RVA: -1`, or no entry at all, means it was stripped (an abstract method shows `-1` too, with a `Slot:`). A `get_X` or `set_X` is fine when a field `X` exists, because the wrapper reads the field. Run `membercheck` (is there code) and `dumpcheck` (does it exist with this signature) on every build. Each has caught misses the other did not.

Members found missing so far, with what we use instead:

| Member | State on Quest | Stand-in |
|---|---|---|
| `AssetBundle.LoadFromStream`, `LoadFromMemory` | no code | write the bytes to a file, `AssetBundle.LoadFromFile` |
| `TextMesh` setters other than text, font and alignment | stripped | TextMeshPro |
| `UnityEventBase.SetPersistentListenerState` | stripped | set `m_PersistentCalls.m_Calls[i].m_CallState` and `m_CallsDirty` |
| `Renderer.forceRenderingOff` | no code | `renderer.enabled = false` |
| `LayerMask.value` setter | no code | write `m_Mask` (untested) |
| `PhysicsScene.OverlapBox` | stripped | `OverlapCapsule` along the box's long axis, then a bounds filter |
| `Bounds.SqrDistance` | stripped | own min and max math |
| `MaterialPropertyBlock.isEmpty` | stripped | treat the block as empty |
| `AnimatorStateInfo.shortNameHash` | not usable | the field `m_Name` |
| `AnimatorControllerParameter.type` | stripped | none recorded; the port stopped needing it |
| `Mathf.PerlinNoise` | stripped | own value noise |
| `Graphics.Blit(src, dest, scale, offset)`, `RenderTexture.GetTemporary(w, h, depth, format)` | not in the dump | no pixel read back; use textures whole |
| `ColorUtility.ToHtmlStringRGB` | no code | own formatting |
| `JsonUtility.FromJsonOverwrite` | no native body | `JsonUtility.FromJsonInternal` |
| `QualitySettings.masterTextureLimit`, `maximumLODLevel`, `GetQualityLevel` | no code | none |
| `UnityEngine.AI.NavMeshAgent` | type not in the dump (`dumpcheck` reports it) | none: compile the code that names it out of the Quest build |
| Game `Stream.SerializeByte` | stripped | `SerializeBits(ref value, 8)`, the same bits on the wire |
| Game `Stream.TotalByteCount` | missing | `s.TryCast<StreamReader>().reader.TotalBits` |
| `CosmeticPacker.Input.Arguments` and `.PartId` getters | no compiled getter | the backing fields |
| `BoughtSkillVisualizer.Awake` | the method is absent (holders are baked) | act on the first message instead |
| `PickupDockVisualSettings.Evaluate` | never called on Quest | the headset draws through `EvaluateAndroid(DockVisual, Vector3)` |

Silencing a cloned `UnityEvent` without the stripped call, verified live on a headset:

```csharp
static int Off(UnityEventBase ev)
{
    if (ev == null) return 0;
    PersistentCallGroup group = ev.m_PersistentCalls;
    Il2CppSystem.Collections.Generic.List<PersistentCall> calls = group == null ? null : group.m_Calls;
    if (calls == null) return 0;
    int count = calls.Count;
    for (int i = 0; i < count; i++)
    {
        PersistentCall call = calls[i];
        if (call != null) call.m_CallState = UnityEventCallState.Off;
    }
    ev.m_CallsDirty = true;
    return count;
}
```

Not every member without a body is dead. Some property setters still work because the engine call behind them was kept: `Renderer.motionVectorGenerationMode`, `renderingLayerMask` and `rendererPriority` are proven on a headset. Treat such a member as unknown until you have seen it work, then record it in the `membercheck` allow file as a `standin`.

Confirmed to have code in the Quest build: `GameObject.CreatePrimitive`, `AssetBundle.LoadFromFile` and `LoadAsset(string, Type)`, `ImageConversion.LoadImage`, `MapBoardDirectRenderer.map` and `.mapBoard`, and the shaders `Unlit/Texture` and `Unlit/Color`. Of these, `CreatePrimitive` and `AssetBundle.LoadFromFile` have not yet been called by one of our mods on a headset. Not everything behaves like PC even when present: `Camera.main` is null on the headset because the player camera is not tagged. Take `PlayerController.Current.Camera`, or the enabled stereo camera with the highest depth.

## Your own types

A managed class is invisible to native code until you register it with `ClassInjector`. Three shapes are verified live on a headset.

**A MonoBehaviour.** Give it an `IntPtr` constructor, register once, add it by type:

```csharp
public class HipTick : MonoBehaviour
{
#if QUEST
    public HipTick(IntPtr ptr) : base(ptr) { }
    static bool _registered;
#endif

    public static void AddTo(GameObject go)
    {
#if QUEST
        if (!_registered)
        {
            ClassInjector.RegisterTypeInIl2Cpp<HipTick>();
            _registered = true;
        }
        go.AddComponent(Il2CppType.Of<HipTick>());
#else
        go.AddComponent<HipTick>();
#endif
    }
}
```

**A subclass of a game ScriptableObject.** Register, then create it with `ScriptableObject.CreateInstance(Il2CppType.Of<T>())` and `TryCast`. Its overrides need the next trap.

**A plain object that implements a game interface.** Derive from `Il2CppSystem.Object`, name the interfaces at registration, and construct through the injector's own constructor pair. Ask the runtime whether the game will accept it before you hand it over. The shape is verified live on a headset (an injected object standing in for the game's social client). The example below is a user of the game's virtual keyboard; the game calling it on a headset is not verified:

```csharp
public sealed class KeyboardUser : Il2CppSystem.Object
{
    public KeyboardUser(IntPtr pointer) : base(pointer) { }

    public KeyboardUser() : base(ClassInjector.DerivedConstructorPointer<KeyboardUser>())
    {
        ClassInjector.DerivedConstructorBody(this);
    }

    internal static bool Register()
    {
        ClassInjector.RegisterTypeInIl2Cpp<KeyboardUser>(new RegisterTypeOptions { Interfaces = new Type[] { typeof(IUseVirtualKeyboard) } });
        return IL2CPP.il2cpp_class_is_assignable_from(
            Il2CppClassPointerStore<IUseVirtualKeyboard>.NativeClassPtr,
            Il2CppClassPointerStore<KeyboardUser>.NativeClassPtr);
    }
}
```

Hand it to the game as the interface with `Cast<IUseVirtualKeyboard>()`.

> **Trap: An injected override silently never runs**
>
> **Cause.** On Quest, `ClassInjector` reads a game virtual's `bool` and `string` parameters as `Il2CppSystem.Boolean` and `Il2CppSystem.String`, so a managed override declared with the primitive or with `string` never matches and the vtable slot keeps the game's method. Parameterless overrides match, and interface slots are not affected. The only trace is an exception from the base method in the game's own `ErrorLogFile.csv`, never in the loader's log. Verified live on a headset: a settings drum that would not turn.
>
> **Rule.** After `RegisterTypeInIl2Cpp`, write the vtable entry yourself. We do it for every override of an injected game subclass, not only the `bool` and `string` ones, and log what was bound.
>
> **Check.** `quest_lint.py` rule `injected-override`. It drops to "check" when it sees the DLL writing vtable entries.

```csharp
internal static unsafe string Own<T>(string method)
{
    INativeClassStruct c = UnityVersionHandler.Wrap((Il2CppClass*)Il2CppClassPointerStore<T>.NativeClassPtr);
    Il2CppMethodInfo* ours = null;
    for (int i = 0; i < c.MethodCount && ours == null; i++)
        if (c.Methods[i] != null && NameOf(c.Methods[i]) == method) ours = c.Methods[i];
    if (ours == null) return "no " + method + " in the injected class";
    VirtualInvokeData* vt = (VirtualInvokeData*)c.VTable;
    for (int i = 0; i < c.VtableCount; i++)
    {
        Il2CppMethodInfo* m = vt[i].method;
        if (m == null || NameOf(m) != method) continue;
        if (m == ours) return method + " bound";
        vt[i].method = ours;
        vt[i].methodPtr = UnityVersionHandler.Wrap(ours).MethodPointer;
        return method + " slot " + i + " re-pointed";
    }
    return "no " + method + " slot in the vtable";
}
```

`NameOf` is `Marshal.PtrToStringAnsi(IL2CPP.il2cpp_method_get_name((IntPtr)m))`, and the project needs `<AllowUnsafeBlocks>true</AllowUnsafeBlocks>`. An injected quick-access wheel action calls `Own` for `Run`, `get_IsValid`, `get_IsActive`, `get_IsIgnored` and `get_HasEffectOnRun`: verified live on a headset. The trap was found on the Mods board of TavernEssentials Quest, which writes its vtable entries the same way.

Three habits around injection:

- **Guard a risky first use with a marker file.** Before adding an injected object to the game for the first time, write a marker file under your mod's `UserData` folder, and delete it once the object is in place. If the file is still there at the next start, the game died during that step, so leave the feature off and say why in the log. A native exit cannot be caught, but it can be remembered.
- **Injection does not make a game type.** Game attributes on an injected class still do nothing, and a subclass of a game class is still unknown to the game's registries.
- **You often do not need it.** Most of our ports inject nothing. They keep plain C# objects in a dictionary keyed by entity id and tick them from the mod's `OnUpdate` and `OnLateUpdate`. Use injection when the game must call your object (a wheel action, a keyboard user) or when a per-object Unity callback is much simpler than a manager.

## When your code runs

- **Game data may not be loaded at `OnInitializeMelon`.** Skills, trees and items load on first use. Check for what you need, and when it is missing retry from the update loop: every 60 frames, giving up with an error after 3600.
- **Do not depend on `OnLateInitializeMelon` alone.** Whether this loader calls it at the expected time is not proven on a headset. The ports that set up there also run setup at frame 300 if it never came.
- **Things disappear.** Client chunk streaming destroys and respawns entities, often with the same entity id, and can do it in the middle of your work. Check `== null` on every tick and release cleanly. Verified live on a headset: a portal unloaded during a crossing.
- **Catch per stage and name the failure.** One uncaught `NullReferenceException` in one lookup left a headset with no forest and half a world. Wrap each lookup, log which one failed, and carry on or stop on purpose.
- **Every call into the game crosses into native code.** Keep per-frame work light. Whole scene searches are the worst case: see Performance on Quest (see `quest/performance-on-quest.md`).

```csharp
internal static void Start(string when)
{
    if (done || setup == null) return;
    string missing = Plat.Missing();
    if (missing != null)
    {
        if (!waiting) { waiting = true; MelonEvents.OnUpdate.Subscribe(Tick); }
        return;
    }
    done = true;
    Run("setup", setup);
}

static void Tick()
{
    frames++;
    if (frames % 60 != 0) return;
    if (frames >= 3600) { done = true; Error("gave up"); return; }
    Start("frame " + frames);
}
```

### Coroutines

None of the ports behind this page starts a coroutine. Delayed and repeated work runs from `MelonMod.OnUpdate`, `OnLateUpdate` or `MelonEvents.OnUpdate.Subscribe` with a frame counter, as above. So a managed enumerator handed to the game or to the loader is untested here: treat it as unproven until you have seen it run on a headset. A patch aimed at one of the game's coroutines is a risk of its own, because the compiler-made state machine class can carry a different name in the Quest build.

## Which check catches which rule

| Rule | Caught offline by | Left to a headset |
|---|---|---|
| Game name in `MelonGame` | `quest_lint.py` `melon-game`, `membercheck` | |
| Constructed game type | `quest_lint.py` `constructs-game-type`, `membercheck` | |
| Stripped or missing member | `membercheck`, `dumpcheck` | members that work with no body |
| `is` and `as`, reflection by name | `membercheck` (listed, fails with `--strict`) | |
| Generic instance the game never used | `quest_lint.py` `missing-generic`, `membercheck` (listed) | enum keys in generic collections |
| Injected override with `bool` or `string` | `quest_lint.py` `injected-override` | whether your vtable write bound |
| Patch targets that are accessors, small, generic or state machines | `port_check.py` on the PC DLL (risks) | struct parameters, and whether a patch fires at all |
| Built-in `Standard` shader | `quest_lint.py` `standard-shader` | |
| Shared lists after a clone, delegates made in handlers, threads and garbage | nothing | all of it |

The commands are on the porting toolkit (see `porting/toolkit.md`). What only a headset can show, and how to find the call that ended the game when the log simply stops, is on Testing Quest mods (see `quest/testing-quest-mods.md`). The whole list of Quest traps by symptom is the Quest trap list (see `quest/quest-traps.md`).


---

# Harmony on Quest

File: `quest/harmony-on-quest.md`

What can be patched on IL2CPP and what silently cannot.

Patching works on the Quest build, and several of our mods depend on it, but it is not the patching you know from PC. On Mono, [HarmonyX](https://github.com/BepInEx/HarmonyX) rewrites IL. On the headset there is no IL, only native ARM64 code, so a patch is a native hook with a generated bridge into managed code. That changes which targets are safe: some crash the game the first time they run, some never fire, and one kind quietly breaks a different method. This page covers the mechanism, how we apply patches, the targets proven so far, each failure class, timing and what to do instead. The PC side is on Harmony patterns that work (see `client/harmony-patterns.md`).

## How a patch reaches native code

The loader ships [HarmonyX](https://github.com/BepInEx/HarmonyX) as `0Harmony.dll` in its `net8` folder. When you patch a wrapper method, [Il2CppInterop](https://github.com/BepInEx/Il2CppInterop) does the real work through its `Il2CppInterop.HarmonySupport` layer: it places an inline hook at the start of the target's native code and generates a bridge method (the log calls it a DMD, `il2cpp -> managed`) that turns the raw native arguments into wrappers, runs your prefix, the original and your postfix, and converts the result back. That outline is our reading of the headset logs and of the failures below, not a walk through the interop source.

Everything on this page follows from it:

- **There is nothing to transpile.** A transpiler edits IL, and the Quest game has none. `port_check.py` reports every transpiler as a blocker.
- **Only calls that enter the native method body are seen.** Where IL2CPP inlined the method into a caller, the hook is never reached.
- **The bridge has to be generated for the target's exact signature.** Some signatures cannot be bridged on ARM64, and some are bridged wrongly.
- **The hook needs room.** It overwrites the first instructions of the method. A method shorter than the hook loses more than itself.
- **A generic method is several native methods,** one shared by all reference type arguments and one for each value type argument the game used. A patch reaches one of them at most.
- **Every patched call crosses from native to managed and back.** On a method that runs every frame, that cost is yours.

Prefixes, postfixes, `__instance`, `__result`, named arguments and a prefix that returns `false` to skip the original all work. A virtual method can be patched too: a postfix on `UserGreeter.LoggedIn`, which is virtual, and a prefix on `VrMainMenu.JoinServer(GameServerInfo)` are both verified live on a headset.

## Applying patches

Patch by hand. The loader scans a mod's assembly for `[HarmonyPatch]` classes and applies them in one pass, and an exception from one target stops such a pass before the classes after it are patched. `[assembly: HarmonyDontPatchAll]` turns the scan off. (We have not had a pass fail on this game, because no port of ours uses it.) In our ports each hook is applied in its own try and counted, and the mod refuses to run when a hook it cannot live without is missing:

```csharp
public override void OnInitializeMelon()
{
    HarmonyLib.Harmony h = new HarmonyLib.Harmony("portalgun.quest");
    int patched = 0;
    patched += Patch(h, typeof(JoinServerPipeline), "ConnectionApprovedByServer", null, "Approved");
    patched += Patch(h, typeof(SpawnManager), "SpawnLocal", null, "Spawned");
    patched += Patch(h, typeof(SmoothLocomotion), "RepositionCharacter", "Reposition", null, typeof(float));
    patched += Patch(h, typeof(Pickup), "EnsureBestGrabFound", "BestGrab", null);
    if (patched < 2)
    {
        Error("the join or spawn hook is missing; Portal Gun stays off.");
        return;
    }
    Log(Version + " started (" + patched + "/4 hooks)");
}

int Patch(HarmonyLib.Harmony h, Type type, string method, string prefix, string postfix, params Type[] args)
{
    try
    {
        MethodInfo target = args.Length > 0 ? AccessTools.Method(type, method, args) : AccessTools.Method(type, method);
        if (target == null) throw new MissingMethodException(type.Name + "." + method);
        h.Patch(target, prefix == null ? null : new HarmonyMethod(typeof(Core), prefix), postfix == null ? null : new HarmonyMethod(typeof(Core), postfix));
        return 1;
    }
    catch (Exception e)
    {
        Error("hook " + type.Name + "." + method + " failed: " + e.Message);
        return 0;
    }
}
```

The `started (n/4 hooks)` line is what you look for first in a headset log.

Two more rules of application:

- **Target the method on the class that declares it.** Look it up on its own wrapper class, not on a subclass that inherits it. This is a rule we set ourselves; a lookup through a subclass is untested on a headset.
- **Order shared hooks with a priority.** Several mods postfix the same join method. Give the one that must run last a low priority: `post.priority = -1000`, or `new HarmonyMethod(...) { priority = Priority.Last }`.

> **Trap: Every patch runs twice**
>
> **Cause.** The loader already applies a mod's `[HarmonyPatch]` classes. A mod that also calls `PatchAll` in `OnInitializeMelon` patches everything a second time. A PC mod whose patch writes a message header then sends that header twice. Its own client reads it twice as well, so the pair works and only a third reader, such as a Quest port, sees the doubling.
>
> **Rule.** Either let the loader patch or patch by hand, never both. When you must read data written by a mod that does this, accept more than one identical copy: a reader that takes one to three covers it.
>
> **Check.** Capture one message and count the header copies. A doubled header reads like `24 0 24 24 0 24`.

## Targets that have worked

| Target | Patch | Public mods that use it | Proof |
|---|---|---|---|
| `UserGreeter.LoggedIn` | postfix | | verified live on a headset |
| `VrMainMenu.JoinServer(GameServerInfo)` | prefix | | verified live on a headset |
| `JoinServerPipeline.ConnectionApprovedByServer(Connection)` | postfix | [Portal Gun Quest](https://github.com/TownshipHarbor/PortalGun) and most ports | verified live on a headset |
| `SpawnManager.SpawnLocal`, taking `uint prefabHash` and `NetworkEntity __result` | postfix | [Portal Gun Quest](https://github.com/TownshipHarbor/PortalGun), [ArmorRestored](https://github.com/Nyx12012/ArmorRestored) 0.5.1 | verified live on a headset |
| `SmoothLocomotion.RepositionCharacter(float)` | prefix that skips | [Portal Gun Quest](https://github.com/TownshipHarbor/PortalGun) | verified live on a headset |
| `Pickup.EnsureBestGrabFound` | prefix | [Portal Gun Quest](https://github.com/TownshipHarbor/PortalGun) | verified live on a headset |
| `Window.SwitchToPanel(Panel)`, `Window.FinishSwitch(Panel)` | prefix | | verified live on a headset |
| `SocialTablet.StartupForLocalPlayer` (64 bytes of native code) | postfix | | verified live on a headset |
| `QuickAccessMenuController.InitializeControllerExtension` | postfix | [ArmorRestored](https://github.com/Nyx12012/ArmorRestored) 0.5.1 | verified live on a headset |
| `NetworkScene.Initialize(ISocket, Action<string>)` | prefix | [QuestForest](https://github.com/Nyx12012/QuestForest), [QuestOverworld](https://github.com/Nyx12012/QuestOverworld) | verified live on a headset |
| `RequestJoinMessage.Serialize` | postfix | [QuestForest](https://github.com/Nyx12012/QuestForest), [QuestPCContent](https://github.com/Nyx12012/QuestPCContent) | verified live on a headset |
| `StaticCaveChunk.Initialize()` | postfix | [QuestPCContent](https://github.com/Nyx12012/QuestPCContent) | verified live on a headset |
| `NameBoard.Setup` | postfix | QuestVoice | verified live on a headset |
| `JoinServerPipeline.ConnectionSequence(Connection, Stream)` | postfix | [QuestForest](https://github.com/Nyx12012/QuestForest) | verified live on a headset |
| `LoginManager.AutoLoginAsync` | prefix that skips | QuestLogin | verified live on a headset |
| `JoinResult.ErrorMessage` and `JoinResult.IsRecoverableFailure` (getters) | postfix | TavernEssentials Quest | in the released build; not verified to fire on a headset |
| `BoughtSkillVisualizer.Serialize(Stream, PlayerProgressionManager)` | prefix and postfix | [Skill Tree Pages Quest](https://github.com/TownshipHarbor/SkillTreePages) | verified on a local test server only, as a PC build |
| `PlayerProgressionManager.IsSlotAvailable` | prefix | [Skill Tree Pages Quest](https://github.com/TownshipHarbor/SkillTreePages) | verified on a local test server only, as a PC build |
| `PlayerMessageDisplay.Display(string, float, DisplayMessageType)` | prefix | [Repair Shop Quest](https://github.com/TownshipHarbor/RepairShop) | verified on a local test server only, as a PC build |
| `PlayerLikeSpectralGhost.SetupMaterials` | prefix | [Repair Shop Quest](https://github.com/TownshipHarbor/RepairShop) | verified on a local test server only, as a PC build |

What these have in common: reference type parameters, or plain `float` and `uint`, and a method body with real work in it. "As a PC build" means the same source, built as a PC mod, ran on a local test server. That proves the patch logic and says nothing about the bridge on ARM64.

`SpawnManager.SpawnLocal` is the standard spawn hook. Postfix it, look at the prefab hash, and keep a plain C# object per entity you care about: set it up once the entity reports `IsInitialized`, drop it when `IsBeingDestroyed`. It replaces every "search the scene for my things" loop.

## Targets that crash, corrupt or never fire

### A struct parameter passed by value

**Cause.** The bridge reads a value type argument from the raw register as if it were a pointer to a boxed value. ARM64 passes a struct of 16 bytes or less in registers, by value. `Vector3` is 12 bytes, `int?` is 8. The managed side then gets garbage, or the game crashes. We met this with an `int?` argument in an injected method. Detours go through the same trampolines, so we apply the rule to patches too. No port of ours kept such a patch, so we have no record of one crashing: this section is a rule by extension, where the `out` struct case below is a recorded crash.

**Rule.** Never patch a method that takes a struct by value. `float`, `uint` and reference types are fine.

**Check.** List the parameter types of every target before you build. Any `Vector3`, `Quaternion`, `Color`, nullable or other struct is a fail. Only a headset shows the crash.

The PC original of [Portal Gun](https://github.com/calebv2/Portal-Gun) patches `SmoothLocomotion.ApplyMovement`, `HandleTeleport`, `RepositionCharacter(float)`, `CheckForInfiniteFall` and `IsCloseToGround`. The port keeps the one that takes a `float` and does the rest from per-frame ticks.

### An out or ref struct parameter

**Cause.** It is tempting to think an `out` struct is safe because it travels as a pointer. It is not: the bridge cannot be generated. Verified live on a headset. A port kept the original's postfix on `PickupDock.GetPositioning`, which returns `bool` and has three `out` structs, and the game closed the first time anything docked:

```
System.InvalidProgramException: Invalid IL code in DMD (il2cpp -> managed) GetPositioning (intptr, intptr, intptr, byte, UnityEngine.Vector3&, UnityEngine.Quaternion&, UnityEngine.Vector3&, Il2CppMethodInfo*)
```

**Rule.** Never patch a method with a struct passed by `out` or `ref`. Compile such patches out of the Quest build and reach the result another way.

**Check.** The patch applies without complaint, and a PC build of the same source passes on a local test server. The exception appears in the headset log at the first call, so exercise the path on a headset and read the log.

### A method too small to hold the hook

> **Trap: An unrelated method starts misbehaving**
>
> **Cause.** The inline hook is longer than the method it was written into, so it spills into the next method in the binary. An 8 byte getter, `MicMuteQuickAccessAction.get_IsValid`, was hooked and the write ran over the hook already sitting on its neighbour `get_IsActive`. The symptom was a crash in voice, nowhere near the patch. Verified live on a headset.
>
> **Rule.** Never hook an IL2CPP method shorter than 16 bytes. Call a tiny getter; do not patch it. The 8 byte spill and the 16 byte floor are what the evidence gives. Hooks on methods of 52, 64 and 72 bytes are in mods that run on headsets, and the 64 byte one is verified to fire.
>
> **Check.** Look the method's size up in `script.json` from the [Il2CppDumper](https://github.com/Perfare/Il2CppDumper) output before you write the patch.

### A method IL2CPP inlined

**Cause.** A small method may be compiled into its callers. The hook sits on a body nobody calls, the patch applies cleanly, and nothing ever fires. Property accessors are the usual victims.

**Rule.** Treat short methods and accessors as suspect. `port_check.py` marks patches on accessors and on methods of 24 bytes of IL or less as risks. When you need one anyway, keep a second route: back a postfix on a 64 byte method such as `SocialTablet.StartupForLocalPlayer` with a `FindObjectsOfType` scan in case it never fires. On a headset that postfix did fire.

**Check.** Log from inside the patch the first time it runs, and exercise that path on a headset. A patch that applies and never logs was inlined or sits on the wrong method.

### A method that is not there, or not the one the Quest calls

**Cause.** The Quest build is not the PC build with a different compiler. `BoughtSkillVisualizer` has no `Awake` on Quest, because its holders are baked. The dock bubble is drawn through `EvaluateAndroid(DockVisual, Vector3)`, so a postfix on `PickupDockVisualSettings.Evaluate` never runs, and the method that does run takes a struct by value.

**Rule.** Confirm each target exists in the Quest dump and that the Quest code path goes through it. `port_check.py` reports a target missing from the Quest wrappers as a blocker. A target you name by a string is not a member reference, so `membercheck` only lists the lookup for you and `dumpcheck` does not see it: find the method in `dump.cs` yourself and confirm it sits under a `// RVA: 0x...` line (`RVA: -1` means no code).

**Check.** `AccessTools.Method` returns null for a missing target, which the counted `Patch` helper above turns into a logged failure.

### Generic methods and state machines

A patch on a generic method hits one native copy at most. A patch on the body of a coroutine or async method targets the `MoveNext` of a class the compiler named, and that name can differ in the Quest build. `port_check.py` lists both as risks. We have no proven patch of either kind, so plan around them.

The method that starts an async operation is an ordinary method and can be patched: QuestLogin skips `LoginManager.AutoLoginAsync` with a prefix and starts its own login instead, verified live on a headset. That replaces the call; it does not reach inside the state machine.

### Parameter types at a glance

| Parameter | Status |
|---|---|
| Game and Unity reference types, delegates | proven on a headset |
| `float`, `uint` | proven on a headset |
| `string`, enums | used by ports verified only on a local test server, as a PC build |
| A struct by value (`Vector3`, `Quaternion`, `int?`) | never patch |
| A struct by `out` or `ref` | never patch: the game exits at the first call |

## When to patch, and when to act

Patch in `OnInitializeMelon`. The targets are native methods that exist from the first moment, so patching does not depend on any game data being loaded. Acting is a different matter:

- **Game data arrives later.** Skills, items and prefabs load on first use, and the prefab map fills in batches. A patch should record that something happened and let the update loop do the work when the data is there. See IL2CPP rules for this game (see `quest/il2cpp-rules.md`).
- **Use the join hook as the reset point.** `JoinServerPipeline.ConnectionApprovedByServer` runs once per server joined. In its postfix set a flag and attach your message handlers to the new connection; in `OnUpdate` clear what belonged to the last server.
- **A start method you hooked on PC may not exist.** Where the Quest build has no `Awake` to hook, act on the first message the object receives instead.
- **Pools are lazy.** The game fills an object pool on first use, so editing a pooled prefab at start, before anything was taken from the pool, changes every instance.
- **Loader plugins patch earlier, and you cannot ship one.** A plugin's `OnPreModsLoaded` runs before any mod, but the Download board (see `quest/mods-board.md`) delivers mods only.

```csharp
static void Approved(Connection connection)
{
    try
    {
        _reset = true;
        Sync.Listen(connection);
    }
    catch (Exception e) { Error("new connection: " + e); }
}

static bool Reposition(SmoothLocomotion __instance)
{
    try { return !Passage.IsPassing(__instance); }
    catch (Exception) { return true; }
}
```

## Inside a patch

- **Catch everything.** Wrap the whole body, return the safe answer from the catch (a prefix returns `true` so the original still runs), and log each distinct error once so a per-frame fault does not flood the log.
- **Compare pointers.** `__instance` is a fresh wrapper on every call. Remember objects by `__instance.Pointer`, and write `(object)x == null` when you mean "no reference".
- **Do not create IL2CPP delegates in a patch that runs inside one of the game's handlers.** Create them once, at init. See the delegate trap on IL2CPP rules for this game (see `quest/il2cpp-rules.md`).
- **Keep it cheap.** A whole scene search costs 10 to 12 ms on a large world however little it finds. That is what the spawn hook is for.

> **Trap: Reading a few bits and rewinding corrupts the next read**
>
> **Cause.** `BitReader.BackTrack` inside one 32 bit word does not restore the bits. A prefix that peeks at a game stream and rewinds leaves the game reading garbage.
>
> **Rule.** Never peek at a few bits of a game stream and rewind. Parse a `Clone()` of it (the receive buffer is 2048 words, so the copy is cheap) and consume from the live stream only once you have decided the data is yours.
>
> **Check.** Run the parser over thousands of random stock messages and require that it never claims one.

```csharp
Il2CppSystem.Object o = s.Clone();
GameStream copy = o == null ? null : o.TryCast<GameStream>();
Il2CppAlta.Serialization.StreamReader r = s.TryCast<Il2CppAlta.Serialization.StreamReader>();
uint total = r == null || r.reader == null ? 0 : r.reader.TotalBits;
```

## Hooks below your mod

The interop layer hooks a handful of runtime functions for its own use, below any mod. A mod can do nothing about them, so test on the community build, where they are known to work.

Three lines appear in every headset log and are not your patch failing:

- an `Il2CppInteropFixes` error with `MissingMethodException: RegisterTypeOptions.set_LogSuccess`,
- a `DotnetAssemblyLoadContextFix` error with `Null method for MelonLoader`,
- an `IL Compile Error` line.

They are the loader's own early fixes. Class injection and patching work without them.

When a patch or any other interop call ends the game natively, the loader's log simply stops. Leave breadcrumbs in Android's own log before each risky first call, and register an exit callback that says the last crumb is the culprit. Bionic exports no `atexit`, so use `__cxa_atexit`:

```csharp
[DllImport("liblog.so", EntryPoint = "__android_log_write")]
static extern int LogWrite(int prio, [MarshalAs(UnmanagedType.LPUTF8Str)] string tag, [MarshalAs(UnmanagedType.LPUTF8Str)] string text);

[DllImport("libc.so", EntryPoint = "__cxa_atexit")]
static extern unsafe int AtExitRegister(delegate* unmanaged<IntPtr, void> fn, IntPtr arg, IntPtr dso);

internal static void First(string what)
{
    if (firsts.Add(what)) LogWrite(4, Tag, "first " + what);
}

internal static unsafe void WatchExit()
{
    AtExitRegister(&AtExit, IntPtr.Zero, IntPtr.Zero);
}

[UnmanagedCallersOnly]
static void AtExit(IntPtr arg)
{
    LogWrite(4, Tag, "native exit(): the last crumb above is the call that ended the game");
}
```

The function pointer needs `<AllowUnsafeBlocks>true</AllowUnsafeBlocks>` in the project. Also set a flag in `AppDomain.CurrentDomain.ProcessExit` and stay silent in `AtExit` when it is set, so an ordinary quit is not reported as a native exit.

Crumb the first `new GameObject`, `AddComponent`, `CreateInstance` and patch of each kind, not every call: Android's log daemon prunes an app's oldest lines when it floods, so a per-frame crumb must be limited to a short window. Reading that log is covered on Headset operations with adb (see `quest/headset-operations.md`).

## What to do instead of a patch

Most patches a PC mod carries are not needed on the headset, or have a route that involves no hook at all.

| The PC mod patches | On Quest | Example |
|---|---|---|
| A server-side method | Nothing. The server keeps running the PC mod | [CustomRecipesAPI Quest](https://github.com/TownshipHarbor/CustomRecipesAPI) has no patch at all |
| Movement methods with struct parameters | A per-frame tick from `OnUpdate` and `OnLateUpdate`, plus the one safe prefix | [Portal Gun Quest](https://github.com/TownshipHarbor/PortalGun) tests the capsule against the portal each frame and leases colliders with `Physics.IgnoreCollision` |
| A positioning method with `out` structs | An injected component that sets the pose in `LateUpdate` | `HipTick` in SatchelQuest, verified live on a headset |
| A draw method the Quest does not call | A per-frame tick that hides or changes the thing | the hip bubble in SatchelQuest |
| A MonoBehaviour's `LateUpdate` | Find the component, disable it, and drive what it drove | mouth animation in QuestVoice |
| Something to find new objects | The `SpawnManager.SpawnLocal` postfix, or the game's own lists such as `Player.AllPlayers` | [ArmorRestored](https://github.com/Nyx12012/ArmorRestored) 0.5.1 |
| A method to learn about docking | The game's events: `PickupDock.ItemDocked`, `ItemUndocked`, and `OverridePositioning` | noted, not yet used by a port |
| A receive method | Your own handler: `connection.SetHandler` or `entity.MessageHandler.SetHandler` | every port with a wire |
| A render callback | `Application.add_onBeforeRender` with a converted delegate | worker animation in [Repair Shop Quest](https://github.com/TownshipHarbor/RepairShop) |
| A virtual on a game class | An injected subclass with its vtable entries written by hand | a quick-access wheel action, verified live on a headset |
| A tiny getter | Call it. Never hook it | |

The injected component that replaced the crashing `out` struct patch:

```csharp
public void LateUpdate()
{
    if (_bag == null) _bag = Plat.Get<Pickup>(this);
    if (_bag == null) return;
    PickupDock dock = _bag.Dock;
    if (!HipFit.IsHip(dock)) { _dock = 0; return; }
    int id = dock.GetInstanceID();
    if (id != _dock)
    {
        _dock = id;
        _ok = HipFit.FacingOut(dock, out _rotation, out _position);
    }
    if (!_ok) return;
    Transform snap = dock.SnapPoint != null ? dock.SnapPoint : dock.transform;
    transform.SetPositionAndRotation(snap.TransformPoint(_position), snap.rotation * _rotation);
}
```

The pose is worked out once per dock and applied every frame while the bag hangs on a hip. Note what the first attempt at a hook-free fix got wrong: relying on the item's own `CustomDockPositioning` hung the bag high and sideways, because on PC it was the patch, not that field, that placed it. When you remove a patch, reproduce what the patch did, not what the data suggests. How to register and add such a component is on IL2CPP rules for this game (see `quest/il2cpp-rules.md`).

## Proving a patch

> **Check: Before and on the headset**
>
> 1. Run `port_check.py` on the PC DLL. It lists every [HarmonyX](https://github.com/BepInEx/HarmonyX) target it found, with transpilers and missing targets as blockers and accessors, small, generic and state machine targets as risks. See the porting toolkit (see `porting/toolkit.md`).
> 2. Write down the parameter types of every target you keep. Remove any with a struct by value, `out` or `ref`.
> 3. Find each target in `dump.cs` and confirm it sits under a `// RVA: 0x...` line, then look up its native size in `script.json`.
> 4. Build and run the usual checks. `membercheck` lists your `AccessTools` lookups among the reflection by name: each line is a target you should already have confirmed in step 3.
> 5. On the headset, read the `started (n/m hooks)` line, then exercise each patched path and look for its first-fire log line. A patch that applies and never logs is inlined or on the wrong method.

A PC build of the same source cannot stand in for step 5. The port that crashed on its `out` struct patch had passed as a PC build on a local test server, because on Mono that patch is perfectly legal. What else only a headset shows is on Testing Quest mods (see `quest/testing-quest-mods.md`).


---

# A port, step by step

File: `porting/step-by-step.md`

The method we use for every port, from the first scan to a headset run.

This is the method every port in the case studies (see `porting/case-studies/index.md`) followed, in ten phases. Each phase says what to do, what proves it is done, and what usually goes wrong, with the port where we learned it. The code for each change is on the translation table (see `porting/translation-table.md`), and the commands are on the porting toolkit (see `porting/toolkit.md`). If you have not read Porting PC mods to Quest (see `porting/index.md`), read it first: it explains why a port is the player half only.

## Before you start

You need:

- The toolkit and what it asks for: Python 3.9 or newer, the .NET 8 SDK, the PC game's `Managed` folder, the `net8` and `Il2CppAssemblies` folders of [LemonLoader](https://github.com/LemonLoader/MelonLoader), and the [Il2CppDumper](https://github.com/Perfare/Il2CppDumper) output for the Quest game (`dump.cs` and `DummyDll`). Setting up for Quest modding (see `quest/setup.md`) says where each comes from.
- The PC game with [MelonLoader](https://github.com/LavaGang/MelonLoader), to run the PC twin.
- A dedicated server you control that runs the original mod and the Quest scene. See Running a community server (see `hosting/running-a-server.md`).
- A headset in developer mode with the modded client. See Headset operations with adb (see `quest/headset-operations.md`).

From phase 7 on you also want a local test server on your PC. Every check in this method can be done by hand: run the server, join once with the author's client and once with the twin, and compare the logs.

## 1. Permission, the exact release and its source

Ask the author, or confirm that the licence allows a port. Record the licence line and the author line you will ship. Our ports carry the author string `<original author>, ported by Shadow` in `MelonInfo`. The rest of that routine is on Publishing a port (see `porting/publishing-a-port.md`).

Then collect the exact release that servers run: the release DLL, the tagged source, and any asset bundle or art. Write the version numbers down, including the version of every library the mod uses. Where the author publishes checksums, check the DLL against them.

Read the source if it is public. When only a DLL exists, decompile it with [ILSpy](https://github.com/icsharpcode/ILSpy) and pass the game's `Managed` folder and the PC `MelonLoader\net35` folder as reference paths (`-r` on [ilspycmd](https://github.com/icsharpcode/ILSpy)). Without the references the decompiler writes `ref` where the source said `out`, and you will port the wrong signature. See Reverse engineering the game (see `setup/reverse-engineering.md`). A decompile of someone's release is part of what you ask permission for.

Pin what you ported from. Keep either a diff of your `src\` against the author's release (ours live in `docs\DIFF-FROM-<version>.diff`) or a hash list of the author's source files, so that a later PC release can be ported hunk by hunk instead of from nothing.

**Done when.** You can name the version of the mod and of each library the server will run, you hold those exact files, and the author's answer is on record.

**What goes wrong.**

- You port the repository head and servers run something else. [SyncLib](https://github.com/MrDuckTheFifth/SyncLib)'s public source is 1.0.4, while a modpack in use ships a 1.1.1 build with a different wire: chunked messages with a hash, and a report the client must send back before the server spawns custom prefabs to it. [SyncLib Quest](https://github.com/TownshipHarbor/SyncLib) speaks both because both are in use.
- You trust a description over the DLL. [Skill Tree Pages](https://github.com/calebv2/Skill-Tree-Pages) was described as needing [SyncLib](https://github.com/MrDuckTheFifth/SyncLib), and neither its DLL nor its source references it. The reference list that `port_check.py` prints is the truth.
- A repository with no licence file is not permission. Ask.

## 2. Scan the PC DLL

```powershell
py -3 port_check.py MyMod.dll --managed "<GAME_DIR>\A Township Tale_Data\Managed" --quest-assemblies <Il2CppAssemblies>
```

The report has four groups: blockers, rewrites, risks and info. The toolkit page explains every finding. From it, and from reading the source, write a one page plan with five lists.

1. **What a Quest player's game needs from the mod.** Registry entries the client resolves, checks the client runs itself, drawing, input, messages it must read or send. Everything else is server only and gets no Quest code. For [CustomRecipesAPI](https://github.com/CG-Nik/CustomRecipesAPI) that list was the `MouldDefinition` registry, the press dock filters, the chisel definitions and one page collection. Smelting, and the `SpawnHelper.Spawn` patch that offsets smelted items, stayed on the server.
2. **Libraries.** Every referenced assembly that is not the game, the loader or the runtime needs its own Quest build first. That fixes the order of work: [CustomRecipesAPI Quest](https://github.com/TownshipHarbor/CustomRecipesAPI) before [MetalHandleMoulds Quest](https://github.com/TownshipHarbor/MetalHandleMoulds), and [CustomSkillsAPI Quest](https://github.com/TownshipHarbor/CustomSkillsAPI) and [HandOnSideStructurePatch Quest](https://github.com/TownshipHarbor/HandOnSideStructurePatch) before [StingerReadded Quest](https://github.com/TownshipHarbor/StingerReadded).
3. **[HarmonyX](https://github.com/BepInEx/HarmonyX) targets.** Take them from the info group and look at each target's full parameter list now. A target that takes a struct by value, by `out` or by `ref` cannot be patched on Quest, so its replacement is a design decision, not a line edit.
4. **Assets.** Every bundle, texture, shader and embedded resource, and what kinds of object each bundle holds.
5. **Networked content.** Every prefab, item, recipe or skill the mod registers, its hash, and where the number comes from: sent by the server at join, or fixed in code.

**Done when.** The plan exists and each blocker has a named answer: stays on the server, port the library first, or redesign.

**What goes wrong.**

- The report covers the whole DLL. A blocker in the server half is not a blocker for the port. The scan of Hydrate or Diedrate Quest found two blockers, and both were console attributes in server code.
- Exit code 1 means findings, not a failed run.
- A patch that picks its target in code (`TargetMethod`) is only listed. Check that target by hand.
- Game members the tool could not find in the PC assemblies either are counted and not judged.

## 3. Set up the two-target project

```powershell
py -3 new_port.py MyMod --out <WORKSPACE>\MyMod --pc MyMod.dll --managed "<GAME_DIR>\A Township Tale_Data\Managed"
```

Add `--library` when other mods reference yours. The folder it writes is described on the toolkit page, and the reasoning for the layout is on Project layout for one, two and three targets (see `setup/project-layout.md`). Our ports add two folders to it: `test\` (one test mod source built for PC and for Quest, which calls every API a library offers) and `docs\`.

The rules the scaffold encodes, and that you must keep when you edit it:

- **One source, two builds.** `quest\` builds `src\` for `net8.0` with `QUEST` defined. `twin\` builds the same files for `net472` with `TWIN` defined, against the PC `MelonLoader\net35\MelonLoader.dll` and only the `Managed` DLLs the mod needs. Mods written for the old C# 5 compiler can build their twin with the Framework `csc.exe` instead.
- **Everything that differs goes in `src\Plat.cs`.** The author's files keep their names, order and as many of their lines as possible. That is what keeps the diff against the next PC release readable.
- **Names.** Either the scaffold's `quest\QuestNames.cs` (global usings for the `Il2Cpp` namespaces plus empty copies of the PC namespaces, so the author's `using Alta.Inventory;` lines compile unchanged), or explicit `#if QUEST` using blocks per file. The first keeps the original files closest to the author's.
- **Identity.** `MelonGame` differs per build. A mod's twin gets a different mod name (`SatchelTwin`, `PortalGunTwin`) so the two can never be confused in a log. A library keeps the PC assembly name in both builds, so that the author's own dependants load against it.
- **References are never copied.** Every reference in the Quest project is `Private="false"`. A dependant references the Quest build of its library and declares `[assembly: MelonAdditionalDependencies("CustomRecipesAPI")]` exactly as on PC.
- **Resources keep their PC names.** Give each embedded resource an explicit `LogicalName` equal to the name the PC code asks for.
- **The twin refuses to be a server.** It is a test build of a player half. Ours log an error and set nothing up when started on a server:

```csharp
#if !QUEST
if (UnityEngine.Application.isBatchMode || Array.Exists(Environment.GetCommandLineArgs(),
    arg => arg.Equals("/start_server", StringComparison.OrdinalIgnoreCase)))
{
    setup = null;
    Error("this is the PC test build of a Quest port. Servers need the original DLL. Nothing is set up");
    return;
}
#endif
```

**Done when.** The empty scaffold builds for both targets with warnings as errors, and `quest_lint.py` passes on the Quest DLL.

**What goes wrong.**

- `MelonGame("Alta", "A Township Tale")` in the Quest build. The Quest game calls itself `Att_Quest` and skips the mod as incompatible. `quest_lint.py` rule `melon-game` catches it.
- A mod method named `Register` hides `MelonBase.Register` on the Quest loader's base class, which is an error under warnings as errors. Rename yours.
- For a content mod built on [SyncLib](https://github.com/MrDuckTheFifth/SyncLib), the Quest mod's `MelonInfo` name must equal the PC mod's name, because the server keys prefabs as `"<id> (<mod name>)"`.
- In a PowerShell build script a local variable `$probe` is the same variable as a `-Probe` switch: PowerShell names ignore case. Never reuse a parameter name as a local.

## 4. Move the source in and fix it by category

Copy the player-side files into `src\`. Then work through the scan's groups in order. Do not fix by compiler error alone: the compiler accepts most of what fails on a headset.

### Blockers

| Finding | What we did |
|---|---|
| Uses a library that is not part of the game | Port the library first. Or remove the need: there is no Newtonsoft.Json on the headset, so carry a small JSON reader of your own in both builds, or, for a single message, read it with a regular expression as [Portal Gun Quest](https://github.com/TownshipHarbor/PortalGun) does |
| A type or member does not exist in the Quest build | Find the route the Quest build does have. `BoughtSkillVisualizer` has no `Awake` on Quest, so [Skill Tree Pages Quest](https://github.com/TownshipHarbor/SkillTreePages) does that work when the first page message arrives. The stand-ins we know are in the translation table |
| A game attribute on mod code | Console `[Module]` and `[Command]` classes stay on the server. Where the game fills fields from attributes such as `[GetComponentsInChildren]`, write the same assignments as a table by hand and check it field by field against a dump from the server. Decompile the type first: the attribute's named arguments (`Type`, `IncludeInActive`) do not show in a member list |
| A mod class subclasses a game class or implements a game interface | Class injection when the game must call the object (a wheel action, a keyboard user). Otherwise turn the class into a plain object ticked from `OnUpdate` |
| A transpiler | Redesign as a prefix, a postfix or a tick. Nothing edits IL on Quest |
| A Harmony target that does not exist on Quest | Find what the Quest build calls instead, and check that it can be patched at all. The scan cannot see a target that exists and is never called: the PC game draws dock bubbles in `PickupDockVisualSettings.Evaluate`, the headset in `EvaluateAndroid(DockVisual, Vector3)`, which takes a struct and so cannot be patched either |

### Rewrites

These are mechanical once `Plat.cs` exists. Each row has its code on the translation table.

| PC code | Port |
|---|---|
| LINQ over `Item.All`, `ProfessionSkill.All` or `PrefabManager.AllPrefabs` | `HashedGeneralValue<T>.CheckItems()` then the `items` dictionary by hash. `PrefabManager.PrepareSpawnSetups()` then `prefabMap` |
| Private fields by reflection, `Traverse`, `AccessTools` | The wrapper's property under `#if QUEST`, the reflection kept in the twin branch |
| `new` of a game type | A clone of an instance the game made, `Object.Instantiate`, the type's own `Copy()`, `ScriptableObject.CreateInstance(Il2CppType.Of<T>())`, or reuse |
| A managed array or list stored in a game field | `Il2CppReferenceArray<T>`, `Il2CppStructArray<T>`, an `Il2CppSystem` list filled by hand |
| `is`, `as`, `ReferenceEquals`, sets keyed by object | `TryCast<T>()`, `Pointer` |
| Generic Unity calls (`GetComponent<T>`, `Resources.Load<T>`, `LoadAsset<T>`) | The non-generic overload with `Il2CppType.Of<T>()`, then `TryCast<T>()` |
| A game delegate made from a mod method | `DelegateSupport.ConvertDelegate`, once, kept in a static |
| `foreach` or LINQ over a game collection | An index loop, or `GetEnumerator()` and `MoveNext()` |
| A path worked out from the assembly's location | `MelonEnvironment.UserDataDirectory` |
| `TextMesh` | TextMeshPro |

### Risks

- **Per-frame work.** Each call into the game crosses into native code, so cache what you fetch. Above all, remove whole-scene searches from ticks. On a large world (567,000 loaded objects) every `FindObjectsOfType` or `FindObjectsOfTypeAll` cost 10 to 12 ms however little it found. Track objects from a creation hook such as a `SpawnManager.SpawnLocal` postfix, or read the game's own lists: `Player.AllPlayers` took under 0.001 ms where a search took 10.2 ms (measured, see Performance on Quest (see `quest/performance-on-quest.md`)).
- **Patches on accessors and small methods.** IL2CPP may inline them, and then the patch misses those calls. Keep a fallback: a patch on the 64 byte `SocialTablet.StartupForLocalPlayer` can be paired with a scan that finds the tablet if the hook never fires. On the headset that hook did fire (verified live).
- **Generic methods and state machines.** A generic method has one native copy per type argument and a patch reaches one at most. Compiler-made class names can differ between the builds.

### What the scan cannot see

**Harmony targets with struct parameters.** Read the parameter list of every target. Any `Vector3`, `Quaternion` or other struct, whether by value, `out` or `ref`, means no patch. The `out` case is a recorded crash (below). The by-value case is a rule we apply because detours use the same trampolines that failed on a small struct in an injected method, and no port of ours kept such a patch to find out. Parameters proven on a headset are reference types, `float` and `uint`. [Portal Gun](https://github.com/calebv2/Portal-Gun)'s PC client patches five movement methods. The port keeps one, `SmoothLocomotion.RepositionCharacter(float)`, and does the rest from per-frame ticks. Apply the patches that remain by hand, one `try` per hook, count them, and refuse to start when an essential one is missing. Harmony on Quest (see `quest/harmony-on-quest.md`) has the mechanism.

> **Trap: The game closes the first time anything docks**
>
> **Cause.** SatchelQuest 1.0.0 kept the PC mod's postfix on `PickupDock.GetPositioning`, which returns a bool and three `out` structs, on the belief that `out` parameters are only pointers. On the headset the first dock threw `InvalidProgramException: Invalid IL code in DMD (il2cpp -> managed)` and the game closed. The PC twin cannot reproduce it.
>
> **Rule.** Never patch a method with struct parameters on Quest, by value, `out` or `ref`. Use a tick, a game event or an injected component. Version 1.0.2 sets the hip pose from an injected `HipTick` component in `LateUpdate`.
>
> **Check.** List every patch target with its parameter types before the first headset run.

When you drop a patch, reproduce what the patch did, not what the game data suggests. SatchelQuest 1.0.1 removed that postfix and left the hip pose to the item's own dock position: the bag hung high and stuck out sideways, because the postfix was what placed it. Version 1.0.2 works the original's pose out from the dock's snap point.

**Construction.** Every `new` of a game type must go, including ones hidden in helper methods. The usual replacement is a clone of a donor the game already has, then every field set the way the constructor would have set it. A clone shares the donor's lists, so give it fresh ones: [CustomSkillsAPI Quest](https://github.com/TownshipHarbor/CustomSkillsAPI) clones a tree's first `ProgressionSlot` and must replace `inheritSlots`, because the game later writes into that list.

**Stripped members.** Calls such as `AssetBundle.LoadFromStream`, most `TextMesh` setters and `Stream.SerializeByte` compile and have no code on the headset. Only phase 6 finds them.

**Assets.** A headset cannot load a Windows bundle, and the PC mod's custom shaders have no Quest programs. Decide per bundle:

- Only meshes, `MonoBehaviour` data and `MonoScript` objects: mark a copy for Android with `questbundle`, embed it, write it to a file at run time and load it with `AssetBundle.LoadFromFile`. [MetalHandleMoulds Quest](https://github.com/TownshipHarbor/MetalHandleMoulds) does this with the author's bundle, proven byte for byte equal object by object; the marked copy has not yet been loaded on a headset.
- Textures, materials, shaders or audio: rebuild the bundle in Unity 2020.3 for Android if you have the project. If you do not, bake the art at build time into your own pack (decode DXT to RGBA, cap the sizes, bake atlas and tiling transforms into the UVs), embed the pack, and rebuild meshes, textures and materials at run time with the game's own `Township Tale/Cheap/SimpleStandard` shader.
- An asset that is a copy of a game asset needs no bundle. [StingerReadded](https://github.com/CG-Nik/StingerReadded)'s bundled skill equals the game's Power Hit except for five fields, so the port instantiates the headset's own Power Hit and edits it.
- Custom script components inside a bundle load as missing scripts on IL2CPP. [SyncLib Quest](https://github.com/TownshipHarbor/SyncLib) reads their serialized values from the bundle's type trees with [AssetsTools.NET](https://github.com/nesrak1/AssetsTools.NET) instead.

Set `hideFlags |= HideFlags.DontUnloadUnusedAsset` on every asset the mod loads or creates. More on Assets on Quest (see `quest/assets-on-quest.md`).

**Networked shape.** When the mod builds a networked prefab in code, the headset must build the same embedded entities, in the same order, with the same hashes and behaviours, because the client initialises embedded entities by index. Follow the original builder step for step, keep even the parts that look unused, and make the result printable: one line per embedded entity with its path, hash and behaviour list. SatchelQuest compares those lines with the server's own, baked into the DLL, and registers nothing when they differ. Let the compare tolerate decimals: Mono and .NET 8 print the same float differently. A second form needs no server: a small PC probe mod loaded beside the original prints the layout at the main menu, the port prints the same block on the headset, and the two logs must match line for line (this form is built, not run). A prefab built from nothing also needs `NetworkPrefab.entity` and `NetworkEntity.prefab` linked by hand and its behaviours array filled, or `SpawnExisting` throws. A grabbable clone must have the same grab setup as the server's clone, or the server refuses every grab.

**The wire.** Keep message numbers and bytes identical to the PC client (see the message number registry (see `reference/message-numbers.md`)). A connection holds one handler per message type and `SetHandler` replaces silently, so when two headset mods need the same type, one of them owns it and forwards. Handlers run on the network path: read, store under a lock, and parse in `OnUpdate`. Never peek at a game stream and rewind it: parse a `Clone()`. Port what the server really sends, not what the source suggests: a mod whose patches are installed twice writes its header twice, so [Skill Tree Pages Quest](https://github.com/TownshipHarbor/SkillTreePages) accepts one to three copies. See Custom network messages (see `server/custom-messages.md`).

**Timing.** On Quest the game's tables may not be loaded at `OnInitializeMelon`, and the prefab map fills in batches (one headset start showed 43, then 156, then 252 prefabs). Set up at `OnLateInitializeMelon` with a frame-count fallback, retry while something is missing, retry when the prefab count changes, and never fail for good on a miss. Never call `HashedGeneralValue<T>.Get` before the items have loaded: on a miss with an empty table it marks the registry failed for the rest of the session.

**Libraries.** Keep the assembly name, version, namespaces and every public signature, with managed parameter types (`List<uint>`, `Sprite[]`), and convert inside. Keep even empty classes that only exist for parity. Invoke each event subscriber on its own so that one dependant's exception does not stop the others. Calls that only mean something on a server stay inert, as they are on a PC client.

**Coexistence.** The port must do nothing on a server without the mod, and should stand aside when the original is present. [StingerReadded Quest](https://github.com/TownshipHarbor/StingerReadded) logs a warning and changes nothing when it finds the author's PC mod loaded, which can only happen on a PC, with the twin installed beside the original.

**One server after another.** A headset player moves between servers in one session, so nothing one server sent may leak into the next. [SyncLib Quest](https://github.com/TownshipHarbor/SyncLib) clears its registry on every new connection and registers again from what that server sends, and [Portal Gun Quest](https://github.com/TownshipHarbor/PortalGun) unregisters its prefabs when a later server does not list them.

**Parity over taste.** Where the original behaves in a way the server depends on, copy it, even when it looks unintended. [SyncLib Quest](https://github.com/TownshipHarbor/SyncLib) reproduces five such behaviours of [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) 1.0.4, among them a value that is never set, because the client's prefab must equal the server's.

**Done when.** Both targets compile with warnings as errors, and every item on the phase 2 plan has code or a written reason for having none.

## 5. Build

```powershell
.\build.ps1 -LemonNet8 <net8> -LemonProxies <Il2CppAssemblies> -GamePath "<GAME_DIR>" -Kit <kit folder> -DumpCs <dump.cs> -DummyDll <DummyDll>
```

Our own build scripts run in this order, and stop at the first failure: source style check, asset bake or conversion with the inputs pinned by hash, PC twin, Quest DLL, test mods and fixtures for both targets, then the checks of phase 6, then a copy into a release folder with a short hash printed for each file.

**Done when.** `build\quest\` holds the Quest DLL, `build\twin\` holds the twin, and the script prints the Quest DLL's hash.

**What goes wrong.**

- A Debug build. Its `DebuggableAttribute` turns .NET 8 JIT optimisation off. In one measured case texture code ran 2.5 times slower. Ship Release.
- A dependant's checks stop because the library's Quest DLL is not beside it. Copy it there first.
- Inside a git repository the .NET SDK stamps the commit into the DLL's informational version, so the same source built in your work folder and in the public copy gives different bytes. The scaffold sets `IncludeSourceRevisionInInformationalVersion` to `false`. Keep it.
- A twin built with the old Framework compiler is not deterministic. Never rebuild a DLL you have already tested.

## 6. Check every reference against the Quest build

The wrappers carry [Il2CppInterop](https://github.com/BepInEx/Il2CppInterop)'s own copies of Unity methods that the Quest build dropped. A Quest project that compiles has therefore proved almost nothing about Unity calls. Run all of these on every build:

```powershell
py -3 quest_lint.py build\quest\MyModQuest.dll
dotnet run --project tools\membercheck -c Release -- <mod.dll> <Il2CppAssemblies> <net8> <dump.cs> [allow.txt] [--strict]
dotnet run --project tools\dumpcheck -c Release -- <mod.dll> <DummyDll> <Il2CppAssemblies>
dotnet run --project tools\apidiff -c Release -- <pc library.dll> <quest library.dll>
```

| Check | A failure means | Usual fix |
|---|---|---|
| `quest_lint.py` | The PC game name, a constructed game type, the Standard shader, an injected override that will not bind | Translation table |
| `membercheck` | A called member has no native code, or a game type is constructed | A stand-in, or a different route |
| `dumpcheck` | A type or member is missing from the Quest metadata, or its signature differs. It prints the overloads that do exist | Pick an overload that exists |
| `apidiff` (libraries) | A public member of the PC library is missing or changed | Restore the signature and convert inside |

`membercheck` also lists things it cannot judge: reflection by name, `is` and `as` on game types, and generic calls. Look each generic call up in `dump.cs`: IL2CPP keeps only the instantiations the game itself used. Run `port_check.py` on the Quest DLL too. It should say the DLL is a Quest build already.

**Done when.** `quest_lint.py` reports no errors, `membercheck` reports no failures, `dumpcheck` ends with `0 missing`, and for a library `apidiff` shows nothing missing. [CustomRecipesAPI Quest](https://github.com/TownshipHarbor/CustomRecipesAPI) holds 73 of 73 public members of the PC library.

**What goes wrong.** Members found missing this way so far include `UnityEventBase.SetPersistentListenerState`, the `TextMesh` size, colour and anchor setters, `Mathf.PerlinNoise`, `PhysicsScene.OverlapBox`, `Bounds.SqrDistance`, the four argument `RenderTexture.GetTemporary` and the `Graphics.Blit` overload with scale and offset. Each compiled cleanly. None of the checks looks at memory layout.

## 7. Test on a PC with the twin

Nothing from the Quest build runs on a PC. What runs is the twin: the same source with the PC side of every `#if`, loaded as a normal PC client mod. It proves logic, order of operations, the wire and the networked shapes. It cannot prove anything inside `#if QUEST`.

The server always runs the original author's DLLs. Against it we run up to five client setups and compare them:

| Run | Client has | Proves |
|---|---|---|
| Reference | The author's real PC client DLLs | What correct looks like |
| Twin | The port's twin | The port matches the reference |
| Stock | No mod | The control: the feature must be visibly missing, or the test tests nothing |
| Mixed | The author's dependant on our library twin | The library port serves real callers |
| Quest scene | The twin, on a server running the Quest scene, joined as a headset would join | Nothing depends on the PC scene |

Have a small test mod on each side print the state that matters, one fact per line, so server and client logs can be compared line by line. A pass is the twin printing the same state lines as the author's DLL. For [CustomRecipesAPI Quest](https://github.com/TownshipHarbor/CustomRecipesAPI) that was 16 identical lines of client state, with the stock run showing the press refusing the item. The strongest result we have for a library is the author's own PC [StingerReadded](https://github.com/CG-Nik/StingerReadded) running on our [CustomSkillsAPI Quest](https://github.com/TownshipHarbor/CustomSkillsAPI) twin and passing every check.

Two kinds of test need no game at all. Wire code can run against the real PC library as an oracle: the chunk encoder in [SyncLib Quest](https://github.com/TownshipHarbor/SyncLib) is byte identical to the 1.1.1 DLL's, and each side's receiver accepts the other's output. And a parser can be fed noise: the detector in [Skill Tree Pages Quest](https://github.com/TownshipHarbor/SkillTreePages) saw 20,000 random stock messages and took none of them for page data. See Offline check suites (see `testing/offline-suites.md`).

**Done when.** The twin matches the reference line for line in the normal scene and the Quest scene, the stock control shows the gap, and any shape parity check prints "same".

**What goes wrong.**

- A flatscreen client's hand cannot dock an item by physics. Have the test mod drive the same dock path the release uses, with the real held item. Only the physics overlap is skipped, and that goes on the headset list.
- A headless server never draws. A mould's face mesh reads as none on the server. Compare graphics with the author's real client run.
- Clients and servers differ in known ways. `JointPoint.Awake` hides the joint glow on clients only, so ignore that flag in dumps.
- A rejoin gives entities new ids. Match by name.
- The Quest scene on a flatscreen can lack VR-only behaviour. One skill's dash was missing there and present in the PC scene. Record it as a limit of flatscreen testing and put it on the headset list.

## 8. Package

The hand-off is the Quest DLL, the Quest DLLs of every library it needs, a note of exactly which original versions the server must run, and a README that lists the differences from the PC DLL. The rules:

- The version is a plain `x.y.z`, and every new DLL gets a new one. The in-game mods board compares versions, so a new DLL under an old version never reaches a headset.
- Ship the DLL you tested. If you must rebuild, prove the new file is byte equal.
- Write down for the headset test now: the lines the log must contain, and a short list of checks that only a headset can show (real hands grabbing and docking, the picture). See Testing Quest mods (see `quest/testing-quest-mods.md`).

**Done when.** A stranger could install from the folder and know what the server needs.

## 9. Run it on a headset

The server runs the original mod and the Quest scene, and is open: a Quest client will not join a password-protected listing. A server on your own PC works too. It shows on the headset's server board as a LAN server once the PC's firewall lets it through.

```powershell
.\deploy.ps1 -Dll build\quest\MyModQuest.dll
.\deploy.ps1 -PullLog
```

Close the game, push the DLL and its libraries, play through the headset checks, then pull the log before you start the game again. The loader's log clean-up sorts by name and can delete the day's earlier logs at the next start. Grade from the log against the expected lines. Search logs, never share one whole: they can hold account tokens.

A headset run is the only proof of four things: that the loader accepts the mod, that the code inside `#if QUEST` works, that real hands can grab and dock, and that the picture is right.

**Done when.** Every expected line is in the log and every headset check passed. Say plainly what the test did not cover. The passing headset test of SatchelQuest did not include a rejoin with the bag on the hip.

**What goes wrong.** Each of these was seen for real. All but one were on a headset: the unlinked prefab was caught with the twin on a local test server.

| What you see | Cause | Fix |
|---|---|---|
| The game closes with no managed exception | A game type was constructed, or another native exit | Clone or reuse. To find the call, log a line before each risky first call (Testing Quest mods (see `quest/testing-quest-mods.md`)) |
| `InvalidProgramException: Invalid IL code in DMD` | A Harmony patch on a method with struct parameters | Remove the patch |
| A material or texture goes missing after leaving a server | The game's asset unload cannot see references held by the mod | `DontUnloadUnusedAsset` on every created asset |
| A donor prefab is reported missing at scene load | The prefab map was still filling | Retry when its count changes, look it up by hash |
| `SpawnExisting` throws for a code-built prefab | Prefab and entity are not linked | Link them and fill the behaviours array |
| The server refuses every grab | The clone's grab setup differs from the server's | Make them identical |
| A tick throws on an object it was holding | Chunk streaming destroyed and re-spawned it | Null check every tick, release cleanly |
| Nothing changed, or heavy stutter | An old copy is still loaded, or two copies are | One file per mod. Check the version line in the log first. Never replace a board-managed file by hand |
| No loader log for the start | The game hung on quit and Android relaunched it | Read the game's own log for that start |

An early Harmony error from `Il2CppInteropFixes` about `RegisterTypeOptions.set_LogSuccess` is the loader's own and appears in every log. It is not your mod.

## 10. Publish

Publish after a passing headset run.

```powershell
py -3 publish.py <WORKSPACE>\MyMod <WORKSPACE>\MyMod-public --title "# MyMod for Quest" --words private-words.txt --strip-comments
```

`publish.py` writes a copy that holds only the Quest branch of every `#if`. Build that copy and prove its DLL is byte equal to the one you tested, so that anyone can reproduce your release from the public source. Then follow Publishing a port (see `porting/publishing-a-port.md`) for the repository, the licence and the release, and Delivering mods: the board and the catalog (see `quest/mods-board.md`) to put it in front of players.

Art that is not yours stays out of the repository. [Repair Shop Quest](https://github.com/TownshipHarbor/RepairShop)'s public source bakes its art from the author's release DLL on the builder's machine, and the baked pack is ignored by git.

If you release a port that is verified on a local test server and not yet on a headset, say so in the listing, and treat the first player report as its first headset test. Then run the port review checklist (see `porting/checklist.md`).


---

# Mono to IL2CPP translation table

File: `porting/translation-table.md`

Before and after pairs for every pattern we have had to translate.

Every pair on this page comes from one of our ports or Quest mods. The PC side is what the original mod, or our PC twin of the port, does on Mono. The Quest side is what the port does on IL2CPP through [Il2CppInterop](https://github.com/BepInEx/Il2CppInterop). Most pairs are shown the way they sit in our sources: one helper in `src\Plat.cs`, with the Quest lines under `#if QUEST` and the PC lines under `#else`. Use this page while working through phase 4 of A port, step by step (see `porting/step-by-step.md`). The reasons behind the rules are on IL2CPP rules for this game (see `quest/il2cpp-rules.md`).

Each pair ends with where it came from and how far it is proven:

- **verified live**: the port works on a headset with this code. The label is per port, not per call.
- **verified on a local test server**: the port works on a local test server as its PC twin, and the Quest side compiles and passes the static checks described on the porting toolkit (see `porting/toolkit.md`), but that Quest line is not verified live.
- **built, not run**: built and checked, not run.

Names used in the snippets: `GameStream` is an alias for the game's `Stream` type, `GameList` is an alias for the collections namespace of the build, and `Object` is `UnityEngine.Object`. The twin is built for `net472` with a current compiler, so its side of a snippet can use newer C# (`out T value`, expression bodies) than a `net35` PC mod compiled as C# 5 accepts.

## Names and project

### The game attribute

```csharp
#if QUEST
[assembly: MelonGame("Alta", "Att_Quest")]
#else
[assembly: MelonGame("Alta", "A Township Tale")]
#endif
```

**Why.** The Quest game identifies itself as `Att_Quest`. A mod that names the PC game is skipped as incompatible, with no error from the mod. **From.** Every port (verified live).

### Namespaces

| PC | Quest |
|---|---|
| A type in the global namespace, such as `Pickup` or `MouldDefinition` | `Il2Cpp.Pickup`, `Il2Cpp.MouldDefinition` |
| `Alta.Inventory.X`, such as `Alta.Inventory.Item` | `Il2CppAlta.Inventory.X` |
| `ATT.X` | `Il2CppATT.X` |
| The game's own `System` types: `List<T>`, `Dictionary<K, V>`, `Action`, `Type`, `Object` | `Il2CppSystem.*` |
| `TMPro.TextMeshPro` | `Il2CppTMPro.TextMeshPro` |
| `UnityEngine.*` | Unchanged |
| The assembly `Root.Township.dll` | `Il2CppRoot.Township.dll` |

Two ways to write it. Per file:

```csharp
#if QUEST
using Il2CppAlta.Inventory;
using Il2CppTMPro;
using GameStream = Il2CppAlta.Serialization.Stream;
#else
using Alta.Inventory;
using TMPro;
using GameStream = Alta.Serialization.Stream;
#endif
```

Or once, in a `QuestNames.cs` that only the Quest project compiles:

```csharp
global using Il2Cpp;
global using Il2CppAlta;
global using Il2CppAlta.Inventory;
global using Il2CppInterop.Runtime;
global using Il2CppInterop.Runtime.InteropTypes.Arrays;
namespace Alta { }
namespace Alta.Inventory { }
```

**Why.** The second form leaves the author's `using Alta.Inventory;` lines untouched: the empty namespace makes them legal and the global usings supply the types. The Quest project then needs `NoWarn CS0105` for the duplicate usings. The prefix joins the namespace without a dot: `Il2Cpp.Alta.Inventory` does not exist. **From.** `QuestNames.cs` in [CustomRecipesAPI Quest](https://github.com/TownshipHarbor/CustomRecipesAPI), SatchelQuest. Per-file blocks in [Portal Gun Quest](https://github.com/TownshipHarbor/PortalGun), [Repair Shop Quest](https://github.com/TownshipHarbor/RepairShop), [SyncLib Quest](https://github.com/TownshipHarbor/SyncLib) and [Skill Tree Pages Quest](https://github.com/TownshipHarbor/SkillTreePages).

### One name for the game's collections

```csharp
#if QUEST
using GameList = Il2CppSystem.Collections.Generic;
#else
using GameList = System.Collections.Generic;
#endif
```

**Why.** `GameList.List<uint>` and `GameList.Dictionary<uint, T>` then name the game's collection type on both builds, so a helper that reads a game list or dictionary has one signature for both. **From.** [CustomSkillsAPI Quest](https://github.com/TownshipHarbor/CustomSkillsAPI), [StingerReadded Quest](https://github.com/TownshipHarbor/StingerReadded), SatchelQuest.

### The UserData folder

```csharp
internal static string UserData()
{
#if QUEST
    return MelonEnvironment.UserDataDirectory;
#else
    string mods = Path.GetDirectoryName(Assembly.GetExecutingAssembly().Location);
    return Path.Combine(Directory.GetParent(mods).FullName, "UserData");
#endif
}
```

**Why.** The Quest loader hands out the folder directly. The PC twin, on the older PC loader, works it out from where the DLL sits. **From.** GourdHoops Quest (verified on a local test server).

### Am I a server

```csharp
#if QUEST
internal static bool IsServer() { return false; }
#else
internal static bool IsServer()
{
    return Application.isBatchMode || Array.Exists(Environment.GetCommandLineArgs(),
        arg => arg.Equals("/start_server", StringComparison.OrdinalIgnoreCase));
}
#endif
```

**Why.** A Quest is never a server and its build has no hosting code, so PC checks such as `NetworkSceneManager.IsServer` become a constant. The twin keeps a real check so that it can refuse to run on a server. **From.** [CustomSkillsAPI Quest](https://github.com/TownshipHarbor/CustomSkillsAPI), [HandOnSideStructurePatch Quest](https://github.com/TownshipHarbor/HandOnSideStructurePatch) (verified on a local test server).

## Types and registration

A class the game itself must see or call (a component, a subclass of a game type, an implementation of a game interface) has to be registered in the IL2CPP type system. A class only your own code calls needs nothing.

### A mod component

```csharp
public class HipTick : MonoBehaviour
{
#if QUEST
    public HipTick(IntPtr ptr) : base(ptr) { }
    static bool _registered;
#endif

    public static void AddTo(GameObject go)
    {
#if QUEST
        if (!_registered)
        {
            Il2CppInterop.Runtime.Injection.ClassInjector.RegisterTypeInIl2Cpp<HipTick>();
            _registered = true;
        }
        go.AddComponent(Il2CppType.Of<HipTick>());
#else
        go.AddComponent<HipTick>();
#endif
    }
}
```

**Why.** Native code can only attach a component whose class it knows. Registration creates that class, and the `IntPtr` constructor is how the managed object is bound to the native one. Unity then calls `LateUpdate` and the other messages as usual. **From.** SatchelQuest (verified live).

### A subclass of a game ScriptableObject

```csharp
#if QUEST
public sealed class WheelAction : QuickAccessMenuAction
{
    public WheelAction(IntPtr pointer) : base(pointer) { }
    public override bool HasEffectOnRun { get { return true; } }
    public override void Run(Controller controller) { OnWheel(controller); }
}
#endif
```

```csharp
#if QUEST
ClassInjector.RegisterTypeInIl2Cpp<WheelAction>();
ScriptableObject so = ScriptableObject.CreateInstance(Il2CppType.Of<WheelAction>());
WheelAction b = so == null ? null : so.TryCast<WheelAction>();
if (b == null) throw new InvalidOperationException("CreateInstance did not make a WheelAction");
b.hideFlags = HideFlags.DontUnloadUnusedAsset;
#else
WheelAction b = ScriptableObject.CreateInstance<WheelAction>();
#endif
```

**Why.** On PC a managed subclass is just a class. On Quest it must be injected, created through the non-generic `CreateInstance`, and kept from the asset unload. `OnWheel` stands for whatever the action does. **From.** Verified live.

### Overrides of a game virtual

After registering an injected subclass, check each overridden member's vtable slot and write it yourself when it still points at the game's method:

```csharp
internal static unsafe string Own<T>(string method)
{
    INativeClassStruct c = UnityVersionHandler.Wrap((Il2CppClass*)Il2CppClassPointerStore<T>.NativeClassPtr);
    Il2CppMethodInfo* ours = null;
    for (int i = 0; i < c.MethodCount && ours == null; i++)
        if (c.Methods[i] != null && NameOf(c.Methods[i]) == method) ours = c.Methods[i];
    if (ours == null) return "no " + method + " in the injected class";
    VirtualInvokeData* vt = (VirtualInvokeData*)c.VTable;
    for (int i = 0; i < c.VtableCount; i++)
    {
        Il2CppMethodInfo* m = vt[i].method;
        if (m == null || NameOf(m) != method) continue;
        if (m == ours) return method + " bound";
        vt[i].method = ours;
        vt[i].methodPtr = UnityVersionHandler.Wrap(ours).MethodPointer;
        return method + " slot " + i + " re-pointed";
    }
    return "no " + method + " slot in the vtable";
}
```

`NameOf` reads the name with `IL2CPP.il2cpp_method_get_name`. `Own` is called once per overridden member. A wheel action calls it for `Run`, `get_IsValid`, `get_IsActive`, `get_IsIgnored` and `get_HasEffectOnRun`.

**Why.** On Quest the injector reads a game virtual's `bool` and `string` parameters as `Il2CppSystem` types, so a managed override written with primitives never matches, never binds, and the game keeps calling its own method. Nothing is logged. Parameterless overrides bind and interface slots are not affected. `quest_lint.py` reports this as `injected-override`. **From.** The wheel action in the previous section (verified live). First found in TavernEssentials Quest, where an injected override silently never ran.

> **Note: Guard a risky injection with a marker file**
>
> Write a small file in `UserData` before the mod adds an injected object to the game, and delete it once the object works. If the file is still there at the next start, the game died in between: leave that feature off and log why. A native exit leaves no exception to catch, so this is the only way a mod can recover on its own.

### A managed class behind a game interface

```csharp
#if QUEST
public sealed class MenuKeys : Il2CppSystem.Object
{
    public MenuKeys(IntPtr pointer) : base(pointer) { }

    public MenuKeys() : base(ClassInjector.DerivedConstructorPointer<MenuKeys>())
    {
        ClassInjector.DerivedConstructorBody(this);
    }

    internal static bool Register()
    {
        ClassInjector.RegisterTypeInIl2Cpp<MenuKeys>(
            new RegisterTypeOptions { Interfaces = new Type[] { typeof(IUseVirtualKeyboard) } });
        return IL2CPP.il2cpp_class_is_assignable_from(
            Il2CppClassPointerStore<IUseVirtualKeyboard>.NativeClassPtr,
            Il2CppClassPointerStore<MenuKeys>.NativeClassPtr);
    }
}
#endif
```

On PC the same class is declared `internal sealed class MenuKeys : IUseVirtualKeyboard` and simply implements the members.

**Why.** The game calls the interface through native dispatch, which a plain managed class is invisible to. The injected class derives from `Il2CppSystem.Object`, names its interfaces at registration, is created with `new MenuKeys()` (legal, because it is your own injected class), and is handed to the game as `Cast<IUseVirtualKeyboard>()`. The assignability test proves the game will accept it before you pass it anywhere. **From.** `IUseVirtualKeyboard` itself is verified on a local test server only. The shape, an injected `Il2CppSystem.Object` behind a game interface, is verified live.

### Small struct parameters on injected methods

| PC | Quest |
|---|---|
| An override or interface method that takes `int?` or another struct of 16 bytes or less | Declare that parameter as `long` in the injected method |

**Why.** The injector's trampolines treat a value type argument as a pointer, but ARM64 passes structs of 16 bytes or less by value in registers. Slots match by name and argument count, so the `long` form binds and receives the raw value. **From.** TavernEssentials Quest (verified live), whose injected tablet client takes its optional filter arguments this way.

### A component replaced by a tick

| PC | Quest |
|---|---|
| A `MonoBehaviour` per object with `Update` and `LateUpdate` | A plain class per object, kept in a dictionary keyed by the object's native pointer, ticked from the mod's `OnUpdate` and `OnLateUpdate` |
| A view component added to a spawned prefab | A plain view object for each entity that a `SpawnManager.SpawnLocal` postfix queued, created on the next `OnUpdate`, set up once the entity `IsInitialized`, dropped when it `IsBeingDestroyed` |

**Why.** Nothing needs registering, so there is no injection to go wrong, and large amounts of ported behaviour stay ordinary C#. Both this and the injected component are proven. Inject when the game must call the object or when a per-object Unity callback is simpler. **From.** [Repair Shop Quest](https://github.com/TownshipHarbor/RepairShop) (the author's two worker components, verified on a local test server), [Portal Gun Quest](https://github.com/TownshipHarbor/PortalGun) (verified live).

### Game attributes that fill fields

| PC | Quest |
|---|---|
| Fields marked with the game's `[GetComponent]` family of attributes, filled by running the game's attribute handlers over a prefab the mod has just built | The same assignments written out as code, one line per field, and only when the component is found |

**Why.** On PC the library that builds the prefab runs the game's attribute pass over it. The ports write the same assignments out by hand instead. That is the route that is proven. We have no record of the game's own pass being run from a Quest mod, and a pass of your own driven by reflection over game fields has nothing to walk there (see Reflection below). The game's handlers only overwrite a field when they find something, and the hand-written assignments must do the same. The ports check them field by field against a dump from the server. Decompile the type before writing it: the attribute's named arguments, such as `Type = typeof(IToolHitDependant)` and `IncludeInActive = true`, change what gets collected. **From.** [SyncLib Quest](https://github.com/TownshipHarbor/SyncLib), [Repair Shop Quest](https://github.com/TownshipHarbor/RepairShop) (verified on a local test server).

## Construction

`new` of a game class, through its wrapper, ends in a native exit: the game closes with no managed exception. This is the single most common change in a port. What may be constructed: Unity engine objects (`GameObject`, `Mesh`, `Texture2D`, `Material` and `RenderTexture` are verified live on a headset, and the kit's member check also allows `MaterialPropertyBlock`), value structs such as `Vector3` and `Color`, `Il2CppStructArray<T>`, an `Il2CppReferenceArray<T>` wrapped around a pointer, and your own injected classes. [CustomSkillsAPI Quest](https://github.com/TownshipHarbor/CustomSkillsAPI) also constructs `Il2CppSystem` lists. That is verified on a local test server only, so treat it as unsettled: see the note under Reset a clone to constructor state (see `quest/il2cpp-rules.md`).

### A plain game class

PC: `ItemCount itemCount = new ItemCount();`

```csharp
static T Clone<T>(T value) where T : Il2CppSystem.Object
{
    Il2CppSystem.Object copy = value.MemberwiseClone();
    T typed = copy == null ? null : copy.TryCast<T>();
    if (typed == null)
        throw new InvalidOperationException("the copy of a " + typeof(T).Name + " came back empty");
    return typed;
}

internal static ItemCount NewItemCount()
{
    SmeltingRecipe donor = Need<SmeltingRecipe>(31642u, "smelting recipe 31642");
    Il2CppReferenceArray<ItemCount> input = donor.input;
    return Clone(input[0]);
}
```

**Why.** `MemberwiseClone` is public on the wrapper and copies an instance the game made, so no constructor runs. Pick a donor that always exists (here the first input of a stock smelting recipe) and then set every field. **From.** [CustomRecipesAPI Quest](https://github.com/TownshipHarbor/CustomRecipesAPI) (verified on a local test server). The same route is verified live in SatchelQuest.

### A game class with lists inside

PC: `ProgressionSlot slot = new ProgressionSlot(skill);`

```csharp
Il2CppSystem.Object copy = like.MemberwiseClone();
ProgressionSlot slot = copy == null ? null : copy.TryCast<ProgressionSlot>();
slot.Path = default(ProgressionPath);
slot.skill = skill;
slot.name = skill.name;
slot.cost = 1u;
slot.dependencies = new GameList.List<uint>();
slot.hash = 0u;
slot.indentLevel = -1;
slot.position = Vector3.zero;
slot.slotIcon = null;
slot.inheritSlots = new GameList.List<ProgressionSlot>();
```

**Why.** A shallow clone shares the donor's reference fields. The game later writes into a slot's `inheritSlots`, and with a shared list those writes land on the donor too. Reset every field to what the constructor would have left, and give every list a fresh instance. `like` is the tree's first slot. **From.** [CustomSkillsAPI Quest](https://github.com/TownshipHarbor/CustomSkillsAPI) (verified on a local test server. The two `new GameList.List` lines are the unsettled construction named above).

### Reuse before you clone

PC: `return new Item.CustomDockPositioning(dock, offset, Vector3.zero);`

```csharp
internal static Item.CustomDockPositioning MakeSpot(Item.CustomDockPositioning like, PickupDockSettings dock, Vector3 offset)
{
    if (like == null) return null;
    Il2CppSystem.Object copy = like.MemberwiseClone();
    Item.CustomDockPositioning made = copy == null ? null : copy.TryCast<Item.CustomDockPositioning>();
    if (made == null) return null;
    made.dockType = dock;
    made.storePosition = offset;
    made.storeEuler = Vector3.zero;
    return made;
}
```

**Why.** When a game object with the values you need already exists, use it as it is. By default GourdHoops Quest reuses the spot a stock bottle already has for the same dock and only clones for a custom offset. **From.** GourdHoops Quest (verified on a local test server), SatchelQuest (verified live, for its hip position and its recipe glyph marks).

### A ScriptableObject

```csharp
#if QUEST
ScriptableObject made = ScriptableObject.CreateInstance(Il2CppType.Of<MouldItemComponent>());
return made == null ? null : made.TryCast<MouldItemComponent>();
#else
return ScriptableObject.CreateInstance<MouldItemComponent>();
#endif
```

**Why.** The engine creates the object, so this is not a managed `new`. The generic overload is avoided because IL2CPP keeps only the generic instances the game used. **From.** [CustomRecipesAPI Quest](https://github.com/TownshipHarbor/CustomRecipesAPI), and [SyncLib Quest](https://github.com/TownshipHarbor/SyncLib) for a runtime `Item` (verified on a local test server: neither class is verified live when created this way). The call itself is verified live for an injected class, the wheel action under A subclass of a game ScriptableObject.

### A copy of a game asset

```csharp
internal static T Copy<T>(T asset) where T : Object
{
#if QUEST
    Object made = Object.Instantiate((Object)asset);
    return made == null ? null : made.TryCast<T>();
#else
    return Object.Instantiate(asset);
#endif
}
```

**Why.** New recipes, chisel definitions, liquids, items and prefabs all start as `Instantiate` of a stock one. `Instantiate` of a shipped object is verified live on a headset. With a parent: `Object.Instantiate((Object)g, parent)` then `TryCast<GameObject>()`. **From.** [CustomRecipesAPI Quest](https://github.com/TownshipHarbor/CustomRecipesAPI), [Portal Gun Quest](https://github.com/TownshipHarbor/PortalGun) (verified live).

### The type's own Copy

| PC | Quest |
|---|---|
| Constructing an `EffectDefinitionApplication` for a new effect entry | `existing.Copy()` on an instance the game has, then set the fields |

**Why.** Where the game gives a class a copy method, that is the cheapest safe source of a new instance. **From.** Verified on a local test server.

### A copy that must own its data

```csharp
static LiquidData FreshData()
{
    LiquidDefinition water = Water();
    LiquidDefinition holder = Plat.Copy(water);
    LiquidData data = holder == null ? null : holder.Data;
    if (data == null || Plat.Same(data, water.Data))
        throw new ArgumentException("copying Water did not give a liquid of its own, so nothing is changed");
    UnityEngine.Object.Destroy(holder);
    return data;
}
```

**Why.** When you copy an asset in order to rewrite a nested object, prove by pointer that the copy has its own nested object first. Otherwise you are editing the stock asset. **From.** Verified on a local test server.

### A sub-object of the clone itself

| PC | Quest |
|---|---|
| `new GrabPoint()` added to a new item | The cloned donor prefab's own first `GrabPoint`, reset to constructor defaults (`isUsingLocal` true, `rotationMode` fixed, `poleForward` forward, empty `enabledFromDocks`) |
| New grab and dock positioning objects for a custom item | Clones of donors found at run time (the first loaded pickup's grab point with no `enabledFromDocks`, the first item's `scaledPositioning`, the first `customPositions` entry), each reset field by field |
| `new MethodSync(...)` for an entity message | No object at all: `entity.MessageHandler.SetHandler(type, handler)` |

**From.** [Portal Gun Quest](https://github.com/TownshipHarbor/PortalGun) (verified live), [SyncLib Quest](https://github.com/TownshipHarbor/SyncLib) (verified on a local test server).

## Casts, type tests and identity

A wrapper object has the type it was fetched as, not the type of the native object behind it. Two wrappers of one native object are different C# objects.

| PC | Quest | Why |
|---|---|---|
| `x as PowerHit` | `x.TryCast<PowerHit>()` | A C# cast tests the wrapper's type. `TryCast` asks the native object |
| `m is INetworkEntityBehaviour` | `m.TryCast<INetworkEntityBehaviour>() != null` | Same, for interfaces |
| `x.GetType().Name` | `x.GetIl2CppType().Name` | `GetType()` names the wrapper class |
| `x.GetType() == typeof(T)` | `x.GetIl2CppType().FullName == Il2CppType.Of<T>().FullName` | Exact native type |
| `ReferenceEquals(a, b)` | `a.Pointer == b.Pointer` | Identity is the native pointer |
| `o.GetInstanceID()` as a dictionary key | `(long)o.Pointer` | The pointer is a key every wrapper has, Unity object or not. `GetInstanceID()` also works on a Unity object on Quest (SatchelQuest uses it on a headset) |
| `HashSet<Item>`, `Dictionary<Item, V>` | Key by `IntPtr` or by the pointer as `long` | A wrapper's hash is the wrapper's |
| `list.Contains(item)` on a game list | A loop comparing `Pointer` | `Contains` compares wrappers |
| `x == null` in a patch | `(object)x == null` | Unity's overloaded `==` applies to wrappers too. Use the cast when you mean "have I got a reference" |

A helper that works from shared code:

```csharp
internal static T As<T>(object value) where T : Il2CppObjectBase
{
    Il2CppObjectBase proxy = value as Il2CppObjectBase;
    return proxy == null ? null : proxy.TryCast<T>();
}
```

**From.** Every port. `membercheck` lists every `is` and `as` on a game type for you. Pointer identity is verified live in [Portal Gun Quest](https://github.com/TownshipHarbor/PortalGun).

## Reflection

### A private instance field

```csharp
internal static void SetDefinition(MouldItemComponent component, MouldDefinition definition)
{
#if QUEST
    component.definition = definition;
#else
    Write(component, "definition", definition);
#endif
}
```

`Write` on the PC side is `FieldInfo.SetValue` after a walk up the base types.

**Why.** The wrappers expose every game field, public or private, as a public property. .NET reflection over a wrapper sees those properties and none of the native fields, so `GetField` with `NonPublic` returns null and `AccessTools.FieldRefAccess` throws. A PC mod with forty reflection sites becomes forty property accesses. **From.** Every port. [CustomRecipesAPI Quest](https://github.com/TownshipHarbor/CustomRecipesAPI) shown.

### A private static field

```csharp
#if QUEST
Il2CppSystem.Collections.Generic.Dictionary<uint, T> items = HashedGeneralValue<T>.items;
#else
Dictionary<uint, T> items = (Dictionary<uint, T>)typeof(HashedGeneralValue<T>)
    .GetField("items", BindingFlags.NonPublic | BindingFlags.Static).GetValue(null);
#endif
```

**Why.** Static fields are static properties on the wrapper. The same holds for `PrefabManager.prefabMap`, `HashedGeneralValue<T>.itemsByName` and `CommandSync.Instance`. **From.** [CustomRecipesAPI Quest](https://github.com/TownshipHarbor/CustomRecipesAPI), SatchelQuest (verified live).

### Traverse and Harmony field helpers

| PC | Quest |
|---|---|
| `Traverse.Create(slot).Field("cost").SetValue(v)` | `slot.cost = v` |
| `AccessTools.FieldRefAccess<T, F>("cost")` | The property |
| `AccessTools.Method(typeof(T), "Name")` to find a patch target | Unchanged. Methods keep their names on the wrapper |

**Why.** Only fields changed shape. Method lookups by name still work and are how patches are applied on Quest. **From.** [SyncLib Quest](https://github.com/TownshipHarbor/SyncLib) (verified on a local test server), method lookups verified live on a headset in [Portal Gun Quest](https://github.com/TownshipHarbor/PortalGun).

### MemberwiseClone

```csharp
#if QUEST
static T Clone<T>(T value) where T : Il2CppSystem.Object
{
    Il2CppSystem.Object copy = value.MemberwiseClone();
    T typed = copy == null ? null : copy.TryCast<T>();
    if (typed == null)
        throw new InvalidOperationException("the copy of a " + typeof(T).Name + " came back empty");
    return typed;
}
#else
static readonly MethodInfo CloneMethod = typeof(object).GetMethod("MemberwiseClone",
    BindingFlags.Instance | BindingFlags.NonPublic);

static T Clone<T>(T value) where T : class => (T)CloneMethod.Invoke(value, null);
#endif
```

**Why.** It is protected on a managed object and public on the wrapper. The twin needs the reflection form because it must clone too, to stay the same code as the Quest build. **From.** [CustomRecipesAPI Quest](https://github.com/TownshipHarbor/CustomRecipesAPI).

### A walk over every field of a component

The PC original removes references to deleted objects from every array and `List<>` field of every component, with a reflection loop over `GetFields`. On Quest that loop finds nothing, so the port walks the native fields:

| Step | IL2CPP runtime call |
|---|---|
| Class of the object, then each parent up to `MonoBehaviour` | `IL2CPP.il2cpp_object_get_class`, `il2cpp_class_get_parent` |
| Each field, skipping statics | `il2cpp_class_get_fields`, `il2cpp_field_get_flags` |
| The field's kind (array or generic instance) | `il2cpp_field_get_type`, `il2cpp_type_get_type` |
| Replace an array with a shorter one | `il2cpp_array_new`, then `il2cpp_gc_wbarrier_set_field` |
| Compact a `List<>` in place | Through its `_items`, `_size` and `_version` |

**Why.** IL2CPP keeps every field. It is only the wrapper that hides them from reflection. Writing a reference into a native object must go through the garbage collector's write barrier. **From.** SatchelQuest (verified live).

### Reflection on your own mods

Reflection on managed types still works. [SyncLib Quest](https://github.com/TownshipHarbor/SyncLib) hands the assembled registry text to two other headset mods by writing their static fields through reflection, and also publishes it with `AppDomain.SetData`. Strings that name a game type for reflection need the `Il2Cpp` prefix.

## Collections

What a game member takes or returns changes type at the wrapper. `port_check.py` lists every such member the mod uses.

| In the PC signature | In the Quest signature |
|---|---|
| `T[]` of a reference type | `Il2CppReferenceArray<T>` |
| `T[]` of a value type | `Il2CppStructArray<T>` |
| `string[]` | `Il2CppStringArray` |
| `List<T>`, `Dictionary<K, V>`, `HashSet<T>`, `IEnumerable<T>` | The `Il2CppSystem.Collections.Generic` type of the same name |
| `object` | `Il2CppSystem.Object` |
| `System.Type` | `Il2CppSystem.Type`, from `Il2CppType.Of<T>()` |
| `Action`, `Func`, a game delegate | The native delegate type, from `DelegateSupport.ConvertDelegate` |
| `Task<T>`, `DateTime`, `Nullable<T>` | The `Il2CppSystem` type of the same name |

Plain values (`int`, `uint`, `float`, `bool`, `string`, Unity structs) cross unchanged.

### A registry lookup

PC: `ProfessionSkill.All.Where(skill => skill.Hash == 51076u).First() as PowerHit`

```csharp
internal static T Find<T>(uint hash) where T : HashedGeneralValue<T>
{
    HashedGeneralValue<T>.CheckItems();
#if QUEST
    Il2CppSystem.Collections.Generic.Dictionary<uint, T> items = HashedGeneralValue<T>.items;
    return items != null && items.ContainsKey(hash) ? items[hash] : null;
#else
    Dictionary<uint, T> items = Items<T>();
    return items != null && items.TryGetValue(hash, out T value) ? value : null;
#endif
}
```

**Why.** LINQ does not compile over IL2CPP collections, and a lookup by hash is exact where a lookup by name is not. Do not use `Item.Get` or `HashedGeneralValue<T>.Get` from early code: on a miss with an empty table it marks the registry failed for the rest of the session. `CheckItems()` loads the table safely. **From.** [CustomRecipesAPI Quest](https://github.com/TownshipHarbor/CustomRecipesAPI), [HandOnSideStructurePatch Quest](https://github.com/TownshipHarbor/HandOnSideStructurePatch) (verified on a local test server).

### Adding to a registry

```csharp
internal static void Add<T>(uint hash, T value) where T : HashedGeneralValue<T>
{
    Items<T>()[hash] = value;
    var byName = HashedGeneralValue<T>.itemsByName;
    if (byName != null) byName[value.name] = value;
}
```

**Why.** The by-name table is built once. After adding an item either add its name or set the table to null so that it rebuilds. Read the entry back and compare pointers to prove the add. A runtime-made item must have its own `hash` equal to its registry key, set together with its `Prefab`: an item left at hash 0 saves as 0, loads as nothing, and shifts every later docked item. **From.** SatchelQuest, [Portal Gun Quest](https://github.com/TownshipHarbor/PortalGun) (verified live).

### The prefab map

| PC | Quest |
|---|---|
| `PrefabManager.AllPrefabs`, or the private `prefabMap` by reflection | `PrefabManager.PrepareSpawnSetups()` then `PrefabManager.prefabMap` |
| `AddToPrefabMap(new NetworkPrefab[] { prefab })` | `prefabMap[hash] = prefab` |
| A lookup at scene load that must succeed | Retry whenever the map's count changes, by hash, never fail for good |

**Why.** The private add method takes a game array, which cannot be built with `new`. The map fills in batches on Quest: a donor prefab can be absent at scene load and present seconds later. **From.** SatchelQuest (verified live).

### A game array of reference types

```csharp
static Il2CppReferenceArray<T> Array<T>(IList<T> list) where T : Il2CppSystem.Object
{
    Il2CppSystem.Array made = Il2CppSystem.Array.CreateInstance(Il2CppType.Of<T>(), list.Count);
    Il2CppReferenceArray<T> array = new Il2CppReferenceArray<T>(made.Pointer);
    for (int i = 0; i < list.Count; i++)
        array[i] = list[i];
    return array;
}
```

**Why.** A game field of type `T[]` is an `Il2CppReferenceArray<T>`. Constructing one with a size or from a managed array ends in a native exit. Let the runtime create the array and wrap its pointer: that is the only construction of a reference array the checks allow. **From.** Every port. Verified live in [Portal Gun Quest](https://github.com/TownshipHarbor/PortalGun).

### A game array of values

| PC | Quest |
|---|---|
| `skill.damageModifierPerLevel = new float[] { damage };` | `skill.damageModifierPerLevel = new Il2CppStructArray<float>(new float[] { damage });` |
| `tex.LoadRawTextureData(bytes)` | `tex.LoadRawTextureData(new Il2CppStructArray<byte>(bytes))` |
| `tex.SetPixels32(pixels)` | `tex.SetPixels32(new Il2CppStructArray<Color32>(pixels))` |
| `tex.LoadRawTextureData(bytes)` for many large textures | `tex.LoadRawTextureData(IntPtr, int)` on a pinned managed array, with the `Il2CppStructArray<byte>` copy as the fallback |
| `new RaycastHit[n]` as a buffer for a physics query | `new Il2CppStructArray<RaycastHit>(n)` |

**Why.** Value arrays are `Il2CppStructArray<T>`. Constructing one from a managed array is verified live on a headset. Constructing one by size passes the checks and has run on a local test server only. Construction from a managed array copies, which is why the pinned-pointer overload is worth it for tens of megabytes of texture data. **From.** [StingerReadded Quest](https://github.com/TownshipHarbor/StingerReadded) (verified on a local test server), [Portal Gun Quest](https://github.com/TownshipHarbor/PortalGun) (verified live), [ArmorRestored](https://github.com/Nyx12012/ArmorRestored) 0.5.1 (verified live), [Repair Shop Quest](https://github.com/TownshipHarbor/RepairShop) for the buffer by size (verified on a local test server).

### Appending to a game array

```csharp
internal static void AppendRecipe(SmelterUpgrades upgrades, SmeltingRecipe recipe)
{
#if QUEST
    List<SmeltingRecipe> list = List(upgrades.recipes);
    list.Add(recipe);
    upgrades.recipes = Array(list);
#else
    List<SmeltingRecipe> list = new List<SmeltingRecipe>((SmeltingRecipe[])Read(upgrades, "recipes"));
    list.Add(recipe);
    Write(upgrades, "recipes", list.ToArray());
#endif
}
```

**Why.** Arrays do not grow. Copy to a managed list by index, change it, build a new game array and assign it. **From.** [CustomRecipesAPI Quest](https://github.com/TownshipHarbor/CustomRecipesAPI) (verified on a local test server). The same shape grows the wheel's action array (verified live).

### Game lists

| PC | Quest |
|---|---|
| `slot.dependencies = dependencies;` with a managed `List<uint>` | A new `Il2CppSystem.Collections.Generic.List<uint>`, filled with `Add` in a loop |
| `kept.Clear(); kept.AddRange(order);` | `kept.Clear();` then `Add` per element |
| `if (!list.Contains(x)) list.Add(x);` | A loop comparing `Pointer`, then `Add` |
| `foreach (var x in list)` or LINQ | `for (int i = 0; i < list.Count; i++)` |

```csharp
static bool Contains<T>(Il2CppSystem.Collections.Generic.List<T> list, T value) where T : Object
{
    for (int i = 0; i < list.Count; i++)
    {
        if (Same(list[i], value))
            return true;
    }
    return false;
}

static bool Same(Object a, Object b)
{
    if (a == null || b == null)
        return (object)a == null && (object)b == null;
    return a.Pointer == b.Pointer;
}
```

**Why.** A game list field holds an `Il2CppSystem` list. A managed list cannot be assigned to it. `Contains` on such a list compares wrappers, so two wrappers of one item do not match. Where the game holds on to the list instance, change that instance in place and do not replace it. A library keeps managed types in its public signatures and converts inside. **From.** [CustomSkillsAPI Quest](https://github.com/TownshipHarbor/CustomSkillsAPI), [CustomRecipesAPI Quest](https://github.com/TownshipHarbor/CustomRecipesAPI) (verified on a local test server). Filling a game list by index and pointer is verified live on a headset in SatchelQuest.

### Game dictionaries

```csharp
#if QUEST
var e = map.Values.GetEnumerator();
while (e.MoveNext()) list.Add(e.Current);
#else
list.AddRange(map.Values);
#endif
```

**Why.** `list.AddRange(map.Values)` does not compile against the wrappers, because an IL2CPP collection is not a managed `IEnumerable`. Drive the enumerator by hand. A plain `foreach` over the dictionary itself also compiles: [SyncLib Quest](https://github.com/TownshipHarbor/SyncLib) walks the item table that way. Indexing, `ContainsKey`, `Add` and `Count` work as written. The enumerator of `HashSet<IPlayer>` exists in the Quest build, which is what makes `Player.AllPlayers` usable. **From.** SatchelQuest (verified live).

### A reused native buffer

```csharp
#if QUEST
if (_overlap == null)
    _overlap = new Il2CppReferenceArray<Collider>(Il2CppSystem.Array.CreateInstance(Il2CppType.Of<Collider>(), 32).Pointer);
int n = Physics.defaultPhysicsScene.OverlapCapsule(a, b, radius, _overlap, -1, QueryTriggerInteraction.Ignore);
#else
int n = Physics.defaultPhysicsScene.OverlapCapsule(a, b, radius, _overlapPc, -1, QueryTriggerInteraction.Ignore);
#endif
```

**Why.** Allocate the game array once and keep it. The same form passes an empty `IPlayer` array to a game call and builds `SkinnedMeshRenderer.bones`. **From.** [Portal Gun Quest](https://github.com/TownshipHarbor/PortalGun) (verified live). The bones form is verified live too.

## Generics

IL2CPP compiles a generic method once for all reference type arguments and once more for each value type argument, and keeps only the copies the game itself needed. A call that compiles against the wrapper can have no code behind it, and the offline checks cannot judge a generic call: they only list it. So the ports use the overload that takes a type and cast the result.

| PC | Quest |
|---|---|
| `c.GetComponent<T>()` | `c.GetComponent(Il2CppType.Of<T>())` then `TryCast<T>()` |
| `c.GetComponentsInChildren<T>(inactive)` | `c.GetComponentsInChildren(Il2CppType.Of<T>(), inactive)`, `TryCast<T>()` per element |
| `c.GetComponents<T>()` | `c.GetComponents(Il2CppType.Of<T>())`, `TryCast<T>()` per element |
| `go.AddComponent<T>()` | `go.AddComponent(Il2CppType.Of<T>()).TryCast<T>()` |
| `Object.FindObjectsOfType<T>()` | `Object.FindObjectsOfType(Il2CppType.Of<T>())`, `TryCast<T>()` per element |
| `Resources.FindObjectsOfTypeAll<T>()` | `Resources.FindObjectsOfTypeAll(Il2CppType.Of<T>())`, `TryCast<T>()` per element |
| `Resources.Load<PickupTag>(path)` | `Resources.Load(path, Il2CppType.Of<PickupTag>())` then `TryCast` |
| `bundle.LoadAsset<T>(name)` | `bundle.LoadAsset(name, Il2CppType.Of<T>())` then `TryCast` |
| `ScriptableObject.CreateInstance<T>()` | `ScriptableObject.CreateInstance(Il2CppType.Of<T>())` then `TryCast` |
| `Object.Instantiate(asset)` (generic) | `Object.Instantiate((Object)asset)` then `TryCast` |
| The game's own `item.GetComponent<T>()` on an `Item` | `item.GetComponent(Il2CppType.Of<T>(), null)` then `TryCast` |
| `Task.FromResult(value)` for a value type, `TaskCompletionSource<bool>` | Build the task through the game's `AsyncTaskMethodBuilder<T>` |

```csharp
foreach (Component x in c.GetComponentsInChildren(Il2CppType.Of<T>(), inactive))
{
    T t = x == null ? null : x.TryCast<T>();
    if (t != null) list.Add(t);
}
```

**Why.** The non-generic overloads have code and return the base type. Where a generic call is the only route, look the exact instantiation up in `dump.cs` first: `GlobalSettings<SmoothLocomotionSettings>.get_Instance` is there, for example. `membercheck` lists every generic call for this hand check, and `quest_lint.py` flags the task cases as `missing-generic`. An `AsyncTaskMethodBuilder<T>` exists for every async result type the game has, and `FromResult` of a reference type shares code and works. Where the generic array-returning calls do exist they return an `Il2CppArrayBase`, not a managed array. The generic component calls are not dead for every type: `AddComponent<T>`, `GetComponent<T>` and `GetComponentsInChildren<T>` with a game class as `T` are verified live. Each one is still a lookup in the dump that the typed overload saves you. **From.** Every port. The typed component forms are verified live on a headset in [Portal Gun Quest](https://github.com/TownshipHarbor/PortalGun) and SatchelQuest, the task builder in TavernEssentials Quest.

The task builder, as that mod wraps it (`Task<T>` and the builder are the `Il2CppSystem` types):

```csharp
internal sealed class Later<T>
{
    readonly AsyncTaskMethodBuilder<T> _builder;
    bool _done;

    internal readonly Task<T> Task;

    internal Later()
    {
        _builder = AsyncTaskMethodBuilder<T>.Create();
        Task = _builder.Task;
    }

    internal void Set(T value)
    {
        if (_done) return;
        _done = true;
        _builder.SetResult(value);
    }
}
```

An answer that is already known is `new Later<T>()`, then `Set(value)`, then its `Task`.

## Delegates and events

### A handler for a connection message

```csharp
internal static SerializeConnectionMethod ConnectionMethod(Action<Connection, GameStream> a)
{
#if QUEST
    return DelegateSupport.ConvertDelegate<SerializeConnectionMethod>(a);
#else
    return new SerializeConnectionMethod(a);
#endif
}
```

**Why.** A game delegate is a native object on Quest. `new SerializeConnectionMethod(method)` would be a constructed game type. `DelegateSupport.ConvertDelegate` wraps a managed delegate in a native one. **From.** [Portal Gun Quest](https://github.com/TownshipHarbor/PortalGun) (verified live), [SyncLib Quest](https://github.com/TownshipHarbor/SyncLib), [Repair Shop Quest](https://github.com/TownshipHarbor/RepairShop).

### A handler for an entity message

```csharp
internal static SerializeMethod Method(Action<IPlayer, GameStream> a)
{
#if QUEST
    return DelegateSupport.ConvertDelegate<SerializeMethod>(a);
#else
    return new SerializeMethod(a);
#endif
}

internal static void Listen(NetworkEntity e, EntityMessageType type, SerializeMethod m)
{
    e.MessageHandler.SetHandler(type, m);
}
```

**From.** [Portal Gun Quest](https://github.com/TownshipHarbor/PortalGun) (verified live).

### Where a delegate may be created

| PC | Quest |
|---|---|
| A new delegate wherever it is needed, including inside a handler | One conversion at start-up or in `OnUpdate`, stored in a static, reused |

**Why.** Creating an IL2CPP delegate inside one of the game's own message handlers ended in a native exit on the first packet in QuestVoice. A handler should read, store and return. **From.** QuestVoice, [Portal Gun Quest](https://github.com/TownshipHarbor/PortalGun) (verified live).

### A Unity callback

```csharp
#if QUEST
Application.add_onBeforeRender(DelegateSupport.ConvertDelegate<UnityAction>(new Action(BeforeRender)));
#else
Application.onBeforeRender += BeforeRender;
#endif
```

**Why.** Events on wrappers are `add_` and `remove_` methods that take the native delegate type. Method groups do not convert by themselves. The same applies to the game's `NetworkEntityHandler` events. **From.** [Repair Shop Quest](https://github.com/TownshipHarbor/RepairShop) (verified on a local test server).

### A game event

PC: `b.Pressed += delegate(Button x) { run(); };`

```csharp
static readonly List<object> Held = new List<object>();

internal static void OnPressed(Button b, Action run)
{
    Il2CppSystem.Action<Button> d = (Action<Button>)delegate(Button x) { run(); };
    Held.Add(d);
    b.add_Pressed(d);
}
```

**Why.** `ConvertDelegate` is not the only route. The wrapper's `Il2CppSystem.Action` types convert implicitly from a managed `Action` of the same shape, so a typed managed delegate can be assigned to one and passed to `add_Pressed`. Keep every converted delegate in a static list so that it is never collected. **From.** Verified live, on the buttons of a tablet page.

### Persistent listeners of a UnityEvent

PC: `ev.SetPersistentListenerState(i, UnityEventCallState.Off);`

```csharp
static int Off(UnityEventBase ev)
{
    if (ev == null) return 0;
    PersistentCallGroup group = ev.m_PersistentCalls;
    Il2CppSystem.Collections.Generic.List<PersistentCall> calls = group == null ? null : group.m_Calls;
    if (calls == null) return 0;
    int count = calls.Count;
    for (int i = 0; i < count; i++)
    {
        PersistentCall call = calls[i];
        if (call != null) call.m_CallState = UnityEventCallState.Off;
    }
    ev.m_CallsDirty = true;
    return count;
}
```

**Why.** `UnityEventBase.SetPersistentListenerState` has no code in the Quest build, although the wrapper shows it. The fields behind it are reachable as properties. Use it to silence the events of a cloned game button before you give the button your own. **From.** Verified live, on cloned tablet buttons.

### Events a library raises

PC: `SetUpRecipes?.Invoke();`

```csharp
foreach (Delegate d in action.GetInvocationList())
{
    try { ((Action)d)(); }
    catch (Exception ex) { Error(eventName + " handler " + Who(d) + " failed: " + ex); }
}
```

**Why.** This one is not forced by IL2CPP. A library port serves several dependants in one process, and with a plain multicast invoke the first exception stops every later subscriber. Each handler runs on its own and a failure is logged with the subscriber's type and method. [CustomRecipesAPI Quest](https://github.com/TownshipHarbor/CustomRecipesAPI) logs the assembly too. **From.** [CustomRecipesAPI Quest](https://github.com/TownshipHarbor/CustomRecipesAPI), [CustomSkillsAPI Quest](https://github.com/TownshipHarbor/CustomSkillsAPI) (verified on a local test server).

## Structs and out parameters

### A patch on a method with out structs

| PC | Quest |
|---|---|
| A [HarmonyX](https://github.com/BepInEx/HarmonyX) postfix on `PickupDock.GetPositioning` (returns a bool, three `out` structs) that rewrites the pose | No patch. An injected component on the item sets the pose in `LateUpdate` while it is docked |

```csharp
public void LateUpdate()
{
    if (_bag == null) _bag = Plat.Get<Pickup>(this);
    if (_bag == null) return;
    PickupDock dock = _bag.Dock;
    if (!HipFit.IsHip(dock)) return;
    Transform snap = dock.SnapPoint != null ? dock.SnapPoint : dock.transform;
    transform.SetPositionAndRotation(snap.TransformPoint(_position), snap.rotation * _rotation);
}
```

The snippet is cut down: the real component works `_position` and `_rotation` out once each time the bag lands on a different dock.

**Why.** The detour for that signature cannot be generated on ARM64. The game throws `InvalidProgramException: Invalid IL code in DMD (il2cpp -> managed)` at the first call and closes. Other hook-free routes on the same class are its `ItemDocked` and `ItemUndocked` events and `OverridePositioning`. **From.** SatchelQuest (verified live: version 1.0.0 crashed, 1.0.2 works).

### A patch on a method that takes a struct by value

| PC | Quest |
|---|---|
| Patches on `SmoothLocomotion.ApplyMovement`, `HandleTeleport`, `CheckForInfiniteFall`, `IsCloseToGround` | None of them. A per-frame tick does the work, plus one prefix on `RepositionCharacter(float)` |
| A postfix on `PickupDockVisualSettings.Evaluate` to hide a dock bubble | A per-frame tick hides the bubble |

**Why.** ARM64 passes structs of 16 bytes or less in registers, and the detour treats the argument as a pointer: garbage or a crash. That is verified live for an `int?` argument in an injected method and applied to patches as a rule, so no crash from such a patch is recorded. Reference type, `float` and `uint` parameters are proven on a headset. The second row has another reason too: on the headset the game draws bubbles in `EvaluateAndroid(DockVisual, Vector3)`, so the PC target never runs there. **From.** [Portal Gun Quest](https://github.com/TownshipHarbor/PortalGun), SatchelQuest (verified live, for the tick routes).

### Struct data handed to Unity

```csharp
#if QUEST
m.vertices = new Il2CppStructArray<Vector3>(v);
m.SetTriangles(new Il2CppStructArray<int>(subs[i]), i);
#else
m.vertices = v;
m.SetTriangles(subs[i], i);
#endif
```

**Why.** Passing structs to the game through a wrapper call is fine. Only detours on such methods are not. Arrays of structs go across as `Il2CppStructArray<T>`. **From.** [Skill Tree Pages Quest](https://github.com/TownshipHarbor/SkillTreePages) (verified on a local test server), [Portal Gun Quest](https://github.com/TownshipHarbor/PortalGun) (verified live).

## Harmony

The mechanism and the full list of limits are on Harmony on Quest (see `quest/harmony-on-quest.md`). For PC habits see Harmony patterns that work (see `client/harmony-patterns.md`).

### Applying patches

PC: `[HarmonyPatch(typeof(BoughtSkillVisualizer), "Serialize")]` classes, applied by [MelonLoader](https://github.com/LavaGang/MelonLoader) or by `PatchAll`.

```csharp
HarmonyLib.Harmony h = new HarmonyLib.Harmony("skilltreepages.quest");
MethodInfo target = AccessTools.Method(typeof(BoughtSkillVisualizer), "Serialize",
    new[] { typeof(GameStream), typeof(PlayerProgressionManager) });
h.Patch(target, new HarmonyMethod(typeof(Core), "Before"), new HarmonyMethod(typeof(Core), "After"));
```

**Why.** In the ports that call sits in a small helper, so each hook is applied on its own inside a `try`, counted, and logged (`started (3/4 hooks)`), and the mod refuses to run when an essential hook is missing. One bad target then costs one feature, not the mod. Add `[assembly: HarmonyDontPatchAll]` when the assembly also has attribute classes you do not want applied automatically. **From.** [Skill Tree Pages Quest](https://github.com/TownshipHarbor/SkillTreePages) (verified on a local test server), [Portal Gun Quest](https://github.com/TownshipHarbor/PortalGun) (verified live).

### Patching twice

| PC | Quest |
|---|---|
| `[HarmonyPatch]` classes and also `new Harmony(id).PatchAll(assembly)` in `OnInitializeMelon` | One or the other, never both |

**Why.** This holds on both builds. The loader already applies a mod's attribute patches. A second `PatchAll` applies them again and every prefix runs twice. One PC mod sends its message header twice for exactly this reason, and its own client reads it twice. A port that must interoperate reads what is really sent: ours accepts one to three identical copies. **From.** Verified on a local test server.

### Order on a shared hook

```csharp
HarmonyMethod post = new HarmonyMethod(typeof(SyncLib), "Approved");
post.priority = -1000;
HarmonyInstance.Patch(target, null, post);
```

**Why.** Several headset mods postfix the same join method and each sets a handler for the same message type. The last `SetHandler` wins, so the mod that must own the handler patches with the lowest priority and forwards to the others. [Repair Shop Quest](https://github.com/TownshipHarbor/RepairShop) uses `Priority.Last` to run after [Portal Gun Quest](https://github.com/TownshipHarbor/PortalGun), and [SyncLib Quest](https://github.com/TownshipHarbor/SyncLib) goes lower still so that it runs after both. **From.** [SyncLib Quest](https://github.com/TownshipHarbor/SyncLib), [Repair Shop Quest](https://github.com/TownshipHarbor/RepairShop) (verified on a local test server).

### Small targets

| PC | Quest |
|---|---|
| A postfix on a short method or a property accessor | The same postfix, plus a fallback that does the work another way if the hook never fires |
| A patch on a getter of a few bytes | No patch. Call the getter, never hook it |

**Why.** IL2CPP may inline a small method into its callers, and then the patch misses those calls. Worse, a native method shorter than the 16 bytes a hook needs gets overwritten into its neighbour: a hook on an 8 byte getter broke the next method's hook in QuestVoice. `port_check.py` reports targets of 24 bytes of IL or less. **From.** Verified live: a hook on the 64 byte `SocialTablet.StartupForLocalPlayer` does fire.

### A target the Quest build lacks or never calls

| PC | Quest |
|---|---|
| A patch on `BoughtSkillVisualizer.Awake` | The method does not exist on Quest (the holders are baked). Do the work when the first message arrives |
| A patch on `PickupDockVisualSettings.Evaluate` | Not called on the headset, which uses `EvaluateAndroid` |
| A prefix on `SpawnHelper.Spawn` used only by smelting | Dropped: server only |
| A transpiler | No equivalent. There is no IL on Quest |

**From.** [Skill Tree Pages Quest](https://github.com/TownshipHarbor/SkillTreePages), SatchelQuest, [CustomRecipesAPI Quest](https://github.com/TownshipHarbor/CustomRecipesAPI).

### A whole-scene search replaced by a creation hook

| PC | Quest |
|---|---|
| `FindObjectsOfType<Pickup>()` in a tick | A postfix on `SpawnManager.SpawnLocal` that records each new entity, with one seed scan |
| `FindObjectsOfType` for wheel controllers | A postfix on `QuickAccessMenuController.InitializeControllerExtension` |
| A scan for players | `Player.AllPlayers` |

**Why.** On a large world each whole-scene search cost 10 to 12 ms whatever it found. This is not an IL2CPP rule. It is the biggest cost we have measured in client code on a headset. **From.** Verified live, measured.

### Targets that have worked

Verified live: postfixes on `JoinServerPipeline.ConnectionApprovedByServer`, `SpawnManager.SpawnLocal`, `SocialTablet.StartupForLocalPlayer`, `QuickAccessMenuController.InitializeControllerExtension` and `UserGreeter.LoggedIn` (a virtual). Prefixes on `SmoothLocomotion.RepositionCharacter(float)`, `Pickup.EnsureBestGrabFound`, `Window.SwitchToPanel(Panel)`, `Window.FinishSwitch(Panel)` and `VrMainMenu.JoinServer(GameServerInfo)`.

Verified on a local test server only: `BoughtSkillVisualizer.Serialize(Stream, PlayerProgressionManager)`, `PlayerProgressionManager.IsSlotAvailable`, `PlayerMessageDisplay.Display(string, float, DisplayMessageType)` and `PlayerLikeSpectralGhost.SetupMaterials`.

## Coroutines and timing

No port has run a coroutine on a headset, and none of the player halves we ported needed one translated. Timed and repeated work is done with counters in the mod's update callbacks on both builds, so coroutines on Quest are untested here, not known to fail. What did need translating is the assumption about when the game's data exists.

### Repeating work

Two forms are in use. A next-time check in `OnUpdate` against `Time.unscaledTime` runs a step every 2 s until it succeeds (GourdHoops Quest). A frame counter subscribed with `MelonEvents.OnUpdate.Subscribe(Tick)` runs a step every 60 frames ([CustomSkillsAPI Quest](https://github.com/TownshipHarbor/CustomSkillsAPI)). Neither needs a component or an enumerator, so neither needs anything registered with the game. Both are verified on a local test server.

### Setup that waits for the game

PC: once, in `OnInitializeMelon` or `OnLateInitializeMelon`, assuming the game's tables are loaded.

```csharp
internal static void Start(string when)
{
    if (done || setup == null) return;
    string missing = Plat.Missing();
    if (missing != null)
    {
        if (!waiting) { waiting = true; MelonEvents.OnUpdate.Subscribe(Tick); }
        return;
    }
    done = true;
    Run("setup", setup);
}

static void Tick()
{
    frames++;
    if (frames % 60 != 0) return;
    if (frames >= 3600) { done = true; Error("gave up"); return; }
    Start("frame " + frames);
}
```

**Why.** Skills and skill trees load on first ask, and may not be there when the mod initialises. `Plat.Missing()` names what is absent. The mod tries at late start, then every 60 frames up to 3600, and logs when it gives up. [HandOnSideStructurePatch Quest](https://github.com/TownshipHarbor/HandOnSideStructurePatch) also tries once at init. **From.** [CustomSkillsAPI Quest](https://github.com/TownshipHarbor/CustomSkillsAPI), [HandOnSideStructurePatch Quest](https://github.com/TownshipHarbor/HandOnSideStructurePatch) (verified on a local test server).

### Late start with a fallback

```csharp
public override void OnLateInitializeMelon()
{
    Port.Setup("late start");
}

static void Tick()
{
    if (done)
        return;
    if (++frames == LateStartFrames)
        Setup("frame " + LateStartFrames + ", late start never came");
}
```

**Why.** Whether the Quest loader calls `OnLateInitializeMelon` at the point a PC mod expects has not been verified live on a headset. `LateStartFrames` is 300. Whichever comes first runs the setup once. **From.** [CustomRecipesAPI Quest](https://github.com/TownshipHarbor/CustomRecipesAPI) (verified on a local test server).

## Assets

The full treatment is on Assets on Quest (see `quest/assets-on-quest.md`).

### Loading a bundle

PC: `AssetBundle.LoadFromStream(stream)` on an embedded resource, then `bundle.LoadAsset<MouldDefinition>(name)`.

```csharp
string file = Path.Combine(dir, "metalhandlemoulds-" + Fnv(data) + ".bundle");
if (!Same(file, data))
{
    File.WriteAllBytes(file + ".tmp", data);
    if (File.Exists(file)) File.Delete(file);
    File.Move(file + ".tmp", file);
}
AssetBundle bundle = AssetBundle.LoadFromFile(file);
Object o = bundle.LoadAsset(name, Il2CppType.Of<MouldDefinition>());
MouldDefinition d = o == null ? null : o.TryCast<MouldDefinition>();
d.hideFlags |= HideFlags.DontUnloadUnusedAsset;
```

**Why.** The Quest build has no code for `AssetBundle.LoadFromStream` or `LoadFromMemory`. `LoadFromFile` and `LoadAsset(string, Type)` have code. The file name carries a hash of the bytes, is written through a temporary file, and is rewritten only when the bytes differ. **From.** [MetalHandleMoulds Quest](https://github.com/TownshipHarbor/MetalHandleMoulds), [SyncLib Quest](https://github.com/TownshipHarbor/SyncLib) (verified on a local test server: loading a bundle from a mod is not verified live).

### The bundle itself

| The PC bundle holds | Quest route |
|---|---|
| Only the bundle table, `MonoBehaviour` data, `MonoScript` references and meshes (built with Unity 2020.3.23f1, type trees on, no external files, meshes readable and not streamed or compressed) | `questbundle` sets the target platform from Windows (19) to Android (13), repacks, and proves every object byte for byte unchanged |
| Textures, materials, shaders or audio, and you have the Unity project | Rebuild the bundle for Android in Unity 2020.3 |
| The same, with no project | Bake at build time into your own pack: decode DXT to RGBA, cap sizes, write final UVs. Rebuild at run time |
| An asset that is a copy of a stock asset with a few fields changed | No bundle. `Instantiate` the headset's own asset and set those fields |

**Why.** Bundles carry a target platform, and textures, shaders, materials and audio are built per platform. Meshes and serialized data are not. **From.** [MetalHandleMoulds Quest](https://github.com/TownshipHarbor/MetalHandleMoulds) (16 objects, proven equal), [Repair Shop Quest](https://github.com/TownshipHarbor/RepairShop) and [Portal Gun Quest](https://github.com/TownshipHarbor/PortalGun) (baked packs), [StingerReadded Quest](https://github.com/TownshipHarbor/StingerReadded) (the stock asset route).

### Textures and meshes from baked data

```csharp
Texture2D t = new Texture2D(w, h, TextureFormat.RGBA32, true, false);
t.name = name;
#if QUEST
t.LoadRawTextureData(new Il2CppStructArray<byte>(data));
#else
t.LoadRawTextureData(data);
#endif
t.Apply(false, true);
t.hideFlags = HideFlags.DontUnloadUnusedAsset;
```

**Why.** Engine objects may be constructed. Bake textures as raw RGBA32 with their mips so that the headset does no decoding: the author's DXT5 icons, decoded offline, are pixel exact. Use `IndexFormat.UInt32` on a mesh above 65,000 vertices. PNG bytes load with `ImageConversion.LoadImage(tex, new Il2CppStructArray<byte>(png), false)`. **From.** [Portal Gun Quest](https://github.com/TownshipHarbor/PortalGun) (verified live), [StingerReadded Quest](https://github.com/TownshipHarbor/StingerReadded) and [Skill Tree Pages Quest](https://github.com/TownshipHarbor/SkillTreePages) (verified on a local test server), SatchelQuest (PNG, verified live).

### Shaders

| PC | Quest |
|---|---|
| `Shader.Find("Standard")`, `Standard (Specular setup)`, `Legacy Shaders/*` | `Township Tale/Cheap/SimpleStandard`, keeping `_Color` and `_MainTex` |
| The author's custom lit shader with an atlas rect in a UV channel | `SimpleStandard`, with the atlas transform baked into the UVs at build time |
| A custom emissive or unlit shader | `Unlit/Texture` or `Unlit/Color` |
| A transparent shader | The first supported of `Unlit/Transparent`, `Sprites/Default`, `UI/Default` |

**Why.** The built-in Standard shader draws black on the headset, PC custom shaders have no Quest programs, and nothing compiles shaders at run time. `SimpleStandard` is the game's own Quest shader. Take a template material from a loaded game material that uses it with the fewest features on, and switch off the map and alpha options you do not feed. It reads a normal map as RGB, so PC normal maps packed in two channels must be rebuilt. `quest_lint.py` reports `Shader.Find("Standard")`. **From.** [SyncLib Quest](https://github.com/TownshipHarbor/SyncLib), [Repair Shop Quest](https://github.com/TownshipHarbor/RepairShop) (verified on a local test server), [Portal Gun Quest](https://github.com/TownshipHarbor/PortalGun) (verified live). The transparent list is built, not run.

### Keeping what you made

| PC | Quest |
|---|---|
| Hold a reference to a created material, texture, mesh or definition | Also `hideFlags = HideFlags.DontUnloadUnusedAsset` |

**Why.** The game calls `Resources.UnloadUnusedAssets`, which cannot see references held by the mod's managed code. Without the flag, the portal's view material in [Portal Gun Quest](https://github.com/TownshipHarbor/PortalGun) 0.1.0 was gone after leaving the server. Set the flag on every asset the mod loads or creates, including `ScriptableObject` instances. **From.** [Portal Gun Quest](https://github.com/TownshipHarbor/PortalGun). The loss is verified live with 0.1.0. The fix in 0.1.1 is verified on a local test server.

### Built-in meshes

```csharp
GameObject g = GameObject.CreatePrimitive(type);
m = Plat.Get<MeshFilter>(g).sharedMesh;
Object.Destroy(g);
```

**Why.** A PC bundle refers to Unity's built-in cube, cylinder, sphere, capsule, plane and quad by id. A baked pack records the id and the port gets the mesh from a primitive. **From.** [Repair Shop Quest](https://github.com/TownshipHarbor/RepairShop) (verified on a local test server).

### Script components inside a bundle

| PC | Quest |
|---|---|
| The author's marker components load with the prefab and are read directly | They load as missing scripts. Read their serialized values from the bundle's type trees with [AssetsTools.NET](https://github.com/nesrak1/AssetsTools.NET) and match them to the live prefab by child-index path |

**Why.** IL2CPP cannot bind a script class that was not compiled into the game. The data is still in the bundle. **From.** [SyncLib Quest](https://github.com/TownshipHarbor/SyncLib) (verified on a local test server).

### Object names per platform

```csharp
#if QUEST
internal const string OrbPart = "Orb android";
#else
internal const string OrbPart = "Orb windows";
#endif
```

**Why.** Some objects in the Quest data have different names. Look the real name up in the Quest data before any `transform.Find`. Many names are the same on both. **From.** [StingerReadded Quest](https://github.com/TownshipHarbor/StingerReadded) (verified on a local test server).

### Reading pixels back

| PC | Quest |
|---|---|
| `Graphics.Blit(src, dest, scale, offset)` into a temporary from `RenderTexture.GetTemporary(w, h, depth, format)`, then read pixels | Not available. Use the texture whole, which was the original's own fallback |

**From.** Built, not run.

### A helper assembly

```csharp
AppDomain.CurrentDomain.AssemblyResolve += Resolve;
```

`Resolve` returns `Assembly.Load(bytes)` of an embedded resource when the requested name matches and no copy is loaded yet.

**Why.** A purely managed helper with no game references can ship inside the mod. The method that installs the hook must not itself touch a type from that assembly, or the runtime tries to resolve it before the hook exists and the mod never runs. **From.** [SyncLib Quest](https://github.com/TownshipHarbor/SyncLib) (verified on a local test server), the trap from QuestVoice (verified live).

## Console commands

### Commands the mod defines

| PC | Quest |
|---|---|
| A class with the game's `[Module]` and `[Command]` attributes | Not ported. It stays in the server's PC DLL |

**Why.** The game builds its command registry from native metadata, and the Quest build has no console modules of its own. Commands run on the server anyway. See Modules and console commands (see `server/modules-and-commands.md`). **From.** Hydrate or Diedrate Quest.

### Sending a command from the client

| PC | Quest |
|---|---|
| The game's `CommandSync`, its private members reached by reflection | The same `CommandSync`, its members called directly; an empty `IPlayer` array made with `Il2CppSystem.Array.CreateInstance` |

**Why.** A client half that handshakes with its server half through a console command sends it the way a typed command goes, and the server applies its usual checks. Every private member is a property or a callable method on Quest. **From.** [Repair Shop Quest](https://github.com/TownshipHarbor/RepairShop) (verified on a local test server).

## Networking

### Receiving a connection message

```csharp
static void Receive(Connection c, GameStream s)
{
    string json = null;
    s.SerializeString(ref json, (StringEncoding)0);
    lock (_lock)
    {
        _pending = json;
        _hasPending = true;
    }
}
```

The handler is converted once (see Delegates) and set in a postfix on `JoinServerPipeline.ConnectionApprovedByServer` with `connection.SetHandler((MessageType)18, handler)`. `OnUpdate` picks the text up and parses it.

**Why.** The handler runs on the network path, so it only reads and stores. A connection has one handler per message type and `SetHandler` replaces without a word. Sending is `connection.Send(channel, (MessageType)18, writer)`, both verified live on a headset for custom types. **From.** [Portal Gun Quest](https://github.com/TownshipHarbor/PortalGun) (verified live), [SyncLib Quest](https://github.com/TownshipHarbor/SyncLib).

### Sending an entity message to the server

```csharp
internal static void SendToServer(NetworkEntity e, EntityMessageType type, SerializeMethod m)
{
#if QUEST
    INetworkEntity i = e.TryCast<INetworkEntity>();
    if (i == null) throw new InvalidCastException("the entity is not an INetworkEntity");
    InternalMessage.SendToServer(i, type, m, null);
#else
    InternalMessage.SendToServer(e, type, m, null);
#endif
}
```

**Why.** A parameter typed as an interface needs the interface wrapper. There is no implicit conversion from the class wrapper. **From.** [Portal Gun Quest](https://github.com/TownshipHarbor/PortalGun) (verified live).

### Bytes and stream length

| PC | Quest | Why |
|---|---|---|
| `stream.SerializeByte(ref b)` | `stream.SerializeBits(ref v, 8)` | `SerializeByte` has no code on Quest. The bits on the wire are the same |
| `s.TotalByteCount * 8` | `s.TryCast<StreamReader>().reader.TotalBits` | The property has no code on Quest. The reader behind the stream has the count |

**From.** The `SerializeBits` row is verified live on a headset. The `TotalBits` row comes from [Skill Tree Pages Quest](https://github.com/TownshipHarbor/SkillTreePages) (verified on a local test server).

### Looking ahead in a message

```csharp
#if QUEST
Il2CppSystem.Object o = s.Clone();
GameStream c = o == null ? null : o.TryCast<GameStream>();
#else
GameStream c = s.Clone() as GameStream;
#endif
```

**Why.** This rule holds on both builds. Reading a few bits and rewinding corrupts the following read, because stepping back inside one 32 bit word does not restore the bits. Parse a clone (the receive buffer is small, so the copy is cheap), decide, and only then consume from the live stream. **From.** [Skill Tree Pages Quest](https://github.com/TownshipHarbor/SkillTreePages) (verified on a local test server).

### JSON

| PC | Quest |
|---|---|
| Newtonsoft.Json referenced from the mod | A small reader of your own compiled into both builds, or a regular expression for a single known message |

**Why.** A managed library the PC mod references is not there for a Quest mod. Unity's `JsonUtility.FromJsonInternal` does run from a Quest mod. **From.** [Portal Gun Quest](https://github.com/TownshipHarbor/PortalGun) (verified live).

### A networked prefab built in code

| PC, with [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) | Quest |
|---|---|
| The library's attribute pass links prefab and entity | `NetworkPrefab.entity` and `NetworkEntity.prefab` set by hand |
| Behaviours are collected by attribute | `entity.networkEntityBehaviours` filled with the same-object behaviours (tested with `TryCast<INetworkEntityBehaviour>()`), `hasNetworkBehaviours` set, each `NetworkEntityBehaviour.entity` set |
| A door with physics | A `NetworkRigidbody` with `cachedTransform` set and the serialized list equal to the server's |
| Registration | Set `hash`, call `Initialize()`, add to `prefabMap`. [SyncLib Quest](https://github.com/TownshipHarbor/SyncLib) and [Repair Shop Quest](https://github.com/TownshipHarbor/RepairShop) also call the entity's `OnValidate()` after `Initialize()` |

**Why.** Without the links `SpawnExisting` throws. The embedded entity list must equal the server's in order, hash and behaviours, because the client initialises embedded entities by index. **From.** [Portal Gun Quest](https://github.com/TownshipHarbor/PortalGun) (verified live, version 0.1.0). The missing link also shows on the PC twin, so a twin catches it before a headset does.

## UI text

### TextMesh

PC: a `TextMesh` with `fontSize`, `characterSize`, `color` and `anchor` set.

```csharp
static void Label(GameObject go, CompDef c)
{
    TextMeshPro t = Plat.Get<TextMeshPro>(go) ?? Plat.Add<TextMeshPro>(go);
    TMP_FontAsset f = Font;
    if (f != null) t.font = f;
    t.enableWordWrapping = false;
    t.enableAutoSizing = false;
    t.overflowMode = TextOverflowModes.Overflow;
    t.isOrthographic = false;
    t.rectTransform.sizeDelta = Vector2.zero;
    t.fontSize = (c.FontSize > 0 ? c.FontSize : 13) * c.A[1];
    t.color = new Color(c.A[4], c.A[5], c.A[6], c.A[7]);
    t.alignment = Align(c.Anchor);
    t.text = c.Text;
}
```

**Why.** On Quest `TextMesh` has code only for text, font and alignment: the size, colour and anchor setters are stripped. Use the game's TextMeshPro. The size is the old `fontSize` times `characterSize`, and the font is `TMP_Settings.defaultFontAsset`, or any loaded `TMP_FontAsset` whose name does not mark it as a fallback, emoji or icon font. **From.** [Repair Shop Quest](https://github.com/TownshipHarbor/RepairShop), [Skill Tree Pages Quest](https://github.com/TownshipHarbor/SkillTreePages) (verified on a local test server: labels are not verified live).

### A label under an inactive parent

| PC | Quest |
|---|---|
| Add the text component wherever the object sits | Unparent the object to the scene root, build the label, then put it back with its saved local position, rotation and scale |

**Why.** Setting the font on a TextMeshPro whose object has never been active throws a null reference in `LoadFontAsset`. **From.** [Repair Shop Quest](https://github.com/TownshipHarbor/RepairShop) (verified on a local test server).

### A colour as hex text

| PC | Quest |
|---|---|
| `ColorUtility.ToHtmlStringRGB(color)` | Format the three bytes yourself |

**From.** Verified on a local test server.

## Members with no code on Quest

These compile against the wrappers and fail on the headset. The checks in phase 6 of the method find them. The stand-ins are the ones our ports use.

| PC call | Stand-in on Quest | From |
|---|---|---|
| `AssetBundle.LoadFromStream`, `LoadFromMemory` | Write to a file, `LoadFromFile` | [MetalHandleMoulds Quest](https://github.com/TownshipHarbor/MetalHandleMoulds) |
| `Renderer.forceRenderingOff` | `renderer.enabled = false` | [Portal Gun Quest](https://github.com/TownshipHarbor/PortalGun) |
| `LayerMask.value` setter | The `m_Mask` field | [SyncLib Quest](https://github.com/TownshipHarbor/SyncLib) |
| `TextMesh` setters other than text, font and alignment | TextMeshPro | [Repair Shop Quest](https://github.com/TownshipHarbor/RepairShop) |
| `PhysicsScene.OverlapBox` | `OverlapCapsule` along the box's long axis, then a bounds filter | [Repair Shop Quest](https://github.com/TownshipHarbor/RepairShop) |
| `Bounds.SqrDistance` | Your own min and max arithmetic | [Repair Shop Quest](https://github.com/TownshipHarbor/RepairShop) |
| `MaterialPropertyBlock.isEmpty` | Treat the block as empty | [Repair Shop Quest](https://github.com/TownshipHarbor/RepairShop) |
| `AnimatorStateInfo.shortNameHash` | The `m_Name` field | [Repair Shop Quest](https://github.com/TownshipHarbor/RepairShop) |
| `AnimatorControllerParameter.type` | No stand-in member. The port picks the parameters it needs by `name` and never reads the type | [Repair Shop Quest](https://github.com/TownshipHarbor/RepairShop) |
| `UnityEventBase.SetPersistentListenerState` | `m_PersistentCalls.m_Calls[i].m_CallState`, then `m_CallsDirty = true` | Verified live |
| `Stream.SerializeByte` (the game's stream) | `SerializeBits(ref v, 8)` | Verified live |
| `Stream.TotalByteCount` | The reader's `TotalBits` | [Skill Tree Pages Quest](https://github.com/TownshipHarbor/SkillTreePages) |
| `Mathf.PerlinNoise` | Your own value noise | Built, not run |
| `Graphics.Blit` with scale and offset, four argument `RenderTexture.GetTemporary` | No pixel read-back | Built, not run |
| `ColorUtility.ToHtmlStringRGB` | Your own formatting | Verified on a local test server |
| `CosmeticPacker.Input.Arguments` and `.PartId` getters | Read the backing fields | [ArmorRestored](https://github.com/Nyx12012/ArmorRestored) 0.5.1 |
| `BoughtSkillVisualizer.Awake` | Does not exist. Act on the first message | [Skill Tree Pages Quest](https://github.com/TownshipHarbor/SkillTreePages) |
| The game's `StreamWriter` and `StreamReader` constructors | Do not construct. Use the stream you are handed | SatchelQuest |

The stand-in for `OverlapBox`, as an example of the shape these take. It answers for an axis-aligned box: a capsule along the box's longest axis, then a bounds filter. On the PC twin `hits` is a `Collider[]`.

```csharp
internal static int OverlapAabb(PhysicsScene scene, Vector3 center, Vector3 half,
    Il2CppReferenceArray<Collider> hits, int mask, QueryTriggerInteraction triggers)
{
    Vector3 axis;
    float along, radius;
    if (half.x >= half.y && half.x >= half.z) { axis = Vector3.right; along = half.x; radius = Mathf.Sqrt(half.y * half.y + half.z * half.z); }
    else if (half.y >= half.z) { axis = Vector3.up; along = half.y; radius = Mathf.Sqrt(half.x * half.x + half.z * half.z); }
    else { axis = Vector3.forward; along = half.z; radius = Mathf.Sqrt(half.x * half.x + half.y * half.y); }
    float reach = Mathf.Max(0f, along - radius);
    int n = scene.OverlapCapsule(center - axis * reach, center + axis * reach, radius, hits, mask, triggers);
    if (n >= hits.Length) return n;
    Vector3 min = center - half, max = center + half;
    int kept = 0;
    for (int i = 0; i < n; i++)
    {
        Collider c = hits[i];
        if (c == null) continue;
        Bounds b = c.bounds;
        Vector3 bmin = b.center - b.extents, bmax = b.center + b.extents;
        if (bmin.x > max.x || bmax.x < min.x || bmin.y > max.y || bmax.y < min.y || bmin.z > max.z || bmax.z < min.z) continue;
        hits[kept++] = c;
    }
    for (int i = kept; i < n; i++) hits[i] = null;
    return kept;
}
```

Found in the Quest build and used by ports: `GameObject.CreatePrimitive`, the `Unlit/Texture` and `Unlit/Color` shaders, `MapBoardDirectRenderer.map`, `GlobalSettings<SmoothLocomotionSettings>.get_Instance` and `ImageConversion.LoadImage`. Being in the build is not the same as working live. `ImageConversion.LoadImage` is verified live in SatchelQuest, and `Unlit/Texture`, the first choice for the portal view in [Portal Gun Quest](https://github.com/TownshipHarbor/PortalGun), is verified live there. `CreatePrimitive` and the rest are not verified live.

> **Rule: A stand-in table is a starting point, not a proof**
>
> Which members exist depends on the exact Quest build. Run `membercheck` and `dumpcheck` from the porting toolkit (see `porting/toolkit.md`) on every build of your own mod. The full list of Quest-specific failures is on the Quest trap list (see `quest/quest-traps.md`).


---

# The porting toolkit

File: `porting/toolkit.md`

Nine tools that size a port, scaffold it, check the Quest build without a headset and publish it.

The Quest Port Kit is the set of tools we use on every port, with the paths and private checks taken out so anyone can run them. It is on this site as [quest-port-kit.zip](/downloads/quest-port-kit.zip). Nothing in it starts the game or loads a mod: every tool reads files.

Why a kit at all: the Quest game is IL2CPP, a Quest mod compiles against wrapper assemblies, and those wrappers contain members the Quest build does not have. A port that compiles cleanly can still exit the game on the headset. The kit is mostly a way to find that out at your desk. The reasoning behind each check is on IL2CPP rules for this game (see `quest/il2cpp-rules.md`) and Testing Quest mods (see `quest/testing-quest-mods.md`).

## What you need

- Python 3.9 or newer, with `pip install dnfile dncil`.
- The .NET 8 SDK.
- The PC game's `A Township Tale_Data\Managed` folder.
- The `net8` folder of [LemonLoader](https://github.com/LemonLoader/MelonLoader) and the `Il2CppAssemblies` folder generated for the Quest game. Both are in the game's `MelonLoader` folder on a headset that has started the modded game once. See Setting up for Quest modding (see `quest/setup.md`).
- For the two dump checks, the output of [Il2CppDumper](https://github.com/Perfare/Il2CppDumper) for the Quest game: `dump.cs` and the `DummyDll` folder.

## The tools at a glance

| When | Tool | Question it answers |
|---|---|---|
| Before you start | `port_check.py` | How big is this port, and what will not carry over? |
| Starting | `new_port.py` | What does a port folder look like? |
| After each build | `quest_lint.py` | Did I make one of the mistakes that only show on a headset? |
| After each build | `tools\membercheck` | Does every game and Unity member I call have code in the Quest build? |
| After each build | `tools\dumpcheck` | Does every game type and member I use exist in the Quest metadata, with this signature? |
| Library ports | `tools\apidiff` | Does the Quest library still offer the PC library's public surface? |
| Mods with bundles | `tools\questbundle` | Can this PC bundle be marked for Android unchanged? |
| Publishing | `publish.py` | Is the public copy Quest only, with no local paths and no private words? |
| On the headset | `deploy.ps1` | Push the DLL, pull the log. |

## Sizing a port: port_check.py

```powershell
py -3 port_check.py MyMod.dll --managed "<GAME_DIR>\A Township Tale_Data\Managed" --quest-assemblies <Il2CppAssemblies>
```

It reads the PC DLL's metadata and IL and compares every game type and member the mod touches with the Quest wrappers. Exit code 0 means nothing to do (or the DLL is already a Quest build), 1 means findings, 2 means a file or folder could not be read. Leave out `--quest-assemblies` and every check that does not need the Quest build still runs.

The report covers the whole DLL. Code that only runs on a server needs no port: a server keeps running the PC mod, and the tool says so when it sees server-only paths.

Findings come in four groups.

**Blockers** will not work on Quest as written:

| Finding | Why |
|---|---|
| Uses a library that is not part of the game | A Mono DLL cannot load into the IL2CPP process. Each library needs its own Quest build. |
| Uses a game assembly the Quest build does not ship | The assembly was stripped. |
| A type or member does not exist in the Quest build | Stripped by IL2CPP, or PC only. |
| A game attribute on mod code, such as the console `[Command]` | The game builds those registries from its own native metadata. It never sees a managed type. |
| A mod class subclasses a game class or implements a game interface | Native code only knows native classes. |
| A transpiler | It edits IL, and the Quest game has none. |
| A Harmony target that does not exist on Quest | Nothing to patch. |

**Rewrites** port, but the code changes:

| Finding | Why |
|---|---|
| A game delegate made from a mod method | An IL2CPP delegate is a native object. Convert with `DelegateSupport.ConvertDelegate`. |
| A game member that passes arrays, `object`, collections, `Action`, `Func`, streams or tasks | Across the wrapper these are `Il2CppSystem` types and `Il2CppReferenceArray<T>` or `Il2CppStructArray<T>`. Convert at the call. |
| A mod Unity component | Register it with `ClassInjector` and give it an `IntPtr` constructor. |
| Reflection on a game type by name | Wrappers expose fields as properties, so look-ups by name come back empty. |

**Risks** may silently not fire, or cost more: per-frame callbacks (each call into the game crosses into native code), patches on property accessors and on methods of 24 bytes of IL or less (IL2CPP may inline them), patches on generic methods (one native copy per type argument) and on compiler-made state machines (the name can differ).

**Info** lists each game reference with its Quest name, the target framework, server-only paths, anything that could not be read, and every Harmony target found.

The fix for each rewrite is on the translation table (see `porting/translation-table.md`).

## Starting a port: new_port.py

```powershell
py -3 new_port.py MyMod --out <WORKSPACE>\ports\MyMod --pc MyMod.dll --managed "<GAME_DIR>\A Township Tale_Data\Managed"
```

It writes the folder every one of our ports uses:

| Path | What |
|---|---|
| `src\Mod.cs` | The mod class. `MelonGame` is `Att_Quest` under `QUEST` and `A Township Tale` otherwise. |
| `src\Plat.cs` | Helpers that differ per build: `UserData`, `Loaded<T>`, `Same`, `As<T>`, `Copy<T>`, `ToList`, `ToArray`. |
| `quest\MyMod.Quest.csproj` | `net8.0`, defines `QUEST`, references the loader's `net8` and the wrappers. |
| `quest\QuestNames.cs` | Global usings for the `Il2Cpp` namespaces, and empty stubs of the PC namespaces so `using Alta.Inventory;` still compiles. |
| `twin\MyMod.Twin.csproj` | `net472`, defines `TWIN`: the same source as a PC mod, so most of the port can be tested on a PC. |
| `build.ps1` | Builds both and runs the checks. |

With `--pc` it reads the PC DLL for the name, version and author, the game assemblies the twin must reference, and the game namespaces `QuestNames.cs` must cover. Add `--library` when other mods reference yours: the Quest DLL then keeps the PC DLL's name, so those mods resolve it unchanged.

Move the mod's source into `src\` and wrap what differs:

```csharp
#if QUEST
using Il2CppAlta.Inventory;
#else
using Alta.Inventory;
#endif
```

Both projects set `IncludeSourceRevisionInInformationalVersion` to `false`. Without it the .NET SDK stamps the git commit into the DLL, and a build from your public repository never matches the build you tested byte for byte.

## Checking a build

```powershell
.\build.ps1 -LemonNet8 <net8> -LemonProxies <Il2CppAssemblies> -GamePath "<GAME_DIR>" -Kit <kit folder> -DumpCs <dump.cs> -DummyDll <DummyDll>
```

Leave out `-GamePath`, `-Kit`, `-DumpCs` or `-DummyDll` and its step is skipped. Without `-Kit` no check runs. Without `-LemonNet8` and `-LemonProxies` the script uses the port's own `lemon\net8` and `lemon\Il2CppAssemblies` folders. The three checks are different questions, and you want all three.

### quest_lint.py

```powershell
py -3 quest_lint.py build\quest\MyModQuest.dll
```

| Rule | Level | What it found |
|---|---|---|
| `melon-game` | error | `MelonGame` names the PC game. The Quest game calls itself `Att_Quest`, so the mod is skipped as incompatible. |
| `constructs-game-type` | error | `new` of a game type, or of an `Il2CppReferenceArray`. Through a wrapper that ends in a native exit. Clone or reuse an instance the game made. |
| `standard-shader` | error | `Shader.Find("Standard")`. The built-in Standard shader draws black on Quest. Use `Township Tale/Cheap/SimpleStandard`. |
| `injected-override` | error or check | An injected class overrides a virtual method that takes `bool` or `string`. The override never binds. It drops to "check" when the DLL writes vtable entries itself. |
| `missing-generic` | check | A generic instance the game may never have used. IL2CPP keeps only the instances the game itself used. |

### membercheck

```powershell
dotnet run --project tools\membercheck -c Release -- <mod.dll> <Il2CppAssemblies> <net8> <dump.cs> [allow.txt] [--strict]
```

It loads the mod with real reflection, walks every method body, and asks of each game or Unity member the mod calls: is there native code for it in `dump.cs`? It fails on a member with no code, on a constructed game type, and on a wrong game name. It lists reflection by name, `is` and `as` tests on game types (a wrapper object has its declared type, so use `TryCast`) and generic calls for you to check by hand. `--strict` turns the reflection and `is` and `as` items into failures, which is what we use for library ports. The generic calls stay a list.

An allow file has one entry per line: `new <full type name>` for a construction you have seen work on a headset, `standin <Type::Member>` for a call the wrapper answers itself. Unity values such as `Vector3` and `Color`, and `GameObject`, `Mesh`, `Texture2D`, `Material`, `MaterialPropertyBlock` and `RenderTexture`, are allowed already.

Put the Quest builds of any libraries your mod references beside it first, or the tool stops and says which one it could not find.

### dumpcheck

```powershell
dotnet run --project tools\dumpcheck -c Release -- <mod.dll> <DummyDll> <Il2CppAssemblies>
```

It checks every type, field and method the mod references in a wrapper assembly against the dummy assemblies, which are the real Quest metadata: the name, the generic arity and the parameter types. A miss prints the overloads that do exist. It ends with a line in the form `N members found, M missing, K proxy types referenced`.

> **Rule: Run both dump checks on every build**
>
> `membercheck` asks whether a member has native code. `dumpcheck` asks whether it exists with this signature. Each has caught problems the other missed. Neither checks memory layout.

## Libraries: apidiff

```powershell
dotnet run --project tools\apidiff -c Release -- <pc library.dll> <quest library.dll>
```

A Quest port of a library must keep the PC API, or the mods that use it need changes of their own. `apidiff` prints the public and protected surface that is missing or extra, with wrapper prefixes mapped back. It downloads [Mono.Cecil](https://github.com/jbevain/cecil). To stay offline add `-p:Cecil=<net8>\Mono.Cecil.dll`.

## Asset bundles: questbundle

```powershell
dotnet run --project tools\questbundle -c Release -p:AssetsTools=<AssetsTools.NET.dll> -- <pc bundle> <android bundle>
dotnet run --project tools\questbundle -c Release -p:AssetsTools=<AssetsTools.NET.dll> -- --embedded <mod.dll> <resource name> <bundle>
```

A PC bundle does not load on the headset. When a bundle holds only meshes, scripts and the bundle object itself, `questbundle` marks a copy for Android and proves every object is byte for byte the same. It refuses bundles with textures, shaders, materials or audio, which are built per platform: rebuild those in Unity for Android. The second form checks that a DLL embeds exactly that bundle. `AssetsTools.NET.dll` is in the PC game's `MelonLoader\net6` folder. More on Assets on Quest (see `quest/assets-on-quest.md`).

## Publishing: publish.py

```powershell
py -3 publish.py <WORKSPACE>\ports\MyMod <WORKSPACE>\public\MyMod --title "# MyMod for Quest" --words private-words.txt --strip-comments
```

It writes `src\` and `quest\` reduced to the Quest branch of every `#if`, with duplicate usings removed, then `README.md`, `LICENSE`, `build.ps1` and `.gitignore`. It fails on an absolute path in a project or script, and on any word or pattern in your `--words` file. It refuses to overwrite a folder whose README does not start with your title, and it keeps the copy's `.git` folder, so you can run it after every change. `--also tools --also res` copies more folders as they are. Ask the original author before you publish a port of their mod. The rest of the release routine is on Publishing a port (see `porting/publishing-a-port.md`).

## On the headset: deploy.ps1

```powershell
.\deploy.ps1 -Dll build\quest\MyModQuest.dll
.\deploy.ps1 -PullLog
```

It stops the game, checks the `Mods` folder exists, pushes the DLL, makes it readable to the game and lists it. `-StockLoader` uses stock [LemonLoader](https://github.com/LemonLoader/MelonLoader)'s folder under `/sdcard/MelonLoader`, which the community build never reads; a stock [LemonLoader](https://github.com/LemonLoader/MelonLoader) install of this game does not get through boot, so leave the switch off. `-PullLog` saves the loader's `Latest.log`, which can hold account tokens: search it, never share it whole. The commands are the ones on Headset operations with adb (see `quest/headset-operations.md`).

> **Note: Built, not run**
>
> `deploy.ps1` is the one script in the kit that is built, not run. Read it before you use it. The kit's tests run `new_port.py`, `publish.py`, `quest_lint.py`, `membercheck` and `dumpcheck`. They only build `questbundle`, and they run `port_check.py` and `apidiff` only on cases you add to the config.

## How the kit was tested

`py -3 tests\run_tests.py` runs the tests that need no game files. With `--config` and your own paths it also builds a fresh scaffold for Quest and as a PC twin, proves the public copy builds to the same bytes as the work folder, then compiles a deliberately wrong mod and requires every checker to catch it. The compiler accepts that mod without a warning.

Against our own finished ports the kit reproduces the results we already had: 73 of 73 public members for the recipe library port and green member checks on the other finished ports we tried it on. It also found something new on its first run: `dumpcheck` reported that the repair shop port references `UnityEngine.AI.NavMeshAgent`, a type the Quest dump does not contain (`523 members found, 1 missing`), although that DLL had compiled cleanly and passed its member check. That is the kind of miss a clean compile hides. The port's next version took the reference out of the Quest build.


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

