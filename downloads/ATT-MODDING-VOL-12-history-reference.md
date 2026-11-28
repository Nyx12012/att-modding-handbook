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

This file is volume 12 of 13: History, studies and reference tables. Links written as (see `path`) name a handbook page. A page that is not in this file is in one of the other volumes:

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
- `ATT-MODDING-VOL-13-mods.md`: Mod catalog, one entry per mod

---

# Lessons and studies

File: `history/index.md`

Method lessons that apply to any closed source game, and the feasibility studies with their verdicts.

What was learned the slow way, kept so that nobody has to learn it again. None of it is a how-to for one mod: it is method, engineering rules and the verdicts of questions that were examined in depth.

Working habits that paid off (see `history/lessons.md`) is about method and engineering rules, each with its reason, and would apply to any closed source game.

The feasibility studies (see `history/studies/index.md`) are the questions that were examined in depth: custom art, a modpack-scale overhaul, a multicore server, mixed servers, client libraries and more, each with a verdict and the mechanism behind it.


---

# Working habits that paid off

File: `history/lessons.md`

Method lessons and engineering rules, each with its reason, most of them not about this game at all.

Most of what goes wrong in modding a closed source game is not a hard game problem. It is a confident claim nobody checked, a search that returned nothing and was believed, a patch that silently did not apply, or a person asked to check what a machine could have checked. The habits below answer each of those, and each comes with the fact that taught it. The last section lists the engineering rules that held, with their reasons.

## Prove it rather than assert it

A claim is not knowledge until something ran and showed it. Plans, notes and even decompiles state things that are not true of the shipped build.

The incidents:

- A plan named a GPU timing API from memory, `XRStats.TryGetGPUTimeLastFrame`. Grepping the shipped assemblies found zero hits; the real timing members are on `XRDisplaySubsystem`. Grep the DLL before you design around a name.
- A despawn command, `wacky destroy-free`, looks plausible and reports nothing when run. A byte scan of the game DLL proves it does not exist in this build, so it never worked, and its silence is easy to read as success.
- "Old Mono cannot speak modern TLS" would rule out an in-process Discord integration. Measured, TLS 1.2 works from a worker thread with `HttpWebRequest` and `(SecurityProtocolType)3072`, enough for Discord webhooks. A verdict that is only repeated, never tested, is not a verdict. (A full Discord gateway connection in-process has not been tried.) See webhooks from the server (see `integration/webhooks-from-the-server.md`).
- Performance levers against frame drops can have nothing to fix: measured, the client is vsync-locked at 72 Hz with about 60 percent GPU headroom in a quiet scene. A "1 percent low" figure computed from one sample is not a figure. The rule: a performance lever ships only with a measured gain, and you measure where it hitches, not in a quiet scene. See graphics and performance (see `client/graphics-and-performance.md`).
- A cooking effect looked like a phantom bug. A runtime dump showed it was the game's own misspelled asset name, `Luminosiy`. Retyping names from a decompile would have "fixed" the spelling and broken the lookup.

> **Rule: Every status says how it is known**
>
> Verified (it ran, and here is the output), built but not run, or research only. A status without a proof level is read as verified by the next person, which is how unproven claims become premises.

## Discovery is cheap, re-derivation is not

Writing down what you found costs minutes. Finding it again costs the whole investigation, and the second investigation can reach a different answer, so now the notes disagree with each other.

What works: every reverse-engineering result goes into one record, and the game's types, members, string literals and scene trees are kept as searchable text (see runtime probes (see `setup/runtime-probes.md`)). A question starts with a search of that record; a decompile happens only for what is not in it. Exact names, signatures and hashes get copied from the record, never retyped.

Facts kept in more than one place drift, and the ones that do not drift have one thing in common: a machine compares the copies. A list of slot hashes kept in two source files, with a test that parses both and fails on the first difference, never drifts. Every fact that needs a person to remember the second copy eventually disagrees with itself, and the reader who trusts the stale copy acts on it: rolls a deployment back to an older version, or rebuilds from zero something that already exists and overwrites the deployed copy.

> **Rule: Keep one copy, or make a machine compare the copies**
>
> If a fact must live in two places, add a check that fails when they differ. Superseded text gets a dated banner; the newest dated note wins, and the code wins over any note.

## Check on a local server before a headset

A check in VR is the most expensive test you have, and every test, fix, test loop through a headset costs another round in VR. Check everything that does not need a body on a local test server first, joined the way a player joins, so the logic, the wire and the saves are proven before anyone puts on a headset. What is left for VR is what needs a body: touch, reach and feel.

Build the logging first, and give each step you will check in VR the log lines that prove it. Then the VR check is short, and its result can be read from the log rather than from memory.

> **Rule: Ship the binary you tested**
>
> Never rebuild between the test and the release. A rebuild is new bytes, and on a .NET 8 SDK even the same source gets a different `InformationalVersion` when built in a different git tree (`-p:IncludeSourceRevisionInInformationalVersion=false` turns that off). A test result belongs to a hash, so a rebuilt file is an untested file.

## Scripted patches must assert they matched

A scripted find and replace that matches nothing does nothing and reports success.

An example: a Python `str.replace` meant to add an explicit output-folder flag to a build script. When the pattern does not match, nothing is written and no error appears. The next build then uses the script's default output, and if that is a pinned release folder, it writes a new build over a released zip. Even rebuilt from the same files, the hash changes, so every reference to it goes stale.

The rules:

- Every patch helper asserts the match count before writing (`assert s.count(a) == 1`).
- A build whose default output is a pinned folder is always called with an explicit output folder.
- Check the hash of pinned builds before and after a build session.
- Patch text with backslashes goes in a file, not a shell heredoc, because a heredoc can collapse `\\` to `\`. Git Bash `sed -i` can also turn CRLF into LF.

## Silent false negatives

"No results" is the most dangerous output a tool can give, because it looks exactly like a real negative. Every one of these was believed at least once:

- A PowerShell `Get-ChildItem -Recurse -Include` reported no `TavernLib.dll` that was present the whole time. A second recursive scan with a name filter missed a DLL sitting in the folder; a plain `ls` found it at once.
- A `strings | grep` sweep over a built DLL reported every term absent, including ones certainly present. `strings` was not installed; the pipeline swallowed the missing-binary error and grep matched nothing. Even with it installed, .NET string literals are UTF-16LE and the default mode finds none of them. Decompile your own DLL instead.
- `docker compose logs | grep` hit one stray binary byte, switched grep to binary mode, printed `binary file matches` and stopped. The visible output was a stale earlier boot, so a good deploy read as a failed one and was redeployed for nothing. Use `grep -a`.
- The console sends both `Result` and `ResultString` on every reply, and which one carries the payload depends on the command. `Result ?? ResultString` only falls back when the key is missing, so an empty list wins and the real answer is dropped. The bug is easy to write in any console client, a bot command or a command-line tool alike. Fall back on empty, not only on absent. See the result envelope (see `server/result-envelope.md`).
- `grep -c $'\r'` in Git Bash counted 229 CR lines in a file git reported as LF only. Ask `git ls-files --eol`.
- Git Bash's GNU `tar` cannot read a `.zip`; an empty listing means that, not an empty zip.

> **Rule: Prove a negative a second way**
>
> Before "it is not there" becomes load-bearing, check with a second tool, and run one known-present item through the same check. A check that cannot fail proves nothing.

More of these, by area, are in build and file scanning traps (see `traps/build-and-reverse-engineering.md`) and tests and verification traps (see `traps/tests-and-verification.md`).

## Destructive things count first

The despawn command that never worked (above) taught the rule that a destructive feature ships with a count-only or dry-run mode first. The first run tells you what the real run would touch, and it exposes a command that does nothing before anyone relies on it. See persistence, dry runs and undo (see `server/persistence-and-safety.md`).

## Measure before you build a fix

Two questions were settled by one measurement each: the client performance levers (no problem in the measured scene) and the multi-core server (the engine runs game objects on the main thread; find the pathological cost instead, see the multicore study (see `history/studies/server-multicore.md`)). In both cases the measurement took less time than the first lever would have. When someone reports a cost, reproduce and measure it where it happens before choosing a fix.

## Engineering rules that held

Each of these came from a failure or a measured fact. A design that does the opposite pays the cost in the reason.

### The server counts and decides, the client only renders

Every number that matters (XP, currency, cooldowns, ownership, damage) is kept and checked on the server. A client mod draws what the server tells it and sends requests, never results.

**Reason.** A client that lies then only lies to its own screen. Some state is not even networked (player scale, for example), so a client-side value is not a fact anyone else sees. See designing a two-sided mod (see `server/two-sided-mods.md`) and server trust (see `hosting/server-trust.md`).

### The game's own way, wrapped in a library

Use the game's native mechanism (its own assets, fields, code paths, stats, pages, effect entries) and wrap it in a library call. A patch or a warning is the fallback, never the plan. A known permanent problem gets a real fix, or a refusal that avoids it, not a line in a README.

**Reason.** The game receives no updates, so a native mechanism never breaks, and it reads to players as part of the game. A workaround over a permanent mismatch stays broken forever. The risk left is other mods and your own public API promises, not a future game patch. See what a server can and cannot add (see `systems/custom-content-limits.md`).

### Every server runs the server library

No community server runs without [TavernLib](https://github.com/ModdingTavern/TavernLib). Public mods target stock [TavernLib](https://github.com/ModdingTavern/TavernLib) and state what they need from a server, for example whether it accepts any client or only modded ones.

**Reason.** A fallback for a server without it guards a case that does not exist, and every such branch is untested code. See TavernLib (see `server/tavernlib.md`).

### A real currency is the game's own gold

Currency that players can trade is the game's native gold only, with no second wallet or ledger.

**Reason.** A second money system has to be reconciled with the first forever, and every bug in it is a duplication bug. Native gold is already saved, traded and displayed by the game.

### Never Harmony-patch a method of a generic class on Mono

Patch a non-generic caller instead. Same family: subscribe to game events with delegates of the exact signature.

**Reason.** Mono shares one native body across reference-type instantiations of a generic. Three detours on methods of one generic config class all landed on the same body and ran the wrong replacement, and every join threw a `NullReferenceException`. Mono's relaxed delegate binding fails silently in the same way. See Harmony patterns (see `client/harmony-patterns.md`).

### Write data under the loader's user-data folder

A mod that builds a path from `Application.dataPath` writes into the real game folder's `UserData`, even when it runs under a separate profile (`--melonloader.basedir` moves only [MelonLoader](https://github.com/LavaGang/MelonLoader)'s own folders). Use `MelonLoader.Utils.MelonEnvironment.UserDataDirectory`.

**Reason.** A second install or test profile otherwise reads and writes the real install's files.

### One source for PC and Quest

A mod that runs on both platforms keeps one source tree and builds both targets from it with a `QUEST` compile symbol (`#if QUEST`). Where one tree is not possible, a machine check takes its place: an API diff of the Quest build against the released PC DLL. Ports of other people's mods live in their own repositories, separate from the originals.

**Reason.** Two copies of a mod drift, and the drift shows up as a wire mismatch between a PC server half and a headset client. See project layout (see `setup/project-layout.md`).

### A hash or slot in a save is permanent

Any hash, slot id or code written into a save is allocated once and never changed.

**Reason.** Saves break, items vanish or money strands if the number changes. Renaming a payout key alone can leave recorded entries with no code to pay them out. See the hash registry (see `reference/hash-ranges.md`).


---

# Feasibility studies

File: `history/studies/index.md`

Questions examined in depth, with verdicts.

Before building something large we try to answer "can this work at all" from the decompile and, where reading is not enough, from a throwaway probe mod on a local test server. This section keeps those answers. Most studies ended without a build, so treat each verdict as research unless the study page says a piece was run.

Check this table before you design a feature. If your idea is here, the verdict and the mechanism behind it will save you the same week of reading.

## Verdict words

The verdicts use a small vocabulary:

- **Server only**: a server mod can do it and stock PC and Quest clients need nothing installed.
- **Client mod**: it works, but every client that should see it needs a mod (often a server half too).
- **Hard wall**: the game's own architecture rules it out for a mod.
- **Not worth it**: possible in principle, but the cost or the breakage outweighs the gain.

## Studies with their own page

| Question | Verdict | Page |
|---|---|---|
| Can a server give stock players new models, textures or items? | Hard wall. Only liquid colour and shipped pictogram pages travel by value; new art needs a client mod | Custom models and textures (see `history/studies/custom-models-and-textures.md`) |
| Could one public server mod overhaul every play path for stock clients? | Mostly server only, system by system, with named gaps (Quest woods, dungeon drawing, skill trees) | A modpack-scale overhaul (see `history/studies/overhaul-modpack.md`) |
| Can the dedicated server use more cores? | Hard wall for a mod. Find the pathological cost instead | A multicore server (see `history/studies/server-multicore.md`) |
| Can players without a two-sided mod join a server that runs it? | Possible with work: log spam and blank bottles, no crash | Mixed servers and any-connect crafting (see `history/studies/mixed-and-any-connect.md`) |
| Can any crafting part connect to any slot? | Needs a server half; a client-only mod only makes slots glow | Mixed servers and any-connect crafting (see `history/studies/mixed-and-any-connect.md`) |
| Can one Quest library let server-only mods draw on headsets? | Possible, idea only; closed verb list, never code from a server | Client libraries, shared channels and hot loading (see `history/studies/client-apis-and-dev-links.md`) |
| Can a VR player and a PC tool share a live dev server with hot load? | Possible, idea only | Client libraries, shared channels and hot loading (see `history/studies/client-apis-and-dev-links.md`) |
| Can mods share one message number and one join handshake? | Possible, idea only | Client libraries, shared channels and hot loading (see `history/studies/client-apis-and-dev-links.md`) |
| Can the server tell a client mod what scenery to show or hide? | Client mod, doable | Client libraries, shared channels and hot loading (see `history/studies/client-apis-and-dev-links.md`) |

## Smaller questions

These are covered inside the overhaul study, on a systems page, or in a paragraph on the ideas backlog (see `history/studies/ideas-backlog.md`).

| Question | Verdict | Where |
|---|---|---|
| New item or prefab for modded clients | Client mod on both sides; works (16-bit hash, clone a shipped prefab, the hash stays in saves forever) | Custom objects with packs (see `systems/object-packs.md`) |
| New metal, ingot or alloy | Client mod for a new material hash; an alloy that outputs a shipped ingot is server only | Smelting, moulds and metals (see `systems/smelting-and-metals.md`) |
| A brand-new scene or map | Hard wall for a new Unity scene; a whole-map swap on the Tutorial scene works with a client mod | Worlds and scenes (see `systems/worlds-and-scenes.md`) |
| Per-player instance (the native Domain system) | Server only with caveats: the client needs a floor before it is moved | A modpack-scale overhaul (see `history/studies/overhaul-modpack.md`) |
| A fresh cave layout per run, or re-seeding one layer | Hard wall: one global seed and layer index on both ends | A modpack-scale overhaul (see `history/studies/overhaul-modpack.md`) |
| A new skill or skill-tree slot that stock clients see | Hard wall: blank orb or a null reference on the client | Skills and progression (see `systems/skills-and-progression.md`) |
| Server-side XP and an extra bought-skill slot per player | Server only | A modpack-scale overhaul (see `history/studies/overhaul-modpack.md`) |
| Switching on the Cooking or Chiseling tree server only | Not worth it: stream misalignment at Level Stones | A modpack-scale overhaul (see `history/studies/overhaul-modpack.md`) |
| A new workbench (deck) recipe | Client mod: stock clients near the deck throw | Ideas backlog (see `history/studies/ideas-backlog.md`) |
| A new stew or custom drink | Server only, as by-value liquid data | Cooking internals (see `systems/cooking.md`) |
| Dyeing every colour with stews | Not with recipes keyed on a liquid definition, which a stew does not have; matching on the stew's tint is research only | Ideas backlog (see `history/studies/ideas-backlog.md`) |
| A per-item grade that persists, with no new hash | Server only, but stock clients cannot display it | A modpack-scale overhaul (see `history/studies/overhaul-modpack.md`) |
| Tool wear that matters | Server only, two patches | A modpack-scale overhaul (see `history/studies/overhaul-modpack.md`) |
| Walk-through portals and stand-on teleporters for stock Quest | Server only | Ideas backlog (see `history/studies/ideas-backlog.md`) |
| Touch buttons that name the toucher | Server only | Ideas backlog (see `history/studies/ideas-backlog.md`) |
| Free text on a board for stock clients | Server only, same text for everyone; per-player text unproven | Books, pages and info boards (see `systems/books-and-boards.md`) |
| Mailed rewards, XP weekends, holiday switching | Server only | A modpack-scale overhaul (see `history/studies/overhaul-modpack.md`) |
| Custom cosmetics | Client mod; never on the native outfit stream | Hats and cosmetics (see `systems/hats-and-cosmetics.md`) |
| Speech recognition inside the game process | Not in practice: the game's own `UnityEngine.Windows.Speech` runs without error but hears nothing in game; a separate process works | Ideas backlog (see `history/studies/ideas-backlog.md`) |
| One hosted Discord admin bot for any server | Possible, with each server dialing out to the bot; research only | Ideas backlog (see `history/studies/ideas-backlog.md`) |
| A native voice replacement | Ranked options: own UDP lane, noise suppression, muffling; the game has no push-to-talk | Voice and audio (see `systems/voice-and-audio.md`) |

## How these questions were answered

The same method runs through every study, and it is worth copying:

1. Find the call sites in a full decompile, not just the declaration. A type that exists proves nothing.
2. If you want to inject into a registry, check that a gameplay consumer enumerates it at match time. A registry entry that no consumer walks is an orphan with zero player effect. This is why custom stews work and injected loot tables, spawn populations and crop growth did not.
3. Read which side runs the code (`NetworkSceneManager.IsServer` guards, server-only handlers).
4. Write the smallest probe as a throwaway mod, run it on a local test server, and record the result with its evidence.
5. Check in VR only what needs a headset: touch, reach and feel.

A server-only feature is not done until two more checks pass: a clean stock client sees it working, and removing the mod and restarting leaves a world that boots, accepts the stock client and logs no errors. Runtime probes (see `setup/runtime-probes.md`) covers keeping the answers.


---

# Custom models and textures

File: `history/studies/custom-models-and-textures.md`

Can a server give players new art? The study and the verdict.

The question came up early and keeps coming back in new forms: can a server mod give players a new sword model, a retextured chest, an AI-generated creature, a custom hat? This page gives the answer, the mechanism behind the answer, and what is possible once you accept a client mod on PC or on Quest. The practical how-to pages are what a server can and cannot add (see `systems/custom-content-limits.md`), custom objects with packs (see `systems/object-packs.md`) and from a Blender model to an item (see `systems/models-from-blender.md`).

## The question

Three versions of it were studied:

1. Can a server push new art (a model, a texture, a new named item) to a player who has installed nothing?
2. If not, which visual changes do reach a stock player?
3. With a client mod, what is the cheapest route to new art, and does the same route work on the Quest build?

## The mechanism: how the game ships its art

The game is Unity 2020.3.23f1 on the Built-in deferred pipeline (shader `Hidden/Light Bouncing Model Deferred`, no URP or HDRP). Every piece of shipped art is a Unity Addressable: a 3.3 MB `catalog.json` (Addressables 1.18.19) over 646 opaque, hash-named `.bundle` files under `StreamingAssets/aa/StandaloneWindows64`. The bundles are keyed by GUID and address, not by anything you can separate by file name. The Quest build has its own set: 544 local bundles under `assets/aa/Android/` in one local catalog, with zero remote bundles.

Network prefabs (the objects the server spawns and syncs) do not come from those bundles. They load from `Resources/Network Prefabs` (1,315 in `resources.assets`, 34 in `sharedassets0.assets`), and on Quest from the OBB's `assets/bin/Data`. A spawn message carries a 16-bit prefab hash, and the client builds the object from its own copy of that prefab.

So a client can only draw what it already has. When the server names a hash the client does not know, the client logs `Unhandled prefab hash`, the spawn fails, the stream survives and the item is simply invisible. Nothing in the protocol carries a mesh, a texture or a material. That was established by reading the shipped game files, and every later piece of work agreed with it.

> **Dead end: A server-to-stock-client model or texture channel**
>
> It does not exist. Art lives in hash-named Addressables bundles that each client loads from its own install, and spawns name prefabs by a 16-bit hash the client must already know. Reuse shipped prefabs, use the by-value channels below, or require a client mod.

There is a second wall in front of the first one: a fully stock PC client cannot finish a join on a [TavernLib](https://github.com/ModdingTavern/TavernLib) server at all. [TavernLib](https://github.com/ModdingTavern/TavernLib) widens the message header to 8 bits, so the server reads the stock `RequestJoin` (type 9 in 5 bits, followed by player id bits) as a type in 72 to 79 and drops it. The client sits on "connecting" with no error. In practice, "stock client" on a community server means "a client with [TavernLib](https://github.com/ModdingTavern/TavernLib)'s header and no content mods".

## What does reach a stock player

Four things change what a stock player sees, and only the first two carry new values rather than recombining shipped ones:

1. **Liquid colour.** Liquid data travels by value, including an RGBA colour as four floats in 0..1. A server can give a potion or stew any colour and every stock client renders it. Use 0..1 on all four channels: a 0 to 255 value clamps to 1 and renders white. The colour multiplies the liquid's look, so it can only darken it. Custom liquid effects ride the same by-value data. [CookingLib](https://github.com/Nyx12012/CookingLib) uses this channel.
2. **Provider-0 glyph pages** (`Alta.Pages`). A server can compose a book or paper page from the 434 shipped pictograms, and by the code a stock client should draw it. It is pictographic only: there is no alphabet. This comes from reading the code only: no live probe has confirmed it, and no public mod uses it.
3. **Recombined shipped prefabs.** Save strings can spawn any shipped prefab in any arrangement, so a server can build new assemblies from shipped parts. The parts cannot have new meshes. See save strings (see `systems/save-strings.md`).
4. **Data edits that show up as behaviour**: smelter tiers, drop tables, recipes, stats. These are server data, not a visual channel.

Free text reaches stock clients through other native surfaces (`PlayerCommunicationManager.SendMessageToPlayer`, Info Board text), covered in messaging players (see `server/messaging-players.md`) and books, pages and info boards (see `systems/books-and-boards.md`).

> **Rule: A custom hash only where every client has the mod**
>
> Prefab, Item, material, skill, slot, liquid-effect and recipe hashes are all resolved on the client against its own registries. A hash the client lacks gives an invisible item, a blank orb or a null reference. Ship server-only features through shipped hashes and by-value data, and keep players without the mod away from anything that uses a custom hash.

## What was tried on modded clients

Once a client mod is allowed, several routes were tried or read.

### Runtime texture swap

The first proven seam was a runtime PNG to `Texture2D` to `Material` to `sharedMaterial` swap: read the file, `ImageConversion.LoadImage` into a new `Texture2D`, build a material from a shipped shader (the first test used `Sprites/Default`), and assign it. That was verified first on a quad the mod created itself, and later on whole copied items (see the template route below), verified on a local test server.

Lessons from that work: pickups are atlased (`Hidden/SimpleStandardAtlasedTexcoord` on shared atlas materials), so clearing the texture of an atlased template material renders white with black edges, and a fallback must use a non-atlased shader such as `Township Tale/Cheap/SimpleStandard`. A copied non-atlased material that keeps its map keywords (the Short Sword's `_UseMetallicMap` and `_METALLICGLOSSMAP`) draws mirror-black until you disable them and zero `_MetallicMap`. glTF base colours are linear, so pass `new Color(...).gamma` to `Material.SetColor` or flat colours come out far too dark. A community mod that reskins world materials matches them by name (strip ` (Instance)`), swaps `_MainTex` and `_EmissionMap`, and must enable the `_EMISSION` keyword.

> **Dead end: Runtime shader compilation**
>
> Player builds cannot compile shaders. Compose from what ships: `Township Tale/Cheap/SimpleStandard`, `Sprites/Default`, `Legacy Shaders/Particles/Additive`, `Mobile/Particles/Additive`, `Township Tale/NO Wind Foliage`, `Township Tale/WindFoliage`, `Township Tale/RampLerp`, `Custom/Metal`, `MetalNonForging`, `Custom/Cosmetics Raw`, `Hidden/CosmeticBlit`.

### AssetBundles built against the game's editor

Bundles built with the exact Unity 2020.3.23f1 editor load live. [SyncLib](https://github.com/MrDuckTheFifth/SyncLib)'s example sphere, ExampleCustomSkills and [MetalHandleMoulds](https://github.com/CG-Nik/MetalHandleMoulds) (bundles under `Mods/<Name>/AssetBundles/`) all do it. [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) built a whole item pipeline on it: author in a Unity project with stand-in marker components, export a Windows bundle, embed it in a mod, register on both sides. Its Milestone 1 test (a sphere registered as hash 1 on both sides, spawned, surviving a client rejoin and a server restart) was verified on a local test server. Its 1.0.1-beta API refused a clone of a shipped prefab (a template that already has a `NetworkPrefab` or `NetworkEntity` failed `AttachNetworkComponentsToBase`) and needed its Workshop marker for the Item, so it suited authored items rather than template copies; 1.0.4 reuses components that are already there. The cost is a Unity project for every item, and bundles are only strictly needed when you author game types such as ScriptableObjects.

### A runtime mesh importer, no editor

CustomModelImporter parses OBJ and FBX plus PNG textures in game with its own FBX reader, with no Unity editor and no bundle, and can replace the player's body (research only: read, not run). It proves the no-editor route, but its props are client-local objects, not networked items.

### Copying a shipped template and swapping its look

This is the route that won. Copy a curated shipped prefab (a spoon, the Rusty Hammer, the Short Sword, a kunai) under a new 16-bit number on both sides, resize the template's own colliders in place so impactors, docks, durability and saves stay native, and on clients swap the renderers for a model read from one binary glTF file. The server keeps the template's renderers. A GLB reader of your own is enough for static triangle meshes with embedded PNG or JPG textures; give it hard caps on file size, triangles and vertices, and map each GLB material name to a game material where you can. The route was verified on a local test server.

From-scratch weapons fail at impact wiring (`ImpactorMap`, `ImpactorSettings`, `ImpactTool` events), which is why custom weapons are clones of shipped weapons and from-scratch prefabs are for props.

### Other routes that were read and set aside

- Downloading bundles before launch and pasting one mesh onto a copy of a shipped prefab. The lesson from that design: a prefab number derived from a file name (a hash of a prefix plus the name) means renaming the file orphans every saved copy, and a copy made this way has no `Item`.
- Client-local meshes that only the local player sees are not a route to networked content.
- Whole maps: swapping the server's world for a map built from one GLB on the Tutorial scene works only when everyone has the client mod, because a player without it falls through an empty world (verified on a local test server, on a flatscreen client). A brand-new Unity scene is still a hard wall (it needs a Unity project at 2020.3.23f1 plus the game's scaffolding).
- Cosmetics are data, not prefabs, and the native outfit stream throws on a custom hash. The design that avoids it keeps custom pieces on a separate message for modded clients only. See hats and cosmetics (see `systems/hats-and-cosmetics.md`).

### AI-generated art

Mesh and image generators are offline authoring aids only: they produce a file you then load with one of the routes above, after cleanup of UVs, scale and materials. Enemies are the hardest case. The mesh is the cheap part; rigging, animation and behaviour are the real cost.

## On Quest

A stock Quest runs no mods, and files reach a headset only as installed mods. There is no model channel there either. With a Quest mod, these pieces have been seen working on a headset: `new GameObject`, `AddComponent(type)`, `Object.Instantiate` of a shipped object, runtime `Mesh` and `Texture2D` construction, arrays through `Il2CppSystem.Array.CreateInstance`, and adding prefabs and items to the game's tables through the interop proxy. The Quest build of [ArmorRestored](https://github.com/Nyx12012/ArmorRestored) draws custom armour meshes this way, verified live on a headset.

> **Quest: Standard draws black on the headset**
>
> Android sets `Shader.globalMaximumLOD = 250`, so the built-in `Standard` shader falls to LOD 150 with no multiview programs and draws black. Use `Township Tale/Cheap/SimpleStandard`. Only 14 materials in the headset build use `Standard`, but the shipped `MRK_*` trial pieces (gates, levers, lifts, cores) use them, so those draw black on a stock Quest. Raising `Shader.globalMaximumLOD` is not the fix: it changes every shader and breaks foliage.

Still never run on a headset: `ImageConversion.LoadImage`, and `AssetBundle.LoadFromFile` (the [MetalHandleMoulds Quest](https://github.com/TownshipHarbor/MetalHandleMoulds) port loads an Android copy of its bundle this way, since the Quest build has no `LoadFromStream`, but that port is verified only on a local test server, not on a headset). And never do two things: `new` a game type or an `Il2CppReferenceArray` from a Quest mod (the process exits), and load Unity bundles a server sends (a foreign bundle in a Unity loader is a crash risk, and it would need an Android build from Unity 2020.3.23). The research on a Quest library that server mods drive (see `history/studies/client-apis-and-dev-links.md`) proposes server files (GLB, PNG) over the game's own `/cache` fetch, parsed by a size-capped reader in the mod, with images baked to a capped raw format rather than handed to the native decoder. That is research only. See assets on Quest (see `quest/assets-on-quest.md`).

## Verdict

- New art for a stock player: hard wall. Stock players get liquid colour, pictogram pages and new arrangements of shipped prefabs.
- New art for modded PC clients: works. The cheapest proven route is copying a shipped template and swapping its look from a GLB at runtime, with a fixed number per item that you never change. AssetBundles work but need the exact editor; a runtime OBJ or FBX importer works for client-local props.
- New art on Quest: works through a Quest mod with runtime meshes and textures on `SimpleStandard`. Custom items delivered to headsets by the server are research only.

> **Rule: A number in a save is forever**
>
> Saves reference prefabs, Items and materials by number. An unknown hash in a chunk save is discarded on load, so uninstalling deletes every saved copy, and renaming or renumbering orphans what players hold. Pick numbers once, record them, and never reuse them. See the hash registry (see `reference/hash-ranges.md`).


---

# A modpack-scale overhaul

File: `history/studies/overhaul-modpack.md`

Could the game carry a large overhaul built from public mods? System by system.

This study asked whether the game could carry an overhaul on the scale of a big Minecraft modpack ("be anything, any route, one long path"), built only from public mods that run on stock community servers, with stock PC and Quest clients needing nothing installed. It went system by system through the decompile, then tested the riskiest pieces with a throwaway probe mod on a local test server. Nothing from it has been built as a mod. Use it as a map of what each game system will and will not let a server do.

## The question and the constraints

The target was one public server-side mod that gives every play style a long path, on fresh and existing worlds, without ever selling progression. The constraints, which shaped every verdict:

- Public mods only: the stock launcher, stock [TavernLib](https://github.com/ModdingTavern/TavernLib).
- Server only wherever possible. A clean stock client must work.
- Uninstall must leave saves valid: no hash written into a save that a server without the mod cannot resolve.
- No new hash in any save from the core, no custom items, no new shrines.
- Magic, fishing and dyeing are out of scope.

## Method

Two passes fed the study.

The paper pass read a full decompile system by system: smithing and mining, wood and building, food and brewing, combat, exploration, trade and town, mod integration, progression surfaces, performance budgets, what the game ships, and design patterns from other games. A finding there is either a line in the decompile, decoded game data, something seen on a running server, or an inference. All of it is research only.

The probe pass took a slate of modpack-style features (a quest book, custom stews and diet, gateways, pocket realms, waystones, an item bank, machine boxes, rituals, contraptions, vein mining, a capstone project, new items) and turned the doubtful parts into static reads and live probes. The probes ran in a throwaway mod on a local test server. One technique is worth copying: keep every game type and member a probe reaches by name in one reflection table, and resolve that table offline against the installed game assemblies, so a stale name fails the build instead of a live run. Grade each result as works, works with a caveat, or fails. A server-only feature counts as "works with a caveat" at best until two checks pass: a clean stock client, and an uninstall boot.

## Why the game goes stale

The problems an overhaul would have to fix:

- Metal has no lasting demand. All metals share one wear pool, every load refills it, and no native tool repair exists.
- The top arrives early. The best build deals 6.75 per hit, and every Turabada from 3 HP to 30 HP punches for the same 1.0.
- Most work earns nothing. Cooking, carving, building, farming, foraging, trading and exploring give no XP, and only 5 of 8 skill trees are live.
- Loot is thin: half of chest slots are raw materials or a rusty sword, and no chest table holds metal, ore or gems. Gold has an open mint and no recurring sink. Finished content is switched off: seven potion liquids, Darksteel, the XP boost stat and the Greater Gotera boss have no normal source.

## Design rules for server-side progression

- Count progress as deeds the server sees, and keep them in a per-player ledger the mod owns.
- Keep wealth out of progress: the data format has no "owns X" test and no coin field, so coins cannot buy a step.
- Cap each kind of deed, and give each path a rested pool (full credit, then reduced, refilled in real time) so one grind loop does not carry a player.
- Keep timers on the server and guard against loops that farm a deed.
- Make every tuning knob an independent preset axis (deed counts, rested pool, capstone size, wear, death, threat), because servers differ.
- Small capped abilities per path give players a reason to seek each other out, but if one player can hold every ability, nobody needs a smith. Limit how many top abilities one player holds at a time.

## Findings by system

### Smelting, gems and alloys

- Smelter gates are per smelter, not per player: docking a gem unlocks, undocking relocks, on the server. A normal server's `defaultUpgrades` opens copper, gold and iron; Silver and Red Iron need Gem 1, Mythril, Carsi and White Gold Gem 2, Evinon and Orchi Gem 3 (each gem also adds smelter speed). The Quest simple-server scene's `simpleServerDefaultUpgrades` opens 14 recipes and 10 metals with no gem. Darksteel is in no upgrade set (15 smelting recipes, gem sets sum to 14).
- A hole: Gem 3 alone unlocks the Evinon Steel ore recipe (4 Silver Ore plus 6 Mythril Ore), so the ore route skips Gems 1 and 2. No loot or recipe names a Smelter Gem. `SmelterUnlockManager.Lock` and `Unlock` are public, so gems can be a reward by code. Gem prefabs are 34986, 41638 and 46508; their presence on stock Quest was not checked.
- Hardness: Evinon and Orchi 5, Mythril and Darksteel 4, Silver 3, Iron 2, Copper 1. A hit does nothing when the target is harder than the tool, checked on the hitting client. Content is finite: 15 smelting recipes, 53 moulds, 27 deck recipes, 7 forging skills.
- New material: a metal is a `PhysicalMaterial`, and a clone with new numbers is native, but its hash then lives in saves forever and every client needs it. An alloy that outputs shipped ingots stays server only. See smelting, moulds and metals (see `systems/smelting-and-metals.md`).

> **Trap: A custom smelting recipe is refused by every smelter**
>
> **Cause.** Each smelter fills its own material set from `SmelterUpgrades` at `Awake`. A new upgrade entry is never enumerated, and a normal server unlocks `defaultUpgrades` (35404), not the simple-server set (5674). Recipe inputs are Item hashes (Copper Ore Item 42614, not prefab 2484), and `FindRecipe` takes the first set match.
>
> **Rule.** Append to an existing upgrade before smelters wake, re-add at every boot (it is gone after a restart), and use an input set no stock recipe uses.
>
> **Check.** Spawn a smelter after registering and list its unlock set. Verified on a local test server: the server side of a cloned recipe worked.

### Durability, wear and repair

- `AffectDurability` lowers `currentDurability` linearly, server only. Part pools are 10, 30, 60, 130 and 170.
- `durabilityMultiplier` only writes `baseDurability`, and its sole reader `ReevaluateRemainingDurabilityFromIntegrity` has no callers, so Carsi (5) and Gold (0.5) wear the same.
- Every load is a free repair: the save holds only `integrity`, `Awake` refills `currentDurability`, and `Load` restores integrity alone. No native repair for items exists. Repair boxes build world pieces, not tools. The Recycler returns 0.6 of a part's ingot value and throws on Tin, Brass and Aluminium.
- Making wear matter takes two server patches: a postfix on `Load` that calls the re-evaluate method, and live material factors. Switching it on in an old world drops worn gear to its true remainder in one step, so it needs a grace floor and a dry-run count. Several other mods patch durability, so harsher wear must be a postfix that multiplies, never one that sets. Verdict: possible, research only.

### Per-item grades

Can a server mark one item with a grade that stock clients accept? The carriers were checked one by one:

- `PhysicalMaterialPart.material` persists, but an unknown hash resolves to null and is refused. Shipped metals only.
- `Enchantable` writes on save but its `Load` body is empty, and only one enchantment exists in the game. No.
- `ForgedPoint.progress` is the best carrier: a raw float that is saved and never sent to clients once the part is finished. A finished part stores 1.0; storing 1.0 plus an encoded value in [1, 2) gives about 23 bits. `Load` clamps values at or above 0.9999 to 1, so a mod prefix must read it first, and a server without the mod clamps cleanly. Unproven: whether it survives save, restart and inventory, and how `IsEqual` treats it on docks and stacks. It exists on forged parts only.
- Second choice: the mod's own savable through `SavableCache.RegisterAdditional`. A side table keyed on entity id does not work, because ids churn across restarts.

Stock clients cannot display a grade. Forging skill is measurable per hit on the server (aim falloff, force, heat, waste). Patch the non-generic `ForgedPoint.TakeDamage(float)` and `PlayerEventsManager.PathImpactHit`, never the generic `ForgedModel<TB,TA>`.

### Wood, carving and building

- Wood has a hidden hardness gate (Oak 0, Birch 1, Walnut 2, Redwood 4, Ash 4) and effort multipliers 1, 1, 4, 6, 8. All species drop the same Wedge 64014 and Stick 37800; species only changes the material the wedge carries.
- On a Quest simple-server scene four of five woods do not grow (Birch, Ash, Redwood and Walnut come from the Forest, which that scene lacks). A woodcutting path for Quest needs a planted grove, or species steps that apply only on servers running [QuestForest](https://github.com/Nyx12012/QuestForest).
- The Chiseling tree (slots 61437, 60718, 26848) is unfinished: no XP source feeds it, and enabling it server-side shows stock clients three blank orbs. Count carving deeds on the server instead. A chisel near-miss returns the intended item 0.01 to 0.04% of the time. Carving credit comes from `LastHit`, which may be null, so a carving counter must handle a null hitter.
- Shipped building kit that no player route reaches: the `woodenPlatform_*` pieces, `Tall Support`, `Hover Piece`, `Temp Dynamic Wall` and `Ladder`.
- Building: the raycast placer places 16 prefabs (seeds, Grass Clump, Wooden Stake, the wall hook and the Table Placer), and there is no player route to furniture, walls or construction. Town restoration on existing worlds is viable as additions: flip one of 12 named baked statics through a repair box's `staticHash`, spawn single prefabs, keep stage state in the game's own `objectMap` (any uint, saved, sent on join, cap 1,023). On one old world 10 of the 12 statics were already built. Never unbuild (`Modify` destroys originals unless `canReturn`). A server that uses repair boxes must also validate developer-tool commands from clients with a server-side check; see server trust (see `hosting/server-trust.md`). Quest players only get chunks touching a 20 m box, so entity-built landmarks pop in late.

### Food, farming and brewing

- Farming works natively on stock clients: dropping a plantable over natural ground runs on the server (`RaycastCrafter.DelayToPlace` and `ReplaceByPrefab` are server code). There are no plots, and no grower exists for carrot, onion, garlic or mushrooms. The growth clock is the world timeline, with offline time credited. All 18 `*_Growth` prefabs spawn and `GrowerComponent.StartGrowing` is public. New plant species are dead. Placing 10 pickups within 0.1 m kicks the player.
- Food numbers: hunger 0 to 2, fullness 0 to 6, a 900 s buff per sip, damage and protection stacking to a cap of x3.42, speed x2. Hunger cannot kill.
- The `ExperienceBoost` stat multiplies every path's XP on the server and nothing shipped feeds it, so an XP broth works on stock clients.

> **Trap: A small XP buff jumps XP to about x2.6**
>
> **Cause.** The XP boost stat's curve has two flat keys, (-5, 0.1) and (5, 5), which gives about x2.55 at a sum of 0.
>
> **Rule.** Rewrite the curve server-side to run from (0, 1) to (5, 2) before using the stat.
>
> **Check.** Grant a small buff and read the multiplier back.

- The Cooking tree is disabled and `GainStewingExperience` has no caller. Cooking XP alone is possible server only; a visible tree needs a client mod. `maxBoughtSkills` is 8 across all paths.
- Slot categories Fruit (8), Pork (6), Vegetables (44) and Garnish (9) are named by no recipe; Fruit and Pork can take new server-side recipes.
- Shipped liquids nothing produces: Damage Buff 13764, Damage Resist 19126, Health 15340, Poison 46018, Self Damage 1180, Teleport Potion 27100 (the only entry of the `Liquid Distribution` table, 26032). Filling a Potion Medium with a preset is a number every client knows.
- Custom liquids by value: effects on the wire 0 to 1023, "3 effects" is a page-layout limit (a fourth throws when the page unlocks), strength plus or minus 100, colour 10 bits and only darkens, buff length lives on the effect asset. New effect numbers read as nothing on clients. Safer: tag with the shipped no-op effect `Inate` 22728 and apply the real effect from a server hook. Never run on a headset.
- Liquids alone cannot give a label, a new bottle or new particles. One community idea worth copying: items dropped into a liquid transmute (a postfix on `LiquidContainerTrigger.OnTriggerEnter`), so a liquid becomes a workstation with no model.
- The probe pass verified the cooking route end to end: a server-only [CookingLib](https://github.com/Nyx12012/CookingLib) stew cooked in a stock cauldron and rendered on the stock client, and the pot reloaded with its recipe after a restart.

### Combat, creatures and death

All damage is server-authoritative (`ReceiveDamage` returns unless the process is the server).

- Roster (HP): Turabada Short 3, basic 5, Large 7, Gold and Iron 15, Silver 20, Mythril 30; Gotera 5; Birch and Walnut 15; Ash 30; Redwood 50; Babu 45; Greater Gotera 150 (hash 19034). Dais, Phantom, Dragonfly and Death Fern have `isCombatant` 0 and give no combat XP.
- Levers: `PlayerDamageTakenMultiplier`, `DamageX`, per-instance `HealthObject.MaxHealth` and `Health`, `hit.Multipliers` per hit, population through `SpawningRateMultiplier` and `global-population set-size`. `LevelStatModifier.IncreaseLevel(n)` on 16 Turabada prefabs syncs a native elite look (message 27) but adds to `Stat.NonBuffExtra` while the punch reads `damageStat.Base`, so write the `damage` stat's `Base` for a real punch. The arm's `BlockedTrigger` is a native enrage.
- Probes, verified on a local test server: `MaxHealth = Health = 45` works and hits-to-kill scales by arithmetic; Turabada 8298 has five stats (health 15, cripplehealth 7, damage 1, damageprotection 1, crippledamageprotection 1) and no speed stat; impact multipliers are Slash 0.7, Caustic 1.2, Explosive 2, Blunt 0.8, Pierce 1.1, Spiritual 0.7; `ApplyTimedModifier` works on creature `damage` and `damageprotection`; the `Killed` event carries an `ImpactHitWithTool` with the wielder and tool. Creature-to-creature aggro: `AddTarget` returns true but a player target wins, until you copy the player's senses onto the target.
- Client-visible health caps at 127 because stat min and max serialize in 0 to 127. The recipe is `MaxHealth = m; Health = m; StatManager.GetStat("health").ForceServerUpdate()` with m at most 127; it is unsaved, so uninstall-safe.
- Elites must use `SaveMode.Ignore` or they persist forever. Per-instance scale cannot change for clients; use the shipped variants (0.6 to 2.0).
- The Greater Gotera is an authored two-phase boss that nothing spawns (`canBeSpawnedThroughCommand` false). Its near charge blast does 5 health out to 13 m, enough to one-shot a 2 HP player (halve the instance multiplier and telegraph it). Nothing calls `GreaterGotera.Stun`. Never run.
- More creature rules: `Agent` is server only; with the AI switched off a host never attacks; `Spawner.IsActive = false` means no corpse and no loot; re-ask `Director.WalkTo` when the target moves 1 m or every 2 s; the Spectral Ghost will not walk. See NPCs and enemies (see `systems/npcs-and-enemies.md`).
- Death: 0 HP, Downed (`DownedStateDuration` 60), gravestone, three revive orbs, revive at 50% HP, a respawn slow of x0.7 for 30 s. `UnspentExperienceLostOnDeath` only hooks `Killed` if it is above 0 at stat registration, so set it before players join. `SaveControllerAndState` runs before `DestroyPickups`, so a drop inside `DestroyPickups` duplicates the item: drop before the save.
- More death numbers: a `DownedStateDuration` of 0 skips straight to dead (and deletes the best co-op moment), each revive orb adds 15 s, and with `DropAllOnDeath` false the docks and hands are saved with the player. Other server settings on this path: `HealthRegenMultiplier` and `IsResetingHungerOnDeath`.
- Tanner and ranger: no tanning exists. Soft Fabric is the leather (the Medium and Large Roll material is drawn from `Leather Material Distribution`: Dais Leather, Dais Red Leather, Unknown Leather), and 11 of 27 workbench recipes use fabric or cloth. The ranger tree is Quickdraw, Slowdraw, Lightbeam, Two Shot, Three Shot, Feather Gatherer and Arrow Gatherer.
- Skills cut from every live tree whose assets still ship: Power Stinger, Power Geyser, Arrow Rain, Throwing Weapon Speed, Speed Plus, Return. Whether a server-granted cut skill works on stock clients is one of the open gaps.

### Exploration and dungeons

- Per-player discovery is real and saved (`ServerClientLandmarkManager`, a per-player file); `Discovery Landmark` 37940 is hideable with settable icons; `Leaderboard` 44390 with `CheckPoint` zones is the native time-trial piece, but only personal bests work from play (`MarkPlayer` is empty; see the detail below). The native file prunes entries whose marker is gone, so keep your own ledger.
- More native exploration pieces: the per-player `LandmarkDiscovery` file, `MapManager.DiscoverPiece`, `Landmark.DiscoverFor` for per-player map marks, `CheckPoint` zones, and 18 or 19 `GameAchievement` assets depending on how they are listed (the 18 are 12 "Discover" ones, `Left Spawn Area` and 5 skill ones). There is no `ProgressionPath` value for exploring. Tarn and the Rock Arena have measured zones and no leaderboard. The climbing tower has six orbs and a `Climbing Unlock`, with hand stamina 0.2 to 0.4.
- The options compared for dungeons: deep cave layers (server only today, but a layout changes only with a whole-mine wipe, each layer adds an A* graph, scans are the worst freezes, the graph cap is 255, and it is dark); rooms in a Domain (layouts can change every run, fixed server slots, the Quest renderer cost is the risk, not dark); rooms built with a client patch; a baked shell shipped as a client asset (the only option that forces a Quest install).
- Cave layers: geometry comes from one global seed plus the layer index on both ends. Re-seeding one layer is impossible; only `ServerWipeManager.WipeCaves` changes layouts, and it changes all of them. Wiping one layer's contents is possible (`ForceUnloadAndSave` then `ClearSave`). `MaxNumberOfLayers` is `int.MaxValue`, and 62 layers were made on a live server; a layer's top sits at y 117.5 minus the heights of the layers above it. `TrialLogic` is a LogicBool chain with no reward in code. Special layers are 20 (Wyrm Trial), 40 (Turabada Trial) and 60 (Mini Dungeon), and simple servers force plain layers; the fixed Mini Dungeon has 4,786 objects and 2,229 renderers on Quest and draws black on a stock headset.
- The native per-player instance, `ATT.Domains`: prefab 22752 is one entity with no floor; each slot is a `LocationChunk` of 400 by 40 by 400 at (0, -200, slot x 400); `Domain.Player` is single. The only caller is the tutorial's `MicroTutorial.CreateDomain`. The native exit restores an in-memory entry snapshot, so items gained inside are lost and XP is kept. A Domain carries no Darkness component, so it is not dark.
- Domain details: `SpawnPlayer` re-moves the owner, and `playerEntryPoints.Add` throws on a re-entry. `SpawnPlayer` spawns a blank body (leaving reloads the entry save), so for "bring your gear" create the Domain for the leader and `SafeMoveToChunk` each member. Late joiners are told about the Domain chunk once, by `SyncE` at creation, with wrong bounds, so the mod must re-send it. Clients keep the prefab size, so content stays within y plus or minus 20. `DestroyDomain` clears the save. The native exit, as the tutorial does it: destroy the body without undocking, read the entry point, `RemoveSaveBlocker`, respawn from the save, then `DestroyDomain`; before entry the tutorial runs `DockHeldItemsToBack` and `DropHeldItems`, and the snapshot is silently skipped when the player is not savable. For a second player, `Player` is not overwritten and entry points are per player, but `MovePlayerToSpawnPoint` moves the owner and `GetDomainForPlayer` returns null for the guest. The tutorial's `DynamicContent` is a baked entity save loaded on the server, reusable as a room; its `StaticContent` is built on the client. The Domain types, the prefab and a `Domain Controller` are in the Quest build, never seen on a headset.
- Pathfinding in a Domain room: one reusable graph per slot (`GetCavePathfindingGraph`, forced bounds, `ScanAsync`, mask 9472 for layers 8, 10 and 13); a 60 m square scans in about 0.4 s. Stock Turabada AI inside a Domain is unproven.

Probe results on the Domain, verified on a local test server: the native exit and entry snapshot always work; carrying loot out works if you capture items as save strings before the exit and respawn them after; a killed client is held about 2 minutes, and with no disconnect handler the Domain leaks until restart (a handler that destroys the body, removes the save blocker and calls `DestroyDomain` fixes it). Two players in one Domain was never tested.

> **Trap: After entering a Domain the server body stays at the surface**
>
> **Cause.** Movement is client-authoritative. After `SpawnPlayer` the client finds nothing on its standable mask below y -200, and `SmoothLocomotion.CheckForInfiniteFall` sends it back to `LastSafePosition`. A bare Domain has no collider.
>
> **Rule.** Put a client-side standable collider at the spawn point before the move.
>
> **Check.** Compare the server's player position with the client's after the move. Verified on a local test server: a client-side floor held a stock-moved player indefinitely.

The dungeon verdict: prefab rooms inside a Domain chunk, one door at a time (a closed 12 by 12 by 3 m room is about 55 entities and 400 renderers; spawn the next room when a door opens, despawn the one two behind, `SaveMode.Ignore`), if one stock-headset check passes: does a Domain room draw and position correctly on a stock Quest. That check was never run. The shipped `MRK_*` gates and levers use the built-in `Standard` shader (one of only 14 headset materials that do), so they draw black on stock Quest and room pieces must avoid them. Candidate pieces: 4192 Ruins Elevator Square Large and 27582 (floor and wall), 42494 Ruins Sliding Wall (a stone gate: `SlidingDoor` plus `LogicBoolReceiver` plus `NavmeshCut`), 31628 Temp Dynamic Wall, 58240 Ruins Pillar Crystal, 32476 Ceiling Lantern Lit, 12962 PlaceItemPuzzleNoDock (its saved `options[].items` choose what opens it), 1002 Hand Touch Activator, 13390 Logic Operator and `Trial Spawner` 7744. More in caves, domains and custom worlds (see `systems/caves-domains-islands.md`).

### Trade, gold, town and social

- Gold has an open mint (coin press 31306 turns one input into 5 coins; tabletop decor and digging mounds pay out; console `trade atm add/set`) and thin sinks (deck tax, 5 coins per filled mail slot). No recipe consumes coins. Verdict: gold may move goods but must never measure progress.
- `Trade_Deck` 30016 is a `TradeVendor` plus `TaxManager`; buyer coins buy whole batches with the owner offline, and the static non-generic `TradingLogger.RecordSale` is the trader deed hook; `RecordSale` also fires `ConsoleEvents.TradeDeckUsed`. A deed that counts sales has to check on the server that buyer and seller are different players, because the game does not. A deck is claimed with a coin in its tax dock, and the `Fixed Trade Deck` is a shipped set piece.
- `CommunalStorage` (Ore_Storage, Stick_Storage, Woodcut_Wedge_Storage) is a shared single-item pool with 16 identifiers whose contents survive a wipe; `PlayerInteractionRestrictor` limits takes per player per store per game day (code default 10 times the server's `CommunityStorageMultiplier`).
- A treasury idea: a server counter of coins burned by deck tax and mail pays contract rewards, so the mod mints nothing (prefixes on `TaxManager.TakeTaxAmount` and `PostBoxSenderManager.Send`). Research only.
- The postbox works offline and `PostboxManager.PostToPlayer` is free: a reward path.
- A repair box plus an Info Board can be a contract board for stock clients; board text comes from a save-folder file that `ForceRefresh` re-reads. `SetupInput` and `SetupOutput` are public, counts are 10-bit, and completion fires a native `FinishSpawnProjectTaskArgument`. Not proven on stock Quest.
- [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) writes proven friend pairs into the stock `FriendshipManager`, so `IsFriendsWith(id)` gives allies with no dependency on it, for connected players. Pairs form in server memory once both clients show signed records, then a check each tick calls the stock `FriendshipManager.UpdateStatusWithPlayer` for any pair the stock friend list lacks; pairs are not on disk. Read allies through the native `player.FriendshipManager.IsFriendsWith(id)` rather than reflecting into its internals.
- Alta's co-op: `GainSharedExperience` is called only from `ForgedModel.HandleHit`; stew XP shares 1, 1.2, 1.4, 1.6 and then divides, so two cooks get 0.6 each.
- Festivities: `FestivityManager` rechecks dates in UTC every second and overwrites state, so console `festivities start` is undone outside the window. A server mod can rewrite the dates and stock clients follow.
- XP weekends are native `ServerSettings.XPX` at runtime. Leaderboard top-5 never fills from play; personal bests work.
- `LeaderboardManager` detail: `MarkPlayer` is empty and `ValidateTopPlayers` has no call site, so call it by reflection (untested); values show as hh:mm:ss capped at 32,767 s, which suits time trials, not scores. A festivity flip turns on 11 Easter distribution groups, 3 Christmas populations, festive loot, ambience and a holiday board. Seasons are not native (`SeasonalLeaves` only syncs leaf colour), and achievement boards are hidden by [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) by default, so do not use them as a surface.

### Progression and what a stock player sees

- Native tasks are a dead scoreboard but a live event bus. Alta's tracker needs dead web APIs, yet `GameTaskManager.ActionExecuted` still fires from every site (kills, crafts, smelts, docks, eats, cave layer entry), so a prefix on it is a free deed bus. An injected task cannot appear on a stock board.
- The call sites behind that bus: DestroyObject from `HealthObject.OnKilled`; CraftItem from `JointSlot.TryConnect`, only while held; SpawnItem from `Smelter.MarkPlayersAction`, `TimberBlock.ReleaseResult` and `GenericCraftingProject.SetPieceComplete`; FinishRepair; DockObject from `PickupDock.Dock`; TransferAmount; MaxCount from `CaveLayerChunk.PlayerEnteredChunk`; EatAmount from `Eater.FinishEating`; HandTouch. `GameAction.IncrementValue` is a public event, and `ITownshipEventBus` adds `ItemCraftedEvent` and `ItemForgedEvent` (server only). `ConsoleEvents` build their data only when a console listener exists, so patch the call sites rather than rely on them. About 75 task flags ship, nearly all tutorial. An optional primer: swapping the concrete API client's `AchievementClient` (the way [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) wrapped `SocialClient`) would make the 63 board rows tick on stock clients. Research only.
- Numbers: `maxFreePoints` 3, `maxBoughtSkills` 8, sell refund 0.8; trees Forging 7 slots, Woodcutting 6, Mining 9, Melee 6, Ranged 11; Chiseling (3) and Cooking (0) disabled. That is 39 buyable slots and 8 ownable, the most valuable shipped reward lever. A per-player "may buy more" works with a postfix on `IsSlotAvailable`, because slot status is sent and load ignores the cap.
- Tree edits against stock clients: a subset of shipped slots, costs, dependencies and positions works; a new slot hash gives a blank orb; a dependency off the deck throws `KeyNotFoundException` on the server; a synthetic path 8 is out (`SyncPath` is bound to 0..8). Never switch the Cooking or Chiseling tree on server-only: Level Stones would write one more visualizer than stock clients read.
- `GainExperience` (the int overload) is the single XP sink. It counts swings, not results, and part of its input comes from the client. Use a prefix for raw XP (the body overwrites its argument with the boost), guard it against admin and debug grants, and never read native totals for "since install" counts. The probe verified that it works when the path's tree is enabled (100 XP read back as 99 after a restart).
- Raw Forging XP is not a deed. The bellows call `GainExperience` every update while the handle is held, which looks like an XP farm, but `bellowsPumpToExperience` is 0 on both client and server, so the farm does not exist on current data; the calls still happen with 0 XP, so bail on the first line. Admin and debug paths also call `GainExperience`: [TavernLib](https://github.com/ModdingTavern/TavernLib)'s `GainXp`, `GainPathXp` and `GainPathLevel`, `OfflinePlayerProgressionHandler.ModifySkills`, and the gym buttons. That is why the counter needs a guard flag.
- Hit authority: the wielder's client detects a hit and sends it, so a modified client can report hits that never happened. Count results (a real object in the world) over swings. See server trust (see `hosting/server-trust.md`).

> **Trap: Skill caps drop to zero for everyone**
>
> **Cause.** Spawning `Gymnasium_Xp_Display_View` calls `UncapSkillPoints`, which zeroes both caps globally.
>
> **Rule.** Never use it as a progress surface.
>
> **Check.** Read `maxFreePoints` and `maxBoughtSkills` after spawning anything from the Gymnasium.

Surfaces that reach stock clients with free text: `PlayerCommunicationManager.SendMessageToPlayer` (one player, floats in view, 0.03 ms), the Info Board 51114, the Leaderboard, a book at a Lectern, and possibly provider-0 glyph pages (pictograms only, read from the code, never probed live). Level Stones, orb decks, levers and touch stones carry no free text. Per-player Info Board text by swapping `value` and then calling `sync.SendToPlayer` is a guess. Two native ceremony surfaces were found and never run: `syncLevelUpEffect` (a flash, with a "cap" variant) and `PlayerUnlockManager.AddOrb` (player light intensity, saved in the player, so it needs cleanup).

Storage rules: put mod files in `SaveUtility.SaveFolder.GetSubfolder("<Mod>")` (the Info Board is the native precedent); `WipeServer` deletes Chunks and Cache only and keeps players, while `FullWipe` deletes the whole folder. Stock [TavernLib](https://github.com/ModdingTavern/TavernLib) does not check that a join's id belongs to its token, so key per-player files by the lower-cased login username, and run a join guard set to refuse (for example the join guard of [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials), `joinguard_mode=refuse`). One small JSON per player, written to `.tmp` and then replaced, flushed at most every 60 s, three rotations. Uninstall rule: a design that writes no new hash into any save leaves only inert ledger files, props and kept skills; custom slots, stats and items are forever.

### Performance budgets

The budgets came from one busy server (up to 22 players, 2.7 hours, verified live). At 20 or more players the main thread is 96% busy. Spawn churn from chunk streaming is the strongest predictor of frame rate at equal player count, and freezes are cave layer loads. Rules that follow: no per-frame work, wake on events, one time-sliced spawn queue, a governor that reads its own `Stopwatch` (not `Time.deltaTime`) and sheds cosmetics before anything that matters, never write `Time.fixedDeltaTime`, never `GC.Collect`. Anything that loads a cave layer that would not otherwise load is the main server cost. Details are on server performance (see `hosting/server-performance.md`) and a multicore server (see `history/studies/server-multicore.md`).

On Quest the headset loads only chunks touching a 20 m box, the frame budget is 13.9 ms at 72 Hz, and `AccessTools.TypeByName` costs about 160 ms per call. Rewards and props must be close to the player.

Probe numbers, verified on a local test server: 30 live Turabada held a flat 11.3 ms frame; machine boxes reached 1,200 spawns a minute at about 0.6 ms per spawn without hitting a ceiling, and spawned items persist, so a machine must cap its live output (suggested 120 outputs a minute per box, 600 a minute and 250 live per server).

### Living alongside other mods

- Detect state, not names: live smelter unlocks rather than "is [QuestPCContent](https://github.com/Nyx12012/QuestPCContent) on", `FriendshipManager.IsFriendsWith` for friends, `PrefabManager.Exists` for items. Concretely: gemless alloys are the live `SmelterUnlockManager.Recipes`, trials are the `CaveLayerManager` layer records, and "off on simple servers" is `Item.IsDisabledOnSimpleServer`.
- Enumerate mods with `MelonBase.RegisteredMelons` and `MelonAssembly.LoadedAssemblies` ([TavernLib](https://github.com/ModdingTavern/TavernLib) is a plugin, which the mod-only list misses). One small reflection-only adapter per mod, with no compile reference, so a missing type fails only that adapter.
- The list that misses plugins is `MelonTypeBase<MelonMod>.RegisteredMelons`. Match the MelonInfo name and author, then the assembly name (a melon name with a space or a dot often differs from its assembly name, and a library assembly such as `CustomIngots.API` has no melon at all), and treat versions as tolerant strings (`1.2.0-fix1`, `1.0.2-Q`). A method that references a missing type fails at JIT, and static fields of foreign types resolve at class init, which is why the adapters hold no compile reference. Bind in three passes: `OnInitializeMelon` (names only), world up (a `NetworkScene.InitializeAsServer` postfix, polling), and the first smelter awake or first join. Clients can only be known through a hello, which is self-reported and never grants rights.
- [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) numbers differ per world, so resolve by name. Another mod's items enter loot only when its join check guarantees every client has them.
- Message numbers clash between mods: 40 was claimed by more than one mod at once, Hydrate or Diedrate Quest among them. Harmony hot spots: `RepairBox.*` (7 mods), `DurabilityModule.*` (5), `PrefabManager.PrepareSpawnSetups` (7, never resolve there), and also `InfoBoard.*`, `Smelter.*`, `SavingSystem.Reinitialize` and `ProgressionSettings`/`UnlockSlot` (read only). A mod with a client half picks its message number from message numbers (see `reference/message-numbers.md`) and its item block from hash ranges (see `reference/hash-ranges.md`). Skill mods such as [Skill Tree Pages](https://github.com/calebv2/Skill-Tree-Pages) must be detected, never duplicated.

### What the game already ships

Chest loot rarity runs Common 50%, Uncommon 28%, Rare 14%, Epic 7%, Legendary 1%, and no table holds metal, ore or gems; the best ordinary table is the digging mound. Shipped but with no normal source: Darksteel Ingot 57556, seven potion liquids, Torch 56698, Table Placer 25418, SpyGlass Long 64848 and others. Never hand out the 15 `Legacy` parts, debug items, or Steel and Bronze ingots 22222 and 26316. More with no normal source: Rusty Pitchfork 59586, Wooden Stirring Spoon 23950, the one-piece Hammer 61660 and Pick Axe 61654, Feathers Green 25446 and Purple 36248 (dev kit only), and inert props (Vacuum 8586, Prongs 40460, Metal Tap 17334, Bung 8050). Maybes: Phantom 17772, Greater Gotera 19034, Wyrm Arm 46340 (no `Pickup` on its root), Tomato Tree 56492. Used but rare: Salt (chest only, the one garnish giving Damage and Protection), Heart Receptacle 56090 (raises max health, only in the `Wilderness` biome, cap 15), Healing Pod 44360 on Hanging Health Vines, and paper-locked recipes (about 83 pages against 4.75 Papers per sweep of the chests). No statue, banner, throne, bench or trophy prefab exists; a trophy must be a real item on a rack (20 items carry `Pedestal Placeable`).

Stations and furniture that spawn: Crafting Deck 28396, ChiselDeck 37398, Anvil 23182, Forge 11872, Smelter 44646, Recycler 60684, Mould Press 13362, Mould Rack 4070, Assembly Deck 17520, Decrafting Deck 62244, Cooking Stand 6742, Lectern 59986, Bookshelf 64316, Trade Deck 30016, ATM 9780, Coin Press 31306, Post Box 9562, Leaderboard 44390, Info Board 51114, Map Board 60974, Character Level Stone 60762, One Time Upgrade Station 46992, Repair Box 3458, Chess Board 16896. The town stations are `AdditionalStaticContent`: a runtime spawn has no body until the server calls `InstantiateContent`. These lists come from the 20 non-bundle asset files only: none of the 646 Addressables bundles was scanned, so "nothing holds it" means nothing outside the bundles.

## The probe ledger, in short

Static reads that changed the plan:

- A plain-spawned lever and gate do nothing: `AttemptLink` needs `sender.LogicManager == Manager`, which only save-load or the editor sets. Set `receiver.Sender.Manager = sender.LogicManager` first; the link then persists over restart (verified).
- No eat message exists. Hook `EdibleObject.FinishedEating` and poll each player's private `Eater.currentEdible` at about 10 Hz to name the eater; catch every exception, because a throw before the game's own handler stops the eat (verified 5 of 5).
- No native per-player teleporter store exists. `LocomotionController.MoveToAndFace` moves a stock client (verified: 8 m, feet on target after 2 s).
- Only one enchantment exists in the game (Hebios Quick Draw 52326, on Hebios weapons only), and runtime enchants do not persist. No affix system can be built on it.
- Timed modifiers are saved with an absolute timeline target and survive relog and restart; only a multiplier on `health` raises max health, and it adds no real survivability because damage scales with it.
- A new prefab: the loader discards unknown world objects without throwing, a clean client logs `Unhandled prefab hash` and survives. Docks re-link by child index, so a clone sharing a shipped Item can shift later items after uninstall.
- Custom stews leak through pages: `StewRecipePageProvider.GetRandom` can roll an injected recipe, and after uninstall that page throws. Guard with `GlobalPagesManager.Instance.AddPage(3, hash)` at world-ready.
- A spawned Info Board's default identifier is `welcome` (a shared file) and its first text shows only after a restart.
- Creature targeting: `Agent.AddTarget` has no faction filter (it rejects only self, the ignore timer and duplicates). Who gets attacked is each action's sense check against the target's 32 sense values, which are prefab data but writable through the public `Target.Senses.Apply(float[])`. A target outside the 20 m collector radius is dropped at the next re-decision (about 0.1 s). The sticky route is the public `Hurt` dictionary plus the protected `hurtKeys`. `Alta.Intelligence.Agent` also has public `RemoveTarget` and `UseActionComponentSet`. The AI loop is server only.
- The eat event is `EdibleObject.FinishedEating.Invoked`, an `Action<EdibleObject>` for full eats only, with no player. Stews are drunk through `PlayerDrinkingMouth`, not the `Eater`, so they never raise it.
- Kills: `HealthObject.Killed` runs on the main thread and carries the hit. `ConsoleEvents.ObjectKilled` runs on a background thread, and `DeathEvent` has no killer. Creature attack damage reads the base value, so modifiers do not change damage dealt; `impactTypeMultipliers` is a clean damage-taken lever.
- Teleporters: `ClimbingTowerTeleporterSaveData` holds one unused int, tower nodes teleport by the player's orbs (`PlayerUnlockManager.Orbs`, a 4-bit sync, at most 15), and the static `rootTeleporterNode` is one per server, taken by the last root to initialise.
- Boards: the Info Board (`Alta.Map.InfoBoard`) saves only its identifier; write the file and call the public static `InfoBoard.ForceRefresh(id)`, the same path as stock `settings infoboard <id> <text>`. `ForceRefresh` did not reach a spawned board live, because `LoadFromFile` is `async void` and returns early when the file does not exist yet. The Quest Board has no sync or save, the Leaderboard's client decode reads `definitionData` that is never set on a client (a stock client null reference is expected), and the Map Board has no text.
- Enchantments: `Enchantable.Add(Enchantment)` is public with no server gate, and `ISavable<EnchantableData>.Load` has an empty body, so runtime enchants are lost on restart, chunk unload and relog. Only six prefabs carry `Enchantable`: Katana 34994, Naginata 41052, Wakizashi 29856 and the Hebios handles 53200, 24220 and 47662. A public mod would re-add enchants from its own file on a `Load` postfix or on chunk load.
- Item puzzles: `PlaceItemPuzzleLogic` maps an item list to an int output (item type only, no counts) and fires an int and a bool event to circuit senders on dock and undock. Carriers are 27250 (`item_pedestal_puzzle_base`), 30196, 58540, 34594, 60550 and 30056, and the no-dock 12962 and 64858. Set the private `config` field on a spawned 27250 for your own options; clients keep the prefab default.
- `SpawnHelper.Spawn(uint,...)` on an unknown hash throws a null reference: call `PrefabManager.Exists` first. The prefab table is lazy (`PrepareSpawnSetups` runs once on the first `GetPrefab` or `Exists`, after mod start-up), a duplicate hash is logged and the first kept, and the spawn message carries the hash in 16 bits.
- Encounter prefabs (a live census): Disk 65062, Spherical 1222, Directional 23796 and Cylindrical 8826 spawn and dump; whether a spawned encounter ever populates is open.
- Live, a plain-spawned `MRK_gate_02` logs one native null reference in `LogicBoolReceiver.ValueUpdated` at spawn, so expect that line in the log.

The uninstall check, verified on a local test server: with the probe mod and [CookingLib](https://github.com/Nyx12012/CookingLib) removed, the server booted, the stock client joined, and the staged lever, gate, board, cauldron and bowl were all there with no errors; reinstalled, link ids resolved and the item bank's file was intact.

## Gaps

- Whether a Domain room draws and positions correctly on a stock Quest (decides dungeons), and whether the tutorial orb (`MicroTutorial Face Orb` 8108) still enters a Domain or now black-screens.
- Per-player Info Board text on stock clients, and Info Boards on stock Quest at all.
- Whether `ForgedPoint.progress` above 1 survives save, restart and inventory.
- Whether HP above 127 can cross the stat wire, and whether a server-granted cut skill works on stock clients.
- Woodcutting on Quest simple servers.
- A second player inside a Domain.

## Verdict

The game can carry a large server-only overhaul. Deed counting, per-player ledgers, extra skill slots, XP levers, stews, rewards by mail, contracts on native boards, festivities, creature tuning and Domain-based instances all work for stock clients, most of it shown by code reads and the risky parts shown on a local test server. What it cannot carry for stock clients is anything that needs a new hash: new items, new skills or tree slots, new liquids by definition, new plant species, re-seeded caves. Those need a client mod and become forever-entries in saves. The real limits are server load (cave layers above all) and the Quest checks listed under gaps. No overhaul mod was built.


---

# A multicore server

File: `history/studies/server-multicore.md`

Why the dedicated server cannot use more cores.

A community suggestion asked for the dedicated server to be "made multi-core", after a report that a cave plus 20 players took a server from 90 fps to 2.5 fps. This page records why that cannot be done by a mod, what already runs off the main thread, and what does help a struggling server. The study itself is research only, read from the decompile; the "what helps" part draws on later measured work.

## The question

Can a mod spread the server's game loop across more CPU cores so that a busy server keeps its frame rate?

## Where the work runs

The game is Unity 2020.3.23f1 on Mono. In Unity every `MonoBehaviour`, `Transform` and `Rigidbody` may only be touched from the main thread, and the game's network message dispatch runs there too. That is the whole answer in one line, but it helps to know exactly what is already elsewhere.

Already off the main thread:

- Cave generation (`Alta.Caves.ChunkThread`).
- A* pathfinding (`Pathfinding.PathProcessor.threads` and `GraphUpdateProcessor`). Later measurement confirmed path search runs off the main thread.
- The web server, the remote console and console input.
- PhysX, which runs its broad phase and solver on Unity's job workers.

Still on the main thread:

- Every game script: all update modules, AI decisions, spawning and destroying, chunk streaming, saving.
- KCP send and receive and the dispatch of every network message.
- Cave collider cooking: `MarchingCubesChunkDisplay.Render` assigns a new mesh through `MeshCollider.set_sharedMesh`, which cooks the collider on the spot. The game never calls `Physics.BakeMesh` anywhere. Caves are not dug in this game, so this is a cost paid when a layer loads, not a steady one.

So the parts that could run in parallel already do. What is left is the game itself, written against main-thread-only engine objects. Splitting it would mean rewriting how every system touches the scene: a rewrite of the game, not a mod.

> **Dead end: A multi-core game loop as a mod**
>
> Every Unity object the game logic touches is main-thread only, and generation, pathfinding, the console and PhysX are already off it. There is nothing left a mod can move without rewriting the game. Find the specific cost instead.

## The arithmetic that settles it

Going from 90 fps to 2.5 fps is a 36x slowdown. Even if the game scaled perfectly across 8 cores, which no game does, it would still run at about 20 fps. A drop that size is not a server running out of cores; it is one specific thing behaving pathologically. Spreading it over more cores would hide the symptom at best. It has to be found.

> **Rule: Measure before you tune**
>
> A large drop on a busy server means one named cost, not a general lack of CPU. Time the server's own update modules, its message handling and each mod's callbacks before changing anything, and check what mods the server runs first.

The "check the mods first" part comes from a client measurement: a client with a 27 fps frame rate turned out to be spending 15.2 ms of every frame inside another mod's `OnUpdate`, which called `Resources.FindObjectsOfTypeAll` each frame. Every game system together cost under 2 ms. With that scan moved to every 2 s and two other cuts, the same scene went from 30.5 to 70.7 fps on that PC. The same pattern is worth ruling out on a server before blaming the game.

## What the time is actually spent on

Later measurement on a busy server (up to 22 players over 2.7 hours, verified live) put numbers on the main thread:

- At 20 or more players the main thread is 96% busy: physics about 393 ms per second, script updates 269, fixed-update scripts 123, network scene about 123. All mod `OnUpdate` calls together were about 15 ms per second.
- Spawn churn is the strongest predictor of frame rate at equal player count. At 15 to 19 players: about 50 fps under 1,000 spawns a minute, 25 fps at 1,000 to 4,000, 13 fps above 4,000. The churn is chunk streaming: 288,840 entities spawned and 297,433 unloaded with their chunk over the run, against 22,439 destroyed for good.
- Freezes are cave layer loads. 80 of 83 frames over 1 s coincided with 100 or more spawns, destroys or unloads. A layer load costs about 1.4 to 3.5 s, and a cave scan flushing a queued overworld graph update took 4.3 to 4.9 s.
- Primitive costs: a spawn about 0.43 ms on average, a destroy 0.03 ms, a chunk load 28.7 ms.

That picture matches the arithmetic: caves, pathfinding graphs and streaming, all on one thread, with specific bugs making them far worse than they need to be.

## What the game already does about load

- `DynamicPhysicsTimeSet` runs every 5 s and sets `Time.fixedDeltaTime` from `FPSCounter.FPS`: physics between 15 and 45 Hz across FPS thresholds 5 to 20. It is the main existing lever; cooperate with it rather than replace it.
- `Application.targetFrameRate = 90` is set unconditionally, even headless. Capping it lower is a proposed free win (stay at 30 or above, or the physics governor falls to its 15 Hz floor). Built, not run.
- A headless-only timer forces `GC.Collect`. [TavernLib](https://github.com/ModdingTavern/TavernLib) exposes it as `garbage_collection_timer`, default 30 s (the game's own value), confirmed by log ticks about 30 s apart.
- The headless server already strips rendering, particles, audio and VR. The wins are in tuning, not removal.

## What helps instead

The measured route is to cut the named costs one at a time, each behind a switch that falls back to the game's own code. These are the costs found, all real behaviours read from the decompile, with each cut verified on a local test server:

- **The 255-graph limit.** The game stops at 255 navigation graphs; a busy server reached it in 3 of 4 measured runs (up to 85 graphs an hour), after which new cave layers get no pathfinding at all. Each graph costs about 28 MB of memory. Capping graphs and removing those of cave layers nobody is near, oldest first, held the count at 64 over 100 layers with paths still found.
- **A blocking `GC.Collect` after every cave graph scan** in `AstarPath.ScanAsync`, and a second identical navmesh cut pass after it.
- **Whole-map re-cuts.** `RecastGraph.UpdateAreaPost` hands every tile to the cut handler, so each forest chunk's first load re-cut 18,769 overworld tiles: 2,401 ms against 408 ms when only changed tiles are cut.
- **`GetNearest` looping every graph.** `Walker.Start` calls `AstarPath.GetNearest`, which walks all graphs: 17.667 ms against 0.389 ms per call when it checks graph bounds first. Frames over 250 ms went from 16 to 0 with 30 cave layers loaded, and the bounds check returned the same nodes as the game's own search.
- **Cave scans stalled behind overworld updates**, freezing the server for 2.3 to 11.8 s. Holding a new layer's scan for up to 10 s keeps updates on their own thread, at the cost of a longer wait for the first player into a brand new layer.
- **A stock bug in cave wipes.** A wipe landing on a layer scan throws in `SpawnManager.DestroyChildPrefabs`, leaving the join lock on and the scan's lock held (no creature paths, no new graphs) until restart.
- **Creatures that stop forever** when a wander path request throws inside the path callback and the request flag is never cleared.

On one busy community server, verified live, these cuts together took 16 to 19 players from 43.2 fps to 69.2 fps, the p99 frame from 132 ms to 55 ms, and frames over 1 s per hour from 16.6 to 0. That was not a fair comparison (the run without the cuts had been up far longer). Crashes also rose with the cuts switched on, from about one per 13 to 16 hours to one per 1.8 hours, with no mechanism found and no fair control. Treat cuts like these as unproven for stability until a fair comparison clears them. See server performance (see `hosting/server-performance.md`).

> **Trap: Two pathfinding mods on one server**
>
> **Cause.** Mods that fix pathfinding and cave generation patch the same sites (`UpdateAreaPost`, `GetNearest`, flood fill, the scan iterator, graph generation). Two of them stack unpredictably.
>
> **Rule.** Run one pathfinding and cave mod at a time. [ATT-Optimizations](https://github.com/calebv2/ATT-Optimizations) is a public mod that patches these sites; do not run a second mod with the same cuts beside it.
>
> **Check.** List every loaded mod's Harmony patches on those methods before a busy evening.

## Crashes are a separate problem

The same busy server suffered native crashes. Of 23 faults in `UnityPlayer.dll`, 21 were inside PhysX, most of them in the broad phase (`internalABP::boxPruningKernel`) on a job worker while the main thread was in `PhysicsManager::Simulate`. NaN bodies were recorded entering physics but a server ran 49 to 50 minutes with them without crashing, so NaN is not the trigger. Neighbouring Unity bugs were fixed only in later Unity versions than the game uses. Changing the broad phase type (a project data file, on the server only) is a possible idea that has not been tried, and it would not touch the faults outside the broad phase. The cause is unknown. More cores would not help here either: the crash is inside the threading PhysX already does.

## Verdict

Not possible as asked. The engine objects the game runs on are main-thread only, and the work that can be parallel already is. A drop as large as 36x points to a specific cost, and the costs found so far (graph limits, blocking scans, whole-map re-cuts, wipe and wander bugs, another mod's per-frame scan) are each fixable on the main thread. Measure first, then cut the named cost.


---

# Mixed servers and any-connect crafting

File: `history/studies/mixed-and-any-connect.md`

Two studies on relaxing what the game enforces.

Both studies on this page asked whether a rule could be relaxed. The first asked whether players without a large two-sided mod could share a server with players who have it. The second asked whether a builder could join any crafting part to any slot. Both were answered from the decompiled game, and neither was built. They end on the same point: the server is the authority, so relaxing a rule always needs a server half, and the cost is in everything the stock client does with data it does not recognise.

Everything below is research only unless a line says otherwise. If you are designing a two-sided mod, read Designing a two-sided mod (see `server/two-sided-mods.md`) first. The magic and large systems section has its own page on mixed servers (see `systems/magic/mixed-servers.md`).

## Study 1: modded and unmodded players on one server

### The question

Take a client and server mod that adds player stats, a page collection, brewed liquids and its own message type. The simplest policy is a join gate: the server refuses any connection that has not announced the mod within a few seconds, so the server is modded only. The study asked what would happen if the gate let two other kinds of player in:

- PC players on the launcher who run [TavernLib](https://github.com/ModdingTavern/TavernLib) but not the mod.
- Quest players on the community Quest build, who join [TavernLib](https://github.com/ModdingTavern/TavernLib) servers but cannot run a PC mod.

The answer was worked out piece by piece from decompiled types. Nothing was run.

### What a stock client does with each piece

| Piece | What a client without the mod does | Verdict |
|---|---|---|
| Player stats (full sync) | Reads its own 20 stats and stops; the message is length framed, so the rest is skipped cleanly | No crash |
| Player stats (single stat updates) | Throws on a stat index past its own, the exception is caught, one error line is logged | No crash, log spam |
| A custom page collection | Logs `Missing hash <hash> for type PageCollection`, the collection is null, the book shows no flair; opening it throws a null reference inside `SetDisplay` (caught) | Cosmetic |
| The mod's own message type | Never receives it, if the server sends only to peers that announced the mod | Safe |
| Custom liquids | Sees a null liquid: blank pot or bottle, error spam | Cosmetic breakage |
| Pages, loot, spawned objects and buffs built from vanilla prefabs, hashes and stats | Rendered normally | Safe |
| Effects cast on a player without the mod | Effects land on the server; that player sees no visuals | Policy decision |

On Quest the result is the same as on PC, but each caught exception costs more on IL2CPP.

### Why the stats behave that way

A mod that adds stats to every player puts them at indices 20 and up, after the game's own. `StatManager.SyncFull` writes `definitionApplications.Count` stats, which on a modded server is more than a stock client expects. The stock reader reads its own 20 and stops, and because the message is length framed nothing after it is misread. That part is harmless.

`StatManager.SyncSingleStat` writes a single stat by index. When the index is past the game's own, the stock side throws. `HandleMessage` catches it and logs an error line, so the client survives. The cost is volume: the update goes to everyone in chunk range of the player, and a stat that regenerates ticks for every player, modded or not. Each regenerating player produces about one error line per second on every stock client nearby.

### Send your own messages only to peers that announced the mod

A stock client never announces the mod, so a server that sends its own message type only to connections that have announced it never hands a stock client a frame it cannot read. Any two-sided mod should follow the same rule: the client announces itself first, and the server speaks only to connections that did.

### Registered definitions are the real breakage

Custom liquids registered as real `LiquidDefinition` entries on both sides of a modded install break on a stock client: it resolves the liquid hash against its own registry, finds nothing and draws an empty container. This is the general rule for every 16-bit hash the client resolves locally (skills, tree slots, prefabs, liquids, page collections, cosmetics): a custom hash is only safe where every client has the mod. A custom skill shrine shows the same thing. Each orb syncs only `(pathIndex, slotHash)` and the client re-resolves it against its own `treeMap`, so a vanilla client at the shrine sees blank orbs and logs `Orb received unknow slot for tree`. A vanilla-visible stand-in (the server arranging spawnable effect prefabs in a ring) was considered and rejected.

Things a mod makes out of vanilla prefabs and vanilla hashes (pages, loot, spawned objects, buffs on the game's own stats) need nothing on the client and are safe. See What a server can and cannot add (see `systems/custom-content-limits.md`) for the full set of by-value channels.

### What a mixed mode would take

1. Soften the join gate so a connection that has not announced the mod is let in and marked unproven. Small.
2. Send custom stats only to the player who owns them: a Harmony patch on `StatManager.SyncStat`, and skip regeneration of custom stats for unproven players. This is the main piece, and it removes the log spam.
3. Either carry liquids by value (a vanilla liquid with a tint, so the stock client draws something) or accept blank bottles.
4. Decide a harm policy: effects on players without the mod are opt-in, or harmful effects skip them.
5. Test with one launcher PC without the mod and one Quest headset.

It is a modest job.

> **Note: A client with no TavernLib**
>
> The study concerns clients that can already join a [TavernLib](https://github.com/ModdingTavern/TavernLib) server. A client without [TavernLib](https://github.com/ModdingTavern/TavernLib) cannot join a [TavernLib](https://github.com/ModdingTavern/TavernLib) server at all, whatever a mod's gate allows. The community Quest build uses [TavernLib](https://github.com/ModdingTavern/TavernLib)'s message format, which is why Quest players count here. So "unmodded" means "without this mod", not "without anything".

> **Rule: Declare what clients a mod needs**
>
> Public mods should say, per server, which clients they accept: any client, or modded clients only, with any as the default. A mod that accepts any client must keep custom hashes away from stock clients and send its own messages only to proven peers.

### Verdict

Possible with work, research only. The stock client does not crash on anything such a mod sends, but it logs errors at a steady rate and draws blank containers. Per-owner stat sync and by-value liquids would make a mixed server clean.

## Study 2: connect any crafting part to any slot

### The question

Could a client mod let a builder join any piece to any piece by hand, for example to compose odd structures and export them as spawn strings? This was read from the game's call index. Nothing was built.

### How a crafting connection is checked

A crafting part offers `JointInsert` pieces that fit into `JointSlot`s on other parts. The type check is `JointSlot.Supports(insertType)`. It is called in only two live places:

- `CraftingOptions.CompilePossibilities`, on the client. It decides which slots glow while you hold two parts together.
- `CraftingPart.CraftWithSlot`, on the server, reached from the network handler `CraftingPart.AttemptCraft(IPlayer, Stream, uint)`.

`JointSlot.TryConnect`, which makes the connection, never checks the type itself. Its other two callers skip the check as well:

- `SyncInsert`, which every client runs when it applies a connection the server made.
- `FindExisting`, which runs on save load.

So the server's `CraftWithSlot` is the only gate that matters. Once the server has connected an odd pair, stock PC and stock Quest clients both display it, and the save keeps it across restarts.

> **Dead end: A client-only connect-anything mod**
>
> Patching `Supports` on the client only changes which slots glow. When the player lets go, the server runs its own `Supports` inside `CraftWithSlot` and refuses. Use the server design below.

### The design that would work

- On the server, a prefix on `CraftingPart.AttemptCraft(IPlayer, Stream, uint)` checks the sender. If the sender holds a builder role (through the [TavernLib roles API](https://github.com/ModdingTavern/TavernLib)), it sets a flag for the duration of the call.
- A postfix on `JointSlot.Supports` returns `true` while that flag is set.
- On the client, a postfix on `Supports` returns `true` while the player has build mode on, so the slots glow.
- Nail building goes through a different handler (`ConfirmationCraftingPart.SyncAttemptCraft(IPlayer, Stream, uint)` and `ConfirmationCraft`) and needs the same flag.

Because `SyncInsert` and `FindExisting` never check the type, nothing else needs patching: the result reaches every client and survives a reload.

### Limits

- Only parts that connect through a `JointInsert` into a `JointSlot` are covered. Rocks, coins and potions dock through `PickupDock` and its `CheckAllowed` test, which is a separate path and would be a second phase.
- The angle of a connection is not saved. `CalculateConnectedRotation` recomputes it on every load, so a free, hand-held angle would snap back to the computed one after a reload.

### The defensive side

The server receives every grab and craft request from a client and must check it, with a server-side check on distance and on what the player may craft. Server trust (see `hosting/server-trust.md`) covers which client messages a server must check.

### Verdict

Possible as a client and server mod, research only. The server half is three small patches gated by a role; the client half only makes slots glow. A client-only version cannot work while the server checks crafting, and the server should keep checking it.

## What the two studies share

- The server decides. A rule the server enforces cannot be relaxed from the client, and a server-side relaxation reaches stock clients only if the client has nothing to resolve locally.
- Read the call sites, not the declaration. Both verdicts came from finding every live caller of one method (`Supports`, `SyncSingleStat`) and asking which side runs it. Reverse engineering the game (see `setup/reverse-engineering.md`) describes the method.
- What a stock client does with unknown data is the cost. Length-framed messages fail cleanly, single-index updates throw, unknown hashes draw blanks. Check each before you let unmodded players in.


---

# Client libraries, shared channels and hot loading

File: `history/studies/client-apis-and-dev-links.md`

What the game allows for a Quest library that server mods drive, a shared message channel, server-described scenes and hot-loaded builds.

Four designs that would make the client side of modding cheaper were studied in late 2026, and none is built: a Quest library that server mods drive, a shared message channel with a join handshake, a client mod that renders what a server's scene file says, and hot-loading a new build into a running game. Three of them stack: a shared channel is the natural base layer, a server-driven Quest library rides on it, and server-described scenes would be one of that library's channels. For each the page gives the need, what the game allows, what blocks it and the traps.

The facts come from decompile reads and from pieces that public mods have already proven, and each claim says which.

## A Quest library that server mods drive

Research only.

### The need

A server-only mod reaches stock Quest players only through what the stock client already understands: messages, info boards, pictogram pages, liquid tint, vanilla prefabs (see What a server can and cannot add (see `systems/custom-content-limits.md`)). Anything visual beyond that needs a Quest client mod, and every Quest client mod is a full port (see Porting PC mods to Quest (see `porting/index.md`)). The question was whether one Quest mod, installed on every headset, could act as a library so that server mods draw on headsets and add custom items without each needing its own port.

### Verdict

Possible. No known wall. The limit is what a server can say as data: drawing, recolouring, labels, sounds, effects and, after a spike, custom items. New client behaviour (input handling, custom physics, new UI logic) still needs headset code.

### Pieces already proven on a headset

These were verified live by public Quest mods:

- Custom message types with `connection.SetHandler` and `connection.Send` through the interop proxies (TavernEssentials Quest social on type 35, QuestVoice on 30, Hydrate or Diedrate Quest on 40, and the [TavernLib roles API](https://github.com/ModdingTavern/TavernLib)'s type 32, which TavernEssentials Quest reads).
- Multi-frame messages with message, sequence and final-frame reassembly (the Quest [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) wire code).
- A join-time mod mark appended in `RequestJoinMessage.Serialize`, with a server join step that refuses readably with its own `RequestJoinResponse` code 1000 ([QuestForest](https://github.com/Nyx12012/QuestForest)).
- Building objects from data: `new GameObject`, `AddComponent(type)`, `JsonUtility.FromJsonInternal`; 1513 pieces built in 472 ms.
- Copying a shipped object with `Object.Instantiate` (a board).
- `new Il2CppStructArray<float>`.
- The `Township Tale/Cheap/SimpleStandard` material.
- A required package on the Download board, which every headset installs.

More has since run on a headset: adding to `prefabMap` and the item registry through the proxy, a spoon copy as a template, a runtime `Mesh` and `Texture2D`, arrays made with `Il2CppSystem.Array.CreateInstance`, the server speaking first, and unregistering on leave. See Armor on Quest (see `porting/case-studies/armor.md`).

Present in the Quest build's code but never called from a mod: `AssetBundle.LoadFromFile(string)` and `LoadAsset(string, Type)`, `Mesh..ctor()` with `set_vertices`, `set_normals`, `set_uv`, `set_triangles` and `RecalculateNormals`, `Texture2D..ctor(w, h)`, `ImageConversion.LoadImage`, and the Quest `PrefabManager.prefabMap` (a static `Dictionary<uint, NetworkPrefab>`).

### How such a library fits together

A Quest DLL installed on every headset, one message type, a hello carrying its version and the verbs it knows, a closed verb list, and an asset cache per server. Server mods reference a small server API and stay server only. A PC half with the same verbs would let the same server mod draw for PC players too, so the wire is best decided with both platforms in mind.

Take one message number and carry a channel id (a hash of `author.mod`) inside each frame, because `SetHandler` overwrites: two mods on one number cannot be installed together.

At join, the headset appends its library version to the join request, the trick [QuestForest](https://github.com/Nyx12012/QuestForest) uses. The server's join step then knows, before the player spawns, whether the library is there and which verbs it has. A server mod that needs a verb either refuses readably or skips the visual for that player.

### What is within reach

From proven pieces:

- A client-only object, a copy of a shipped prefab by hash or a GLB model, at a point or attached to an entity, a player or a hand; move, scale, hide, destroy, time out.
- Recolour and retexture: colour, emission, a texture, on the library's own objects or on a named entity's renderers.
- Floating text through the game's `TextRenderer`.
- A shipped particle effect, light or sound at a point.
- Loading-screen text during the join (this already works for every client through the join step).

Spike first:

- Custom items: clone a shipped template (spoon `23950`, Rusty Hammer `36126`, Short Sword `38566`, Kunai `32002`), swap the look, register under the item's number before the world syncs. Headsets have no folder a player fills with content, so the item data has to arrive from the server.
- Per-entity looks that survive a chunk unload and reload.
- Events from the headset to the server: a button, a gesture, what the player points at.

Not data: new client behaviour. That stays headset code, added as plugins that bring new verbs, so a port shrinks to its client-only piece.

### Assets

Two routes, kept apart on purpose:

- From the server: GLB and PNG files over the game's own file fetch on port 1761 (`/cache`, through `ServerCacheManager.EnsureDownloadedToClient`), parsed by a size-capped reader in the library. Scene caches reach headsets this way live; a mod's own file through it is a decompile verdict only.
- As an installed mod: anything heavier. Quest mod packages carry `Mods/*.dll` only, up to 64 MiB, so such assets ride inside a DLL as resources.

Unity asset bundles never come from servers. A bundle needs a Unity 2020.3.23 Android build, and Unity's loader running on a file from an arbitrary server is a crash risk.

> **Trap: Raw images from a server**
>
> **Cause.** A PNG or JPG handed straight to the native decoder trusts the file's own size and format.
>
> **Rule.** Bake textures to a capped raw format on the way in, and cap bytes per server.
>
> **Check.** Feed the reader an oversized and a truncated file and confirm it refuses both without calling the decoder.

### What blocks it, and what it must never do

The two traps that shape the design:

- Never `new` a game type or an `Il2CppReferenceArray` from a Quest mod: the game exits natively. A PC registration such as `AddToPrefabMap(new NetworkPrefab[] { np })` cannot be copied; on Quest, set `prefabMap[hash]` through the proxy. See IL2CPP rules (see `quest/il2cpp-rules.md`).
- The built-in `Standard` shader draws black at the Quest's LOD 250. Use `SimpleStandard`. See Assets on Quest (see `quest/assets-on-quest.md`).

Still never run on a headset: a GLB built with `ImageConversion.LoadImage`, a tight grip on a clone (a grip mismatch between client and server makes the server refuse every grab, and free grab on both sides is the form that has run), the Hammer, Sword and Kunai templates, and a mod's own file over `/cache`.

> **Rule: Never run code a server sends**
>
> No DLL from a server, no reflection by a name the server picks, no `AddComponent` of a type the server names. That would be remote code on every headset that joins. Verbs are a closed list. Weapons would ship their behaviour inside the library and the server would send only a data block. Also never trust sizes or counts (cap bytes per server, objects per player, messages per second), and expect nothing from unmodded clients: a capability check at join lets a server mod skip them.

## A shared mod channel and join handshake

Research only.

### The need

Message numbers and join checks are the two things every two-sided mod reinvents. `SetHandler` overwrites, so when two mods claim one number, one of them is silently dead. [TavernVoice](https://github.com/Nyx12012/TavernVoice) and QuestVoice share `36` on purpose (one protocol), Hydrate or Diedrate Quest uses `40`, and libraries claim ranges of their own ([TabletUILib](https://github.com/SmoothieBrain/TabletUILib) uses 180 to 183). Many mods also hand-roll their own `AddConnectionStep` join hold or modded-client check ([ArmorRestored](https://github.com/Nyx12012/ArmorRestored), [QuestForest](https://github.com/Nyx12012/QuestForest), [QuestOverworld](https://github.com/Nyx12012/QuestOverworld), [QuestPCContent](https://github.com/Nyx12012/QuestPCContent) and [TavernAnti](https://github.com/Nyx12012/TavernAnti) among them). Picking and checking numbers is a chore of its own; see the message number registry (see `reference/message-numbers.md`).

### The design

- One message number, on a gap in the stock message enum, with named channels inside (`<author>.<mod>`) and a version per channel.
- A join step that reports each client's mods, versions and platform to the server before the player spawns.
- A server policy per channel: require, optional or refuse.
- Send, broadcast and to-server helpers, with chunking for large payloads.
- An optional fallback to a mod's own number when the library is absent, so a mod can depend on it softly.

It has to be standalone for PC (Mono, net35) and Quest (IL2CPP), not part of [TavernLib](https://github.com/ModdingTavern/TavernLib), because [TavernLib](https://github.com/ModdingTavern/TavernLib) does not run on headsets.

### What the join step must get right

These rules come from the join hold that existing mods already use (`ServerHandler.AddConnectionStep`). They were read from the decompile; [QuestForest](https://github.com/Nyx12012/QuestForest)'s join step uses the hold live:

- Steps run per joining connection before spawn. The client loads no scene until they end, and progress text reaches any client's loading screen (the first line shows only after 2 seconds).
- A throwing step refuses the join. A game-side refusal reaches the client as code 33 (JoinAccepted) with the fixed line "Successfully connected to server." and the client retries 24 times, 5 seconds apart.
- To refuse readably, send your own `RequestJoinResponse` (false, false, code 0, your text), then throw. A step that returns after "refusing" lets the player in.

See The join path and server config (see `hosting/join-path-and-config.md`).

> **Trap: Two mods on one message number**
>
> **Cause.** `connection.SetHandler` replaces any earlier handler for the same type, without a warning.
>
> **Rule.** Pick a number on a stock enum gap that nobody else has claimed, or carry your traffic as a channel inside a shared number.
>
> **Check.** With both mods installed, send a frame for each and confirm both handlers fire.

## Server-described scenes

Research only, no spike.

### The need

Server owners who want a custom map on Quest today have to hand out a client mod written for that map: hiding part of the world or changing it as chunks stream in is client code. The idea is a single client mod on PC and Quest that renders or hides whatever the server's scene file says.

### The design

- The server sends its scene file in a join step (the [QuestForest](https://github.com/Nyx12012/QuestForest) `AddConnectionStep` approach, before the loading screen drops).
- The client applies it at scene load and again on every chunk stream-in, through a postfix on `ChunkPrefabPointer.LoadAndUnload`.
- The server applies the same list to its own colliders. A hide that only the client applies leaves invisible walls; one that only the server applies makes items fall through the floor.
- Closed verb list only, never code from a server: hide a box or a scene path, move the spawn, place a static copy of a shipped prefab (renderer and collider children only, no `NetworkEntity`, so no sync and no save cost), later meshes over `/cache`, time lock, step height.

> **Quest: Key hides on boxes or paths, never on streamed GUIDs**
>
> The Quest loads each chunk's `androidNormalPointer`, and the GUIDs differ from the PC's. A hide keyed on a GUID would miss on one platform. Key hides on world-space boxes or scene paths.

### What blocks it

- Terrain cannot be reshaped. Hiding a whole terrain piece is unverified.
- Scene `NetworkEntity`s can be moved but not hidden.
- Unmodded clients see the stock world, so the server must refuse them (the [QuestForest](https://github.com/Nyx12012/QuestForest) join mark).
- A tutorial-island base on Quest is out of reach: the Tutorial scene ships in the Quest build but is never loaded on a headset, so a Quest map starts from the Quest overworld plus hides.

Verdict: possible with a client mod, and judged doable. See Worlds and scenes (see `systems/worlds-and-scenes.md`) and Caves, domains and custom worlds (see `systems/caves-domains-islands.md`).

## Hot-loading a build into a running game

Research only.

### The need

A developer plays in VR on a local dev server while the PC side watches the event feed and logs, takes screenshots of what the player sees, and loads a new build without restarting. The console already gives most of the watching: the event feed through `websocket subscribe`, the native `select tostring` capture, `spawn string-raw`, and `player message` to put text in front of the player.

### Settled from code

- `Assembly.Load(byte[])` works in this Mono; [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) does it in game.
- A second byte load of an assembly with the same name is a second copy, and name lookups bind to the first. Give each hot-loaded build a unique assembly name and namespace.
- [HarmonyX](https://github.com/BepInEx/HarmonyX) 2.10.2 unpatches by id with the static `Harmony.UnpatchID(id)` or with `UnpatchSelf()`. `UnpatchAll(string)` is marked `[Obsolete(..., true)]`, so using it is a compile error.
- Screenshots: in VR the game already renders a non-stereo `Overview Camera` every frame beside the eye camera. A new camera with `stereoTargetEye` set to none, rendering into a `RenderTexture` and saved with `EncodeToPNG`, has the same shape. Never copy the eye camera, and do not use `Camera.main`.
- A server-side loader that accepts new builds is remote code on the server: keep it behind a token and an enable file, and off by default.

```csharp
var id = "mymod.build" + buildNumber;
var harmony = new Harmony(id);
harmony.PatchAll(loadedAssembly);

Harmony.UnpatchID(id);
```

## What the four have in common

- A closed verb list. A server or a tool says what to do as data, and the client code decides how. No design here runs code the server chose.
- One channel, many users. Each design that touches the wire ends up asking for a shared number with channels inside, which is why a shared channel is the base layer.
- The join step as the place to learn about a client. Every design checks the client's version and capabilities before spawn, and refuses readably or degrades when they are missing.


---

# Ideas backlog

File: `history/studies/ideas-backlog.md`

Everything else that was thought through and not built.

Ideas that were studied, sized or brainstormed and then parked, each with the finding that matters and a verdict. The larger studies have their own pages: custom models and textures (see `history/studies/custom-models-and-textures.md`), a modpack-scale overhaul (see `history/studies/overhaul-modpack.md`), a multicore server (see `history/studies/server-multicore.md`), mixed servers and any-connect crafting (see `history/studies/mixed-and-any-connect.md`) and client libraries, shared channels and hot loading (see `history/studies/client-apis-and-dev-links.md`).

Verdict words used here: possible (server only, stock PC and Quest clients fine), possible with a client mod, hard wall, not worth it. Unless a section says verified, the finding is research only: read from the decompiled game or the shipped data, not run.

## Quick verdict index

| Idea | Verdict | Mechanism in one line |
|---|---|---|
| New skill or tree slot that stock clients see | Hard wall | the client resolves the 16-bit skill and slot hash itself; blank orb or NRE |
| Server-side XP, an extra bought-skill slot per player | Possible | `IsSlotAvailable` postfix, `GainExperience` prefix |
| Enable the Cooking or Chiseling tree server only | Not worth it | the stream misaligns at Level Stones |
| New deck (workbench) recipe | Client mod | the project stream reads the recipe by 16-bit hash; stock clients throw |
| New stew or custom drink | Possible | by-value `LiquidData`; the effect through a vanilla tag and a server hook |
| Dye with stews through `LiquidDefinition` recipes | Not worth it as is | recipes that match only a `LiquidDefinition` miss stews; `Liquid` is null for custom content |
| A grade or stat per item that persists, no new hash | Possible | the `ForgedPoint.progress` float as carrier; clients cannot display it |
| Teleport portals for stock Quest players | Possible | server tick segment test plus `ForceTeleportTo`; the black trial pad is native |
| Touch buttons that name the toucher | Possible | `HandHoverPoint.Activated` |
| Free text on a board for stock clients | Possible, shared text only | Info Board file plus `ForceRefresh`; per-player text unproven |
| Mailed rewards, XP weekends, holidays | Possible | `trade post-string`, `ServerSettings.XPX`, festivity date rewrite |
| New cave layout per run, or re-seed one layer | Hard wall | one global seed and layer index on both ends; only `WipeCaves` re-rolls |
| A server mod that dials out to a hosted service | Possible | TLS 1.2 with a hand-rolled WebSocket over `SslStream` |

## Server-only features for stock clients

Studied in November 2026 under one rule: the mod runs on the server only, nothing needs installing on a headset, and everything travels through the game's own channels. What works is anything the server owns (teleports, spawns, entity replacement, stats and buffs, docks, the economy, the mailbox) and the native displays (`PlayerCommunicationManager.SendMessageToPlayer`, Info Board text, pictogram pages). What does not: new models or textures, wheel bubbles, tablet pages, any custom message type. Most claims were settled from code, not run, and none is verified live on a headset.

- **Black trial pad as a teleporter.** `MRK_TeleporterOut` (`49418`) is a `TeleporterPlatform` with a 2.0 s ring. Its `finished` event runs `EventAtPosition.CallEvent` and `TeleportationPoint.TeleportPlayer`, and the stepping client moves itself to the saved target, synced on spawn. No server code runs, and there is no fade or chunk wait. An unwired `LogicVector3Receiver` throws, the `NetworkEntity` catches it and logs one line per spawn or load, and the target is kept. Never reuse a receiver id copied from a mines pad: a live id overwrites the target on every load. A pad placed with `spawn string-raw` needs the string's trailing comma (`GetFromString` parses one token fewer than it splits). Possible.
- **Touch stone as a button.** Prefab `1002` is a `HandHoverPoint`. It builds hold strength from the synced hand (about 1 s), only the server calls `Activate`, and `HandHoverPoint.Activated` is an `event Action<IPlayer>` that names the toucher. The logic value latches: `UpdateValue` returns early on an equal value, so polling `GetData` misses later touches. A postfix on `UpdateValue` sees every call, and writing `false` re-arms it. Copies with the same logic id share one value: a spawn does not remap the id, so every copy of a string that carries a hand-picked id such as `7774` fires together (a code read). Possible.
- **`ForceTeleportTo` is the portal call.** It is the only stock path with a chunk-load wait (black, locked, no gravity until loaded, then a fade in). The client silently drops a second request within 2 s. `ServerForcePosition` writes only the server's copy, which the owning client ignores.
- **Walk-through portal detection.** A 5 to 10 Hz tick tests the segment from the last position to this one against the doorway rectangle. A walk moves 0.3 to 0.5 m per tick and a teleport-locomotion hop skips a thin box, and the segment gives direction, so one-way doors are free. Land 1 to 1.5 m past the exit facing out, with a cooldown over 2 s. Guard the destination: not the origin, no NaN, and `LocationChunkHelper.GetBestContaining(to)` not null (a teleport to 0,0,0 once left a player with no hands). Use the feet, not the head. Let staff author portals in the world and keep positions in a JSON file, never entity ids.
- **Dead as portal looks.** The tower spirit doorway `19296` has no renderers (the arch is non-network static content baked into a chunk), its trigger is client only (layer 28 hits only the local head collider), walking ignores `isOneWayDoor` and `CanEnter`/`CanExit` never read `playerUnlock`. The cosmetics pad `60372` is a `TeleporterPlatform` whose `finished` calls `PlayingToCustomizationTransition`; the client fades to black first, so a server redirect can leave a black screen. Hard wall for both. Names to search by: the doorway's arch is `Spirit Mode Doorway Visuals` (not a network prefab, baked into chunk 18-5's static content, and the doorway's `size` sets only its collider); the pad is `Teleporter To Customization`, and the transition's entry point is the public static `PlayingToCustomizationTransition.ExternalTrigger(IPlayer)`. Redirecting players on the client works instead, with prefixes on `FromPlayingToCustomization.ReturnToCustomization` and `TeleportationPoint.Attempt` that return early when `Application.isBatchMode`. Keep the destinations inside x and z of plus or minus 2048 and y 0 to 1000; the risk is a spawned floor that has not streamed in yet.
- **Kill attribution.** `ObjectKilled.killerPlayer` is filled for melee, arrows, thrown weapons and explosives the player last held, on the first impact only, and is null for fire, poison, falls, area effects, particles and bounces.
- **Build on demand buys nothing.** Empty plot chunks already unload on the server (entities saved and destroyed, no tick, sync or physics). Plots stay inside x and z of plus or minus 2048.
- **Pouches and mail.** Spawn a pouch with `SpawnHelper.SpawnPouchOrPickup(Item, count, ...)`; a deposited pouch reads as `dockedType` plus `QuantityStored`. `trade post` and `trade post-string` have no limits and work offline.
- **Identity for plots and storage.** Key ownership on the connection's identity, `player.ConnectionToRemotePlayer.UserInfo`, not on anything the client reports. Run a join guard set to refuse (the join guard of [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials), `joinguard_mode=refuse`), because stock [TavernLib](https://github.com/ModdingTavern/TavernLib) does not check that a join's id belongs to its token. See Players, connections and identity (see `server/players-and-identity.md`).
- **Cheap wins.** XP weekends are the native `ServerSettings.XPX` (and per path) set at runtime, not saved. The real population command is `global-population set-size` (one growth roll per call, never despawns). Every non-pouch dock calls `GameTaskManager.ActionExecuted` with the player, count, item and container type, a native deed hook. Fireworks need save data loaded before `InitializeAsServer` starts the fuse, or a call to `Fuse.TryLight()`. `SentGift.Setup(...)` before the box is chunked authors a gift box, but `Spawn()` needs `PostBoxSenderManager.instance`, which is null on a scene without one, and then nothing spawns. `spawn population <player> <def>` needs a player and ground under them. Trial events take players and a trial key only, and `IsComplete` has an off-by-one bug. The prefabs these features use all ship on Quest (network prefabs live in the OBB's `assets/bin/Data`, not in the Addressables catalog), but the Quest overworld is a different scene, so author coordinates per server.

Virtual storage for housing moves an item out of the world into a per-player JSON file keyed on the login: identical items as type and count, returned as a native pouch; stateful items as save strings. Write the record before destroying on deposit, and mark the chest open before filling it, never both. A player market is not worth building, because trade decks already exist. Cost rules for server-only features: pouches for stacks, small spaced templates (starter houses under about 50 objects), time-sliced spawning, numbers instead of objects, text instead of builds, one shared 5 to 10 Hz tick that checks only each player's current chunk, caps everywhere. See Containers, fixtures and teleporters (see `systems/containers-and-fixtures.md`).

## Probes for server-only content

In November 2026 the building blocks of modpack-style server-only content (pocket realms, waystones, an item bank, machine boxes, custom stews and the like) were probed before any of it was designed. Constraints: stock launcher, stock [TavernLib](https://github.com/ModdingTavern/TavernLib), a clean client must work, and uninstalling must leave saves valid with no unresolvable hashes.

The probes ran as a throwaway server mod on a local test server against a stock client, so every green or amber result is also a clean-client result. The results below are verified on a local test server unless they say static.

| Probe | Result |
|---|---|
| Domain round trip | Amber. `CreateDomainForPlayer` makes Domain `22752` at (0, -200, slot x 400) with no children and no collider; the native exit always works but items gained inside are lost |
| Loot carried out of a Domain | Green, reshaped: capture items as save strings before the exit, respawn after |
| Domain on disconnect | Amber: the server holds a killed client about 2 minutes; with no handler the Domain leaks until restart; a handler that destroys the body, removes the save blocker and calls `DestroyDomain` works |
| Creature health and stats | Amber: `MaxHealth = m; Health = m;` then `ForceServerUpdate()` on the `health` stat, with m at most 127 because stat bounds serialize in 0 to 127 |
| Creature-to-creature aggro | Amber: `AddTarget` returns true but a player target wins; copying the player's senses onto the target works |
| Creature death with killer | Green: `HealthObject.Killed` carries `ImpactHitWithTool` with wielder and tool |
| Ore hit and bonus ore | Green: a bonus Copper Ore (`2484`) spawns at the hit point |
| Eat signal | Green 5 of 5: `EdibleObject.FinishedEating` plus polling each player's `Eater` |
| Runtime logic link | Green with the fix `receiver.Sender.Manager = sender.LogicManager` before `AttemptLink`; persists over restart |
| Waystones | Green: `LocomotionController.MoveToAndFace` moves a stock client; a lone tower node does nothing |
| Native enchantments as affixes | Red: the game holds one enchantment (Hebios Quick Draw `52326`) and runtime enchants are not reloaded |
| Custom smelting recipe | Amber: inputs are item hashes (Copper Ore item `42614`, not prefab `2484`); append to `defaultUpgrades` (`35404`) and re-add every boot |
| Wave runner | Amber: 30 creatures alive held a flat 11.3 ms frame; AI about 0.2 ms per second for 22 agents |
| Machine box throughput | Amber: up to 1200 spawns a minute, about 0.6 ms a spawn; cap live output (suggested 120 a minute per box, 600 a minute and 250 live per server) |
| Item bank via save strings | Amber: 3 of 3 restored after a restart; strings come back slightly longer with fresh ids |
| Clean client | Amber: a server-only [CookingLib](https://github.com/Nyx12012/CookingLib) 0.3.0 stew cooked in a stock pot and rendered on the stock client |
| Uninstall | Amber: with the probe mod and the cooking library removed the server starts, a stock client joins, nothing logs an error; reinstalling resolves the link and keeps the board text and bank file |

The Domain finding was explained afterwards: movement is client authoritative, and the client's `SmoothLocomotion.CheckForInfiniteFall` finds nothing standable under y -200 and sends the body back to `LastSafePosition`. A client-side standable collider at the spawn fixes it, and a Ground-layer floor held a stock-moved player indefinitely on a local test server. Static reads added more: `Domain` is a registered, spawnable prefab and a `DomainController` sits in the game scene; a new `SmelterUpgrades` entry is never enumerated, so only appending to an existing one works; timed modifiers (`ApplyTimedModifier`) survive relog and restart and keep counting down offline; only a multiplier raises max health. Info Boards were a trap of their own: a spawned board's default identifier is `welcome`, so every spawned board shares one text file until the mod sets its own id, and a spawned board showed text written with `settings infoboard` only after a restart, never live. The probing method is on Runtime probes (see `setup/runtime-probes.md`), and Domains are on Caves, domains and custom worlds (see `systems/caves-domains-islands.md`).

## Crafting research pass

An October 2026 pass over the deck, chisel, cooking, pages and other stations, all decompile based, with 41 ranked ideas.

- **Server only:** new stews; new `EffectDefinition` instances on foods, stews and custom liquids; `EdibleObject.consumptionEffects` edits; roast chain retargets (`Cookable.cookedVersion` and `burntVersion`); chisel recipes that output vanilla prefabs; deck timing and result variants through a `SpawnResult` prefix; page unlocks with `GlobalPagesManager.AddPage`; repair-box recipes; `LootTable` appends; drawn pages; a lectern book with a vanilla cover.
- **Needs modded clients:** any new deck recipe (stock clients near the deck throw), pages for new recipes, new items, custom covers and glyphs, new `JointSlot` fits, new moulds, a visible Cooking skill.
- **Traps found:** the deck holds one recipe per result (`MapResults` is a lazy `Dictionary.Add`, so a second recipe for a result throws and breaks decrafting for later recipes); a near miss on the chisel runs an inverted lottery; more than 3 effects on a food or stew throws on the server when its page unlocks; `Fire.ConsumeFuel` is off by one, so charred wedges and coal ash are never made; the Recycler throws on Tin, Brass and Aluminium.

Top ideas were all server side: blueprint bounties, forgiving carving, rope and cloth repair boxes, town builder orders, cauldron fixes, new compotes and roasts, a charcoal chain fix and a recall broth. Details are on Crafting and recipes (see `systems/crafting-and-recipes.md`) and Cooking internals (see `systems/cooking.md`).

## Dyeing with stews

Dyeing is done with a server postfix on `LiquidContainerTrigger.OnTriggerEnter` that looks up a dye recipe by item prefab, the item's `PhysicalMaterialPart` material and `content.Liquid.Hash`, then calls `SetMaterial(output)`. Recipes keyed only on a `LiquidDefinition` number cannot match a stew, because `Liquid` is null for custom content, and a postfix that reads `content.Liquid.Hash` without a null check throws when a dyeable item touches a stew or an empty container.

Two routes: register new `LiquidDefinition`s on both sides (fine when every client runs the mod, breaks stock clients), or match on `LiquidData` tint or look when `Liquid` is null, which lets stews dye with no new numbers. Research only.

## Skills revamp

An October 2026 read of how skills run. Skill logic is server side: a held pickup gets a handler, each unlocked skill gets an input method from its gesture structure, and a hit ends in a skill message sent to chunks. Clients only play effects from their own copy of the skill asset, so sound and effect changes are client mods. The message carries the skill hash in 16 bits, so a brand-new skill needs the mod on every client in the chunk. There are 8 gesture types and 29 skill code types, and the gesture assets are shared, so editing one edits every skill that uses it.

An untested idea came out of it: the server sends a vanilla skill's message (Power Hit, for example) to replay its glow and sound on every client, a vanilla-safe effect channel for server-side abilities. See Skills and progression (see `systems/skills-and-progression.md`).

## Custom cosmetics and a cosmetic house

A November 2026 study. Custom cosmetics can be built at runtime by copying a shipped definition, with no Unity editor, but custom hashes must stay off the native outfit stream: a stock viewer throws `Could not load purchasable from stream` and the wearer's outfit stays blank, and saved bytes stay stuck. Only modded clients can see custom pieces, so it is a hard wall for stock clients. The cosmetic room's real problems were elsewhere: nothing to earn, an unsorted board (`CosmeticScrollManager.UpdateCategory` never sorts), being alone (the room is client-side), and losing your place on return. Skin colours come from a fixed palette of 24; any new colour is a new hash and so visible only to modded viewers through a mod's own message. Whether the skin item accepts a palette colour through its arguments (which every viewer would see with no mod) was left as an open test. See Hats and cosmetics (see `systems/hats-and-cosmetics.md`).

## Outbound TLS from the server

A hosted service (a multi-guild Discord admin bot, for example) can serve any server through a small server mod that dials out over TLS, so the server opens no port. Verified on a local test server: the server runs Mono 5.11.0 with UnityTLS (TLS 1.2 only); a hand-rolled WebSocket over `TcpClient` and `SslStream` works; UnityTLS validates normal public certificates and refuses expired and wrong-name ones but does not check revocation; a per-stream key pin (sha256 of `GetPublicKey()`) works.

> **Trap: ClientWebSocket cannot pin a certificate on the server**
>
> **Cause.** This Mono has no options callback and ignores the global `ServicePointManager` validation callback.
>
> **Rule.** Hand-roll the WebSocket over `TcpClient` and `SslStream` with a per-stream pin, and never set the global callback.
>
> **Check.** Point the client at a test server with a self-signed certificate and confirm it connects only when the pin matches.

See Discord bots (see `integration/discord-bots.md`) and Webhooks from inside the server (see `integration/webhooks-from-the-server.md`).

## Copying menu boards

Two lessons from adding a board to the main menu: every wall board frame in the menu (friends, mail, server, store) is static batched, so a copy draws nothing (seen on the PC menu, not checked on a headset), while popup boards (`genericShort_board`, `titleBoard_01`), dialogue boxes and pulleys are not batched and copy fine; and `TextRenderer`'s `bestFitToWidth` with `maxWidth` and `maxScale` is the native shrink-to-fit.

## Voice ideas

- **Discord proximity voice** (mid 2026): a bot that moves players who are close in the world into the same Discord voice channel, with a position feed, grouping with hysteresis and per-server scoping. Superseded by a native voice relay, now [TavernVoice](https://github.com/Nyx12012/TavernVoice).
- **Voice overhaul options** (October 2026): the game ships native Opus (`opus_egpv.dll`) and `OVRLipSync.dll`, calls Wwise obstruction and occlusion but places no rooms, and has no push-to-talk. Options ranked: an own UDP voice lane with KCP fallback (later done as a separate process in [TavernVoice](https://github.com/Nyx12012/TavernVoice) 2.0), RNNoise suppression, per-player volume and push-to-talk, speaking indicators and a loudness cap (speaking icons shipped), and muffling through walls. Batch wire changes into one message version bump.
- **Voice commands in process.** A July 2026 read found `UnityEngine.Windows.Speech` inside the game's own `CoreModule` and called it possible. Five later live runs proved it deaf in game (keywords running with no error, dictation cancelled at once) while a desktop speech listener on the same PC and microphone heard the phrases, so the working route is a separate process. The probable cause, a Windows 11 24H2 change to the speech stack Unity binds, is unverified. See Speech recognition input (see `systems/magic/incantation-and-voice.md`).

The voice story in full is on Voice and audio (see `systems/voice-and-audio.md`) and Proximity voice (see `systems/proximity-voice.md`).

## A client theme track

A July 2026 study, all research only.

- **React when hit.** The right seam is `HealthObject.OnHit` on the local player (`PlayerController.Current.Health as PlayerHealth`), which the game itself subscribes. `ImpactTool.OnHitAny` knows the attacker but little about the target. Damage is entirely server side (`ReceiveDamage` returns unless `NetworkSceneManager.IsServer`), so a client mod can react to a hit but never cancel it.
- **God mode seams, all server side.** `PlayerController.IsIgnoringDamage`, the global toggle `PlayerHealth.ArePlayersAvoidingDamage` (a `ToggleBool` registered by name as `immortals` in the static `toggleableSettings` dictionary, so any server mod can flip it by name; it works by setting `healthStat.Minimum` to `Maximum`), the `PlayerHealth.HandleDamage` event with `DamageState.SetAsHandled()`, and the temporary `GrantInvincibilityToImpacts(float seconds)`.
- **Read an item's condition.** `DurabilityModule.Integrity` (0 to 1) and `CurrentStage` are public, and `DurabilityGlobalSettings.GetPopupColor(float)` is the native colour ramp. `Pickup.OnAffectDurability` is a live wear event; `baseDurability` and `currentDurability` are private. Aiming at the item needs a probe: which camera `Camera.main` resolves to, and a layer mask so a large parent collider does not swallow the pick.

## Discovery layer and boards

An August 2026 brainstorm: knowledge as content, with boards as a distributed recipe book that writes itself as you approach. Native landmark discovery exists (`Landmark`, `LandmarkDiscoverZone`, `LandmarkManager`, `MovingLandmark`, `PlayerLandmark`), seven prefabs carry a discover zone, the Quest_Board `57298` is a pure prop (no sync or save of its own), and per-player discovery is saved natively. Info board text is server authoritative and the same for everyone, but `TextRenderer.Text` is settable, so a client mod can show local text. The game's font cannot draw a custom alphabet. Reveal ideas for such a client mod: a `TextMesh` or TMP typewriter through `maxVisibleCharacters` (TMP ships in Managed), or a line wipe rather than a character crawl, because per-letter meshes plus the bake queue make 40 updates a second costly; enter at about 2.5 m inside a facing cone and leave at 3.25 m so it does not flicker. Brainstorm only.

The brainstorm produced the enumeration rule that later work relied on: a shared `HashedGeneralValue<T>` registry is necessary but not sufficient for injection. An injected entry only reaches players if a gameplay consumer enumerates the registry when it matches, as the stew pot does. That is why cooking worked and loot tables, spawn populations and crop growth did not. See Registry injection (see `systems/registry-injection.md`) and Books, pages and info boards (see `systems/books-and-boards.md`).

## Progression surfaces

Also August 2026. Native primitives found in the shipped prefabs:

- `One_Time_Upgrade_Station_Health` (`46992`) and `MRK_heartReceptacle_01` (`9566`) carry a one-time upgrade interaction plus a logic sender: a walk-up permanent stat upgrade that can drive circuits. Whether it is parameterised, and whether it is once ever or once per player, is unknown. A component-enum scan misses it because the enum spells it `OneTimeUpgradeuinteraction`; it was found through an index of which prefabs carry which component.
- `PlayerUnlockStation` with `AddUnlockToPlayer` gives a per-player boolean on touch: a key or permission primitive. `PlayerInteractionRestrictor` gates interaction per player.
- Every placed Profession Upgrade Shrine (`32200`) is already a discovery. `Safe_Point` (`33004`, `CheckPoint` plus `SafePositionSetter`) is a placeable checkpoint. The orb deck is a general pick-one-of-N control with no text.
- Text and trade carriers: Lectern `59986` (`BookRestrictor`), Paper `37066` (`PaperPageInstance`), Info_Board `51114`; Trade_Deck `30016` is `TradeVendor` plus `TaxManager` plus `Lever` plus `ButtonCounter` plus `PickupDock`; Key_Standard `39744` carries `KeyItem`.
- `ProgressionSettings.UncapSkillPoints` sets both skill caps to 0 (uncapped); setting them to chosen values caps owned skills per player. A bought and refundable skill orb exists, so a respec shrine is tractable.
- The Gymnasium scene ships; spawned in the overworld its teleport tablet and XP display work, its prefab spawner shows no buttons. Spawning the XP display runs `UncapSkillPoints` (its `OnEnable` is the method's only caller, read from the decompile), so never use it as a surface.

> **Trap: A prefab name proves nothing about the world**
>
> **Cause.** The prefab and component data files are a registry of prefab definitions, not a map of what is placed or what works.
>
> **Rule.** Prove a feature with a live spawn or a scan of the running world before designing on it.
>
> **Check.** Spawn the prefab on a local server and confirm the behaviour you need.

See Skills and progression (see `systems/skills-and-progression.md`).

## Progression, mail and combat hooks

July 2026, research only. Identity: run a join guard set to refuse (see the identity note above), and key everything on the connection's identity. `PlayerProgressionManager.GainExperience(IPlayer, ProgressionPath, int)` is a server-gated XP grant that honours the XP boost stat; `ImpactTool.OnHitAny` fires before damage with a mutable hit, a usable ability trigger. `Enchantable.Add()` is public but `Load` is an empty body, so saved enchants never re-apply, and mailing a weapon is a save and load round trip that drops them. Mailbox delivery works offline (`SentGift.Setup` plus `PlayerPostboxStorage.Push`). Fullbright and similar viewers are client only and invisible to the server.

Design rules for rewards: real money is native gold only and the server is authoritative for every change; skill points are earned and never tradeable or buyable, the firewall against pay-to-win. Enchanted gear has to be delivered in front of the player, because mail drops the enchant (above). The native postbox recipe: build a `SavedDynamicObject[]`, spawn the gift prefab, `SentGift.Setup(names, tag, payload)`, then `PlayerPostboxStorage.Push` and `SaveIfNoPlayer()`, which works with the recipient offline; keep the `PostBoxSenderManager.Send` and `Retrieve` quota ledger balanced. For combat, `ImpactTool.OnHitAny`'s hit has publicly settable `Multipliers`, which would allow damage scaling by title against a species with no stat writes, and custom bosses can use the settable `HealthObject.MaxHealth` and `public event Action<DamageData> Killed`, where the killer is `(killingHit as ImpactHitWithTool).Tool.PlayerWielder`.

## Movement sanity detection

A defensive design, not built in this form. Movement is client authoritative, so every position reaches the server and the server can check it: sample a few times a second; flag speed sustained above the sprint band (sprinting tops out about 6.5 m/s), sustained ascent with nothing climbable, hovering (not grounded and barely moving vertically for a couple of seconds), the body centre inside static colliders on several samples in a row, and a long jump in one sample with no known cause. Take the limits from the measured speed bands on the server trust page and tune them in a log-only mode before anything is refused. Whitelist death and respawn, chunk-load repositions, staff grants, climbing and your own teleports. Accumulate distance over a window, because a single sub-tick delta inflates speed on packet bursts, and reset per-player state on disconnect. Announce first, then rubber-band, then kick, never auto-ban. See Server trust (see `hosting/server-trust.md`).

## Launcher addon ideas

An August 2026 slate. For hosts: a live server status display, a console companion with profiles and history, a collection doctor for prefab collection files, a server butler for scheduled backups and announcements, an identity export tool, and scheduling for stock macros. For players: a journal, a playtime tracker (now [Playtime Tracker](https://github.com/Nyx12012/-Client-Launcher-Addon-Playtime-Tracker)), per-server mod profiles, family profiles and a field guide (now [Field Guide](https://github.com/Nyx12012/-Client-Addon-Field-Guide)).

Facts that came with it: the launcher is open source; server-side addons exist; the auth port 1762 is an extensible JSON-over-TCP service where addons can register handlers; addons can import whatever the launcher bundles. Rules: `register_tab(key, label, build_fn)` takes three positional arguments, never `time.sleep()` on the Tk thread, only BMP glyphs, an offline check suite for every addon, unattended commands off by default, and stored console tokens treated as full-control credentials. See Writing a launcher addon (see `launcher/writing-addons.md`) and the addon catalogue (see `launcher/addon-catalogue.md`).

## Launcher and server-host review

Defensive lessons for any tool that manages a server, from a late 2026 review of a launcher and its server manager:

- A failed read of a user store must not become an empty store that the next save writes back. Refuse to save after a failed load, write to a temporary file and `os.replace`, keep a backup.
- Approve a whitelist application by name only, never by the applicant's IP address, and throttle applications.
- The remote admin console port (1760) carries a full-control token and must never be forwarded to the internet.
- Stop a server with the console `quit` and wait, never a hard kill. A server left running when its manager closes fights the next one over ports, and `SO_REUSEADDR` on the auth port lets a second launcher bind it silently on Windows.
- Addons without hooks end up wrapping private helpers, finding buttons by their text or swapping modules for proxies. The 1.8.6 branch of the public repository adds `register_main_button`, `register_launch_hook` (with `launcher.spawn_game`) and `register_app_ready`, merged and not yet in a release (see launcher versions (see `launcher/launcher-versions.md`)).
- There is no `player ban` command in the game or in [TavernLib](https://github.com/ModdingTavern/TavernLib). To ban, write the blacklist entry, then `player kick`.
- A console client must not return silently on a dead socket, show a timeout as success or ignore the exception field. Any tool needs a truthful result object (ok, value, text, error, timed out, void).

See Addon traps (see `launcher/addon-traps.md`) and Security posture (see `integration/security-posture.md`).


---

# Reference

File: `reference/index.md`

Versions, ports, message numbers, hash ranges and data files.

Lookup tables. Runtime and version matrix (see `reference/runtime-and-versions.md`) lists versions that are known to work together, Network ports (see `reference/ports.md`) every port, and Prefab and component data (see `reference/prefab-data.md`) where prefab names, hashes and component ids come from and how to query them. The rest are the registries of numbers that mods must not share.

Message number registry (see `reference/message-numbers.md`) and Hash registry (see `reference/hash-ranges.md`) are the two to check before you pick a number. A custom message number that collides breaks both mods, and a hash that has reached a save is permanent. Each page also says how to pick a number nobody else uses.

Every page on one page (see `reference/site-map.md`) is the whole handbook as a list.


---

# Runtime and version matrix

File: `reference/runtime-and-versions.md`

Which game builds, loaders, libraries and launchers are known to work together.

The version facts every mod assumes, in one place: the game build on PC, on the dedicated server and on Quest, the loaders, the compile targets, the [TavernLib](https://github.com/ModdingTavern/TavernLib) and [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) lines and what each changed or broke, the shared libraries, and the combinations that are known to work or known to fail. Each row says how it is known. For what to check before you update a live server, see version compatibility for server owners (see `hosting/version-compatibility.md`); for the launcher's addon-facing history, see launcher versions and what broke (see `launcher/launcher-versions.md`).

## The game

The game no longer receives updates, so this table is fixed. All three targets report the same build string.

| Target | Build | Engine and backend | Loader | Notes |
|---|---|---|---|---|
| PC client | `main-1.7.2.1.42203` | Unity 2020.3.23f1, Mono (MonoBleedingEdge) x64, 269 managed DLLs, no `GameAssembly.dll` | [MelonLoader](https://github.com/LavaGang/MelonLoader) v0.7.3, `Runtime Type: net35` | verified from the [MelonLoader](https://github.com/LavaGang/MelonLoader) startup log |
| Dedicated server | `main-1.7.2.1.42203` | the PC build run headless (`/start_server`) by the server launcher, or under Wine in Docker on Linux | [MelonLoader](https://github.com/LavaGang/MelonLoader) v0.7.3 plus [TavernLib](https://github.com/ModdingTavern/TavernLib) in `Plugins\` | there is no native Linux server |
| Quest | `main-1.7.2.1.42203`, package `com.Alta.ATownshipTale` | Unity 2020.3.23f1, IL2CPP arm64 (`libil2cpp.so`, `global-metadata.dat` v27) | [LemonLoader](https://github.com/LemonLoader/MelonLoader) 0.6.5.1 with [Il2CppInterop](https://github.com/BepInEx/Il2CppInterop), with fixes that make it run this game | see below |

PC facts that matter for every mod:

- Main game assembly: `Root.Township.dll` (about 8.5 MB, about 9,123 types). The launcher replaces it with its own patched copy, shipped as `themoddingtavern.dll`.
- Input: the Input System package (new). Every read of legacy `UnityEngine.Input` throws, so a client mod using `Input.GetKeyDown` does nothing, silently. See VR input, hands and movement (see `client/vr-input-and-hands.md`).
- Art: Unity Addressables 1.18.19, a 3.3 MB `catalog.json` over 646 hash-named bundles.
- Rendering: the built-in pipeline, deferred.

Quest facts: [LemonLoader](https://github.com/LemonLoader/MelonLoader)'s last release was 0.6.5.1 in 2025-03 and is arm64 only. The Quest build drops server hosting, SteamVR and the PC console modules, and adds `QuestLoader`, `OculusWrapper`, `QuestShopController` and `Alta.Platform.Oculus`. It ships 8 scenes and lacks the PC overworld, so a Quest player can only join a server running the Quest overworld scene (`/questScene`, scene index 4). A PC mod gated by `MelonGame("Alta","A Township Tale")` is skipped on Quest; a port is recompiled against the interop proxies. See the Quest build (see `quest/the-quest-build.md`).

## Compile targets

| Target | What we use | What the community uses | Status |
|---|---|---|---|
| PC client and server mods | net35, C# 5 (Framework `csc`: no string interpolation, no `?.`, no `async`) | SDK-style net472 or net48 projects with `LangVersion latest`; [MetalHandleMoulds](https://github.com/CG-Nik/MetalHandleMoulds) uses C# 12 collection expressions | community net472 mods run on this loader (verified live), so the net35 rule is probably over-conservative; a raised target for the mods on this site has not been verified live |
| Quest mods | net8.0 against [Il2CppInterop](https://github.com/BepInEx/Il2CppInterop) proxies and [LemonLoader](https://github.com/LemonLoader/MelonLoader)'s `MelonLoader/net8` references, `[assembly: MelonGame("Alta", "Att_Quest")]` | the same | verified live for several mods |
| Launcher addons | pure Python that runs inside the launcher's frozen exe (stock exes were Python 3.14) | the same | no pip packages; the exe omits some modules such as `tkinter.font` |
| Asset bundles for skills and items | Unity 2020.3.23f1 | the same; ExampleCustomSkills ships a 285 KB UnityFS v7 LZMA bundle that loads | verified live by community mods |

Harmony on PC is [HarmonyX](https://github.com/BepInEx/HarmonyX) as bundled by [MelonLoader](https://github.com/LavaGang/MelonLoader). See the PC build environment (see `setup/pc-environment.md`).

## TavernLib versions

[TavernLib](https://github.com/ModdingTavern/TavernLib) is the community server library every server runs. A launcher release bundles one [TavernLib](https://github.com/ModdingTavern/TavernLib) build; you cannot pin the library alone through the launcher. Version strings are unreliable (see the trap below), so identify a build by its file hash.

| Version | Arrived with | Date | What it added or broke |
|---|---|---|---|
| 0.0.1 | early builds | before 2026-07-26 | no `TavernLogger`, no `MessageExpanderPatch` (later builds widen message types to 8 bits, so custom numbers 32 to 255 work); message types are still 5 bits. A client log that shows `TavernLib v0.0.1` needs a current [TavernLib](https://github.com/ModdingTavern/TavernLib) in `Plugins\` |
| 1.3 | launcher 1.8.1 | 2026-07-22/23 | first change to the patched game DLL since the 1.7.2 era. Join now requires the launcher's 1762 handshake; per-server accounts with a per-user token; JSON configs (`users.json`, `server_settings.json`, `tavern_server.json`); native listing every 3 s. A missing config directory kills [TavernLib](https://github.com/ModdingTavern/TavernLib) at boot. `enforce_ip_limit` miscounts (fixed in 1.5.2). Verified live |
| 1.4.0, 1.4.1, 1.4.2 | launcher 1.8.2 | 2026-07-27/28 | headless console token (`console_token.txt`), WebSocket console on 1760, the `player`, `chunks` and `document` command modules ported from the game, the 1758 TCP console closed. 1.4.1 fixed the `PlayerJoined` and `PlayerLeft` console events. The build bundled in the 1.8.2 server package lacked `ConsoleEventsPatch` and reported `v1.4.0`, so those events never fired on it. 1.4.2 changes almost nothing over 1.4.1. Verified live |
| 1.5.0 | | tagged 2026-08-09, same commit as 1.5.1 | `TavernModAttribute` and `ModSide` for mods, `roles` in `users.json` (`owner`, `moderator`, `fly`) with a fly-mode gate, a server settings board for moderators on message 32, whitelist applications, the quest scene flag in the ping reply |
| 1.5.1 | launcher 1.8.3 | tagged 2026-08-09 | the same code as 1.5.0. Logs full join tokens and auth payloads at normal verbosity, so every log from a server on it is credential-bearing and must not be shared |
| 1.5.2 | launcher 1.8.4 | 2026-09-20 | security fixes in account handling; blacklist names compare case-insensitively, the IP limit counts correctly, a config read can no longer return null. Adds `garbage_collection_timer` in `server_settings.json` (default 30, the game's value) and a log archiver (rolls `unity-log.csv` into `Archives/` at boot and at 10 MB, keeps 20). No message or transport changes. Research only (source diff and decompile of the release DLL) |
| 1.5.3 | launcher 1.8.5 | 2026-10-22 | adds `quest_scene` and `tutorial_scene` options and a `quest` field to server listings; restores the tutorial scene; adds the public roles API `TavernLib.ModdingApi.Roles` (roles still travel on message 32) and timed server backups. Logs a listing token on every heartbeat, so do not paste its logs. Settings board members unchanged from 1.5.2 (research only) |
| 1.5.4-preview1 | downloaded by launcher 1.8.5 and later | merged 2026-10-23 | pull request #24: a server started with `/questScene` becomes a simple server (`GameServerInfo.Target` includes Quest), which changes caves, repair boxes, the smelter, loot, creature caps, console gates and the player cap. The release DLL has the change and the `1.5.4` branch has its source |

The [TavernLib](https://github.com/ModdingTavern/TavernLib) overhaul (security fixes, named console tokens with per-token roles) is merged on the 1.8.6 branch of the public repository and is not yet in a release. Until a release carries named tokens, the launcher's tokens window ([Tokens window](https://github.com/ModdingTavern/TavernLauncher), public source with no release) shows "needs 1.5.4".

> **Trap: Two TavernLib releases print the same version**
>
> **Cause.** The version string is not bumped reliably. 1.4.0 and 1.4.1 both print `v1.4.0`, and the 1.8.2 server package shipped a build without `ConsoleEventsPatch` under that label.
>
> **Rule.** Identify the installed [TavernLib](https://github.com/ModdingTavern/TavernLib) by its SHA256. A server mod that must know which build it runs on reads the file hash, and a public mod targets stock behaviour only, so it does not need to.
>
> **Check.** `MelonLoader\Latest.log` prints the SHA256 of every loaded plugin and mod.

> **Trap: A server mod disarms itself after a TavernLib update**
>
> **Cause.** A server mod that pins [TavernLib](https://github.com/ModdingTavern/TavernLib) by file size and hash as a safety check fails that check on the next release. If the mod turns its own commands off on a failed check, it disarms itself while joins stay gated by [TavernLib](https://github.com/ModdingTavern/TavernLib) itself.
>
> **Rule.** Public mods target stock [TavernLib](https://github.com/ModdingTavern/TavernLib) behaviour and never pin its hash. If you pin, give the pin an override in config so an operator can re-arm without a rebuild.
>
> **Check.** After any [TavernLib](https://github.com/ModdingTavern/TavernLib) bump, run the mod's self-check on a test server before players join.

## TavernLauncher versions

| Launcher | Date | Bundled [TavernLib](https://github.com/ModdingTavern/TavernLib) | Bundled voice | What changed for mods and addons |
|---|---|---|---|---|
| 1.8.0 and earlier | | | [CircuitsVoiceChat](https://github.com/CircuitLord/CircuitsVoiceChat) 1.0.4 as an official optional mod | `themoddingtavern.dll` byte-identical to the 1.7.2-era server patch; everything kept working |
| 1.8.1 | 2026-07-22 | 1.3 | 1.0.4 | the 1762 join handshake becomes mandatory; a direct join that skips it no longer works. Kits 1.8.1 to 1.8.3 have no manifest and apply `Patch\` wholesale |
| 1.8.2 | 2026-07-29 | 1.4.x | 1.0.4 | native console, join and leave events, `player` module. Keep the 1760 console port on loopback |
| 1.8.3 | 2026-09-07 | 1.5.1 | 1.0.4 | `addons/` folder in the release; `register_tab` has no `after=` (passing it raises `TypeError` at import and the tab never appears). The shipped client zip's own `macros` addon still passed `after=`, and the server zip shipped the client file with no `server.py` |
| 1.8.4 | 2026-09-20 | 1.5.2 | 1.0.8 | built-in help book (Tkhtml, which segfaults the launcher on `cget` of an option it lacks); GC timer setting; log archiver; `after=` accepted on `register_tab` but ignored once the user saved a tab order. The Server window is 39 px too short and hides its bottom row |
| 1.8.5 | 2026-10-22 | 1.5.3 bundled; downloads `v1.5.4-preview1` | | installs [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) from GitHub releases with a bundled fallback; a main menu button. The addon hooks client `register_post_auth_hook` and server `register_auth_handler` (a pre-auth dispatch on 1762) are in this release but not new: both are already in the 1.8.4 source and were seen in 1.8.3, and which release first added them is not known |
| 1.8.6 | merged on the 1.8.6 branch of the public repository, not yet in a release | the [TavernLib](https://github.com/ModdingTavern/TavernLib) overhaul (security fixes, named console tokens) | [TavernVoice](https://github.com/Nyx12012/TavernVoice) replaces [CircuitsVoiceChat](https://github.com/CircuitLord/CircuitsVoiceChat) | the [TavernKeeper](https://github.com/ModdingTavern/TavernLauncher) overhaul (pull request #30): Players, World, Build, Server and Save & Load tabs, a console drawer, a player sidebar, [Prefab Loader](https://github.com/Nyx12012/Prefab-Loader) built in; addon hooks `register_main_button`, `register_launch_hook`, `register_app_ready`, `command=` on server header buttons; the Addons window shows each addon's load result and error |

Dates for 1.8.1 to 1.8.3 are the dates of the release folders; 1.8.4 and 1.8.5 are release dates. A `custom_models` addon (TavernModels) existed on a launcher development branch from 2026-08-09 and was removed before the 1.8.4 tag, so no tagged release shipped it. The full addon-facing detail is on launcher versions and what broke (see `launcher/launcher-versions.md`).

## TavernEssentials versions

| Version | Status | Notes |
|---|---|---|
| 0.14.0 | public, released 2026-10-22 | latest public; bundled by launcher 1.8.5 and later |
| `0.12.2-quest.N` | Quest builds | quest.2 the friends identity; quest.4 tablet, name boards, postbox; quest.5 mods board; quest.15 the build in players' hands |

[TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) speaks its own wire protocol on message 35. A headset has no handler for 35 unless it runs TavernEssentials Quest, so the friends system does not reach it otherwise.

## Quest client builds

There is a community Quest build of the game that runs mods and joins community servers.

| Build | Notes |
|---|---|
| 12 | the first public build; can no longer fetch the mods catalog |
| 13 | can no longer fetch the mods catalog |
| 15 | the build to use |

How players get mods onto a headset is on the mods board (see `quest/mods-board.md`).

## Voice versions

| Mod | Version | Notes |
|---|---|---|
| [CircuitsVoiceChat](https://github.com/CircuitLord/CircuitsVoiceChat) | 1.0.3-BETA | first studied build |
| | 1.0.4 | in the launcher kits 1.8.0 to 1.8.3 |
| | 1.0.5 | per-player mute saved in PlayerPrefs, moderator mute sync with the launcher; 1.0.5 clients against a 1.0.4 relay were never checked |
| | 1.0.6 to 1.0.8 | builds of Shadow's fork, not upstream (upstream releases end at 1.0.5); the launcher's install button pulls upstream, so these reached players mainly through the launcher's bundled copy |
| | 1.0.7 | fork build: fixes a restarted speaker staying muted for everyone and hearing nobody after a death respawn, a customizer exit or a cave teleporter; ran on community servers from late August 2026 |
| | 1.0.8 | fork build, shipped with launcher 1.8.4; stops transmitting while the server has been silent for 6 s (not verified live) |
| [TavernVoice](https://github.com/Nyx12012/TavernVoice) | 2.0.2 | relay moved from UDP 1770 to UDP 1759 (needs its own firewall rule) |
| | 2.0.3 | public |
| QuestVoice | 0.2.1 | on the mods board; verified live |

## Shared library versions

| Library | Version to use | Known issues by version |
|---|---|---|
| [att-string-transcoder](https://github.com/mdingena/att-string-transcoder) | 3.1.2 (upstream and npm latest) | npm `3.2.0-beta.1` is older than 3.1.2 (2023-09); never install it |
| att-liquids | 1.2.2, data only | colour is written raw: keep channels in 0 to 1, because values on a 0 to 255 scale render potions white |
| [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) | 1.0.4, or the 1.1.x line | 1.0.4 carries the author's fix for custom items in bags and on docks shuffling or vanishing after a restart, so do not run an older build. 1.1.x sends chunked JSON (`SLCH1`) and an `SLPF1` report on message 18; [SyncLib Quest](https://github.com/TownshipHarbor/SyncLib) speaks both wires |
| [MateriaLib](https://github.com/Circl-NoE/ATTMateriaLib) | 1.3.0 or newer | semantic versioning: the first number changes when mod authors must act |
| [CustomSkillsAPI](https://github.com/CG-Nik/CustomSkillsAPI) | 1.0.0 | skill hashes must be 1 to 65535 |
| [CustomRecipesAPI](https://github.com/CG-Nik/CustomRecipesAPI) | 1.0.0 (release v10) | |
| [MetalHandleMoulds](https://github.com/CG-Nik/MetalHandleMoulds) | release v6 (assembly 1.0.0) | needs [CustomRecipesAPI](https://github.com/CG-Nik/CustomRecipesAPI) |
| [StingerReadded](https://github.com/CG-Nik/StingerReadded) | release v10 (assembly 1.0.0) | needs [CustomSkillsAPI](https://github.com/CG-Nik/CustomSkillsAPI), and [HandOnSideStructurePatch](https://github.com/CG-Nik/HandOnSideStructurePatch) on the client |
| [Skill Tree Pages](https://github.com/calebv2/Skill-Tree-Pages) | 0.3.1 | |
| [Portal Gun](https://github.com/calebv2/Portal-Gun) | 0.2.5 | needs [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) on both sides |
| [ATT Repair Shop Standalone](https://github.com/calebv2/ATT-Repair-Shop-Standalone) | 0.2.30 | needs [SyncLib](https://github.com/MrDuckTheFifth/SyncLib); do not install beside another package that ships a `RepairShop.dll` (same DLL name) |
| [Satchel](https://github.com/Cheeto35/Satchel) | 1.0.0 | fixed hashes 52400 to 52403 |
| [Easycook](https://github.com/calebv2/Cooking-made-easy) | 1.2.1 | server only (research only) |
| [CookingLib](https://github.com/Nyx12012/CookingLib) | 0.3.0 | released 2026-11-19 |

## Known good combinations

- [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.3 with mods that use the settings board: compatible, settings board members unchanged from 1.5.2. Research only.
- The community Quest client ([TavernLib](https://github.com/ModdingTavern/TavernLib)'s message format, no [TavernLib](https://github.com/ModdingTavern/TavernLib) on the headset) joins any [TavernLib](https://github.com/ModdingTavern/TavernLib) server running the Quest scene with no server mod. Traffic it has no handler for is dropped gracefully, with `Unsupported message type: 32` logged once per join. Verified live.
- Mixed rooms of Quest and PC launcher clients on stock [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.2. Verified live.
- Community net472 and C# 12 mods ([MetalHandleMoulds](https://github.com/CG-Nik/MetalHandleMoulds), the rest of the CG-Nik suite) on [MelonLoader](https://github.com/LavaGang/MelonLoader) 0.7.3 with its net35 runtime. Verified live.

## Known bad combinations

| Combination | What goes wrong |
|---|---|
| Two mods on one message number. 36 is used by [TavernVoice](https://github.com/Nyx12012/TavernVoice) and QuestVoice, 40 by Hydrate or Diedrate Quest; any other mod on one of those numbers collides | `SetHandler` overwrites silently; one mod takes the other's traffic. See the message number registry (see `reference/message-numbers.md`) |
| [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) with the early [TavernLib (MrDuck fork)](https://github.com/MrDuckTheFifth/TavernLib) | both use message 18 for their prefab hash blob |
| A Harmony patch on a method of a generic class (any Mono build) | Mono shares one native body across reference-type instantiations, so several detours land on one body; patching [TavernLib](https://github.com/ModdingTavern/TavernLib)'s generic config class this way broke every join on stock 1.5.1 |
| [CircuitsVoiceChat](https://github.com/CircuitLord/CircuitsVoiceChat) 1.0.5 clients against a 1.0.4 relay | never checked |
| Two graphics lever mods (ATT Rendering Settings and FastTale) | both re-assert quality settings, one on every frame and one whenever a value drifts, so a third writer never keeps its value |
| A client and a server run from the same game install | they clobber each other's `Latest.log`, load each other's mods and rotate the shared error log mid-session |
| Launcher 1.8.3 with an addon that passes `after=` to `register_tab` | `TypeError` at import, tab missing, error only in `addon_load_errors.log` |
| [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.1 or older with `enforce_ip_limit` on | the check counts every account, so once five exist every join fails with "Too many accounts with same origin" |

> **Rule: Every server runs TavernLib**
>
> Our public mods assume [TavernLib](https://github.com/ModdingTavern/TavernLib) on every server and carry no fallback for a server without it. A mod states per server what it needs from clients (any client, or modded clients only), and a two-sided mod needs the same build on the server and every client.

> **Quest: Numbers above 31 on Quest**
>
> Current community Quest builds use [TavernLib](https://github.com/ModdingTavern/TavernLib)'s message format and read and write message types in 8 bits, like a launcher client, so a number above 31 works on a headset as it does on PC. A reader with 5-bit message types sees a number above 31 as a lower one, so pick a number whose 5-bit shadow lands on a stock gap (3, 5, 8, 14, 16, 18, 19, 27 or 31) and a misread stays harmless. See the message number registry (see `reference/message-numbers.md`).

## Ports by version

Port numbers are architecture facts and did not change between the versions above, with two exceptions: TCP 1762 became the mandatory join handshake from launcher 1.8.1, and [TavernVoice](https://github.com/Nyx12012/TavernVoice) moved its relay to UDP 1759 in 2.0.2. Port 1761 (`/cache`, the world download every joining client needs) is hardcoded and must stay open. The full table is on network ports (see `reference/ports.md`).


---

# Network ports

File: `reference/ports.md`

Every port the game, the server and the tools use.

This page lists every port number that turns up when you mod, host or test A Township Tale: the game's own ports, the ones [TavernLib](https://github.com/ModdingTavern/TavernLib) and [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) add, and the ones public mods such as [ATT Prefab Editor](https://github.com/calebv2/ATT-Prefab-Editor) bind. Port numbers are architecture facts and safe to write down; never write one next to a real host. For the hosting walk-through see running a community server (see `hosting/running-a-server.md`), and for the console transports see reaching the console (see `integration/console-transports.md`).

## The table

"Internet" means whether the port may face the public internet on a server box. "Loopback" means it binds `127.0.0.1` and is reached locally or through an SSH tunnel.

| Port | Proto | Who listens | Who connects | Internet | Notes |
|---|---|---|---|---|---|
| 1757 | UDP (KCP) | game server | every game client | yes, required | The game transport. Passed as the base port: `/start_server -1 false 1757`. Binds the dual-stack wildcard. A TCP probe of 1757 proves nothing. |
| 1758 | TCP | game server, `ServerRemoteConsole` command socket | remote console clients | no | Token is the first message. Only opened when the server's own login token carries `debug_features`. |
| 1759 | TCP | game server, `ServerRemoteConsole` logging socket | remote console clients | no | Pairs with 1758, same gate. |
| 1759 | UDP | [TavernVoice](https://github.com/Nyx12012/TavernVoice) relay (2.0.2 and later) | [TavernVoice](https://github.com/Nyx12012/TavernVoice) clients | yes, if you run it | Separate from the TCP socket above: different protocol, needs its own firewall rule. Moved here from 1770. |
| 1760 | TCP | game server, `WebSocketRemoteConsole` | [TavernKeeper](https://github.com/ModdingTavern/TavernLauncher) remote console, [ATT Admin Bot](https://github.com/Nyx12012/att-admin-bot) v2, any console client | no | Same `debug_features` gate as 1758. One `CommandContext` per connection. See the note below. |
| 1761 | TCP | game server, EmbedIO `WebServerThread` (`/console`, `/cache`, `/output`) | every joining client | yes, required | `public const int Port = 1761`, hardcoded, not derived from the base port. `/cache` is the world and terrain download. |
| 1762 | TCP | [TavernLib](https://github.com/ModdingTavern/TavernLib) `AuthManager` on launcher 1.8.1 and later; the [Server launcher](https://github.com/ModdingTavern/TavernLauncher)'s own auth service when it hosts | launcher clients, Quest headsets | yes, required | JSON over TCP: ping, auth, tickets. It is the join path, so it cannot be firewalled. |
| 1763 | TCP | community server-list API, run by the launcher project | your server (outbound heartbeat), launchers, the Quest server board | outbound only | `/servers`, `/servers/lookup?address=<bare ip>`, `/servers/quest`. Never open inbound. |
| 1764 | TCP | [ATT Prefab Editor](https://github.com/calebv2/ATT-Prefab-Editor) console host | its panel, in-game editor and console client | no, loopback | RS256 console tokens. |
| 1766 | TCP | [ATT Prefab Editor](https://github.com/calebv2/ATT-Prefab-Editor) web panel | a browser on the host, or through an SSH tunnel | no, loopback | No login of its own: loopback, Host header check, JSON only. |
| 1767 | TCP | [ATT Prefab Editor](https://github.com/calebv2/ATT-Prefab-Editor) workbench | a browser on the host, or through an SSH tunnel | no, loopback | |
| 1770 | UDP | old [TavernVoice](https://github.com/Nyx12012/TavernVoice) relay | | | Superseded by UDP 1759 in [TavernVoice 2.0](https://github.com/Nyx12012/TavernVoice).2. |

## The firewall shape for a server

The shape proven live on a headless box: allow SSH, `1757/udp`, `1761/tcp` and `1762/tcp`. Open the same three in the hosting provider's panel firewall too. Never open 1763 inbound, and never open a loopback tool port such as 1764, 1766 or 1767. Keep 1758 to 1760 closed from outside whether or not they are listening. Add UDP 1759 only if you run the [TavernVoice](https://github.com/Nyx12012/TavernVoice) relay.

Opening `1757/tcp` as well is harmless and pointless: nothing is recorded listening there, and some install scripts open it anyway.

One game server per box. The game port 1757 is a launch argument, but 1761 is hardcoded and 1762 is fixed, and the `game_port` field in the 1762 ping reply is hardcoded to 1757, so you cannot advertise another game port through it.

> **Trap: Players join but the forest terrain is missing, with lag**
>
> **Cause.** TCP 1761 is closed. Buildings arrive over the game channel on 1757; terrain arrives over HTTP `/cache` on 1761. The client log shows `ClientCacheManager ... Download failed` then `ForestGenerator Error generating terrain`, and a Quest headset shows "failed (join) prerequisites".
>
> **Rule.** Keep 1761/tcp open in the host firewall and in the provider panel. Install guides that list 1757, 1761 and 1762 still get 1761 missed in practice.
>
> **Check.** From off the box, `curl http://<SERVER_HOST>:1761/cache/` gets an answer.

> **Trap: Port 1757 looks closed but the server is fine**
>
> **Cause.** The game uses KCP over UDP. A TCP connect to 1757 fails by design.
>
> **Rule.** Probe 1757 with a UDP-aware check, or check the listener on the box.
>
> **Check.** `ss -ulnp` shows `*:1757`. Note that `/proc/net/udp` prints ports in hex (1757 is `06DD`) while `ss` prints decimal.

> **Trap: Every IPv4 join times out under Docker while the container shows Up**
>
> **Cause.** With Docker's default bridge network the Wine-hosted game bound UDP 1757 on the IPv6 wildcard only. docker-proxy forwards IPv4 to the container's IPv4 address, where nothing listens. Verified live.
>
> **Rule.** Use `network_mode: host` and delete the `ports:` block. In host mode the host firewall is the only barrier, so deny every private port a mod binds explicitly, and never allow a port that should stay private.
>
> **Check.** `ss -ulnp` on the host shows `*:1757` owned by the game and wineserver.

## Notes per port

### 1757, the game

Join-by-IP from the launcher starts the client with `/join_local_server /dev_server_ip <ip> /dev_server_port 1757`. A Quest headset always reaches the game server over Wi-Fi, even when it is tethered by USB.

### 1758 to 1760, the game's own console

`ServerConsoleManager` opens 1758, 1759 and 1760 at boot only when the server's own login token carries `debug_features`. The [Server launcher](https://github.com/ModdingTavern/TavernLauncher)'s offline-signed server tokens carry it, so a launcher-hosted server has 1760 from boot. Server tokens of the older `startServer.bat` shape do not, so a server started that way (in a Docker container, for example) has no 1760 until it is given the launcher's server token shape (verified live: a WebSocket client then ran commands over 1760 with the server's `console_token.txt`).

Without a restart, the console command `debug remote-console` starts the remote console. It does not survive a restart.

On some builds 1760 answered an EmbedIO HTTP 404 instead of a WebSocket handshake. Keep 1760 closed from outside on every build. [TavernLib](https://github.com/ModdingTavern/TavernLib)'s `InstantCloseRemoteConsole` postfix closes the 1758 command socket.

> **Rule: A firewall opens a door, it does not create a listener**
>
> If 1760 has no listener, no firewall rule will fix it. Check the token's `debug_features` claim or run `debug remote-console`.

### 1761, the web server

One EmbedIO server holds `/console`, `/cache` and `/output` with CORS. The `/console` route on this port is the game's own design, not something a mod added. A server mod that wants its own HTTP surface should bind a separate loopback port rather than add routes here; see reaching the console (see `integration/console-transports.md`).

### 1762, auth and ping

Since launcher 1.8.1 the server runs `AuthManager` on 1762. The client sends `{ping}` and gets `{status, server_name, password_required, whitelist_enabled, game_port}`, then signs in and gets its `user_id` for that server. The stock launcher reads the ping reply with a single `recv(4096)`, so never grow it with a long payload. A Quest headset joins through the same handshake. Details are on the join path (see `hosting/join-path-and-config.md`).

Servers older than launcher 1.8.1 never opened 1762 on purpose. A probe tool that checks 1762 on such a server always says refused (`WinError 10061`); that is expected.

> **Trap: Two unrelated protocols on 1762**
>
> **Cause.** In the stock launcher 1762 is the JSON-over-TCP auth, ping and tickets service. Nothing reserves the number, so a server mod or tool that binds a service of its own there, an HTTP console for example, answers the same port with another protocol.
>
> **Rule.** Name the protocol, not only the port, when you scope an addon or a firewall rule.
>
> **Check.** Send `{"ping":true}` and read a JSON reply; an HTTP answer means you hit something else.

The Quest headset error `no auth service at IP:1762 (SocketTimeoutException ...)` means nothing answered TCP 1762 at all (no forward, a firewall drop, a closed launcher, CGNAT, or a same-LAN friend using the public address). `ECONNREFUSED` instead means the packet reached a machine with nothing listening. See join triage (see `hosting/join-triage.md`).

### 1763, the community list

The server POSTs a heartbeat to the list (stock [TavernLib](https://github.com/ModdingTavern/TavernLib) pings every 3 seconds), the launcher reads `GET /servers`, and `GET /servers/lookup?address=<bare ip>` keys on the bare address with no port. [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.3 adds `/servers/quest`, which is the board a Quest headset reads. It is outbound only from your box.

### 1764, 1766 and 1767, loopback tools

[ATT Prefab Editor](https://github.com/calebv2/ATT-Prefab-Editor) binds 1764 (console), 1766 (panel) and 1767 (workbench) on loopback. Reach them on the host itself or over an SSH tunnel.

A mod that opens a UDP port of its own for a relay, voice for example, must take each sender's identity from the game session, never from the packet: an id or a position claimed in a packet can be forged.

> **Trap: The SSH tunnel to a loopback service will not bind**
>
> **Cause.** A local program on your PC holds the same port the remote service listens on (for example 1767 on both machines), so `ssh -L 1767:127.0.0.1:1767 <SERVER_HOST>` cannot bind its local end.
>
> **Rule.** Forward to a different local port, for example `ssh -L 18767:127.0.0.1:1767 <SERVER_HOST>`, or stop the local program first.
>
> **Check.** `netstat` shows who owns the local port. A `curl: (52)` or reset through a tunnel is a tunnel problem first.


---

# Message number registry

File: `reference/message-numbers.md`

Custom network message numbers claimed by known mods.

A mod that sends its own traffic over the game connection picks a `MessageType` number and registers a handler for it on each connection. Two mods that pick the same number break each other without an error. This page lists the stock numbers, the custom numbers public mods claim, the known collisions, and how to claim a new one. How to send and receive the messages is on custom network messages (see `server/custom-messages.md`).

## How the game numbers messages

The stock game serialises `MessageType` in 5 bits, so the legal values are 0 to 31. Stock [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.x Harmony-prefixes `MessageProcessor.ProcessSingleMessageFromData` and `StartSerialize` (its `MessageExpanderPatch`) to widen the field to 8 bits, on the server and on every launcher-patched client. Mods on that stack can use 32 to 255.

Consequences, all verified:

- A client without [TavernLib](https://github.com/ModdingTavern/TavernLib) cannot join a [TavernLib](https://github.com/ModdingTavern/TavernLib) server at all. Its 5-bit `RequestJoin` (type 9, `01001` plus three payload bits) is read as 8-bit 79, and the server logs `Unsupported message type: 79`.
- The community Quest build reads and writes the 8-bit field like a launcher client, so it joins any [TavernLib](https://github.com/ModdingTavern/TavernLib) server with no server mod. See joining community servers from Quest (see `quest/joining-community-servers.md`).
- An unknown type is dropped gracefully: one `Unsupported message type: N` log line and a length-prefixed skip, no throw, no disconnect. A client without a mod logs this once per join for each type the server sends it (for example 32 from [TavernLib](https://github.com/ModdingTavern/TavernLib) roles). That line is normal.
- One message is capped at about 1100 bytes (the send path refuses `byteCount + 2 + 1 > 1100`), with no fragmentation above KCP. Chunk at the application level. The reliable channel is ordered, so reassembly is concatenation. Overflowing it (64 queued packets) force-disconnects, so keep server sends small and throttled.

> **Trap: Two mods on one number, and one of them goes deaf**
>
> **Cause.** `Connection.SetHandler` overwrites silently. There is one handler per number per connection, so the second mod to register takes all of the first mod's traffic.
>
> **Rule.** A number is a wire contract, not a namespace. Take a number nobody else uses, and put your own channel or kind ids inside your frame.
>
> **Check.** Look the number up in the table below before you ship. On a test server, install both mods and confirm both still work.

## Stock message types

The stock enum `Alta.Networking.MessageType` (23 entries):

| Number | Name | Number | Name |
|---|---|---|---|
| 0 | None | 15 | ServerControlMessage |
| 1 | Debug | 17 | ConnectionPauseRequest |
| 2 | Error | 20 | SpawnEntity |
| 4 | ServerDiagnostics | 21 | EntityDestroyed |
| 6 | Ping | 22 | EntityMissing |
| 7 | ServerStatus | 23 | EntityMoved |
| 9 | RequestJoin | 24 | EntityInternal |
| 10 | RequestJoinResponse | 25 | SceneEntitySync |
| 11 | ClientIsReadyToSpawn | 26 | FileCacheRequest |
| 12 | RequestServerControl | 28 | SceneSerialize |
| 13 | ConfirmServerControl | 29 | InitialEntitySerialize |
| | | 30 | VoiceChat |

Gaps inside 5 bits: 3, 5, 8, 14, 16, 18, 19, 27 and 31. Nothing native references 31.

## Claimed numbers

"Shared" means one protocol deliberately spoken by two builds of the same project (a PC half and a Quest half, or a server half and a client half), not a clash. Proof level: the claims come from a static scan of about 250 mod DLLs (every constant passed to `SetHandler`, `Send`, `SendTo`, `SendToAll`, `SendToServer` or `Broadcast`) plus hand claims, cross-checked against source where we have it. A row means "this DLL uses this number", not "this ran live". Mods released after the scan may be missing.

| Number | Claimant | Direction | Purpose | Collisions |
|---|---|---|---|---|
| 18 | [SyncLib](https://github.com/MrDuckTheFifth/SyncLib), [TavernLib (MrDuck fork)](https://github.com/MrDuckTheFifth/TavernLib) (`NetworkPrefabManager`), used by [ATT Repair Shop Standalone](https://github.com/calebv2/ATT-Repair-Shop-Standalone) and [Portal Gun](https://github.com/calebv2/Portal-Gun); Quest ports [SyncLib Quest](https://github.com/TownshipHarbor/SyncLib), [Repair Shop Quest](https://github.com/TownshipHarbor/RepairShop), [Portal Gun Quest](https://github.com/TownshipHarbor/PortalGun) | both | `JsonSync`: server-assigned prefab hashes (`modHashIds.json`) in JSON chunks `SLCH1\|...` | shared by design. One handler per connection, so on a headset one port owns it and forwards to the others: [Repair Shop Quest](https://github.com/TownshipHarbor/RepairShop) hooks its join postfix at `Priority.Last`, after [Portal Gun Quest](https://github.com/TownshipHarbor/PortalGun), and [SyncLib Quest](https://github.com/TownshipHarbor/SyncLib) at Harmony priority -1000, after both |
| 30 | stock `VoiceChat`, [CircuitsVoiceChat](https://github.com/CircuitLord/CircuitsVoiceChat); QuestVoice speaks the same protocol | both | official voice; QuestVoice falls back to it, and a [TavernVoice](https://github.com/Nyx12012/TavernVoice) 2.0.3 server bridges [CircuitsVoiceChat](https://github.com/CircuitLord/CircuitsVoiceChat) clients on it | stock |
| 31 | FlycamBomb | both | | never run FlycamBomb beside another mod on 31. Avoid 31 for new work |
| 32 | [TavernLib](https://github.com/ModdingTavern/TavernLib) roles ([TavernLib roles API](https://github.com/ModdingTavern/TavernLib): `SendRoles`, `EntranceMessageHandler.LocalUser.Roles`); handled by TavernEssentials Quest | server to clients | roles, sent once per join and on change | none; [TavernLib](https://github.com/ModdingTavern/TavernLib) owns it |
| 33 | [TavernLib](https://github.com/ModdingTavern/TavernLib) (`TavernMessages.ReceiveSceneIndex`) | server to clients | the scene index; 1.5.2 sends only 32 | none; [TavernLib](https://github.com/ModdingTavern/TavernLib) owns it |
| 34 | [Tavern Native Menu](https://github.com/wolftech07/Wolf-s-core-mods) | | | a hand claim, not confirmed from its code (research only). Treat it as taken |
| 35 | [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) (PC and Quest); [TavernAnti](https://github.com/Nyx12012/TavernAnti) key guard | both | wire protocol 1: frame `ver8 kind8 msg16 seq8 fin8 string`, 800 char chunks, at most 8, kinds 1 to 16 in the PC release; friends OFFER, CONSENT and RECORD ride it. [TavernAnti](https://github.com/Nyx12012/TavernAnti)'s key guard (`KeyProto.WireType = 35`) also calls `SetHandler` on 35 | shared (TE PC, TE Quest). [TavernAnti](https://github.com/Nyx12012/TavernAnti)'s key guard checks at start for a loaded melon named `TavernEssentials` on the server; if it finds one, it never calls `SetHandler` on 35, so TE keeps the number (read from source). The pair has not been run together on a server |
| 36 | [TavernVoice](https://github.com/Nyx12012/TavernVoice) 2.0.x and QuestVoice | both | voice protocol, subtypes 0 Session, 1 SessionRequest, 2 GameVoiceUp, 3 GameVoiceDown, 4 Mode, 5 State, 6 Status | shared ([TavernVoice](https://github.com/Nyx12012/TavernVoice) and QuestVoice) |
| 40 | Hydrate or Diedrate Quest (PC and Quest) | both | Hydrate or Diedrate state, a 5-byte frame ver, kind, level times 10, flags | shared PC and Quest. Never install Hydrate or Diedrate beside another mod on 40 |
| 95 | [Portal Gun Quest](https://github.com/TownshipHarbor/PortalGun) | both | the Quest port's own traffic | none |
| 137 | [ArmorRestored](https://github.com/Nyx12012/ArmorRestored) (PC and Quest builds) | both | armour sync | shared PC and Quest |
| 155 | [BotCore.Server](https://github.com/Nyx12012/att-admin-bot), [BotCore.Client](https://github.com/Nyx12012/att-admin-bot) | both | bot tablet pages: frame `ver8 kind8 string`, Hello and Ask up, Menu and Answer down | shared by the server and client halves |

> **Note: Message 14 is unclaimed**
>
> The static scan also caught one mod's constant 14 in a send call, but that mod's source registers its handler on another number only. The scanner picked up a constant in another argument position. Read the source before you trust a scan row. 14 is still a stock gap and unclaimed.

## Picking a number that degrades safely

Every current client on a [TavernLib](https://github.com/ModdingTavern/TavernLib) server reads 8 bits, so a number above 31 is the normal choice. A mod's traffic can still meet a reader it was not meant for, such as a client half that meets a server that does not run the mod. To make a misread harmless, choose a number whose 5-bit shadows land on stock gaps.

A number `n` read by a 5-bit reader shows up as its low five bits (`n & 31`); check `n >> 3` too, for a misread in the other direction (that case is worked arithmetic, not traced in game code). Worked values for some claimed numbers (plain arithmetic, check yours the same way):

| n | n & 31 | n >> 3 | Both on gaps or harmless |
|---|---|---|---|
| 40 | 8 | 5 | yes |
| 95 | 31 | 11 (ClientIsReadyToSpawn) | no |
| 137 | 9 (RequestJoin) | 17 (ConnectionPauseRequest) | no |
| 155 | 27 | 19 | yes |

95 and 137 shadow onto real stock types. A number like that is safe only while it travels between 8-bit peers that run the mod, which keeps the shadows out of play; nobody has tested what a 5-bit reader does with one. [BotCore](https://github.com/Nyx12012/att-admin-bot) chose 155 for this reason (`155 & 31` = 27, `155 >> 3` = 19, both gaps); a new mod should pick a free number with the same property.

## Join marks

A join mark is not a message number: it is a 32-bit word a client mod appends to its `RequestJoin` so the server half can tell at join that the mod is installed. Unmodded servers ignore the extra bits because messages are length-prefixed. Two mods that write the same mark cannot be told apart, so marks need their own registry. The known ones are four ASCII bytes:

| Mark | Text | Mod |
|---|---|---|
| `0x51465231` | `QFR1` | [QuestForest](https://github.com/Nyx12012/QuestForest) |
| `0x514F5731` | `QOW1` | [QuestOverworld](https://github.com/Nyx12012/QuestOverworld) |
| `0x51504331` | `QPC1` | [QuestPCContent](https://github.com/Nyx12012/QuestPCContent) |

Pick a new mark that is not in this table, and make the server half scan several trailing words rather than only the first, since several mods may mark the same join. How the marks are written and read is on the forest and the overworld on Quest (see `quest/forest-and-overworld.md`) and the trap is on the Quest trap list (see `quest/quest-traps.md`).

## How to claim a number

1. Read the claimed table above and pick a free number from 32 to 255. Avoid every number in the table.
2. Prefer a number whose `n & 31` and `n >> 3` are both stock gaps (3, 5, 8, 14, 16, 18, 19, 27). Mods claim 18 above, for traffic between 8-bit peers; a stock 5-bit client does not register that handler, so a shadow that lands there is dropped as unknown (reasoned, not tested).
3. Check it against a fresh scan of the mods your players run beside yours. The method is small: walk each DLL's IL for calls to `SetHandler`, `ClearHandler`, `HasHandler`, `TryGetMessageHandler`, `Send`, `SendToAll`, `SendToServer`, `SendTo` and `Broadcast` and record the constant first argument.
4. Use one number per mod and put sub-channels inside the frame: a version byte and a kind byte first, as [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) does, or a kind byte first, as [TavernVoice](https://github.com/Nyx12012/TavernVoice) does.
5. Publish the number in your README so the next author can find it, and never change it once players run the mod: the old and new builds would stop understanding each other.

> **Rule: Authorise on the connection, not the avatar**
>
> The connection tells you which session sent a frame. Trust `connection.UserInfo` (set once at join), never identity read from the player's avatar, which the player's own client controls. See designing a two-sided mod (see `server/two-sided-mods.md`).

> **Check: Proving a new number is clean**
>
> Run your mod together with every mod that shares its install base on a test server. The client log must show no `Unsupported message type` line for your number on a client that has your mod, and both your mod and the others must still do their job.


---

# Hash registry

File: `reference/hash-ranges.md`

Custom item, prefab and skill hashes claimed by known mods.

Mods that add items, prefabs, stats, liquids or skills give each one a number the game stores and sends. Once a save contains that number it is permanent. This page lists the numbers known mods have claimed, the number spaces they live in, and the rules that keep a new claim from colliding with the game or with another mod. Where the vanilla hashes come from is on prefab and component data (see `reference/prefab-data.md`).

## The rules

> **Rule: A hash in a save is forever**
>
> A prefab, stat or skill hash written into a player or world save must keep meaning the same thing for as long as that save exists. Removing it makes the load throw (the skill-tree writer throws on a missing hash); reusing it for something else turns old items into the new thing. Never reuse a number, and never reorder a list of hashes a mod ships.

- **Prefab and item hashes fit 16 bits.** A cloned prefab's hash must fit 16 bits, and the clone's `Item` must carry its own `hash` equal to its registry key, or docked copies shuffle the inventory on rejoin. Never call `OnValidate` on a clone: it re-hashes to `GetInstanceID() & 0xFFFF`, which differs per process. See registry injection (see `systems/registry-injection.md`).
- **Material numbers fit 16 bits too.** A material number above 65535 cannot survive a 16-bit material field. 69420, which one published example uses, is such a number (research only).
- **Skill hashes are 1 to 65535.** The skill message writes the hash with `SerializeBits(hash, 16)`. A client that lacks the skill gets `Get(hash)` null and throws, so a brand new skill hash means every client in the chunk needs the mod. Hashes injected on the server only should stay above 65535 so they can never reach the wire. See skills and progression (see `systems/skills-and-progression.md`).
- **Check a block against the vanilla table.** A random block can contain shipped prefabs. The block 64101 to 64199 turned out to hold five vanilla hashes (64118, 64134 the Elevator Puzzle Crank, 64136, 64146 the Carrot Half Burnt and 64172 the Curled Wooden Handle), which is why every claim is checked against the full prefab catalogue first.
- **Where to pick.** A workable method: pick a random block in 40000 to 63999, check it against the tables on this page and against the full vanilla catalogue, and record the numbers in a lock file that ships with the mod's source. [Crucible](https://github.com/WatermelonFrogy/Crucible) hashes item names anywhere in 10000 to 65534. Server-assigned schemes ([SyncLib](https://github.com/MrDuckTheFifth/SyncLib) over message 18) hand out hashes per world from the server and record them in `modHashIds.json`.
- **Fixed hashes for Quest.** A mod whose hashes are baked in (rather than server-assigned) makes porting easy: the headset build must produce the identical shape, and the port keeps the numbers unchanged. [Satchel](https://github.com/Cheeto35/Satchel) is the example.
- **What a client without the mod sees.** A custom component hash a client has not registered makes it log `Missing hash <n> for type <Component>` and shows nothing for that component; a custom `LiquidDefinition` it lacks arrives as a null liquid. Both are cosmetic breakage, not a disconnect, so content of that kind can reach stock clients if the missing look is acceptable. This is read from the decompiled game, research only; see mixed servers (see `systems/magic/mixed-servers.md`) for the piece-by-piece reading.

## Number spaces

These are separate spaces. The same number can mean different things in each, so always say which one you mean.

| Space | Width | Where you meet it | Notes |
|---|---|---|---|
| Prefab hash | 16 bit | save strings, `spawn` console verbs, `PrefabManager.GetPrefab(uint)` | Forever once saved. Bot item codes are prefab hashes. |
| Item registry hash | 16 bit | `HashedGeneralValue<Item>.items`, `PickupDock.dockedTypeHash` | Not the prefab hash: Flint prefab 39484 docks as type 42570; Copper Ingot prefab 32850 is Item 5802. |
| Component hash | 32 bit | save strings | `string.GetHashCode` (dual-djb2) of the component type name, derivable at run time. |
| Stat hash | | `StatDefinition` | Mods can add native stats here. |
| Skill hash | 1 to 65535 | skill messages, [CustomSkillsAPI](https://github.com/CG-Nik/CustomSkillsAPI) | Clients need the skill. |
| Skill-tree slot hash | `uint` | progression tree assets | Parents in [CustomSkillsAPI](https://github.com/CG-Nik/CustomSkillsAPI) are a `List<uint>` of slot hashes; slots used only on the server can sit above 65535. |
| Liquid hashes | | liquid effects, presets, `LiquidDefinition` | Vanilla tables on prefab and component data (see `reference/prefab-data.md`). |
| Material hash | | `PhysicalMaterialPart` materials | Used by material libraries. |
| Logic wiring id | | `Logic_Context`, `GlobalLogicManager` (prefab 967932020) | Save data, restart-safe: a third id category beside entity ids (which churn) and prefab hashes (forever). |

## Claimed item and prefab numbers

Proof level per row is the mod's own status (see each mod's catalog page). The numbers themselves come from lock files, a static scan and the mods' sources.

| Range | Mod | What | Notes |
|---|---|---|---|
| 10201 to 10203 | [DyeingAPI](https://github.com/CG-Nik/DyeingAPI) with [MateriaLib](https://github.com/Circl-NoE/ATTMateriaLib) | Colorless Leather, Canvas and Rope materials, made from Water 44872 | Material space, not prefabs. Clients need [MateriaLib](https://github.com/Circl-NoE/ATTMateriaLib) too. From a static scan of the release DLL. |
| 20482 to 20488 | Custom Ingots (VMan) | example ingot prefabs | Config-chosen, so a server may use other numbers. From a static scan. |
| 52400 to 52403 | [Satchel](https://github.com/Cheeto35/Satchel), kept by SatchelQuest | satchel items | Fixed hashes; the Quest port must keep them. |
| 52830 to 52853 | [ArmorRestored](https://github.com/Nyx12012/ArmorRestored) | armour items | Goes with message 137. |
| 64720 to 64759 | unclaimed | | Checked clear of vanilla prefabs; no public mod holds it. |

## Skill and skill-tree numbers

| Number | Mod | What | Notes |
|---|---|---|---|
| 60198 | [StingerReadded](https://github.com/CG-Nik/StingerReadded) | Power Stinger skill | Cut from vanilla with no tree slot; the mod gives it one. |
| 60199 | [StingerReadded](https://github.com/CG-Nik/StingerReadded) | Power Stinger's slot on the Melee tree | |
| 51077 | [StingerReadded](https://github.com/CG-Nik/StingerReadded) | "Side Power Hit" slot: a PowerHit clone using the HandOnSide pose | The pose's sounds come from [HandOnSideStructurePatch](https://github.com/CG-Nik/HandOnSideStructurePatch). |
| 21572 | vanilla | Power Shockwave skill | Not a claim. |
| 20080, 60870 | vanilla | slots of the shipped, disabled DevDebug Skill Tree | A mod can replace that tree's contents by reflection to host a new branch. Not a claim, do not reuse. |
| 32200 | vanilla | Profession Upgrade Shrine prefab | Not a claim. |

[CustomSkillsAPI](https://github.com/CG-Nik/CustomSkillsAPI) takes skill hashes from 1 to 65535 and parents as `List<uint>` slot hashes; any mod built on it claims its own numbers in those spaces.

> **Trap: A save throws on load after a mod update**
>
> **Cause.** A hash the save contains was removed, renumbered or reused.
>
> **Rule.** Keep every shipped hash, in the same order, forever. A later version must still register every hash an earlier version shipped.
>
> **Check.** Keep a world saved with the previous version and load it with the new one before release.

> **Trap: Clients throw a null reference when someone uses a new skill**
>
> **Cause.** The skill hash is above 65535 (truncated on the wire), or a client in the chunk does not have the mod, so `Get(hash)` returns null.
>
> **Rule.** Skills that reach clients use 1 to 65535 and need the client mod; server-only hashes stay above 65535.
>
> **Check.** Join one client without the mod and trigger the skill near it.

> **Quest: Quest ports keep the numbers**
>
> A Quest port of a mod with fixed hashes must use the identical numbers, or items made on PC turn into something else on a headset in the same world. Server-assigned schemes (message 18) work unchanged because the server is the authority.


---

# Prefab and component data

File: `reference/prefab-data.md`

Where prefab names, hashes and component ids come from and how to query them.

Every mod that spawns, finds, filters or writes save strings needs prefab hashes, and anything that edits save strings needs component hashes too. This page says where those numbers come from: the game's own registry at run time, the public catalogues other authors maintain, and the tables that can be derived from them. It gives their counts, how to read the catalogues and query the live registry, a table of hashes checked against a live dump, and the vanilla liquid hashes. For how prefabs and entities behave in code see entities, prefabs and hashes (see `server/entities-and-prefabs.md`); for the save-string format see save strings (see `systems/save-strings.md`); for numbers mods have claimed see the hash registry (see `reference/hash-ranges.md`).

## Sources of truth

There are three, in order of authority.

1. **The running game.** `Alta.Networking.PrefabManager` holds every prefab the build ships. A live dump of `PrefabManager.AllPrefabs` taken on the PC build listed 1,346 prefabs with `name`, `hash` and `CanBeSpawnedThroughCommand`. That flag is the only real answer to "can the `spawn` command make this": 1,118 of the 1,346 carry it, far more than the 820 the cloud-era capture marks spawnable.
2. **Public catalogues by other authors.** [att-string-transcoder](https://github.com/mdingena/att-string-transcoder) (mdingena, MIT) ships `src/types/ATTPrefabs.ts` (every top-level prefab with its name, hash and embedded entities and savable components) and `src/types/ComponentHash.ts` (component name to hash). [attprefabulator](https://github.com/edencomputing/attprefabulator) (Twidge, MIT) ships `data/spawnables.db`, an NeDB file captured from the cloud-era `spawn list`. att-liquids (mdingena, MIT) ships the liquid effect, preset and visual tables.
3. **Community spreadsheets.** A community item list carries item images keyed by prefab, and a community visual slot reference workbook carries annotated slot maps per prefab. Their licence is unknown, so link to them rather than republish them.

The transcoder catalogue has 1,334 top-level prefabs against the live dump's 1,346. We have not reconciled the difference row by row; when they disagree, trust the live registry of the build you run.

## Deriving tables from the catalogues

The MIT sources convert cleanly to plain JSON tables, so that a tool does not depend on TypeScript at run time. The result is derived data, publishable with attribution to the source projects. What a conversion yields:

| Table | Entries | Built from |
|---|---|---|
| Prefabs | 1,334 prefabs with name and hash, 820 flagged spawnable | `ATTPrefabs.ts` plus `spawnables.db` |
| Component hashes | 170 savable components, name to hash | `ComponentHash.ts` |
| Component carriers | 133 components, each with the prefabs that carry it | `ATTPrefabs.ts`, walked prefab, embedded entity, savables |
| Liquids | 12 effects, 9 presets, 58 visual chunks, 47 visual appearances | att-liquids `src/types/*.ts` |

Sample component hashes: `PickupDock` 2592242915, `Pickup` 1454441398, `DurabilityModule` 1871432223.

### Reading the catalogue, and checks worth keeping

Read `ATTPrefabs.ts` with indentation as grammar: 2 spaces is a top-level prefab, 6 an embedded entity, 10 a savable component. That is what makes "which prefabs carry component X" answerable; a flat text search for a component name silently matches the wrong prefab. Build the carrier table once and read the answer from it.

Make the conversion fail on any surprise. Assert known values (`Arrow` 56460, `Bow` 56546, `Iron_Ore` 61652, `Arrow_Shaft_Wooden` 29772) and the catalogues' known quirks exactly, so drift is loud:

- two hashes appear under two names each in the transcoder catalogue: 31046 and 56012;
- `spawnables.db` carries two dev test cubes that are not real prefabs, 29058 and 39622, which are excluded;
- 15 components carry prefabs in the dump but are absent from `ComponentHash.ts`: `AddUnlockToPlayer`, `AdditionalOwnedDock`, `AreaOfInfluenceSender`, `ClimbingTowerProgressionVisualizer`, `ClimbingTowerTeleporterNode`, `FireDissolve`, `GenericAssemblyStation`, `GrowerGroup`, `GymnasiumOnDemandPrefabSpawner`, `ManualCondition`, `OneTimeUpgradeInteraction`, `OrbBasinVfxController`, `PickupDockPedestalSpawn`, `RepairableObjectComparisonCondition`, `WoodcutTree`.

A curated item list can be checked against the same tables. The item codes of [ATT Admin Bot](https://github.com/Nyx12012/att-admin-bot) are prefab hashes: its list holds 1145 codes in 2.3.5, among them `Player Grave 28202` (an embedded prefab, not top-level).

> **Dead end: Harvesting liquid effect hashes live**
>
> Capturing liquid effect hashes from a running game is wasted work: att-liquids already publishes them. Vendor that instead.

## Names, hashes and what is safe to key on

- `name` in the tables is the transcoder's underscored spelling (`Iron_Ore`). Search code should lowercase and strip `_` and spaces rather than assume word order: `Wooden Arrow Shaft` is `Arrow_Shaft_Wooden`.
- There are four item-name vocabularies per hash: two catalogue spellings, the live game name, and the state-aware `parsePrefab` of [att-voodoo-server](https://github.com/mdingena/att-voodoo-server). Never key a table on a guessed name; key on the hash. See item naming (see `server/item-names.md`).
- The spawnable flag from the cloud-era capture is for UI filtering only. The live authority is `CanBeSpawnedThroughCommand` on the server.
- A prefab hash is the number in the save string and in `spawn` verbs. It never changes and is safe to store.
- A component hash is .NET `string.GetHashCode` (dual-djb2) of the component type name. It was checked against the catalogue eight times, so you can derive it at run time without a table.
- `PickupDock.dockedTypeHash` is a run-time Item registry hash, not the prefab hash, and is in no public catalogue: Flint prefab 39484 docks as type 42570. Learn it per item by capturing a real pouch, or from a run-time dump of the server's Item registry (250 stackable items). A pouch of N items is one child plus `quantity` on a `PickupDock` entity, not N children. Verified by rebuilding Flint times 30.
- Entity ids churn on restart; prefab hashes are forever; logic wiring ids (`Logic_Context`, `GlobalLogicManager` prefab 967932020) are save data and survive restarts.

> **Trap: npm att-string-transcoder 3.2.0-beta.1**
>
> **Cause.** The beta tag is older code than 3.1.2, despite the higher number.
>
> **Rule.** Pin `att-string-transcoder` 3.1.2.
>
> **Check.** `npm ls att-string-transcoder` shows 3.1.2.

## Querying the live registry

On the server, the registry API is:

```csharp
// Alta.Networking.PrefabManager (static)
IEnumerable<NetworkPrefab> AllPrefabs
NetworkPrefab GetPrefab(string name)
NetworkPrefab GetPrefab(uint hash)
void PrepareSpawnSetups()

// NetworkPrefab
uint Hash
string name
bool CanBeSpawnedThroughCommand
NetworkEntity Entity
```

Call `PrefabManager.PrepareSpawnSetups()` once before the first `AllPrefabs` walk, as the native `spawn list` does. Look up by hash, not by name: the native `spawn find` is a case-insensitive substring match on `prefab.name`, fine for a search box and wrong for a data table. From the console, `spawn list` and `spawn find <text>` answer the same questions without code. The prefab map builds about 4 s before the first chunk on a server, so code that adds to it must run from `PrepareSpawnSetups` or earlier; see registry injection (see `systems/registry-injection.md`).

To keep the answers, dump the registry once per game build, as text, and diff it against the last dump. The method is on runtime probes (see `setup/runtime-probes.md`). A dump of that kind contains the game's own text, so keep it to yourself.

## Hashes checked against a live dump

These come from the live `PrefabManager.AllPrefabs` dump, cross-checked against the community item code list. Names are the registry's own spelling.

| Prefab | Hash | Spawnable by command |
|---|---|---|
| Profession Upgrade Shrine | 32200 | yes |
| Skill Orb | 17270 | yes |
| Skill Orb Replacer | 23526 | yes |
| Bought Skill Orb Replacer | 42842 | no |
| Torch | 56698 | yes |
| Lockbox / Lockbox Docks | 6974 / 2226 | yes |
| Storage Chest | 63826 | yes |
| Structure Chest | 35280 | yes |
| Crate | 36180 | yes |
| Storage Crate Redwood Open / Closed | 32788 / 59594 | yes |
| Post Box / Send Post / Mail Deposit Box | 9562 / 53190 / 64204 | yes |
| Pouch / Pouch Training | 38942 / 57348 | yes |
| Hoarder Bag / Wooden Bag / Ore Bag / Timber Bag / Bag | 54214 / 30060 / 64560 / 25122 / 35324 | yes |
| Quiver | 64640 | yes |
| Woodcut Wedge (chopped wood; a catalogue calls it "Wood") | 47118 | yes |
| Iron Ore | 61652 | yes |
| Carrot Full Ripe | 58838 | yes |
| Arrow / Bow | 56460 / 56546 | yes |
| Cauldron Medium / Cooking Stand | 45082 / 6742 | yes |
| Spirit Mode Doorway | 19296 | no |

More hashes under their registry names, prefab hashes unless marked Item:

| Prefab | Hash | Note |
|---|---|---|
| Repair_Box | 3458 | native craft-in, build-out station |
| Book / Page / Paper | 44174 / 40320 / 37066 | Duplicate_Paper_Variant 11048 |
| Lectern / Lectern_Flat / Bookshelf | 59986 / 45828 / 64316 | |
| Smelter | 44646 | `debugFuelDuration` lives here |
| Forge | 11872 | a fresh `spawnat` arrives rotated -90 degrees on X |
| ChiselDeck | 37398 | 44380 is the hand chisel |
| Decrafting Deck | 62244 | splits tool assemblies only |
| Gymnasium_Prefab_Spawner / Gymnasium_Teleport_Tablet / Gymnasium_Xp_Display_View | 25312 / 2718 / 57304 | the spawner ships with an empty list |
| MicroTutorial Face Orb | 8108 | enters the tutorial Domain |
| OneTimeUpgradeInteraction stat station / heart receptacle | 46992 / 9566 | |
| Discovery Landmark | 37940 | carries a Landmark |
| Disk Encounter | 65062 | saved prefab with its own SpawnArea |
| Elevator | 44898 | |
| Lamp Post / Ceiling Lantern Lit | 18244 / 32476 | |
| Flame Step Effect Proto / MRK Lantern Fire / Wall Torch Holder | 24020 / 29468 / 3786 | real heat sources |
| Copper / Gold / Iron Ingot | 32850 / 30092 / 23012 | Item: Copper Ingot 5802, Gold Ingot 17090 |
| Copper Ore | 2484 | Item 42614 |
| Turabada | 13804 | Large 41172, Short 63878, Gold 37176, Iron 8298, Silver 45716, Mythril 62968, Copper 39056 |
| Generic Stone | 24360 | shared by 6 boulders and 14 Turabada |
| Potion_Medium / Gourd_Canteen | 23644 / 29032 | vessels, from save-string work rather than the dump; swap the root prefab to change vessel |

Progression tree assets under `Resources/ProgressionTrees/`, from a run-time probe:

| `ProgressionPath` | Asset | Enabled | Slots |
|---|---|---|---|
| 0 Forging | Forging Skill Tree | yes | 7 |
| 1 Woodcutting | Woodcutting Skill Tree | yes | 6 |
| 2 Mining | Mining Skill Tree | yes | 9 |
| 3 Chiseling | Chiselling Skill Tree | no | 3 |
| 4 Cooking | Cooking Skill Tree | no | 0 |
| 5 Melee | Melee Skill Tree | yes | 6 |
| 6 Ranged | Ranged Skill Tree | yes | 11 |
| 7 DevDebug | DevDebug Skill Tree | no | 2 (slots 20080, 60870) |

Note the asset spelling "Chiselling" against the enum's "Chiseling": the kind of mismatch that breaks name-keyed lookups.

## Liquid hashes

From att-liquids. Effects: Heal 48456, Feed 3280, Nourish 20046, SpeedIndirectEffect 6764, PoisonoverTime 29250, DamageIndirectEffect 654, DamageProtectionIndirectEffect 64858, TeleportToOverworld 27214, BuildupTeleportToOverworld 42574, Inate 22728, LuminosityIndirectEffect 65294, RevealEffect 62720.

Presets: HealthPotion 15340, Poison 46018, TeleportPotion 27100, Water 44872, DamageBuffPotion 13764, DamageResistPotion 19126, SelfDamagePotion 1180, FeedReductionDebugPotion 63318, NourishReductionDebugPotion 51002.

A live registry dump names some of the same effect assets differently: `Inate` 22728, `Teleport Home` 44252, `Teleport Original Respawn` 27214 (the catalogue's TeleportToOverworld), `BuildupTeleportToOverworld` 42574.

Authoring rules, verified: infinite liquid is `contentLevel 99999999`; a negative `strengthMultiplier` makes a debuff; times 0 disables an effect.

> **Trap: The potion renders white**
>
> **Cause.** Liquid colour channels are Unity floats from 0 to 1. Values on a 0 to 255 scale still spawn but clamp to 1. att-liquids and the transcoder write colour raw, so they repeat the bug if you feed them 0 to 255.
>
> **Rule.** Keep colours in 0 to 1. If any channel is above 1, divide all three by 255 together.
>
> **Check.** Decode the string and read `r`, `g`, `b`.

## Save strings and the tools that read them

Live strings carry the full 165-entry component-version tail. The transcoder re-encodes minimal and canonical, so a 2,494 character live string becomes 443. Decoding live captures is verified; spawning an authored canonical string had not been tested live when we last checked. `spawn string-raw <string>` returns the spawned identifier and honours the baked position and rotation; `spawn string <player> <string>` ignores them and spawns at the player. `repeat <count> <interval> <command>` is a native console verb.

Strings are consumed when an entity is born, so there is no in-place edit: the working loop is spawn a replacement at the same transform, then delete the old one (the replacement gets a new id). A save-string editor is the catalogue, slot maps, decode, edit and diff wrapped around that loop.

## What you may redistribute

Tables derived from the MIT sources can be shared with attribution to [att-string-transcoder](https://github.com/mdingena/att-string-transcoder), [attprefabulator](https://github.com/edencomputing/attprefabulator) and att-liquids. A trimmed `name,hash` list of the prefabs would be about 40 KB (an estimate). Do not redistribute the community spreadsheet images or slot maps (licence unknown), game UI art, or any text dump of the game itself.

