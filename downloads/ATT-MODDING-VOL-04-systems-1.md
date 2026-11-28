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

This file is volume 4 of 13: Game systems and content, part 1 of 2. Links written as (see `path`) name a handbook page. A page that is not in this file is in one of the other volumes:

- `ATT-MODDING-VOL-01-start-setup.md`: Getting started and setting up
- `ATT-MODDING-VOL-02-server.md`: Server mods
- `ATT-MODDING-VOL-03-client.md`: PC client mods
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

# Game systems

File: `systems/index.md`

How the game's own systems work and how to extend each of them.

One page per game system: how it works underneath, the types that drive it, and how to extend it. Where a public mod did the work, the page names it, so there is source to read next to the explanation.

Read What a server can and cannot add (see `systems/custom-content-limits.md`) first. It is the wall most content ideas hit: a server cannot give an unmodded client new models or textures, and the page lists the exceptions and what needs a client mod. Registry injection (see `systems/registry-injection.md`) and Save strings (see `systems/save-strings.md`) are the two techniques almost every content mod uses.

After that the pages stand alone: packs and models, cosmetics, cooking and liquids, crafting, smelting, repair, containers, books, skills, worlds and scenes, generated spaces, creatures, weapons, vehicles, wave modes, survival loops and voice. The pages on magic and large systems (see `systems/magic/index.md`) show how a whole custom system is built on top of these, end to end.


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

# Registry injection

File: `systems/registry-injection.md`

Adding entries to the game's own registries, and why that alone is not enough.

Most of the game's data (items, recipes, skills, materials, loot sets, creature populations) lives in typed registries that a mod can add entries to at runtime. This is the main server-side seam for new content, and it is also where effort is most easily wasted: about 50 registries look injectable, and for loot, creature spawns and crops an injected entry does nothing. This page is the theory: how the registries are built, the two tests an injected entry must pass, when to inject, and what else has to exist for an entry to matter.

Read what a server can and cannot add (see `systems/custom-content-limits.md`) first if you have not: it explains why anything that reaches a client must already exist there.

## The seam

Roughly 50 registries derive from `HashedGeneralValue<T>` (in `Alta.Values.dll`), and every one of them works the same way:

- a `private static Dictionary<uint, T> items`, keyed by the entry's hash;
- filled lazily, once, by `HashedGeneralValue<T>.CheckItems()`, which calls `Resources.LoadAll<T>(...)` (for items, from `Items/Items/`);
- a second lazy cache `itemsByName`, built once with keys `name.Replace(" ", "").ToLowerInvariant()`;
- a public `HashedGeneralValue<T>.All` and by-hash and by-name getters on top.

Registries on this pattern include `StewRecipe`, `PresetLootSet`, `PopulationDefinition`, `GlobalPopulationDefinition`, `GrowthDefinition`, `SmeltingRecipe`, `GenericCraftingRecipe`, `MouldDefinition`, `ChiselDefinition`, `ProfessionSkill`, `PlayerUnlock`, `StatDefinition`, `Enchantment`, `PhysicalMaterial`, `LiquidDefinition`, `PageCollection` and `Item`. Because the shape is identical, the injection code is identical too: build a `T` at runtime (usually a copy of a shipped entry), set its hash, and add it to `items`.

That fact is true, and it is exactly what misleads people. The seam is **necessary but not sufficient**.

Reading community mods and the decompile adds `GameAchievement` (a skill points at one through its `targetAchievement` field), `Page`, `Glyph` and `Distribution` to the family. `Distribution`'s generic signature names `FestivityGroup`, so festival-conditional drops exist in the game. Editing a `Distribution` in place is covered under when injection is the wrong tool (see `systems/registry-injection.md`); injecting a whole new table is not proven.

## Test one: does gameplay enumerate the registry?

An injected entry only reaches players if some **gameplay consumer enumerates the registry** at match, spawn or tick time, through `HashedGeneralValue<T>.All` or the private `items` dictionary. If nothing walks the registry, nothing ever looks your entry up: it is an orphan, never rolled, spawned or ticked.

How to check, before writing any code:

1. Search the full decompile for `HashedGeneralValue<T>.All` and for reads of `items` on that `T` (see reverse engineering (see `setup/reverse-engineering.md`); a declaration scan proves nothing, you need the call sites).
2. Exclude console listers: methods marked `[Command("list")]` enumerate the registry too, but drive nothing.
3. Look at how the remaining consumers reach the data. If they read an authored `[SerializeField]` array or resolve one hash from save data, injection cannot reach them.

The verdicts from a careful read of the call sites, confirmed by a direct grep:

| Registry | Verdict | Why |
|---|---|---|
| `StewRecipe` | Works | The pot matcher runs `foreach (StewRecipe item in HashedGeneralValue<StewRecipe>.All)` on every check |
| `PresetLootSet` (loot tables) | Orphan | Three references in the whole assembly, no `.All`. Loot entities reach their set through `PresetLootModuleSaveData.set`, one authored set per entity resolved by hash at chunk load, and `PresetLootSet.Spawn` iterates its own `entries[]` |
| `PopulationDefinition`, `GlobalPopulationDefinition` (creature spawns) | Orphan | 42 references; both `.All` uses are the `ListPopulations` console lister. Spawn drivers read `Ecosystem.definitions[]`, `GlobalPopulationsManager.populations[]` and `PopulationSpawnArea.populationDefinition` |
| `GrowthDefinition` (crops) | Orphan | 18 references, no `.All`. Consumed through prefab-baked `Grower` and `GrowerGroup` fields; a new crop would also need a new plantable prefab, which is the art wall |

Do not retry injection on `PresetLootSet`, `PopulationDefinition`, `GlobalPopulationDefinition`, `PopulationSetup`, `GrowthDefinition`, `PrefabStageDefinition` or `TimedPrefabStageDefinition`.

The registries that *are* enumerated somewhere, and so could consult an injected entry, are `StewRecipe` (proven and shipped), `GenericCraftingRecipe` (the crafting deck), `MouldDefinition` (smelting moulds), `ChiselDefinition` (carving), `PresetTree` (`SpawnRandom()` walks every `PresetTree` filtered by size and species) and the progression family `GameAction`, `StatDefinition`, `PlayerUnlock` and `LeaderboardDefinition`. Each still owes its own check of the server consumer and of client agreement below. `SmeltingRecipe`, `SmelterUpgrades` and `PhysicalMaterial` have no gameplay enumerator: they work only when you also wire the new entry into something that is read (see smelting and metals (see `systems/smelting-and-metals.md`)).

> **Trap: An injected entry loads, logs success and does nothing**
>
> **Cause.** No gameplay code enumerates that registry; the entry is never consulted.
>
> **Rule.** Grep `HashedGeneralValue<T>.All` consumers, excluding `[Command("list")]` listers, before injecting. No gameplay enumeration means no player effect.
>
> **Check.** Spawn or trigger the consumer and see the entry take effect. For stews: cook the exact combination.

### When injection is the wrong tool

Two routes work where injection does not.

**Mutate an entry the game already references.** Append `Entry` objects to an existing `PresetLootSet.entries[]`, retime an existing `GrowthStage.duration` or repoint a stage's prefab, change an existing `PopulationDefinition`'s prefab hashes and rates. All are server-side and safe for stock clients. The cost is blast radius: the change hits every world object that shares that authored asset, with no per-location targeting, and re-applies on respawn. Ship it announce-only first.

**Edit values inside entries.** Loot chance is one float: find the `Distribution` by hash in `HashedGeneralValue<Distribution>.All` and change its private `nullChance`. `Distribution.GetRandomIndex` rolls `1 - nullChance`, times any global multipliers, before the weights. That mechanism is read from the decompile (research only). If you gate such an edit on the server, do not check `IsServer` at Melon init: it does not read true there on a dedicated server, so the edit never runs.

## Test two: client agreement

Even an enumerated registry can break stock clients. The second half of the rule: **every hash your entry sends to a client must already exist on that client.** Clients resolve hashes against their own registries; an unknown one gives a null, a log line or a thrown exception on the client.

Cases that are known:

- **Enchantments.** Creating an `Enchantment` entry is fine, but `Enchantable.SyncEffect` calls `SerializeHashed` on the enchantment and sends it to clients on every trigger, so a server-only entry is an unknown hash on every stock client. Grant native enchantments with the public `Enchantable.Add()` and put custom behaviour in your own hit hook. In practice there is only one enchantment in the game (Hebios Quick Draw, 52326, on Hebios weapons) and it does not persist across save and load, so it is a weak base.
- **Deck recipes.** `GenericCraftingRecipe` is enumerated, but the deck's project stream reads its piece array by a 16-bit recipe hash with no count prefix. A stock client near a deck running a new recipe throws. New deck recipes need the mod on every client.
- **Skills and slots.** The skill message carries the skill as `SerializeBits(hash, 16)`; a client without the skill gets `Get(hash)` null. A custom tree slot a client cannot resolve shows a blank orb or throws. See skills and progression (see `systems/skills-and-progression.md`).
- **Liquids.** Registering new `LiquidDefinition` entries works when every client has them; stock clients show a blank pot or bottle and log errors. By-value custom liquids avoid the problem entirely. A server-only page collection hash gives "Missing hash ... for type PageCollection" on the client and a null reference when the book is opened.
- **Stew recipes** are the case that works: the recipe hash never leaves the server, and the cooked result goes to clients as a by-value liquid.

Hash widths decide what you may pick:

- Prefab, `Item` and `PhysicalMaterial` hashes travel in 16-bit fields (`SerializeHashed` is `SerializeBits(.., 16)`; crafting pieces, spawns and timber all use it). Use 1..65535, unique in the low 16 bits, identical on every client. `HashHelper.HashBits = 16`, `MaxHash = 65535`, and `ValidateHashes` has no runtime caller, so nothing warns you.
- `SmeltingRecipe` hashes must stay below 2^31: they are compared signed against unsigned on load, and a larger one loses a save taken mid-smelt.
- Only for a registry whose hashes provably never reach a client (stew recipes), pick hashes above 65535, so they cannot collide with anything on the wire.

Claimed numbers are listed on hash ranges (see `reference/hash-ranges.md`). A save references entries by hash, so a number you have shipped is yours forever.

> **Trap: Works for the author, blank orb or null reference for stock players**
>
> **Cause.** The client resolves a 16-bit hash (skill message, tree slot, prefab, liquid, recipe, cosmetic) against its own registry and does not have yours.
>
> **Rule.** Custom hashes only where every client runs the mod. Server-only features go through vanilla hashes and by-value data.
>
> **Check.** Join with a stock PC client (and a stock Quest if Quest players matter) and read the client log for "Missing hash", "Orb received unknow slot" or "Unhandled prefab hash".

## When to inject

Lazy loading makes timing part of correctness.

**Touch the registry first.** If you add to `items` before the game's own `CheckItems()` has run, the dictionary looks filled, the vanilla `Resources.LoadAll` never runs, and every shipped entry of that registry is missing. Call `CheckItems()` (or read `.All`), then inject, then assert the vanilla count is unchanged.

**Beat the lazy caches built on top.** Some consumers build their own cache once and never look again:

- `MouldDefinition.CheckInitialize` fills static `definitions` and `findable` on the first `GetDefinition(Item)` or `GetRandom()`;
- `GenericCraftingRecipe.MapResults` fills `mappedResult` on the first `GetRecipe(NetworkPrefab)`, and it uses `Dictionary.Add`, so a second recipe for the same result throws and breaks decraft for every recipe after it (one recipe per result);
- `SmelterUnlockManager.Awake` freezes each smelter's tier arrays from `SmelterUpgrades`, so a new material or recipe must be appended to an existing upgrade entry before smelters wake. A normal server uses `defaultUpgrades` 35404, not the simple-server set 5674.

Register before the first consumer, or null the cache so it rebuilds. Injected entries live in memory only: re-add them on every boot.

**Use the seams the item loaders use.** Prefab and item registration happens in a Harmony postfix on `PrefabManager.PrepareSpawnSetups` and on `NetworkScene.FirstInitialize(bool)`, one idempotent call that retries on the next lookup if the item registry is still empty. Patches that reach Unity types go in `OnLateInitializeMelon`, not `OnInitializeMelon`. See anatomy of a server mod (see `server/server-mod-anatomy.md`).

## How to inject

The pattern below is the one [CookingLib](https://github.com/Nyx12012/CookingLib) ships, reduced to the essentials. The statics live on the **closed** generic type, so reflect on `typeof(HashedGeneralValue<T>)`, not the open one. The entry's own `hash` field lives on the non-generic base `HashedGeneralValue`.

```csharp
static bool Add<T>(T value, uint hash) where T : HashedGeneralValue<T>
{
    HashedGeneralValue<T>.CheckItems();
    BindingFlags st = BindingFlags.NonPublic | BindingFlags.Static;
    Dictionary<uint, T> items = (Dictionary<uint, T>)typeof(HashedGeneralValue<T>)
        .GetField("items", st).GetValue(null);
    if (items == null || items.Count == 0)
        throw new ArgumentException(typeof(T).Name + " list failed to load");

    typeof(HashedGeneralValue)
        .GetField("hash", BindingFlags.NonPublic | BindingFlags.Instance)
        .SetValue(value, (int)hash);
    if (items.ContainsKey(hash))
        return false;
    items.Add(hash, value);
    typeof(HashedGeneralValue<T>).GetField("itemsByName", st).SetValue(null, null);
    return true;
}
```

Build `value` as `Object.Instantiate(shippedEntry)` when a shipped entry is close to what you want, or `ScriptableObject.CreateInstance<T>()` and fill the fields by reflection.

The details that break an injection when missed:

- **Set the entry's own hash.** `CreateInstance` leaves the `hash` field at 0 even when you add the object under a real key. Saves write the field, not the key, so 0 reads back as null; for items in a dock this shuffles or deletes every item after it on rejoin ("Empty child on dock ..."). Never fix it with `OnValidate` on a clone: `HashHelper` re-hashes an out-of-range value to `GetInstanceID() & 0xFFFF`, which differs per process.
- **Guard the add.** Never call `Dictionary.Add` blindly; skip shipped hashes in any allocator.
- **Null `itemsByName`** after adding, so name lookups rebuild with your entry.
- **Set `hideFlags = HideFlags.HideAndDontSave`** on anything you `CreateInstance`, or `Resources.UnloadUnusedAssets` can collect it mid-session.
- **Clone shared components before editing.** A copied `Item` shares its `ItemComponent` ScriptableObjects with the original. Editing the copy's `Ingot` edits Iron's too, and every Iron ingot then casts as your metal. Instantiate the component and swap it into the copy's `components` first.
- **Do not Harmony-patch methods declared on the generic class.** Call `HashedGeneralValue<T>` methods by reflection, or patch a non-generic subclass's own override.
- **Do not use the game's name lookups for authoring.** `HashedGeneralValue<T>.Get(string)` strips spaces from your input but never lowercases it, while its dictionary is lowercase. Build your own normalised dictionary from `.All`.
- **Only a live dump is authoritative for asset names.** The luminosity effect is spelled `Luminosiy indirect effect` in the game's own data. Ship a `dump` verb for whatever registry you author against.

## What else must exist

An entry is data. Whether it does anything depends on objects and code outside the registry.

- **Items need prefabs.** An `Item` is one half; the other is a network prefab in `PrefabManager.prefabMap`, linked by `Item.prefabHash` and the root `Pickup.item`. `prefabMap` is not a `HashedGeneralValue`; it has its own private static dictionary and private `AddToPrefabMap`. The full clone recipe is on custom items from templates (see `systems/object-packs.md`).
- **Stew ingredients need a cookable prefab.** Adding a `CookableItem` component to an arbitrary `Item` makes the data half valid, but the prefab has no networked `Cookable` behaviour, and the pot's own trigger handler throws server-side. A pot-side patch that hands configured items to the stew manager is the likely route (research only).
- **Crops need a plantable prefab** carrying a `Grower`, which brings back the art wall.
- **Custom skills need a slot, a tree and a client.** The public precedent is [CustomSkillsAPI](https://github.com/CG-Nik/CustomSkillsAPI): register a `ProfessionSkill`, build a `ProgressionSlot` around it (reflection-set `name`, `cost`, `dependencies` as a `List<uint>` of parent slot hashes, `hash`, `position`, `slotIcon`), then `.Validate(tree)` and `.AddInherit(tree)` into `ProfessionSkillTree.GetProfessionTree(ProgressionPath)`. Skill hashes 1..65535 and unique. `GainExperience` refuses unless `NetworkSceneManager.IsServer && tree.IsEnabled`. Per-player `unlockedSlots` is a `HashSet<uint>` saved by slot hash, so slot hashes are forever. It must run on both sides: the server to grant and persist, the client to show the tree.
- **Assets loaded from a bundle need the live instances.** Importing a bundle creates new instances of everything it references. Shared objects the game compares by reference (`PickupTag`, `Category`, `ImpactorValues`, `ImpactorSettings`, impact channels, input structures, effect prefabs, achievements) must be re-pointed at the live ones by reflection, or comparisons fail silently.
- **Smelter content needs wiring.** A new metal needs its `PhysicalMaterial`, a cloned ingot Item and prefab, a `SmeltingRecipe` and an entry in the smelter tier arrays. Because the material hashes are new, the mod must run on the server and every client. [CustomRecipesAPI](https://github.com/CG-Nik/CustomRecipesAPI) wraps moulds and smelting recipes for other mods.

## Examples

- [CookingLib](https://github.com/Nyx12012/CookingLib): stew recipes as an API. Server only; a custom stew cooked in a stock cauldron rendered on a stock client on a local test server (verified), and the library restores a pot's recipe after a restart. See the cooking library (see `systems/cooking-library.md`).
- [CustomSkillsAPI](https://github.com/CG-Nik/CustomSkillsAPI): real `ProfessionSkill` injection on this build, both sides.
- [CustomRecipesAPI](https://github.com/CG-Nik/CustomRecipesAPI): mould and smelting recipe registration for other mods; see crafting and recipes (see `systems/crafting-and-recipes.md`).
- [DyeingAPI](https://github.com/CG-Nik/DyeingAPI): keeps its own server-only registry (`HashedGeneralValue<DyeRecipe>`), which is safe because nothing about a dye recipe goes to clients.

## Proving it worked

1. Log the registry count before and after injection; the vanilla count must not change.
2. Trigger the consumer (cook, smelt, open the tree) and see the entry used.
3. Restart the server and repeat: injection is per boot, and saved references must still resolve.
4. Join with a client that lacks the mod and read its log for unknown-hash errors.
5. For a server-only feature, remove the mod, restart, and check that the server boots, a stock client joins and nothing logs an error (an injected recipe that a page provider rolled into a page, for example, throws after removal unless guarded with `GlobalPagesManager.Instance.AddPage(3, hash)` at world ready).

> **Quest: Registries on Quest**
>
> The same registries exist in the IL2CPP build, and the interop assemblies expose the private members directly: `HashedGeneralValue<T>.items` is an `Il2CppSystem.Collections.Generic.Dictionary<uint, T>`, and `hash` and `itemsByName` can be assigned without reflection. Adding to `items` and to the prefab map through the proxy is verified live on a headset; `AddToPrefabMap(new NetworkPrefab[]{np})` written the Mono way is a native exit. See IL2CPP rules (see `quest/il2cpp-rules.md`) and the step by step port (see `porting/step-by-step.md`) for one source that builds both ways.

More traps of this family are on progression and registries (see `traps/progression-and-registries.md`), and failed injection attempts are on server and content dead ends (see `traps/dead-ends/server-and-content.md`).


---

# Save strings

File: `systems/save-strings.md`

The text format behind every object, and how to write, check and replace it by hand.

Every dynamic object in the world (a loose item, a chest with its contents, a crafted tool, a filled potion, a lectern holding a book) serializes to one line of text: a save string. Save strings are how a server mod spawns composed objects, how structures are shared between servers, and the main way to put custom-looking things in front of stock clients, because every part is a shipped prefab. This page covers the format, the hashes inside it, writing strings by hand, checking a string before you spawn it, the edit loop, the version rot trap and where the public catalogues come from.

For spawning from C# and the console verbs in general, see spawning and save strings (see `server/spawning.md`). For why composition is the main server-only content route, see what a server can and cannot add (see `systems/custom-content-limits.md`).

## The format

A save string is a comma-separated run of unsigned integers, a pipe, and a component-version table:

```
<prefab hash>,<size>,<uint>,<uint>,...|<component version table>
```

A tool that accepts a string should validate the minimal charset first: digits, commas, pipes and whitespace only, with at least one `|`. The string is a bit-packed binary save written out as integers, so it is not readable by eye; you decode it with a transcoder.

Decoded, a string is a tree:

- **Prefab hash.** The prefab's *type* id. Every `Handle_Short` shares one hash. It is unrelated to the per-instance entity id a running server gives each spawned object, which console commands key on and which changes on every respawn.
- **Transform.** Position, rotation and scale. In the raw integers these are words 3 to 10, which is what you rewrite to move an object in a string.
- **Components.** Each savable component, identified by its component hash, with its own fields. There are 170 savable component hashes.
- **Entities.** Embedded entities, keyed `Name_Hash`, not just by name. Some prefabs have several same-named entities (several `Slot_Deco` on `Handle_Fist`) told apart only by hash, and the same name can carry different hashes on different prefabs (`Fire` is 8488 on `Infinite_Fire` but 30100 on `Grass_Clump`). Embedded-entity hashes are a per-prefab namespace: unique and non-zero within one prefab, and 0 ends the saved list.
- **Children.** An array of `{parentHash, prefab}`: a whole prefab nested in a slot entity of its parent. The child's declared entity does not have to exist on the parent in your authored object; the server fills in the blanks from the parent's real prefab definition at spawn.

Strings are consumed **only at entity birth**. `SpawnFromString` always creates a new entity; the deserialize half (`LoadInto`) is called only from spawn and chunk-load paths. There is no server API that rewrites an already-spawned entity from a string, which shapes the edit loop below.

## Getting strings in and out

From the console:

- `select tostring` (native) captures the selected entity's string.
- `blueprint string <entity id>` exports one entity as a string in one shot. It is part of the server half of the [ATT Prefab Editor](https://github.com/calebv2/ATT-Prefab-Editor).
- `spawn string <player> <string>` (native `spawn` module) spawns a string in front of the player. The raw variant `spawn string-raw` needs a **trailing comma**: `GetFromString` parses Length-1 tokens, so without it the last word is lost.

From code: `SavedDynamicObject.GetSaveOf(root).StringVersion()` exports a spawned object, and `SpawnFromString` spawns one. A string that names a custom prefab (registered by a mod) only spawns on a server that has the same hash registered, so such strings are portable only between servers whose prefab maps agree.

> **Trap: A restored object vanishes or turns up in another chunk's save**
>
> **Cause.** `SpawnFromString` ignores SaveMode and assigns no chunk. Assigning a chunk that is not loaded either swallows the object into that chunk's save or destroys it, and `Chunk.IsLoaded` flips before `IsFullyLoaded`.
>
> **Rule.** Force-load the target chunk, wait on `IsFullyLoaded`, spawn, then assign the chunk.
>
> **Check.** Restore, `save now`, restart, re-query the spot.

## Version rot

The component-version table after the `|` records which layout each component had when the string was written. `SerializedSavedDynamicObject.GetFromString` splits on `|`; when the table is missing it falls back to `SavingSystem.LatestChunkVersioning` and decodes old bytes with today's layouts. Once a component's shape has moved on, decoding throws, `SpawnFromString` catches the exception and returns null, and all you get is one server log line.

> **Trap: Old saved structures stop spawning, with no client error**
>
> **Cause.** The `|` version table was stripped. Some older community structure tools saved only the text before the first `|` of each string, so every file they wrote is exposed. Strings from the 2020 to 2023 community archives have no table at all.
>
> **Rule.** Never strip the `|` tail on save. When an old file fails, suspect version rot before blaming the target or the server, and show the server's actual reply in your tool's error so the two failures stop looking the same.
>
> **Check.** Look for a `|` segment in the failing string.

Recovery for an old string, done live: spawn one current copy of the same prefab hash, capture its string (`blueprint string <id>` or `select tostring`), delete it, rewrite words 3 to 10 (position, rotation, scale) to the old values and paste. That loses contents. To keep contents (moulds on racks, books in lecterns), transcode instead, picking each component's version by its bit length.

> **Trap: A pasted lectern is invisible and its book falls through**
>
> **Cause.** An upgraded old string can carry `AdditionalStaticContent` rawData "0", so no station body is built on either end. Station bodies (54 prefabs: Smelter, Forge, Anvil, Cooking Stand, mould presses, Recycler, barrels, lamps) are `AdditionalStaticContent`.
>
> **Rule.** Set that rawData to "1" before pasting. For any runtime-spawned station on a headless server, build the body server-side (postfix `NetworkEntity.InitializeAsServer` plus prefix `AdditionalStaticContent.OnConnected`), and never also call `InstantiateContent` on the client.
>
> **Check.** Drop an item on the spawned station; it must not fall through.

Captures and fresh encodes differ but both work. The running game writes the full component-version tail (165 entries observed) and its own padding; a canonical re-encode is much shorter (a 2,494-character live capture re-encoded to 443 characters, with the string's own length field changing from 182 to 184). Decoding a live capture and spawning it back is verified, and so is spawning a hand-authored canonical string that was never captured.

## Authoring strings by hand

The reference codec is [att-string-transcoder](https://github.com/mdingena/att-string-transcoder) (MIT, TypeScript). Its central type is `Prefab`:

```ts
new Prefab(prefabName, props?)    // position, rotation, scale, components, entities, children
Prefab.fromSaveString(saveString)
Prefab.fromBinary(reader, componentVersions?)
prefab.toSaveString(options?)     // excludeComponentVersions, ignoreIndeterminateComponentVersions
prefab.addChildPrefab(parentEntityKey, childPrefab)
prefab.addComponent(component)
prefab.setMaterial(hashOrName) / .setKinematic() / .setPosition() / .setScale() / .setServings(n)
prefab.getComponentVersions()     // throws if the prefab mixes versions of one component
prefab.clone(options?)
```

The wire format can also be encoded and decoded independently in C#, using the transcoder's data tables.

### Liquids

`LiquidContainerComponent` is the shape every custom potion and every cooked stew's liquid fills:

```
{ canAddTo, canRemoveFrom, contentLevel, hasContent, isCustom, presetHash,
  customData: { color: {r, g, b, a}, isConsumableThroughSkin, visualDataHash,
                effects: [{hash, strengthMultiplier}], foodChunks: [...] } }
```

Effect and preset hashes come from att-liquids: 12 effects (for example Heal 48456, Feed 3280, Nourish 20046, SpeedIndirectEffect 6764, PoisonoverTime 29250, DamageIndirectEffect 654, DamageProtectionIndirectEffect 64858, TeleportToOverworld 27214), 9 liquid presets (HealthPotion 15340, Poison 46018, TeleportPotion 27100, Water 44872), 58 visual chunks and 47 visual appearances. Recipes the community worked out: `contentLevel 99999999` is an infinite liquid; a negative `strengthMultiplier` turns an effect into a debuff (Speed at -100 is slowness); 0 disables it; the vessel is the root prefab, so swapping `Potion_Medium` (23644) for `Gourd_Canteen` (29032) changes the bottle.

> **Trap: The potion renders white whatever colour you chose**
>
> **Cause.** Colour is a Unity 0..1 float on all four channels, r, g, b **and** a. Values authored as 0 to 255 spawn without error and every channel clamps to 1.0 on the client. A known-good community poison potion decodes to `(0, 1, 0)`; a "green" authored as `(9, 170, 9)` shared the same `visualDataHash`, `isCustom` and `presetHash` and differed only in scale.
>
> **Rule.** Author 0..1. When converting, divide the whole RGB triplet by 255 together; dividing only the out-of-range channel corrupts the ratio.
>
> **Check.** Decode and confirm every channel is at most 1.0.

### Pouches and containers

A pouch holding 30 flint is not 30 child prefabs. It is **one** child (the visual representative) plus a `PickupDock`-family component on the parent entity, `entities.Storage_<id>.components.PickupDock = { dockedTypeHash, quantity, childIndex: 0 }`, with the child docked at the pouch's parent hash. The count lives entirely in `quantity`.

`dockedTypeHash` is the hash of the docked item's `Item` and is **not** the item's prefab hash: Flint's prefab is 39484, its Item hash is 42570. The dock saves its `dockedType`, the `Item` named by the docked pickup's own `Pickup`, for every item, stackable or not, so the item list (see `reference/item-list.md`), read from a run-time dump of the Item registry, has the value for all 456 items (259 of them stackable), with the Arrow prefab shared by the items `Arrow` and `Arrow Training`. Only Flint has been checked against a real pouch; the rest of the table has not been spawn-tested, so treat any other entry as unverified until one pouch of it spawns right. The older method, which still works, is to capture one real filled pouch of that item and read the value back. From server code you can skip strings entirely: `SpawnHelper.SpawnPouchOrPickup(Item, count, ...)` builds the pouch.

### Info boards

An InfoBoard string holds only a file name (`InfoBoardSaveData.identifier`, a 16-bit length plus characters). The text lives in `<save folder>/InfoBoard/<identifier>` and loads at spawn; the game also offers `InfoBoard.ForceRefresh(identifier)`, but on a local test server a spawned board showed new text only after a restart. Set it with `settings infoboard <identifier> <value>`; `settings infoboard-list` lists them. A spawned board's identifier defaults to `welcome`, a shared file, so give each board its own. See books, pages and info boards (see `systems/books-and-boards.md`).

## Checking a string before you spawn it

Structural checks catch most mistakes before a spawn does:

- The decoded document round-trips byte-stable through encode and decode.
- The root prefab is flagged spawnable in the catalogue.
- No child docks at a slot hash the parent does not declare.
- Liquids are sane: an alpha of 255 is a failure, an effect hash outside the known set is suspect, a negative content level fails.
- Component versions match the newest supported set.

Structural validity is all such a check can promise. The in-game spawn is the only real test.

## The edit loop

Since a string cannot be loaded into a live entity, editing is **capture, edit, replace**:

1. Export the entity's string (`blueprint string <id>` or `select tostring`).
2. Edit the decoded structure.
3. Swap the live entity for the edited one with a server-side replace.

A safe replace, in server code, goes in this order. Resolve the old entity and veto it with the same guards as a delete: refuse players, parts mounted across roots and any designated craft or shop box. Capture its position and rotation. **Spawn the new string first**, so a malformed string costs nothing and the original stays untouched. Move and rotate the new entity to the captured transform, assign its chunk, stop its momentum and call `ForcePositionSync`, and only then destroy the old entity. The replacement has a **new entity id**, like any respawn, so any tool tracking the object must adopt the successor id.

The only true in-place mutation is transform-only: write `transform.position` or `.rotation` and call `entity.ForcePositionSync()`, the same idiom as the native `select` module (chunk re-evaluation plus a `MoveEntity` broadcast, cheap enough every tick). Refuse to move docked, held or cross-root-mounted entities: move the base instead.

To spawn a prefab by name, resolve it by hash first, then by the raw name, then lowercased, then lowercased with spaces removed, because `PrefabManager.GetPrefab(string)` lowercases its own table but not your input. Then check `CanBeSpawnedThroughCommand`.

> **Dead end: Reloading a string into a live entity**
>
> `SerializedSavedDynamicObject.GetFromString(str).LoadInto(existingEntity, SaveMode)` is public and would keep the entity id. It has not been run: whether reloading a live entity re-broadcasts the new state to connected clients is unproven, because `LoadInto` was written for entity birth. Research only. Replace instead.

## Where the catalogues come from

Prefab and component catalogues can be vendored from MIT community sources, so nothing depends on a live cloud service or a TypeScript toolchain at runtime.

| Data | Contents | Source |
|---|---|---|
| Prefabs | 1,334 top-level prefabs as `{name, hash, spawnable}` | [att-string-transcoder](https://github.com/mdingena/att-string-transcoder)'s `ATTPrefabs.ts` plus a community capture of the in-game spawn list |
| Component hashes | 170 savable component hashes as `{name: hash}` | [att-string-transcoder](https://github.com/mdingena/att-string-transcoder)'s `ComponentHash.ts` |
| Liquids | 12 effect hashes, 9 liquid presets, 58 visual chunks, 47 visual appearances | att-liquids |
| Item images | per-item thumbnails (about 600) | a community-maintained item list spreadsheet whose hash column joins back to the prefab list |
| Slot diagrams | annotated pictures of which coloured region is which dock slot | a community visual slot reference, matched to the transcoder's slot names |

`name` in the transcoder's prefab list is the underscored spelling (`Iron_Ore`). Search and display code should normalise (lowercase, strip underscores and spaces) rather than assume word order matches other labels (`Wooden Arrow Shaft` against `Arrow_Shaft_Wooden`). `spawnable` only records whether a prefab was seen in a historical capture of the spawn list; it is a filter hint. The live authority is `CanBeSpawnedThroughCommand` on the running server.

More on prefab data sources is on prefab and component data (see `reference/prefab-data.md`).

## Structures and prefab files

A structure is a list of strings with positions. The prefab file shape read by the [Prefab Loader](https://github.com/Nyx12012/Prefab-Loader) launcher addon is:

```json
{
  "header": { "player": "...", "timestamp": "...", "exact": true },
  "prefabs": [
    { "string": "<hash>,<size>,<uints...>|<table>", "hash": 12345, "Name": "...",
      "Position": { "x": 0, "y": 0, "z": 0 }, "scale": 1,
      "rotquaternion": { "x": 0, "y": 0, "z": 0, "w": 1 } }
  ]
}
```

`hash` is the root prefab hash. Every part is a shipped prefab, so stock clients see the result. A tool that moves or scales an entry must rewrite the string together with `Position` and `scale`, and should keep a backup of the file.

## Dumping the live hierarchy

A C# decompile cannot show which Unity components and assets a scene object carries: none of six checked component and asset name bindings could be found in the decompiled assembly, because those names live as data in scene and asset files. Only a runtime walk sees them. A useful hierarchy dump walks every loaded scene plus the `DontDestroyOnLoad` pseudo-scene (chunks stream in additively, so an active-scene-only walk misses most of the world), streams to disk incrementally, records component state (enabled, layer, tag, world position, public members through depth- and cycle-guarded reflection), uses stable path strings so dumps across a patch diff cleanly, emits JSON and can dump a subtree from a picked object. See runtime probes (see `setup/runtime-probes.md`).

## On Quest

Strings are server-side data, so a server spawns the same strings for PC and Quest players. Two checks matter: the prefab's art must exist on Quest (the Quest build ships 544 bundles against the PC's 646; network prefabs live in the OBB under `assets/bin/Data`), and the Quest overworld is a different scene, so a structure's coordinates are authored per server.

> **Check: A hand-authored string is good**
>
> 1. The structural checks pass (round trip byte-stable, spawnable root, no undeclared slot, liquid channels at most 1.0).
> 2. The string contains a `|` version table.
> 3. `spawn string` produces the object with the expected contents.
> 4. `save now`, restart, and the object is still there with its contents.
> 5. A stock client sees it, because every part is a shipped prefab.


---

# Custom items from templates

File: `systems/object-packs.md`

How to turn a model and a data file into a real item by copying a shipped template.

A data-driven item loader turns a model file (one GLB) and a short data file per item into a real item: networked, saved, grippable, dockable, and for tools, able to hit things. There is no Unity project and no C# per item. This page covers why such a loader copies a shipped template, what a shipped pickup is made of, which templates work, how models, textures, colliders and materials are handled, how registration runs on the server and the client, how to pick item numbers, how to check at join that both sides have the same content, and the colour and shader fixes that real models needed. Read what a server can and cannot add (see `systems/custom-content-limits.md`) first: everything here needs the loader on the server and on every client.

Proof level: registration, spawn, grip, restart, rejoin, the material mapping and the four templates below were verified on a local test server with a desktop client. How the items feel in VR (two hands, belt and bag in a headset) is not checked.

## Why copy a template instead of building a prefab

A shipped item is two halves linked by a number: a network prefab (root `NetworkPrefab` plus `NetworkEntity`, registered in `PrefabManager.prefabMap`) and an `Item` ScriptableObject in `HashedGeneralValue<Item>.items`. They are linked by `Item.prefabHash` and the root `Pickup.item`. Building that from scratch means filling every serialized cache the game normally bakes at build time (`networkEntityBehaviours`, `commonPickup`, `NetworkPrefab.entity`, `ImpactTool.maps`, `hasNetworkBehaviours`), wiring impactors to shipped `ImpactorValues` and `ImpactorSettings` assets, and getting the embedded entity list identical on both sides. From-scratch weapons were tried in research and are a dead end.

The route that works is to `Instantiate` a chosen shipped template under an inactive `DontDestroyOnLoad` holder, give the copy a new number, resize or replace the template's own colliders in place, and on clients swap the renderers for the model. Impactors, docks, durability and saves stay native because they are the template's own components. Nothing in gameplay keys on the template's identity: the anvil counts a hit when the contact is inside its `AnvilArea` and the hammer's impactor carries the Forging channel, skills check `Tool.Channels`, docks check tags. A copy of the Rusty Hammer forges, chisels and fights like the Rusty Hammer. The general version of this route is on registry injection (see `systems/registry-injection.md`).

Community mods reached the same conclusion: weapons are clones of shipped weapon prefabs, and from-scratch prefabs are used for props only. [Portal Gun](https://github.com/calebv2/Portal-Gun) clones Handle Medium Straight (19180); community weapon mods clone 63886, 56720, 10056, 19180 and 55914, and mods that add docks clone the Smelter's docks. This is from reading their code.

What a copy does not inherit is world presence. It is not in the template's loot table, populations or debug kits, and lists that name items by reference (`PickupDockSettings.includedItems`, `Gatherer.validItems`, `BlockingCharge.validItems` for shields, `DockObjectTask.targetItems`, `LootTable`) do not contain it. A shield copied without its `BlockingCharge.validItems` entry loses the Blocking Charge skill. A copy does inherit the template's glyph. For example, the Rusty Hammer appears in the world through `Rusty Tools Population` (hash 22892, listing prefabs 40366, 36126 and 46874); a renumbered copy is in no population, so it only exists where a mod or a command spawns it. Docks accept the copy because they check tags, and it carries the template's tags (the Rusty Hammer's are `Medium Tool, All, Medium Tool`). This was found by reading code and data and verified on a local test server for forging, chiselling and nailing; the swing has not been tested in VR.

### What a shipped pickup is made of

These are the fields a copy carries over and a builder from scratch would have to fill, read from the decompile:

- `Pickup` is `[SelectionBase] public class Pickup : Interactable`. Its private serialized fields are `isTightGrab`, `grabPointsScale` (default 1, scales the grab points), `grabPoints` (a `GrabPoint[]`, at most 16 because the index is sent as 0 to 15), `item`, `jointType` and `childrenColliders`. `Pickup.Item` has a public setter; the private fields need reflection with `BindingFlags.Instance | BindingFlags.NonPublic`. `NetworkEntity.commonPickup` caches the root's `Pickup`.
- `GrabPoint` is a `[Serializable] public class` (not a struct) with a public default constructor. Private fields: `position`, `rotationEuler`, `linear`, `poleForward`, `offset`, `dockedRestriction`, `nonDockedRestriction`, `thumbPosition`, `refuseMultipleHands`; `rotationMode` is public. The enums are `RotationMode { Free, Fixed, Pole, FixedFlip, OneWayPole, Surface }` (0 to 5), `ThumbPosition { Pole, Plane }` and the flags enum `PickupFromDockRestriction { Fixed = 1, NoLeftHand = 2, NoRightHand = 4 }`.
- Gameplay weight is `Item.weight` times the material's `WeightMultiplier`, not the Rigidbody mass (shipped root bodies are mass 1). Item `tags` decide which docks take the item: `All` reaches bags and chests (405 of 456 items), `Small` and `Medium Tool` the belt. A dock saves the docked Item hash in 16 bits.
- Not every pickup has a `ChunkDetector` (78 of 450 lack one) or a `LODGroup` (89 of 450).
- Shared assets are compared by reference: `PickupTag`, `Category`, `LootValue`, `ImpactorValues` and `ImpactorSettings`, `JointSlot` and `InsertType`, `DurabilitySettings`, `PickupDockSettings`. A copy of one from a bundle is a different object and fails silently; point at the live instance.

The three base templates decode as follows. Wooden Stirring Spoon 23950: root `NetworkEntity`, `NetworkPrefab`, `Rigidbody`, `NetworkRigidbody`, `ChunkDetector`, `Pickup`, `PickupDecay`, a `LODGroup` on the child `Mesh`, and a `Tight Grip` child on layer 14 with a kinematic Rigidbody over a non-convex `MeshCollider`. Rusty Hammer 36126 and Short Sword 38566 add `ImpactTool`, `DurabilityModule`, `ImpactorMap` and a `LODGroup`; the hammer's Tight Grip covers its handle and head mesh colliders, and the sword has a blade `BoxCollider` with three `Impactor` children, three convex mesh colliders, and a Tight Grip over non-convex ones.

Layers a pickup uses: 0 Default (root, physics and impactor colliders, renderers), 14 Tight Grip, 31 Active Tight Grip (Tight Grip colliders move there while held), 27 HeatPoint, 15 Hand Triggers (docks), 13 Wall, 10 Ground, 8 Terrain, 9 Player.

Per kind, a builder needs: a PROP is the root `NetworkPrefab`, `NetworkEntity`, `Rigidbody` (mass 1) with `NetworkRigidbody`, `Pickup` with grab points and `childrenColliders`, usually a disabled `ChunkDetector`, optional `PickupDecay`, colliders, a Tight Grip child and a scaled visual child, and an Item with hash, tags, size, weight, positioning and loot value. A TOOL or WEAPON adds `ImpactTool` (maps filled), `ImpactorMap` and impactors under the hit collider that point at shipped `ImpactorValues` and `ImpactorSettings`, and optionally a `DurabilityModule`. A CRAFTING PART is a `CraftingPart` with one embedded child per joint (each with its own `NetworkEntity` and a `JointSlot` or `JointInsert`); metal parts add `PhysicalMaterialPart`, `MeltingModelPart` and a `HeatPointCollection` on layer 27. A STRUCTURE has no Rigidbody, `Pickup` or Item; docks and cranks are embedded entities and big static bodies come through `AdditionalStaticContent`.

A new mesh on a copy must also fix the `LODGroup`, `DurabilityModule.stageVisuals`, `PhysicalMaterialPart.renderers`, `MeltingModel.mainMeshFilter`, the physics colliders and `childrenColliders`, the Tight Grip colliders, the hit collider with its impactor transforms and maps, the grab points and the dock positioning.

How a hit reaches the server: the swinging client resolves the hit and reports it with the impactor and channel it used; a tool can have at most 64 impactors and each impactor at most 8 channels. The server checks that the sender is the tool pickup's `LastPlayerInteractor`, calls `ImpactTool.GenerateImpactOnDetector(...)`, and `HealthObject.ReceiveDamage` applies damage on the server only. Durability only counts on the server. An impactor's `transform.forward` is the cut normal.

## Templates that work

| Prefab / Item | Kind | Visual, physics, grip, hit paths |
|---|---|---|
| Wooden Stirring Spoon 23950 / 41010 | prop | visual `Mesh`, physics `Collision`, grip `Tight Grip` |
| Rusty Hammer 36126 / 36064 | tool | visual `Mesh`, physics `Collision`, grip `Tight Grip`, hit `Collision/Head Collision` |
| Short Sword 38566 / 54952 | tool | visual `Mesh`, physics `Mesh/shortsword_01`, grip `Tight Grip`, hit `Mesh/shortsword_01/Box Collider` |
| Kunai 32002 / 8518 | inert prop | visual = item root, physics `Mesh/kunai_blade_collision`, grip `Hebios Handle Kunai Mesh/kunai_handle_grp/Tight Grip` |

To use the Kunai as a prop with your own colliders, strip the handle, ring and grip capsules and make the copy inert: destroy the Impactors, `ImpactorMap` and `ImpactTool`, and set `Embeddable.IsAllowedToEmbed` to false. Keep `PickupDecay`. It stacks to 30 and fits belt pouch slots, which makes it a good base for small stackable items.

Two more bases are worth knowing. Shipped food stages (Tomato, Potato, Dais Meat, Spriggull Drumstick, Chocolate Easter Egg) work as food templates, as long as the copy's cooked, burnt, cut and leftover links are pointed at the copies too. Storage Crate Redwood Closed 59594 works as a vehicle base: it has no `Pickup` and needs a `NetworkRigidbody` added. Those are covered by fishing, food and survival (see `systems/fishing-food-survival.md`) and vehicles and networked physics (see `systems/vehicles-and-physics.md`).

> **Trap: The Short Sword's Item is shared with a debug prefab**
>
> **Cause.** Item 54952 also belongs to `Short Sword (God Mode)(Debug Only)`.
>
> **Rule.** Copy prefab 38566 by number; never resolve the template through `Item.Prefab` alone.
>
> **Check.** Dump the template's tree from the prefab you resolved and confirm it is the real sword's.

## Shaping the copy

### Placing the model

Give the model a scale, an offset and a rotation in the template's frame. A useful option is to scale the model to the template's visual bounds, so a model of any size starts at the template's size.

### Colliders

Props can take their own colliders: 1 to 16 primitive shapes, each a box, a sphere or a capsule (with an axis) at a centre with an optional rotation.

Tools must not add colliders. Resize the template's own colliders in place instead, by their path in the template, so the template's damage wiring keeps pointing at the same collider. Turning a collider's own GameObject turns the impactors under it with it (curved blades need this). When the hit collider is resized, scale each impactor's position about the hit collider's centre too.

### Grip

Tight grip can use the item's own colliders, the template's Tight Grip colliders, or the model's mesh. Grab points take a position, a rotation and one of the game's `GrabPoint.RotationMode` values: `Free`, `Fixed`, `Pole`, `FixedFlip`, `OneWayPole`, `Surface`. At most 16 points (the index is sent as 0 to 15). With no points the item attaches where it was grabbed.

> **Trap: A Pole grip flips the item round when re-grabbed**
>
> **Cause.** `Pole` is two-way: the hand may hold the pole either way up. A rod re-held pointed backwards.
>
> **Rule.** Use `Fixed` (with a rotation) or `OneWayPole` for anything with a front.
>
> **Check.** Drop the item and pick it up from the other side.

### Look

The way to make an item look like it belongs is to map each model material, by name, to a game material:

- a metal's material channel (A to F) through `HashedGeneralValue<PhysicalMaterial>.Get` and `GetMaterial(channel)`, for example Iron (hash 1) channel B;
- a material borrowed by name from a shipped donor prefab.

SHARE the game material, do not copy it, so its textures are kept. Hashes must be 1 to 65535. When a donor lacks the named material, log what it does have and fall back. A model material with no mapping gets a fresh `Township Tale/Cheap/SimpleStandard` material with the model's base colour and normal map. A hex tint is already sRGB.

> **Trap: A zip built on Windows unpacks as flat files named `folder\file.json` on Linux**
>
> **Cause.** PowerShell 5.1 `ZipFile.CreateFromDirectory` writes backslashes into zip entry names. Windows tools hide it; Linux unzip creates files whose names contain the backslash.
>
> **Rule.** Write zip entries yourself with forward slashes, in a hand-written entry loop.
>
> **Check.** List the zip on a Linux server before installing it there.

## How registration runs

Registration runs in Harmony postfixes (`HarmonyPriority.First`) on `PrefabManager.PrepareSpawnSetups` on both sides and on `NetworkScene.FirstInitialize(bool)` on the server. Both call one idempotent `Register`. If the item registry is not loaded yet, retry on the next lookup; registration is one-shot per process.

```csharp
[HarmonyPatch(typeof(PrefabManager), "PrepareSpawnSetups")]
static class PrefabSeam { [HarmonyPriority(Priority.First)] static void Postfix() { Registry.Register("PrepareSpawnSetups"); } }

[HarmonyPatch(typeof(NetworkScene), "FirstInitialize", new Type[] { typeof(bool) })]
static class ServerSeam { [HarmonyPriority(Priority.First)] static void Postfix(bool isServer) { if (isServer) Registry.Register("FirstInitialize"); } }
```

The builder copies the template, sets `NetworkPrefab.hash` and the Item's own `hash` by reflection, points every `Pickup.Item` that referenced the template's Item at the copy, then asserts the copy before registering:

```csharp
GameObject copy = UnityEngine.Object.Instantiate(source.gameObject, Registry.Holder.transform);
NetworkPrefab np = copy.GetComponent<NetworkPrefab>();
PrefabHash.SetValue(np, d.Number);
Item item = UnityEngine.Object.Instantiate(sourceItem);
ItemHash.SetValue(item, d.Number);
item.Prefab = np;
foreach (Pickup p in copy.GetComponentsInChildren<Pickup>(true))
    if (ReferenceEquals(p.Item, sourceItem)) p.Item = item;
addToMap.Invoke(null, new object[] { new NetworkPrefab[] { np } });
items[(uint)d.Number] = item;
```

After writing the item, null `itemsByName` so the name index rebuilds. To add console commands from the same assembly, call `Alta.Console.CommandService.CommandCollection.Collect(typeof(Main).Assembly)` once on the server.

> **Trap: The copy cannot be grabbed, or tight grip does nothing**
>
> **Cause.** `Pickup.childrenColliders` is filled by `[GetComponentsInChildren]` with IncludeInActive false, so a copy built under an inactive holder gets an empty array. Tight Grip colliders (layer 14) must be in `Pickup.Colliders` and `isTightGrab` must be true.
>
> **Rule.** Set the serialized array and the live set yourself.
>
> **Check.** Dump the copy and compare the length of `childrenColliders` with the number of colliders under it.

```csharp
Collider[] all = pickup.GetComponentsInChildren<Collider>(true);
ChildrenColliders.SetValue(pickup, all);
HashSet<Collider> live = pickup.Colliders;
if (live != null) { live.Clear(); foreach (Collider c in all) live.Add(c); }
```

The builder's rules come from decompile research and were verified on a local test server: root scale stays 1 (scale a child); never call `OnValidate` on a built or cloned prefab (`HashHelper` re-hashes out-of-range hashes to `GetInstanceID() & 0xFFFF`, which differs per process); build under an inactive holder because `Pickup.Awake` reads its caches at once; `ImpactTool.maps` must be set on the template before any copy's `Awake`; moving bodies need primitive or convex colliders (a convex hull caps at 255 triangles), non-convex only under a kinematic body; both sides must build the SAME tree.

The rest of the rule list, from the same research: fill every serialized cache, either by running `PrefabApplyAttribute.HandleApply` or by copying a template that already has them (`networkEntityBehaviours`, `commonPickup`, `NetworkPrefab.entity`, `ImpactTool.maps`), and `hasNetworkBehaviours` must be true or `InitializeAsServer` skips everything; each `NetworkEntityBehaviour` (`JointSlot`, `JointInsert`, `PickupDock`, `HeatPointCollection`) needs its own `NetworkEntity` on the same GameObject, listed in `embeddedEntities`; embedded entity hashes are a namespace per prefab, unique and non-zero within it (0 ends the saved list), and a copy keeps the template's; registration must happen before anything resolves the number; a template built at runtime is not stripped on a headless server (the strip covers `Resources` only).

### Server and client do different things

On a headless server every renderer path is gated by `ApplicationManager.IsHeadless`, so the server keeps the template's renderers for free and the client swaps the look. Dropping template renderers on the server would break `StorageOrganizer` (ore, stick and wedge storage) and bounds-based dock poses.

The client look swap first records the template renderers, then applies the look. Remove Renderer and MeshFilter components, never GameObjects, because embedded entities share GameObjects with renderers. Write `DurabilityModule.stageVisuals` yourself with the same length and thresholds as the server (the stage index is networked in 8 bits and indexes the array; an empty stage is a NullReferenceException). `StackingComponent.collisionMesh` must be fixed on both sides before the swap, or storage stacks collide differently per side. Put the model on a child of its own so code mods can find it. Cache meshes across rejoins with `HideFlags.DontUnloadUnusedAsset`.

The game has `IReferenceRenderer.UpdateRenderers` for re-pointing renderer references, but its only caller is a build-time LOD baker and it adds the new renderers to every durability stage, so write `stageVisuals` yourself. Besides an empty stage, a `null` `stageVisuals` also throws a NullReferenceException, while an empty array means no staging.

> **Rule: Both sides build the same tree; only renderers and materials may differ**
>
> The embedded entity count and order, colliders and impactors must match or spawn and join fail with an incorrect embedded count. A Quest clone that kept the spoon's tight grip while the server's copy was free-grab made the server refuse every grab (IndexOutOfRange in `GrabPointArguments.ApplyTo`).

A look-only change (model, materials, grab point positions with the same COUNT) can be hot reloaded on a client. Colliders, hit, weight and tags are part of the structure and need a restart of both sides.

## Reading GLB at runtime

The game's Unity is too old for the common glTF loaders, so a small reader of your own is the practical route. One that reads binary glTF 2 only covers what items need: static triangle meshes, positions, normals, the first UV set, base colour and normal textures embedded as PNG or JPG. Convert to Unity space (X mirrored, V flipped, winding reversed) and bake node transforms into the vertices. Sensible caps: 32 MB file, 100,000 triangles, 300,000 vertices. Refuse Draco, meshopt, Basis/KTX2/WebP textures, external buffers or image URIs, sparse accessors (morph targets) and second buffers. Read `metallicFactor` and `roughnessFactor` into `_Metallic` and `_Glossiness` (`_Glossiness` = 1 minus roughness).

Textures go through `ImageConversion.LoadImage`, which decodes PNG and JPG only with no gamma correction: albedo is treated as sRGB, data maps as linear.

Keep every mesh node its own GameObject named after the node, which is what lets a code mod move parts (a slide, a hammer, a turret). Pivots do not survive the bake, so pivots have to come from the item's data. Name a multi-primitive node's pieces `<node>_<i>`.

Other loaders were compared: glTFast, UnityGLTF and UniVRM need a newer Unity, TriLib is paid and not redistributable, GLTFUtility (MIT) would need patched materials, and an OBJ loader was the fallback. The game ships `Autodesk.Fbx.dll`, but runtime FBX import is unverified.

## Materials, shaders and the colour fixes

The game uses the built-in render pipeline and only shaders compiled into the build exist. `Township Tale/Cheap/SimpleStandard` is the most common material shader (175 materials) and has `_Color`, `_Glossiness`, `_Metallic`, `_MetallicMap` (a float), `_MetallicGlossMap` (a texture), `_Normal`, `_BumpMap`, `_BumpScale` and emission. Many pickups are atlased: they use `Hidden/SimpleStandardAtlasedTexcoord` on shared atlas materials such as `Wooden_Atlas_m`. Metals get their material at runtime from `PhysicalMaterialPart`. Every real metal's channel B is `MetalPanels_cast<Metal>_m` (Tin, Aluminium and Brass have no panel look). Metal hashes: Iron 1, Copper 20186, Gold 56394, Tin 54964, Mythril 31174.

Three bugs turned up on real models. All three are worth knowing for any runtime material work, see also procedural art and effects (see `client/procedural-art-and-vfx.md`).

> **Trap: A model draws white with black edges**
>
> **Cause.** The fallback copied the template's atlased material (`Hidden/SimpleStandardAtlasedTexcoord`) and cleared its texture.
>
> **Rule.** Fall back to a fresh `Township Tale/Cheap/SimpleStandard` material, and map donor or metal materials explicitly.
>
> **Check.** Log, at load, which materials fell back.

> **Trap: Items draw black, like a mirror**
>
> **Cause.** Copying a non-atlased template material (the Short Sword's `shortSword`, keywords `_EMISSION _METALLICGLOSSMAP _UseMetallicMap`, `_MetallicMap` 1) and nulling its textures left the map keywords on. SimpleStandard's default `_MetallicGlossMap` is white, which means metallic 1 and smoothness 1: a mirror that reflects black.
>
> **Rule.** Disable every map keyword and set `_MetallicMap` to 0 after clearing maps; apply the GLB's stated metallic and roughness factors. Never set factors without a texture blindly: glTF's default `metallicFactor` is 1, which would make everything metal.
>
> **Check.** A model whose metallic factor is 0 draws in its own colour.

> **Trap: Flat-colour models draw far too dark**
>
> **Cause.** glTF `baseColorFactor` is linear, and `Material.SetColor` expects a gamma colour here. A 0.107 grey model drew black.
>
> **Rule.** Pass `new Color(r, g, b, a).gamma`. Hex tints are already sRGB and need no conversion.
>
> **Check.** Compare a flat-colour test model against its colour in Blender.

> **Trap: A donor material name that does not exist**
>
> **Cause.** Donor prefabs often hold only atlas materials. Crystal Gem Blue 8002 has only `Crystals Dynamic_Atlas_m`; Potion Medium 23644 has `Wooden_Atlas_m`, `Particles_Combat_Glow`, `Glass`, `Liquid`, `Liquid 2`, `potion_liquid_m`, `Glass No Cull` and no cork material.
>
> **Rule.** List the donor prefab's renderers and materials before mapping to one.
>
> **Check.** No donor fallback is logged at load.

## Item numbers

Prefab, Item and PhysicalMaterial numbers are sent in 16 bits (`SerializeHashed` is `SerializeBits(.., 16)`), so they must be 1 to 65535 and unique in their low 16 bits. Saves reference everything by number. An unknown prefab or Item hash in a chunk save is skipped with a log line, never thrown, so removing a registration deletes every saved copy, and renaming or renumbering orphans what players hold. A number is forever: never renumber, never reuse, keep registering a retired item or ship a stand-in.

Checks worth enforcing at load: the number is 1 to 65535, it is not a shipped prefab or Item number, it is not used twice in the same content, and on the server it is not already in [SyncLib](https://github.com/MrDuckTheFifth/SyncLib)'s `Servers/-1/Save/modHashIds.json`. Apply them per item: catch a failure per item, refuse that item alone with a log line that says why, and mark registration done after the first attempt. An exception that escapes a registration pass stops every item after it, and on a dedicated server an error has to be a log line, never a dialog or a quit (research only).

The picking habit: choose a random start inside a band away from the dense shipped ranges (40000 to 63999 works), walk up to collect the numbers you need plus as many reserved for later items, check them against shipped numbers and every known claim, and record them in a lockfile that ships with the content. Keep a map of item to number, the reserved numbers, and the retired numbers that must never be reused. The lockfile is the truth for the content; a per-world ledger is the truth for a world. In 40000 to 63999, about 23,200 numbers are free of shipped prefab and Item numbers. [Crucible](https://github.com/WatermelonFrogy/Crucible) hashes its ids anywhere in 10000 to 65534 and pins them in `crucible.lock.json`, so its spread is the real collision risk. [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) counts up from 1 per world, so the low numbers are its own. The full list of claims is on the hash registry (see `reference/hash-ranges.md`).

## Checking content at join

When the content must match on both sides, check it at join rather than let a mismatched client fail later. The client announces its content in a hello sent from a postfix on private `JoinServerPipeline.ConnectionApprovedByServer(Connection)`. The server sets its handler in a postfix on private `ServerHandler.ConnectionCreated(Connection)` and compares in a connection step added with `ServerHandler.Current.AddConnectionStep`. `Alta.Serialization.Stream` writes strings as ASCII by default, so pass `Stream.StringEncoding.UTF8` for names and free text; `AlignAndSerializeBytes` writes no length, so send the length first.

Compare a structure hash, not the files: SHA-256 over canonical (key-sorted) data with the look and model removed, so a look-only change does not change it. Make it an exact match: extra, missing or differently hashed content fails. Both sides must also have refused the same items, or two different objects would share one number. A log-only mode is a safe first setting before refusing.

To refuse, send your own `RequestJoinResponse` (message 10) with `isAllowed=false`, `isDoingPrerequisites=false`, `joinResult=0` and the text, then throw. Code 0 is outside the `ClientJoinResult` enum, so the client shows "Unknown connection error 0" with the text and does not retry. The game's own denial would show "Successfully connected" and retry 24 times. The mechanics are on custom network messages (see `server/custom-messages.md`) and join triage (see `hosting/join-triage.md`).

`SetHandler` overwrites, so two mods on one message number cannot share a connection. Pick the hello's number from the message number registry (see `reference/message-numbers.md`). Message types above 31 only exist on [TavernLib](https://github.com/ModdingTavern/TavernLib)'s 8-bit header, so a loader that uses one requires [TavernLib](https://github.com/ModdingTavern/TavernLib).

> **Trap: Launcher tokens written into the game log**
>
> **Cause.** Logging the whole `Environment.GetCommandLineArgs()`. A launcher-started client passes its access, refresh and identity tokens on the command line.
>
> **Rule.** Never log command-line arguments; log only the booleans you need (batch mode, `-nographics`).
>
> **Check.** Search any log you share for `eyJ` before posting it.

## Quest

> **Quest: A Mono loader of this kind does not run on Quest**
>
> It is Mono C# against game types, and `AddToPrefabMap(new NetworkPrefab[]{np})` is a native-exit trap under IL2CPP. The armour port proved the pieces on a headset (prefab map and item adds through the interop proxy, a spoon copy, a runtime `Mesh` and `Texture2D`, SimpleStandard, `Il2CppSystem.Array.CreateInstance` arrays). Not run on a headset: a GLB reader with `ImageConversion.LoadImage`, tight grip on a clone, the hammer, sword and kunai templates, donor materials. Quest has no `Stream.SerializeByte` (use `SerializeBits(8)`). See assets on Quest (see `quest/assets-on-quest.md`) and the armour port (see `porting/case-studies/armor.md`).

## Open questions

- Delivering content from the server (copy into `Save/Cache`, `ServerCacheManager.EnsureDownloadedToClient`, the client fetching `/cache/<name>` on TCP 1761) so players install only the loader: research only.
- Which docks use `BoundsDockPositioning`, and whether communal storage docks accept a copy: unverified.

For the authoring route from a 3D file, continue to from a Blender model to an item (see `systems/models-from-blender.md`), which also says which model licences can ship (see `systems/models-from-blender.md`). The community loaders ([SyncLib](https://github.com/MrDuckTheFifth/SyncLib), CustomModelImporter, TavernModels, [ATT-Unity-Start-Guide](https://github.com/calebv2/ATT-Unity-Start-Guide)) are compared in the custom models and textures study (see `history/studies/custom-models-and-textures.md`).


---

# From a Blender model to an item

File: `systems/models-from-blender.md`

The route a model takes from a 3D file to something you can hold.

This page is the authoring route for a custom item with its own model: preparing the mesh in Blender, getting scale, pivots and the template frame right, grips, colliders and materials, exporting a GLB, picking a number, and proving the result in game. It assumes you have written a client and server mod that loads a GLB at runtime and dresses a copy of a shipped template with it, as custom items from templates (see `systems/object-packs.md`) describes. The steps below were used to build held items that were verified on a local test server; hand feel in VR was not checked.

Players without your loader cannot see the result at all: there is no channel from a server to a stock client for meshes or textures. See what a server can and cannot add (see `systems/custom-content-limits.md`).

## What a runtime loader should accept

A narrow input format keeps a runtime loader small and its failures readable. The limits that worked:

- ONE binary glTF file (`.glb`, glTF 2) per model, textures embedded as PNG or JPG.
- Static triangle meshes: positions, normals, the first UV set, a base colour texture and a normal texture.
- At most 32 MB, 100,000 triangles and 300,000 vertices. Aim for under 20,000 triangles with bounds between 2 cm and 3 m.
- Real-world metres.

Refuse Draco or meshopt compression, Basis, KTX2 or WebP textures, external `.bin` buffers or image URIs, morph targets (sparse accessors) and a second buffer. Skinned meshes do not belong in an item; load them through a separate rig path.

## 1. Prepare the model

Work in metres and model at real size. A one-handed tool is tens of centimetres; the Short Sword is 1.11 m with a 0.80 m blade. If you start from a downloaded model, check the scale first: a model exported in centimetres comes in a hundred times too large (one tank model arrived at 14 m).

Clean the scene before export:

- delete lights, cameras and empties;
- delete inverted-hull outline meshes (a copy of the mesh with flipped normals used for a toon outline: they draw as black copies around the item);
- set every material's alpha to 1 (some free model kits ship all their materials at alpha 0);
- keep textures at 1024 px or less;
- give every part that needs its own material its own material NAME. The material name is the key you map to a game material; gems and corks that share a name with the body cannot be mapped separately.

Split moving parts into separate, named mesh objects if a code mod will animate them (a slide, a hammer, a cylinder, a turret). A loader that keeps one GameObject per mesh node, named after the node, lets those names survive. A node with several materials becomes one object per material, for example `<node>_<i>`.

> **Trap: Pivots set in Blender are lost**
>
> **Cause.** A loader that bakes every node transform into the vertices places each part at identity under the model's child object, so the Blender pivot is gone.
>
> **Rule.** Treat Blender pivots as decoration. Any pivot a code mod needs (a hammer's hinge, a turret's axis) goes in the item's own data, in the item's frame.
>
> **Check.** A part posed about a pivot from the item data turns about the right point on every client.

## 2. Put the model in the template's frame

The model replaces the look of a shipped template (spoon, Rusty Hammer, Short Sword or Kunai). The template's grab points, belt and bag poses and tight grip stay where they were. They only fit unchanged if the model's handle sits where the template's handle is.

The Short Sword's frame, decoded from the game files: the blade runs +Y, the edges face plus and minus X, the flats plus and minus Z, everything at the root origin. Blade Y 0.012 to 0.811, guard -0.073 to 0.017, handle -0.243 to -0.060, pommel -0.301 to -0.239. The template's grab point is (0, -0.23, 0), euler (270, 90, 0), sliding along y -0.23 to -0.09. A sword model placed with the top of its own handle at y = -0.07 and the handle on the Y axis needs no grab points or offsets of its own.

When a model cannot be authored in the template's frame, give the loader an offset and a rotation for the model, and optionally a fit to the template's visual bounds. Keep the root at scale 1 and scale the model child.

Conventions that make later tooling simpler:

- guns: barrel along +Z, up +Y, real length, the grip at the item origin;
- fish: head +Z, up +Y, centred, 0.15 to 1.8 m, 1,300 to 2,100 triangles;
- a long rod: origin on the handle, tip position written into the item's own data (there is no shipped long tool to copy a tip from).

## 3. Grips

A prop gets grab points: a `position`, a `rotation` and a mode, one of the game's `Free`, `Fixed`, `Pole`, `FixedFlip`, `OneWayPole` or `Surface`. No points means the item attaches wherever it was grabbed. A two-handed rifle works with a second Pole point along the foregrip.

The game does not author a hand pose. The grab point places the hand; with tight grip, colliders on layer 14 "Tight Grip" switch to layer 31 on grab and `GripAnimator` curls the fingers until `Physics.CheckBox` hits. That runs only on the grabbing client and only the curl value (0 to 100) is networked. Decide which colliders the fingers close on: your own physics colliders, the template's, or the model.

> **Trap: Small parts can never be reached**
>
> **Cause.** The off hand's interaction point stops about 7 cm from a surface. A revolver's 6.5 cm hammer and 5.2 cm loading lever could never be armed, and a ball stopped 3.9 cm short of a 3.25 cm chamber mouth.
>
> **Rule.** Size handled parts and reach zones for the hand, not for realism. Small guns worked at 1.3 times real size with wider reach zones.
>
> **Check.** Grab each part with the off hand in a headset.

A Pole grip is two-way: a re-grabbed rod pointed backwards. Use `Fixed` with a rotation for anything that has a front. Finger curl on very thin handles (18 mm against the sword template's 45 by 32 mm) is unverified; closing the fingers on the model is the fallback.

## 4. Colliders

A prop takes primitive colliders: box (size), sphere (radius) and capsule (radius, height, axis), each with a centre and an optional rotation. Moving bodies need primitive or convex colliders; Unity caps a convex hull at 255 triangles, so a detailed collision mesh is out. A good prop collider set is a few boxes and spheres hugging the silhouette, plus a capsule on the handle that the tight grip and the grab point share. A flask worked with one box, three spheres, a capsule and a box for the cork.

Tools (hammer and sword templates) should not add colliders. Resize the template's own colliders so impactors, damage and durability keep pointing at them. For a sword, only the blade box needs to change: length from blade start to tip (0.67 to 0.89 m against the template's 0.80), width and depth from the 15th to 85th percentile of the blade's cross-sections so fins and flared bases do not fatten it. Curved blades need the box turned along the chord, and the impactors moved with it. The sword's shared impactor `edgeLength` stays 0.70 m, so on a 0.89 m blade the edge covers 83 percent instead of 87.

## 5. Materials

Prefer the game's own materials. Map each GLB material name either to a metal channel (a physical material such as Iron, with its channel) or to a material borrowed from a shipped prefab (a donor prefab hash and the material's name). A metal mapped this way draws exactly like the game's metal (an Iron flask using the `MetalPanels_cast` textures matched). Anything unmapped can fall back to a fresh `Township Tale/Cheap/SimpleStandard` material with your base colour, normal map, metallic and roughness factors.

Before writing a donor mapping, dump what the donor prefab really holds. Most pickups only carry shared atlas materials, and guessed donor material names are usually wrong.

If your model will use the fallback, set real metallic and roughness values in Blender's Principled BSDF so the stated factors carry over; metal swords looked right at metallic 0, roughness 0.72 on that shader. glTF flat colours are linear and must be converted to gamma; hex tints you write by hand are already sRGB.

## 6. Export

From Blender, export glTF 2.0 with format "glTF Binary (.glb)" and embedded textures. From an FBX or OBJ source, run Blender headless with a small script that imports the file with Blender's own importer and exports it with its glTF exporter:

```powershell
blender -b --factory-startup --python convert.py -- model.fbx models/model.glb
```

Have the script print every material name (those are your mapping keys) and list any texture the source file points at that is not on disk, since those are silently left out.

## 7. Pick the number

A custom item needs its own number. Pick it inside 40000 to 63999, not a shipped prefab or Item, not claimed by another mod, and keep spare numbers reserved beside it. A number in a save is forever. Record it on the hash registry (see `reference/hash-ranges.md`).

## 8. Prove it in game

Install your loader and the item on a local server and a client, then work through these stages.

1. **Offline.** Parse every file before the game sees it, catch format errors, and make a refused value name the rule it broke.
2. **Registration.** Read the server's boot log for one line per item: its id, its number, its template, OK or refused with the reason. The client should log the same, plus any material that fell back.
3. **Spawn.** Spawn the item about 1.5 m in front of you and dump the copy: its tree, its colliders (all children colliders present), grip, renderers and impactors.
4. **Look.** Take screenshots from a few angles in daylight. For many items, render an offline contact sheet first (each item with its colliders, grab points and muzzle) and compare it with the in-game shots.
5. **Handling.** Grip with both hands, drop it, put it on the belt and in a bag, swing a tool at something and read the hit on the server log, then restart the server and rejoin holding it.
6. **Iterate.** A client dev mode that reloads the look and grab points when the file is saved saves many restarts. Colliders, hits, weight and tags need a restart of both sides.

> **Check: What only a headset shows**
>
> Hand feel, both hands, finger curl on the handle, scale up close and belt or bag poses in VR. Everything else above can be proven on a flatscreen client.

## Common problems

| What you see | Cause | Fix |
|---|---|---|
| Item is huge or tiny | exported in centimetres, or scale applied twice | model in metres; check bounds in the dump |
| Black copies around the item | inverted-hull outline mesh | delete the outline meshes |
| Parts invisible | material alpha 0 | set alpha to 1 |
| White with black edges | the fallback copied an atlased material | do not copy atlased materials; map the material |
| Mirror black | the template material's map keywords left on | clear the keywords on the fallback material |
| Far too dark | linear colour passed as gamma | convert glTF colours from linear to gamma |
| Grab point in the wrong place | handle not in the template's frame | move the model or give it an offset |
| Lights or cameras in the scene | exported the whole scene | delete them before export |

## Licences and what must stay private

A runtime-loaded item ships the model file itself to every client, so publishing it is redistributing the model. State the licence with the item, and put credits in its README or a `CREDITS.md`.

- **CC0 or your own work**: fine to publish.
- **CC-BY**: fine with credit.
- **Sketchfab Standard licence**: never in a public release. Keep it a private test.
- **Fan copies of another game's designs**: never public, whatever licence the uploader chose. If you keep such a test, neutralise its item and node names and check that no source name leaks into any file.
- **Models re-hosted without their licence files**: confirm the original licence before shipping, even when the source says CC0.

Keep out of any public release or repository: source model and author names you do not have permission to credit, and the names of community authors embedded in captured structure files. AI mesh and image tools are offline authoring aids only; nothing in the game pipeline should depend on them.

> **Quest: Quest**
>
> Runtime meshes and textures work on a headset: the Quest port of [ArmorRestored](https://github.com/Nyx12012/ArmorRestored) was verified live. A GLB reader, PNG decoding through `ImageConversion.LoadImage`, tight grip on a clone and donor materials are research only on Quest. See assets on Quest (see `quest/assets-on-quest.md`).

For the older routes (Unity AssetBundles through [SyncLib](https://github.com/MrDuckTheFifth/SyncLib), and runtime OBJ and FBX loading as CustomModelImporter did it) and why a GLB route was chosen, see the custom models and textures study (see `history/studies/custom-models-and-textures.md`).


---

# Hats and cosmetics

File: `systems/hats-and-cosmetics.md`

Wearables, the outfit stream and why custom cosmetic hashes go wrong.

Cosmetics in this game look like items but are not. A hat on your head is not a prefab, has no network entity and is never spawned: it is a number in your worn set, baked into one body mesh on every client. This page covers how cosmetics are defined, stored and streamed, drawing a cosmetic outside the customizer ([SpriggullHats](https://github.com/Nyx12012/-Client-Mod-SpriggullHats)), editing a worn set from the server, what happens when a custom hash reaches the native outfit stream, why a server cannot rely on cosmetic ownership, and the research on adding custom cosmetics. Most of the internals here come from decompile reading; what has actually run is marked.

## How a cosmetic is defined

A cosmetic is data:

- `PlayerCosmeticDefinition` is a `Purchasable` holding a pickup, a `visualPrefab` and a category;
- `CustomizationVisual` describes the visual;
- `CosmeticMeshPart` holds the parts: `Lods`, `Texture`, `Normal`, slots, a first-person flag, `CopyColorFrom` and `IsAlphaBlending`.

There is no renderer per piece. `CosmeticPacker` bakes every worn part into ONE body mesh plus a 4096 px atlas (32 px grid; shipped diffuse textures are mostly 512 to 1024 px). So you cannot find "the hat" on a player and copy it: there is only the body mesh. The pickups you handle in the customizer are local objects. Hats are `ItemCategory.HeadAccessories` (15).

The shipped textures are not colour. They are a channel-packed ramp plus a paint mask for the `Hidden/CosmeticBlit` shader (channel B marks the secondary colour zone), so a full-colour texture would need converting or a different blit. Colours are `CosmeticColor` hashes from a fixed `CosmeticPalette` (`TwoColors.CosmeticColors`), never RGB. Skin is one of 24 fixed `CosmeticSkinColor` items (slot `SkinColor` 311, fields `skinColor` and `noseColor`).

Two top hats illustrate the data: Battered Top Hat, hash 26131, sku `hat-battered-top`, and Villager Top Hat, hash 64982, sku `hat-villager-top`. Both sit in the same local Addressables bundle and share one pickup prefab. The Villager Top Hat's LOD0 is 382 vertices, all weighted to bone index 79 of 141 bindposes, Z up, between z 1.71 and 1.93.

The SKU list is the `PurchasableMap` asset in `sharedassets0.assets`, about 814 cosmetics.

To read cosmetic meshes and textures offline, UnityPy 1.25.4 opens the 608 MB cosmetics bundle in about 3 s; filter objects with `obj.peek_name()` before reading them in full. Whether a skin colour takes a palette colour through its arguments is still an open test.

## Where the worn set lives and how it streams

The server owns each player's worn set. It is stored in the player save as `PlayerSave.CosmeticData` (a `uint[]`) plus `CosmeticBytes`, and loaded by `Player.LoadCosmetics`.

When a player leaves the customizer, `CustomizationState.Sync` runs on the server: it saves, calls `WriteSave`, then `SyncCosmeticsToOthers()`, which is `syncCosmetics.SendToChunks(this)`: everyone nearby EXCEPT the wearer. `Player.OnConnected` sends every set to a joining player. On each client the body is rebuilt with `SerializeStreamAsync`, then `Clear`, then `ApplyStreamItems`. A first join goes to the customizer (`FirstJoinToCustomizationTransition`).

[TavernLib](https://github.com/ModdingTavern/TavernLib) replaces `Player.SyncCosmetics` and sends the SAVED bytes when there are more than 4. So a server mod that changes what someone wears edits the save bytes, not the wrapper object.

### The outfit byte format

`CustomizationWrapperSerializer.WriteStream` writes, and a parser of the save bytes mirrors:

1. `SerializeUnsignedInt(count)`;
2. per piece, `SerializeUnsignedInt(hash)`, then `SerializeSmallUnsignedInt(bits, 5, int.MaxValue)` for the argument length in bits;
3. the argument bits as 32-bit words through `SerializeBits(word, n)`.

The arguments carry the piece's palette colours. The reader is `new StreamReader(uint[] data, int bytes)`; the writer is `new StreamWriter(Stream.ResizeDataFunc)` followed by `AlignAndFlush()`.

```csharp
StreamReader r = new StreamReader(data, bytes);
uint count = 0;
r.SerializeUnsignedInt(ref count);

StreamWriter w = new StreamWriter(Stream.ResizeDataFunc);
// write count, then each piece: hash, bit length, argument words
int written = (int)w.AlignAndFlush();
uint[] outData = w.Data;
```

Real saved outfits round-trip byte for byte through a parser built this way.

> **Trap: An outfit edit corrupts the save**
>
> **Cause.** The `CosmeticData` setter releases the old array to a pool. If you set it before you finish reading, you read pooled memory.
>
> **Rule.** Parse first, build the new bytes, then set `CosmeticData` and `CosmeticBytes`.
>
> **Check.** Round-trip the player's own outfit with no change and compare the bytes.

## Cosmetic ownership is not a server check

On this build the server does not check which cosmetics a player owns: ownership is decided on the client.

Stock [TavernLib](https://github.com/ModdingTavern/TavernLib) restricts the customizer board to the game's default set ("Default Options"): 90 of 814. Free against total by category: Head Accessories 0 of 83, Jackets 0/85, Gloves 0/55, Belts 0/88, Arm 0/36, Eye 0/20, Ear 0/32, Neck 0/16, Shirts 5/121, Skirt 2/109, Toolbelt 1/12, Hair 18/62, Beards 6/12, Moustaches 7/16, Eyebrows 5/11, Eyelashes 2/10, Noses 7/8, Skin 24/24, Body Type 8/8.

> **Rule: Never reason from the stock free set**
>
> A rule like "free hats only" sounds safe because the free set holds 0 hats, but real players' saves hold cosmetics well outside the free set, and such a rule would refuse the hats they actually wear. Read real players' `Player.Save.CosmeticData` before designing any cosmetic rule.

> **Rule: Never gate anything on cosmetic ownership**
>
> Ownership is client-asserted, so anything a server wants to be scarce (an earned hat, a custom piece) must be enforced by a server-side check on the server's own relay. See server trust (see `hosting/server-trust.md`).

A runtime-added definition does not reach a player who has not installed your custom content.

## Hats on other things: SpriggullHats

[SpriggullHats](https://github.com/Nyx12012/-Client-Mod-SpriggullHats) puts a tiny Villager Top Hat (or the Battered Top Hat, or a plain procedural hat) on every Spriggull. It is a client-only mod: servers need nothing, and only you see the hats. The cosmetic loading and rendering is verified on a local test server.

How it draws a shipped cosmetic outside the customizer:

1. `new AddressableSession()`, then `Purchasable.Get<PlayerCosmeticDefinition>(session, hash)`. It returns a Task: poll it, time out after 30 s, and keep the session alive while you use the asset.
2. Read the definition's private `pickup` field and its `CosmeticPickup.baseMaterial`.
3. `definition.CreateDefaultArguments()` gives the default `TwoColors`.
4. Per part: `new Material(baseMaterial)`, `primary.ApplyA(m)`, `secondary.ApplyB(m)`, set `_MainTex` and `_BumpMap` from the part.
5. Draw LOD0 under `Euler(-90, 0, 0)` (the mesh is Z up), bottom-centre at the anchor, 0.13 m wide.

The resulting shader is `Custom/Cosmetics Raw`.

```csharp
session = new AddressableSession();
loading = Purchasable.Get<PlayerCosmeticDefinition>(session, hash);
CustomizationArguments[] arguments = definition.CreateDefaultArguments();
Material m = new Material(baseMaterial);
colors.Primary.ApplyA(m);
colors.Secondary.ApplyB(m);
m.SetTexture("_MainTex", meshPart.Texture);
m.SetTexture("_BumpMap", meshPart.Normal);
```

Finding the birds: `FindObjectsOfType<Alta.Intelligence.SpriggullFlail>()` every 2 s (the `Spriggull` Agent is not on the client prefab). The head bone is `skin_head_jnt` under `Body/skin_root_jnt/.../skin_neck_jnt`; it owns 809 vertices including the beak, and its ridge sits higher than the skull. The game's own inactive `Easter_Ears_01` child droops down the back and must be excluded from the anchor. The final build takes the top as the peak of the head vertices within 6 cm of the midpoint between the eye joints.

Settings are in `UserData/SpriggullHats/settings.cfg`, hot-reloaded every 2 s: `enabled`, `size`, `lift`, `forward`, `tilt`, `cosmetic` (64982, 26131 or 0 for the procedural hat), `hat`, `band`, `bone`. The first hat writes `rig.txt`, which you read to tune `lift`, `forward`, `tilt` and `bone`.

## Editing a worn set from the server

A server mod can take a piece off a player or put one on by editing the worn-set save bytes. Built, not run. The steps for a hat:

1. resolve the target `Player` and read `player.Save.CosmeticData` and `CosmeticBytes`; parse them;
2. find the head piece: `Purchasable.LoadedPurchasables[hash]` as a `PlayerCosmeticDefinition` with `Category.Type == ItemCategory.HeadAccessories`;
3. remove or insert the piece, keeping its colour words;
4. write the new bytes, set `CosmeticData` and `CosmeticBytes`, call `WriteSave`, then `SyncCosmeticsToOthers()`, and push to the wearer too by reflecting the private `syncCosmetics` field (the native sync skips the wearer).

The server cannot see an empty-air grip: grip is only networked by `ClimbingHand.Serialize` on a climb grab, so a gesture such as "take the hat off by grabbing it" needs a client mod reading `RawInput.GrabAxis` (analog 0 to 1, threshold it; legacy `Input` is dead in VR). Rules about which pieces may move must not rest on the stock free set, as above. The main open test is whether a save edit plus `SyncCosmeticsToOthers` rebuilds the body on other clients mid-session.

A local character that wears a saved outfit (built, not run) uses the matching load API: `new PlayerCharacterCustomizationManager()`, `Manager.Attach(handler)`, `Cosmetics.Clear()`, `Cosmetics.StartSession(new AddressableSession())`, then `CustomizationWrapperSerializer.LoadAsync(Cosmetics, data, bytes)`; saving uses `CustomizationWrapperSerializer.Save(player.NetworkPlayer.Customization.Cosmetics, out bytes, out data)`.

## Never put a custom hash on the native outfit stream

> **Trap: A custom cosmetic blanks or randomizes outfits**
>
> **Cause.** `ReadStreamAsync` throws "Could not load purchasable from stream" on an unknown hash. On a stock viewer, `SerializeStreamAsync` has already run `wrapper.Clear()`, so that player's outfit stays blank on their screen. On a plain server, `CustomizationState.Sync` marks the set invalid and `VerifyCustomization` RANDOMIZES the wearer. The bytes are saved, so the damage is permanent.
>
> **Rule.** Custom cosmetics never enter the native stream. Strip them client-side when the customizer syncs, send them on your own message, keep a server sidecar file, relay to modded clients only, and re-add them after each native apply (`wrapper.Clear` wipes them).
>
> **Check.** Wear one with a stock client present, then reconnect both and compare.

Stripping at the customizer sync (not in `WriteStream` in general, because presets use it) means stock viewers see the rest of the outfit and removing the mod leaves every save valid. The server speaks first on the custom message, the rule proven by [ArmorRestored](https://github.com/Nyx12012/ArmorRestored). The message number must be free: 137 is [ArmorRestored](https://github.com/Nyx12012/ArmorRestored)'s and 40 is Hydrate or Diedrate Quest's (see the message number registry (see `reference/message-numbers.md`) and custom network messages (see `server/custom-messages.md`)).

## Custom cosmetics: the research

Adding a few custom models as wearables was studied in depth (research only, nothing built, nothing run). Verdict: doable for modded clients only, with no Unity project and no save risk if the stream rule above is kept.

Injection design: copy a shipped definition and visual at runtime and swap the mesh and texture. The tables to write are `Purchasable.LoadedPurchasables`, the default set the board offers and the `PurchasableMap` `cosmeticDefinitions` and `categories`.

The obstacle is `CosmeticPacker.FillPartMap`. It bypasses every table with a raw `session.LoadAsync<Purchasable>(hash.ToString())`, which is a plain Addressables load, and one miss kills the whole bake (`partMap[...]` throws KeyNotFound). Seam candidates, all unverified: register an Addressables resource locator with your own provider, or postfix the `AddressableSession` constructor to seed only its `handleMap` with `ResourceManager.CreateCompletedOperation` (not `handles`, so nothing is released), or patch `FillPartMap`. The game's own external catalog is off (`Is_EXTERNAL_COSMETICS()` is false).

Other constraints found:

- a custom category must be in `PlayerCosmeticCategory.AllCategories` before the ownership manager is built;
- `CosmeticScrollManager.UpdateCategory` never sorts (an `AlphanumComparator` is created and unused), so custom pieces get buried at the end of a long list: sort them to the front or give them their own tab;
- textures must be converted to the ramp and mask format, or use another blit (setting `Input.DiffuseBlit` and `Hidden/Blit` are unverified options);
- face paint as a PNG on an alpha shell through the `IsAlphaBlending` path is unverified.

The fallback if the packer resists is a separate `SkinnedMeshRenderer` wired by bone names from `CustomizationHandler.RootBone`. [ArmorRestored](https://github.com/Nyx12012/ArmorRestored) proved that route on PC and on a headset (two skeletons share bone names and the ghost hands are found first, so match carefully). It loses brush paint and first-person handling. On Quest, runtime meshes are proven but an injected C# Addressables provider under IL2CPP is not; see the armour port (see `porting/case-studies/armor.md`).

Open: whether the skin item accepts a palette colour through its arguments. If it does, palette skin colours would be visible to everyone with no mod; any genuinely new colour is a new hash and therefore modded-only.

## The customizer room

The customizer is the `Cosmetic House` prefab in `sharedassets0.assets` (item board, dummy, brushes, palette, undo, randomizer, a store page manager, a cart with checkout texts, preset shelves, an exit teleporter, on a small island). `CustomizationState` instantiates it CLIENT-side, so you are always alone there. `PlayingToCustomizationTransition` overwrites `Save.Data.position` with the fixed `FinishRecustomization` spawn, so you lose your place in the world. [TavernLib](https://github.com/ModdingTavern/TavernLib) stores presets locally (`LocalGetAllCosmeticPresets`).

Game pieces a customizer mod could build on (research only): returning players where they left is a server-only position overwrite, visible to everyone; the store has its own `CurrentOnStore` concept for a rotating rack; `CosmeticPresetTrophy` and `CosmeticPresetApplier` show and apply saved outfits; and `EquipmentCustomizationRoom` plus `CharacterRigPoser` could drive a mirror dummy copying your pose. Earned unlocks must be enforced by the server, as above.

## Related pages

The hard wall on custom art is on what a server can and cannot add (see `systems/custom-content-limits.md`). Custom items with their own models are on custom objects with packs (see `systems/object-packs.md`). The general route for adding to game registries is registry injection (see `systems/registry-injection.md`).


---

# Cooking internals

File: `systems/cooking.md`

How stews, cauldrons and ingredients work underneath.

This page describes how the game's stew pot works underneath: the registry recipes live in, how a pot decides which recipe it is cooking, where effects and colour come from, what a pot remembers across a save, and which parts run on the server. Read it before you write anything that touches cooking, whether you inject recipes yourself or use [CookingLib](https://github.com/Nyx12012/CookingLib) (covered on the cooking library (see `systems/cooking-library.md`)). Drinking the result and the buff visuals are on liquids, drinks and buff visuals (see `systems/liquids-and-effects.md`).

Most facts here come from reading the decompiled game and were then checked against a running server. Where something is research only, the text says so.

## What "cooking" means in this game

There are two unrelated systems that players call cooking.

- **Stews.** Ingredients go into a cooking pot of hot water. When the pot holds enough of them it picks a recipe, swaps its contents for a stew liquid, and the stew cooks from Raw to Cooked to Burnt. This is the only recipe driven system, and everything below is about it.
- **Roasting and grilling.** A food held over heat turns into its cooked item and then its burnt item. This is a baked stage chain on the prefab (`Cookable.cookedVersion`, `Cookable.burntVersion`, driven through `HeatPoint`), not a recipe. "Custom recipes" never means roasting. You can retarget the chain (the cooking library has a roasting API for it), but there is no recipe table to add to.

The pot itself: only Cauldron Medium carries a `CookingPot` component in both the client and the server prefab lists, so any idea of "rules per pot type" is moot in the shipped game. Its default definition takes 4 ingredients and 3 garnishes. Cauldron Medium is prefab hash 45082 in a runtime prefab dump (the one that lists the `CookingPot` and `StewManager` components); use that number with `spawn` and when you match pots by `entity.Prefab.Hash`.

## The recipe registry

`StewRecipe` lives in namespace `Alta.Cooking` and subclasses `HashedGeneralValue<StewRecipe>` (namespace `Alta`), with `[HashedPath("Cooking/Stew Recipes")]`. `HashedGeneralValue<T>` is the game's lazily loaded static registry pattern:

- A private static `Dictionary<uint, T> items`, filled on first touch by `CheckItems()` through `Resources.LoadAll<T>("Cooking/Stew Recipes/")`.
- A separate lazy `itemsByName` dictionary for name lookups.
- Vanilla hashes sit in 1..65535 (`HashHelper.MaxHash`). The lookup itself has no range check, so a key above 65535 works locally.
- `OnValidate` never runs at runtime.

Every field on a recipe is private and serialized:

| Field | Type | Meaning |
|---|---|---|
| `hash` | `int` | Protected, on the non-generic `HashedGeneralValue` base, not on `StewRecipe` |
| `baseVersionHash` | `uint` | The stew entity prefab the pot swaps to when this recipe matches |
| `possibleLiquids` | `List<LiquidDefinition>` | Base liquids the recipe accepts; every vanilla recipe lists only Water |
| `stewIngredients` | `List<StewIngredientBase>` | The slots |
| `extraEffects` | `EffectDefinitionApplication[]` | Effects the recipe adds |
| `effectModifiers` | `EffectDefinitionApplication[]` | Per-effect multipliers on the total |

`EffectDefinitionApplication` has a public constructor, `new EffectDefinitionApplication(effectDef, strength)`.

`SmeltingRecipe`, `GenericCraftingRecipe` and `MouldDefinition` use the same `HashedGeneralValue` pattern, so the injection technique below also works for smelting and workbench recipes (see smelting, moulds and metals (see `systems/smelting-and-metals.md`) and crafting and recipes (see `systems/crafting-and-recipes.md`)). The general rules for adding to game registries are on registry injection (see `systems/registry-injection.md`).

> **Trap: Injecting one recipe makes the vanilla recipes disappear**
>
> **Cause.** The registry fills lazily. If you add your entry to `items` before `CheckItems()` has run, the lazy fill sees a non-empty dictionary and the vanilla assets never load.
>
> **Rule.** Touch `HashedGeneralValue<StewRecipe>.All` first, then inject.
>
> **Check.** Count the entries before and after your injection and assert the vanilla count did not change.

> **Trap: A registry breaks for good after a single lookup**
>
> **Cause.** `HashedGeneralValue<T>.Get(uint)` on a miss sets `isFail = items.Count == 0`. Called before the items have loaded, it marks the registry failed permanently.
>
> **Rule.** Never call `Item.Get` or any `Get(uint)` from early mod code. Read loaded assets instead.
>
> **Check.** A later lookup of a known vanilla hash still returns it.

## Slots and ingredients

A slot is one of two `StewIngredientBase` kinds:

- `CookableCollectionDefinition`: an explicit `List<CookableItem>`. Scores 2 per slot.
- `CookableCategoryDefinition`: a category, matched by reference (`cookable.Category == this`). Scores 1 per slot. Reuse the existing category assets; never create a new one. Enumerate their members with `CookableCategoryDefinition.AllCookableItems.Keys`.

Ingredient identity is the `CookableItem` ScriptableObject reference. To get one from an item name: `HashedGeneralValue<Item>.Get(name).GetComponent<CookableItem>()` (but see the name trap below).

Facts from a live registry dump: 7 categories, 110 cookable items, 16 base stew prefabs (later counted as 54 stew stage prefabs, one per stage per stew), 12 liquids, and every vanilla recipe has exactly 4 slots. The same dump gives the cooking setting `MinimumStewingTemperature: 80` (the stewing temperature [CookingLib](https://github.com/Nyx12012/CookingLib)'s pot rules can change). Some oddities in the shipped data:

- The vanilla Onion slot holds Potato halves.
- The Fruit, Pork, Vegetables and Garnish categories are not used by any vanilla recipe.
- Six Dais Meat items belong to no category (`Category == null`), so no category slot can ever take them. This is game data, not dump corruption.
- The Default stew can lock a pot below 4 ingredients, and the Mushroom Mix burnt stage empties the pot.

### What makes an item an ingredient

Two gates decide whether something dropped in a pot counts:

1. `CookingPot.IsCookable` is an exact type check, `GetType() == typeof(CookableItem)`. A subclass fails; this is how the game tells garnishes apart.
2. The `Cookable` `NetworkEntityBehaviour` baked into the item's prefab. This one cannot be injected.

> **Trap: Making a non-food an ingredient breaks the pot on load**
>
> **Cause.** Passing gate 1 without gate 2 throws a null reference inside `OnTriggerEnter`. On the drop path it only logs. On the load path it breaks the pot, because `LoadSetup` throws inside the same try block as `InitializeWithChildrenAsServer`.
>
> **Rule.** Do not attach a `CookableItem` to the Item itself. The working design (used by the cooking library) keeps a detached `CookableItem` per registered item and drives the dissolve from its own tick.
>
> **Check.** Put the item in a pot, restart the server, and confirm the pot loads and keeps cooking.

## How a pot picks a recipe

`StewManager.CheckForValidRecipe` calls `StewRecipe.FindStewRecipeForIngredients` once the pot holds at least `pot.Definition.MinNumberOfIngredients` items. The code default is 4. The rules, all verified live with injected recipes:

- The ingredient count must exactly equal the slot count. Not fewer, not more. A 3-slot recipe can never fire in a default pot.
- The pot's liquid must be in the recipe's `possibleLiquids`.
- Every slot must be satisfied by a distinct ingredient, assigned greedily.
- The highest score wins. An explicit collection slot (2) beats a category slot (1), so a custom recipe with explicit items can shadow a vanilla category recipe of the same size. Ties go to whichever recipe the registry enumerates first, which favours vanilla.
- Garnishes are a separate list and do not count toward the ingredient total.
- No match gives `CookingSettings.NonRecipeStewPrefab`, the "mystery stew".
- The matcher has no food check. It only compares `CookableItem` references.

A pot mid-stew holds Default Raw Stew. Non Recipe Raw Stew appears only at the lock. After the lock new ingredients are rejected, but a garnish still rebuilds the liquid (`AddGarnish` then `UpdateLiquidContainer`).

> **Trap: A custom stew recipe never fires**
>
> **Cause.** One of the matching rules failed: wrong slot count for the pot, the same ingredient needed for two slots, a base liquid that is not in `possibleLiquids`, or a tie that vanilla won.
>
> **Rule.** Slot count equals the pot's ingredient count (4 by default). Use ingredient combinations no vanilla recipe uses. In explicit slots, list both the Ripe and the Cooked spelling of a food, because the pot converts ingredients as they heat.
>
> **Check.** Cook the exact combination and read the server log, then connect a vanilla client and cook it again.

A brute force run over ingredient combinations found that pots of 4 identical items often beat real recipes: 4 cooked eggplant halves gave protection 0.64, against 0.31 for the best recipe.

## Where a stew's effects come from

`StewRecipe.GetStewEffects` builds the effect list:

1. The global stew effects (`GlobalStewEffects`, live value `Feed:3`).
2. Each ingredient's own effects (every `CookableItem` carries base effects), times the stage multiplier.
3. The base liquid's effects.
4. The recipe's `extraEffects`, times the stage multiplier.
5. Garnishes.
6. Then `effectModifiers` scale per effect.

The stage multiplier is about 0.3 at Raw, full at Cooked and nothing at Burnt. The result is baked into `new LiquidData(stew.LiquidVisualData, effects, ingredients, chunkVisuals, tint)` and written as `LiquidContent { IsCustom = true }` into the pot's `LiquidContainer`. That is the same server-authoritative custom liquid path a hand-authored potion uses, which is why vanilla clients can see and drink a stew from an injected recipe.

`CookingSettings.IsAssumingNoEffectModificationOnMissing` decides what happens to an effect that has no modifier. Its live value is `True`: a missing modifier means no modification, not zero. Read it per world rather than assuming.

Garnish values, decoded from the shipped assets:

| Garnish | Effect |
|---|---|
| Salt | damage x1.1, protection x1.05 |
| Garlic Half Cooked | +0.11 Nourish, protection x1.2, speed x1.2 |
| Garlic Full Cooked | +0.1 Nourish, protection x1.15, speed x1.15 |
| Garlic ripe | protection x1.1 |
| Garlic unripe, burnt | nothing |

Garnishes are a plain list, so duplicates stack. The four vanilla buff effects all last 900 seconds, and `strengthAffects` changes value only, so nothing (salt included) changes how long a buff lasts.

> **Trap: The server throws when a food or stew page unlocks**
>
> **Cause.** A food or stew carrying more than 3 effects. The page builder cannot hold more, and it throws on the server.
>
> **Rule.** At most 3 effects on any food or stew. A stew page shows at most 3 extra effects.
>
> **Check.** Unlock the page (or let a player drink the stew) and watch the server log.

### Effect limits on the wire

Only liquids send effects to clients, each as a 16-bit hash plus a strength clamped to plus or minus 100. There is no duration on the wire, so a recipe cannot carry a per-recipe duration. New `EffectDefinition` instances are therefore safe on the server only; a vanilla client given an unknown number logs `Missing hash` and skips it. The full list of effect names, the reason new liquid definitions fail on vanilla clients, and how durations work are on liquids, drinks and buff visuals (see `systems/liquids-and-effects.md`).

## A custom recipe borrows a look

A recipe's `baseVersionHash` must point at an existing stew entity prefab, one of the game's `*_Recipe_Raw_Stew` prefabs. A vanilla client has no asset for a prefab it never shipped, so it cannot render a new one. The practical result: a custom recipe gets genuinely new ingredients and effects, but it borrows the name and appearance of an existing stew. A new stew name or model would need a client mod, which has not been built.

A vanilla client also has no journal page for a custom recipe, because the page provider walks a client-side registry the recipe was never added to. That is cosmetic; the recipe still cooks.

> **Trap: Injected recipes break random recipe pages for vanilla clients**
>
> **Cause.** A random stew recipe page is rolled on the server: `StewRecipePageProvider.GetRandom` picks from every registered `StewRecipe`, injected ones included, and sends a 16-bit number. A client that lacks that recipe throws in `GeneratePage(null)`.
>
> **Rule.** Put a guard prefix on `StewRecipePageProvider.GetRandom` (a non-generic class) that skips your recipes. A `SerializeIngredientsList` patch is not needed; that method has no caller.
>
> **Check.** Unlock several random recipe pages on a server with injected recipes while a vanilla client is connected.

## Colour: tints and look depth colours

A stew's colour comes from two places:

- The **look**, a liquid visual borrowed from the stew prefab. A look has its own colours for the shallow surface, the depth, the rim, fresnel and foam.
- The **tint**, `LiquidData.colorTint`. For the default stew it is the base liquid's tint, and after that the stew prefab's `tintColor`.

What players see is `colorTint` times the look's `liquidColor`, per channel. The tint is written only to the shallow colour, the LOD, the bottle, pours and particles. Depth, rim, fresnel and foam stay the look's own. There are 47 looks and none is white: the brightest is Vision Cooked at (1, 0.99, 0.77), and Default Raw is a 0.749 grey. A tint can only darken.

Verified on a local test server: a bottle shows the tint, while bowls and pots show the look's untinted depth colour through it. So a strongly tinted liquid reads bright in a bottle and muddy in a pot, and a neutral look such as Default Stew Raw is the right base for dyes. On Quest the Water look's `androidLiquidColor` differs from PC; the stew looks are identical.

The seam for a per-recipe tint is a prefix on private `StewManager.CreateContentWithTint(Color)`. One ordering detail is easy to miss: the base tint is written when the first ingredient creates the default stew, then overwritten in the same coroutine step by `AddIngredient` and `UpdateLiquidContainer()`. A patch that colours the first write loses.

> **Trap: A potion or stew comes out white or nearly black**
>
> **Cause.** Colour channels are Unity floats from 0 to 1 on all four channels. A value such as (9, 170, 9) spawns without error and clamps to white on the client. Separately, a tint only darkens and is multiplied by the look, and a pot shows the look's depth colour.
>
> **Rule.** Divide the whole RGB triplet by 255, never channel by channel, and never write an alpha of 255. Give dye liquids a neutral look.
>
> **Check.** Pour the liquid into a bottle and into a bowl and compare them.

## Liquids in pots

- Pots accept any liquid type by code (`IsRejectingMoreLiquid` is a dead flag).
- A player's pour only goes into a container with a strictly lower `containerPriority`, which is prefab data.
- `FillLiquidIntoContainer(..., isForced: true)` skips `CanAddTo`, but the target must be empty or hold the same content.
- The pot's base liquid is saved (32 bits) and never synced. All 15 vanilla stews accept only Water (44872).

> **Trap: A pot filled from a custom liquid gets stuck**
>
> **Cause.** A custom (by value) liquid has a null `Liquid`. The only caller of `SetBaseLiquid` passes `ContainedLiquid.Liquid`, so the base stays null, and the first ingredient's `CreateDefaultStew` dereferences it.
>
> **Rule.** Postfix private `CookingPot.StartWarmingUpStage(bool)` and set `stewLiquidBase` to a server-only `LiquidDefinition` numbered like Water 44872, so the pot's save reloads as Water. Do not patch `SetBaseLiquid` itself: its body is 18 bytes of IL, inside Mono's 20-byte inlining limit, so a patch may never run.
>
> **Check.** Fill a pot from your liquid, add four ingredients, and confirm it stews.

## What a pot remembers

Very little:

- Vanilla `CookingPot.Load` is written backwards (`data.currentStage = currentStage`), so a reloaded pot always starts at Preparation.
- `currentRecipe` is transient. Nothing recipe shaped survives a restart except the baked liquid.
- A chunk unload (everyone walks away) is a save, a destroy and a reload, so pots forget their recipe far more often than at restarts.
- `StewManager.Load` throws on a cookable that no longer exists, and that pot fails to load.

> **Trap: Pots forget their stew**
>
> **Cause.** The backwards stage restore and the transient recipe, triggered by every chunk unload as well as by restarts.
>
> **Rule.** Do not assume a pot keeps a recipe. If you need it, restore it yourself on load. The cooking library does this for every pot holding a stew, vanilla stews too.
>
> **Check.** Start a stew, walk far enough away for the chunk to unload, come back, and look at the stage and colour.

A mod cannot add a saved component: the saving system scans only the game's assembly. Carry state in a structure the game already saves, such as a Tag marker effect inside a liquid.

## What runs on the server

Recipe matching, effect math, the stew liquid, pot state and the random recipe page roll are all server side. That is why injected recipes work for completely unmodded clients, verified live in mid 2026 with a real pot: the ingredients were decoded correctly and drinking applied stat changes matching the authored effects.

What needs a client mod: a new stew name or model, journal pages for new recipes, new liquid definitions, and new effect subclasses. The buff glow is drawn only on clients.

The game never awards cooking experience. `ProgressionSettings.GainStewingExperience` has no caller, the Cooking skill tree ships disabled with 0 slots, and `GainExperience` drops XP for a disabled tree. The server's `CookingXPX` in `ServerConfiguration.json` is the native multiplier, should a mod ever wire the call. See skills and progression (see `systems/skills-and-progression.md`) for what the Cooking path offers a custom tree.

## Names: copy them from a live dump

> **Trap: A correctly named item, look or effect is not found**
>
> **Cause.** `HashedGeneralValue<T>.Get(string)` strips spaces but never lowercases its input, while its internal dictionary is keyed lowercase. `PrefabManager.GetPrefab(string)` has the mirror bug: it lowercases its own names but not yours. And the game's own asset spelling can be wrong: the luminosity effect is `Luminosiy indirect effect`, missing a "t".
>
> **Rule.** Build your own normalised dictionary (lowercase, strip spaces, underscores, dashes and apostrophes) by enumerating `.All` and `PrefabManager.AllPrefabs`. `AllPrefabs` is empty until `PrefabManager.PrepareSpawnSetups()` has run once. Copy every name from a live dump, never from decompiled code or memory.
>
> **Check.** Look the same name up in two casings and get the same object.

An asset's display name is data, not code. The decompile tells you the C# structure; only a dump of the running game tells you the strings. A dump stamps a time but not the game build, so record the build string yourself (it is in the client's `unity-log.csv`). More naming rules are on item naming (see `server/item-names.md`).

## Injecting recipes yourself or using the library

If you inject recipes yourself, a few choices work well. Give injected recipes hashes above 65535: the recipe's own hash never crosses the wire, so collisions only matter locally. Let a recipe name its look as a vanilla recipe name, a stew prefab name or a raw hash, and a slot as one item, a list of items or a vanilla category. Start in an announce-only mode that reports matches without changing any pot. And write a dump command early that lists every recipe, category, cookable, effect and liquid with exact names, plus the live `CookingSettings`, so every name in your data is copied from it.

The public route is [CookingLib](https://github.com/Nyx12012/CookingLib), which wraps every seam on this page (the page guard, the null base fix, the tint seam, the pot reload fix, detached cookables) behind a small API. Start with the cooking library (see `systems/cooking-library.md`).

## Related pages

- The cooking library (see `systems/cooking-library.md`): the API, examples and versions.
- Liquids, drinks and buff visuals (see `systems/liquids-and-effects.md`): the drink path, effect names and wire limits.
- Fishing, food and survival (see `systems/fishing-food-survival.md`): food items, thirst and eating anything.
- Books, pages and info boards (see `systems/books-and-boards.md`): recipe pages and the page providers.
- Save strings (see `systems/save-strings.md`): hand-authored potions on the same custom liquid path.


---

# The cooking library

File: `systems/cooking-library.md`

Recipes as an API: adding stews and liquids from a mod.

[CookingLib](https://github.com/Nyx12012/CookingLib) is a public [MelonLoader](https://github.com/LavaGang/MelonLoader) library by Shadow that turns the game's stew pot into an API. Other mods call it to add liquids, effects, stew recipes, infusions, stew ingredients made from non-food items, foods, roasting rules and pot rules, to change the game's own recipes, ingredients, garnishes, stews, foods and liquids, and to hear when players cook, drink and eat. On its own it adds no content, with one exception: it keeps stews in pots across restarts.

This page is the reference for using it: install, who needs what, the registration hooks, every API class with its spec fields and limits, a complete example, how to prove it worked, versions, the Quest build, and two related mods. How the pot works underneath is on cooking internals (see `systems/cooking.md`); drinking and effect durations are on liquids, drinks and buff visuals (see `systems/liquids-and-effects.md`).

## Install and who needs it

It is one DLL for both sides (client code lives in its own folder inside the same assembly). Put `CookingLib.dll` in the server's `Mods` folder; keep `CookingLib.xml` next to it when you build against it, for tooltips. Players need it only for some kinds of content:

| A mod adds | Server needs | Players need |
|---|---|---|
| Server-only liquids and effects, stew recipes, infusions, cookables, pot rules, roasting rules, stew stage changes | [CookingLib](https://github.com/Nyx12012/CookingLib) and the mod | nothing, vanilla players can join |
| Items made edible | [CookingLib](https://github.com/Nyx12012/CookingLib) and the mod | nothing; with both they also hear the crunch |
| Shared liquids and shared effects | [CookingLib](https://github.com/Nyx12012/CookingLib) and the mod | [CookingLib](https://github.com/Nyx12012/CookingLib) and the mod |
| Shared recipes | [CookingLib](https://github.com/Nyx12012/CookingLib) and the mod | nothing while `SharedRecipePages` is off; with it on, [CookingLib](https://github.com/Nyx12012/CookingLib) and the mod |
| Changes to game recipes, ingredients, garnishes, foods and liquids | [CookingLib](https://github.com/Nyx12012/CookingLib) and the mod | nothing; with both they also see the new journal pages |

The design rule behind the table: anything that reaches a client only as a liquid's value (colour, look number, effect numbers) is server-only safe, and anything that needs a new definition on the client needs the mod there. The reasons are on liquids, drinks and buff visuals (see `systems/liquids-and-effects.md`).

## Registration hooks

Subscribe in `OnInitializeMelon`. There are three events on `CookingLib.Main`:

- `Main.PreSetup`: register effects here, and only here. Liquids and pages are built at `Setup`, so effects must exist first.
- `Main.Setup`: everything else (liquids, recipes, cookables, edibles, roasting, infusions, game changes).
- `Main.PostSetup`: fires once every mod has registered. Read `Liquids.All` after this.

Registering never throws. Each call returns an object with an `Error`; check it, or read `cookinglib status`. Ids are written `author.thing` and must never be renamed once a world has used them.

## A complete example

A server-only mod that turns Iron Ore into a stew ingredient and adds a 4-slot ore stew that gives a 5-minute protection buff. Vanilla players can join, cook and drink it.

```csharp
using System.Collections.Generic;
using CookingLib;
using MelonLoader;

[assembly: MelonInfo(typeof(OreStew.Mod), "OreStew", "1.0.0", "you")]
[assembly: MelonGame("Alta", "A Township Tale")]

namespace OreStew
{
    public class Mod : MelonMod
    {
        public override void OnInitializeMelon()
        {
            CookingLib.Main.PreSetup += () => Effects.RegisterServerOnly(new CustomEffectSpec
                { Id = "you.ironskin", Template = "Damage Protection Indirect effect", Seconds = 300 });
            CookingLib.Main.Setup += Setup;
        }

        static void Setup()
        {
            Cookables.Register(new CookableSpec { Id = "you.ironore", Item = "Iron Ore",
                Effects = new List<EffectSpec> { new EffectSpec { Effect = "Damage", Strength = 0.5f } },
                Chunk = "MushroomBrown Burnt Chunk Visual", SoakSeconds = 2f });

            StewRecipes.Register(new StewRecipeSpec
            {
                Id = "you.orestew",
                Look = "Vegetable Ragu",
                Slots =
                {
                    new SlotSpec { Items = { "Iron Ore" } },
                    new SlotSpec { Items = { "Iron Ore" } },
                    new SlotSpec { Items = { "Carrot Full Ripe", "Carrot Full Cooked" } },
                    new SlotSpec { Category = "Vegetables Category" }
                },
                ExtraEffects = { new EffectSpec { Effect = "you.ironskin", Strength = 1f } },
                Shade = "#8A5A2B"
            });
        }
    }
}
```

Points worth copying: exactly 4 slots (the pot's ingredient count), both spellings of the carrot, a `Look` borrowed from a vanilla recipe, and gentle strengths (the game's own potions use about 2).

## Liquids

- `Liquids.RegisterServerOnly(spec)`: a liquid only the server knows. Players receive it by value, so vanilla players see and drink it. It can be a stew base.
- `Liquids.RegisterShared(number, spec)`: a real `LiquidDefinition` under a number from 1 to 65535 that no other mod uses. The server and every player need [CookingLib](https://github.com/Nyx12012/CookingLib) and your mod, and both sides must register it.
- `Liquids.Fill(container, id, amount)`: pours into an empty container or one holding the same liquid. Server only.
- `Liquids.Find(container.ContainedLiquid)`: the registered liquid a container holds, or null (null for vanilla liquids and stews). Server-only liquids match by value, so this still works after a restart.
- `Liquids.Identify(...)`: returns a `LiquidInfo` whose `Kind` is `Vanilla`, `Shared`, `ServerOnly`, `Stew` or `Custom`. For a stew it also gives `Recipe`, `Stage` and `Ingredients`, but only until the stew goes through a save; after that it is a `Stew` with no name, as the game itself forgets it.
- `Liquids.All` includes refused liquids; skip any with an `Error`.

`LiquidSpec` fields: `Id`, `Name`, `Look` (a liquid visual name such as `Water Liquid Visual Data` or `Default Stew Raw Liquid Visual Data`), `Color` (default white) or `Shade`, `Effects`, `Chunks`, `ConsumableThroughSkin` (default false), `SplashStrength` (default 1), `ColorsStews`, `CountsAsWater`, and `Thirst`.

Server-only liquids add an internal entry named `cookinglib <id>` with a number above 65535 to the game's liquid list, so a pot can save a server-only base across a restart. Skip those entries if you walk that list. `LibLiquid.Definition` is null for server-only liquids (a breaking change in 0.2): key them by `Id`.

`LiquidSpec.Thirst` (a nullable float, minus 100 to 100, where 100 is a full thirst bar) is only stored. It exists for thirst mods such as Hydrate or Diedrate Quest; the field was contributed by that mod's author, TheRavenSeb. See liquids, drinks and buff visuals (see `systems/liquids-and-effects.md`) for how a thirst mod reads it.

## Effects

Effects are named by number, then exact game name, then alias. The aliases are stable in every later version:

| Alias | Game effect (number) |
|---|---|
| Speed | Speed Indirect Effect (6764) |
| Damage | Damage Indirect effect (654) |
| Protection, Damage Protection | Damage Protection Indirect effect (64858) |
| Glow, Luminosity, Luminosity Indirect Effect | Luminosiy indirect effect (65294) |
| Heal | Heal (48456) |
| Feed | Feed (3280) |
| Nourish | Nourish (20046) |
| Poison | Poison over Time (29250) |
| Reveal | Reveal Effect (62720) |
| TeleportHome | Teleport Home (44252) |
| TeleportRespawn | Teleport Original Respawn (27214) |

A name that matches nothing is refused with up to 3 close names, or every name when there are 20 or fewer.

`EffectSpec` (an effect applied at a strength) takes `Effect`, `Strength` (minus 100 to 100; players see at most 100, the server applies the full value), and two timing knobs:

- `OverSeconds` (1 to 3600): gives Heal or Nourish out over that many seconds instead of at once. Only on liquids, foods and game liquids; stews refuse it, because a stew applies everything at once.
- `Seconds` (1 to 86400) on a buff: makes a server-only copy of that buff with that length instead of the vanilla 900 seconds. The same buff and length always give the same copy, so stews add them up. Shared liquids cannot use it.

Heal, Feed and Nourish are instant. Speed, Damage, Damage Protection and Luminosity are buffs: strength sets the size, not the length, each sip starts a new buff, and buffs on the same stat add up. Death ends every buff; a running buff survives logout and restart.

### New effects

`Effects.RegisterServerOnly(CustomEffectSpec)` and `Effects.RegisterShared(number, spec)`, from `PreSetup` only:

| Kind | Spec | What it does |
|---|---|---|
| Buff | `Template` a game buff, then `Stat`, `BaseValue`, `Seconds` | adds to a stat for a while |
| Change | `Template` a stat change such as `Heal`, then `Stat` | adds its strength to a stat at once |
| Teleport | `Template` a teleport such as `TeleportHome`, then `Destination`, `Chance` | sends the player to a spawn area; strength is the chance |
| Tag | `Template = "Inate"` | does nothing; drink and eat events can look for it |
| Code | `Handler = hit => ...` alone | runs your code on the server |

Fields left null keep the template's. A code effect's handler runs from the next frame, once per sip, bite or splash, with one frame's hits on one player merged (`Strength` is their sum, `Hits` the count). A handler that throws is logged and the game carries on. Data effects copy a game effect with `Object.Instantiate`, because a fresh `CreateInstance` has a null curve that throws. `Glyph` names a game glyph; an effect on a journal page needs one.

How the numbers work:

- Server-only effects get numbers that are multiples of 65536. On the 16-bit wire they mask to 0, which clients read as "no effect" with no log line, and a filter on `LiquidData.SerializeEffectsArray` removes them from what clients receive anyway.
- Shared effects take 1 to 65535; pick from 50000 to 59999. Players without the mod log one `Missing hash` error each time a liquid carrying it reaches them, and play on.
- Saves keep effect numbers forever. The server books them in `UserData\CookingLib-effects.txt` and stands an empty placeholder (a new `InateEffect`) in for any effect whose mod is gone, so saved liquids drink as nothing instead of breaking. Put the mod back and they work again.

Refused: a buff that scales its length by strength, a buff on a stat that is not plain at no buff, a server-only change to fullness (players judge fullness with their own copy; use Feed), and anything registered after `PreSetup`. `cookinglib stats <player>` shows each stat with its buffs and time left. Verified live.

## Stew recipes

`StewRecipes.Register(StewRecipeSpec)` adds a recipe. Fields: `Id`, `Look` (a vanilla recipe or stew prefab name to borrow), `Slots` (`SlotSpec` with `Items`, `Category` or `Glyph`), `BaseLiquids` (registered or vanilla liquids; starts as Water, assign a new list to replace), `ExtraEffects`, `EffectModifiers`, `Tint` or `Shade`, `ResultLiquid` (the pot holds a liquid instead of the stew), `StageResults` (per `StewStage`: Raw, Cooked, Burnt; an empty string keeps the stew at that stage), and `IgnoresDyes`.

- Extra effects scale with the stage: about 0.3 at Raw, full at Cooked, nothing at Burnt. An `EffectModifiers` entry multiplies the stew's whole total for that effect, scaled by stage the same way.
- Recipe numbers are an FNV hash of the id, in 65536 to `int.MaxValue`.
- Server-only recipes never appear on recipe pages. Recipes refuse to build if the page guard patch failed to apply.
- A recipe whose slot count differs from the pot's ingredient count still registers; the log and `status` say no pot can normally make it.
- `StageResults = { { StewStage.Burnt, "you.ash" } }` keeps the stew at Raw and Cooked and turns it into `you.ash` when it burns.

### Shared recipes and journal pages

`StewRecipes.RegisterShared(number, spec)` adds a recipe that can have a journal page. Register it on the server and on players' machines with the same number and spec. The number (1 to 65535, pick from 64000 to 65535) is yours forever in every world it runs in: unlocked pages and papers on the ground keep it.

The page only shows when the server sets this in `UserData\MelonPreferences.cfg`, read at boot:

```
[CookingLib]
SharedRecipePages = true
```

Off (the default), the recipe cooks like a server-only one and vanilla players can join. On, the page drops as loot and is listed in the Stewing Recipes book, and every player needs [CookingLib](https://github.com/Nyx12012/CookingLib) and your mod; a vanilla player who finds the page sees a blank sheet and logs errors, though their stews still cook. Treat turning it on as one way for a world. A page holds 4 slots and 3 effects (extras and modifiers together), and every effect needs a glyph. `StewRecipes.UnlockPage(id)` or `cookinglib unlock <id>` unlocks a page for the whole world; it can reply `unlock failed` while the world's pages are still loading.

## Any item as a stew ingredient

`Cookables.Register(CookableSpec)` makes a non-food item into a stew ingredient, server only. Fields: `Id`, `Item`, `Effects`, `Chunk`, `Category`, `SoakSeconds` (0 to 60), `Materials` (physical material names from the dump, so only those dissolve, such as oak wedges), `PushOutWhenLocked` (default true). Call it from `Setup`.

The item dissolves once it has rested `SoakSeconds` in liquid hot enough to stew with nobody holding it. Verified: ore sinks and dissolves; `SoakSeconds` 2 matches a carrot at about 3.6 seconds; a wedge floats and lies across the top and only stews if lowered into the pot's middle (a 0.15 m sphere where the game checks for ingredients). A pot keeps its cookables across a restart and an area unloading.

Refused: a food or garnish (use `VanillaIngredients.Modify`), an item with no pickup or networked body at its root, an item that holds others, a crafting part, and anything registered after the world is up.

## Infusions

`Infusions.Register(InfusionSpec { Id, Item, InputLiquids, OutputLiquid, ConsumeItem })`: an item dropped into a liquid turns the whole container into another liquid. `InputLiquids` starts as Water (assign a new list to replace it) and `ConsumeItem` defaults to true. Coal into water making black dye was verified live. Endless sources (the Concoction Crate, prefab 23304, flagged `isInfiniteSource`) and rivers and lakes (`StaticLiquidContainer`, whose `SetContent` does nothing) are skipped; 0.1.0 silently ate the item on a river, and a crate it converted keeps its new liquid because the content is saved. An infusion in a pot with no ingredients changes the pot's base too.

## Dyes and colour

- `ColorsStews` on a liquid makes every stew cooked on it take the liquid's colour at every stage, replacing a recipe's `Tint` unless the recipe sets `IgnoresDyes`. A `ResultLiquid` is never recoloured.
- `CountsAsWater` lets the game's Water recipes match a pot of that liquid.
- `Shade` takes the colour players should see (`#RRGGBB` or a name such as `teal`) and works out the tint from the look. With no `Look` it picks Default Stew Raw, or a brighter look when the colour needs one. On recipes it is worked out per stage, so a stew keeps one colour from Raw to Burnt as far as each look allows.
- `Colors.Parse` (Unity's `ColorUtility.TryParseHtmlString`), `Colors.OfLook`, `Colors.OfLiquid`, and console `cookinglib color <colour> [look]`.
- Use `Shade` or `Color`/`Tint`, not both. Colours are 0 to 1 per channel.

Verified on a local test server: a bottle shows the tint, a bowl or pot shows the look's untinted depth colour through it. [DyeingAPI](https://github.com/CG-Nik/DyeingAPI) v7 by CG-Nik is reported to match custom liquids by colour, stews included (research only). Which colour an item takes when dipped into a stew recoloured by a [CookingLib](https://github.com/Nyx12012/CookingLib) dye has not been tested; the README asks for reports.

## Pot rules

`PotRules.Set(PotRulesSpec)` changes every cooking pot, server only, not saved, applied again each start. `PotRules.Remove(id)` restores the game's values.

| Field | Game | Allowed | What it does |
|---|---|---|---|
| `Ingredients` | 4 | 1 to 16 | how many ingredients lock a pot and pick its stew |
| `Garnishes` | 3 | 0 to 16 | how many garnishes a stew takes |
| `StewingTemperature` | 80 | above 23, below 100 | how hot water and ingredients must be |
| `GlobalEffects` | Feed 3 | game effects, no `OverSeconds` | effects every stew gets; empty gives none |
| `NoRecipeStew` | Non Recipe Raw Stew | a Raw stew prefab, not the default stew | the stew a pot locks on with no match |
| `RejectionForce` | 300 | 0 to 1000 | push on an ingredient dropped into a locked pot |

Any `Ingredients` other than 4 stops every game recipe, since all have 4 slots. Water sits at air temperature (about 23), so a pot set lower stews with no fire. Vanilla players still hear boiling start at 80. Feed decides who can drink a stew: a player it would overfill is refused, and `status` prints the most Feed a full pot can carry. The default stew is refused as `NoRecipeStew` because a pot locked on it would take ingredients again after a reload. Whether an ingredient rests in a locked pot at `RejectionForce` 0 is untested, and with a raised ingredient count the first stew may cook before the last ingredient goes in.

## Pots after a restart

With [CookingLib](https://github.com/Nyx12012/CookingLib) on the server, every pot holding a stew resumes where it was, vanilla stews too: colour, effects, recipe or result liquid, and the lock come back, and it keeps cooking. A pot short of ingredients keeps the ones it has. `StewEvents.StageChanged` fires for later stages; `Made` does not fire for the reload. A pot whose base liquid's mod was removed carries on with Water. Players need nothing.

## Changing the game's own cooking

Each of these has `Revert(id)`, saves nothing, and is claim based: when two mods change the same thing, the first wins, the same value agrees, and a different value is refused whole with an `Error` naming the mod that holds it.

- `VanillaRecipes.Modify(VanillaRecipeSpec { Id, Recipe, ExtraEffects, EffectModifiers, Tint, IgnoresDyes, ResultLiquid, BaseLiquids, StageResults })` and `VanillaRecipes.Disable(id, recipe)`. Effects are written as given, with no added x1 modifier.
- `VanillaIngredients.Modify(IngredientSpec { Id, Item, Effects, Chunk, Category })`: what a game food adds to a stew. Eating it raw is unchanged. `""` clears `Chunk` or `Category`.
- `VanillaGarnishes.Modify(GarnishSpec { Id, Item, Effects, Multipliers, Chunk })`: Salt or a Garlic stage. Multipliers are 0 to 10 each and stack per garnish, so two Salts at Protection x2 give x4.
- `VanillaStews.Modify(StewSpec { Id, Stew, Ingredients, BaseLiquid, Extras, Tint, Shade })`: one stew stage prefab (there are 54, such as `Pumpkin Recipe Cooked Stew`). Multipliers 0 to 10.
- `VanillaLiquids.Modify(VanillaLiquidSpec)`: effects of a game liquid such as Health Potion. Applies right after `PostSetup`; later calls are refused. Water is refused unless `AllowWater` is set.
- `Edibles.Register(EdibleSpec { Id, Item, Effects, LikeFood, Bites, BiteSeconds })`: changes a game food, or makes a non-food edible. `Bites` 1 to 20, `BiteSeconds` 0.05 to 10. `Edibles.CanEat` is a server gate asked before anyone eats anything; return false to refuse (the item crunches and stays). A made-edible item stays edible until restart even after `Revert`.

Changes that touch journal pages (recipe extras and modifiers, ingredient effects, garnish effects, food effects) are set from `Setup` on the server and on players' machines. Recipe extras and modifiers, ingredient effects and garnish effects are refused after `Setup`; a change to a game food made later applies at once, and books show its old food page until they reload. Vanilla players get the new values but the game's own pages. Feed stays the game's on foods and game liquids, because a vanilla client judges fullness from its own copy; raise Nourish instead. Feed may change on stews, since stews reach players by value. A page shows 3 effects; more is refused.

## Roasting

`Roasting.Register(RoastingSpec { Id, Item, CookedInto, BurntInto, CookSpeed, BurnSpeed })`, server only. `CookedInto` and `BurntInto` take any prefab with a `Pickup`, or `Roasting.Nothing` to make the item vanish. Speeds are 0 to 100 (4 is four times as fast, 0 never). If the swap fails, the rule turns off and the item roasts as in the game. Roasting at a rule's speed was only seen at forge heat; campfire behaviour is unconfirmed.

## Events

All server only, read-only copies, handlers run on the main thread from the next frame, and a throwing handler is logged while the others still run.

- `StewEvents.Made`: a pot locked its stew. `Outcome` is `Recipe`, `NoRecipe` or `Unfinished`; also `IsRecheck`, `Recipe`, `BaseLiquid`, `StewLook`, `Content`, `Ingredients`, `Garnishes`, `AddedBy`, `Cooks`, `CarriedOver`, `PotId`, `Position`, `IsAwardingExperienceStage`.
- `StewEvents.StageChanged`: `Cooked`, `Burnt` or `BurntAway`.
- `Drinks.Drank`: `Units`, `MouthSize`, `Liquid`, `UserId`, `UserName`. The game applies effects once per drink whatever `Units` is.
- `Drinks.Ate`: `Item`, `Effects`, `Edible`.
- `Drinks.CanDrink`: a gate. Return false and a pour spills, a cup at the lips stays full. Unlike the events it runs at once, for every particle of a pour, so keep it quick.
- `StewEvents.Error` and `Drinks.Error` say why events are off (on players' machines they always are).
- `Roasting.Roasted`: every roast, the game's too, never stews. `LastHolder` is not proof that player lit the fire.

`Cooks` and `IsAwardingExperienceStage` are exactly the inputs the game's unwired `GainStewingExperience` takes, for a skills mod that wants cooking XP. [CookingLib](https://github.com/Nyx12012/CookingLib) itself adds no XP knob.

## Console and proving it worked

- `cookinglib status`: what registered, what was refused and why, pot rules, roasting rules, shared pages, game changes with the value each replaced, pots resumed, and whether events and dyes are on. Read this first after every change.
- `cookinglib dump`: writes `UserData\CookingLib-dump.txt` with every name the specs accept. Copy names from here.
- `cookinglib foods` writes live values to `UserData\CookingLib-foods.tsv`; `cookinglib foods mix <stage> <item>, ... [+ <garnish>, ...]` runs the game's stew math on Water.
- `cookinglib pots`, `cookinglib unlock <id>`, `cookinglib stats <player>`, `cookinglib color`.

> **Check: Prove a new recipe**
>
> 1. Start the server, run `cookinglib status`, and confirm your ids registered with no `Error`.
> 2. Cook the exact combination in a real pot and look for the `Made` outcome `Recipe` (log it from `StewEvents.Made`).
> 3. Drink it and check `cookinglib stats <player>` for the buff and its time left.
> 4. Restart the server mid-stew and confirm the pot resumes with its colour.
> 5. Join with a vanilla client and repeat steps 2 and 3. A flatscreen client is enough for server-only content.

> **Trap: Uninstalling CookingLib breaks pots that hold a cookable**
>
> **Cause.** The detached ingredient only exists while the library runs; a pot saving a removed cookable fails its next save.
>
> **Rule.** Empty pots that hold cookables before removing [CookingLib](https://github.com/Nyx12012/CookingLib). Removing it also leaves a pot holding a server-only base stuck until emptied, and removing a mod with shared pages turns its papers into Wooden Bag pages at the next save, for good.
>
> **Check.** `cookinglib pots` lists every loaded pot with its ingredients.

## Versions

| Version | Status | What it added |
|---|---|---|
| 0.1.0 | verified live | liquids, recipes, infusions |
| 0.2.0 | built, not run as its own release; its features are verified with 0.2.1 | pot reload, pot rules, game recipe, ingredient, food and liquid changes, roasting, shared recipes and pages, events, `Identify`, `OverSeconds`, dyes, aliases, claims |
| 0.2.1 | verified on a local test server | garnish and stew stage changes, `NoRecipeStew`, `RejectionForce` |
| 0.3.0 | released (tag `V0.3.0`); verified on a local test server | new effects, effect booking, `Seconds`, cookables, non-food edibles, `CanEat`, `StageResults`, `Shade` and `Colors` |

Known untested areas: two players adding to one stew, how colours feel in a headset, and Quest players on a [CookingLib](https://github.com/Nyx12012/CookingLib) server. Building from source is `dotnet build` against the game's Managed DLLs.

Implementation notes for the curious, all on the server: a guard prefix on `StewRecipePageProvider.GetRandom`; a postfix on `CookingPot.InitializeAsServer` that subscribes to the pot volume's `IngredientAdded` event; a prefix and postfix on `StewManager`'s `ISavable<..>.Load`; one `AddPage(int, uint)` prefix for page providers 6 (ingredient) and 5 (edible); and an `OnUpdate` tick that converts cookables by calling the game's own `StartStewing`, `CheckForRecipe`, `UpdateLiquidContainer` and `FadeOutEntity`. The game's `ISavable<T>` interface has no namespace: a type-name lookup under `Alta.Saving` returns null, so look it up as a global-namespace type.

Three more seams, from the library's current public source (0.3.0): pot resume is a prefix (`PotReloadPatch`) on the game's private `CookingPot.LoadAtCurrentStage`, which restores the base, recipe and lock before the game reloads the stage; roasting rules (`RoastPatch`) are a prefix on `Cookable.InitializeAsServer(SpawnData)` for the speeds and a prefix plus postfix on the private `Cookable.SpawnCookedVersion` and `Cookable.SwapToBurntVersion` for the swaps, with a finalizer on both that unhooks the swap and, when the original throws on a swap a rule controls, reports the failure instead of rethrowing; and a code effect is an internal sealed `CookingLibEffect : EffectDefinition` whose override of the abstract `Apply(EffectHandler, float)` only queues the hit for your handler. The eat patch reads `__runOriginal` in a postfix so it skips meals another prefix cancelled; that Harmony parameter works in a postfix on the game's Mono build (verified on a local test server).

## The Quest build

[CookingLib](https://github.com/Nyx12012/CookingLib) has no released Quest build; [CookingLIb_Quest](https://github.com/TheRavenSeb/CookingLIb_Quest) by TheRavenSeb is a Quest port with public source and no release. A headset only ever needs the client half of a library like this one (the Quest is never a server, so server calls are inert, as on a PC client), and that half carries shared liquids, shared effects, recipe pages and foods. How to write it so it runs under IL2CPP:

- Use no Harmony and never construct a game type. Clone Water 44872 for a shared liquid, copy effects with `existing.Copy()`, clone a game `StewRecipe` and `CookableCollectionDefinition` for a page, and make code effects as copies of Inate 22728.
- Run setup at `OnLateInitializeMelon`, with a fallback at frame 300.
- Keep the public surface identical to the PC DLL member for member, and check it with a [Mono.Cecil](https://github.com/jbevain/cecil) diff, so mods written against the PC library compile for Quest unchanged.
- `Item.GetComponent` is not Unity's on Quest, and `ColorUtility.ToHtmlStringRGB` has no code there.

A PC twin, the same port source built for PC, lets you test the logic on a PC server before you check it on a headset (see the porting toolkit (see `porting/toolkit.md`)).

## Related mods

### SteadyCauldron

[SteadyCauldron](https://github.com/Nyx12012/-Server-Mod-SteadyCauldron) by Shadow, from an idea and concept art by Hazy, makes a set-down cauldron stand upright and stay put, server only, with no Harmony. Every 2 seconds it scans root entities whose `Prefab.Hash` is in its `items` list (`UserData\SteadyCauldron.txt`, default 45082, the Cauldron Medium prefab; the README calls these item hashes). When a pot is released at or below the throw speed (4), or has rested 0.5 seconds, it raycasts down from 3 cm above the bottom (so ingredients inside never count as ground), stands the pot upright with `Quaternion.FromToRotation(t.up, Vector3.up)`, sets the bottom 5 mm above ground, and sets the synced `Rigidbody.isKinematic`. It then calls `WakeUp()` every frame for 4 seconds so the flag keeps being sent.

Why 4 seconds: the releasing player's game ignores the server for about 1 second (`LerpAuthorityFromClient(-0.1f, 10f)` in `Pickup.FinishInteraction`), so they may see a wobble and then the pot pop upright. `NetworkRigidbody` sends and saves `isKinematic`, and `PrepareForWrite` resends on a flip; clients apply it only when `lerp > 0`. `Pickup.Interact` clears kinematic on grab, and `MultiHandPickup.Interact` keeps a frozen two-hand item frozen while only one hand holds it, so two hands lift it.

Verified live on the build before 1.0.0: twelve snaps all onto terrain, an upside-down pot (tilt 176 degrees) stood upright, a thrown pot froze once at rest. 1.0.0 only tidied a log line and has not been run live itself. Restart persistence follows from the game saving `isKinematic` but was not separately checked, and a pot over a fire while frozen is untested. The planting ghost outline a player might expect is client side; a server mod cannot draw it. The freeze technique is covered with fixtures on containers, fixtures and teleporters (see `systems/containers-and-fixtures.md`).

### Easycook

[Easycook](https://github.com/calebv2/Cooking-made-easy) by VMan turns raw food into cooked food in the smelter. It registers one `SmeltingRecipe` per cookable (the raw prefab to its `cookedVersion` prefab, one to one) into every `SmelterUpgrades`, adds the raw items to [CustomRecipesAPI](https://github.com/CG-Nik/CustomRecipesAPI)'s list of smelter inputs, and postfixes `Smelter.Initialize` to widen the forge's output dock filters.

Two general facts about smelter cooking. By the game's code, smelting runs on the server only: `Smelter.CheckSmelt` returns unless on the server, the smelter sends players only icon and effect state, no `SmeltingRecipe` ever reaches a client, and the ore and fuel docks are drop-in only (`AutomaticDockArea`, which checks the server's filter). So a mod that only adds smelting recipes and widens those docks should need nothing on the client. This is research only; the one-step test is a vanilla client dropping raw food and coal into the hopper. And keep smelting recipe hashes below 2^31: smelting, moulds and metals (see `systems/smelting-and-metals.md`) explains how a larger one can lose a mid-smelt save.


---

# Liquids, drinks and buff visuals

File: `systems/liquids-and-effects.md`

What happens when a player drinks, and how effects are shown.

This page follows a liquid from a container into a player's mouth: how the game moves it, where the effects are applied, what a liquid looks like on the network, how long effects last, what the three teleport effects can and cannot do, and how the buff glow is drawn. It ends with thirst and hunger, the main consumers of the drink path. Stews are liquids too; how a pot makes one is on cooking internals (see `systems/cooking.md`), and the API that wraps all of this is on the cooking library (see `systems/cooking-library.md`). The stat model the effects act on is on stats, health and buffs (see `server/stats-health-buffs.md`).

## The drink path

Every container (bowl, bottle, gourd, potion) drinks the same way. From a reading of the decompiled game:

1. `PourableContainer.LateUpdate` computes a pour strength from the tilt. It is 0 if the container cannot be poured from (`!CanRemoveFrom`) or is submerged.
2. Liquid particles hit a `ContainerLiquidReceiver`. The container hit most becomes the target of a `LiquidTransition`. With no target the liquid goes to the `GlobalLiquidContainer` and is gone.
3. Each finished transition moves 1 unit into the target.
4. The target's `AddFilter` chain decides whether it accepts the unit. For a mouth this is `CanConsumeLiquid`; a lid refuses while it is on.
5. On the mouth, `PlayerDrinkingMouth.LiquidAmountChanged` fires.

A dunk is different: `LiquidContainerTrigger.FillOtherContainer` fills the mouth's free space in one event. So a pour delivers 1 unit per event and a dunk delivers several at once. The game applies a liquid's whole effect list once per mouth-fill event, not scaled by the number of units.

Two things look like drinking and are not:

- **Skin splash.** `ImpactDetector.HandleParticleAsLiquidCollision` applies `LiquidData.Apply` per particle when the liquid `IsConsumableThroughSkin`. It bypasses the mouth entirely.
- **Eating.** `EdibleObject` routes into the same `HandleConsumptionEffects` as drinking, so a hook there covers food as well.

### The server does all of it

`PlayerDrinkingMouth` is a `NetworkEntityBehaviour`. Its `LiquidAmountChanged` handler unsubscribes itself on anything that is not the server. On the server it logs "Drank liquid", sends `callLiquidConsumed.SendToChunks()` (the client's drinking effects), removes the liquid with `GlobalLiquidContainer.RemoveLiquidFromContainer`, and calls `consumer.HandleConsumptionEffects(data.Effects)` on the internal `ConsumptionManager`, with the full server-side `LiquidData`. That method walks the effects with `effect.CheckApply(effectHandler, effectHandlingStrength)`, plus a `ForceServerUpdate` for `IndirectStatModifierDefinition`. The drink multiplier is `ConsumptionManager.effectHandlingStrength`; the mouth's own field for it is unused.

Because the server applies its own copy, durations and strengths that never cross the wire still work. The client's copy is display only.

### Refusing a drink

The mouth's `AddFilter` refuses a liquid only when its `StatChangeEffect`s on the monitored stat would overflow. That is why a full player is refused a stew (which carries Feed) and the drink event never fires, while plain Water (no Feed) passes, unless the prefab sets `canConsumeWastefully`, in which case any liquid is refused at a full stat. To refuse drinks in your own mod, subscribe to the mouth container's `AddFilter`, which is the game's own pattern and needs no Harmony. [CookingLib](https://github.com/Nyx12012/CookingLib) exposes this as the `Drinks.CanDrink` gate: a refused pour spills on the ground and a cup held to the lips stays full.

### Hooking a drink

A Harmony patch on `PlayerDrinkingMouth.LiquidAmountChanged` (or on `HandleConsumptionEffects`) tells you who drank what with no risk to vanilla clients, since it runs only on the server. Two details matter:

- `LiquidAmountChanged` empties the whole mouth before the effects are applied, so a hook on it that needs to read the liquid must be a **prefix**; a postfix sees `ContainedLiquid` already gone. A hook on `HandleConsumptionEffects` gets the effects as its argument instead.
- The mouth container is found with `GetComponent<ILiquidContainer>()`. Declare the patch parameter as the interface, since `StaticLiquidContainer` implements it too.

To recognise your own drinks, put a marker in the liquid: the `Inate` effect (hash 22728) has an empty `Apply`, so it does nothing, and a distinctive strength such as 7.777 makes it yours. A known hash means no new number is ever sent to clients. [CookingLib](https://github.com/Nyx12012/CookingLib)'s `Drinks.Drank` event (with `Units`, `MouthSize`, `Liquid`, `UserId`, `UserName`) and its Tag effects are the shipped version of this hook.

## What a liquid looks like on the wire

There are two kinds of liquid content.

**Preset liquids** are a `LiquidDefinition` from the game's registry, sent as a number: `SerializeHashed` then `SerializeBits(16)`. The bit writer masks to 16 bits, so 70001 arrives as 4465. A client that does not know the number logs `Missing hash`, gets null from `Get(uint)`, and the content becomes `{ IsCustom = false, Liquid = null, Data = null }`, at which point `LiquidSurfaceVisual.SetLiquid(null)` throws.

**Custom liquids** (`IsCustom = true`) are sent by value as `LiquidData`:

- colour at 10 bits per channel, clamped to 0..1;
- a skin flag;
- the look, the effects and the chunk visuals as 16-bit numbers;
- effect strength clamped to plus or minus 100.

Not sent: `splashParticlesStrength`, `cookablesUsed`, and any duration. The server applies and saves the full strengths. Saves keep colour, skin, look, effects (without duration) and chunks.

> **Dead end: A new LiquidDefinition for vanilla clients**
>
> A new preset liquid cannot reach a vanilla client: its number does not exist there, and the null liquid throws in the surface visual. Use a by-value custom liquid instead (server only, vanilla-safe), or a shared definition with the mod installed on every client. The cooking library offers both.

> **Trap: A save with a missing liquid**
>
> **Cause.** A preset liquid that no longer exists on load: `LiquidContainer.Load` logs `Liquid missing` and hits a null reference, `NewSaveData.Apply` catches it, the entity loads with a level above 0 and no content.
>
> **Rule.** It does not corrupt the save, but the next save writes that container empty. Do not remove a shared liquid from a world that has used it.
>
> **Check.** Grep the server log for `Liquid missing` after removing a mod.

### Effects on the wire

Only liquids send effects to clients, each as a 16-bit hash and a strength. A vanilla client given an unknown effect number logs `Missing hash` once per entry per sync and skips it; the readers are null-safe on clients. That makes new `EffectDefinition` instances safe for vanilla players as long as only the server needs to apply them.

The server is not null-safe: its drink, eat, splash and page paths throw on a null effect. Only a save whose effect has since disappeared can produce one. New effect subclasses (new C# types) are a wall for vanilla clients, which lack the class. There are exactly 4 effect slots.

## The effect registry

The whole live registry, 13 effects, from a dump of a running server. Copy these names exactly:

| Name (as the game spells it) | Hash | Kind |
|---|---|---|
| `BuildupTeleportToOverworld` | 42574 | teleport, build-up |
| `Damage Indirect effect` | 654 | buff |
| `Damage Protection Indirect effect` | 64858 | buff |
| `Feed` | 3280 | instant |
| `Heal` | 48456 | instant |
| `Inate` | 22728 | no-op marker |
| `Luminosiy indirect effect` | 65294 | buff (the game's spelling, missing a "t") |
| `Nourish` | 20046 | instant |
| `Poison over Time` | 29250 | over time |
| `Reveal Effect` | 62720 | |
| `Speed Indirect Effect` | 6764 | buff |
| `Teleport Home` | 44252 | teleport |
| `Teleport Original Respawn` | 27214 | teleport |

The luminosity spelling was once misread as "the effect does not exist in this build"; it is live and used by Vision Stew at strength 2.1. Names typed from decompiled code or memory are unverified until checked against a dump.

## How long effects last

"Duration" means two different things in this game, and they behave differently.

- **Buff length** lives on the effect asset. The four vanilla Indirect buffs (Damage, Damage Protection, Luminosity, Speed) last 900 seconds. Each sip starts its own timer, and timers stack. The running buff is saved in the player save, so it survives logout and restarts; death clears every buff. Because the length is on the asset, it survives the wire, saves and stew math. Strength sets the size of a buff, not its length.
- **Spread** is `EffectDefinitionApplication.durationInSeconds`, an effect given out over time. Custom-liquid saves and stew math drop it; presets, shared liquids and pours keep it. In the shipped game only leftover "Jungle Juice" registry liquids use it. Spreads run in parallel (`EffectHandler.unitsToRegen` is never written), so two of them heal side by side.

Drunk Poison never ends. Heal, Feed and Nourish are instant. [CookingLib](https://github.com/Nyx12012/CookingLib) gives you both knobs safely: `Seconds` makes a server-only copy of a buff with its own length, and `OverSeconds` gives Heal or Nourish out over time on liquids and foods (never stews).

Stat ranges seen live, which put strengths in context: health 0..2 (the unit is bars), hunger 0..2, fullness 0..6 as an integer. The game's potions use strengths around 2.

## Teleport and zone effects

`TeleportEffect : ChanceBasedEffectDefinition` carries a `[SerializeField] SpawnAreaIdentifier landingTarget`. On apply, `Home` resolves to `NetworkPlayer.GetSpawnPosition(isRespawning: true)` (the respawn point or shrine, like a hearthstone); any other identifier resolves to `SpawnArea.InstanceMap[landingTarget].GetRandomSpawnPosition()`. A missing identifier logs a warning and falls back to the respawn point, which is a safe failure.

- `ChanceBasedEffectDefinition` applies only if `Random.value < strength * chanceMultiplier`, so strength is really the odds.
- `BuildupTeleportEffect` accumulates strength and fires once it passes `minStrengthToApply` (0.8) within `buildupDuration` (about 1 second): the "drink enough, fast enough" mechanic.
- `EffectHandler.Teleport` writes the position only on the server, with a 2-second per-target cooldown (`isTeleportable`) and `immuneTo` flags.

There is no asset named `TeleportEffect`. The registry holds three teleport assets, each with its own baked `landingTarget`: `Teleport Home` (44252), `Teleport Original Respawn` (27214) and `BuildupTeleportToOverworld` (42574). A recipe can pick one of the three but cannot invent a destination, because `landingTarget` lives on the asset. Measured in a stew: a teleport at strength 1 fires on 100% of sips at Cooked, 30% at Raw, none at Burnt. Do not add an extra x1 modifier to it.

> **Note: A custom destination (research only)**
>
> `SpawnArea` is a plain, server-local `MonoBehaviour` with `public static Dictionary<SpawnAreaIdentifier, SpawnArea> InstanceMap`, and it registers itself in `Awake` when its identifier is not `Default`. So a server mod can create a GameObject with a `SpawnArea` at any position under an unused identifier. `TeleportDestinationA/B/C` (20 to 22) look reserved for this; `TestingArea` (50) and `HolidayZone` (24) exist; the climbing tower uses `OutsideTower` (12), `TowerCP1` to `TowerCP5` (13 to 17) and `TowerEnd` (18). `GetRandomSpawnPosition` raycasts for ground (`groundLayers` 1280, avoiding 8721), so the destination needs terrain under it. Only a runtime dump of `InstanceMap` proves which identifiers are free. Nothing here has been built. The cooking library's Teleport effect kind takes a `Destination`.

`EffectVolumeTrigger` and `EffectArea` are the game's own server-only zone effect primitives; they disable themselves on clients. For a spell-style teleport you need none of the potion machinery: `ForceTeleportTo` does it directly (see stats, health and buffs (see `server/stats-health-buffs.md`)). The scene teleporters (`CaveTeleporter`, `TeleportationPoint`, the climbing tower nodes) are scene-authored and cannot be made for vanilla clients; they are covered on containers, fixtures and teleporters (see `systems/containers-and-fixtures.md`).

## Buff glow visuals

The glow around a buffed player is drawn entirely on clients. `PlayerEffectManager.Start()` destroys itself on a headless process (`ApplicationManager.IsHeadless`), and `ShellAnimator.Initialize` and `SpecialEffectsController` are guarded the same way. The server never runs any of it, so vanilla players always see the vanilla glow and no server change can alter it.

### What triggers it

`StatEffectApplication.ValueChanged` computes the buff portion of a stat as `stat.Value / NonBuffMultiplier - NonBuffExtra - Base`. Above 0.001 is a buff, below minus 0.001 a debuff. So only a buff-channel modifier (one that moves `Extra` or the buff multiplier) glows. A write to `Base` never does. The same ratio feeds the shell priority and the `ValueToSizeCurve`.

To fire the game's own glow from a server mod, apply a timed buff-channel modifier, which is exactly what a native temporary buff does:

```csharp
StatModifier m = new StatModifier(stat, value, isMultiplier, true);
sm.ApplyTimedModifier(m, durationSeconds);
stat.ForceServerUpdate();
```

The last argument of `StatModifier` is `isBuff`. See stats, health and buffs (see `server/stats-health-buffs.md`) for the stat manager and the limits of timed modifiers.

> **Trap: A stat change shows no buff glow**
>
> **Cause.** The change was a `Base` write (a set-stat), which never counts as a buff, or you expected the server to draw the glow.
>
> **Rule.** Use a buff-channel modifier (modify-stat) when you want the glow. Never expect a server mod to change how the glow looks for vanilla players.
>
> **Check.** Watch the player on a second client while applying the modifier.

### Two layers

1. **Floating particles.** `StatDrivenEffect.EffectDefinition` (a `PooledObjectDefinition`) is instantiated per `EffectPosition`, anchored to the body's `HeatPoint`s (the same anchors smoke and fire use, which is why the particles hover around limbs). Each position has a parent transform, local position and rotation, radius, size, and cull flags. The kill switch is a designed null path: `EffectApplication.IsValid = definition != null`, and activate, deactivate and size calls all do nothing when invalid, so reflection-nulling the `effectDefinition` removes the particles cleanly. The cull flags use `OverrideSettings { none = 0, remote = 1, local = 3 }`; since remote's bit is a subset of local's, "cull only on other players" may not be expressible (unverified).
2. **The shell.** `ShellAnimator.Initialize` clones the player's own `opaqueClothes` `SkinnedMeshRenderer`s, gives them `ShellMaterial`, and appends them to the LOD group: a second copy of the body in a custom shader. First person clones only `opaqueClothes[0]`; third person clones all. `SetShellRenderersEnabled(bool)` is a public on/off. `_Progress` animates from 0 to `expandedProgress` (default 0.2) along `progressCurve`.

The shell's tunables are private serialized fields on `StatEffectShellSetting : ShellSetting`, pushed in `SetMaterial`: `colorA`, `colorB`, `waveColor`, `waveTexture`, `waveAlpha` (0 to 1), `width`, `speed`, `textureTile` (to `_UTile` and `_VTile`), `expandedProgress` and `progressCurve`. Shader property ids: `_Progress _ColorA _ColorB _Width _Speed _WaveColor _WaveTexture _WaveAlpha _UTile _VTile`. Defaults: buff white to orange with a red wave, debuff grey to white with a blue wave, width 0.1, speed 0.05, wave alpha 0.8.

The data path: `PlayerEffectManager.statEffectsDefinition` (a serialized field on the player prefab) points at a `StatEffectsDefinition`, a plain `ScriptableObject` (not a hashed registry value, so no injection is needed or possible), holding a `List<StatEffectHolder>`. Each holder has a `StatDefinition` and a `Buff` and `Debuff` `StatDrivenEffect`, each with its particle definition, `ValueToSizeCurve` and shell setting.

Caveats, all from the code:

- Only one shell renders at a time. `StatEffectShellAnimator` is a priority queue with a single current handler, priority `1f / buffRatio`. Overlapping buffs queue; they do not blend.
- Mutating a live setting may not re-push: `ShellAnimationHandler.SetMaterial` early-outs when the animator's current setting is the same object. Set material properties directly, or force the current setting to null.
- The material is per `PlayerCharacter`, created lazily from a shared sample on `SpecialEffectsController`. Editing the sample before characters spawn changes everyone; editing a live one changes one player.
- Colours key off the stat, not the potion, so two different Speed potions look the same. Per-potion colour needs the server to tell the client which potion fired.
- Leave the sibling animators alone: `CombatShellAnimator` (combat flash) and `SpiritModeShellAnimator` (death and spirit mode).
- What `_Width` and `_Progress` actually do in the shader is inferred, not seen: the shader lives in bundles the decompile cannot read.

All of the glow material is research only; no glow mod has been built. A client recolour mod is the only route (see lighting, post-processing and recolour (see `client/lighting-post-recolour.md`)).

> **Dead end: Recolouring the glow from the server**
>
> The glow is never computed on the server, so nothing a server sends changes it for vanilla players. Do it in a client mod, keyed by stat.

## Bottles versus pots

How a liquid's colour is drawn depends on the container. Screen colour is the liquid's `colorTint` times the look's `liquidColor`, and the tint reaches only the shallow colour, the LOD, the bottle, pours and particles. Depth, rim, fresnel and foam always stay the look's own. Verified on a local test server: a bottle shows the tint itself, while bowls and pots show the look's untinted depth colour through it. So the same liquid reads brighter in a bottle than in a bowl, and a pale look keeps a pot pale whatever the tint. No look is white, so a tint can only darken. Colour channels are 0..1 floats; the details and traps are under colour on cooking internals (see `systems/cooking.md`).

Two container facts that matter for drinks mods: a player's pour only goes into a container with a strictly lower `containerPriority`, and infinite sources (the Concoction Crate, prefab 23304) and rivers (`StaticLiquidContainer`, whose `SetContent` does nothing) never change their content. The Potion Medium bottle is prefab 23644; `spawn` takes that prefab hash (its Item hash, 37408, gives "Command not found"), and a freshly spawned one comes full of Teleport Potion, so empty it before filling it from a mod (a fill refuses a full container).

## Hydration and hunger mods

Thirst is not a game stat. A thirst mod keeps its own table and drives it from the drink path above.

### Building a thirst stat

Built, not run. One DLL can hold a server half and a client half. The server half is a Harmony prefix on `PlayerDrinkingMouth.LiquidAmountChanged`: the drinker is `mouth.consumer.Player.NetworkPlayer`, units are new minus old amount, the kind of drink comes from the `LiquidVisual` asset name (`Water`, a name containing `Stew`, or anything else as a potion), and gulps are units divided by the mouth's `ContainerSize`. Thirst is a 0..100 table keyed by the connection's user identifier and saved to a file under `UserData`. Dehydration damage copies the game's `HungerStat.ProcessStarveDamage`. The client half draws a wrist bar from server state, sent on a custom message. If the server applies thirst only to players whose client has said hello after spawning, vanilla clients never get thirsty. The full recipe is on fishing, food and survival (see `systems/fishing-food-survival.md`).

> **Trap: A health floor that never triggers**
>
> **Cause.** Health runs 0..2, so a "skip while Base is at or below 2" floor is always true and never hurts anyone.
>
> **Rule.** Read the live stat ranges before choosing thresholds. The game's own starvation takes 0.05 per stat update down to 0.2, and only while hunger is in its lowest band and fullness is below 1.
>
> **Check.** Log the stat values at each damage tick.

### Hydrate or Diedrate

Hydrate or Diedrate Quest by TheRavenSeb is a public thirst mod with a thirst bar and drinking, with a PC server half and a Quest client half; it is on the Quest Download board with its author's agreement. The bar is cloned from the hunger bar. Its drink design (gain per unit, refusal at 100 through `AddFilter`) follows the game's own drink path. The Quest port is written up in the Hydrate or Diedrate case study (see `porting/case-studies/hydrateordierate.md`).

### Rules for any drink hook

- Wrap hooks in try/catch: a throw inside a drink hook breaks drinking for everyone.
- Avoid reflection per pour particle: the filter runs for every particle.
- Key custom drinks by their own id. Five drinks keyed onto plain Water 44872 overwrite each other and Water's own value.
- [CookingLib](https://github.com/Nyx12012/CookingLib)'s `LiquidSpec.Thirst` carries a per-liquid thirst value a thirst mod can read (see below).

> **Trap: Two mods on one message number**
>
> **Cause.** Custom message type 40 is used by Hydrate or Diedrate Quest. A connection keeps one handler per message type and `SetHandler` overwrites it, so a second mod on 40 silently takes every frame. A client hello sent before `Player.Current` is set can also land during loading.
>
> **Rule.** Claim your own free message number before you ship, and send a client hello only once `Player.Current != null`.
>
> **Check.** See the message number registry (see `reference/message-numbers.md`).

### Reading thirst from CookingLib liquids

A thirst mod that wants per-liquid values reads them from [CookingLib](https://github.com/Nyx12012/CookingLib) instead of guessing from looks:

```csharp
Drinks.Drank += args =>
{
    float? thirst = args.Liquid == null ? null : args.Liquid.Thirst;
    if (thirst.HasValue)
        MyThirst.Add(args.UserId, thirst.Value);
};
```

`Liquids.Find(container.ContainedLiquid)` gives the registered liquid in a container (null for vanilla liquids and stews), and `Liquids.Identify` tells the game's Water apart from potions and stews by what they are, not by their look. Look liquids up when a player drinks or after `Main.PostSetup`, and key them by `Id`, because a server-only liquid has no `Definition`.

### Hunger and eating anything

Food goes through the same `HandleConsumptionEffects`. Two ways to change what can be eaten:

- [CookingLib](https://github.com/Nyx12012/CookingLib)'s `Edibles.Register` makes any item edible with bites borrowed from a game food. The server does the eating, so vanilla players can eat it; a refused meal still crunches on the player's own machine. Feed stays the game's on foods, because a vanilla client judges fullness from its own copy; raise Nourish for a more filling food.
- Making every pickup edible (built, not run): a postfix on `PrefabManager.PrepareSpawnSetups` adds `EdibleObject` to every prefab with a root `Pickup` and a non-null Item, filling its fields by reflection with bite effects copied from an apple. Guard prefixes on `CanConsumeEdible` (docked items, items with contents, announce mode), on `EdiblePageProvider.GetRandom` and on `AddPage(5, ...)` keep it from leaking pages. Whether adding a component to a prefab at runtime works is the main unknown. [CookingLib](https://github.com/Nyx12012/CookingLib) sets up its own edible items before such a postfix walks the prefab list, so the two do not collide. The full recipe is on fishing, food and survival (see `systems/fishing-food-survival.md`).

More on food items and survival loops is on fishing, food and survival (see `systems/fishing-food-survival.md`).


---

# Crafting and recipes

File: `systems/crafting-and-recipes.md`

The crafting deck, connection slots, the chisel, the recipe API by another author, and server-side container crafting and build copying.

The game has several crafting systems that look alike to a player and work nothing alike underneath: the crafting deck, connection slots between parts, nail building, the chisel, the mould press and smelter, and repair boxes. This page covers how each one resolves a recipe, which parts a server can change on its own and which need a mod on every client, the third-party recipe API most content mods build on, and two server-side techniques that need nothing on the client (a container that crafts, and copying a built area). Smelting and moulds have their own page, Smelting, moulds and metals (see `systems/smelting-and-metals.md`), and repair boxes are covered in Repair and durability (see `systems/repair-and-durability.md`).

Unless a section says otherwise, the game-side facts here come from reading the decompiled game (research only). The container crafting and build copying techniques were verified on a local test server.

## Which side owns a crafting change

Before designing anything, decide whether vanilla players can stay vanilla. The rule of thumb from a full crafting research pass:

| Change | Who needs the mod |
| --- | --- |
| New stews, new effects on foods and stews, roast chain retargets (`Cookable.cookedVersion`, `burntVersion`) | Server only |
| Deck tuning (the nail timer) and deck result variants through a `SpawnResult` prefix | Server only |
| Chisel recipes that output vanilla prefabs | Probably server only (research only) |
| `GlobalPagesManager.AddPage` recipe unlocks, `LootTable` appends | Server only |
| Repair box recipes | Server only |
| Any NEW crafting deck recipe | Server and every client near the deck |
| New items or prefabs, new moulds, new `JointSlot` fits, pages for new recipes | Server and every client |

The reason is almost always the wire: the game sends recipe, piece, mould and material identifiers as 16-bit hashes and the client resolves them against its own tables. A hash the client does not have either draws nothing or throws. Registry injection (see `systems/registry-injection.md`) explains the general pattern and What a server can and cannot add (see `systems/custom-content-limits.md`) the wall around it.

## The crafting deck

The deck is driven by `GenericCraftingRecipe`. Its results are mapped once, lazily, in `GenericCraftingRecipe.MapResults`, which fills a dictionary with `Dictionary.Add`.

> **Trap: Decraft breaks for many items after adding one deck recipe**
>
> **Cause.** `MapResults` uses `Dictionary.Add`, so the deck supports exactly one recipe per result. A second recipe for the same result throws inside the one-time fill, and every recipe after it in the list never gets mapped, which breaks decrafting for all of them.
>
> **Rule.** One recipe per result. If you want a cheaper alternative recipe for an existing item, you have built a material dupe: decrafting the result pays out the expensive recipe's parts.
>
> **Check.** After registering, decraft a vanilla item whose recipe sorts after yours.

> **Trap: Vanilla players near the deck throw after a new deck recipe is added**
>
> **Cause.** `SyncFull` and the project stream read the deck's piece array by 16-bit recipe hash with no count prefix. A vanilla client meets a hash it does not know and the stream goes out of step.
>
> **Rule.** Any new deck recipe needs the mod on every client. Server-only deck work is limited to tuning existing recipes.
>
> **Check.** Join with a vanilla client and stand near a deck that holds the new recipe.

How a part fits a deck recipe: the piece's source Item prefab hash must equal the part's prefab hash, the part must be held within 0.5 m, and the piece hash must be greater than 0. A part that has no `PhysicalMaterial` is eaten. The result of a deck recipe can be any prefab, but the recipe's page in the book needs `Pickup` and `Item` components on the result.

Decrafting is releasing an item that carries a `GenericCraftingResult` onto an EMPTY Crafting Deck. The separate Decrafting Deck (prefab 62244) only splits tool assemblies.

Server-only tuning that is known to be safe: the nail timer, and result variants through a Harmony prefix on `SpawnResult`.

## Connection slots and the type check

Tools and weapons are built by joining parts: a `JointInsert` on one part goes into a `JointSlot` on another. The slot decides what it accepts with `JointSlot.Supports(insertType)`. That check is called in exactly two live places:

- `CraftingOptions.CompilePossibilities`, on the client. It decides which slots glow when the player holds two parts together.
- `CraftingPart.CraftWithSlot`, on the server, reached from the network handler `AttemptCraft(IPlayer, Stream, uint)`. This is the authoritative refusal.

`JointSlot.TryConnect` itself never checks the type, and neither do its other callers: `SyncInsert` (every client applying a connect the server made) and `FindExisting` (save load). So once the server has connected an unusual pair, vanilla PC and Quest clients both show it and the save keeps it.

> **Dead end: Client-only connect anything**
>
> A client mod that makes `Supports` return true only changes the glow. The server still refuses the join in `CraftWithSlot`. Relaxing the type check needs a server half. The study is written up in Mixed servers and any-connect crafting (see `history/studies/mixed-and-any-connect.md`).

The any-connect design that came out of that study (research only, nothing built): a server prefix on `AttemptCraft(IPlayer, Stream, uint)` sets a flag when the sender holds a builder role (see Roles and permissions (see `server/roles-and-permissions.md`)), a postfix on `Supports` returns true while the flag is set, and a client postfix on `Supports` lights the slots while the player's build mode is on. Its limits:

- It only covers parts that use `JointInsert` into `JointSlot`. Rocks, coins and potions dock through `PickupDock` plus `CheckAllowed`, which is a separate route.
- Nail building runs through `ConfirmationCraftingPart` and `ConfirmationCraft` and needs the same flag on its own handler.
- The connected angle is recomputed by `CalculateConnectedRotation` on every load, so a free angle chosen by hand would not survive a reload.

> **Rule: The server is the only crafting gate that counts**
>
> The client-side checks are cosmetic. A modified client can ask for crafts the stock client would never offer, so a server that cares needs a server-side check on every crafting request: the parts, their fit and the player's reach. See Server trust (see `hosting/server-trust.md`).

## The chisel

The chisel has 28 recipes, documented in book collection 716 (`Chiseling`). Matching is not exact. A near miss runs an inverted lottery: the "nothing" outcome has weight 2500, so one adjacent swap in the carved pattern gives the intended item only about 0.01 to 0.04 percent of the time.

> **Trap: A chisel block stalls forever**
>
> **Cause.** If the chosen output fails to spawn, the block never finishes.
>
> **Rule.** Every chisel output must be a prefab that spawns on that server. Test each new output with a plain spawn first.
>
> **Check.** Carve the exact pattern and watch for the spawn in the server log.

Chisel definitions are a registry the game enumerates (`ChiselDefinition`), and they are both-sided: the chisel pieces send the definition and the client draws it. Chisel recipes that output vanilla prefabs are probably safe server only, but that has not been probed live.

## Recipe registries and when they freeze

Several crafting tables are built once and then never re-read. A registration that arrives after the freeze does nothing and logs nothing.

- `GenericCraftingRecipe.MapResults` (deck), once, lazily.
- `MouldDefinition.CheckInitialize` fills the static `definitions` and `findable` lists once.
- `SmelterUnlockManager.Awake` copies the smelter tiers and freezes them per smelter.

Registering from a postfix on `PrefabManager.PrepareSpawnSetups` worked live. The other option is to null the cache so the game rebuilds it.

> **Trap: Vanilla entries vanish after injecting one custom entry**
>
> **Cause.** `HashedGeneralValue<T>` registries fill lazily in `CheckItems`. Injecting before that fill has run stops the vanilla entries from ever loading.
>
> **Rule.** Touch `HashedGeneralValue<T>.All` first, then inject, then assert the vanilla count is unchanged.
>
> **Check.** Log `.All.Count` before and after your injection.

Registries that a consumer enumerates, and so can take an injected entry: `StewRecipe` (proven), `GenericCraftingRecipe`, `MouldDefinition`, `ChiselDefinition`, `PresetTree`. Loot sets, populations and growth definitions are not enumerated by any gameplay code, so an injected entry there is an orphan. More in Progression and registries traps (see `traps/progression-and-registries.md`).

## CustomRecipesAPI

[CustomRecipesAPI](https://github.com/CG-Nik/CustomRecipesAPI) by CG-Nik is the library most PC content mods use to add moulds, smelting recipes, chisel shapes and dock filter entries. The current PC release is v10 (MIT). It must be installed on the server and on every PC client. A Quest build exists as [CustomRecipesAPI Quest](https://github.com/TownshipHarbor/CustomRecipesAPI); its port is written up in Custom Recipes API (see `porting/case-studies/customrecipesapi.md`).

All of it lives on the `MelonMod` class `CustomRecipesAPI.Core`. The library does its setup in its own `OnLateInitializeMelon`, so a dependant subscribes to its events in `OnInitializeMelon`.

Events, fired in this order: `PreSetUpRecipes`, `SetUpRecipes`, `PostSetUpRecipes`, then the dock filters are applied (`AddItemsToFilters`), then the smelter spawn patch goes in, then `PostPatches`. Register in `SetUpRecipes`. The library's source notes that `SetUpRecipes` is only the right place for recipes over items that already exist. Custom items (for example [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) ones) are registered after all of these events have run, so a recipe that uses them belongs in that library's own registration events. `AddItemsToFilters` is public, so a mod that adds filter items late can call it again.

Lists a dependant appends to before the filters run:

- `itemsToAddToStandardMouldPress`, `itemsToAddToHebiosMouldPress`: widen `Mould Press Input Dock Standard` and `Mould Press Input Dock Hebios`.
- `itemsToAddToSmelter`: widens the shared `Ore Dock` settings.
- `itemsToAddToSmelterAutodock`: adds the `tags/Smelter Autodock` tag to the item.
- `smelterSpawnPositionOffsets`, `smelterSpawnRotationOffsets` (`Dictionary<uint, Vector3>`): keyed by the output's PREFAB hash, used by a Harmony prefix on `SpawnHelper.Spawn` that offsets items the smelter produces (the prefix detects the smelter by checking the call stack for `Smelter.<TrySmelt>d__`).

Main calls:

- `SetUpMould(Item item, MouldDefinition mouldDefinition, bool addMouldItemComponent = false, bool addToStandardPress = false, bool addToHebiosPress = false, Vector3? positionOffset = null, Vector3? rotationOffset = null)`. New moulds get their allowed materials copied from the Axe Head Curve Mould (22952).
- `RegisterMouldDefinition`, `AddMouldItemComponent`, `AddSmelterOffsets`.
- `CreateItemCount(Item item, int count)`, `CreateSmeltingRecipe(string name, int hash, float duration, ItemCount[] inputs, ItemCount[] outputs)`, `SetUpSmeltingRecipe(SmeltingRecipe smeltingRecipe, Item[] inputs, Item[] outputs, SmelterUpgrades smelterUpgrades = null, bool addToSimpleServerDefaultUpgrades = true)`, `SetUpSmeltingRecipeThroughCode(...)` (create plus set up in one call), `AddSmeltingRecipeToSmelterUpgrades`, `RegisterSmeltingRecipe`.
- `CreateChiselDefinition(string name, int hash, Glyph glyph, ChiselBlockSize size, List<int> chiselOrder, PrefabSpawnPosition[] prefabs)`, `CreatePrefabSpawnPosition(uint prefabHash, Vector3 position, Quaternion rotation)`, `SetUpChiselDefinition`, `SetUpChiselDefinitionThroughCode`, `AddToPageCollection(PageCollection pageCollection, UnityEngine.Object obj)`.

Lookup helpers: `VanillaOreAndIngotItems` (a dictionary keyed by the enum `VanillaOreAndIngotIndexers`: `CopperOre` 42614, `IronOre` 42566, `GoldOre` 5732, `SilverOre` 5698, `MythrilOre` 4758, `CopperIngot` 5802, `IronIngot` 7204, `GoldIngot` 17090, `SilverIngot` 57718, `MythrilIngot` 60398, `CarsiIngot` 24084, `EvinonSteelIngot` 32224, `OrchiIngot` 16422, `RedIronIngot` 30996, `WhiteGoldIngot` 24016) and `PageCollectionHashes` (`BlacksmithBasicsCollection` 11654, `ChiselingCollection` 716, `EdibleObjectsCollection` 17390, `GenericCraftingCollection` 57634, `HuntingBasicsCollection` 29810, `MiningBasicsCollection` 13678, `StewIngredientCollection` 62188, `StewingRecipesCollection` 27908, `WoodcuttingBasicsCollection` 48982).

A minimal smelting recipe from a dependant mod. It is a sketch written against the v10 signatures above, not code from a shipped mod, and it has not been run:

```csharp
public override void OnInitializeMelon()
{
    CustomRecipesAPI.Core.SetUpRecipes += AddRecipes;
}

static void AddRecipes()
{
    var items = CustomRecipesAPI.Core.VanillaOreAndIngotItems;
    Item copper = items[(int)CustomRecipesAPI.Core.VanillaOreAndIngotIndexers.CopperIngot];
    Item gold = items[(int)CustomRecipesAPI.Core.VanillaOreAndIngotIndexers.GoldIngot];
    ItemCount[] inputs = { CustomRecipesAPI.Core.CreateItemCount(copper, 1), CustomRecipesAPI.Core.CreateItemCount(gold, 1) };
    ItemCount[] outputs = { CustomRecipesAPI.Core.CreateItemCount(MyItems.RoseGoldIngot, 1) };
    CustomRecipesAPI.Core.SetUpSmeltingRecipeThroughCode("Rose Gold", MyHashes.RoseGoldRecipe, 6f, inputs, outputs);
}
```

Pick the recipe hash from the hash registry (see `reference/hash-ranges.md`) and keep it below 2^31, and use an input type set no other smelting recipe uses (both reasons are on the smelting page).

Which parts matter on which side: smelting recipes and the `SpawnHelper.Spawn` patch are server only. A client needs the `MouldDefinition` registry (a `Mould` syncs as a hash and the client resolves it), the press dock filters (`PickupDock.CheckAllowed` runs on the client for hand docks), and the chisel definitions with their page collection. That is why the Quest port carries everything except the smelting patch.

Mods built on it include [MetalHandleMoulds](https://github.com/CG-Nik/MetalHandleMoulds) (seven metal handle moulds, see Smelting, moulds and metals (see `systems/smelting-and-metals.md`)), [Easycook](https://github.com/calebv2/Cooking-made-easy) (raw food cooks in the smelter), [Crucible](https://github.com/WatermelonFrogy/Crucible) (JSON packs of materials and smelting recipes) and ExampleCustomRecipes.

> **Note: Subscriber isolation**
>
> Release v10 (its source and its released DLL) and the Quest port both run each event subscriber on its own (a private `InvokeEach` over `GetInvocationList()`), log the failing subscriber's type and assembly, and continue. One dependant that throws does not stop the others, but everything your own handler would have registered after the throw is lost. Catch your own exceptions per recipe.

## A container that crafts

A server mod can turn an ordinary container into a crafting station: it crafts when its contents match a recipe. The design needs nothing from the client, so vanilla players use it by putting items in a chest. A recipe is a list of inputs (prefab hash and count) and one output (prefab hash and count).

How it should resolve:

- Drive it off the container's `PickupDock` events `ItemDocked`, `ItemUndocked` and `QuantityChanged`, with no polling. A 0.3 s debounce merges the burst of events one docking action fires, and a 2 s per-box cooldown after a craft stops cascades.
- Match by prefab hash. A prefab name in the recipe is for people only.
- The match rule is the exact type set: the number of distinct item types docked must equal the recipe's number of distinct input types, and each input's count must be met. A box holding anything else never matches, so stray loot dropped in a box is never eaten. Extra quantity of a listed input is fine: leftovers stay, and the box re-evaluates after its cooldown, so a stocked box chain-crafts.
- The first matching recipe wins. Cap the output count (10 works).
- Enumerating the docks under a container also finds sub-docks of items already inside it (a pouch strapped to a bag in the box). The exact type rule keeps that safe.
- Consumption uses `PickupDock.DestroyAmount(n)` on whichever docks hold the matched items, which is the game's own crafting consume and replicates to vanilla clients. If the contents shift during the debounce (another player pulls an item), the craft aborts loudly and reports how many were short, instead of spawning an unpaid output.

> **Trap: A designated box stops crafting after a chunk reload**
>
> **Cause.** Entity ids are not stable across a chunk unload and reload. A box saved by id points at nothing afterwards.
>
> **Rule.** Persist the box's prefab hash and last position. When the id no longer resolves, adopt the nearest entity with the same prefab hash within 2 m of the saved position and log the migration. If something moves the box on purpose (an editor tool, say), re-save its position at that moment, or the next 2 m search looks in the wrong place and the box goes silently unresolved.
>
> **Check.** Leave the area until the chunk unloads, come back, and confirm the box resolves under its new id.

Prefab hashes for a few useful recipes: 1 Stick 61674 + 1 Coal 19658 to 1 Torch 56698; 3 Apple_Full_Burnt 62102 to 1 Apple_Full_Ripe 40010; 2 Iron_Ore 61652 + 1 Coal 19658 to 1 Iron_Ingot 23012. These are prefab hashes, which differ from the Item hashes used elsewhere on this page; see Entities, prefabs and hashes (see `server/entities-and-prefabs.md`).

The same pattern makes a container shop: debit gold first from `PerPlayerManager<CentralGoldCoinBank, PlayerGoldBankAccount, PlayerGoldBankAccountData>`, spawn second, refund any failure, and clamp quantity to 10. When two features both designate containers, each must check that the other has not already claimed a container before designating it.

> **Check: Prove a crafting container works**
>
> Ship it with an announce-only mode as the default: a match is announced to players as a dry run and nothing is consumed or spawned (suppress a repeat of the same match for 30 s). Dock the exact inputs and read the announcement. Then switch it live, dock again, and confirm the inputs are gone and the output spawned above the box. Finally, add one unrelated item and confirm nothing crafts.

## Copying a built area

A server mod can copy a built area and place it elsewhere, entirely on the server, through save strings (Save strings (see `systems/save-strings.md`)). Store each captured entity as its prefab hash, its save string and its offset from the capture centre; the offsets are what let a placement drop the build anywhere.

What gets captured:

- An entity with a `Pickup` only if it is free: not docked, not held, not `IsEnvironmental`, not mounted.
- An entity without a `Pickup` (placed furniture) only if it has `PickupDock`s, so a chest's contents ride along inside its own save string. Dock-less furniture and environmental spawns such as trees and rocks are excluded.
- Never players or characters (a substring check for `player` and `character` in the normalised prefab name).

> **Trap: Every lidded chest is missing from a capture**
>
> **Cause.** The capture treats any `Joint` under an entity as a mount. A chest's own lid hinge is a `Joint`, so every lidded container is skipped.
>
> **Rule.** A joint is a mount only if its `connectedBody` sits under a different `NetworkEntity` root, under no `NetworkEntity` at all (pinned to the world), or is null. On any error reading the joint graph, treat it as mounted: skipping a real mount is safe, duplicating one is not.
>
> **Check.** Capture a closed chest with items inside and count the entities in the capture.

Placement:

- Cap the entity count (500 works), on both capture and place.
- Make a placement without an explicit confirm print the per-prefab breakdown and target and spawn nothing.
- A confirmed placement is time-sliced at 3 entities per frame so a full copy never stalls the main thread.
- Each entity is spawned with `SpawnFromString`, which lands it at the coordinates encoded in the string, then moved to target plus offset plus a 0.05 m lift, given a chunk, and `ForcePositionSync`'d. The move is broadcast separately from the spawn.
- Cancelling part way leaves whatever already spawned in place.

To export one entity's string, write a console command that takes the entity id and returns `SavedDynamicObject.GetSaveOf(e).StringVersion()` in a single call. The vanilla two-step `select <id>` then `select tostring` fails over the HTTP console: every request gets a fresh command context, so the selection is gone before the second command runs. Any console operation you write should take the entity id as an argument for the same reason (Reaching the console (see `integration/console-transports.md`)).

## Related pages

- Smelting, moulds and metals (see `systems/smelting-and-metals.md`): the smelter, moulds and [MetalHandleMoulds](https://github.com/CG-Nik/MetalHandleMoulds).
- Repair and durability (see `systems/repair-and-durability.md`): repair boxes, which are the game's own craft-in, build-out station.
- Cooking internals (see `systems/cooking.md`) and The cooking library (see `systems/cooking-library.md`): stew recipes, the other big recipe system.
- Books, pages and info boards (see `systems/books-and-boards.md`): recipe pages and server-wide unlocks with `GlobalPagesManager.AddPage`.
- Containers, fixtures and teleporters (see `systems/containers-and-fixtures.md`): `PickupDock`, `DockInto` and `CheckAllowed`.


---

# Smelting, moulds and metals

File: `systems/smelting-and-metals.md`

Smelters, fuel, moulds and adding a new metal.

This page covers how the smelter picks and times a recipe, how fuel really burns, how moulds decide what can be cast, the forge and recycler numbers, and what it takes to add a new ore or metal without breaking saves or vanilla players. It also covers the material libraries by other authors that most metal mods build on, and how ore nodes and chests drop loot. Crafting in general is on Crafting and recipes (see `systems/crafting-and-recipes.md`); durability per material is on Repair and durability (see `systems/repair-and-durability.md`).

Proof levels: the fuel behaviour was verified live through SmelterFuel. The shared-ingot bug was verified live. The rest of the smelter, mould and forge internals come from reading the decompiled game (research only) unless marked.

## How the smelter resolves a recipe

`Smelter.FindRecipe` matches the exact set of input item TYPES in the ore docks. First match wins and a recipe has at most 2 input types, one per ore dock. In `Smelter.TrySmelt` the smelter runs `FindRecipe` BEFORE `CheckMould`, which has two consequences for anyone adding recipes:

- A recipe whose only input is one ingot type runs instead of mould casting, so nobody can cast that ingot any more.
- The input type set must be unique across ALL smelting recipes, vanilla included. With two recipes on the same inputs, the smelter only ever runs one of them.

Inputs only come from the ore docks. Their settings asset is "Ore Dock" (asset 281547): `includedTags` [Ore, Ingot], crafted items allowed, hand docking OFF, grabbable OFF. Coal carries both the `Ore` and `Fuel` tags, so it fits an ore slot too.

> **Note: Ore slots are drop-in only, and that decides which side needs a mod**
>
> `AutomaticDockArea` colliders are disabled on clients and `OnTriggerEnter` returns unless `IsServer`, so items reach an ore slot only by being dropped in, and only the server decides. `Smelter.CheckSmelt` returns unless `IsServer`, `SmelterUnlockManager.Awake` unlocks only on the server, and the smelter sends clients nothing but `SyncIcons` and `SyncEffects`. A smelting recipe over items that already exist is server only. Hand docks (such as the mould press) are the opposite: the client runs `CheckAllowed`, so a widened hand-dock filter needs the client mod.

Smelter tiers are `SmelterUpgrades` assets: default 35404, simple server 5674, gem tier 1 23872, gem tier 2 28650, gem tier 3 33428. A recipe can sit in several tiers (they are unions). The recipe lists are arrays: read, modify, write back.

A server-only recipe over vanilla items registers with nothing on the client side. Verified on a local test server: a cloned `SmeltingRecipe` (3 Copper Ore to 1 Gold Ingot) registered under a new hash and appended to `defaultUpgrades` 35404 showed up in the unlock set of a smelter spawned afterwards. Its inputs are Item hashes (Copper Ore is Item 42614, prefab 2484). After a restart it was gone, so a mod adds its recipes again on every boot, as [CustomRecipesAPI](https://github.com/CG-Nik/CustomRecipesAPI) does in `OnLateInitializeMelon`. That test also hit the uniqueness rule: Copper Ingot already takes 3 Copper Ore, so a real recipe needs an input set no stock recipe uses. Whether a stock client smelts such a recipe end to end in VR has not been checked.

### Times

Smelt time is `SmeltingRecipe.duration` divided by speed. Vanilla recipe seconds:

| Output | Inputs | Seconds |
| --- | --- | --- |
| Copper, Iron, Gold, Silver, Mythril | 3 ore | 5 |
| Red Iron | 3 iron ore + 4 copper ore, or ingots | 7 |
| White Gold | 3 silver ore + 2 gold ore | 7 |
| Carsi | red iron ingot + 4 silver ore | 7 |
| Orchi | 3 gold ore + 2 mythril ore | 8 |
| Evinon Steel | 4 silver ore + 6 mythril ore, or silver + 2 mythril ingot | 10 |
| Darksteel | evinon steel + carsi | 10 (the recipe exists, but no smelter tier in the game's data holds it) |

Cast time is the ingot's own `Ingot.smeltingDuration` times the mould's cost (3 to 8). `Ingot.smeltingDuration` is 3 for bronze, copper, gold, iron, mythril, orchi, silver and steel; 4 for red iron; 6 for white gold; 7 for carsi; 8 for evinon steel and darksteel.

## Fuel

Every fuel burns a flat 10 seconds. The number is `Smelter.debugFuelDuration = 10.0` on the smelter prefab 44646 (the older `SmelterOld` 49652 also has 10.0 and no fuel dock). It is a prefab value, not a server setting, and it is read only by `EvaluateFuel`, `RestockFuel` and `UpdateIcons`. The smelter never looks at what is in the fuel slot. Verified live.

The fuel slot is one `PickupDock` ("Fuel Dock", asset 281541): `includedTags` [Fuel], hand docking off, crafted items refused, one kind at a time, `maxContainedStacks` 20. The nine Fuel-tagged items (Item hashes):

| Item | Item hash | `Fuel` burn / docked values (ignored by the smelter) |
| --- | --- | --- |
| Coal | 42618 | 800 / 75 |
| Coal Ash | 42736 | 10 / 75 |
| MRK Fuel Core | 35696 | 8000 / 750 |
| Stick | 10650 | 10 / 75 |
| Stick Charred | 21610 | 1 / 75 |
| Woodcut Wedge | 65086 (prefab 47118) | 10 / 75 |
| Woodcut Wedge Ashen | 49552 | 1 / 75 |
| Woodcut Wedge Burnt | 32514 | 200 / 75 |
| Woodcut Wedge Charred | 46842 | 350 / 75 |

The per-item `Fuel` values are used by campfire `Fire` docks, not the smelter.

Fuel and recipe progress tick together each frame, both scaled by the bellows times the upgrade's `SpeedMultiplier`, so the number of ingots per fuel never depends on speed. `RestockFuel` destroys the fuel item on the FIRST frame of a smelt, and leftover time carries across batches and into the save. An exact multiple can fall one frame short: one vanilla coal alone makes 1 ingot, not 2 (seen live).

### Per-fuel burn times

A server-only mod such as SmelterFuel can give each fuel its own burn time. A copper ingot takes 5 s, so 10 s of fuel is 2 ingots. Verified live: with coal set to 31 s, one coal gave 6 ingots and the fuel gauge stayed correct.

The technique is a per-call field swap: prefixes on `Smelter.EvaluateFuel`, `RestockFuel` and `UpdateIcons` swap the private `debugFuelDuration` for the stocked fuel's time, and one shared postfix restores it. The vanilla method bodies run untouched.

```csharp
public static void Swap(PickupDock[] ___fuelDocks, ref float ___debugFuelDuration, out float __state)
{
    __state = ___debugFuelDuration;
    PickupDock dock = FirstStocked(___fuelDocks);
    if (dock != null) ___debugFuelDuration = SecondsFor(dock.dockedType, __state);
}
public static void Restore(ref float ___debugFuelDuration, float __state)
{
    ___debugFuelDuration = __state;
}
```

`FirstStocked` returns the first fuel dock holding something, and `SecondsFor` looks the docked type up in your table, falling back to the vanilla value.

> **Trap: The smelter fuel slot jams**
>
> **Cause.** A fuel set to 0 seconds never burns, and the fuel dock becomes ungrabbable, so players cannot take it back out.
>
> **Rule.** Use small positive numbers for every fuel.
>
> **Check.** Verified live: stock a fuel at its new time and take it back out before it burns.

> **Note: Campfires have their own fuel bug**
>
> `Fire.ConsumeFuel` is off by one: when a fuel burns out it spawns the stage after the next one. A Woodcut Wedge turns straight into a Burnt wedge, so Charred and Ashen wedges and Coal Ash are never produced. Coal burns its whole life first (about 800 units) and only then throws, on every tick for about the next 10 units, before it is destroyed with no ash; a Burnt wedge ends the same way. Research only; it is a fix candidate, not something a mod has shipped.

## Moulds

A mould has two gates. The ingot must be in the mould's `allowedMaterials` ItemSet, and its metal must be in `SmelterUnlockManager.PhysicalMaterials`, which is copied from `SmelterUpgrades.physicalMaterials` at `Awake` and then frozen per smelter. `Ingot.physicalMaterial` is an authored field read only by `Smelter.CheckMould`. A distinct cloned ingot Item is what makes "only castable from metal X" possible.

Moulds are both-sided. `Mould.Sync` sends the mould as a hash and the client resolves the definition, so a new mould needs its `MouldDefinition` on every client. `MouldDefinition.CheckInitialize` fills the static `definitions` and `findable` lists once; register before the first mould spawns (from a postfix on `PrefabManager.PrepareSpawnSetups` worked live).

### MetalHandleMoulds

[MetalHandleMoulds](https://github.com/CG-Nik/MetalHandleMoulds) by CG-Nik (v6, MIT) is the reference content mod on [CustomRecipesAPI](https://github.com/CG-Nik/CustomRecipesAPI). It adds moulds for seven metal handles: six come from the Standard Mould Press or as loot, and the knuckle (fist) handle only as a Hebios mould. Its moulds are 3401 to 3407, for the items 46034, 40154, 25450, 22576, 36240, 61562 and 19208, with smelter output offsets on three of them: the Large Cool handle (40154) at (0, -0.4, -1.1), the Medium Cool handle (25450) at (0, -0.2, -0.7) and the Medium Curved handle (22576) at (0, 0, -0.1). It loads its `MouldDefinition`s and meshes from an embedded asset bundle with `AssetBundle.LoadFromStream` and registers each one with `SetUpMould`.

The headset build is [MetalHandleMoulds Quest](https://github.com/TownshipHarbor/MetalHandleMoulds), which depends on [CustomRecipesAPI Quest](https://github.com/TownshipHarbor/CustomRecipesAPI). The bundle holds only portable objects (MonoBehaviours, meshes and one MonoScript), so the Android bundle is the same bundle with its target platform field changed from 19 (StandaloneWindows64) to 13 (Android). Quest has no `AssetBundle.LoadFromStream`, so the port writes the bytes to a file under `UserData/MetalHandleMoulds/` and uses `LoadFromFile`, and it sets `DontUnloadUnusedAsset` on the definitions and meshes. Verified on a local test server, never run on a headset. The details are in Metal Handle Moulds (see `porting/case-studies/metalhandlemoulds.md`) and Assets on Quest (see `quest/assets-on-quest.md`).

> **Check: Check mould graphics against a client**
>
> A headless server never draws a mould's face (its mesh reads as None there). Compare mould graphics against a real client running the mod, not against the server.

The author recommends [Enough Iron!](https://github.com/Circl-NoE/EnoughIron) by Circl-NoE alongside it, so handles are not drawn as iron.

## Forge and recycler

- `meltingPoint` and `internalThermalConductivity` are never read by the game.
- Heat-up rate is `receiveThermalConductivity`. Air cooling is `sourceThermalConductivity`.
- Forging has a floor but no ceiling: a hit below `glowingStart` adds no progress, progress per hit rises in a straight line to full at `glowingEnd`, and it stays full above that (`MetalHeatPoint.UpdateGlow`). The Recycler melts a part once it has reached `glowingEnd`.
- Progress per hit is the hit's damage (swing quality and the hammer head's `damageMultiplier` are in it) times the blank's `forgeMultiplier` times its glow. A higher `forgeMultiplier` therefore needs FEWER hits, and 0 can never be forged.
- Hardness gates MINING on the hitting client. It does not gate forging in the unmodded game: the check reads the struck object's `ImpactDetector.HardnessLevel`, and no forging blank has one (all 34 prefabs with a `ForgedModel` are saved with 0 and none listens to its material). Read from the code and the asset files, not hammer-tested.
- Recycler yield is the part's `ingotValue` times `recycleEfficiency` (0.6 by default). It spawns `CurrentMaterial.SourceMaterialHash` as a PREFAB, and it throws on any material whose `sourceMaterialHash` is 0: Tin, Brass, Aluminium and the two training metals (TrainingMetalCold and TrainingMetalHot).
- The town forge is not always lit. Light it before a test.

Heat glow: castings spawn at 0 °C (already dim). Ingots and cast parts show heat through `_ForcedTemperature` from absolute temperature (23 °C maps to 0, 1200 °C to 1); blanks use vertex colour from the metal's own window; finished blades stay on `MetalNonForging`. A live shader dump showed `_Emission` on both `Custom/Metal` and `MetalNonForging`; whether a steady glow renders is unverified. A new metal needs colour channels A and B filled and `atlasedMaterial` set.

Reference stats: Mythril (material 31174) damage 2.5, durability 3, hardness 4, weight 0.75. Darksteel (55232) 3, 3.5, 4 and 1.5.

## Adding a new metal

A new metal is a `PhysicalMaterial`, an ingot Item and prefab, and smelting recipes, plus whatever ores and drops feed it. Every one of those identifiers crosses the wire, so the metal needs a mod on every client. The rules below come from building one (verified on a local test server) and from reviewing two third-party metal mods.

### Numbers

> **Rule: Material, Item and prefab hashes fit in 16 bits; recipe hashes stay below 2^31**
>
> Custom Item, prefab and `PhysicalMaterial` numbers must be 1 to 65535 with unique low 16 bits: crafting station pieces, spawns and timber send them as 16 bits (`SerializeHashed` is 16 bits; so is `GenericCraftingPiece.SyncState`). A material over 16 bits turns bag buckles into ghost slots and nails never activate. `SmeltingRecipe` hashes must be below 2^31, because a save made mid-smelt compares the hash signed against unsigned. Community recipe sets with hashes such as 3959685121 break those saves.

High numbers are not free: vanilla already uses 64118, 64134, 64136, 64146 and 64172, so the block 64101 to 64199 is not empty. Check a whole block against a full prefab and item dump before you claim it, and record it in the hash registry (see `reference/hash-ranges.md`).

Bag buckles are Hard Metal Small Bits (mould 6242) on channel A, and each buckle keeps its own metal on the finished bag, which makes a bag a good test object: build one with the new metal's buckle and look at it. The piece pops out after `nailTime` (20 s) if it did not seat.

### The shared ingot

> **Trap: Iron ingots cast as the modded metal**
>
> **Cause.** A metal mod that instantiates the Iron Item and writes the new material into the `Ingot` it finds in the copy's components is writing into Iron's SHARED `Ingot` ScriptableObject. Every Iron ingot then casts as whichever metal wrote last. Verified live on a test server against a third-party metal mod's server half.
>
> **Rule.** Instantiate the `Ingot`, swap the instance into the copy's components, then set `physicalMaterial` and `smeltingDuration` on your own instance. Ship a boot self-check that compares Iron's ingot material before and after your setup.
>
> **Check.** Smelt vanilla iron and cast it after your mod loads.

Also set `sourceMaterialHash` on the new material, or recycling returns the template's ingot.

### Registration timing

`SmelterUnlockManager.Awake` freezes the tiers per smelter and `MouldDefinition.CheckInitialize` fills its lists once. Register materials, ingots and recipes before the first smelter wakes and the first mould spawns. Registering from `PrefabManager.PrepareSpawnSetups` worked live. Prefab registration itself needs `PrepareSpawnSetups` plus `AddToPrefabMap`, because the prefab map is null until the first lookup. From a code read: `MouldDefinition.CheckInitialize` runs on the first `GetDefinition(Item)` or `GetRandom()`, so register before that or null the static `definitions` and `findable` caches. The smelter itself reads `Mould.Definition` off the held mould, so a custom mould works in a smelter whatever the cache holds. `SmeltingRecipe`, `SmelterUpgrades` and `PhysicalMaterial` have no gameplay enumerator.

### Ores and drops

A new ore can be a clone of an existing one with its `Ore` tag kept (for example a tin ore cloned from Copper Ore, Item 42614 and prefab 2484). It then needs to drop from something:

- Ore nodes are `HealthObject` plus `MultiSpawner`. Drops roll once per break, server only, with the chunk's attributes.
- Coal nodes have fixed counts (6, 7, 6) and no table. To add a drop, append your own `Distribution` (for a single item, chance is 1 minus `nullChance`) and append its count at the END of `count`: `MultiSpawner.count` is one list for both prefabs and tables. A `Distribution` built by reflection needs an empty `multipliers` array.
- Geode Tier 1 has its own table, 15226. Generic Stone, 24360, is shared by 6 boulders and 14 Turabada, so do not put rares there.
- Attribute curves key on the asset by reference. A depth gate (`AttributeCurveRange` on `_Depth`) must use THE asset: `GlobalSettings<SpecialBiomeAttributes>.Instance.Depth == Resources.Load("Caves/Attributes/_Depth")`. A look-alike instance never matches. Self-test the reference before appending.
- Turabada: 13804, Large 41172, Short 63878, Gold 37176, Iron 8298, Silver 45716, Mythril 62968, Copper 39056. The cave population 33910 rolls Distribution 38706. Their drops come from a "Killed Drops" child plus the root `MultiSpawner`.
- Chest loot (`LootTable`) is server only and keyed by Item. Appends reach every chest at its next refill. Preset loot entries need an `ObjectPipeline`, which caches at `cacheDepth` (`Reset()` is public). This is not the same type as the `PresetLootSet` registry, which nothing enumerates.

Appending your own `Alta.Caves.Distribution` to the root `MultiSpawner` of the chosen nodes is verified only as far as a server log showing the appended counts; drops in hand have not been seen live.

A second route adds an entry to an existing table instead of a new table. To make the Blue Flower (prefab 23514) come out of broken cave mushrooms, append one `Alta.Caves.Distribution.Item` to the cave mushroom `Distribution` (hash 24890). Verified on a local test server. The item is built by reflection on its base type: `topic` = the flower prefab, `baseValue` = its weight (the mushroom itself weighs 1), `noAttributeValue` = 0 (so nothing above ground), and `multipliers` = one `new AttributeCurveRange(depth, curve, -1f, maxDepth)`, where `depth` is `SpecialBiomeAttributes.Instance.Depth` and the curve rises to full weight at the cave layer you choose. The list is the `items` field on the `Distribution` base type. Check for an existing item with the same topic first, so a second run adds nothing.

### Registering one ingot, step by step

Each metal needs its own `Ingot` instance, and per-metal durability goes through a postfix (see Repair and durability (see `systems/repair-and-durability.md`); vanilla gives a worn item a full new durability budget at each restart). A new metal needs a mod on every client.

The order that works (verified on a local test server): clone the `PhysicalMaterial` and write its numbers by reflection; instantiate the source ingot's `Ingot` component, set `smeltingDuration` and `physicalMaterial` on it and swap it into the cloned Item's `components`; clone the Item under its new hash; instantiate the template ingot prefab under an inactive holder, set `NetworkPrefab.hash`, point its `Pickup.Item` at the clone, and set every `PhysicalMaterialPart.physicalMaterial` and `BasicMeltingModel.physicalMaterial` in it; `AddToPrefabMap`; build the `SmeltingRecipe` with `ScriptableObject.CreateInstance` (fields `duration`, `input`, `output`) and append it and the material to the tier arrays (`recipes`, `physicalMaterials`, read, modify, write) before smelters wake; finally add the Item to the `AllowedMaterials.Items` list of mould 22952 (the Axe Head Curve Mould, which takes every ingot) if it is not there. End with a boot self-check that logs the result per metal and confirms the source Iron ingot is still Iron.

## Libraries by other authors

Most public metal content is built on two libraries, and a third ties them together.

[MateriaLib](https://github.com/Circl-NoE/ATTMateriaLib) by Circl-NoE (1.3.0, MIT) adds materials: metals, woods, leather, canvas and rope, with ingots, smelter tiers and loot distributions. It must be on the client and the server. It targets .NET Framework 4.8, so a net472 mod cannot reference it (MSB3274); dependants add `[assembly: MelonAdditionalDependencies("MateriaLib")]`.

- `LibMaterial` wraps a `PhysicalMaterial`. Constructors: `(string name, int hash)` (clone of Iron, material 1), `(name, hash, MaterialType)` (metal clones Iron 1, wood clones oak 24722, leather Dais leather 33384, canvas 61790, rope 35204), `(name, hash, PhysicalMaterial)`, `(PhysicalMaterial)`.
- Fields: `ingot` (GameObject), `unlockAt` (0 default smelter, 1 to 3 the gem tiers), `addToList` (default true; set false when wrapping an existing material, or setup tries to re-add its hash), `useDurabilityMultiplier` (default false), `distributionConfig`.
- `Configure(MaterialConfig)` copies nullable overrides onto the material: SourceThermalConductivity, RecieveThermalConductivity (spelled that way), InternalThermalConductivity, GlowingStart, GlowingEnd, ForgeMultiplier, MeltingPoint, MaxTemperatureForParticles, NailHealthMultiplier, MaxCraftingDamageMultiplier, DamageMultiplier, DurabilityMultiplier, Density, WeightMultiplier, TightnessMultiplier, TightnessBowImpact, MinimumProjectileWeight, MaxInvalidProjectileVelocityMultiplier, NoiseMultiplier, HardnessLevel. Remember that MeltingPoint and InternalThermalConductivity do nothing in the game.
- `ReplaceAllMaterials` (per type), `ReplaceMaterialsInChannel(channel, ...)` (sets `materialChannels[channel].material`, `.atlasedMaterial`, `.nonDeformingMaterial`), `GetMaterialFromChannelSpot(channel, spot)`, static `LibMaterial.NewMaterials`.
- `DistributionConfig.CreateDefault(base, noAttribute, type)` adds the material to a loot `Distribution` (metal distribution 43946, leather 49220).
- Events on `Main`: `PreSetupMaterial`, `SetupMaterial`, `PostSetupMaterial`, `PostSetupIngots`, fired in `OnLateInitializeMelon`. After setup it adds each listed material to `HashedGeneralValue<PhysicalMaterial>.items`, adds ingots to the Axe Head Curve Mould's (22952) `allowedMaterials`, and adds them to the `SmelterUpgrades` lists listed above.

[CustomRecipesAPI](https://github.com/CG-Nik/CustomRecipesAPI) by CG-Nik supplies the smelting recipe and mould calls; its API is on Crafting and recipes (see `systems/crafting-and-recipes.md`).

[Crucible](https://github.com/WatermelonFrogy/Crucible) by WatermelonFrogy (early development, no release seen) turns JSON content packs into materials, ingots and smelting recipes over both libraries. It requires [TavernLib](https://github.com/ModdingTavern/TavernLib), [MateriaLib](https://github.com/Circl-NoE/ATTMateriaLib) 1.3.0 or newer and [CustomRecipesAPI](https://github.com/CG-Nik/CustomRecipesAPI), and the server and every player need [Crucible](https://github.com/WatermelonFrogy/Crucible) and the SAME packs, including each pack's `crucible.lock.json`.

- Packs live under `UserData/Crucible/packs/<pack>/`: `manifest.json`, `crucible.lock.json`, `materials/*.json`, `recipes/*.json`. The manifest `id` is the namespace (`example:orangenium`). Ids match `^[a-z0-9_-]{1,48}$` and `^([a-z0-9_-]{1,48}):([a-z0-9_]{1,64})$`; files are at most 256 KB.
- Material JSON: `type: "material"`, `id`, `displayName`, `kind`, `properties` ([MateriaLib](https://github.com/Circl-NoE/ATTMateriaLib) `MaterialConfig` names), `visuals.shader` (shader property overrides such as `_ColorA`, `_ColorB` as `#RRGGBB`), `ingot` (`enabled`, `templateItemHash` such as 7204, `spawnableByCommand`), `listed`, `unlockAt`.
- Recipe JSON: `type: "smeltingRecipe"`, `inputs` and `outputs` of `{item, count}` where `item` is a vanilla enum name (`IronIngot`, `CopperOre`), a hash, or `<id>#ingot`; `duration`; `smelterUpgrades`; `addToDefaultUpgrades`.
- It hooks `MateriaLib.Main.SetupMaterial`, `MateriaLib.Main.PostSetupIngots` and `CustomRecipesAPI.Core.SetUpRecipes`, and builds recipes only once both libraries' events have fired.
- Each material is a `LibMaterial` set up with `Configure`. Shader overrides go onto instantiated copies of the main and atlas materials, applied with `lib.ReplaceAllMaterials`. The ingot is built from the template item, added to `CustomRecipesAPI.Core.itemsToAddToSmelter` so the ore docks take it, and tied to its metal through the private `PhysicalMaterial.sourceMaterialHash` field. A recipe is a clone of a template `SmeltingRecipe`, set up with `CustomRecipesAPI.Core.SetUpSmeltingRecipe(recipe, inputs, outputs, firstUpgrade, addToDefault)` and `AddSmeltingRecipeToSmelterUpgrades`.
- It picks numbers from the content ids and writes them to `crucible.lock.json`. Ship that file with the pack. Authors may force `hash`, `ingot.itemHash` and `ingot.prefabHash`.

[Crucible](https://github.com/WatermelonFrogy/Crucible) has no cast-time setting, and `listed: false` skips material registration.

> **Rule: Check every number picked from a hash against a full dump**
>
> A number derived by hashing a content id can land on a vanilla prefab: one such lock gave a pack prefab the number of the vanilla Breakable Root Ground 02. Keep picked numbers in 16 bits, check them against existing items, prefabs and materials, and register prefabs through `PrepareSpawnSetups` plus `AddToPrefabMap`.

One more mod on these libraries shows the server-only side: [Easycook](https://github.com/calebv2/Cooking-made-easy) by VMan registers one `SmeltingRecipe` per `Cookable` (raw prefab to `cookedVersion`) into every `SmelterUpgrades` tier through [CustomRecipesAPI](https://github.com/CG-Nik/CustomRecipesAPI), with a `Smelter.Initialize` postfix that widens the non-input dock filters. It is server only by construction, because the ore slots are drop-in (research only).

> **Quest: Which half a headset needs**
>
> The Quest build never runs server code. For smelting content that means a headset needs only what the client resolves: mould definitions, hand-dock filters and chisel definitions. [CustomRecipesAPI Quest](https://github.com/TownshipHarbor/CustomRecipesAPI) carries exactly those and no smelting patch, and [MetalHandleMoulds Quest](https://github.com/TownshipHarbor/MetalHandleMoulds) adds the moulds. Smelting recipes over existing items need nothing on the headset.

## What goes wrong, in short

- A recipe never runs: another recipe (often vanilla) has the same input type set, or the recipe has more than 2 input types.
- An ingot can no longer be cast: a recipe takes that one ingot type as its only input and wins before `CheckMould`.
- A registered mould or smelter metal never shows: it was registered after the tables froze.
- Iron casts as your metal: the shared `Ingot`.
- Buckles invisible, nails never seat, or a mid-smelt save lost: a material hash over 16 bits or a recipe hash at or above 2^31.
- Recycling returns the wrong ingot: `sourceMaterialHash` not set.
- A fuel slot jams: a 0-second fuel.

More in Items, entities and the world traps (see `traps/items-entities-world.md`) and Progression and registries traps (see `traps/progression-and-registries.md`).


---

# Repair and durability

File: `systems/repair-and-durability.md`

Repair boxes, a repair shop and durability by material.

The game has two things called repair that have nothing to do with each other. A repair box is a world station: players put materials into it and it builds something (a bridge, a staircase, any prefab). Durability is the wear on a tool, which the base game never restores. This page covers the native repair box and how a server mod drives it, a third-party repair shop that fixes worn tools for coins, how durability is stored and how to repair an item from code, the dead per-material durability multiplier and the mods that make it work, and how to bind world fixtures such as boxes so they survive a chunk reload.

Proof levels: the repair box was verified live (a box that ate 3 Flint and built a Lectern, both through the native verb and from mod code). The repair shop's Quest port was verified on a local test server. Durability internals come from reading the decompiled game (research only) unless marked.

## Repair boxes

A repair box is the prefab `Repair_Box` (prefab hash 3458). Its component is `RepairBox`, component hash 3820454400. Component hashes are 32-bit hashes of the type name; prefab hashes are small numbers. Do not confuse them, and do not confuse either with Item hashes (Entities, prefabs and hashes (see `server/entities-and-prefabs.md`)).

A box takes up to three input items with counts. When the inputs are paid in, `Act()` produces the output. Everything is server side and replicates through the box's own sync, so vanilla players use modded boxes with nothing installed. That makes repair boxes the cheapest crafting station a server can add: any recipe, any output, no client mod.

### The native console verb

The game ships `repair-box <player> <item> <n> <prefab>` in the console module `Alta.Console.Commands.RepairBoxModule` (it is the module's default verb). It is gated `[ServerOnly][PlayOnly][NonSimpleServer("debug_features")]`. Whether it shows in `help` on your server is the answer to whether the gate lets you use it. Verified live: `repair-box` built a box that took 3 Flint and produced a Lectern (prefab 59986).

The module is declared `[Module("repair-box", ...)]` and its default verb has a null command name (`[Command(null, "")]`), which is why you type no verb word. It has overloads for one, two and three input items, plus overloads that add a trailing local offset for the output; the default output offset is `Vector3.forward * 5f`. The module also has `repair-box list-items`. On the gate: `NonSimpleServerAttribute.Check` returns true unconditionally when `NetworkSceneManager.Current.IsSimpleServer` is false, so on an ordinary dedicated server the `debug_features` flag never matters. `RequirementsAreMet` also gates the `help` listing, which is why `help` is a reliable test. Read from the decompiled game, and consistent with the live run above.

### Driving a box from code

The public setters mean no save-string surgery:

```csharp
public void SetupInput(Item item1, uint count1, Item item2 = null, uint count2 = 0u, Item item3 = null, uint count3 = 0u)
public void SetupOutput(NetworkPrefab spawning, Vector3 spawnPosition = default, bool isRepeatable = true)
```

`spawnPosition` is a LOCAL offset; `default` keeps the prefab's own anchor. `Act()` is public and server-gated. Item arguments take Items (resolve them by name, see Item naming (see `server/item-names.md`)), prefab arguments take prefabs. The prefab converter refuses any prefab with `CanBeSpawnedThroughCommand == false`.

Steps to add a box from a mod:

1. Spawn `Repair_Box` (3458) where you want it (Spawning and save strings (see `server/spawning.md`)).
2. Call `SetupInput` with all six arguments. It cannot clear a slot (each slot is guarded by `if (item2 != null)`), so passing fewer leaves old inputs in place.
3. Call `SetupOutput(prefab, localOffset, true)`. Keep it repeatable.
4. If the box ever had a static output, clear its `staticHash` (see below).
5. Counts are 10 bits on the wire: 1023 at most.

The full surface a box needs, if you wrap it in your own console commands: list boxes, read one box's inputs and outputs, spawn, set the output (prefab, repeatable or not), set the inputs, set a `SetPieceData` output, set a `staticHash`, and reset.

The gaps in the native verb: there is no read verb; it can only spawn, so it cannot re-point a world box or one that survived a restart; there is no reset; it sets only the `spawning` output; and outputs go through `NetworkPrefabConverter`, which returns null for `CanBeSpawnedThroughCommand == false` and dereferences before its null check, so an unknown prefab name comes back as "incorrect parameter types" rather than "not found". Resolve prefabs through `PrefabManager` yourself.

To re-point an existing box from code:

1. Read the box's current inputs and outputs from its `RepairBox` component.
2. Call `SetupOutput(prefab, localOffset, false)` for a one-shot box, or `true` for repeatable.
3. Call `SetupInput` with all six arguments.
4. For a world static, load the area first and confirm the static with `debug static check-current`, then set the box's `staticHash`.

Setting the inputs and a static on an existing box is built, not run.

### What a box can output

`Act()` checks three outputs in a fixed order:

1. `staticHash`: a repairable world static, applied through `ModifiableStaticManager.ChangeModifications`.
2. `spawning`: a prefab (this and the next are tried inside `CheckSpawn()`).
3. `spawningData`: a `SetPieceData` (a `HashedGeneralValue<SetPieceData>` with a public `DynamicData` setter, the same type blueprints move).

The repairable world statics are the game's own "donate iron, the village gets a bridge" sites. `debug static list` (in `DebuggingCommandModule.StaticCommandSubModule`) lists them, alongside `check-current`, `modify <hash> <bool>` and `fix <hashes...>`:

| Static | Hash |
| --- | --- |
| Blacksmith Stairs | 21316 |
| Carpentry Bridge | 10984 |
| Cliff Zone Stairs | 16746 |
| Field to Town Bridge | 46504 |
| Forge Shrine Stairs | 48548 |
| Glade Shortcut | 9046 |
| Glade Bridge | 59306 |
| Maze Bridge | 29822 |
| Mining Shrine Access Bridge | 2518 |
| Water Well | 43732 |
| Woodcut Shrine Path | 3692 |
| Woodcut Shrine Shortcut | 32808 |

`check-current` dumps `ModifiableStaticManager.objectMap`. A hash that is absent from the map reads "False", so a static in an unloaded chunk looks broken when it is only not loaded. The list was verified live to match the decompiled game. `debug static` has no policy gate beyond `[ServerOnly][PlayOnly]`. For set pieces the game has no console listing: enumerate `HashedGeneralValue<SetPieceData>.All` from code to see what exists.

On simple servers, boxes flagged `ignoreMaterialOnSimpleServer` drop their material requirement (the Mountain Pass bridge takes oak).

### Save data

Version 5 of the box's save (`RepairBoxSaveData`) holds `Item[] items`, `isRepeatable`, `isDone`, the spawn position and rotation, `NetworkPrefab spawning`, `uint staticHash`, `canBeUndone`, `SetPieceData spawningData` and `wasBuiltByDevTool`. An empty box is simply `isDone = true`; there is no separate recipe object.

Hashes in a box's save string: 63682, a hash an offline string tool choked on in a real empty-box string, is a prefab hash, not a component hash (it sits in the small prefab range, like Lectern 59986 and Flint 39484). The same string also carries the SetPiece component hash 2400796504 beside the `RepairBox` component. Prefab hashes cannot be resolved offline, because `PrefabManager` loads them at runtime from `Resources.LoadAll<NetworkPrefab>("Network Prefabs")`. A hand-written repair box save string is not deliverable either: [att-string-transcoder](https://github.com/mdingena/att-string-transcoder) has no codec for the component. Use the setters.

### Box lifecycle

The repeatable case was verified live:

- A REPEATABLE box re-opens the instant it finishes (`isRepeatable` sets `isDone=false`). It reads `done: false` forever, accepts items forever and never removes itself, so a reset on it finds the box already open, which is correct. The native verb defaults to repeatable (it passes two arguments).
- A ONE-SHOT box: `Repair()` hangs `RejectDock` on all three docks and `Finish()` sets `SaveMode.Ignore`. The box vanishes at the NEXT restart, not at the moment it builds.
- Only a `staticHash` box destroys its own entity, and only on the next load (`CheckForStaticContentAlreadyCompleted`).

The one-shot points come from the decompile and have not been run live. The vanilla Water Well box reads 300 Sandstone Stone, 50 Woodcut Wedge and 10 Grass Clump, with the prefab `Water Well Dynamic` (14364) as its output: a prefab output, not a `staticHash` (verified live).

### Repair box traps

> **Trap: The box ignores the prefab you just set**
>
> **Cause.** `staticHash` is checked first. A leftover static hash silently beats a prefab output.
>
> **Rule.** Clear `staticHash` whenever you switch a box to a prefab output.
>
> **Check.** Read the field after setup, then pay the box and watch what appears.

> **Trap: A completed box is gone after a restart**
>
> **Cause.** A non-repeatable box deletes itself from the save on completion (`SaveMode.Ignore`).
>
> **Rule.** Default to `isRepeatable = true`.
>
> **Check.** Complete a box, restart, and look for it.

> **Trap: The output appears in the wrong place after a reload**
>
> **Cause.** `SetupOutput` takes a LOCAL offset, but the spawn anchor is saved in WORLD space.
>
> **Rule.** Convert before you compare or re-apply a saved anchor. When moving a box, set the output again.
>
> **Check.** Move a box, restart, pay it, and see where the output lands.

The smaller ones:

- Re-running `Prepare()` leaks dock filters. Unsubscribe the old handler through `EventInfo.RemoveEventHandler`; a finished one-shot box also carries `RejectDock`.
- The cost ghost (the preview of what the box wants) is sticky until its dock is emptied: it is spawned only `if (!costDock.HasDockedPickup)`, so empty the dock when you change the item.
- Clients redraw from `sync` (SyncA), not from `syncDone`.
- `UnRepair()` refuses a one-shot box completed by the dev tool until `wasCompletedByDevTool` is cleared. Its gate is `isRepeatable || IsRepairBoxDone`, with `IsRepairBoxDone = isDone && !wasCompletedByDevTool`.
- `ISavableFull.LoadSetup` rebinds `destroying` to the first child `NetworkPrefab`, so a box parented to a chunk spawns its output as `SaveMode.Child`.

> **Trap: A valuable repair box output on a public server**
>
> **Cause.** Whether the server checks who may complete a box is not proven. Research only.
>
> **Rule.** Do not put a valuable output behind a repair box on a public server without a server-side check that only a payment of the real inputs completes it. See Server trust (see `hosting/server-trust.md`).
>
> **Check.** On a test server, confirm that a box completes only when its inputs are paid.

A repair box also works as a kiosk: take gold coins as the input and spawn the purchase as the output (built, not run).

## The repair shop

[ATT Repair Shop Standalone](https://github.com/calebv2/ATT-Repair-Shop-Standalone) by VMan (0.2.30) is a repair shop structure where NPC workers repair worn tools for coins. A player puts a worn tool in the intake, reads the quote, pays coins, and collects the repaired item while animated workers do the job. It is a server mod plus a PC client mod with three asset bundles (map, UI, worker props) and seven custom shaders, and the server needs [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) 1.0.4. VMan allows anyone to port his mods.

How the server builds it, as far as the port had to reproduce it:

- The server key is `ATT_RepairShop_Standalone (RepairShop)`.
- The shop prefab is assembled at start from parts of the game's own prefabs: the first `Smelter` in `PrefabManager.AllPrefabs` donates `oreDocks[0]`, and the storage, intake, coin and collection docks are copies of that donor with a NEW `PickupDock` (14 serialized fields copied, the old dock destroyed). It also carries a hidden copy of the native Repair Box 3458.
- Embedded entities are hashed 1 to N in the author's order, and the client binds them BY INDEX.
- The shop's `RepairService` component has no network serialisation; clients learn the shop's state from a JSON board on entity message 96.
- The client handshake is the console command `repairshop ping <nonce>`, sent through `CommandSync`. The server replies with hidden text `REPAIR_SHOP_READY_V1|nonce` and `CLONE_V1|id` lines for its worker clones, which are copies of `PlayerLikeSpectralGhost` (57494).
- [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) traffic uses connection message 18 (Message number registry (see `reference/message-numbers.md`)).

Placement: the shop has no fixed spot. An admin spawns it with `spawn "<player>" ATT_RepairShop_Standalone` (the reply carries the `Identifier`), then moves it with `select <id>`, `select move exact X,Y,Z` and `select rotate exact 0,R,0`. A plain spawn puts the root 2 m ahead at head height; the floor sits 0.31 m above the root, so set Y to the standing player's feet minus about 0.26. The footprint runs from about -4.7 to 13.7 m on local x and -7.2 to 6.7 m on local z, and the plinth hides about 3 m of slope, so look for a flat area around 20 by 15 m. These numbers were measured on release 0.2.30 while testing the port; a later release may differ.

> **Trap: A coin payment is refunded before the repair starts**
>
> **Cause.** The shop refunds a coin payment after 30 s idle.
>
> **Rule.** Drop the coins and press pay promptly. The pay button needs a press motion (hand in front, then in).
>
> **Check.** Seen on a local test server.

> **Quest: Repair Shop on a headset**
>
> [Repair Shop Quest](https://github.com/TownshipHarbor/RepairShop) is our port of the client half (0.1.0). The server keeps the author's PC server DLL and [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) 1.0.4. The PC bundles and shaders cannot load on Android, so the port bakes them offline into an embedded pack drawn with the game's own shaders, uses TextMeshPro because Quest strips most `TextMesh` setters, and rewrites the worker animation without injected MonoBehaviours. Message 18 has only one handler per connection on Quest, so the port's handler runs last and forwards the data to other mods that need it. Verified on a local test server (intake, quote, coins, order accepted, repair done); not run on a headset. The full story is in Repair Shop (see `porting/case-studies/repairshop.md`).

## How durability is stored

Wear lives on `DurabilityModule : NetworkEntityBehaviour, ISavable<DurabilityModuleSaveData>`. Its private `integrity` field is a float from 0 to 1 and the ONLY persisted field; `Integrity` is the public getter and `CurrentStage` the visual stage.

- A crafted tool has no single durability: each part that has a `DurabilityModule` keeps its own pool. Only a part with `CraftingPart.addDurabilityToSlot` attaches through `AttachedTo` and `attachedModules`, and it attaches to the nearest part up the chain that lacks the flag and has a module, not to the root as such. In the shipped game that is 22 small add-ons (most guards and pommels, the Craft Piece Side pieces, the Shield Core middles). An attached part adds its `currentDurability` to its host and then loses the same fraction as the host on every hit. Heads, blades, handles and rods never attach. One hit wears both the striking part and the tool's root part, each against its own pool, so a handle with a module wears every time its head hits.
- Wear per hit is `DurabilityGlobalSettings.EvaluateEfectivenessDamage(effectiveness)` times `DurabilityLostMultiplier`, and `AffectDurability` then multiplies that by the part's `DurabilitySettings.DamageConversion` (0.3 on the five pool classes). Only the `DurabilitySaveEnchantment` changes `DurabilityLostMultiplier`, and effectiveness is swing quality times the hand and handle multipliers. There is no material term: a material's damage never changes how fast it wears.
- A part whose settings have `IsChanceBasedDurability` has no pool: each hit breaks it outright with a chance of its `Durability` value to the power of the damage (so a weaker hit breaks it more often). For every other part the wear amount is damage divided by `currentDurability`, and integrity and `currentDurability` are both multiplied by (1 minus that amount), so integrity falls linearly by damage over full durability on each hit.
- `integrity <= 0` breaks the item on the next `CheckBreak()`, which calls `Pickup.Break()`. Some templates (the Short Sword) have only one entry in `DurabilityModule.stageVisuals` (threshold 0), so they show no wear until they break.

> **Trap: A worn tool reports full durability**
>
> **Cause.** You read only the root's module. Every part has its own, and the root is often not the most worn: an edge blade has a pool of 60 and most handles 130, so the blade breaks while the handle still reads about half.
>
> **Rule.** Use `GetComponentsInChildren<DurabilityModule>()` and report the worst integrity.
>
> **Check.** Inspect a worn crafted axe and compare the root against the per-part breakdown.

### Repairing from code

There is no public repair. `AffectDurability(float)` can only damage: it returns early on `damage <= 0`. The nearest thing in the game is `IEntityReplaceHandler.ReplacedWith`, which copies wear onto a replacement entity: it sets `integrity` and calls `OnDurabilityChanged(hasEffects: false)`, nothing more. A repair in place also has to refill the pool, so it takes three steps:

1. Set the private `integrity` field by reflection.
2. Call the private `ReevaluateRemainingDurabilityFromIntegrity()` to refill `currentDurability`. The game itself never calls it, and it works from `baseDurability`, so the repaired part also gets the material's otherwise unused `durabilityMultiplier` (see Durability by material below).
3. Call `OnDurabilityChanged(hasEffects: false)`.

Do it for every part module of the item, on the server.

### The restart repair

`DurabilityModule.Load` restores integrity only. On load, `Awake` first sets `currentDurability = baseDurability = settings.Durability`, then each saved component loads in order, then `InitializeWithChildrenAsServer` runs, where `PhysicalMaterialPart` calls `SetMaterial` again. Because only integrity comes back, a worn item's absolute durability is recomputed after a restart, and worn items wear slower than they should afterwards. Research only.

## Durability by material

Every `PhysicalMaterial` has a `durabilityMultiplier`, and the game never uses it. `UpdateMaterial` multiplies `baseDurability` by it (and multiplies again on each `SetMaterial`, so it compounds), but the private `ReevaluateRemainingDurabilityFromIntegrity` that would copy the result into the live value has no caller. So a Carsi pickaxe wears exactly as fast as a copper one. This was re-read on the decompiled game build 1.7.2.1.

The values the game ships, which do nothing until a mod uses them:

| Material | Multiplier |
| --- | --- |
| Carsi | 5 |
| Darksteel, Evinon | 3.5 |
| Mythril | 3 |
| Silver, Ash | 2 |
| Viridium (Orchi Alloy, 16222), White Gold, Aluminium | 1.5 |
| Redwood, Walnut | 1.4 |
| Iron, Brass, Oak, Birch, leather, canvas, rope | 1 |
| Red Iron | 0.85 |
| Tin | 0.8 |
| Copper | 0.7 |
| Gold | 0.5 |

### Making it work

Per-material durability needs a postfix on `PhysicalMaterialPart.SetMaterial` or `DurabilityModule.UpdateMaterial` that writes the real value, plus the load fix. The working version patches three methods: `DurabilityModule.UpdateMaterial`, the explicit-interface `ISavable<DurabilityModuleSaveData>.Load`, and `Alta.Networking.IEntityReplaceHandler.ReplacedWith`. Each sets `baseDurability` to `DurabilitySettings.Durability` times the product of the opted-in part multipliers (only parts whose `durabilityModule` is this module), calls the private `ReevaluateRemainingDurabilityFromIntegrity`, and pushes the change to `AttachedTo.currentDurability`. Chance-based durability settings (`IsChanceBasedDurability`) are skipped.

Two public mods touch this:

- [MateriaLib](https://github.com/Circl-NoE/ATTMateriaLib) 1.3.0 by Circl-NoE carries the fix. We contributed the fix upstream: per-material opt-in through `LibMaterial.useDurabilityMultiplier` (default false), and setup events that invoke each subscriber in its own try/catch so one failing subscriber does not stop the others. Modules are tracked in a pruned `HashSet<DurabilityModule>`; a `ConditionalWeakTable` was avoided on Unity's Boehm garbage collector. Installed on client and server.
- [ViridiumBuff](https://github.com/CG-Nik/ViridiumBuff) by CG-Nik (server only) raises Viridium's `damageMultiplier` from 1.75 to 2 and `durabilityMultiplier` from 1.5 to 4.5 by reflection. A `durabilityMultiplier` counts only where a fix like the one above reads it, so pair it with [MateriaLib](https://github.com/Circl-NoE/ATTMateriaLib): wrapping Viridium in a `LibMaterial` with the opt-in makes the value apply. Note what that means: since the game ignores the shipped 1.5, Viridium wears like any other metal today, and 4.5 makes it 4.5 times tougher than it is now.

Because wear is computed on the server, the fix also works as a server-only drop-in with no client install (built, not run). Points for such a mod:

- Use the same math as [MateriaLib](https://github.com/Circl-NoE/ATTMateriaLib) (the product of part factors), so running both is safe.
- Bind the private members by reflection with a bind check (`durabilitySettings`, `baseDurability`, `currentDurability`, `ReevaluateRemainingDurabilityFromIntegrity`, `PhysicalMaterialPart.durabilityModule`), switch off with an error on an unexpected game version, and log when not all three patches went in.
- Run only on a server: `ApplicationManager.IsHeadless || CommandLineArguments.Contains(CommandLineArguments.StartServerArgument)`.
- Write a material's field only when the configured value differs from the game value, so another mod's change still wins at default.
- Items keep their wear, and uninstalling returns to normal speed.

Opting a vanilla material in through [MateriaLib](https://github.com/Circl-NoE/ATTMateriaLib):

```csharp
PhysicalMaterial pm = HashedGeneralValue<PhysicalMaterial>.Get(hash);
LibMaterial lib = new LibMaterial(pm);
lib.addToList = false;
lib.useDurabilityMultiplier = true;
LibMaterial.NewMaterials.Add(lib);
```

Do it before items spawn (for example in `OnLateInitializeMelon` on the server). `GetMultiplier` reads `NewMaterials` on every `UpdateMaterial`, so timing only has to beat item spawns. Target net48 and add `[assembly: MelonAdditionalDependencies("MateriaLib")]`. To change the value as well, set the private `durabilityMultiplier` field by reflection first; for a material of your own, pass it in `MaterialConfig.DurabilityMultiplier` through `Configure`.

To opt all 19 base-game metals and woods in at once, these are their `PhysicalMaterial` hashes: the metals 20178, 11420, 24094, 20186, 55232, 31502, 56394, 1, 31174, 31468, 28618, 54964, 16222 and 24028, and the woods 19966, 37260, 24722, 10962 and 15500. Leather, canvas and rope are all 1 in the game and need nothing. The released [MateriaLib](https://github.com/Circl-NoE/ATTMateriaLib) has no switch for this: opt each one in as above.

> **Trap: Two scaled parts on one item give a huge multiplier**
>
> **Cause.** [MateriaLib](https://github.com/Circl-NoE/ATTMateriaLib) MULTIPLIES the factors of every scaled part on a module. Two Viridium parts at 4.5 on one module give about 20 times. A mod can AVERAGE the factors instead. Which is right is not settled.
>
> **Rule.** Do not mix a product scheme and a mean scheme on one server. Expect stacking when you set high multipliers.
>
> **Check.** Log once per item when more than one scaled part shares a module.

The other material libraries and new metals are covered on Smelting, moulds and metals (see `systems/smelting-and-metals.md`).

## Fixtures bound by hash and position

Repair boxes, crafting boxes and other designated stations are world objects a mod has to find again later. Entity ids churn across chunk unload and reload, so never store an id.

> **Rule: Bind a fixture by prefab hash plus position**
>
> Store the prefab hash and the last known position. To resolve, take the nearest entity with the same prefab hash within about 2 m. Re-save the position whenever an editor moves the object, or the next reload searches the wrong place and the binding is silently lost.

For objects that every world should have once, [FixtureLib](https://github.com/Nyx12012/FixtureLib) (ours, server only, public release) spawns a captured save string as a chunk fixture on fresh chunks and, optionally, on existing worlds, and records what it placed. Capture with `fixture capture <id> <name>`, embed the `.fixture` file in your mod, and call `FixtureLib.Fixtures.AddResources(typeof(YourMod).Assembly, "yourmod")` in `OnInitializeMelon`. Verified on a local test server. The full API, the placed list and its traps are on Containers, fixtures and teleporters (see `systems/containers-and-fixtures.md`).


---

# Containers, fixtures and teleporters

File: `systems/containers-and-fixtures.md`

Chests, bags, docks and world fixtures a mod can rely on.

This page covers the things in the world that hold other things or stay put: docks, chests, bags and lockboxes; objects a mod wants every world to have (fixtures); the game's logic circuits and teleporter pads; and why loose items sometimes vanish. Read it before you write a mod that gives items, watches a container, places a permanent object or moves players between places. The day-to-day inventory API (giving, taking, reading a player's hands and belt) is on Items, containers and inventory (see `server/items-and-containers.md`); this page is about the shapes of the systems and what you can build on them.

## Docks are the unit of storage

Everything that holds an item holds it in a `PickupDock`. A dock is one slot. It is an `Interactable` with these members:

- `HasDockedPickup`, `DockedPickup`, `QuantityStored`, and the public field `dockedType` (the `Item` in the slot).
- Events `ItemDocked`, `ItemUndocked`, `QuantityChanged`, `UpdateContent`.
- Consumers: `DestroyAmount(int)`, `UndockQuantity(int, out Pickup)`, `UndockMaximum(out Pickup, int max = int.MaxValue)` (returns bool) and `UndockAll(Interactor = null, Transform = null)` (returns the `Pickup` it took out, a pouch when the dock held more than one). `ClearDocked()` consumes nothing: it only sets `DockedPickup` to null.
- Dry runs: `CheckAllowed(Item)` (no spawn, but only a first test: it compares the item with what is docked, or on an empty dock with the settings' three lists, and skips the stack limit, the crafted item rules, the size limits and the dock filters, so `Ok` from it is not a promise) and `CheckAllowed(Interactor, Pickup, int, out PickupDock finalDock)`, the full test, which can reassign the destination to a different dock.

`DestroyAmount(int)` is the game's own crafting consume. It replicates to unmodded players, so it is the right way to eat items from a slot.

Groups of docks come as a `DockArray` with two views, and the player's own docks use a different type:

- `Docks`: this container's own docks.
- `TotalDocks`: the container's own docks, then the docks of parts attached to it that carry docks of their own, such as a side pouch on a bag. A pouch or bag sitting in one of the slots is not included.
- The player's `BeltDocks` and `BackDocks` are not a `DockArray`. They are a `PickupDockGroup`, and its `Components` is a `List<PickupDock>`.

> **Trap: Slot N of a bag drops the item on the floor**
>
> **Cause.** `TotalDocks` lists the bag's own docks first and then the docks of parts attached to the bag, such as side pouches, so using it to address "slot N of this bag" can land on a dock that belongs to an attachment. If that dock does not take the item, the give fails and the item drops.
>
> **Rule.** Index with `Docks`. Use `TotalDocks` only when you also want the docks of attached parts, such as every slot of a bag with its side pouches. Neither view reaches inside a container that sits in a slot: read that item's own `SubDocks`.
>
> **Check.** Give into the last slot of a bag that has a side pouch attached and confirm the item lands in the bag.

A `Pickup` exposes `SubDocks` (the docks it carries, if it is a container), `IsCrafted`, `Item`, `Dock` (non-null when docked) and `DurabilityModule`. Docking from code is `Pickup.DockInto(Interactor interactor, PickupDock dock, int quantity, bool isInstantMovementForced = false)`. Pass `interactor` as null on the server. With `quantity > 0` the call runs `CheckAllowed` and the server aborts on anything but `Ok`; `quantity: 0` skips the check.

The give pattern that cannot leak an item: spawn unchunked, dock, and destroy the orphan if the dock refuses.

```csharp
NetworkEntity e = SpawnHelper.SpawnUnchunked(prefab, SpawnData.Default);
PickupDock.AllowedResult r = e.CommonPickup.DockInto(null, dock, count, true);
if (r != PickupDock.AllowedResult.Ok)
    e.SceneDestroy();
```

`DockInto` sets `ChunkingParent = dock.Entity`, so the dock supplies the chunk; spawning into the world first leaves a loose item on the ground for a few frames. Destroy the orphan on refusal (`e.Spawner.Destroy(e)`, falling back to `e.SceneDestroy()`), or a failed give leaves a duplicate item in the world. `DockInto` also returns `Ok` at once when the destination is already the pickup's dock, so refuse "onto itself" yourself. It tests the destination before moving anything, so there is never a moment when the item belongs to neither dock: do not add a rollback. `pickup.Entity.SceneDestroy()` destroys a held item together with everything docked in it.

### Only the server enforces what a dock accepts

`PickupDocker.DockInto` returns on a failed `CheckAllowed` only on the server. A player's game docks whatever the server tells it to. [GourdHoops](https://github.com/Nyx12012/-Server-Mod-GourdHoops) relies on this: it adds the Gourd Canteen (Item 31744, prefab 29032) to the `IncludedItems` of the `Potion Hoops` dock settings and appends a `CustomDockPositioning(dock, offset, 0)` to the gourd's `customPositions`, every 2 s through `Resources.FindObjectsOfTypeAll`, with no Harmony. Unmodded players see hung gourds and can take them off; only modded players can hang one. Verified live and on a local test server. Its Quest port is GourdHoops Quest.

> **Trap: A registry stops resolving anything after one early call**
>
> **Cause.** `HashedGeneralValue<T>.Get(uint)` on a miss sets `isFail = items.Count == 0`. Call `Item.Get` before items have loaded and the registry is marked failed for good.
>
> **Rule.** Never call `Item.Get` from early mod code. Read loaded assets (`Resources.FindObjectsOfTypeAll`) or wait until the world is up.
>
> **Check.** Log `Item.Get` of a known hash after load; it must not be null.

## Player storage: hands, belt, back and bag

- Hands: `Controller.Interactor.InteractingWith as Pickup`.
- Belt: `PlayerCharacter.BeltDocks`, four docks.
- Back: `PlayerCharacter.BackDocks`, ONE dock, the peg the backpack hangs on. A worn bag's capacity lives in the bag, not on the player: the bag's `SubDocks`, plus the docks of parts attached to it, such as side pouches, which `SubDocks.TotalDocks` adds. One exception read from the game's files: the roll dock on the plain Bag (35324) is not in its `SubDocks`, so a walk of `SubDocks` misses it while `GetComponentsInChildren<PickupDock>` on the bag finds it.

> **Rule: Never hardcode a container's size**
>
> A worn Hoarder Bag observed live presented 26 contiguous sub-slots. Every guessed constant (4, 8, 16, 20) was wrong. Drive any layout from what you enumerate.

If you expose slots to admins as text, use a grammar that separates the peg from the bag's contents. One that works: an entity id (`18288`), a section and slot (`belt:3`), and a sub-slot (`bag:0.4`, slot 4 inside whatever is in bag slot 0).

> **Trap: Clearing `bag` destroyed a player's whole backpack**
>
> **Cause.** `bag` with no sub-slot resolved to the peg, and clearing the peg destroys the bag with everything in it.
>
> **Rule.** `bag` must name a sub-slot; `back` is the peg and takes none. Enforce it in the lowest-level parser so no caller can forget.
>
> **Check.** An offline test that `bag` alone is refused.

### Chests

`Chest : LockableHinge` keeps its contents in a private serialized `AutomaticDockArea[] autoDocks`. Each area has a public `PickupDock[] Docks` property (over the private field `docks`), but the chest's array is private. Do not fight the private field: enumerate `entity.GetComponentsInChildren<PickupDock>(true)` on the chest entity.

The full name is `Alta.Inventory.Chest`. On Storage Chest 63826 the root carries `NetworkEntity`, `NetworkPrefab`, `LODGroup`, `Chest`, `Animator`, `CurveElevation`, `PickupDockGroup`, `AdditionalStaticContent` and `Surface`. `SetLocked(bool)` sets the lid hinge limit (locked -2 degrees, open -150), syncs it to players in range and is meant to pop the lid with an impulse on unlock; in a live test the lid did not pop and had to be lifted (see building a wave survival mode (see `systems/wave-modes.md`)). Chunk entities save with their position (`NetworkPrefab.SaveMode` defaults to `Base`) but entity ids do not persist, so a mod that remembers a chest binds by prefab plus position, within 0.5 m. Read from the decompile; the lock was used live.

### Lockboxes

A lockbox is an `Alta.Inventory.PersonalChunk` that exists in memory only while its owner has it open. To see its contents, prefix `PersonalChunk.Unload` (the docks still exist at that moment). Find an open one with `UnityEngine.Object.FindObjectsOfType<PersonalChunk>()`; a remembered handle goes stale when a chunk unloads without `Unload`. After patching, ask Harmony whether the patch bound (`Harmony.GetPatchInfo(target)`, look for your owner id) instead of trusting `Patch()`.

If a recorder walks `SubDocks` as well as the lockbox's docks, a bag inside a lockbox gets recorded twice (seen live: 25 rows for 16 items). Thread a `HashSet<PickupDock>` through the walk and claim each dock once.

### Pouches in save strings

A pouch holding N of an item is ONE child prefab plus a `PickupDock`-family component carrying `{dockedTypeHash, quantity, childIndex}`. `dockedTypeHash` is the hash of the docked item's `Item` (the dock saves its `dockedType`, the `Item` named by the docked pickup's own `Pickup`), for every item, stackable or not. It is not the item's prefab hash, so read it from the item list (see `reference/item-list.md`); only Flint has been confirmed against a captured pouch. In process, `SpawnHelper.SpawnPouchOrPickup(Item, n, ...)` builds one for you. Save strings in general are on Save strings (see `systems/save-strings.md`).

## Watching a container

A "deposit box" is a container whose docks you watch. A design that held up on a 12-dock container, verified live, keeps two rules:

1. **No `Interactor`, no conversion.** The dock event carries the `Interactor` that placed the item. A load restore or a server-side move carries none. That one check decides who to credit and stops a whole chest being converted again every time its chunk reloads.
2. **Unconvertible items stay docked.** No refunds, no mail-back.

Resolve the event to a player with `Interactor.Controller`, `Controller.PlayerController`, `PlayerController.NetworkPlayer`, then credit the account of the connection that owns that player. Run a join guard set to refuse (for example the join guard of [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials), `joinguard_mode=refuse`), because stock [TavernLib](https://github.com/ModdingTavern/TavernLib) does not check that a join's id belongs to its token (see Players, connections and identity (see `server/players-and-identity.md`)).

Do not act inside the dock's own event. Queue one pending entry per dock (newest wins), wait a grace period (5 s), then re-read the dock and check it still holds the same item (`dock.dockedType.name`). Consume first (`dock.DestroyAmount(take)`), credit second: if the destroy throws, nothing was paid. Claim each dock once at bind time with a `HashSet`, or the same dock can be processed repeatedly.

> **Note: Dock events also fire on chunk reload**
>
> Do not fall back to "the single player within 3 m" when a pickup has no interactor. That fallback credits someone for a reload or a server move, which is exactly what the no-interactor rule above avoids.

## Locking a bag

A bag lock is a server-side check that refuses a grab on a locked bag or anything inside it. Built, not run. Take the owner as the connection's login username (`ConnectionToRemotePlayer.UserInfo.Username`, lowercased) of whoever last wore the bag unlocked, found by a scan of `PlayerCharacter.BackDocks.Components[].DockedPickup` about once a second. Ship it with a log-only mode first, as with any destructive or refusing feature.

The check has to sit on the server's read path, before the game relays the grab to other players. A refusal must also tell the grabber: force the interaction to end on their side, which gives the native haptic buzz, or their hand and the server disagree. To decide whether a target is protected, walk from it through `PickupContainer.Pickup` and transform parents to a locked bag, then `pickup.Dock`, then `GetComponentInParent<Pickup>()`. Putting items into a bag is a separate path and needs a check of its own.

> **Trap: A grab refusal reads garbage from the stream**
>
> **Cause.** Peeking at a message with `BitReader.BackTrack` and then rewinding: a rewind inside one 32-bit word does not restore the bits.
>
> **Rule.** Read from `stream.Clone()` and never rewind the real stream.
>
> **Check.** Refuse a grab, then let a legal grab through on the same connection; the second must parse.

Which grab messages a public server should validate is on Server trust (see `hosting/server-trust.md`).

## Fixtures: objects every world should have

A fixture is an object a mod wants in the world permanently: a shrine, a sign, a station. Two problems: placing it once per world (and again after a wipe), and finding it again later.

### Bind by prefab hash and position, never entity id

Entity ids churn. A shrine was entity `15062`, then `34823` after a restart; a deposit box bound by id came back "not resolved". Persist the prefab hash, the world position and a radius, and re-resolve by scanning for the nearest entity with that prefab hash within about 2 m:

```csharp
foreach (NetworkEntity e in AllEntities()) {
    if (e == null || e.IsBeingDestroyed) continue;
    if (e.Prefab == null || e.Prefab.Hash != spec.hash) continue;
    float d = Vector3.Distance(e.transform.position, want);
    if (d <= bestDist) { bestDist = d; best = e; }
}
```

Enumerate through `NetworkSceneManager.Current as NetworkScene`, then its private `entityManager` and `EntityManager.IterateEntities()`. A bind command may take an entity id because that is how you name the thing in front of you, but it should record the id only as a hint, refuse an entity with no prefab, re-save the position when an editor moves the object, and say why a lookup failed ("no prefab 32200 within 2m of x,y,z: chunk not loaded, or it was moved"). Ids and hashes are covered in Entities, prefabs and hashes (see `server/entities-and-prefabs.md`).

### FixtureLib

[FixtureLib](https://github.com/Nyx12012/FixtureLib) is a server-only library (`ApiVersion` 1) that places captured objects once per world. Players install nothing. Version 1.0.1 is the public release, verified on a local test server.

How it works: a prefix on `DynamicChunkContentManager.LoadEntities` adds each fixture as its own `ChunkSaveFormat.Version(rec.Versioning)` record when the chunk is fresh (`hasGenerated` false), or when the chunk was generated before, `ExistingWorlds` is on and the fixture's id is not on that world's placed list. A postfix finds each copy (same prefab within 1 m) and fires `OnPlaced` and the `Placed` event. A postfix on the private `CreateSave(bool)` commits pending ids to `Servers\<world>\Save\FixtureLib-placed.txt`.

API: `Add`, `AddText`, `AddFolder`, `AddResources(assembly, prefix)`, `ToText`, `Remove`, `Has`, `List`, `Get`, `Count`, `IsPlaced`, `Reset`, `Find(id[, radius])`, `Capture(entity, out error)`, event `Placed`, and `FixtureOptions { ExistingWorlds = true, OnPlaced }`. A `.fixture` file has the keys `chunk`, `save` and `existing`. Console: `fixture capture | list | where | reset | remove`. Caves (they carry an `OffsetMatrix` from `StaticCaveChunk.SetEntrance`) and the Global chunk are refused.

Shipping a fixture with your mod:

1. Place the object on a test server. Find its id with `select find <name> 5`.
2. Run `fixture capture <id> <name>`. This writes `UserData\FixtureLib\<name>.fixture` and marks it placed in that world.
3. Embed the file in your mod: `<EmbeddedResource Include="Fixtures\*.fixture" />`.
4. Add `[assembly: MelonAdditionalDependencies("FixtureLib")]` and call `FixtureLib.Fixtures.AddResources(typeof(YourMod).Assembly, "yourmod")` in `OnInitializeMelon`.
5. Delete the captured file from `UserData\FixtureLib`.

> **Trap: Fixtures spawn twice on a new world**
>
> **Cause.** The captured file and the embedded copy have two ids, so both are placed.
>
> **Rule.** Delete the captured file once the fixture is embedded in your mod.
>
> **Check.** `fixture list` on a fresh world shows one entry per fixture.

> **Trap: Every start with a fixture file broke the Global chunk**
>
> **Cause.** [FixtureLib](https://github.com/Nyx12012/FixtureLib) 1.0.0 disposed its `SerializedSavedDynamicObject.GetFromString` record. The record's array is a plain `new uint[]`; `Dispose` releases it into `UnclearedPower2ArrayPool<uint>.Shared`, which rounds a non power of two up into a bucket, so the next request gets a short array and the next save writes an unreadable chunk ("Reverting 5 - Global Chunk to resources").
>
> **Rule.** Never `Dispose()` a `GetFromString` record. Records handed to the game need a real pooled copy. Version 1.0.0 has the bug; 1.0.1 fixes it.
>
> **Check.** Restart twice with a fixture loaded and grep the log for "Reverting".

The chunk loader silently drops records whose prefab is not registered (`PrefabManager.Exists`), so a fixture built from a modded prefab needs that prefab registered first.

> **Trap: A spawned station has no body: an invisible lectern whose book falls through**
>
> **Cause.** An old save string upgraded to the current format can carry `AdditionalStaticContent` raw data `0`, which gives the station no server body on either end.
>
> **Rule.** Set it to `1` before pasting.
>
> **Check.** Place the book on the spawned lectern and walk away and back.

### Making a placed object stay put

[SteadyCauldron](https://github.com/Nyx12012/-Server-Mod-SteadyCauldron) freezes a set-down cauldron upright with no Harmony and nothing on the players' side. It writes the synced `Rigidbody.isKinematic`: `NetworkRigidbody` sends and saves `isKinematic`, `PrepareForWrite` resends on a flip, and clients apply it only when `lerp > 0`. The releasing player's game ignores the server for about 1 s (`LerpAuthorityFromClient(-0.1f, 10f)` in `Pickup.FinishInteraction`), so the mod keeps calling `WakeUp()` for 4 s. `Pickup.Interact` clears kinematic on a grab, and `MultiHandPickup.Interact` keeps a frozen two-hand item frozen while one hand holds it. Verified live: twelve snaps onto terrain, including an upside-down pot that stood upright.

```csharp
t.rotation = Quaternion.FromToRotation(t.up, Vector3.up) * t.rotation;
t.position = t.position + Vector3.up * (groundY + 0.005f - bounds.min.y);
body.velocity = Vector3.zero;
body.angularVelocity = Vector3.zero;
body.isKinematic = true;
```

For comparison, the game sticks torches and arrows through a prefab-baked `Embeddable`, and planted crops through `GrowerComponent.HandlePrefabKinematic`. The planting ghost outline is drawn by the client; a server mod cannot draw it. Whether the freeze holds across a restart is claimed by the mod's README from the saved flag, not separately proven.

## Logic circuits

The game ships a visual-programming kit as invisible prefabs: `Logic_Operator` (And, Or, Xor, Nand, Toggle, plus an `isInversedOutputSaved` inverter, so any boolean logic including latches), `TimerLogic`, `PlayerInAreaLogic`, `LogicBoolOneTimeActivate`, `Logic_Int_To_Bool` and range operators, and `TeleportOnTrueLogic`. 92 prefabs carry logic savables: levers, gates, lifts, drawbridges, steam sprays, lanterns. All 13 `Trial_Spawner_*` prefabs are both a bool receiver and a bool sender, so spawning can be chained off a signal.

The wiring is save data. Senders carry an `identifier` and receivers name it; both are circuit-local integers resolved by the single savable `GlobalLogicManager` (hash 967932020) on a `Logic_Context` prefab. That makes a third kind of id beside entity ids (which churn) and prefab hashes (which are forever): restart safe by construction, so in principle one circuit is one spawn string.

[att-circuits](https://github.com/mdingena/att-circuits) by mdingena builds these strings entirely offline on top of [att-string-transcoder](https://github.com/mdingena/att-string-transcoder). Constraints: `setOrigin` is mandatory or the assembly lands at 0,0,0 under the map; identifier scope between two separately spawned circuits is unknown; mixing pre-wired captured prefabs into a new circuit can collide identifiers (the counter restarts at 1); a typed receiver holds one sender and re-wiring silently overwrites; eleven logic components are hash-known but not field-decoded by the transcoder.

Component hashes are .NET `string.GetHashCode` of the component type name (checked against eight known values), so you can derive them at runtime with no table.

### Linking at runtime

Receivers expose `ILogicValueLinkReceiver.AttemptLink(LogicValueSender)`. On a plain spawned pair it returns false: `SenderInput<,>.AttemptLink` requires `sender.LogicManager == Manager`, and the receiver's `Manager` is set only by a save load or the editor. Setting the receiver's `Sender.Manager` to the sender's `LogicManager` first makes it work. Verified on a local test server with MRK Small Lever 1330 and MRK_gate_02 54328: plain `AttemptLink` returned false, with the fix it returned true, the lever got an identifier and a `LogicBoolSaveData` in the global manager, and after a save and restart the gate still held that identifier and it resolved. The link writes nothing until the next save, nothing is sent to clients (logic is server only), and old links are not removed. Gates also need `Subscribe`. Pick real senders and receivers: Lever 27966 has no sender and Lantern 41760 no receiver; MRK Small Lever 1330, MRK_gate_02 54328, MRK Lantern_01 36130 and Lantern Fire 29468 do.

> **Note: What is and is not proven**
>
> The runtime link and its persistence are verified on a local test server. Whether pulling the lever then opens the gate has not been checked in VR. The two circuit strings built with [att-circuits](https://github.com/mdingena/att-circuits) 1.0.0 (lever to gate, lever through a Toggle to a lantern) spawn nothing on the current game build, raw or quoted, so strings from that era are stale. `spawn string` does work with a string exported from this build through `select tostring`, so build circuit strings from live exports.

## Teleporters

There are four different teleport mechanisms. Pick by who has to move and what the players have installed.

### The server moves a player

`ForceTeleportTo` is the call for a portal you build yourself: it waits for the destination chunk to load. A "portal" for unmodded players is then decorative arch prefabs plus a server zone watcher polling `Player.AllPlayers`. `ServerForcePosition` does not move a live player. The stock console has no coordinate teleport verb (`teleport` takes a cave layer, forest node, spawn area or population). For a short server-driven hop, `LocomotionController.MoveToAndFace` works on a stock client: verified on a local test server, the client moved itself 8 m and stood on the target after about 2 s, facing unchanged. Other routes, with their health and stat side, are on Stats, health and buffs (see `server/stats-health-buffs.md`).

> **Trap: The second teleport does nothing**
>
> **Cause.** The client silently drops a second teleport within 2 s. `EffectHandler.Teleport` has its own 2 s `isTeleportable` cooldown and `immuneTo` flags.
>
> **Rule.** Space teleports at least 2 s apart, and do not chain a teleport straight after another one.
>
> **Check.** Log the player's position 3 s after each teleport.

### Teleporter pads as pure save strings

The black trial pad `MRK_TeleporterOut` (prefab 49418) is a native stand-on teleporter. Its `TeleporterPlatform` runs a 2.0 s ring, and on `finished` calls `TeleportationPoint.TeleportPlayer`: the stepping client moves itself to the saved target. No server code, no fade, no chunk wait. The `TeleportationPoint` component (hash 3146178080) is 128 bits: a destination `Vector3` in prefab-local space (inverse-rotate `world_target - spawn_pos`, rounded to metres) and a tail `0x80000001` that is unexplained, so copy it verbatim. The layout comes from Poi's Township Toolbox. As a raw string:

```
49418,69,49418,<posX>,<posY>,<posZ>,<quatX>,<quatY>,<quatZ>,<quatW>,<scale>,3146178080,128,<destX>,<destY>,<destZ>,2147483649,0,0,0,
```

Every number is a raw 32-bit word, so floats are written as their bit patterns.

> **Trap: spawn string-raw rejects a correct string**
>
> **Cause.** `GetFromString` parses Length minus 1 tokens, so the last number is lost without a trailing comma.
>
> **Rule.** End every `spawn string-raw` string with a comma.
>
> **Check.** The command returns a spawned identifier.

> **Trap: A pad's destination resets on every load**
>
> **Cause.** Pads in the mines carry a live receiver id; a copied pad that reuses one is overwritten by that circuit every time it loads. Unwired, the pad logs one caught NRE and keeps its target.
>
> **Rule.** Never reuse a receiver id taken from a mines pad.

All of this was settled from the decompile; a pad spawned at a chosen spot has not been stepped on yet, and a headset teleport is untested. `spawn string-raw <string>` returns the spawned identifier and honours the baked position and rotation; `spawn string <player> <string>` ignores them and spawns at the player.

### Spawn areas and teleport effects

`SpawnArea` is a plain server-local MonoBehaviour with `public static Dictionary<SpawnAreaIdentifier, SpawnArea> InstanceMap`; it registers itself in `Awake` when its identifier is not `Default`. Known identifiers: `OutsideTower` 12, `TowerCP1` to `TowerCP5` 13 to 17, `TowerEnd` 18, `TeleportDestinationA/B/C` 20 to 22 (look reserved), `HolidayZone` 24, `TestingArea` 50. `GetRandomSpawnPosition` raycasts for ground (ground layers 1280, avoid 8721), so a destination needs terrain under it. A runtime GameObject with a `SpawnArea` could in principle register a custom destination; that is research only.

`TeleportEffect : ChanceBasedEffectDefinition` has a serialized `landingTarget`. `Home` goes to `NetworkPlayer.GetSpawnPosition(isRespawning:true)`, anything else to `SpawnArea.InstanceMap[landingTarget].GetRandomSpawnPosition()`, and a missing identifier logs a warning and falls back to the respawn point. The live registry holds three teleport assets, each with a baked target: `Teleport Home` 44252, `Teleport Original Respawn` 27214 and `BuildupTeleportToOverworld` 42574. A recipe cannot invent a destination. Drinking and recipes are on Liquids, drinks and buff visuals (see `systems/liquids-and-effects.md`).

### The tower and cave teleporters

`CaveTeleporter`, `CaveTeleporterManager`, `TeleportCostStructure` (crystal costs), `ClimbingTowerTeleporterNode` and `TeleportationPoint : CustomTeleportation` are scene-authored network behaviours; you cannot author new ones for unmodded clients. The tower's checkpoint blocks are four prefabs:

| Hash | Prefab | Carries |
|---|---|---|
| 7668 | `(Root_Node)_Climbing_Tower_Teleporter_Node` | node, `LogicBoolSender`, visualizer |
| 5078 | `(Child_Node)_Climbing_Tower_Teleporter_Node` | node, `LogicBoolSender`, visualizer |
| 55446 | `(OriginalRoot_Node)_Climbing_Tower_Teleporter_Node` | node, `LogicBoolSender` |
| 26916 | `(Original_Child_Node)_Climbing_Tower_Teleporter_Node` | node, `LogicBoolSender` |

Component hashes: `ClimbingTowerTeleporterNode` 392234266, `LogicBoolSender` 1257282635, `ClimbingTowerProgressionVisualizer` 623957243; a standalone visualizer prefab is 44244. They spawn by hash, but a lone node does nothing away from the tower, verified on a local test server: a spawned 7668 comes up as a root node with no child nodes, and tower nodes teleport by the player's orbs, so a touch is filtered.

> **Trap: Spawning a tower root node hijacks the real tower**
>
> **Cause.** The static `rootTeleporterNode` is one per server, and the last root node to initialise takes it. A spawned lone root node replaces the real tower's root reference.
>
> **Rule.** Do not spawn `(Root_Node)_Climbing_Tower_Teleporter_Node` on a server whose tower players use.
>
> **Check.** On a test server, log which entity `rootTeleporterNode` points at before and after the spawn. The climbable blocks on the tower's face are not prefabs at all: they are static scene geometry and cannot be placed.

The `Gymnasium_Teleport_Tablet` (2718) shows a paginated list of every non-`Default` spawn area and works when spawned; verified live. The live gate is `CanBeSpawnedThroughCommand`, which the console's prefab argument checks (see spawning (see `server/spawning.md`)), and a `spawnable: false` flag in old prefab catalogues only means "missing from the cloud-era spawn list". Only a live spawn settles whether a prefab works.

## Items that vanish

Two out-of-world safety nets remove items, and both mail the item to `Pickup.LastInteractorPlayerId` if there is one (no last holder means it is deleted):

1. `Chunker.EvaluateChunk` finds a loose item outside every chunk box. First it calls `SetChunkInternal(null)` silently, then logs the warning "ran out of chunks" and pushes it to a post box.
2. `StreamerHelper.SerializePrefab` at save time catches an item at y below -15000 or a NaN position.

Held and docked items ride their parent's chunk, so only loose items are affected.

Map geometry for reading those logs: the overworld is a 64 by 64 grid of 64 m chunks with origin (-2048, -2048), so `chunk = floor((coord + 2048) / 64)`. The chunk boxes' floor is about y 0; the town is around y 128 to 130. Rough region labels in chunk indices (x, z): Town 17-21, 30-35; Festive Area 24-34, 24-35; Glades 25-27, 31-35; Fields 26-31, 28-36; Archers Refuge 17-19, 36-39; Cliffs 22-23, 37-39; Mountain Pass 6-11, 30-35. More on the grid is on The chunk grid (see `server/chunks.md`).

Verified from a community server's log: loose items fall through the ground in chunks around x 22 to 26, z 33 when players load the area, and are then posted or deleted. The cause is unknown (candidates: `ChunkEnvironment.IsDisablingTerrainCollision`, or ground content arriving late).

> **Check: Find out where an item went**
>
> Grep the server log for `ran out of chunks`, `Post box pushing`, `will be destroyed (or posted)` and `moved from`. If the item was posted, the last holder's post box has it.

## Related pages

- Items, containers and inventory (see `server/items-and-containers.md`) for the give and take API.
- Spawning and save strings (see `server/spawning.md`) and Save strings (see `systems/save-strings.md`).
- Repair and durability (see `systems/repair-and-durability.md`) for repair boxes, another native container.
- Items, entities and the world traps (see `traps/items-entities-world.md`).


---

# Books, pages and info boards

File: `systems/books-and-boards.md`

Written content in the world.

The game has two ways of putting written content in the world: the `Alta.Pages` system (books, loose pages, recipe pages, pinboards) and info boards. They work very differently. Pages are made of pictogram glyphs and mostly regenerate on the client from a hash, so a server can add recipe pages for everyone but cannot write prose. Info boards show a text file the server owns, so a server can write words on one with nothing installed on the players' side. This page covers both, what persists and what does not, and the techniques that push past the limits.

## The pages system

Everything lives in the `Alta.Pages` namespace:

| Type | Role |
|---|---|
| `Glyph` | One pictogram, a `HashedGeneralValue<Glyph>` loaded from Resources path `Pages/Glyphs`. Placement is `Glyph.Positioning`. |
| `PageData` | A page's content: a glyph list, plus an optional `PageProvider` and `ProviderData`. |
| `Page` | A page asset (`Pages/Pages`). |
| `PageCollection` | What a book is a book of (`Pages/Collections`). |
| `PageInstance` | A page in the world; subclasses `PaperPageInstance` (loose Paper) and `BookPageInstance` (bound in a book). |
| `Book` | The book entity. |
| `BookRestrictor` | The stand a book sits on (lectern). |
| `BookSpawner` | Spawns books. |
| `Pinboard` | A board that holds 10 pages. |
| `GlobalPagesManager` | The server-wide set of unlocked pages. |
| `PageRenderer` | Client only: renders a page's `GlyphInstance` UI under a disabled camera into a RenderTexture. |

### Page providers

Most pages are not sent as glyphs. They name a provider and a hash, and the client regenerates the page itself:

| Id | Provider |
|---|---|
| 0 | none: the raw glyph list, sent by value |
| 1 | `StaticPageProvider` |
| 2 | `GenericCraftingRecipePageProvider` |
| 3 | `StewRecipePageProvider` |
| 4 | `ChiselRecipePageProvider` |
| 5 | `EdiblePageProvider` |
| 6 | `IngredientPageProvider` |

Providers 1 to 6 serialise by hash and regenerate on the client. That is why a recipe page "just works" for unmodded players: their own game draws it from the hash. The provider id on the wire is 4 bits, which is the room a custom provider has to fit in.

### Provider 0 pages and their limits

A provider 0 page (`PageData.Provider == null`) is the literal glyph list. The format limits:

- 63 glyphs per page (6-bit count).
- Page 640 by 768, `SizeRatio` 1.2. Position in [0,1] by [0,1.2] in 0.01 steps.
- Rotation 0 to 350 degrees in 10 degree steps. Scale 0.25 to 4.5 in 0.1 steps.
- Glyph reference: a 16-bit hash. About 42 bits per glyph, so a full page is about 330 bytes.

The game ships 434 `Glyph_*` assets: item, tool and ability pictograms, cooking stage icons, layout pieces (`Glyph_Bracket`, `Glyph_Corner_Frame`, `Glyph_Centre`, `Glyph_CircleSegment*`) and five ruin runes (`Glyph_Ruins_Symbol_0*`). There is no alphabet, no digits and no font.

> **Dead end: Prose on a server-composed page for unmodded players**
>
> There are no letters among the 434 glyphs, so words cannot be spelled server-side. The alternatives are pictogram pages (provider 0) or a client mod that draws text, which every reader then needs (see [Books with server-authored text](#books-with-server-authored-text) below).

Glyph hashes are authored values (`[SerializeField][ReadOnly] int` on the `HashedGeneralValue`), not derived from names. Author by name with `HashedGeneralValue<Glyph>.Get(name)` after normalising the name, because `Get(string)` strips spaces but never lowercases (see Item naming (see `server/item-names.md`) for the same trap on items). An unknown glyph hash logs `Missing hash`, returns null, and the glyph just disappears (`GlyphInstance.Load(null)` deactivates it). That makes custom glyphs possible as a client-mod layer: unmodded players see a hole, not a crash.

Nothing in the shipped game creates a provider 0 page: there is no quill, and the authoring was an editor tool.

> **Note: Research only**
>
> Whether a stock client renders a server-composed provider 0 page has never been tested. The probe is small: spawn a Paper and `Set` a two-glyph page on it.

## Books do not keep their pages

A book's save is `new BookSaveData { collection = Collection }`: only the collection hash. When the book initialises on the server (`InitializeAsServer`) its contents are rebuilt from `collection.PageBases` intersected with `GlobalPagesManager.AddedPages`.

> **Rule: Re-add custom pages on every boot**
>
> Anything your mod put in a book is gone after a restart unless the mod puts it back. A postfix on `Book.InitializeAsServer` is the reliable seam.

`Book.AddNewPage` is public and server only, but it rejects a page whose `ProviderData` is not already in `collection.PageBases`. The way in is `new PageData(null, ourBasisObject)` with that basis also in `pageBases`. Never put an `IPageBasis` behind a null provider: it throws. `Book.SetCollection(null)` is public, but a book with a null collection is destroyed at spawn.

> **Trap: A server-only book collection crashes players nearby**
>
> **Cause.** Book collections do cross the wire: the book's sync sends the collection as a 16-bit hash. A client that cannot resolve it throws a null reference in `SetDisplay` (`collection.IsHidingMaxCount`). An earlier reading that only `Collection.Size` was sent was wrong.
>
> **Rule.** A runtime collection that exists only on the server is not safe for unmodded players. Use a shipped collection, or require the client mod.
>
> **Check.** Join with an unmodded client and open the book.

### Server-wide levers

- `GlobalPagesManager.AddPage(int providerID, uint hash)`: public, server only, fires `PageAdded`, and every live book inserts the page. This is a server-wide recipe unlock and works for unmodded players. `IsNew(providerId, hash)` tells you whether it was already there. Call it after the world's pages have loaded. [CookingLib](https://github.com/Nyx12012/CookingLib) wraps it as `StewRecipes.UnlockPage(id)` and the console verb `cookinglib unlock <id>` (see The cooking library (see `systems/cooking-library.md`)).
- Console: `spawn pages list`, `spawn pages spawn <players> <collection>`, and `progress fillbooks` to fill every book.

### Paper and permanent pages

Loot pages drop as Paper, and Paper comes only from [Global] Uncommon chest loot (about 4.75 per sweep of 20 overworld chests). A `PaperPageInstance` decays about 6 s after being dropped unless it is docked, and dissolves into the global unlock when picked up. Use `Page` for a permanent note. Unmodded clients cannot grab a loose original Paper (`AutoAdd(PlayerController)` is dead code), but pulling one from a dock works, which is how chest loot unlocks pages. A broken page re-saves as Wooden Bag (2/48064).

### Prefabs

| Prefab | Hash |
|---|---|
| Book | 44174 (Item 15094) |
| Page | 40320 |
| Paper | 37066 |
| Duplicate_Paper_Variant | 11048 |
| Lectern | 59986 |
| Lectern_Flat | 45828 |
| Bookshelf | 64316 |

A `BookRestrictor` spawns its own book with a collection, snaps it home through `PositionRestrictor`, and summons it again when its `Fire` is lit. Its save is one hashed `collection`. A lectern book with a vanilla cover is safe for unmodded players; a custom cover needs modded clients. No save-string codec handles `PageInstance`, `Book` or `BookRestrictor` (in [att-string-transcoder](https://github.com/mdingena/att-string-transcoder) they ride as opaque bytes), and books do not persist pages anyway, so a runtime server module beats hand-written strings here.

> **Trap: A book spawned from code destroys itself**
>
> **Cause.** A book needs its collection before it initialises. The position overload of `SpawnHelper.Spawn` runs your callback before `InitializeWithChildrenAsServer`; the pre-chunking callback runs after.
>
> **Rule.** Set the collection in the callback that runs before init.
>
> **Check.** The book still exists one second after the spawn.

## Books with server-authored text

Real words in a book need a client mod on every reader's side. The design below is built, not run; it shows what the route costs.

- Clone the shipped Book under a free number (see Hash registry (see `reference/hash-ranges.md`)). One number can serve as the prefab hash, the Item hash and the `PageCollection` hash at once. The shipped Book has `canBeSpawnedThroughCommand = false`, so the clone flips it.
- Carry the text through a `PageProvider` subclass of your own, registered under an unused provider id (shipped ids are 0 to 6, and the field is 4 bits). A string page can be far larger than a game page, which is about 300 bytes; cap it.
- Keep the text on the server and re-add the pages in a postfix on `Book.InitializeAsServer` on every spawn. Rebuild only closed books when the text changes.
- On the client, prefix `PageRenderer.Render` and `Release` and draw a UI `Text` into the page camera's canvas (`Page Camera/Canvas/{Background, Empty GlyphInstance}`; glyph space is 640 by 768, centred). Unity rich text works there.
- Block tearing pages out with a postfix on `PageInstance.SetInBook` that sets `BookPageInstance.verticalActionThreshold = 1e6`.

> **Trap: Unmodded players near an open custom book crash**
>
> **Cause.** The custom provider id and the custom collection hash do not exist in their game, so the page lookup throws `KeyNotFound` on `Providers[id]`.
>
> **Rule.** Every player who can come near an open custom book needs the client DLL. Run a book like this only on a server where everyone has it.

## A book as a mod's UI

A native Book can serve as a mod's interface, and the seams below map where the book system can be bent. Verified on a local test server unless marked otherwise.

- Give prefab 44174 a custom `PageCollection`, registered into `HashedGeneralValue<PageCollection>.items` under a fixed hash. Its page slots can be `ScriptableObject` instances that implement `IPageBasis` (with `HideAndDontSave`), behind a provider id of your own. Clone the cover look from native collections and take cover glyphs from shipped `Glyph_*` sprites.
- Retry the registration from two seams, postfixes on `PrefabManager.PrepareSpawnSetups` and `NetworkScene.FirstInitialize(bool)`, because the page tables load late.
- Since a book saves only its collection hash, such a book is best `SaveMode.Ignore` and summoned again at join. Switching it to another collection is `SetCollection` plus a resend of the book's sync.
- Pulling a page tip in a vanilla book copies it (`Book.DuplicatePage`). Forcing `isDuplicate = false` and `canRemovePagesFrom = true` makes a pull always tear. A torn page that is let go can be sent home through a hook on `NetworkEntity.DestroyedByScene`; a loose page's decay raises no event.
- Blank Paper is prefab 37066 with `DontGenerate`, a null provider and zero glyphs. Vanilla loot Paper always carries a recipe, so players cannot otherwise get blank Paper. A prefix on `PageInstance.Generate` can make blanks. Prefixes on `Book.ListenForPageDrop`, `StopListenForPageDrop` and `ShowHighlight` must give each blank its own `ProviderData`, because equal pages merge.
- `PageInstance.Generate` runs before the entity is chunked, so `e.Chunk` is null there. Read the depth from the `SpawnData` parameter, else the chunk, else `LocationChunkHelper.GetBestContaining(position)`.
- On a client, a book page has no basis (`PageData.ProviderData` is null) and `bookPages` is empty; only `spawnedPages`, the visible spread, exist.
- The other server seams on loose pages: a prefix on `PaperPageInstance.AutoAdd(Interactable, Interactor)` catches a torn page that is let go, a postfix on `PaperPageInstance.AutoAddCheckOriginal` sees a found page picked up for the first time, and postfixes on `DeadState.DropPickups` and `DeadState.OnActivate` see a dead player's pages as they drop.
- A postfix on `LiquidContainerTrigger.OnTriggerEnter` is the seam for something that happens when a page is dunked in a liquid.
- An owner-only book is a client interaction filter plus a server `ForceDrop`, and the server can dismiss it when it is too far from the owner's head.
- On the client, a postfix on `PaperPageInstance.MarkAsDuplicate(bool)` can free a loose page that is not a duplicate so it can be picked up and carried: remove the page's `OriginalDockFilter`, `OriginalInteractionFilter` and `AutoAdd` handlers from its pickup's `DockFilter`, `InteractionFilter` and `InteractionEnded` events by reflection. A prefix and a postfix on `PageRenderer.Render(PageData)` let you restyle a page: the prefix flags the page (for example null provider, at least one glyph) so a `GlyphInstance.Load` postfix can tint its glyphs while it renders, and the postfix draws onto the returned page material when the page was not already cached.
- A book's cover colour cannot go through [DyeingAPI](https://github.com/CG-Nik/DyeingAPI) or the customizer's painting, because a Book has no `PhysicalMaterialPart`. Keep the colour in a save record of your own and apply it in a postfix on `Book.ApplyFlairs`. Built, not run.

More on this kind of system is in magic and large systems (see `systems/magic/index.md`).

## Info boards

An info board is the one written surface a server fully controls. Its save string holds only a channel name (`InfoBoardSaveData.identifier`, a 16-bit length and the characters). The text lives in a file, `<save folder>/InfoBoard/<identifier>`, which the server reads as UTF-8 and syncs to the chunk and to each player as they spawn. Because the server owns the file and the board shows it as text, this is the route for real words in front of unmodded players, and removing the mod leaves nothing unresolvable behind.

Two ways to set the words:

- The console: `settings infoboard <identifier> <value>` writes the file and calls the public static `InfoBoard.ForceRefresh(identifier)`; `settings infoboard-list` lists the channels.
- From another mod: write the channel file yourself, then call `InfoBoard.ForceRefresh(identifier)`.

> **Trap: A spawned board stays blank after you write its text**
>
> **Cause.** Verified on a local test server with a stock client: `settings infoboard welcome <text>` answered Success and wrote the file, but a spawned board's text stayed empty after one write and after a second. After a server restart the same board showed the text. A mod's own file write plus `ForceRefresh` also left the board empty.
>
> **Rule.** Treat new board text as appearing after the next restart. A live push (set the board's text value and send its sync to the chunk) is an untested idea.
>
> **Check.** Write the text, look at the board, restart, look again.

> **Trap: Every spawned board shows the same text**
>
> **Cause.** A spawned `Info_Board` comes with the prefab's default identifier, `welcome`, so all spawned boards share one file.
>
> **Rule.** Give each board its own identifier in its save data before you write text for it.
>
> **Check.** Spawn two boards, set text for one, restart, and confirm the other did not change.

The `Info_Board` prefab is 51114 and its `InfoBoard` component hash is 3431876266. Poi's Township Toolbox generates info boards with an arbitrary channel string, so spawnable bulletin boards are a save string away. On a local test server, two spawned boards stayed in place across a restart; when their text appears is covered by the traps above.

A client-side variant is possible (research only): a client mod finds the board by prefab hash 51114 (embedded hash 63822) plus its saved position within a radius, never by entity id, and shows richer text to modded players only, so the physical board text stays for everyone else. The text can appear as a panel on approach, a tablet page, or painted over the board's face.

### Live notice boards

VMan's [Live Info Boards](https://github.com/calebv2/Live-Info-Boards) (1.1.0, server only; built, not run) turns the vanilla info board into a live notice board. It owns the per-channel text files, keyed by board position rounded to 0.1 m in `UserData/InfoBoards.json`, writes the channel into the board's save data, and calls `InfoBoard.ForceRefresh`. Channel names must match `^[A-Za-z0-9_-]{1,20}$`. It caps text at 5000 characters and can rotate messages. The game's own length limit is unverified (500 and 5000 have both been suggested), so test long text before you rely on it. Its live updates also rest on `ForceRefresh`, which did not refresh a spawned board on a local test server (see the trap above).

### Spawning a building from templates

A mod that spawns a whole building from a list of save strings has two cautions to heed. A sanitizer meant to empty chests must touch only chest contents: one that destroys every nested prefab under every spawned piece strips needed parts such as a lamp, a campfire, a cooking stand or a Lockbox. And ownership or payments must key on the account of the connection that owns the player, with a join guard set to refuse (for example the join guard of [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials), `joinguard_mode=refuse`), because stock [TavernLib](https://github.com/ModdingTavern/TavernLib) does not check that a join's id belongs to its token (see Players, connections and identity (see `server/players-and-identity.md`)).

## What persists where

| Content | Where it is stored | Survives a restart |
|---|---|---|
| Unlocked recipe pages | `GlobalPagesManager` added pages | yes, game-managed |
| Pages added by a mod to a book | nowhere (book saves only its collection) | no: re-add on boot |
| A book's collection | the book's save string, as a hash | yes; the hash must resolve on every client |
| Dropped Paper | decays in about 6 s unless docked | no |
| A `Page` entity | normal entity save | yes |
| Info board text | `<save folder>/InfoBoard/<identifier>` | yes, a plain file |
| Info board channel | the board's save string | yes |

## Related pages

- What a server can and cannot add (see `systems/custom-content-limits.md`) for the wider wall behind "no prose".
- Messaging players from the server (see `server/messaging-players.md`) for other ways to put words in front of a player.
- Cooking internals (see `systems/cooking.md`) for stew pages and the three-effect page limit.
- Progression and registries traps (see `traps/progression-and-registries.md`).


---

# Skills and progression

File: `systems/skills-and-progression.md`

The skill system, its capacity limits and adding trees and pages.

This page explains how profession skills run, how skill trees are stored, how much room the game leaves for new trees, and the rules that keep players' purchases safe once you add slots. It also covers the public libraries other authors built for custom skills and paged shrines, how a whole tree is injected, and the progression ideas that are still research. Read it before you add a skill, a slot or a tree, or touch anything a player buys at a shrine.

## How a skill runs

Skill logic is server side. The flow for a held-tool skill:

1. `PlayerToolBasedSkillHelper` (on the player) builds a `HeldPickupHandler` for each held pickup.
2. Each unlocked `PickupBasedSkill` gets an `ISkillInputMethod` from its `SkillInputStructure`, the gesture that activates it.
3. `ImpactDetector.RunPlayerEvents` leads to `PathHitGenerated`, then `ExecuteWithHit`, then `SendConsumed`.
4. `ProgressionManager.SendMessage` sends it as `skillMessage.SendToChunks`.

Clients receive only a `SkillInternalMessage` and play the effects from their own copy of the skill asset. That is why changing a skill's sound or effect is a client mod, while changing what it does is a server mod.

The message carries the skill as `SerializeBits(hash, 16)`, so a skill that sends messages must have a hash of at most 65535. (Inert carrier skills that never execute, such as the ones a custom tree uses below, have carried hashes above 65535 without trouble.) A client that does not know the hash gets null from `Get(hash)` and, by our reading, throws in the handler (untested). So a brand-new executing skill means every client in the chunk needs the mod.

### Gestures

The `SkillInputStructure` subclasses are: `BowStringPullback`, `DownwardSwing`, `HandPosition` (with `HandOnSide` and `HandToHeart`), `PickupGrab`, `Shake`, `StrikeSuccession` and `TemperatureCheck`. These are shared ScriptableObjects: editing one edits every skill that uses it.

### Skill code types

There are 29. Under `PickupBasedSkill`: `PowerHit`, `PowerStrike`, `AreaAttackSkill` (and `DynamiteStrike`), `TargetBasedSkill` (and `PowerCrossSlash`, `PowerStinger`), `Gatherer`, `HeartCall` (and `ForgingHeartCall`), `EmberComposer`, `HebiosEnchant`, `MiningEcho`, `SteelSong`, and `SpecificPickupBasedSkill` with `BowDrawSkill` (`Quickdraw`, `Slowdraw`, `LightBeam`). Modifiers: `BowMultiArrowShot`, `ForgingHeartCallModifier`. Others: `StatBonusSkill` (a passive stat applied on unlock), `BlockingCharge`, `Garnisher`, `MiningEchoIntensity`, `SureHands`. The game has 42 native skill-tree glyphs. The map from skill name to hash to class lives in the assets, so get it from a runtime dump, not the decompile.

## How trees are stored

`ProgressionPath` has eight values: `Forging, Woodcutting, Mining, Chiseling, Cooking, Melee = 5, Ranged, DevDebug`. Trees live in the private static `ProfessionSkillTree.treeMap`, a `Dictionary<ProgressionPath, ProfessionSkillTree>`, filled once and lazily by `Resources.LoadAll<ProfessionSkillTree>("ProgressionTrees/")` on the first `GetProfessionTree` call.

> **Rule: One tree per path**
>
> The dictionary key is the path, so the scarce resource is the `ProgressionPath` value, not the tree object. Never try to put two trees on one path.

Each slot is a `ProgressionSlot` with private fields: `name` (string), `skill` (`ProfessionSkill`), `cost` (uint), `dependencies` (`List<uint>` of slot hashes), `hash`, `indentLevel`, `position` (`Vector3`) and `slotIcon` (a `Texture2D`, not a Sprite). What a player owns is saved per path by `PathExperience`, which writes the hashes of unlocked slots.

### What the shipped trees hold

From live dumps:

| Path | Shipped state |
|---|---|
| Forging | 7 slots, the only finished tree: 39740 Power Strike, 32469 Power Strike Plus, 41165 Heartcall, 32208 Ember Heartcaller, 32776 Furor Heartcaller, 32719 Ember Composer, 32260 Blacksmith Steelsong |
| Woodcutting | 6 slots |
| Mining | 9 slots |
| Melee | 6 slots |
| Ranged | 11 slots |
| Chiseling | disabled, 3 slots (61437, 26848, 60718), all at position 0,0,0 so the orbs pile up; two share the name "Chiseling Power Strike"; dependencies unknown |
| Cooking | disabled, 0 slots |
| DevDebug | disabled, 2 placeholder slots (20080, 60870), no icon, never rendered by the game |

Forging's layout spans about 0.899 in y and 0.354 in z. Nothing in the game grants Cooking XP and the Cooking tree ships empty, so there is no cooking XP knob to turn; a skills mod would have to wire stewing experience itself.

### Capacity: where a new tree can go

Three paths can hold a custom tree without inventing a path value: DevDebug, Cooking and Chiseling. Chiseling is blocked in practice until someone learns its slots' real dependency targets, because a dependency that points off the deck crashes the shrine (see the traps below).

The catch is the only place a path's name ever reaches a player: the floating XP popup, `path.ToString() + " + " + xp`, which fires only when native XP is granted on an enabled path. `ProfessionSkillTree` has no name field at all; the progression disk shows the tree's icon, and the shrine shows orbs. So:

- Enabling a native path can switch its native XP back on, and its name then shows in the popup. A tree must live on a path whose name matches its subject. A cooking tree on Cooking makes the "Cooking +5" popup honest; a climbing tree on Cooking would pop "Cooking" while you climb.
- DevDebug is cosmetically safe for anything, because nothing grants DevDebug XP. The game references DevDebug in exactly two places: the enum member and a check inside a developer XP panel.
- A ninth path (casting `(ProgressionPath)8`) is invisible to the native UI unless you patch every enumeration site, because the shrine carousel iterates `Enum.GetValues(typeof(ProgressionPath))` and shows trees where `IsEnabled`. `GetPathPopupColor` bounds-checks with a white fallback, so odd values do not crash it, but the route was rejected. A path index also goes into saves.

A tree whose subject matches no native path needs DevDebug or a synthetic path. An enabled DevDebug tree may appear in the carousel at every shrine (unverified), which would let an unmodded client reach blank orbs.

## Hashes are forever

> **Rule: Never renumber a slot hash**
>
> Slot hashes are written into every player's save by `PathExperience.Serialize`. Renumbering orphans whatever players bought, and a duplicate silently loses a slot in the tree's own `slotMap`. Add rows; never renumber or reuse. Avoid 20080 and 60870, the shipped DevDebug placeholders.

Public mods already hold slot hashes such as 51077 and 60199 (below). Check and record yours on Hash registry (see `reference/hash-ranges.md`).

> **Trap: Players lose bought slots after a restart, or every save of a player throws**
>
> **Cause.** A server restarted without your tree loads the player, skips each unknown slot hash with "had old skill ... lost in serialization", and saves clean: the slots are gone and nothing throws. If the tree is removed while a slot owner is loaded, `PathExperience.Serialize` dereferences `tree.GetSlot(hash)` with no null check, so every save of that player throws.
>
> **Rule.** Inject the tree even when your feature is switched off, and never un-inject at runtime. The tree is also the reader for data already in saves. For a clean uninstall, `LockSlot` removes a hash from `unlockedSlots`, and `DebugClearSlots()` exists (one path, no client push).
>
> **Check.** Buy a slot, restart with the feature off, and confirm the slot is still owned.

The same law is why a tree that ships on DevDebug can probably never be moved off it: the move is a save migration, and the DevDebug injection would have to stay forever as a reader.

## Adding slots to a native tree: the custom skills API

[CustomSkillsAPI](https://github.com/CG-Nik/CustomSkillsAPI) by CG-Nik is the public library for adding skills and slots to the game's own trees. Its API:

- Events `PreSetUpProgressionSlots`, `SetUpProgressionSlots`, `PostSetUpProgressionSlots`, `PostAddProgressionSlots`, `PostAddInherits`, and the `progressionSlots` list.
- `AddProfessionSkill(skill, Sprite[])`: sets the skill's private `practiceGlyphSprites` and adds it to `HashedGeneralValue<ProfessionSkill>.items`.
- `AddProgressionSlot(skill, name, cost, List<uint> deps, hash, Vector3 position, ProgressionPath path, Texture2D icon = null)`: on PC, `new ProgressionSlot(skill)`, then reflection over the private `name`, `cost`, `dependencies`, `hash`, `position` and `slotIcon`, then `Validate(tree)`.

At `OnLateInitializeMelon` it runs the events, puts each slot into the tree's private `slotMap` and `Slots`, then calls `AddInherit(tree)`. Slots on a native path get native XP and native points for free, at the price of changing a shipped tree players already use. Because it validates a slot before the slot is in the tree, the computed indent is not parent plus one.

[StingerReadded](https://github.com/CG-Nik/StingerReadded), also by CG-Nik, is the worked example. Power Stinger (60198) was cut from the game with no tree slot. The mod adds slot "Side Power Hit" (hash 51077, needs 7141, at (0, 0.1, 0.1)), a `PowerHit` clone wearing Power Stinger's hand-on-side pose, and slot "Power Stinger Readded" (60199, needs 51077, at (0, 0.1, 0.3)), both on Melee, and sets Power Stinger's `targetAchievement` to 7222. So it is an existing effect with a different gesture. [HandOnSideStructurePatch](https://github.com/CG-Nik/HandOnSideStructurePatch) is its client fix: it copies Power Hit's (51076) `chargedDefaultEffect` and `executedDefaultEffect` onto the hand-on-side `SkillInputStructure` so the pose has charge sounds. Alone, without [StingerReadded](https://github.com/CG-Nik/StingerReadded), it most likely does nothing.

On Quest, [CustomSkillsAPI Quest](https://github.com/TownshipHarbor/CustomSkillsAPI), [HandOnSideStructurePatch Quest](https://github.com/TownshipHarbor/HandOnSideStructurePatch) and [StingerReadded Quest](https://github.com/TownshipHarbor/StingerReadded) are our ports. The API port keeps all 24 public members of the PC library, so a mod's API calls compile unchanged. They are verified on a local test server, including CG-Nik's own PC [StingerReadded](https://github.com/CG-Nik/StingerReadded) running on a PC twin of the port's API, and have not been run on a headset. The port details are in Custom Skills API and Hand On Side (see `porting/case-studies/customskillsapi-and-handonside.md`) and Stinger Readded (see `porting/case-studies/stingerreadded.md`).

> **Quest: Slots are spawned from the server's tree**
>
> Shrine orbs are spawned according to the server's tree, and the client looks each one up by hash in its own. On a stock server a client's extra slots simply stay unused, with no errors (verified on a local test server). On Quest, a game type cannot be constructed with `new`, so the port makes a slot as a `MemberwiseClone` of the tree's first slot reset to constructor state, with a fresh `inheritSlots` list (because `AddInherit` writes the parent's list, sharing it with the donor corrupts the donor). Skills and trees may not be loaded at late start, so it retries every 60 frames up to 3600.

## More skills per shrine: Skill Tree Pages

[Skill Tree Pages](https://github.com/calebv2/Skill-Tree-Pages) by VMan (`RevampedSkills.dll`, version 0.3.1) must be on the server and every client. It sets a learned-skill limit from 1 to 64 in the server's `UserData/RevampedSkills.json` (`{"MaxOwnedSkills": 16}`), shows eight orb holders per page, and adds stone page buttons on the profession shrines and the combat level shrine.

On the wire, both sides force `BoughtSkillVisualizer.crystalCount = 64` and prefix the shrine's visuals message (`Serialize`) with three `SerializeUnsignedInt` values: limit, page and extent. Unmodded clients are incompatible with the changed shrine messages.

> **Trap: Every Harmony patch runs twice**
>
> **Cause.** [MelonLoader](https://github.com/LavaGang/MelonLoader) already applies a mod's `[HarmonyPatch]` classes. A mod that also calls `PatchAll` in `OnInitializeMelon` applies each patch a second time, so a prefix that writes to a message stream writes its data twice.
>
> **Rule.** Let [MelonLoader](https://github.com/LavaGang/MelonLoader) apply the attribute patches, or call `PatchAll` yourself, never both. A reader of a patched stream should tolerate repeated identical headers if it must work with builds that patch twice.
>
> **Check.** Log once inside a prefix and count the lines per call.

[Skill Tree Pages Quest](https://github.com/TownshipHarbor/SkillTreePages) is the client-only port: it parses a clone of the stream, accepts one to three identical header copies, and leaves the server unchanged. Verified on a local test server. See Skill Tree Pages (see `porting/case-studies/skilltreepages.md`).

Shrine prefabs: 60762 Character Level Stone (`ProfessionsProgressShrine`) and 32200 Profession Upgrade Shrine (`SkillShrine`). Both spawn.

## Injecting a whole tree

When a native path's XP and points are not wanted, you build your own tree and replace a path's entry. A custom tree injected on DevDebug this way is verified live. The full walkthrough is on Custom skill trees and shrines (see `systems/magic/skill-tree-and-shrine.md`); these are the rules.

1. Force the lazy fill first: call `GetProfessionTree(ProgressionPath.Forging)`, then read `treeMap` by reflection and replace the entry. Replacing it before the fill is silently overwritten by the first real call.
2. Build with `ScriptableObject.CreateInstance<ProfessionSkillTree>()` and set `path`, `isEnabled` and `slots` by reflection.
3. Call the private `ForwardLoad()` on your instance. It runs `EnsureFullMap()`, which builds `slotMap` and stamps `slot.Path`. Without it `GetSlot(hash)` fails, and that is what both the shrine and the client use.
4. Prove it through the public door: `GetProfessionTree(path)` then `GetSlot(firstHash, out slot)` must succeed.
5. Inject on both sides with a byte-identical row table, and keep an offline test that parses both tables and fails on drift.
6. Set slot `cost` to 0. Native cost is in profession points, and `IsSlotAvailable` returns `CantBuy` when `cost > freePoints`. Charge your own price in an `UnlockSlot` prefix.
7. Give every slot a `ProfessionSkill` carrier, because `UnlockSlot` and `LockSlot` dereference `slot.Skill.Hash` with no null check. `MiningEchoIntensity` overrides neither `Unlock` nor `Lock` and works as an inert token. Set its protected `hash` (declared three types up, on `HashedGeneralValue`) to the slot hash so `PlayerProgressionManager.skillLevel` keeps one entry per slot.
8. Set `hideFlags = HideFlags.HideAndDontSave` on the tree and carriers, or `Resources.UnloadUnusedAssets` can collect them.
9. Retry injection on a timer (every 5 s), because the world is not up when the mod initialises.
10. Bake slot icons before injecting. An orb reads `SlotIcon` once at init, and a tree with no icon shows a blank disk entry.

Layout goes by `slot.Position`, in the `(y, z)` plane, not `(x, y)`: native slots sit within 0.13 of `x = 0` and step about 0.26 in y and z. The native formula is `across = (col - 2.5) * 0.26 * scale`, `along = (0.26 - tier * 0.26) * scale`. Which axis runs across and which runs down a chain is unverified. `indentLevel = -1` lets `GetIndentLevel` compute it.

> **Trap: Custom orbs are blank grey balls**
>
> **Cause.** Each orb syncs only `(pathIndex, slotHash)`, and the client re-resolves it in its own `treeMap`. With no client-side tree, `GetSlot` fails silently and `InitializeSlot` never runs. The game logs `Orb received unknow slot for tree`.
>
> **Rule.** Inject on both sides. An unmodded client at a custom shrine always sees blank orbs; there is no way around it.

> **Trap: Opening the shrine throws KeyNotFoundException**
>
> **Cause.** The shrine's connection sync (`SkillShrine.ConnectionSyncArgument`) looks up every dependency in the spawned-orb map with a raw indexer, so a dependency on a slot that is not on the deck throws.
>
> **Rule.** Every dependency must name a slot on the deck. Assert it in an offline test.

### The shrine and the unlock

A spawned Profession Upgrade Shrine (32200; the companion `Skill Orb` prefab is 17270) works fully but opens on its prefab's serialised path, Blacksmithing. Retarget it on the server with `shrine.SetNewPath(ProgressionPath)` and `syncPath.SendToChunks()`; `SkillShrineSaveData.pathIndex` persists the choice. `OpenOnServer()` builds the deck from `GetProfessionTree(currentPath)`, and the orbs it spawns are transient (`SaveMode.Ignore`). The deck only rebuilds when the shrine reopens, so after a retarget the player must walk away and back. Refuse to point a shrine at an uninjected tree: it would open empty. Bind the shrine by prefab hash and position, never by entity id (see Containers, fixtures and teleporters (see `systems/containers-and-fixtures.md`)).

Three Harmony patches on `PlayerProgressionManager` make the native shrine sell your slots:

| Method | Patch | Why |
|---|---|---|
| `UnlockSlot(ProgressionSlot, bool isConsumingPoints, bool isFromLoad)` | prefix | the purchase: charge your price, set `isConsumingPoints = false` |
| `LockSlot(ProgressionSlot)` | prefix | stop the native sell-back from desyncing your store |
| `IsSlotPracticed(ProgressionSlot)` | postfix | your slots have nothing to practise, so the practice gate would strand them |

Let `isFromLoad` calls and your own calls through (a `[ThreadStatic]` flag), and make any throw fall through to vanilla, since a throw in this hook breaks the shrine for every path. To light a player's tree from your own store, compare and fix:

```csharp
SkillStatus st = mgr.IsSlotAvailable(slot);
bool owned = st >= SkillStatus.TestingLockedOwned && st <= SkillStatus.Owned;
if (learned == owned) return;
if (learned) mgr.UnlockSlot(slot, false, true);
else         mgr.LockSlot(slot);
```

Ownership is a band: `TestingAllowed` and `Allowed` sort above `Owned`, so `st >= SkillStatus.Owned` is wrong. `isFromLoad: true` skips the availability check, so a player can own a slot out of chain order. If the tree is not injected, this sync is a silent no-op, so report the injected state in your status command.

### Points and caps

The native numbers: `maxFreePoints` 3, `maxBoughtSkills` 8 across all paths, sell refund 0.8. Each level gives one free point, and XP is dropped once a path banks 3 unspent points. XP per damage is Forging 8, Woodcutting 3, Chiseling 5, Melee 10, Ranged 30, Mining 5. With 39 buyable slots and 8 ownable, the cap is a real build choice.

`ProgressionSettings.UncapSkillPoints(out maxXp)` sets `maxFreePoints = maxBoughtSkills = 0`, where 0 means uncapped; partial lifts work by reflecting those two private fields. Custom slots count toward the shared bought-skill cap (`MaxBoughtSkills`), so learned custom slots can block buying native skills (read from the code, not confirmed live). On the buy path, `SkillOrbReplacer.Operate` calls `UnlockSlot(Slot)` with `isConsumingPoints: true` after a 3 s hold, and `IsSlotPracticed` returns true early when `ServerConfig.Settings.CanOnlyBuySkillsAfterPracticing` is false. A bought-and-refundable concept exists in the assets (`Bought Skill Orb Replacer`, prefab 42842).

Granting XP from a mod works through `GainExperience`, server only and gated on the path's tree being enabled. Verified on a local test server: 100 XP on an enabled Mining tree took it from 0 to 100, and after a full restart it read 99 (one point lost on save and load). Bind the `int` overload by parameter types, because a `float` overload exists.

## Climbing progression (research only)

A community request asked for climbing stamina that keeps growing. The research splits it in three.

**The stat.** A live stat table shows `left/right-hand-stamina 0.4` (range 0 to 0.4) and `maxHandStamina 0.4` (range 0.2 to 0.4), which looks like untrained to tower-completed. `Stat.Base` clamps to its minimum and maximum, and `MaxStatDefinition.UpdateManager` copies a max-stat's `Base` (not `Value`) into the controlled stat's `Maximum` at the end of the frame, so a timed modifier cannot raise it but a `Base` write can:

```csharp
maxHandStamina.Maximum = target;
maxHandStamina.Base    = target;
maxHandStamina.ForceServerUpdate();
```

Write absolute values, never `+=`, and re-assert on every spawn so a crash cannot stack the value into the save. Two questions are open: whether `maxHandStamina` really is climbing grip, and whether the client honours a widened ceiling or clamps to its own asset's maximum. If it clamps, the feature needs a client mod. See Stats, health and buffs (see `server/stats-health-buffs.md`).

**Where it is earned.** A tree on a native path is wrong (a climbing tree on Cooking would pop "Cooking"), so it needs a column on an existing custom deck or a synthetic path. The cheaper route is repeating the tower: the tower checkpoints are registered spawn areas (`OutsideTower` 12, `TowerCP1` to `TowerCP5` 13 to 17, `TowerEnd` 18), so a server can watch players pass them in order inside a time window, with a per-player ledger, a maximum tier, diminishing returns and a cooldown, shipped announce-only first. The game's own touch-to-unlock station on the tower top (`Climbing_Unlock_Orb_Pedestal` 51594, with `PlayerUnlockStation` 2912807649 and `AddUnlockToPlayer` 1756836969) could give an unspoofable completion event, but needs its own decompile pass.

Other progression stations in the assets, all research only: `One_Time_Upgrade_Station_Health` 46992 and `MRK_heartReceptacle_01` 9566 (`OneTimeUpgradeInteraction` plus `LogicBoolSender`); `ruins_orbBasin_01` 27482, `_01TEST` 58180 and `_01_Variant` 13294 (through `Hand_Touch` 46540); `Profession_Upgrade_Shrine` 32200 and `Character_Level_Stone` 60762, which carry `Landmark` and `LandmarkDiscoverZone`; `Leaderboard` 44390; `Safe_Point` 33004; `Map_Board` 60974; and `PlayerInteractionRestrictor` on the communal storages (`Ore_Storage` 65420). The component hash table spells the upgrade component `OneTimeUpgradeuinteraction`, so search both spellings. The Gymnasium's `Gymnasium_Xp_Display_View` (57304) spawns and works (verified live).

## The skills revamp idea

What stays safe for unmodded players when you change skills, from a code reading (nothing built):

- Changing what an existing skill does on the server (damage, targets) is server only. Power Shockwave (21572) hits can be chained with a Harmony patch on `AreaAttackSkill.DealDamage`, and the chained hits shown to unmodded clients by appending to the skill's own `hitObjectPositions` list (cap 31). This has been seen in a mod's code, not run.
- An existing effect on a different gesture, as [StingerReadded](https://github.com/CG-Nik/StingerReadded) does, needs the slot on both sides.
- A new sound or effect for a skill is a client mod, because clients play effects from their own asset.
- A new executing skill hash needs the mod on every client in the chunk.

An untested idea: the server could send a vanilla skill's message (for example Power Hit's) to replay its charge glow and sound on every client, as an effect channel for a server-side custom ability. Other open ideas are on Ideas backlog (see `history/studies/ideas-backlog.md`).

## Related pages

- Registry injection (see `systems/registry-injection.md`) for the lazy-fill and "nothing reads it" traps behind every injection.
- Progression and registries traps (see `traps/progression-and-registries.md`) and Progression dead ends (see `traps/dead-ends/progression-and-magic.md`).
- Weapons and projectiles (see `systems/weapons-and-projectiles.md`) for skills on weapons.


---

# Worlds and scenes

File: `systems/worlds-and-scenes.md`

Scenes, scene indices and what forcing a scene does to a save.

A server process runs exactly one world scene, and every client that joins it must load the same one. This page covers the scenes the game ships, the two numbering schemes that get confused, how a mod forces a different scene on a server and its clients, what that does to the save folder, and what can and cannot be changed about the PC overworld itself. For the chunk grid inside a scene see the chunk grid (see `server/chunks.md`); for caves, instanced domains and custom worlds see caves, domains and custom worlds (see `systems/caves-domains-islands.md`).

## The scenes the game ships

Which world a server runs is decided by `GameServerInfo.SceneIndex`. That number is an ordinal into the private array `MenuSettings.gameScenes[]`, read from `GlobalSettings<MenuSettings>.Instance`. Verified on a local test server against game build `main-1.7.2.1.42203`:

| SceneIndex | Scene name | Notes |
|---|---|---|
| 0 | `Overworld Chunked` | The PC overworld, what a normal server runs |
| 1 | `Tutorial` | A void with a few islands and a spawn point |
| 2 | `Test Zone Template` | Never walked |
| 3 | `Supporter Climbing Scene` | Never walked |
| 4 | `Overworld Chunked[Q]` | The Quest-platform overworld, what a `/questScene` server runs |
| 5 | `Gymnasium` | A developer feature-test scene that ships in retail |

Two scenes are outside that list: `MenuSettings.MenuSceneName` is `"Main Menu"` and `MenuSettings.RegistrationScene` is `"Registration"`.

### SceneIndex is not the Unity build index

Unity's own build order numbers the same scenes differently:

| Build index | Scene |
|---|---|
| 0 | Opening |
| 1 | System Managers |
| 2 | Game Managers |
| 3 | Main Menu |
| 4 | Overworld Chunked (`level4`) |
| 5 | Tutorial (`level5`) |
| 6 | Overworld Chunked[Q] (`level6`) |
| 7 | Registration |
| 8 | Gymnasium (`level8`) |

This was walked live: SceneIndex 4 loaded build index 6, SceneIndex 5 loaded build index 8. Asset files and offline scene dumps use the `levelN` build numbers; everything a mod sets uses the SceneIndex ordinal. A further wrinkle: on the headset the Quest overworld is `level5`, which matches the PC build's `level6`.

> **Rule: Resolve a scene by name, never by number**
>
> Two numbering schemes sit side by side in the game and in every note about it, and a hard-coded ordinal is one game update away from loading the wrong world. Scan `gameScenes[]` for the name and fall back to the ordinal only if the name is missing.

```csharp
FieldInfo f = typeof(MenuSettings).GetField("gameScenes", BindingFlags.Instance | BindingFlags.NonPublic);
string[] scenes = f.GetValue(GlobalSettings<MenuSettings>.Instance) as string[];
int tutorial = -1;
for (int i = 0; i < scenes.Length; i++)
    if (scenes[i].IndexOf("Tutorial", StringComparison.OrdinalIgnoreCase) >= 0) { tutorial = i; break; }
```

`MenuSettings` also has a public instance property `GameScenes`, which avoids the reflection: `Array.IndexOf(GlobalSettings<MenuSettings>.Instance.GameScenes, "Tutorial")`, with -1 meaning the scene is missing.

### The overworld

The PC overworld (`Overworld Chunked`, `level4`) is one Unity Terrain, `Environment/MasterTerrain_Test`, 4096 x 1000 x 4096 m with a `TerrainCollider`, a runtime `ForestGenerator` that builds the procedural Forest east of the Fields, and 4096 overworld chunks of 64 m, each of them a network entity. A headless server strips meshes and materials from prefabs (`RemoveAllMaterialsAndMeshesOnPrefabs`) but keeps colliders, because item physics is server authoritative.

Chunk content is mostly build-time `Joined Mesh for <MATERIAL> LOD<n>` renderers named after their material, plus `Impostor` and `terrain_wall_*` renderers. Buildings and other large pieces are streamed prefabs: each `LocationChunk` holds three pointer lists, `NormalPointer` (PC), `androidNormalPointer` (Quest) and `ColliderOnlyPointer` (the headless server). Streaming runs through `Alta.Chunks.ChunkPrefabPointer.LoadAndUnload(float)` and `StaticChunkContentManager.LoadPointerAsync(string)`. Distant buildings are drawn as separate landmark prefabs by `WorldLandmarkManager`, which does not run on the server.

What cannot be changed: the terrain cannot be reshaped (hiding it entirely is untested), and the overworld cannot be moved into the sky. A fresh-save server is simply a new copy of the same overworld.

### The Tutorial scene

SceneIndex 1 is a void with a spawn point, a few islands and bridges, tutorial boards and some static content. Because it is nearly empty it is the natural base for a custom world: hide what you do not want, keep the scene's network entities, and add your own colliders and layout. The full recipe is on caves, domains and custom worlds (see `systems/caves-domains-islands.md`). The Tutorial and the Gymnasium are also the only scenes that carry an `AstarPath` object, which matters for creatures (see NPCs and enemies (see `systems/npcs-and-enemies.md`)).

Servers started with `/tutorialScene` exist. Quest players cannot use them: the community server list marks tutorial servers as not for Quest, and a headset joins only Quest-scene servers.

### The Quest scene and simple servers

SceneIndex 4, `Overworld Chunked[Q]`, is the overworld built for the Quest platform. It looks like the PC map and has the same terrain sample for sample, the same 1348 network prefab hashes and identical streamed chunk content, but it differs in a few places: no procedural Forest (the Forest entity and an atmosphere entity are missing on the headset), four manager entities with other hashes, two headset-only entities (a debug package manager and a far-away players controller), and chunks `32-32` and `32-33` that skip static content on the headset. [TavernLib](https://github.com/ModdingTavern/TavernLib) sets SceneIndex 4 when a server starts with `/questScene`.

From [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.4-preview1 on, a `/questScene` server also sets `GameServerInfo.Target |= Quest (2)`, which makes `NetworkScene.InitializeAsServer` turn on the game's `IsSimpleServer` mode: plain cave layers with no combat trials, Quest loot and reward lists, oak instead of birch in repair boxes, unlocked smelter upgrades, half creature populations, an 8 player cap (which [TavernLib](https://github.com/ModdingTavern/TavernLib) overrides), and `spawn`, `select` and `repair-box` gated behind the `debug_features` policy. [QuestPCContent](https://github.com/Nyx12012/QuestPCContent) undoes those checks one by one on a server; [QuestForest](https://github.com/Nyx12012/QuestForest) rebuilds the Forest on the Quest scene; [QuestOverworld](https://github.com/Nyx12012/QuestOverworld) lets a headset join a PC-overworld server instead. Those are covered in PC content on Quest (see `quest/pc-content-on-quest.md`) and the forest and the overworld on Quest (see `quest/forest-and-overworld.md`).

> **Trap: A PC client on a Quest-scene server sticks on the loading screen with an NRE**
>
> **Cause.** The server picks a chunk loader per player in `PlayerChunkManager.SetLoader`: PC gets `NormalChunkLoader` (static content three chunks out, about 192 m), Quest gets `OptimisedChunkLoader` (only chunks a 20 m box touches, kept inside a 50 x 30 x 50 m box). A platform value of PC|Quest (3) matches neither, so the player gets no loader and `LoadFromPosition` throws.
>
> **Rule.** Never send PC|Quest. A PC client joining a `/questScene` server also needs `/questScene` on its own command line, which [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) adds from the server's auth reply.
>
> **Check.** Verified on a local test server: PC alone gets the normal loader, Quest alone the optimised loader, both bits get nothing.

### Registration and the main menu

The Registration scene (1234 objects with its own lighting rig) only loads from a launch that reaches the main menu; a direct join never loads the menu scene. To open it from a mod, call `AltaSceneManager.LoadRegistrationSceneAsync()` from a main-menu callback about 4 s after the menu is up (a 20 s wait outlived the game in testing), and set `Application.runInBackground = true`, because `OnUpdate` stops when the window loses focus. Verified on a local client.

## Forcing a scene

A mod changes the world by rewriting `SceneIndex` at two seams, one per end. Scene entities and network prefabs are matched by scene, so both ends must agree or the client desyncs or is rejected.

- **Server seam:** a postfix on `MenuSettings.LocalGameServerInfo(int sceneIndex)` that rewrites `__result.SceneIndex`.
- **Client seam:** a postfix on the constructor `JoinedServerGameMode(GameServerInfo)` that rewrites `server.SceneIndex`.

```csharp
[HarmonyPatch(typeof(JoinedServerGameMode), MethodType.Constructor, new Type[] { typeof(GameServerInfo) })]
static class JoinCtorPatch { static void Postfix(GameServerInfo server) { server.SceneIndex = idx; } }

[HarmonyPatch(typeof(MenuSettings), "LocalGameServerInfo")]
static class LocalInfoPatch { static void Postfix(ref GameServerInfo __result) { __result.SceneIndex = idx; } }
```

The community mod TutorialWorld by Circl (a 5 KB DLL built for `Root.Township` 0.0.39.2) is exactly these two postfixes with the constant 1. It is where the seams were learned. A client postfix with a fixed constant applies to every join, so a client with such a DLL installed cannot join a normal overworld server at all.

The same two postfixes generalise to any scene: resolve the target by name substring against `gameScenes[]` instead of a constant, and read a small text file under `UserData` in which an integer forces that ordinal and `off` disables the patch. Compile-time defines can bake a different default target into separate DLLs from one source. Verified on a local test server, server and client, for scenes 4, 5 and Registration.

> **Trap: Every join loads the wrong scene**
>
> **Cause.** A scene-forcing client DLL was left installed. Its postfix on `JoinedServerGameMode` fires on every server.
>
> **Rule.** Give the mod an off switch and remove it when the test is done, or use the server-name tag below so the client acts only when a server asks.
>
> **Check.** Log the change on the client (for example `Join: SceneIndex 0 -> 1`) and look for it after joining a normal server.

### The server-name tag: a client mod that is safe to leave installed

A better pattern: the server writes a tag into the server name, and the client only switches scene when the tag is there:

```csharp
[HarmonyPatch(typeof(MenuSettings), "LocalGameServerInfo")]
static class LocalServerInfoPatch {
    [HarmonyPriority(Priority.Last)]
    static void Postfix(ref GameServerInfo __result) { __result.SceneIndex = tutorialIdx; __result.Name = WorldTag.Write(__result.Name); }
}
[HarmonyPatch(typeof(JoinServerPipeline), "HandleServerConnectionResponse")]
static class JoinResponsePatch {
    static void Postfix(JoinServerPipeline __instance) {
        WorldTag tag = WorldTag.Parse(JoinedServerInfo.Current.Name);
        if (tag != null) __instance.ServerConnectingTo.SceneIndex = tutorialIdx;
    }
}
```

A tag such as `MyWorld/2 size=120` carries a mod name, a protocol number and the world's parameters. A client that reads a protocol number it does not know can tell the player to update the mod. When the name carries no tag, the client restores the original ordinal, so the DLL needs no config and is harmless on normal servers.

The pattern has one gap: a player without the client DLL can still join and simply sees the stock Tutorial. Only a join handshake that the server checks keeps such players out.

## What forcing a scene does to the save

> **Trap: A forced scene overwrote the overworld save**
>
> **Cause.** On the default local server profile, server id `-1`, every scene saves into the same folder, `Servers\-1\Save` under the game's app-data folder. Walking the Quest scene rewrote 86 chunk files under the overworld's own names. Walking the Gymnasium added 20 `gym x-y.bytes` chunk files plus its Global and Void chunks. A forced scene also overwrites the overworld's Global Chunk.
>
> **Rule.** Give a forced-scene server its own save folder, or back up and restore the save around every visit. Running a Quest-scene server on a PC host has the same collision: move any PC `Save` aside first, the Quest map wants a fresh world.
>
> **Check.** Compare the `Chunks` file list before and after the visit. Verified live.

To redirect the save, prefix `ServerSaveUtility.GetServerSavesFolder(GameServerInfo)` and return your own folder when `server.Identifier == -1`:

```csharp
[HarmonyPatch(typeof(ServerSaveUtility), "GetServerSavesFolder")]
static class SaveFolderPatch {
    static bool Prefix(GameServerInfo server, ref IAltaFolder __result) {
        if (server == null || server.Identifier != -1) return true;
        __result = AltaIO.ServersFolder.GetSubfolder("MyWorld"); return false;
    }
}
```

A companion postfix on the `ServerSaveUtility(GameServerInfo)` constructor sets the private `<LogsFolder>k__BackingField` back to `Servers\-1\Logs`, so the launcher's log panes still find the server logs.

Players carry their saved position across scenes too. A player whose save says they stood somewhere in the overworld will drop into the void of a Tutorial-based world. The fix is a postfix on `Player.GetServerJoinSpawnPoint` that sends a player to the scene spawn when their saved position is more than 300 m from it horizontally or below y -60, and a downward raycast finds no standable ground under it (mask layers 8, 10 and 13).

## Patching the overworld

You cannot replace the overworld, but you can hide pieces of it. The Town Hall is the worked example, verified live on a PC client.

The Town Hall shell is the streamed prefab `Chunk 17-33_prefab`, Addressables GUID `7ee860c5bd6e81449a49951f9cae0022`, root at world (-960, 0, 64), about 133 direct children (`Building Town Hall` with a `WorldLandmarkMarker` and an `LODGroup`, ten joined-mesh renderers and 122 collider objects). Hiding it means `SetActive(false)` on the root. There is a second copy: the distance landmark `Chunk 17-33_landmark_prefab` (GUID `14b75f0ad6c9c0a488d1a532b00404f4`), spawned by `WorldLandmarkManager` whenever none of the three chunks that list the shell is loaded, so hide both. The server loads a collider-only twin (GUID `0420a37696fa4aa47beb096b31373257`), and the interior is a separate prefab, `Townhall Building Chunk_prefab`. One streamed GUID can be listed by several chunks: the shell is in `17-33`, `18-33` and `Townhall Building Chunk`.

For a quick test, run this in [UnityExplorer](https://github.com/sinai-dev/UnityExplorer)'s C# console on a client:

```csharp
GameObject.Find("Chunk 17-33_prefab(Clone)").SetActive(false);
```

A client-only clear of 62 root objects in the plot around the Town Hall (ATM, lockboxes, post box, map board, lectern, torches, pots) left a clean plot. When clearing by area, skip type names that end in `Chunk`, contain `Player`, or equal `SpawnArea`. `Camera.main` is null in fly mode.

> **Trap: Items fall through a visible building, or bounce off an invisible one**
>
> **Cause.** The server and the client each have their own copy of the building. A server-only hide removes the colliders while the client still draws the walls; a client-only hide removes the art while the server's colliders stay.
>
> **Rule.** Ship both halves together and gate the server change on a modded client. Key hides on boxes or scene paths, never on streamed GUIDs if Quest is involved, because the headset loads `androidNormalPointer` and its GUIDs differ.
>
> **Check.** Drop an item where the wall was, from a client with the mod.

> **Trap: Removing a station entity does not remove its art**
>
> **Cause.** The forge or anvil you see in town is part of the streamed interior prefab. The networked entity is only the working part.
>
> **Rule.** Switch the interior prefab off on both ends.

Never edit a chunk's pointer lists at runtime: `pointerCount` is frozen once the chunk is set up. Hook `ChunkPrefabPointer.LoadAndUnload` instead and hide what it loads.

> **Dead end: Hiding grass by layer or by name**
>
> There is no foliage or grass layer: all 32 layers have gameplay roles. Ambient grass is probably batched into chunk-wide joined meshes, and the old name-based binding some performance mods used matches zero objects in the current build. `GrassClump` is a buried pickup (`SpawnBuried`, `IDigable`), not scenery, so never hide it. `GrassManager` only drives wind (`_WindMap`). Whether `Terrain.detailObjectDistance` governs grass was never measured.

### Fly mode

Launcher platform `Fly` adds `/fly` to the client: no save, no collision, no hands, spawn at the spawn point. [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.2 admits Fly only for role `fly`, `moderator` or `owner`, keyed lower-case in `users.json` and re-read on every join. A fly player gets a `FlyCamPlayer` body on the server, a separate root network entity with `SaveMode Ignore` that is not a `Player` (test with `GetComponent<PlayerController>()`), and it still drives chunk streaming. One account cannot be in VR and Fly at once. Verified live. Fly is the cheapest way to inspect a patched area; see flatscreen play and the flycam (see `client/flatscreen-and-flycam.md`).

## Switching streamed prefabs off by name

The Town Hall hide generalises to any streamed prefab. Built, not run.

- One DLL can run on both ends: a postfix on `ChunkPrefabPointer.LoadAndUnload` hides the render GUIDs on a client, or the collider twins on a headless server.
- A prefix on `WorldLandmark.Load` that returns false stops the distance copy.
- The PC build has about 1,830 streamed prefabs, each known only by its GUIDs. To hide one by a readable name you need your own table from names to GUIDs, made from the same game build, and one name has to cover a building, its interior and its ambience.
- Networked objects inside the area are not part of the streamed prefab. Removing them is a destructive step of its own: record each object's save string before destroying it, so it can be respawned into its chunk, and make the step a dry run by default. Never destroy a scene entity (see "What breaks" below).

> **Trap: A hide list keyed on GUIDs matches nothing**
>
> **Cause.** Addressables GUIDs are build-specific. A name table is made for one game build, and the Quest build's GUIDs differ from PC's.
>
> **Rule.** Rebuild the table after every game update. Treat a GUID-keyed hide list as PC only.

## What breaks

- Removing or hiding scene network entities (chunks, managers, `SpawnArea` objects including the spawn point) corrupts the link table. Scene entities are matched by index. Move the spawn point, never hide it.
- `docker stop` and a restart do not save. Run `save now` first; only a restart proves persistence. See persistence, dry runs and undo (see `server/persistence-and-safety.md`).
- A server and client that built different hidden lists give invisible walls or falling items. Log a layout signature (a hash of the hidden names plus the layout spec) on both ends and compare.
- More traps of this kind are collected on items, entities and the world (see `traps/items-entities-world.md`).


---

# Caves, domains and custom worlds

File: `systems/caves-domains-islands.md`

Generated layers, instanced spaces and placing whole structures.

Beyond the overworld grid, the game has three kinds of space a mod can work with: cave layers that are generated as players descend, domains that give one player a private instance, and the near-empty Tutorial scene that can be turned into a whole custom world. This page covers each, then the rules for placing structures so they persist. It assumes you know the chunk grid (see `server/chunks.md`) and worlds and scenes (see `systems/worlds-and-scenes.md`).

## Cave layers

### How layers are made and named

Each cave layer is one chunk. Normal layers are `Alta.Chunks.CaveLayerChunk`: `CaveLayerStreamer.GetIdentifier(layer)` returns `"Cave Layer {layer}"` and `InitializeCaveLayer` assigns it to `Chunk.ChunkIdentifier`. Hand-built special layers come from `CaveSettings<StreamingSettings>.Instance.SpecialLayers` and are swapped in by `CaveLayerManager.CreateLayer`; they are `Alta.Chunks.StaticCaveChunk`, whose `GetIdentifier` returns the name the prefab was authored with. The combat trials are the special layers: Wyrm Trial at layer 20, Turabada Trial at 40, Mini Dungeon Trial at 60.

Every layer implements `ICaveLayer`: `LayerIdentifier` (int, first layer 0), `Depth` (reads 0 on every layer, so useless), `Manager`, `Chunk`, `GetIdentifier(int)`. When a player enters a layer, `CaveLayerChunk.PlayerEnteredChunk` feeds `GameTaskManager.ActionExecuted(player, new MaxValueTaskArgument(layerIdentifier + 1))`. Layers are created in order: `PrepareSpawn` makes 0 to count-1, entering layer N makes N+1 and N-1, and the console `progress generatecaves N` makes 0 to N. Verified by decompile and a live probe of 28 transitions across layers 0, 1 and 2; a special layer was never reached in that probe.

To resolve the layer from a chunk, try `GetComponent<ICaveLayer>()`, then `GetComponentInParent`, then `GetComponentInChildren`: `StaticCaveChunk` holds its `LocationChunk` as a serialized reference, so the layer component can sit on a parent. Every live layer resolved on plain `GetComponent`.

> **Trap: Mine entrances are counted as cave layers**
>
> **Cause.** `LocationChunk.ChunkRegion` is a serialized field defaulting to `overworld`. `CaveLayerChunk` hard-codes `caves`, but the three `Mine Entrance 3/4/5` chunks also report `caves` and are not layers.
>
> **Rule.** Never test `ChunkRegion == caves`. Resolve `ICaveLayer`.

> **Trap: The chunk identifier does not match the object name**
>
> **Cause.** The Unity object `Cave Entrance Chunk 3` carries `ChunkIdentifier = Mine Entrance 3`, and `chunk.name` has the form `"{entityId} - {name}"`.
>
> **Rule.** Use `chunk.ChunkIdentifier` for anything a player or a save sees. Never derive one from the other.

### Watching a player change layer

There are three hooks, and only one is good for most work:

1. `Player.OnPlayerAdded`, then per player `player.ChunkManager.ChunkChanged` (an `Action<LocationChunk>`). Runs on the main thread and hands you the chunk object.
2. `ConsoleEvents.PlayerMovedChunk`. Name strings only, and it runs off the Unity thread: `ConsoleEvent.Invoke` queues onto a static `BlockingCollection` that a background task drains.
3. A Harmony patch on `CaveLayerChunk.PlayerEnteredChunk`.

Use the first. A server-only layer readout built on it, such as CaveLayer, needs nothing on the players' side: show the layer number on a player's screen whenever it changes, in both directions, and stay silent when they leave the caves. The vanilla game never shows a layer number, so show `LayerIdentifier + 1`, which deliberately does not match the `ChunkIdentifier`.

```csharp
player.ChunkManager.ChunkChanged += ChunkChanged;
ICaveLayer cave = chunk.GetComponent<ICaveLayer>();
if (cave == null) cave = chunk.GetComponentInParent<ICaveLayer>();
if (cave == null) cave = chunk.GetComponentInChildren<ICaveLayer>();
if (cave != null && cave.LayerIdentifier != last)
    PlayerCommunicationManager.Instance.SendMessageToPlayer(player, "Cave Layer " + (cave.LayerIdentifier + 1), 4f);
```

The message path is vanilla: the server sends `MethodSyncStruct<PlayerTextMessage>` on `EntityMessageType.PlayerMessage`, and stock clients show it through `PlayerController.MessageDisplay.Display`. About 90 characters fit, a new message replaces the one on screen, and the message is dropped if `player.PlayerController` is null. See messaging players (see `server/messaging-players.md`).

> **Trap: A layer is announced again when the player disconnects**
>
> **Cause.** `PlayerChunkManager.HandleLeave()` re-raises `ChunkChanged` with the chunk the player already stands in, and it runs before `OnPlayerRemoved`.
>
> **Rule.** Deduplicate on the last layer per player, re-armed by any non-layer chunk.

> **Trap: Per-player state leaks or mixes players up**
>
> **Cause.** Destroyed Unity objects compare equal, so a `Dictionary<Player, T>` confuses a gone player with a null one.
>
> **Rule.** Key per-player state on `player.Identifier` (a `uint`). Gate the whole thing on `NetworkSceneManager.IsServer`.

### Layer records and trials

`CaveLayerManager.layerPrefabs` records which prefab each layer was made from. The game reads it in `Load` and never writes it in `Save`, and vanilla `save wipecaves` (`SavingCommandModule.CaveWipe` to `ServerWipeManager.WipeCaves`) never clears it. That matters on Quest-scene servers, where simple-server mode turns every layer into a plain streamer: if a mod brings the trials back, a layer that already exists as a plain layer at 20, 40 or 60 must stay plain, or the trial's exit will not meet layer 21's entrance. [QuestPCContent](https://github.com/Nyx12012/QuestPCContent) decides from which chunk file exists (`Cave Layer N.bytes` keeps it plain, the trial's own chunk file keeps it a trial) and writes the records itself. Details are on PC content on Quest (see `quest/pc-content-on-quest.md`).

Every cave layer also adds a `RecastGraph` to the A* pathfinding system that is never removed. A long-lived server collects 30 to 93 graphs, and `NavmeshUpdates` polls graphs times cuts every frame (knob `navmeshUpdates.updateInterval`). This was measured as a real cost on a busy server; see server performance (see `hosting/server-performance.md`).

## Domains: the game's own instancing

`ATT.Domains` holds `Domain`, `DomainController`, `IDomainController` (registered with dependency injection) and `DomainPlayerSpawnSetter`. It is live code: the blacksmith tutorial runs on it. Eating the `MicroTutorial Face Orb` (prefab hash 8108, a pickup) puts you in a domain, and your position readout says "Domain Chunk" (the domain's chunk lives in the field `Domain.chunk`, marked `[FormerlySerializedAs("domainChunk")]`: the current name is `chunk`). Each player gets their own co-located orb (per-player spawning, so you only see yours). Verified in VR.

How a domain is made:

- `DomainController.CreateDomainForPlayer(IPlayer)` takes a slot from `GetNextAvailableOffsetIndex` (one per player, recycled) and spawns a `Domain` at `(0, domainHeight = -200, idx * spacingBetweenDomains = 400)`.
- It sets `d.Chunk.Bounds`, calls `LocationChunkHelper.RegisterOtherChunk(d.Chunk)` and tells clients with `SyncAddDomainToAddedChunks` on `EntityMessageType.SyncE` (removal on `SyncD`).
- It then calls `Chunk.ClearSave()`, `ForceLoad()` if needed and `ClearEntities()`, so each visit is a fresh wiped instance. `DestroyDomain` deregisters, scene-destroys and clears the save.

How a player goes in and out:

- `Domain.SpawnPlayer(IPlayer)` runs `DespawnPlayerController`, which records feet position and head rotation in `playerEntryPoints`, calls `SaveControllerAndState()`, and adds `player.AddSaveBlocker(this)`. The player's save is blocked while inside, which is what makes an instance non-destructive.
- It then spawns a new controller with `player.SpawnNewControllerAtPointInChunk(GlobalSettings<PlayerControllerPrefabs>.Instance.VrPlayer, SpawnPoint, Chunk, isLoadingSave: false)` and `MovePlayerToSpawnPoint()` (MoveTo plus FaceTowardsXZ).
- `GetPlayerEntryPoint(player)` is the way out, falling back to `SpawnAreaIdentifier.RespawnPoint`.
- `SpawnPoint` defaults to the domain transform plus 1.5 m up; a `DomainPlayerSpawnSetter` inside a domain prefab overrides it.

This is the primitive for instanced rooms, arenas and housing. A later read and a probe on a local test server settled two points: `Domain` is a registered, spawnable network prefab (hash 22752, one entity with no floor, no children and no collider), and a test mod's call to `CreateDomainForPlayer` made one at the expected slot. A bare domain is empty, so the server must spawn the floor, walls and lights. In that probe the client showed the player at the domain spawn point while the server body stayed at the surface entry point, so the round trip is not yet clean (movement is client-authoritative and the game's infinite-fall check sends a player with nothing to stand on back; a standable collider in place before the move is the likely fix, research only). The native exit always worked. `DomainController` also sits in the main game scene, not only in the Gymnasium. `Domain.playerEntryPoints` is a per-player dictionary, so a shared party domain looks possible, but `Domain.Player` holds a single player; two players in one domain has not been tested.

> **Trap: A scan says nothing calls the domain code**
>
> **Cause.** An early survey scanned method declarations and concluded the system was dead. A declaration scan cannot prove that a method has no callers.
>
> **Rule.** Walk the IL for call sites, or say plainly that you did not check. See reverse engineering the game (see `setup/reverse-engineering.md`).

### The Gymnasium kit

The Gymnasium scene (`Assets/Scenes/Gymnasium.unity`, namespace `ATT.FeatureTestGymnasium`, SceneIndex 5, build `level8`) ships in retail. It is a 4 x 5 grid of 20 location chunks named `gym x-y` plus Global and Void chunks. Its components:

| Component | Prefab | What it does |
|---|---|---|
| `GymnasiumTeleportTablet` | `Gymnasium_Teleport_Tablet` 2718 | `ActionItem` plus `TouchScreenMenuBase`, `SaveMode.Ignore`. Its `GymnasiumTeleportPointPage` lists every non-Default `SpawnArea`. Its teleport is decided on the client, not the server |
| `GymnasiumXpStatusDisplay` | `Gymnasium_Xp_Display_View` 57304 | Renders live skill text such as "Forging 3680 / 14243" |
| `GymnasiumOnDemandPrefabSpawner` | `Gymnasium_Prefab_Spawner` 25312 | Save data `{ Vector3 boardPosition; uint[] prefabs; }`. The server sends hashes and position on `SyncA`; the client builds buttons with `LayoutHelper2D` labelled with prefab names, plus "Destroy All". No scene guard |
| `GymnasiumCraftingIngredientSpawner` | | Reads `PageInstance.Data.GetPageComponent<ICraftingIngredientProvider>()`, proof that page components are gameplay data (static pages only) |
| `GymnasiumChunkResizer` | | Editor tool that builds a 5 x 5 grid of `LocationChunk` named `"{x}-{z}"`, `ChunkIdentifier = "gym {x}-{z}"`, 100 m tall, 8-way `ChunkAdjacencyConfiguration`. A worked example of a chunk grid |
| `GymnasiumStaticContentSpawner` | | "Force Spawn Static Content": hooks `Chunk.FullyLoaded` and calls `InstantiateContent` on entities already in the chunk. Deletes itself unless the scene name contains "Gymnasium" |

Verified in the normal overworld: `spawn <player> Gymnasium_Teleport_Tablet` works (pages include ArcheryShrine, BattleField, FinishRecustomization, Glades, HolidayZone, MeleeShrine, MountainPass, MountainPassEnd), and the XP display renders. The prefab spawner board spawns but shows only "Destroy All", because its shipped `prefabsToSpawn` list is empty, and its layout is broken stock: `LayoutHelper2D.CanFitObjects` is never called. Both can be patched on both ends (a postfix on `GymnasiumOnDemandPrefabSpawner.Load` fills the list, a prefix and postfix on `LayoutHelper2D.GetPositionsAndScaleFactor` fix the layout), but the board then floats, its buttons cannot be deleted one at a time and its labels can only be prefab names, so it makes a poor spawner.

> **Trap: Any client can fill the spawner board or the teleport list**
>
> **Cause.** The spawner board accepts a button list from any sender, and the teleport tablet's move is client authoritative.
>
> **Rule.** If the board is in your world, add a server-side check that ignores a button list sent by a client. Treat the tablet as a convenience, not a gate. See server trust (see `hosting/server-trust.md`).

The plain console `spawn` does not check `CanBeSpawnedThroughCommand` (only `spawn find` and `spawn multi` do), and `SpawnHelper.Spawn` from a mod never checks it.

> **Dead end: Loading the Gymnasium scene for its features**
>
> It is a separate scene, it writes into the overworld save on the default profile, and its stations come up half built: networked doors and levers appear but static bodies do not, because the scene's static-content spawner fires at `FullyLoaded`, before a first visit's spawn area spawns. Whether a second visit shows the bodies is untested. Use domains, or spawn the kit prefabs in the overworld.

### Teleport destinations

`SpawnArea` (47385) is a plain, non-networked MonoBehaviour with a static `Dictionary<SpawnAreaIdentifier, SpawnArea> InstanceMap`; `Awake` self-registers unless the identifier is Default. `GetRandomSpawnPosition()` returns a random point in the area raycast onto the ground (`groundLayers` 1280), so landing coordinates vary from teleport to teleport by design. `TeleportEffect.Apply` ends in `SpawnArea.InstanceMap[landingTarget].GetRandomSpawnPosition()`. `TeleportDestinationA/B/C` (identifiers 20 to 22) look reserved. Building a custom destination on this is research only.

From a mod, `player.PlayerController.ForceTeleportTo(new Vector3(x, y, z))` moves a player (verified on a local test server; the server's own feet position reads the old spot until the client's next update). Validate first: finite, at most 100000, not (0, 0, 0), and `LocationChunkHelper.GetBestContaining(to) != null`. A player sent where no chunk exists arrives with no hands, because nothing streams in. See stats, health and buffs (see `server/stats-health-buffs.md`).

## Custom worlds on the Tutorial scene

The Tutorial scene is a void with a spawn point, which makes it the base for a custom world. One DLL on the server and on every client (PC) can turn it into a single island, a rock platform, a wooden deck with a rail, or a whole world loaded from one model file. Each of these was verified on a local test server. For a platform, load one of the game's own `StaticEnvironmentPiece` prefabs (`StaticEnvironmentPiece.Load(pieceId)`) and raise it until its walkable top (ground layers 8 and 10) meets the spawn point.

The recipe:

1. Server: postfix `MenuSettings.LocalGameServerInfo` to set `SceneIndex` to the Tutorial ordinal and write a tag into `GameServerInfo.Name` (see worlds and scenes (see `systems/worlds-and-scenes.md`)).
2. Client: postfix `JoinServerPipeline.HandleServerConnectionResponse`, read the tag from `JoinedServerInfo.Current.Name`, flip the ordinal only when it is present.
3. Prefix `ServerSaveUtility.GetServerSavesFolder` to a folder of its own for each world, such as `Servers\MyWorld-<name>`.
4. In `OnSceneWasLoaded` for scene `"Tutorial"`, on both ends: collect `scene.GetRootGameObjects()` by name and `SetActive(false)` the roots you do not want (`Island 02` to `Island 05`, `Bridge 0102/0203/0204/0205`, `Static Collapsed Tree`, `Tutorial Boards`, the `Dummy Dock Variant` copies, `Additional Static Content`, and `Island 01` for a platform or deck world) and the children `Tutorial Finisher` and `Area Analytics - Tutorial` under root `Scene 'A'`.
5. Move `Scene 'A'/SpawnPoint` (`spawn.position = ...`). It carries a network entity; never hide it.
6. Register extra `SpawnArea.InstanceMap` keys, `SpawnAreaIdentifier.RespawnPoint` and `FinishRecustomization`, pointing at the spawn area. The Tutorial registers only `OriginalSpawnPoint`, and teleport effects, [TavernLib](https://github.com/ModdingTavern/TavernLib) teleport and recustomization look up the others. Remove them on scene unload.
7. Build your colliders on both ends: ground on layer 10, walls on layer 13.
8. Prefix `DynamicChunkContentManager.LoadEntities(ChunkSaveFormat save, ref bool hasGenerated)` for chunk `Tutorial Chunk` to drop the tutorial's default entities or load your own layout. A saved entity's data starts with its prefab hash then its position as three float words. Only the shipped default is filtered; once a world has its own save, nothing is touched.
9. Postfix `Player.GetServerJoinSpawnPoint` for players whose save puts them somewhere else.

> **Trap: The next scene's SpawnArea.Awake throws on a duplicate key**
>
> **Cause.** `InstanceMap` keys a mod added were left behind when the scene unloaded.
>
> **Rule.** Remove them in `OnSceneWasUnloaded`.

> **Trap: Invisible walls or falling items in a custom world**
>
> **Cause.** The server and the client built different hidden lists or layouts.
>
> **Rule.** Log a layout signature, a hash of the hidden-names list plus the layout spec, on both ends and compare them.

### Numbers that are fixed for a Tutorial-based world

- Build away from the origin, for example around (0, 0, 400). Thirteen scene managers sit at the origin, and an editor's box select there would grab them. Write layouts in world coordinates.
- Floor on layer 10 holds the player (its capsule is on layer 25) and items (layer 0). A rail on layer 13 blocks both.
- Standable mask 9472 = layers 8, 10 and 13. Climbing mask 9488 adds layer 4 (Water).
- Art borrowed at runtime must come from readable meshes. `planks_m` from the Elevator prefab 44898 (`Elevator/Collision`) and the `Bridge Support` and `Bridge Rail` meshes are readable; atlased, non-readable meshes cannot be reused.
- ChiselDeck 37398 is the station (44380 is the hand chisel). Lamp Post 18244, Ceiling Lantern Lit 32476.
- Flat road tiles: the walkable top is the pivot plus 1.636, and a 2 cm height offset on alternate tiles (a checkerboard) stops z-fighting where they touch.
- Stock `time` has set and toggle but no freeze, so it cannot hold a world at night.

### Capturing a layout

Hand-placed scatter reads as clutter. The approach that worked is to build the layout on a throwaway world with an editor or the console, run `save now`, copy `Tutorial Chunk.bytes` from the world's `Chunks` folder, and embed it in the DLL as a resource. Parse it with `new ChunkSaveFormat().ReadFrom(null, stream)` each time you use it, because the game disposes records and pools arrays. Apply it on a fresh world's first chunk load only. An existing world keeps its save; to replace its layout, queue a reset that is applied at the chunk's next load, and back up the old chunk file first. A stamp file in the world folder that records a layout id (for example FNV-1a of the bytes plus their length) tells you which layout a world was built from.

### A whole world from a model file

Hide every Tutorial root, move the spawn point and build once at `OnSceneWasLoaded`, caching meshes across rejoins with `HideFlags.DontUnloadUnusedAsset`. A map can be converted from a GLB by a script with a Blender collision step and embedded gzipped in the DLL (a large map packs to about a fifth of its size and unpacks in under a second on a PC client). Cut the art into 16 m columns for frustum culling. Colliders: ground on layer 10 (upward faces), walls on layer 13. Verified on a local test server.

What building one showed:

- The player is a Unity `CharacterController`, and `SmoothLocomotion.UpdateInput` sets `stepOffset = Min(SmoothLocomotionSettings.normalStepHeight (0.25), ...)` every update. A map with taller steps can set that GlobalSettings field while loaded (0.6 clears 0.5 m stairs) and restore it on unload.
- `Mesh.SetVertexBufferData<byte>` straight from file bytes works. `Physics.BakeMesh` on 8 threads cooks 1.1 million collider triangles in about 70 ms.
- Night light can be a per-vertex baked glow drawn with `Legacy Shaders/Particles/Additive`, faded with `DayTimeManager`'s private `sunLight`. Console `time set Night|Day|Dusk|Dawn|Midday|Midnight` takes about 20 s.
- Shaders that resolve in the Tutorial scene: `Township Tale/Cheap/SimpleStandard`, `Legacy Shaders/Transparent/Cutout/Diffuse`, `Unlit/Texture`, `ProBuilder/UnlitVertexColor`.

The honest verdict on custom worlds: entity changes on a fresh overworld need no client mod, hiding built-in scenery needs a client mod and a gate and works for one spot at a time, terrain cannot be reshaped, and the overworld cannot go into the sky. A custom Tutorial world is a good test bench and a good snapshot tool; it needs a client DLL for every player.

## Placing and persisting structures

### Spawning so it stays

```csharp
NetworkPrefab prefab = PrefabManager.GetPrefab(hash);
NetworkEntity spawned = SpawnHelper.Spawn(prefab, SpawnData.Default, null, pos, Quaternion.identity);
spawned.Chunk = LocationChunkHelper.GetBestContaining(pos);
```

Call `PrefabManager.PrepareSpawnSetups()` once before the first walk of `PrefabManager.AllPrefabs`. Prefabs are addressed by hash; `GetPrefab(string)` does not resolve plain names, so build an index from `AllPrefabs`. Spawning real items is server only. From save text, `SerializedSavedDynamicObject.SpawnFromString(s, SaveMode.Base)`; export with `SavedDynamicObject.GetSaveOf(entity.PrefabRoot).StringVersion()`. Mounted parts (a guard on a stick, a pouch on a guard) are Unity `Joint` components and ride inside the base's string. Full detail: spawning and save strings (see `server/spawning.md`) and save strings (see `systems/save-strings.md`).

> **Trap: A spawned structure is gone after a restart**
>
> **Cause.** `SpawnHelper.Spawn` and `SpawnFromString` set no chunk, and `SpawnFromString` ignores `SaveMode`. An object with no chunk is never saved. Setting `Chunk` to an unloaded chunk is worse: the object is swallowed into that chunk's save or destroyed.
>
> **Rule.** Assign `spawned.Chunk = LocationChunkHelper.GetBestContaining(pos)`, and restore only into a chunk that is `IsFullyLoaded` (not `IsLoaded`, which flips first). To hold a chunk, set `Chunk.IsForceLoaded`, which is one shared bool with no reference count; `ChunkPhysicsResolver` flips it while the server is empty, so re-assert it.
>
> **Check.** `save now`, stop, start, look again.

What gets saved: chunk saves are `<save>/Chunks/<identifier>.bytes`, readable with `ChunkSaveFormat.ReadFrom`. A saved root is an entity with `Prefab.SaveMode == Base`, `Parent == null` and `ChunkingParent == null`; docked and held items have a `ChunkingParent` and ride in their root's string. Timers save as absolute times, so a captured layout carries no lit fires.

### Station bodies

Smelters, forges, anvils, cooking stands, both mould presses, the recycler, wooden barrels and lamps (54 prefabs) have a body built by `AdditionalStaticContent`. A client builds it from the sync when `needsToInstantiate` is true, or when `InstantiateContent(transform, hideFlags)` is called. Town stations decode as 0 because their body comes from the streamed building's colliders; runtime spawns carry 1 and keep it through a save. A headless server never builds a body for a runtime-spawned station (its build is gated on `IsOnClientOrLocalTest`), so ingots fall through a spawned forge's coal.

```csharp
static readonly FieldInfo NeedsField = AccessTools.Field(typeof(AdditionalStaticContent), "needsToInstantiate");
if ((bool)NeedsField.GetValue(asc)) asc.InstantiateContent(asc.transform, HideFlags.None);
```

Run this once per instance on the server only, from a postfix on `NetworkEntity.InitializeAsServer` and a prefix on `AdditionalStaticContent.OnConnected`. Server bodies were seen built live for a forge, a smelter and a bookshelf; an ingot actually resting on server-built forge coal is still unverified. Never call `InstantiateContent` on a client that also gets the sync: that doubles the body. An old blueprint string upgraded from an earlier format can carry rawData `"0"`, which gives no body on either end; set it to `"1"` before pasting. A domain that spawns stations needs the same fix.

### Removing things

`select <id>` then `select destroy`; or `e.Spawner.Destroy(e)`, falling back to `e.SceneDestroy()`, from code. `wacky destroy` is a silent no-op unless the id is an unparented prefab root, and `wacky destroy-free` exists only in the launcher's patched game assembly; by decompile (research only) it destroys every entity with no `ChunkingParent`, held items included, with no dry run. Removal reaches disk only on `save now`. Capture a string first (`select tostring`) so you can restore it with `spawn string-raw`. Never remove `level4` scene network entities. Never destroy an ATM a player has open. Discovery landmarks and map boards carry a Landmark, and destroying one removes the marker from online players' saves. A saved prefab with a spawn area (Disk Encounter 65062) spawns pots and boxes that are not its children, so destroying it leaves them alive in no chunk. Command-blocked prefabs can still spawn from a save string: the block lives only in the console parser.

A sweep of loose ground items should offer a count as a dry run, a filter by name substring or numeric prefab hash, a cap on how many it removes and a protect list. Its predicate must never match docked, held, environmental, static or mounted items (any `Joint` in the hierarchy): a despawn that ignores joints eats a held stick's pouches and guard. Count first, confirm, then run.

### Saving before stopping a container

> **Rule: Run save now before every stop or restart**
>
> `docker stop` and a container restart do not save the world. `Chunk.Save` swallows errors and skips a chunk that is still loading, and a faulted instant save stops autosave until a `save now` succeeds. `SaveWorld(true)`, which is what the console `save now` calls, is synchronous: when it returns, the files are written. Only a restart proves persistence. See deploying mods (see `hosting/deploying-mods.md`) and persistence, dry runs and undo (see `server/persistence-and-safety.md`).

Old structure strings from the community's custom prefab files (2020 to 2023) have no `|` component-version table, so `SpawnFromString` returns null for them. Spawn one current string per hash and rewrite the position, rotation and scale words, or upgrade them with [att-string-transcoder](https://github.com/mdingena/att-string-transcoder), which picks each component's version by bit length. A smelter's world-pinned joints count as mounted, so a group delete that refuses mounted roots aborts on any group that holds a smelter: check for joints before deleting a group from code.


---

# NPCs and enemies

File: `systems/npcs-and-enemies.md`

Spawning creatures and giving characters jobs, homes and paths.

The game has creatures with their own AI and players. It has no townsfolk. This page covers what a server mod can do with both: spawning creatures and driving them with your own brain, pathing and the navmesh, damage and death loot, and building non-player characters that every stock client draws as a normal player, with jobs, homes and trade. Everything here runs on the server; the one client-side technique (a pet body) is called out as such. For a wave mode built on these pieces see a wave survival mode (see `systems/wave-modes.md`).

## What the server owns

Know this before designing anything that moves:

- **Server:** spawning and destroying entities (a client spawn is refused with "Cant spawn as client"), item physics (a client snaps to the server within about 2 s), creature AI and health, chunk streaming per player, consumption effects for drinks and food, save writing, player stats (the server drains Hunger and Fullness), and damage (`HealthObject.ReceiveDamage` guards itself on `IsServer`).
- **Client:** the player's own movement and teleport-to-self (`LocomotionController.MoveTo`), the cosmetics blob and IK head and hands for its own body, and rendering of streamed prefabs and landmarks.

So a creature or a character made on the server is seen by every client with no client mod, as long as you only use what stock clients already know how to draw.

## Spawning creatures

Spawn creatures like any prefab: `PrefabManager.GetPrefab(hash)`, then `SpawnHelper.Spawn(prefab, SpawnData.Default, null, pos, Quaternion.identity)`, then set `Chunk` (see spawning and save strings (see `server/spawning.md`)). To keep spawned creatures out of the save, set `NetworkPrefab.SaveMode = ATT.Saving.SaveMode.Ignore`.

Creatures worth knowing:

| Creature | Prefab hash | Notes |
|---|---|---|
| Turabada | 13804 | `Alta.Intelligence.Turabada`, health 5, about 1.2 m tall, no head collider. The best host for a custom brain |
| Phantom | 17772 | `Alta.Intelligence.Phantom`, health 2. Fades by itself 2.0 s after rising, day or night. The item registry's Spyglass asset carries the same number; item asset hashes and prefab hashes are separate lists |
| Spectral Ghost | 57494 | `PlayerLikeSpectralGhost : Phantom : Agent<Phantom>`, wears a full player outfit. Will not walk under `Director.WalkTo` |
| Wyrm | 21642 | |
| Spriggull | 62050 | |
| Gotera | 9466 | A boss |

The Phantom has `FadeOnDay`, which kills it in daylight, and on a local test server it faded 2.0 s after rising whether it was day or night and whether its AI was on or off. `Phantom_Guard` 6940 is a sword part, not a creature. Look up a hash in the hash registry (see `reference/hash-ranges.md`) and prefab data (see `reference/prefab-data.md`) before you trust a name.

### Putting your own brain on a creature

Creatures derive from `Agent`, a server-only component: clients have the entity but not the agent. Movement goes through a `Director`: `Director.WalkTo(Vector3, reach)`, `Director.Follow(ITarget)`, `Director.Stop()`, `Director.TeleportTo(Vector3)`, `Director.TargetFacing`, and `Agent.AddTarget`. Verified on a local test server.

```csharp
AstarPath.active.gameObject.AddComponent<RVOSimulator>();
NetworkEntity host = SpawnHelper.Spawn(PrefabManager.GetPrefab(13804u), SpawnData.Default, null, pos, Quaternion.identity);
Agent agent = host.GetComponent<Agent>();
AccessTools.Field(typeof(Agent), "isEnabled").SetValue(agent, false);
Director director = agent.GetComponent<Director>();
director.Stop();
director.WalkTo(target, 1.2f);
```

Treat the exact call shapes as a sketch to check against the decompile.

> **Trap: Switching the brain off disables the walker**
>
> **Cause.** The `Agent.IsEnabled` property setter calls `SetActive` on the Walker and runs `ChangeAction` or `CancelCurrentAction`.
>
> **Rule.** Set the private `isEnabled` field by reflection, as above, and leave the property alone.

> **Trap: A creature with a good path stands still**
>
> **Cause.** `Walker.Travel` hands every move to its `RVOController`, and no shipped scene has an `RVOSimulator`.
>
> **Rule.** Add one to the A* object (`AstarPath.active.gameObject.AddComponent<RVOSimulator>()`, movement plane XZ) before the first spawn.
>
> **Check.** Log the creature's velocity after `WalkTo`. With RVO on, a walker set to 1.4 m/s moves about 0.7 m/s and a runner set to 3.4 m/s about 2 m/s.

Ask for a new `WalkTo` when the target has moved 1 m, or every 2 s, not every 0.5 s.

### Pathing and the navmesh

Pathing is the A* Pathfinding Project through `Alta.Pathfinding.Navigator`. `AstarPath` exists as a scene object only in the Tutorial (`level5`) and Gymnasium (`level8`) scenes. The game also builds graphs at runtime: `ForestGenerator.RegenerateNavmesh` (with an `overworldOnlyAstar` filter) makes an overworld graph, which reading the code places in `level8`, and every cave layer adds a `RecastGraph` of its own that is never removed. Whether a normal PC overworld server carries a usable graph was not checked.

For your own floor, build a graph at runtime the same way the game builds cave graphs (`Alta.Caves.StreamingSettings.GetCavePathfindingGraph` and `CaveLayerStreamer.GeneratePathfinding`):

- `AstarPath.active.data.AddGraph(typeof(RecastGraph))`
- cell size 0.2, tile size 128, walkable height 1.8, walkable climb 0.65, character radius 0.35, max slope 50
- `rasterizeColliders` true, mesh rasterizing false, layer mask 0, 8, 10 and 13, forced bounds
- `Scan(graph)` (synchronous; `ScanAsync` exists)

A 60 x 30 x 60 m area took 324 to 489 ms to scan. `AstarPath.active.GetNearest(pos)` and `PathUtilities.IsPathPossible(a, b)` both work for checks. Whether the town has A* coverage good enough for characters to walk is an open question.

### Damage, death and loot

`HealthObject.MaxHealth` and `Health` are settable on the server. Player health is two "bars" (see stats, health and buffs (see `server/stats-health-buffs.md`)). Scripted damage is an `ImpactHit` passed to `det.OnImpactHit(hit)`, or `Health.DetectImpact`. With its AI off, a Turabada never attacks, so your brain decides when to hit. A creature hit at 0 health puts a player into Combat and then `Downed` for 60 s, then Dead, then a respawn at the map's respawn point. `PlayerController.IsAlive`, `IsDowned` and `IsSpirit` pick living targets.

Death loot: `HealthObject.OnKilled` runs the serialized `destroyed` event. On a Turabada that is a `Spawner` (prefab `Turabada Destroy` 37508) plus `MultiSpawner` distributions. Setting `SpawnerBase.IsActive = false` on every `SpawnerBase` under the creature stops all of it; that is the game's own switch. `Turabada.Killed` turns its own `ColliderGroup` off.

Sound: every game sound goes through `AudioManager` and a pooled `Temp Wwise Audio(Clone)` at the origin. A creature's idle noise comes from `RandomAudioPlayer.PlaySound` about every 8 s, which never checks `enabled`, so destroy the component to silence it. Specific sounds such as `Play_Turabada_Death` and `Play_Turabada_Uppercut` can be muted by prefixing `AudioManager.PlaySoundEffectAt` and `PlaySoundEffectOnObject`.

### Enemies and waves

The game has its own wave system for the mine combat trials: `TrialLogic` (phases, `PlayerDetect` participants, reset, teleport out), console `trial list|progress|reset|players`, and the `Trial_Spawner_*` prefabs. Doors are the abstract `Door` (`SetOpen(bool)`), for example `Sliding_Door` 33420. Downed state lives in `Alta.PlayerStates.DownedState`, with `Township.Downed.ReviveOrb`, `RespawnOrb` and settings in `ATT.PlayerStates.DownedStateSettings`. Reusing the trial system for your own waves is research only. A wave mode can also be built from the pieces above instead; that design is on a wave survival mode (see `systems/wave-modes.md`).

## NPCs as fake players

### Choosing a body

Three bodies were tried:

- **Spectral Ghost 57494.** A stock networked creature that already wears a full player outfit through its own `PlayerCharacterCustomizationManager`, is not in `Player.AllPlayers`, and has `SaveMode.Ignore`. Stock clients draw it ghost-tinted. Its hazards: `FadeOnDay` kills it in daylight, `NoActionFound`, `HealthObject` knockback, and `AgentUpdater.Register` calls `ChangeAction()` inside Spawn, so an AI-off flag must be set before Spawn. It will not walk under `Director.WalkTo`.
- **The bare player body 49582.** Dropped: stock clients link a body to its `Player` by id through `PlayerController.SyncPlayer`, so a body with no player is never drawn properly.
- **A fake `Player`.** Chosen. Verified on a local test server with a stock client and no client mod: drawn as a normal solid player with a real outfit and the game's own IK, server-written hands reach the client in about 0.3 s, `ServerForcePosition` in about 0.6 s, a walk streams smoothly, the head turns plus or minus 50 degrees, a random outfit of 23 items shows, no errors.

The cost is about one player of load: the fake is in `Player.AllPlayers` on the server and on every stock client. Measured server frame time was 11.3, 11.4 and 11.3 ms with 0, 1 and 5 NPCs; the stub's stream is 60 to 100 KB per NPC in the first minutes, then 0.0 to 0.1 KB/s.

### The recipe

1. **Connection.** Build a stub `Connection(FakeSocket.Instance, stub, "0.0.0.0", channels)` with `DefaultChannel` and `UserInfo`, call `Approve()`, and call `FlushPacketManagers()` every frame. An unapproved connection never flushes.
2. **Player.** `SpawnInternal(PlayerTemplate)`, `InitializePlayerOnServer(conn, OpenVR, PC, null)` with a null save file, `Chunk = GlobalChunk`, `GlobalChunk.Players.Add`, `StartUp()`.
3. **Load state.** Answer `Player.loadStatusTask` and force the state to `Playing`; a fresh save starts in Customization.
4. **Authority.** Set `IsAuthoritative` on every part's serializer, because linking flips the body's parts to non-authoritative in `NetworkEntity.InitializeAsPlayer`. Set `LocomotionController.IsStreaming = true` and the private-setter `LastSyncTime` to a non-zero value, or the body never moves.
5. **Hands and head.** Move the hand entities in the root's frame. Head height goes through the `Heads` NetworkTransform's `TargetTransform` (`Remote Head`), not the entity. Turn the head by holding `NetworkedIKBody.latestRotations` and the bones `neck_01_jnt`, `neck_02_jnt` and `head_jnt` every frame: remote clients copy spine, neck and head pose from the owner's bones, and setting the head target's rotation does nothing.
6. **Movement.** `LocomotionController.ServerForcePosition` moves it; root rotation turns it.
7. **Outfit.** `Player.Customization.Cosmetics` plus `SyncCosmeticsToOthers`, choosing cosmetics from `PurchasableMap.DevItems` yourself. `PlayerCosmeticCategory.GetRandom` returns nothing on a dedicated server, because the store list is empty there.
8. Never call `MarkDataAsChanged` on a server-owned part every frame. It skips `PrepareForWrite` and the client keeps the old pose.
9. Build against the real `Root.Township.dll` and use reflection for private members. Mono throws `MethodAccessException` for private calls made through a publicized reference.

> **Dead end: Writing the NPC's root transform each frame**
>
> Clients see no movement until `IsStreaming` is on and `LastSyncTime` is non-zero. Move it with `ServerForcePosition` instead.

### What a fake player owes the game

The server treats the fake as a player, so it has to be protected from everything that happens to players:

- **Stats.** The server drains Hunger and Fullness through `HungerStat`, and starving writes `health.Base` directly. Pin Hunger and Health (`Minimum = Maximum`) every second.
- **Harm.** Set `PlayerController.IsIgnoringDamage`, prefix `PlayerHealth.HandleDamage` to call `SetAsHandled()`, and keep Health and Cripple Health pinned. Every damage source ends in `PlayerHealth.ReceiveDamage`.
- **Downed.** A downed fake with no client stays downed forever and leaves a Player Grave. Call `SetState(Playing)` before despawning (the game's revive: `DownedState.OnDeactivate` removes the grave) and respawn after 3 s.
- **Saves.** With `saveFile` null there is no player save, but `PerPlayerManager` still writes five per-player files per NPC id: `PlayerGoldBankAccountData`, `PlayerPostboxStorageFileFormat`, `MapSaveFormat`, `LandmarkSaveFormat` and `ClimbingTowerTeleporterSaveData`. The ids are stable, so they do not multiply.
- **Kicks.** The game kicks by calling the socket's `DestroyConnection`, and `FakeSocket.DestroyConnection` only logs "Should not be called". Supply your own `ISocket` and respawn the NPC 5 s after a kick.
- **Send queue.** That socket must report an empty outgoing queue (`OutgoingQueueSize` 0, `IsFlooded` false). Nothing drains a stub the way a real socket is drained, and a count that only grows ends in a `ReliableOverflow` disconnect about every 30 seconds. Verified on a local test server.
- **AFK.** The game's `AfkTimer` (600 s plus 30 s, then `Kick("being AFK")`, restarted by `LocomotionController.PositionChanged`) has to be stopped per NPC every second through its private `StopTimeout`.
- **Starter kit.** A fresh body carries the starter kit (Wooden Bag, Flint, Stone, Grass Clump, Stick). Destroy it.
- **Docks.** Clients draw empty belt and pouch docks as glass orbs at the NPC's waist. A real remote player gets `PickupDock.IsOwnedByPlayer` set by `IInitializeAsRemotePlayer`, which hides them and refuses other hands; a fake does not. A `DockFilter` on the body's docks refuses and empties them (it also refuses the server's own `SpawnDocked`); hiding the orbs is still open.

Other behaviour to expect: the fake is not in the server-list player count ([TavernLib](https://github.com/ModdingTavern/TavernLib) counts `ServerHandler.Connections`, and the NPC has its own socket), but it is in `player list`, `player count` and `player list-detailed`, so a bot's player list shows it. Teleport commands do not move it, because a move is sent to the client; drift over 0.5 m is put back. `player id` and `player username` return null for it. Players cannot grab its hand, an item handed to it falls, and a player standing on it passes through.

### Ids, names and homes

Give each fake an id from a range no real account uses. Game accounts and the per-server ids [TavernLib](https://github.com/ModdingTavern/TavernLib) gives its own users both sit far below 2,100,000,000, so a range such as 2,100,000,000 to 2,139,999,999 (below int max, 2,147,483,647) meets neither. One way to fill it: 2,100,000,000 plus the FNV-1a hash of the lower-case name modulo 40,000,000. A stable hash of the name gives the same id on every start, so per-player files do not multiply; refuse a second NPC with the same name or id. Whether other tools filter such a range out of player lists is not known.

On the PC overworld the spawn point is at (-645.6, 128.1, 210.1).

> **Trap: NPCs float or sink until someone walks near**
>
> **Cause.** A headless server has no terrain loaded around a spot until a player is near, so a home is placed at spawn-point height.
>
> **Rule.** Re-snap homes to the ground after a player arrives.

> **Trap: An NPC ignores the coins you give it**
>
> **Cause.** The coin was read by its `NetworkEntity.Hash`, which is the entity's own hash, not its prefab's.
>
> **Rule.** Identify items by `entity.Prefab.Hash`. Resolve names through an index built from `PrefabManager.AllPrefabs`, never a plain-name lookup. See entities, prefabs and hashes (see `server/entities-and-prefabs.md`).

## Jobs, trade and speech

A fake player with a job needs nothing on the players' side, on PC or Quest. Verified live on a Quest headset: name tags, outfits, the wave, the greeting popups and the jobs below all showed for a stock client with no client mod. Also verified on a local test server running the Quest scene with a PC client, including the NPCs' state across restarts.

Jobs that the game's own pieces support:

- **Mending.** Mend a worn tool or weapon to full by setting the private `DurabilityModule.integrity` to 1, then calling `ReevaluateRemainingDurabilityFromIntegrity` and `OnDurabilityChanged(true)`, which sends the stage through `SetStage` and `syncStage.SendToChunks`.
- **Smithing.** Spawn weapon parts and give them the ingot's metal through `PhysicalMaterialPart.SetMaterial`. Hand over parts; assembly is up to the player.
- **Cooking.** Find the stew with `StewRecipe.FindStewRecipeForIngredients` and its effects with `StewRecipe.GetStewEffects`. The bowl needs no pot: fill it with `LiquidContent { IsCustom, Data = new LiquidData(stew.LiquidVisualData, effects, ...) }` through `GlobalLiquidContainer.FillLiquidIntoContainer`.
- **Errands.** Take coins, walk 8 m away, despawn, come back later with goods. Persist the errand so it survives a restart. The game has no leather; Soft Fabric Medium Strips, Rope Clump and Iron Ingots are stock goods that fit.
- **Turn-ins.** Dais meat, Spriggull feathers and a Dais antler are items players can gather and hand in; keep progress per player.

### The counter

Trade needs a UI that stock clients already have. Stock furniture works: a `Shelf Short` (20452, ten any-item docks) 1.15 m in front of the NPC and an `MRK Small Lever` (1330) beside it, created when a player first comes within 25 m, saved as world entities and found again by prefab and position.

- `Lever.Value` is 0 to 1 whatever its 30 to 45 range says. Past 0.45 counts as a pull; set it back from the server afterwards.
- Results go onto the counter with `SpawnHelper.SpawnDocked(hash, n, SpawnData.Default, dock, chunk, preDockModify)`; `dock.DestroyAmount` takes things.
- Items are attributed to a player through `Interactable.LastPlayerInteractor` and `IsInteractedWith`. Coins are GoldCoins, docked or in a pouch. Keep credit per NPC per player.

Speech uses the game's own popup, `PlayerCommunicationManager.SendMessageToPlayer`, to one player. About 90 characters show, and a new message replaces the one on screen (the display's default type is `ForceNextKillCurrent`, see messaging players (see `server/messaging-players.md`)), so write a greeting as short lines spaced out by the display time. A long greeting is cut off.

> **Check: Proving an NPC works**
>
> Walk up with a stock client: you should see a solid player with a name tag that turns its head and waves, and a greeting popup. Dock coins and an item on the counter, pull the lever, and check the result lands on the counter. Restart the server and check the counter, anything left on it, and each player's credit survive.

Not checked: eating the stew, fitting forged parts together, two players at once, a pull of the real lever by hand, and the name tag from close range. Walking routes through `Navigator.NavigateTo` depend on town A* coverage, which is not checked.

> **Note: Forging without hammer physics**
>
> Research only, from reading code: `ForgedPoint.TakeDamage(float)` is server only and scales by glow, so cold parts do not move; `ForgedModel.ForceComplete` is public. Never call the private `HandleHit` with a hit that did not come from a tool.

## Pets: a client-side body

A different route draws the body on the client, a technique VMan worked out for a player-like pet: the server spawns ghost 57494 with prefixes on `InitializeAi`, `Randomize` and `FadeOnDay`, and the client turns the dummy's Animator off and poses its bones itself in LateUpdate, drawing the real held pickup in its palm. Behaviour is driven over one custom message. This needs every player to run a client mod, which is the trade-off against a fake player. We have not run this route ourselves: research only. Whether ghost 57494 exists in the Quest build is unknown.

> **Dead end: A creature's own AI as an NPC body**
>
> The Phantom dies in daylight and when idle, and the Spectral Ghost will not walk under `Director.WalkTo`. For a character that must stand, walk and trade for every player, use a fake player.


---

# Weapons and projectiles

File: `systems/weapons-and-projectiles.md`

How held items get a trigger, land hits on the server, move parts in sync and carry melee damage.

This page covers items that hurt things: how a held item gets a trigger, how the server lands a hit, how a moving part on a gun stays in step on every client, and how a melee weapon's damage is laid out on the prefab. Everything here is verified on a local test server unless marked, and the trigger, hit and moving-part techniques for guns and hand-operated sidearms are also verified live in VR. Hand feel, two hands on a rifle and some loading actions were never checked in VR.

Items come from glTF or GLB models with JSON item files; behaviour comes from small [MelonLoader](https://github.com/LavaGang/MelonLoader) DLLs. Turning a model and a data file into an item by copying a shipped template is covered in custom items from templates (see `systems/object-packs.md`) and the model route in from a Blender model to an item (see `systems/models-from-blender.md`). Using weapons in a round-based mode is on building a wave survival mode (see `systems/wave-modes.md`).

## There is no use input for a held item

The first wall every weapon mod hits. `ControllerActionType` has no Use or Trigger value, there is no `IUse` interface, and `Interactable` and `Pickup` only raise grab and release events. The trigger never reaches the server either: `HandGestureController` sends only gestures and grip curls. So any mod with a held tool polls the trigger on the client for the hand holding its item and sends its own message.

The path to a hand: `PlayerController.Current`, then `.LeftController` or `.RightController` (a `Controller`), then `.Interactor.InteractingWith` (the held `Interactable`) and `.PlayerInput.RawInput` (a `ControllerInput`). `Controller.TryGetHeldPickup(out Pickup)` also gives the held pickup per hand.

The trigger value is `RawInput.GrabAssist.State || RawInput.SecondaryAxis > 0.5`. SteamVR binds the trigger to the `assistgrab` action, which is a bool only, so `SecondaryAxis` stays 0. OpenXR carries the analog trigger on `SecondaryAxis` and sets `GrabAssist` when the value passes 0.5.

Holding the trigger while holding an item has three side effects you must handle:

1. The grab-assist beam. Block it with the `Interactor.GetGrabAssistBlock` event (a `GeneralDelegates.BoolUpdater(ref bool)`).
2. A double tap within 1 s turns on toggle-hold through the private `Interactor.ToggleHold(PlayerInput)`. Skip it with a Harmony prefix; `Interactor` is not generic, so this patches cleanly.
3. Holding for 0.5 s sets `TakePhoto`. This only matters while the hand holds the game's camera item.

A minimal client side:

```csharp
i.GetGrabAssistBlock += delegate (ref bool block) { if (GunIn(i) != null) block = true; };
ControllerInput raw = c.PlayerInput.RawInput;
bool pressed = g != null && raw != null && (raw.GrabAssist.State || raw.SecondaryAxis > 0.5f);
bool fresh = pressed && !hand.Down;

[HarmonyPatch(typeof(Interactor), "ToggleHold")]
static class NoToggleHoldOnGuns
{
    static bool Prefix(Interactor __instance)
    {
        return IsServer || GunIn(__instance) == null;
    }
}
```

Track the fresh press yourself. Without it, an empty automatic gun clicks and logs every frame while held instead of once per pull.

### Buttons are actions, not buttons

`ControllerInput` holds only actions per hand: `BooleanInput`s (`State`, `Pressed`, `Unpressed`) such as `Grab`, `MetaMenu`, `Teleport`, `ToggleRun` and `GrabAssist`, floats `GrabAxis` and `SecondaryAxis`, and `SmoothLocomotion` (a `Vector2`). The mapping below was read from the bindings; how the buttons feel is a VR check.

| Button | SteamVR Touch | SteamVR Index | OpenXR |
|---|---|---|---|
| A / X (lower) | `Teleport` | A = `MetaMenu` | `Teleport` |
| B / Y (upper) | `MetaMenu` | B = `Teleport` + `ToggleRun` | `MetaMenu` |
| Stick click | `ToggleRun` | `ToggleRun` | `ToggleRun` |
| Grip | `Grab`, `GrabAxis` | `Grab`, `GrabAxis` | `Grab`, `GrabAxis` |
| Trigger | `GrabAssist` | `GrabAssist` | `GrabAssist`, `SecondaryAxis` |
| Stick | `SmoothLocomotion` | same | `<XRController>/thumbstick` |

Index A and B swap between SteamVR and OpenXR, so code reads actions, never button names. While a hand holds something, `Teleport` aims a teleport on that hand (`ControllerExtension.IsInteractFree`) and `MetaMenu` opens the wrist menu. More on input in VR input, hands and movement (see `client/vr-input-and-hands.md`).

## Sending the shot to the server

The game's own client-to-server shot pattern is `Shooter.Shoot` then `syncShoot`, which the server checks and replays to chunks. A mod does the same with its own message number. All of these calls are public:

- Server, per connection: a Harmony postfix on the private `ServerHandler.ConnectionCreated(Connection)`, then `connection.SetHandler((MessageType)N, handler)`.
- Client: a postfix on the private `JoinServerPipeline.ConnectionApprovedByServer(Connection)`, then `SetHandler` on that same connection. The game clears only its own join handlers when the join resolves, so yours survive.
- Client to server: `connection.Send(null, (MessageType)N, writer)`.
- Server to one player: `player.ConnectionToRemotePlayer.Send(null, (MessageType)N, writer)`. To everyone, iterate `Player.AllPlayers` (a public static `HashSet<IPlayer>`).

The writer is a `SerializeConnectionMethod(Connection, Alta.Serialization.Stream)` that both reads and writes; `Stream` offers `SerializeBits(ref uint, int)`, `SerializeInteger`, `SerializeFloat`, `SerializeBool`, `SerializeByte`, `SerializeQuaternion` and `SerializeString`. Entity ids are `uint NetworkEntity.Identifier`, and `NetworkSceneManager.Current.GetEntity(uint)` finds one. Numbers 32 and up travel only on [TavernLib](https://github.com/ModdingTavern/TavernLib)'s 8-bit header, so the server needs [TavernLib](https://github.com/ModdingTavern/TavernLib). Pick a number whose stray 5-bit read lands on a stock gap, so a misread is dropped instead of being taken as a stock message. The full method is on custom network messages (see `server/custom-messages.md`), and the numbers in use are on the message number registry (see `reference/message-numbers.md`).

A fresh holder should ask the server for the item's state a moment after the grab (0.4 s works), and a state message should carry a `changed` bit so a sound plays only on a real load or drop, not on every resend.

## Landing a hit on the server

Hitscan: the server raycasts from the muzzle and applies a plain `ImpactHit` with the shooter as wielder, the way the game's own hitscan spells do. Verified on a local test server.

The constructor:

```csharp
new ImpactHit(float baseHealthDamage, float baseCrippleDamage, float multipliers, float effectiveness,
    ImpactDetector detector, ImpactType impactType, Vector3 point, Vector3 normal, Vector3 direction,
    Collider struck, NetworkEntity wielder, PlayerController playerWielder)
```

Then call `detector.OnImpactHit(hit)`, which raises `Hit`, which `HealthObject.DetectImpact` listens to. With no detector, call `health.DetectImpact(hit)` directly; it is null-safe on the detector.

How the number comes out: `HealthDamage` is base times effectiveness times the server's `DamageX` times multipliers. `DetectImpact` then adds per-`ImpactType` multipliers and armour, and `ReceiveDamage` (server only) divides by `damageprotection`. `ImpactType` (namespace `Alta.Impact`) is Pierce, Slash, Blunt, Caustic, Poison, Explosive or Spiritual.

A pellet loop, trimmed to the parts that matter:

```csharp
const int Mask = Physics.DefaultRaycastLayers & ~((1 << 12) | (1 << 14) | (1 << 15) | (1 << 21));

RaycastHit[] found = hits;
int n = Physics.RaycastNonAlloc(from, dir, hits, g.Range, Mask, QueryTriggerInteraction.Ignore);
Array.Sort(found, 0, n, ByDistance.Instance);
HealthObject self = shooter.PlayerController.Health;
for (int i = 0; i < n; i++)
{
    RaycastHit h = found[i];
    if (h.collider == null || h.collider.transform.IsChildOf(gun.transform)) continue;
    ImpactDetector det = h.collider.GetComponentInParent<ImpactDetector>();
    HealthObject target = det != null && det.HasHealth ? det.HealthTarget : h.collider.GetComponentInParent<HealthObject>();
    if (target != null && ReferenceEquals(target, self)) continue;
    if (target == null) return null;
    if (IsPlayer(target) && !PvP()) return null;
    PlayerController pc = shooter.PlayerController;
    ImpactHit hit = new ImpactHit(g.Damage, 0f, 1f, 1f, det, ImpactType.Pierce, h.point, h.normal, dir, h.collider, pc.Entity, pc);
    if (det != null && det.HasHealth) det.OnImpactHit(hit);
    else target.DetectImpact(hit);
    return target.name;
}
```

If the non-alloc buffer comes back full, repeat with `Physics.RaycastAll`, because a full buffer may have dropped the nearest collider.

### The layer mask

Layers read by a server probe: 0 Default, 4 Water, 8 Terrain, 9 Player, 10 Ground, 11 GroundOverlay, 12 Interact Trigger, 13 Wall, 14 Tight Grip, 15 Hand Triggers, 16 (the Turabada's `Block Players`), 20 AI, 21 ParticleOnlyCollisions, 24 CharacterPart. Cast `Physics.DefaultRaycastLayers` minus 12, 14, 15 and 21, ignore triggers, sort by distance, and skip the weapon's own colliders and the shooter's own health.

> **Trap: A projectile hits things nobody aimed at**
>
> **Cause.** A projectile cast with the full default mask killed a spriggull live: the default mask includes interaction triggers, tight-grip bodies and hand triggers.
>
> **Rule.** Remove layers 12, 14, 15 and 21 from the mask and pass `QueryTriggerInteraction.Ignore`.
>
> **Check.** Log the collider name and layer of every hit.

### What the headless server has

The headless server strips renderers, meshes, lights and cameras but NOT colliders. Player hitboxes (`ImpactDetector` capsules on layer 9) are built and posed on the server and lag by the player's latency. Creature AI runs only on the server. So a server raycast is a real test against real bodies, slightly behind where each client sees them.

### Damage scale, PvP and kill credit

- Player max health is about 2. A meaningful hit is 0.25 to 0.5. Stats are integers on the live stat table (health 0 to 2), see stats, health and buffs (see `server/stats-health-buffs.md`).
- There is no headshot concept in the game. `ImpactDetectorSettings.critical` only picks an effect. Build headshots yourself from collider names, as the wave mode page (see `systems/wave-modes.md`) shows.
- A plain `ImpactHit` skips `PlayerHealth`'s PvP gate, so the mod must refuse player targets itself unless `ServerHandler.Current.ServerConfig.Settings.IsPVPEnabled`.
- Creature aggro reads `ImpactHit.Wielder` (`Agent.HealthChanged`), so pass the shooter's entity or creatures will not turn on the shooter.
- Kill credit, death analytics and quest credit need `ImpactHitWithTool`, which needs an `ImpactTool` on the item. The spoon template (below) has none, so guns built on it give no kill credit through the game. Whether that matters for quests was never tested. Count kills yourself from your own server-side hit event.

The combat dummy `Fake Player combat_dummy` (prefab 45454) is a handy target: its `FakePlayerHealth` never loses health, shows and syncs the damage number, and turns a `WasByPlayer` hit into 0 when PvP is off. A plain `ImpactHit` is not `WasByPlayer`, so the dummy shows gun damage with PvP off.

### What the server must check

Every gun mod should check, on the server, for every shot request:

- The sender holds the gun: `CommonPickup.IsInteractedWith` and `Pickup.LastPlayerInteractor` is the sender's `PlayerController`.
- Fire rate, with 20 percent slack.
- Ammo.
- The claimed muzzle is within a small slack (1.5 m) of the server's own copy of the gun, and better, the ray starts at the server's own muzzle.
- Every number is finite.
- A per-player request budget (20 burst, 10 per second works).
- Refusal logs are throttled, so a modified client cannot flood the log.

A refused pull gets a refusal reply, so the client never shows a phantom shot. These checks are the defensive half of server trust (see `hosting/server-trust.md`).

## Effects and sound

Audio is Wwise. Unity `AudioSource` is dead on this build. Shipped sounds play through `AudioManager.Instance.PlaySoundEffectAt(SoundEffectSet, Vector3, GameObject, params ISoundProperty[])` with a `SoundEffectSet` found by its `SoundEffectType` among `Resources.FindObjectsOfTypeAll<SoundEffectSet>()`. Candidates from the global `SoundEffect` enum: `QuickDrawShot` 606, `SlowDrawShot` 608, `BowShoot` 15, `FireworkExplosion` 105, `ButtonPressed` 30, `Unlock` 62, `CrateOpen` 95, `CoinAdded` 830, `WaterSplash` 255, `WaterFell` 401. Which of these map to an audible sound was never confirmed, so warn once per missing name. Your own WAV or OGG would need Wwise audio input (`AkAudioInputManager.PostAudioInputEvent`) and a soundbank, as voice and audio (see `systems/voice-and-audio.md`) describes.

> **Trap: You cannot find where a sound comes from**
>
> **Cause.** Every game sound posts on a pooled `Temp Wwise Audio(Clone)` object at the world origin.
>
> **Rule.** Find a sound's source by stack trace (a test-only Harmony postfix on `AkSoundEngine.PostEvent` and `AK.Wwise.Event.Post` that logs the stack), never by position.
>
> **Check.** The logged stack names the component that played it.

Particles are local. The game spawns effects on each client after a network message (`GenericVFXController`, `Explosive.Trigger`), and `PooledObjectDefinition.SpawnAt` does not check for headless. The game's shot effect names are unknown, so build your own: an additive camera-facing flash plus a 60 ms point light, and impact puffs at the server's hit points, relayed to players within 150 m. See procedural art and effects (see `client/procedural-art-and-vfx.md`).

## Projectiles that fly

The pattern to copy for any flying projectile: do not network a moving object at all. The server and every client run the same closed-form arc from the same origin, velocity and start time, so they agree on where it is at any moment. With gravity 9.81 and linear drag 0.25:

```csharp
public static V3 At(V3 origin, V3 velocity, float t)
{
    float e = (1f - (float)Math.Exp(-Drag * t)) / Drag;
    float g = Gravity / Drag;
    return new V3(origin.X + velocity.X * e, origin.Y + (velocity.Y + g) * e - g * t, origin.Z + velocity.Z * e);
}
```

The server flies the arc in 20 ms steps (6 s at most) with `Physics.RaycastAll` between points, keeps the first hit, and sends the result; clients fly the same arc and snap to the server's landing point. A fishing cast built this way is on fishing, food and survival (see `systems/fishing-food-survival.md`). Why not a networked rigidbody: a kinematic `NetworkRigidbody` is snapped on clients about 7 times a second (vehicles and networked physics (see `systems/vehicles-and-physics.md`)).

## Templates for guns and magazines

A gun can be a GLB plus an item file, with the behaviour read from data, so adding a gun needs no code.

A single magazine item that fits every magazine gun, always full (one item is one load for any gun), avoids per-item counts. A magazine held at an empty gun reloads at once, and a dropped magazine can be a look-only copy that vanishes about 2 s after landing (verified on a local test server).

Magazines sit well on the Kunai base (32002: Small, Medium Tool, Stackable to 30), so they stack and fit belt pouches. Guns sit on the Wooden Stirring Spoon template (`small_prop`, prefab 23950: tags All, Tool, Hangable, Wall Hangable, size -1), which already fits belt hips, bags, chests and hooks. Dock fit is the item's tags against each dock's `PickupDockSettings`: Belt Side takes Small, Medium Tool and Tool; Belt Front takes Small and Medium Tool; Back Slot takes Back and Tool Handle; Pouch and chests take All. `Item.GetPositioning(settings, ...)` picks `customPositions` by dock settings. More in containers, fixtures and teleporters (see `systems/containers-and-fixtures.md`).

> **Trap: A dropped magazine falls through the floor**
>
> **Cause.** The look-only falling copy starts inside the gun's and the holder's colliders and tunnels out through the floor.
>
> **Rule.** Make the falling copy ignore the gun's colliders and the holder's colliders (`Physics.IgnoreCollision`), on every client including onlookers.
>
> **Check.** Drop magazines repeatedly on a local test server and count how many come to rest.

### Saving a number per item copy

Rounds left in a gun and whether a magazine is in must survive a relog, a chunk reload and a restart, or each is a free refill. Three facts shape the answer:

- A mod's own `ISavable` is never registered: the saving system scans only the game assembly.
- Entity ids are not saved (`SavedDynamicObject` is data plus a prefab hash), so a mod's side file must key on something inside the entity's own save.
- There is no free networked byte on a pickup copy: only `NetworkRigidbody` is serialized, and a mod behaviour inside the entity serializer would desync the entity on a layout mismatch.

`Tracker` is a shipped `[SavingInfo(isTag: true)]` component. `Tracker.Create(entity, name)` adds it, it saves its `Name` with the entity and is re-added on load, and `Tracker.Get(name)` finds it. So give a copy a tracker named with a fresh guid at its first state change, and keep its state plus the day last seen per guid in a side file, written every few seconds when changed and on quit, via a `.tmp` file and `File.Replace`, and pruned after a long absence (180 days). Switch held items to `SaveMode` Ignore while held. A more native long-term home for counts would be cartridge items stacked in docks. See persistence, dry runs and undo (see `server/persistence-and-safety.md`).

## Moving parts

Real VR handling (rack the slide, drop and insert the magazine, cock the hammer, load a revolver's cylinder chamber by chamber with the loading lever) needs parts that move by code.

### Posing parts without rigs

The models have no rigs or animations. A runtime GLB loader that keeps every mesh node as its own GameObject named after the node, but bakes node transforms into the vertices, keeps part names and loses pivots, so pivots must come from the item data. A multi-primitive node typically becomes `<node>_<i>`.

A poser turns a part about an item-frame pivot by setting its local position and rotation relative to the model node, whatever offset, rotation or scale the item file gives the model:

```csharp
Vector3 origin = root.InverseTransformPoint(p.Model.position);
Quaternion turn = Quaternion.Inverse(root.rotation) * p.Model.rotation;
Vector3 at = pivot + q * (origin - pivot) + shift;
p.Node.localPosition = p.Model.InverseTransformPoint(root.TransformPoint(at));
p.Node.localRotation = Quaternion.Inverse(turn) * q * turn;
```

To make a moving part: cut the model into named nodes in Blender, put each part's pivot, axis and angle (or move and travel) in the item data in the item frame, and let the poser drive it. A revolver cylinder that turns clockwise as the shooter sees it is `angle -60` about +Z (Unity's `Quaternion.AngleAxis` is the plain right-hand formula). On an 1851 Navy Colt the dome behind the cylinder is the recoil shield, which carries the hammer notch, and stays static.

### State: the server owns it

- The server owns each copy's state and sends changes to the players the copy is spawned to (`e.PlayersSpawnedFor`, not a radius).
- Late joiners: on the server `Chunker.EndSpawn(Player, bool)` sends the entity, sets the static `NetworkEntity.SyncChannel` to that player's sync channel and calls the public virtual `NetworkEntity.OnConnected(Player)` (`Player` is the global type). A postfix there sends state on `SyncChannel`, so it arrives after the entity. `PickupDock` pushes its count to new viewers from the same place. Verified on a local test server.
- Messages on `SyncChannel` and broadcasts on the default channel are unordered relative to each other, so each copy's state carries a 16-bit sequence number.
- The client keeps state for an entity it does not have yet for 5 s. A client holding a gun with moving parts and no state asks the server to resend it.
- Client prediction runs the same state machine on the last server state, so the slide kicks and the hammer falls at once. Every fresh pull still goes to the server, and the server's state is truth. Pulls that come too soon or on a dead player get a refusal.

```csharp
[HarmonyPatch(typeof(NetworkEntity), "OnConnected", new Type[] { typeof(Player) })]
static class PushToNewViewers
{
    static void Postfix(NetworkEntity __instance, Player player) { State.Push(__instance, player); }
}
```

> **Trap: A freshly filled gun shows empty to everyone**
>
> **Cause.** The game spawns the copy to players inside `SpawnHelper.Spawn`, so a state push made after the spawn call carried the empty state.
>
> **Rule.** Broadcast the fill as its own state change to `PlayersSpawnedFor`, not only as part of the spawn.
>
> **Check.** Spawn a full magazine with a second viewer present and read its count on that viewer.

### Face buttons on the gun hand

Verified on a local test server: magazine release is `RawInput.Teleport` (A or X) on the gun hand, and the spare action is `ToggleRun` (stick click). Stop the gun hand's teleport aim with a Harmony prefix on the public `Teleporter.StartShowPointer(PlayerInput)` for a hand holding a gun with moving parts; the release then has no target, because `HandleTeleportEnd` needs `isOverObject`. The other hand still teleports and B or Y is untouched.

> **Dead end: Blocking locomotion to free a button**
>
> `Controller.IsLocomotingBlocked` stops walking when the gun is in the movement hand, so it is not used. Skipping A or X release outright does not work either: `AttemptTeleport` would end the other hand's aim. Prefix `Teleporter.StartShowPointer` for the gun hand only.

### The off-hand pinch

Racking, cocking and the loading lever use the other hand. Squeeze is `RawInput.GrabAxis` (0 to 1); position is `Interactor.InteractionPoint`. To stop that hand from grabbing the gun or something else, arm three public seams before the squeeze, every frame, and release them on any exception:

- `Interactor.SetOverrideInteractionChannels((InteractionChannel)0)` and `ResetOverrideInteractionChannels()`. The downed state uses the same override. `Intersects` is `(a & b) != 0`, so 0 grabs nothing.
- `Interactor.GetGrabAssistBlock`, because the trigger beam ignores channels.
- The gun's `Interactable.InteractionFilter` (a delegate `(Interactor, Interactable, ref bool)`), the way the bow refuses its own string.

Squeeze and pull along the part's path: past a set distance the slide racks; the hammer to the end cocks (half way half-cocks); the lever to 90 percent rams. A hand drifting more than travel plus 10 cm lets go. Never arm the pinch on a downed player, and only reset the override while it is still 0, because the downed state shares that field. Haptics and a closed-hand gesture (`Hand.GestureController.OverrideGesture`, as the bow does) are research only.

> **Trap: The off hand can never reach a small part**
>
> **Cause.** The off hand's interaction point stops about 7 cm from a gun's surface. A revolver hammer of 6.5 cm and a lever of 5.2 cm could never arm, and a held ball stopped 3.9 cm from a 3.25 cm chamber mouth.
>
> **Rule.** Size reaches for the hand, not the model: pre-size grab reach to about 7.7 cm (grab reach 10 cm, chamber mouth 5.2 cm), add the hand's start offset to the pinch drift, and scale a small gun's whole family (model, every item-frame length and its ammo) by about 1.3. True-to-life size felt smaller than a real grip and awkward.
>
> **Check.** Log the distance from `Interactor.InteractionPoint` to each part pivot while pinching.

Ramming balls into a revolver chamber is not verified in VR.

## Two hands on one item

A second hand on the same `Pickup` is allowed only when `Interactable.multipleAllowance` (private, `MultipleInteractionAllowance` flags) has `MultipleHandsPerPlayer`; otherwise the second hand takes the item. Each hand gets its own joint (`PickupJoints.Joints`), and with the default `VelocityJoint` on a non-swingable item the two joints compete. The bow's aim-between-hands (`VelocityJoint.SetPull`) is the only shipped steadying. How a two-hand rifle feels was never checked in VR.

Grab frames (`GrabPoint.CheckScore`): Fixed mode keeps the hand's item-space rotation at `rotationEuler`; Pole mode lines the hand's forward axis up with `rotation * poleForward` in either direction and keeps roll. Pole along each grip suits guns. `Pickup.GetGrabPoint(Interactor, out GrabPointParameters)` and `Interactor.InteractionPoint` read hand positions. Pole is two-way, so an item that must never be held backwards (a fishing rod) needs Fixed.

## Melee: where damage lives on a prefab

A sword reskinned from the Short Sword needs no code. Its prefab shows where melee damage lives.

### The Short Sword prefab

Short Sword is prefab 38566, Item 54952, decoded offline from the game's assets. It is one prefab, not assembled: the forge sword is a different item made of Blade 55310, Guard 51672 and Handle Short 42230 joined by `CraftingPart` joints. Rusty Short Sword 44824 and Wooden Short Sword 16448 are one-piece siblings.

- Root components: `NetworkEntity`, `NetworkPrefab`, `Rigidbody` (mass 1), `NetworkRigidbody`, `Pickup`, `ImpactTool`, `ChunkDetector` (off), `DurabilityModule`, `PickupDecay`, `ImpactorMap`, `LODGroup`.
- Item data: weight 5, size 4, tags Medium Tool, All, Tool, `storeScale` 0.2. Docks: Belt Side at (0, 0.1, 0) euler (180, -90, -25), Tool Non Physical, Tool Physical.
- Frame: the blade runs +Y, edges face +/-X, flats +/-Z, everything at the root origin. Blade Y 0.012 to 0.811 (width 0.108, depth 0.038), guard -0.073 to 0.017 (0.204 wide), handle -0.243 to -0.060, pommel -0.301 to -0.239. Whole sword 1.11 m, blade 0.80 m. Material `shortSword`, shader `Township Tale/Cheap/SimpleStandard`, not atlased.

### Where the damage is

The physical body is the blade's `Mesh/shortsword_01/Box Collider` (size 0.1, 0.7986, 0.0376; centre 0, 0.4115, 0) plus three convex MeshColliders for guard, handle and pommel. The box is the only hit collider. Three `Impactor`s sit under it and the `ImpactorMap` maps that one collider to them. Impactor values live in `ImpactorValues`, a per-prefab ScriptableObject every copy shares by reference:

| Impactor | Position | Health | Cripple | `edgeLength` | Follow | dirPower |
|---|---|---|---|---|---|---|
| Two Slash edges (one shared asset) | y 0.046 | x1.0 | x0.5 | 0.70 m | 0.6 to 2.1 | 0.8 |
| Pierce stab | y 0.721 | x0.75 | x0.375 | -1 (a point) | 0.4 to 1.0 | 2.5 |

`Impactor.GetFollowAndCurrent` puts the contact point into the impactor's own frame and measures it against `EdgeLength`, so where an impactor sits matters. Damage runs on the server only (`ImpactTool.GenerateImpactOnDetector`). A melee item made on this template gets kill credit through the game, because it has an `ImpactTool`; spoon-based guns do not.

Durability: `DurabilityModule.stageVisuals` has one stage (threshold 0), so there are no wear looks, and at 0 `CheckBreak` calls `Pickup.Break()` and the sword is gone. Durability by material is on repair and durability (see `systems/repair-and-durability.md`).

Grip: one grab point at (0, -0.23, 0), euler (270, 90, 0), linear (0, 0.14, 0) so the hand slides from y -0.23 to -0.09, rotation mode FixedFlip, plus a kinematic `Tight Grip` body (layer 14) with four non-convex MeshColliders.

### Fitting many models to one template

The fit technique avoids grab points and offsets in JSON entirely. A split script puts each sword into the Short Sword's exact frame: metres, blade along +Y, the top of its own handle at y = -0.07, the handle on the Y axis. The template's grab point, slide, belt and bag poses then fit unchanged.

Per sword only the blade box changes: length from blade start to tip (0.67 to 0.89 m against the template's 0.80), width and depth from the 15th to 85th percentile of cross-sections so fins and flared bases do not fatten it. Curved blades (2.6 to 9.3 degrees) need the box turned along the chord; turn the collider's own GameObject, and the impactors turn with it. Scale each impactor's position about the box centre to the new length. `edgeLength` stays 0.70 m because the asset is shared, so on a 0.89 m blade the edge covers 83 percent of the blade instead of 87. A per-item copy of `ImpactorValues` would fix that; research only. Guard, handle and pommel colliders and the tight-grip meshes keep the Short Sword's shapes.

Verified on a local test server: reskinned swords register on both sides, draw in colour, can be grabbed by the handle, and a tip hit on a Breakable Pot lands on the server with an effectiveness of about 0.12. Not verified: finger curl on thin handles (an 18 mm handle against the template's 45 by 32 mm; a tight grip taken from the model itself is the fallback), `DurabilitySettings` hit counts, `ImpactorSettings`, contact past the edge end, and hand feel in VR.

> **Trap: Pack items draw black**
>
> **Cause.** The template material `shortSword` has the keywords `_EMISSION _METALLICGLOSSMAP _UseMetallicMap`, `_MetallicMap` 1 and `_Glossiness` 0.924. A loader that copies the material and nulls every texture but leaves the keywords on gets SimpleStandard's `_MetallicGlossMap` default, which is white: metallic 1 and smoothness 1, a mirror that reflects black.
>
> **Rule.** After clearing maps, disable every map keyword and set `_MetallicMap` 0. Apply the glTF `metallicFactor` and `roughnessFactor` only when the file states them (`_Glossiness` = 1 - roughness); glTF's default metallic of 1 would make everything metal.
>
> **Check.** The items draw in colour and match a contact sheet.

> **Trap: Flat-colour models draw far too dark**
>
> **Cause.** glTF base colours are linear but were set with `SetColor`, which expects gamma.
>
> **Rule.** Convert with `.gamma` before setting.
>
> **Check.** Compare a flat-colour item against its source render.

> **Trap: Fitting a model to template bounds shrinks it to the size of the guard**
>
> **Cause.** Template bounds came from the first renderer (here `guard1`) plus any LOD0-named ones.
>
> **Rule.** When LOD0-named renderers exist, only they extend the bounds.
>
> **Check.** Log the captured template bounds before fitting.

## Numbers and licences

Item numbers are forever: a number in a save cannot be reused or renumbered. Claim a block with a picker that scans every pack's lock file in every repository you have, not a short list, or it cannot see blocks other packs already hold. Check the block against shipped prefab and Item hashes and skip any that fall inside it. See the hash registry (see `reference/hash-ranges.md`).

Model licences decide what can ship. A Sketchfab Standard licence model is for your own tests only and can never be in a pack other people download. CC-BY models need a credit line. Keep fan models of another game's weapons free of any source names. CC0 packs are the preferred source, with their own quirks: one gun pack shipped its materials at alpha 0 (invisible until forced opaque).

[StingerReadded](https://github.com/CG-Nik/StingerReadded) by CG-Nik is a different kind of weapon mod, a custom skill with a stab and dash; its Quest port is written up in the Stinger Readded port (see `porting/case-studies/stingerreadded.md`). Creatures as targets and enemies are on NPCs and enemies (see `systems/npcs-and-enemies.md`).


---

# Vehicles and networked physics

File: `systems/vehicles-and-physics.md`

Driving a large object with a player riding it, and what that shows about rigidbodies over the network.

The game has no vehicles, no seats and no use input. This page covers building a drivable vehicle you climb into, with a chase camera above and behind, controls on the VR controllers and a stick click to get out. It is the place to start for anything that moves a big object around the world with a player riding it: how the game syncs a moving body, why that is not good enough, how a player rides a moving thing the game's own way, and how to take the controls away from the player while they sit.

The worked example is a tank about 6 m long. Everything below is verified on a local test server unless marked. Nothing has been checked in VR, so every claim about feel is untested.

## Choosing a template

A vehicle needs three things from its base prefab: a networked rigidbody (position sync and save), a `ChunkDetector` (so the entity's chunk follows it as it travels and streaming and saving follow the vehicle) and the ability to be spawned by command. The only shipped non-pickup with all three is Storage Crate Redwood Closed, prefab 59594. Its root holds `NetworkEntity`, `NetworkPrefab`, `Rigidbody`, `NetworkRigidbody`, `ImpactDetector`, `HealthObject`, `StatManager`, `ChunkDetector` and `LODGroup`. It is not a pickup and has no Item.

Rejected: Chess Board 16896 and Ceiling Light 8226 (a rigidbody, but no `ChunkDetector`), and Bouncing Movement 34396 (moved by a path, `GuidedMovement` and `WayPointPath`, with no rigidbody sync).

The crate's `HealthObject` would let hits break the vehicle, so prefix the public, non-generic `HealthObject.DetectImpact` and `HealthObject.ReceiveDamage` and skip them on a vehicle.

Building the vehicle prefab from the crate:

- add no `Pickup`, and require `NetworkRigidbody` and `Rigidbody` on the template;
- switch every template collider off, but keep them so references stay valid;
- add the vehicle's own collision boxes on a child (layer 0);
- set rigidbody mass from the item's weight;
- refuse an empty `networkEntityBehaviours` list.

Put the model on the root. On the client, swap the atlased template material for `Township Tale/Cheap/SimpleStandard`. A model in flat glTF colours draws too dark unless its base colours are converted with `.gamma`.

## How the game syncs a moving body

This was measured, not guessed. `NetworkRigidbody` on the server writes position, rotation (a compressed quaternion), the kinematic flag and, while the body is awake, velocity and angular velocity (`MaximumBits` 265). What a client does with it depends on the server body's state:

- **Dynamic on the server**: the client simulates the body itself, pulls 30 percent toward the server pose every FixedUpdate and matches velocity (`ClientUpdate`, `lerp` 0.3).
- **Kinematic on the server**: the client snaps the transform to each packet (`ApplySerializedValues` then `SetPositionAndRotation`). No smoothing at all.
- **No packet for 2 s**: snap and sleep.

On a local test server a moving kinematic vehicle was sent about every 136 ms, roughly 7 Hz, and clients drew it 204 ms behind. A 6 m vehicle at speed jumping seven times a second is not something a rider can sit on.

> **Trap: A moving kinematic body jitters and lags 200 ms on clients**
>
> **Cause.** A kinematic `NetworkRigidbody` is snapped on clients to each packet, and packets for it arrive about every 136 ms.
>
> **Rule.** Stream your own pose stamped with the server clock and draw it from a snapshot buffer a little behind real time. Keep the game's sync as the fallback.
>
> **Check.** Log packet spacing and the drawn lag on a client. With its own stream the example measured a pose every 69 ms and a drawn lag of 137 ms.

### The pose stream

Drive the vehicle kinematically on the server and send your own pose (vehicle id, position, rotation, server time) over a custom message 25 times a second while it moves. Clients put poses into a snapshot buffer and draw slightly behind. The measurement above was taken with a 60 ms send gate: a pose every 69 ms, drawn 137 ms behind, against 204 ms for the game's own sync. Client smoothing should drop a jump of more than 20 m instead of sliding across the map.

Saving needs nothing extra. `NetworkRigidbody` is `ISavableFull<NetworkRigidbodySaveData>`, and because the vehicle has its own prefab number, every instance of that prefab is a vehicle. After a restart there is no binding by position: parked vehicles come back where they stopped with new entity ids and nothing to rebind (verified). Loaded vehicles start at a placeholder pose and get their saved pose a moment later, so wait 1 s before driving one and then re-read its heading.

## Driving on the server

The server drives every vehicle from the seated driver's input, the game's way for shared objects. With no input for 1 s, or no driver, the vehicle coasts to a stop.

- The body is kinematic, moved with `Rigidbody.MovePosition` and `MoveRotation` in FixedUpdate.
- Track steering: left and right track speeds are `v -+ w * width / 2`, so standing still and steering pivots in place.
- Ground: four rays at the track corners plus one at the centre against Default, Terrain, Ground, GroundOverlay and Wall. The hull takes the plane through the hits, eased. No ground means it falls. Slopes over 32 degrees stop it.
- Obstacles: a box cast of the hull in the move direction against Default, Wall, Player, AI and CharacterPart, triggers ignored, own colliders skipped. A turn is refused when the turned hull would overlap something (`Physics.ComputePenetration`); a mostly upward push counts as ground, not a wall. Sweep hits on faces no steeper than the slope limit plus 10 degrees go to the ground fit instead, which unstuck the vehicle from a low rock.
- A starting point for tuning, driven on a local test server: top speed 6 m/s forward, 3 m/s back, pivot 40 degrees a second, a coast to a stop in about 4 s. Slopes of 13 to 22 degrees were driven both ways and 32 degrees and steeper were refused.

The headless server loads a collider-only version of every chunk, so ground and tree colliders exist there. Overworld scenery trees and rocks are baked into each chunk's static collision mesh on layer 13 (Wall), so the vehicle stops at a tree exactly as at a rock. A choppable tree entity was never reached in testing.

> **Trap: A vehicle climbs a huge cliff in one second**
>
> **Cause.** The ground rays restart 2.5 m higher every physics step, and terrain (layer 8) was not in the obstacle sweep, so the vehicle "climbed" a 14.7 m sandy cliff in a second.
>
> **Rule.** Add a level look-ahead ray at slope-limit-plus-kerb height past the leading edge, a ray from above to catch a rise steeper than the limit, and cap the rise per step at `step * tan(max_slope) + 1.5 m/s`.
>
> **Check.** Drive at a cliff face on a local test server and log which face stopped the vehicle.

## Getting in

There is no vehicle seat and no use input in the game. The example's hatch is 1.94 m up and 2 m in, out of reach from the ground. The gesture is grab the hull: an empty hand holding grip within 0.3 m of the vehicle's colliders for half a second asks the server to seat you.

The server checks that the seat is free and that the player's head is within 2 m of the nearest point of the vehicle's colliders. The client then places the player root under the ride node so the head lands on the hatch eye point. Verified to the centimetre on a local test server by logging the head position against the eye point.

> **Dead end: Measuring to the hatch**
>
> A first enter rule that measured the head's distance to the hatch refused a player standing against the back of the hull, 4.1 m from it. Measure to the nearest point of the vehicle's colliders instead.

## Riding a moving thing

The game already has a way to carry a player on something that moves: `MovingPlatform`, a `VolumeTrigger` carrying a `TransformMovementContext(entity)`. When the local player enters its volume, it sets `player.LocomotionController.MovementContext` to its context and parents both `player.transform` and `player.SmoothLocomotion.transform` to the platform transform. Leaving undoes both. Pickups get the same through `NetworkRigidbody.MovementContext` and `Entity.ChunkingParent`. Shipped elevators `mrk_lift_01` 45646 and `Bouncing Movement` 34396 carry `MovingPlatform` on the root; `Elevator` 44898 and `Descent Shaft Gcore Elevator Dynamic` 52804 have only `NetworkEntity` and `NetworkPrefab` at the root.

The network half is `PositionSerializer`. With a context set, the player's position is also written as the context entity's id plus a local position (within 100 m, in 1 mm steps) and a local rotation. A receiver finds the context with `GetEntity(id).GetComponent<IHasMovementContext>().MovementContext` and places the player at `context.LocalToWorld(local)`. A receiver without such a component on the entity falls back to the plain world position. `LocomotionController.MovementContext` has a public setter, and `IHasMovementContext` and `TransformMovementContext(NetworkEntity, Transform)` are public.

So give every vehicle instance a `MonoBehaviour` that implements `IHasMovementContext`, whose context is a level, yaw-only ride node that follows the vehicle (the smoothed pose on clients). The driver's client does what `MovingPlatform.PlayerEntered` does, onto that node, and every client then draws the driver in the hatch:

```csharp
pc.LocomotionController.MovementContext = t.MovementContext;
root.SetParent(ride, true);
if (body != root) body.SetParent(ride, true);
pc.LeftController.IsLocomotingBlocked = on;
pc.RightController.IsLocomotingBlocked = on;
```

Here `t` is the vehicle's `IHasMovementContext` (its context is `new TransformMovementContext(entity, ride)`), `root` is `pc.transform` and `body` is `pc.SmoothLocomotion.transform`.

> **Trap: The seat ends the instant the driver joins**
>
> **Cause.** A new GameObject created during a join lands in the loading scene and dies with it when that scene unloads. A ride node created there throws the driver out.
>
> **Rule.** Create ride and smoothing nodes in the vehicle's own scene. Only the vehicle's scene unloading should end the seat.
>
> **Check.** Join a server with a parked vehicle, get in, and confirm the seat survives.

## Taking the controls away

All of this is native:

- `Controller.IsLocomotingBlocked = true` on both controllers (a public setter; the game sets it while a book is held) stops `SmoothLocomotion.ShouldIgnoreInput`, `RotateRoom` (snap and smooth turn), the teleporter (`CheckValidInput`) and `IsInteractFree`. Re-assert it every frame.
- Hold the seated body: the driver is parented to the ride node, so the game's own movement step must not run on them while they sit. Register an `ISmoothLocomotionModifier` with the public `SmoothLocomotion.InitializeModifier` and return true from its `MovementOverride()` only while the server says the player is seated. The chain is a multicast delegate and the last registered wins, so check that you are last and re-register if not.
- The room-scale follow (`RepositionCharacter` plus `ApplyMovement(vector, false)`) still runs, so the driver's `CharacterController` must ignore the vehicle's own colliders, and only those (`Physics.IgnoreCollision`). Undo both when the seat ends.

```csharp
Delegate[] list = chain.GetInvocationList();
if (list[list.Length - 1].Target == (object)modifier) return;
loco.RemoveModifier(modifier);
loco.InitializeModifier(modifier);
```

Calling `GetInvocationList` every frame makes garbage; check less often if you copy this.

### Controls

- Right trigger is throttle, left trigger is brake (and reverse from a stop). Block the grab-assist beam and skip toggle-hold as for any trigger on a held item (weapons and projectiles (see `systems/weapons-and-projectiles.md`)). Input value: `max(SecondaryAxis, GrabAssist ? 1 : 0)`, which is analog on OpenXR and on/off on SteamVR (its legacy input has no analog trigger).
- Left stick x steers (`l.SmoothLocomotion.x` with a dead zone). The game's own `SmoothRotationSpeed` is `|x|` only, so it is no help for a signed steer.
- Right stick x and y drive a moving part such as a turret and its gun.
- Right stick click switches between chase and hatch view. Left stick click gets out. Stick clicks are per-hand `RawInput.ToggleRun`.

Find moving parts such as a turret and gun by part name under the model root and re-parent them under pivots on each client. Rolling tracks would need skinned meshes (a `SkinnedMeshRenderer` plus a legacy `AnimationClip` built at runtime), which is research only.

## The chase camera

You cannot just move the player's camera. `VRTrackedDevice` writes the headset pose into the local position and rotation of `VR Head (eye)` on `InputSystem.onAfterUpdate` and `Application.onBeforeRender`. `PlayerHeightFixer.OnPreCull` on that camera copies it, plus the height fix, to the head target, and the `35059 - Heads` object (`NetworkTransform`) carries it to everyone. Moving the tracking origin moves the body everyone else sees.

So the chase view is a second stereo camera:

- The player and the eye camera stay in the hatch. The eye camera keeps rendering, because its `OnPreCull` feeds the head target, but with `cullingMask` 0 and its post-process layer off.
- A second camera at higher depth draws the view. Each frame, after the game's head update (`Application.onBeforeRender`), it is placed at the chase rig times the eye's pose relative to the player root.
- `XRDevice.DisableAutoXRCameraTracking` (in UnityEngine.VRModule) makes only the mod pose it.
- It gets its own `PostProcessLayer`, initialised with the eye layer's resources and the same volume layer, so colour grading and the comfort vignette show in it.
- The vignette is `ViewComfort` in the global post-process volumes (`WindowsPostProcessController.SetViewComfortLevel`), driven by `PlayerVisionComfort` from the public `PlayerController.MarkMovedForViewComfort()`. Call it while the vehicle moves or turns. It follows the player's own Movement Comfort setting.
- Chase rig: behind and above (9 m behind and 4.5 m up in the example), yaw only, never pitch or roll, eased. The horizon stayed level with the hull rolled 25 degrees on a slope.

Re-subscribe to `Application.onBeforeRender` in every `Begin`: after a rejoin the game's head update subscribes again, after yours, and you would place the camera before the head moves. More on camera and lighting work in lighting, post-processing and recolour (see `client/lighting-post-recolour.md`).

> **Note: Checking the chase view on a flatscreen**
>
> FlatscreenATTMod keeps head yaw in world space, so a flatscreen chase view does not turn with the vehicle unless the head yaw is set to the vehicle's heading. In VR the headset pose is relative to the seat, so this does not apply there. Framing can be checked flat; comfort cannot.

## Getting out, and every way a seat can end

Normal exit: call `TreatAsGrounded()` first (no fall damage), then find a spot with `SmoothLocomotion.LastSafePosition` and `MoveToSafety()` (8 rays, falls back to the respawn point), then `LocomotionController.MoveTo(pos, LocomotionFunction.Recovery)`. Candidate exit spots are an authored exit point (left side), then right, back and front, each checked with a ray down and a capsule overlap. On a local test server the player was put down 3 m beside the hull on the ground. Give admins a console command to eject a driver as well.

The other ways a seat must end:

- **Death or downed**: the client leaves at once; the server clears the seat when the driver is not alive.
- **Teleported** (an admin `player teleport`, a respawn): the client leaves when its player root is more than 3 m from where the seat put it; the server clears at more than 6 m from the hatch. Verified on a local test server.
- **Scene change or vehicle unloaded**: the client leaves.
- **Crash or kill of the driver's game**: see the trap below.

> **Trap: A crashed client stays seated for minutes**
>
> **Cause.** The server keeps a crashed or killed client's `Player` and connection alive for minutes. `Connection.Disconnected` and `IsDisposed` did not fire, although [TavernLib](https://github.com/ModdingTavern/TavernLib)'s player list dropped the player at once.
>
> **Rule.** Use an input-silence timeout (5 s; a seated client sends at least every 0.25 s) as well as `Connection.Disconnected` and `Player.OnPlayerRemoved` (raised in `Player.OnDestroy`).
>
> **Check.** Kill the client mid-drive. On a local test server the vehicle stopped about 1 s after the last input and the seat cleared after 5 s of silence.

## Messages a vehicle needs

From the client, a vehicle needs three requests: enter, leave, and the driver's input sent about 20 times a second while seated. From the server it needs four: who is in the seat (sent to players near the vehicle, with "nobody" as a value), a refusal with its reason for the asker, the state of any moving part, and the pose stream 25 times a second while the vehicle moves. Every message names the vehicle by its entity id.

On `NetworkEntity.OnConnected(Player)` the server sends that player the seat and moving-part state, so a late joiner sees the right driver and turret. How custom messages are registered is on custom network messages (see `server/custom-messages.md`); claim your number on the message number registry (see `reference/message-numbers.md`).

## A checklist for any vehicle

Check these in any vehicle. Each is a real fault a vehicle built this way can have:

1. With no ground under it (the collider-only chunk not loaded yet, a chunk edge after a restart) a vehicle falls without limit, and the game saves it where it fell. Hold the vehicle until a ground fit has succeeded since load, and cap the fall. This is the most serious one.
2. Pose stamps in float `Time.time` have 16 ms steps after three days of uptime and stutter. Send `Time.timeAsDouble` modulo 1024 and unwrap on the client in doubles.
3. The hull rotation `FromToRotation(up, n) * Euler(0, yaw, 0)` shifts the heading a few degrees across a slope, swinging the ride node, hatch view and chase yaw. Build it as `LookRotation(f, n)` with `f = (sin yaw, h, cos yaw)` and `h` chosen so `f` is perpendicular to `n`.
4. Rate-limit enter requests on the server: one per player per second, and log refusals at most every few seconds.
5. On leaving the seat, set the restore time before placement (try/finally), use Unity-null checks on the vehicle, and only clear `IsLocomotingBlocked` if your mod set it.
6. A pivot whose `ComputePenetration` returns false (non-convex mesh) is allowed, so a hull can rotate into a wall and the sweep then ignores it. Let a vehicle inside something move out, never deeper.
7. The chase camera should re-subscribe `Application.onBeforeRender` in every `Begin`, use `SphereCastNonAlloc` and skip dynamic bodies.
8. Reply to input from a non-driver with the current seat state once a second, so a client that missed a seat-cleared message leaves.
9. Avoid per-frame garbage (arrays, `GetInvocationList`, method-group delegates, a FixedUpdate closure).
10. The `HealthObject` and `NetworkEntity.OnConnected` patches should return early when no vehicles are loaded instead of calling `GetComponent` on every call.
11. Validate config: acceleration, brake, coast and turn rates above 0, the maximum slope bounded (for example 5 to 60).
12. Keep server-only drive tuning out of anything clients must match, so tuning does not force a client update.
13. Wrap the network reader in try/catch, check each value for NaN and infinity, and after a jump over 20 m restart the pose stream at the new pose instead of sweeping across the map from the old one.

## What only VR can show

Check these in VR: comfort of the chase view; whether triggers and sticks feel like driving; the grab-the-hull gesture; what a second player sees; the comfort vignette at different comfort settings; choppable trees; stick clicks and analog triggers on each runtime.

## What carries over

- Kinematic `NetworkRigidbody` snaps at about 7 Hz on clients. For anything a player watches closely or rides, send your own timestamped poses.
- Ride with the game's `MovementContext` pattern and an `IHasMovementContext` component on the entity, so every client, stock ones included, places the rider correctly.
- Nodes you create during a join belong in the owning entity's scene.
- Never trust a connection to tell you a client is gone: time out on silence.
- A second camera is the only safe way to move the view without moving the networked head.

The same movement-modifier chain and swimming work are on movement experiments (see `client/movement-experiments.md`), and moving creatures (rather than vehicles) on building a wave survival mode (see `systems/wave-modes.md`).

