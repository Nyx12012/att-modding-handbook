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

This file is volume 7 of 13: Porting PC mods to Quest. Links written as (see `path`) name a handbook page. A page that is not in this file is in one of the other volumes:

- `ATT-MODDING-VOL-01-start-setup.md`: Getting started and setting up
- `ATT-MODDING-VOL-02-server.md`: Server mods
- `ATT-MODDING-VOL-03-client.md`: PC client mods
- `ATT-MODDING-VOL-04-systems-1.md`: Game systems and content, part 1 of 2
- `ATT-MODDING-VOL-05-systems-2.md`: Game systems and content, part 2 of 2
- `ATT-MODDING-VOL-06-quest.md`: Quest mods
- `ATT-MODDING-VOL-08-launcher-integration.md`: Launcher addons, bots and outside programs
- `ATT-MODDING-VOL-09-hosting-testing.md`: Hosting and testing
- `ATT-MODDING-VOL-10-traps-1.md`: Traps and dead ends, part 1 of 2
- `ATT-MODDING-VOL-11-traps-2.md`: Traps and dead ends, part 2 of 2
- `ATT-MODDING-VOL-12-history-reference.md`: History, studies and reference tables
- `ATT-MODDING-VOL-13-mods.md`: Mod catalog, one entry per mod

---

# Porting PC mods to Quest

File: `porting/index.md`

What a port is, what needs one and how big it will be.

A port takes the half of a PC mod that runs in a player's game and rebuilds it for the Quest build of A Township Tale. This page says what changes between the two builds, which mods need no port at all, how to tell a small port from a large one before you start, and how the rest of this section is laid out. Read it before you open the first source file.

## What a port is

The PC game runs on Mono. Its game code ships as managed assemblies, a mod references them directly, and [MelonLoader](https://github.com/LavaGang/MelonLoader) loads the mod into the same runtime. The Quest game is IL2CPP: no managed game code exists on the headset. [LemonLoader](https://github.com/LemonLoader/MelonLoader) (the Android build of [MelonLoader](https://github.com/LavaGang/MelonLoader), the 0.6.5 line with [Il2CppInterop](https://github.com/BepInEx/Il2CppInterop) 1.4.6) loads `net8.0` mods that compile against wrapper assemblies generated from the game with [Cpp2IL](https://github.com/SamboyCoding/Cpp2IL) and [Il2CppInterop](https://github.com/BepInEx/Il2CppInterop). Every call from a mod into the game crosses from managed code into native code through one of those wrappers.

So a port is a recompile of the mod's source against the wrappers, with every line that cannot cross that boundary rewritten. It is never a binary patch of the PC DLL: a Mono DLL cannot load into the IL2CPP process.

Four facts shape every port we have done.

- **A port is the player half only.** A Quest is never a server. The server keeps the original author's unchanged PC DLL, PC players keep the original client, and PC and Quest players share the server.
- **One source builds twice.** The same `src\` compiles as the Quest mod (`QUEST` defined) and as a PC "twin" (`TWIN` defined). The twin exists so that everything except the wrapper-specific lines can run on a PC against the author's real server DLL.
- **The port must be the original, not an improvement.** The client has to build the same registry entries, the same networked shapes and read the same bytes as the PC client, or it desyncs from the server. Ports copy the original's order of operations, and sometimes its quirks.
- **A port stays idle where the mod is absent.** A Quest player joins many servers. Every port checks that the server speaks first, or that its content exists, and otherwise does nothing. [Portal Gun Quest](https://github.com/TownshipHarbor/PortalGun) stays idle on servers without [Portal Gun](https://github.com/calebv2/Portal-Gun), and SatchelQuest ran for over an hour on a busy server without [Satchel](https://github.com/Cheeto35/Satchel) with no exceptions (both verified).

A Quest client can only join a server that runs the Quest scene, so a server for Quest players of a port runs the original mod and that scene. See Joining community servers from Quest (see `quest/joining-community-servers.md`).

## What changes between the builds

The game assembly is the same version on both builds, so the PC decompile answers most questions about Quest behaviour. What differs is how a mod reaches it. The mechanisms are explained on The Quest build (see `quest/the-quest-build.md`) and IL2CPP rules for this game (see `quest/il2cpp-rules.md`). This table is the short form.

| Area | PC (Mono) | Quest (IL2CPP) |
|---|---|---|
| Target | C# 5 level source on `net35`, loaded by [MelonLoader](https://github.com/LavaGang/MelonLoader) | `net8.0`, loaded by [LemonLoader](https://github.com/LemonLoader/MelonLoader) |
| `MelonGame` | `("Alta", "A Township Tale")` | `("Alta", "Att_Quest")`. A mod with the PC name is skipped as incompatible |
| Game type names | `Pickup` (global namespace), `Alta.Inventory.Item`, `System.Collections.Generic.List<T>` | `Il2Cpp.Pickup`, `Il2CppAlta.Inventory.Item`, `Il2CppSystem.Collections.Generic.List<T>`. Unity types keep their names |
| Fields | Private fields reached by reflection | Every field, public or private, is a property on the wrapper. Reflection by name finds nothing |
| Construction | `new` of any game class | `new` of a game class ends in a native exit. Clone or reuse an instance the game made |
| Arrays, lists, delegates | Managed arrays, `List<T>`, `Action` | `Il2CppReferenceArray<T>`, `Il2CppStructArray<T>`, `Il2CppSystem` collections, delegates converted with `DelegateSupport.ConvertDelegate` |
| Casts and identity | `is`, `as`, `ReferenceEquals` | `TryCast<T>()`, compare `Pointer`. Two wrappers of one native object are different C# objects |
| Generics | Any instantiation | Only the instantiations the game itself used exist |
| Members | Everything in the decompile exists | Some members are stripped. The wrappers still show many of them, so a clean compile proves little |
| [HarmonyX](https://github.com/BepInEx/HarmonyX) | IL patches, transpilers | Native detours. No transpilers, no patches on methods with struct parameters, small methods may be inlined |
| Game attributes | `[Command]` and `[Module]` on mod classes are found by reflection, and a library can run the game's `[GetComponent]` fill over a prefab it built | The game builds its registries from native metadata and never sees a managed type. The ports write the `[GetComponent]` assignments out by hand |
| Mod classes the game calls | Subclass or implement and it works | Class injection, an `IntPtr` constructor, sometimes a hand-written vtable entry |
| Assets | Windows bundles, `LoadFromStream`, any shader | Android bundles only, `LoadFromFile` only, the built-in Standard shader draws black, PC custom shaders have no Quest programs |
| Game data | PC object names. The original mods find their donor prefabs in the map at scene load | Some object names differ (`Orb windows` is `Orb android`), and the prefab map fills in batches, so a donor can be missing at scene load |
| Missing code | Nothing | The Quest build drops server hosting, SteamVR and the PC console modules |

Each row has its before and after code on the translation table (see `porting/translation-table.md`).

## What needs no port

Run `port_check.py` from the porting toolkit (see `porting/toolkit.md`) on the PC DLL before deciding anything. Its report covers the whole DLL, so read it with these cases in mind.

**Server-only mods.** A mod that only runs on the dedicated server has nothing to port. Console modules, config loaders, spawn rules and server-side Harmony patches stay on the server in the author's PC DLL.

**The server half of a two-sided mod.** The same applies to the server files inside a mod that has both halves. In [CustomRecipesAPI](https://github.com/CG-Nik/CustomRecipesAPI), smelting and the `SpawnHelper.Spawn` prefix that offsets smelted items only ever run on a server, so [CustomRecipesAPI Quest](https://github.com/TownshipHarbor/CustomRecipesAPI) has no Harmony patch at all. The scan of the PC build of Hydrate or Diedrate Quest reported two blockers, and both were console attributes in the server half.

**Mods that are already Quest builds.** `port_check.py` prints that the DLL is a Quest (IL2CPP) build already and exits 0.

What does need a port is anything the player's own game must do or know. The useful question is not "is this a server mod" but "what does a Quest player's game need from it". For [CustomRecipesAPI](https://github.com/CG-Nik/CustomRecipesAPI) the answer was short and exact:

- A `Mould` syncs as a hash and the client resolves it in its own `MouldDefinition` registry, so custom moulds must be registered on the headset.
- `PickupDock.CheckAllowed` runs on the client for hand docks, so the mould press filters must be widened on the headset.
- Chisel definitions and the chiseling page collection are read on the client.

> **Trap: A mod that looks server-only still needs a client half**
>
> **Cause.** Some rules are checked by the player's own game before the server hears about them. In [GourdHoops](https://github.com/Nyx12012/-Server-Mod-GourdHoops) only the server refuses a failed dock check, but the client picks its dock candidates with the same rule first. A player without the mod sees hung gourds and can take them off, but cannot hang one.
>
> **Rule.** For every feature, find which side runs the check. If the client filters, the client needs the change.
>
> **Check.** Join with a stock client as a control run and try the feature by hand.

## How big will it be

`port_check.py` sorts what it finds into blockers, rewrites, risks and info. The counts are a first estimate. Two sizings we kept (the second counts every referenced member one by one rather than with `port_check.py`):

| PC mod | Result | What it meant |
|---|---|---|
| Hydrate or Diedrate Quest (PC build) | 2 blockers, 12 rewrites, 1 risk | Both blockers sat in the server half. A small port |
| [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) 0.12.2 | 361 game members: 288 the same shape, 17 field to property, 51 needing conversions, 5 different, plus 102 reflection sites | The conversions were mechanical. Class injection was the real work |

The public ports so far, ordered by size. "Members" is the number of game and Unity members the Quest DLL calls, as counted by the member check. The size labels are our own judgement, from those counts and from what each port had to rebuild. The last column says how far each one is proven: "Local test server" means its PC twin was verified on a local test server and the Quest DLL passed the offline checks, with no headset run yet.

| Port | Size | What made it that size | Members | Proof |
|---|---|---|---|---|
| [HandOnSideStructurePatch Quest](https://github.com/TownshipHarbor/HandOnSideStructurePatch) | Tiny | Copies two fields between two skills | 6 | Local test server |
| [MetalHandleMoulds Quest](https://github.com/TownshipHarbor/MetalHandleMoulds) | Small | Content on a ported library, one mesh-only bundle | 20 | Local test server |
| GourdHoops Quest | Small | One dock rule and one object that cannot be constructed | 29 | Local test server |
| [CustomSkillsAPI Quest](https://github.com/TownshipHarbor/CustomSkillsAPI) | Small library | 24 public members kept, one cloned type | 33 | Local test server |
| [CustomRecipesAPI Quest](https://github.com/TownshipHarbor/CustomRecipesAPI) | Medium library | 73 public members kept, a donor for every constructed type | 43 | Local test server |
| [StingerReadded Quest](https://github.com/TownshipHarbor/StingerReadded) | Medium | An asset rebuilt from the game's own, icons baked | 50 | Local test server |
| [Skill Tree Pages Quest](https://github.com/TownshipHarbor/SkillTreePages) | Large | Detects a modded wire per message, panel art baked | 114 | Local test server |
| SatchelQuest | Large | An identical networked shape, a reflection walk redone on the IL2CPP runtime | not recorded | Verified live on a headset |
| [Portal Gun Quest](https://github.com/TownshipHarbor/PortalGun) | Large | Prefabs built from scratch, a portal view, movement without struct patches | 286 | 0.1.0 verified live on a headset. 0.1.1 verified on a local test server |
| [SyncLib Quest](https://github.com/TownshipHarbor/SyncLib) | Large library | Two wire versions, bundles, component data read from type trees | not recorded | Verified on a local test server and by offline tests |
| [Repair Shop Quest](https://github.com/TownshipHarbor/RepairShop) | Largest | 76 embedded entities rebuilt in order, three bundles baked, worker animation, many stripped members | 478 | Local test server |

What moves a port up that table, most expensive first:

1. **Classes the game must call.** Subclasses of game types, managed classes implementing game interfaces and mod components need class injection, and some overrides need a vtable entry written by hand.
2. **Networked prefabs built in code.** The headset must build the same embedded entity list, in the same order, with the same hashes and behaviours as the server. That needs a parity check, not just a build.
3. **Assets with textures, materials or shaders.** These are built per platform. They are baked into a pack at build time or rebuilt in Unity for Android.
4. **Harmony patches on methods with struct parameters, or on methods the Quest build does not have.** Each one needs a different design: a tick, an event or an injected component.
5. **Libraries the mod references.** Each non-game library needs its own Quest build first, with the PC API kept member for member.
6. **Reflection sites and collection crossings.** Mechanical, but there can be a hundred of them.
7. **Stripped Unity members.** Each needs a stand-in found by the checks, not by the compiler.

## Decision tree

1. **Does any of the mod's code run in a player's game?** If not, stop: the server keeps the PC DLL.
2. **Does a Quest player's game need that code to see or use the feature?** List exactly what (registry entries, client-side checks, drawing, input, a wire format). If the list is empty, stop.
3. **Does the mod reference a library that is not part of the game?** Port the library first, as its own DLL with the same assembly name and API. A port that folds its libraries into its own DLL works, but leaves other mods nothing to build on: [StingerReadded Quest](https://github.com/TownshipHarbor/StingerReadded) ships [CustomSkillsAPI Quest](https://github.com/TownshipHarbor/CustomSkillsAPI) and [HandOnSideStructurePatch Quest](https://github.com/TownshipHarbor/HandOnSideStructurePatch) as separate DLLs, exactly like the PC mod.
4. **Does it use game attributes on its own types, or a transpiler?** Those do not port. Console commands stay on the server. A transpiler needs a new design.
5. **Does it subclass a game type, implement a game interface, or add its own components?** Plan class injection, or replace the component with a plain object ticked from `OnUpdate`.
6. **Do any Harmony targets take a struct by value, by `out` or by `ref`, or have a tiny body?** Plan a hook-free route for each.
7. **Does it ship a bundle?** Meshes and data only: mark it for Android with `questbundle`. Anything with textures, materials, shaders or audio: bake or rebuild.
8. **Does it register networked prefabs or items?** Find out where the numbers come from (sent by the server at join, or fixed in code) and plan the shape parity check.
9. **Is the author's permission recorded?** If not, ask before writing code. See Publishing a port (see `porting/publishing-a-port.md`).

## The phases of a port

Each phase is a section of A port, step by step (see `porting/step-by-step.md`).

1. Permission, the exact release and its source.
2. Scan the PC DLL and write down what the player half needs.
3. Set up the two-target project.
4. Move the source in and fix it by category, using the translation table.
5. Build the Quest DLL and the PC twin.
6. Check every reference against the real Quest build.
7. Run the twin on a PC against the author's server DLL.
8. Package.
9. Run it on a headset.
10. Publish.

## What each stage proves

| Stage | Proves | Does not prove |
|---|---|---|
| The Quest project compiles | Names and signatures match the wrappers | That the member exists on the headset, or that anything runs |
| Lint, member check, dump check | No constructed game types, every member has native code and exists in the Quest metadata with that signature | Behaviour, memory layout |
| The PC twin on a local test server | Logic, order of operations, the wire, networked shapes, parity with the author's client | Anything inside `#if QUEST`, which never runs on a PC |
| A headset run | The loader accepts the mod, the IL2CPP paths work, hands and picture | Anything the run did not exercise |

Headset runs have caught things no earlier stage could: a Harmony patch on a method with `out` struct parameters that closed the game at the first dock, mod-made materials freed by the game's asset unload, and a prefab that was not in the map yet at scene load. Plan for more than one build after the first headset run.

## The toolkit in one paragraph

The porting toolkit (see `porting/toolkit.md`) is nine scripts that read files and never start the game. `port_check.py` sizes a port from the PC DLL. `new_port.py` writes the two-target project. `quest_lint.py`, `membercheck` and `dumpcheck` check a built Quest DLL against the real Quest build, which is the only way to find stripped members before a headset does. `apidiff` holds a library port to the PC API, `questbundle` marks a mesh-only bundle for Android, `publish.py` writes the public copy and `deploy.ps1` pushes a DLL to a headset.

## How this section is organised

- A port, step by step (see `porting/step-by-step.md`): the method, phase by phase, with what proves each phase is done.
- Mono to IL2CPP translation table (see `porting/translation-table.md`): every before and after pair we have needed.
- The porting toolkit (see `porting/toolkit.md`): the scripts and their commands.
- Publishing a port (see `porting/publishing-a-port.md`): permission, licences, the public copy and releases.
- Port review checklist (see `porting/checklist.md`): the list to run before calling a port done.
- Port case studies (see `porting/case-studies/index.md`): each finished port, what its PC mod does, what changed and why.

For writing a Quest mod from nothing, start at Your first Quest mod (see `quest/first-quest-mod.md`) instead. For the tests around a port, see Testing Quest mods (see `quest/testing-quest-mods.md`).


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

# Publishing a port

File: `porting/publishing-a-port.md`

Permission, licences, repository layout and releases for a port of someone else's mod.

A Quest port of another author's mod is still their mod. This page is the routine we follow between a port that works and a port that strangers can install, read and rebuild: asking the author, deciding what the licence lets you ship, laying out a repository that builds on someone else's machine, proving the public source makes the DLL you tested, and only then releasing and listing it. It assumes the port itself is done, as in A port, step by step (see `porting/step-by-step.md`). The scripts named here are in the porting toolkit (see `porting/toolkit.md`).

This is the routine behind the public port repositories of mods by other authors. Releases are the one step that waits for a headset run.

## Ask the author first

Ask before you write code, not when you are ready to publish. A port leans on the author's design, often on their decompiled or published source, and it will carry their name to players who will report bugs to them. Most authors say yes. Some ask for changes that improve the port.

Three things to settle in that conversation:

1. **Whether you may port and publish at all.** A repository with no licence file is not permission. "Anyone may port it", said by the author in public, is.
2. **How the port should be split.** Keep the author's structure unless they ask otherwise. A port that folds the mod's libraries into one DLL works, but other mods then have no Quest library to build on. [StingerReadded Quest](https://github.com/TownshipHarbor/StingerReadded) 0.2.0 ships three DLLs, [StingerReadded Quest](https://github.com/TownshipHarbor/StingerReadded), [CustomSkillsAPI Quest](https://github.com/TownshipHarbor/CustomSkillsAPI) and [HandOnSideStructurePatch Quest](https://github.com/TownshipHarbor/HandOnSideStructurePatch), exactly like the PC mod.
3. **Where it lives.** Some authors want the Quest build in their own repository. Ours live in one GitHub organisation for Quest ports of other people's PC mods (TownshipHarbor), one repository per port, named after the original mod. A port of your own mod does not belong in such an organisation: its Quest support goes with the mod's own repository.

Record the answer with the date. Then record two strings you will reuse everywhere: the author line and the licence line.

> **Rule: Until the author agrees, the port stays unpublished**
>
> A port can build, pass its checks and have its public copy ready. If the original has no licence and the author's answer is not recorded, it goes in no organisation and on no board. Permission is the gate, not code quality.

## Licences and what you may ship

The licence of the original decides what goes in your repository and what your `LICENSE` file says. These are the cases we have met:

| Licence situation | What the port ships |
|---|---|
| MIT | MIT `LICENSE` naming the original author and the port author |
| The MIT template with its placeholder (`[year] [fullname]`) left in | MIT `LICENSE` naming the original author for the current year |
| No licence file, with the author's explicit permission | No `LICENSE`. The board's `licence` field says what the author allows, for example "All rights reserved" |
| No licence file and no recorded answer | Nothing. The port is not published until the author agrees |

VMan allows anyone to port his mods, which is why the ports of [Portal Gun](https://github.com/calebv2/Portal-Gun), [Skill Tree Pages](https://github.com/calebv2/Skill-Tree-Pages) and [ATT Repair Shop Standalone](https://github.com/calebv2/ATT-Repair-Shop-Standalone) are public without a licence file.

An MIT licence lets you publish without asking, but ask anyway: it costs one message. Whatever you do, keep the original's copyright notice and `LICENSE`. Dropping them from a fork is the one thing MIT does not allow.

What never goes in a port's repository, whatever the licence:

- **Game binaries.** No `Managed` DLLs, no generated `Il2CppAssemblies` (they are generated from the game), no Unity or Meta DLLs. The builder supplies these at build time.
- **The loader.** [LemonLoader](https://github.com/LemonLoader/MelonLoader)'s `net8` folder is a build input, not your file.
- **The author's art, unless the licence covers it.** Our ports bake art from the author's own release on the builder's machine instead. [Repair Shop Quest](https://github.com/TownshipHarbor/RepairShop)'s `build.ps1` takes the path of the author's client `RepairShop.dll` and bakes its art from the bundles inside. [Portal Gun Quest](https://github.com/TownshipHarbor/PortalGun) and [Skill Tree Pages Quest](https://github.com/TownshipHarbor/SkillTreePages) take a clone of the author's repository and run `tools\bake.py`. The baked pack is ignored by git. The repository holds the recipe, not the art.
- **Decompiled code without permission.** Code taken from the author's release goes in only when the author agrees, and the README then says where it came from.

## Credit the original author everywhere

Credit goes in four places, with the same words in each:

- `MelonInfo`: the author string is `"<original author>, ported by <you>"`, for example `MelonInfo(typeof(SyncLib.SyncLib), "SyncLib", SyncLib.Core.Version, "MrDuckTheFifth, ported by Shadow")`. It is what a player sees in the loader's log.
- The README: the title is `# <Mod> for Quest`, the first paragraph names the author and the exact original version, a line links the original, and a Credits section names the author, the licence and the porter.
- The board entry: its `author` and `licence` fields (see Delivering mods: the board and the catalog (see `quest/mods-board.md`)).
- The repository name: the original mod's name, so a search finds both.

Use the author's own handle and spelling. Keep the mod's name: for a library, the Quest DLL keeps the PC assembly name, because mods that depend on it resolve it by name (`MelonAdditionalDependencies("CustomRecipesAPI")` works unchanged on Quest).

End every README with a line saying the mod is unofficial and fan made, not affiliated with or endorsed by the game's owners or developers.

## The README a stranger needs

The READMEs of our ports of CG-Nik's mods share one shape, taken from the [CustomRecipesAPI Quest](https://github.com/TownshipHarbor/CustomRecipesAPI) template:

1. Title and one paragraph: whose mod, which version, and for a library how much of the API matches (for that port: 73 of 73 public members).
2. `Original:` and the original's address.
3. **Install.** The headset path, `/sdcard/Android/data/com.Alta.ATownshipTale/files/MelonLoader/com.Alta.ATownshipTale/Mods/`, and which other Quest DLLs must sit beside it. Then the server side: the server runs the author's own PC DLL, unchanged. A Quest is never a server, so a port is the player side only.
4. **What a player's game needs from it.** Which parts run on the client and which run only on the server.
5. **Differences from the PC DLL.** A two-column table. For [CustomRecipesAPI](https://github.com/CG-Nik/CustomRecipesAPI): no `SpawnHelper.Spawn` patch because only a server smelts, `VanillaOreAndIngotItems` filled at the start of setup instead of at class load, a missing filter logs an error instead of throwing, setup also at frame 300 if the loader never calls late init, and copies of the game's objects instead of `new`.
6. **Porting a mod that uses it** (libraries only). What stays the same and what changes for a dependant.
7. **Building.** Which folders to put in `lemon\` and which script to run.
8. **Credits** and the unofficial line.

## A repository that builds for a stranger

The working folder of a port holds far more than the public needs: the PC twin, the member checker, test scripts, fixtures, notes. The public copy holds the Quest build only:

| Path | What |
|---|---|
| `src\` | The shared source reduced to the `QUEST` branch of every `#if` |
| `quest\` | The Quest project and `QuestNames.cs` |
| `tools\`, `res\` | Only when the build needs them: a bake script, an asset converter such as [QuestBundle](https://github.com/TownshipHarbor/MetalHandleMoulds) (in the [MetalHandleMoulds Quest](https://github.com/TownshipHarbor/MetalHandleMoulds) and [SyncLib Quest](https://github.com/TownshipHarbor/SyncLib) copies) |
| `README.md`, `LICENSE`, `build.ps1`, `.gitignore` | As above. `LICENSE` only where the original has one |
| `lemon\net8`, `lemon\Il2CppAssemblies` | Supplied by the builder, ignored by git |
| `lib\` | Quest builds of libraries this port references, supplied by the builder, ignored by git |

Two rules make it build elsewhere:

- **No absolute paths.** The project takes its inputs from MSBuild properties with relative defaults: `LemonNet8` defaults to `..\lemon\net8` and `LemonProxies` to `..\lemon\Il2CppAssemblies`, and a dependant references `..\lib\<Library>.dll`. A builder with the files elsewhere passes `-p:LemonNet8=<dir>`. All references are `Private="false"` so nothing from the game is copied into the output.
- **One command.** `build.ps1` builds `quest\<Name>.csproj` in Release into `build\`, stops on any error and prints the DLL's name and a short SHA-256. Ports that bake art take the original's path as a parameter and bake first.

The `.gitignore` from `new_port.py` covers `bin/`, `obj/`, `build/`, `lemon/`, `game/` and `lib/`. Add `*.pack` when the build bakes art. Before the first commit, `git status --short` should list source files only.

## Writing the public copy with publish.py

```powershell
py -3 publish.py <WORK>\MyMod <PUBLIC>\MyMod --title "# MyMod for Quest" --public <WORK>\MyMod\public --words private-words.txt --strip-comments --style
```

What it does, in order:

1. Refuses if the output is inside the work folder, or if the output already holds something whose README does not start with your title. That protects an unrelated folder from being wiped.
2. Empties the output except `.git`, after removing any directory junction or symlink first, so a clean never follows a link into your game or dump folders.
3. Copies `src\` and `quest\`, reducing each `.cs` file to its Quest branch and removing duplicate usings. `--strip-comments` removes comments with a string-aware stripper.
4. Copies each `--also` folder as is (`--also tools --also res`).
5. Copies `README.md`, `LICENSE`, `build.ps1` and `.gitignore` from the `--public` folder, or from the work folder when you give none.
6. Checks the copy: an absolute path in a project or script file fails, any line matching a pattern in the `--words` file fails, a missing `.gitignore` fails, and with `--style` a comment or long dash fails. It prints `<folder>: N files, clean` or the problems, and exits 1 on any.

`--check-only` runs step 6 on an existing copy without writing.

Keep the README, licence and build script in the `--public` folder of your work tree and edit them there. A rerun overwrites the copy, so an edit made in the copy is lost at the next refresh. Because `.git` survives, you rerun after every change and commit what `git status` shows.

The `--words` file is yours: one word or regular expression per line, for your user folder, your machine and tool names, and anything private your notes use. A useful list catches the user folder, the workspace name, and the word for the PC twin, which should not appear in a Quest-only copy. When a line legitimately needs such a word, change it in the source at the next version rather than letting the copy and the tested DLL diverge.

> **Note: Our copies have no comments at all**
>
> Our public sources carry no comments and no long dashes, a style rule each port's `build.ps1` also enforces on the work tree. That is a house style, not a requirement. `--strip-comments` exists for work trees that keep comments.

## Prove the public source makes the tested DLL

A reader who builds your repository should get the file you tested and the file players run, byte for byte. If they cannot, nobody can tell whether the source matches the release.

```powershell
.\build.ps1
(Get-FileHash build\MyModQuest.dll -Algorithm SHA256).Hash
(Get-FileHash <tested>\MyModQuest.dll -Algorithm SHA256).Hash
```

Build the public copy from its own folder, the way a stranger would, and compare its hash with the DLL that passed your checks. Our repositories' `build.ps1` writes to `build\`; a scaffold from `new_port.py` writes the Quest DLL to `build\quest\`. The kit's tests do exactly this comparison for a fresh scaffold.

> **Trap: Same source, different bytes**
>
> **Cause.** The .NET 8 SDK appends the git commit to `AssemblyInformationalVersion` when it builds inside a git repository (Source Link's default, `IncludeSourceRevisionInInformationalVersion=true`). Your work tree's commit is stamped into the tested DLL, and the public repository's own commit into a stranger's build. It shows up once the public copy becomes a repository of its own: a build that matched before stops matching.
>
> **Rule.** Set `<IncludeSourceRevisionInInformationalVersion>false</IncludeSourceRevisionInInformationalVersion>` and `<Deterministic>true</Deterministic>` in both projects (the `new_port.py` templates do). For a DLL already built with the stamp, either release a rebuild without it, or prove equality in two steps: rebuild the work tree with and without `-p:IncludeSourceRevisionInInformationalVersion=false`. If the stamped rebuild equals the tested DLL and the unstamped one equals the public build, the public source is the same code. MSBuild also reads environment variables as properties, so setting `IncludeSourceRevisionInInformationalVersion=false` in the environment covers a copy whose project you cannot touch.
>
> **Check.** The two hashes match.

> **Trap: A rebuild of a tested DLL that is not deterministic**
>
> **Cause.** The legacy .NET Framework `csc.exe`, which some PC builds use for C# 5 compatibility, does not produce identical bytes twice.
>
> **Rule.** Never rebuild a tested DLL before publishing it. Ship the file you tested, and for SDK builds prove the public source reproduces it.
>
> **Check.** Compare the hash of the shipped file with the one recorded at test time.

The cleanest form builds the hand-off from the public copy in the first place, without the commit stamp, so the released DLL is what a stranger builds.

## Repositories go public when the author agrees

Our flow per port:

1. Create the repository private, with no generated README, `.gitignore` or licence (they come from your copy).
2. Push the public copy. Look at `git status --short` first: only source files.
3. When the author says yes, make it public. A front page for the organisation (its `.github` repository, `profile\README.md`) lists each public port with a link to the original and what the server must run.

Use a repository-local git identity for these repositories (`git config user.name` inside the copy) so your global identity stays out of someone else's project history.

## Releases only after a headset run

A source repository can be public before the port has run on a headset. A release cannot. The checks in the toolkit (see `porting/toolkit.md`) and a run of the PC twin on a local test server catch a great deal, but only a headset shows that the loader accepts the mod, that the `#if QUEST` code works, that real hands can grab and dock, and that the picture is right. See Testing Quest mods (see `quest/testing-quest-mods.md`).

When the run passes:

1. Tag `v<version>` with the plain `x.y.z` from `MelonInfo`.
2. Attach the tested DLL, the exact file, plus the Quest builds of libraries it needs if they are not released elsewhere.
3. In the notes, say which side changed: player side only for every port, with the server still running the author's unchanged PC mod and which version of it. Say what the headset run did not cover, for example a rejoin with an item still docked on the body.

A release is for people who install by hand with adb (Headset operations with adb (see `quest/headset-operations.md`)). Players on the in-game board get the catalog's copy, which does not change when you tag.

## Listing on the board

The in-game Download board lists mods from a catalog, and most Quest players install from it. The board itself is on Delivering mods: the board and the catalog (see `quest/mods-board.md`). What matters when you list a port:

- **One entry per DLL**, with `id`, `file` (`Mods/<Name>.dll` on the headset), `version`, `optional`, `title`, a `line` of at most 200 characters, `author` and `licence`. Ports are optional packages.
- **`requires`** names the library entries a port needs: [MetalHandleMoulds Quest](https://github.com/TownshipHarbor/MetalHandleMoulds) requires [CustomRecipesAPI Quest](https://github.com/TownshipHarbor/CustomRecipesAPI), and [StingerReadded Quest](https://github.com/TownshipHarbor/StingerReadded) 0.2.0 requires [CustomSkillsAPI Quest](https://github.com/TownshipHarbor/CustomSkillsAPI) and [HandOnSideStructurePatch Quest](https://github.com/TownshipHarbor/HandOnSideStructurePatch).
- **A new version number for every new DLL.** The board compares versions as semver, so a new file under an old version never reaches a headset.
- **List only the tested file.** Hand over the exact DLL that passed, with its SHA-256. A DLL whose hash is not the tested one is a different build and needs its own test and its own version.

> **Trap: Ports listed before their headset run**
>
> **Cause.** A port listed after passing on a local test server, before any headset run, reaches players unproven, and the first player report is its first real run. A report of a broken port can also come from a headset where the port is missing or inactive, and without the platform and install list there is no telling which.
>
> **Rule.** If you list before a headset run, say so in the listing and treat the first player report as run 1. Get the platform, the loader log and the installed file list with the report.
>
> **Check.** The log's version line shows which DLL actually loaded.

> **Trap: A hand-pushed copy beside a board copy**
>
> **Cause.** A DLL pushed by hand over a file the board manages may be treated as the player's own and stop updating, and two copies of one mod load side by side.
>
> **Rule.** One file per mod. Never hand-replace a board-managed file. Tell testers the same.
>
> **Check.** List the headset's `Mods` folder.

## After publishing

- Refresh the copy with `publish.py` after every change, rebuild, re-prove the hash, then commit.
- Bump the version for every new DLL, in `MelonInfo`, the release tag and the board entry together.
- Credit changes go in the `--public` README, not in the copy.
- Run the port review checklist (see `porting/checklist.md`) once more before each release.

How each of our ports went through this is in the port case studies (see `porting/case-studies/index.md`).


---

# Port review checklist

File: `porting/checklist.md`

A list to run before calling a port done.

Run this list before you hand a Quest port to a tester, again before you list it, and once more before you tag a release. Each line is one check; the link goes to the page that explains it. A line you cannot tick is either a fix or a sentence in the README saying what was not checked.

## Before you start

- [ ] The author's permission is recorded, or the licence allows a port. A repository with no licence is not permission. (Publishing a port (see `porting/publishing-a-port.md`))
- [ ] You have the exact release servers run: DLL, tagged source, bundles, every library version, checksums compared. (A port, step by step (see `porting/step-by-step.md`))
- [ ] Decompiles used `Managed` and `MelonLoader\net35` as references, so `out` is not shown as `ref`. (Reverse engineering the game (see `setup/reverse-engineering.md`))
- [ ] `port_check.py` was run on the PC DLL and every blocker has a plan. (The porting toolkit (see `porting/toolkit.md`))
- [ ] You know which code runs only on the server. It gets no Quest code. (Porting PC mods to Quest (see `porting/index.md`))

## Project

- [ ] One `src\` tree, a `quest\` net8 project defining `QUEST`, a PC twin defining `TWIN`. (A port, step by step (see `porting/step-by-step.md`))
- [ ] `MelonGame("Alta", "Att_Quest")` on the Quest build. The PC name makes the loader skip the mod. (IL2CPP rules for this game (see `quest/il2cpp-rules.md`))
- [ ] `MelonInfo` version is plain `x.y.z`, author is `"<original author>, ported by <you>"`. (Publishing a port (see `porting/publishing-a-port.md`))
- [ ] The twin refuses to run on a server (`Application.isBatchMode` or `/start_server`). A library's twin keeps the PC assembly name so the author's dependants load on it. (Testing Quest mods (see `quest/testing-quest-mods.md`))
- [ ] A library port keeps the PC assembly name, version, namespaces and every public signature. (The porting toolkit (see `porting/toolkit.md`))
- [ ] Dependants declare `MelonAdditionalDependencies` as on PC and reference the Quest build of the library. (Project layout (see `setup/project-layout.md`))
- [ ] Both projects set `Deterministic` true and `IncludeSourceRevisionInInformationalVersion` false. (Publishing a port (see `porting/publishing-a-port.md`))
- [ ] The Quest project builds Release. A Debug build turns off JIT optimisation on the headset. (Performance on Quest (see `quest/performance-on-quest.md`))

## Source

- [ ] No `new` of a game type and no `new Il2CppReferenceArray<T>()`: clone, `Instantiate`, `.Copy()`, `ScriptableObject.CreateInstance(Il2CppType.Of<T>())` or reuse. (Mono to IL2CPP translation table (see `porting/translation-table.md`))
- [ ] Every clone gets fresh lists for each list field the mod or the game will write. (Mono to IL2CPP translation table (see `porting/translation-table.md`))
- [ ] No reflection by name on game types. Private fields are proxy properties. (IL2CPP rules for this game (see `quest/il2cpp-rules.md`))
- [ ] No `is` or `as` on game types: `TryCast<T>()`. Identity by `Pointer`. (Mono to IL2CPP translation table (see `porting/translation-table.md`))
- [ ] Generic Unity calls go through `Il2CppType.Of<T>()`, and every generic instance used exists in the game build. (IL2CPP rules for this game (see `quest/il2cpp-rules.md`))
- [ ] Managed arrays and lists stored in game fields are converted to Il2Cpp arrays and lists. (Mono to IL2CPP translation table (see `porting/translation-table.md`))
- [ ] Game delegates made with `DelegateSupport.ConvertDelegate`. (Mono to IL2CPP translation table (see `porting/translation-table.md`))
- [ ] No game stream peeked and rewound: parse a `Clone()`. (Quest trap list (see `quest/quest-traps.md`))
- [ ] No `HashedGeneralValue<T>.Get` before items load. A miss on an empty table breaks lookups for the session. (Quest trap list (see `quest/quest-traps.md`))
- [ ] Setup does not assume load order: late start, retries while registries or the prefab map fill, lookups by hash. (A port, step by step (see `porting/step-by-step.md`))
- [ ] Quest child and asset names were checked in Quest data, not assumed from PC. (Quest trap list (see `quest/quest-traps.md`))
- [ ] No whole-scene searches in ticks. (Performance on Quest (see `quest/performance-on-quest.md`))
- [ ] Ticks null-check every streamed object they hold. (Quest trap list (see `quest/quest-traps.md`))

## Harmony

- [ ] No patch on a method with a struct parameter, by value or by `out`/`ref`. (Harmony on Quest (see `quest/harmony-on-quest.md`))
- [ ] No transpilers, no patches on targets missing on Quest. (Harmony on Quest (see `quest/harmony-on-quest.md`))
- [ ] Patches applied once: either the loader's automatic patching or a manual `Patch`, never both. (Harmony on Quest (see `quest/harmony-on-quest.md`))
- [ ] Manual patches are counted and logged. (Harmony on Quest (see `quest/harmony-on-quest.md`))
- [ ] Patches on small methods, property accessors and generics have a fallback or a check that they fire. (Harmony on Quest (see `quest/harmony-on-quest.md`))

## Assets

- [ ] No PC bundle loaded on the headset as is, and no `AssetBundle.LoadFromStream`. (Assets on Quest (see `quest/assets-on-quest.md`))
- [ ] Mesh-only bundles converted with `questbundle`, everything else baked or rebuilt for Android. (The porting toolkit (see `porting/toolkit.md`))
- [ ] The DLL embeds the bundle you converted (`questbundle --embedded`). (The porting toolkit (see `porting/toolkit.md`))
- [ ] Every asset the mod loads or creates has `DontUnloadUnusedAsset`. (Assets on Quest (see `quest/assets-on-quest.md`))
- [ ] No `Shader.Find("Standard")` or legacy shaders: `Township Tale/Cheap/SimpleStandard` or Unlit. (Assets on Quest (see `quest/assets-on-quest.md`))
- [ ] Text uses TextMeshPro, created on an active object, not `TextMesh` setters. (Quest trap list (see `quest/quest-traps.md`))

## Network and server parity

- [ ] Message numbers are the original's, and a shared number has one owner that forwards. (Message number registry (see `reference/message-numbers.md`))
- [ ] Custom prefabs, items and hashes match the server's exactly: entity list, order, behaviours, grab setup. (PC content on Quest (see `quest/pc-content-on-quest.md`))
- [ ] The shape is printed and compared with the PC server's output, and the mod refuses to register on a difference. (Testing Quest mods (see `quest/testing-quest-mods.md`))
- [ ] On a server without the original mod, the port stays idle and logs at most a few lines. (Testing Quest mods (see `quest/testing-quest-mods.md`))

## Build checks

- [ ] `quest_lint.py` reports no errors, and each "check" line was read. (The porting toolkit (see `porting/toolkit.md`))
- [ ] `membercheck` is green against `dump.cs` (`--strict` for libraries), with an allow file you can justify line by line. (The porting toolkit (see `porting/toolkit.md`))
- [ ] `dumpcheck` reports 0 missing against `DummyDll`. (The porting toolkit (see `porting/toolkit.md`))
- [ ] Generic calls the checkers list were checked by hand in the dump. (Testing Quest mods (see `quest/testing-quest-mods.md`))
- [ ] `apidiff` shows no missing public surface (libraries). (The porting toolkit (see `porting/toolkit.md`))
- [ ] `port_check.py` on the Quest DLL says it is a Quest build already. (The porting toolkit (see `porting/toolkit.md`))

## PC twin on a local test server

- [ ] The server runs the author's unchanged PC mod. (A port, step by step (see `porting/step-by-step.md`))
- [ ] The author's own PC client was run as the reference, and its state lines captured. (Testing Quest mods (see `quest/testing-quest-mods.md`))
- [ ] The twin prints the same lines as the reference. (Testing Quest mods (see `quest/testing-quest-mods.md`))
- [ ] A stock client run shows the gap the mod fills. (Testing Quest mods (see `quest/testing-quest-mods.md`))
- [ ] For a library, a dependant by the author ran on your library's twin. (Testing Quest mods (see `quest/testing-quest-mods.md`))
- [ ] The twin ran in the Quest scene joined as a headset. Differences there are written down as limits of a PC client or fixed. (Testing Quest mods (see `quest/testing-quest-mods.md`))
- [ ] Graphics were compared with the author's client, not a headless server. (Testing Quest mods (see `quest/testing-quest-mods.md`))

## Package and headset run

- [ ] The hand-off holds the tested DLL, its libraries' Quest DLLs, the server versions it needs and a list of differences from PC. (A port, step by step (see `porting/step-by-step.md`))
- [ ] An expected-lines file for the log and a list of headset checks that asks only what a headset shows. (Testing Quest mods (see `quest/testing-quest-mods.md`))
- [ ] The server runs the original mod and the Quest scene, and is open. (Joining community servers from Quest (see `quest/joining-community-servers.md`))
- [ ] The log was pulled before the game restarted, and searched, not shared whole. (Headset operations with adb (see `quest/headset-operations.md`))
- [ ] Every expected line is in the log, every headset check passed, and what was not covered is written down. (Testing Quest mods (see `quest/testing-quest-mods.md`))

## Publish and list

- [ ] The README credits the author, links the original, states the server side and the differences, and ends with the unofficial line. (Publishing a port (see `porting/publishing-a-port.md`))
- [ ] `LICENSE` matches the original's situation. No game, loader, proxy or author art files in the repository. (Publishing a port (see `porting/publishing-a-port.md`))
- [ ] `publish.py` reports clean, with your private-words file. (The porting toolkit (see `porting/toolkit.md`))
- [ ] The public copy built from its own folder gives the tested DLL's hash. (Publishing a port (see `porting/publishing-a-port.md`))
- [ ] The release waits for a passing headset run and carries the exact tested file. (Publishing a port (see `porting/publishing-a-port.md`))
- [ ] The board entry has a new version, `requires` for every library, author and licence lines. (Delivering mods: the board and the catalog (see `quest/mods-board.md`))
- [ ] If listed before a headset run, the listing says so. (Publishing a port (see `porting/publishing-a-port.md`))


---

# Port case studies

File: `porting/case-studies/index.md`

Real ports of PC mods to the Quest build and what each one taught.

Each page in this section is one real port of a PC mod to the Quest build: what the PC mod does, what had to change for IL2CPP and why, how it was checked, and where it stands. Together they cover libraries other mods depend on, content mods built on those libraries, mods with their own network messages, mods with art, and ports by other authors. The method they all follow is on A port, step by step (see `porting/step-by-step.md`), and the before and after code pairs they share are on the translation table (see `porting/translation-table.md`).

## How to read them

Every port here is the player side only. A Quest is never a server, so the server keeps running the original author's PC mod unchanged, and PC players keep the original client. Each case study states the original version the server must run.

Status is given in plain words, and the difference matters:

- **Verified live**: the port loaded and was checked on a real Quest headset.
- **Verified on a local test server**: the PC twin of the same source passed on a local test server, against the author's real server mod, usually also in the Quest scene joined as a headset. The IL2CPP-only code was checked offline by questlint, the Quest member checker and, on later ports, quest-dumpcheck, but has not run on a headset.
- **Built, not run**: it compiles and passes the offline checks only.

"Listed" means the port is on the in-game Download board (Delivering mods: the board and the catalog (see `quest/mods-board.md`)). A listed port is not necessarily verified live; each page gives its proof level. "Public source" means a public repository holds the Quest-only copy described on Publishing a port (see `porting/publishing-a-port.md`). None of those repositories has a release yet.

The size column counts the game and Unity members the port's member checker resolved against the Quest build, where that number was recorded. It is a rough measure of how much of the game a port touches, not of effort.

## The ports

| Case study | Original mod and author | Kind | Size | Main lesson | Status |
|---|---|---|---|---|---|
| Custom Recipes API (see `porting/case-studies/customrecipesapi.md`) | [CustomRecipesAPI](https://github.com/CG-Nik/CustomRecipesAPI) v10 by CG-Nik | Library for moulds, smelting recipes and chisel shapes | 73 public members kept; 43 game members | Port only what the client runs, clone donors instead of `new`, and gate the API with `apidiff` | [CustomRecipesAPI Quest](https://github.com/TownshipHarbor/CustomRecipesAPI) 1.0.0: verified on a local test server, public source, listed |
| Metal Handle Moulds (see `porting/case-studies/metalhandlemoulds.md`) | [MetalHandleMoulds](https://github.com/CG-Nik/MetalHandleMoulds) v6 by CG-Nik | Content mod on the recipe library, with an asset bundle | 20 game members | A bundle of only meshes and scripts converts to Android by one header field, proved byte for byte | [MetalHandleMoulds Quest](https://github.com/TownshipHarbor/MetalHandleMoulds) 1.0.0: verified on a local test server, public source, listed |
| Stinger Readded (see `porting/case-studies/stingerreadded.md`) | [StingerReadded](https://github.com/CG-Nik/StingerReadded) v10 by CG-Nik | Skill mod: a cut skill and a new slot | 50 game members | A bundle asset that copies a game asset can be rebuilt on the headset; child names differ per platform; keep the author's DLL split | [StingerReadded Quest](https://github.com/TownshipHarbor/StingerReadded) 0.2.0: verified on a local test server, public source, listed |
| Custom Skills API and Hand On Side (see `porting/case-studies/customskillsapi-and-handonside.md`) | [CustomSkillsAPI](https://github.com/CG-Nik/CustomSkillsAPI) v5 and [HandOnSideStructurePatch](https://github.com/CG-Nik/HandOnSideStructurePatch) v2 by CG-Nik | Two small libraries | 24 public members kept; 33 and 6 game members | Reset clones to constructor state with fresh lists; the author's own dependant running on your library is the strongest parity proof | [CustomSkillsAPI Quest](https://github.com/TownshipHarbor/CustomSkillsAPI) and [HandOnSideStructurePatch Quest](https://github.com/TownshipHarbor/HandOnSideStructurePatch) 1.0.0: verified on a local test server, public source, listed |
| SyncLib (see `porting/case-studies/synclib.md`) | [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) 1.0.4 and 1.1.1 by MrDuckTheFifth | Networking library for custom items on message 18 | Two wire versions | Copy the original's quirks for parity; foreign MonoBehaviours load as missing scripts, so read their data; a shared message needs one owner | [SyncLib Quest](https://github.com/TownshipHarbor/SyncLib) 0.1.0: verified on a local test server, public source, listed |
| Skill Tree Pages (see `porting/case-studies/skilltreepages.md`) | [Skill Tree Pages](https://github.com/calebv2/Skill-Tree-Pages) 0.3.1 by VMan | UI mod on the skill shrines | 114 game members | Detect a modded server per message; never rewind a game stream; accept a repeated wire header | [Skill Tree Pages Quest](https://github.com/TownshipHarbor/SkillTreePages) 0.1.0: verified on a local test server, public source, listed |
| Repair Shop (see `porting/case-studies/repairshop.md`) | [ATT Repair Shop Standalone](https://github.com/calebv2/ATT-Repair-Shop-Standalone) 0.2.30 by VMan | Structure with animated workers, baked art and its own messages | 478 game members | Bake art from the author's release at build time; embedded entity order matters; many Unity members are stripped | [Repair Shop Quest](https://github.com/TownshipHarbor/RepairShop) 0.1.1: verified on a local test server, public source, listed |
| Portal Gun (see `porting/case-studies/portalgun.md`) | [Portal Gun](https://github.com/calebv2/Portal-Gun) 0.2.5 by VMan | Physics gadget with portals and doorways | 286 game members | No struct-parameter patches; never change `standableMask`; mark every created asset to stay loaded | [Portal Gun Quest](https://github.com/TownshipHarbor/PortalGun) 0.1.1: 0.1.0 verified live on a headset, 0.1.1 on a local test server; public source, listed |
| Satchel (see `porting/case-studies/satchel.md`) | [Satchel](https://github.com/Cheeto35/Satchel) 1.0.0 by Cheeto35 | Wearable inventory item with fixed hashes | Not recorded | An out-struct Harmony patch crashed the headset at the first dock; refuse to register on a shape mismatch | SatchelQuest 1.0.2: verified live on a headset, listed; source not public |
| Gourd Hoops (see `porting/case-studies/gourdhoops.md`) | [GourdHoops](https://github.com/Nyx12012/-Server-Mod-GourdHoops) 1.0.0 by Shadow | Small dock rule change with a server half | 29 game members | Reuse a game instance instead of building one; drive the real dock path when a test hand cannot dock | GourdHoops Quest 1.0.0: verified on a local test server, listed |
| Hydrate or Dierate (see `porting/case-studies/hydrateordierate.md`) | Hydrate or Diedrate by TheRavenSeb | Survival mod: thirst and drinking | `port_check.py` found 2 blockers, 12 rewrites, 1 risk | Size a port before starting; check a custom message type can travel; gate client traffic on the local player | Hydrate or Diedrate Quest 0.0.3, the author's own port: loading verified live on a headset, listed |
| Armor on Quest (see `porting/case-studies/armor.md`) | [ArmorRestored](https://github.com/Nyx12012/ArmorRestored) by Shadow; the 0.5.x line is VMan's armor mod with its Quest port by Fizzjay | Armour items, worn pieces and stands | Not recorded | Client grab setup must match the server's clone; the server speaks first at the join; test a worn-item mod with two wearers | The 0.5.1 Quest build: verified on a local test server and live on a headset, listed |

## What the ports have in common

- **Same layout.** Shared `src\` with `#if QUEST`, a net8 Quest project, a PC twin, a member checker and one build script that runs every check. The porting toolkit (see `porting/toolkit.md`) is that layout made public.
- **Same failures.** The traps that cost the most were the same across ports: constructing game types, struct-parameter Harmony patches, stripped Unity members that compile fine against the wrappers and have no code on the headset, assets unloaded behind the mod's back, and PC bundles on Android. Each is on the Quest trap list (see `quest/quest-traps.md`).
- **Same proof.** The author's own PC client on the same server is the reference. A port passes when its twin prints what the author's client prints, and a stock client shows the gap.

Before calling a port of your own finished, run the port review checklist (see `porting/checklist.md`).


---

# Custom Recipes API

File: `porting/case-studies/customrecipesapi.md`

Porting a recipe API library that other mods depend on.

[CustomRecipesAPI](https://github.com/CG-Nik/CustomRecipesAPI) by CG-Nik is a library: on its own it adds nothing a player sees, and other mods call it to add moulds, smelting recipes and chisel shapes. That makes it the first thing to port before any of its dependants can reach a headset, and it sets the hardest rule a library port has: the Quest build must offer exactly the PC API, or every dependant needs a port of its own changes on top. This page covers how [CustomRecipesAPI Quest](https://github.com/TownshipHarbor/CustomRecipesAPI) was built from release v10, how it was checked without a headset, and what you can reuse for any library port.

The general method is on A port, step by step (see `porting/step-by-step.md`). The before and after pairs used here are collected on the translation table (see `porting/translation-table.md`).

## What the PC library does

Release v10 (its `MelonInfo` says `1.0.0`) runs on the server and on every PC client. It gives dependants:

- A `MouldDefinition` registry for custom moulds, filled through `SetUpMould`.
- Smelting recipes (`SmeltingRecipe`) added to the smelter's unlock list through `SmelterUpgrades`.
- Chisel shapes (`ChiselDefinition`) with a book page in the Chiseling page collection (716).
- Extra entries in the press and ore dock filters (`PickupDockSettings.IncludedItems`): the lists `itemsToAddToStandardMouldPress`, `itemsToAddToHebiosMouldPress`, `itemsToAddToSmelter` and `itemsToAddToSmelterAutodock` (the last one adds the `tags/Smelter Autodock` tag to an item).
- Smelter spawn offsets: `smelterSpawnPositionOffsets` and `smelterSpawnRotationOffsets`, applied by a Harmony prefix on `SpawnHelper.Spawn` that walks the call stack to see whether the caller is the smelter's `<TrySmelt>d__` state machine.
- Four events for ordering: `PreSetUpRecipes`, `SetUpRecipes`, `PostSetUpRecipes` and `PostPatches`.

It also exposes `VanillaOreAndIngotItems`, a `Dictionary<int, Item>` of the fifteen vanilla ores and ingots keyed by item hash, with the enum `VanillaOreAndIngotIndexers` naming the keys (`CopperOre = 42614` through `WhiteGoldIngot = 24016`: 42614, 42566, 5732, 5698, 4758, 5802, 7204, 17090, 57718, 60398, 24084, 32224, 16422, 30996, 24016), and an enum `PageCollectionHashes`:

| Member | Hash |
|---|---|
| `BlacksmithBasicsCollection` | 11654 |
| `ChiselingCollection` | 716 |
| `EdibleObjectsCollection` | 17390 |
| `GenericCraftingCollection` | 57634 |
| `HuntingBasicsCollection` | 29810 |
| `MiningBasicsCollection` | 13678 |
| `StewIngredientCollection` | 62188 |
| `StewingRecipesCollection` | 27908 |
| `WoodcuttingBasicsCollection` | 48982 |

The PC code uses the usual Mono habits: reflection on private fields, `new ItemCount()` and `new PrefabSpawnPosition()`, LINQ over `Item.All` and `Resources.FindObjectsOfTypeAll<PickupDockSettings>()`, and `Resources.Load<PickupTag>(path)`.

## The plan: port only what the client runs

A Quest headset is never a server. The server keeps running CG-Nik's own PC DLLs, and the port is player side only. So the first question was which parts of the library a client actually uses:

- **The mould registry.** A `Mould` item syncs over the network as a hash, and the client resolves that hash in its own `MouldDefinition` registry. Without the entry, the pressed mould has no definition on the headset.
- **The press dock filters.** `PickupDock.CheckAllowed` runs on the client when a player docks an item by hand. If the client's filter lacks the item, the press refuses it locally even though the server would accept it.
- **Chisel definitions and the chiseling page collection**, which the client shows.

Smelting and the `SpawnHelper.Spawn` patch run only on the server. The Quest build therefore has no Harmony patch at all. That is not a simplification for its own sake: every Harmony patch on Quest is a risk (see Harmony on Quest (see `quest/harmony-on-quest.md`)), and a patch on a stack-walking prefix would also depend on state machine names that IL2CPP may change.

> **Rule: Size the port by what the client executes**
>
> Read which code paths run on a client and which only on a server before you write anything. Server-only code needs no Quest version, because the server keeps the PC DLL. `port_check.py` reports server-only paths it can see; see the porting toolkit (see `porting/toolkit.md`).

## The layout

The port follows the shape every port of ours uses: one source tree compiled twice. The public repository holds a Quest-only copy of this source, of the kind the kit's `publish.py` writes (see Publishing a port (see `porting/publishing-a-port.md`)): the PC twin project, the PC side of each `#if QUEST`, the test mod and the checker stay in the working folder.

| Path | What |
|---|---|
| `src/Core.cs` | CG-Nik's v10 public surface, member for member (73 public members). |
| `src/Plat.cs` | Most game touches, behind `#if QUEST`: IL2CPP properties on Quest, reflection in the PC twin. |
| `src/Port.cs` | Version, setup timing, counters for the ready line. |
| `quest/` | `net8.0` project, `DefineConstants QUEST`, references [LemonLoader](https://github.com/LemonLoader/MelonLoader)'s `net8` folder and the generated `Il2CppAssemblies`, plus `QuestNames.cs`. |
| `twin/` | `net472` project, `DefineConstants TWIN`: the same source as a PC client mod, used only for testing on a PC. |
| `test/CraTest/` | One test mod source built for PC and for Quest. It calls every API method and prints one `crapi` line per thing set up. |
| `check/` | The Quest member checker. |
| `tools/ApiDiff/` | Public surface comparison with the PC DLL. |

The Quest project keeps the assembly name `CustomRecipesAPI`, so mods that reference the PC DLL resolve the Quest one unchanged. `QuestNames.cs` adds global usings for `Il2Cpp`, `Il2CppAlta`, `Il2CppAlta.Blacksmithing` and the other game namespaces, plus empty `namespace Alta { }`, `namespace Alta.Blacksmithing { }` and so on, so the shared source's `using Alta;` lines still compile against the wrappers. `new_port.py --library` writes this shape for you.

The PC twin refuses to run on a server: if `Application.isBatchMode` is true or the command line holds `/start_server`, it logs an error and sets nothing up, because a server must run CG-Nik's DLL.

## Every change, file by file

### The assembly attributes

The author string reads `CGNik, ported by Shadow`, the version comes from `Port.Version`, and the game name switches per build:

```csharp
[assembly: MelonInfo(typeof(CustomRecipesAPI.Core), "CustomRecipesAPI", CustomRecipesAPI.Port.Version, "CGNik, ported by Shadow", null)]
#if QUEST
[assembly: MelonGame("Alta", "Att_Quest")]
#else
[assembly: MelonGame("Alta", "A Township Tale")]
#endif
```

A Quest build that still names `A Township Tale` is skipped by the Quest game as incompatible. `quest_lint.py` reports it as `melon-game`.

### The removed patch, kept as an empty class

The `SpawnPatch` prefix and its patch call are gone from the port, but `public class SpawnPatch { }` stays as an empty class. It is part of the public surface, and `apidiff` would report it missing otherwise. Keeping dead members is the price of a byte-compatible API.

### Setup moves out of class load

On PC, `VanillaOreAndIngotItems` is filled in a static initialiser with fifteen `Item.All.Where(item => item.Hash == ...).First()` calls, which run when the class loads. On Quest the game's tables may not be loaded at that point, and LINQ does not compile over IL2CPP enumerables anyway. The port leaves the dictionary empty at class load and fills it at the start of setup through registry lookups.

Setup itself runs at `OnLateInitializeMelon`. If [LemonLoader](https://github.com/LemonLoader/MelonLoader) never calls late init, `Port` subscribes to `MelonEvents.OnUpdate` and runs setup at frame 300 instead. No injected `MonoBehaviour` and no coroutine is involved, which keeps the port clear of IL2CPP type registration.

### Registry lookups instead of LINQ

Every `X.All.Where(...).First()` became a lookup in the game's hashed registry. The wrappers expose the private static `items` dictionary as a property of an `Il2CppSystem` dictionary type:

```csharp
internal static T Find<T>(uint hash) where T : HashedGeneralValue<T>
{
    HashedGeneralValue<T>.CheckItems();
    Il2CppSystem.Collections.Generic.Dictionary<uint, T> items = HashedGeneralValue<T>.items;
    return items != null && items.ContainsKey(hash) ? items[hash] : null;
}
```

The twin reads the same dictionary through reflection on the private `items` field. The Axe Head Curve Mould (22952), whose allowed materials every new mould copies, is found this way, and a missing one logs an error instead of throwing.

`Resources.FindObjectsOfTypeAll<PickupDockSettings>().Where(...).First()` became a loop over the non-generic call with `Il2CppType.Of<PickupDockSettings>()`, logging a not-found error rather than throwing. `Resources.Load<PickupTag>(path)` became `Resources.Load(path, Il2CppType.Of<PickupTag>())` plus `TryCast`.

### Field writes

In the wrappers every game field, public or private, is a property, so the reflection writes became plain assignments:

```csharp
#if QUEST
            component.definition = definition;
#else
            Write(component, "definition", definition);
#endif
```

`Write` in the twin is a `FieldInfo.SetValue` that walks up the `BaseType` chain.

### No `new` of a game type

PC code made `new ItemCount()` and `new PrefabSpawnPosition()`. Constructing a game type through its wrapper ends in a native exit on the game's main thread, so the port copies objects the game already made:

| PC | Quest port |
|---|---|
| `new ItemCount()` | `MemberwiseClone` of smelting recipe 31642's first input |
| `new PrefabSpawnPosition()` | clone of chisel definition 46222's first prefab entry |
| a new `SmeltingRecipe` | `Object.Instantiate` of recipe 31642 |
| a new `ChiselDefinition` | `Object.Instantiate` of chisel definition 46222 |
| allowed materials for a mould | copied from Axe Head Curve Mould 22952 |
| `ScriptableObject.CreateInstance<MouldItemComponent>()` | `ScriptableObject.CreateInstance(Il2CppType.Of<MouldItemComponent>())` plus `TryCast` |
| the Simple Server default upgrades | `SmelterUpgrades` 5674 |

The clone helper:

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

The generic `CreateInstance<T>` is avoided because IL2CPP keeps only the generic instances the game itself used. The non-generic overload takes an `Il2CppSystem.Type`.

### Arrays and lists

Game `T[]` fields are `Il2CppReferenceArray<T>` on Quest. Recipe arrays and page arrays are built from `Il2CppSystem.Array.CreateInstance` and wrapped by pointer, the one array construction the member checker allows:

```csharp
static Il2CppReferenceArray<T> Array<T>(IList<T> list) where T : Il2CppSystem.Object
{
    Il2CppSystem.Array made = Il2CppSystem.Array.CreateInstance(Il2CppType.Of<T>(), list.Count);
    Il2CppReferenceArray<T> array = new Il2CppReferenceArray<T>(made.Pointer);
    for (int i = 0; i < list.Count; i++) array[i] = list[i];
    return array;
}
```

Filter lists are game lists: the port mutates them in place and compares entries by native pointer (`a.Pointer == b.Pointer`), because `Contains` on a wrapper list compares managed wrapper objects, not the native objects behind them. `AddUnique` returns how many items it added (or, for a tag, whether it added it), and the counts feed the ready line.

### One failing dependant does not stop the others

Raised as a plain multicast delegate, one dependant that throws would stop every subscriber after it. Release v10 already avoids that with a private `InvokeEach` over `GetInvocationList()`, which logs the failing subscriber's type and assembly and continues. The port keeps the same behaviour, and it matters more on Quest, where a dependant may be a port with its own unproven parts.

### The ready line

Setup ends with one line a headset log can be checked against:

```
ready: N moulds, N smelting recipes, N chisel shapes, N pages added, N filter entries added, setup took X s
```

Setup took 4.5 to 6 seconds on the PC twin, all inside the first `SetUpMould`, once at startup.

## How it was checked

All of this ran without a headset. The build runs, in order:

1. A style check.
2. The twin build, the Quest build, and both builds of the test mod.
3. The Quest member checker against the Quest `dump.cs`, on the library and the test mod together: 43 game and Unity members called, each with native code; no constructed game type; no reflection on game types; no `is` or `as` on a wrapper type. In the public kit this is `membercheck`.
4. `apidiff` against CG-Nik's v10 DLL: 73 of 73 public members present, with the `Il2CppSystem.`, `Il2CppAlta.` and `Il2Cpp.` prefixes mapped back.
5. `quest_lint.py`: 0 errors.

Then four runs on a local test server. The server ran CG-Nik's real v10 in every run. The client ran:

| Client | Result |
|---|---|
| the port's PC twin | passed |
| no mod (stock control) | failed as it should: the press refuses the handle with `NotIncludedItem`, and the pressed mould has no definition |
| CG-Nik's real PC DLL (the reference) | passed |
| the twin in the Quest scene | passed |

The twin and CG-Nik's DLL printed identical client state, sixteen lines compared line for line. The test press used Mould Press 13362, blank crafted mould 38578 and mould item 32694, and produced mould hash 64911 (an axe head).

> **Trap: A PC test client cannot dock an item into the press**
>
> **Cause.** A flatscreen hand cannot dock by physics, so the press never sees the item.
>
> **Rule.** Have the test mod drive the client's own check and dock path from code, with the real held item. That exercises the same client-side filter a real hand would. The physical release stays a headset check.
>
> **Check.** The stock control must fail this step with `NotIncludedItem`. If it passes, the check is not testing the filter.

The stock control is what gives the other runs meaning: it proves that the step fails when the library is absent, so a pass with the twin is the library's doing.

More on this way of testing is on Testing Quest mods (see `quest/testing-quest-mods.md`).

## What only a headset can show

The port has not run on a headset. A headset is needed for: [LemonLoader](https://github.com/LemonLoader/MelonLoader) loading it, a real hand docking a handle into a press, and the pressed mould's picture. Compare the headset log with the lines the twin printed, line for line.

## More traps of library ports

These hold for any library port that builds game definitions (liquids, effects, recipe pages) on the client. They were found at build time and verified on a local test server with a PC twin; none has run on a headset.

- **Prove a copied asset owns its data.** A liquid made by `Object.Instantiate` of the game's Water (`44872`) may still share Water's `LiquidData`; writing to it would change Water for the whole game. Compare the copy's `Data` with Water's by native pointer and refuse to continue if they are the same. Give every definition you build `hideFlags = HideFlags.DontUnloadUnusedAsset`, because the game's asset unload cannot see references held by managed code.
- **Other donors.** New effect application entries come from `existing.Copy()` of a game entry; a code effect can stand in as a copy of the game's Inate effect (`22728`, whose `Apply` is empty); recipe pages are clones of a game `StewRecipe` and `CookableCollectionDefinition`.
- **The game's own `Item.GetComponent`.** It is not Unity's method. On Quest call the non-generic `item.GetComponent(Il2CppType.Of<T>(), null)` and `TryCast` the result.
- **Stripped helpers.** `ColorUtility.ToHtmlStringRGB` has no code in the Quest build; format colour text yourself. The Quest member checker finds such members.
- **Count the files in the build.** A project with `EnableDefaultCompileItems` false and no `<Compile>` items compiles nothing and still succeeds.
- **The namespaces are `Il2CppAlta.*`.** `Il2Cpp.Alta.*` does not exist. Renaming usings is not a port: reflection, collections, delegates, attributes and construction all differ, and about 40 `GetField(..., NonPublic)` or `AccessTools.FieldRefAccess` calls on proxies in a fork that only renames usings return null or throw.
- **Dump what was built on both sides.** A small probe that prints every liquid, effect, page and food the library built, on the server and on the twin, turns "it looks right" into a line diff.

> **Trap: Spawning a bottle gives Command not found, or a bottle already full**
>
> **Cause.** The `spawn` command takes the prefab hash. The medium potion bottle's prefab is `23644`; `37408` is its item hash, and passing it gives "Command not found". And bottle 23644 spawns full of Teleport Potion.
>
> **Rule.** Spawn by prefab hash, and empty the bottle before filling it.
>
> **Check.** The fill step reports the new liquid, not a refusal.

## What you can reuse

- **Port only what the client runs.** Here that removed the only Harmony patch.
- **Clone donors, never `new`.** Pick a stable game object of the same type (a vanilla recipe, a vanilla chisel definition) and copy it. Name the donor's hash in the error message so a missing donor is obvious.
- **Keep the API byte-compatible**, down to empty classes, and gate it with `apidiff` on every build.
- **Isolate subscribers** in any event a library raises.
- **Drive client checks from code** when a PC test hand cannot do the physical action.
- **Run a stock control** next to every positive run.

For a library that other people will port mods onto, see also Custom Skills API and Hand On Side (see `porting/case-studies/customskillsapi-and-handonside.md`), which applies the same rules to skills.

## Licence and permission

CG-Nik's library is MIT licensed, and the port keeps CG-Nik's credit in the `MelonInfo` author string, the README and the licence. The general rules for publishing someone else's mod as a port are on Publishing a port (see `porting/publishing-a-port.md`).

## Status

[CustomRecipesAPI Quest](https://github.com/TownshipHarbor/CustomRecipesAPI) 1.0.0 is public source with no release, and it is listed on the Quest download board. It passed every offline check and is verified on a local test server. It has not run on a headset. On its own it changes nothing a player sees. [MetalHandleMoulds Quest](https://github.com/TownshipHarbor/MetalHandleMoulds) is the first dependant ported (see Metal Handle Moulds (see `porting/case-studies/metalhandlemoulds.md`)).


---

# Metal Handle Moulds

File: `porting/case-studies/metalhandlemoulds.md`

Porting a content mod that sits on a ported library.

[MetalHandleMoulds](https://github.com/CG-Nik/MetalHandleMoulds) by CG-Nik adds moulds for seven metal handles. It is a content mod: a short list of calls into [CustomRecipesAPI](https://github.com/CG-Nik/CustomRecipesAPI) plus an asset bundle with the mould definitions and meshes. That made it the right first dependant to port once [CustomRecipesAPI Quest](https://github.com/TownshipHarbor/CustomRecipesAPI) existed, and it raised the question every content port meets: a PC asset bundle does not load on Android, and we did not have the author's Unity project. This page covers how [MetalHandleMoulds Quest](https://github.com/TownshipHarbor/MetalHandleMoulds) answered that, and how it was checked.

Read Custom Recipes API (see `porting/case-studies/customrecipesapi.md`) first. This port rests on it.

## What the PC mod does

Release v6 runs on the server and on every PC client. It makes seven handle items mouldable. Six can be pressed on the Standard Mould Press or found as loot; the knuckle (fist) handle is available only as a Hebios mould.

| Mould | Asset name | Item | Smelter offset |
|---|---|---|---|
| 3401 | `Handle Fist Mould.asset` | 46034 | none |
| 3402 | `Handle Large Cool Mould.asset` | 40154 | (0, -0.4, -1.1) |
| 3403 | `Handle Medium Cool Mould.asset` | 25450 | (0, -0.2, -0.7) |
| 3404 | `Handle Medium Curved Mould.asset` | 22576 | (0, 0, -0.1) |
| 3405 | `Handle Short C Curve Mould.asset` | 36240 | none |
| 3406 | `Handle Short Cool Mould.asset` | 61562 | none |
| 3407 | `Handle Short Pointy End Mould.asset` | 19208 | none |

The smelter offsets stop those handles from sticking inside the smelter when they are cast; they are applied by the library's server-side patch, so they matter only on the server.

On PC the mod reads its bundle from an embedded resource with `AssetBundle.LoadFromStream`, finds items with `Item.All.Where(...)`, and calls `CustomRecipesAPI.Core.SetUpMould` once per handle inside the library's `SetUpRecipes` event.

## The plan

The server keeps CG-Nik's PC v6 and the PC library v10. The headset needs the same seven mould definitions under the same hashes, so a mould that syncs by hash resolves on the client, and it needs the press filters, so a hand dock is allowed locally. The calls into the library stay exactly as CG-Nik wrote them. What changes is how the bundle is loaded and how items are found. The public repository holds a Quest-only copy of this source, of the kind the kit's `publish.py` writes (see Publishing a port (see `porting/publishing-a-port.md`)): the PC twin project, the PC side of each `#if QUEST`, the test mod and the checker stay in the working folder.

The headset needs both Quest DLLs. The port declares the dependency the same way the PC mod does:

```csharp
[assembly: MelonInfo(typeof(MetalHandleMoulds.Core), "MetalHandleMoulds", MetalHandleMoulds.Port.Version, "CGNik, ported by Shadow", null)]
#if QUEST
[assembly: MelonGame("Alta", "Att_Quest")]
#else
[assembly: MelonGame("Alta", "A Township Tale")]
#endif
[assembly: MelonAdditionalDependencies("CustomRecipesAPI")]
```

The Quest project references the Quest build of the library, not CG-Nik's PC DLL. Because the library port kept the assembly name and all 73 public members, `CustomRecipesAPI.Core.SetUpRecipes`, `SetUpMould` and the filter lists compile unchanged.

## The asset bundle, without the Unity project

This is the part of the port worth reading even if you never touch moulds.

A Unity asset bundle carries a target platform. Some object types are built per platform: textures, shaders, materials, audio, and streamed data. Others are platform-neutral serialised data. We inspected CG-Nik's bundle and found:

- Built with Unity 2020.3.23f1, the same Unity version as the Quest game.
- Type trees present, no external references.
- Sixteen objects: seven `MouldDefinition` MonoBehaviours, seven meshes, one `MonoScript` (`MouldDefinition` from `Root.Township.dll`, which the Quest build has with the same fields), and the `AssetBundle` table.
- No texture, shader, material, audio or streamed data.

With nothing per-platform inside, the Android bundle is the same bundle with one header field changed: the target platform from 19 (StandaloneWindows64) to 13 (Android). The `questbundle` tool does exactly that, repacks it with LZ4, then reloads both bundles and compares every object byte for byte. For this bundle: 16 objects, 209,488 bytes, all equal.

```powershell
dotnet run --project tools\questbundle -c Release -p:AssetsTools=<AssetsTools.NET.dll> -- <pc bundle> <android bundle>
dotnet run --project tools\questbundle -c Release -p:AssetsTools=<AssetsTools.NET.dll> -- --embedded <mod.dll> <resource name> <bundle>
```

The tool refuses a bundle that holds any other class, streamed meshes, compressed meshes, unreadable meshes, a different Unity version, or external references, and says to rebuild the bundle for Android in Unity instead. A later release of the PC mod that added textures would need the author's Unity project.

The second form proves the built DLL embeds exactly that Android bundle, by reading the DLL's manifest resources with `System.Reflection.Metadata`.

The embedded resource keeps the PC resource name through an explicit `LogicalName`: `MetalHandleMoulds.AssetBundles.!metalhandlemoulds`. More on bundles is on Assets on Quest (see `quest/assets-on-quest.md`), and the tool is described on the porting toolkit (see `porting/toolkit.md`).

> **Trap: Two bundles compare as identical when they are not**
>
> **Cause.** [AssetsTools.NET](https://github.com/nesrak1/AssetsTools.NET)'s `AssetsManager` caches loaded files by their CAB name. A PC bundle and its Android copy share the CAB name, so one manager hands back the first file for both.
>
> **Rule.** Load the two bundles with two separate `AssetsManager` instances when comparing.
>
> **Check.** Change one byte of a mesh in a test copy and confirm the compare fails.

## Loading the bundle on Quest

The Quest game has no `AssetBundle.LoadFromStream` and no `LoadFromMemory`. `LoadFromFile` and the non-generic `LoadAsset(string, Type)` have native code. So the port writes the embedded bytes to a file first:

```csharp
string dir = Path.Combine(MelonEnvironment.UserDataDirectory, "MetalHandleMoulds");
Directory.CreateDirectory(dir);
string file = Path.Combine(dir, "metalhandlemoulds-" + Fnv(data) + ".bundle");
if (!Same(file, data))
{
    string tmp = file + ".tmp";
    File.WriteAllBytes(tmp, data);
    if (File.Exists(file))
        File.Delete(file);
    File.Move(tmp, file);
}
AssetBundle bundle = Plat.BundleFromFile(file);
```

The file name carries a 64-bit FNV hash of the bytes. The file is rewritten only when its bytes differ, written to `.tmp` and then moved so a crash mid-write never leaves a half bundle, and older `metalhandlemoulds-*.bundle` copies are deleted. The twin uses the same path, so the logic is tested on PC.

Each definition is then loaded by name:

```csharp
Object o = bundle.LoadAsset(name, Il2CppType.Of<MouldDefinition>());
MouldDefinition d = o == null ? null : o.TryCast<MouldDefinition>();
d.hideFlags |= HideFlags.DontUnloadUnusedAsset;
```

Both the definition and its graphic mesh get `DontUnloadUnusedAsset`. Without it, `Resources.UnloadUnusedAssets` after a scene change can drop assets that nothing in the scene references, and the moulds lose their meshes. Measured on the twin: bundle load 2 ms, each `LoadAsset` under 1 ms.

> **Quest: Never load a bundle from a stream on Quest**
>
> `AssetBundle.LoadFromStream` and `LoadFromMemory` are stripped from the Quest build. They compile against the wrappers and fail on the headset. Write the bytes to a file under `UserData` and use `LoadFromFile`. The member checker reports a stripped call; see IL2CPP rules (see `quest/il2cpp-rules.md`).

## Items by hash

`Item.All.Where(item => item.Hash == ...)` became the registry lookup from the library port (`Plat.Find<Item>(hash)`), with timing. A missing item throws with its hash in the message, because a missing handle means the game data is not what the port expects.

The core file is CG-Nik's `SetUpRecipes` call for call, with the same `SetUpMould` arguments and items found by hash:

```csharp
CustomRecipesAPI.Core.SetUpMould(Port.Item(46034u), mouldDefinition_handleFist, true, false, true, null, null);
CustomRecipesAPI.Core.SetUpMould(Port.Item(40154u), mouldDefinition_handleLargeCool, true, true, false, new Vector3(0f, -0.4f, -1.1f), null);
CustomRecipesAPI.Core.SetUpMould(Port.Item(25450u), mouldDefinition_handleMediumCool, true, true, false, new Vector3(0f, -0.2f, -0.7f), null);
```

## Logging for a headset run

Because a headset run is slow to arrange, the port logs enough to judge it from the log alone:

- One line per mould: product hash and name, graphic, cost, findable, whether it is in the standard and Hebios press lists, smelter offset, and whether the product has a mould component.
- At the library's `PostPatches` event, the press filter state: `Mould Press Input Dock Standard holds N of our M`, and the same for Hebios.
- A ready line: `ready: 7 moulds from <bundle file> (<bytes> bytes), setup took X s`.

Total setup was about 7 seconds on the PC twin. Almost all of that is inside the library's first `SetUpMould`; this mod's own bundle and `LoadAsset` work is under 5 ms.

## How it was checked

Offline, the build ran the style check, the twin and Quest builds, the Quest member checker (20 game and Unity members, all with native code, no constructed game types), the `questbundle` embedded check, and `quest_lint.py` with 0 errors.

On a local test server, the server ran CG-Nik's PC v6 and PC library v10. The client ran:

| Client | Result |
|---|---|
| the port's PC twin | 28 of 28 |
| the twin in the Quest scene, joined as a headset | 28 of 28 |
| CG-Nik's real PC client (the graphic reference) | 21 of 21 |
| no mod (stock control) | 15 of 15 |

The twin's mould list matched the server's line for line. The standard press held the six handles once each and not the knuckle; the Hebios press held the knuckle. Both presses accepted a hand dock, checked by calling the game's `CheckAllowed` and `DockInto` on the client with the real held item, because a flatscreen hand does not dock on release. Pressed moulds 3402 and 3401 were drawn with `metal_handle_cool_large_body_LOD0` and `fist_handle_metal_LOD0`, at exactly the transform CG-Nik's own client used.

> **Trap: The server says the mould has no mesh**
>
> **Cause.** A headless dedicated server never draws the mould's face, so its graphic reads as None there.
>
> **Rule.** Compare anything visual against the original author's real client running on the same server, not against the server.
>
> **Check.** Run the author's PC client as a reference run and diff the client state, not the server state.

## Problems met

- **No Unity project, a PC bundle.** Solved by proving the bundle is platform-neutral and flipping only the platform field, with a byte-for-byte proof.
- **No stream loading on Quest.** Solved with write-to-file and `LoadFromFile`.
- **Assets dropped on unload.** Solved with `DontUnloadUnusedAsset` on every definition and mesh.
- **Comparing bundles falsely equal.** Solved with two `AssetsManager` instances.
- **Graphics checks against a headless server.** Solved by using the author's client as the reference.

## Handles drawn as iron

CG-Nik recommends the separate mod [Enough Iron!](https://github.com/Circl-NoE/EnoughIron) by Circl-NoE with this one, so the new handles are not all drawn as iron. [Enough Iron!](https://github.com/Circl-NoE/EnoughIron) has its own Quest build (1.0.2-Q) on the download board, with the server running [Enough Iron!](https://github.com/Circl-NoE/EnoughIron) 1.0.1. It is a separate install, not part of this port.

## What you can reuse

- Check a PC bundle's contents before assuming you need the Unity project. Meshes, `MonoBehaviour` data and `MonoScript` references are platform-neutral when the Unity version matches.
- Prove a converted bundle, do not just load it: compare every object, and prove the DLL embeds what you converted.
- On Quest, load bundles from files with a content hash in the name, and keep every loaded asset with `DontUnloadUnusedAsset`.
- Keep a dependant's calls into its library untouched. If the library port kept its API, the dependant port is small.

## Licence and permission

CG-Nik's mod is MIT licensed. The port keeps CG-Nik's credit. See Publishing a port (see `porting/publishing-a-port.md`).

## Status

[MetalHandleMoulds Quest](https://github.com/TownshipHarbor/MetalHandleMoulds) 1.0.0 is public source with no release yet, listed on the Quest download board with a requirement on [CustomRecipesAPI Quest](https://github.com/TownshipHarbor/CustomRecipesAPI). It passed every offline check and is verified on a local test server. It has not run on a headset. Still unproven: [LemonLoader](https://github.com/LemonLoader/MelonLoader) loading it, `LoadFromFile` of the flipped bundle on Android, a real hand docking a handle, and the pressed mould's picture on the headset.

To install on a headset, put both DLLs (this one and the library) in the game's `Mods` folder and join a server that runs CG-Nik's PC mods. The folder and log locations are on Headset operations with adb (see `quest/headset-operations.md`).


---

# Stinger Readded

File: `porting/case-studies/stingerreadded.md`

Porting a weapon mod and splitting out its libraries.

[StingerReadded](https://github.com/CG-Nik/StingerReadded) by CG-Nik brings back the cut Power Stinger skill and adds a Side Power Hit to the Melee skill tree. On PC it is three DLLs: the mod itself, [CustomSkillsAPI](https://github.com/CG-Nik/CustomSkillsAPI) (a library for adding skills and tree slots) and [HandOnSideStructurePatch](https://github.com/CG-Nik/HandOnSideStructurePatch) (a small client fix for the pose Stinger uses). The Quest port first folded all three into one DLL, then was split back into three. This page covers what the mod does, the design that avoided shipping a PC asset bundle at all, the platform differences found on the way, and why the split was the right call.

The two libraries have their own case study: Custom Skills API and Hand On Side (see `porting/case-studies/customskillsapi-and-handonside.md`). Skills in general are on Skills and progression (see `systems/skills-and-progression.md`).

## What the PC mod does

Release v10 (its `MelonInfo` says `1.0.0`) runs on the server and every PC client, and needs the skills library on both. It:

- Loads an asset bundle `!stingerreadded` with `AssetBundle.LoadFromStream` and takes `Side Power Hit.asset`, a `PowerHit` skill.
- Copies onto it, by reflection: `targetImpactChannel` from Power Hit, `inputStructure` from Power Stinger (the Hand On Side pose), and `hitPositionEffect` and `hitPositionAndBladeAlignedEffect` from Power Hit.
- Sets its glyphs to Power Stinger's glyph 0 and Power Hit's glyph 1.
- Adds two tree slots through the skills library: "Side Power Hit" (hash 51077, needs slot 7141, at position (0, 0.1, 0.1)) and "Power Stinger Readded" (hash 60199, needs 51077, at (0, 0.1, 0.3)), each with an icon from the bundle.
- Sets Power Stinger's `targetAchievement` to 7222, "Unlock a High Level Melee Skill".
- Turns on the Stinger target orb's `Orb windows` child, so the orb is visible.

The hashes that matter: Power Hit 51076, Power Stinger 60198, Side Power Hit 51077, Stinger slot 60199, prerequisite slot 7141, achievement 7222.

## The design: rebuild the skill on the headset

The obvious port would convert CG-Nik's bundle for Android. We compared the bundle's "Side Power Hit" with the game's own Power Hit (51076) field by field instead. They are identical except for:

- the name and the hash (51077),
- the glyphs and the `inputStructure`, which the PC code overwrites anyway,
- `damageModifierPerLevel`: 1.8 in the bundle, 1.5 on Power Hit.

So the headset does not need the bundle's skill. It copies its own Power Hit with `Object.Instantiate` and edits the differences. No PC bundle ships in the port. The only bundle content left is the two slot icons, covered below.

```csharp
side = Plat.Copy(powerHit);
side.name = "Side Power Hit";
Plat.SetHash(side, SidePowerHitHash);
Plat.SetDamage(side, SidePowerHitDamage);
Plat.SetImpactChannel(side, Plat.ImpactChannel(powerHit));
Plat.SetInput(side, Plat.Input(powerStinger));
Plat.CopyHitEffects(side, powerHit);
```

On Quest, `Plat.Copy` is `Object.Instantiate((Object)asset)` followed by `TryCast<T>()` and `hideFlags = HideFlags.DontUnloadUnusedAsset`. The field writes are plain property assignments on the wrappers; in the PC twin they are reflection. The public repository holds a Quest-only copy of this source, of the kind the kit's `publish.py` writes (see Publishing a port (see `porting/publishing-a-port.md`)): the PC twin project, the PC side of each `#if QUEST`, the test mod and the checker stay in the working folder. The damage array is a value-type game array, so on Quest it is written as an `Il2CppStructArray`:

```csharp
internal static void SetDamage(PowerHit skill, float damage) { skill.damageModifierPerLevel = new Il2CppStructArray<float>(new float[] { damage }); }
```

> **Rule: Before converting a PC asset, check whether it is a copy of a game asset**
>
> If the author's asset equals one the game ships except for a few fields, `Instantiate` the game's own on the headset and set those fields. There is then nothing to convert and nothing per-platform to break.

The slots are added through the skills library with CG-Nik's exact arguments:

```csharp
CustomSkillsAPI.Core.AddProgressionSlot(
    side,
    "Side Power Hit",
    1u,
    new List<uint> { SidePowerHitNeeds },
    SidePowerHitHash,
    new Vector3(0f, 0.1f, 0.1f),
    ProgressionPath.Melee,
    Icons.Get("SidePowerHitSlotIcon")
);
```

## The icons: decoded at build time

The two slot icons in CG-Nik's bundle are DXT5 textures, which are per-platform, so the bundle cannot be flipped the way Metal Handle Moulds (see `porting/case-studies/metalhandlemoulds.md`) was. Instead, `tools/bake.py` reads the bundle at build time with UnityPy and texture2ddecoder, decodes BC3 for every original mip level, converts BGRA to RGBA, and writes `res/icons.bin`. The format, tagged `SRQ1`, is a count, then for each icon its name, width, height, mip count, filter, wrap, anisotropy level, raw length, packed length and the deflated raw data. The DLL embeds the file.

At runtime each icon is rebuilt:

```csharp
Texture2D t = new Texture2D(width, height, TextureFormat.RGBA32, mips > 1, false);
if (t.mipmapCount != mips) throw new InvalidOperationException(name + " got " + t.mipmapCount + " mip levels, the pack has " + mips);
t.name = name;
t.filterMode = filter;
t.wrapMode = wrap;
t.anisoLevel = aniso;
t.LoadRawTextureData(new Il2CppStructArray<byte>(raw));
t.Apply(false, true);
t.hideFlags = HideFlags.DontUnloadUnusedAsset;
```

This port's member checker allows only these constructions: `Texture2D`, `Vector3`, `Il2CppStructArray<T>`, `Il2CppSystem` lists, and `Il2CppReferenceArray<T>` wrapped from a pointer. Game types stay forbidden. `Apply(false, true)` uploads the texture and drops the CPU copy. The result is pixel exact against CG-Nik's icons; the only difference is the format, RGBA32 instead of DXT5. The embedded resource uses the explicit `LogicalName` `StingerReadded.icons.bin`.

## The orb is named differently on Quest

On PC the visible part of the Stinger target orb is a child called `Orb windows`. A scan of the Quest game data showed the same child is called `Orb android` there. `transform.Find("Orb windows")` returns null on the headset and the orb stays invisible. The name is a per-build constant:

```csharp
#if QUEST
        internal const string OrbPart = "Orb android";
#else
        internal const string OrbPart = "Orb windows";
#endif
```

The port turns the child on in the orb's prefab at setup. That is safe because the game's object pools are lazy: `InitializePool` runs on the first `Get`, after the prefab has been changed. If the child is missing, the port logs a warning and leaves the orb as the game made it.

> **Trap: A child found by name on PC is null on the headset**
>
> **Cause.** Some objects are named per platform in the game data, for example `Orb windows` on PC and `Orb android` on Quest.
>
> **Rule.** Scan the Quest game data for the real name before any `transform.Find` you port. Keep per-platform names as constants behind `#if QUEST`.
>
> **Check.** Log the name of the part you found, as this port does (`orb part shown: ...`).

## Other changes

- **Finding skills.** PC uses `ProfessionSkill.All.Where(...).First() as PowerHit`. The port looks skills up by hash in `HashedGeneralValue<ProfessionSkill>.items` and casts with `TryCast<PowerHit>()` behind a small `As<T>` helper, because a managed `as` on a wrapper object tests the wrapper's declared type, not the native object's.
- **Game lists.** A namespace alias, `GameList`, points at `Il2CppSystem.Collections.Generic` on Quest and `System.Collections.Generic` in the twin, so `GameList.List<uint>` compiles on both.
- **Standing aside.** The port logs a warning and changes nothing if it is on a server, or if CG-Nik's PC `StingerReadded` melon is loaded too (checked by name in `MelonMod.RegisteredMelons`). On Quest the server check is simply `false`, since a headset is never a server; the twin uses `NetworkSceneManager.IsServer`.
- **Preconditions.** Before setup the port checks that Power Hit, Power Stinger and the Melee tree exist and that hash 51077 is still free, and names the missing piece in an error instead of failing halfway.

## The split: from one DLL to three

Version 0.1.0 put the mod, the skills library and the Hand On Side patch into one Quest DLL. It worked, but other custom-skill mods had nothing to port onto. Version 0.2.0 is three DLLs, like PC:

- [CustomSkillsAPI Quest](https://github.com/TownshipHarbor/CustomSkillsAPI) 1.0.0: same assembly name, same 24 public members, same version `1.0.0.0`, checked with `apidiff`.
- [HandOnSideStructurePatch Quest](https://github.com/TownshipHarbor/HandOnSideStructurePatch) 1.0.0.
- [StingerReadded Quest](https://github.com/TownshipHarbor/StingerReadded) 0.2.0, which now declares `[assembly: MelonAdditionalDependencies("CustomSkillsAPI")]`, subscribes to the library's `SetUpProgressionSlots` event to do its setup, and prints its report at `PostAddInherits`.

```csharp
public override void OnInitializeMelon()
{
    Log = LoggerInstance;
    string refusal = Setup.Refusal();
    if (refusal != null)
    {
        Log.Warning(refusal + " Nothing was changed.");
        return;
    }
    CustomSkillsAPI.Core.SetUpProgressionSlots += SetUpProgressionSlots;
    CustomSkillsAPI.Core.PostAddInherits += PostAddInherits;
}
```

The mod's own copy of the skills code went away, and its platform file got smaller.

> **Dead end: One combined DLL for a mod and its libraries**
>
> It works for the one mod, but every other mod built on the same libraries has nothing to depend on, and nothing to port onto. Port each PC DLL as its own Quest DLL with the same assembly name and API.

The strongest proof of the split came from running CG-Nik's own unmodified PC [StingerReadded](https://github.com/CG-Nik/StingerReadded) on top of our skills library twin and Hand On Side twin: every check passed on a local test server. The library port behaves as the original for a mod we did not write.

## Clones with fresh lists

Tree slots cannot be made with `new ProgressionSlot(skill)` on Quest, because that constructs a game type. The skills library port copies the tree's first slot with `MemberwiseClone` and resets every field to what the constructor would set. The important part is the lists: `AddInherit` writes into the parent slot's `inheritSlots`, so a clone that shares its donor's list corrupts the donor. Every list field gets a fresh `Il2CppSystem` list. The details are on the library case study (see `porting/case-studies/customskillsapi-and-handonside.md`).

A consequence of CG-Nik's order, kept for parity: the library validates a slot before the slot is in the tree, so a slot's indent is not its parent's plus one. The Stinger slot's indent is 0. This matches the PC mod and the server.

## How it was checked

Offline: the style check, twin and Quest builds, the Quest member checker (50 game and Unity members, all with native code), `apidiff` on the skills library, and `quest_lint.py` with 0 errors.

On a local test server, the server ran CG-Nik's PC [StingerReadded](https://github.com/CG-Nik/StingerReadded) v10 and [CustomSkillsAPI](https://github.com/CG-Nik/CustomSkillsAPI) v5. Verified there for 0.2.0, with CG-Nik's real PC client as the reference: the port's PC twin, CG-Nik's PC mod on our library twins, and the port's three twins on a server without CG-Nik's mods. The twin run covered: the library's event order; two skills and three slots equal to the server's field for field; Side Power Hit charging; the Stinger orb appearing; a stab hitting it; the server consuming the hit; and a 5.5 metre dash. A flatscreen client in the quest scene does not perform the dash; the PC scene dashes, and only a headset can show it on Quest.

A stab only lands right after the charge, because the orb is short-lived.

The run without CG-Nik's mods matters too: shrine bubbles are spawned from the server's tree, and the client looks slots up by hash. On a server without the mod, the client's extra slots simply stay unused, with no errors.

## What only a headset can show

[LemonLoader](https://github.com/LemonLoader/MelonLoader) loading all three DLLs in order, the feel of the Hand On Side pose with its charge sounds, the orb on the headset, and the dash.

## What you can reuse

- Compare an author's asset with the game's own before converting it. A copy plus a few field writes beats a bundle.
- Decode per-platform textures at build time into raw RGBA and rebuild them at runtime, with every mip level.
- Expect per-platform object names and scan the Quest data for them.
- Port libraries as their own DLLs with their PC names, even when only one mod uses them today.
- Run the original author's PC mod on your library twin: if it passes, your library matches.

## Licence and permission

CG-Nik's [StingerReadded](https://github.com/CG-Nik/StingerReadded) is MIT licensed. The ports' licence files name CG-Nik, and all three ports keep CG-Nik's credit. See Publishing a port (see `porting/publishing-a-port.md`).

## Status

[StingerReadded Quest](https://github.com/TownshipHarbor/StingerReadded) 0.2.0 is public source with no release yet, listed on the Quest download board with requirements on both library ports. It passes every offline check and is verified on a local test server. None of the three DLLs is verified live on a headset. To install, put all three DLLs in the headset's `Mods` folder and join a server that runs CG-Nik's PC [StingerReadded](https://github.com/CG-Nik/StingerReadded) and [CustomSkillsAPI](https://github.com/CG-Nik/CustomSkillsAPI); elsewhere the extra slots stay unused. See Headset operations with adb (see `quest/headset-operations.md`).


---

# Custom Skills API and Hand On Side

File: `porting/case-studies/customskillsapi-and-handonside.md`

Two small libraries split out of a larger port.

[CustomSkillsAPI](https://github.com/CG-Nik/CustomSkillsAPI) and [HandOnSideStructurePatch](https://github.com/CG-Nik/HandOnSideStructurePatch) are two small PC mods by CG-Nik that sit under his [StingerReadded](https://github.com/CG-Nik/StingerReadded). The first is a library: other mods call it to add profession skills and skill tree slots. The second is a one-job client mod that gives the Hand On Side pose its charge sounds. Their Quest ports, [CustomSkillsAPI Quest](https://github.com/TownshipHarbor/CustomSkillsAPI) and [HandOnSideStructurePatch Quest](https://github.com/TownshipHarbor/HandOnSideStructurePatch), are a short read and a good model for porting any library that other mods compile against: the whole job is keeping the PC API exactly while every line behind it changes.

This page covers why they were split out, what changed file by file, how parity with the PC library was proven, and where they stand. The weapon mod on top of them has its own page: Stinger Readded (see `porting/case-studies/stingerreadded.md`).

## Why these two became their own ports

The first Quest build of the weapon mod ([StingerReadded Quest](https://github.com/TownshipHarbor/StingerReadded) 0.1.0) folded all three PC DLLs into one Quest DLL. It worked on a local test server, but it left nothing for anyone else: a second custom skill mod on Quest would have had no `CustomSkillsAPI` to reference. The weapon mod moved to 0.2.0 and became three DLLs, the same split as on PC:

| Quest DLL | Port of | Version |
|---|---|---|
| `CustomSkillsAPI.dll` | `CustomSkillsAPI` v5 | 1.0.0 |
| `HandOnSideStructurePatch.dll` | `HandOnSideStructurePatch` v2 | 1.0.0 |
| `StingerReaddedQuest.dll` | `StingerReadded` v10 | 0.2.0 |

> **Dead end: One combined DLL for a mod and its libraries**
>
> Folding a library into the mod that uses it works for that one mod and blocks every other mod that wants the same library. Port each PC DLL as its own Quest DLL, with the same assembly name and the same public API.

## What the PC mods do

### CustomSkillsAPI v5

It exposes five setup events, a list, and four public static methods on `CustomSkillsAPI.Core`:

- Events `PreSetUpProgressionSlots`, `SetUpProgressionSlots`, `PostSetUpProgressionSlots`, `PostAddProgressionSlots`, `PostAddInherits`.
- `public static List<ProgressionSlot> progressionSlots`.
- `AddProfessionSkill(ProfessionSkill, Sprite[])`, which calls the two other public methods `FixProfessionSkillInspectorValues` (writes the private `practiceGlyphSprites` field) and `RegisterProfessionSkill` (calls `CheckItems()`, then adds the skill to the private static `HashedGeneralValue<ProfessionSkill>.items` dictionary).
- `ProgressionSlot AddProgressionSlot(ProfessionSkill skill, string name, uint cost, List<uint> dependencies, uint hash, Vector3 position, ProgressionPath path, Texture2D slotIcon = null)`. On PC this does `new ProgressionSlot(skill)`, walks the slot's private fields by reflection and sets `name`, `cost`, `dependencies`, `hash`, `position` and `slotIcon`, then calls `Validate(tree)` and adds the slot to `progressionSlots`.

In `OnLateInitializeMelon` it raises the three setup events, puts every queued slot into its tree's private `slotMap` dictionary and its `Slots` list, raises `PostAddProgressionSlots`, calls `AddInherit(tree)` on every slot, and raises `PostAddInherits`.

It runs on the server and on every client.

### HandOnSideStructurePatch v2

On a client only (`NetworkSceneManager.IsServer` returns early), in `OnInitializeMelon`, it finds Power Stinger (hash 60198, the Hand On Side pose) and Power Hit (hash 51076, Raise Hand) with `ProfessionSkill.All.Where(...).First()` and an `as` cast, then copies two private `TransformEvent` fields, `chargedDefaultEffect` and `executedDefaultEffect`, from Power Hit's `SkillInputStructure` to Power Stinger's by reflection. The result is that the pose plays charge and execute sounds.

## The plan

Both ports follow the method we use for every port (see `porting/step-by-step.md`): one shared source tree, a Quest build and a PC twin, everything that differs in `src\Plat.cs` behind `#if QUEST`. The public repository holds a Quest-only copy of this source, of the kind the kit's `publish.py` writes (see Publishing a port (see `porting/publishing-a-port.md`)): the PC twin project, the PC side of each `#if QUEST`, the test mod and the checker stay in the working folder.

- **Server untouched.** A Quest headset is never a server. The server keeps CG-Nik's PC DLLs, and the ports are player side only.
- **API identical.** Assembly name `CustomSkillsAPI`, assembly version `1.0.0.0` (the same as CG-Nik's), namespace `CustomSkillsAPI`, class `Core`, and the same 24 public members with the same parameter types, including the managed `System.Collections.Generic.List<uint>` and `Sprite[]`. A mod's calls into the API compile for Quest unchanged.
- **Same order of operations.** The Quest `Core.cs` is CG-Nik's `Core.cs` with each game touch that IL2CPP changes moved behind a `Plat` call. The event order, the slot map step, the inherit step are his.
- **PC twin refuses servers.** The twin build exists only to run the shared code on a PC client as a player. It checks `Application.isBatchMode` or a `/start_server` argument, logs an error and sets nothing up, because a server needs the author's DLL.
- **Identity.** `[assembly: MelonGame("Alta", "Att_Quest")]` under `QUEST`, `"A Township Tale"` otherwise, and the author string `"CGNik, ported by Shadow"`.

## Every change, file by file

### Core.cs: the same surface, each handler isolated

PC raised each event with `Invoke()`. One subscriber that throws stops every subscriber after it, and with a library that several mods share, that is one mod breaking the others. The port calls each subscriber on its own (`Port.InvokeEach`):

```csharp
foreach (Delegate d in action.GetInvocationList())
{
    try { ((Action)d)(); }
    catch (Exception ex) { Error(eventName + " handler " + Who(d) + " failed: " + ex); }
}
```

`Who(d)` names the failing subscriber's declaring type and method, so the log says which mod broke. At the end the library prints one line per slot and then `ready: N skills registered, M slots added`.

### Plat.cs: the registry

PC reads `HashedGeneralValue<ProfessionSkill>.items` with `FieldInfo.GetValue`. On Quest, reflection on a wrapper type does not reach the native field, but the wrapper exposes every field, public or private, as a property:

```csharp
static GameList.Dictionary<uint, ProfessionSkill> Skills()
{
    HashedGeneralValue<ProfessionSkill>.CheckItems();
    return HashedGeneralValue<ProfessionSkill>.items;
}
```

`GameList` is a namespace alias: `Il2CppSystem.Collections.Generic` under `QUEST`, `System.Collections.Generic` in the twin. Shared code that only reads and adds (`Missing()`, `Register()`) uses `var` and compiles on both.

### Plat.cs: a slot without `new`

PC creates a slot with `new ProgressionSlot(skill)`. Constructing a game type through its Quest wrapper ends in a native exit, so the port copies a slot the game already made, the tree's first one, and resets it to what the constructor would have produced:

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

The fresh `inheritSlots` list is the line that matters. `MemberwiseClone` copies references, so without it the new slot and the donor share one list. `AddInherit` writes into the parent's `inheritSlots`, and a shared list puts extra inherit slots on the wrong slot. The same goes for `dependencies`. Constructing an `Il2CppSystem.Collections.Generic.List<T>` this way is verified on a local test server but has not run on a headset, and [QuestForest](https://github.com/Nyx12012/QuestForest) treats a constructed IL2CPP list as one of the constructions that can end the game; see IL2CPP rules (see `quest/il2cpp-rules.md`) for where that stands.

> **Trap: A cloned game object corrupts the donor**
>
> **Cause.** `MemberwiseClone` shares every reference field, lists included. The game later writes into those lists (`AddInherit` writes the parent's `inheritSlots`).
>
> **Rule.** After cloning, give the clone a fresh Il2Cpp list for every list field you or the game will change.
>
> **Check.** Count the donor's lists before and after setup. They must not change.

### Plat.cs: filling the slot

PC passes the caller's managed `List<uint>` straight into the private `dependencies` field. On Quest that field is an `Il2CppSystem.Collections.Generic.List<uint>`, so the port copies the values into a new one. The glyph `Sprite[]` becomes an `Il2CppReferenceArray<Sprite>`, built from `Il2CppSystem.Array.CreateInstance` and wrapped by its pointer, which is the one array construction the Quest checks accept:

```csharp
Il2CppSystem.Array made = Il2CppSystem.Array.CreateInstance(Il2CppType.Of<Sprite>(), sprites.Length);
Il2CppReferenceArray<Sprite> glyphs = new Il2CppReferenceArray<Sprite>(made.Pointer);
for (int i = 0; i < sprites.Length; i++) glyphs[i] = sprites[i];
skill.practiceGlyphSprites = glyphs;
```

The tree's private `slotMap` becomes a plain property write, `tree.slotMap[slot.Hash] = slot`. In the twin the same helpers use reflection that walks up the `BaseType` chain, so the twin behaves like CG-Nik's PC code.

### Port.cs: setup that waits for the game

PC assumes the skills and trees exist at `OnLateInitializeMelon`. On Quest that is not guaranteed, and the trees load in one `Resources.LoadAll` the first time anything asks. The port checks `Plat.Missing()` (the skill list, then the Melee tree through `ProfessionSkillTree.GetProfessionTree(ProgressionPath.Melee)`). If either is missing it subscribes to `MelonEvents.OnUpdate` and tries again every 60 frames, giving up with an error after 3600.

No custom `MonoBehaviour`, no class injection and no coroutines: the tick comes from [MelonLoader](https://github.com/LavaGang/MelonLoader)'s own update event. That avoids every IL2CPP type registration problem.

### HandOnSideStructurePatch

The whole mod is one copy, so the changes are small and all of them are typical:

| PC v2 | Quest 1.0.0 |
|---|---|
| `ProfessionSkill.All.Where(s => s.Hash == 60198u).First()` | `HashedGeneralValue<ProfessionSkill>.items[60198u]` after `CheckItems()` |
| `as PowerStinger` | `TryCast<PowerStinger>()` |
| `FieldInfo.SetValue` on `chargedDefaultEffect` and `executedDefaultEffect` | `to.chargedDefaultEffect = from.chargedDefaultEffect;` as wrapper properties |
| Runs once in `OnInitializeMelon` | Tries at init, at late start, then every 60 frames up to 3600 |
| `NetworkSceneManager.IsServer` | `false` on Quest (never a server); the twin keeps the server check |

LINQ does not compile over IL2CPP collections, and `is` or `as` on a wrapper tests the managed wrapper, not the native object, so both are replaced. The retries exist because skills may not be loaded when `OnInitializeMelon` runs on the headset.

To prove the copy took, the mod logs whether both structures now point at the same native object. On Quest that is `a.Pointer == b.Pointer`; in the twin it is `ReferenceEquals(a, b)`. A good log reads `charged shared, executed shared`.

## How it was checked

Everything below ran on a PC. Neither port has run on a headset.

**Build gates.** Each `build.ps1` runs a style check, the twin build, the Quest build, a test mod, a Quest member check against the Quest `dump.cs`, and an API comparison against CG-Nik's DLL: the kit's `membercheck` and `apidiff` (see `porting/toolkit.md`). The member check reported 33 game and Unity members with code in the Quest build for the library (18 for its test mod) and 6 for Hand On Side. The API comparison reported 24 of 24 public members plus matching assembly name and version. The library's checker is shared: the Hand On Side and weapon mod builds reuse it.

**One test source, two builds.** `test\CsaTest` is compiled once against CG-Nik's PC DLL and once against the Quest DLL. It exercises the API and logs what it set up, so the server's log and the client's log can be compared line for line.

**The mixed run.** The strongest check: on a local test server, CG-Nik's own PC `StingerReadded.dll`, unchanged, ran on the client on top of our `CustomSkillsAPI` twin and `HandOnSideStructurePatch` twin, against a server running all three of his PC DLLs, and it worked. An unmodified dependant working on our library is direct evidence that the API is the same in behaviour and not only in signatures.

The weapon mod was also checked on these libraries with CG-Nik's real client DLLs (the reference), with our twins, with a stock client, and with the twins in the Quest scene. The only miss was a dash after a stab in the Quest scene, a limit of the flatscreen client there and not of the port. Details are on Stinger Readded (see `porting/case-studies/stingerreadded.md`).

> **Note: Indent is not parent plus one**
>
> CG-Nik's `AddProgressionSlot` calls `Validate(tree)` before the slot is in the tree, so a custom slot's `indentLevel` is not its parent's plus one. The port keeps that order on purpose, and the test mod logs the indent as information so server and client can be compared. Do not "fix" it in a port: the client must build what the server built.

## What a reader can reuse

- **Port a library as a library.** Same assembly name, same version, same namespaces, same signatures, managed types in the public API even where the game wants Il2Cpp ones. Convert at the boundary, inside `Plat`. Dependants then declare `[assembly: MelonAdditionalDependencies("CustomSkillsAPI")]` exactly as on PC.
- **Gate the API on every build** with `apidiff` (see `porting/toolkit.md`) against the author's DLL, so a rename never slips through.
- **Prove behaviour with the author's own dependant.** If a real mod built against the PC library runs on your twin, the library is right.
- **Isolate event handlers** in any library several mods subscribe to.
- **Clone and reset** instead of `new`, with fresh lists. The pattern is on the translation table (see `porting/translation-table.md`); the rule behind it is on IL2CPP rules (see `quest/il2cpp-rules.md`).
- **Retry setup** on a timer instead of trusting init order on Quest.

## Installing

Both DLLs go in the headset's `Mods` folder (see Headset operations (see `quest/headset-operations.md`)). `CustomSkillsAPI.dll` alone changes nothing a player sees: it is there for mods that use it. The server needs CG-Nik's PC `CustomSkillsAPI.dll` v5. `HandOnSideStructurePatch` is player side only and needs nothing on the server. Both are on the download board (see `quest/mods-board.md`), where the weapon mod lists them as requirements.

## Licence and permission

The ports ship an MIT licence that names CG-Nik as the original author and the port as a second copyright line. See Publishing a port (see `porting/publishing-a-port.md`) for how we handle permission and licences generally.

## Status

Both ports are public source with no tagged release, and both are listed on the download board. They are verified on a local test server, including the mixed run with CG-Nik's real weapon mod. They have not run on a headset, so [LemonLoader](https://github.com/LemonLoader/MelonLoader) loading them, the slots appearing in a real headset's skill tree and the charge sounds playing are unproven.


---

# SyncLib

File: `porting/case-studies/synclib.md`

Porting the sync library other mods use to talk between halves.

[SyncLib](https://github.com/MrDuckTheFifth/SyncLib) by MrDuckTheFifth lets PC mods add their own networked items and prefabs, authored in Unity. The server numbers every custom prefab and sends the list to each player on join; each client builds the same prefabs under the same numbers. [SyncLib Quest](https://github.com/TownshipHarbor/SyncLib) is the headset half of that library. It is the largest port in this group and the one with the most protocol work: two wire versions, a report the newer servers insist on, a message number three Quest mods share, and Unity scripts that cannot load on IL2CPP at all.

Read this page if you are porting a library that builds game objects from data, or anything that speaks a custom network message. The general method is on A port, step by step (see `porting/step-by-step.md`).

## What the PC library does

Authors build prefabs in the [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) Unity 2020.3.23f1 project, using marker components from `ATT Workshop Utilities.dll`: `Item`, `Pickup`, `GrabPoint`, `JointSlot`, `JointInsert`, `CraftingPart`, `DurabilityModule`, `ImpactTool`, `ImpactorMap`, `Impactor`, `ChildNetworkEntity`. They export the bundle for StandaloneWindows64 and embed it in their mod. In [SyncLib](https://github.com/MrDuckTheFifth/SyncLib)'s `RegisterPrefabs` event the mod calls `RegisterCustomPrefab(prefab, "Id")` and `RegisterCustomItem()`.

[SyncLib](https://github.com/MrDuckTheFifth/SyncLib) then:

- adds `NetworkPrefab`, `NetworkEntity` and `NetworkRigidbody`, and turns each marker into the real game component, writing fields with Harmony `Traverse`;
- copies joint data from the game's stick (10650) for `JointSlot` and flint (42570) for `JointInsert`;
- injects the prefab through the private `PrefabManager.AddToPrefabMap` (client registration runs in a postfix on `PrefabManager.PrepareSpawnSetups`, the server's on `NetworkScene.FirstInitialize`);
- on the server, assigns each prefab a hash and saves the map in `Servers/-1/Save/modHashIds.json`, counting from 1 and skipping the 1345 hashes the game already uses;
- sends the map to each client on custom message 18 after connection approval.

We ran it on PC with MrDuckTheFifth's example sphere: hash 1, and it survives a rejoin and a server restart.

### Two versions in the wild

The public repository's head is 1.0.4. A custom 1.1.1 build (`build=1.1.1-custom`, with chunks, optional prefabs and workbench crafting) ships inside a large community content pack, so a headset will meet both.

A 1.0.4 server sends the registry as one JSON string on message 18, expects no answer, and spawns every custom prefab to everyone.

A 1.1.1 server always sends chunks on message 18, each a string of this shape (384 bytes of payload per chunk, SHA-256 in upper-case hex):

```
SLCH1|<guid N>|<i>|<n>|<len>|<SHA256>|<base64 payload>
```

The client must answer with `SLPF1|...` in the same envelope, carrying the prefab hashes it can show, and the server spawns a custom prefab to a client only once that client's report lists it. The report body is a JSON array of hashes, or, when the server has workbench recipes (`CraftingProtocolVersion` 1), `{"SchemaVersion":1,"PrefabHashes":[..],"RecipeDescriptors":{}}`. In Required mode the server kicks a client that sends no report within 60 s, and kicks at once a client missing recipes. So a stock Quest headset on a 1.1.1 server never sees a custom item, and an older Quest mod that reads only one JSON message cannot read chunks. [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) 1.1.1 loads a 1.0.4 `modHashIds.json` as is, so a server can move up without renumbering.

## The plan

- **Client only.** The server keeps the PC [SyncLib](https://github.com/MrDuckTheFifth/SyncLib). The port reads the registry, builds identical prefabs and items under the server's hashes, and on 1.1.x sends the report.
- **Same API, same namespaces.** `SyncLib.Items`, `NetworkPrefabRegistry.RegisterPrefabs`, `RegisterCustomPrefab`, `RegisterCustomItem`, so a PC [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) mod's code mostly carries over.
- **Parity first.** The client's prefab must match what the server built, field for field, including the places where the result is not what the marker suggests (listed below).
- **Both wires.** Read 1.0.4 and 1.1.x, and answer 1.1.x.

`MelonInfo` reads `"SyncLib", "0.1.0", "MrDuckTheFifth, ported by Shadow"`. The source is one tree with explicit `#if QUEST` using blocks and type aliases (`using GameStream = Il2CppAlta.Serialization.Stream;` against `Alta.Serialization.Stream`) rather than a global usings file. The public repository holds a Quest-only copy of this source, of the kind the kit's `publish.py` writes (see Publishing a port (see `porting/publishing-a-port.md`)): the PC twin project, the PC side of each `#if QUEST`, the test mod and the checker stay in the working folder. The Quest project also sets `AllowUnsafeBlocks`, `Optimize` and embeds `AssetsTools.NET.dll` 3.0.0.

## Every change, file by file

### Core.cs: hooking the join

The port hooks `JoinServerPipeline.ConnectionApprovedByServer` with a Harmony postfix, applied by hand at priority -1000 so it runs after the other Quest mods that listen on message 18:

```csharp
HarmonyMethod post = new HarmonyMethod(typeof(SyncLib), "Approved");
post.priority = -1000;
HarmonyInstance.Patch(target, null, post);
```

A new connection calls `NetworkPrefabRegistry.UnregisterAll()`, and `OnUpdate` drives the wire's main thread work. The library exposes `SyncLib.JsonSync = (MessageType)18`.

### Wire.cs: message 18 on IL2CPP

The handler is a game delegate type, `SerializeConnectionMethod`. On PC a mod writes `new SerializeConnectionMethod(handler)`. On Quest a game delegate is a native object, so the managed method is converted:

```csharp
// PC: new SerializeConnectionMethod(a)
return DelegateSupport.ConvertDelegate<SerializeConnectionMethod>(a);
```

The receive side reads one string with `SerializeString(ref text, (StringEncoding)0)` on the network thread, queues it under a lock, and parses on the main thread. Each message is checked against the current connection's key (its native `Pointer` on Quest, `RuntimeHelpers.GetHashCode` in the twin), so a message from an earlier connection is dropped.

On 1.1.x the report is sent after registration, waiting up to 3 s so the prefabs of other headset mods count too, at most 4 chunks per frame on the connection's default channel, or its first reliable channel when the default is not reliable, followed by `FlushPacketManagers()`. It gives up after 10 refusals. If no registry arrives within 30 s the log says the server does not run [SyncLib](https://github.com/MrDuckTheFifth/SyncLib).

### Message 18 is shared

[Portal Gun Quest](https://github.com/TownshipHarbor/PortalGun) and [Repair Shop Quest](https://github.com/TownshipHarbor/RepairShop) also listen on message 18, and `SetHandler` replaces handlers rather than adding to them. Those two parse a single JSON message and cannot read `SLCH1|` chunks. The fix is one owner: [SyncLib Quest](https://github.com/TownshipHarbor/SyncLib)'s postfix runs last, assembles the registry, and hands the JSON to the others by writing their `Sync._pending` and `_hasPending` statics (reflection on our own mods, never on game types) and `AppDomain.SetData("SyncLib.Quest.Json", json)`. As a side effect both of those mods now work on 1.1.x servers. Message numbers in use are listed on Message numbers (see `reference/message-numbers.md`).

> **Trap: Two Quest mods on one message number, and one misses the data**
>
> **Cause.** `Connection.SetHandler` keeps one handler per message type, and older readers understand only the single-message format.
>
> **Rule.** One mod owns the message. It hooks last (Harmony priority -1000) and forwards what it assembled to the others.
>
> **Check.** With all three installed, each mod logs the registry it received.

### Bundles.cs: no LoadFromStream

The Quest game has no `AssetBundle.LoadFromStream` and no `LoadFromMemory`; `LoadFromFile` has code. Embedded bundle bytes are written to `persistentDataPath/SyncLibBundles/<assembly>-<sha16>.bundle` and loaded from there. The loader warns when a bundle was built for another platform than the running game's: 13 (Android) on Quest, 19 (StandaloneWindows64) in the twin. More on Assets on Quest (see `quest/assets-on-quest.md`).

### Workshop.cs: scripts that cannot load

This was the central problem. The Workshop marker components are managed `MonoBehaviour` classes that are not in the game build. On IL2CPP they load as missing scripts, and they do in the twin as well, so their serialized settings are simply not there at runtime.

The port reads those settings straight from the bundle file. It embeds `AssetsTools.NET` 3.0.0 as the resource `SyncLib.AssetsTools.NET.dll`, loads it through an `AppDomain.CurrentDomain.AssemblyResolve` hook (`Assembly.Load(bytes)`, unless an `AssetsTools.NET` is already loaded), walks the bundle's type trees, and matches each set of settings to the live prefab by child-index path.

> **Dead end: Using the original mod's own Unity scripts on Quest**
>
> A `MonoBehaviour` class from a mod's bundle cannot be bound by IL2CPP, so it arrives as a missing script with no data. Read its serialized fields from the bundle's type trees and match them by hierarchy path.

### Game.cs: building items without `new`

`Item` comes from the non-generic `CreateInstance`, because IL2CPP keeps only the generic instantiations the game itself used:

```csharp
#if QUEST
ScriptableObject so = ScriptableObject.CreateInstance(Il2CppType.Of<Item>());
Item item = so == null ? null : so.TryCast<Item>();
#else
Item item = ScriptableObject.CreateInstance<Item>();
#endif
```

`GrabPoint`, `Item.DockPositioning` and `Item.CustomDockPositioning` are `MemberwiseClone` copies of game donors (the first loaded pickup grab point with no `enabledFromDocks`, the first item's `scaledPositioning`, the first `customPositions` entry), then reset field by field. `item.hash` and `item.Prefab` are always set together.

> **Trap: Custom items swap or vanish after a rejoin**
>
> **Cause.** A runtime `Item` left with `hash` 0. Saves write `item.Hash`, 0 reads back as nothing, and `PickupDock.Load` inserts an empty child that shifts every later child.
>
> **Rule.** Any `HashedGeneralValue` made at runtime must carry its own `hash`, equal to its registry key.
>
> **Check.** Dock the item, rejoin, and confirm it is still the same item in the same place.

### Attrs.cs: the attribute pass by hand

On PC, fields marked with the game's `[GetComponent...]` attributes are filled by an attribute-driven pass. On Quest the port does not rely on that pass: it uses a hand-written table of which fields get which components, checked field by field against the server's result. `AdditionalComponents` a mod passes in get their `[GetComponent]` fields filled only for game types [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) knows.

### Shaders.cs: black materials

Built-in `Standard`, `Standard (Specular setup)`, `Legacy Shaders/*`, unsupported shaders and `Hidden/InternalErrorShader` draw black on Quest. Materials using them are moved to the game's `Township Tale/Cheap/SimpleStandard`, keeping `_Color` and `_MainTex`. The twin swaps the `Standard` and `Legacy Shaders/*` ones only when `UserData/SyncLibQuestShaders.txt` exists, so a normal PC run stays faithful to PC.

### Plat.cs: generics, interfaces, statics

Generic Unity calls go through `Il2CppType.Of<T>()` plus `TryCast<T>()`. Interface tests are `TryCast<INetworkEntityBehaviour>() != null`, never `is`. `PrefabManager.prefabMap` and `HashedGeneralValue<Item>.items` and `itemsByName` are static properties on the wrappers. Object identity is by `Pointer`. Each pair is on the translation table (see `porting/translation-table.md`).

## What a 1.0.4 server builds, and the port copies

The headset's copy of a prefab has to match what the server built, so the port reproduces these as they are. A mod author needs to know them too, because they decide what a custom item does in game:

- `ImpactTool` experience is not set from the Workshop marker.
- Integrity and durability settings stay on the Workshop marker, so the game's durability module gets none.
- `Parent` and `ConnectedPart` are not written on joints.
- `isOverridingDefaultShrunkenScale` takes the VisualScale flag.
- `PickupFromDockRestriction` carries the Workshop number over as it is (the Workshop enum is 0/1/2, the game's is 1/2/4).

> **Rule: Copy the original exactly when a client must match a server**
>
> A client that builds a "better" prefab than the server disagrees with it about the object. Raise a difference with the author; do not change it on one side.

## How it was checked

**Offline, against the real DLLs.** Because the wire and registry code touch no game type, they can be tested against the real [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) 1.0.4 and 1.1.1 DLLs: chunk encoding is byte-identical to 1.1.1, each receiver accepts the other's output, registry JSON written by both versions' own classes reads back, reports parse as 1.1.1's own types, and the managed SHA-256 matches the system one.

**Build checks.** The PC twin and the Quest build, the kit's `membercheck` (see `porting/toolkit.md`), and test mods for server, twin and Quest built around MrDuckTheFifth's example sphere.

**On a local test server.** The PC twin was verified on a local test server against [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) 1.0.4 and 1.1.1 servers, with the example sphere and with [Portal Gun](https://github.com/calebv2/Portal-Gun), and once joined as a headset in the Quest scene. The twin gets the server's number for the sphere, a key the server lacks gives null, all 10 Workshop settings read from the bundle, the shader swap works, the sphere spawns, can be grabbed and survives a restart. On 1.1.1 the server takes the twin's report, and with a stock client and no [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) it holds the sphere back. After the fix below, the client's prefab dump matched the server's field for field on both versions.

## Problems met

**The one failed compare.** In the Quest scene, the client's prefab dump first differed from the server's, for two reasons. First, `hitDependants` on `ImpactTool` and `CraftingPart` is filled by `[GetComponentsInChildren(IncludeInActive = true, Type = typeof(IToolHitDependant))]`. Those named attribute arguments do not show in a member index, so the hand-written table missed them. The fix also made slots, inserts and the tool's maps include inactive children. The lesson: decompile the type (for example with [ilspycmd](https://github.com/icsharpcode/ILSpy), `ilspycmd -t <Type> Root.Township.dll`) before writing an attribute table by hand.

**The joint glow.** `JointPoint.Awake` hides the joint glow on any client and not on a headless server, so a client dump and a server dump always differ on that flag, stock [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) clients included. The compare ignores it.

**Nothing else new in the logs** except two `System.Net.IPAddress` task exceptions from the game's own address lookup, unrelated to any mod.

## For mod authors porting a SyncLib mod

1. Load bundles with `NetworkPrefabRegistry.GetGameObjectFromAssetBundle` or `LoadAssetBundle`. [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) needs the bundle file to read your Workshop settings.
2. Build the bundle for Android with Unity 2020.3, using the port's `tools/unity/ExportQuestAssets.cs` in the Workshop project, or convert a PC bundle with the port's `tools/questbundle`, a variant of [QuestBundle](https://github.com/TownshipHarbor/MetalHandleMoulds) that also converts DXT textures to RGBA32 and repacks LZ4. Neither route has had a bundle loaded on a headset yet. See the toolkit (see `porting/toolkit.md`).
3. Your Quest mod's `MelonInfo` name must equal the PC mod's name, because the server keys every prefab as `"<id> (<mod name>)"`. If they differ, pass the PC name: `NetworkPrefabRegistry.RegisterCustomPrefab("PCModName", obj, "Cube")`.
4. `RegisterPrefabs` runs again on every server joined. Registering the same `GameObject` again reuses what was built and only changes its number; if you add components in the handler, check they are not already there.
5. `NetworkPrefabRegistry.ServerRegistry`, `ServerJson` and `MissingMods` show what the server sent and what this headset lacks.

## What a reader can reuse

- When a mod's own scripts cannot load on IL2CPP, read their data from the bundle's type trees.
- Embed a helper assembly and load it through `AssemblyResolve` rather than asking players to install it.
- Keep wire code game-free so it can be tested offline against the original DLLs.
- One owner per shared message number, hooking last and forwarding.
- Match the server exactly, quirks included.

## Credit and permission

The library is MrDuckTheFifth's, and the port's `MelonInfo` author string says so. The rules for publishing a port of someone else's mod, permission first, are on Publishing a port (see `porting/publishing-a-port.md`).

## Status

Version 0.1.0 is public source with no tagged release, and it is listed on the download board (see `quest/mods-board.md`) as optional. It is verified on a local test server and by the offline tests. It has never run on a headset: `Item` made through `CreateInstance` on a real headset, a converted bundle loading on Android, and the shader swap on real hardware are unproven. Workbench recipes from 1.1 are not ported, so the report always sends an empty recipe list, and a server with workbench recipes in Required mode will refuse a headset, as it refuses a PC without them. [Portal Gun Quest](https://github.com/TownshipHarbor/PortalGun) and [Repair Shop Quest](https://github.com/TownshipHarbor/RepairShop) carry their own message 18 code and do not depend on [SyncLib Quest](https://github.com/TownshipHarbor/SyncLib).


---

# Skill Tree Pages

File: `porting/case-studies/skilltreepages.md`

Porting a UI mod that adds pages to the skill tree.

[Skill Tree Pages](https://github.com/calebv2/Skill-Tree-Pages) by VMan raises the number of skills a player can learn and pages the shrine's orb holders so more than eight fit. On PC it is one DLL that must run on the server and on every client, because it changes the shrine's network message. [Skill Tree Pages Quest](https://github.com/TownshipHarbor/SkillTreePages) is a client-only headset port that reads that changed message, so Quest and PC players can share one server running the PC mod.

It is the port in this group that taught the most about reading a game stream safely, and about reading a message whose extra header may arrive more than once. The skill system it builds on is described on Skills and progression (see `systems/skills-and-progression.md`).

## What the PC mod does

The DLL is `RevampedSkills.dll`, `MelonInfo` name "[Revamped Skills - Shrine Only](https://github.com/calebv2/Skill-Tree-Pages)", version 0.3.1. It gives:

- a learned-skill limit of 1 to 64, set on the server in `UserData/RevampedSkills.json` (`{"MaxOwnedSkills": 16}`);
- eight orb holders per page on the shrine;
- stone navigation panels on the profession shrines and the combat level shrine, with an arrow press animation and controller vibration.

Unmodded clients are incompatible with it: they cannot read the modified shrine messages.

### The wire

Server and clients force `BoughtSkillVisualizer.crystalCount` to 64 (on PC, in a prefix on `BoughtSkillVisualizer.Awake`). A prefix on `BoughtSkillVisualizer.Serialize` writes three `SerializeUnsignedInt` values before the game's own data on the shrine's visuals message: the limit, the current page and the extent. The server decides page turns from the shrine user's tracked hands near the `PreviousTouch` and `NextTouch` points (0.08 m).

So one message is: the header (96 bits), the game's 6-bit points value, then 64 holders of 1 bit each plus a 17-bit id when the bit is set, then the shrine's level bars (17 bits each). For a `ProfessionsProgressShrine` the bar count is the dictionary count of `availablePointsVisualizers`; for a `SkillShrine` it is the number of `ExperienceFillVisualizer`s after this one in `visualizers`.

### A header that can arrive twice

A prefix that writes extra data before the game's own runs once per installed copy of the patch. If a mod's patches are installed twice, its header is on the wire twice, and a matching PC client reads it twice, so nothing breaks for PC players. Any other reader has to cope, so the port accepts one to three identical header copies.

The usual way a patch ends up installed twice is general and worth knowing. [MelonLoader](https://github.com/LavaGang/MelonLoader) already applies every `[HarmonyPatch]` class in a `MelonMod`'s assembly. A mod whose `OnInitializeMelon` then calls `PatchAll` on its own assembly installs every patch a second time, and each one runs twice.

> **Trap: A mod's Harmony patches run twice**
>
> **Cause.** [MelonLoader](https://github.com/LavaGang/MelonLoader) auto-applies a MelonMod's `[HarmonyPatch]` classes; calling `PatchAll` on the same assembly in `OnInitializeMelon` installs them a second time.
>
> **Rule.** Rely on [MelonLoader](https://github.com/LavaGang/MelonLoader)'s auto-patch or patch by hand, never both. A reader that must interoperate with such a mod should accept one to three identical copies.
>
> **Check.** Count header copies in a captured message, or log once from inside a prefix and count the lines.

## The plan

The Quest build cannot be on the server, and it does not need to be. The server keeps VMan's DLL and JSON, PC players keep his DLL, and the headset port only reads.

- **Detect the modded server per message.** The port turns on only when a shrine message has exactly his layout and length. On a stock server it does nothing and the shrines stay stock.
- **Do what his client does.** 64 holders in his page positions, off-page holders hidden and out of reach, his stone panel, the arrow press animation, a haptic buzz for the shrine user, and the client skill cap taken from the server.
- **Patch by hand and count.** Three hooks, applied one by one; the mod needs the first to run at all.

Source layout follows the usual port shape (see `porting/step-by-step.md`): shared `src\`, a net8 Quest project, a PC twin built with the .NET Framework `csc.exe` at C# 5 level against every Managed DLL (`/nostdlib+ /warnaserror+`), `#if QUEST` using blocks (`using Il2CppTMPro;` against `using TMPro;`). The public repository holds a Quest-only copy of this source, of the kind the kit's `publish.py` writes (see Publishing a port (see `porting/publishing-a-port.md`)): the PC twin project, the PC side of each `#if QUEST`, the test mod and the checker stay in the working folder.

## Every change

### Hooks, applied by hand

```csharp
HarmonyLib.Harmony h = new HarmonyLib.Harmony("skilltreepages.quest");
if (Patch(h, typeof(BoughtSkillVisualizer), "Serialize", "Before", "After", typeof(GameStream), typeof(PlayerProgressionManager)) == 0)
{
    Error("the shrine hook is missing; Skill Tree Pages stays off.");
    return;
}
int extra = Patch(h, typeof(PlayerProgressionManager), "IsSlotAvailable", "Allowed", null);
extra += Patch(h, typeof(JoinServerPipeline), "ConnectionApprovedByServer", null, "Joined");
Log(Version + " started (" + (1 + extra) + "/3 hooks), waiting for a server that runs Skill Tree Pages");
```

`Patch` wraps each `h.Patch(...)` in a try and returns 1 or 0, so one missing target turns off one feature and logs it instead of killing the mod. The three hooks are a prefix and postfix on `BoughtSkillVisualizer.Serialize(Stream, PlayerProgressionManager)`, a prefix on `PlayerProgressionManager.IsSlotAvailable` that sets `canBuyMoreSkills` from the server's limit, and a postfix on `JoinServerPipeline.ConnectionApprovedByServer` that resets state for the next server. The prefix and postfix bail out unless the stream `IsReading` and this is not the server. Errors are logged once per kind, not every frame. The general picture is on Harmony on Quest (see `quest/harmony-on-quest.md`).

### Reading without rewinding

The obvious approach is to peek at the header and rewind. That corrupts the following read: the game's `BitReader.BackTrack` does not restore bits within one 32-bit word. So the port never rewinds a live stream. It clones it, parses the clone, and only then consumes the header from the live stream:

```csharp
// PC: s.Clone() as GameStream ; s.TotalByteCount * 8
Il2CppSystem.Object o = s.Clone();
GameStream c = o == null ? null : o.TryCast<GameStream>();
Il2CppAlta.Serialization.StreamReader r = s.TryCast<Il2CppAlta.Serialization.StreamReader>();
uint total = r == null || r.reader == null ? 0 : r.reader.TotalBits;
```

A clone is cheap (the receive buffer is 2048 `uint`s). The Quest build's `Stream` has no `TotalByteCount`, so the total length comes from `StreamReader.reader.TotalBits`.

> **Trap: Peeking then rewinding a game stream breaks the next read**
>
> **Cause.** `BitReader.BackTrack` inside one 32-bit word does not restore the bits.
>
> **Rule.** Never peek and rewind a game stream. Parse a `Clone()` and consume from the live stream only once you have decided.
>
> **Check.** Wire tests on random stock messages: none may be misread or disturbed.

### Deciding it is a pages message

The parser lives in a game-free `Wire` class so it can be tested without the game. For one, two and three header copies it tries: each header must be valid (limit 1 to 64, extent from limit to 64, page below the page count), copies must be identical, then the points bits, then 64 holders where no set index may be at or past the extent. What is left must be a whole number of 17-bit level bars with fewer than 8 bits of padding. Version 0.1.0 also requires the bar count to equal the shrine's expected count. When it cannot work that count out for a shrine, it accepts the header and holders alone, and only on a server it has already recognised. A looser rule is safer against shrines you have not seen: try the exact count first, otherwise accept any whole number of bars (preferring the most header copies) and log the mismatch.

On a stock server the mod writes up to three info lines per server ("shrine message read as stock", with the numbers it saw), so a headset log shows why it stayed off.

### Turning the shrine into 64 holders

On PC the switch happens in `BoughtSkillVisualizer.Awake`. The Quest build's `BoughtSkillVisualizer` has no `Awake` at all: its holders are baked into the data. So the port does the switch on the first pages message: set `crystalCount` to 64, call `PlaceOrbHolders`, move holders to VMan's ring positions per page, and hide off-page holders by turning off their renderers and colliders, so a hidden orb cannot be grabbed.

### The panel without his asset bundle

His panel comes from a PC asset bundle, which cannot load on Android. The port bakes it at build time with a UnityPy script (`tools/bake.py`) into `res/panel.pack`, an `STP1` file holding an int32 size and the deflated meshes and nodes, embedded with an explicit `LogicalName` of `SkillTreePagesQuest.panel.pack`. At runtime it rebuilds the meshes:

```csharp
// PC: m.vertices = v;
m.vertices = new Il2CppStructArray<Vector3>(v);
m.SetTriangles(new Il2CppStructArray<int>(subs[i]), i);
```

The stone material is the shrine's own `Ruins_02_glow_m`, so no material ships. His glow used `Unlit/Color`; the port tries `Unlit/Color` first, then `Unlit/Texture` with a 1x1 swatch, then a tinted copy of the stone material. The parent object is `Ruins Visual Base`. The Quest data keeps the names `Ruins Visual Base`, `ruins_visualise_base`, `Ruins_02_glow_m` and `Ruins_shrine_handtouch_LOD0`, which was checked rather than assumed.

### Labels: TextMesh lost its setters

The Quest build's `TextMesh` keeps only text, font and alignment: no size, colour or anchor setters. The labels use the game's TextMeshPro instead (`Il2CppTMPro.TextMeshPro`, whose `fontSize`, `color` and `alignment` setters have code), with `TMP_Settings.defaultFontAsset` or any loaded `TMP_FontAsset`. Haptics are `TriggerHaptic(0.35f, 0.045f, 90f)`.

> **Quest: Members the Quest build does not have**
>
> `BoughtSkillVisualizer.Awake`, `Stream.TotalByteCount` and the `TextMesh` size, colour and anchor setters all compile against the wrappers and do not exist in the Quest build. Only the dump tells you. The kit's `membercheck` (see `porting/toolkit.md`) is the check.

## How it was checked

**Build gates.** Style check, C# 5 twin, Quest build, the member check (114 game and Unity calls, all with code in the Quest build, nothing constructed that exits natively), the static lint the kit ships as `quest_lint.py` (see `porting/toolkit.md`) with 0 findings.

**Wire tests without the game.** `check/wire/WireTest.cs` throws 20,000 random stock messages at the parser, and none may be taken for page data; every random modded message must read right; a doubled header must parse to the bit.

**On a local test server.** The server ran VMan's real server DLL with a limit of 24, and the client ran the port's twin with 12 skills granted. The shrines involved are 60762 Character Level Stone (a `ProfessionsProgressShrine`) and 32200 Profession Upgrade Shrine (a `SkillShrine`). Verified, in the normal scene and in the quest scene:

- The port turns on at the first shrine message.
- The Level Stone has 64 holders with all 12 orbs in place.
- Pages 1, 2 and 3 each show exactly their 8 holders, and hidden ones have no live collider.
- The panel shows `LEARNED SKILLS`, `12 / 24` and `1 / 3` to `3 / 3`, with the right crystal lit and the arrows shown.
- Closing hides the ring and the panel.
- The Profession Upgrade Shrine gets 64 holders and a panel.
- The client skill cap follows the server (12 of 24 can still buy).
- No errors, and shrine messages never break.

Against a stock server the same twin shows 8 holders, orbs in the stock ring, no panel, the client cap untouched and no errors.

Not verified anywhere: touching the arrows (paging itself is server code and works when the page is set on the server), TextMeshPro and the materials on a real headset, and the panel on the Profession Upgrade Shrine, which measured about ten times the size of the stone's. It uses VMan's placement on the same parent, so it should match his PC mod; that is unchecked.

## What a client without the port sees

On a server running the PC mod, a client with neither the PC mod nor the port shows broken pages, cannot buy new skills, shows skill points as zero and displays levels wrong. In detail: the stock 8-holder ring, no panel, server-placed skills sitting in the slots, the client's bars showing 0 free points (display only: the server still has them, nothing is lost) and the client capping purchases at 8. A Quest player who reports those symptoms most likely has the port missing or inactive.

> **Note: Skill Tree Pages does not need SyncLib**
>
> Neither the PC DLL nor its source references [SyncLib](https://github.com/MrDuckTheFifth/SyncLib), and the port does not either.

## What a reader can reuse

- A client-only port can detect a modded server per message and stay off everywhere else.
- Never rewind a game stream; parse a clone.
- Keep the wire parser game-free and throw random stock messages at it.
- Tolerate a doubled header in readers; never install your own patches twice.
- When a member is missing on Quest, find where the work can happen instead (`Awake` became "first pages message").
- Rebuild art from baked data, and reuse the game's own materials where you can.

## Licence and permission

VMan allows anyone to port his mods. The port is published with his permission, and its README says so. General practice is on Publishing a port (see `porting/publishing-a-port.md`).

## Status

Version 0.1.0 is public source with no tagged release, listed on the download board (see `quest/mods-board.md`) as optional. It is verified on a local test server in both scenes and against a stock server, and not verified live on a headset.


---

# Repair Shop

File: `porting/case-studies/repairshop.md`

Porting a mod with workers, baked art and its own network message.

[ATT Repair Shop Standalone](https://github.com/calebv2/ATT-Repair-Shop-Standalone) by VMan adds a repair shop structure to a server: you put a worn tool in the intake, read a quote on the counter board, pay coins into a tray, and animated workers carry the tool through the forge and hand it back repaired. [Repair Shop Quest](https://github.com/TownshipHarbor/RepairShop) is the headset half of that mod, ported by Shadow from the 0.2.30 release with the author's permission. It is the largest client port we have done: a networked prefab with 76 inner entities, three PC asset bundles with custom shaders, a console handshake, hidden server messages, and roughly seven thousand lines of worker animation code.

Read this page if you are porting a mod that ships its own art, builds a large networked prefab, or talks to its server half over more than one channel. The general method is on A port, step by step (see `porting/step-by-step.md`); this page is what that method looked like on one hard case.

## What the PC mod is

The release ships two builds of `RepairShop.dll`, one for the server and one for each PC player, and both need [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) 1.0.4. The port started from the release zip, checked against its SHA256SUMS.

What the PC client does:

- Registers the shop prefab at the number [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) gives it. The server registers the key `ATT_RepairShop_Standalone (RepairShop)`.
- Loads its art from three UnityFS bundles embedded in the client DLL (`RepairShop.Map` at 9.5 MB, `RepairShop.UI`, `RepairShop.WorkerProps`), built for the Windows target, drawn with seven custom shaders.
- Builds the prefab in `RepairServicePrefab.InstallStandalone`: dock copies from a smelter, a hidden copy of the native Repair Box for the payment tray, and the embedded entity list.
- Runs the worker animation on the client: rig, look-at, grips, hammer, forge heat, carrying, wood work.
- Has a client half of the dock guards. The server keeps its own guards whatever the client does.

The server half is untouched by the port. A server for mixed PC and Quest players runs VMan's server `RepairShop.dll` 0.2.30 and [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) 1.0.4 exactly as before, and PC players keep VMan's client.

## The plan

Everything a Quest port has to do is client side, because a headset is never the server. The port broke the work into two phases.

Phase 1: the shop itself. Answer [SyncLib](https://github.com/MrDuckTheFifth/SyncLib)'s message 18 without [SyncLib](https://github.com/MrDuckTheFifth/SyncLib), rebuild the prefab so the server's messages land in the right places, bake the art into something a headset can draw, run the handshake, read the board, and show the workers as normal-looking figures.

Phase 2: the worker animation. VMan's client drives the workers itself, so without it the figures stand still. This phase ported the animation code and replaced every Unity member the Quest build stripped.

The source follows the layout every port uses (see the porting toolkit (see `porting/toolkit.md`)): shared C# in `src\` with `#if QUEST` around headset lines, `quest\` for the net8 project, a PC twin (`RepairShopTwin.dll`) built from the same source for testing on PC, `check\` for the member checker, and `tools\bake\` for the art. The headset build carries `[MelonGame("Alta", "Att_Quest")]`, the twin `[MelonGame("Alta", "A Township Tale")]`. The public repository holds a Quest-only copy of this source, of the kind the kit's `publish.py` writes (see Publishing a port (see `porting/publishing-a-port.md`)): the PC twin project, the PC side of each `#if QUEST`, the test mod and the checker stay in the working folder.

## Message 18 without SyncLib

[SyncLib](https://github.com/MrDuckTheFifth/SyncLib)'s server sends connection message 18 once, when the server approves the connection: one string, a JSON object whose keys are `"<Id> (<ModName>)"` and whose values are the numbers it assigned. The headset has no [SyncLib](https://github.com/MrDuckTheFifth/SyncLib), so the port registers its own handler and reads its one key.

The hook is a postfix on `JoinServerPipeline.ConnectionApprovedByServer(Connection)` that calls `connection.SetHandler((MessageType)18, handler)`. The handler runs on the network path, so it only reads the string and stores it under a lock; `OnUpdate` parses it with a regex (there is no Newtonsoft on the headset) and registers the shop. A server without the key leaves the mod idle and unregisters a shop left from an earlier server.

The catch is that message 18 has one handler per connection. If two headset mods both call `SetHandler`, the last call wins and the other mod never hears its numbers. [Portal Gun Quest](https://github.com/TownshipHarbor/PortalGun) was already on the board and wanted the same message. The fix in this port:

- Patch the join with `HarmonyLib.Priority.Last`, so this mod's `SetHandler` runs after [Portal Gun](https://github.com/calebv2/Portal-Gun)'s.
- On receipt, publish the JSON as AppDomain data under `"SyncLib.Quest.Json"`, and write it into `PortalGunQuest.Sync._pending` and `_hasPending` by reflection, holding that class's `_lock`, so [Portal Gun](https://github.com/calebv2/Portal-Gun) still gets it.
- After 20 s in a world with no message 18, log that the server does not run [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) or that another headset mod took message 18.

> **Trap: A second headset mod using message 18 silently loses its numbers**
>
> **Cause.** A connection has one handler per message type, and `SetHandler` replaces the previous one.
>
> **Rule.** One mod owns the handler, runs last, and forwards the payload to the others.
>
> **Check.** Install both mods, join a [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) server, and look for each mod's registration line. Repair Shop logs a line after 20 s without numbers.

[SyncLib Quest](https://github.com/TownshipHarbor/SyncLib), ported later, takes the same hook at Harmony priority -1000, after both of these, and forwards its assembled JSON into the same fields. It also reads the chunked wire of [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) 1.1.x, which this port's regex cannot. The story is on SyncLib (see `porting/case-studies/synclib.md`).

## Rebuilding the prefab exactly

The server spawns the shop by its [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) number, and the client fills in the shop's embedded entities from its own copy of the prefab. The client's embedded init is by index, not by name. If the headset's list differs in length or order from the server's, the server's state and messages go to the wrong child.

So the port rebuilds the prefab step for step the way `InstallStandalone` does:

- The first `Smelter` in `PrefabManager.prefabMap` donates `oreDocks[0]`.
- The storage, intake, coin and collection docks are copies of that donor with a new `PickupDock` component. Fourteen serialized fields are copied across (`settings`, `snapPoint`, `pickupRange`, `dockVisual`, `hasContentsRange`, `dockedType`, `quantityStored`, `scaler`, `overrideInteractionPriorityModifier`, `multipleAllowance`, `multipleNotAllowedAction`, `channels`, `isNetworked`, `entity`) and the old component is destroyed. `AddComponent` of a game component is fine on Quest; `new` of a game class is not.
- A hidden copy of the native Repair Box (prefab 3458) provides the payment tray.
- 76 inner entities are embedded with hashes 1 to N in VMan's order.
- Donor colliders become disabled triggers, two new `SphereCollider` triggers of radius 0.17 give the pickup and contents ranges, each dock takes the donor's layer, and a per-axis inverse of the anchor's `lossyScale` keeps docks from being scaled by the shop.

On PC, [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) also runs a `GetComponent` attribute pass that fills references on network components. The headset has no [SyncLib](https://github.com/MrDuckTheFifth/SyncLib), so `Game.cs` does that pass by hand. The game's attribute handlers only overwrite a field when they find something, so the port sets `prefab`, `commonPickup`, `commonInteractable` and `commonImpactTool` only when present, sets `hasNetworkBehaviours` to whether the entity has network behaviours, sets dock `snapPoint` (default: the dock's own transform) and `scaler`, sets `DockVisual.dock` and `.nearbyScaler` from the parents, and fills `NetworkRigidbody.cachedTransform`.

Registration ends by reading the map back: `PrefabManager.GetPrefab(hash)` must return the same object (compared by pointer), and the mod logs `REPAIR_SHOP_REGISTERED hash= embedded= storage=`. That line must show 76 entities, and the server log must show no embedded-count error.

VMan's `RepairService` component has no `INetworkSerialized`, so the client skips it and listens to entity message 96, which carries the counter board as JSON.

## The handshake and hidden messages

The server only streams worker state to clients it knows run the mod. The client announces itself with a console command, `repairshop ping <nonce>`, sent through the game's `CommandSync`, plus three feature pings for the animation streams: `work-v1`, `stations-v1` and `sequence-v1`. The ping backs off from 1 s, doubling to 30 s, then repeats every 10 s once acknowledged. Phase 1 sent only the plain ping, so no animation stream came; phase 2 sends all four.

The command goes the way a typed command goes, and the server applies its usual checks to it. The port change is the usual one: on the PC twin the private members are reached by reflection, on Quest the wrapper exposes them as properties, and an empty `IPlayer` array has to be made through `Il2CppSystem.Array.CreateInstance`.

The server answers with player messages that are not meant to be read: `REPAIR_SHOP_READY_V1|<nonce>`, `REPAIR_SHOP_CLONE_V1|<id>`, and the animation lines `REPAIR_SHOP_WORKER_V2|`, `REPAIR_SHOP_WORK_ITEM_V1|`, `REPAIR_SHOP_STATION_V1|` and `REPAIR_SHOP_SEQUENCE_V1|`. A prefix on `PlayerMessageDisplay.Display(string, float, DisplayMessageType)` returns false for a line that starts with one of those six prefixes, so the player never sees it, and routes each line to the handshake or the worker views. The handshake only counts as available while the server and the local player are the ones it was confirmed for.

Workers are clones of `PlayerLikeSpectralGhost` (prefab 57494). The server marks them with the `CLONE` message, and a prefix on `PlayerLikeSpectralGhost.SetupMaterials` skips the ghost look for those, so they appear as plain figures.

Every hook is applied on its own with a try/catch and counted. The mod logs `started (n/4 hooks)` and refuses to run if the join or the spawn hook (`SpawnManager.SpawnLocal` postfix) is missing.

## Baking the art

A headset cannot load a bundle built for Windows, and VMan's seven shaders have no Quest programs. The port bakes the art offline. `tools\bake` is a .NET 8 console program using [AssetsTools.NET](https://github.com/nesrak1/AssetsTools.NET) (the copy [MelonLoader](https://github.com/LavaGang/MelonLoader) ships). It:

1. Extracts the three bundles from the embedded resources of VMan's release client DLL.
2. Walks the roots `ATT_RepairShop_Standalone`, `RepairPaymentBox`, `RepairReceipt` and every root GameObject in `WorkerProps`.
3. Decodes DXT1 and DXT5 textures on the CPU, caps them at 1024 with mips.
4. Bakes the atlas transforms into the UVs. VMan's shaders take `uv3` as a per-mesh atlas rectangle (x and y offset, z and w size) and wrap UVs with `frac`. The bake clips triangles at UV tile edges and writes final atlas UVs, and folds `RepairShop/Lit`'s `_MainTex_ST` in too, so a plain shader draws the result.
5. Writes `res\repairshop.pack` (magic `RSQ1`), a `repairshop.txt` description, and blobs such as `RepairWorkerHammerGrip.json` from a TextAsset.

Built-in Unity meshes are stored as references and recreated with `GameObject.CreatePrimitive` (ids 10202 Cube, 10206 Cylinder, 10207 Sphere, 10208 Capsule, 10209 Plane, 10210 Quad), keeping the mesh and destroying the temporary object.

At run time the burning coals (`IslandRepairShop/Burning Coals`) draw with `Unlit/Texture` and everything else with the game's `Township Tale/Cheap/SimpleStandard`. The port picks a template material from loaded game materials on that shader with the fewest extra keywords, skipping its own, [Portal Gun](https://github.com/calebv2/Portal-Gun)'s and armor mods' materials, then switches off `_UseMetallicMap`, `_UseNormal`, `_UseScaledNormal`, `_UseAlphaSmooth`, `_UseAlphaEmission` and the keywords `_NORMALMAP`, `_EMISSION`, `_ALPHATEST_ON`, at queue 2000. Every created material, texture and mesh gets `hideFlags = HideFlags.DontUnloadUnusedAsset`, for the reason on Assets on Quest (see `quest/assets-on-quest.md`).

After install, `Pack.Merge` merges static parts per material and layer. Docks, buttons, anchors and entity subtrees stay separate. The shop draws in about 20 draw calls.

> **Note: The art is never in the source repository**
>
> The public repository has `res/` git-ignored. Whoever builds it bakes the art from VMan's own release DLL. That keeps the author's art out of a second repository while still letting anyone reproduce the build.

## Labels: TextMesh is mostly stripped

The shop's labels were `TextMesh` on PC. On Quest, `TextMesh` has code only for `text`, `font` and `alignment`; every other setter was stripped. The port draws labels with TextMeshPro: `fontSize = TextMesh.fontSize * characterSize`, font `TMP_Settings.defaultFontAsset`, or any loaded `TMP_FontAsset` whose name lacks fallback, emoji or icon.

That met a second trap: setting `font` on a TextMeshPro whose GameObject has never been active throws a null reference inside `LoadFontAsset`. The template holder is inactive by design. The fix builds each label with the GameObject unparented at the scene root, then puts it back with its saved local pose:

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

## Porting the worker animation

VMan's worker code was decompiled with references to the game's `Managed` folder and [MelonLoader](https://github.com/LavaGang/MelonLoader) (without the references, the decompiler writes `ref` where the source had `out`), giving clean C# 7.3. The twin build moved to the SDK's Roslyn compiler for that reason. Because the code is the author's, decompiled with his permission, it lives in `src\Workers\` and this page describes it rather than quoting it.

The rule for phase 2 was no injected MonoBehaviours. VMan's per-worker components became plain objects: `Workers.cs` keeps one `RepairCloneAnimation` and one `WorkerAnchorLock` per worker, keyed by the worker's root GameObject, and ticks them from the mod's `OnUpdate`, `OnFixedUpdate` and `OnLateUpdate`, plus one render hook:

```csharp
Application.add_onBeforeRender(DelegateSupport.ConvertDelegate<UnityAction>(new Action(BeforeRender)));
```

That rule was caution, not a known failure: SatchelQuest later ran an injected MonoBehaviour on a headset (verified live). A manager tick is still the lower-risk choice for a large body of ported code.

Members the Quest build stripped, and what replaced them:

| PC call | Stand-in on Quest |
|---|---|
| `PhysicsScene.OverlapBox` | `OverlapCapsule` along the box's long axis, then an AABB filter on the hits |
| `Bounds.SqrDistance` | own min and max math |
| `MaterialPropertyBlock.isEmpty` | treated as empty |
| `AnimatorStateInfo.shortNameHash` | the field `m_Name` |
| `AnimatorControllerParameter.type` | replaced |
| `Renderer.forceRenderingOff` | `renderer.enabled = false` |

The overlap stand-in, from `Workers\Geo.cs`:

```csharp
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
```

The workers' hammer needs grab points. `new GrabPoint` exits the Quest game, so the hammer's grips are copies of the grip on Rusty Hammer (36126). Managed lists that the game needs as arrays go through `Il2CppSystem.Array.CreateInstance`, and every generic Unity call goes through the port's `Plat` helpers. The full list of these translations is on the translation table (see `porting/translation-table.md`).

## How it was checked

Offline, on every build (`build.ps1`):

- Style: no `//` or `/* */` comments and no long dashes in the source, because the source is published.
- The bake.
- The twin and the Quest build, warnings as errors.
- The member checker (`membercheck` in the porting toolkit (see `porting/toolkit.md`)): every game and Unity member called has native code in the Quest build, and nothing constructs a game type. All green.

On a local test server, the twin ran against VMan's server 0.2.30 and [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) 1.0.4. Verified there:

- The shop number from message 18 matches the server, with no [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) on the client.
- The shop spawns with 76 inner entities and no embedded-count errors.
- The counter board text comes from the server; the quote board and payment docks are found.
- The handshake is answered, the server counts the client, and the hidden messages stay hidden.
- Floors hold the player at the counter.
- A worn sword into the intake puts a quote on the board.
- Coins in the tray are captured, the order is accepted once paid, and the PAY press reaches the server.
- The repair finishes (a 90 percent sword: 5 coins, 37 s) and the board says ready.
- Workers are un-ghosted and posed by the ported animation.

Not seen anywhere yet: workers mid-work, the COLLECT step and picking the repaired tool up.

Worth knowing when you test this mod: coins in the tray are refunded after 30 s idle, so drop them quickly; PAY needs a press motion (hand in front of the button, then in); the buttons sit about 0.7 m in.

The twin proves the logic, the wire and the shapes. It cannot prove IL2CPP behaviour, hands at the counter on a headset, or how the workers look in VR.

> **Trap: Clean member check, one type missing from the Quest metadata**
>
> **Cause.** The member checker asks whether each called member has native code. It does not ask whether every referenced type exists. Run against the 0.1.0 build, `dumpcheck` reported `523 members found, 1 missing`: `UnityEngine.AI.NavMeshAgent`, a type the Quest dump does not contain. The reference sat in the ported worker code (`Workers\WorkerAnchorLock.cs`): when a worker was set up, it looked for `NavMeshAgent` components under the worker and switched them off. The PC twin has the type, so no test on PC could show the problem. On a headset the port's `Plat.All` helper asks for the type with `Il2CppType.Of`, which throws an `ArgumentException` (`NavMeshAgent does not have a corresponding IL2CPP class pointer`) for a type the game does not have. The setup ran before the worker was pinned to its place and before its work state was set, and it was tried again on every worker update, twice a second. So in 0.1.0 workers were expected never to move to their stations or act out the repair. The mod's update caught the exception, logged it once in a line containing `tick 3 threw`, and the rest of the shop kept working. This is research only: read from the source, never seen on a headset. Version 0.1.1 took the lookup out of the Quest build.
>
> **Rule.** Run both dump checks on every build, as the porting toolkit (see `porting/toolkit.md`) says. Treat a reference to a missing type as a likely run-time failure on whatever path uses it, and remove that path from the Quest build or guard it. Here 0.1.1 compiles the lookup out of the Quest build with `#if !QUEST`: a headset worker cannot carry a component of a class the game does not have.
>
> **Check.** The `dumpcheck` summary line ends with `0 missing`. For 0.1.1 it reads `523 members found, 0 missing`.

## Placing the shop on a server

VMan's standalone shop has no fixed spot: an admin spawns it and moves it to floor level. A plain `spawn` puts the root 2 m ahead at head height. The floor sits 0.31 m above the root, the footprint runs local x from -4.7 to 13.7 and z from -7.2 to 6.7, and the plinth hides about 3 m of slope, so pick a flat area of about 20 by 15 m. The routine that worked: stand on the spot, read your position, spawn the shop (the reply carries its `"Identifier"`), then `select <id>`, `select move exact X,Y,Z` and `select rotate exact 0,R,0`, with Y equal to your feet's y minus 0.26. The commands are on the stock command catalogue (see `server/command-catalogue.md`).

## What a reader can reuse

- **Message 18 on a headset.** The read-store-parse split, the `Priority.Last` join hook and the forward to other mods. See SyncLib (see `porting/case-studies/synclib.md`) for the library that now does this properly.
- **Rebuild a networked prefab by index.** If the client's embedded init is by index, match the server's list in count, order and hash, and read the registration back.
- **Hidden replies as a data channel.** Player messages with a fixed prefix, swallowed in `PlayerMessageDisplay.Display`, carry data from the server to a client mod with no custom message number. A server half that takes a handshake command from clients must check who sent it, like any command a player can reach.
- **Bake instead of load.** Extract the author's bundles from his release DLL, decode DXT, bake atlas transforms into UVs, and draw with the game's own Quest shader. More on Assets on Quest (see `quest/assets-on-quest.md`).
- **TextMeshPro for every label**, built on an active, unparented GameObject.
- **Manager ticks instead of components** for a large body of ported Unity code, with a stand-in for each stripped member.

## Licence and permission

VMan allows anyone to port his mods, and the port's public repository was published with his agreement. The repository holds the Quest source only, with the worker code derived from his client, and no art: the art is baked at build time from his own release. If you port a mod in this position, get the author's agreement in writing before publishing, and keep his assets out of your repository. The general rules are on Publishing a port (see `porting/publishing-a-port.md`).

## Current status

[Repair Shop Quest](https://github.com/TownshipHarbor/RepairShop) 0.1.1 passes its member check and its dump check, and its logic is verified on a local test server through its PC twin. Its source is public and it is on the Download board as an optional mod (see the board and the catalog (see `quest/mods-board.md`)). It is not verified live on a headset. Not yet seen anywhere: workers mid-work, the COLLECT step and picking the repaired tool up. Version 0.1.0 had a `NavMeshAgent` lookup in its worker setup that kept workers from moving on a headset; 0.1.1 removes it from the Quest build (see the trap under [How it was checked](#how-it-was-checked)). That the workers now move is built, not run. Open: the client half of VMan's dock guards, which was not ported (the server keeps all of its guards, so this costs nothing in safety).

For the game's own repair system and other repair mods, see Repair and durability (see `systems/repair-and-durability.md`).


---

# Portal Gun

File: `porting/case-studies/portalgun.md`

Porting a physics gadget with assets and masks.

[Portal Gun](https://github.com/calebv2/Portal-Gun) by VMan gives players a gun that fires a blue and an orange portal onto floors, walls and trees, plus a pair of linked [Portal Doorways](https://github.com/calebv2/Portal-Gun). You see through a portal to the other side, and items and players pass through. [Portal Gun Quest](https://github.com/TownshipHarbor/PortalGun) is the headset half, ported by Shadow from release 0.2.5 with the author's permission. It was the first port built the way all later ones are: one source, a PC twin for testing, a member checker, and a short headset run at the end.

This port is worth reading for three problems most gadget mods share: movement code that the PC mod patches and Quest cannot, a custom per-eye shader with no Quest version, and prefabs built from scratch in code. The general method is on A port, step by step (see `porting/step-by-step.md`).

## What the PC mod is

The PC mod has a server build and a client build of `PortalGun.dll`, and both need [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) 1.0.4 for their item numbers. The source is public: a Unity project plus the native mod.

What the PC client does that matters for a port:

- Registers four prefabs at [SyncLib](https://github.com/MrDuckTheFifth/SyncLib)'s numbers: the gun, the portal gate, and the two doors.
- Draws the view through a portal with a per-eye shader, and draws your arm on the far side when you reach through, slicing it with `SkinnedMeshRenderer.BakeMesh` and hiding the original with `Renderer.forceRenderingOff`.
- Patches five `SmoothLocomotion` methods to let the player walk through: `ApplyMovement`, `HandleTeleport`, `RepositionCharacter(float)`, `CheckForInfiniteFall` and `IsCloseToGround`.
- Patches `Pickup.EnsureBestGrabFound` for the gun's grip.
- Reads the trigger from `RawInput.SecondaryAxis`.

The server does the authoritative work: placing portals, linking doors, moving items through. The port leaves it alone. A mixed server runs VMan's server build and [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) 1.0.4; PC players keep VMan's client; Quest players add the port. Every message on the wire (trigger requests, portal state, shot effects, items passing through) is the same as from the PC client.

## The plan

1. Take the item numbers from [SyncLib](https://github.com/MrDuckTheFifth/SyncLib)'s message 18 without [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) on the headset.
2. Rebuild the gun, the gate and both doors as prefabs the server's spawn messages fit.
3. Rebuild VMan's art from his Unity project, since a headset cannot load his bundles.
4. Replace the per-eye shader view with something the Quest build can draw.
5. Replace the movement patches that take a struct.

The project has the usual layout: `src\` shared with `#if QUEST`, `quest\` for net8, a PC twin named `PortalGunTwin` so the two can never be confused in a log, `check\` for the member checker, `tools\bake.py` for the art. The public repository holds a Quest-only copy of this source, of the kind the kit's `publish.py` writes (see Publishing a port (see `porting/publishing-a-port.md`)): the PC twin project, the PC side of each `#if QUEST`, the test mod and the checker stay in the working folder. The checker also asserts `MelonGame` is `Alta`/`Att_Quest` and the `MelonInfo` version is a plain `x.y.z`. The tools that do these jobs for any port are on the porting toolkit (see `porting/toolkit.md`).

## Item numbers from message 18

[SyncLib](https://github.com/MrDuckTheFifth/SyncLib)'s server sends message 18 once, on `connection.Approved`: a JSON string whose keys are `"<Id> (PortalGun)"` and whose values are the assigned numbers. [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) numbers from 1, so on a server with nothing else the gun is 1, the gate 2 and the doors 3 and 4.

The port postfixes `JoinServerPipeline.ConnectionApprovedByServer` and calls `connection.SetHandler((MessageType)18, handler)`. The handler does nothing on the network path but store the string:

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

`OnUpdate` parses it with a regex. The mod registers only when all four keys are present (it refuses a partial list), stays idle when they are absent, unregisters when a later server lacks them, and logs any other [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) mod the server runs that the headset lacks, so the player knows why some items will not show. Message 18 has one handler per connection; how this port shares it with [Repair Shop Quest](https://github.com/TownshipHarbor/RepairShop) and [SyncLib Quest](https://github.com/TownshipHarbor/SyncLib) is on Repair Shop (see `porting/case-studies/repairshop.md`) and SyncLib (see `porting/case-studies/synclib.md`).

## Building the prefabs without `new`

Constructing an IL2CPP game class from managed code (`new GrabPoint`, `new MethodSync`, a `NetworkPrefab[]` made with `new`) exits the Quest game with no managed exception. The first build had four such constructions; the member checker found them all before a headset ever saw the mod. See IL2CPP rules for this game (see `quest/il2cpp-rules.md`).

**The gun** is a clone of donor prefab 19180, `Handle Medium Straight` (the port asserts the name), as on PC. The donor's renderers are disabled with `renderer.enabled = false`, because `forceRenderingOff` has no code in the Quest build. The port adds its own visual and a `BoxCollider`, copies the donor's `Item` asset and sets `hash`, `Prefab`, `isStackable = false`, `isStackableWhenCrafted = false` and `isSnappingToHand = true`. For the grip it reuses the clone's own first `GrabPoint` and resets it to constructor defaults (`isUsingLocal` true, `rotationMode` Fixed, `poleForward` forward, `enabledFromDocks` emptied) instead of making one.

**The gate and the doors** are built from an empty GameObject. Adding game components with `AddComponent` is fine; what [SyncLib](https://github.com/MrDuckTheFifth/SyncLib)'s `GetComponent` pass does on PC has to be done by hand. Without the links, `SpawnExisting` throws a null reference. The steps:

- Link `NetworkPrefab.entity` and `NetworkEntity.prefab`.
- Fill `entity.networkEntityBehaviours` with the same-object `INetworkEntityBehaviour`s, set `hasNetworkBehaviours`, and set each `NetworkEntityBehaviour.entity`.
- For doors, add a kinematic `Rigidbody` and a `NetworkRigidbody` with `cachedTransform` set, so the serialized behaviour list is `[NetworkRigidbody]` like the server's.
- Set `hash`, call `Initialize()`, add to `PrefabManager.prefabMap`, and read it back with `PrefabManager.GetPrefab(hash)`, comparing pointers.

The behaviour binding shows the typical before and after. The twin uses `GetComponents<T>`, `is` and reflection on private fields; the headset uses `Il2CppType.Of<T>()`, `TryCast` and the wrapper's public properties, and builds the array through `Il2CppSystem.Array.CreateInstance`:

```csharp
#if QUEST
foreach (Component c in root.GetComponents(Il2CppType.Of<MonoBehaviour>()))
{
    MonoBehaviour m = c == null ? null : c.TryCast<MonoBehaviour>();
    if (m == null || m.TryCast<INetworkEntityBehaviour>() == null) continue;
    NetworkEntityBehaviour b = m.TryCast<NetworkEntityBehaviour>();
    if (b != null) b.entity = entity;
    found.Add(m);
}
entity.networkEntityBehaviours = RefArray(found);
entity.hasNetworkBehaviours = found.Count > 0;
#else
foreach (MonoBehaviour m in root.GetComponents<MonoBehaviour>())
{
    if (!(m is INetworkEntityBehaviour)) continue;
    NetworkEntityBehaviour b = m as NetworkEntityBehaviour;
    if (b != null) Set(b, "entity", entity);
    found.Add(m);
}
Set(entity, "networkEntityBehaviours", found.ToArray());
Set(entity, "hasNetworkBehaviours", found.Count > 0);
#endif
```

`RefArray` is `Il2CppSystem.Array.CreateInstance(Il2CppType.Of<T>(), n)` wrapped as `new Il2CppReferenceArray<T>(arr.Pointer)`. Before registering, the port calls `PrefabManager.PrepareSpawnSetups()` and `HashedGeneralValue<Item>.CheckItems()`, refuses if any number is already taken, and afterwards clears the item-name cache so name lookups rebuild.

Entity messages use `entity.MessageHandler.SetHandler(type, delegate)`. The delegate is made with `DelegateSupport.ConvertDelegate<SerializeMethod>(action)` on Quest (`new SerializeMethod(a)` on the twin), and made in `OnUpdate`, never inside a game handler. Sending to the server is `InternalMessage.SendToServer(i, type, m, null)`, with the entity first `TryCast<INetworkEntity>()` on Quest.

## The art, from the Unity project

VMan's source is a Unity project, so the port bakes from that instead of from bundles. `tools\bake.py` is Python with PyYAML and Pillow, no Unity editor. It reads the YAML prefab files (`--- !u!<class> &<fileID>` documents), the `.meta` GUIDs, OBJ meshes and PNG textures, and writes a `PGQ1` pack: textures, materials (colour, texture, gloss, metallic), meshes with submeshes, and objects as part trees with their collider boxes. The pack is deflate-compressed behind a 4-byte length and embedded in the DLL. The gun texture is 1024, the atlas at most 512.

At run time the meshes are built with `new Mesh()` and `Il2CppStructArray` data, textures with `new Texture2D(w, h, TextureFormat.RGBA32, true, false)` and `LoadRawTextureData`, and everything draws with `Township Tale/Cheap/SimpleStandard`. Unity engine objects may be constructed; game classes may not.

> **Trap: Mod-made materials go white after leaving a server**
>
> **Cause.** The game calls `Resources.UnloadUnusedAssets`, which cannot see references held by managed (CoreCLR) code, and frees assets only the mod holds. On a headset, 0.1.0 lost the portal view's idle material on leaving a server.
>
> **Rule.** Set `hideFlags = HideFlags.DontUnloadUnusedAsset` on every Material, Texture2D, Mesh and RenderTexture the mod creates. Fixed in 0.1.1.
>
> **Check.** Leave a server and join another on the headset; the portal oval must still draw.

```csharp
Texture2D t = new Texture2D(w, h, TextureFormat.RGBA32, true, false);
t.name = name;
t.LoadRawTextureData(new Il2CppStructArray<byte>(data));
t.Apply(false, true);
t.hideFlags = HideFlags.DontUnloadUnusedAsset;
```

One lint false positive to expect: a rule that refuses the built-in `Standard` shader flags `Township Tale/Cheap/SimpleStandard`, because the name ends in "Standard". More on shaders and bundles in Assets on Quest (see `quest/assets-on-quest.md`).

## The portal view

VMan's per-eye shader and the arm slicing need his Unity project rebuilt for Android, so the port draws the view a different way. One mono camera renders through the exit rectangle into a 384 by 576 `RenderTexture` (depth 16, ARGB32, no anti-aliasing), with an off-axis projection: the view matrix from the portal's right, up and normal, and a generalized perspective frustum fitted to the rectangle. It renders only when the portal faces you, is within 30 m and is inside the camera frustum (`GeometryUtility`). Shadows, MSAA and HDR are off during that render, and the other portal surfaces are hidden.

The view material tries `Unlit/Texture`, then `Mobile/Unlit (Supports Lightmap)`, `UI/Default` and `Sprites/Default`. The camera it follows is `PlayerController.Current.Camera` first, then `Camera.main`, then the deepest enabled camera, then any camera under the head. The order matters: a flatscreen client has no `MainCamera`, so a view that follows only `Camera.main` never ticks there and Unity's default white fills the oval.

What a Quest player loses: the view is one image for both eyes, so it has no depth between the eyes, and no arm is drawn on the far side when you reach in.

## Walking through without struct patches

On the headset, a Harmony patch on a method that takes a struct such as `Vector3` crashes the game (the ARM64 trap, explained on Harmony on Quest (see `quest/harmony-on-quest.md`)). Of VMan's five movement patches, only `RepositionCharacter(float)` takes no struct, so it is the only one the port keeps, as a prefix that returns false while the player is passing. Everything else runs from the mod's own per-frame tick.

The passage technique:

1. Find the player's capsule: `SmoothLocomotionPlayerController.SmoothLocomotion.CharacterController`.
2. Test that the capsule fits inside the portal rectangle and is close to the plane, and that the head is on the front side.
3. Check the exit side is loaded: `LocationChunkHelper.GetBestContaining(...)` must be `IsFullyLoaded`, else wait and log once every 5 s.
4. "Lease" the wall or floor collider behind the entry and behind the exit with `Physics.IgnoreCollision(capsule, collider, true)`.
5. While passing, suppress `RepositionCharacter`. Each late tick, map the head through the portal matrix `exit * Rotate(0, 180, 0) * entry.worldToLocal` when it crosses the plane.
6. Release every lease on any change: the destination moving, the portal going away, the player leaving the rectangle.

On a slope, the exit capsule is tested again one `stepOffset` (at most 0.35) higher. The camera near plane drops to 0.005 while crossing so the portal surface does not clip.

The first attempt at floor and ceiling portals also lifted `SmoothLocomotionSettings.standableMask` so the player would not stand on the surface. That set off the game's own fall rescue: `CheckForInfiniteFall` raycasts with that mask and `MoveToSafety` teleports the player to `LastSafePosition`. On a local test server that showed as a 1.09 m jump.

> **Dead end: Lifting standableMask for floor portals**
>
> `CheckForInfiniteFall` and `MoveToSafety` read the same mask, so changing it makes the game think the player is falling forever and rescue them. Without any lift a floor portal works: with the collider leased, the slope helper sinks the capsule through the surface and gravity does the rest (verified on a local test server: through 0.77 s after entry). A Quest player sinks through rather than dropping at once.

> **Trap: Streamed portals vanish mid crossing**
>
> **Cause.** Client chunk streaming destroys and re-spawns gates often, with the same entity id (logged "ready" up to 10 times), and a gate can unload while you are in it.
>
> **Rule.** Check `_t == null` on every tick and release the passage cleanly. Fixed in 0.1.1.
>
> **Check.** Grep the log for "the portal went away" with no exception after it.

One more stripped member: the `LayerMask.value` setter has no code in the Quest build. The port no longer needs it; if you do, write `m_Mask`.

## How it was checked

Offline, every build: the member checker reports 286 game and Unity calls, all with code in the Quest build and nothing constructed (all green); the lint reports only the shader-name false positive; the public copy has no comments and no long dashes, and builds the same DLL as the tested one. The kit's `port_check.py` lists the PC mod's blockers, and publishing from the public copy reproduces the tested DLL byte for byte. Those tools are on the porting toolkit (see `porting/toolkit.md`).

On a local test server, the twin ran against VMan's server build and [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) 1.0.4, for 0.1.0 and again for 0.1.1. Verified:

- Item numbers from message 18 match the server with no [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) on the client.
- The gun spawns with VMan's model and grip, the trigger fires, the server places blue then orange.
- The shot streak plays, both portals show and link, the view renders.
- An item dropped on the blue portal comes out of the orange; an item thrown through a door comes out of the other.
- Stepping onto a floor portal: sink, fall through, come out of the other.
- Doors spawn and link; walking into A comes out of B at the exact head position.
- Rejoin, and a server without [Portal Gun](https://github.com/calebv2/Portal-Gun) (the mod stays idle and logs no errors).

The trigger is read from three places: `RawInput.SecondaryAxis`, `GrabAssist.State` and the XR trigger, so it fires whichever input path the client uses. A flatscreen camera keeps its world yaw, so doors facing the same way, which turn you 180 degrees, cannot be checked on a flatscreen client at all.

Verified live: 0.1.0 on a headset next to a PC client running VMan's mod: gun model, grip, about 85 shots, views on floor, wall and tree portals, crossings and items through portals. That run found the two faults fixed in 0.1.1 (the freed material and the null portal). Extra portals can stay up after 100 m hops; that comes from the server side, not the port.

Things the server does that look like port bugs: doors laid flat unlink, doors need to be at least 2.5 m apart, and a rejoin makes the server reload doors with new entity ids, so find them by name in a log, never by id.

## What a reader can reuse

- **Replace struct-taking movement patches with a tick.** Capsule fit, collider leasing with `Physics.IgnoreCollision`, one `RepositionCharacter(float)` prefix, release on any change.
- **Never touch `standableMask`.** Lease colliders instead.
- **Bake from a Unity project without Unity.** YAML prefabs, `.meta` GUIDs, OBJ and PNG are enough for static art.
- **A mono off-axis render** as the Quest stand-in for a per-eye portal or mirror shader, with distance, facing and frustum culling.
- **From-scratch prefabs** need the prefab-entity link and the behaviour array filled by hand.
- **Null-check every streamed object every tick.**
- **Mark every mod-made asset `DontUnloadUnusedAsset`.**

## Licence and permission

VMan allows anyone to port his mods. The port was made and published with his permission, and its source is in a public repository. The general rules are on Publishing a port (see `porting/publishing-a-port.md`).

## Current status

[Portal Gun Quest](https://github.com/TownshipHarbor/PortalGun) 0.1.1 is public and on the Download board as an optional mod (see the board and the catalog (see `quest/mods-board.md`)). 0.1.0 is verified live on a headset next to a PC client; the two faults it showed are fixed in 0.1.1, which is verified on a local test server and not yet on a headset. A pair of doors facing the same way (the 180 degree turn) has not been checked anywhere and needs a headset. A server for Quest players needs VMan's server build, [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) 1.0.4 and the quest scene.


---

# Satchel

File: `porting/case-studies/satchel.md`

Porting an inventory mod and the patch that could not be made.

[Satchel](https://github.com/Cheeto35/Satchel) by Cheeto35 adds a small leather hip bag: four slots, half a bag's weight, crafted on the Crafting Deck, worn on the belt's tool slots. SatchelQuest is the headset build of the same mod, ported by Shadow from release 1.0.0 so Quest players can craft, wear and use satchels on the same servers as PC players, and swap them with each other. Nothing changed on the server or for PC players.

This page is the clearest case we have of a Harmony patch that compiles, passes every offline check, and kills the game on the headset. It is also the reference for mods that add content at fixed hashes, where the headset must build exactly what the server builds. The general method is on A port, step by step (see `porting/step-by-step.md`).

## What the PC mod is

Satchel is one DLL for the server and every PC player, MIT licensed, with public source. Its README credits other contributors for the original art and the model.

It needs no wire protocol of its own. On every machine that runs it, it registers four fixed numbers straight into the game's tables:

| Hash | What |
|---|---|
| 52400 | prefab: a clone of the stock Bag (35324) trimmed to 13 embedded entities |
| 52401 | item |
| 52402 | recipe |
| 52403 | glyph |

The server spawns a satchel with the plain stock spawn message, and each client looks 52400 up in its own prefab table. That is elegant on PC and strict on Quest: the headset must build the identical shape, the same 13 sub-entities in the same order with the same hashes and the same network behaviours, or the server's state lands on the wrong child. A fixed hash is forever: once saves hold it, it cannot move. How to claim one is on the hash registry (see `reference/hash-ranges.md`).

Beyond registration, the PC mod has two Harmony patches that matter here:

- A postfix on `PickupDock.GetPositioning`, which returns `bool` and has three out parameters (`Vector3`, `Quaternion`, `Vector3`). It sets the hip pose so the bag hangs down on the belt slot with the handle on the belt.
- A patch on `PickupDockVisualSettings.Evaluate` that hides the dock bubble on the hip.

It also has a reference cleanup, `DropRefs`, that walks every array and `List<>` field of every component by reflection and removes references to objects it deleted while trimming the Bag clone.

## The plan

Port Cheeto35's files one to one, in his order, so the result stays reviewable against his source. Put every line that differs on Quest in one file, `src\Plat.cs`, the only file with `#if QUEST`. Use `quest\QuestNames.cs` with `global using` lines for the `Il2CppAlta` namespaces and empty `namespace Alta.X { }` stubs, so his unchanged `using Alta.Inventory;` lines still compile on Quest. Build a PC twin, `SatchelTwin.dll`, from the same source. Then prove the shape matches before the headset registers anything.

The headset build carries `[MelonGame("Alta", "Att_Quest")]` and credits Cheeto35 as the author, with the port by Shadow.

## What changed for Quest

### Two constructors

Cheeto35's code makes two game objects with `new`: the hip hang position (`Item.CustomDockPositioning`) and the recipe page's slot marks (`Glyph.Positioning`). Constructing a game class from managed code exits the Quest game natively. The port copies an instance the game made, then sets every field his constructor sets:

```csharp
internal static T Copy<T>(T value) where T : Il2CppSystem.Object
{
    Il2CppSystem.Object made = value.MemberwiseClone();
    T copy = made == null ? null : made.TryCast<T>();
    if (copy == null) throw new InvalidOperationException("could not copy a " + typeof(T).Name);
    return copy;
}

internal static Item.CustomDockPositioning NewCustomPositioning(Item.CustomDockPositioning like, PickupDockSettings type, Vector3 position, Vector3 euler)
{
    Item.CustomDockPositioning c = Copy(like);
    c.dockType = type;
    c.storePosition = position;
    c.storeEuler = euler;
    return c;
}
```

`MemberwiseClone` is public on the wrapper. The twin does the same through reflection and writes the fields with `FieldInfo`, so both builds run the same steps.

### Private fields and game lists

On Quest the wrappers expose the game's private fields as public properties (`p.hash = unchecked((int)hash)`, `it.customPositions`, `s.includedItems`), and game lists are `Il2CppSystem.Collections.Generic.List<T>`, walked by index. Arrays the game stores are built with `Il2CppSystem.Array.CreateInstance` and wrapped in `Il2CppReferenceArray<T>`; value arrays with `new Il2CppStructArray<T>(managed)`. Identity is by pointer, never by comparing wrapper objects. The full set is on the translation table (see `porting/translation-table.md`).

### The reference cleanup as an IL2CPP field walk

`DropRefs` cannot use .NET reflection on Quest. IL2CPP keeps every field, but the wrapper turns them into properties, and reflection over a wrapper does not see the native fields. The port walks the IL2CPP runtime's own field list instead: for each class from the component's class up to `MonoBehaviour`, `il2cpp_class_get_fields`; for each array field whose element is a Unity object, rebuild the array without the deleted entries with `il2cpp_array_new` and store it with `il2cpp_gc_wbarrier_set_field`; for each `List<>` field, compact it in place through its `_items`, `_size` and `_version` fields. The method is about 80 lines of unsafe code in `Plat.cs`; the shape of it is the point, not the listing.

### The prefab map fills in batches

Version 1.0.0 failed on the headset with "no vanilla 'Bag' prefab" at the game scene's load. The map had entries, but not 35324 yet: the counts grew 47, 168, then 297 on one run and 43, 156, then 252 on another. On PC the map is complete by then.

1.0.1 retries whenever the map's count changes, never fails for good on a miss, logs the counts, takes 35324 by hash whatever its name, and uses that same prefab for the recipe. The "Belt Side" dock settings also load late on Quest, so that lookup retries each second (the PC code gives up).

> **Quest: The Quest prefab map is not complete at scene load**
>
> Look prefabs up by hash, retry when `prefabMap`'s count changes, and never latch a failure. A mod that works on PC by finding a stock prefab at scene load can miss it on the headset.

### Proving the shape before registering

`src\Check.cs` makes the network shape printable. After building the bag, the headset prints `SATCHEL_FP` lines: each sub-entity with its path, hash and behaviour list, the crafting result parts and hashes, the crafting part length, the item's hash, prefab, weight, glyph and custom positions, and every recipe piece and nail. It compares them with the lines Cheeto35's server printed on a local test server, baked into the DLL as `res\expected.txt` (embedded as `Satchel.expected.txt`). The expected file starts:

```
net prefab Satchel hash=52400
net embedded count=13
net embedded 0 Storage/Held Scaler/Dock TL hash=42990 behaviours=PickupDock,PickupContainer
```

If anything differs, the mod registers nothing and logs why, so a different Quest Bag can never desync a server. The compare tolerates small decimal differences, because Mono and .NET 8 format floats differently. On a match the log says `SATCHEL_CHECK prefab same` and `recipe same`. The method in general is on Testing Quest mods (see `quest/testing-quest-mods.md`).

### The art

Cheeto35's art is embedded as `Satchel.meshes` and `satchel_glyph.png`. The build checks both are byte-equal to the copies inside his release DLL. The glyph loads with `ImageConversion.LoadImage`, meshes are built with `Il2CppStructArray` vertex data, and every created asset gets `DontUnloadUnusedAsset` (`Plat.Keep`). See Assets on Quest (see `quest/assets-on-quest.md`).

## The patch that could not be made

The hip pose was the hard part, and it took three versions.

**1.0.0** kept Cheeto35's `GetPositioning` postfix. The reasoning was that out parameters are pointers, so the struct-by-value crash would not apply. Every offline check passed. On the headset, the game closed the first time anything docked:

```
System.InvalidProgramException: Invalid IL code in DMD (il2cpp -> managed) GetPositioning (intptr, intptr, intptr, byte, UnityEngine.Vector3&, UnityEngine.Quaternion&, UnityEngine.Vector3&, Il2CppMethodInfo*)
```

[Il2CppInterop](https://github.com/BepInEx/Il2CppInterop) could not build the trampoline for that signature on ARM64. Out and ref struct parameters are as fatal as by-value ones.

**1.0.1** compiled the patch out on Quest (`#if !QUEST`). No crash, both shape checks the same, the recipe in its book, the model drew right. On the hip, though, the bag sat high and stuck out sideways. The item's own `CustomDockPositioning` is not Cheeto35's pose; his postfix was what placed the bag.

**1.0.2** removed the patch from both builds and added `HipTick`, a MonoBehaviour injected on Quest. Each `LateUpdate` while the bag is on a hip, it sets Cheeto35's pose from the dock's snap point: position `(0, 0.18, 0.1)`, euler `(0, 250, 0)` on `Tool Slot Left` and `(0, 110, 0)` on `Tool Slot Right`, and slides the handle. Because the patch is gone from the twin too, a test of the twin on a local test server exercises the same code the headset runs.

```csharp
public class HipTick : MonoBehaviour
{
    static bool _registered;
#if QUEST
    public HipTick(IntPtr ptr) : base(ptr) { }
#endif
    public static void AddTo(GameObject go)
    {
#if QUEST
        if (!_registered) { ClassInjector.RegisterTypeInIl2Cpp<HipTick>(); _registered = true; }
        go.AddComponent(Il2CppType.Of<HipTick>());
#else
        go.AddComponent<HipTick>();
#endif
    }
}
```

The pose itself is one line in `LateUpdate`: `transform.SetPositionAndRotation(snap.TransformPoint(_position), snap.rotation * _rotation)`. `HipTick` is added to the template after `Check.Prefab` runs, so the shape check is unchanged by the new component.

> **Trap: Game closes at the first dock, InvalidProgramException in GetPositioning**
>
> **Cause.** A Harmony patch on a method with struct parameters, by value or by out or ref, cannot be bridged on the headset's ARM64 build. The offline checks do not catch it: the IL is valid and every member exists.
>
> **Rule.** On Quest, never patch a method whose parameters include `Vector3`, `Quaternion` or any other struct, with or without `&`. Do the work from a per-frame tick, a game event (`PickupDock` has `ItemDocked`, `ItemUndocked` and `OverridePositioning`), or an injected component.
>
> **Check.** List every Harmony target in the port with its parameter types. Any struct is a fail. More on Harmony on Quest (see `quest/harmony-on-quest.md`).

The bubble patch failed in a different way. On Quest the game draws dock bubbles in `EvaluateAndroid(DockVisual, Vector3)`, not `Evaluate`, so Cheeto35's patch never runs there, and `EvaluateAndroid` takes a `Vector3` by value, so it cannot be patched either. A per-frame tick hides the hip bubble instead.

> **Dead end: Out parameters are pointers, so out-struct patches are safe**
>
> They are not. The trampoline [Il2CppInterop](https://github.com/BepInEx/Il2CppInterop) generates fails for the signature, whatever the C# says. The alternative is the injected `HipTick` component above, which the headset ran without trouble.

## How it was checked

Gates on every build (`build.ps1`): style (no comments, no long dashes), the art byte check, the twin, the Quest build, the member checker and the lint, all green. The toolkit versions of these checks are on the porting toolkit (see `porting/toolkit.md`).

Verified on a local test server, with Cheeto35's own DLL on the server:

- Cheeto35's own client and the server agree line for line on the network shape; hip, bubble, handle, an apple and a rejoin work.
- The 1.0.0 twin's fingerprint equals Cheeto35's client's, and the check says prefab and recipe same, in the normal scene and in the quest scene.
- On a server without Satchel the twin registers, the check passes, it plays and logs no errors.
- The 1.0.2 twin puts the left hip at `(0, 0.18, 0.1)` and `(0, 250, 0)` as on Cheeto35's client, slides the handle and hides the bubble, also after a rejoin.

A rejoin respawns hip items with new entity ids, so after a rejoin find items by name, never by id.

On a headset, against a server running Cheeto35's DLL: 1.0.0 closed the game at the first dock (the `GetPositioning` patch); 1.0.1 did not crash and both checks said same, but the bag sat high and sideways on the hip. 1.0.2 is verified live: both checks same, both hips log Cheeto35's pose, and the bag, its slots and crafting work, followed by 78 minutes on a 13-player server without Satchel with no exceptions. Not verified live on a headset: rejoining with the bag on the hip.

## What a reader can reuse

- **Fixed-hash content needs shape parity.** If the server spawns your prefab by a hash the client builds locally, print the shape on both sides, embed the server's lines, and refuse to register on a difference.
- **Keep the author's files byte-close.** One `Plat.cs` for every difference, `QuestNames.cs` for the namespaces, the original files in the original order.
- **Clone, never construct**, then set every field the constructor would.
- **Walk native fields** with the IL2CPP runtime API when the original reflects over private fields.
- **Struct-parameter patches are out, including out and ref.** An injected MonoBehaviour is a proven replacement.
- **Retry on a growing prefab map** and look up by hash.

## Licence and permission

Satchel is MIT, so the port could be made and shipped under the same licence with Cheeto35's licence file kept. A port in this shape is easy to hand back to the original author: his files, `Plat.cs`, the Quest and twin projects with settable reference paths, his licence, a README and the DLL, with projects that build byte-identical DLLs to the tested ones. See Publishing a port (see `porting/publishing-a-port.md`).

## Current status

SatchelQuest 1.0.2 is on the Download board as an optional mod (see the board and the catalog (see `quest/mods-board.md`)). It is verified live on a headset and verified on a local test server. The one step not checked on a headset is a rejoin with the bag on the hip. A server needs Cheeto35's `Satchel.dll` 1.0.0, and PC players use his DLL as before. There is no separate public repository for the port.


---

# Gourd Hoops

File: `porting/case-studies/gourdhoops.md`

A small dock rule change with a server half, two client builds, and testing a hand action without a headset.

[GourdHoops](https://github.com/Nyx12012/-Server-Mod-GourdHoops) is Shadow's small rule change for bags: the Gourd Canteen hangs on a bag's Potion Hoops, the way a glass potion bottle does. One DLL runs on the server and on every PC player. GourdHoops Quest is the same mod built for the headset, so a Quest player can hang a gourd on the hoops too. Quest players asked for it.

It is the smallest port in this set: two source files, 29 game and Unity calls, no Harmony, no assets. That makes it the clearest example of three things: what a "server half" means when the server and the client run the same DLL, how to replace one constructor that kills the headset, and how to test a hand action that a flatscreen client cannot perform. The general method is on A port, step by step (see `porting/step-by-step.md`).

## What the PC mod is

The mod has no Harmony patches. Every 2 seconds until it is done, it finds the `PickupDockSettings` named `Potion Hoops` and the Gourd Canteen item (item hash `31744`) through `Resources.FindObjectsOfTypeAll`, then:

1. adds the gourd to the dock rule's `IncludedItems`,
2. widens `minimumCraftingSize` and `maximumCraftingSize` only if they would block it (the gourd is size 4),
3. appends a `CustomDockPositioning` for that dock to the gourd's `customPositions`, so it sits right on the hoop.

Settings live in `UserData\GourdHoops.txt`:

```
items = 31744
docks = Potion Hoops
offset = 0 0 0
log = on
```

A changed file is reloaded: the mod undoes its changes, then applies the new ones.

On a live server the log showed the stock rule before the change: `Potion Hoops` takes only Potion Medium, no included tags, Small excluded, size -1..-1, hand docking allowed. After it, the line `now takes Gourd Canteen`. The first live run passed with the default offset of 0 0 0.

### Why both halves are needed

The rule has to change in two games, for different reasons. `PickupDocker.DockInto` returns early on a failed `CheckAllowed` only on the server; a player's game docks whatever the server tells it. So:

- **Server only:** nothing happens. A player's own `PickupDockingChecker.GetClosestDock` filters candidates with the stock rule, so the player's hand never offers the gourd to the hoop.
- **Player only:** the hand offers it, the server refuses it.
- **Both:** it hangs. Players without the mod still see a hung gourd and can take it off; they just cannot hang one.

`PickupDock.LoadDockPickup` logs a failed check but still docks (with quantity 0), so removing the mod from a server with hung gourds is safe. More on dock rules is on Containers, fixtures and teleporters (see `systems/containers-and-fixtures.md`), and on two-sided design on Designing a two-sided mod (see `server/two-sided-mods.md`).

> **Trap: Every item lookup fails for the rest of the session**
>
> **Cause.** `HashedGeneralValue<T>.Get(uint)` on a miss sets `isFail = items.Count == 0`. Called before items load, it marks the registry failed for good.
>
> **Rule.** Never call `Item.Get` from a mod's early code. Read loaded assets, as this mod does, or call `CheckItems()` and read `items`.
>
> **Check.** Log the item count the first time you look anything up.

## The plan

The server does not change: it keeps the released `GourdHoops.dll` 1.0.0, and so do PC players. The headset build does what the PC mod does in a player's game: add the gourd to the hoops rule (so the player's own hand lets it hang) and give it a spot on the hoop (so it sits right). Same settings file and defaults, in the headset's `UserData`.

That gives three builds. The released DLL is built from the public single-file `GourdHoops.cs`. The twin and the Quest build are built from one shared source:

| Build | Runs on | Defines |
|---|---|---|
| `GourdHoops.dll` | server and PC players (the release) | none |
| `GourdHoopsTwin.dll` | a PC client on a local test server | none, the shared source |
| `GourdHoopsQuest.dll` | Quest players | `QUEST` |

In the shared source, `src\GourdHoops.cs` is the mod. `src\Plat.cs` holds every line that differs, as two complete halves under `#if QUEST` and `#else`. The PC side is built with the .NET Framework `csc.exe` as C# 5 against the game's `Managed` folder and [MelonLoader](https://github.com/LavaGang/MelonLoader)'s `net35`; the Quest side is a net8 project (`quest\GourdHoopsQuest.csproj`) against [LemonLoader](https://github.com/LemonLoader/MelonLoader)'s `net8` folder and the generated wrappers. So the shared file has to compile as C# 5 and as modern C# at once. The attributes switch the same way:

```csharp
[assembly: MelonInfo(typeof(GourdHoops.Mod), "GourdHoops", GourdHoops.Mod.Version, "Shadow")]
#if QUEST
[assembly: MelonGame("Alta", "Att_Quest")]
#else
[assembly: MelonGame("Alta", "A Township Tale")]
#endif
```

## What changed for Quest

### The one constructor

The PC mod makes the hoop spot with `new Item.CustomDockPositioning(dock, offset, Vector3.zero)`. On Quest, constructing a game class from managed code ends in a native exit, and questlint refuses the build. The port reuses a spot the game already made:

- At the default offset, the gourd gets the Potion Medium item's (`37408`) own Potion Hoops spot, which is exactly 0 0 0 with rotation 0. No object is made at all.
- For a custom offset, it clones a game spot with `MemberwiseClone` (public on the wrapper) and sets the fields.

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

The PC half of the same method is still `return new Item.CustomDockPositioning(dock, offset, Vector3.zero);`. The shared code calls `SpotFor`, which first looks through every loaded item for a spot on that dock at that offset (within 0.0001 on each axis) and returns it as is, and only otherwise calls `MakeSpot` with the first spot it saw for that dock. So the twin reuses the bottle's spot too, and constructs only for a custom offset.

### Private fields

On PC, `Item.customPositions`, `PickupDockSettings.minimumCraftingSize` and `maximumCraftingSize` are private, read through `FieldInfo` found once in `Plat.Prepare()`. If one is missing, that part is skipped with a warning. On Quest the wrappers expose the same fields as properties, so `Plat.MinSize` is just `dock.minimumCraftingSize`, and `Prepare()` returns an empty list.

### The spot array

`customPositions` is a game array. The Quest half builds a new one with `Il2CppSystem.Array.CreateInstance(Il2CppType.Of<Item.CustomDockPositioning>(), n)`, wraps it as `new Il2CppReferenceArray<Item.CustomDockPositioning>(made.Pointer)`, fills it by index and assigns it. The PC half calls `list.ToArray()`.

### Identity, lists and paths

- `Plat.Same` compares native pointers on Quest and uses `ReferenceEquals` on PC.
- Game lists (`IncludedItems`, `IncludedTags`) are aliased as `GameList.List<T>`, which is `Il2CppSystem.Collections.Generic` on Quest and `System.Collections.Generic` on PC, and are walked by index in the shared code.
- `Plat.Loaded<T>` is `Resources.FindObjectsOfTypeAll(Il2CppType.Of<T>())` plus `TryCast` on Quest, the generic overload on PC.
- `Plat.UserData()` is `MelonEnvironment.UserDataDirectory` on Quest, and on PC the `UserData` folder next to the `Mods` folder of the running DLL.

## How it was checked

### Offline gates

`build.ps1` runs: a style check (no comments, no long dashes), the PC twin build, the Quest build, the Quest member checker (ALL GREEN, 29 game and Unity calls with code in the Quest build, no game type constructed), `port_check.py` on the Quest DLL ("Quest build already"), and questlint (0 errors). A Quest-only copy of the source builds the identical DLL. The kit versions of these tools are on the porting toolkit (see `porting/toolkit.md`).

### On a local test server

The twin ran against the released 1.0.0 server DLL on a fresh world, in the normal scene and in the quest scene. To put hoops on a bag in a test, go through the game's own path (`AttemptCraft` and `INailable.ReceiveHit`) on the server, so the hoop docks come up the way they do when a player nails them.

| Check | Normal scene | Quest scene |
|---|---|---|
| Twin and server both open the hoops to the gourd | pass | pass |
| Hoops nailed onto a bag on the server, 3 hoop docks active on both sides | pass | pass |
| The gourd's hoop spot is the bottle's own instance, nothing constructed | pass | pass |
| Real held gourd, real hand: the release rule says yes, the game's `DockInto` hangs it | pass | pass |
| Server agrees on the same hoop, the gourd sits at the spot to the millimetre, the hand let go | pass | pass |
| A glass bottle still hangs on the next hoop | pass | pass |
| Settings reload: spot swapped to 0 0.05 0, then back to the bottle's at 0 0 0, no errors | pass | pass |
| A stock client sees the hung gourd, and its rule refuses a second one | pass | not run |

The stock client also saw a hung gourd survive the server unloading and reloading its chunk.

### Testing a hand action a flatscreen hand cannot do

A flatscreen hand never docks on release, not even a stock bottle with the hand right on the snap point. So "let go over the hoop" cannot be tested directly with a flatscreen client. The test runs the same filter and dock path the release does instead, with the real held item and the real hand. Only the physics overlap that finds the dock under the hand is skipped. That overlap, and the Quest build running at all, are what a check on a headset is for.

> **Trap: A flatscreen test passes, nothing hangs in VR, or the reverse**
>
> **Cause.** A flatscreen hand never finds a dock under it on release, so a test that releases the hand proves nothing either way.
>
> **Rule.** Drive the release path yourself from the test mod, filter and hang, with the real held item and the real hand. Check the physics release on a headset.
>
> **Check.** The server's docks list shows the item on the same hoop the client chose.

Other game facts that cost time while testing: bag `35324` has two docks named `NNNN - Slot Bag Attach` (the name carries an id prefix, so match the end); hoops (`31418`) docks switch on only once nailed to a bag; `PickupDock.enabled` is false until something docks, and docking never reads it; a loose bag shifts when items spawn near it; after a client rejoin the server reloads the chunk and every item has a new entity id.

## What a reader can reuse

- **Reuse before you clone, clone before you construct.** Look for an instance the game already made with the values you want. If there is none, `MemberwiseClone` one and set its fields. That order also keeps the PC twin honest.
- **Two complete halves in `Plat.cs`.** For a small mod, write each helper twice, once per build, and keep the mod file free of `#if` apart from usings and attributes.
- **Probe the code path, not the gesture.** When a test client cannot perform an action, call the exact methods the action calls, with real objects, and skip only the physics.
- **A stock control.** Run a client without the mod in the same test; it proves the gap the mod fills and that removing it is safe.
- **Know where a rule is enforced.** A dock rule needs both halves because the server enforces it and the client's hand filters by it.

## Licence and permission

[GourdHoops](https://github.com/Nyx12012/-Server-Mod-GourdHoops) is our own mod under the MIT licence, so no permission was needed. The Quest build carries the same author line and licence.

## Current status

[GourdHoops](https://github.com/Nyx12012/-Server-Mod-GourdHoops) 1.0.0 for PC is publicly released. GourdHoops Quest 1.0.0 is verified on a local test server and listed on the in-game Download board, so Quest players can install it. It has not run on a headset, and the hand release is proven only on the PC twin through the dock path. A Quest player needs a server that runs [GourdHoops](https://github.com/Nyx12012/-Server-Mod-GourdHoops) and the quest scene (`/questScene`), because a Quest client only joins quest-scene servers. The shared source is not in the public repository, which holds the PC source as released. Getting mods onto headsets is covered on Delivering mods: the board and the catalog (see `quest/mods-board.md`).


---

# Hydrate or Dierate

File: `porting/case-studies/hydrateordierate.md`

Porting a survival mod with its own message type, and what its client half needs on Quest.

Hydrate or Dierate by TheRavenSeb adds thirst to the game: a thirst level the server keeps per player, drinking that refills it, damage when it runs out, and a thirst bar beside the hunger bar. Its Quest port, Hydrate or Diedrate Quest, is the author's own work, and it is on the in-game Download board (see `quest/mods-board.md`) with the author's agreement. This page covers how the mod is built, how to get source you can read when all you have is a DLL, how much of the mod a Quest port has to touch, and the general traps a mod of this shape runs into.

## What the mod does

One DLL serves both sides. `OnInitializeMelon` checks the command line for `/start_server` and installs either the server half or the client half.

**Server half.**

- A Harmony prefix on `PlayerDrinkingMouth.LiquidAmountChanged` counts the units a player drinks and adds thirst per unit. It must be a prefix: that event is subscribed on the server only and empties the whole mouth before effects apply, so a postfix finds `ContainedLiquid` already gone.
- A postfix on `PlayerDrinkingMouth.Initialize` hooks each new mouth.
- Thirst is not a game stat. It is the mod's own table, drained over time and saved to a file.
- At zero thirst the player loses health on a timer.
- Other mods set how much a liquid quenches through a small public API, `HydrateApi.RegisterLiquidThirst(uint liquidHash, float thirstPerUnit, string sourceModId = null, bool overwrite = true)`, with an overload that takes a `LiquidDefinition` (default 20 per unit) and matching `TryGetLiquidThirst` readers.
- The author also builds on [CookingLib](https://github.com/Nyx12012/CookingLib): a pull request of theirs, merged into [CookingLib](https://github.com/Nyx12012/CookingLib), added a `float? Thirst` property to its liquid spec so modded drinks can carry a thirst value.

**Client half.** These details come from a decompiled copy of one PC build; other builds may differ in small ways.

- A postfix on `ConnectToServerUtility.SetupConnectionToServer` registers a handler for message type 40 on the new connection.
- Once the connection is approved and the local player exists, the client sends a hello (kind 0), up to five times, three seconds apart.
- The server answers with state frames: an 8-bit kind and a 16-bit level, the thirst level times 1000.
- The bar is a clone of the hunger `StatBar`, found by reading its private `trackedStatDefinition` and matching the name `hunger`. The clone gets its own `Material` with a blue fill colour and sits just beside the hunger bar.

How drinking works underneath, and why a prefix is the only hook that sees the units, is on liquids, drinks and buff visuals (see `systems/liquids-and-effects.md`). Thirst as a survival feature is on fishing, food and survival (see `systems/fishing-food-survival.md`).

## Getting source you can read from a DLL

When a mod reaches you as a DLL only, turn it into source that builds back into the same mod before you review or port it.

1. **Pin the exact build.** Two downloads with almost the same file name can be different builds with different SHA-256 hashes. Hash every DLL you are handed and name the one you work from by its hash. Never trust the file name.
2. **Decompile with references.** Run [ILSpy](https://github.com/icsharpcode/ILSpy) with the game's `Managed` folder and [MelonLoader](https://github.com/LavaGang/MelonLoader)'s `net35` folder as references (`-r Managed -r MelonLoader\net35`). Without them [ILSpy](https://github.com/icsharpcode/ILSpy) cannot resolve the game's signatures and writes `ref` where the original had `out`, and the result does not compile the same way.
3. **Build the decompiled project.** `dotnet build -c Release` on the decompiled `.csproj` works once the `RefSafetyRules` line is removed.
4. **Keep a history.** Make the first commit the code as received, the second the change that makes it build, then one commit per fix, so every change can be read on its own.

The general method, and how to tell decompiler noise from real differences, is on reverse engineering the game (see `setup/reverse-engineering.md`).

## Lessons for a server half of this shape

These are general rules for any mod that adds a server-side need with a client-side display.

- **Opt in for players without the client.** A player who joined without the client mod has no bar to warn them. Thirst and damage for those players should stay off unless the server owner turns them on.
- **Check the transport before using it.** Message type 40 does not fit the stock 5-bit message type field. It travels only when [TavernLib](https://github.com/ModdingTavern/TavernLib)'s 8-bit message type patch is present on the server. A mod can check for it with `Harmony.GetPatchInfo`: there must be prefixes on `MessageProcessor.ProcessSingleMessageFromData` and `OutgoingPacketManager.StartSerialize`. If either is missing, log which one and send nothing, instead of sending frames that cannot arrive. Built, not run.
- **Save per-player state under `UserData`.** A file in the mod's own folder under `UserData` survives a server restart, next to every other mod's data.
- **Guard every hook.** A hook on the drink path with no try/catch breaks drinking for every player the first time it throws. Avoid reflection in code that runs per pour particle.
- **Forget the server on disconnect.** The client should drop the server, the level and any cached bar on `Disconnected`.

Two details for a console module on the server, both verified live:

- Registering the module late works: `MelonEvents.OnApplicationLateStart.Subscribe(...)`, then `CommandService.CommandCollection.Collect(assembly)`. Registering at `OnInitializeMelon` works too; late start is the conservative choice, not a requirement. The `OnApplicationLateStart` override is obsolete in the [MelonLoader](https://github.com/LavaGang/MelonLoader) version this game uses. See modules and console commands (see `server/modules-and-commands.md`).
- `Player` has no `.Name`. For display use `UserInfo.Username`, and never use it as an identity. See players and identity (see `server/players-and-identity.md`).

Damage at zero thirst should copy the game's own starvation, `HungerStat.ProcessStarveDamage`, and its thresholds should come from the live stat table (health 0 to 2, so a full player sits at 2). The table and the health floor trap are on fishing, food and survival (see `systems/fishing-food-survival.md`).

## Sizing the Quest port

`port_check.py` on a newer PC build reported 2 blockers, 12 rewrites and 1 risk. The tool and its finding groups are on the porting toolkit (see `porting/toolkit.md`).

Both blockers are console command attributes in server-only code. A Quest headset is never a server, so neither needs porting. The server keeps the PC DLL, and the Quest port is the client half only.

The rewrites are the usual client translations. This is what the client half needs, not a record of how the author's port is written:

| PC client line | Quest form |
|---|---|
| `connection.SetHandler((MessageType)40, OnState)` | convert `OnState` once into the game's delegate type and keep it in a static field |
| `connection.Disconnected += OnDisconnected` | `connection.add_Disconnected(...)` with a converted delegate |
| `c == server` | compare `Pointer` |
| `Traverse.Create(bar).Field("trackedStatDefinition")` | read the proxy's `trackedStatDefinition` property |
| `Object.FindObjectsOfType<StatBar>()`, `GetComponent<StatBar>()` | the `Il2CppType.Of<StatBar>()` forms and `TryCast` |
| [TavernLib](https://github.com/ModdingTavern/TavernLib) patch check through `Harmony.GetPatchInfo` | no [TavernLib](https://github.com/ModdingTavern/TavernLib) on a client: check the game's own message code instead |

`new Material(other)` is one of the few constructions that is safe on Quest. Every row is explained on the translation table (see `porting/translation-table.md`).

## The author's Quest port

The author's port, version 0.0.3, is a client-only [LemonLoader](https://github.com/LemonLoader/MelonLoader) `net8` build that declares the Quest game (`Att_Quest`). It sends the type 40 hello five times after the connection is approved, clones its thirst bar from the hunger bar, and speaks the same wire as the server half.

Choosing it on the Download board, downloading it and loading it are verified live on a headset. The thirst bar itself has not been confirmed on a headset.

## Traps a mod of this shape meets

### No bar on a server without the server half

On a server that does not run the server half, the game logs the unknown message type and ignores it, and the client waits for thirst state forever with no bar. Nothing breaks, but the player cannot tell why the bar is missing. A client that gives up after its hellos and logs one clear line saying the server does not run the mod makes that case obvious.

> **Trap: Hellos sent during the loading screen**
>
> **Cause.** The connection is approved long before the local player exists. A client that sends its hello on approval alone talks to the server while the join is still in progress.
>
> **Rule.** Wait for the local player as well as approval: `server.IsApproved && Player.Current != null`. A stricter form remembers the player controller that was current at connect and waits for a new one, or 45 seconds.
>
> **Check.** Log the time of each hello next to the time the loading screen goes away.

### One message number, more than one mod

Type 40 is claimed by more than one mod. `Connection.SetHandler` keeps one handler per message type per connection, and the last call wins without a warning. Never install two mods that claim the same number together. The message number registry (see `reference/message-numbers.md`) lists every claim.

### Several drinks under one liquid hash

Add-on drinks that register their thirst values under the same liquid hash, such as 44872 (plain Water), overwrite each other, and Water itself ends with the last value. When an API keys by liquid hash, log the key you register under and make sure each liquid has its own. Modded liquids are often made from a copy of Water, so check that a copy reports its own hash before you key anything by it. See the cooking library (see `systems/cooking-library.md`).

## What you can reuse

- **Hash, decompile with references, commit as received.** That order gives you source you can trust, and a set of changes anyone can read fix by fix.
- **Defaults that only affect players who chose the mod.** Thirst and damage for players without the client stay off unless the server owner opts in.
- **Check the transport before using it.** A mod on a custom message type should prove the type can travel and say so in the log, on PC by asking Harmony, on Quest by checking the game.
- **Size before you port.** `port_check.py` separates the blockers a port can ignore (server code) from the work it cannot.
- **Gate client traffic on the local player, not on approval.**

## Licence and permission

The mod and its Quest port are the author's. The Quest DLL on the Download board is the author's own build, listed with the author's agreement and credited to them. The rules for anything built on another author's work are on publishing a port (see `porting/publishing-a-port.md`).

## Status

- PC mod: the author's public release.
- Quest port: the author's 0.0.3, an optional package on the Download board. Download and load are verified live on a headset. The thirst bar is not confirmed on a headset.


---

# Armor on Quest

File: `porting/case-studies/armor.md`

How wearable armour reached Quest players, and the porting techniques a worn-item mod needs.

[ArmorRestored](https://github.com/Nyx12012/ArmorRestored) brings back the wearable armor the game once had: pieces you put on by hand that cut the damage you take, armor stands, recipes and loot. This page covers what the headset half of such a mod has to do, the techniques that make worn pieces register, draw and grab correctly on a headset, how the 0.5.x line was checked, and how the Download board handles a mod whose build is replaced. Most of what it teaches is not about armor: how to make a headset build match the server's items, how to gate a two-sided mod at the join, and how to test a mod that several players wear at once.

## The mod and its two lines

- **0.2.x, by Shadow.** Restores the leather, metal and Wyrm armor of an old game version: 24 items with hashes 52830 to 52853 (see the hash registry (see `reference/hash-ranges.md`)), custom message 137, one PC DLL for server and client. Protection is computed on the server, so it already works for any player who wears a piece. 0.2.0 and 0.2.1 were released publicly.
- **0.5.x.** VMan's armor mod, with its Quest port by Fizzjay. A larger line with six sets (leather, metal, Wyrm, Hebios, wood and mushroom, 48 pieces), a PC DLL for servers and PC players and a separate Quest DLL. Its wire is not compatible with 0.2.x.

Quest players get the Quest DLL of the 0.5.x line from the Download board. The build listed there is 0.5.1.

## What the headset half of a worn-item mod has to do

### What a Quest client needs

Protection is server-side, so the headset only has to do the client's work:

- register the items exactly as the server does;
- draw pickups on the ground and armor on every player's body;
- support the put-on and take-off gestures.

Each of those meets an IL2CPP rule. Registering items means reaching the prefab map through a proxy, where `new NetworkPrefab[]` is a native exit. Drawing means creating `Mesh` and `Texture2D` at run time. `SkinnedMeshRenderer.bones` needs an `Il2CppReferenceArray`. The built-in Standard shader draws black. Message 137 must survive the Quest client's message type width. With that many unknowns in one port, spike first: a minimal build, one headset run, then the real build.

### The server speaks first

A client half should stay idle unless the server announces the mod. The PC client in 0.2.0 had no such gate: it registered its items and sent a hello on every server. 0.2.1 added a join step on both sides:

1. The server sends `Here` (kind 20) first.
2. The client acks (kind 4), registers its items at least two frames and 0.2 seconds later, then sends its hello.
3. The server waits 5 seconds for an ack or hello, and 60 seconds once it has an ack.

> **Dead end: A flat 5 second hello wait**
>
> A gate that waits 5 seconds for the hello refuses every modded PC client: a PC client's registration takes about 5.2 seconds, because it waits on the game's prefab load. The ack exists so the server knows a modded client is there and can wait longer for it.

0.2.1 also put a wire number in `Here` and in a new hello kind 5 (wire 1). An old 0.2.0 hello (kind 1) counts as wire 1, so players still on 0.2.0 could join a 0.2.1 server. This was verified on a local test server. The general pattern is on designing a two-sided mod (see `server/two-sided-mods.md`).

### Headset differences

- `Stream.SerializeByte` has no code in the Quest build. `SerializeBits(ref v, 8)` writes the same bits.
- The community Quest build uses [TavernLib](https://github.com/ModdingTavern/TavernLib)'s message format, so 137 travels unchanged.
- A PC armor pack's textures are DXT compressed. Decode them at build time and ship raw pixels the headset can upload as they are. Each pack part has one material.
- Materials use `Township Tale/Cheap/SimpleStandard`, with its metallic and normal map options. Read from its shader source: with `_UseMetallicMap` on, smoothness is `_Glossiness` times the map's alpha, and the normal map is read as RGB, so DXT5nm normal maps (data in A and G) must be rebuilt before upload.
- Bones are set with an `Il2CppReferenceArray<Transform>` built from `Il2CppSystem.Array.CreateInstance`.
- `CosmeticPacker.Input.Arguments` and `.PartId` have no compiled getter in the Quest build. Code that needs them reads their backing fields.

The general rules are on assets on Quest (see `quest/assets-on-quest.md`).

### Matching the server's grab mode

A headset that builds its own copy of an item has to build the item the server has. The trap below is verified live on a headset.

> **Trap: The server refuses every grab of a client-built item**
>
> **Cause.** The server throws `IndexOutOfRange` in `GrabPointArguments.ApplyTo` on every grab. The headset's item was a clone of a donor (a spoon) and kept the spoon's tight grip; the server's clone was a free grab item. A grab carries grip data, and the server read it against its own shape.
>
> **Rule.** A client-built item must match the server's down to the grab mode. For a free grab item, give the clone an empty `grabPoints` array borrowed from a loaded pickup. Nothing on the PC side has to change.
>
> **Check.** Grab every new item once on a real server and look for `GrabPointArguments` errors in the server log.

### Two skeletons

A player carries two skeletons with the same bone names. A lookup by name finds the ghost hands first, and gauntlets wired to those let the real hands clip through them. Wire worn pieces from `PlayerCharacter.CustomizationHandler.RootBone`. The clipping is verified live on a headset; the fix through `RootBone` is built, not run on a headset.

### When the game dies with no log

On Quest a bad interop call can end the process before [LemonLoader](https://github.com/LemonLoader/MelonLoader) writes anything. Write breadcrumbs to the Android log instead. A `[DllImport("liblog.so")] __android_log_write` call records a `first <call>` line before each risky first call. A callback registered with libc's `__cxa_atexit` (an `[UnmanagedCallersOnly]` method) logs that the last crumb above it is the call that ended the game. Logcat rolls over in minutes, so the crumbs must be captured during the run. See headset operations (see `quest/headset-operations.md`).

### Settings a Quest player can reach

The PC mod keeps its settings in a `settings.txt` in its own folder. A Quest player cannot reach a file like that. Client settings on Quest belong in MelonPreferences.

## Putting the 0.5.x line on headsets

### Testing a replacement mod

Test a replacement on the stack public servers run. For the 0.5.0 line that was a fresh Quest-map world with launcher 1.8.5 and [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.3, the server open and listed (a Quest client refuses password-protected rows). The join gate worked: clients without the mod, and clients on 0.2.1, were refused with a message. The headset half of such a test counts only if the headset holds one copy of the mod.

> **Trap: Two copies of a mod load at once**
>
> **Cause.** The headset had loaded an older build of the mod beside the new one. The older build had been unticked on the Download board, but the board removes a file only at the next game start, and the game had not been restarted. Two copies drew at once, the headset stuttered badly and timed out.
>
> **Rule.** One file per mod. Relaunch after every mod change. Never hand-push a DLL beside the board's copy, and never hand-replace a board-managed file: the board records the player's choice at once, and at the next start it deletes the file only if the file still matches what it installed. A file it does not recognise, it keeps as the player's own and stops updating.
>
> **Check.** Before a test, list the headset's `Mods` folder and the mods ticked on the board.

Two more lessons for a test like this:

- **Pull `Latest.log` before relaunching.** [LemonLoader](https://github.com/LemonLoader/MelonLoader) deletes the day's logs at relaunch, because its date sort puts `26-11-11` before `26-11-5`.
- **One wearer is not a test.** With only one player wearing anything, the table that describes two wearers is never sent, so a "Message too large" error cannot show up. Test with two wearers.

### Fitting a table message under the size limit

The 0.5.x line is on wire 6. Its table message is a numbered snapshot split into two parts per row (four slots each, the palette sent as a 32-bit mask plus only the entries that differ). The worst part is about 570 bytes, under the 1100 limit. The server keeps state per recipient and sends a full copy to newcomers. The Quest build checks coverage every 0.5 seconds, culls by distance, merges rigid pieces per parent and material into one mesh, spreads pickup refreshes (8 items or 1 ms a frame, every 2 seconds) and skips table rebuilds when nothing changed.

> **Rule: Read a DLL before you distribute it**
>
> Before a new build of someone else's mod goes on the board, diff its decompile against the previous build and scan it for new network, file, process or assembly-load calls.

### Replacing a board entry in place

A new build that keeps the board id and the file name of the entry it replaces (here `Mods/ArmorRestored.dll`) reaches every headset that had ticked that entry, with nothing for the player to do. Two board rules decide the rest:

- The board stages a download during a session and applies it at the next start, so a swap takes two launches.
- The board compares `version` by semver. A new DLL under the same version never reaches a headset, so every new DLL needs a higher version: the build after 0.5.0 is 0.5.1.

More on delivering mods (see `quest/mods-board.md`).

## The 0.5.1 builds

### How they find their objects

0.5.1 keeps a table of its own pickups, filled from a postfix on `SpawnManager.SpawnLocal` after one seed scan when the join gate opens. Every entity that appears passes through that method: `ServerSpawnManager.SpawnInternal` calls it on the server, including saved chunk objects (`SavedDynamicObject.Spawn`, `DynamicChunkContentManager`), and `ClientSpawnManager.SpawnAsClient` on a client. The Quest build learns of wheel controllers from a postfix on `QuickAccessMenuController.InitializeControllerExtension`, where the game makes them once per spawn, and reads players from `Player.AllPlayers`, whose `HashSet<IPlayer>` enumerator has code in the Quest build. Its textures are baked at build time and uploaded from pinned memory. The Harmony forms of both postfixes are on Harmony on Quest (see `quest/harmony-on-quest.md`), and the texture upload is on assets on Quest (see `quest/assets-on-quest.md`).

If the `SpawnLocal` method is missing, the PC build logs a warning and scans the scene instead. The Quest build checks itself the same way: if the spawn hook has delivered nothing by the end of the join scan, or no wheel controller is known, it scans. Those self-checks are Quest only and cannot be tested on a local test server.

### Checks on a local test server

With server and client on 0.5.1, verified on a local test server:

- the join check passed for a 0.5.1 client;
- the gate refused a client without the mod and a 0.2.1 client, each with its message;
- all 48 items registered, with 24 native recipes;
- a protection hit per set: bare 0.40 against leather 0.28, metal 0.16, Wyrm 0.32, Hebios 0.16, wood 0.28, mushroom 0.30;
- all 8 slots on, then off;
- the client drew worn armor;
- weight matched (a metal chest: mass 3.818, `PhysicalWeight` 3.818);
- loot refill and the 24 recipe pages worked;
- the pickup table held 57 pieces before a server restart and 57 after, with no new spawns, so saved armor reaches it too.

> **Note: Protection tests and spawn protection**
>
> `PlayerHealth.ReceiveDamage` drops all damage while the player is downed, locked or invincible, and every join and respawn starts with spawn protection. A protection test that hits a player straight after a join measures nothing; wait out the protection first.

The two 0.5 builds mix in both directions: a 0.5.1 server with a 0.5.0 client, and a 0.5.0 server with a 0.5.1 client, both on wire 6.

Putting armor on by gesture cannot be judged with a flatscreen client: a flatscreen hand never counts as holding in the 0.5.x hand logic. Check gestures on a headset.

### Checks on a headset

The headset player wore 8 metal pieces, and a second player on the same server wore the same set, so the table for two wearers was really sent. Verified live on a headset: no armor errors, all 48 worn poses loaded, and pieces came off and went back on by hand.

### How pieces sit on a stand

A stand's dock holds a pickup in its pickup pose, and a worn piece is modelled on a body, so each piece needs a position of its own per stand slot. The stand model faces +z and a pickup pose faces -z, and the arm pieces are modelled on an arm held straight out.

0.5.1 fits those positions from the pack itself. Every piece's pickup part 0 is a rigid copy of its worn part 0, the same vertices in the same order, so the pickup to body transform can be fitted from three vertices. Body joints come from the bind matrices. The body's joints are then mapped onto the stand's (turned 180 degrees, head on the head, shoulder line on the shoulder line, upper arm and forearm swung about the stand's shoulder and elbow), and the result is delivered as an `Item.CustomDockPositioning` per item through the stand slot's custom positions. The docks sit on the stand's parts, each with a pickup range of the part's box plus 0.16 m. The fit runs at the end of the pack load, while the vertices are still loaded.

A body's head is 0.308 m above its shoulder line and the stand's only 0.193 m, so the chest and tassets drop by half that difference, 0.057 m, computed from the joints at load.

Verified on a local test server: all 48 poses, every stand docked, and the stands looked the same after a server restart. The chest drop was checked in offline renders only, not in game. Docks and custom positions are covered on containers, fixtures and teleporters (see `systems/containers-and-fixtures.md`).

## What you can reuse

- **Make the client's items identical to the server's**, down to grab mode, and test a grab on a real server early.
- **Let the server speak first**, and give a modded client an ack so the server can wait as long as registration really takes.
- **Test with two wearers.** A table that describes several players is only sent, and only measured against the size limit, when several players wear something.
- **Wait out spawn protection** before a damage test, or the hit measures nothing.
- **Crumbs and an exit callback** for crashes that leave no log.
- **Board hygiene**: one file per mod, relaunch after changes, pull logs before relaunching, bump the version for every new DLL.

## Licence and credit

The 0.2.x line is Shadow's and public. The 0.5.x line is VMan's armor mod, and its Quest port is Fizzjay's. VMan allows anyone to port his mods. The rules for publishing work on someone else's mod are on publishing a port (see `porting/publishing-a-port.md`).

## Status

- **0.2.x:** 0.2.0 and 0.2.1 are released for PC with public source. The join gate and the mix of 0.2.0 clients on a 0.2.1 server are verified on a local test server.
- **0.5.1:** the Quest build is on the Download board. Verified on a local test server and verified live on a headset with two wearers. The stand chest drop was checked in renders only.

