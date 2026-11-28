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

This file is volume 11 of 13: Traps and dead ends, part 2 of 2. Links written as (see `path`) name a handbook page. A page that is not in this file is in one of the other volumes:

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
- `ATT-MODDING-VOL-12-history-reference.md`: History, studies and reference tables
- `ATT-MODDING-VOL-13-mods.md`: Mod catalog, one entry per mod

---

# Tooling and process dead ends

File: `traps/dead-ends/tooling-and-process.md`

Config, deploy, reverse engineering, bots and launcher approaches that do not work, and the ones that only look dead.

This page covers the dead ends that are not about the game's runtime but about how you build, ship, inspect and operate mods: config loaders, live deploys, decompiler habits, probe scripts, launcher addon seams, admin panel design, and a few product and licensing calls. It ends with the other side of the ledger: results that were written off and later made to work. Read that last section before you accept any "impossible" verdict, including the ones on this site.

Each entry carries a verdict. **Final** means the mechanism closes the route. **Conditional** means a named change would reopen it. Where a claim is research only or was never checked live, the entry says so.

Related trap lists: Config and migration (see `traps/config-and-migration.md`), Build, reverse engineering and file scanning (see `traps/build-and-reverse-engineering.md`), Launcher addons (see `traps/launcher-addons.md`) and Two-step writes and admin surfaces (see `traps/admin-surfaces.md`).

## Config, deploy and packaging

### An additive "merge only missing keys" config loader as the way to ship a changed default

**Tried.** The normal, correct-looking config pattern: on boot, fill in any key the operator's file lacks from the shipped defaults, and never touch keys it already has.

**Why it fails.** It is correct for new keys and silently wrong for a redefinition. A server that has already written its config file keeps the old value forever, so a corrected default never lands, and the symptom is indistinguishable from a missed deploy. Two typical shapes: a price table that stays broken no matter what ships in the DLL, and a definition where the operator's file keeps an obsolete effect spec and the corrected one merges straight past it.

**Verdict.** Final for redefinitions. Still correct, and still in use, for pure additions.

**Instead.** An explicit migration function, gated on the live entry still equalling exactly what you previously shipped, field for field. If any field has been tuned by the operator, leave it alone and log a line naming what you would have written. Run the migration alongside the additive merge, not instead of it. A brand-new config section is a pure addition, so the additive merge is right there. See Config and migration (see `server/config-and-migration.md`).

> **Trap: A fixed default never reaches a live server**
>
> **Cause.** The additive merge sees the key already present in the operator's file and skips it, so the old value wins.
>
> **Rule.** Every changed default ships with a migration gated on the old shipped value.
>
> **Check.** Start the new build against a config file written by the previous build, and read the live value back.

### `scp`-ing directly over a DLL the running server has loaded

**Why it bites.** The file is in use by the running process.

**Verdict.** Final as an operational rule. `scp` to a `.new` name, then `mv` it into place. See Deploying mods to a live server (see `hosting/deploying-mods.md`).

### Grid-based plot mechanics keyed on the cloud-era `##-##` chunk scheme

**Why it fails.** That grid scheme is a different thing from the named chunks the live accessors expose, and it is not reachable from them.

**Verdict.** Conditional. It would need the grid maths recovered in a dedicated reverse engineering pass.

**Instead.** Rework onto named chunks or position radii. See The chunk grid (see `server/chunks.md`).

## Reverse engineering and tooling

### `strings`, or any ASCII byte scan, to find string literals in a .NET DLL

**Why it fails.** .NET string literals live in the `#US` heap as UTF-16LE, so an ASCII-mode scan never matches them. Worse, in one environment `strings` was not installed at all and the pipeline reported a clean "no matches": a silent false negative that reads exactly like a real absence. A raw `grep -a` of a .NET DLL finds only type and member names (UTF-8 metadata identifiers); every string literal reads as absent.

**Verdict.** Final for literals. Byte scanning stays valid for metadata identifiers.

**Instead.** `ilspycmd -t <TypeName> <dll>` with [ilspycmd](https://github.com/icsharpcode/ILSpy), and read the decompiled source. See Reverse engineering the game (see `setup/reverse-engineering.md`).

### A PowerShell recursive scan to prove a file is absent

**Why it fails.** It returned confident false negatives at least twice (`Get-ChildItem -Recurse -Include`, and `Get-ChildItem -Recurse | Where-Object Name -match`) for files that were definitely present. Clean return, no error, empty result.

**Verdict.** Final as a rule: PowerShell scans confirm presence only. Prove absence with Bash `ls`, `find` or `grep -rl`, which fail loudly.

> **Trap: A check passes because the tool found nothing**
>
> **Cause.** Some tools return an empty result instead of an error. A sibling of the PowerShell case: `docker compose logs | grep` silently truncates (use `grep -a`).
>
> **Rule.** Treat "nothing found" as unproven until a tool that fails loudly agrees.
>
> **Check.** Run the same search for something you know is there. If it also finds nothing, the search is broken.

### Invoking `csc.exe` from Git Bash or MSYS

**Why it fails.** MSYS path conversion rewrites compiler switches into paths: `/nologo` becomes a Git install path and every `/r:` becomes a bogus source path. The result is phantom `CS2001` errors that implicate innocent source files.

**Verdict.** Final.

**Instead.** PowerShell with native drive-letter paths and the `&` call operator. See Build environment for PC mods (see `setup/pc-environment.md`).

### Grepping the decompile to verify a Unity asset-name binding

**Why it fails.** The assembly contains code only. Six real, load-bearing community name bindings return 0 hits across 461,996 lines because they live in scenes and prefabs, not code. This is structural, not a tooling gap. Item names, stat names, material names and slot layout positions are all asset-side and invisible to any decompile.

**Verdict.** Final.

**Instead.** One of three routes. A runtime probe that dumps the hierarchy, renderers or stats. A static parse of the shipped level and asset files: dumping `level0` to `level8` finds `Overview Camera` and `Stat Bars` in levels 4 to 6, though it shows what ships, not what the running game instantiates or renames. Or avoid names entirely and bind to component types, remembering that a type existing does not make it the right type. See Runtime probes and a game reference index (see `setup/runtime-probes.md`).

### `ilspycmd -l` to enumerate methods

**Why it fails.** `-l` lists types only (`c`, `i`, `s`, `d`, `e`). There is no method mode.

**Verdict.** Final. Use a `dnfile` TypeDef plus MethodList walk, or a full decompile plus grep.

### `dotnet tool install -g ilspycmd` without a version pin

**Why it fails.** Resolving "latest" failed on the observed setup with a `DotnetToolSettings.xml` error.

**Verdict.** Conditional. It is specific to that SDK (9.0.304) and the tool feed's state at the time. `--version 9.0.0.7889` is known good.

```powershell
dotnet tool install -g ilspycmd --version 9.0.0.7889
```

### Reverse engineering the wrong launcher DLL

**Why it wasted time.** The DLL that looks like the community launcher's mod is byte-identical to the patched game assembly `Root.Township.dll` (same md5), so its type references say nothing about the launcher at all.

**Verdict.** Final. The real launcher mod is the much smaller `TavernLib.dll` beside it ([TavernLib](https://github.com/ModdingTavern/TavernLib)). Identify it by file hash, never by size: the same logical library has been seen at 30,720 bytes in one release and about 133 KB in another, so a size, or any decompiled line count derived from one build, identifies a release rather than the artifact. And [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) is open source: read its source rather than reverse engineer it.

### UnityExplorer `startup.cs` scripts larger than about 15 KB

**Why it fails.** [UnityExplorer](https://github.com/sinai-dev/UnityExplorer)'s `ConsoleController` assigns the file text to a console `InputField` whose `characterLimit` is 16000, and then compiles the truncated `InputField` text. A probe body of about 106 KB died with a bogus `CS1039` at a valid line near character 16000. The compiler itself has no cap. Offline `csc` verification passes happily, so the failure is invisible until the first live run.

**Verdict.** Final for the startup path.

**Instead.** A bootstrap under 16 KB that reads the real body from a sibling file and passes it to `ConsoleController.Evaluate(string, bool)` through reflection. That overload compiles its argument directly and never touches the `InputField`. Defer one frame (for example through `Application.onBeforeRender`) to avoid evaluator re-entrancy, and make the bootstrap delete both scripts before evaluating, so a compile failure cannot re-arm itself on the next launch. The [UnityExplorer](https://github.com/sinai-dev/UnityExplorer) console is unclickable in VR, so the `startup.cs` pattern is the only way to run a probe in a headset session. See Runtime probes and a game reference index (see `setup/runtime-probes.md`).

### Patching a method you did not verify exists

**The concrete case.** `ChunkPrefabPointer.OnPointerSpawned` does not exist: zero hits in 462k lines. The name was invented and the Harmony patch was silently dead. No crash, no error; the feature just never did anything. This is the failure mode reflection buys you.

**Verdict.** Final. The real hook is a postfix on `Alta.Chunks.ChunkPrefabPointer+PointerInstance.set_Spawned`, which fires once per spawn and again with `null` on unload (filter that out).

The same trap in a different shape: `PostProcessProfile.settings` is a public field, not a property, so a `GetProperty` lookup returns null and the entire post-processing block goes inert. `sharedProfile` is a field too, and `HasInstantiatedProfile` is a method.

> **Rule: Assert at boot that every patch target bound**
>
> Harmony and reflection report nothing when a name does not resolve. Log the resolved `MethodInfo` or `FieldInfo` for each target at startup and fail loudly on null.

### `Camera.main` as a ray origin or view transform

**Why it fails.** `Camera.main` is null in this build: nothing in the scene is tagged `MainCamera`. Verified in a live runtime camera census (24 cameras, none tagged) at two separate points in one run.

**Verdict.** Final for this game build.

**Instead.** Resolve and cache the camera under the player controller named `"VR Head (eye)"` with `stereoEnabled == true`. Fall back to the highest-depth `stereoEnabled` camera, never `allCameras[0]`, which can hand back a fallback camera or a spyglass scope.

### `XRSettings.showDeviceView = false` and camera `targetDisplay` routing

**Tried.** Controlling where a detached desktop editor camera renders by toggling device view, or re-routing the display index from 0 to 2 to 1.

**Why it fails.** Both were confirmed no-ops or footguns in this build's XR pipeline; neither actually controlled flat-screen visibility.

**Verdict.** Final for this build. It may differ on a different XR subsystem version, which was not tested.

**Instead.** A plain extra `Camera` at display 0 with a high render depth, painted over the always-present desktop mirror.

### Forking a community mod directly into this build pipeline

**Why it does not just compile.** Two independent obstacles. Technical: most community mods are written in modern C# (file-scoped namespaces, pattern matching, null-conditional and null-coalescing operators) targeting `net472`, and must be down-ported before they compile through a `/langversion:5` Framework `csc` path. Licensing: most surveyed artifacts carry no licence at all, and without one you have no permission to fork.

**Verdict.** Conditional on both counts. The technical constraint goes away if a `net472` build migration is validated. Community mods targeting `net472` do run on this loader, that much is established, but the runtime itself really is net35 ([MelonLoader](https://github.com/LavaGang/MelonLoader)'s startup log reports `Runtime Type: net35`) and no build raised to `net472` has been live-tested, so treat the migration as promising and unverified. The licensing constraint does not go away.

**Instead.** Study the seam the community mod reveals, then write your own. That is the standing posture unless an artifact is explicitly licensed. For porting with permission, see Publishing a port (see `porting/publishing-a-port.md`).

### A test stub looser than the real API

**Why it bites.** A stub that accepts more than the real signature does is worse than no stub: it makes broken code pass.

**Verdict.** Final as a rule. Mirror real signatures exactly. See Offline check suites (see `testing/offline-suites.md`).

## Bots, panels and launcher addons

### Wrapping `ClientLauncher._do_launch` to detect game launches

**Why it fails.** `_do_launch` returns early on six separate failure paths before it ever reaches a real launch, among them a missing executable, a bad username, a password-needed recursive retry, a not-whitelisted rejection and a cannot-reach-server fallback to a headless launch. A naive wrapper records phantom sessions on every one of them.

**Verdict.** Final.

**Instead.** Proxy the `subprocess` name in `client.core.launcher_window`. Its `Popen` calls are the only `Popen` call sites in that module, and each one starts the game. See Writing a launcher addon (see `launcher/writing-addons.md`).

### Using `register_post_auth_hook` as the "right before a game launch" seam

**Why it fails.** The normal, non-headless launch path skips this hook entirely for localhost servers, and the headless launch path never calls it at all. It misses exactly the two cases most relevant to a self-hosted or LAN setup.

**Verdict.** Final.

### Discarding the version tail when saving spawn strings

**Tried.** Saving prefab spawn strings as `ResultString.split('|', 1)[0]`, keeping only the header data and throwing away the component version table after the `|`.

**Why it fails.** Without the version table, every affected file decodes using whatever component layout is live at rebuild time, not the layout that was live when it was saved. Once the game's component shapes move on, decoding throws and the spawn silently fails.

**Verdict.** Final as a design rule for any new tooling: never strip the `|` tail on save. Files already stripped this way can only be recovered outside the game, with a transcoder that synthesizes a version table, not by anything inside an addon. See Save strings (see `systems/save-strings.md`).

### Reviving Prefabulator for layout save and load

**Tried.** Using the old community [attprefabulator](https://github.com/edencomputing/attprefabulator) to save and rebuild builds.

**Why it fails.** It depends on alta-jsapi and an old bot library built on Alta's sunset cloud API, so it cannot connect to anything. Its saver also kept only the text before the first `|` of each string (the entry above), so its files are exposed to version rot.

**Verdict.** Final.

**Instead.** A [TavernKeeper](https://github.com/ModdingTavern/TavernLauncher) addon over the console: [Prefab Loader](https://github.com/Nyx12012/Prefab-Loader) reads Prefabulator's `{header, prefabs[]}` files. Use [att-string-transcoder](https://github.com/mdingena/att-string-transcoder) to synthesize a version table for old strings.

### Keeping one server's response-format workaround inside a public addon

**Background.** A server mod can change what `player list` returns, for example a sentence (`"Online (n): a, b"`) instead of a bare list. A launcher tool's player parser then adopts the literal word `Online` as the player name, and every later command aims at a player who does not exist. The tool's stock tabs break too.

**Why it does not belong in a public addon.** A general-purpose public addon has no business duplicating the host tool's own player picker, or carrying a permanent quirk specific to one server's reply format.

**Verdict.** Final for a public addon. The fix belongs on the server: a command that machines parse returns the stock shape, and prose goes to a separate verb.

### A raw free-text console box on a networked admin surface

**Why it is refused.** A free-text command field reachable over the network is exactly the attack surface a per-action permission design exists to remove.

**Verdict.** Final for a web panel: expose named actions, each with its own permission, never a free-text box. A Discord bot that offers a raw console command carries the same risk, so treat it as a risk you have accepted on purpose, limited to the highest role. See Web admin panels (see `integration/admin-panels.md`) and Discord bots (see `integration/discord-bots.md`).

### A single generic "panel-write" permission covering all write actions

**Why it was rejected.** An admin trusted with one narrow write action is not thereby meant to be trusted with a more impactful one. The point of one permission key per action is independent granting.

**Verdict.** Final. Give every write action its own key, and assert the full key list as an exact sorted literal in a test, so that a silent collapse fails the build.

### Deriving a test's expected op list from the live production registry

**Why it fails.** If the test asks the production registry which ops exist, a deleted or renamed op makes the expectation shrink along with production, and the test passes. It checks nothing.

**Verdict.** Final. Hardcode the expected list as a literal array, named explicitly, so a deletion fails the test.

### A preview hash minted from `(session, op, args)` alone, with no per-take consumption

**Why it is wrong.** One confirmation click would authorize any number of identical destructive commits inside the confirmation window.

**Verdict.** Final. Consume on take instead: taking the preview removes its cache entry, so one confirmation authorizes one commit. See Two-step writes and admin surfaces (see `traps/admin-surfaces.md`).

### Reading `RemoteEndPoint` directly in route handlers as the source IP

**Why it is wrong.** It diverges from the gate's trusted-proxy-aware resolution the moment anything fronts the service, silently breaking the IP pin and the rate limiter while the status page still reports green.

**Verdict.** Final. Resolve the source IP in one shared function that every handler calls, rather than leaving it as a rule each handler has to remember.

### A god-mode toggle instead of an explicit enabled argument

**Why it is wrong.** A toggle's effect depends on server state the page last read, which can be stale by the time the click lands. The operator cannot predict the outcome of their own click.

**Verdict.** Final. Take an explicit `true` or `false`.

### A queue, rather than a refusal, for overlapping economy commands

**Why it was rejected.** A queue makes a double click eventually correct but invisible: the user sees no sign that two operations happened. A refusal states plainly that a duplicate attempt was rejected.

**Verdict.** Final, a deliberate design choice.

### Exposing inventory backup and restore through the web panel

**Why it does not belong with ordinary writes.** Restore spawns items from save strings, which makes it a creation action and a concrete duplication path, not an ordinary panel write. And a backup keyed by username does not line up with panel operations that bind a numeric player id, so it needs reliable username to id resolution first.

**Verdict.** Conditional on that resolution. Keep creation actions out of the ordinary panel permission set regardless, and assert the separation in a test.

## Licensing and product decisions

### Redistributing a pre-patched game folder to make self-hosting easier

**Why it is refused.** It redistributes the game vendor's binaries. Free to play is not free to redistribute. This is a hard constraint, not a preference.

**Verdict.** Final. A hosting kit ships zero game binaries. Every operator patches their own legally obtained copy with the official launcher and produces their own archive. See Running a community server (see `hosting/running-a-server.md`).

### Trusting the stock game to enforce cosmetic ownership

**Why it fails.** On this build cosmetic ownership is decided on the client. The stock server does not check what a player wears. Research only (read from the decompile).

**Verdict.** Final for the stock server. A server that cares about cosmetics has to be authoritative itself.

**Instead.** Ship your own custom-only cosmetic catalogue, with the server authoritative on who wears what. See Hats and cosmetics (see `systems/hats-and-cosmetics.md`).

### A host-level systemd unit for the listing heartbeat, inside a distributable kit

**Why it was chosen against.** A Docker sidecar container means the whole stack comes up with one `docker compose up` and needs no host-level service configuration.

**Verdict.** Final for a distributable kit. A systemd unit is fine on a hand-built server; it is not what a kit should ship.

## Things that look like dead ends but are not

These are results that were written off and later made to work. They matter as much as the real dead ends.

### Custom textures and material reskins on modded clients

The Addressables wall is real for vanilla clients (see What a server can and cannot add (see `systems/custom-content-limits.md`)) and was over-generalized into "textures are impossible". They are not, for players who install a client mod. A community mod demonstrated a complete visual reskin channel on this exact build that goes around Addressables entirely:

- match a world material by name, stripping Unity's `" (Instance)"` suffix (that suffix is exactly why naive name matching works in the editor and stops at runtime);
- swap `_MainTex` and `_EmissionMap` from a PNG on disk through `ImageConversion.LoadImage`: no bundle, no Addressables, no Unity editor;
- emission is keyword-gated: `_EMISSION` and `_UseEmissionMap` must be enabled, or the colour change renders as nothing, which reads as "the mod is broken";
- recolour `Light`s by matching their current colour within a per-channel tolerance.

Real material names in the game: `Crystals Dynamic_Atlas_m`, `CoalBed_LIT_m`, `Blue_Crystal_m`, under the shader `Township Tale/Cheap/SimpleStandard`. Mutate the shared material deliberately (a per-renderer clone repaints one rock and breaks batching) and keep a restore log. See Lighting, post-processing and recolour (see `client/lighting-post-recolour.md`).

One caveat remains open. The runtime path from PNG to `Texture2D` to `Material` to `sharedMaterial` is proven on a self-created quad. Reaching a live world item's `MeshRenderer` and reskinning it without visual or anti-cheat side effects is unverified. The smallest probe that would confirm it: pick one named item, grab its `MeshRenderer` at runtime, swap the albedo, look.

### Custom 3D meshes on modded clients, cheaper than the AssetBundle estimate

It looks as if high-fidelity imported meshes need an AssetBundle built against the exact Unity 2020.3.23f1 editor and loaded with `AssetBundle.LoadFromFile`: feasible, but a large effort.

They do not. A community importer, CustomModelImporter, showed the cheaper path: parse OBJ and FBX plus PNG textures at runtime, in-game (with a hand-written FBX reader), with no Unity editor and no AssetBundle. Full body replacement works by hiding the native renderers and parenting the mesh to the player. Whether its package was ever public is not known, so treat it as proof of the technique, not as a download. The vanilla wall is unchanged, since these are client-local props, not networked items, but the client-mod mesh path is far cheaper than believed. AssetBundles are still needed only when authoring game types (ScriptableObjects such as `ProfessionSkill`). See From a Blender model to an item (see `systems/models-from-blender.md`).

AI mesh and texture generators are viable only as offline authoring aids that produce the PNG or OBJ you then load yourself, never as game integration. For enemies specifically, the mesh is the cheap part: rigging, animation and behaviour are the real cost, AI or not.

### The console event feed on port 1760

It was written off after a live probe returned an EmbedIO 404 (see Platform and networking dead ends (see `traps/dead-ends/platform-and-networking.md`)). Later builds serve 1760 again as upstream's own console, so re-probe on each build. Separately, the blocker that made 1760 look impossible on a self-hosted server (nothing listening) turned out to need no code at all: the server's own login token opens 1760 at boot when it carries `debug_features`, and otherwise one console command, `debug remote-console`, starts it. See Reaching the console (see `integration/console-transports.md`).

### Speech recognition as a whole

The first verdict was "voice is not feasible", because `System.Speech` will not load in Mono. That verdict was superseded, not wrong: it answered the wrong question, because `UnityEngine.Windows.Speech` ships in the game's own assemblies and needs no external dependency. That route then died for a completely different reason (see Speech recognition input (see `systems/magic/incantation-and-voice.md`)). Voice input did not die with it. A sidecar works well: a separate desktop process runs the speech recognizer and passes recognised words to the game. Verified live in VR at about 0.95 confidence, through the headset microphone, alongside a voice chat mod capturing the same audio in shared mode.

> **Trap: The microphone level meter reads 0 while recognition works**
>
> **Cause.** SAPI's `AudioLevelUpdated` reads 0 on some devices even while recognition works perfectly, including mid-stream.
>
> **Rule.** Gate nothing on the level meter. Stamp the loudness clock from the recognition events themselves.
>
> **Check.** Speak a known word while logging both the level and the recognition events. Recognition firing at level 0 is this case.

### Timed stat buffs in general

The specific hope, a `TimedStatModifier` that moves a health ceiling, was disproven (see Server and content dead ends (see `traps/dead-ends/server-and-content.md`)). The seam itself is fine: timed modifiers on ordinary stats work, verified live on `damage`, `damageprotection`, `xpboost`, `aggro`, `poison`, `playerweight`, hand stamina, and the flag stats `Frost` and `nightmare`. Only the max-stat link is special, and only because it copies `Base`. See Stats, health and buffs (see `server/stats-health-buffs.md`).

### In-place entity string reload for an `edit` verb

`GetFromString().LoadInto(existing)` is public and exists, so true in-place editing of a spawned entity (same entity id, no despawn) looks available. Whether it re-broadcasts the reloaded state to already-connected clients, rather than only updating server state, is unproven, and the member names were never re-checked against a fresh decompile. Research only.

**Verdict.** Conditional on a headset test. If connected clients keep stale visuals, spawn the new entity and then destroy the old one instead. See Spawning and save strings (see `server/spawning.md`).

### A runtime scene hierarchy dump command

The decompile is blind to asset names (object names, materials, slot layouts), which makes binding to them look like guesswork. It is not: a runtime dumper that walks the loaded scenes and writes the hierarchy out shows the real names, and ad hoc probing with [UnityExplorer](https://github.com/sinai-dev/UnityExplorer) does that job well enough without a dedicated command. See Runtime probes and a game reference index (see `setup/runtime-probes.md`).

### The main menu's server boards and friends lists

**Tried.** Nothing at first. They were written off as dead on a self-hosted setup: empty server boards, empty friends lists, Recent Players stuck on a spinner, map friend icons and green names missing.

**Why it is not a dead end.** They are restorable by mods, verified live. A client mod fills the boards from the community list and joins from them, and a client plus server mod answers the game's own social calls from local data and gives mutually recognised friends their icons and names; [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) does both. The postbox recipient roller is restorable the same way (see the mail intake entry on Progression dead ends (see `traps/dead-ends/progression-and-magic.md`)).

**Verdict.** Works, verified live. Build on those seams. See Main menu and boards (see `client/main-menu-and-boards.md`) and Friends, chat and cross-server identity (see `client/social-and-chat.md`).

### Modern TLS from inside the game's Mono

**Tried.** HTTPS (a Discord webhook) from a server mod, long assumed impossible because "Mono can't do modern TLS".

**Why it looked dead.** The verdict was repeated, never measured.

**Verdict.** Works, tested live: `HttpWebRequest` on a worker thread with `ServicePointManager.SecurityProtocol = (SecurityProtocolType)3072` (TLS 1.2). Keep the request off the main thread. See Webhooks from inside the server (see `integration/webhooks-from-the-server.md`).

```csharp
ServicePointManager.SecurityProtocol = (SecurityProtocolType)3072;
ThreadPool.QueueUserWorkItem(delegate
{
    var req = (HttpWebRequest)WebRequest.Create(url);
    req.Method = "POST";
    req.ContentType = "application/json";
    byte[] body = Encoding.UTF8.GetBytes(json);
    using (var s = req.GetRequestStream()) s.Write(body, 0, body.Length);
    req.GetResponse().Close();
});
```

### Hiding a built-in overworld building

**Tried.** Removing the Town Hall, after research said overworld buildings were coarse merged meshes that would take their neighbours with them.

**Why it is not a dead end.** The Town Hall is its own streamed chunk prefab (`Chunk 17-33_prefab`, about 133 direct children: renderers plus about 1,700 colliders). Verified live: `SetActive(false)` on that root, from [UnityExplorer](https://github.com/sinai-dev/UnityExplorer)'s C# console, removed the shell cleanly with the neighbours intact, and a second pass hid every networked root inside the plot box and cleared it. The merged-mesh claim was wrong.

**Verdict.** Works client-side, verified live. A distance landmark twin pops back unless you hide it too, and the server half is a separate collider twin, so hide the building on both ends. See Items, entities and the world (see `traps/items-entities-world.md`).

### Drawn book pages as a second server-to-vanilla visual channel

This one is research only, from a decompile read of the page system. `PageData.Serialize` writes provider 0 as the literal glyph list by value whenever the page has no provider, so by the code a stock client should render it. That would make server-composed pages of shipped pictograms a second vanilla-visible channel beside liquid tint. No shipped code ever creates a provider-0 page, so the path is likely untested by the developers.

**Verdict.** Unverified. One probe settles it: spawn a `Page`, set a two-glyph provider-0 page server-side, and look at it in VR with a stock client.

**Instead.** Until then, liquid RGBA tint stays the one proven exception. Limits and traps are on Books, pages and info boards (see `systems/books-and-boards.md`).

