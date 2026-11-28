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

This file is volume 6 of 13: Quest mods. Links written as (see `path`) name a handbook page. A page that is not in this file is in one of the other volumes:

- `ATT-MODDING-VOL-01-start-setup.md`: Getting started and setting up
- `ATT-MODDING-VOL-02-server.md`: Server mods
- `ATT-MODDING-VOL-03-client.md`: PC client mods
- `ATT-MODDING-VOL-04-systems-1.md`: Game systems and content, part 1 of 2
- `ATT-MODDING-VOL-05-systems-2.md`: Game systems and content, part 2 of 2
- `ATT-MODDING-VOL-07-porting.md`: Porting PC mods to Quest
- `ATT-MODDING-VOL-08-launcher-integration.md`: Launcher addons, bots and outside programs
- `ATT-MODDING-VOL-09-hosting-testing.md`: Hosting and testing
- `ATT-MODDING-VOL-10-traps-1.md`: Traps and dead ends, part 1 of 2
- `ATT-MODDING-VOL-11-traps-2.md`: Traps and dead ends, part 2 of 2
- `ATT-MODDING-VOL-12-history-reference.md`: History, studies and reference tables
- `ATT-MODDING-VOL-13-mods.md`: Mod catalog, one entry per mod

---

# Quest mods

File: `quest/index.md`

Modding the Meta Quest build: IL2CPP, setup, rules, assets, delivery and testing.

The Quest build is the same game compiled a different way. There is no managed game code on the headset: mods are .NET 8 libraries that reach the game through generated wrapper assemblies, loaded by [LemonLoader](https://github.com/LemonLoader/MelonLoader). Code that is correct on PC can exit the game on Quest without a word in the log.

Read The Quest build (see `quest/the-quest-build.md`), Setting up for Quest modding (see `quest/setup.md`) and Your first Quest mod (see `quest/first-quest-mod.md`) in order. Then read IL2CPP rules for this game (see `quest/il2cpp-rules.md`) before writing anything real: each rule there exists because breaking it cost a headset run.

The pages on Harmony (see `quest/harmony-on-quest.md`) and assets (see `quest/assets-on-quest.md`) cover the two areas where PC habits fail most. The pages on joining (see `quest/joining-community-servers.md`) and delivery (see `quest/mods-board.md`) cover how a player joins a community server from a headset, what a host does for headsets, and how players get mods without a PC. The last pages are about content the Quest build lacks, performance on a headset, and testing (see `quest/testing-quest-mods.md`): what can be proven before a headset run and what only a headset can show. Headset operations with adb (see `quest/headset-operations.md`) and the Quest trap list (see `quest/quest-traps.md`) are the pages to keep open while you work.

If you are bringing an existing PC mod over, go to Porting PC mods to Quest (see `porting/index.md`).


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

# Setting up for Quest modding

File: `quest/setup.md`

The loader, the interop assemblies, adb and the folders on the headset.

This page gets a PC and a headset ready to build, push and debug Quest mods for A Township Tale. At the end you have the community Quest build running with its loader, the reference assemblies a mod compiles against, the .NET SDK, a working adb connection, and you know which folders on the headset matter and how to read the log. Writing the mod itself is Your first Quest mod (see `quest/first-quest-mod.md`). If you have not read The Quest build (see `quest/the-quest-build.md`), do that first: it explains why each piece below exists.

## What you need

- A Meta Quest 3 or 3S. Other models are untested.
- The community Quest build of the game installed (below). It carries the loader.
- A PC with the .NET 8 SDK.
- Android platform tools (`adb`) and a USB cable that carries data.
- Developer mode on the headset, for adb. Players do not need it; you do.
- Python 3.9 or newer, for the checks in the porting toolkit (see `porting/toolkit.md`).
- Optional but strongly advised: the PC game, for its `A Township Tale_Data\Managed` folder, and a dump of the Quest build (below).

## The loader for Android

The loader is [LemonLoader](https://github.com/LemonLoader/MelonLoader), [MelonLoader](https://github.com/LavaGang/MelonLoader) for Android IL2CPP games, version 0.6.5.1. On this game it does not work as its own installer sets it up. The community Quest build carries a loader that does, together with wrapper assemblies that match that exact build. So the setup step for the loader is: install the community build, start it once, and check the log.

Installing the build itself is not covered here. Two things to know around it:

- An uninstall of the game wipes its data on the headset: names, friends and mods. Back up first (Headset operations with adb (see `quest/headset-operations.md`)), and update the community build over itself, never through an uninstall.
- After every install the headset asks whether to open an app from an unknown source. Until someone confirms in the headset, nothing starts. Find the game in the Library under the **Unknown Sources** filter.

The first start takes longer while the loader copies its files into place. Log in at Registration, answer No to the tutorial, and you reach the main menu. Then read the log as described below: it must say the wrappers needed no generation and how many mods loaded.

> **Dead end: Stock LemonLoader on this game**
>
> The store copy of the game patched with [LemonLoader](https://github.com/LemonLoader/MelonLoader)'s own installer does not get through boot. Use the community build.

## The interop assemblies

A Quest mod compiles against two folders. Neither is the game's own code.

| Folder | What it holds | Where it comes from |
|---|---|---|
| `net8` | The loader's managed side: `MelonLoader.dll`, `0Harmony.dll`, `Il2CppInterop.Runtime.dll`, `Il2CppInterop.Common.dll`, and the rest of the loader's runtime | `MelonLoader/net8/` on the headset |
| `Il2CppAssemblies` | The wrapper ("proxy") assemblies [Il2CppInterop](https://github.com/BepInEx/Il2CppInterop) generated from the game's metadata: about 180 files and 164 MB, the game's assemblies and the Unity modules together | `MelonLoader/Il2CppAssemblies/` on the headset |

The simplest correct source for both is the headset itself, after the game has started once: the wrappers there were made for the exact `libil2cpp.so` you are running. Pull both folders to your PC (commands below) and keep them in a folder outside your project, for example `<WORKSPACE>\lemon\net8` and `<WORKSPACE>\lemon\Il2CppAssemblies`. The interop layer in that `net8` folder is [Il2CppInterop](https://github.com/BepInEx/Il2CppInterop) 1.4.6.

How the wrappers are made, so the failure modes make sense: the loader's generator runs [Cpp2IL](https://github.com/SamboyCoding/Cpp2IL) over `libil2cpp.so` and `global-metadata.dat`, then [Il2CppInterop](https://github.com/BepInEx/Il2CppInterop) with Unity 2020.3.23's runtime libraries. The output carries a `Config.cfg` with `GameAssemblyHash`, the SHA-512 of `libil2cpp.so` in upper-case hex, and `UnityVersion = "2020.3.23"`. When that hash matches the running library the loader logs "No Generation Needed" and skips generation. On the community build the hash matches from the first start.

> **Trap: A newer build of the game makes your wrappers stale**
>
> **Cause.** The wrappers are keyed to one `libil2cpp.so`. A new community build can carry a different native library. Its wrappers then replace the ones on the headset, and the copy on your PC no longer describes the game.
>
> **Rule.** After installing a new community build, pull `Il2CppAssemblies` again before building.
>
> **Check.** Compare the `GameAssemblyHash` line in `Config.cfg` on the headset and in your PC copy.

> **Note: Name mapping in the wrappers**
>
> Global-namespace game types are in namespace `Il2Cpp` (`Il2Cpp.UserGreeter`). Namespaced ones gain an `Il2Cpp` prefix (`Il2CppAlta.Inventory.Item`, `Il2CppRoot.Township`). The game's own copy of `System` types is `Il2CppSystem.*`. Unity assemblies keep their names (`UnityEngine.CoreModule`). Assembly files are `Il2Cpp<Name>.dll` except the Unity ones.

### A dump of the Quest build

The wrappers are not the ground truth. [Il2CppInterop](https://github.com/BepInEx/Il2CppInterop) puts back Unity methods the Quest build stripped, so a mod can compile against a member that has no code on the headset. The ground truth is a dump of the real metadata, made with [Il2CppDumper](https://github.com/Perfare/Il2CppDumper) (v6.7.46, the net6 build) from `lib/arm64-v8a/libil2cpp.so` and `global-metadata.dat`. Pull your installed APK with adb (`adb shell pm path com.Alta.ATownshipTale` gives its path), and read both files out of it; Unity's unpacked metadata copy in `files/il2cpp/Metadata/` is the same file. [Il2CppDumper](https://github.com/Perfare/Il2CppDumper) writes:

- `dump.cs`: every type and member. A method with native code sits under a `// RVA: 0x...` line. `// RVA: -1`, or no entry at all, means the Quest build has no code for it.
- `DummyDll/`: about 150 metadata-only assemblies.
- `script.json` and `stringliteral.json`: method addresses and string literals. The addresses give a method's native size, which matters before a hook.

These files matter before a Harmony patch. A method shorter than the hook breaks its neighbour, so look up the target's native size first. IL2CPP also inlines short methods into their callers, so a patch on one can miss most of its calls, and only a log line from inside the patch on a headset settles that. Both cases are on Harmony on Quest (see `quest/harmony-on-quest.md`).

`dumpcheck` and `membercheck` in the porting toolkit (see `porting/toolkit.md`) need `DummyDll` and `dump.cs`. Reading the dump is reading, not modifying: you never write anything back.

## The SDK and the target framework

Install the .NET 8 SDK. A Quest mod is an SDK-style project with `<TargetFramework>net8.0</TargetFramework>`, referencing the four loader DLLs and every wrapper with `Private="false"` so none is copied to your output. The loader already has them; a second copy in `Mods/` is wrong. The project file is on Your first Quest mod (see `quest/first-quest-mod.md`).

If you also build a PC version from the same source, that half stays on `net472` against the PC game's `Managed\` folder. Project layout (see `setup/project-layout.md`) covers a mod with a server half, a PC client half and a Quest build.

## adb basics

Turn on developer mode for the headset, plug it in, accept the USB debugging prompt inside the headset, then:

```powershell
adb devices
adb shell am force-stop com.Alta.ATownshipTale
adb logcat -d -s MelonLoader:* libc:F
```

`adb devices` must list the headset as `device`, not `unauthorized`. Stop the game before you push or pull anything the game uses. The logcat line dumps the loader's lines and fatal native errors; a full logcat contains the Oculus user token, so filter it, never paste it whole.

Windows host habits that save time:

- Git Bash rewrites arguments that start with `/sdcard/`. Prefix the command with `MSYS_NO_PATHCONV=1`, or use PowerShell.
- A 32-bit `cmd` running `adb pull` into `System32` writes to `SysWOW64` instead.
- `bash` typed in `cmd` is WSL, not Git Bash.
- The Microsoft Store `py` launcher cannot see `%LOCALAPPDATA%\Android`. Use an installed Python.

More recipes, including backups and crash reading, are on Headset operations with adb (see `quest/headset-operations.md`).

## Folders on the headset

On the community build the loader's folder lives inside the game's own app storage. Its base is:

```
/sdcard/Android/data/com.Alta.ATownshipTale/files/MelonLoader/com.Alta.ATownshipTale/
```

| Path under the base | What |
|---|---|
| `Mods/` | Your mods. Top-level `*.dll` only |
| `Mods/disabled/` | A parked mod. The loader ignores subfolders |
| `Plugins/` | Loader plugins that came with the build. Leave alone |
| `UserData/` | Mod settings and data files |
| `MelonLoader/Latest.log` | The managed loader log for the last start |
| `MelonLoader/Logs/` | Older logs |
| `MelonLoader/Latest-Bootstrap.log` | The native bootstrap's log |
| `MelonLoader/Il2CppAssemblies/` | The wrappers and `Config.cfg` |
| `MelonLoader/net8/` | The loader's managed DLLs |

The game's own logs are in `/sdcard/Android/data/com.Alta.ATownshipTale/files/Logs/`.

Because the folder is inside the game's own app storage, the game needs no all-files access grant and no storage permission to use it, and an uninstall removes the mods with the game.

> **Trap: Nothing loads from /sdcard/MelonLoader**
>
> **Cause.** Stock [LemonLoader](https://github.com/LemonLoader/MelonLoader) uses `/sdcard/MelonLoader/com.Alta.ATownshipTale/`. The community build never reads that folder. A DLL pushed there is silently ignored.
>
> **Rule.** Push to `.../files/MelonLoader/com.Alta.ATownshipTale/Mods/`.
>
> **Check.** The `N Mods loaded.` count in `Latest.log` goes up by one.

### Files you push must be readable by the game

`adb` creates files in `Android/data` as owner `shell`, group `ext_data_rw`, mode `0660` (folders `2770`), which the game cannot read. `adb push` also cannot create a folder there that does not exist yet (`secure_mkdirs ... Operation not permitted`), so make folders with `adb shell mkdir -p` first. The recipe that works:

```powershell
adb shell am force-stop com.Alta.ATownshipTale
adb shell mkdir -p /sdcard/Android/data/com.Alta.ATownshipTale/files/MelonLoader/com.Alta.ATownshipTale/Mods
adb push MyMod.dll /sdcard/Android/data/com.Alta.ATownshipTale/files/MelonLoader/com.Alta.ATownshipTale/Mods/
adb shell chmod 0666 /sdcard/Android/data/com.Alta.ATownshipTale/files/MelonLoader/com.Alta.ATownshipTale/Mods/MyMod.dll
adb shell ls -la /sdcard/Android/data/com.Alta.ATownshipTale/files/MelonLoader/com.Alta.ATownshipTale/Mods
```

Push files onto folders that already exist, never a whole folder. The listing must show `-rw-rw-rw-` for your file. For a folder of pushed files, `find . -user shell -type d -exec chmod 2777 {} +` and `find . -user shell -type f -exec chmod 0666 {} +` from inside it fix them all. The toolkit's `deploy.ps1` does these steps for one DLL.

### Pulling the reference folders

```powershell
$base = "/sdcard/Android/data/com.Alta.ATownshipTale/files/MelonLoader/com.Alta.ATownshipTale/MelonLoader"
adb pull "$base/net8" lemon\
adb pull "$base/Il2CppAssemblies" lemon\
```

`adb pull` of a folder stops at the first file it cannot read. If a pull ends early, list the folder with `adb shell ls` and pull the remaining files one by one. Single files from this folder pull routinely (the log below is one). The two whole-folder pulls above are not verified as written, so count the files afterwards: about 180 in `Il2CppAssemblies`.

> **Trap: A hand-pushed mod is yours, not the board's**
>
> **Cause.** The in-game Download board records the exact bytes of every mod it installs. A file whose bytes differ from its record counts as the player's own and is never touched again, so if you overwrite a board-installed mod with your build, the board stops updating it and still reports "Up to date".
>
> **Rule.** When you are done testing, put back the bytes the board installed or delete your file, and let the board reinstall.
>
> **Check.** An update takes two starts. After them, `adb shell ls -la` on `Mods/` shows a file that is no longer your build's size and date.

## Reading the log

Start the game in the headset, wait for the main menu, then pull the log:

```powershell
adb pull /sdcard/Android/data/com.Alta.ATownshipTale/files/MelonLoader/com.Alta.ATownshipTale/MelonLoader/Latest.log
```

A healthy start shows, in order: `Assembly is up to date. No Generation Needed.` (or `Assembly Generation Successful!` if it had to generate), then `N Mods loaded.`, then each mod's own lines.

These lines appear on every healthy start and mean nothing:

- `DotnetAssemblyLoadContextFix` failing with `Null method for MelonLoader`.
- `Il2CppInteropFixes` failing with `MissingMethodException: RegisterTypeOptions.set_LogSuccess` (the loader's DLL was built against a newer [Il2CppInterop](https://github.com/BepInEx/Il2CppInterop) than it ships).
- An `IL Compile Error` line.

What the bad cases look like:

| You see | Meaning |
|---|---|
| Stuck on the loading screen, log mentions generation | The wrappers do not match `libil2cpp.so`, so the headset is trying to generate them and will run out of memory. Install the current community build |
| Your mod missing from the loaded list | Wrong folder, unreadable file, or the wrong `MelonGame` name |
| Game closes, `Latest.log` ends in the middle | A native exit. Read logcat and the game's own logs |
| No new `Latest.log` for a start | The game relaunched after quitting (below) |

Rules for logs on the headset:

- **Pull `Latest.log` after every start.** The loader's `Logs/` folder rotates by file name, and names sort wrongly (`26-10-1_` before `26-9-30_`), so older starts get dropped.
- **Read the game's own logs too.** `files/Logs/ErrorLogFile.csv` and `Logs/Archives/LogFile.N.csv` show failures the loader log does not, for example an exception thrown inside a game method your injected class was meant to replace.
- **"Save and close" relaunches.** The loader throws while unpatching itself on quit, Android kills the game after 10 seconds and starts it again, and that copy writes no loader log. Use the game's `LogFile.N.csv` for it.
- **Logs carry credentials.** `LogFile.csv` holds the Oculus user token and a login `password_hash`; a full logcat holds the token too. Search them, scrub before sharing, never paste one whole.

When all of this works, go on to Your first Quest mod (see `quest/first-quest-mod.md`).


---

# Your first Quest mod

File: `quest/first-quest-mod.md`

A minimal mod that loads on the headset and proves it.

This page builds the smallest Quest mod that proves the whole chain: it compiles against the wrappers, loads on the headset, writes to the loader log, patches a game method with [HarmonyX](https://github.com/BepInEx/HarmonyX) through [Il2CppInterop](https://github.com/BepInEx/Il2CppInterop), and changes something you can see in the headset. A mod of this shape is verified live on a headset: it loaded, its patch applied and the menu greeting showed the extra line. The listing below has not been built in exactly this form, so if it does not compile against your wrappers the fault is in the listing. You need everything from Setting up for Quest modding (see `quest/setup.md`): the community build running, the `net8` and `Il2CppAssemblies` folders on your PC, the .NET 8 SDK and adb.

## The project file

Create a folder `HelloHeadset` with this `HelloHeadset.csproj`:

```xml
<Project Sdk="Microsoft.NET.Sdk">
  <PropertyGroup>
    <TargetFramework>net8.0</TargetFramework>
    <Nullable>disable</Nullable>
    <AssemblyName>HelloHeadset</AssemblyName>
    <IncludeSourceRevisionInInformationalVersion>false</IncludeSourceRevisionInInformationalVersion>
    <LemonNet8 Condition="'$(LemonNet8)' == ''">..\lemon\net8</LemonNet8>
    <LemonProxies Condition="'$(LemonProxies)' == ''">..\lemon\Il2CppAssemblies</LemonProxies>
  </PropertyGroup>
  <ItemGroup>
    <Reference Include="$(LemonNet8)\MelonLoader.dll;$(LemonNet8)\0Harmony.dll;$(LemonNet8)\Il2CppInterop.Runtime.dll;$(LemonNet8)\Il2CppInterop.Common.dll" Private="false" />
    <Reference Include="$(LemonProxies)\*.dll" Private="false" />
  </ItemGroup>
</Project>
```

What each part is for:

- `net8.0`: the loader's managed side targets .NET 8. Its runtime on the headset is Mono, but you build against .NET 8 reference assemblies like any SDK project.
- `LemonNet8` and `LemonProxies`: two overridable properties, so the same project builds on any machine with `-p:LemonNet8=...`. Every Quest port we publish uses this shape.
- `$(LemonProxies)\*.dll`: reference every wrapper. You will only use a few, but the wrappers reference each other.
- `Private="false"`: nothing is copied to the output. The loader already has these files, and copies of them must never end up in `Mods/`.
- `IncludeSourceRevisionInInformationalVersion` false: without it the SDK stamps the git commit into the DLL when you build inside a repository, so a build from your public source never matches the DLL you tested byte for byte.

## The mod class

`Mod.cs`:

```csharp
using System;
using HarmonyLib;
using Il2Cpp;
using MelonLoader;

[assembly: MelonInfo(typeof(HelloHeadset.Mod), "HelloHeadset", "0.1.0", "YourName")]
[assembly: MelonGame("Alta", "Att_Quest")]
[assembly: HarmonyDontPatchAll]

namespace HelloHeadset;

public class Mod : MelonMod
{
    static MelonLogger.Instance log;

    public override void OnInitializeMelon()
    {
        log = LoggerInstance;
        log.Msg("hello from the Quest");
        var target = AccessTools.Method(typeof(UserGreeter), nameof(UserGreeter.LoggedIn));
        try
        {
            HarmonyInstance.Patch(target, postfix: new HarmonyMethod(typeof(Mod), nameof(GreeterPostfix)));
            log.Msg("patched UserGreeter.LoggedIn");
        }
        catch (Exception e)
        {
            log.Error($"patching UserGreeter.LoggedIn failed: {e}");
        }
    }

    public override void OnSceneWasLoaded(int buildIndex, string sceneName) => log.Msg($"scene loaded: {buildIndex} {sceneName}");

    static void GreeterPostfix(UserGreeter __instance)
    {
        var text = __instance.textRenderer;
        if ((object)text == null) return;
        log.Msg($"UserGreeter.LoggedIn ran: \"{text.Text}\"");
        text.Text += "\n(LemonLoader)";
    }
}
```

The parts that differ from a PC mod:

- **`MelonGame("Alta", "Att_Quest")`.** The Quest game's product name is `Att_Quest`. With the PC name the loader skips the mod as made for another game.
- **`using Il2Cpp;`.** `UserGreeter` is in the global namespace in the game, so its wrapper is `Il2Cpp.UserGreeter`. A namespaced type gains the prefix on its namespace instead: the menu's `GameServerInfo` is in `Il2CppAlta.Api.DataTransferModels.Models.Responses`.
- **`HarmonyDontPatchAll` and a manual patch.** The loader would otherwise scan your assembly for `[HarmonyPatch]` classes and patch them all in one pass. An exception from one target stops such a pass, so the classes after it are never patched. That is how a patch-all call behaves; it has not happened to us on this game, because every port of ours patches by hand. Patching by hand with `AccessTools` and a try/catch per target keeps each failure separate and logged. [HarmonyX](https://github.com/BepInEx/HarmonyX) patches on Quest run through [Il2CppInterop](https://github.com/BepInEx/Il2CppInterop)'s native detours.
- **`(object)text == null`.** Wrappers are managed objects, and Unity's overloaded `==` applies to them. Casting to `object` asks the question you mean: "do I have a reference". To ask whether two wrappers are the same game object, compare their `.Pointer`, never `ReferenceEquals`: you get a new wrapper on every call.
- **Fields are properties.** `textRenderer` is a field in the game and a property on the wrapper. Your code reads the same, but reflection that looks for a field by name finds nothing.

`UserGreeter.LoggedIn` runs once the login completes and fills the greeting on the main menu, so the postfix changes text you can see on the menu board.

## Build

```powershell
dotnet build -c Release -p:LemonNet8=<WORKSPACE>\lemon\net8 -p:LemonProxies=<WORKSPACE>\lemon\Il2CppAssemblies
```

The DLL is `bin\Release\net8.0\HelloHeadset.dll`. It should be a few kilobytes; if the output folder also holds `MelonLoader.dll` or wrapper DLLs, a reference is missing `Private="false"`.

A clean compile does not mean the mod works on the headset: the wrappers contain members the Quest build stripped. Before you push, run the checks from the porting toolkit (see `porting/toolkit.md`):

```powershell
py -3 quest_lint.py bin\Release\net8.0\HelloHeadset.dll
dotnet run --project tools\dumpcheck -c Release -- bin\Release\net8.0\HelloHeadset.dll <DummyDll> <WORKSPACE>\lemon\Il2CppAssemblies
dotnet run --project tools\membercheck -c Release -- bin\Release\net8.0\HelloHeadset.dll <WORKSPACE>\lemon\Il2CppAssemblies <WORKSPACE>\lemon\net8 <dump.cs>
```

`quest_lint.py` catches the wrong game name, constructed game types and the black `Standard` shader. `dumpcheck` must report `0 missing`; `membercheck` must print `ALL GREEN`, which means it found native code for every member you call and no constructed game type. The `dumpcheck` and `membercheck` inputs come from a dump of the Quest build, described on the setup page.

## Push

```powershell
$mods = "/sdcard/Android/data/com.Alta.ATownshipTale/files/MelonLoader/com.Alta.ATownshipTale/Mods"
adb shell am force-stop com.Alta.ATownshipTale
adb push bin\Release\net8.0\HelloHeadset.dll "$mods/"
adb shell chmod 0666 "$mods/HelloHeadset.dll"
adb shell ls -la "$mods"
```

The game must be closed while you push. The `chmod` is not optional: adb creates the file as `0660` owned by `shell`, and the game cannot read it. The listing must show `-rw-rw-rw-` on `HelloHeadset.dll`. The toolkit's `deploy.ps1 -Dll bin\Release\net8.0\HelloHeadset.dll` does the same steps.

## Run and read the log

Start the game in the headset (Library, filter **Unknown Sources**). Wait for the main menu: the greeting board should show a new last line, `(LemonLoader)`. Then pull the log:

```powershell
adb pull /sdcard/Android/data/com.Alta.ATownshipTale/files/MelonLoader/com.Alta.ATownshipTale/MelonLoader/Latest.log
```

Search it for your mod's lines (each is tagged with the mod name):

```
Assembly is up to date. No Generation Needed.
N Mods loaded.
hello from the Quest
patched UserGreeter.LoggedIn
scene loaded: ...
UserGreeter.LoggedIn ran: "..."
```

`N` is one more than before you pushed. The `scene loaded` lines show each scene the game opens on the way to the menu.

> **Check: Proof the mod works**
>
> 1. `Latest.log` lists `HelloHeadset` among the loaded mods and shows `hello from the Quest`. The loader found and ran your DLL.
> 2. It shows `patched UserGreeter.LoggedIn`. The native method could be detoured.
> 3. It shows `UserGreeter.LoggedIn ran`, and the menu greeting has the `(LemonLoader)` line. The detour fired and your postfix changed game state.

To remove the mod, delete the file or move it into `Mods/disabled/` (the loader reads only the top level of `Mods/`).

## The three most common first failures

### The mod is not in the loaded list

**Cause.** One of three things. The `MelonGame` attribute names the PC game (`A Township Tale`), so the loader skips the mod as made for a different game. Or the DLL went to `/sdcard/MelonLoader/...`, a folder the community build never reads. Or the file is there but still `0660` owned by `shell`, so the game cannot open it.

**Rule.** `MelonGame("Alta", "Att_Quest")`; push to `.../files/MelonLoader/com.Alta.ATownshipTale/Mods/`; `chmod 0666` after every push.

**Check.** `quest_lint.py` reports `melon-game` for the first; `adb shell ls -la` on the Mods folder shows the second and third.

### The game closes during or right after loading

**Cause.** Most often the mod constructed a game type (`new` of a game class through a wrapper, or a `new Il2CppReferenceArray`), which ends in a native `exit()` on the main thread, followed by a teardown crash that looks unrelated. The other usual cause is a call to a Unity member the Quest build stripped: it compiles, because the wrappers still have it, and fails on the headset.

**Rule.** Never `new` a game type: clone or reuse objects the game made, build value arrays with `Il2CppStructArray<T>` and reference arrays with `Il2CppSystem.Array.CreateInstance`. Run `dumpcheck` and `membercheck` on every build.

**Check.** `adb logcat -d -s MelonLoader:* libc:F` shows the last lines before the exit; `membercheck` reports constructions and members with no native code. More on IL2CPP rules for this game (see `quest/il2cpp-rules.md`).

### The patch logs success but never runs

**Cause.** The target is too small or was inlined. IL2CPP inlines short methods and property accessors into their callers, so the detour sits on code nobody calls. A method under 16 bytes is worse: the inline hook spills into the next method in memory and breaks it.

**Rule.** Patch a method with real work in it, one level up from a getter. Check the method's native size in the dump's `script.json` before hooking it, and call tiny getters instead of hooking them.

**Check.** A log line inside the patch, seen on a headset. The full list of what can be patched is on Harmony on Quest (see `quest/harmony-on-quest.md`).

## Where to go next

- IL2CPP rules for this game (see `quest/il2cpp-rules.md`): what else changes when your code crosses into native code.
- Testing Quest mods (see `quest/testing-quest-mods.md`): proving a build with a PC twin before it reaches a headset.
- The porting toolkit (see `porting/toolkit.md`): `new_port.py` writes a project with a Quest build and a PC twin from one source.
- Delivering mods: the board and the catalog (see `quest/mods-board.md`): how players get your mod without a PC.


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

# Assets on Quest

File: `quest/assets-on-quest.md`

Bundles, shaders, textures and keeping them loaded.

A PC mod's art does not come across with its code. A Windows asset bundle does not load on the headset, a custom PC shader has no programs the headset can run, Unity's built-in Standard shader draws black, and everything your mod creates is freed behind its back unless you mark it. This page covers the routes we use to get meshes, textures, materials and text onto a headset, what the shader situation really is, layers and colliders, and what art costs in memory and load time. The code rules it leans on are on IL2CPP rules for this game (see `quest/il2cpp-rules.md`).

Proof levels on this page: "verified live on a headset" ran on a real Quest; "PC twin" ran as the same source built for PC on a local test server, which proves the data and the logic but not Android; "built, not run" compiles and passes the offline checks.

## Choosing a route

| The PC mod has | Route | Proof |
|---|---|---|
| Nothing the game lacks | Use or copy the game's own assets | verified live on a headset |
| A few meshes or PNG files | Embed them and build `Mesh` and `Texture2D` objects at run time | verified live on a headset (SatchelQuest) |
| A bundle with textures, materials or custom shaders, or a Unity project you cannot rebuild | Bake the art offline into your own pack, rebuild it at run time with the game's shaders | verified live on a headset ([Portal Gun Quest](https://github.com/TownshipHarbor/PortalGun), [ArmorRestored](https://github.com/Nyx12012/ArmorRestored)) |
| A bundle that holds only meshes and data objects | Mark a copy for Android with `questbundle`, load it from a file | built, not run: the loading code runs in a PC twin with the Windows original |
| A Unity project you can build | Rebuild the bundle for Android in Unity 2020.3.23f1 | the export script is written; no bundle from it has loaded on a headset |

The two bundle routes are the least proven. `AssetBundle.LoadFromFile` has code in the Quest build, but no mod of ours has loaded a bundle on a headset yet.

## Use what the game already has

The cheapest asset is one the headset already holds. Before you carry anything across, compare the PC mod's assets with the game's:

- [StingerReadded Quest](https://github.com/TownshipHarbor/StingerReadded) ships no bundle. The PC mod loads a skill asset from one, but that asset equals the game's own Power Hit (hash 51076) field for field except for its name, hash, glyphs, input structure and one damage number. The port instantiates the headset's Power Hit and edits those fields.
- [Skill Tree Pages Quest](https://github.com/TownshipHarbor/SkillTreePages) draws its stone panel with the shrine's own material, `Ruins_02_glow_m`.
- [Portal Gun Quest](https://github.com/TownshipHarbor/PortalGun) clones a game item (prefab 19180) for everything a held item needs, turns the donor's renderers off and adds its own visual.
- [Repair Shop Quest](https://github.com/TownshipHarbor/RepairShop) keeps Unity's built-in meshes as ids in its pack (10202 Cube, 10206 Cylinder, 10207 Sphere, 10208 Capsule, 10209 Plane, 10210 Quad) and takes each mesh from a primitive on the headset.

```csharp
GameObject g = GameObject.CreatePrimitive(type);
m = Plat.Get<MeshFilter>(g).sharedMesh;
Object.Destroy(g);
```

Four things differ in the Quest data and bite when you reuse it:

- **Names.** A child called `Orb windows` on PC is `Orb android` on Quest. Look in the Quest data before `transform.Find`.
- **Platform parts.** The game bakes platform content at build time, and only for scenes: the other platform's object group is switched off and the level of detail range trimmed. A piece you instantiate at run time is unbaked, so the headset draws the Windows and Android meshes together. [QuestForest](https://github.com/Nyx12012/QuestForest) runs the game's own bake over every piece it spawns. See Case study: the forest and the overworld on Quest (see `quest/forest-and-overworld.md`).
- **Impostors.** All 36 impostor textures on Quest are 4 by 4 placeholders, because baked Quest content never draws that level of detail. Turn off renderers whose shader name starts with `AmplifyFeatAlta/Octahedron Impostor`.
- **Static batching.** The main menu's wall boards are merged into combined scene meshes at build time, so an instantiated copy of a board frame draws nothing. Copy objects that are not batched: the popup boards, dialogue boxes and pulleys. Unlike the three above, this was seen on the PC menu (in a PC twin of the Quest menu); that the Quest menu scene batches the same objects is assumed, not checked on a headset.
  The frames that are not batched include `genericShort_board` and `titleBoard_01`. For a list of rows like the friends or members list, the game's own pieces are `RopePoweredElementBoard`, which moves every row each frame and switches off the ones outside `minimumEnabledTime` to `maximumEnabledTime`, and `RopeUIList`, which wraps it (research only, read from the type's members: a serialized `board` field and list overrides). A rope list can call `RopePoweredElementBoard.AddElement` directly and skip `RopeUIList`, which is untested under IL2CPP. Copy the game's `Invite Friend Board`, add a second `genericShort_board` frame, and set `minimumEnabledTime` to 0.3 on the copy so the row turning round the bottom of the rope stays hidden. This layout is built, not run on a headset.

## Loading a bundle on the headset

`AssetBundle.LoadFromStream` and `LoadFromMemory` have no code in the Quest build. `LoadFromFile` and `LoadAsset(string, Type)` do. So an embedded bundle goes to a file first:

```csharp
internal static AssetBundle LoadBundle()
{
    byte[] data = Embedded();
    string dir = Path.Combine(MelonEnvironment.UserDataDirectory, "MetalHandleMoulds");
    Directory.CreateDirectory(dir);
    string file = Path.Combine(dir, "metalhandlemoulds-" + Fnv(data) + ".bundle");
    if (!Same(file, data))
    {
        string tmp = file + ".tmp";
        File.WriteAllBytes(tmp, data);
        if (File.Exists(file)) File.Delete(file);
        File.Move(tmp, file);
    }
    AssetBundle bundle = AssetBundle.LoadFromFile(file);
    if (bundle == null) throw new InvalidOperationException("Unity refused the bundle " + file);
    return bundle;
}
```

```csharp
UnityEngine.Object o = bundle.LoadAsset(name, Il2CppType.Of<MouldDefinition>());
MouldDefinition d = o == null ? null : o.TryCast<MouldDefinition>();
d.hideFlags |= HideFlags.DontUnloadUnusedAsset;
```

The details that matter:

- Name the file after a digest of its bytes, write to `.tmp` and move, rewrite only when the bytes differ, and delete older copies. A crash mid write then never leaves a half bundle under the real name.
- Give the embedded resource an explicit `LogicalName` in the project file so its name is what the code asks for.
- A bundle carries a target platform. 19 is StandaloneWindows64, 13 is Android. Unity refuses a bundle built for the wrong one, and the bundle must come from Unity 2020.3.23f1, the game's version. [SyncLib Quest](https://github.com/TownshipHarbor/SyncLib) reads the platform before loading and warns when it is not 13.
- A script object in the bundle binds only when its class is in the game. `MouldDefinition` from `Root.Township.dll` exists on Quest with the same fields, so those objects load. A script class the mod author wrote does not exist in an IL2CPP game, and its objects load as missing scripts.

That last point is how [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) content is built: authors put marker components from a Workshop assembly on their prefabs. On the headset those components are missing scripts, so [SyncLib Quest](https://github.com/TownshipHarbor/SyncLib) reads their serialized settings straight from the bundle's type trees with [AssetsTools.NET](https://github.com/nesrak1/AssetsTools.NET) and matches each one to the live prefab by its child index path. It carries that library as an embedded resource, resolved through `AppDomain.AssemblyResolve`. A mod built on it loads bundles only through the library's own `NetworkPrefabRegistry.GetGameObjectFromAssetBundle` and `LoadAssetBundle`, so the settings are read with the prefab.

Measured in a PC twin: bundle load 2 ms, each `LoadAsset` under 1 ms.

## Marking a bundle for Android without Unity

Only some object classes are built per platform: textures, shaders, materials, audio and streamed data. A bundle that holds nothing but the bundle table, script data objects, script references and meshes is the same bytes on every platform apart from one field. `questbundle` changes that field on a copy and proves nothing else moved:

```powershell
dotnet run --project tools\questbundle -c Release -p:AssetsTools=<AssetsTools.NET.dll> -- <pc bundle> <android bundle>
dotnet run --project tools\questbundle -c Release -p:AssetsTools=<AssetsTools.NET.dll> -- --embedded <mod.dll> <resource name> <bundle>
```

It sets the target platform from 19 to 13, repacks with LZ4, reloads both bundles and compares every object's bytes and every type tree. It refuses, and names the object, unless every file is an assets file, the platform is 19, the Unity version is 2020.3.23f1, type trees are on, there are no external references, the only classes are `AssetBundle`, `MonoBehaviour`, `MonoScript` and `Mesh`, and no mesh is streamed, compressed or unreadable. The second form checks that a DLL embeds exactly that bundle. Setup is on the porting toolkit (see `porting/toolkit.md`).

The bundle in [MetalHandleMoulds](https://github.com/CG-Nik/MetalHandleMoulds) passed: 16 objects (7 `MouldDefinition`, 7 meshes, one `MonoScript`, the bundle table), 209,488 bytes compared equal. Be clear about what that proves. The Quest build of [MetalHandleMoulds Quest](https://github.com/TownshipHarbor/MetalHandleMoulds) embeds the marked copy, and its PC twin embeds the Windows original, so Unity has not yet loaded the marked copy anywhere. The byte compare is the argument that it will behave like the original, whose moulds draw in the twin with the right meshes at the right transform.

The copy of the tool inside [SyncLib Quest](https://github.com/TownshipHarbor/SyncLib) goes a step further and rewrites DXT textures as RGBA32 while it marks the bundle. That path has not had a bundle loaded on a headset either.

> **Trap: Two bundles compare equal when they are not**
>
> **Cause.** An `AssetsManager` from [AssetsTools.NET](https://github.com/nesrak1/AssetsTools.NET) caches files by their internal name, and a bundle and its marked copy share that name. Loaded through one manager, the second load hands back the first file.
>
> **Rule.** Compare two bundles with two managers.
>
> **Check.** Change one byte of an object in the copy and confirm the compare fails.

For a bundle with textures or shaders, and a Unity project to build it from, rebuild for Android: `BuildPipeline.BuildAssetBundles` with `BuildTarget.Android` in Unity 2020.3.23f1. [SyncLib Quest](https://github.com/TownshipHarbor/SyncLib) ships an editor script for it. Custom shaders in such a bundle still have to survive the shader limits below. No bundle built this way has been loaded on a headset.

## Baking art into a pack

When the art has textures, materials or custom shaders and no project you can rebuild, bake it: a tool on your PC reads the author's art and writes one binary file, the build embeds that file in the DLL, and the mod rebuilds meshes, textures and materials from it at run time using shaders the headset has. No Unity editor is involved.

| Port | Reads | Tool | Pack |
|---|---|---|---|
| [Portal Gun Quest](https://github.com/TownshipHarbor/PortalGun) | the Unity project's YAML prefabs, `.meta` GUIDs, OBJ meshes and PNG textures | Python with PyYAML and Pillow | `PGQ1`: textures, materials (colour, texture, gloss, metallic), meshes with submeshes, part trees with box colliders. Deflate with a 4 byte length head. Gun texture 1024, atlas at most 512 |
| [Repair Shop Quest](https://github.com/TownshipHarbor/RepairShop) | three bundles embedded in the release client DLL (the map alone is 9.5 MB) | a .NET 8 console program on [AssetsTools.NET](https://github.com/nesrak1/AssetsTools.NET) | `RSQ1`, plus a text description and data blobs. DXT1 and DXT5 decoded, textures capped at 1024 with mips, built-in meshes kept as ids |
| [Skill Tree Pages Quest](https://github.com/TownshipHarbor/SkillTreePages) | the PC bundle | Python with UnityPy | `STP1`: meshes and nodes, deflated, behind a 4 byte size |
| [StingerReadded Quest](https://github.com/TownshipHarbor/StingerReadded) | two DXT5 icons in the PC bundle | Python with UnityPy and texture2ddecoder | `SRQ1`: a count, then per icon its name, size, mip count, filter, wrap and the deflated pixels. All original mips, pixel exact |
| SatchelQuest | meshes and one PNG | none: embedded as they are | the build checks they are byte equal to the copies inside the original DLL |

What the bakes have in common:

- **Decode textures on the PC.** PC textures are DXT1 or DXT5. Every port writes RGBA32. Decoding on the headset instead is main thread work at the first sight of each material: 95 to 110 ms each in a Debug build and 36 to 43 ms in Release, measured on PC under .NET 8. A port that moves its decode to build time can prove the result: one port compared every baked texture with the headset code's own decode and found them equal, byte for byte.
- **Cap texture size.** [Portal Gun Quest](https://github.com/TownshipHarbor/PortalGun) bakes its gun texture at 1024 and its atlases at 512 at most, [Repair Shop Quest](https://github.com/TownshipHarbor/RepairShop) caps at 1024 with mips, and the armour textures in [ArmorRestored](https://github.com/Nyx12012/ArmorRestored) are halved to 512.
- **Bake shader tricks into the mesh.** The shaders of [ATT Repair Shop Standalone](https://github.com/calebv2/ATT-Repair-Shop-Standalone) read a per mesh atlas rectangle from a third UV channel and wrap UVs with `frac`. The bake clips triangles at UV tile edges and writes final atlas UVs, and folds each material's texture scale and offset into the UVs too, so a plain shader draws the result.
- **Check the pack in the build.** The member check of each port also asserts the embedded resource is there and starts with its magic.
- **Do not publish someone else's art in your source.** The public copy of [Repair Shop Quest](https://github.com/TownshipHarbor/RepairShop) ignores its `res` folder: whoever builds it bakes the art from the original author's release. See Publishing a port (see `porting/publishing-a-port.md`).

## Building meshes and textures at run time

`new Mesh()`, `new Texture2D(...)` and `new Material(shader)` are Unity engine objects, not game types, so constructing them is safe. Arrays go in as `Il2CppStructArray<T>`. Verified live on a headset.

```csharp
internal static Mesh NewMesh(string name, Vector3[] v, Vector3[] n, Vector2[] uv, List<int[]> subs)
{
    Mesh m = new Mesh();
    m.name = name;
    if (v.Length > 65000) m.indexFormat = UnityEngine.Rendering.IndexFormat.UInt32;
    m.vertices = new Il2CppStructArray<Vector3>(v);
    m.normals = new Il2CppStructArray<Vector3>(n);
    m.uv = new Il2CppStructArray<Vector2>(uv);
    m.subMeshCount = subs.Count;
    for (int i = 0; i < subs.Count; i++) m.SetTriangles(new Il2CppStructArray<int>(subs[i]), i);
    m.RecalculateBounds();
    return m;
}

internal static Texture2D NewTexture(string name, int w, int h, byte[] data)
{
    Texture2D t = new Texture2D(w, h, TextureFormat.RGBA32, true, false);
    t.name = name;
    t.LoadRawTextureData(new Il2CppStructArray<byte>(data));
    t.Apply(false, true);
    t.hideFlags = HideFlags.DontUnloadUnusedAsset;
    return t;
}
```

`Apply(false, true)` keeps the mips you supplied and releases the CPU copy. `SetPixels32` followed by `Apply` works too. The `Il2CppStructArray<byte>` constructor copies the pixels into the game's heap first. For its large pack, [ArmorRestored](https://github.com/Nyx12012/ArmorRestored) 0.5.1 uploads from pinned managed memory and falls back to the copy if that ever throws:

```csharp
GCHandle pin = GCHandle.Alloc(data, GCHandleType.Pinned);
try { texture.LoadRawTextureData(pin.AddrOfPinnedObject(), data.Length); }
finally { pin.Free(); }
```

More that works:

- **PNG.** `ImageConversion.LoadImage(tex, new Il2CppStructArray<byte>(png), false)`. Used by SatchelQuest, which passed its headset run.
- **Materials on a renderer.** `renderer.sharedMaterials` takes an `Il2CppReferenceArray<Material>` made with `Il2CppSystem.Array.CreateInstance`.
- **Skinned meshes.** `SkinnedMeshRenderer.bones` takes an `Il2CppReferenceArray<Transform>` built the same way. A player has two skeletons with the same bone names, and a search by name finds the ghost hands first: start from `PlayerCharacter.CustomizationHandler.RootBone`.
- **Create on first use.** Keep the decoded bytes in the pack entry, make the `Texture2D` the first time a material asks for it, then drop the bytes.
- **Merge static parts.** After building a large structure, merge its static renderers per material and layer into one mesh each. [Repair Shop Quest](https://github.com/TownshipHarbor/RepairShop) goes to about 20 draw calls that way. Keep docks, buttons, anchors and entity subtrees out of the merge.

What does not work: reading pixels back. The four argument `Graphics.Blit` and `RenderTexture.GetTemporary` overloads are not in the Quest build, so a port that smoothed textures through a render texture on PC uses them whole on Quest.

## Shaders

The headset cannot compile a shader at run time, and a shader built for Windows carries no programs for it. On top of that the game caps shader level of detail on Android: `Shader.globalMaximumLOD` is 250 there and unlimited on PC. A shader then runs its best subshader at or below 250, and that subshader also needs stereo (multiview) programs to draw anything in the headset.

> **Trap: Custom materials draw black, or do not draw at all**
>
> **Cause.** Unity's built-in `Standard` shader runs its LOD 150 subshader under the cap, and that subshader has no multiview programs. All of its multiview programs sit in the LOD 300 passes. That count was made for `Standard` only; [SyncLib Quest](https://github.com/TownshipHarbor/SyncLib) treats `Standard (Specular setup)` and `Legacy Shaders/*` the same way. The stock game never shows it: only 14 materials in the whole Quest build use `Standard`.
>
> **Rule.** Draw lit surfaces with the game's `Township Tale/Cheap/SimpleStandard`. Never call `Shader.Find("Standard")` in a Quest build.
>
> **Check.** `quest_lint.py` rule `standard-shader`. It matches a `Shader.Find` call given exactly the name `Standard`, so `Township Tale/Cheap/SimpleStandard` does not trip it, and the other built-in names are not caught: search your source for those yourself.

Do not raise `Shader.globalMaximumLOD` to get Standard back. It is global: every shader the game ships changes subshader, foliage starts clipping, and the headset pays for the heavier lighting. A per shader `maximumLOD` can only lower the limit.

### A lit material

Swapping a material's shader in place, keeping its colour and main texture, is what [SyncLib Quest](https://github.com/TownshipHarbor/SyncLib) does to every prefab a mod registers:

```csharp
foreach (Material m in r.sharedMaterials)
{
    if (m == null || !Broken(m.shader)) continue;
    if (_fallback == null) _fallback = Shader.Find("Township Tale/Cheap/SimpleStandard");
    if (_fallback == null) return n;
    bool hasColor = m.HasProperty("_Color");
    Color color = hasColor ? m.color : Color.white;
    Texture tex = m.HasProperty("_MainTex") ? m.mainTexture : null;
    m.shader = _fallback;
    if (hasColor && m.HasProperty("_Color")) m.color = color;
    if (tex != null && m.HasProperty("_MainTex")) m.mainTexture = tex;
    m.hideFlags = HideFlags.DontUnloadUnusedAsset;
    n++;
}
```

`Broken` is true for an unsupported shader, `Hidden/InternalErrorShader` and the built-in names above.

For materials you build yourself, start from a material the game already has. [Repair Shop Quest](https://github.com/TownshipHarbor/RepairShop) looks through the loaded materials for one on `Township Tale/Cheap/SimpleStandard` with the fewest extras (opaque, no metallic or normal map, not a font, not another mod's), copies it with `Object.Instantiate`, and switches the rest off:

- the toggles `_MetallicMap`, `_Normal`, `_ScaledNormal`, `_AlphaSmooth` and `_AlphaEmission` set to 0, and their keywords `_UseMetallicMap`, `_UseNormal`, `_UseScaledNormal`, `_UseAlphaSmooth` and `_UseAlphaEmission` disabled,
- keywords `_NORMALMAP`, `_EMISSION` and `_ALPHATEST_ON` disabled, `_EmissionColor` black, `_MainTex` cleared before its own texture goes in,
- `_Glossiness` 0.1, `_Metallic` 0, `_Cull` 0, `_ZWrite` 1, `_SrcBlend` 1, `_DstBlend` 0, render queue 2000.

If no template is found it falls back to `new Material(Shader.Find(...))`. Set properties only after `HasProperty`.

Facts about `Township Tale/Cheap/SimpleStandard`, read from its shader source and from headset runs:

- With `_UseMetallicMap` on, smoothness is `_Glossiness` times the map's alpha.
- The normal map is read as plain RGB. A PC normal map packed in the DXT5nm layout has to be rebuilt into RGB at bake time.
- Its LOD 200 subshader has no alpha test. There is no cutout with this shader on the headset.
- Do not count on `_Color` to tint it. Our ports set `_Color` when the material has the property, but a flat coloured icon drawn with this shader came out cyan on a headset and had to move to `Unlit/Color`. When the colour has to be right, put it in the texture or use an unlit shader.

### Unlit, transparent and fallbacks

`Unlit/Texture` and `Unlit/Color` are in the Quest build. `Unlit/Color` is verified live on a headset (the name icons in QuestVoice); `Unlit/Texture` heads the chain behind the portal view in [Portal Gun Quest](https://github.com/TownshipHarbor/PortalGun), which drew on a headset. Ask for shaders through a fallback chain and degrade instead of failing:

| Need | Chain |
|---|---|
| A textured unlit surface (a portal view, glowing coals) | `Unlit/Texture`, `Mobile/Unlit (Supports Lightmap)`, `UI/Default`, `Sprites/Default` |
| A flat colour | `Unlit/Color`, `Sprites/Default`, `UI/Default`, or `Unlit/Texture` with a 1 by 1 texture |
| Transparency | `Unlit/Transparent`, `Sprites/Default`, `UI/Default`; with none of them, draw without the transparent detail |

`Hidden/Internal-Colored` is untested on a headset.

### Converting the game's own Standard materials

The game's combat trials were never spawned on Quest servers, and about nine in ten of their renderers use `Standard`, so they draw black. [QuestPCContent](https://github.com/Nyx12012/QuestPCContent) converts every loaded opaque `Standard` material in place the first time a trial initializes, when `Shader.globalMaximumLOD` is below 300. Opaque means a render queue below 2450 and none of `_ALPHATEST_ON`, `_ALPHABLEND_ON`, `_ALPHAPREMULTIPLY_ON`. The recipe follows the game's own cheap materials:

- the toggle `_Normal` and keyword `_UseNormal` when the material has a `_BumpMap`,
- `_MetallicMap` and `_UseMetallicMap` when it has a `_MetallicGlossMap`,
- `_AlphaSmooth` and `_UseAlphaSmooth` when `_SMOOTHNESS_TEXTURE_ALBEDO_CHANNEL_A` is on,
- `_Cull` 2, `_ZWrite` 1, `_SrcBlend` 1, `_DstBlend` 0.

Cutout and transparent Standard materials are left alone. Because the game loads every network prefab at boot and keeps it, one pass covers every gate and lever that shares those materials. Verified live on a headset: 8 materials moved in 24 ms, no change in frame rate. More on PC content on Quest (see `quest/pc-content-on-quest.md`).

### Foliage cards

`Township Tale/WindFoliage` and `NO Wind Foliage` only discard pixels in their LOD 300 subshader. The LOD 200 pass the headset runs writes the cut into alpha and relies on the material's blend. Quest-native foliage materials are all One/Zero because their meshes were modelled to be drawn whole, so a PC-only plant on such a material draws its entire card, white or black where it should be clear. The fix is a headset-only copy of the material that blends:

```csharp
UnityEngine.Object o = UnityEngine.Object.Instantiate(m);
Material c = o.TryCast<Material>();
c.hideFlags = HideFlags.DontUnloadUnusedAsset;
c.SetFloat("_SrcBlend", 5f);
c.SetFloat("_DstBlend", 10f);
c.renderQueue = Math.Max(queue, 2501);
```

With source alpha blending the pass cuts exactly at `_Cutoff`. Verified live on a headset in [QuestForest](https://github.com/Nyx12012/QuestForest).

## Keeping assets loaded

> **Trap: A material, mesh or texture turns white or goes missing after leaving a server**
>
> **Cause.** The game calls `Resources.UnloadUnusedAssets` on scene changes. It cannot see references held by your managed code, so an asset that no game object currently uses is freed while your mod still holds its wrapper. Verified live on a headset: a portal's idle material was gone after leaving the server.
>
> **Rule.** Set `hideFlags = HideFlags.DontUnloadUnusedAsset` on every asset the mod creates, copies or takes out of a bundle: `Material`, `Texture2D`, `Mesh`, `RenderTexture`, and every ScriptableObject, definitions included. Do it at creation, in the helper that makes the asset.
>
> **Check.** On the headset, join, leave, join again and look at everything the mod draws. The PC twin can only check that the flag is set.

```csharp
internal static void Keep(UnityEngine.Object o)
{
    if (o != null) o.hideFlags |= HideFlags.DontUnloadUnusedAsset;
}
```

## Text

`TextMesh` on Quest keeps code only for its text, font and alignment. Size, colour and anchor setters are stripped, so a label built the PC way is the wrong size or throws. Use the game's TextMeshPro (`Il2CppTMPro.TextMeshPro`), with `fontSize` set to the old `TextMesh.fontSize` times its `characterSize`. For the font take `TMP_Settings.defaultFontAsset`, or any loaded `TMP_FontAsset` whose name does not contain fallback, emoji or icon.

> **Trap: NullReferenceException in LoadFontAsset when setting the font**
>
> **Cause.** TextMeshPro's font setter fails on a GameObject that has never been active, which is exactly what a label inside a prefab template is.
>
> **Rule.** Detach the label to the scene root, build it there, then put it back with its saved local pose.
>
> **Check.** The label shows text in the PC twin with the template still inactive.

```csharp
static void Text(GameObject go, CompDef c)
{
    Transform parent = go.transform.parent;
    Vector3 pos = go.transform.localPosition, scale = go.transform.localScale;
    Quaternion rot = go.transform.localRotation;
    go.transform.SetParent(null, false);
    try { Label(go, c); }
    finally
    {
        go.transform.SetParent(parent, false);
        go.transform.localPosition = pos;
        go.transform.localRotation = rot;
        go.transform.localScale = scale;
    }
}
```

The TextMeshPro labels of [Repair Shop Quest](https://github.com/TownshipHarbor/RepairShop) and [Skill Tree Pages Quest](https://github.com/TownshipHarbor/SkillTreePages) are verified on a local test server only, in their PC twins. Nobody has looked at them on a headset yet.

## Sound

Unity audio is disabled in this game on Quest as on PC: everything goes through Wwise, so an `AudioClip` in a bundle will not play. To play one of the game's own effects from a mod, use `AudioManager.Resolve(null, SoundEffect.X, gameObject)`. Bringing your own sound is a different problem, covered on Voice and audio (see `systems/voice-and-audio.md`).

## Layers, masks and colliders

- **Give built objects the layer of what they belong to.** A visual added under a cloned item takes the root's layer (`look.layer = root.layer`), a surface added to an entity takes that entity's layer, and a rebuilt dock takes its donor's layer. A baked part tree is built with a layer argument for the same reason.
- **Use the game's layer names, not numbers.** Solid colliders the player must not walk through go on the game's ground layer: `LayerMask.NameToLayer("Ground")`, and fail loudly if it returns a negative number.
- **Merge by material and layer.** The static merge in [Repair Shop Quest](https://github.com/TownshipHarbor/RepairShop) groups renderers by both, so a merged mesh never moves geometry onto another layer.
- **`LayerMask.value` cannot be set.** The setter has no code on Quest. Write the field `m_Mask` if you ever need to. In `JsonUtility` data a mask is `{"serializedVersion":"2","m_Bits":256}`.
- **`Renderer.forceRenderingOff` has no code.** Use `renderer.enabled = false`, and turn the colliders off too when the thing should be gone.
- **Dock colliders.** A dock rebuilt from a donor sets the donor's colliders to disabled triggers and adds two new sphere triggers of radius 0.17 for its pickup range and its contents range, then divides out the parent's scale on each axis so the dock is not scaled by the structure it sits on.
- **Physics queries.** `PhysicsScene.OverlapBox` is stripped. Query with `OverlapCapsule` into a buffer you allocate once, with mask `-1` and `QueryTriggerInteraction.Ignore`, and filter the hits yourself.

> **Trap: The player jumps a metre when crossing a floor**
>
> **Cause.** The first portal design lifted `SmoothLocomotionSettings.standableMask` so the player could fall through a floor portal. The game's `CheckForInfiniteFall` raycasts with that mask, decides the player is falling forever, and `MoveToSafety` teleports them to the last safe position. Measured in a test run as a 1.09 m jump.
>
> **Rule.** Never change `standableMask`. To let the player through one surface, tell physics to ignore exactly those colliders for the player's capsule with `Physics.IgnoreCollision(capsule, collider, true)`, and undo it on any change. With no mask change at all a floor portal works: the capsule sinks through the ignored surface and gravity does the rest.
>
> **Check.** Cross a floor portal and log the player's position each frame.

### Cameras and render textures

`Camera.main` is null on the headset, because the player camera is not tagged. Take `PlayerController.Current.Camera` first, then `Camera.main`, then the enabled camera with the highest depth.

A second camera into a render texture works, and is verified live on a headset in [Portal Gun Quest](https://github.com/TownshipHarbor/PortalGun): one mono camera with an off-axis projection through the exit rectangle, rendering into a 384 by 576 `RenderTexture` (16 bit depth, ARGB32, no anti-aliasing), only while the portal is in front of the player, within 30 m and inside the view frustum, with shadows, MSAA and HDR off for that render and the other portal surfaces hidden. The PC original's per eye shader could not come across without rebuilding its Unity project for Android. Mark the render texture `DontUnloadUnusedAsset` like any other asset.

## Memory and load time

The headset kills a process at about 6.5 GB. The stock game sits near 2.35 GB of proportional memory in the world, so there is room, and the measured cost of our heaviest content mods is small:

| Case | Memory | Note |
|---|---|---|
| Stock game at spawn | about 2.35 GB | |
| With the forest built | 2.39 to 2.62 GB | setup about 2.6 s, slowest frame 51 ms once spread over frames |
| In a converted combat trial | 2.45 GB against 2.48 GB at spawn | no frame cost |

What costs more than memory is the frame in which the art arrives:

- **Reading a big pack is the freeze.** A join hitch measured on a headset with one large baked pack is a single frame of about 10.7 s, and it is the pack read itself. Moving texture decode to build time shrank the files (pack 44.5 MB to 30.7 MB, DLL 59.7 MB to 45.9 MB) and removed the per material decode cost, and the join frame stayed at 10.5 to 10.8 s. If your pack is large, do not read all of it in the frame the server says hello.
- **Spread heavy setup over frames.** [QuestForest](https://github.com/Nyx12012/QuestForest) bakes a spawned piece in parts when it has more than 24 of them, holder by holder and then 64 renderers at a time, inside a budget of 3 ms a frame.
- **Ship a Release build.** A Debug build's `DebuggableAttribute` turns off JIT optimisation under .NET 8. The same texture code ran 2.5 times faster in Release.
- **Keep draw calls down.** Merge static parts, share materials, and make one material per pack entry, not per renderer.

Frame time, searches and measuring on the headset are on Performance on Quest (see `quest/performance-on-quest.md`).

## Proving it

> **Check: Before the headset, and on it**
>
> 1. `quest_lint.py` reports no `standard-shader` finding, and `membercheck` and `dumpcheck` are clean: bundle and texture calls are where stripped members hide.
> 2. For a marked bundle, `questbundle` printed its object compare, and the `--embedded` form confirms the DLL carries that exact file.
> 3. In the PC twin, compare what is drawn with the original mod's own client, mesh names and transforms included. A headless server never draws, so its mesh fields read as none.
> 4. On the headset: look at every surface for black, white or striped materials, then leave the server, join again and look once more for anything that went missing.
> 5. Pull the log and confirm one line per asset the mod set up.

The commands for steps 1 and 2 are on the porting toolkit (see `porting/toolkit.md`). Worked examples of each route are in the port case studies (see `porting/case-studies/index.md`): Metal Handle Moulds (see `porting/case-studies/metalhandlemoulds.md`) for a marked bundle, Repair Shop (see `porting/case-studies/repairshop.md`) and Portal Gun (see `porting/case-studies/portalgun.md`) for baked packs.


---

# Joining community servers from Quest

File: `quest/joining-community-servers.md`

What a headset can join, what the server sees when it does, and how to host for headsets.

The store Quest build of A Township Tale was written to log in through Meta and Alta's web API, and to join Alta's own servers. Both of those are gone, so players use a community Quest build that logs in on the headset and joins community servers running [TavernLib](https://github.com/ModdingTavern/TavernLib). This page covers what that means for a player, a host and a modder: how a player logs in, which wire format the headset speaks, which identity a server sees, why some servers can never be joined from a headset, how to host for headsets, and what to check when a join fails.

If you host a server and want headsets on it, the server side is short and is near the end. If you write Quest mods, the parts that matter most are the wire width (it decides which custom message numbers work) and identity (it decides which player id your server half sees).

## The stock join and why it is dead

On a stock PC client a join is: log in to Alta's API, receive tokens, ask the API for a server list, ask it for a join token for one server, then open the game connection (KCP over UDP) and send `RequestJoin`. The Quest build does the same, with Meta's platform SDK in front of the login.

Every web call in that chain went to a backend that no longer answers, and the store build does not even get that far. On an unmodified launch the version query to the store still answers, but the `OculusUserService` refresh fails within 70 ms ("The user isn't signed in or their account state wasn't in a recoverable state") and the game sits in Registration. Verified live. The Quest build also never restores a saved session at boot (`TryGetLoginCredentials` and `LoginWithRefreshTokenAsync` have no callers), so copying a `player.prefs` across does nothing.

The community Quest build replaces the dead parts. A player logs in on the headset with a name, the build joins a server through the same [TavernLib](https://github.com/ModdingTavern/TavernLib) handshake the PC launcher uses, and it speaks [TavernLib](https://github.com/ModdingTavern/TavernLib)'s message format on the game connection. The next sections take those in turn.

## Logging in

On the community build a player logs in with a name. No Meta or Alta account is involved. A name is letters, digits, `_` and `-`, 3 to 20 characters. A name a headset already uses keeps working.

QuestLogin makes the login automatic. It remembers the name, skip-prefixes `LoginManager.AutoLoginAsync` to call `LoginAsync(storedName, ...)` before Registration loads, and postfixes `ProcessSuccessfulLogin` to store the name. Registration's `LoginScreenManager.Awake` unhooks the normal startup actions, which is why a login made before Registration loads goes straight to the menu. The Quest main menu has no logout control of its own.

## The wire width

This is the part that matters most to modders, because it decides which message numbers your mod can use.

The stock game writes and reads each message's type in 5 bits, which caps message types at 31. [TavernLib](https://github.com/ModdingTavern/TavernLib)'s `MessageExpanderPatch` widens that to 8 bits on the server so mods can claim numbers up to 255. The consequence: an unmodified client cannot talk to any [TavernLib](https://github.com/ModdingTavern/TavernLib) server. Its `RequestJoin` (type 9, written as `01001` followed by the first 3 bits of the payload) is read as type 79, and the server logs `Unsupported message type: 79`. PC players never notice because the launcher puts [TavernLib](https://github.com/ModdingTavern/TavernLib) on the client as well. Verified live.

The community Quest build uses [TavernLib](https://github.com/ModdingTavern/TavernLib)'s 8-bit format. A headset looks exactly like a launcher client on the wire, so any [TavernLib](https://github.com/ModdingTavern/TavernLib) Quest-scene server works with no server mod. Verified live.

> **Rule: Custom message numbers work on Quest as on PC**
>
> Because the headset speaks the 8-bit format, a Quest mod can use a custom message number above 31. QuestVoice is an example: it speaks [TavernVoice](https://github.com/Nyx12012/TavernVoice) 2 on type 36 and [CircuitsVoiceChat](https://github.com/CircuitLord/CircuitsVoiceChat)'s protocol on type 30 (the type 36 path is built, not run on a headset). Claimed numbers are on the message number registry (see `reference/message-numbers.md`), and Custom network messages (see `server/custom-messages.md`) covers `SetHandler` and why two mods on one number silently break each other.

> **Dead end: Converting a finished message from one width to the other**
>
> A server cannot serve 5-bit and 8-bit clients together by rewriting finished messages. `SerializeString` and the byte writers call `Align()` from the start of the message, so changing the header width moves all the padding after it. Recording and replaying a message is not possible either: `EntitySerializationMessage` casts the stream to `StreamWriter` and writes into it directly, and running the game's serializer twice throws on serializers that change state (`NetworkSkillMessage` sets `sendingSkill = null`). A message must be serialized once per width, or every client must speak the same width.

Expect one harmless `Unsupported message type: 32` per headset join on [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.2 and newer (the roles message), and up to five `Unsupported message type: 35` lines per PC launcher join (one per hello), most likely the friends traffic of [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) (research only: read from the source, not proven).

## Platform and version checks on the server

A [TavernLib](https://github.com/ModdingTavern/TavernLib) server compares neither game versions nor platforms at join. Custom-server joins go through `CheckIfPlayerIsAllowedCustom`, which never looks at `platformTarget`. The Quest declares `PlayerMode.MetaQuest` (40) on join, and [TavernLib](https://github.com/ModdingTavern/TavernLib)'s own check on the player mode lets it in.

## Identity: who the server thinks you are

[TavernLib](https://github.com/ModdingTavern/TavernLib) does not trust a client's word for who it is. Before the game connection, a client runs a handshake with the server's [TavernLib](https://github.com/ModdingTavern/TavernLib) service on TCP 1762 and gets back a per-server identity token signed by that server, plus a connection address. The community Quest build runs the same handshake as the PC launcher, so the server sees what a launcher-joined PC client sends. The handshake itself is described in concept on Auth and tokens (see `integration/auth-and-tokens.md`).

Three details matter to a player and to a mod's server half:

- **A server knows a name by the first token it saw.** A second device that presents the same name with a different token gets "Name taken". The token lives on the device that first joined, so a headset whose game data was wiped (an uninstall does that) cannot use its old name on that server.
- **[TavernLib](https://github.com/ModdingTavern/TavernLib) numbers users per server.** A player's id on your server is not a global account id: the same person has a different id on every server. A server half should key what it stores on the id its own server reports, and a headset player appears there the same way a launcher-joined PC player does.
- **The join token is built from claims.** The game's `JwtSecurityToken` has `RawData` and `RawPayload` null; the compact token is in claim `raw`, returned by `JwtTokenHandler.Write(token)`. A Quest mod that needs the raw token reads it there.

> **Rule: Run a join guard set to refuse**
>
> Stock [TavernLib](https://github.com/ModdingTavern/TavernLib) does not check that a join's id belongs to its token, so a modified client could play under another account. A server should run a join guard set to refuse, for example the join guard of [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) with `joinguard_mode=refuse`. More on what a server must check is on Server trust (see `hosting/server-trust.md`) and Players, connections and identity (see `server/players-and-identity.md`).

## What a headset can and cannot join

The game's `gameScenes` list is the same on both builds, but the Quest build has only 8 scenes and no PC `Overworld Chunked`. A headset can only join a server running scene index 4 (`Overworld Chunked[Q]`, the Quest map), and it loads its own copy of that map whatever the server runs. Case study: the forest and the overworld on Quest (see `quest/forest-and-overworld.md`) shows how a mod got headsets onto a PC-map server anyway.

Where the headset finds servers:

- **The community list.** The headset's server board shows the servers on the community server list that are marked for Quest. A newly listed server shows up within about 20 seconds to a minute.
- **The local network.** Servers on the headset's own network appear as `[LAN] name`. One server per PC answers. A LAN row says nothing about the scene, so a LAN server on the wrong map is listed and then refused at join. Verified live.

A headset cannot join password servers or tutorial servers. A join with a hostname instead of an IP address has never been seen working on a headset, and the game itself needs an IP, so a listing should resolve to an address.

The stock game shows a fixed "Request to join server was rejected" for refusal codes 1, 2 and 32 and throws the reason away. TavernEssentials Quest postfixes `JoinResult.ErrorMessage` and `IsRecoverableFailure` to show the player why (both getters have their own code in the Quest build; the postfixes are not verified live). A mod that turns players away itself should send its own `RequestJoinResponse` with a code the game does not know, as the forest case study (see `quest/forest-and-overworld.md`) does: code 1000 shows the mod's text and does not trigger the client's 24 retries, while the stock prerequisite refusal (code 33) retries the whole join.

## Connections that will not die

A quit from the Meta menu kills the game process without sending a disconnect. The server keeps the old connection until the KCP timeout of about 100 seconds and refuses rejoins in the meantime ("Already connected to this server", `trying to connect multiple times`). This is stock behaviour and happened on Alta's servers too. A headset left asleep for more than about 100 seconds drops its session and returns to the menu by itself.

A server mod can fix the rejoin (verified live): a postfix on `CheckIfPlayerIsAllowedCustom` that disconnects a silent holder of the same name and token lets the new join replace the old connection. If such a mod needs the holder's address, a server's `Connection.IpAddress` is always null. Take the address from kcp2k's `KcpConnection.GetRemoteEndPoint()`, and turn `::ffff:` mapped addresses back into IPv4.

## Hosting a server headsets can join

1. [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.3 or newer, with `quest_scene: true` in the server settings (or the Quest Scene tick in [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher)'s [Server launcher](https://github.com/ModdingTavern/TavernLauncher), which passes `/questScene`). The 1762 reply then reports `quest_scene_required`. [TavernLib](https://github.com/ModdingTavern/TavernLib)'s `SceneIndexPatches` sets scene index 4. Quest scene is a server setting, not a client type: PC launcher clients join it too, and the launcher adds `/questScene` to their command line itself.
2. `tutorial_scene` off and no password.
3. `community_listed: true` to appear on the headset's server board. [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.2 sends no `quest` field, so it never appears there.
4. [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) 0.12.2 or newer with `joinguard_mode=refuse`, the join guard described above.
5. Forward UDP 1757 (game), TCP 1761 (the server's web server, which mods use to send cached files) and TCP 1762 (the join handshake, which is also how headsets on the same network find the server). Ports are listed on Network ports (see `reference/ports.md`).

[TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.4-preview1 also sets the Quest bit on the server's target when it forces scene 4, which turns on the game's simple server mode: PC-only loot and combat trials go away, alloys no longer need a gem and creature caps are halved. PC content on Quest (see `quest/pc-content-on-quest.md`) covers that and how to undo it per feature. Mixed rooms of headset and PC players are verified live.

> **Trap: Logs on both ends hold credentials**
>
> **Cause.** The game's `LogFile.csv` on the headset holds login tokens, and [TavernLib](https://github.com/ModdingTavern/TavernLib)'s server log holds join tokens and the server's community listing token.
>
> **Rule.** Search logs, never paste them whole, and scrub anything you attach to a bug report.
>
> **Check.** Before sharing a log, search it for `eyJ` (the start of every JWT) and `listing_token`.

## When a join fails

Work through it in this order. The first three are server-side and explain most reports.

- Not on the board: the server is password protected, a tutorial server, not `community_listed`, or on [TavernLib](https://github.com/ModdingTavern/TavernLib) older than 1.5.3. [TavernLib](https://github.com/ModdingTavern/TavernLib)'s listing heartbeat also gives up for good if its first ping times out at boot (restart the server). And the community list answers HTTP 429 `too many listings from this address` once an address has several listings; [TavernLib](https://github.com/ModdingTavern/TavernLib) ignores that reply, so nothing shows in the log. Only the list's maintainers can clear an address.
- Turned away with a fixed message: read the reason through TavernEssentials Quest, or read the server log.
- "Name taken": the server saw this name first with another token. Use the device that registered it, or another name.
- Locked out of every new name: a server can cap registrations per address (`enforce_ip_limit`), so a player who tried many names can hit it. Ask the server owner.
- Stuck rejoining after a crash: the ghost connection. Wait 100 seconds or kick the player.
- Joins, then "failed to meet prerequisites" and lag: a mod's cached files cannot be fetched over TCP 1761.

Join triage (see `hosting/join-triage.md`) has the full order for PC and headset, and The join path and server config (see `hosting/join-path-and-config.md`) explains each step on the server.


---

# Delivering mods: the board and the catalog

File: `quest/mods-board.md`

How Quest players get mods without a PC.

A PC player installs a mod by dropping a DLL into a folder. Most Quest players have no PC, no cable and no developer mode, so that route does not exist for them. The community Quest build answers this inside the game: while it runs it fetches a catalog of mods signed by the catalog's maintainer, downloads the mods a player needs or picks, and installs them at the next start before the mod loader runs. Players see it as two boards in the main menu. This page explains what players see, what a catalog entry holds, the rules a listed mod has to follow, and how a mod gets onto the board.

The boards are part of TavernEssentials Quest. The format and the rules here are what a modder needs to prepare a mod for listing and to understand what a player's headset does with it.

## What the player sees

The Quest main menu's Settings Panel is not the PC one. It has four panels, the fourth (Camera Board) has no lever, and there are two padlocked levers. The game's lever-to-zero branch throws a null reference there, which is why boards never slid up on Quest. TavernEssentials Quest puts two boards on those levers:

- **The Mods board** lists what is installed, with each mod's own settings (for example QuestVoice's microphone and volume rows).
- **The Download board** lists optional mods the player can tick. A tick downloads the mod in the same session; it is installed at the next start.

Mods the player does not choose (the plain packages) arrive by themselves. The game also shows a status popup on the main menu when an update has been downloaded and waits for the next start. Verified live.

TavernEssentials Quest also has a Bug report page that saves the logs on demand, and a report is saved automatically after a start that never reached the menu (see the boot guard below).

## The life of an update

1. During a session the game fetches the catalog, checks that it is genuine, and compares it with what is installed.
2. Newer mods are downloaded into a staging folder, each checked against the size and SHA-256 the catalog gives.
3. At the next start, before [LemonLoader](https://github.com/LemonLoader/MelonLoader) loads anything, staged files are moved into place.

So every update takes two starts: one to fetch, one to apply. Verified live. The reason for the split is that a mod DLL cannot be replaced safely while the loader has it open.

## What a catalog holds

A catalog is a list of packages, signed by its maintainer. A headset ignores a catalog it cannot verify. Each package describes one mod DLL:

| Field | Rule |
|---|---|
| `id` | `[A-Za-z0-9._-]{1,64}`, unique in the catalog |
| `file` | `Mods/[A-Za-z0-9._-]{1,96}.dll` only |
| `version` | Compared like semver 2.0, at most 64 characters, empty is lowest |
| `sha256`, `size` | Of the DLL; size 1 byte to 64 MiB |
| `requires` | Ids of other packages in the same catalog |
| `optional` | `true` makes it a Download board row; needs a `title` |
| `title`, `line`, `author`, `licence` | Display text; `line` is at most 200 characters |

Only `Mods/` files can be delivered. Loader plugins (`Plugins/`) are never delivered: a plugin runs before any mod, and a bad one would stop the board itself from recovering.

A package with a bad field is skipped with a note; the rest of the catalog still applies.

Versions compare like semver: `0.12.2-quest.8 < 0.12.2-quest.9 < 0.12.2-quest.10 < 0.12.2`. The version string must also appear inside the DLL as a whole string, so a catalog cannot claim a version the file does not carry.

> **Trap: A rebuilt DLL with an old version number**
>
> **Cause.** The board treats id plus version as fixed bytes. A listing whose id and version come back with different bytes is refused, and a headset that has the old bytes will not see a change.
>
> **Rule.** Published versions never change bytes. New bytes mean a new version string. Never rebuild a released DLL "the same": older compilers are not deterministic, and the .NET SDK stamps the git commit into the informational version unless `IncludeSourceRevisionInInformationalVersion` is `false`.
>
> **Check.** Hash the file you are about to list and compare it with the one you tested.

## Optional and required packages

A **plain** package (no `optional`) goes to every headset. TavernEssentials Quest and QuestLogin are plain.

An **optional** package is a row on the Download board and is fetched only after the player ticks it. A tick is picked up within about a second, so the mod downloads in the same session.

Requirements:

- A plain package may not require an optional one. Such a package is refused.
- On the current public build a ticked mod whose optional requirement is not ticked is skipped with "requires X, which is optional and not chosen". The player has to tick the library too.

So for a port that depends on a ported library, for example [MetalHandleMoulds Quest](https://github.com/TownshipHarbor/MetalHandleMoulds) on [CustomRecipesAPI Quest](https://github.com/TownshipHarbor/CustomRecipesAPI), list both, mark the library's id in the mod's `requires`, and tell players to tick both.

> **Note: A mod that leaves the catalog leaves the headsets**
>
> Files that were installed because a player ticked them are removed at the next start once the catalog no longer lists them. A catalog therefore has to keep every optional package it has ever offered, and withdrawing a listing uninstalls the mod for everyone who chose it.

## Whose files the board may touch

The board keeps a record of every file it installed, with the file's hash. A file in `Mods/` with no record, or whose bytes differ from its record, belongs to the player and is never touched.

That rule protects people who push their own builds, and it is also a trap for them.

> **Trap: Status says up to date, the old version stays**
>
> **Cause.** You pushed a DLL by hand over one the board installed. The bytes no longer match the record, so the board treats the file as yours and stops updating it.
>
> **Rule.** After testing a hand-pushed build, put back the exact bytes of the listed version, or delete the file so the board installs it again.
>
> **Check.** Compare the file's SHA-256 with the hash of the listed DLL.

An update of the game itself never deletes a mod that an older build brought with it either; that file stays until the player or a catalog removes it.

## The boot guard

A bad mod on a headset with no PC could make the game unusable, so the game guards against that. When two starts in a row never reach the main menu, each lasting under 90 seconds, every file the board applied since the last start that did reach the menu is switched off: the version is blocked, and the file is moved to `Mods/disabled/` or replaced by the copy the game shipped with.

Verified live: a mod that ends the game while mods load was switched off after two failed starts. After such a start the next one zips the logs, scrubbed, into the headset's `Download/` folder as `ATT-report-<time>-boot.zip`. The zip is written stored with its own CRC-32, because .NET's zip classes call into native zlib.

For a mod author the consequence is simple: a version that stops the game at load is blocked on the headsets it broke, so the fix needs a new version string.

## How a mod gets listed

An outside modder cannot publish to the board directly: its maintainer signs every catalog. To get a Quest mod listed:

1. Build it as a Quest mod (`MelonGame("Alta", "Att_Quest")`, net8, against the generated proxies) and run every check on the porting toolkit (see `porting/toolkit.md`): `quest_lint.py`, `membercheck` and `dumpcheck`. A clean compile proves little on IL2CPP.
2. Put the exact version string inside the DLL (the `MelonInfo` version does this) and never reuse it for different bytes.
3. Run it on a headset with a hand push first, then remove the hand-pushed copy.
4. Send the maintainer the DLL with an id, title, one-line description of at most 200 characters, author, licence and any requirements by id. If it is a port of someone else's mod, have the original author's permission first; see Publishing a port (see `porting/publishing-a-port.md`).
5. If the mod has a server half or a PC half, release those separately as ordinary zips; the board only delivers the headset DLL.

What has been offered so far gives an idea of the range: Hydrate or Diedrate Quest by TheRavenSeb was the first optional package, offered with its author's agreement, then [QuestForest](https://github.com/Nyx12012/QuestForest), [Enough Iron!](https://github.com/Circl-NoE/EnoughIron) by Circl-NoE, QuestVoice, [QuestPCContent](https://github.com/Nyx12012/QuestPCContent), [QuestOverworld](https://github.com/Nyx12012/QuestOverworld), [Portal Gun Quest](https://github.com/TownshipHarbor/PortalGun) and a set of library and content ports, among them [CustomRecipesAPI Quest](https://github.com/TownshipHarbor/CustomRecipesAPI), [MetalHandleMoulds Quest](https://github.com/TownshipHarbor/MetalHandleMoulds), [StingerReadded Quest](https://github.com/TownshipHarbor/StingerReadded), [CustomSkillsAPI Quest](https://github.com/TownshipHarbor/CustomSkillsAPI) and [HandOnSideStructurePatch Quest](https://github.com/TownshipHarbor/HandOnSideStructurePatch). [ArmorRestored](https://github.com/Nyx12012/ArmorRestored) is offered as 0.5.1.

> **Quest: Message numbers on the board**
>
> Two mods that claim the same custom message number break each other silently, because `SetHandler` overwrites. Type 40, for example, is taken by Hydrate or Diedrate Quest. Check the message number registry (see `reference/message-numbers.md`) before you pick one.

## If your own mod downloads and installs files

The rules behind the board apply to any client mod that fetches files and installs them:

- Check a download on its raw bytes, against a signature or a known hash, before you parse anything in it. Re-serialising changes whitespace and key order, and whoever supplies the file controls the parser's input until the check has passed.
- Give every file a size and a SHA-256, and refuse a mismatch.
- Never replace a DLL the loader has open. Download into a staging folder and move files into place at the next start, before the loader runs.
- Keep a record of the files you installed and their hashes, and never touch a file that is not in it or whose bytes have changed.
- Published versions never change bytes.
- Count the starts that never reach the main menu, and switch off whatever you applied since the last good start when two fail in a row.

The main menu side of building boards is on Main menu and boards (see `client/main-menu-and-boards.md`).


---

# Headset operations with adb

File: `quest/headset-operations.md`

Backing up, pushing files, reading logs and recovering a headset.

This is the daily reference for working on a headset from a PC: where the game keeps its files, how to back up a player's data before you try anything, how to put a file where the game can read it, which logs to pull and how to filter them, and how to get a headset out of the usual bad states. First-time setup (developer mode, the USB debugging prompt, getting adb onto the PC) is on Setting up for Quest modding (see `quest/setup.md`). Players never need any of this: they get mods from the board (see `quest/mods-board.md`).

Every command here is plain `adb` from the Android SDK platform-tools. They are written for PowerShell. The kit's `deploy.ps1` wraps the push and the log pull; see the porting toolkit (see `porting/toolkit.md`).

## Where things are

The package is `com.Alta.ATownshipTale` for every build, store or community.

| What | Path on the headset |
|---|---|
| Game data | `/sdcard/Android/data/com.Alta.ATownshipTale/files/` |
| Game logs | `files/Logs/LogFile.csv`, `files/Logs/ErrorLogFile.csv`, older starts in `files/Logs/Archives/LogFile.N.csv` |
| Unpacked metadata | `files/il2cpp/` (Unity's copy, plus 170 portable PDBs) |
| Login tokens (secret) | `files/player.prefs` |
| Loader root (community build) | `files/MelonLoader/com.Alta.ATownshipTale/` |
| Mods | `<loader root>/Mods/` (top level `*.dll` only) |
| Plugins, settings | `<loader root>/Plugins/`, `<loader root>/UserData/` |
| Loader logs | `<loader root>/MelonLoader/Latest.log`, `Latest-Bootstrap.log`, `Logs/` |
| Proxy assemblies | `<loader root>/MelonLoader/Il2CppAssemblies/` and `Config.cfg` |
| Loader's own DLLs | `<loader root>/MelonLoader/net8/` |
| OBB (store installs) | `/sdcard/Android/obb/com.Alta.ATownshipTale/main.42203.com.Alta.ATownshipTale.obb` |
| Headset screenshots | `/sdcard/Oculus/Screenshots/` |

On the community build [LemonLoader](https://github.com/LemonLoader/MelonLoader)'s folder sits inside the game's own storage, so it needs no all-files access and an uninstall clears the mods with the game. Stock [LemonLoader](https://github.com/LemonLoader/MelonLoader) 0.6.5 uses `/sdcard/MelonLoader/com.Alta.ATownshipTale/` instead, but a stock install of this game does not get through boot, so that folder is never the target.

> **Trap: A pushed mod does nothing**
>
> **Cause.** It went to `/sdcard/MelonLoader/...`, the stock loader's folder, which the community build never reads. Or it is in a subfolder of `Mods/`. Or adb left it unreadable to the game (see Pushing files the game can read below).
>
> **Rule.** Push to `files/MelonLoader/com.Alta.ATownshipTale/Mods/` at the top level, then fix the mode.
>
> **Check.** `Latest.log` lists every mod it loaded and ends with `N Mods loaded.`

To park a mod without deleting it, move it into `Mods/disabled/`. The loader only reads the top level.

## Back up before anything

An uninstall, a storage cleanup or a factory reset wipes `Android/data` and the OBB. That is every name the player holds on community servers, every mod and every setting on the headset. (A delisting from the Meta store does not uninstall anything.) Back up first, every time you try something new. The `pm path` line is the standard Android way to find the installed package file, which is also what you dump for the Quest dump (see `quest/setup.md`).

```powershell
adb shell pm path com.Alta.ATownshipTale
adb pull <path from above>/base.apk
adb pull /sdcard/Android/obb/com.Alta.ATownshipTale/main.42203.com.Alta.ATownshipTale.obb
adb shell ls -R /sdcard/Android/data/com.Alta.ATownshipTale/files
```

Then pull `files/` entry by entry. A folder pull aborts at the first file it cannot read, and `files/` holds crash tombstones that adb cannot read. Skip those. A player's names on community servers live under `files/` as well, so this backup is what keeps them.

> **Rule: Backups are secrets**
>
> `player.prefs`, `LogFile.csv` and a full logcat hold login tokens and other account secrets. `UserData` can hold a friends key (`identity.priv.xml`). Keep backups private and never attach them to a bug report.

## Restoring a backup

After a reinstall or a wipe:

1. Start the game once and quit at the Registration screen **without logging in**. This makes the game create its folders.
2. Push the backed-up files with the recipe below.

If you log in first, the game creates a fresh identity for that name. Pushing `player.prefs` does not bring back a session: the Quest build never restores a saved login at boot.

## Pushing files the game can read

Files adb creates in `Android/data` belong to `shell`, group `ext_data_rw`, mode `0660` (folders `2770`). The game cannot read them. adb also cannot create folders there that the game has not made yet: the push fails with `secure_mkdirs ... Operation not permitted`. Some folders only exist after the first start or the first login.

The recipe that works:

```powershell
$pkg = "com.Alta.ATownshipTale"
$files = "/sdcard/Android/data/$pkg/files"
$mods = "$files/MelonLoader/$pkg/Mods"
adb shell am force-stop $pkg
adb shell mkdir -p $mods
adb push MyMod.dll "$mods/MyMod.dll"
adb shell "find $files -user shell -type d -exec chmod 2777 {} +"
adb shell "find $files -user shell -type f -exec chmod 0666 {} +"
adb shell ls -la $mods
```

The listing must show `-rw-rw-rw-` for each file you pushed. Push files onto folders that exist, never a whole folder that does not. If a game-made file already exists, writing into it keeps the game's ownership: push to a temporary name, then `adb shell "cat <tmp> > <target>"`.

Without the `mkdir` and `chmod` steps, the first file pushed into every folder adb has to create is lost. The recipe above is verified live on a headset.

> **Trap: A hand-pushed mod stops updating from the board**
>
> **Cause.** The board remembers the bytes of every file it installed. A file whose bytes differ belongs to you, and the board never touches it again.
>
> **Rule.** When you finish testing a hand-pushed build of a mod the board also delivers, put back the exact file the board installed, or delete yours and let the board reinstall it at the next start.
>
> **Check.** Once the board has reinstalled it, `Latest.log` lists the mod at the board's version.

## Reading logs

Pull [LemonLoader](https://github.com/LemonLoader/MelonLoader)'s log after **every** start. Its `Logs/` folder rotates by file name, and names sort wrongly across months (`26-10-1_` sorts before `26-9-30_`), so old starts disappear in an order you do not expect.

```powershell
$root = "/sdcard/Android/data/com.Alta.ATownshipTale/files"
adb pull "$root/MelonLoader/com.Alta.ATownshipTale/MelonLoader/Latest.log"
adb pull "$root/Logs/ErrorLogFile.csv"
adb pull "$root/Logs/LogFile.csv"
```

What a good start looks like in `Latest.log`: `Assembly is up to date. No Generation Needed.` (or `Assembly Generation Successful!`), then each mod, then `N Mods loaded.`

Noise you can ignore: `DotnetAssemblyLoadContextFix` (`Null method for MelonLoader`), `Il2CppInteropFixes` failing with `MissingMethodException: RegisterTypeOptions.set_LogSuccess`, and an `IL Compile Error` line that appears in every log. The friends panel null reference at the menu (`OculusFriendsListPanel.SetupFriendsList`) is stock.

Read the game's own `ErrorLogFile.csv` as well. Some failures only show there: an injected override that never bound showed up only as the game's base method throwing in `ErrorLogFile.csv`, with nothing in `Latest.log`.

### logcat filters

With the cable in, read the buffer once and filter it. Never paste a full logcat anywhere: it holds the Meta user token.

```powershell
adb logcat -d -v time -s MelonLoader:* libc:F DEBUG:*
adb logcat -d -v time -s MyModTag:* libc:F
adb logcat -c
```

| Tag | What it shows |
|---|---|
| `MelonLoader` | The loader, mirrored from `Latest.log` |
| `libc:F`, `DEBUG` | Native aborts and crash dumps |
| your own tag | Breadcrumbs your mod writes (below) |
| `VrApi` | Frame rate, app time and CPU and GPU time, for performance runs |

`adb logcat -c` clears the buffer before a run so the next read holds only that run.

For crumbs from your own code, write through liblog (`__android_log_write`) with a tag and the thread id. Keep any per-frame crumb to a short window (about 120 frames): logd drops an app's **oldest** lines when it floods, which are the lines you need.

For a performance run, add `adb shell dumpsys meminfo com.Alta.ATownshipTale` every 15 seconds into a folder, and compare the minute you care about against a baseline minute without your mod. Performance on Quest (see `quest/performance-on-quest.md`) has the numbers we compare against.

## Reading a native crash

A managed exception lands in `Latest.log`. A native one often leaves almost nothing: `/data/tombstones` is root only and the dropbox stays empty.

- Start with `adb logcat -d -s libc:F DEBUG:*` and the last crumb your mod wrote.
- "Potentially unexpected fatal signal" from the kernel with no tombstone means a crash inside a crash handler. The first fault is what you need, and ART's `F` lines in logcat help to find it.

A native `exit()` on the main thread followed by a teardown crash (or a Wwise "destroyed mutex") is the signature of constructing a game type from a Quest mod. That and the other IL2CPP causes are on the Quest trap list (see `quest/quest-traps.md`); Testing Quest mods (see `quest/testing-quest-mods.md`) covers how to find them before the headset.

## What adb reverse carries

```powershell
adb reverse tcp:<port> tcp:<port>
adb reverse --list
```

`adb reverse` lets code on the headset reach a TCP service on the PC through the cable. Two limits. It carries TCP only, so it never carries the game connection: KCP is UDP and always goes over Wi-Fi, so the server address must be reachable from the headset's network. And a forward exists only while the cable is in, so always repeat a cabled result unplugged.

## Recovering a headset

**Stuck on the loading screen after an install.** The proxy assemblies do not match the game library. [LemonLoader](https://github.com/LemonLoader/MelonLoader) keys its proxies on a SHA-512 of `libil2cpp.so` (`GameAssemblyHash` in `Config.cfg`). When they differ the game never gets past loading. Current community builds clear mismatched proxies on their own. On an older one: force-stop, delete `MelonLoader/Il2CppAssemblies/` and then `Config.cfg` under the loader root, and start again. `Latest.log` must say `No Generation Needed`.

**Two starts that never reach the menu.** The board's boot guard switches off whatever it installed since the last good start (see the board page (see `quest/mods-board.md`)). A mod you pushed by hand is yours and is not switched off: move it to `Mods/disabled/` yourself.

**No loader log for a start.** Save and close in the game can relaunch it: the loader throws while unpatching on quit, Android kills the process after 10 seconds and starts it again, and that copy writes no loader log. Read the game's `LogFile.N.csv` for that start.

**"Already connected to this server" after a crash.** A quit from the Meta menu kills the game without a disconnect, and the server holds the old connection for about 100 seconds. Wait it out, or have the server kick the player.

**Uninstalled by accident.** Restore from your backup as above. Without one, the player's identity is gone. Every server that knew the name still holds it for the old identity and answers "Name taken", so the player needs a new name. A server owner should not delete the entry instead: on stock [TavernLib](https://github.com/ModdingTavern/TavernLib) a later new player can then inherit a deleted player's id and save.

> **Trap: A headset quietly running the wrong game version**
>
> **Cause.** The kit and the community build are for store build 42203 (`main-1.7.2.1.42203`, the same build string as the PC client and the dedicated server). A later "supporter branch" build, `main-1.7.3.0.42394`, exists. It does not boot past the first scene without its own OBB, its native code differs, and no matching PC client or server exists, so its bag locks cannot work on any community server.
>
> **Rule.** Stay on 42203.
>
> **Check.** `adb shell dumpsys package com.Alta.ATownshipTale` shows `versionCode=42203`.

## Version notes

- Seen on Quest 3 and Quest 3S on Horizon OS (Android 14). Other models are untested.
- [LemonLoader](https://github.com/LemonLoader/MelonLoader) 0.6.5.1 is the last release and the base of every Quest mod. Its stock bootstrap asks for all-files access; the community build needs no grant.

## Windows host gotchas

- Git Bash rewrites arguments that start with `/sdcard/`. Prefix the command with `MSYS_NO_PATHCONV=1`, or use PowerShell.
- A 32-bit `cmd` running `adb pull` into `System32` writes into `SysWOW64` instead.
- `bash` typed in `cmd` starts WSL, not Git Bash.
- The Microsoft Store `py` launcher cannot see `%LOCALAPPDATA%\Android` because of packaged-app file virtualization; a regular Python install can.
- Bash heredocs collapse backslashes and can turn `\a`, `\r` and `\b` into control characters in a script. Write files with an editor and scan them for control characters.


---

# PC content on Quest

File: `quest/pc-content-on-quest.md`

Giving Quest players the creatures, items and areas the Quest build lacks.

A Quest player can only join a server that runs the Quest map, and on a community server that map comes with a reduced rule set: no combat trials in the caves, no Metal Bow or Spyglass in loot, a short list of reward pages, half the creatures, oak where birch should be. Some of the PC world is also simply not in the Quest scene at all. This page is a case study of how our own mods give that content back: what is missing and why, the server half that restores the rules, the headset half that makes the restored areas draw, and what has been proven on real headsets. Three mods share the work, and this page centres on the one that restores the rule set, [QuestPCContent](https://github.com/Nyx12012/QuestPCContent). The forest and the PC overworld map have their own case study on the forest and the overworld on Quest (see `quest/forest-and-overworld.md`).

You need this page if you run a Quest-map server and want the full game on it, or if you are building any mod that brings PC-only content to headsets. The general Quest rules it relies on are on IL2CPP rules for this game (see `quest/il2cpp-rules.md`) and Assets on Quest (see `quest/assets-on-quest.md`).

## What a Quest player is missing, and where

There are two different kinds of missing content, and they need different fixes.

**Content the server switches off.** The game has a "simple server" mode meant for Quest-hosted worlds. A server is simple when `NetworkScene.InitializeAsServer` finds the Quest bit in its own target: `(ServerInfo.Target & 2) != 0`. [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.4 sets that bit on every Quest-map server (in `TeenyPatches.LocalGameServerInfo_Postfix`: when the scene index is 4, `__result.Target |= 2`). The same `Target` is the platform mask that `CheckIfPlayerIsAllowed` checks, so bit 2 is also the game's native "Quest may join". On 1.5.3 the bit is not set, the server keeps PC rules, and some headset-only features are missing instead (see below). [TavernLib](https://github.com/ModdingTavern/TavernLib)'s `PlayerLimitPatch` overrides the 8-player cap that simple mode would otherwise apply. The released `v1.5.4-preview1` DLL has the change; its source is on the `1.5.4` branch.

**Content that is not in the Quest scene.** The PC overworld (scene 0, `Overworld Chunked`, the PC file `level4`) holds a procedural forest east of the Fields. The Quest-map scene does not, and the forest object is in neither the APK nor the OBB. No server rule can bring that back; it has to be rebuilt. That is [QuestForest](https://github.com/Nyx12012/QuestForest), covered on the forest page.

The client never has the simple flag. A headset already runs PC rules for everything it decides itself; the flag only changes what the server does. That matters later: restoring the server's behaviour removes a mismatch rather than creating one.

## What the simple-server flag changes

Sixteen methods in the game read `INetworkScene.get_IsSimpleServer()`. Read one by one, they do this:

| Method | On a simple server |
|---|---|
| `CaveLayerManager.CreateLayer(int)` | Every cave layer becomes a plain `CaveStreamerPrefab`: no combat trials. |
| `LootHelper.Spawn` | Skips items with `IsDisabledOnSimpleServer`. |
| `ChiselRecipePageProvider.GetRandom`, `GenericCraftingRecipePageProvider.GetRandom`, `StaticPageProvider.GetRandom`, `ProgressCommandModule.FillBooks` | Draw from the short `SimpleAll` lists. |
| `RepairBox.Prepare()` | Boxes flagged `ignoreMaterialOnSimpleServer1..3` take the plank's default material: oak instead of birch. |
| `SmelterUnlockManager.Awake()` | Unlocks `simpleServerDefaultUpgrades`: alloys need no gem. |
| `PopulationSpawnArea.InitializeAsServer` | Halves the maximum creature population. |
| `Ecosystem.PopulationApplication.InitializeSample` | Caps by `maxPopulationMultiplierOnSimpleServers`. |
| `NonSimpleServerAttribute.Check` | The console `spawn`, `select` and `repair-box` modules need `debug_features` on the caller (two trade commands also need a calling user). |
| `FarAwayController.InitializeAsServer` | Sends far-away player markers. |
| `ModifiableAdditionalStaticContent.OnConnected` | Tells headsets to build the explosion boulders. |

Two more readers, `GroupPermissionAttribute.Check` (no command uses it) and `DebugLoadMarker`, do nothing that matters.

The last two rows are the trap in this design. They are features headsets need, not restrictions. A headset loads only the chunks a 20 m box around it touches, so far-away markers are how it sees distant players at all. And Android never builds the explosion boulders itself (`Initialize` checks `!PlatformProvider.IsAndroid()`), so it relies on the server's message. On a server that is not simple, `FarAwayController.preparedData` stays null and every join throws in `OnConnected` and every leave in `OnDisconnected` (caught and logged by `NetworkEntity.OnConnected`).

The PC-only item list is smaller than players assume. By flag, it is two loot items, Metal Bow (item asset hash `64508`) and Spyglass (item asset hash `17772`; these are not prefab hashes, and prefab 17772 is the Phantom; see item codes and item hashes (see `reference/item-numbers.md`)), and two recipe pages, Flashlight Lantern and Spyglass Recipe. No chisel and no other page is flagged. Birch is not flagged either: on a simple server it goes missing because repair boxes stop asking for it, and the Quest map has no birch source except the restored forest. All four item prefabs are on the headset and draw with Quest shaders.

## The design decision: undo checks one at a time

A whole-server switch only chooses between two bad states. With the flag off ([TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.3 behaviour) the server has PC content, but headsets get black trials, no far-away markers and no boulders. With the flag on (1.5.4) headsets get markers and boulders, but no PC content. Waiting for a library change would not fix it either.

So the server half keeps the flag on and undoes each content check separately, one switch per feature, patching the game's own methods and leaving [TavernLib](https://github.com/ModdingTavern/TavernLib)'s line alone. The two headset features above are deliberately left simple.

### Why a transpiler per site, not a getter patch

The obvious route is a postfix on `get_IsSimpleServer` with a flag set around each call you want to change. It fails on the first site: `CreateLayer` spawns the trial inside the call, and the trial's population areas read the flag too, so a scoped override leaks into code you did not mean to touch.

Instead, each site gets a Harmony transpiler that replaces its one flag read with a call to the mod's own reader. The transpiler counts the reads first and refuses to guess: if the method no longer has exactly one, it records a problem and leaves the method as the game has it.

```csharp
public static IEnumerable<CodeInstruction> Transpile(IEnumerable<CodeInstruction> instructions, MethodBase original)
{
    List<CodeInstruction> code = new List<CodeInstruction>(instructions);
    int site;
    if (original == null || !index.TryGetValue(original, out site)) return code;
    Site s = All[site];
    int n = Count(code);
    if (n != 1) { s.Problem = "expected one simple-server read, found " + n; return code; }
    if (s.Switch == Switches.Trials) return Caves.Transpile(code);
    for (int i = 0; i < code.Count; i++)
    {
        if (!IsFlagRead(code[i])) continue;
        code[i].opcode = OpCodes.Call;
        code[i].operand = ReadMethod;
        CodeInstruction load = new CodeInstruction(OpCodes.Ldc_I4, site);
        load.labels.AddRange(code[i].labels);
        code[i].labels.Clear();
        code.Insert(i, load);
        break;
    }
    return code;
}

public static bool Read(INetworkScene scene, int site)
{
    if (!scene.IsSimpleServer) return false;
    Site s = All[site];
    s.Simple++;
    if (!Switches.On(s.Switch)) return true;
    s.Restored++;
    return false;
}
```

The original instruction is a `callvirt` on the interface getter with the scene already on the stack, so the replacement only has to push the site index and call a static method with two parameters. Moving the labels onto the inserted load keeps any branch that targeted the original call valid. `Read` returns the real flag AND NOT the switch, and counts how many reads were given PC rules, which is what `questpc status` reports per site. The trials site (`CreateLayer`) is the one exception: after the count check it hands the method to the cave code's own transpiler, which applies the layer records described below before the switch.

A transpiler like this can be checked without the game running: feed it the method's instructions from `PatchProcessor.GetOriginalInstructions` and assert that no flag read remains and exactly one call to the reader exists. On boot the mod logs a `QuestPCContent 1.0.0 loaded` line that ends with `(11 of 11 sites hooked)` (11 of the 16 readers are undone). If a game update changes a method, that site logs that it "stays as the game has it on a Quest server" and the rest keep working.

> **Rule: Patch the check, not the flag**
>
> A flag read by many methods is shared state. Change the decision inside the one method you mean, assert you found exactly what you expected, and fail loudly per site when the game changes.

### The switches

Each feature has a switch in `UserData/MelonPreferences.cfg` under `[QuestPCContent]`, or at runtime with `questpc switch <name> <on|off|auto>`:

| Switch | Default | Restores |
|---|---|---|
| `Trials` | on | Combat trials at cave layers 20, 40 and 60 |
| `PCLoot` | on | Metal Bow and Spyglass in loot |
| `PCRewards` | on | Full chisel, recipe and page reward lists, and `FillBooks` |
| `BirchRepairBoxes` | auto | Birch repair boxes (auto = on when [QuestForest](https://github.com/Nyx12012/QuestForest) runs, since that is the only birch source) |
| `GemAlloys` | on | Gems needed for alloys |
| `FullCreatures` | on | Full creature populations |
| `PCConsole` | on | PC console rules for `spawn`, `select`, `repair-box` |

Other console commands: `questpc status` and `questpc trial <players> <20|40|60>`, which moves players 4 m inside a trial entrance with `SafeMoveToChunk` (a player placed at the entrance itself lands on the layer seam, hence the 4 m). The start check polls: the flag is set after the scene object exists, so the mod starts as soon as it sees the flag and only decides the server is not a Quest-map server when the flag is still missing 120 s after the scene comes up.

The mod also carries a postfix (priority Last) on `MenuSettings.LocalGameServerInfo(int)` that sets `Target |= 2` when `SceneIndex == 4`. On [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.4 it changes nothing. On 1.5.3 it gives headsets their far-away markers and boulders while the transpilers keep PC content.

Why the rest needs no headset code: repair boxes, smelter unlocks, rewards and populations are all decided on the server. Smelter unlocks are not saved (re-applied in `Awake`) and repair boxes re-run `Prepare` on load, so switching a feature off and restarting returns the simple behaviour cleanly. Clients re-run `RepairBox.Prepare` on every box sync with the flag off, so before the mod a Quest-map server and its clients disagreed about box materials; afterwards they agree.

## Combat trials: the layer records

Trials are where the server half had to touch the save. The streaming settings asset (`2. Streaming Settings`) lists `specialLayers`: Wyrm Trial at layer 20, Turabada Trial at 40, Mini Dungeon Trial at 60; every other layer is a `Cave Layer Chunk`. Layers are made in order (`PrepareSpawn` 0 to count minus 1; a `CaveLayerChunk` makes N+1 and N-1; `progress generatecaves N` makes 0 to N).

The game already has a record of which prefab each layer used, `CaveLayerManager.layerPrefabs`, but `Load` reads it and `Save` never writes it. Vanilla `ClearCaveSystem` (`save wipecaves`, through `SavingCommandModule.CaveWipe` and `ServerWipeManager.WipeCaves`) never clears it either. A world that already made layer 20 as a plain streamer must keep it plain, or the trial's exit will not meet layer 21's entrance.

The rules the mod applies before the PC rules decide anything:

1. If a `Cave Layer N` chunk file exists (`CaveLayerStreamer.GetIdentifier`), keep the layer plain.
2. Otherwise, if the trial's own chunk file exists (its `LocationChunk.ChunkIdentifier`), keep it a trial.
3. Otherwise follow the `Trials` switch.

Files are checked with `ChunksFolder.FileExists(id + ".bytes")`. A prefix on `CaveLayerManager.Prepare` clears the records when `seed == -1` (fresh caves), and a postfix on the explicit interface method `ISavableSave<CaveLayerManagerSaveData>.Save` writes `layerPrefabs` (a `uint[]`). The log names each of layers 20, 40 and 60 as a trial or a plain cave when that layer is made, `questpc status` says what a layer not made yet will become, and `save wipecaves` resets the decision.

> **Trap: Trial layers change kind across restarts, or leave a seam**
>
> **Cause.** `layerPrefabs` is loaded but never saved, and the cave wipe never clears it.
>
> **Rule.** Record each layer's kind in the save yourself, and let existing layers keep their kind whatever the switch says.
>
> **Check.** Make trials, restart, and confirm `questpc status` reports the recorded layers and the log shows no new decisions.

Spawned layers go into the global chunk, so every client builds every spawned layer at join. A server whose caves reach layer 60 makes each client build all three trials: 6777 GameObjects on a headset. `StaticCaveChunk.HandleLocalPlayer` keeps their renderers off until the local player is inside, which is why this has not shown up as a frame cost (see Performance on Quest (see `quest/performance-on-quest.md`)).

## The headset half: why trials draw black

Restoring trials on the server is not enough. On a headset they drew black, which never showed in the stock game because Quest servers never spawned them.

All three trial prefabs, with their creatures, crystals and chests, are on the headset, built for Android with no lightmaps and no missing assets. They carry no `PlatformObjects` or `PlatformLODController`, so unlike the forest they need no runtime bake. Renderer counts on Quest: Wyrm 425 (372 on `Standard`), Turabada 512 (438), Mini Dungeon 2229 (2087). Lights: 0, 3 and 5. Trials have no lights at all, so they are dark even on PC without a lantern; that is the design, not the bug.

The bug is the shader. About nine in ten trial renderers use Unity's built-in `Standard` (materials such as `MRK_metalWall_m`, `moltenRock_crag_01`, `MRK_core_m`). Alta sets `Shader.globalMaximumLOD = 250` on Android (in `UnityQualitySettingsController.UpdateAndroidSettings`; PC uses `int.MaxValue`). At LOD 250 `Standard` falls to its LOD 150 subshader, and that subshader has no multiview programs: of `Standard`'s 554 programs, the 245 multiview ones are all in the LOD 300 passes. A single-pass stereo headset therefore draws nothing for those renderers. Only 14 materials in the whole headset build use `Standard`; about 50 separate MRK network prefabs (gates, levers, lifts, doors, cores, `MRK Lantern Fire`, `MRK Lantern_01`) share them. Alta's own shaders in the trials (`SimpleStandardAtlasedTexcoord`, `Cheap/SimpleStandard`, `LitVertColor`, `Custom/Caves`, `Detail Fade Start/End`) all have LOD 200 subshaders with multiview programs, so they draw. `AmplifyFeatAlta/Octahedron Impostor` is LOD 300 only and draws nothing, and its textures are placeholders on Quest anyway.

> **Dead end: Raise the shader LOD**
>
> Setting `Shader.globalMaximumLOD` to 300 reaches `Standard`'s multiview programs, but it is global: every Alta shader changes subshader, foliage starts clipping and the headset pays for PBR everywhere. A per-shader `maximumLOD` can only lower the limit. Convert the materials instead.

### The fix as built

A postfix on `StaticCaveChunk.Initialize()` runs when the first trial chunk initializes. When `Shader.globalMaximumLOD < 300`, it converts every loaded opaque `Standard` material in place to `Township Tale/Cheap/SimpleStandard`, using Alta's own conversion recipe:

- Opaque means a render queue below 2450 and none of `_ALPHATEST_ON`, `_ALPHABLEND_ON`, `_ALPHAPREMULTIPLY_ON`. Cutout and transparent `Standard` materials are left alone.
- `_Normal` and `_UseNormal` when the material has a `_BumpMap`.
- `_MetallicMap` and `_UseMetallicMap` when it has a `_MetallicGlossMap`.
- `_AlphaSmooth` and `_UseAlphaSmooth` when it uses `_SMOOTHNESS_TEXTURE_ALBEDO_CHANNEL_A`.
- `_Cull` 2, `_ZWrite` 1, `_SrcBlend` 1, `_DstBlend` 0.

Shaders are found with `Shader.Find`, with a fallback scan of `Resources.FindObjectsOfTypeAll(Material)` for a material that uses the shader. Converting in place, once, is enough: `PrefabManager.PrepareSpawnSetups` loads every network prefab at boot and keeps it, so the first trial's conversion covers every gate and lever that will ever spawn. What is lost is metallic and gloss detail, which is Alta's own cheap look on Quest. When a trial converts materials (normally only the first one), the headset log prints `trial <name> set up: N Standard materials moved to SimpleStandard in M ms (...; K see-through left alone)`, which is the line to look for when checking the fix.

The same reasoning applies to any PC content you bring to a headset: if it uses built-in `Standard`, it will be black. The general shader rules are on Assets on Quest (see `quest/assets-on-quest.md`), and `quest_lint.py` in the porting toolkit (see `porting/toolkit.md`) fails a mod that asks for `Shader.Find("Standard")`.

## The join check: headsets only

A headset without the mod would see black trials, so the server turns such headsets away with a reason. PC players are never asked: they need nothing.

The pattern is shared with [QuestForest](https://github.com/Nyx12012/QuestForest) and [QuestOverworld](https://github.com/Nyx12012/QuestOverworld), and uses only the game's join path:

- The headset half adds a Harmony postfix on `RequestJoinMessage.Serialize(Connection, Stream)` that appends a 32-bit mark when `stream.IsWriting`. This mod's mark is `0x51504331` ("QPC1"). Unmodded servers ignore extra bits because messages are length-prefixed.
- The server half's postfix on the same method reads up to four trailing words while at least 32 bits remain, then calls `stream.BackTrack` to restore the position. Scanning several words lets more than one mod append a mark. The server reads `platformTarget` from the join message (PC 1, Quest 2) and asks only Quest joins for the mark.
- A server join step (`ServerHandler.AddConnectionStep`) refuses an unmodded headset by sending its own `RequestJoinResponse` with code 1000 and a short reason, then failing the join. Code 1000 falls into the client's default branch, which shows `Unknown connection error 1000, please contact support. Error: <reason>` and does not retry. A stock refusal (code 33) retries 24 times and looks like lag.

The full code and the ordering rule between mods are on the forest page, under the join check (see `quest/forest-and-overworld.md`).

## What was proven

**On a local test server**, verified:

- Trials at 20, 40 and 60 appear after `progress generatecaves 60`, on a PC client too.
- Layer records survive a restart (62 layers recorded, no new decisions).
- `save wipecaves` follows the switch. An old vanilla save keeps layer 20 plain and the log says so; after a wipe it becomes the Wyrm Trial.
- Each switch turned off restores simple behaviour.
- The boot line `QuestPCContent 1.0.0 loaded` ends with `(11 of 11 sites hooked)`, and no `FarAwayController` errors appear.
- The release build behaves the same, also on a server running the [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.3 release.

Errors seen that are not the mod's (the same on vanilla 1.5.3 making trials): `MRK Lantern Fire`, `MRK Large Gate`, `MRK Pipe Gate` and `MRK_TeleporterOut` null references in `LogicVector3Receiver.ValueUpdated`; `AltaCoroutine` and Timeline null references; and with `FullCreatures` on, a spawn area logs "Trying to get spawn point at index 27 but it only has 27 points".

**On real headsets**, verified live: a headset without the mod was turned away with the reason, and joined after its player installed the mod from the main-menu Download board. The Wyrm Trial drew correctly: 8 `Standard` materials moved in 24 ms, 2 see-through ones left alone. There was no frame cost: 72 FPS in the Wyrm Trial against 72 at spawn, app time 3.1 ms against 3.4 ms, memory (PSS) 2.45 GB against 2.48 GB. A headset with the mod on a server without it was fine (4 materials converted in 8 ms, nothing else). Peak headset temperature was 37.0 C.

**Not verified live on a headset:** the Turabada Trial and Mini Dungeon, any trial fight, a headset on a real [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.3 server, far-away markers, explosion boulders, and the behaviour of the Spyglass (it renders through a second camera), the Metal Bow firing and the flashlight's light cost.

> **Note: Explosion boulders need no guard**
>
> A filter to keep PC-only boulders off headsets is not needed. Measured on the Quest map, all 10 `Explosion Boulder` objects hold `needsToInstantiate=false` on the server (from the scene's editor-time save), so the server sends no build message to headsets on either library version and there is nothing to double.

## Running it

The mod needs [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.3 or newer on a server started with `/questScene`. [QuestForest](https://github.com/Nyx12012/QuestForest) is optional and only drives the birch `auto` switch. The server half ships as a release zip for the server's `Mods` folder; the headset half ships on the main-menu Download board (see Delivering mods: the board and the catalog (see `quest/mods-board.md`)). The server source is public under MIT; the headset source is not published.

Useful console commands while testing, on a server you control: `progress generatecaves N` makes layers up to N (it replies "Self referencing loop" but works, and needs a long console timeout); `progress repaircaveteleporters N` and `progress fillcaveteleporter <layer> <fuel>` set up the cave teleporters (at layers 9, 19 and on to 59). An item name with a space, such as `"Metal Bow"`, must survive your console client's quoting; see Reaching the console (see `integration/console-transports.md`).

> **Trap: Old PC saves on a Quest-map server**
>
> **Cause.** A PC world and a Quest-map world use the same `Save/Chunks` names, so moving a PC save under a Quest-map server mixes two incompatible scenes.
>
> **Rule.** Move any PC `Save` aside and start the Quest map on a fresh world.
>
> **Check.** The server's save folder holds only chunks written since it first ran `/questScene`.

## What a reader can reuse

- **Per-site transpilers over shared flags.** Swap one flag read for a switchable static call, assert the count, and report per site. It works for any game flag read in many places.
- **Find the features hiding inside a restriction.** Read every reader of a flag before turning it off; two of these sixteen were features headsets depend on.
- **Save what the game forgets to save.** If `Load` reads a field that `Save` never writes, your mod owns that record.
- **Convert `Standard` once, in place.** The game keeps every network prefab loaded, so one pass at first use covers everything that will spawn.

Related pages: Caves, domains and custom worlds (see `systems/caves-domains-islands.md`), Repair and durability (see `systems/repair-and-durability.md`), Smelting, moulds and metals (see `systems/smelting-and-metals.md`), Joining community servers from Quest (see `quest/joining-community-servers.md`) and the Quest trap list (see `quest/quest-traps.md`).


---

# Case study: the forest and the overworld on Quest

File: `quest/forest-and-overworld.md`

Delivering whole scenes to a headset.

The PC overworld has a whole region the Quest map lacks: a seeded procedural forest of birch, ash, redwood and walnut woods with paths, a river, waterfalls, camps and creatures. This case study covers two of our mods that deliver scene content to a headset. [QuestForest](https://github.com/Nyx12012/QuestForest) rebuilds that forest on the Quest map for PC and Quest players together. [QuestOverworld](https://github.com/Nyx12012/QuestOverworld) goes further and lets a headset join a server that runs the PC overworld itself. Both are released. The page covers how the scene and its chunks are delivered, the cache endpoint players must reach, the join check, why unbaked PC content draws wrong on a headset, chunk loading per platform, and what the release build measured.

If you are hosting a forest server and players report "failed join prerequisites" with lag, go straight to [the cache endpoint](#the-web-cache-endpoint-players-must-reach). If you are bringing other PC content to Quest, read PC content on Quest (see `quest/pc-content-on-quest.md`) too.

## What the Quest map is missing

The PC overworld scene (scene index 0, `Overworld Chunked`, PC file `level4`) contains the forest: a `NetworkEntity` carrying `ForestGenerator`, cache name "The Forest". The Quest-map scene (PC copy `level6`, which is what a `/questScene` server loads; the headset's own copy is `level5`, scene name `Overworld Chunked[Q]`) does not. The object is in neither the APK nor the OBB; none of its child object names exist there. Verified by reading the asset files offline.

The code does ship: 131 of the 132 `Alta.Forests` types are in the Quest build (only the `world forest` console module is dropped). On PC the forest is a seeded region east of the Fields, a 15-point outline from x -260 to 1495 and z -928 to 183 (315 chunks, about 1.3 square kilometres), with three entrances, five biomes (Ash, Birch, Bramble, Deadwood, Open Woods), cliffs, a river with a lake and waterfall, bridges, encounter cores, creatures, enemies and buried vegetables.

## Rebuilding the forest from data

The question was whether the forest could be rebuilt from numbers alone, with no meshes, textures or code shipped. An offline study of the game's asset files answered yes:

- **Decode the object.** The forest's setup is 53 components on about 60 GameObjects, about 6 KB. Every component decodes to exactly its stored size using field lists read from the game's assemblies plus Unity's serialization rules. That works on player files, which carry no type trees.
- **Walk the dependency closure.** 704 assets. Already on Quest (all of `resources.assets`, `sharedassets0`, `sharedassets1`): 72 prefab GameObjects, 40 `NetworkPrefab`, 44 `GenerationCore`, 10 `ForestBiome`, 40 `Distribution` plus 9 `GameObjectDistribution`, 64 `StaticEnvironmentPieceInstance`, 9 `PopulationSetup`, the atmosphere set "Overworld" and the pond material `StylizedWater_ForestPonds`.
- **List what is missing.** All from PC `sharedassets4`, the overworld scene's own data: 41 `ForestFillSet`, 9 `SplatPaintSet`, about 270 filter and modifier step objects, the `River` RamSpline prefab and `TOON RIVER WATER` material, the waterfall effect, the "Forest Atmosphere" set, `DepthCheckLocoCheck`, 2 `WwiseRtpcReference`, and the 12 MB `ForestSplat` texture (never read at runtime, so skipped).
- **Check the missing data only points at things Quest has.** It does, and all 21 script classes behind the missing objects exist on Quest. So the mod ships about 200 KB of numbers, curves and references by name.

**Terrain.** The headset terrain equals the PC Quest-scene terrain sample for sample (a 4097 squared heightmap, 4096 x 1000 x 4096 m, same `MasterTerrain_Material`, 2048 squared `SplatControl`). So a PC client on `/questScene` stands on the same ground as a headset, and most of the work can be tested without one. Inside the forest outline the PC overworld is higher (median 242.7 m against 192.3 m) because the forest rewrites heights at generation; outside it, all three scenes are identical. The forest's ground paint goes through `TerrainInfo.Splat`, which copies the material that `MegaSplatTerrainManager.Start` set, so paint lands on Quest too. Verified live on a headset: the forest ground is green.

**Entity ids.** Both scenes hold exactly 4162 embedded scene `NetworkEntity` objects, ids 0 to 4161 with no gaps. The PC forest's ids (4129, atmosphere 4128) belong to other objects in the Quest scene, so a rebuilt forest on the Quest map appends at 4162 and 4163, with hashes 2300 and 64120 (both free in the Quest scene).

## How a scene is delivered: server half and client half

### Scene sync is by index

`NetworkScene.FirstInitialize` calls `UpdateEntityEmbeddedIds`, which sets `EmbeddedId = index`. The server sends one `SceneEntitySync` per index, and the client finishes at `Embedded.Count - 1`. Saved entities match by `Hash` (`DynamicChunkContentManager.LoadSerializeEmbeddedEntity`). So server and client must both append the extra entities to `NetworkScene.Embedded` in the same order, before scene sync:

```csharp
networkScene.Embedded.Add(entity);
entity.EmbeddedId = networkScene.Embedded.Count - 1;
```

A client without the mod has 4162 entities against the server's 4164 and breaks at scene sync. Verified. This one fact drives the whole join design below: every client on a forest server needs the mod, and a client with the mod on a server without it must build nothing.

The build runs in a prefix on `NetworkScene.Initialize(ISocket, Action<string>)`. That method takes only reference types, which matters on Quest (see Harmony on Quest (see `quest/harmony-on-quest.md`)).

### Build under an inactive root, then activate once

Each chunk finds its generator through `ForestChunk` (all 4095 chunks of the Quest scene carry one too) and `ForestGenerator.All`, which is filled in `Awake`. `ForestChunk` reads `ForestGenerator.All` once per chunk and caches `inBounds`. So the generator must be in `All` before the first chunk loads: build the whole tree under an inactive root, set every field, then activate once.

### The server generates, the client downloads

The server picks a seed in `ForestGenerator.InitializeAsServer` when `seed < 0`, saves it (`ForestGeneratorSaveData` version 1) and sends it to each joiner with `SyncSeed` (`EntityMessageType.SpawnSeed`). Generation is server only. On a test server the first boot took 82.6 s (terrain 38 s, 522 chunk caches 44 s); after a restart, about 8 s from caches. The seed survives restarts and caches are reused. Verified over two runs.

The client never generates. It downloads the caches "Forest Nodes The Forest", "Forest Terrain - The Forest", the river nodes and the per-chunk "Forest Static" caches from the server's web server, `http://<join address>:<webserver_port>/cache/` (default port 1761), through `ClientCacheManager`, which tries 3 times over about 4 s and then gives up with null. Cache names carry the server id, and the client's id is the server's own `ServerInfo` from the join response, so they match. Each chunk's static content is then built locally from the seed (`RequestStatic`); creatures and enemies are spawned by the server (`RequestDynamic`).

### Two dead steps the mod brings back

The game has a `ForestGenerator.Bootup` step and a `Connection` step, and in this build nothing registers either: the only callers of `AddBootupStep` are `ServerHandler` and `ServerLifetimePipeline`, and nothing adds a connection step. The mod queues both from a postfix on `ForestGenerator.InitializeAsServer` (`handler.AddBootupStep(...)` and `AddConnectionStep`). The connection step is what pushes the two caches to a joining client. The bootup step also holds joins until the server has finished generating. Verified.

### Keeping sound sets on a headless server

On a headless server `AudioManager.Awake` calls `DisableSound`, which nulls `currentSoundEffectsMapping` and unloads unused assets, and the forest build then fails its sound set look-ups. The server half keeps the needed sets with a prefix on `AudioManager.DisableSound`. The same headless behaviour produces 307 `PlaySound.OnStateEnter` null references on any headless server; those are stock.

## The web cache endpoint players must reach

This is the most common real-world failure, verified from the logs of a public server.

> **Trap: Failed join prerequisites, lag and repeated disconnects on a forest server**
>
> **Cause.** The client cannot reach TCP 1761 `/cache`. The failed download throws inside the forest's connection step, the game's `PlayerDenied` sends "Failed join prerequisites." with `ClientJoinResult.JoinAccepted` (33), and the client retries the whole join up to 24 times. That retry loop is the lag players feel.
>
> **Rule.** Open TCP 1761 on the router and on the host firewall, alongside the game port. A tunnel that carries only the game port cannot serve a forest server.
>
> **Check.** `http://<ip>:1761/cache/x` from outside your network returns an EmbedIO "404 - Not Found / File does not exist" page when the port is open, and times out when it is closed.

The log lines that confirm it: on the server, `returned cache result for Forest ... Success : False` and `Player failed to download cache`; on the client, `Error downloading ... Download failed.`

A port set that worked for a public Quest-map host: UDP 1757 (game), TCP 1761 (web server and `/cache`), TCP 1762 ([TavernLib](https://github.com/ModdingTavern/TavernLib) handshake and ping), and UDP 1759 only with [TavernVoice](https://github.com/Nyx12012/TavernVoice). 1760 is [TavernLib](https://github.com/ModdingTavern/TavernLib)'s WebSocket console and stays closed to the public; 1758 is an old unused game port. The full list is on Network ports (see `reference/ports.md`), and the join failure order is on Join triage (see `hosting/join-triage.md`).

A healthy join in a client log from a busy live server (about 20 players, 36 server mods) shows no unresolved assets and generation ready in 7 to 9 s, or 96 s on the very first join because of the cache download. A client that sits in a join loop instead, 24 sockets about 105 s apart, points at one of two things. Either 1761 is unreachable, or the server's first generation is stuck or failing, because the bootup step holds joins until generation finishes. The second cause is read from the code and has not been seen live. The server log tells the two apart.

The forest's own step gives no clear refusal for an unreachable 1761. One with its own text, code 1000, naming the port and with no retry would be clearer. It is not built.

> **Trap: A Quest-map server never shows on the headset board**
>
> **Cause.** The headset board lists only password-less servers whose listing row says `quest: true`, which needs [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.3 or newer. [TavernLib](https://github.com/ModdingTavern/TavernLib)'s listing heartbeat gives up for good if its first ping fails at boot (6 s timeout), so the server stays unlisted until a restart. The community list also answers HTTP 429 (`too many listings from this address`) to a new listing token from a host that already runs many servers, and [TavernLib](https://github.com/ModdingTavern/TavernLib) does not log that reply.
>
> **Rule.** Run [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.3 or newer with no password, restart a server that booted while the list was unreachable, and reuse one listing token across the test servers on one host.
>
> **Check.** The list's `/servers/quest` endpoint shows your server with `quest: true`.

## The join check

Since every client needs the mod, the server tells a client without it why it cannot join, instead of letting it break at scene sync. The pattern uses only the game's own join path and changes nothing in the protocol. [QuestPCContent](https://github.com/Nyx12012/QuestPCContent) and [QuestOverworld](https://github.com/Nyx12012/QuestOverworld) use the same pattern with their own marks.

**The mark.** A Harmony postfix on `RequestJoinMessage.Serialize(Connection, Stream)` (a class) appends a 32-bit word when the client writes the request. On the server the same postfix reads it if at least 32 bits remain, then rewinds so nothing else sees a change:

```csharp
public static void SerializePostfix(Connection connection, Stream stream)
{
    if (stream.IsWriting) { uint mark = Magic; stream.SerializeUnsignedInt(ref mark); return; }
    if ((long)stream.TotalByteCount * 8 - stream.BitIndex < 32) return;
    uint seen = 0;
    stream.SerializeUnsignedInt(ref seen);
    stream.BackTrack(32);
    if (seen == Magic) lock (modded) modded.Add(connection);
}
```

Unmodded servers ignore the extra bits because messages are length-prefixed. Marks in use: [QuestForest](https://github.com/Nyx12012/QuestForest) `0x51465231` ("QFR1"), [QuestOverworld](https://github.com/Nyx12012/QuestOverworld) `0x514F5731` ("QOW1"), [QuestPCContent](https://github.com/Nyx12012/QuestPCContent) `0x51504331` ("QPC1").

> **Rule: QuestForest's mark must be written first**
>
> [QuestForest](https://github.com/Nyx12012/QuestForest) 1.0.0 reads only the first trailing word. [QuestOverworld](https://github.com/Nyx12012/QuestOverworld) and [QuestPCContent](https://github.com/Nyx12012/QuestPCContent) scan up to 8 and 4 trailing words, and register their client postfix with Harmony priority Last so their marks are written after [QuestForest](https://github.com/Nyx12012/QuestForest)'s. A new mod that appends a mark should scan, and should write after these.

**The step.** The server adds a connection step with `ServerHandler.AddConnectionStep(new ServerHandler.ConnectionStep(Step))`, before the forest's own step. A modded client gets a status line that doubles as the server's announcement, `QuestForest: this server runs the Forest`, and a 300 ms wait. An unmodded client gets the reason as a status line, then after 2.5 s the server sends its own refusal and fails the join:

```csharp
connection.Send(null, MessageType.RequestJoinResponse, delegate(Connection c, Stream s)
{
    bool allowed = false; bool prerequisites = false; int code = 1000;
    s.SerializeBool(ref allowed); s.SerializeBool(ref prerequisites);
    s.SerializeInteger(ref code); s.SerializeString(ref text);
});
connection.FlushPacketManagers();
await Task.Delay(500);
throw new InvalidOperationException("QuestForest: the player has no QuestForest");
```

Code 1000 hits the client's default branch: it shows `Unknown connection error 1000, please contact support. Error: <reason>` and does not retry. Stock refusals use code 33 and retry 24 times. Verified on a local test server and live. The first reason text ran off a 1280x720 window, so 1.0.0 shortened it to `This server needs the QuestForest mod. PC: get it from the Discord. Quest: Download mods board.`

**The client side.** A postfix on `JoinServerPipeline.ConnectionSequence(Connection, Stream)` reads `lastPrerequisiteMessage`; if it starts with `QuestForest:`, the client knows the server has the forest. A prefix on `JoinServerPipeline.ConnectionApprovedByServer(Connection)` resets the flag for each join. The `NetworkScene.Initialize` prefix builds nothing unless the server announced itself, so a client with the mod on a server without it builds and costs nothing. Verified.

The step exists only when the forest is built (the Quest map), so a [QuestForest](https://github.com/Nyx12012/QuestForest) server on another scene refuses nobody. `forest status` counts "N let in with [QuestForest](https://github.com/Nyx12012/QuestForest), M turned away without it".

> **Trap: A PC client on a Quest-map server sits on the loading screen**
>
> **Cause.** A PC client joining a `/questScene` server must load the Quest scene too, which needs `/questScene` on its own command line.
>
> **Rule.** [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) adds it from the handshake's `quest_scene_required`. Any test client you start yourself must add it as well.
>
> **Check.** The client log shows the Quest-map scene loading, not the PC overworld.

## Building on the headset, and why it drew wrong

The server half and the PC half can be proven with a PC client on `/questScene`. The faults below show only on a headset, and every finding is verified live on one.

### Constructing objects on Quest

The PC filler built about 270 `[Serializable]` filter objects with reflection. On Quest that path constructs game types, IL2CPP arrays and lists, and constructing a game type from a Quest mod can end the process natively with no managed exception. The headset build instead fills objects through Unity's own serializer:

- Allowed constructions: `new GameObject`, `AddComponent(Il2CppSystem.Type)`, `ScriptableObject.CreateInstance(Il2CppSystem.Type)`, plain value types, and `Object.Instantiate` followed by `TryCast`.
- `JsonUtility.FromJsonOverwrite` is stripped on Quest (no native body). The native icall `FromJsonInternal(string, object, Type)` was kept, so the mod calls `JsonUtility.FromJsonInternal(body, target, target.GetIl2CppType())` itself. Engine types such as `Transform` and `MeshRenderer` cannot be overwritten from JSON outside the editor on either platform, so those stay hand-set.
- Player-build references in that JSON are `{"m_FileID":<instanceID>,"m_PathID":0}`, never the editor's `{"instanceID":n}`. The editor form matches nothing: with it, 385 references silently resolved to the wrong objects. Curves, `LayerMask` and enums have their own exact formats; on PC the method was proven on 363 scripted objects and 2,303 values with no mismatches.

The general rules are on IL2CPP rules for this game (see `quest/il2cpp-rules.md`); the offline IL audit that catches forbidden constructions is `quest_lint.py` and `membercheck` in the porting toolkit (see `porting/toolkit.md`).

### A 16 s build and 73 unresolved assets

**Build time.** The forest first took 16.4 s to build on the headset. The cause was `AccessTools.TypeByName`, which scans every loaded type (about 160 ms a call over 32,780 proxy types), run once for each of 78 types. A map built from `GetTypes()` on every assembly took 8.9 s and then crashed outright: two Unity module proxies on the headset (`UnityEngine.VirtualTexturingModule`, `UnityEngine.UIElementsModule`) throw a plain `TypeLoadException` from `GetTypes()`. The fix asks each assembly for one name, caches the answer per name, and skips assemblies that throw:

```csharp
foreach (Assembly a in assemblies)
{
    Type t;
    try { t = a.GetType(fullName, false); }
    catch (Exception) { failed.Add(a.GetName().Name); continue; }
    if (t != null) return t;
}
```

Type look-ups dropped to 104 ms and the whole build to about 2.6 s.

**Unresolved assets.** [Il2CppInterop](https://github.com/BepInEx/Il2CppInterop) turns every field into a property of the same name, so a game class with a field called `gameObject` or `transform` hides `Component.gameObject`. `StaticEnvironmentPieceInstance` has private `gameObject` and `transform` cache fields that are null on a prefab. The fix is `((Component)piece.Prefab).gameObject`, and the offline check now fails any call to such a hidden getter.

### White cards, double meshes and white triangles

**Foliage drawn as whole cards.** Alta sets `Shader.globalMaximumLOD = 250` on Android. `Township Tale/WindFoliage` and `NO Wind Foliage` only `discard` (alpha clip) in their LOD 300 subshader; the LOD 200 pass the headset runs instead writes the cut as alpha (`SV_Target0.w = sign(tex.a * _Color.a - _Cutoff)`) with `Blend [_SrcBlend] [_DstBlend]` and alpha-to-mask off. With One/Zero blending the whole card draws, and transparent texels show white or black. With SrcAlpha (5) and OneMinusSrcAlpha (10), the -1 clamps to 0 in the eye buffer and the pass cuts exactly at `_Cutoff`. Every Quest-native foliage material is One/Zero because Quest content was modelled to look right drawn whole; the forest's PC-only plants are cards. The fix copies each foliage material for the headset:

```csharp
Object o = Object.Instantiate(m);
Material c = o.TryCast<Material>();
c.hideFlags = HideFlags.DontUnloadUnusedAsset;
c.SetFloat("_SrcBlend", 5f);
c.SetFloat("_DstBlend", 10f);
c.renderQueue = Math.Max(queue, 2501);
```

Ruled out along the way: stripped shader variants, MSAA, texture alpha, a runtime material swap, PC against Quest material differences.

**Double meshes.** Alta bakes platform content at build time, for scenes only (`BuildRendererBakeable.BakeBuildBakeables`: `PlatformObjects` switches off the other platform's group, `PlatformLODController` keeps the platform's LOD range, bushes get Android `minLOD 1, maxLOD 2` so no LOD0 and no impostor). `StaticEnvironmentPiece.Spawn` is a plain Instantiate, so forest pieces arrive unbaked and the headset drew the Windows and Android meshes together. Quest scenes hold 0 `PlatformObjects`; 786 remain in Quest resources and addressable files. The runtime bake path was checked safe: every method on it has code in the Quest dump. The path is `BreakPrefabRecursively` (empty in a player build), then every `IBuildRendererBakeable` in the children, sorted, gets `Bake(false)`, then `Clean()`, then `PostBake`. The mod calls `BuildRendererBakeable.BakeBuildBakeables(go, false)` on each spawned piece. Bakeable types seen: `PlatformObjects`, `PlatformLODController`, `PlatformLODModifier`, `PlatformMeshController`, `LocomotionModifier`, `TextRenderer`, `TreeAttachment`.

**Impostors.** All 36 impostor textures on Quest are 4x4 Alpha8 placeholders (512 to 2048 px DXT5 on PC). Quest content never draws an impostor because the bake drops that LOD, but an unbaked forest piece does. The mod disables renderers whose shader name starts with `AmplifyFeatAlta/Octahedron Impostor` on forest pieces.

### The four instruction types

Hooking only `SpawnInstruction` left set pieces unbaked with white triangles: camps and towers, waterfalls, wells, bridges, river junctions. The forest spawns through four instruction types, all with the `ForestGenerator` as context and the whole hierarchy built before `Execute` returns:

- `SpawnInstruction`: pieces.
- `ForestGCoreInstruction` and `RiverGCoreInstruction`: `Object.Instantiate` a `GenerationCore`, then `Generate`.
- `SplineInstruction`: `BezierSpline.Create` plus `AddDisplay` (bridges).

The headset build postfixes all four `Execute` methods, takes the result's GameObject, skips repeats by instance id, bakes, converts materials and disables impostors. Only the forest runs instruction sets; cave displays spawn pieces through `BasicObjectDisplay.Process` instead. With all four hooked, everything draws correctly.

Waterfall foam is left out: its two ParticleSystems are native data, not fields, and are logged as `left out`. River and waterfall water render with the stand-in `StylizedWater_ForestPonds`, and the river's 223 trigger boxes make it swimmable.

> **Trap: A failed build leaves a half-loaded world**
>
> **Cause.** The build runs inside scene initialization. One uncaught null reference in one look-up means no forest and no terrain.
>
> **Rule.** Catch and name failures per look-up, and log a breadcrumb before each risky first call so a native exit names its stage.
>
> **Check.** The headset log names every unresolved asset and ends with a ready line.

The breadcrumb technique (a tagged logcat line before the first `new GameObject`, `AddComponent`, `CreateInstance` and `FromJsonInternal` of each type, about 150 lines) is on Headset operations with adb (see `quest/headset-operations.md`).

## Chunk loading per platform, and blank ground

After the forest drew correctly, a walking headset player still saw blank ground ahead. The cause is on the server: `PlayerChunkManager.SetLoader` picks a chunk loader per player platform.

- PC players get `NormalChunkLoader`: static content 3 chunks out (`StreamingSettings.staticChunkLoadRadius`, scaled by the console's `quality static-load-x`). They get no feet-first spawn sort: `ChunkSync` is Quest only.
- Quest players get `OptimisedChunkLoader`: only chunks that a 20 x 20 x 20 m box (`StreamingSettings.loadBounds`) touches, kept until they leave a 50 x 30 x 50 m box (`unloadBounds`).

Overworld chunks are 64 m, so a headset player's next chunk starts loading about 10 m before they reach it, and its forest content then has to download from port 1761, execute at 10 instructions a frame and bake. The client cannot change what it is sent. `StreamingSettings.LoadBounds` and `UnloadBounds` have public setters the game never calls, so the fix is server side.

[QuestForest](https://github.com/Nyx12012/QuestForest)'s `Reach` part patches `OptimisedChunkLoader`'s `GetChunksToLoad` with a prefix and postfix. While the player stands inside any generator's bounds plus half the box, the bounds become the larger of 100 m and 160 m and Alta's values (Alta's height kept), and the postfix puts them back:

```csharp
__state = new Vector3[] { s.LoadBounds, s.UnloadBounds };
s.LoadBounds = new Vector3(Math.Max(Load, s.LoadBounds.x), s.LoadBounds.y, Math.Max(Load, s.LoadBounds.z));
```

Preferences `[QuestForest] HeadsetLoadMetres` (default 100) and `HeadsetUnloadMetres` (160); console `forest headset-reach <load> <unload>` clamps load to 20 to 400 and unload to 50 to 600 and at least load plus 20. It applies in the forest only; the rest of the map keeps Alta's box. Expect up to 9 chunks around a headset in the forest instead of 1 to 4.

> **Trap: A join with platform PC|Quest never finishes loading**
>
> **Cause.** `SetLoader` switches on exactly PC (normal loader) or exactly Quest (optimised loader). The combined value 3 gets no loader at all, and `LoadFromPosition` throws a null reference.
>
> **Rule.** A join declares exactly one platform, PC or Quest.
>
> **Check.** Verified on a local test server: PC|Quest sticks on loading every time.

## QuestForest 1.0.0 as shipped

The mod needs the same DLL on the server and on PC players, and the headset build on Quest players. The server runs the Quest map (`/questScene`) and [TavernLib](https://github.com/ModdingTavern/TavernLib); PC players use [MelonLoader](https://github.com/LavaGang/MelonLoader), headsets [LemonLoader](https://github.com/LemonLoader/MelonLoader).

- **Data.** `data/forest-p1.json`, about 200 KB, read from the PC overworld: object setup, numbers, curves and references by name, 505 objects (53 scene components, 134 scene objects and transforms, 308 presets, the river and foam prefabs, 162 outside assets). The exporter proves every object re-encodes to its original bytes.
- **Server and PC parts.** `Builder` (prefix on `NetworkScene.Initialize`), `Sounds.Keep` (prefix on `AudioManager.DisableSound`), the `ForestGenerator.InitializeAsServer` postfix that queues the bootup and join steps, `Reach`, `Gate` (the join check) and `Bake` (the PC client bakes too; the server never does).
- **Headset parts.** The builder through `JsonUtility`, `Gate`, and `Platform` (bake and materials).
- **Spread bakes.** A result with more than 24 platform parts is baked holder by holder (deepest first), then its renderers 64 at a time, all within 3 ms a frame. The PC client bakes as well, keeping the Windows groups and impostors and skipping headset materials.
- **Console.** `forest status`, `forest entrance <players> <0|1|2>`, `forest headset-reach <load m> <unload m>`. The game's own `world forest list|info|teleport` still works on a PC server.

Release build, verified live on a headset: built in 2556 ms, ready 1.8 s after the seed, `headset setup: 2429 pieces (3559 platform parts, 8 spread over frames) in 1003 ms, slowest frame 51 ms; 22 headset materials; 634 impostors off`, no errors from the mod. No blank ground and no stutter reported. A PC client on a local test server held 88.5 FPS in the forest. The headset frame numbers are on Performance on Quest (see `quest/performance-on-quest.md`).

Errors seen in every run that come from the game's own code: an atmosphere null reference once per forest entry (`ForestDefinedAtmosphere.UpdateAtmosphere` through `AtmosphereManager.SetBackGroundAudioSet` to `SetupNewMainAudio` with a null `SecondaryAudio`; it recovers next update); `WoodcutTree.Sync` null references on `Tree(Clone)` (a sync names a model entity the client does not have yet); "unofficially destroyed" pieces (`Crater Gcore Dynamic`, `woodcut_pillarTop`) when chunks unload around a fast-moving player; `WoodcutTreeBaker.RegenerateLod0` once; two `ChunkPrefabPointer` misses for chunk 32-32. These have not been proven stock on the PC overworld itself.

> **Dead end: Letting unmodded clients into a forest server**
>
> Per-client scene lists, or spawning the forest entities at runtime so clients without the mod stay in step, were considered and dropped. An unmodded client would also stand on stock terrain the server has reshaped. The answer is that every client needs the mod and is told so.

## QuestOverworld: a headset on a PC-overworld server

The next question was the reverse: can a Quest player join a normal PC server running scene 0? The answer is a small server mod and a headset mod, and nothing for PC players.

### What the headset already has

Compared offline, verified: the headset's `level5` equals PC `level6` exactly (4162 embedded entities by id, hash, name and components; every one of 4108 chunks' pointer lists). Against PC `level4`, streamed chunk content is identical in all 4096 overworld chunks and 12 location chunks; embedded entities are the same 4162, with 4156 matching by hash in another order (most shifted by 2); and the 1348 `NetworkPrefab` hashes are the same set.

What differs:

- Ids 4146, 4147, 4157 and 4158 (Tower Teleporter Save Manager, Teleport Network Messenger, Respawn Manager, Beacon View Controller) are the same objects with different hashes on the headset. The pairs, `level4` hash first, are 3372 and 32960, 63452 and 50894, 49932 and 38132, 37006 and 11054.
- `Forest` (4129) and `Forest Atmosphere Area` (4128) are missing on the headset.
- Debug Package Manager (headset 4101) and Faraway Players Controller (4125) exist only on the headset.
- Chunks `OverworldChunk 32-32` and `32-33` skip static content on the headset only. A `level4` server loads their colliders, so a headset would hit invisible walls.
- Placed Table (8520), Hanging Loot Sack (49658) and Send Post (53190) differ in embedded children, the same on every mixed Quest-scene server. Client-only differences (ambience, pond particles, holiday boards, an inactive cave blocker) stay.

### Headset half

Before `NetworkScene.Initialize`, the headset validates a row table against the live scene (count 4162 and a hash per kept row). On any mismatch it changes nothing and logs `this join will desync`. Otherwise it builds the forest with [QuestForest](https://github.com/Nyx12012/QuestForest)'s builder and data, rebuilds `NetworkScene.Embedded` in `level4`'s order by setting `list[i]` and `EmbeddedId = i`, gives the four managers `level4`'s hashes, leaves the two headset-only entities out of the list, and sets `isSkippingStaticContent = false` on chunks 32-32 and 32-33. The row table is a text file embedded in the DLL (lines `source`, then `row <id> <hash> <questId|-> <questHash|-> <by>`, where `by` is build, hash or path, plus `headset` and `unskip` lines), generated offline and checked dense and consistent at load. Everything waits for the server's marker.

### Server half (only on `Overworld Chunked`)

1. **Listing.** A postfix on [TavernLib](https://github.com/ModdingTavern/TavernLib)'s `TavernLib.Backend.Server.ServerListingPayload.FromConfig` sets the private backing field `<Quest>k__BackingField` true (unless it is a tutorial server or already true), so the community server list shows the server on the headset board while the 1762 handshake stays honest and PC launchers still load the PC map. Setting `[QuestOverworld] ListForHeadsets`, default true. This needs [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.3 or newer; older versions send no `quest` field.
2. **Platform gate.** The game's `ServerPlayerConnectionHandlerOld.CheckIfPlayerIsAllowed` refuses Quest on non-Quest-scene servers ("Server is not allowing connections of target: Quest"). A prefix on `CheckIfPlayerIsAllowed` and `CheckIfPlayerIsAllowedCustom` (sixth parameter `platformTarget`) ORs in PC when the server is on the overworld and the target is Quest only.
3. **Join check** as above, detecting headsets by `PlayerMode` 40 (`MetaQuest`). PC players without the mod are let in untouched.

> **Trap: Setting the Quest bit on the server's own target**
>
> **Cause.** The same `Target` bit that admits Quest players also turns on the game's simple-server rules for everyone.
>
> **Rule.** Widen the platform check per join; never set bit 2 on the server's `Target` to let headsets in.
>
> **Check.** PC content (trials, Metal Bow, gem alloys) is still present after a headset joins.

What a headset can join is decided by its server board before the game's own check is ever reached: the board shows only password-less servers that the community list marks `quest: true`. That is why the listing flag is the lever the server half pulls. A PC-overworld server with a password, or one that is not on the community list, cannot be joined from a headset this way. More on Joining community servers from Quest (see `quest/joining-community-servers.md`).

A PC overworld server is not a simple server, so headsets there get PC rules: trials (black unless the headset has [QuestPCContent](https://github.com/Nyx12012/QuestPCContent)'s headset half, which works on any server), PC loot and recipe pages, full creature caps, no far-away player markers, no explosion boulders. The server already picks the Quest chunk loader per player platform.

### Results

Verified on a local test server: scene rebuilt in 3.1 s with 4162 ids, forest at 4128 and 4129, both chunks unskipped, forest generated from the server's caches. A join arriving as a headset was let in and the platform check widened, a headset join without the mod was turned away, a PC player without the mod was let in untouched, and on a [QuestForest](https://github.com/Nyx12012/QuestForest) server [QuestOverworld](https://github.com/Nyx12012/QuestOverworld) stayed out of the way while the forest mod built.

Verified live on a headset: join, walk, framerate and the forest entrance all good, with 4 Quest-platform joins let past the PC-only target check.

Not measured: the headset's frame cost with a full PC population plus the forest. Tutorial and custom scenes need their own scene comparison.

## Two smaller traps

`RamSpline` requires a `MeshFilter`, so it already made one, and a following `AddComponent(MeshFilter)` returns null. Reuse an unclaimed component of the right type before adding one, tracked by instance id. And in the exporter, walking Python sets gave different assets per run: sort.

## Reusable lessons

- **Scene sync is by index.** Append extra entities in the same order on both sides, and make the server refuse any client that would not.
- **Bring back dead steps.** If the game has a bootup or connection step nothing registers, queue it yourself from the owning object's server initialization.
- **Ship data, not assets.** If every missing object points only at assets the headset already has, a few hundred KB of JSON rebuilds a region.
- **Unbaked content needs the bake.** Anything spawned by plain Instantiate on Quest carries both platforms' meshes until you call `BuildRendererBakeable.BakeBuildBakeables`.
- **Headset streaming is a server decision.** Widen `StreamingSettings` bounds for the area that needs it, and restore them after.
- **Refuse with code 1000.** A refusal the client does not retry is clearer than any lag.

Related: Worlds and scenes (see `systems/worlds-and-scenes.md`), The chunk grid (see `server/chunks.md`), Designing a two-sided mod (see `server/two-sided-mods.md`), Testing Quest mods (see `quest/testing-quest-mods.md`), Quest trap list (see `quest/quest-traps.md`).


---

# Performance on Quest

File: `quest/performance-on-quest.md`

What costs frames on a headset and the fixes that worked.

A Quest headset gives a mod far less room than a PC: a mobile GPU, a fixed refresh rate it must hold (72 Hz on the runs below, 90 on some), and a game that already uses most of the frame. This page collects what we have actually measured on headsets while porting and building Quest mods, what turned out to cost frames, and the fixes that moved the numbers. Most of it comes from two pieces of work: a lag pass on a mod that draws worn items on players, and the forest rebuild. The rest comes from other ports.

The short version: in every case we measured, the cost was CPU work done on the main thread at the wrong time (whole-scene searches, one-off decoding and baking on a single frame, chunk streaming), not drawing. Measure before you fix; the obvious suspect was wrong more than once. PC-side graphics levers are on Graphics levers and performance (see `client/graphics-and-performance.md`), and server frame time on Server performance (see `hosting/server-performance.md`).

## How to measure on a headset

You need numbers from the headset itself; a PC stand-in shows logic cost, not headset cost.

**Frame rate and frame time.** The headset's runtime writes `VrApi` lines to logcat: FPS, app time in ms, combined CPU and GPU time in ms, CPU and GPU clock levels, and stale frames (frames the compositor had to reuse because the app was late). Stale frames are the number that matches what a player calls "lag" or "stutter". Capture them to a file while you play, for example with standard adb filtering:

```powershell
adb logcat -v time -s VrApi:* > vrapi.txt
```

**Memory.** `adb shell dumpsys meminfo com.Alta.ATownshipTale` gives PSS. We sampled it every 15 s into a diagnostics folder alongside the VrApi capture. The game sits around 2.35 to 2.6 GB in our runs; Horizon's per-app limit is about 6.5 GB.

**Your own sections.** Add timers to your mod that print one line per 10 s per section (total ms, worst single call, call count), and only when a hidden debug setting such as `perf = on` is set. Then you can compare sections between builds instead of guessing. The per-section numbers below come from exactly that.

**Always compare against a baseline.** Record the same minute without your mod (or with the old build), in the same place, doing the same thing. Several of our runs had stale frames that followed movement speed, which is chunk streaming and would be there with or without a mod.

**Prove your starting point.** If the source you are about to fix was rebuilt from a decompile, prove the rebuild before you change anything. Build it and compare it with the original: references, target and every embedded resource must match byte for byte, and the decompile diff of the two must be compiler noise, read hunk by hunk. The Quest member checker and `port_check.py` must give the same verdict for both. After that, every later diff is your fix and nothing else.

> **Trap: Logcat lines are gone when you look for them**
>
> **Cause.** Logcat is a ring buffer and rolls over in minutes; a VrApi count taken with the game closed is always 0.
>
> **Rule.** Start the capture to a file before the run and stop it after; never count from the live buffer later.
>
> **Check.** The capture file has VrApi lines spanning the whole run.

> **Trap: Today's MelonLoader logs vanish on relaunch**
>
> **Cause.** [LemonLoader](https://github.com/LemonLoader/MelonLoader) deletes logs by a date sort that puts `26-11-11` before `26-11-5`, so a relaunch can remove the run you just did.
>
> **Rule.** Pull `Latest.log` before relaunching the game.
>
> **Check.** The pulled log's first lines show the start time of the run you meant.

The commands for pulling logs and files are on Headset operations with adb (see `quest/headset-operations.md`); the wider test method is on Testing Quest mods (see `quest/testing-quest-mods.md`).

## Whole-scene searches are the big one

A Quest mod that tracks worn items and draws them on players stuttered on headsets. The lag pass on it measured first and fixed by measured cost. Verified on a local test server and live in a headset A/B run.

On a long-played world with about 567,000 loaded objects, each `FindObjectsOfType` or `Resources.FindObjectsOfTypeAll` call costs about 10 to 12 ms, however few objects it finds. The Quest build of the mod made three of them on timers:

| Call in the Quest DLL | How often | Cost | Found |
|---|---|---|---|
| `FindObjectsOfType<Pickup>` | every 2 s | 10.2 ms | 200 |
| `Resources.FindObjectsOfTypeAll<QuickAccessMenuController>` | every 1 s | 11.5 ms | 6 |
| `FindObjectsOfType<Player>` | every 1 s | 10.2 ms | 1 |
| `Player.AllPlayers` (the game's own list) | | under 0.001 ms | 1 |

The server half did the pickup scan every 0.5 s: 11.8 ms each, 233.5 ms of the 236.9 ms its stats section cost per 10 s, and about 20 frames over 14 ms every 10 s. The scan walked about 200 pickups to find the 16 the mod cared about; refreshing those 16 cost about 0.2 ms. These numbers come from 10 minute soaks with one player wearing a full set of 8 pieces and 16 loose pieces on the ground.

The fixes replace each search with a hook on creation or a list the game already keeps:

- **Pickups:** a postfix on `SpawnManager.SpawnLocal`, which every spawn goes through (`ServerSpawnManager.SpawnInternal`, including saved chunk objects through `SavedDynamicObject.Spawn` and `DynamicChunkContentManager`, and `ClientSpawnManager.SpawnAsClient` on clients). One seed scan when the join gate opens, then nothing.
- **Wheel controllers:** a postfix on `QuickAccessMenuController.InitializeControllerExtension`, where the game makes these once per spawn.
- **Players:** `Player.AllPlayers`, filled in `Player.Initialize` and emptied in `OnDestroy`. Its `HashSet<IPlayer>` enumerator has code in the Quest build.
- **Per-pickup caches:** renderers, rigidbody and material part cached once per tracked pickup instead of `GetComponentsInChildren<Renderer>` and `GetComponent` every pass; a reflection result cached per material instead of `GetField` plus `GetProperty` on every call.

The pickup tracker, as a minimal sketch (`IsMine` stands for the mod's own test of a prefab hash):

```csharp
static readonly Dictionary<int, Pickup> Tracked = new Dictionary<int, Pickup>();

static void Spawned(uint prefabHash, NetworkEntity __result)
{
    if (__result == null || !IsMine(prefabHash)) return;
    Pickup p = __result.GetComponent<Pickup>();
    if (p != null) Tracked[__result.GetInstanceID()] = p;
}
```

It is installed with `harmony.Patch(AccessTools.Method(typeof(SpawnManager), "SpawnLocal"), null, new HarmonyMethod(typeof(Tracker), "Spawned"))`. If the method is missing, log a warning and fall back to the scene scan. On Quest the same proxy-safe forms apply: `GetComponent(Il2CppType.Of<Pickup>())` and `TryCast`, with identity by `Pointer`. Saved objects arrive through the hook too: on a local test server the tracker held 57 pieces before a server restart and 57 after, with no new spawns.

The Quest build gained two self-checks: if the spawn hook has delivered nothing by the end of the join scan, or no wheel controller is known, it falls back to the original scan. Those can only be exercised on a headset.

Results for the server half on a local test server, same world and settings: frames over 14 ms per 10 s went from 20.7 to 1.3, the median worst frame per window from 30.4 ms to 15.7 ms, and the mod's stats section from 236.9 ms to 1.5 ms per 10 s, with the same work done.

Results on the headset, A/B with two players wearing full sets, per 10 s:

| | Before | After |
|---|---|---|
| VrApi mean FPS (of 72) | 69.8 | 72.0 |
| Stale frames | 3.1 a second | 0.6 a second |
| Wheel search | 167.0 ms (worst 48.0) | 4.1 ms |
| Drawing other players' worn items | 111.2 ms | 0.6 ms |
| Stats, of which the search | 70.8 / 56.2 ms | 3.4 / 0.3 ms |
| All drawing | 200.1 ms | 89.1 ms |
| Hand logic | 114.8 ms | 75.2 ms |

The player felt both halves of the A/B run as smooth; the numbers show the difference.

> **Rule: Never search the scene on a timer**
>
> Hook the place the game creates the thing (a spawn postfix, a controller init postfix) or use a list the game keeps. A search that costs nothing on a test world costs 10 ms or more on a world people have played for months.

## Debug builds

A Debug build carries `DebuggableAttribute` with the value 0x107, which turns off JIT optimisation under .NET 8. One mod's texture code ran 2.5 times faster built Release, measured on PC under .NET 8: 95 to 110 ms Debug against 36 to 43 ms Release for all 16 textures, and one 2048 px texture alone 39 to 51 ms against 13 to 14 ms. The gain on the headset's runtime (see [Garbage and threads](#garbage-and-threads)) was not measured separately.

> **Trap: A Debug build shipped to headsets**
>
> **Cause.** `DebuggableAttribute` 0x107 disables JIT optimisation.
>
> **Rule.** Build Release for anything that leaves your desk.
>
> **Check.** Inspect the built DLL's assembly attributes; a Release build has no `DisableOptimizations` flag.

## One-off work on a single frame

A cost that happens once still matters if it all lands on one frame.

**Texture decoding.** One Quest mod with a large embedded texture pack decoded DXT textures on the CPU (decode, halve to 512, build mips), on the main thread, at the first sight of each material. The fix decodes at build time: a bake step writes textures the headset can upload directly, every baked texture byte-equal to the headset's own decode, uploaded from pinned memory with `LoadRawTextureData(IntPtr, int)` and a fallback copy through `Il2CppStructArray<byte>`. The DLL shrank from 59.7 MB to 45.9 MB and the embedded pack from 44.5 MB to 30.7 MB.

**The join freeze.** That mod froze the headset for about 10.7 s, one frame, when the server announced it ran the mod (10.5 s before the texture fix, 10.8 s after). Baking the textures did not cut it: the freeze is the pack load itself, which still sits on the join frame. The forest had a similar freeze, 16 s at join with the frame rate down to 16, which was the type look-up problem below.

**Runtime baking.** The forest bakes platform content at spawn on the headset (see the forest case study (see `quest/forest-and-overworld.md`)). Unspread, the biggest single-frame bakes were 127 ms (a camp), 55 ms (a tower crossroad) and 33 ms (a chute). The release build bakes any result with more than 24 platform parts holder by holder, deepest first, then its renderers 64 at a time, all within a 3 ms budget a frame. After that the slowest frame in the whole setup was 51 ms (2429 pieces, 3559 platform parts, 8 results spread over frames, 1003 ms in total).

**Type look-ups.** Resolving 78 game types with `AccessTools.TypeByName` cost about 160 ms each on the headset (it scans every one of about 32,780 proxy types): 16.4 s of build. Asking each loaded assembly for the one name with `Assembly.GetType(name, false)`, caching per name and skipping assemblies that throw, took 104 ms in total. Do not build a map from `GetTypes()` instead: it took 8.9 s and then crashed, because two Unity module proxies throw `TypeLoadException` from it.

> **Rule: Spread one-off work across frames**
>
> Give big setup work a per-frame budget (the forest uses 3 ms) and a queue. Decode, bake and convert ahead of time where you can, and never resolve types by scanning.

## Calls into the game cost more than they look

Every call from a Quest mod into a game or Unity member crosses from managed code into native code through [Il2CppInterop](https://github.com/BepInEx/Il2CppInterop). One call is cheap; thousands per frame are not. `port_check.py` in the porting toolkit (see `porting/toolkit.md`) flags every per-frame callback (`OnUpdate`, `OnFixedUpdate`, `OnLateUpdate`, `OnGUI`, and `Update`-style methods on injected components) as a risk for this reason.

What worked:

- **Keep hot loops in plain math.** Code that poses many pieces every frame can run the same on PC and Quest if it works over flat arrays, with plain float math instead of Unity calls in its loops.
- **Avoid strings in hot paths.** A palette compare that built strings made 33 allocations (2 per slot per wearer every 0.5 s); comparing without strings removed them.
- **Gate per-frame ticks.** Do nothing until the thing you track exists, and check `== null` every tick: chunk streaming destroys and re-spawns entities under you (a portal gate was re-spawned up to 10 times while ready).
- **Do the expensive thing only when it is seen.** Distance culling (30 m in the mod measured above), shadows off, per-slot diffing and lazy textures all belong here. The portal view in [Portal Gun Quest](https://github.com/TownshipHarbor/PortalGun) renders one mono off-axis camera into a 384x576 render texture only when the portal is in front, within 30 m and inside the view frustum, with shadows, MSAA and HDR off during that render.
- **Reuse physics buffers.** Overlap queries through `Physics.defaultPhysicsScene.OverlapCapsule(a, b, r, buffer, -1, QueryTriggerInteraction.Ignore)` take an `Il2CppReferenceArray<Collider>`; allocate it once and reuse it.

After the fixes to the mod measured above, its biggest remaining cost was putting pieces on: 81 ms per 10 s, with single frames up to 190 ms while a piece is dressed. That cost is not fixed.

## Garbage and threads

[LemonLoader](https://github.com/LemonLoader/MelonLoader) ships .NET 8 tooling, logs `Runtime Type: net8`, and mods build for `net8.0`, but the `libcoreclr.so` it loads on the headset is Mono (SGen). One rule came out of it, and it is about a crash rather than a slowdown:

> **Trap: The game aborts with no managed exception while a mod thread allocates**
>
> **Cause.** A Mono garbage collection started from a thread the game's own collector does not stop can land while that collector holds the world, and Mono then aborts the game.
>
> **Rule.** No thread of yours may make Mono garbage while the game plays. QuestVoice keeps its microphone thread to capture only, encodes in the game's update, decodes on its own thread through the Opus decoder in the game's Wwise library, and polls its relay socket on the main loop instead of using a receive thread.
>
> **Check.** Search your mod for `new Thread`, `Task.Run` and socket receive loops, and confirm each allocates nothing per iteration.

On the server side, for comparison, the PC server's heap grows about 7 MB every 10 s and a full collection of 150 to 215 ms comes every 20 to 30 s, with or without a content mod loaded. That is the game, not your mod; do not chase it.

## Draw calls and materials

Drawing was not the bottleneck in any run we measured, but the rules that keep it that way:

- **Merge static parts.** [Repair Shop Quest](https://github.com/TownshipHarbor/RepairShop) merges static parts per material and layer after install (docks, buttons, anchors and entity subtrees kept separate) and draws the shop in about 20 draw calls (verified on a local test server, not run on a headset). The mod measured above merges rigid pieces per parent and material into one mesh (a cache of 128, originals kept if the merge fails).
- **Use the game's cheap shader.** `Township Tale/Cheap/SimpleStandard` is what Quest content uses. Built-in `Standard` draws black at the headset's shader LOD 250 (see PC content on Quest (see `quest/pc-content-on-quest.md`)), and custom PC shaders have no Quest programs at all. Converting the cave combat trials' materials to it cost nothing measurable: 72 FPS inside the Wyrm Trial against 72 at spawn, app time 3.1 ms against 3.4 ms.
- **Turn off what cannot draw.** Impostor renderers on Quest have 4x4 placeholder textures; the forest disables 634 of them.
- **Static batched objects cannot be copied.** Wall boards in the menu are static batched (`Combined Mesh (root: scene) N`); a copied frame draws nothing. Copy unbatched objects instead. This was seen on the PC menu; the Quest menu is assumed to match, not checked on a headset.

Skinned meshes: the mod measured above draws worn pieces as skinned meshes on the player's rig (`SkinnedMeshRenderer.bones` takes an `Il2CppReferenceArray<Transform>`), and rigid pieces as merged meshes. We have not measured skinned-mesh cost on its own; the drawing numbers above include it, and after the fixes all drawing was 89 ms per 10 s with two players wearing full sets.

Content that sits hidden costs little. A server whose caves reach layer 60 makes each client build all three combat trials at join (6777 GameObjects on a headset), but `StaticCaveChunk.HandleLocalPlayer` keeps their renderers off until the local player is inside, and the measured cost inside the Wyrm Trial (the only trial seen on a headset) was nil.

## Chunk streaming

A headset player streams chunks through a much smaller box than a PC player (20 m to load, 50 m to unload, against 3 chunks out on PC). Stale frames that rise with movement speed are streaming, not your mod. When we widened the box for the forest (up to 100 m and 160 m, forest only), a headset handled up to 9 chunks around it instead of 1 to 4 with no reported stutter. The mechanism is on the forest case study (see `quest/forest-and-overworld.md`).

## Forest measurements on a headset

Headset measurements of [QuestForest](https://github.com/Nyx12012/QuestForest) builds, all verified live on a headset:

| Build | Refresh | FPS | CPU+GPU ms | Stale frames | PSS |
|---|---|---|---|---|---|
| First build, no forest | 90 Hz | | 4.5 to 6.4 | about 14 a minute | 2.35 GB |
| First build, forest | 90 Hz | | 6.1 to 9.0 | about 51 a minute, spikes 112 to 192 | 2.39 to 2.53 GB |
| Unspread bakes, forest, moving fast | 72 Hz | 72 median | 7.0 to 8.5 (GPU about 5.6) | 97 to 305 a minute | up to 2.57 GB |
| Release, forest | 72 Hz | | 6.0 to 9.9 median | | 2.62 GB |

With the first build, app time rose from 2.4 to 3.8 ms to 3.3 to 4.5 ms and the CPU/GPU levels from 4/3 to 4/4. What the player called "laggy" there was the 16 s join freeze plus stale-frame spikes from streaming. With unspread bakes the stale frames followed movement speed, which is streaming again. Bake totals in one such session: 1822 pieces and 4227 platform parts in 1209 ms. The release build fixed both the join freeze and the bake spikes as described above.

## A checklist before you ship a Quest mod

1. No `FindObjectsOfType`, `FindObjectsOfTypeAll` or `GameObject.Find` on a timer or per frame.
2. Release build.
3. No type resolution by scanning; cache what you resolve.
4. One-off setup spread over frames with a budget; heavy decoding done at build time.
5. No allocation on threads you start; sockets polled on the main loop.
6. Per-frame ticks do nothing until needed and null-check what they hold.
7. Game shaders, merged static parts, impostors and hidden renderers off.
8. A VrApi capture and a PSS sample against a no-mod baseline, on a headset.

Related: Assets on Quest (see `quest/assets-on-quest.md`), IL2CPP rules for this game (see `quest/il2cpp-rules.md`), Quest trap list (see `quest/quest-traps.md`).


---

# Testing Quest mods

File: `quest/testing-quest-mods.md`

Proving a Quest build before it reaches a headset, and what only a headset can show.

Nothing Quest runs on a PC. The Quest game is IL2CPP on arm64, a Quest mod compiles against generated wrapper assemblies, and the wrappers promise more than the Quest build delivers. So a Quest mod is proven in layers: static checks on the built DLL, a PC build of the same source run against a real server, a comparison of what the headset will build with what the server spawns, and finally one short run on a headset that covers only what nothing else can. This page is that sequence, in the order we run it, with what each layer catches and what it misses.

The tools named here are in the porting toolkit. Their command lines and options are on The porting toolkit (see `porting/toolkit.md`); this page is about when to run them and how to read them.

## Why a clean compile proves little

A Quest mod references [LemonLoader](https://github.com/LemonLoader/MelonLoader)'s `net8` folder and the `Il2CppAssemblies` proxies that [Il2CppInterop](https://github.com/BepInEx/Il2CppInterop) generates from the Quest game. Three facts make the compiler a weak witness:

- The proxies carry [Il2CppInterop](https://github.com/BepInEx/Il2CppInterop)'s own unstripped copies of Unity methods. When the Quest build stripped a Unity method, the proxy still has it, the call compiles, and on the headset it throws or ends the process. Found this way on real ports: `UnityEventBase.SetPersistentListenerState`, every `TextMesh` setter except `text`, `font` and `alignment`, `Mathf.PerlinNoise`, the four-argument `RenderTexture.GetTemporary`, `Graphics.Blit` with scale and offset, `JsonUtility.FromJsonOverwrite`, `ColorUtility.ToHtmlStringRGB`, `PhysicsScene.OverlapBox`, `Bounds.SqrDistance`.
- Some things compile and then kill the game, often with no managed exception at all: `new` of a game type, a Harmony patch on a method that takes a struct. A generic instantiation the game never used compiles too and fails at run time with a missing method.
- The `MelonGame` attribute is a string match. A Quest DLL that still says `MelonGame("Alta", "A Township Tale")` builds fine and is skipped on the headset as a mod for another game. The Quest game calls itself `Att_Quest`.

The reasons behind each rule are on IL2CPP rules for this game (see `quest/il2cpp-rules.md`) and Harmony on Quest (see `quest/harmony-on-quest.md`). The checks below exist so you find these at your desk.

## The order we run things

1. Build the Quest DLL and the PC twin from one source.
2. `quest_lint.py` on the Quest DLL.
3. `membercheck` on the Quest DLL (and on any test mod).
4. `dumpcheck` on the Quest DLL.
5. `apidiff` if the mod is a library other mods reference.
6. `questbundle --embedded` if the mod embeds an asset bundle.
7. A shape check if the mod builds networked prefabs in code.
8. Twin runs on a local test server against the original server DLL, in the normal scene and in the quest scene joined as a headset.
9. One headset run, graded from its log.

`build.ps1` from `new_port.py` builds both projects and runs steps 2 to 4; each argument you leave out skips its step. `apidiff` and `questbundle` run on their own. Do not skip `dumpcheck` because the lint and the member check are green: the missing type described under it sat in a DLL that had passed both.

## Static checks on the built DLL

### quest_lint.py

`quest_lint.py` reads metadata and IL and never loads the DLL. Every rule in it is a failure a headset run once paid for:

| Rule | Level | What it means |
|---|---|---|
| `melon-game` | error | `MelonGame` names the PC game; the headset skips the mod. |
| `constructs-game-type` | error | `newobj` of a game type, of `Il2CppReferenceArray`, or of the game's `StreamWriter` or `StreamReader`. Ends in a native exit on the game's main thread. |
| `standard-shader` | error | `"Standard"` near `Shader.Find`. The built-in Standard shader draws black on Quest. |
| `injected-override` | error or check | An injected class overrides a game virtual that takes `bool` or `string`. The override never binds. Drops to "check" when the DLL writes vtable entries itself (it contains `VirtualInvokeData` or `UnityVersionHandler`). |
| `missing-generic` | check | `FromResult` on an Il2Cpp type, or `TaskCompletionSource` beside `Il2CppSystem`. IL2CPP keeps only the generic instances the game used. |

One known false positive: `standard-shader` fires on `Township Tale/Cheap/SimpleStandard`, the shader you are supposed to use, because the name ends in `Standard`. Read the line it names before you change anything. Verified: every port we published reports 0 errors.

### membercheck

`membercheck` loads the Quest DLL with real .NET reflection over the proxies and the loader's `net8` folder, walks every method body's IL, and asks of every game and Unity member the mod calls: does the Quest build have native code for it? It answers from [Il2CppDumper](https://github.com/Perfare/Il2CppDumper)'s `dump.cs`, where a member with a body carries a `// RVA: 0x...` line and a virtual carries `Slot:`. A getter or setter passes when a field of that name exists, because the proxies turn fields into properties.

It fails on:

- a member with no code in the Quest build (`<where> calls <key>: no code for it in the Quest build`);
- a construction of a game type that is not on the allow list;
- a `MelonGame` that is not `Alta/Att_Quest`, or a `MelonInfo` version that is not plain `x.y.z`.

It lists, for you to check by hand: reflection on game types (`Type.GetField`, `GetProperty`, `GetMethod`, `FieldInfo.GetValue` and `SetValue`, `MethodBase.Invoke`, `AccessTools.*`), `is` and `as` tests on game types, casts from `object`, and every generic call. With `--strict` those become failures, which is what we use for library ports. Generic calls are listed rather than judged: open `dump.cs` and find the exact instantiation, or use one the game already has.

The allow file is how you record what you have proven. `new <full type name>` admits a construction you have seen work on a headset; `standin <Type::Member>` admits a call the wrapper answers itself (for example `System.Object::GetIl2CppType` or an `op_Implicit` delegate conversion). Unity values such as `Vector3` and `Color`, and `GameObject`, `Mesh`, `Texture2D`, `Material`, `MaterialPropertyBlock` and `RenderTexture`, are already allowed.

Put the Quest builds of any libraries the mod references beside it first. A dependant of a recipe library cannot be checked against the PC library.

Member counts from finished ports give a sense of scale: 20 for a small content mod, 43 for a recipe API, 114 for a skill tree UI, 286 for a portal gadget, 478 for a repair shop with workers.

### dumpcheck

`dumpcheck` asks a different question: does every type, field and method the mod references in a wrapper assembly exist in the real Quest metadata, with this signature? It reads the `DummyDll` folder [Il2CppDumper](https://github.com/Perfare/Il2CppDumper) writes, which is metadata from the Quest build itself, and indexes every type with its base types, interfaces, fields and methods. Then for each reference in the mod:

1. Map the proxy name back (`Il2CppSystem.` to `System.`, `Il2CppAlta.` to `Alta.`, a bare `Il2Cpp.` prefix removed) and require the type: `MISSING TYPE`.
2. Require fields by name: `MISSING FIELD`.
3. Require methods by name, generic arity and parameter types, searching base types and interfaces: `MISSING METHOD Type::Name(params)`, followed by `have:` lines listing the overloads that do exist.

It forgives what the wrapper legitimately adds: the `(IntPtr)` pointer constructor, `GetIl2CppType` checked as `GetType`, a `get_X` or `set_X` when field `X` exists, and `Il2CppStringArray`, `Il2CppStructArray<T>` and `Il2CppReferenceArray<T>` read as plain arrays. The last line reads `N members found, M missing, K proxy types referenced`. Exit 0 means nothing missing.

> **Rule: Run both dump checks on every build**
>
> `membercheck` asks whether a member has native code. `dumpcheck` asks whether it exists with this signature. A stripped setter exists in metadata with no body; a four-argument overload can be missing from metadata entirely. Each has caught problems the other missed.

Neither tool checks memory layout: no field offsets, no struct sizes. If a mod writes raw fields through pointers, that is on you and on the headset run. One of our finished ports, a repair shop with workers, referenced `UnityEngine.AI.NavMeshAgent`, a type the Quest dump does not contain (`dumpcheck` reported `523 members found, 1 missing`), in a DLL that had compiled cleanly and passed its member check. Its next version took the reference out of the Quest build.

### apidiff for libraries

A Quest port of a library has to keep the PC library's public surface, or every mod that uses it needs its own changes. `apidiff` compares the public and protected surface of the PC DLL and the Quest DLL (types with base, fields with constants, methods with return and parameter types and defaults, events), maps the wrapper prefixes back, and prints what is missing or extra. Ours: 73 of 73 for [CustomRecipesAPI Quest](https://github.com/TownshipHarbor/CustomRecipesAPI) and 24 of 24 for [CustomSkillsAPI Quest](https://github.com/TownshipHarbor/CustomSkillsAPI). Keep the assembly name the same as the PC DLL too (`new_port.py --library`), so dependants resolve it unchanged.

### questbundle for embedded bundles

When a port converts a PC asset bundle for Android, `questbundle` proves every object in the Android copy is byte for byte the PC object, and `questbundle --embedded <mod.dll> <resource name> <bundle>` proves the DLL embeds exactly that bundle. Which bundles it accepts and why is on Assets on Quest (see `quest/assets-on-quest.md`).

## Checking what the headset builds against what the server spawns

Some mods build networked prefabs in code on every machine and never send their shape over the wire. The server spawns an entity by prefab hash and each client looks that hash up in its own table. The game then initialises embedded child entities by index. If the headset's copy has one child more, one in a different order, or a different behaviour list, the server and the headset disagree about every entity after it and the item desyncs. A grab mismatch is enough: one port's server refused every grab (`IndexOutOfRange` in `GrabPointArguments.ApplyTo`) because the headset clone kept a donor item's tight grip while the server's clone was free grab.

No static tool catches this. The method that does:

1. Make the shape printable. One line per embedded entity (path, hash, behaviour list), plus the root entity, crafting results, and the item fields that matter (hash, prefab, weight, custom positions).
2. Capture the same lines from the original mod on PC: from the server when you run the original on a local test server, or from a small PC probe DLL loaded beside the original at the main menu, which needs no server at all.
3. Either embed those lines in the Quest DLL and compare at run time, or diff the two logs.
4. On any difference, register nothing and log why. A missing item is better than a desync.

SatchelQuest uses the embedded form: it carries the server's lines as a resource; on the headset it builds the bag, prints its own fingerprint, compares (tolerating decimal differences, because Mono and .NET 8 format floats differently), and refuses to register on any mismatch. Verified live on a headset: the log reads `SATCHEL_CHECK prefab same` and `recipe same`. In the log form, a small PC probe prints one block of layout lines at the main menu and the headset build prints the same block: the two must match line for line, and the first different line names the entity. That form is built, not run.

> **Trap: Rejoin changes entity ids**
>
> **Cause.** A server reloads chunk content with new entity ids on a rejoin, and the client respawns streamed items under new ids too.
>
> **Rule.** Compare shapes by path, name and hash, never by entity id.
>
> **Check.** Rejoin during a test and confirm your grep still finds the entity.

## The PC twin

The twin is the same `src\` compiled for the PC game: `#if QUEST` lines out, `TWIN` defined, `net472` (or the Framework `csc.exe` with an `.rsp` for C# 5 sources), referencing the PC `Managed` DLLs and [MelonLoader](https://github.com/LavaGang/MelonLoader)'s `net35` folder. `new_port.py` writes both projects. Everything that is not proxy-specific runs on the twin: the mod's logic, its wire format, the shapes it builds, the order it does things.

Conventions that keep the twin honest:

- Give the twin a different mod name (`PortalGunTwin`, `SatchelTwin`) so its log lines are never mistaken for the Quest build's.
- Make the twin refuse to run on a server (`Application.isBatchMode` or a `/start_server` argument): a server keeps the original author's DLL, never yours.
- Keep every difference in one file (`Plat.cs` in our layout), so the code under test on the twin is the code that ships, minus that file.

### Run variants on a local test server

Run the same test several ways on a local test server, always with the original author's DLLs on the server:

| Variant | Client runs | What it proves |
|---|---|---|
| Reference | the original author's PC client DLL | what correct looks like |
| Twin | the port's twin | the port behaves like the reference |
| Stock | nothing | the test actually detects the feature (a control that must fail) |
| Mixed | the author's dependent mod on the library port's twin | a library port works under real dependants |
| Quest scene | the twin, quest scene, joined as a headset | server behaviour towards a Quest player |

Pass means the twin prints the same state lines as the reference. A small test mod on each side that prints the state the feature touches gives you those lines for the server and for the client, to compare line for line.

The stock control matters more than it looks. A test that passes with the mod absent tests nothing.

### Joining as a headset from a PC

A server treats a client as a headset from the player mode and platform target the client declares when it joins. A PC test client that declares the headset's values is treated as a headset: the server picks the Quest chunk loader, applies Quest rules and runs any Quest-only join check. Verified on a local test server. Because the client declares these values, a server must never treat them as proof of the platform. Two details: the server must run the quest scene (`/questScene`), and the PC client needs `/questScene` on its own command line too, or it sits on the loading screen. A client that sends both platform bits (`PC|Quest`, value 3) gets no chunk loader at all and stalls with an NRE in `LoadFromPosition`: send exactly one.

The Quest map is a fair stand-in. The headset's overworld scene equals the PC copy loaded by `/questScene` entity for entity (4162 embedded entities by id, hash, name and components) and the terrain sample for sample.

## What a PC test can and cannot prove for Quest

Can prove: the server half's behaviour towards a Quest join; the twin's logic, wire and shapes against the original server; that the mod stays idle on a server without its server half (a headset later bore this out: one port ran 78 minutes on a 13-player server without its server mod with no exceptions, verified live); join refusals and their text; Quest-incompatible patterns by IL lint; materials that would draw black on Quest (a shader scan on a local test server flags them).

Cannot prove:

- Anything IL2CPP: [LemonLoader](https://github.com/LemonLoader/MelonLoader) loading the DLL, a stripped member, a construction that exits, a struct-parameter patch that crashes. The out-struct crash below never reproduces on a PC.
- Hand physics. The flatscreen hand never docks an item on release and reaches about 0.45 to 0.5 m. Where docking is the feature, a PC test can drive the dock path in code with the real held item, which skips only the physics overlap. The release itself stays a headset check.
- Anything that depends on the flatscreen camera's own yaw: portal turns, teleport facing.
- Raw trigger input. A trigger press made in code on a flatscreen client sets the game's grab-assist state, not `RawInput.SecondaryAxis`, so a client mod that reads only that axis cannot be fired from a PC test.
- VR-only behaviour inside the quest scene. In one weapon port a dash after a stab never happens on a flatscreen client in the quest scene; the normal scene dashes. Treat such a miss as a limit of the PC test and put it on the headset list.
- What things look like with the headset's shader LOD, the frame rate, and comfort.

## The headset run

### Before you start

- Push only to the real `Mods` folder: `/sdcard/Android/data/com.Alta.ATownshipTale/files/MelonLoader/com.Alta.ATownshipTale/Mods/`. Top-level `Mods/*.dll` only; a subfolder is not loaded. The old `/sdcard/MelonLoader/` location is dead.
- Close the game first, push files onto folders that already exist, and make them readable to the game (adb-made files are unreadable to it until you `chmod 0666`). The commands are on Headset operations with adb (see `quest/headset-operations.md`); `deploy.ps1` wraps them.
- One copy of each mod. A hand-pushed DLL beside a copy the Download board manages loads twice. Never hand-replace a board-managed file: the board treats a file whose bytes differ from its record as the player's own and stops updating it.
- Push the library DLLs a dependant needs (a mould mod needs the recipe API beside it).
- The server runs the original PC mod, the quest scene, no password, and is listed or on the LAN. A headset cannot join a password server. A local PC server with `quest_scene` on shows up on the headset's board as a LAN server.

### What a good boot looks like

In `Latest.log`, in order: `Assembly is up to date. No Generation Needed.` (or `Assembly Generation Successful!`), then `N Mods loaded.`, then your mod's own start line. Make that start line count what it hooked, for example `started (4/4 hooks)`, and have the mod refuse to run when a hook it cannot live without is missing. Noise that means nothing: an `IL Compile Error` line on every start, a Harmony error mentioning `RegisterTypeOptions.set_LogSuccess` (it comes from the loader itself, before mods run), and the stock friends-panel NRE at the main menu.

A stuck loading screen before mods load is almost always the proxies: when the ones on the headset do not match the game, the loader tries to regenerate them there and hits the headset's per-process memory cap.

### Reading a native exit

When the game closes and `Latest.log` simply stops, the managed side never saw an exception. The fix is breadcrumbs: write a line to logcat under your own tag before each risky first call, and register a native exit callback that says which crumb was last. This is the helper one of our ports uses, trimmed. It needs `AllowUnsafeBlocks`.

```csharp
internal static class Crumb
{
    const string Tag = "MyModQuest";
    static readonly HashSet<string> firsts = new HashSet<string>();
    static bool exiting;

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
        AppDomain.CurrentDomain.ProcessExit += delegate { exiting = true; };
        AtExitRegister(&AtExit, IntPtr.Zero, IntPtr.Zero);
    }

    [UnmanagedCallersOnly]
    static void AtExit(IntPtr arg)
    {
        if (!exiting) LogWrite(4, Tag, "native exit(): the last crumb above is the call that ended the game");
    }
}
```

Read it with `adb logcat -d -v time -s <Tag>:* libc:F DEBUG:*`. Generic log-pull scripts drop custom tags, and logcat rolls over in minutes, so pull it right after the failure.

### Logs to pull, every time

- `Latest.log` after every start, before you relaunch. [LemonLoader](https://github.com/LemonLoader/MelonLoader)'s `Logs/` folder rotates by file name, which sorts wrongly across months, and today's logs can be gone after a relaunch.
- The game's own `files/Logs/ErrorLogFile.csv` and `files/Logs/Archives/LogFile.N.csv`. Some failures show only there: an injected override that never bound showed up as the game's base method throwing in `ErrorLogFile.csv`, with nothing in `Latest.log`.
- If a start wrote no [MelonLoader](https://github.com/LavaGang/MelonLoader) log at all: a hang on quit makes Android kill the game and relaunch it, and that relaunched copy writes no [MelonLoader](https://github.com/LavaGang/MelonLoader) log. Read the game's CSV logs for that start.
- Screenshots from `/sdcard/Oculus/Screenshots/`. System notifications show as black rectangles in them; they are not a game bug.
- For frame cost, VrApi lines from logcat (FPS, app ms, CPU and GPU ms) and `dumpsys meminfo`, against a baseline with the mod off. A VrApi count taken with the game closed is always 0. Details on Performance on Quest (see `quest/performance-on-quest.md`).

> **Trap: Logs carry credentials**
>
> **Cause.** The game's own logs and the loader's log can hold account credentials and tokens; a server's log holds raw join tokens.
>
> **Rule.** Grep pulled logs for the lines you need. Never paste or attach a whole log or a full logcat.
>
> **Check.** Before sharing anything, search it for `eyJ` (the start of every JWT) and for `token`.

### Grade from expected lines

Do not grade a headset run by impression. Build a small test mod from one source for PC and for Quest that calls the mod's API and prints one line per thing it set up. Run the PC build on a local test server, keep its output as `expected-<name>-lines.txt`, and require the headset log to print the same lines. For the recipe API port the file holds 16 lines, among them:

```
crapi steps pre,setup,post,patches failures=0
crapi mould 64911 CRAPI Test Mould product=Handle Short S Curve allowed=All Ingots graphic=metal_axeHead_Curve_geo_LOD0 cost=4
crapi item 32694 Handle Short S Curve prefab=27820 moulds=[64911 Handle Short S CurveMould Item Component]
```

and the mod's own `ready:` line (`ready: 1 mould, 2 smelting recipes, 2 chisel shapes, 2 pages added, 5 filter entries added`). Anything a line can show, the log grades. Only what a log cannot show is left to judge in the headset.

## The first headset test

Keep the first headset test short. It covers only touch, reach, feel and looks; everything else already passed on a local test server. In order:

1. **Know the bytes.** Note the short hash of each original PC DLL on the server, and the size and short hash of each Quest DLL you push. If the headset ends up running different bytes, the test proves nothing.
2. **Server.** Start it with the quest scene, no password, the original mod and the PC test mod.
3. **Headset, game closed.** Push each DLL to the `Mods` path, one command each.
4. **Boot.** The game reaches the menu. If it closes or hangs on loading, stop and pull the log.
5. **Hands and eyes.** Two to four things only hands and eyes can judge. For each, know what correct looks like and what a headset without the port would do instead. For the recipe API: spawn a mould press, a blank mould and a handle; put the handle in by hand and it snaps in; pull the lever and the mould shows an axe head, not a blank face.
6. **Another server.** Leave and join a server without the mod: the game plays as usual. This catches a port that breaks stock play.
7. **Log.** Pull `Latest.log` to a named file and check the start line, the `ready:` line and the expected lines. Take a screenshot of anything that looked wrong.

If the test grows much past ten minutes, something in it belongs on a local test server.

## What goes wrong

> **Trap: Passed every check, crashed at the first dock**
>
> **Cause.** A Harmony postfix on `PickupDock.GetPositioning`, which has a `bool` and three `out` struct parameters. On the headset: `System.InvalidProgramException: Invalid IL code in DMD (il2cpp -> managed) GetPositioning (...)` and the game closes. The twin ran it fine.
>
> **Rule.** No static tool in the kit flags struct parameters on a patch target. List every patch target's parameter types yourself; any `Vector3`, `Quaternion` or other struct, by value or by `ref` or `out`, is a fail on Quest.
>
> **Check.** `port_check.py` reports the patch targets it finds; read their signatures before the headset run, not after.

> **Trap: The headset still runs last week's build**
>
> **Cause.** The Download board compares versions as semver, so a new DLL under the same version never reaches headsets; a previous version left in `Mods` also loads.
>
> **Rule.** Bump the version for every new DLL, keep one file per mod, and record the hash you expect to load.
>
> **Check.** List the `Mods` folder, pull the DLL back and hash it; compare with the short hash you noted before the test.

> **Trap: The DLL is on the headset and the mod never loads**
>
> **Cause.** It was pushed to `/sdcard/MelonLoader/com.Alta.ATownshipTale/`, the folder stock [LemonLoader](https://github.com/LemonLoader/MelonLoader) uses. The community build loads mods from the game's own storage.
>
> **Rule.** Push to `/sdcard/Android/data/com.Alta.ATownshipTale/files/MelonLoader/com.Alta.ATownshipTale/Mods/`.
>
> **Check.** `N Mods loaded.` in `Latest.log` counts your mod.

> **Trap: Passed on the PC, nothing happens in VR**
>
> **Cause.** The flatscreen hand never docks on release, so the PC test drove the dock path in code. The physical release was never tested.
>
> **Rule.** Put the physical action on the headset list whenever code stood in for a hand.
>
> **Check.** For each pass on the PC, ask whether code did the step in place of a hand; if it did, the step is a headset step.

The full list of Quest traps is on Quest trap list (see `quest/quest-traps.md`), and the review list we run before calling a port done is on Port review checklist (see `porting/checklist.md`).


---

# Quest trap list

File: `quest/quest-traps.md`

Every Quest-specific trap in one place.

Every trap we have hit on the Quest build of the game, one heading per symptom, grouped by where it bites. Each gives the cause, the rule, and a check that proves you are clear of it. Most of these compile cleanly and pass on a PC, which is why they are traps. The mechanisms behind them are explained on The Quest build (see `quest/the-quest-build.md`), IL2CPP rules for this game (see `quest/il2cpp-rules.md`), Harmony on Quest (see `quest/harmony-on-quest.md`) and Assets on Quest (see `quest/assets-on-quest.md`); the checks that find them at your desk are on Testing Quest mods (see `quest/testing-quest-mods.md`) and The porting toolkit (see `porting/toolkit.md`).

Unless a trap says otherwise it was hit on a real headset or on a local test server and the fix was proven. Where something is still open, the trap says so.

## Loading and the loader

### The mod is skipped as an incompatible game

**Cause.** The DLL says `[assembly: MelonGame("Alta", "A Township Tale")]`. The Quest game identifies itself as `Att_Quest`, so [LemonLoader](https://github.com/LemonLoader/MelonLoader) treats the mod as built for another game.

**Rule.** Quest builds use `[assembly: MelonGame("Alta", "Att_Quest")]`; a PC build of the same source keeps the PC name behind `#if`.

**Check.** `quest_lint.py` rule `melon-game`; `membercheck` fails on a wrong game name.

### A pushed DLL does nothing

**Cause.** One of three things. The DLL went to `/sdcard/MelonLoader/com.Alta.ATownshipTale/`, the stock loader's location, which the community build never reads. Or it sits in a subfolder of `Mods`, and [LemonLoader](https://github.com/LemonLoader/MelonLoader) loads `Mods/*.dll` from the top level only. Or adb created the file, and adb-made files under `Android/data` are `shell:ext_data_rw` with modes 2770/0660, which the game cannot read.

**Rule.** Push to `/sdcard/Android/data/com.Alta.ATownshipTale/files/MelonLoader/com.Alta.ATownshipTale/Mods/`, top level, then `chmod 0666` the file (and 2777 any folder adb made). `Mods/disabled/` is a safe place to park a mod.

**Check.** `ls -la` shows `-rw-rw-rw-`, and `Latest.log` counts the mod in `N Mods loaded.`

### adb refuses to create a folder under Android/data

**Cause.** adbd's `secure_mkdirs` cannot create folders inside `Android/data`; pushing a folder that does not exist fails with `Operation not permitted`. Some game folders only appear after a first login.

**Rule.** `adb shell mkdir -p` each target folder first, then push files, never a whole folder.

**Check.** A restore that loses the first file pushed into each new folder is this trap.

### Stuck on the loading screen before any mod loads

**Cause.** The proxies' `Config.cfg` holds `GameAssemblyHash`, a SHA-512 of the game's `libil2cpp.so`. When it does not match the running library, the headset tries to generate the proxies itself and hits Horizon's per-process memory cap (about 6.5 GB) around `Writing xref cache`, roughly three minutes in. Proxies left behind by a different build of the game cause it, for example after a downgrade.

**Rule.** Install the current community build, which carries proxies that match its library.

**Check.** `Latest.log` says `Assembly is up to date. No Generation Needed.`

### The mod never runs and logs nothing

**Cause.** The method that hooks `AppDomain.AssemblyResolve` itself references a type from the assembly it is about to resolve, so the JIT fails to compile that method before the hook exists.

**Rule.** Put the hook in a method that touches nothing from the embedded assembly, and call the real setup from a separate method afterwards.

**Check.** A log line written immediately after the hook is installed.

### Setup that waits for late init may never run

**Cause.** Several ports run setup from `OnLateInitializeMelon`. Whether [LemonLoader](https://github.com/LemonLoader/MelonLoader) 0.6.5 calls it on this game is unconfirmed on a headset.

**Rule.** Also start setup from a frame counter in `OnUpdate` (we use frame 300) if late init has not come, and guard so it runs once.

**Check.** The setup line in `Latest.log` says which path started it.

### Build warning on a method named like the loader's

**Cause.** [LemonLoader](https://github.com/LemonLoader/MelonLoader)'s `MelonBase` has members the PC [MelonLoader](https://github.com/LavaGang/MelonLoader) does not, such as `Register`. A mod method of the same name hides it, and `TreatWarningsAsErrors` stops the build, or the wrong method gets called.

**Rule.** Rename the mod's method.

**Check.** A clean Quest build with warnings as errors.

### Type look-ups take seconds, or crash

**Cause.** `AccessTools.TypeByName` scans every loaded type, about 160 ms per call over 32,780 proxy types. Building a map from `GetTypes()` on every assembly is slower still (8.9 s), and two Unity module proxies on the headset (`UnityEngine.VirtualTexturingModule`, `UnityEngine.UIElementsModule`) throw `TypeLoadException` from `GetTypes()`.

**Rule.** Look a name up with `Assembly.GetType(name, false)` per loaded assembly inside a try, cache the result, and skip assemblies that throw.

**Check.** Time the look-ups: one mod went from a 16.4 s build to 2.6 s with type look-ups at 104 ms.

### Errors in every log that mean nothing

**Cause.** Some lines are stock: an `IL Compile Error` line on every start, a Harmony error mentioning `RegisterTypeOptions.set_LogSuccess` (the loader's own fix running before mods), `Null method for MelonLoader`, and an NRE in `OculusFriendsListPanel.SetupFriendsList` at the menu.

**Rule.** Do not chase them; keep a list of known noise with where each line was proven harmless.

**Check.** The same lines appear with no mods installed.

### Mono assertion after minutes in the world

**Cause.** Unknown. `Assertion at mono-threads-posix.c:175 ... MONO_THREAD_SUSPEND_SOURCE_RUNTIME` aborted the game once after about four minutes in a world while receiving voice.

**Rule.** Open issue. Report it with the log if you see it.

**Check.** None yet.

## Game data on the headset

### Prefab missing at scene load

**Cause.** The Quest prefab map fills in batches. One mod looked for the stock bag at scene load and failed while the map held 43, then 156, then 252 entries.

**Rule.** Retry whenever the map's count changes, look prefabs up by hash rather than name, and never fail for good on a miss.

**Check.** Log the map count at each attempt.

### Every item look-up fails for the rest of the session

**Cause.** `HashedGeneralValue<T>.Get(uint)` on a miss sets `isFail = items.Count == 0`. Called before items load, it marks the registry failed permanently.

**Rule.** Never call `Item.Get` from early mod code. Call `HashedGeneralValue<T>.CheckItems()` and read `items`, or read loaded assets.

**Check.** A look-up of a known stock hash after the world loads.

### Custom items swap or vanish after a rejoin

**Cause.** A runtime-made `Item` left with `hash` 0. Saves write `item.Hash`, 0 reads back as null, and `PickupDock.Load` inserts an empty child, which shifts every later child in the dock. Seen in a PC library, fixed upstream; a Quest port that registers items at run time has the same exposure.

**Rule.** Every runtime-made `HashedGeneralValue` must carry its own `hash`, equal to its registry key.

**Check.** Rejoin with the item docked and confirm it is still the same item in the same slot.

### spawn says "Command not found" for an item

**Cause.** The console `spawn` takes a prefab hash, not an item hash (the potion bottle prefab is 23644; 37408 is its item hash). `Entity.Hash` is not the prefab hash either.

**Rule.** Spawn by prefab hash. A spawned bottle 23644 comes full of Teleport Potion: empty it before a fill test.

**Check.** The spawned entity's name in the console reply.

### One failed look-up leaves a half-built world

**Cause.** A big Quest mod that builds world content at scene load died on a single NRE in one static-piece look-up. With no catch per look-up, nothing after it ran, and the headset got no content and no terrain.

**Rule.** Catch and name failures per look-up and per object, log them, and keep building.

**Check.** The build log names every object it skipped, and the world still loads.

### All, AllPrefabs and LINQ do not work

**Cause.** The registries are private statics reached as `Il2CppSystem` collections through the proxy; LINQ and `foreach` do not apply to them.

**Rule.** Read `PrefabManager.prefabMap` after `PrefabManager.PrepareSpawnSetups()` and `HashedGeneralValue<T>.items` after `CheckItems()`; walk lists by index, dictionaries through `.Values.GetEnumerator()` and `MoveNext()`. After adding an item, null `HashedGeneralValue<Item>.itemsByName` so name look-ups rebuild.

**Check.** Read your entry back: `PrefabManager.GetPrefab(hash)` returns the same pointer.

### transform.Find returns null for a child that exists on PC

**Cause.** Quest data names some objects differently. The skill orb's visible child is `Orb windows` on PC and `Orb android` on Quest.

**Rule.** Scan the Quest data for the real name before hard-coding a path, and keep per-platform names in one place.

**Check.** Log the child you found by name.

### Camera.main is null on the headset

**Cause.** The player camera on the headset (`VR Head (eye)`) is not tagged as main. A flatscreen client has no main camera either.

**Rule.** Use `PlayerController.Current.Camera`, else the enabled stereo camera with the highest depth.

**Check.** Log which camera you picked.

### Singleton look-up returns nothing

**Cause.** Not pinned down. The working rule is simply not to use the generic `SingletonBehaviour<T>.Instance` from Quest code. A likely reason, unconfirmed, is that IL2CPP keeps only the generic instantiations the game itself used.

**Rule.** Use `FindObjectOfType` once and cache it.

**Check.** `membercheck` lists generic calls; confirm the instantiation in `dump.cs` or avoid it.

### The prefab list is far shorter than on PC

**Cause.** Open question. At first open one spawn list held 424 prefabs on a headset, 261 of them pickups, against 1082 and 493 on PC: either lazy filling or fewer prefabs in the build. That list leaves 36 prefabs out by name and counts a prefab with a `Pickup` as an item, so the PC figures are not the registry's 1,346 prefabs and 456 items.

**Rule.** Reload any list you build from the map when its count grows.

**Check.** Log counts over the first minutes of a session.

## Interop: proxies, objects and threads

### The game closes with no managed exception when you build an object

**Cause.** `new` of a game type through its proxy ends in a native `exit()` on the game's main thread, often followed by a teardown SIGSEGV or a Wwise "destroyed mutex" line. The same happens with `new Il2CppReferenceArray<T>(n)`, the game's `StreamWriter` or `StreamReader`, and `Activator.CreateInstance`, `Array.CreateInstance` or `GetUninitializedObject` of game types. A constructed `Il2CppSystem.Collections.Generic.List<T>` is not settled: one headset mod lists it among the constructions that end the game, while other ports construct one and no headset log yet shows that call either failing or passing (see IL2CPP rules for this game (see `quest/il2cpp-rules.md`)).

**Rule.** Never construct a game type. `Object.Instantiate` a game instance and `TryCast`, `MemberwiseClone()` a plain game class, use the game's own `Copy()` where it has one, or `ScriptableObject.CreateInstance(Il2CppType.Of<T>())`. Allowed: `new GameObject`, `AddComponent(Il2CppSystem.Type)`, value types, `Mesh`, `Texture2D`, `Material`, `RenderTexture`, `new Il2CppStructArray<T>(managed)`, and reference arrays from `Il2CppSystem.Array.CreateInstance(Il2CppType.Of<T>(), n)` wrapped with `new Il2CppReferenceArray<T>(arr.Pointer)`.

**Check.** `quest_lint.py` rule `constructs-game-type`; `membercheck` fails on any construction not on its allow list.

### A clone corrupts the object it was copied from

**Cause.** `MemberwiseClone` shares reference fields. Game code that writes into a list on the clone writes into the donor's list too (`AddInherit` writes the parent's `inheritSlots`).

**Rule.** After cloning, give every list field you or the game will change a fresh Il2Cpp list, and reset the clone to the state the constructor would have made.

**Check.** Count the donor's list entries before and after.

### Identity checks fail on the same object

**Cause.** A proxy is a new managed object each time the game hands one out. `ReferenceEquals`, `==` for identity, and a `HashSet` or `Dictionary` keyed by proxy all fail. Unity's `==` also treats proxies its own way.

**Rule.** Compare `(long)o.Pointer`. For "do I have a reference", write `(object)x != null`.

**Check.** `membercheck` lists suspicious comparisons; a log line printing both pointers.

### is and as are never true

**Cause.** A proxy has the type it was fetched as. `x is SkinnedMeshRenderer` is false for a renderer fetched as `Renderer`.

**Rule.** `TryCast<T>()` and test for null; read the real class with `o.GetIl2CppType().Name` or compare `FullName`.

**Check.** `membercheck` lists every `isinst` on a game type.

### `GetComponent<T>` returns null or throws

**Cause.** The generic Unity calls need generic instances the Quest build may not have, and the offline checks cannot tell which ones exist. `GetComponent<T>`, `GetComponentInChildren<T>`, `GetComponentsInChildren<T>` and `AddComponent<T>` with a class as `T` do run on headsets in QuestVoice and TavernEssentials Quest, so this is not a ban on every generic call, but each one is a hand lookup in the dump. The game's `Item.GetComponent` is not Unity's at all.

**Rule.** `c.GetComponent(Il2CppType.Of<T>())` then `TryCast<T>()`; the same for `GetComponents`, `GetComponentsInChildren`, `AddComponent`, `FindObjectsOfType` and `Resources.FindObjectsOfTypeAll`. On an `Item`, call `item.GetComponent(Il2CppType.Of<T>(), null)`.

**Check.** No generic component call in `membercheck`'s generic list.

### Reflection on a game field returns null

**Cause.** [Il2CppInterop](https://github.com/BepInEx/Il2CppInterop) exposes fields as properties. `GetField(..., NonPublic)` and `AccessTools.FieldRefAccess` on a proxy find nothing.

**Rule.** Write the property directly; private fields are public properties on the proxy. If you must walk fields generically, use the IL2CPP runtime (`il2cpp_class_get_fields`).

**Check.** `port_check.py` reports reflection by name on game types; `membercheck --strict` fails it.

### gameObject or transform is null on a component that has one

**Cause.** A game class with its own private field called `gameObject` or `transform` gets a proxy property of that name, which hides `Component.gameObject`. `StaticEnvironmentPieceInstance` has such cache fields, null on a prefab.

**Rule.** Cast to `Component` first: `((Component)piece.Prefab).gameObject`.

**Check.** An offline check that fails any call to the hidden getter.

### Missing method for Task.FromResult or TaskCompletionSource

**Cause.** IL2CPP keeps only the generic instantiations the game used. `Task.FromResult<SomeEnum>` and `TaskCompletionSource<bool>` do not exist.

**Rule.** Build pending tasks through the game's `AsyncTaskMethodBuilder<T>`, which exists for every async result type the game has. Reference-type results can use `FromResult` (shared code).

**Check.** `quest_lint.py` rule `missing-generic`; `membercheck` lists generic calls.

### Segfault in an Il2Cpp dictionary call

**Cause.** Calling an Il2Cpp generic collection method with an enum key (`Il2CppSystem.Dictionary<SoundEffect, SoundEffectSet>.ContainsKey`) crashed the game.

**Rule.** Avoid enum-keyed Il2Cpp collection calls; find the object another way (here, `FindObjectsOfTypeAll` for the sound set).

**Check.** A crumb before the call.

### Garbage or a crash in an injected method taking a small struct

**Cause.** [Il2CppInterop](https://github.com/BepInEx/Il2CppInterop)'s trampolines box a value-type argument from the raw register as if it were a pointer, but ARM64 passes structs of 16 bytes or less by value. `int?` and similar arrive as garbage.

**Rule.** In injected methods take such arguments as `long` (slots match by name and argument count).

**Check.** Log the received value against what the caller sent.

### An injected override never runs

**Cause.** ClassInjector reads a game virtual's `bool` and `string` parameters as `Il2CppSystem.Boolean` and `Il2CppSystem.String`, so a managed override with primitives never matches and the vtable keeps the game's method. Parameterless overrides and interface slots are unaffected.

**Rule.** After `ClassInjector.RegisterTypeInIl2Cpp`, write the vtable entry yourself (`UnityVersionHandler.Wrap(class).VTable`, `VirtualInvokeData`).

**Check.** `quest_lint.py` rule `injected-override`. On the headset the game's own `ErrorLogFile.csv` shows the base method running; `Latest.log` does not.

### A managed subclass of a game class is invisible to the game

**Cause.** Native code knows only native classes. A plain managed subclass (for example of `QuickAccessMenuAction`) is never seen by the game's type checks or vtables.

**Rule.** Use class injection, or create native instances with `ScriptableObject.CreateInstance` and drive them from your own code.

**Check.** `port_check.py` reports it as a blocker.

### Console commands from a mod never register

**Cause.** The game builds its console registries from its own native metadata. `[Command]` and `[Module]` on mod code are never seen; on Quest they are not even attributes.

**Rule.** Console modules do not port. They belong on the server, which keeps the PC mod.

**Check.** `port_check.py` blocker for a game attribute on mod code.

### The game exits on the first voice packet from a PC player

**Cause.** An Il2Cpp delegate created per speaker inside the game's message handler.

**Rule.** Create delegates once (in setup or `OnUpdate`) with `DelegateSupport.ConvertDelegate<T>(action)`, keep them in a static, and let handlers only queue work. Game events such as those on `NetworkEntityHandler` take no method groups: pass a converted delegate. Never `new MethodSync` for an entity message handler; use `entity.MessageHandler.SetHandler(type, delegate)`.

**Check.** A crumb before each delegate conversion.

### Namespace Il2Cpp.Alta does not exist

**Cause.** The proxies rename namespaces by prefixing `Il2Cpp` to the first part: `Alta.Api` becomes `Il2CppAlta.Api`, `Root.Township` becomes `Il2CppRoot.Township`, and global-namespace game types land in `Il2Cpp`. There is no `Il2Cpp.Alta`.

**Rule.** `using Il2CppAlta.*;` and `using Il2Cpp;`. Reflection strings need the prefix too.

**Check.** The Quest project compiles with every game namespace resolved.

### The game aborts during play with a mod thread running

**Cause.** A Mono garbage collection started by a thread the game's collector does not stop can land while that collector holds the world, and Mono aborts the game.

**Rule.** No mod thread may allocate managed memory while playing. Capture on the thread, encode in the game's update, poll sockets on the main loop.

**Check.** Long sessions with the feature busy; the voice mod that taught this ran 18 minutes with four speakers and no crash after the change.

### No JSON library on the headset

**Cause.** Newtonsoft is not available to mods on Quest.

**Rule.** Ship a small reader, use `System.Text.Json`, a regex for trivial payloads, or the game's `JsonUtility`.

**Check.** The Quest build references no Newtonsoft assembly.

### JsonUtility.FromJsonOverwrite does nothing or throws

**Cause.** IL2CPP stripped `FromJsonOverwrite`; the native `FromJsonInternal(string, object, Type)` remains.

**Rule.** Call `JsonUtility.FromJsonInternal(json, target, target.GetIl2CppType())`. Engine types such as `Transform` cannot be filled from JSON outside the editor on either platform.

**Check.** Read back a filled field.

### JsonUtility references resolve to the wrong objects

**Cause.** A player build writes object references as `{"m_FileID":<instanceID>,"m_PathID":0}`, not the editor's `{"instanceID":n}`. The wrong form fails silently and binds wrong objects.

**Rule.** Use the player-build form, enums as ints, floats as the double of the float, `Infinity` for infinite slopes, and set `enabled` by hand.

**Check.** Compare each filled object with a reference fill, value by value.

### A mod writes into the game folder instead of its own

**Cause.** A data path computed from `Application.dataPath` or the assembly location.

**Rule.** Use `MelonEnvironment.UserDataDirectory`.

**Check.** The file appears under the loader's `UserData`.

## Stripped members

### A call compiles but has no code on the headset

**Cause.** The proxies carry [Il2CppInterop](https://github.com/BepInEx/Il2CppInterop)'s unstripped copies of Unity methods the Quest build dropped. Known cases and the stand-ins we use:

| Member | Stand-in |
|---|---|
| `UnityEventBase.SetPersistentListenerState` | set `m_PersistentCalls.m_Calls[i].m_CallState = Off` and `m_CallsDirty = true` |
| `TextMesh` setters other than `text`, `font`, `alignment` | TextMeshPro, size `TextMesh.fontSize * characterSize` |
| `Renderer.forceRenderingOff` | `renderer.enabled = false` |
| `LayerMask.value` setter | write `m_Mask` (not needed so far, so untested) |
| `PhysicsScene.OverlapBox` | `OverlapCapsule` along the long axis plus a box filter |
| `Bounds.SqrDistance` | own min and max math |
| `MaterialPropertyBlock.isEmpty` | treat as empty |
| `AnimatorStateInfo.shortNameHash` | field `m_Name` |
| `AnimatorControllerParameter.type` | avoid |
| `Stream.SerializeByte` (game) | `SerializeBits(ref b, 8)`, same bits on the wire |
| `Stream.TotalByteCount` (game) | `TryCast<StreamReader>().reader.TotalBits` |
| `Mathf.PerlinNoise` | own value noise |
| four-argument `RenderTexture.GetTemporary`, `Graphics.Blit` with scale and offset | no pixel read-back; use textures whole |
| `ColorUtility.ToHtmlStringRGB` | own formatting |
| `JsonUtility.FromJsonOverwrite` | `FromJsonInternal` |
| `AssetBundle.LoadFromStream`, `LoadFromMemory` | write to a file, `LoadFromFile` |
| `QualitySettings.masterTextureLimit`, `maximumLODLevel`, `GetQualityLevel` | none known |
| `CosmeticPacker.Input.Arguments` and `.PartId` getters | read the backing fields |
| `BoughtSkillVisualizer.Awake` | do its work on the first message instead |

Some stripped members still work through an engine icall (`Renderer.motionVectorGenerationMode`, `renderingLayerMask`, `rendererPriority` were verified live), so absence of code is a reason to test, not always a dead end.

**Rule.** Every game and Unity member you call must have code in the Quest `dump.cs` and exist in the dump's `DummyDll` with your signature.

**Check.** `membercheck` and `dumpcheck` on every build, both clean.

## Patching

### The game crashes the first time anything docks

**Cause.** A Harmony patch on a method with `out` struct parameters (`PickupDock.GetPositioning`: a `bool` and three `out` structs). [Il2CppInterop](https://github.com/BepInEx/Il2CppInterop) cannot build the trampoline on ARM64: `System.InvalidProgramException: Invalid IL code in DMD (il2cpp -> managed) GetPositioning (intptr, intptr, intptr, byte, UnityEngine.Vector3&, UnityEngine.Quaternion&, UnityEngine.Vector3&, Il2CppMethodInfo*)`.

**Rule.** Never Harmony-patch a method with struct parameters on Quest, by value or by `ref` or `out`. Use a per-frame tick, a game event (`PickupDock` has `ItemDocked` and `ItemUndocked`), or an injected component.

**Check.** List every patch target's parameter types; any `Vector3`, `Quaternion` or other struct is a fail. A PC client never reproduces this crash.

### A patch on a method that takes a Vector3 crashes or never runs

**Cause.** The same ARM64 trampoline problem with structs passed by value. A portal mod's PC patches on four movement methods all took structs.

**Rule.** Keep only patches whose parameters are references or primitives (`SmoothLocomotion.RepositionCharacter(float)` was fine) and move the rest into ticks.

**Check.** As above.

### Hooking a tiny method breaks a different one

**Cause.** The inline hook needs more bytes than an IL2CPP method under 16 bytes has, and spills into the next function. Hooking an 8-byte `get_IsValid` overwrote the neighbouring `get_IsActive`'s hook.

**Rule.** Check the target's native size in `script.json` first. Call tiny getters, never hook them. A safe floor for a hook target is at least 128 bytes of native code, with the method declared on its own proxy class.

**Check.** Native size from `script.json` beside every patch target.

### A patch on a small method or accessor misses most calls

**Cause.** IL2CPP may inline property accessors and short methods (24 bytes of IL or less) into their callers, so the hook fires for some calls and not others.

**Rule.** Patch a larger caller, or keep a fallback (one mod hooks `SocialTablet.StartupForLocalPlayer` and also scans with `FindObjectsOfType` in case it was inlined). Before relying on a patch, log from inside it and see that line on a headset.

**Check.** `port_check.py` reports small and accessor targets as risks.

### A patch on a generic method hits one type at most

**Cause.** IL2CPP compiles one native copy per type argument.

**Rule.** Patch a non-generic caller instead.

**Check.** `port_check.py` risk line for generic targets.

### A patch on an iterator or async method finds no target

**Cause.** Compiler-made state machine names can differ between the PC and Quest builds.

**Rule.** Look the name up in the Quest dump, or patch the method that starts the state machine.

**Check.** `port_check.py` risk line for state machine targets.

### A transpiler does nothing

**Cause.** A transpiler edits IL, and the Quest game has no IL, only native code.

**Rule.** Rewrite it as a prefix or postfix, or move the work to the server, which keeps the PC mod.

**Check.** `port_check.py` blocker.

### A PC patch target never runs on Quest

**Cause.** Quest sometimes uses a different method for the same job. Dock bubbles are drawn by `PickupDockVisualSettings.EvaluateAndroid(DockVisual, Vector3)` on the headset, not `Evaluate`, and the Android one takes a struct by value anyway.

**Rule.** Confirm the method actually runs on Quest before porting a patch on it; change the result from a tick if it does not.

**Check.** A headset screenshot or a log line in the patch.

### Every patch runs twice

**Cause.** [MelonLoader](https://github.com/LavaGang/MelonLoader) already applies a mod's `[HarmonyPatch]` classes; a mod that also calls `PatchAll` in `OnInitializeMelon` patches everything twice. One PC mod sends its wire header twice because of this, and a port that reads its messages must accept the doubled header.

**Rule.** Use `[assembly: HarmonyDontPatchAll]`, patch each target by hand with its own try and catch, and count the hooks that took. Refuse to run when an essential hook is missing.

**Check.** The start line reports `n/m hooks`.

## Assets and rendering

### Materials draw black

**Cause.** The game sets `Shader.globalMaximumLOD = 250` on Android. The built-in `Standard` shader then runs its LOD 150 subshader, which has no multiview programs, so it draws nothing. `Legacy Shaders/*` behave the same.

**Rule.** Use `Township Tale/Cheap/SimpleStandard`. For existing opaque `Standard` materials, convert them in place with the game's own recipe (`_Normal`/`_UseNormal` when there is a `_BumpMap`, `_MetallicMap`/`_UseMetallicMap` for a `_MetallicGlossMap`, `_Cull` 2, `_ZWrite` 1, `_SrcBlend` 1, `_DstBlend` 0). Do not raise `globalMaximumLOD`: it is global and breaks foliage.

**Check.** `quest_lint.py` rule `standard-shader` (it also fires on `SimpleStandard`'s own name, a known false positive); a shader scan on a local test server.

### Coloured icons come out the wrong colour

**Cause.** Flat icons tinted through `_Color` on `Township Tale/Cheap/SimpleStandard` came out cyan. Other ports set `_Color` on the same shader, so whether it honours the property is not settled; do not rely on it for a colour that has to be right.

**Rule.** For flat colour use `Unlit/Color`, then `Sprites/Default`, then `UI/Default`.

**Check.** A headset screenshot.

### Foliage draws as white or black cards

**Cause.** At LOD 250 the foliage shaders run a pass that writes the alpha cut as alpha instead of discarding. Materials with One/Zero blending draw the whole card; Quest's own foliage was modelled for that, PC foliage was not.

**Rule.** Copy the material, set `_SrcBlend` 5 and `_DstBlend` 10, render queue at least 2501.

**Check.** A headset screenshot of the plants.

### Runtime-spawned scenery shows doubled meshes

**Cause.** The game bakes platform-specific parts at build time for scenes only. Pieces spawned at run time are a plain `Instantiate`, so the headset draws the Windows and Android meshes together.

**Rule.** Run the game's own bake on each spawned result (`BuildRendererBakeable.BakeBuildBakeables(go, false)`), spread over frames for large results, then fix materials. Hook every spawn path, not only the obvious one.

**Check.** Log `N platform parts unbaked`; it must reach zero.

### Distant pieces draw as smudges

**Cause.** All 36 impostor textures on Quest are 4x4 placeholders, and the impostor shader is LOD 300 only.

**Rule.** Disable renderers whose shader starts with `AmplifyFeatAlta/Octahedron Impostor` on pieces you spawn.

**Check.** Count of impostors switched off in the log.

### Normal maps look wrong

**Cause.** `SimpleStandard` reads the normal map as RGB; DXT5nm normal maps store the data in other channels.

**Rule.** Rebuild DXT5nm normal maps into RGB at bake time.

**Check.** A headset screenshot under side light.

### A material or texture vanishes after leaving a server

**Cause.** The game's `Resources.UnloadUnusedAssets` cannot see references held by managed mod code and frees your assets.

**Rule.** Set `hideFlags = HideFlags.DontUnloadUnusedAsset` on every Material, Texture2D, Mesh, RenderTexture and ScriptableObject you create or load.

**Check.** Leave and rejoin a server on the headset and look again.

### A PC asset bundle will not load

**Cause.** Bundles carry a target platform, and textures, shaders, materials and audio are built per platform. `AssetBundle.LoadFromStream` does not exist on Quest either.

**Rule.** Flip only bundles of portable objects (AssetBundle, MonoBehaviour, MonoScript, Mesh) with `questbundle`; bake everything else into your own pack or rebuild the bundle in Unity 2020.3 for Android. Load bundles from a file. Neither bundle route has had a bundle loaded on a headset yet: only baking into your own pack is verified there.

**Check.** `questbundle` refuses a bundle and names the object it cannot carry.

### Bundle comparison says identical when it is not

**Cause.** [AssetsTools.NET](https://github.com/nesrak1/AssetsTools.NET)'s `AssetsManager` caches files by CAB name, so loading two bundles in one manager compares a bundle with itself.

**Rule.** Use two managers.

**Check.** A deliberately changed bundle must fail the comparison.

### Custom scripts in a bundle are missing scripts

**Cause.** IL2CPP cannot bind managed MonoBehaviour classes that are not in the game build.

**Rule.** Read their serialized settings from the bundle's type trees and match them to the live object by child-index path.

**Check.** Dump the settings you read and compare with the PC object.

### TextMeshPro label throws in LoadFontAsset

**Cause.** `set_font` on a TextMeshPro whose GameObject has never been active.

**Rule.** Build labels unparented at the scene root, then reparent with the saved local pose.

**Check.** No NRE at label creation.

### A copied wall board draws nothing

**Cause.** The menu's wall boards are static batched into a combined mesh; a copied frame has no mesh of its own. Seen on the PC menu (in a PC build of the same menu code); assumed, not checked, on a headset.

**Rule.** Copy popup boards, which are not batched.

**Check.** The copy draws in a screenshot.

### Pixel read-back is impossible

**Cause.** The four-argument `RenderTexture.GetTemporary` and `Graphics.Blit` with scale and offset are missing from the Quest build.

**Rule.** Use textures whole.

**Check.** `dumpcheck` reports the missing overloads.

## Networking and joining

### A headset cannot see or join the server

**Cause.** A Quest client only loads scene index 4 and joins only quest-scene servers. It refuses password servers, and the headset's server board lists only `quest: true` rows, which needs [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.3 or newer. [TavernLib](https://github.com/ModdingTavern/TavernLib)'s first listing heartbeat is not retried if it fails at boot, and a list host can answer 429 to a fresh token from a crowded address, which the server log never shows.

**Rule.** `quest_scene: true` (or `/questScene`), tutorial off, no password, [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.3 or newer, `community_listed: true`. Restart a server that never got listed, and reuse one listing token across the servers on one host. On a LAN the headset finds the server by itself. A join by host name was never seen working on a headset: list an IP address.

**Check.** The server appears on the headset board within about a minute. More in Joining community servers from Quest (see `quest/joining-community-servers.md`).

### Unsupported message type 79 on the server

**Cause.** [TavernLib](https://github.com/ModdingTavern/TavernLib) reads and writes message types in 8 bits; the stock game uses 5. A stock client's join request reads as type 79 and nothing works.

**Rule.** The headset must run the community Quest build, which uses [TavernLib](https://github.com/ModdingTavern/TavernLib)'s message format. A stock store copy of the game cannot join a [TavernLib](https://github.com/ModdingTavern/TavernLib) server.

**Check.** No `Unsupported message type: 79` at a Quest join.

### Unsupported message type 32 or 35 at a join

**Cause.** Harmless: `Unsupported message type: 32` once per Quest join ([TavernLib](https://github.com/ModdingTavern/TavernLib)'s roles message) and `35` up to five times per PC launcher join, one per hello (most likely [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) social traffic; not confirmed).

**Rule.** Ignore these two.

**Check.** They appear on a quest-scene [TavernLib](https://github.com/ModdingTavern/TavernLib) server with no other mods.

### Two mods on one message number, one goes deaf

**Cause.** `SetHandler` replaces the previous handler silently, and double claims have happened on Quest. Message 40 is taken by Hydrate or Diedrate Quest. Message 18 is used by [SyncLib Quest](https://github.com/TownshipHarbor/SyncLib), [Portal Gun Quest](https://github.com/TownshipHarbor/PortalGun) and [Repair Shop Quest](https://github.com/TownshipHarbor/RepairShop).

**Rule.** Claim numbers in the message number registry (see `reference/message-numbers.md`). Where a number must be shared, one mod sets its handler last (Harmony priority Last, or -1000 for [SyncLib Quest](https://github.com/TownshipHarbor/SyncLib)) and forwards the data to the others.

**Check.** A mod that expects message 18 logs when it has not had one 20 s into a world.

### A message is corrupted after peeking

**Cause.** `BitReader.BackTrack` within one 32-bit word does not restore the bits.

**Rule.** Never peek and rewind a game stream. Parse a `Clone()` of it and consume from the live stream only once you have decided.

**Check.** Wire tests on random stock messages.

### Stuck loading with an NRE in LoadFromPosition

**Cause.** `PlayerChunkManager.SetLoader` switches on exactly PC or exactly Quest. A join that sends both platform bits gets no chunk loader.

**Rule.** Send exactly one platform.

**Check.** The join completes.

### "Server is not allowing connections of target: Quest"

**Cause.** The game refuses Quest on non-Quest scenes in `CheckIfPlayerIsAllowed`.

**Rule.** A server mod that admits headsets to a PC-map server widens that check for Quest joins only. Never set the Quest bit on the server's own `Target`: that turns on the simple-server rules for everyone.

**Check.** A Quest-platform join on the PC map is let in and PC players are unaffected.

### Players get "failed to meet prerequisites", lag and disconnects

**Cause.** The client cannot reach the server's web cache on TCP 1761 (`/cache`). A failed download fails the join step, the stock refusal uses code 33 and the client retries the whole join up to 24 times; that loop is the lag.

**Rule.** Forward TCP 1761 with the game port. Tunnels that carry only the game port do not work.

**Check.** `http://<SERVER_HOST>:1761/cache/x` returns a 404 page; the server log stops showing `Success : False` for cache results.

### A client without the mod breaks at scene sync

**Cause.** Scene sync is by embedded index. A mod that adds scene entities on the server leaves a client without it with fewer entities than the server sends.

**Rule.** Every client needs the mod, and the server refuses one that lacks it with a reason; a client with the mod on a server without it builds nothing.

**Check.** The server's join counters (let in, turned away).

### A test DLL left in Mods breaks other servers

**Cause.** A client that still carries a scene-changing mod's DLL builds the extra entities on every quest-scene server, including ones without the mod, and fails scene sync there.

**Rule.** Remove test DLLs before joining other servers. A released mod must build nothing until the server says it runs the mod (a marker handshake).

**Check.** Join a stock quest-scene server with the mod installed: the scene syncs and the mod logs that it stays idle.

### A refused player retries forever and never sees why

**Cause.** Stock refusal codes (1, 2, 32, 33) show a fixed message or retry; the reason is dropped.

**Rule.** Send your own `RequestJoinResponse` with code 1000 and a short reason, flush, then fail the step. The client shows `Unknown connection error 1000 ... Error: <reason>` and does not retry. Keep the text short; a long one runs off the screen.

**Check.** A client without the mod sees the reason once.

### Join marks read the wrong word

**Cause.** Several mods append a 32-bit mark to the join request. One reader looks only at the first trailing word.

**Rule.** Readers scan several trailing words; writers that are read by a first-word reader keep their mark first (others register with priority Last).

**Check.** Join with every combination of the marking mods installed.

### "Already connected to this server" after quitting from the Meta menu

**Cause.** A quit from the system menu kills the process without a disconnect. The server keeps the ghost until the roughly 100 s KCP timeout. A headset asleep for more than about 100 s also drops its session.

**Rule.** Wait, or kick the player. A server mod can also let a new join with the same token replace the ghost. A server mod that needs the player's address gets null from `Connection.IpAddress`; take it from kcp2k's `KcpConnection.GetRemoteEndPoint()` and map `::ffff:` addresses to IPv4.

**Check.** Rejoin immediately after a system-menu quit.

### A join claims a player id it does not own

**Cause.** Stock [TavernLib](https://github.com/ModdingTavern/TavernLib) does not check that a join's id belongs to its token, so a modified client could play under another account.

**Rule.** A server should run a join guard set to refuse, for example the join guard of [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) with `joinguard_mode=refuse`.

**Check.** The server's config shows the guard set to refuse, not just to log.

### A Quest-map world loads the wrong save

**Cause.** A PC world and a Quest-scene world use the same `Save/Chunks` names, so running the quest scene over an existing PC save mixes the two.

**Rule.** Move any PC `Save` aside and start the quest scene on a fresh world.

**Check.** The first quest-scene start creates a new save folder.

### Game traffic does not follow adb reverse

**Cause.** The game connection is KCP over UDP; `adb reverse` carries TCP only.

**Rule.** The game connection always goes over Wi-Fi; give the headset the server's LAN address.

**Check.** The join works with the cable unplugged.

### Mod messages arrive while the player is still loading

**Cause.** A port dropped the PC client's `Player.Current != null` check before sending its hello.

**Rule.** Keep the PC readiness checks; have the server speak first and the client answer.

**Check.** No hellos logged before the player spawns.

### Every modded client is refused by a join gate

**Cause.** A server waited a flat 5 s for a client hello; a client's registration takes about 5.2 s.

**Rule.** Server sends first, client acknowledges, server waits longer once acknowledged (we use 5 s for the acknowledgement and 60 s after).

**Check.** A modded client joins on a slow start.

### Ground stays blank around a walking headset player

**Cause.** The server gives Quest players a chunk loader that loads only chunks a 20 m box touches. Content that has to download and build arrives late.

**Rule.** Widen `StreamingSettings` load and unload bounds server-side for that area. The client cannot change what it is sent.

**Check.** The server reports the widened box while the player is inside.

### Every grab is refused by the server

**Cause.** The headset's clone of an item kept a donor's tight grip while the server's clone was free grab: `IndexOutOfRange` in `GrabPointArguments.ApplyTo`.

**Rule.** The client's item must match the server's down to grab mode.

**Check.** Compare grab setup lines from both sides.

### A code-built prefab NREs in SpawnExisting

**Cause.** `NetworkPrefab.entity` and `NetworkEntity.prefab` were not linked; on PC a library did it for you.

**Rule.** Link both by hand, fill `networkEntityBehaviours`, set `hasNetworkBehaviours`, then `Initialize()`, `OnValidate()` and add it to the prefab map.

**Check.** The prefab spawns from the server.

### AddComponent returns null on an object you just built

**Cause.** Some components create others they require. After adding a `RamSpline`, `AddComponent(MeshFilter)` returns null because a `MeshFilter` already exists.

**Rule.** Before adding a component, reuse an unclaimed one of the right type on the object (track the ones you have claimed by instance id).

**Check.** No null component in the build log.

### The player jumps about 1 m on a floor crossing

**Cause.** A mod lifted `standableMask` so the player could stand on a new surface. The game's fall rescue (`CheckForInfiniteFall`, `MoveToSafety`) uses the same mask and fires.

**Rule.** Never change `standableMask`. Lease the colliders you need with `Physics.IgnoreCollision` instead.

**Check.** Walk across the surface edge repeatedly on the headset.

### The headset desyncs on a code-built item

**Cause.** The server spawns by prefab hash and initialises embedded children by index. Any difference in the headset's children (count, order, hash, behaviours) desyncs everything after it.

**Rule.** Reproduce the server's shape exactly, print a fingerprint, compare with the server's, and register nothing on a difference. See Testing Quest mods (see `quest/testing-quest-mods.md`).

**Check.** The fingerprint compare line in the headset log.

### An object vanishes in the middle of use

**Cause.** Client chunk streaming destroys and respawns entities, sometimes many times with the same id.

**Rule.** Check for null on every tick that holds a streamed object and release cleanly.

**Check.** During a test, travel far enough from the object for its chunk to unload, then come back.

### A service on the headset is never reached at localhost

**Cause.** On Android the host name is `localhost`, and the runtime's `Dns.GetHostByName` answers a name equal to `gethostname()` with non-loopback addresses, so code told to use `localhost` dials the headset's Wi-Fi address. `adb reverse` listens on every interface and hides this in tethered tests.

**Rule.** A mod that talks to a service running on the headset addresses it as `127.0.0.1`, never `localhost`.

**Check.** Test standalone, cable out.

## Delivery

### Headsets keep the old build

**Cause.** The Download board compares versions as semver; a new DLL under the same version never reaches anyone.

**Rule.** Bump the version for every new DLL. Published versions never change bytes.

**Check.** The board shows the new version as an update.

### A mod stays old although the board says up to date

**Cause.** A hand-pushed file whose bytes differ from the board's record is treated as the player's own and never touched.

**Rule.** After testing a hand-pushed copy, put back the bytes the board installed, or delete the file.

**Check.** After two starts, the file in `Mods` is the board's copy again and no longer has your build's size and date.

### Two copies of a mod load

**Cause.** An unticked board row leaves its file until the next start, or a hand-pushed DLL sits beside the board copy. Two copies of one voice mod side by side both load and break voice.

**Rule.** One file per mod; relaunch after every mod change.

**Check.** List `Mods` and read the loaded mods in `Latest.log`.

### An update takes two starts

**Cause.** The board downloads during a session and applies at the next start, before the loader runs.

**Rule.** Tell testers to start twice.

**Check.** The new version line after the second start.

### A ticked mod is skipped for a missing requirement

**Cause.** The current public client build skips a chosen mod whose requirement is optional and not chosen. A non-optional package may not require an optional one at all.

**Rule.** Tell players to tick the library too, and state `requires` in the catalog.

**Check.** The board row's state reads installed, not skipped.

### Players lose a mod they had chosen

**Cause.** A later catalog that drops an optional package makes headsets that chose it delete it at their next start.

**Rule.** Every later catalog keeps every optional package already offered.

**Check.** Diff the package list against the previous catalog before the new one goes out.

### Plugins cannot be delivered by the board

**Cause.** Plugins patch the loader before any mod runs; the board delivers `Mods/*.dll` only.

**Rule.** Build anything meant for the board as a mod, never as a loader plugin.

**Check.** Catalog entries name `Mods/` files only.

### Reinstalling wipes the player's data

**Cause.** An uninstall wipes `Android/data` with the player's names, friends and mods.

**Rule.** Update the community build over itself, never through an uninstall. Before anything that does need an uninstall, back up `files/`.

**Check.** An update installs over the old build without an uninstall.

## Building and publishing

### The public build never byte-matches the tested one

**Cause.** The .NET 8 SDK appends the git commit to `AssemblyInformationalVersion` inside a git repository, so the same source built in two repositories differs. It shows up once the public copy becomes a repository of its own: a build that matched before stops matching.

**Rule.** Build with `IncludeSourceRevisionInInformationalVersion=false` on both sides (`new_port.py` projects set it); for a public copy, pass it as an environment variable too.

**Check.** The public build's hash equals the tested DLL's, or equals a no-commit build of the same source.

### A rebuilt DLL differs from the one that was tested

**Cause.** The legacy Framework `csc.exe` is not deterministic.

**Rule.** Never rebuild a tested DLL before publishing it.

**Check.** The published hash equals the tested hash.

### A cleanup deleted files outside the copy

**Cause.** A recursive delete follows a directory junction into the folder it points at.

**Rule.** Remove every junction with `os.rmdir` before any recursive delete, and never descend into one.

**Check.** The linked folder's file count before and after.

### A refresh wiped the copy's git history

**Cause.** A publish script that clears its whole output folder takes `.git` with it.

**Rule.** `publish.py` keeps `.git` and refuses a folder whose README does not start with your title.

**Check.** `git status` in the copy after a refresh.

### A build script switch is always on, or always off

**Cause.** PowerShell names ignore case, so a script variable `$probe` is the `-Probe` switch parameter.

**Rule.** Never reuse a parameter name as a local.

**Check.** Run the script with and without the switch.

### A hand-written attribute table differs from the server

**Cause.** Named attribute arguments (`Type = typeof(...)`, `IncludeInActive = true`) are not in a signature index.

**Rule.** Decompile the type before writing such a table.

**Check.** A field-by-field dump compared between client and server.

### Prefab numbers from the server are never found

**Cause.** A [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) server sends its prefab numbers once, on message 18, keyed `"<Id> (<ModName>)"` with the server mod's own name (for example `ATT_RepairShop_Standalone (RepairShop)`). A headset port that looks the keys up under its own name finds nothing.

**Rule.** Match the keys exactly as the server writes them, with the PC mod's name. Stay idle while the keys are absent and refuse a partial set.

**Check.** The headset logs the server's keys it found.

## Testing without a headset

### A clean compile crashes on the headset

**Cause.** See stripped members above: the proxies promise members the Quest build lacks.

**Rule.** `membercheck` and `dumpcheck` on every build.

**Check.** Both report nothing missing.

### A PC test passes, nothing docks in VR

**Cause.** The hand of a flatscreen client never docks an item on release, so a test on a PC cannot show a dock that depends on the release.

**Rule.** Driving the dock path in code with the real held item proves the dock logic on a PC; the physical release has to be checked in VR.

**Check.** The release step is on the list of things to check on the headset.

### A quest-scene run misses one behaviour

**Cause.** A flatscreen client in the quest scene can miss VR-only behaviour (a dash after a stab).

**Rule.** If the normal scene shows it, treat the miss as a limit of the flatscreen client and check it on the headset.

**Check.** The same step passes in the normal scene.

### A PC client sits on the loading screen of a quest-scene server

**Cause.** The PC client needs `/questScene` on its own command line.

**Rule.** Add it to every test client joining a quest-scene server.

**Check.** The client reaches Playing.

### A headless server reports no mesh for an item face

**Cause.** A headless server never draws.

**Rule.** Compare graphics against a client that runs the original PC mod, not against the server.

**Check.** The reference client shows the mesh.

### Sound sets are null when a content mod builds on a headless server

**Cause.** On a headless server `AudioManager.Awake` calls `DisableSound`, which nulls the sound-effect map and unloads unused assets. Content built afterwards finds no sound sets.

**Rule.** In the server half, keep the sets you need with a prefix on `AudioManager.DisableSound`.

**Check.** The server build logs no NRE for sound sets.

### An offline checker cannot load the game's Newtonsoft

**Cause.** The game's copy of Newtonsoft fails strong-name validation on a desktop .NET runtime.

**Rule.** Offline checks load a signed copy (the .NET SDK's net472 one, or [MelonLoader](https://github.com/LavaGang/MelonLoader)'s) beside the checker. The Quest mod itself parses JSON without Newtonsoft.

**Check.** The checker runs without `FileLoadException 0x8013141A`.

### Client and server dumps always differ on one flag

**Cause.** `JointPoint.Awake` hides the joint glow on clients only.

**Rule.** Ignore that flag in shape compares.

**Check.** The only differing line is the glow flag.

### A metadata reader stalls for minutes

**Cause.** [dnfile](https://github.com/malwarefrank/dnfile)'s resolved row properties cost about 8 s each on the big game assemblies.

**Rule.** Load with `clr_lazy_load=True` and read the raw index values.

**Check.** A full check of a game assembly finishes in seconds.

## Headset logs and logistics

### Today's log is gone after a relaunch

**Cause.** [LemonLoader](https://github.com/LemonLoader/MelonLoader)'s `Logs/` folder rotates by file name, which sorts wrongly across months, and deletes logs at relaunch.

**Rule.** Pull `Latest.log` after every start, before relaunching.

**Check.** One pulled log per start.

### A start wrote no MelonLoader log

**Cause.** A hang on quit makes Android kill the game after 10 s and relaunch it; the relaunched copy writes no [MelonLoader](https://github.com/LavaGang/MelonLoader) log.

**Rule.** Read the game's own `files/Logs/Archives/LogFile.N.csv` for that start.

**Check.** The CSV covers the missing start.

### The error is in neither log you read

**Cause.** Game errors go to `files/Logs/ErrorLogFile.csv`, not `Latest.log`, and logcat rolls over in minutes.

**Rule.** Pull both logs, and logcat with your own tag (`adb logcat -d -v time -s <Tag>:* libc:F DEBUG:*`) right after a failure. Generic pull scripts drop custom tags.

**Check.** Your crumb lines are in the pulled logcat.

### The game closes and the log just stops

**Cause.** A native exit (construction, delegate, struct patch) leaves no managed exception.

**Rule.** Write logcat crumbs before risky first calls and register a native exit callback that names the last one. See Testing Quest mods (see `quest/testing-quest-mods.md`).

**Check.** The last crumb names the call.

### Pulled logs leak credentials

**Cause.** `LogFile.csv` holds a login password hash and debug-logs a platform user token; server logs hold raw join tokens and listing tokens.

**Rule.** Grep, never paste a whole log or logcat; scrub before sharing.

**Check.** Search anything you share for `eyJ` and `token`.

### adb start command waits forever after an install

**Cause.** Horizon shows an unknown-app dialog after every install, and `am start` waits behind it.

**Rule.** Confirm the dialog in the headset.

**Check.** The game starts.

### Black rectangles in headset screenshots

**Cause.** System notifications are blacked out in screenshots.

**Rule.** Not a game bug. Screenshots land in `/sdcard/Oculus/Screenshots/`.

**Check.** The rectangle matches a notification.

### Frame counter reads 0

**Cause.** VrApi lines with the game closed always count 0.

**Rule.** Measure with the game running, against a baseline with the mod off.

**Check.** Non-zero FPS lines during play.

### Paths and quoting break on a Windows host

**Cause.** Git Bash rewrites `/sdcard/...` arguments; a 32-bit `cmd`'s `adb pull` into System32 lands in `SysWOW64`; `bash` typed in `cmd` is WSL, not Git Bash; Bash heredocs collapse backslashes and turn `\a`, `\r`, `\b` into control characters.

**Rule.** Set `MSYS_NO_PATHCONV=1`, use a 64-bit shell, and write scripts with an editor.

**Check.** Scan scripts for control characters.

### Periodic hitches on the headset

**Cause.** Whole-scene searches (`FindObjectsOfType`, `FindObjectsOfTypeAll`) cost 10 to 12 ms each on a big world, however few objects they find.

**Rule.** Track objects from creation hooks (a `SpawnManager.SpawnLocal` postfix) or use the game's own lists (`Player.AllPlayers`). More on Performance on Quest (see `quest/performance-on-quest.md`).

**Check.** Per-section timers before and after.

### Headset code runs slow

**Cause.** A Debug build ships `DebuggableAttribute` 0x107, which turns .NET 8 JIT optimisation off.

**Rule.** Ship Release.

**Check.** Read the attribute in the built DLL.

