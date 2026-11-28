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

This file is volume 3 of 13: PC client mods. Links written as (see `path`) name a handbook page. A page that is not in this file is in one of the other volumes:

- `ATT-MODDING-VOL-01-start-setup.md`: Getting started and setting up
- `ATT-MODDING-VOL-02-server.md`: Server mods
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

# Client mods

File: `client/index.md`

The PC client: MelonLoader, Harmony, VR input, in-game UI, visuals and performance.

A client mod runs in the player's own game. It is the only way to draw something the game does not already draw, and only players who install it see it. Nothing a client mod decides can be trusted by a server.

Start with MelonLoader on this game (see `client/melonloader-on-att.md`) and Harmony patterns that work (see `client/harmony-patterns.md`). Then In-game UI surfaces (see `client/ui-surfaces.md`) is the map of every place an interface can go in VR, with a page each for the two that matter most: quick access bubbles (see `client/quick-access-bubbles.md`) and tablet pages (see `client/tablet-pages.md`).

VR input, hands and movement (see `client/vr-input-and-hands.md`) covers input on the new Input System and why keyboard hotkeys are the wrong surface for a VR player.

The rest of the section is worked ground: movement experiments, the main menu and its boards, social features on stock servers, overlays, what really costs frames, lighting and recolour without shipping assets, art drawn in code, flatscreen play for development, and editors that run inside the game.

Everything here is about the PC build. The same mod on a headset is a different job: see Quest mods (see `quest/index.md`).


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

# In-game UI surfaces

File: `client/ui-surfaces.md`

Every place a mod can put an interface in front of a VR player.

A VR player has no keyboard, no mouse and no screen corner to put a button in. Every interface a client mod offers has to live on something the player can reach with a hand or see without turning their head away from the world. This page compares the surfaces that exist in this game, names the game types behind each one, says what a mod can add and how well that is proven, and points at the page that covers each surface in detail. Read it before you design any client feature, because the choice of surface decides most of the code.

> **Rule: Every action needs a surface you can touch**
>
> Legacy `UnityEngine.Input` throws on this build because the project switched to the Input System package, so `Input.GetKeyDown` never fires and F-key hotkeys are silent no-ops. Keys read through `UnityEngine.InputSystem.Keyboard.current` do work, but a VR player cannot press them. Put every action, and above all every panic button or "release everything" action, on the wheel or the tablet. Details in VR input, hands and movement (see `client/vr-input-and-hands.md`).

## The surfaces at a glance

| Surface | Game types | Where it lives | Best for | Proof |
|---|---|---|---|---|
| Quick access wheel | `Alta.QuickAccessActions`: `QuickAccessMenuController`, `QuickAccessMenuAction`, `NestingMenuAction`, `QuickAccessMenuBubble` | Wrist, opened by the player | Toggles, one-shot actions, short menus | Verified |
| Social Tablet | `SocialTablet`, `Alta.Meta.UI.Window`, `Panel`, `TouchScreenMenuBase`, `TextRenderer` | Summoned, floats near the chest | Lists, forms, pages of rows | Verified |
| Head-locked message | `PlayerController.MessageDisplay` | In the view | One short notice | Verified |
| Head-anchored HUD | Your own `TextMesh` | Edge of vision | A small live readout | Built, used in a mod that ran live |
| World panel | Your own quads and `TextMesh` | Fixed in the world in front of the player | A system panel, a big menu | Built, not checked in a headset |
| Main menu | `SettingsPanel`, server boards, inbox, `TouchScreenKeyboard` | Main menu scene | Mod settings, server lists, notices | Verified |
| World boards and books | Map Board, `InfoBoard`, `Book`, pages | Placed in the world | Shared, persistent information | Mixed, see below |
| Wrist and hand UI | Stat bars, hand bones, your own objects | On the player's arms and hands | Bars, pinned effects | Partly verified |

## The quick access wheel

The wrist radial is the main surface. It is a menu of bubbles that the player opens on their wrist and picks from by pointing. The controller is `QuickAccessMenuController`; its private `QuickAccessMenuAction[] quickAccessMenus` array holds the root bubbles; each bubble is a `QuickAccessMenuAction` (a `ScriptableObject`), and a nest of bubbles is a native `NestingMenuAction`. A mod appends its own actions to the array in a postfix on `InitializeControllerExtension`, and never edits the game's actions, because they are assets shared across the whole process.

What a mod can add: root bubbles, nests (folders), toggles that light up, and the visibility rules that show or hide them per open. [ModBubbles](https://github.com/Nyx12012/-Client-Mod-ModBubbles) lets players hide other mods' bubbles. The wheel also initialises in the main menu, where it holds only Height Assist plus mod bubbles, so gate actions on `GameModeManager.CurrentMode != null`.

On Quest the same wheel exists, but a managed subclass of `QuickAccessMenuAction` cannot be made the PC way: the Quest route is an injected class with re-pointed virtual slots, or a native action instance used as a carrier. Full detail in Quick access bubbles (see `client/quick-access-bubbles.md`).

## The Social Tablet

The tablet is the only in-world surface with real pages, lists and buttons. The summoned `SocialTablet` (an `ActionItem`) hosts a live `Alta.Meta.UI.Window`; its 16 pages are `Panel` components under `Touch Screen/Components/Pages`, and touch runs through `TouchScreenMenuBase`, which raycasts a rect map it rebuilds in the public `MapButtons()`. A mod adds pages by creating new `Panel`s in that hierarchy, cloning the game's own buttons and text into them, re-mapping the buttons and calling `Window.SwitchToPanel`. The public `Window.ShowTextPanel` and `Window.ShowOptions` look like shortcuts, but their panels are not wired on this window and they throw.

What a mod can add: its own pages and rows, a takeover of the Home button, a whole takeover session, or (the [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) way) the game's own pages answered from local data instead of the dead web API. The tablet despawns about 3 m from its owner and cannot be summoned while downed. On Quest the same hierarchy is reachable with prefixes on `Window.SwitchToPanel` and `FinishSwitch`. Full detail in Tablet pages (see `client/tablet-pages.md`).

## Text in the player's view

The cheapest surface is the game's own head-locked message line: `PlayerController.Current.MessageDisplay.Display(msg, secs)`. A server can reach the same line on unmodded clients through `PlayerCommunicationManager.Instance.SendMessageToPlayer`, which the stock client already handles; a new message replaces whatever is on screen. See Messaging players from the server (see `server/messaging-players.md`).

For a readout that stays up, a mod draws its own `TextMesh` and moves it every frame relative to the eye camera, low and to the left (`t.position + t.forward * 0.6f - t.up * 0.22f - t.right * 0.20f`, rotation copied from the camera), refreshing the text four times a second. Ride the camera, never parent to it: the game rebuilds the player rig on respawn and a parented HUD dies with it. Resolve the camera through `PlayerController.Current.Camera`, never `Camera.main`, which is null in this build. Nameplates, map overlays and other persistent information are covered in HUD, map overlays and nameplates (see `client/hud-and-overlays.md`).

> **Trap: World text that looks wrong or fails on Quest**
>
> **Cause.** On the Quest build `TextMesh` keeps code only for its text, font and alignment setters; every other setter (size, character size, colour and the rest) is stripped. A HUD that sizes or colours a `TextMesh` breaks there.
>
> **Rule.** On Quest, draw labels with TextMeshPro ([our Repair Shop port](https://github.com/TownshipHarbor/RepairShop) uses `TMP_Settings.defaultFontAsset` and sets font size to the PC `fontSize` times `characterSize`), or clone an existing game `TextRenderer` that already draws (the tablet's `Title` text is the reliable donor) and set its text. On the Android build `TextRenderer` has a second material and tint, `androidMaterial` and `androidTintColor`, beside the PC pair, so a clone you give its own material or colour needs both pairs set (built, not run).
>
> **Check.** Take a picture on the headset, or on a twin build in a local test server, after every visual change.

## World panels and big menus

A system panel is a pair of back to back quads (Unity quads are one-sided) plus `TextMesh` children, spawned fixed in the world about 1.3 m in front of the player and turning only to face the head. Never head-lock a panel: that is the VR comfort rule. Animate a child transform for the unfold, not the root, so the text hanging off the root is never squashed. The open uses `OutBack` easing with an overshoot constant of 1.9, which has not been checked in a headset and may read as a jolt.

A larger menu is built the same way: plain GameObjects (never a `NetworkEntity`, so saves and sweeps cannot see it), its own quads and a fingertip hit-test, and the game's `TouchScreenKeyboard` for search. It can ride the player's Social Tablet, for example at 80 percent size, 3 cm above and 15 cm behind it. Give its pads a "fist rule": a hand whose `GrabAxis` is at least 0.5, whose index curl is at least 0.75, or which holds something does not press. The game's own `TouchScreenMenuBase.UpdateButtonPresses` only skips a hand that holds something, so a curled empty hand presses pads by accident. Verified on a local test server.

The other route reuses the game's own touch component: add a `TouchScreenMenuBase` with `AddComponent` to a floating panel (plane math against the local player's two index fingertips, no colliders, no canvas). The buttons are plain GameObjects under the `Buttons` child, each with an `Alta.Meta.UI.TouchScreenButton` added and its private `touchSize` set by reflection. The component's private fields are set by reflection before `Setup(true)`: `buttonsParent` (a child `Buttons` object), `dimensions` (panel width and height), `touchHaptic` 0.2, `touchThreshold` 0.001, `touchReleaseThreshold` 0.004, `minDistanceToRenderSquared` 0.04, `triggerEffectsOnButtonTouchOnly` and `alwaysShowButtons` true, and fresh `PositionEvent`s for `onScreenTouchEffects` and `onScreenReleasedEffects`. Rules that come from the game's code: tap with a free hand (a hand holding anything cannot press), actions fire on release, and the panel is rebuilt on every open because the rig is rebuilt on respawn. This route is built, not checked in a headset. Open such a panel from the wheel. Menu actions that touch game state go to the server as requests, and the server decides.

> **Trap: Cloned game text appears mirrored**
>
> **Cause.** The game's `TextRenderer` faces +z and runs along -x, the opposite of what a quad built facing the player expects.
>
> **Rule.** Turn menu text a fixed 180 degrees about Y. Clone only text that is known to draw (the tablet's `Title`); text cloned from other donors may never render.
>
> **Check.** A picture after every visual change.

Procedural art for these panels (one per-pixel `Texture2D` on `Sprites/Default`, straight alpha, `wrapMode = Clamp`, built once and cached) is in Procedural art and effects (see `client/procedural-art-and-vfx.md`).

## The main menu

The main menu is a scene of its own with boards, levers and a keyboard, and several of its parts can be reused:

- The Settings panel has a fifth, padlocked lever that belongs to no panel. A prefix on `SettingsPanel.Start` can wire it to a copy of an existing board. [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) turns it into a Mods board that lists mods' MelonPreferences settings: on/off entries, enums and ranged numbers.
- The four rope server boards work once their list methods are fed (`GetPublicServersAsync`, `GetJoinedServersAsync`, `GetOpenServersAsync`, `DiscoverServers`).
- The inbox shows anything you return from `StatusAPI.GetStatus`; neither the inbox nor the popup board scrolls, so measure text before shipping it.
- The `TouchScreenKeyboard` is a singleton shared by every field in the menu and in the world.

Behind these surfaces sit dead calls to Alta's web API, each costing three tries over 6 to 7 seconds and then an exception, because the modded client runs the online `HighLevelApiClient`. [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) answers the ones that are not about boards in its `Backend/` feature, one Harmony prefix per call (as of 0.14.0):

| Call | Answer | What it fixes |
|---|---|---|
| `UserApiClient.RefreshLoginAsync` | Done | the black screen after a return to the menu, a disconnect, a kick, a server restart or Ctrl+Q |
| `PurchasedList.UpdateCurrentRotation` | empty rotation | the character customizer |
| `ServicesApiClient.GetPublicIpAddressAsync` | `0.0.0.0` | public IP lookup |
| `UserApiClient.IsUserVerifiedAsync` | verified | the email check |
| `LowLevelApiClient.EnqueueAnalyticsEvent(AnalyticsEventData)` | dropped | analytics; the queue re-sent its whole history on every flush |
| `StatusAPI.GetStatus` | TE's welcome, once | the inbox statuses |
| `PlayerReportsClient.ViewAllReports` | empty | the inbox reports |
| `ServerApiClient.HasPermissionsInServer` | no permission | the wrist settings |

The inbox's other calls are answered by TE's board feature (its groups client wrapper) and its social feature (its list client). Each stand-in is a row in a seam table (a name, the type, the method name, the argument types and the prefix to use), patched by name, with one start line such as `ready: 8/8 stand-ins for Alta's dead web API` that also names every seam that failed to resolve. A game update that renames one seam then shows up in the log, not as a silent no-op. Verified. TE's own stand-ins take typed `ref Task<...>` results; for a `Task` of a protected game type you cannot name, a prefix can take `ref object __result` instead, which [HarmonyX](https://github.com/BepInEx/HarmonyX) accepts on both runtimes.

All of it is in Main menu and boards (see `client/main-menu-and-boards.md`). Remember that the menu is rebuilt on every return from a world, so a menu feature is not proven until it has worked after a return.

## World boards, books and other placed surfaces

Some surfaces are objects in the world that every player can see:

- **Map Board** (prefab 60974): `MapBoardDirectRenderer.RenderMap` blits the map and landmark icons into a RenderTexture (2048 on PC, 1024 on Quest).
- **Info Board** (prefab 51114): its save string holds only a channel name, and the text lives in a file in the save folder, so a server can change the text with `settings infoboard <identifier> <value>` and every stock client sees it. [Live Info Boards](https://github.com/calebv2/Live-Info-Boards) builds on this; it is built, not run.
- **Books and pages**: pages are glyph lists with no alphabet among the 434 shipped glyphs, so prose needs a client mod on every nearby player. See Books, pages and info boards (see `systems/books-and-boards.md`).
- **Server settings board**: the game's own in-VR settings board, brought back for staff on community servers by [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) 0.14.0.

Text you put on any of these comes from outside your code (player names, server names). `TextRenderer.Text` runs `Regex.Unescape`, so a trailing backslash throws and `<x:y>` reads as a colour tag; escape untrusted text first.

## Wrist and hand UI

The player's arms already carry UI. The wrist stat bars live under `forearm_R_mov/Stat Bars/Bars Parent/`, created at runtime by `StatBarVisibilityGroup.Initialize` for the local player only and destroyed on death. A mod can clone the hunger bar into a new bar (a tinted clone is verified live). The catch: `Initialize` swaps `renderer.sharedMaterial` for an instance, so a cloned bar shares the original's material and needs a `new Material` of its own.

For anything pinned to a hand, the bones come from `Alta.Character.MasterHand` (not in the global namespace): `MasterHandRoot` is the wrist joint and `GetFingerBonesFromRoot(root)` returns thumb, index, middle, ring and little. A palm frame built from bones is stable but its sign can come out mirrored, and only a headset settles it. Pinning a circle to the palm this way is covered in Circles and procedural art (see `systems/magic/circles-and-procedural-art.md`).

## Choosing a surface

- One action or a toggle: a wheel bubble.
- A list, a form or anything with more than a handful of choices: tablet pages, opened from a bubble.
- A setting the player changes once: MelonPreferences shown on the main-menu Mods board of [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials).
- A notice: the head-locked message line, from the client or from the server.
- Live numbers: a head-anchored HUD.
- Information everyone shares in one place: a world board.

What a client cannot do is enforce anything. Client bubbles and pages only ask; the server decides. A wheel bubble that hands out power is a cheat surface, and a server must validate every message such a surface sends. See Server trust (see `hosting/server-trust.md`) and the trap list in Client mods and VR (see `traps/client-mods-and-vr.md`).


---

# Quick access bubbles

File: `client/quick-access-bubbles.md`

Adding your own bubbles to the player's quick access menu.

The quick access wheel is the radial menu on the player's wrist, and for most client mods it is the first and only surface they need. This page covers the game types behind it, how to add a bubble, icons, toggles, nests, hiding bubbles, the rules that keep several mods on one wheel without breaking each other, and what changes on Quest. For how the wheel compares with the other surfaces, see In-game UI surfaces (see `client/ui-surfaces.md`).

## The game types

Everything lives in the `Alta.QuickAccessActions` namespace.

- `QuickAccessMenuController`: one per hand, so two exist for the local player. It owns the private `QuickAccessMenuAction[] quickAccessMenus` (the root bubbles). `InitializeControllerExtension` builds the array; `Activate()` opens the wheel. `Settings` is a `QuickAccessMenuSettings` whose `MenuPrefabDefinition` is the bubble definition that nests need.
- `QuickAccessMenuAction`: a `ScriptableObject` and the base of every bubble. `IsValid` and `IsActive` are abstract (so `override` is mandatory), and `HasEffectOnRun` and `Run(Controller)` are overridden too. `IsIgnored` decides whether the bubble is shown at all. `InitializeForPlayer(networkPlayer, bool)` must be called on an action you add.
- `NestingMenuAction`: the native folder. Its private fields are `displayName`, `nestedActions` (a `QuickAccessMenuAction[]`), `bubbleDefinition`, `prefab` and `isSelected`.
- `QuickAccessMenuBubble`: the visible orb. `UpdateContent` instantiates the action's private `prefab` GameObject at 0.4x scale as the icon and calls the private `UpdateActive(bool)`; `bubbleRenderer` is its renderer.
- `ReturnToMainMenuAction`: the game's leave orb, already on the wheel. See Main menu and boards (see `client/main-menu-and-boards.md`) for why it quits the game on a [TavernLib](https://github.com/ModdingTavern/TavernLib) client and how [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) fixes that.

`QuickAccessMenuController.Activate()` is the only reader of `quickAccessMenus` (through `GetNonIgnoredBubbleCount` and `SpawnBubbles`), and it runs at every wheel open. That one fact makes both the append and the per-open filter below safe.

## Adding a bubble

A mod adds a bubble by injecting into the wheel itself. [ModBubbles](https://github.com/Nyx12012/-Client-Mod-ModBubbles) 1.0.0, a public client mod, lets players hide the bubbles other mods add. Its switches go by bubble name, so two bubbles with the same name share one switch. Give your bubble a name no other mod is likely to use, or accept that a generic name such as "Chat" shares its switch.

The injection shape is verified live: three separate mods have injected this way at once and the wheel just gets longer.

```csharp
public static void InjectPostfix(QuickAccessMenuController __instance)
{
    Controller ctrl = __instance.Controller;
    PlayerController pc = ctrl.PlayerController;
    if (pc == null || !pc.IsLocalPlayer) return;
    FieldInfo fi = typeof(QuickAccessMenuController)
        .GetField("quickAccessMenus", BindingFlags.NonPublic | BindingFlags.Instance);
    QuickAccessMenuAction[] existing = (QuickAccessMenuAction[])fi.GetValue(__instance);
    List<QuickAccessMenuAction> list = new List<QuickAccessMenuAction>();
    if (existing != null) list.AddRange(existing);
    list.Add(myRoot);
    fi.SetValue(__instance, list.ToArray());
    myRoot.InitializeForPlayer(pc.NetworkPlayer, true);
}
```

Patch `QuickAccessMenuController.InitializeControllerExtension` with this as a postfix. The existing entries go into the new array by reference, untouched.

> **Rule: Append, never alter**
>
> The game's `QuickAccessMenuAction` objects are `ScriptableObject` assets shared across the whole project. Editing one (its fields, its icon, its material) poisons it until the process ends. That was the root of both the blank-icon bug and a batch of dead native commands in early attempts. Copy the array, add your own root, and leave every native action as it was. Skin bubbles by cloning materials, never by editing them.

Your action is a subclass:

```csharp
public class MyToggle : QuickAccessMenuAction
{
    public Func<bool> State; public Action Flip;
    public override bool IsValid        { get { return true; } }
    public override bool IsActive       { get { return State != null && State(); } }
    public override bool HasEffectOnRun { get { return true; } }
    public override void Run(Controller controller) { Flip(); Save(); PaintAll(); }
}
```

Selecting any leaf closes the wheel, and `Run` executes before the close. An exception thrown from `Run` skips the close, so guard everything inside it.

### Nests

A folder is a native `NestingMenuAction` with its private fields set by reflection: `displayName`, `nestedActions`, `bubbleDefinition` (read `MenuPrefabDefinition` from `__instance.Settings` in the same postfix), `prefab`, and `isSelected`. `nestedActions` is read only when the nest expands, so you can swap it at any time. Two rules: it must never be null (`Activate` throws and the wheel stops opening) and never empty (the nest hides itself). Centre titles fit 24 characters on 2 lines.

### Icons

`QuickAccessMenuBubble.UpdateContent` instantiates whatever GameObject sits in the action's private `prefab` field. A null `prefab` is the blank-orb bug.

> **Trap: A custom bubble renders as a blank orb**
>
> **Cause.** The action's private `prefab` field is null, and `UpdateContent` instantiates that field at 0.4x scale as the icon.
>
> **Rule.** Borrow the `prefab` from any native action you found in the existing array, or build a procedural badge from a texture of your own.
>
> **Check.** Open the wheel: the orb shows a glyph.

Colouring a bubble is safe because `QuickAccessMenuBubble.UpdateActive()` reassigns `bubbleRenderer.sharedMaterial` from its own serialized fields every time, so a postfix always has the last word. Read the material the native code just assigned and hang a tinted clone of it, cached by instance id. Probe the shader's colour properties in order `_Color`, `_BaseColor`, `_TintColor`, `_UnlitColor`, and glow in `_EmissionColor`, `_EmissiveColor`, `_GlowColor`. Our convention colours by the assembly the action type comes from: admin tools amber, everything else cyan.

### Toggles that light up

`QuickAccessMenuBubble.UpdateContent` calls `UpdateActive(content.IsValid)`. It passes `IsValid`, not `IsActive`, which was confirmed in the assembly. A toggle that only overrides `IsActive` therefore looks permanently dead.

The fix is a postfix on `UpdateContent` that reads the bubble's private `content` field, binds bubble to action, and calls the private `UpdateActive(bool)` again with the real state (`AccessTools.Method(typeof(QuickAccessMenuBubble), "UpdateActive", new[] { typeof(bool) })`). Guard against the re-entry this causes. Overriding `MarkSelected` was deliberately not tried: its signature was never verified.

Two repaint rules come with it, both learned from bugs that looked cosmetic:

- Repaint siblings, not just the pressed bubble. Two toggles over one integer (`Low Shadows` and `No Shadows` over one `shadows` value) unset each other, so every flip calls a `PaintAll()`.
- Bubbles are recycled between pages. A cached bubble must be checked against its own `content` field before you paint it, or you repaint whatever action took its place:

```csharp
static bool StillShowing(MyToggle t)
{
    return ReferenceEquals(_contentField.GetValue(t.Bubble), t);
}
```

Do not clear your toggle registry when a page is rebuilt: each of the two controllers builds its own page, and clearing on build leaves `PaintAll` reaching only the last one built.

## Showing, greying and hiding

`IsValid` false only greys a bubble. `IsIgnored` true removes it. `Activate()` reads `IsIgnored` on every open, so a mod can show or hide a bubble live with nothing rebuilt. This is verified on a local test server: a bubble whose `IsIgnored` is "the server does not run my mod" shows only on servers that run it, and a bot's menu bubble can stay hidden until a bot is connected.

To hide other mods' bubbles without touching their state, filter per open. This is how [ModBubbles](https://github.com/Nyx12012/-Client-Mod-ModBubbles) 1.0.0 works:

1. A prefix with `Priority.First` on `InitializeControllerExtension` notes the game's own entries for each controller, and a postfix with `Priority.Last` appends its own folder (a native `NestingMenuAction`, built from `MenuPrefabDefinition`) for the local player.
2. A prefix with `Priority.Last` on `Activate` composes the array to show (game entries, other mods' entries not hidden, and its own folder) and writes it into `quickAccessMenus`.
3. A finalizer with `Priority.First` on `Activate` writes the full array back, whatever happened, so nothing of the game or another mod changes for good.

```csharp
h.Patch(open,
    prefix: Hook("HideOnOpen", HarmonyLib.Priority.Last),
    finalizer: Hook("RestoreAfterOpen", HarmonyLib.Priority.First));
```

The limit: a mod that appends inside its own `Priority.First` prefix looks like part of the game and cannot be hidden. If a private field is missing after a game update, [ModBubbles](https://github.com/Nyx12012/-Client-Mod-ModBubbles) logs that it does nothing and stays out of the way.

> **Note: Priority inside a MelonMod**
>
> In a class derived from `MelonMod`, the bare name `Priority` resolves to [MelonLoader](https://github.com/LavaGang/MelonLoader)'s int property. Write `HarmonyLib.Priority.First` in full.

## Rules for living on a shared wheel

- Guard `IsLocalPlayer`: there are two controllers, one per hand, and remote players' controllers exist too.
- The wheel and controllers initialise in the main menu as well, before any join. Gate actions on `GameModeManager.CurrentMode != null`.
- Never search for the controller every frame. A `FindObjectsOfTypeAll<QuickAccessMenuController>()` fallback in `OnUpdate` costs about 15 ms per frame. Take the controller from the patch's `__instance`.
- Keep `Run` short and guarded. It runs before the wheel closes.
- The wheel only asks. A bubble that needs the server must send a message the server checks; see Custom network messages (see `server/custom-messages.md`) and Server trust (see `hosting/server-trust.md`).
- If a feature needs the server's answer before it can show, pull, do not push: ask after spawn and again at each wheel open, and hide the bubble with `IsIgnored` until an answer arrives. A schedule that works: ask up to 6 times 5 s apart after spawn, then on each open no more than every 3 s, with a rate limit of 8 asks in a burst and 1 per second.

> **Note: The game's own developer bubbles**
>
> `QuickAccessMenuController` also carries the game's own developer tools. They run on the player's machine and never ask the server, so a server cannot rely on them staying off; only server-spawned items and synced state can be guarded, with a server-side check. See Server trust (see `hosting/server-trust.md`).

## Quest

The PC approach does not port as is. A managed subclass of `QuickAccessMenuAction` cannot be created on the IL2CPP build, and Quest code must never `new` a game type. Routes that have been built:

- **Injected class with re-pointed slots.** Register an injected action class at first use, create the wheel array with `Il2CppSystem.Array.CreateInstance`, and check and re-point the vtable slots of `Run`, `get_IsValid`, `get_IsActive` and `get_HasEffectOnRun`, plus `get_IsIgnored` for the visibility rule. Put the whole thing behind a fail-closed marker file in the mod's `UserData` folder, written first and cleared on a managed error with the wheel rolled back. Verified live on a headset.
- **Native carriers.** Use real `NestingMenuAction` instances as folders and instances of a native leaf action as carriers, with a prefix on that action's `Run` that runs the mod's code and skips the original. Without the `Run` hook there is no wheel. Built, not run.

> **Trap: Building the wheel array from a managed array on Quest**
>
> **Cause.** `new Il2CppReferenceArray<QuickAccessMenuAction>(managedArray)` hit a native exit in an earlier Quest build; the exact cause was never isolated.
>
> **Rule.** Create the array with `Il2CppSystem.Array.CreateInstance` and wrap it by pointer, behind a fail-closed marker.
>
> **Check.** The headset log reaches your "wheel ready" line, and the game survives the first wheel open.

Hook targets on Quest must be large enough to patch; see Harmony on Quest (see `quest/harmony-on-quest.md`) and IL2CPP rules for this game (see `quest/il2cpp-rules.md`). A smoother route, a Quest bubble with no injected class at all, is research only.

## Proving it works

> **Check: Bubble checklist**
>
> 1. The [MelonLoader](https://github.com/LavaGang/MelonLoader) log shows your injection line once per local controller, and none for remote players.
> 2. Open the wheel in the main menu and in a world: the bubble appears only where you meant it to.
> 3. The orb shows its icon, not a blank.
> 4. Flip a toggle, page away and back: the highlight matches the state, and any sibling toggle repainted.
> 5. Make `Run` throw on purpose once: your guard logs the error and the wheel still closes.
> 6. Uninstall the mod and restart: the game's bubbles are back to stock.

The full list of client traps is in Client mods and VR (see `traps/client-mods-and-vr.md`).


---

# Tablet pages

File: `client/tablet-pages.md`

Adding pages, buttons and lists to the in-game tablet.

The Social Tablet is the one in-world surface with real pages: titles, rows of buttons, pagers and text. A client mod can add its own pages to it, take over its Home button, run a whole session of its own on it, or keep the game's pages and answer them from local data. This page covers the tablet's structure in game types, the injection method that works, the ways to open and redirect it, how to guard your pages against the tablet's own life cycle, the repaint and text rules, and worked examples on PC and on Quest. For how the tablet compares with the wheel and the other surfaces, see In-game UI surfaces (see `client/ui-surfaces.md`).

## How the tablet is built

The summoned tablet is a `SocialTablet`, which is an `ActionItem`. Its root GameObject hosts a live `Alta.Meta.UI.Window`. The window's 16 pages are `Panel` components under `Touch Screen/Components/Pages`, and the rail buttons (Home and the others) sit under `Touch Screen/Components/Buttons`. The landing page is the Recent Players page (`RecentPlayersPage`).

Touch is handled by a `TouchScreenMenuBase` under the tablet. It raycasts the player's fingertip against a rect map it builds in its public `MapButtons()`. When its public `InstantiatedButtons` list is empty, `MapButtons()` discovers every `ITouchScreenButton` under its buttons parent by itself. That is the hook that makes injection possible: anything you add under the hierarchy becomes touchable once you clear the list and map again.

Namespaces matter for the compiler: `SocialTablet`, `TouchScreenMenuBase`, `ITouchScreenButton` and `TextRenderer` are in the global namespace; `Window`, `Panel`, `Button` and `ButtonWithEvents` are in `Alta.Meta.UI`.

Life cycle facts that shape everything below:

- The tablet despawns about 3 m from its owner, and a teleport leaves it behind.
- It cannot be summoned while the player is downed.
- A respawned tablet comes back fully native. Anything you built on the old one is gone and must be built again.
- Remote players' tablets exist on your client too. Only the local one takes your touch.
- The native page flow switches panels by itself for a while after the tablet starts.
- The tablet floats near the chest, so a hand that closes near the chest can grab it and carry it off.

> **Dead end: Window.ShowTextPanel and Window.ShowOptions**
>
> Both are public and look like the easy way to show text or a choice. On this window their `simpleTextPanel` and `optionsPanel` references are not wired, so the calls throw a null reference. Injecting your own `Panel`s is the only route on this build.

## Adding a page, step by step

This method is verified live.

1. **Find the tablet.** Poll for `SocialTablet` objects every few seconds (`FindObjectsOfType<SocialTablet>()`, 3 s apart) and remember which instance ids you have handled. Take `GetComponent<Window>()` and `GetComponentInChildren<TouchScreenMenuBase>(true)`.
2. **Only the local tablet.** Read the private `TouchScreenMenuBase.isSetupLocal`. If it is not true yet, try again on the next poll: it flips during the summon flow.
3. **Find the donors.** Under `Components/Pages`, take the "Player Actions Page" (its "Add Friend Button" is the row donor, its "Back Page Button" the arrow donor) and the "Recent Players Page" (its "Title" is the text donor, its "Back Button" and "Forward Button" give the pager positions). If any donor is missing, log it and leave the tablet alone: the layout changed.
4. **Harvest row slots.** Collect the distinct local Y positions of the buttons on the Player Actions page, top down, in the donor's column. Never invent coordinates.
5. **Make your panels in the donor's frame.** A native page is not at identity relative to `Pages`, and borrowed local coordinates only mean something inside the borrowed frame. Copy the donor page's local position, rotation and scale onto your new `Panel`, start it inactive, and set its private `window` field to the tablet's `Window`.
6. **Fill the panels by cloning.** Clone the row donor for each row, the title donor for text, the arrow donor for pagers placed at the native pager poses. Strip any `NavigateTo` component from each clone with `DestroyImmediate`, or the clone keeps the native navigation.
7. **Wire the buttons.** Subscribe to each cloned `Button`'s `Released` event, inside a guard that catches and logs.
8. **Map the buttons again.** Clear `InstantiatedButtons` and call `MapButtons()`.
9. **Switch to your page** with `Window.SwitchToPanel`, and keep re-asserting it for a while (below).

The panel and remap helpers:

```csharp
static Panel NewPanel(Window win, Transform pages, Transform frame, string name)
{
    GameObject go = new GameObject(name);
    go.transform.SetParent(pages, false);
    go.transform.localPosition = frame.localPosition;
    go.transform.localRotation = frame.localRotation;
    go.transform.localScale = frame.localScale;
    go.SetActive(false);
    Panel panel = go.AddComponent<Panel>();
    FieldInfo fw = typeof(Panel).GetField("window", BindingFlags.NonPublic | BindingFlags.Instance);
    if (fw != null) fw.SetValue(panel, win);
    return panel;
}

static void RemapButtons(TouchScreenMenuBase screen)
{
    screen.InstantiatedButtons.Clear();
    screen.MapButtons();
}

static void SwitchTo(Window win, Panel target)
{
    if (win == null || target == null || win.CurrentPanel == target) return;
    win.SwitchToPanel(target);
}
```

Cloned text arrives in the game's ink. `TextRenderer.SetColor()` is public and backed by a shared colour to material cache, so recolouring your clones is cheap and makes no per-object material. Only ever recolour your own clones.

> **Trap: The tablet stops responding after the first poke**
>
> **Cause.** `Destroy` is deferred to the end of the frame. A clone that `MapButtons()` already saw leaves a dead key in the rect map, and the tablet's touch coroutine dies on the first poke.
>
> **Rule.** Build a clone only once its spot is chosen. If you must remove one, use `DestroyImmediate`, then map again.
>
> **Check.** After building, poke every button on every page, including the ones you did not change.

## Space on the glass

The tablet glass is small: about 0.30 by 0.41 in touch-frame units, with Home at (0, -0.182). A button placed at touch-frame x 0.1625 lands past the 0.15 glass edge and over the page's own buttons. At native spacing a page holds only 4 rows, and Back takes one of them, which is why [BotCore.Client](https://github.com/Nyx12012/att-admin-bot) drops Back from pages one step below its menu and lets Home do that job.

Text is short too: keep a tablet status line to 60 characters or less.

## Opening and redirecting the tablet

There are three levels of control, from light to total.

**Your own pages, reached from a button.** Add an entry row or a bubble that calls `SwitchToPanel` on your page. Lightest touch, but the player can wander back to native pages.

**Home button takeover.** The rail buttons are old-style buttons (`TouchScreenButtonOld : BasicTouchScreenButton`). Their `Release()` fires the serialized `AltaEvent onReleased`: first the persistent listeners (the native navigation), then the runtime `Invoked` event where `Released +=` lands. A takeover switches every persistent listener off and subscribes its own handler on `Released`; the press sound, highlight and release sound survive because they are runtime subscriptions. The sibling `ButtonWithEvents` on those objects is inert for touch. Take over "Home Button" and "Extended Home Button", and re-take on every respawned tablet. If the takeover cannot neutralise the navigation, fall back to a floating entry row placed just below the screen, parented beside `Pages` so the touch map scans it.

**A takeover session.** Prefixes on `Window.SwitchToPanel` and `Window.FinishSwitch` redirect every page switch to your own page, with a repair in your tick for any switch that slips past, and a menu row that gives the native tablet back. Opened from a wheel bubble, this is verified live. The third-party [TabletUILib](https://github.com/SmoothieBrain/TabletUILib) hooks the same two methods plus `SocialTablet.StartFade(bool isFadingIn)` and `QuickAccessMenuBubble.Run(Controller)`.

> **Rule: Answer the game's pages, do not overwrite them, in a public mod**
>
> A Home takeover clashes with any other mod that uses the tablet, [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) among them, which keeps the native tablet. For a mod other people install alongside others, add pages reached from your own entry and leave Home alone.

> **Trap: Silencing a button's listeners on Quest**
>
> **Cause.** `UnityEventBase.SetPersistentListenerState` is stripped from the Quest build.
>
> **Rule.** On PC either way works. For code that must also build for Quest, swap the button's private `onPress` field for a new empty `UnityEvent` and subscribe `Pressed`, or set `ev.m_PersistentCalls.m_Calls[i].m_CallState = Off` and `ev.m_CallsDirty = true` directly.
>
> **Check.** Press the button: only your handler runs, and the native page does not open underneath.

## Guarding your pages

- **Local only.** Inject only when `isSetupLocal` is true.
- **Landing guard.** The native boot flow switches panels underneath you for a while after the tablet starts. Re-assert your landing page for about 15 s, at most twice a second, because switches are asynchronous.
- **Re-take on respawn.** Drop your state when the `Window` reference goes null, and treat a new tablet instance as a fresh build.
- **Fail closed.** If a donor or a field is missing, log one line and leave the tablet exactly as it was. Uninstalling your mod should only mean your objects are gone; no native component should ever have been edited.
- **One question at a time.** A page that asks a server for data must queue its asks. [BotCore.Server](https://github.com/Nyx12012/att-admin-bot) answers one tablet ask per player at a time and replies "Wait for the last answer first." to the next.
- **Change behaviour at the button, not the API.** `Window.ShowLoadingForTask(Task)` swallows the task's exception, so a failing call never stops the next step. A page that awaits a call that throws sits behind its spinner, or says "sent" when nothing was sent. Prefix the page's button handler to change what it does, and answer every call a page awaits with real or empty data.
- **Do not sweep it away.** The summoned tablet floats loose as an `ActionItem`. A cleanup feature that removes loose items near a player will take the tablet with it unless it skips `ActionItem`.
- **The server guards only what it owns.** Client-side pages and menus cannot be guarded by the server; only server-spawned items and synced state can. Anything a page asks the server for must be checked on the server.

## Repainting and text

The tablet's text is the game's `TextRenderer`, and its `.text` setter runs `Regex.Unescape` and then a refresh, with no check for an unchanged value. That has three consequences:

- Guard every assignment: compare with the last value you set and skip it if equal. A refresh loop that re-sets 15 texts every 0.25 s is a measurable cost, and so is re-running `MapButtons()` after clearing `InstantiatedButtons` on the same timer. Rebuild the map only when the set of buttons changes.
- Escape text from outside your code. A trailing backslash throws, and `<x:y>` and `</x>` read as colour tags. Names of players and servers are outside your code.
- On Quest, `Refresh` may queue (`IsQueued`) instead of drawing at once.

When the same value appears in two places (a balance in a title and in a row), store each source's result separately and render the line from both, so two round trips that land in either order give the same text.

## Examples

### TavernEssentials: the native tablet, answered locally

[TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) keeps the game's own tablet and draws nothing new. Every native page used to ask the dead web API (each dead call is 3 tries over about 7 s, then an exception), so it patches the client slots instead: `RecentPlayersClient.RecordInteractionAsync` and `GetAllAsync`, `PlayerReportsClient.ReportPlayer`, a postfix on the player action page's `Setup`, prefixes on `MakeFriendRequest` and the page's `ReportPlayer`, and the menu tab's `RecentPlayersListPanel.AddPlayerAsFriend` and `.ReportPlayer`. Its own list client returns an empty list for `GetSentFriendRequests` at once, because that call, awaited first and rethrown inside `FriendshipManager.GetFriends`, was what blanked the page. Recent players are stored locally, newest 200, with no player ids on disk. A report reaches the server, which takes the reporter from the connection login and fires `ConsoleEvents.SocialTabletPlayerReported`. All of this is verified live on PC, and the report path on Quest. Details in Friends, chat and cross-server identity (see `client/social-and-chat.md`).

A second mod can build on this without either mod referencing the other: on a friend's page the hidden Ban button can come back under a new label through `Button.Label`, and a prefix on `Panel.SwitchTo` turns the ban confirmation into the second mod's own action. It acts only when an assembly named [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) is present. Built, not run.

### BotCore.Client: a bot's pages on the player's tablet

[BotCore.Client](https://github.com/Nyx12012/att-admin-bot) gives players a [Bot Menu bubble](https://github.com/Nyx12012/att-admin-bot) that opens the player's own Social Tablet on a bot page, using the takeover session technique. The client is a plain renderer: the bot builds every page and sends it over message 155 (reliable channel, payload up to 900 characters, a button's route up to 400). The server half reads page rules from `UserData/BotCore/tablet.txt` and gates each page by the player's roles, and a player whose roles open no page gets an empty menu, so no bubble shows. The pages are covered in In-game bots (see `integration/in-game-bots.md`); verified on a local test server.

### The tablet on Quest

The same structure is reachable on the Quest build, with these changes:

- **Finding the tablet.** Prefixes on `Window.SwitchToPanel` and `FinishSwitch(Panel)` plus a postfix on `SocialTablet.StartupForLocalPlayer`, with a scan fallback, reach it; verified live on a headset. `StartupForLocalPlayer` is a 64-byte method, and a cautious alternative that avoids hooking a method that small finds the tablet with `FindObjectsOfType` when the mod's bubble is pressed (built, not run).
- **Redirecting a switch.** In the takeover prefixes, call the game's own switch with your panel rather than rewriting a `ref` argument, and keep the tick repair.
- **Silencing cloned buttons.** Go through `m_PersistentCalls`, because `SetPersistentListenerState` is stripped (the trap above).
- **Adding button events.** Use the native `add_Pressed` and `add_Released`, and hold the delegates in a static list so they are not collected.
- **Recognising your clones.** Identify them by their IL2CPP full type name.
- **Typing.** An injected `Il2CppSystem.Object` implementing `IUseVirtualKeyboard` can be the keyboard's user; verified live on a headset.

> **Check: Tablet page checklist**
>
> 1. The log shows one injection line for the local tablet and none for remote players' tablets.
> 2. Your page lands and stays for the first 15 s while the native flow settles.
> 3. Every button on your pages and on the native pages still responds after the first poke.
> 4. Walk more than 3 m away, summon a new tablet: your pages are rebuilt.
> 5. With the server or bot your page asks unreachable, the page shows a short error, not a spinner forever.
> 6. Text with a backslash and angle brackets in it renders without an exception.

More traps of this kind are in Client mods and VR (see `traps/client-mods-and-vr.md`).


---

# Main menu and boards

File: `client/main-menu-and-boards.md`

Building server browsers, settings boards and a mods board in the main menu.

The main menu of A Township Tale is a small VR scene full of boards, levers and an orb you eat to join a server. Every board in it was filled by Alta's web services, and those services are gone, so on a modded PC client the menu is mostly dead: empty server lists, a padlocked settings lever, a Create Server page that talks to nothing. This page is the case study of how [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) (TE) brought the server lists and the settings lever back with the game's own parts, and a how-to for anyone adding a board, a lever or a button of their own. It covers the server browser and joining from the menu, private and password servers, the Mods tab on the Settings panel, the in-world server settings board for staff, what [TavernLib](https://github.com/ModdingTavern/TavernLib) gets in the way of, how the Quest menu differs, and the launcher button that starts the game straight into the menu.

Read In-game UI surfaces (see `client/ui-surfaces.md`) first if you have not picked a surface yet, and Harmony patterns that work (see `client/harmony-patterns.md`) for the patching rules this page assumes.

## Where this work stands

| Piece | Where it lives | Proof |
|---|---|---|
| Server boards filled from the community list, join from the menu, leave orb back to the menu | TE `Board/` | Verified live; in TE since 0.4.0, public since 0.12.2 |
| My Servers board and the Servers page | TE `Board/` | Verified live |
| Mods tab on the Settings panel | TE `ModSettings/` | Verified live |
| In-world server settings board for staff | TE `SettingsBoard/` | Public since 0.14.0 |
| Main Menu button in the launcher | [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) core, from the [TavernEssentials launcher bundle](https://github.com/ModdingTavern/TavernLauncher) work | Merged upstream into the 1.8.5 branch and shipped with launcher 1.8.5 |

TE 0.14.0 is the latest public release.

## Why the menu is dead and what "fixing" it means

A modded PC client runs the game's ONLINE `HighLevelApiClient`, not the `Offline*` classes Alta also ships. Every menu surface calls that client, and every dead call costs three tries over 6 to 7 seconds and then an exception. TE's rule for the whole menu: answer the game's own client slots and prefix the game's own handlers, draw as little as possible, never replace the game's screens. The menu then looks and behaves like stock, and a game update that moves one seam shows up as a log line, not as a broken screen.

The calls that are not about boards (login refresh, analytics, the inbox status, public IP, user verification) are answered by TE's `Backend/` feature; see In-game UI surfaces (see `client/ui-surfaces.md`) for that table. Two of them matter here: `UserApiClient.RefreshLoginAsync` is the cause of the black screen when you return to the menu (see the leave orb below), and `StatusAPI.GetStatus` is how TE puts its one welcome note in the inbox.

## How the main menu scene is put together

The menu is scene `level3`. Its root is `Main Menu Scene [LocalNetworkScene]`. `LocalNetworkScene.Start` sets `IsNetworked = false` on every `Interactable` and calls `InitializeEntity(entity, true)` on every `NetworkEntity`; inactive ones get an `InitializeOnAwake` helper. If you build a new board that needs to be an entity, initialise it the same way with `LocalNetworkScene.InitializeEntity`. Find the menu's scene with `NetworkSceneManager.Current`, not `GetComponentInParent`: on Unity 2020.3 `GetComponentInParent` misses components on a switched-off object, and half of what you copy is switched off.

The parts a mod touches:

- **Server boards.** `ServerSelectionMenu` owns the wall boards and a `MultiLeverPanel` that picks between them. Its private `boardLevers` array holds Public: none, MyServers: `Lever 1`, Open: none, Discover: `Lever 2`. A `Public Servers Board` exists and is active but no lever reaches it. Each row is a `ServerElement`, set up by `ServerElement.SetupForServer(GameServerInfo)`. The filter is `ServerBoardFilter` with a `Server Filter Input` field on the `Server Filter Board`. The selected server shows on the `Server Description Board`.
- **Settings panel.** `Settings Panels [SettingsPanel]` > `Deck / Levers` has four working `SelectionLever`s (Locomotion, Rotate, Sensory, Camera) and one padlocked lever, `Locked Tab Lever (2)`, with `numberOfOptions` 1, min and max angle -35 and -25 and `selectionAngles` [-35], so it wiggles ten degrees and snaps back. The private array `SettingsPanel.panels` holds four entries of the private nested type `SettingsPanelConfiguration { Transform board; SelectionLever lever; bool isSwitchingTo; }`; the locked lever is in none of them. Icons and plaques are painted art. The red pad names are separate `TextRenderer`s (0.151 in front of and 0.086 below each lever, tilted -30.7 degrees on X, colour (0.737, 0, 0)), not baked into the icon meshes.
- **Servers page.** A separate surface from the wall boards: the `JoinedGroupsList` page behind the game's groups client, with Create, Edit and Leave buttons.
- **Inbox and popup boards.** Fed by `InboxPanel.GetAllNotifications` and `APIStatusManager`. Neither board scrolls.
- **The keyboard.** `TouchScreenKeyboard` is a singleton (`Instance`, `Get(pos, rot, IUseVirtualKeyboard)`). Its prefab only instantiates when `Instance == null`, and the filter field wakes it at load. It has `.` `_` `@`, digits plus `:` `-` `/` on the 123 page, and a `.com` key, so addresses and passwords can be typed on it.

Unused parts that are there for the taking: `InputFieldWithKeyboard.isPasswordKeyboard`, the Public board with no lever, and four `GameSettings` values with no row (`HapticsStrengthMultiplier`, `SelfStepVolume`, `HeightAssistValue`, `UseGrabPositionMemory`).

> **Rule: The menu is rebuilt on every return from a world**
>
> A return from a world loads a fresh menu scene, so anything you built is gone and must be built again. A refused join does NOT reload the menu; only a return from a world does. A menu feature is not proven until it has run after a return from a world, not only on a fresh start.

## Adding a board, lever or button

Follow these five steps for any menu surface you build. Each one exists because the shortcut broke something.

1. **Build on the first `Tick` after the menu's `Start`, never inside a prefix on `Start`.** The scene's own `Start` would initialise your copy a second time, and `MultiLeverPanel` subscribes only the levers it knows at that moment. The one exception is the Mods tab below, which deliberately runs in a prefix on `SettingsPanel.Start` so the game's own `Start` wires the new lever.
2. **Copy the game's own piece asleep.** Instantiate under a switched-off holder so copied components never wake with the original's data, localise the text, swap every UnityEvent for a new empty one plus your handler, strip any `SettingBasedToggler`, and bind your data in the same frame as the copy.
3. **Never copy statically batched geometry as is.** The level3 pads are statically batched: a copied renderer draws the batch's fixed vertices, so your copy draws on top of the original and the copy itself is invisible. Make a new renderer from the loaded mesh (for the lever pad, `settings_tab_pad_Atlased`) with a plain-colour material copy.
4. **Check every private member by name before shipping, on both runtimes.** A seams probe resolves each private field and method on the desktop CLR and on Mono. Some patches only apply under Mono: a method that contains Unity internal calls throws "ECall methods must be packaged into a system module" when [HarmonyX](https://github.com/BepInEx/HarmonyX) patches it on the CLR (the `SettingsPanel.Start` patch is one).
5. **Prove it after a return from a world.**

To reroute a stock button, swap its private `onPress` field on `ButtonWithEvents` for a new empty `UnityEvent` and subscribe to `Pressed`; keep `onRelease`. Never call `SetPersistentListenerState`: it is stripped from the Quest build, so code that relies on it cannot be shared.

```csharp
static void Reroute(ButtonWithEvents button, Action handler)
{
    FieldInfo f = AccessTools.Field(typeof(ButtonWithEvents), "onPress");
    f.SetValue(button, new UnityEvent());
    button.Pressed += delegate { handler(); };
}
```

`Pressed` is the public event `Action<Alta.Meta.UI.Button>` that `ButtonWithEvents` inherits from `Alta.Meta.UI.Button`, so a parameterless anonymous method can subscribe to it.

## The server browser

### The list seams

The game fills its server boards through four list methods, `GetPublicServersAsync`, `GetJoinedServersAsync`, `GetOpenServersAsync` and `DiscoverServers`, on both `OfflineServerApiClient` and the online `ServerApiClient` in `Alta.Api.Client.dll`. That is eight seams; TE patches all eight and logs `8/8 list seams patched` at boot. They began as postfixes and have been prefixes since TE 0.6.0. Until the first good fetch the result is left untouched, so if the list service is down the player sees the stock menu, not an error.

The rows come from the community list service, an HTTP GET to `/servers` on port 1763 of the list host (`/servers/quest` is the Quest variant). It returns exactly eight fields per server: `address`, `has_password`, `kind`, `name`, `player_count`, `player_limit`, `region`, `version`. `version` is [TavernLib](https://github.com/ModdingTavern/TavernLib)'s hardcoded string, so it tells you nothing about the server's mods. The game ships `Newtonsoft.Json.dll` in `Managed\`, so a client mod can read this JSON with it. Boards poll themselves about every 30 seconds, so fetch on a background thread into a locked cache and answer the seam from the cache.

TE's board switches live in `UserData\TavernEssentials\config.txt`: `board_enabled`, `board_url` (the list address), `board_refresh_seconds` (default 30, at least 10), `board_verbose`, `board_join_auth` (1), `board_leave_orb` (1), `board_quest_scene` (1; 0 leaves the scene alone), `board_my_servers` (1) and `board_marks`.

Each entry becomes a `DevGameServerInfo` via `DevGameServerInfo.GetDevServer(ip, port, 0)`. That calls `IPAddress.Parse`, and `address` can be a hostname, so resolve it with `Dns.GetHostAddresses` first and skip entries that do not resolve. The board's player count text calls `.Count()` on `OnlinePlayers`, so fill it with `player_count` blank `UserInfo`s.

### Row ids

`serverElements[Identifier]` is keyed by id, and `GetDevServer` stamps every entry -1. Give each address a stable id from -2 downward. Keep -1 free: `JoinServerAsync` special-cases on the `DevGameServerInfo` type, and -1 stays the local-server sentinel.

> **Trap: After a join, the row reads as id 0**
>
> **Cause.** `JoinServerPipeline.AttemptToConnectToServer` sets `ServerConnectingTo.Identifier = joinResult.ServerIdentifier`, which writes over the row's own object. On a [TavernLib](https://github.com/ModdingTavern/TavernLib) server that id is 0. Afterwards Edit goes stock, the next join skips your login, and Leave asks the dead API.
>
> **Rule.** Put the ids back. Restore them on `GameModeManager.ModeChanged` with no mode, and after `OnGameModeStartFailed`.
>
> **Check.** Join, return, join again, with the list refresh slowed right down so a fresh fetch cannot hide the bug.

### Joining a TavernLib server from the menu

The vanilla client at the menu holds launch tokens that fit exactly one server: the one the launcher started it for. Each [TavernLib](https://github.com/ModdingTavern/TavernLib) server keeps its own accounts in `users.json` and refuses a join that does not match one. So a board join must do what the launcher does, from inside the game.

1. **Resolve** the list host to an IP.
2. **Talk to [TavernLib](https://github.com/ModdingTavern/TavernLib)'s auth port 1762.** It is raw TCP with one JSON object in and one out. `{"ping":true}` answers `{status:"pong", server_name, password_required, whitelist_enabled, game_port}`. A sign-in answers `ok` with `user_id` and the scene fields, or a refusal such as `needs_password` or `not_whitelisted`.
3. **Use the launcher's per-server token.** The token comes from the launcher's token cache, `%APPDATA%\TheModdingTavern\tokens\.token_<safehost>__<safeuser>.json`, keyed by the RESOLVED IP with the dots stripped. TE creates the entry on first contact and the launcher and TE share it both ways.
4. **Build the join token.** TE builds the same join token the launcher would build for that server, from the handshake's answer and the per-server token.
5. **Hand it to the game at the network chokepoint.** A Harmony postfix on `GameServerInfoExtensions.JoinServerAsync`, for our `DevGameServerInfo` only, puts that token on the join result. This hook sits downstream of the whole orb gesture (eat, `JoinCurrentServer`, `VrMainMenu.JoinServer`, `GameModeManager`, the pipeline, `JoinServerAsync`), so it does not care how the join started.
6. **Set the scene.** The auth reply carries `quest_scene_required` and, from [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.3, `tutorial_scene_required`. The launcher honours them by passing `/questScene`; a board join runs inside a live process, so TE reads them itself. `Board/Core/Scenes.cs` maps them to scene index 0 (normal), 1 (tutorial) or 4 (quest), tutorial winning, and logs `join: "<host>" runs the <scene> (scene N).`. The fields arrive on [TavernLib](https://github.com/ModdingTavern/TavernLib)'s `AuthenticateOk` reply, and TE applies them in `ApplySceneIndex(DevGameServerInfo dev, int scene, string host)` in `Board/JoinPatch.cs`.

All of this is verified live. For what the server does with the join, see The join path and server config (see `hosting/join-path-and-config.md`).

> **Rule: Servers run a join guard set to refuse**
>
> Stock [TavernLib](https://github.com/ModdingTavern/TavernLib) does not check that a join's id belongs to its token, so a modified client could play under another account. Run a join guard set to refuse, for example the join guard of [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) with `joinguard_mode=refuse`.

> **Trap: First board join says the name is taken, forever**
>
> **Cause.** "Name taken by someone else, or you lost the token" came from two bugs: the token cache keyed by the list hostname instead of the resolved IP, and a new per-server token saved only after a parsed `ok`, so one lost reply locked the player out.
>
> **Rule.** Key the cache by resolved IP with dots stripped, and save the new token before sending it.
>
> **Check.** Join a server listed by hostname, then start the launcher and join the same server from it: both must reuse one token file.

### Refusals that say "Successfully connected"

Every server refusal reaches the client as a `ConfirmJoinMessage` with code 33, JoinAccepted, plus a text. For code 33 the client's `JoinResult.ErrorMessage` reads "Successfully connected to server." and `IsRecoverableFailure` is true, so the client retries 24 times at 5 second intervals. TE's `Board/JoinRefusals.cs` postfixes both getters to show the server's real reason and stop the loop. Verified.

### My Servers and the Servers page

My Servers shows only servers you joined, from `%APPDATA%\TheModdingTavern\joined_servers.txt` (one list address per line). It is seeded once from the hosts in the launcher's token cache, then a server is added on `ModeChanged` with a `JoinedServerGameMode`; servers not on today's list are hidden. Discover, Public and Open show every server. Order is busiest first, then names A to Z.

The Servers page is the game's groups UI. TE wraps the game's `IGroupsClient` slot by writing `<Groups>k__BackingField`, and it must wait for login because the online client builds its groups client at login. `JoinedGroups.page` answers with My Servers, the managers are made through the game's internal constructor, four tab pages are swapped for empty ones, and Leave is a prefix on `JoinedGroupManager.LeaveGroup` for ids -2 and below. Do not Harmony-patch `PaginatedList<T>`: it is generic, and on Mono the last detour of a generic class wins with the wrong `T`.

> **Trap: A fix to the server list changes nothing the player sees**
>
> **Cause.** "The server list" can mean the wall boards or the Servers page; they are separate surfaces with separate code. A change to one does nothing to the other.
>
> **Rule.** Name the surface, wall boards or Servers page, before changing anything, and check the change on that surface.

### Board marks for servers running TE

Since TE 0.13.0 a server that runs TE gets ` *` after its row name (a postfix on `ServerElement.SetupForServer(GameServerInfo)`) and ` - TE friends` on its description line. The marks come only from the player's own visits (`friend_servers.txt`, `Board/Core/FriendServers.cs`, `Board/FriendMarks.cs`); the social feature updates them only on sure answers. It reports through `ServerNames.SayFriendsWork(bool)`, which calls the board's `ServerNames.FriendsWork` hook (an `Action<bool>`), in three cases: a Welcome with `mutual=0` turns the mark off, a mutual Welcome with friends turns it on, and five hellos with no fingerprint answered turn it off. The switch is `board_marks` (1). Two alternatives were rejected: a tag in the server name (non-TE players would see it raw) and asking every listed server's port 1762 (that would log your IP on every server in the list).

> **Rule: Boards show a server's name, never its address**
>
> Names come from unknown servers and reach `TextRenderer.Text`, which runs `Regex.Unescape` (a trailing backslash throws) and reads `<x:y>` as a colour tag. Escape every name before it is drawn.

## Private, password and unlisted servers

A menu join to these servers needs three things a list-only board lacks: it must handle the `needs_password` and whitelist answers instead of sending the player to the launcher, record joins to servers that are not on the list, and draw rows that do not come from today's list. "Private" is not a [TavernLib](https://github.com/ModdingTavern/TavernLib) state. It is `community_listed=false` plus a `password_hash`, a whitelist, or both. Unlisted keeps a server off the list; it is not access control. [TavernLib](https://github.com/ModdingTavern/TavernLib) only builds its listing controller when `CommunityListed` is set, so an unlisted server never reaches the list service and the only way to learn about it is the 1762 ping. The ping returns only name, `password_required`, `whitelist_enabled` and `game_port` (always 1757): no player count, limit, version or scene.

### Remembering a password

Never store the password itself. Keep only a hash, per server, and let no log hold the hash or the password. Treat the remembered hash as a secret for that server. Server owners should read Server trust (see `hosting/server-trust.md`) on what a server password does and does not protect.

### The Add Server form

The Servers page's Create button opens the stock `CreateServerPanel` (Start, Name, Description, JoinType, Region, Confirm). It can be turned into an "Add Server" form:

- Page 1, the name input, takes the address.
- Page 2, the description input, takes the password, with `InputField.isSecret = true` and `isPasswordKeyboard = true` set by reflection before the page wakes.
- Page 5 confirms. Pages 3 and 4 are never shown.
- A prefix on `ServerDetailsPanel.ConfirmButtonPressed` takes over: it returns void and is one hook for both Create and Edit.
- A prefix on `CreateServerPanel.RefreshData`, because it and `Run` call the dead `GetCreateGroupsAllocation`, and a fault inside the stock `Run` leaves `isRunning` true forever.
- Prefixes on both `GetSummaryText` methods: the stock text prints the description, which is now the password, in clear on the Info panel.
- Edit runs `Edit Server Button`, `SelectedGroupPanel.EditSelectServer`, `EditServerPanel.Setup`. `GroupPermissionsEnabler` wants permissions [6, 7] and `HaveIGotPermissions` needs all of them, so grant ModifyGroup and ModifyServer on rows with a saved hash. A prefix on `Setup` for the board's own row ids (-2 and below) empties the password field, starts at page 2 and never shows the address.

The form is verified on a local test server and in VR.

### Sharing the keyboard

The keyboard is a singleton, and `ServerBoardFilter` filters the rows by whatever its text is. Typing an address into the form would filter the server list. Arbitrate the keyboard like this:

- a prefix on `DoesCurrentFilterMatch` reads `keyboard.Input` while the filter field is `keyboard.CurrentUser`, and `InputField.InputText` otherwise;
- a prefix on `RefreshServerList` lets it run only while the filter is `CurrentUser`;
- a prefix on `ClearFilter` writes the filter field instead of the singleton while the form is open;
- opening the form calls `filterField.HideKeyboard()` first, or the eye key flips the filter's `isSecret`;
- closing calls `filterField.ShowKeyboard()` from the Server List or Selected Server panel's `StateChanged`;
- a prefix on `InternalShow` removes one stacked eye toggle.

> **Trap: The game crashes when you type a 41 or 42 character address**
>
> **Cause.** `InputField.cs:72` takes a negative `Substring` when `maxLength` is 40, secret or not.
>
> **Rule.** Clear `maxLength` on the address and password fields.
>
> **Check.** Type a 45 character address into the form.

> **Dead end: A private keyboard for the form**
>
> A second keyboard logs "Spawned a second touch screen keyboard", and `InternalShow` goes through the static `Get` anyway. Reuse the filter's keyboard and arbitrate as above.

### The Private lever

A third lever on the board panel switches to a "Private" board:

1. Copy `Lever 2` asleep, under a switched-off holder.
2. Swap its `selectionEvent` for a new `IntEvent()` whose handler calls `SwitchToBoard(PublicServer)` on selection 1.
3. Add it to `MultiLeverPanel`'s private `levers` field, and subscribe `HandleSelection` yourself if the panel's `Start` already ran.
4. Fill `ServerSelectionMenu.boardLevers[0]` (the Public slot is null) first, or `ServerSelectionMenu.cs:160` throws.
5. The pad under it is statically batched, so build a new renderer from the loaded `settings_tab_pad_Atlased` mesh with a plain-colour material copy.

There is also a stock bug to patch around: `boards` has no Open board, so an empty My Servers board calls `CheckForEmpty`, which throws `KeyNotFound` once My Servers is turned off. A prefix on `CheckForEmpty` sends it to Discover. The lever sits on the filter's table; its world position was measured from a top-down picture of the scene. Verified on a local test server and in VR.

### The Enter password button

`Server Filter Board/Base Button` and `Server Filter Input` are cloned under `Server Description Board`, asleep and localised, with `showKeyboardOnAwake` off, `maxCharactersLimit` 128 and `isSecret` true. The form's board is 8.3 m from the description board, which is why the field is a copy and not the form's own. Show the button from `ServerSelectionMenu.SelectedChanged` when the selected row is locked (the list's `has_password`) and there is no saved hash, or the last join said the password was wrong. After `not_whitelisted` the button can read "Apply", which writes the server's `whitelist_requests.json`. Remember password refusals and applications per row; a changed password clears a password refusal but keeps a whitelist one. Verified on a local test server and in VR.

> **Rule: Off must mean stock**
>
> Switching such a feature off must give exact stock behaviour: the stock Create page and no hooks installed. A feature switch that leaves half its patches in place is not a switch.

## The Mods tab on the Settings panel

The padlocked fifth lever on the Settings panel becomes a Mods tab that lists mods' MelonPreferences settings. Verified live.

### How the tab is made

A Harmony prefix on the private `SettingsPanel.Start` (it runs on every menu load) does this before the game's own `Start`:

1. Find the lever under the same `Levers` parent that is in no `panels` entry and has `numberOfOptions == 1`.
2. Copy `numberOfOptions`, `minAngle`, `maxAngle` and a new `selectionAngles` from the Camera lever, then call the private `CalculatePerIndex()` by reflection.
3. `Instantiate` the Camera board inactive under `Boards`, name it `Mods Board` and keep only its `Heading`.
4. Build a `SettingsPanelConfiguration` by reflection and write a new, longer `panels` array. The game's own `Start` then subscribes the lever and hides the board as if it were stock.
5. Hide the padlock child. The pad label is a small copy of one of the red `TextRenderer` pad names; the icon is `settings_gear_TWELVE`, a mesh otherwise used only by the dead Edit Server button.

### Rows

Rows subclass the game's access ScriptableObjects in your own assembly: `ToggleGameSettingAccess` for a bool and `EnumSettingAccess` for a string drum (its virtual `async Task<string[]> GetPossibleValue()` supplies the values). Make them with `ScriptableObject.CreateInstance`, override `IsValid()` (it must return true or the row hides), `GetValue()` and `SetValue()`, and set the private `displayName` by reflection. Row templates are cloned by component type (`MenuToggleSetting`, `ScrollerEnumMenuSetting`). Rows must sit under the `SettingsPanel`, because the hover calls `GetComponentInParent<SettingsPanel>().DescriptionPanel.ShowSetting(access)`. `SettingDescriptionPanel.ShowSetting` reads the description on every hover, so a later description change shows without a rebuild.

Never use `StandardFloatAsEnum`: its value list lives in each widget's serialized data. Numbers go through `EnumSettingAccess` instead.

Layout: column 0 is the LARGER x, because board +X is the player's left. Toggles sit at x 1.2 and 0.18 with one row per 0.187; drums at 0.731 and -0.257 with one row per 0.29.

### What the tab shows

Every non-hidden MelonPreferences category appears. A bool is a toggle lever, an enum a drum with its names split into words, an int or float only when it has a `ValueRange` (at most 21 steps). Never shown: strings (paths and tokens live there), keybinds (this game's mods bind `UnityEngine.InputSystem.Key`; `KeyCode` is excluded too), `[Flags]` enums, unranged numbers and hidden entries. Changes save at once. A row says "(applies after restart)" when its entry has no subscribers on `OnEntryValueChanged` or `OnEntryValueChangedUntyped` (TE also reads the obsolete private `OnValueChanged` delegate by reflection). A category is credited to the melon whose `Info.Name` matches the category id or name, ignoring case, spaces and punctuation, else to the melon whose assembly subscribed; its description is that assembly's `[assembly: AssemblyDescription]`. TE's own settings never appear on the tab, so a player cannot switch off friends by accident. `mods_board` turns the tab off and `mods_hide` hides chosen mods.

### Putting your own mod on the tab

1. Create a MelonPreferences category named like your `MelonInfo` name, with entries and defaults. Give every number a `ValueRange`.
2. Subscribe `OnEntryValueChanged` and apply the change live; otherwise the row says "(applies after restart)".
3. Add `[assembly: AssemblyDescription("...")]`.
4. Keep every value something the preferences file can write. No multi-name `[Flags]` values.

> **Trap: Your settings, or another mod's, vanish on restart**
>
> **Cause.** `MelonPreferences.Save()` writes the whole category. One value Tomlet cannot write (a `[Flags]` value such as "Ground, Water") throws, which breaks saving for the entire category and can drop other mods' entries from the shared document.
>
> **Rule.** Keep `[Flags]` defaults to one name. TE catches the failure, logs once per mod why the file could not be saved, and logs each later change as "(changed, but not saved)".
>
> **Check.** Change a row, restart, and look at `UserData\MelonPreferences.cfg`.

> **Trap: Mods tab rows vanish at random**
>
> **Cause.** Copied rows keep the original's `SettingBasedToggler`, which hides them on the stock setting's rules.
>
> **Rule.** Strip `SettingBasedToggler` from every copy. The other rules from the same work: bind the access in the same frame as the copy, keep rows under the `SettingsPanel`, give every `panels` entry a real lever (the lever-to-0 branch has no null check), override `IsValid()`, never Harmony-patch `MenuGameSetting<T>` or any generic class, bind by component type and never by object name, and rebuild on every `SettingsPanel.Start`.

The prefs watcher in [MelonLoader](https://github.com/LavaGang/MelonLoader) 0.7.3 is live in game even though its `Watcher` calls `BeginInit()` without `EndInit()`: the game's Mono `System.dll` has an empty `BeginInit` and a polling watcher (750 ms). It skips one event after its own save, so a hand edit to the file within about a second of a save is lost. A reload goes through `Entry.Load` to the `Value` setter, so `OnEntryValueChanged` fires.

## The server settings board for staff

The game has its own in-world server settings board, and it was dead on [TavernLib](https://github.com/ModdingTavern/TavernLib) servers. TE 0.14.0 brings it back for players whose `users.json` role is moderator, owner or admin. It needs TE on both the server and the client.

- **Server.** A prefix on `SaveServerSettingsFromClient` is the write guard and is always on: it maps the connection's login to a role. A prefix on the empty `RequestSettings(IPlayer, Stream)` sends `syncSettings.SendToPlayer` by reflection. An `Initialize` postfix plus a skip of `UpdateMenuSettingsValue` make `IsMenuAvailable` follow the `settings_board` switch. Roles come from `TavernLib.ModdingApi.Roles.GetRoles(string)` by reflection when present (see Roles and permissions (see `server/roles-and-permissions.md`)), else `UserConfig.GetUser(name).Roles`.
- **Client.** A postfix on `IsIgnored` reads the player's roles from [TavernLib](https://github.com/ModdingTavern/TavernLib)'s `EntranceMessageHandler.LocalUser.Roles`, which arrive in [TavernLib](https://github.com/ModdingTavern/TavernLib) message 32 once per join.
- **Rules.** Only fields that differ from what was shown change. Fourteen fields are locked. `SerializableServerSettings` omits `WipesWhenEmpty` and `HasRunRepairBoxFix`, so a client's copy carries defaults for those and must never be written back. `JsonPropertyFilterAttribute.FilterValue<T>` clamps values.

The board also carries command rows. TE 0.14.0 runs none of them: the server only logs which row was pressed. A server mod can run them safely with these rules: staff only, exact rows only (read the row assets at run time; `{localplayer}` becomes the presser's id), one command per player per two seconds, and logging instead of running until the owner switches running on. Such a mod runs a row with `CommandService.Handle(line, CommandContext(presser))`. A row whose verb the server does not have logs "not found". Verified on a local test server.

To set the board up: TE on the server with `settings_board=1`, the user in `users.json` as moderator, owner or admin (or granted through the roles API), and TE on the client.

## What TavernLib blocks, and how TE gets past it

[TavernLib](https://github.com/ModdingTavern/TavernLib) is a server library, but it also loads on clients as a MelonPlugin, and several of its client-side patches stand in the menu's way.

- **The leave orb quits the game.** [TavernLib](https://github.com/ModdingTavern/TavernLib) prefixes `Alta.QuickAccessActions.ReturnToMainMenuAction.LetGoValid` with `QuitOnMenuReturn` (clear the orb, stop the mode, quit the application). TE's `LeaveOrb.cs` unpatches exactly that prefix, matched by method name `QuitOnMenuReturn` or by declaring assembly [TavernLib](https://github.com/ModdingTavern/TavernLib), and re-checks on every `GameModeManager.ModeChanged` because a MelonPlugin may patch after your init. Simply stripping it is not enough; see the next section.
- **Wheel commands never reach the server.** From 1.5.2, [TavernLib](https://github.com/ModdingTavern/TavernLib) keeps PC clients from routing wheel commands too. A client mod that sends wheel commands must lift that on the client, and the server still decides who may run them.
- **Launch tokens fit one server.** Handled above by the 1762 handshake.
- **Every server is "Local Server".** [TavernLib](https://github.com/ModdingTavern/TavernLib) servers all report `JoinedServerInfo.Current.Name` = "Local Server" with id -1. TE's `Shared/ServerNames` names them from Board's own join record instead (`MyServers.NameHere` and `LimitHere`).
- **The board cannot live in [TavernLib](https://github.com/ModdingTavern/TavernLib).** A client at the main menu is connected to nothing, so a server library can never fill the menu. The reachable version is the launcher bundling TE, which is what happened.

Unity-reaching game patches in TavernLib-era mods belong in `OnLateInitializeMelon`; see Anatomy of a server mod (see `server/server-mod-anatomy.md`).

## The leave orb and the black screen

The wrist wheel already has the game's leave orb, `ReturnToMainMenuAction`. It spawns an orb and glyph 1 m ahead with `PooledObjectDefinition.Get`, `ForceSetIsInitialized` and `SaveMode.Ignore` (Alta's client-only spawn idiom); eating it calls `ActionOrb.OnValidLetGo` and then `LetGoValid`.

With [TavernLib](https://github.com/ModdingTavern/TavernLib)'s quit prefix removed, the orb runs, and the screen goes black with the old scene still audible. The native menu leg of `StopCurrentModeAsync` awaits `UserApiClient.RefreshLoginAsync`, a real HTTP call to the dead API, which throws after its retries and kills the async-void chain between `ApplicationManager.StartReload` and the scene swap. Game async failures never reach the [MelonLoader](https://github.com/LavaGang/MelonLoader) log, only the game's own NLog CSV (`%APPDATA%\A Township Tale\Client\logs\unity-log.csv`), so look there first when a scene change stalls.

The fix in TE's Board replaces `LetGoValid` outright and runs three legs from a MelonCoroutine:

1. `StopCurrentModeAsync("return to menu", false)`, teardown only;
2. `ApplicationManager.StartReload()`, then `AltaSceneManager.ReturnToMainMenuAsync()`, then `FinishReload()`, which skips the dead login refresh;
3. if a screen fader is still black, ask it to fade in (by reflection on `PlayerController.Current.ScreenFader`).

A `_leaving` latch, re-armed on mode start, makes a double eat harmless, and a faulted teardown logs and leaves the player where they are. Log lines start with `leave:`. Verified live, including menu, join, menu, join in one process. `board_leave_orb=0` leaves the orb quitting the game. TE's Backend also answers `RefreshLoginAsync` with Done, which fixes the same black screen after a kick, a disconnect, a server restart or Ctrl+Q.

## PC rows versus Quest rows

The Quest build has no [TavernLib](https://github.com/ModdingTavern/TavernLib) and no [MelonLoader](https://github.com/LavaGang/MelonLoader) (it runs [LemonLoader](https://github.com/LemonLoader/MelonLoader), a Mono-based loader inside an IL2CPP game). TavernEssentials Quest compiles TE's game-free core unchanged with Quest copies of the game-facing files; its releases are numbered `0.12.2-quest.N`. The menu is where the two builds differ most.

- **Rows.** The Quest build fills its own server rows, and password servers are not offered on it.
- **No groups wrapper.** Quest TE has no Servers page wrapper.
- **Settings panel.** Quest's `panels` array has four entries, but the fourth (Camera) has no lever; the game's lever-to-0 branch throws on it and the boards never slide up. The rebuilt array drops it. There are TWO padlocked levers. Quest TE uses them for the Mods board (with an Installed mods page) and for a Download board, which Delivering mods: the board and the catalog (see `quest/mods-board.md`) covers.
- **Patch size.** Every hook in the private and password server work above is 16 bytes or more of native code on Quest (`DoesCurrentFilterMatch` 308, `RefreshServerList` 20, `ClearFilter` 88, `ConfirmButtonPressed` 196, `CreateServerPanel.RefreshData` 196, `GetSummaryText` 424 and 152, `EditServerPanel.Setup` 392, `EditSelectServer` 36, `CheckForEmpty` 84, `SetToGroup` 216). Never patch `ServerBoard.OnFilterChanged` (12 bytes), `SwitchToBoard(int)` (4), `InputField.SetText(string)` (8) or `get_InputText` (8). These sizes come from reading the Quest build, not from a headset run; see Harmony on Quest (see `quest/harmony-on-quest.md`).
- **No `new` of game types.** Quest code must clone game objects; `new` of a game type exits the process. `SetPersistentListenerState` is stripped, hence the `onPress` swap above.
- **Injected rows.** ScriptableObject access subclasses work on Quest, but ClassInjector reads a game virtual's `bool` or `string` parameter as `Il2CppSystem.Boolean` or `String`, so an injected override taking a primitive or a string never matches, silently. Write the vtable entry yourself after `RegisterTypeInIl2Cpp`. [Il2CppInterop](https://github.com/BepInEx/Il2CppInterop) trampolines box a value-type argument from the raw register as a pointer, so take such arguments as `long` and never Harmony-detour a method with a struct parameter. No `FromResult<enum>` or `TaskCompletionSource<bool>`; make pending tasks with `AsyncTaskMethodBuilder`. The full list is in IL2CPP rules for this game (see `quest/il2cpp-rules.md`).

Whether the staff settings board exists on Quest TE is not recorded. The hook sizes above were read so that a port would know which seams are patchable.

## Starting the game into the menu

Normally the launcher starts the game straight into a server. Launcher arguments minus `/join_local_server` fall through to `LoadMainMenuSceneAsync`, so the game lands in the menu; the relevant flags are `/force_offline /access_token <jwt> /vrmode openvr`. A launch like this carries no per-server token, which matches no server, and that is why board joins need the in-game 1762 handshake.

The Main Menu button is in [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) core, merged upstream into the 1.8.5 branch. It shows only when `Mods/TavernEssentials.dll` exists; `_do_launch_menu` is `_do_launch_headless` minus the server arguments, and it logs `Menu running (PID n)` instead of `Game running`. [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) 1.8.5 also installs TE from a release feed and falls back to its bundled copy when the feed offers none, so the bundled DLL may be the TE a player runs; see TavernLauncher and TavernKeeper (see `launcher/launcher-overview.md`).

## Testing menu work

- **Zero-UI join.** The client debug console's `game join-ip <ip> [scene] [mode] [port]` joins from the menu with no board involved, which separates "the join works" from "the board works".
- **Flatscreen.** A FlatscreenATTMod build can operate boards, levers and toggles on a monitor. Launch in normal VR mode, not `/fly`: fly is a noclip flycam that cannot grab. See Flatscreen play and the flycam (see `client/flatscreen-and-flycam.md`).
- **A local test server.** Run every menu feature against a server on your own machine, and include a join, a return from a world and a refused join in every check.
- **Words on boards.** Neither the inbox nor the popup board scrolls. `TextRenderer.CreateMultiline` wraps whole words at `lineWidth`, with character width (advance + 2.5) * 0.005: the inbox message line is 1.6 wide (about 7 lines of 18 characters), the popup 2.88 (about 4 lines of 36), scale 0.35, font "vinque" TTF size 32. Inbox row text is the title cut to 12 characters plus "..." past 15. Measure text before shipping it.

> **Check: A menu surface is done when**
>
> The boot log shows every seam patched (for example `8/8 list seams patched`), the feature works on a fresh menu, it works again after a join and a return from a world, it works after a refused join, and with its switch off the menu behaves exactly like stock.

## Related traps

- The keyboard singleton, `TextRenderer` escaping and the three game keyboard faults: Client mods and VR traps (see `traps/client-mods-and-vr.md`).
- `Window.ShowLoadingForTask` swallows exceptions, so a menu says "reported" or "done" whatever happened. Change a page's behaviour by prefixing its button handler, never by failing the API it calls.
- Do not search a server log for `Backend`: [TavernLib](https://github.com/ModdingTavern/TavernLib)'s namespace is `TavernLib.Backend.*` and floods the output. Search for `TavernEssentials`.


---

# Friends, chat and cross-server identity

File: `client/social-and-chat.md`

Social features built on stock servers.

Alta's friends system lived on Alta's web services. With those gone, a friend card in the game hangs in the air, the Social Tablet spins for seven seconds and shows nothing, nameplates never turn green and the postbox wheel is empty. This page is the case study of the social feature of [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) (TE), which rebuilt the social layer without hosting anything, followed by the techniques for a text chat typed on the game's own keyboard. It covers how a player is identified across servers that do not trust each other, the friend card and the records it produces, the message flow between the client and server halves, the Social Tablet, chat and offline mail, and what was proven live.

The general mechanics of custom network messages are in Custom network messages (see `server/custom-messages.md`), and the design rules for a server half plus a client half are in Designing a two-sided mod (see `server/two-sided-mods.md`).

## Status

| Piece | Proof |
|---|---|
| Identity, friend cards, co-signed records, recognition on another server, green nameplates, map friend icons | Verified live with three players on two servers (TE 0.12.2, the first public release) |
| Friends away (friends known on other servers), postbox to away friends | Verified live (TE 0.9 and later) |
| Native Social Tablet answered from local data, player reports | Verified live on PC and on Quest; verified on a local test server |
| Unfriend that reaches the other player (TE 0.13.0) | Verified on a local test server; not verified live with two players |

TE needs to run on the server as well as the client for every friend feature. The boards, the Mods tab and Discord status work for a player alone on any server.

The social switches are `social_enabled`, `social_identity`, `social_friends`, `social_lists`, `social_recent`, `social_recent_test` (0), `social_reports`, `social_export_key` (0) and `social_verbose` (0) in `UserData\TavernEssentials\config.txt`. An older standalone DLL of a feature TE has absorbed, left in `Mods\` beside TE, would double-patch and register a second type 35 handler, so TE detects it by melon or assembly name and switches that feature off with a log line telling the player to delete the old DLL. The check works at start because [MelonLoader](https://github.com/LavaGang/MelonLoader) 0.7.3 loads every Mods DLL before any `OnInitializeMelon` runs.

## The design: nothing hosted

The constraint was a stock community server running only [TavernLib](https://github.com/ModdingTavern/TavernLib), no central service, no extra port, no certificate. The design that fits:

- **Identity is a keypair on the player's PC.** RSA-2048, because net35 has `RSACryptoServiceProvider` and no Ed25519. The private key is `identity.priv.xml` in TE's folder under `%APPDATA%\TheModdingTavern\`. A player's fingerprint is `b64url(SHA256("tsk1:" + b64(n) + ":" + b64(e)))`, 43 characters; logs show the first 8.
- **Friendships are made in the world, in person.** Two players pass a friend card. The server witnesses it.
- **A friendship is a record signed three times**: by both players and by the server. Each player keeps a copy. Mutual possession of the record is the proof, on any server.
- **Servers recognise friends without being told.** On a new server each player shows the friend's signature from their shared record, and the server checks it against that friend's key as proven on this server.

RSA is slow on this runtime: key generation took 2 to 7 seconds on the Unity editor's Mono and about 1 second in the game, one signature 12 to 48 ms, a verify about 1 ms. Key generation and signing always run on a worker thread (`Worker.Run`), with the continuation pumped from `OnUpdate` (`Worker.Pump`).

A key file that exists but will not load is never replaced. Import is by dropping `import.priv.xml` next to it (the old one is kept as `identity.replaced-*`), and `social_export_key=1` copies the key to a folder under `Documents\`. The server has its own key, `server.priv.xml` in TE's server data folder under `UserData\`. Moving it changes the server's fingerprint, so it never moves.

> **Note: Privacy**
>
> Everyone identified on a server sees every other identified player's fingerprint, and a fingerprint is the same on every server. TE's README says so. Presence (which friends are online right now) was dropped: there is nothing hosted to ask, and Discord already shows who is playing.

## Identity across servers: what a server can trust

This is the rule everything else rests on, and it matters for any mod that keys data by player.

> **Trap: Player.UserInfo on the server is whatever the client says**
>
> **Cause.** The server's copy of `Player.UserInfo` is filled from what the client sends and is not checked against the login.
>
> **Rule.** On a server, identity is the login: `connection.UserInfo` or `player.ConnectionToRemotePlayer.UserInfo`. Map an avatar to a key by its network entity id, never by in-game id.
>
> **Check.** Friend recognition follows the login, not the id the avatar carries.

TE's roster gives each client `ent=<session>:<entity>` lines, where entity is the player's server-assigned `NetworkEntity.Identifier`. The client finds the avatar by entity AND requires that it still goes by the session id. The same rule applies to voice: friends-only voice in [CircuitsVoiceChat](https://github.com/CircuitLord/CircuitsVoiceChat) reads the client's friend list (`FriendshipManager.Friends`, the `friendsIDs` field), which TE's `GameLists` refreshes every frame under the `ClientProtocol.Vouchable` test: only friends with a MUTUAL answer, exactly one avatar wearing the session id, and that avatar being the roster entity. Any mod that stamps a sender on its packets should take the sender from `connection.UserInfo.Identifier`, never from the player's `UserInfo`. See Players, connections and identity (see `server/players-and-identity.md`).

## The message flow between the halves

### The wire

TE's social traffic uses custom message type 35, protocol version 1. A frame is `ver` (8 bits), `kind` (8), `msg` (16), `seq` (8), `fin` (8), then a UTF-8 string. Payloads are split into 800-character chunks, at most 8 per message, and a whole frame must stay under the game's 1097-byte message cap; a self-test builds a full frame through the real `StreamWriter` and checks its byte count. Bodies are ASCII `key=value` lines. Frames go out with `connection.Send(channel, (MessageType)35, writer)` on the best reliable `ConnectionChannel` in `GlobalSettings<NetworkingSettings>.Instance.Channels` (the one with the smallest `MaximumSendInterval`).

One codec serves both directions, so the two sides cannot drift:

```csharp
static void Codec(AltaStream s, ref uint ver, ref uint kind, ref uint msg, ref uint seq, ref uint fin, ref string payload)
{
    s.SerializeBits(ref ver, 8); s.SerializeBits(ref kind, 8); s.SerializeBits(ref msg, 16);
    s.SerializeBits(ref seq, 8); s.SerializeBits(ref fin, 8);
    s.SerializeString(ref payload, AltaStream.StringEncoding.UTF8);
}
```

Message types above 30 work only because [TavernLib](https://github.com/ModdingTavern/TavernLib) patches the game's 5-bit message type to 8 bits on both sides. TE confirms that before sending anything: `Harmony.GetPatchInfo` must show prefixes on `MessageProcessor.ProcessSingleMessageFromData(Connection, ArraySegment<byte>, ConnectionChannel, ref MessageType)` and `OutgoingPacketManager.StartSerialize(Connection, MessageType)`. A mod using such a type should log the owners of both and refuse to send if either is missing. Claimed numbers are listed in Message number registry (see `reference/message-numbers.md`): 0 to 30 are the game's (30 is voice, which [CircuitsVoiceChat](https://github.com/CircuitLord/CircuitsVoiceChat) uses), 32 and 33 are [TavernLib](https://github.com/ModdingTavern/TavernLib)'s, 34 is claimed by [Tavern Native Menu](https://github.com/wolftech07/Wolf-s-core-mods), 35 is TE social.

### Kinds on type 35

| Kind | Name | Direction and purpose |
|---|---|---|
| 1 | Hello | client: I run the social feature |
| 2 | Challenge | server: nonce, server key, session id, player name |
| 3 | Proof | client: nonce, `n`, `e`, signature |
| 4 | Welcome | server: you are identified (`mutual=1` when recognising friends) |
| 5 | Roster | server: `add=id:fp`, `del=id`, `ent=<session>:<entity>`, 60 entries a message |
| 6 | Reject | server: refused |
| 7 | Presence | reserved, unused |
| 8 | Offer | server: a friend card was passed |
| 9 | Consent | client: signature, or `no=` |
| 10 | Record | server: the finished three-signature record |
| 11 | Show | client: here is my friend's signature from our record |
| 12 | Mutual | server: you and this player are friends here |
| 13 | Known | server: tags of players seen on this server who are not here now |
| 14 | Away | server: a friend who is not here right now |
| 15 | Withdraw | client: signed unfriend |
| 16 | Withdrawn | server: the unfriend reached you |

Signed statements carry a purpose tag with a version, so a signature for one purpose cannot be replayed as another. There is one tag each for auth, friend, known, unfriend and the unfriend index, all at version 1.

### The handshake

The client sends Hello. The server answers Challenge with a nonce, its key, the session id and the player name it sees. The client checks that the name is its own, signs, and sends Proof. The server answers Welcome and the Roster. The nonce is spent before anything else in the proof is read; a proof naming an older nonce gets `stale` and retries; each challenge can be answered once, within 60 seconds.

The client waits 2.5, 2.5, 5, 10 and 15 seconds between hellos, because on a rejoin `Player.Current` still holds the previous session's player for a moment. On a server without the social feature the client gives up after 5 hellos over about 35 seconds, and the server logs one "unsupported message type" per hello. That is harmless and expected. Verified live.

## The friend card

The game's card is `FriendRequestToken : ActionItem` (global namespace). Two consent halves travel from each client to the server on the card's entity, each bound to its sender's authenticated id, and both must land inside Alta's own window, `TimeoutTime = 2f`.

> **Trap: The two sync fields are cross-wired**
>
> **Cause.** On `FriendRequestToken`, the field `syncFriendshipRequestEffect` is registered on `EntityMessageType.syncFriendshipRequest`, and the other field on the other type.
>
> **Rule.** Bind by field name, not by the message type the name suggests.

> **Trap: The friend card hangs in the air with no feedback**
>
> **Cause.** `AddFriend()` is `async void`. It awaits `SocialClient.GetFriendship`, then `SocialService.RequestFriend`. On a dead API the await throws, and the exception silently swallows both `CallFriendshipEvent` calls, `RunEffects`, `syncFriendshipRequestEffect.SendToChunks` and `Fade`.
>
> **Rule.** Answer the social client calls the card awaits, synchronously where the game dereferences the result (below).
>
> **Check.** The server logs `both have the record`.

### Swapping the social client

Every friends call in the game goes through `ApiAccess.ApiClient.SocialClient`, an `ISocialClient` with nine methods: `AddFriend`, `RemoveFriend`, `GetFriends`, `GetFriendsForUser`, `GetFriendship`, `CreateFriendshipBetweenUsers`, `GetOculusFriends`, `GetFriendRequests`, `GetSentFriendRequests`. Alta ships `OfflineSocialClient`, which shows that replacing the client is a supported shape.

The property has a private setter, so TE writes `<SocialClient>k__BackingField` by reflection on the object held in the private static `ApiAccess.apiClient`. Never call the lazy `ApiClient` getter for this: it builds a client. TE re-asserts the swap once a second (`CredentialsChanged` is the principled trigger). The client being wrapped is the online `HighLevelApiClient`'s social client, not one of the `Offline*` classes, and the live log line that proves the swap is `wrapped the game's SocialClient`.

- **Server.** `WitnessSocialClient : ISocialClient` answers `GetFriendship` with null and `CreateFriendshipBetweenUsers` with the witness, synchronously, because the game's `AddFriend` dereferences both players with no null check after its awaits. `GetFriendsForUser` is answered with an empty list at once, and the other six calls go to the old client. `FriendRequestedType.Befriended = 0` is the default value, so a "no" must be set explicitly (TE sends `RequestSent`).
- **Client.** `ListSocialClient` answers the menu and tablet lists from local data.

This is the general recipe for a dead API behind a game screen: find the client slot, swap in your own implementation that delegates unknown calls to the old one, answer reads from local data with `Task.FromResult`, make writes synchronous where the game dereferences results, and re-assert the swap.

> **Dead end: Replacing the menu's friends panel**
>
> A third-party native menu mod replaced the main-menu friends panels. That is right for the menu but says nothing about the world: every in-world friends surface (voice scope, nameplates, map landmarks, tablet, postbox) reads `FriendshipManager`, and no menu panel does. The `ISocialClient` swap fixes the in-world sources instead.

### The record

The server sends Offer (8) with an offer id, a timestamp, both keys and the other session. Each client answers Consent (9) with its signature or `no=`. The server sends Record (10): `v=1`, both keys, the timestamp, the server key, and `a_sig`, `b_sig`, `srv_sig`. All three sign

```
<friend purpose tag>
<a fp>
<b fp>
<ts>
<srv fp>
```

where `a` is the ordinally lower fingerprint. A client consents only if the game itself already thinks the other player is a friend on this client (`FriendshipManager.IsFriend`, which `FriendRequestToken.Grabbed` sets). A record is kept only if it carries the challenged server's key and valid server, friend and own signatures. It is saved as `friends\<friend fp>.txt` with `name=` and `share=0`; a newer record replaces the file and the old one stays as `.replaced-<utc>[-n].txt`. The server allows one offer per pair, 6 per minute per player, each living 20 seconds.

> **Dead end: Server signs, plus a Harmony guard**
>
> A record signed only by the server, protected by a client-side Harmony guard, leaves a path to forged records. Both players co-sign instead.

### Recognition on another server

Each player sends Show (11: `fp ts srv sig`), the friend's signature from their shared record. The server verifies it against that friend's key as proven on this server. When both have shown, the server sends Mutual (12: `id fp name`) to both, and Welcome says `mutual=1`. A show is kept per peer until that peer unbinds.

### Friends who are not here

Since TE 0.9 the server keeps an address book, `directory.txt` in TE's server data folder (fingerprint, `n`, `e`, login id, last seen, name; only a Proof writes it; capped at 2000; saved when an entry is new or changed, and at most once an hour for a last-seen update). Known (13) sends 12-character per-server hash tags for the 400 most recently seen players not present; Away (14: id, fp, name) follows a Show checked against the stored key. The client shows only friends whose tag the server sent. On the client, a prefix and finalizer on `FriendSelector.SyncFilter` add away friends to `FriendshipManager.Friends` only for the duration of that read.

### Unfriend

Unfriend went through two designs. The second is verified on a local test server, not yet live with two players.

1. **Archive (0.5.0).** The record moves to `friends\archived\<fp>.txt` and can be restored. The menu's Requests page lists archived friends: Accept restores, Decline deletes for good. The other player is never told.
2. **Removed means removed (0.13.0).** An unfriend made on the tablet, in the menu or with Decline in the requests list reaches the other player. It is a signed withdrawal (Withdraw 15, Withdrawn 16) deposited blinded (the index is a hash of the signed withdrawal) on every TE server the player joins; a server matches it at kind 15 and at every Show, and drops the older friend with a roster `del`. Removed friends go to a `friends\removed\` folder that no list shows; each key holds at most 20 lines (`withdrawals.txt`, first-kept eviction). A stale game friend flag could otherwise undo a removal, so `ClientSide.Unflag` uses the same lookups as `Consented`.

## What reads the friend list

Once the game's `FriendshipManager` is right, the game's own surfaces follow, each with one catch.

- **Nameplates.** `ShowNames.NameBoardHandler` copies `FriendshipManager.IsFriend` into its own `isFriend` when it is made and ignores the change event until `hasSpawned`. TE's `Social/Game/NameBoards.cs` postfixes the handler's `Activate` to call its own `UpdateFriendship`, and `ClientSide.Mark` re-asserts `UpdateStatus(true)` per avatar once a second. Proof: a friend rejoining beside you turns green and the log says `nameplate marked as a friend.`. See HUD, map overlays and nameplates (see `client/hud-and-overlays.md`).
- **Map icons are decided by the server.** `PlayerLandmark.CustomizeIcon` runs only in `ServerLandmarkManager.ForceSync` (every second, per player landmark, per viewer), using `shown.FriendshipManager.IsFriendsWith(viewer.UserInfo.Identifier)` on server objects. TE's `ServerSide.MapFriends` puts each mutual pair into each other's server-side list by login id, while exactly one owner per id exists.
- **Voice.** See the identity section above.
- **Postbox.** The postbox wheel was empty because `FriendSelector` intersects friends with an id set the server should send over `EntityMessageType.SyncB`, and nothing ever sends it (`FriendSelector.SetPlayer` is an empty stub). TE's server postfixes `PostboxSender.SetupForPlayer` to fill `FriendSelector.friends` from the friends present and send `syncFilter` to the opener only, and prefixes `PostboxSender.Send` to check sender by login, friend present and names before the game destroys anything. The wheel's pick reaches the server as an id (`PostboxSender.SyncSend`). The list is refilled on every friends change, because `UpdateOwnership` only runs when the holder changes. Mail to an absent recipient is native (their storage file); 3 sends per friend until collected. A send to an away friend is refused if anyone here goes by that id, or if [TavernLib](https://github.com/ModdingTavern/TavernLib)'s account for the name has another id. Verified live.

## The Social Tablet

The tablet is `SocialTablet`, an `ActionItem` that opens on `RecentPlayersPage`. Every page asked the dead API, each call costing 3 tries over about 7 seconds and then an exception. TE's rule: answer the game's own client slots, draw nothing, never take over the tablet, so it cannot clash with another mod that adds tablet pages. Tablet pages (see `client/tablet-pages.md`) covers adding pages when you do need them.

The seams, all on plain non-generic classes: `RecentPlayersClient.RecordInteractionAsync`, `RecentPlayersClient.GetAllAsync`, `PlayerReportsClient.ReportPlayer`, a postfix on the player action page's `Setup`, prefixes on `MakeFriendRequest` and on the page's `ReportPlayer`, and prefixes on the menu tab's `RecentPlayersListPanel.AddPlayerAsFriend` and `.ReportPlayer`. `AddFriend` for an unknown id answers `AlreadyRequested` at once, and the "sent" text is swapped to "Pass them a friend card to be friends." for that showing, then restored on `Setup`.

> **Trap: Recent Players is blank, or spins for seven seconds**
>
> **Cause.** `FriendshipManager.GetFriends` awaits `GetSentFriendRequests` first and rethrows its failure.
>
> **Rule.** The list client returns an empty list for `GetSentFriendRequests` at once.

**The recent store.** `recent.txt` in TE's folder under `%APPDATA%\TheModdingTavern\` holds `seen=` (UTC), `name=`, `server=`, `fp=` once recognised, and `how=` (OnServer, Nearby or Combat), newest 200, saved on a worker, never player ids. Live ids are only in memory; made-up ids count down from -900,000 beside the -1,000,000 range the friend ids use. The game's own four callers record players: `Player.SyncModeControllerAndUserInfoWithRemote`, `Player.LinkPlayerControllerToPlayer`, `PlayerController.OnDestroy` and `PlayerHealth.HandleLocalPlayerHit`.

**Reports.** The button runs `ReportPlayer` and `ReportPlayerTask` (the answered report call), then `syncSocialTabletAction.SendToChunks`. On the server a TE prefix on `RecentPlayerActionPage.SyncSocialTabletAction` takes the reporter from the connection login (`player.ConnectionToRemotePlayer.UserInfo`, never `player.UserInfo`), accepts one of the game's three reasons (`Griefing`, `Harrassment` in the game's spelling, `CheatingExploits`), applies `ReportGuard` (one report per reporter per target per minute, ten per reporter per ten minutes), fires `ConsoleEvents.SocialTabletPlayerReported` and writes a server log line. Ban and Unban messages are dropped and logged, because a ban needs Alta's dead groups API and the event would claim a ban that never happened. With no subscriber on the event feed only the server log sees a report; see The event feed (see `integration/event-feed.md`). The page says "sent" for every report the client sends. For a player not met on this server this visit TE sends nothing and the page says "They are not here. Reports reach this server for players met this visit." Verified on PC and on Quest; a second real player on Quest and a bot receipt are not proven.

> **Trap: The page says reported, whatever happened**
>
> **Cause.** `Window.ShowLoadingForTask(Task)` swallows the task's exception, so a failing API answer never stops the next step.
>
> **Rule.** To change a page's behaviour, prefix its button handler. Never fail the API it calls.

Community servers report id -1, so the game hides Ban and Unban on every player page. That leaves a free button slot on every player page, which another mod can reuse (below).

## Text chat from game parts

A text chat can be built entirely from parts the game already has: the wheel to summon it, the game's VR keyboard to type, a cloned game mesh for the board, and the game's own sounds and haptics. The keyboard route is verified live on Quest and on a local test server on PC.

### Typing on the game's keyboard

Typing uses the game's VR keyboard: the `TouchScreenKeyboard` singleton (`Instance`, `Get(pos, rot, IUseVirtualKeyboard)`, `EventSetUpNewKeyboard(0)`, `Input` get and set, `Hide(user)`). The keyboard user receives the WHOLE text through `HandleKeyboardInput`, Enter is `HandleKeyboardSubmit`, and `Get` drops the previous user without calling `LostFocus`. A board can be a clone of the `userReg_slate_panel` mesh, with buttons pressed by a fingertip hit test of your own; when a key layout switches, trim keys from the end so the extra keys die. The chime is `SoundEffectSet.PlayAtPosition` with FriendAdded, the click is the Social Tablet's `ButtonSoundSettings.onPressed`, the haptic is `Controller.TriggerHaptic(s, d, 80f)`. Handles grab with `Controller.PlayerInput.RawInput.GrabAxis` at `Controller.GripPoint`.

> **Rule: Show a bubble only where it works**
>
> A chat bubble should appear only on servers running the server half: its `IsIgnored` returns true until the server has answered the client's hello. `IsValid` false only greys a bubble; `IsIgnored` true removes it, and `Activate()` reads `IsIgnored` on every open, so the bubble appears and vanishes live. On Quest the injected class must re-point `get_IsIgnored` too. Verified on a local test server. [ModBubbles](https://github.com/Nyx12012/-Client-Mod-ModBubbles) keys bubbles by name. More in Quick access bubbles (see `client/quick-access-bubbles.md`).

The game's keyboard has three faults worth patching for the whole game when you use it: `Press()` has no state check and `InternalPress` overwrites its single `updateBackspace` field, so two presses orphan a repeating backspace until `OnDestroy`; `TouchScreenMenuBase.OnDisable` releases nothing; and `WordBackspace("one ")` calls `Substring(0, -1)`. Separately, `UpdateModule` catches an exception from a registered method, logs it and deregisters the method, so one throw silently stops your per-frame work for good.

> **Trap: TextRenderer.Text throws or colours text oddly**
>
> **Cause.** The setter runs `Regex.Unescape`, so a trailing backslash throws, and with `supportsHTMLTags` and a vertex-colour material it reads `<x:y>` and `</x>` as colour tags.
>
> **Rule.** Escape every player-typed string: double `\` and turn `>` into `)`. Other text facts: `SetupTextAndColor` refreshes only on a text change (a colour change alone needs the `Color` setter); on Android `Refresh` may queue (`IsQueued`); non-merged text is one GameObject per letter, so set `isMerging`; the keyboard font material is `Particles_Unlit_VertexColor` with no `_Color`, so clones use `Sprites/Default`; width is (advance + spacing) * 0.005 * scale; the game defines its own global `CharacterInfo`, so write `UnityEngine.CharacterInfo`.

### Identity, mail and limits on the server

A chat server half should answer only connections that said hello (the client says hello after spawn, retrying a few times), and should identify a speaker by the login, `connection.UserInfo.Username`, not by the avatar. A direct message whose name matches two or more players should answer "ambiguous" rather than guess.

Offline mail that survives disconnects: give each mail an id and keep it until the client acknowledges it; send the acknowledgement only while the board is open; on disconnect, release undelivered mail so a newer connection gets it. Cap mail per player, per pair, per sender and in total, with an age limit, and when full refuse new mail rather than evict old mail. Move an unreadable mail file aside, never overwrite it. Rate-limit sends with a bucket (a burst, then a steady rate). Never write message text to the server log.

### Reusing the hidden Ban button

The Ban button that community servers hide is a free slot a second mod can use on a friend's tablet page: re-show it under its own label through `Button.Label`, and prefix `Panel.SwitchTo` so the switch to the Ban Confirmation page becomes the mod's own action. The name on the page is the login (`RecentPlayerInteractionInfo.UserInfo.Username`). The mod acts only when an assembly named [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) is loaded, never edits TE, and TE never references it: that is how two mods can cooperate without a dependency in either direction. Built, not run.

### A wheel bubble on Quest

Injected classes are registered at first use. The wheel array is made with `Il2CppSystem.Array.CreateInstance` and wrapped by pointer, behind a fail-closed marker file in the mod's `UserData` folder: the marker is written first, and cleared on a managed error with the wheel rolled back, so a crash never repeats on the next start. Frames and sends are queued to `OnUpdate`. The vtable slots of `Run`, `get_IsValid`, `get_IsActive` and `get_HasEffectOnRun` are checked and re-pointed. See IL2CPP rules for this game (see `quest/il2cpp-rules.md`).

## Discord status

Not a social feature in the game, but it is how friends see each other play. The game's own `DiscordController` drives itself (it starts from `Player.LocalPlayerSet`); every status leaves through the SDK's managed `ActivityManager.UpdateActivity`. TE prefixes that and rewrites the status: the server name from the list, the game's own details and art, a party made of a hashed per-server id with `Player.AllPlayers.Count` of the list's limit, a clock per `JoinedServerInfo`, secrets cleared (so no Join button), and "In the main menu" in the menu. It sets `DiscordController.isActivityChanged` when its status changes: at once when the place changes, otherwise at most every 5 seconds. For a few seconds after joining the status can still say "On a server". On a server process a prefix on `DiscordController.Start` skips and disables it, so a PC that hosts and plays does not overwrite the player's status (`discord_on_server=0`). Verified live.

## Reusable lessons

- Give dead game screens their job back by answering the game's own client slots, and change behaviour by prefixing button handlers.
- On a server, identity is the login connection, never `Player.UserInfo`. Map avatars by network entity id.
- Sign everything a server should be able to check later, tag every signed statement with its purpose, and let records live with the players instead of a service.
- Confirm the 8-bit message type patch before sending a type above 30, and keep every frame under the game's message cap with a test that writes through the real stream.
- Hide a bubble with `IsIgnored` on servers where its feature cannot work.


---

# HUD, map overlays and nameplates

File: `client/hud-and-overlays.md`

Putting persistent information in a VR player's view.

Some information has to stay in front of the player: a readout that follows the head, a bar on the wrist, a name over another player, a mark on the map, an orb that takes you home. In VR every one of these is a comfort decision as well as a rendering problem, and on this game each has a trap in where it is parented, which layer it is on and which camera draws it. This page covers the surfaces that carry persistent information, how each is built, the layer and render-order rules, a visual language that holds up in a headset, and how far each technique is proven. For one-off interfaces (wheel bubbles, tablet pages, menu boards) see In-game UI surfaces (see `client/ui-surfaces.md`).

## Proof at a glance

| Surface | Proof |
|---|---|
| Stock head-locked message | Used by several mods |
| Head-anchored text HUD | Built, not run on its own |
| World-anchored panel | Verified live in a headset (the panel showed; its text colour flipped up close); the render-order fix is built, not run |
| Extra wrist bar cloned from a stock bar | Verified live (the tint shows) |
| Client-local stat bar fed by a server half | Built, not run |
| Green nameplates for friends ([TavernEssentials](https://github.com/ModdingTavern/TavernEssentials)) | Verified live |
| Custom nameplates with levels and titles | Research only |
| Friend icons on the map ([TavernEssentials](https://github.com/ModdingTavern/TavernEssentials), server side) | Verified live |
| Marks drawn on the map board | Not proven: built, and the marks have not been seen to show |
| Labels on held items | Built, not run |
| Leave orb back to the menu ([TavernEssentials](https://github.com/ModdingTavern/TavernEssentials)) | Verified live |

## Find the right camera first

Everything here is positioned against the player's eye, and the obvious way to get it is wrong.

> **Trap: Camera.main is null**
>
> **Cause.** Nothing in the game is tagged `MainCamera`; a live dump found 24 cameras. `Camera.allCameras[0]` returns `FallbackCamera` (culling mask 0, disabled) or a spyglass scope.
>
> **Rule.** Use `PlayerController.Current.Camera` (`PlayerController` is in the global namespace, `Current` is a public static property). If that is null, take the highest-`depth` camera with `stereoEnabled == true`.
>
> **Check.** Log which camera resolved, by name.

The eye camera is `.../Height Fixer/VR Head (eye)`: stereo, depth 0, fov 97.48, near 0.1, far 2200, `cullingMask` `0xFFFDFFFF` (every layer except layer 17), `depthTextureMode` Depth, non-zero `layerCullDistances` (layer 0 culls at 100 m) with `layerCullSpherical` true. `PlayerController.Current` is null in the main menu and is nulled when the player is destroyed, which makes it the honest "a world is loaded" signal. The wheel and the controllers also exist in the menu scene, so gate anything in-world on `GameModeManager.CurrentMode != null`.

## Head-locked and head-anchored text

**The stock way.** `PlayerController.Current.MessageDisplay.Display(msg, secs)` shows head-locked text with the game's own look. Use it for short notices.

**A head-anchored HUD.** Draw the readout as a `TextMesh` repositioned every frame from the eye camera, and refresh the text about four times a second:

```csharp
void LateTick(Transform hud, Camera eye)
{
    Transform t = eye.transform;
    hud.position = t.position + t.forward * 0.6f - t.up * 0.22f - t.right * 0.20f;
    hud.rotation = t.rotation;
}
```

> **Trap: The HUD disappears after you die**
>
> **Cause.** It was parented to the player rig, and the game rebuilds the rig on respawn.
>
> **Rule.** Ride the camera: set position and rotation from the camera transform each frame, never parent to it.
>
> **Check.** Die, respawn, and look for the HUD.

> **Trap: Text costs frames even when it does not change**
>
> **Cause.** Setting `TextMesh.text` rebuilds the mesh. The game's `TextRenderer` text setter is `Regex.Unescape` plus a refresh with no unchanged check, so a 0.25 second refresh re-setting 15 texts is a measurable cost.
>
> **Rule.** Guard every text assignment: compare with the last value and skip when equal.

## World-anchored panels and the comfort rules

Information that the player reads for more than a moment belongs in the world, not on the face. A shape that works: a pair of quads back to back (Unity quads are one-sided) plus two `TextMesh` children, spawned fixed in the world about 1.3 m ahead, turning only to face the head, never head-locked. It unfolds on open with `OutBack` easing (overshoot constant 1.9) and closes on a different curve, because a close that is only the open reversed reads wrong. Whether the overshoot reads as a jolt in a headset has not been checked.

The rules this handbook recommends for any persistent VR surface:

- **Never head-lock a panel.** Anchor it in the world and turn it to face the head. Only a small HUD line rides the camera.
- **Animate a child transform, not the root.** Hang the chrome off a frame child that the unfold scales; hang the text off the root so it is never squashed, and the anchor code never fights the animation.
- **Top-anchor body text under the header rule.** A readout is a list that grows down; centring leaves short bodies floating mid-frame.
- **Uppercase, letter-spaced headers only up to 9 characters**, or they run off the frame.
- **Keep scanlines faint and on an odd pitch.** A strong even comb beats against the headset's panel grid and shimmers when the head turns.
- **Prewarm.** Bake and cache procedural textures from the first `OnUpdate`, so a 512 by 320 per-pixel bake never lands on the frame the player opens the panel.
- **An unavailable action must still look unavailable.**
- **Give players a scale knob.** A range of 0.6 to 2.0, scaling frame and text together without a rebuild, is enough.
- **Never make anything glow brighter than stock.** Visual mods that raise brightness or glow are a cheat risk.

### A palette

One palette and one ownership convention let a player tell at a glance whose surface they are looking at: player surfaces cyan, admin surfaces amber. These values read well on a dark backdrop in a headset:

| Token | RGB |
|---|---|
| Line | (0.62, 0.92, 1.00) |
| Bright | (0.88, 0.98, 1.00) |
| Glow | (0.30, 0.72, 1.00) |
| Back | (0.015, 0.035, 0.072) |
| BackLift | (0.05, 0.10, 0.17) |
| HeaderInk | (0.76, 0.96, 1.00) |
| BodyInk | (0.87, 0.94, 1.00) |
| CyanOn / CyanOff | (0.36, 0.78, 1) / (0.10, 0.17, 0.26) |
| AmberOn / AmberOff | (1, 0.70, 0.26) / (0.22, 0.16, 0.08) |

Let a server owner's art win over painted art: a drop-in icon image beside the mod should replace the painted badge with no rebuild. A `TextMesh`'s world height is about `fontSize * characterSize * 0.1`.

## Layers and render order

Three separate things decide whether your overlay is drawn and in what order.

**The camera's culling mask.** The eye camera draws every layer except 17, and culls layer 0 beyond 100 m. An object on a layer the camera skips is active, `isVisible` may even read true from another camera, and nothing shows. Put an overlay on the layer of the surface it decorates, and when it is invisible, log the eye camera's `cullingMask` and your object's layer before anything else. There is no foliage or grass layer to switch off: outdoor chunks put content on Default, Terrain and Wall, so no culling bit is free to drop.

**Render queue.** Transparent materials sort by camera distance, so stacked transparent quads flip order as the player walks up to them: the header repaints behind its own backdrop, or text changes colour. Two fixes. Either set `material.renderQueue` explicitly per layer (border below backdrop below text), so the order is fixed at any distance (for example border 2980, backdrop 2990, text 3000), or collapse the chrome into one procedurally painted RGBA texture on one transparent layer, since two layers (chrome, then text) cannot show the bug. Stacked effect layers should use additive blending, which is order-independent; any genuine alpha layer needs an explicit queue. For reference: the map board surface draws with `Township Tale/Cheap/SimpleStandard` at queue 2450 on layer 13, and a `Sprites/Default` overlay defaults to 3100. An opaque custom object can use `renderQueue = 2000` so VR cameras do not treat it as transparent.

**The shader you can count on.** `Sprites/Default` is the only shader a MelonMod can rely on, and a MelonMod usually ships no art pipeline, so overlays are generated textures on `Sprites/Default`. It premultiplies in the fragment shader: store straight alpha and let the material colour's alpha scale the whole thing (that is what fades ride on). Set `wrapMode = Clamp`, or a transparent glow gutter tiles across the quad. Build a `Color[]` and call `SetPixels` once; per-texel `SetPixel` is far slower. Procedural art and effects (see `client/procedural-art-and-vfx.md`) goes further.

> **Check: Look at it before the headset does**
>
> Panel art that is deterministic pixel math can be ported to Python with PIL and rendered to an image before any headset time. That catches body text floating mid-frame, a header lost in its band and a shimmering scanline pitch. Text size in such a render is an estimate; layout, glow, brackets and the unfold are exact. Then walk from 3 m to 0.5 m and back in the game to check the sort order.

## Wrist bars

The game's own stat bars sit on the forearm: `forearm_R_mov/Stat Bars/Bars Parent/player_statCylinder Hunger`. `Bars Parent` is created at runtime by `StatBarVisibilityGroup.Initialize`, only for the local player, and destroyed on death, so anything attached to it must be re-attached after a respawn. The classes are `StatBar : StatBarSimple : StatBarBase`, plus `StatBarNotch`, `StatBarVisibilityGroup.bars`, `StatBarBase.trackedStatDefinition` and `StatBar.statIconRenderer`. The bar shader takes the floats `_FillProgress`, `_NegativeChangeProgress`, `_PositiveChangeProgress` and `_AlphaLimit` (the fade), and the colours `_FillColor`, `_PositiveChangeColor`, `_NegativeChangeColor` and `_EmptyColor`.

To make a new bar, clone the hunger bar: `DestroyImmediate` the clone's `StatBar`, hide its icon, hue-shift every saturated colour property (0.56 gives blue), and every `LateUpdate` copy `_AlphaLimit` from the hunger material so the clone fades with the real bars, drive the fill yourself, and re-material the cloned notches. On the right arm the bars sit at x 0.115 (Health), 0.095 (Hunger) and 0.102 (Fullness, a `DiscreteStatBar`); what is on the left arm is unknown (a probe showed only stamina there). Verified live: the blue tint shows on the cloned bar.

> **Trap: Tinting the cloned bar tints the hunger bar**
>
> **Cause.** `Initialize` swaps `renderer.sharedMaterial` for an instance, and a cloned bar shares that instance with the original.
>
> **Rule.** Give the clone a `new Material`, and `DestroyImmediate` the clone's `StatBar` so the game does not drive it.
>
> **Check.** Both bars show different colours at once.

A wrist bar is client-local. A real networked stat would be a new `StatDefinition` hash in every client and every save, which is permanent, so the safe path is a client-local value fed by your own message. For a drink-based stat, a server prefix on `PlayerDrinkingMouth.LiquidAmountChanged` reads who drank (the mouth's `ConsumptionManager` private field `consumer`, its `.Player`, `.NetworkPlayer` and connection) and how much (`newLevel - oldLevel`). The server half can drain health while the value is 0, like the game's starvation, and send the value on a custom message to a client postfix on `ConnectToServerUtility.SetupConnectionToServer`; the bar is a cloned wrist bar. This needs [TavernLib](https://github.com/ModdingTavern/TavernLib) on both ends and adds no hashes. Built, not run. A second `SetHandler` for the same message number overwrites the first, so take a free number from the registry (40, for one, is taken by Hydrate or Diedrate Quest). See Custom network messages (see `server/custom-messages.md`) and Message number registry (see `reference/message-numbers.md`).

## Nameplates

### The game's own nameplates

The game already draws names over players (`ShowNames.NameBoardHandler`) and colours friends green. On community servers friends never turned green, for two reasons: the friend list was empty (see Friends, chat and cross-server identity (see `client/social-and-chat.md`)), and the handler copies `FriendshipManager.IsFriend` into its own `isFriend` once, when it is made, and ignores the change event until `hasSpawned`. TE's `Social/Game/NameBoards.cs` postfixes the handler's `Activate` to call its own `UpdateFriendship`, and the client re-asserts `UpdateStatus(true)` per avatar once a second. Verified: a friend rejoining beside you turns green, and the log says `nameplate marked as a friend.`. The `Activate` patch was probed under Mono only, because `Activate` calls Unity internal calls that [HarmonyX](https://github.com/BepInEx/HarmonyX) cannot patch on the desktop CLR.

### Custom nameplates (research only)

A plate with name, title and progression levels was designed and not built. What the design settled:

- **Render** as a world-space billboard `TextMesh` (look at the camera, then flip 180 degrees), guard every text assignment, set an explicit layer and render queue, fade with distance and cap the draw distance, and never render the local player's own plate. The toggle belongs on the wrist wheel beside the game's own name-display toggle, with the choice kept in MelonPreferences.
- **Mapping a body to an identity is the unknown.** One community admin mod finds "the player" as the nearest parentless `CharacterController`, which grabs the wrong body when two players stand close. Do not copy it. Map through the server's roster by network entity id, the same way TE maps avatars to keys.
- **`HealthObject` is on trees and resources too.** Health is synced and `HealthObject.HealthChanged` fires on clients, so health bars and damage numbers can be client-only, but filter to players before decorating anything.
- **Data is already there.** The game tracks seven progression paths per player (Forging, Woodcutting, Mining, Chiseling, Cooking, Melee, Ranged), readable on the server, and has never shown them; a server half would push them to the client.
- **Not money on a plate.** Wealth on a plate invites begging and targeting. No player health bars either, for social comfort.
- Scene object names such as "Stat Bars" or a head bone cannot be confirmed from the decompile: dump the live hierarchy before binding to them.

## Map overlays

### Friend icons are the server's decision

Which players show as friends on the map is decided on the server. `PlayerLandmark.CustomizeIcon` runs only in `ServerLandmarkManager.ForceSync`, every second per player landmark per viewer, using `shown.FriendshipManager.IsFriendsWith(viewer.UserInfo.Identifier)` on server objects. A client mod cannot change it; TE's server half fills each mutual pair's server-side friend lists by login id. Verified live.

### Drawing on the map board

A client mod can add to the map boards what the local player alone sees, for example names beside the landmarks the board already shows. One source can build both a PC DLL and a Quest DLL (`#if QUEST` in one platform file; the Quest `MelonGame` is `("Alta", "Att_Quest")`).

How the board draws, read from the decompile: `MapBoardDirectRenderer.RenderMap` blits into a RenderTexture (2048 square on PC, 1024 on Quest) in this order: the map, landmark icons below the mask, undiscovered pieces, icons above the mask, then the "here" icon at the board's own position. Icons come from `MapLandmarkDisplay.activeMarkers`; each `MarkerInfo` has a position (xz) and a `DiscoveredIcon` (a `LandmarkIcon` with Sprite and Scale) and no name, which is why names have to be added. A marker's spot on the texture is `WorldToMapPosition(xz) + MapOffsetScale.xy`; whether the centre sits at 0.5 plus that offset is still to be checked. The Map Board prefab is 60974. Its surface, `previewRenderer`, is a readable Unity plane quad (local XY, uv = local + 0.5), on layer 13 with `Township Tale/Cheap/SimpleStandard` at queue 2450. The map side faces +yaw when spawned with `select rotate exact 0,yaw,0`. The live map rectangle runs from (-1688, -805) to (190, 1073) at zoom 2. Icon names seen: `Unknown Icon`, `Other Player Icon` (at a player), `Map Board Icon`.

Drawing the marks as `SpriteRenderer`s with generated textures on top of the board surface, rather than into the game's RenderTexture, is not proven. A mark can be active, report `isVisible` true and sit at the right spot with `Sprites/Default` at queue 3100, and still not show in the picture. The first thing to rule out is the layer: put the overlay root on the surface's layer 13 (built, not run). The eye camera's dumped mask skips only layer 17, so if the layer is not the cause, log the camera's actual mask in that scene and check the overlay's sort against the queue 2450 surface.

> **Trap: Cloned text draws nothing**
>
> **Cause.** A `TextRenderer` clone only draws if its donor already draws. A player with no local `SocialTablet`, the usual text donor (a flatscreen test client, for one), gets no labels at all.
>
> **Rule.** Clone from text that is visible in the current scene, with a fallback to any active, visible scene `TextRenderer`. Do not make marks wait for text.

## Labels on held items

A client-only label can show a `TextMesh` above the held `Pickup` with the item name, its metal (`PhysicalMaterialPart.PhysicalMaterial.name`) and its liquid (`LiquidContent.Liquid.name`). Paired with per-metal colours chosen to stay distinguishable under the common colour-blindness types, this helps colour-blind players without making anything glow, and it works on any server. Find the held item with `PlayerController.Current.Left/RightController.Interactor.InteractingWith as Pickup`. Built, not run.

## The leave orb

Getting home is persistent information too: the wrist wheel always holds the game's own leave orb, `Alta.QuickAccessActions.ReturnToMainMenuAction`. It spawns an orb and glyph 1 m ahead (`PooledObjectDefinition.Get`, `ForceSetIsInitialized`, `SaveMode.Ignore`, Alta's client-only spawn idiom), and eating it calls `ActionOrb.OnValidLetGo`, then `LetGoValid`. On a [TavernLib](https://github.com/ModdingTavern/TavernLib) client it quits the game instead, and with that patch removed it leaves a black screen. The fix, the reason and the log lines are in Main menu and boards (see `client/main-menu-and-boards.md`).

## What a client overlay cannot do

- **Other players do not see it.** Everything on this page is drawn on the local client. A painted skin, for example, is visible only to modded viewers: `CosmeticSkinColor` uses the base `CustomizationArguments` (size 0), the outfit sync sends only the skin item hash, and `Attach` sets its own fixed colour.
- **Player scale is not networked.** All four NetworkTransforms on the player prefab have `isIncludingScale=0`, so you cannot make others see a scaled player; see Movement experiments (see `client/movement-experiments.md`).
- **An overlay is not authority.** Showing a value on the wrist does not make it real on the server. Anything that matters needs a server half; see Designing a two-sided mod (see `server/two-sided-mods.md`).

More traps for client visuals are collected in Client mods and VR traps (see `traps/client-mods-and-vr.md`), and performance costs of drawing in Graphics levers and performance (see `client/graphics-and-performance.md`).


---

# Graphics levers and performance

File: `client/graphics-and-performance.md`

What really costs frames on this game and which levers move them.

This page is what we measured about client frame rate on the PC VR build: how to measure on a game whose frame is locked by the VR compositor, which graphics settings actually move anything, how the game's own quality auto-scaler gets in the way, where scene clutter lives, and the finding that mattered most (other mods were eating the main thread). Read it before you write a "performance mod" or a graphics toggle. Most of the obvious levers have already been tried and measured, and everything below is technique you can rebuild.

## The verdicts first

- In a calm town scene the app is neither CPU bound nor GPU bound. It is locked to the headset refresh by the OpenVR compositor. Verified live.
- No single graphics lever cleared the noise floor in that scene. Not proven useless either: the GPU was nowhere near saturated, so no lever could have shown value there. Verified live.
- In a busy town the frame rate went from 30 to 71 fps when three installed mods stopped doing whole-scene searches on the main thread. The game itself was not the problem. Verified live, once.
- `XRSettings.renderViewportScale` below 1.0 breaks the view in the headset. Never drive it automatically. Verified live: two sweeps showed no provable gain, and the one automatic write left the view zoomed and cropped.
- The units of the XR GPU timing number are unknown. Read it only as a relative number between runs.

## Measuring on a compositor-locked game

### The sweep and what it showed

A seven-lever sweep plus a baseline arm, 150 measured frames per arm, in world, in town:

| Arm | Mean frame (ms) | App GPU (unitless) | Compositor GPU (unitless) | Dropped frames delta |
|---|---|---|---|---|
| baseline | 14.075 | 0.3967 | 0.0128 | -1 |
| Overview Camera off | 13.978 | 0.3826 | 0.0127 | -1 |
| `renderViewportScale` 0.7 | 14.073 | 0.3864 | 0.0129 | 2 |
| shadows disabled | 13.893 | 0.3881 | 0.0129 | -2 |
| `shadowDistance` x0.5 | 14.070 | 0.3881 | 0.0130 | 0 |
| `pixelLightCount` 0 | 13.983 | 0.3835 | 0.0129 | 1 |
| `lodBias` 0.5 | 13.981 | 0.3900 | 0.0128 | 0 |
| eye `farClipPlane` 200 | 13.897 | 0.3816 | 0.0129 | 0 |

Every arm landed between 13.89 and 14.08 ms, and `1 / 72 Hz = 13.889 ms`. The spread was 1.3% and dropped frames moved by plus or minus 2 across the whole sweep.

What that means for anyone optimising:

- Under a compositor lock, mean frame time cannot rank a lever. Cutting GPU work does not shorten the frame, it only idles longer before the compositor takes it.
- The sweep ran where there was no problem to find (standing still in town). The town frame rate complaint did not reproduce in that run.
- The only signals a locked pipeline still emits are dropped frames and, if you can calibrate them, GPU timings. Anything adaptive must be built on those.

Supporting facts about the lock: `QualitySettings.vSyncCount` is 0 while frames pace at about 71.5 fps against `XRDevice.refreshRate = 72`, so the lock is the compositor and setting `vSyncCount` changes nothing. `Application.targetFrameRate` is -1. The desktop mirror is 1920x1080 at 60 Hz. The eye texture is 2232 x 2292 per eye at scale 1.0.

### XR statistics and the unknown GPU units

`XRStats` and `XRSettings` live in `UnityEngine.VRModule.dll`, not in `UnityEngine.XRModule.dll`. The latter holds a different `UnityEngine.XR.Provider.XRStats`, and binding to that one gives you the wrong type with no error.

```csharp
Type stats = typeof(XRSettings).Assembly.GetType("UnityEngine.XR.XRStats");
MethodInfo gpu = stats.GetMethod("TryGetGPUTimeLastFrame", BindingFlags.Public | BindingFlags.Static);
MethodInfo dropped = stats.GetMethod("TryGetDroppedFrameCount", BindingFlags.Public | BindingFlags.Static);
MethodInfo presents = stats.GetMethod("TryGetFramePresentCount", BindingFlags.Public | BindingFlags.Static);
PropertyInfo hz = typeof(XRSettings).Assembly.GetType("UnityEngine.XR.XRDevice")
    .GetProperty("refreshRate", BindingFlags.Public | BindingFlags.Static);
```

All four bind on this build. Report "bound" and "answering" as separate self-check lines: a method can bind and still return false every frame.

> **Trap: The GPU column converted to milliseconds or headroom**
>
> **Cause.** `TryGetGPUTimeLastFrame` returns about 0.40 for a stereo 2232x2292 render, which is far too low to be milliseconds. The other reading, a 0 to 1 fraction of the frame period, died when a healthy 72 fps baseline recorded a maximum GPU reading of 1.2293. Both readings are falsified, so the units are unknown.
>
> **Rule.** Treat the number as strictly relative, arm against arm. Any "N ms of headroom" figure derived from it is a conversion through a dead hypothesis.
>
> **Check.** The calibration that would settle it is a sweep with an `eyeTextureResolutionScale 0.7` arm: if the eye texture width and height shrink and the GPU number moves with them, it tracks real GPU cost. Run the calibration on its own: baseline, then `eyeTextureResolutionScale 0.7`, then baseline again, 600 frames per arm (about 28 seconds), and give the GPU number no say in anything until it has passed. Built, not run.

### Building a rig that is not useless

Four rules for a frame-time rig:

1. **Define "1% low" once and never mix definitions.** With 150 frames, `lowN = max(1, 150/100) = 1` is the single worst frame, identical to the maximum in every row, and n=1 is noise (24 to 28 ms values are one missed vsync). Report two numbers with distinct names: the mean of the worst 1% with `lowN = max(2, n/100)`, refused below 200 frames, and the 99th percentile. They are different numbers.
2. **Report a vsync lock indicator in every row**: the share of frames within plus or minus 5% of the headset period. Above 0.90, print to the console that mean frame time cannot rank levers and that the GPU number and dropped frames should be read instead. A busy town run measured 0.72 to 0.78, under the threshold, so mean frame time was usable there, with real spread (worst 1% about 1.5 times the mean).
3. **Report the eye texture width and height in every row.** That is how a scale lever demonstrably lands or does not.
4. **Trigger on demand, not "when the player stops".** A wheel entry the player presses wherever they are standing. Hotkeys are not an option on this build (see VR input (see `client/vr-input-and-hands.md`)).

Allocate nothing per frame: one preallocated ring buffer and one preallocated scratch array for the sort. A performance tool that allocates is measuring itself. Use `Time.unscaledDeltaTime`, not `deltaTime`. Write one CSV per run; about 11 arms of 90 settle frames then 900 measured frames each is a workable full sweep. Stand still during it.

> **Dead end: Forking a community FPS counter as the rig**
>
> One community FPS mod was evaluated as a base. It computes `1f / Time.deltaTime` once every 0.5 s and discards every other frame, so a 1% low is unreachable by design. It also uses scaled `deltaTime`, has no CPU and GPU split, and calls `FindObjectsOfType<GameObject>()` twice a second hunting for the player. Budget a real rig as a from-scratch build.

### A sampler beats guesses

A release build has no Unity profiler. What found the real problem was a crude sampler: a per-thread `TotalProcessorTime` delta over 60 seconds plus `nvidia-smi -l 1` for GPU load. A stock live sample on a mid-range desktop with an 8 GB GPU (headset over Link) read: main thread 77% of one core, GPU 30 to 40%, VRAM 7.68 of 8.15 GB.

To time the main thread from inside, a client mod can record PlayerLoop markers with wall time and main-thread cycles (`QueryThreadCycleTime`), the game's own update-module timings, named hooks on suspect methods, per-camera `onPreCull` to `onPostRender`, per-mod [MelonLoader](https://github.com/LavaGang/MelonLoader) callbacks, per message type network handling, and a scene census. A wider pass that patches about 450 `Update`, `LateUpdate`, `FixedUpdate` and `OnGUI` methods plus every update-module listener costs a few ms per frame of overhead, so keep it to a separate window. Resolve every hook against the real game DLLs offline before a run, so a renamed member fails before the game starts. Verified on a local test server.

## Where the frames actually went

The busy-town result: 30 fps to 71 fps once three things stopped eating the main thread.

- One installed mod called `FindObjectsOfTypeAll` every frame: about 15 ms per frame.
- The Overview Camera (below): about 2 ms.
- Another installed mod called `FindObjectsOfType<Pickup>` once a second: periodic hitches.

Throttling exactly those three calls took the sampled main thread from 77.6% to 48.9% and GPU load from 37% to 82%. The GPU is the next limit once mod CPU cost is gone. Throttling from outside is a stopgap; the right fix belongs in the mods themselves. The lesson for your own mod: never search the whole scene per frame or per second. Cache references, hook the event that creates the thing, or walk only the subtree that just spawned.

`SteamVR_Render` showing about 6 ms is compositor wait, not CPU work.

Facts about the game's own frame, from the decompile:

- The game times itself. `UnityUpdateManager` runs about 45 named `UpdateModule`s (Networking Receiving and Sending, Shared FixedUpdate which is the remote `NetworkTransform.HandleRemote` lerps, NetworkRigidbody, Hand Interactor, Smooth Locomotion and more), each stopwatching into a protected `AverageNumber duration`. The `BudgetedUpdateModule` list is circular.
- KCP receive and send and all message dispatch run on the main thread.
- Player IK (`CharacterIKController.FixedUpdateIK`, FinalIK `LimbIK`) runs every fixed step for every player, remote ones included.
- `fixedDeltaTime` is 1/72 and `maximumDeltaTime` 0.0667. Audio is Wwise. `boot.config` sets `gc-max-time-slice=3` (incremental GC).
- [MelonLoader](https://github.com/LavaGang/MelonLoader)'s own `SM_Component` has an `OnGUI`, so IMGUI runs every frame whenever [MelonLoader](https://github.com/LavaGang/MelonLoader) is installed.
- The eye camera forces a depth texture (an extra depth pass), far clip 2200, 4 shadow cascades, and 6 soft point shadow lights.
- A proximity voice mod's Opus encode runs in its MelonMod `OnUpdate`, on the main thread.

## The graphics levers

The levers worth exposing are the ones in the table below, all default off and sentinel gated: `-1` for ints and enums and `0` for positive-only floats mean "leave alone", so the mod can tell "the user wants 0" from "the user never asked".

| API | Notes |
|---|---|
| `QualitySettings.shadows` | 0 Disable, 1 HardOnly, 2 All. Stock `All` |
| `QualitySettings.shadowDistance` | metres, stock 75 |
| `QualitySettings.shadowResolution` | 0 Low to 3 VeryHigh, stock VeryHigh |
| `QualitySettings.shadowCascades` | 0, 2 or 4, stock 4 |
| `QualitySettings.lodBias` | clamp 0.001 to 10, stock 1 |
| `QualitySettings.pixelLightCount` | 0 to 8, stock 5. Consumed as `PlatformLight.MaxLightCount = n - 1`, so it also cuts torches |
| `QualitySettings.masterTextureLimit` | 0 full, 1 half, 2 quarter. Buys VRAM, not frame time |
| `QualitySettings.anisotropicFiltering` | stock Disable |
| `QualitySettings.softParticles` | stock False |
| `QualitySettings.particleRaycastBudget` | stock 4096 |
| `QualitySettings.antiAliasing` | stock 2. Near worthless: deferred pipeline, the forced 2x costs almost nothing |
| `XRSettings.renderViewportScale` | clamp 0.5 to 1.0. Manual only, see the trap below |
| `XRSettings.eyeTextureResolutionScale` | clamp 0.5 to 1.4. Reallocates the eye textures (visible hitch); bench only |
| `PlayerController.Current.Camera.farClipPlane` | clamp near clip + 10 to 2000, stock 2200. The game's own `UpdateFarClipMenuAction` clamps at 800 |

Other stock quality state: quality level 0 of 2 (names `Fantastic` and `Low`), `shadowProjection=StableFit`, `shadowmaskMode=Shadowmask`, `softVegetation=True`, `realtimeReflectionProbes=False`, `streamingMipmapsActive=False`.

Never tried: the game's own saved settings (`DefaultCullingDistance`, `PixelLightCount` 1 to 8, `HasAmbientOcclusionEnabled`, `RenderOneCameraFromOtherPlayers`). If you want a lever that also shows in the game's menus, start there.

Best deltas on the unitless GPU column, against a noise floor of about 2%: far clip -3.8%, Overview Camera -3.6%, pixel lights -3.3%, render scale -2.6%, shadows -2.2%, shadow distance -2.2%, LOD bias -1.7%. No lever qualified.

> **Rule: Every lever ships with a measured delta or it does not ship**
>
> Nothing in a lever block defaults on. A switch the player cannot feel, or one that silently does nothing, is worse than no switch.

### Two laws for writing quality settings

**Write on change, never per frame.** A widely installed community mod rewrites `lodBias`, `shadowDistance` and far clip unconditionally every `LateUpdate`. Anything that writes every frame wins every race and makes the whole stack unreadable. FastTale is the better shape to copy: it checks every frame but writes only on drift (`if (QualitySettings.antiAliasing != num) QualitySettings.antiAliasing = num;`). A calmer shape still: check on a 2-second watchdog tick, rewrite only when the live value has drifted from what you last set, and keep a record per lever of the value you wrote, so drift repair can tell your value from somebody else's.

**Capture originals on first override, not at startup.** `UnityQualitySettingsController.Initialize` re-forces `antiAliasing=2`, `lodBias=1` and `shadows=All` at load. A snapshot taken in `OnInitializeMelon` is a snapshot of the wrong moment, and "restore" then writes garbage.

> **Trap: Zoomed, cropped view after a render scale change**
>
> **Cause.** With `XRSettings.renderViewportScale` below 1.0 the game renders a sub-rectangle of the eye texture, but the OpenVR compositor keeps sampling the full texture, so the sub-rectangle stretches over the whole field of view. It does not pay either: 0.7 moved the GPU number 2.6% against a 2% floor in one sweep, and in another, with 0.7 demonstrably applied (the CSV read `0.69982`), the GPU number went up 1.5%. An automatic write of 0.9 left the view zoomed and cropped until the scale was restored.
>
> **Rule.** No client mod may ever drive `renderViewportScale` automatically. Keep a manual knob for re-tests after a SteamVR update if you must, default it off, and log every XR write loudly in both directions, restores included. Never behind a verbose flag: an unlogged write is very hard to trace.
>
> **Check.** The eye texture width and height in the telemetry row, and the visible field of view right after the write.

### Ruled out

| Idea | Why it is dead |
|---|---|
| MSAA reduction | Deferred pipeline; the forced 2x is near free |
| Foveated rendering | No vendor API path on Unity 2020.3 built-in pipeline |
| Client physics timestep or GC tuning | Movement is client authoritative; desync risk |
| `renderViewportScale` in any automatic ladder | The trap above |
| Overview Camera as a GPU win | About 3.6% of a unitless GPU number, n=1, inside plausible noise. It is not the duplicate full scene pass it was suspected of being. Its main-thread cost is a separate figure, below |

## The game's auto-scaler and the frame governor

The game ships a dynamic quality scaler, `OptimizationManager` (global namespace), which writes `QualitySettings.lodBias`, `shadowResolution` and `shadowDistance` by frame time. Any mod holding a quality lever has to suspend it, or every measurement is a race and every lever silently expires.

Whether it runs on a client is not settled: the class exists and is patchable, but a main-thread measurement found no instance of `OptimizationManager` at all on a stock client. Have your self-check report whether `OptimizationManager.instance` exists right now rather than assuming either, and count suspends and resumes.

### Suspending it

`instance.Stop()` alone is not enough. `UpdatePosition` is subscribed to `PositionChanged`, re-applies quality directly and restarts the coroutine. Gate both entry points with Harmony prefixes:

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

`Run` is overloaded (`public Run()` and a private `Run(IPlayer)`). Unqualified `AccessTools.Method(t, "Run")` throws `AmbiguousMatchException` internally; Harmony 2.x happens to catch it and retry with an empty signature, so it lands on the right method by luck. Pass `new Type[0]` explicitly. To resume, flip the gate off before calling `Run()`, or your own gate blocks your own resume call. More on overloads in Harmony patterns (see `client/harmony-patterns.md`).

Instrument it. A governor that only syncs while a lever is held does nothing at all when none is: zero suspends across a ten-minute live session. "Enabled" and "doing something" are different questions. Count suspends and resumes, and make the self-check pass condition the invariant: suspended exactly when a lever is held. Both halves of that are defects.

### The replacement loop

A replacement governor should be opt in and default off. Drive it on dropped frames, never on frame time (under the lock frame time is a flat line). Down fast, up slow: two bad periods to step down, eight calm ones to step up. A stutter is answered at once; a recovery is not guessed from one calm second.

| Rung | Effect |
|---|---|
| 1 | `lodBias 0.8` |
| 2 | plus `shadowDistance` 0.6x of the original, not the current |
| 3 | `lodBias 0.65`, `shadowDistance` 0.5x, `pixelLights 1` |
| 4 | `lodBias 0.5`, `shadowDistance` 0.4x |

Rules:

- The GPU input gets no vote until the calibration above has passed, behind a flag that defaults off. Comparing an unidentified quantity with a guessed threshold is how a governor ends up writing render scale: a threshold of 0.85 read as a fraction means nothing when a healthy baseline reads 1.2293. Print the raw number in every rung log as calibration evidence, but do not let it decide anything.
- Uncalibrated slack means "no drops for 8 periods", so a dead XR stats surface decays the rungs to idle instead of pinning them.
- Every rung change logs its trigger. Without that, the trigger of an incident cannot be recovered.
- Copy the log out of `MelonLoader\Logs\` right after an interesting run, before later runs replace it.
- The governor only fills levers the user left on "leave alone". A value typed into the config always outranks a guess.
- "Release all" must reset the governor's rung. Otherwise a 2-second watchdog re-applies the held rung within one tick and the panic button silently un-presses itself.
- No rung touches render scale, and there is no minimum render scale setting. Built, not run: a governor following these rules has not been re-verified live.

## Clutter and the foliage seam

### The Overview Camera

`View Points/Overview Camera` is a second, non-stereo camera (fov 110, far clip 3000, culling mask all, its own `PostProcessLayer`) that renders the scene every frame in town for a flat view nobody in a headset looks at, and nothing in the game disables it. Three instruments gave three figures, and they measure different things: the GPU sweep showed a noise-level delta on the unitless GPU column, an earlier frame-time estimate put it at about 0.20 ms, and the later main-thread measurement charged it about 2 ms of main-thread time in a busy town. Ship switching it off as hygiene, on by default, not as a measured GPU lever.

Find it by structure, not name: it carries `CameraClaimer` and `ListenerClaimer` and is not a stereo eye. The VR eye camera also carries `CameraClaimer`, so that alone is not enough. Switching it off moves neither the audio listener nor voice: `CameraClaimer.current` only moves in `Start` or on the dev F3 key, `ListenerClaimer.Current` only in `Awake`, and voice positions come from `playerController.Head` (decompile, checked twice). In VR the desktop window mirrors the left eye (`gameViewRenderMode = LeftEye`); what switching the Overview Camera off does to the monitor view is unverified. Camera resolution rules (no `Camera.main`, use `PlayerController.Current.Camera`) are on the VR input (see `client/vr-input-and-hands.md`) page.

### Grass: the seam is still unknown

Ambient grass has no known switch. What is settled:

- The community name seam (`"Grass LO Group"`, `"*_Grass_*"`) matched zero objects in a live headset run.
- `GrassClump` is a harvestable buried pickup, not scenery. It has one reference in the whole decompile, its own class declaration, and picks a random mesh in `Start()`, the signature of a spawned item. The buried-pickup machinery is `SpawnBuried : IDigable`, `BuriedItemTag : ItemComponent`, `BasicDigable` and `DiggingImpactor`. Hiding it hides resources, which is a gameplay change.
- `GrassClumpHolder`, `GrassBlade`, `GrassBladeMesh` and `GrassEditorHolder` are authoring-side mesh builders.
- `GrassManager : NetworkEntityBehaviour` only drives wind: a `_WindMap` global shader texture, networked every 90 s.
- The terrain route is closed. `Environment/MasterTerrain_Test` is a real 4096x1000x4096 Unity `Terrain`, and a live probe read `drawTreesAndFoliage=False detailObjectDistance=0 detailObjectDensity=0 detailPrototypes=0 treeInstances=0`. There is nothing there to turn off.
- The layer route is probably dead: the 32-layer table has no foliage layer, and outdoor chunk content sits on Default, Terrain and Wall, all load bearing.
- Chunk content is named `"Joined Mesh for <MATERIAL> LOD<n>"`, plus `Impostor` and `<asset>_LOD0/1` under `WorldLandmarkMarker` holders. Object names derive from material names, and grass is likely batched into chunk-wide joined meshes.

A live material census (49,345 enabled renderers, 763 distinct shared materials, 121 shaders):

| Shader | Distinct materials |
|---|---|
| `Township Tale/Cheap/SimpleStandard` | 175 |
| `AmplifyFeatAlta/Octahedron Impostor NoSpecOcc` | 90 |
| `Township Tale/NO Wind Foliage` | 37 |
| `Custom/NonDirectional Standard Surface Particles` | 36 |
| `Township Tale/RampLerp` | 32 |
| `Standard` | 24 |
| `Township Tale/WindFoliage` | 23 |
| `Township/Stats/SurfaceStatBar` | 21 |

The 60 foliage materials cover trees, bushes and crops as well as grass, so a shader binding hides harvestable bushes too. If you try again, bind specific materials. A legitimate outcome is that grass is not separately addressable and the toggle is cut. Keep probe dumps as a permanent evidence cache and search them before writing a new probe (runtime probes (see `setup/runtime-probes.md`)).

> **Trap: Hiding grass hides resources or trees**
>
> **Cause.** `GrassClump` is a buried pickup, and the foliage shaders are shared by trees, bushes and crops.
>
> **Rule.** Find out what a type does (who constructs it, who references it) before binding to it. Bind specific materials found in a runtime census, never a shader or a type name.
>
> **Check.** A census count of what matched, then a look in the world.

### Catching streamed content

Chunks stream continuously, so a one-shot scene scan goes stale within a minute of walking. Hook the source:

```
Alta.Chunks.ChunkPrefabPointer+PointerInstance.set_Spawned   (postfix)
```

`ChunkPrefabPointer.OnPointerSpawned` does not exist; a patch on it was silently dead. The real flow is the private static `ChunkPrefabPointer.LoadNext` instantiating content and assigning it to `PointerInstance.Spawned`, a plain `GameObject` property. A postfix on the setter fires exactly once per spawn and is cheaper than one on `LoadNext`. The setter also fires with `null` on unload: filter it. Walk only the subtree that just spawned, do a full hierarchy walk once per scene load and never on a timer, and read `sharedMaterials`, never `.materials` (which clones a material per renderer). The chunk grid itself is described in the chunk grid (see `server/chunks.md`).

### Hiding a built-in building

Buildings are not merged with their neighbours. Live, from [UnityExplorer](https://github.com/sinai-dev/UnityExplorer)'s C# console: `SetActive(false)` on the Town Hall's chunk-prefab root removed the shell with neighbours intact, and a second pass hid every networked root inside the plot.

- Hide the root (`"Chunk 17-33_prefab(Clone)"` for the Town Hall: about 133 direct children and about 1,700 colliders). The named `"Building Town Hall"` child is only a marker. Name searches also hit numbered siblings and an unreferenced duplicate, so never hide by name in shipped code.
- Each `LocationChunk` holds three pointer lists: `NormalPointer` (PC), `androidNormalPointer` and `ColliderOnlyPointer` (headless). One prefab GUID is listed by several chunks, so key a hide on the GUID. Quest GUIDs differ from PC ones.
- Runtime hide: postfix `Alta.Chunks.ChunkPrefabPointer.LoadAndUnload(float)`, read the private static `inRam` (`Dictionary<string, PointerInstance>`) and call `Spawned.SetActive(false)`, re-applied on every stream-in. Permanent skip: prefix the private `StaticChunkContentManager.LoadPointerAsync(string)` with a completed `Task`. Never edit the pointer lists at runtime (`pointerCount` is frozen, giving null tasks or an overrun). These two hooks are from the decompile; only the manual hide is verified.
- A building has a distance landmark twin spawned by `WorldLandmarkManager` when none of its chunks is loaded: prefix `WorldLandmark.Load()` to return false, or call `Unload()`. Client only.
- Station bodies and interiors are separate "Building Chunk" prefabs and networked entities. Area-clear skip rules must be exact: items carry `ChunkDetector` and `StatManager`, so skip only type names ending in "Chunk", containing "Player", or equal to "SpawnArea".

> **Trap: Items fall through a drawn wall or bounce off an invisible one**
>
> **Cause.** The server holds a collider-only twin of the world. Hiding a building on the client leaves its colliders on the server, and hiding it on the server leaves a drawn wall with no collision.
>
> **Rule.** Hide on both ends or not at all.
>
> **Check.** Drop an item where the wall was, on a client with and without the mod.

## Other mods that write the same settings

Two widely installed mods write the same settings: ATT Rendering Settings (writes every `LateUpdate`; its lever ranges are far clip 100 to 10000, fog, LOD multiplier 0.5 to 15, shadow distance 20 to 1500, bloom) and FastTale (writes `antiAliasing` and its Overview Camera toggle only on drift). Scan `Mods\` at boot and name either of them in one startup warning and in the self-check, from one shared scan. Give the player a "release everything" action on an in-game surface such as the quick access bubbles (see `client/quick-access-bubbles.md`).

## What is proven

- Verified live: the compositor lock and the sweep table, the `renderViewportScale` break, the busy-town main-thread result, the grass census and terrain probe, the manual building hide.
- Built, not run: the governor rules in their current form and the GPU calibration sweep.
- Research only (decompile): the runtime building-hide hooks, the Overview Camera's effect on the monitor mirror.
- Open: the GPU timing units, whether any lever clears the noise floor in a real busy-town hitch once mod CPU cost is gone, and whether grass is addressable at all.

For the headset build see performance on Quest (see `quest/performance-on-quest.md`); for the dedicated server see server performance (see `hosting/server-performance.md`). Every trap above is also in client mods and VR traps (see `traps/client-mods-and-vr.md`) and measurement traps (see `traps/measurement-and-voice.md`).


---

# Lighting, post-processing and recolour

File: `client/lighting-post-recolour.md`

Changing how the world looks without shipping assets.

A client mod cannot ship new shaders, fonts or meshes to this game (see what a server can and cannot add (see `systems/custom-content-limits.md`)), but it can change a great deal of how the world looks using what is already loaded: scene lighting, the post-processing stack that turns out to be live, the materials and lights in the world, and the sky and weather data the game drives itself. This page covers each of those, the member shapes that trip reflection code, the restore discipline every one of them needs, and visual rules for client surfaces.

The recolour channel was proven by a community mod, RedCrystals by Tetonis.

Everything here is local to the player who runs the mod. Other players see stock visuals.

## Lighting

Lighting is the one place where writing every frame is correct, and it is not optional. `AtmosphereManager.Update()` and `DayTimeManager` rewrite `RenderSettings.ambientLight` and the fog values every tick, and each scene's `LightSettings.OnEnable` stamps them again on load. A one-shot write survives for exactly one frame.

| Attempt | Result |
|---|---|
| Full-white ambient plus a 60 m point light | Whited out the screen and did not brighten caves at all. Cave and terrain shaders barely sample Unity ambient, and the point light blew out anything close. Final dead end |
| Two opposed shadowless directional lights plus moderate ambient | Works: uniform, no distance hotspot. Verified live |

A gentler shape raises a floor under the atmosphere's own ambient colour instead of replacing it, so dusk still looks like dusk and simply stops going pitch black. Verified on a local test server; its look in a headset is not checked.

`RenderSettings.fog` is a plain boolean, but fog is what hides a short far clip. Turning fog off while shortening far clip shows a visible world edge.

The native fallback, if you want none of this: the game's own `LightHands` toggle, a `ControllerExtension` on both hand rigs with modes Off, Strong (white, range 100) and Flickering (candle, range 10). Its wheel action is gated on `debug_features`, but `Toggle()` is public, so a client mod can drive it per hand (research only, from the decompile).

> **Dead end: Fullbright by ambient and a big point light**
>
> Cave and terrain shaders barely read Unity ambient, so the caves stay dark while everything near the light washes out. Use two opposed shadowless directional lights over a moderate ambient floor.

## Post-processing (PPv2)

The eye view is the built-in deferred pipeline with a custom deferred shader (`"Hidden/Light Bouncing Model Deferred"`, set by `GraphicsSettingsController`), and there is no URP or HDRP volume. That led to a long-held assumption that no post stack existed. Wrong: Unity's Post Processing v2 is present and live. FastTale toggles Bloom through `PostProcessVolume` and `PostProcessProfile`, and a scan of a live world finds 2 volumes (verified live).

`Unity.Postprocessing.Runtime.dll` is in `Managed\`, so a direct reference works. Reflection works too, and switching between them buys nothing. The namespace is `UnityEngine.Rendering.PostProcessing`.

The game drives these volumes itself. `Township.PostProcessing.WindowsPostProcessController` spawns them and writes `ColorGrading`, `Vignette` and `AmbientOcclusion` from player settings and gameplay (the injured vignette, frost). A mod that sets absolute values will fight the game.

### Member shapes

Confirmed against the real assembly. Get one wrong and a reflection lookup returns null.

| Member | Shape | Trap |
|---|---|---|
| `PostProcessProfile.settings` | public field | `GetProperty("settings")` returns null. A feature flag keyed on that lookup silently disables the whole post block for good. Probe as field, then property |
| `PostProcessVolume.sharedProfile` | public field, on the volume | Same trap next door |
| `PostProcessVolume.profile` | property | The opposite shape to `sharedProfile` on the same type |
| `PostProcessVolume.HasInstantiatedProfile` | method, on the volume | Not a property |
| `PostProcessEffectSettings.active` | public field | |
| `ColorGrading.postExposure`, `.contrast`, `.saturation`, `.temperature`, `.tint` | public `FloatParameter` fields | |
| `ParameterOverride.overrideState` | field on the base class | Setting `.value` without `overrideState = true` does nothing |

A setter that records the first value it replaces, so a restore can put it back:

```csharp
static void SetParam(object settings, string name, float v)
{
    FieldInfo pf = settings.GetType().GetField(name, BindingFlags.Public | BindingFlags.Instance);
    if (pf == null) return;
    object param = pf.GetValue(settings);
    if (param == null) return;

    FieldInfo vf = param.GetType().GetField("value", BindingFlags.Public | BindingFlags.Instance);
    FieldInfo of = param.GetType().GetField("overrideState", BindingFlags.Public | BindingFlags.Instance);
    if (vf == null) return;

    if (of != null)
    {
        object oldOverride = of.GetValue(param);
        if (!(oldOverride is bool) || !(bool)oldOverride) { Record(param, of, oldOverride); of.SetValue(param, true); }
    }
    object oldVal = vf.GetValue(param);
    if (oldVal is float && Mathf.Abs((float)oldVal - v) < 0.0001f) return;
    Record(param, vf, oldVal);
    vf.SetValue(param, v);
}
```

`Record` keeps only the first write per (target, field): that is the original, later writes are yours. Restore walks the log backwards. A new knob then costs one line.

> **Trap: Every volume changes and stays changed until restart**
>
> **Cause.** Writing through `sharedProfile` edits the authored asset that every volume in the process shares.
>
> **Rule.** Touch `volume.profile`, never `sharedProfile`. Reading `profile` instantiates a per-volume copy, so the asset is never edited.
>
> **Check.** A "release all" action puts every value back, and a scene reload looks stock.

### Knobs and a starting grade

A useful set of knobs: one block switch; Bloom, Vignette, Chromatic Aberration, Motion Blur, Grain and Ambient Occlusion each as leave, off or on; and a colour grade with post exposure (EV), contrast, saturation, temperature and tint, each -100 to 100.

If every knob defaults to "leave", switching the block on does nothing visible. In a headset that reads as "the toggle is broken", so say plainly in a comment in the config template that this is correct. The comments in a config file are the documentation someone reads with a headset on.

A starting grade, labelled as taste and not measurement: post exposure 0.25, contrast 8, saturation 10, temperature -5, tint 0. Change one at a time.

### Offsets instead of values

Because the game writes the same volumes, add an offset to the game's value instead of setting one. Every few seconds (4 s works), re-read, treat a value you did not write as the new base, and on restore put back only values that are still your own. Bounds that keep a look fair: post exposure offsets at or below 0, colour filter multiplier at or below 1, lift, gain, gamma and brightness never touched, a `ColorGrading` the game switched off stays off, grain capped at 0.15 and chromatic aberration at 0.05. Built, not run.

> **Rule: Never make the game easier to read than stock**
>
> A look that brightens caves, lifts night or makes ore and loot glow is a visibility cheat on a shared server. Visual mods may recolour and darken; they never raise exposure, emission, light intensity or light range above the stock value. Log when a rule was held back so the player knows why.

## Recolour and retexture from data

This is the most useful client visual finding on this build. RedCrystals (a red-crystals retexture; its art belongs to its author and none of it is redistributed) shows a complete reskin channel that goes around the Addressables wall which stopped every earlier reskin attempt:

1. Match a world material by name, stripping Unity's `" (Instance)"` suffix. That suffix is why naive name matching works in the editor and stops at runtime.
2. Swap `_MainTex` and `_EmissionMap` from a PNG on disk with `ImageConversion.LoadImage`. No asset bundle, no Addressables.
3. Enable the emission keywords. Emission is keyword gated: `_EMISSION` and `_UseEmissionMap` must be on, or the colour change renders as nothing.
4. Recolour `Light`s by matching their current colour within a per-channel tolerance.

Real names on this build: materials `Crystals Dynamic_Atlas_m`, `CoalBed_LIT_m`, `Blue_Crystal_m`, shader `Township Tale/Cheap/SimpleStandard`.

The channel generalises to data: one rule per line, matching a material by name substring and setting its colour, emission colour and power, main texture and emission map, or matching a light by its current colour within a tolerance and setting a new colour, intensity and range. Load textures from the mod's own folder. Rescan on a cadence, not only on scene load, because chunks stream in continuously and one pass is stale within a minute of walking. For exact hooks on streamed content see catching streamed content (see `client/graphics-and-performance.md`).

> **Rule: Mutate the shared material on purpose, and keep a restore log**
>
> Recolour is the one place you change a shared material deliberately. A per-renderer clone repaints one rock and breaks batching for the rest. Pay for it with a restore log so the panic path puts every material and light back.

> **Trap: A recoloured emission shows nothing**
>
> **Cause.** Emission is gated by shader keywords.
>
> **Rule.** Enable `_EMISSION` and `_UseEmissionMap` when you set an emission colour or map.
>
> **Check.** Look at the material in a lit scene and in a dark one.

> **Trap: A name rule matches nothing at runtime**
>
> **Cause.** Unity appends `" (Instance)"` to cloned material names, chunk object names are derived from material names, and a decompile cannot see asset names at all.
>
> **Rule.** Strip the suffix, and get names from a runtime dump of this build. Never copy names from another mod's target build.
>
> **Check.** The scan logs a match count per rule.

### Census, fire and fair tints

Write a census from the running game: materials, shader properties, lights and the post stack. That is where real names come from. Hold emission and particle tints to stock brightness, keep a non-glowing material dark, and never make lights brighter or longer reaching. Some fire (`Fire_Sprite`, `candleFlame_m`) has no colour on the material, because the colour comes from the particle system; retexture those instead. A texture cannot be checked for "brighter than stock", so texture packs that make ore glow or highlight loot break the rule above. Built, not run.

### Recolouring metals and liquids

Metals must be recoloured by mutating the shared metal materials in place, with a restore log, for a specific reason: the game's `TemperatureToMaterial` calls `SetPropertyBlock` with its own block, which would wipe a `MaterialPropertyBlock` tint. Rescan on a cadence (15 s works). Liquids can be tinted with a postfix on `LiquidData.get_TintedLiquidColor` and refreshed live through the protected `LiquidSurfaceVisual.SetMaterialsAcordingToLiquid`. Built, not run. This is the shape for a colourblind recolour. Liquid visuals in general are covered on liquids and buff visuals (see `systems/liquids-and-effects.md`).

## Sky, weather and seasons

Three kinds of client-only visuals can drive data the game already uses. All built, not run.

- **Sky.** Reflect on `DayTimeManager`'s private fields: `skyTopcolor`, `skyMidcolor`, `skyBotcolor`, `cloudsColorOverDay`, `sunColor`, `sunlightDuringDay`, `sunAmbience`, `moonAmbience`, `fogColorDuringDay`, `sunInverseSizeOverDay`, `haloInverseSizeOverDay`, `fogDensityDuringDay`. Sun, sunlight, ambient, moonlight and fog may be recoloured but never made brighter than stock; fog only thickens.
- **Weather.** Wind multiplies `LocalWindManager`'s private `windSpeed`, `windStrength` and `cloudsSpeedMultiplier`; the manager pushes them to foliage shaders as the global `_WindParameters` and spins the clouds. Stop particle weather under roofs and in caves.
- **Seasons.** Switch on the game's own `FestiveFeature` decorations (reflection on `festivity`, `gameObjects`, `components`, `activated`, `deactivated`, `changedWhileSpawned`, and `AltaEvent.triggered` and `Invoked`) plus the unused seasonal leaf colouring. Festival ids match the server's `festivities start`.

> **Trap: Festive objects block players or give items**
>
> **Cause.** Decorations carry colliders and networked pickups, and switching them on for one client makes a one-sided world.
>
> **Rule.** Switch on only meshes, lights, particles and sounds. Colliders stay off, and anything touchable or networked is left alone and listed in a report.
>
> **Check.** Read the report after a scene load.

Keep settings for any of these in MelonPreferences, and the [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) Mods tab (the fifth lever on the main-menu Settings panel, part of the public release) edits them in the headset. See main menu and boards (see `client/main-menu-and-boards.md`).

## A client visual language

Client surfaces read best when they share one style that owns the palette and the procedural painters. How such painters work is on procedural art and effects (see `client/procedural-art-and-vfx.md`); the rules are here.

### Palette roles

An example palette that works in a headset:

| Role | Colour (RGB) | Use |
|---|---|---|
| Line | (0.62, 0.92, 1.00) | frame and header rule |
| Bright | (0.88, 0.98, 1.00) | corner brackets, glyphs |
| Glow | (0.30, 0.72, 1.00) | the bleed, inward and outward |
| Back | (0.015, 0.035, 0.072) | panel body |
| Back lift | (0.05, 0.10, 0.17) | header band, top of body |
| Header ink | (0.76, 0.96, 1.00) | header text |
| Body ink | (0.87, 0.94, 1.00) | body text |

> **Rule: Player surfaces and admin surfaces look different**
>
> A player must be able to tell at a glance which wheel they are standing in. Same geometry, different palette: cyan for players, amber for admins. Active and inactive states stay visibly distinct, because an unavailable action must still look unavailable: cyan on (0.36, 0.78, 1) and off (0.10, 0.17, 0.26), amber on (1, 0.70, 0.26) and off (0.22, 0.16, 0.08).

### Skinning wheel bubbles safely

A wheel re-skinner can colour each bubble by the assembly that defines its action type: actions from an admin mod's assembly paint amber, everything else (yours and the game's) paints cyan. It is safe for one reason: `QuickAccessMenuBubble.UpdateActive()` assigns `bubbleRenderer.sharedMaterial` to `activeBubbleMaterial` or its inactive counterpart, from its own private serialized fields, every time content is set or validity flips. So a postfix always runs after the game's assignment and you never touch the originals. Read whichever material the game just assigned and hang a tinted clone on the renderer, cached by instance id. Uninstall the mod and the next `UpdateActive` restores the game's own material.

The bubble's shader is unknown, so colour properties are probed in order: `_Color`, `_BaseColor`, `_TintColor`, `_UnlitColor`; glow: `_EmissionColor`, `_EmissiveColor`, `_GlowColor`. More on bubbles in quick access bubbles (see `client/quick-access-bubbles.md`).

### Typography and layout

- Headers are uppercase and letter spaced, but only up to 9 characters. A longer spaced header runs off the frame.
- Body text is top anchored under the header rule, never centred. A readout is a list that grows downward, and centring leaves short bodies floating mid-frame.
- Owner art always wins: let a drop-in PNG per surface, or per bubble, replace the procedural painter with no rebuild.
- Scanlines are faint and on an odd pitch. A strong, evenly spaced comb beats against the headset panel grid and shimmers on head turns.
- A panel scale knob (0.6 to 2.0) scales frame and text together with no rebuild.
- `TextMesh` world height is about `fontSize * characterSize * 0.1`.

> **Check: Look at it before the headset**
>
> Port deterministic pixel math to Python with PIL and look at it before any headset time. An offline render of a panel painter catches defects that reading the code does not, such as body text floating mid-frame, a header lost inside its band, and scanline pitch shimmer. Text size in such a render is an estimate; layout, glow, brackets and animation are exact. The method is on procedural art and effects (see `client/procedural-art-and-vfx.md`).

## What is proven

- Verified live: the directional-pair lighting, PPv2 being present (2 volumes).
- Confirmed against the real assembly: the member shapes in the table.
- Proven by a community mod in use: the RedCrystals recolour channel.
- Verified on a local test server, look not checked in a headset: the ambient floor, post effects and data-driven recolour.
- Built, not run: offset tints, metal and liquid recolour, sky, weather and seasons.

Related traps are collected in client mods and VR traps (see `traps/client-mods-and-vr.md`) and client dead ends (see `traps/dead-ends/client.md`).


---

# Procedural art and effects

File: `client/procedural-art-and-vfx.md`

Drawing textures and effects in code so a mod ships no art.

This page is the method we use to put glowing rings, glyphs, panels, beams and particle effects in front of a VR player with a single DLL and no art files: paint textures in code at runtime, preview the same math offline, put the result on materials built from shaders the game already has, pose it on the player's feet, palm or fingertip, and keep the cost off the frames the player is waiting on. It is a how-to; each step says how to prove it worked and what goes wrong.

The same route draws glowing rings pinned to the hands; that use is on circles and procedural art (see `systems/magic/circles-and-procedural-art.md`). Everything here is client side: only players running the mod see it.

## What you can and cannot draw

- **No new shaders.** Player builds cannot compile shaders at runtime. Compose everything from shaders already in the game's asset set.
- **No new fonts or meshes, cheaply.** Fonts are Addressables content the mod cannot add. Every glyph is a stroke the painter draws.
- **Additive glow is available.** A runtime census (763 materials over 121 shaders) found these additive shaders in use:

| Shader | Distinct materials |
|---|---|
| `Custom/NonDirectional Standard Surface Particles` | 36 |
| `Legacy Shaders/Particles/Additive` | 16 |
| `Mobile/Particles/Additive` | 14 |
| `Legacy Shaders/Particles/Additive (Soft)` | 11 |
| `Custom/SkillOrbDestroyEffect` | 10 (the game's own "arcane" look) |

`Sprites/Default`, `Hidden/Internal-Colored` and `Standard` also resolve through `Shader.Find` on this build.

Who sees it: anyone running the mod sees everything (plain local `GameObject`s, no server involvement). Other modded players see it only if the server relays the event (see custom messages (see `server/custom-messages.md`)). Unmodded players never see it. Arranging spawnable prefabs from the server is not a vanilla-visible substitute: those are real items with gameplay side effects, and they look nothing like painted art.

Unity `LineRenderer` rings exist in the build (13 of them) and are crisp, but they draw only rings. A painted texture does rings and runes in one bake.

## Step 1: paint a texture at runtime

The core technique is one per-pixel RGBA `Texture2D` instead of stacked quads. It buys a soft outer glow, corner brackets and fading rules that flat quads cannot do, and it collapses a panel's chrome to one transparent layer.

Mechanics that matter:

- Store straight alpha. `Sprites/Default` premultiplies in the fragment shader, so the material colour's alpha scales the whole texture, which is what fades ride on.
- Set `wrapMode = TextureWrapMode.Clamp`, or the transparent glow gutter tiles.
- Build a `Color[]` and call `SetPixels` once. `SetPixel` per texel is far slower.
- Antialias with a short linear ramp of about one pixel: `Cov(dist, w) = clamp01((w*0.5 + AA - dist)/AA)`.
- Let each shape compute its own bounds so the rasteriser only walks the pixels it can touch (a ring walks only its annulus).

### A part compositor

A seeded, deterministic painter that composites a table of parts (rings, ticks, polygrams, dots, soft haze and so on) into straight-alpha textures gives the same art from the same inputs, forever, so a look is one table of numbers and no assets. Keep a part a flat struct of a few floats plus its layer, alpha and ink, and let the rasteriser switch on the kind. The same compositor with white inks paints white-on-alpha icons.

### Glyphs without a font

Strokes can stand in for letters. Generate each glyph from an integer hash of (seed, cell), so a band of glyphs is deterministic without a font. To draw glyphs around a ring, draw each cell in a local frame where `u = (theta - cellCentre) * r0` and `v = r - r0`: that unrolls the annulus into a strip, so strokes keep their width at any radius.

If your art must sit beside the game's own glyphs, match the native style: white hand-inked line art on transparent alpha (it shows as a blank white square when previewed on white), a double-circle rim with dash ticks, dry-brush strokes and radiating energy lines. Native skill glyphs are 512 square. Collect native glyph sprites as style references only, never ship them. A book-style UI need not paint its page glyphs at all: the game's own `Glyph_*` pictograms (434 of them) can be tinted through a client patch on `GlyphInstance.Load(Glyph.Positioning)`, which needs no assets and no new hashes.

### Bake off the critical frame

> **Trap: A visible hitch when the panel opens**
>
> **Cause.** Per-pixel work is expensive. A single 512x320 bake landing on the frame the player opened a panel was a visible VR hitch. A 1024 square is about 6.5 times that.
>
> **Rule.** Cache every texture and pre-warm from `OnUpdate`, one bake per frame, starting on a frame nobody is waiting on. A set of n textures is warm n frames later.
>
> **Check.** Log when prewarm finishes, and open the surface immediately after joining.

End the prewarm with a self-check: sample every few pixels of one texture and log the lit fraction:

```
MyMod: bakes prewarmed (n textures; first 12% lit).
```

A 0% reading separates "the painter produced empty textures" from "the painter is fine and the material is wrong". Both look identical in a headset: nothing visible, no errors.

## Step 2: preview the art offline

Iterate geometry in Python, then mirror the table into C#. A headset round trip per art change costs about 20 minutes; a PNG costs seconds.

Make the preview a 1:1 numpy port of the C# painter: the same part kinds, the same specs and the same integer hash, with numpy only vectorising the pixel loop. Simulate the additive shader honestly (each layer contributes `rgb * a`, summed over a dark ground, which is what legacy additive with a neutral 0.5 tint does) and write a contact sheet. The same approach renders panel chrome, badge glyphs, skill-slot icons and other pictograms; one shared contact-sheet helper keeps their frames consistent. Python 3, numpy and Pillow are all it needs.

> **Trap: Preview and game disagree near cell edges**
>
> **Cause.** A painter that assigns each pixel to exactly one cell (a hard clip) and a preview that lets a cell's strokes spill past its edge agree only while every stroke stays inside its cell.
>
> **Rule.** Clip the same way in both, keep an offline test that asserts strokes fit their cells, and re-verify that existing art reproduces pixel for pixel after adding a part kind.
>
> **Check.** Run the offline check before mirroring the table.

### Optional override art

Aim for a single-file install: a player installs one DLL and nothing else, and procedural art is the baseline. A loose PNG is only an override: a file such as `Mods\<Mod>-<look>.png` (loaded with `ImageConversion.LoadImage`) can replace that look's whole bake with one layer, picked up the next time it is drawn with no rebuild. The same pattern serves icons (`<Name>-icon.png`, see the client visual language (see `client/lighting-post-recolour.md`)).

## Step 3: put it on a material that renders in VR

### Take the shader, never the material

```csharp
Material found = FindLoadedMaterial("Legacy Shaders/Particles/Additive");
_template = new Material(found.shader);

Material m = new Material(_template);
m.mainTexture = layerTexture;
m.mainTextureScale = Vector2.one;
m.mainTextureOffset = Vector2.zero;
```

Acquisition order: a loaded material using that shader, then `Shader.Find` for it, then a loaded `Mobile/Particles/Additive` material, then `Shader.Find` for that, then `Sprites/Default` as a degraded last resort. Log one line naming which rung won.

> **Trap: Quads exist, no errors, nothing visible**
>
> **Cause.** `new Material(found)` inherits the donor's whole property block. Cloning a slash effect material, `Cross Slash_m`, brought its UV tiling and offset along, which pushed the clamped, transparent-bordered texture entirely off the quads.
>
> **Rule.** `new Material(found.shader)` plus explicit `mainTextureScale` and `mainTextureOffset` per layer. Cloning a material is right only when you want the donor's look, not just its shader.
>
> **Check.** The lit-fraction line says the bake is not empty, and the in-world material log names an additive shader.

> **Trap: Stuck on Sprites/Default for the whole session**
>
> **Cause.** World materials do not exist at main-menu time, so an early acquisition lands on the fallback and, if cached, stays there.
>
> **Rule.** Re-run acquisition while the template is a non-additive fallback.
>
> **Check.** The in-world log line must not say `Sprites/Default`.

### Tint and fade

Legacy additive computes `frag = 2 * _TintColor * tex`, so 0.5 is the neutral tint and its alpha is the master fade:

```csharp
if (_alphaTint) m.SetColor("_TintColor", new Color(0.5f*t.r, 0.5f*t.g, 0.5f*t.b, 0.5f*a));
else if (_alphaColor) m.color = new Color(t.r, t.g, t.b, a);
```

Probe the template once for `_TintColor`, else `_Color`; if neither exists, log it and degrade the fade to scale only. Under additive blending a tint toward a dark hue darkens, so an accent that should read brighter must lerp toward white (for example `Color.Lerp(main, Color.white, 0.25f)`).

### Sort order

Additive blending is commutative, so a stack of additive layers is order independent and cannot flip sort. Plain alpha layers can: Unity sorts transparents by camera distance, and four stacked alpha quads made a panel header change colour as the player walked up to it. Two layers (chrome, then text) cannot show that bug.

> **Trap: World-space UI text sinks behind its panel or draws through walls**
>
> **Cause.** A panel, its buttons and its `TextMesh` all at render queue 3000 are sorted by distance, so the words sank behind the panel. Separately, a world `TextMesh` with the built-in font material ignores depth and draws through everything (a label's back copy shows mirrored).
>
> **Rule.** Give every layer of a world-space UI its own render queue (for example 3000, 3001, 3002, 3010). Never hang a label on a skinned mesh such as a book page, whose bounds are its rest pose: write into the page's own art instead.
>
> **Check.** Walk up to the surface and around behind it.

To write onto a book page: `PageRenderer.Render(data)` returns a material whose `mainTexture` is a 640x768 `RenderTexture`; draw into it with GL after saving the strip with `Graphics.CopyTexture`. Reading that render texture back on the client returns flat grey, so prove the stamps with a counter and a screenshot. Verified live.

## Step 4: build the rig and animate it

Build each effect as a root `GameObject` (`DontDestroyOnLoad`), one spinner child per baked layer, and a back-to-back quad pair per spinner. Unity quads are one-sided, so two at 180 degrees, colliders destroyed on both. Stack layers a few millimetres apart along local -Z.

> **Rule: Animate the child, never the root**
>
> The root carries the anchor pose; the children carry spin and scale. Rotating the root fights the pose code every frame. Panels follow the same rule: the chrome hangs off a `_frame` child that the unfold scales, and text hangs off the root so it is never squashed.

Differential, counter-rotating spin across layers is most of what sells a layered effect.

Appearing and disappearing are pure transform and alpha math on ease curves, so they cost nothing. Keep any overshoot small: VR punishes a big one. Open and close should run different curves; a close that is the open reversed reads wrong.

To grow a shape without a pop, build it once and keep it: carry the grown shape's extra layer from birth at alpha 0 (which under additive blending contributes nothing), then grow to full size while the first layer's texture swaps under cover of the growth and the extra layer fades up. No destroy, no rebuild.

## Step 5: anchor it to the player

Four anchors, all verified:

- **Feet.** `PlayerController.PlayerFeetPosition + up * 0.025` (the lift avoids z-fighting with the ground), rotation `Euler(90, yaw, 0)` with yaw frozen at spawn. A ground effect that turns with the head is nauseating. Lerp the position rather than snapping it.
- **Palm.** Derived from the hand bones every frame (below); offset the effect a few centimetres off the palm along its normal.
- **Fixed.** Posed once at spawn and never again, for impact marks and world panels. A world panel sits about 1.3 m ahead and turns only to face the head; never head-lock a panel.
- **Target.** Follows a remote player's `PlayerController.PlayerFeetPosition`, flat, with yaw set once at spawn.

Parent nothing to the hand or the camera: the game rebuilds the rig on respawn and anything parented dies with it. Pose a `DontDestroyOnLoad` root each frame instead. For a head-anchored readout, see HUD and overlays (see `client/hud-and-overlays.md`).

### The palm frame from bones

```csharp
Alta.Character.MasterHand mh = ctrl.GetComponent<Alta.Character.MasterHand>();
Transform w = mh.MasterHandRoot;
Transform[] f = Alta.Character.MasterHand.GetFingerBonesFromRoot(w);
Vector3 m = f[2].position - w.position;
Vector3 t = f[0].position - w.position;
Vector3 centre = w.position + 0.5f * m;
Vector3 n = isRightHand ? Vector3.Cross(m, t) : Vector3.Cross(t, m);
Vector3 tangent = m.normalized;
```

`MasterHand` is `Alta.Character.MasterHand`, not in the global namespace like most game types, and it sits on the same GameObject as `Controller` and `Hand`. `MasterHandRoot` is `wrist_L_jnt` or `wrist_R_jnt`. `GetFingerBonesFromRoot` returns [thumb, index, middle, ring, little] (child order map {4,0,2,3,1}). Check the names (`f[0]` contains "thumb", `f[2]` contains "middle") before trusting the order, and keep two fallback tiers that each log themselves: a name-scoped find for the wrist joints and their `thumbroot`, `middleroot` and `indexroot` children, then a last-resort guess.

The fingertip, for a muzzle or an aim ray, is the index root followed by two `GetChild(0)` hops (`index_01`, `index_02`), name checked at the root and `childCount` guarded at each hop. A wrist-to-fingertip ray points where a finger gun means even though the real finger is curled around a grip. Make a beam's origin the world position of whatever marks the aim, so the sight and the beam never disagree.

> **Trap: A palm-anchored effect sits on the back of the hand in every pose**
>
> **Cause.** The cross product order was anatomically mirrored. The frame was perfectly stable, just on the wrong side, on both hands. A palm-up left hand puts the thumb west, not east, which is why reasoning on paper fails.
>
> **Rule.** A bone frame's geometry can be proven offline; its sign only live. Budget one headset round for the sign of any cross product you derive from bones. The fix is one line.
>
> **Check.** Both hands, palm up and palm down, in a headset.

> **Dead end: Locking the skyward axis of the IK wrist**
>
> Riding `Controller.Hand.IKWrist` and locking whichever local axis points most skyward when the effect starts picks a different axis from one start to the next: the answer depends on how the hand happens to be turned. Derive the frame from the skeleton every frame instead. More hand facts are on VR input and hands (see `client/vr-input-and-hands.md`).

## Step 6: beams, projectiles, motes and particles

### Beams and impacts

A beam is two crossed ribbons, each back to back: 4 quads on one additive material with its own render queue, scaled `(width, len, 1)` and rotated with `Quaternion.LookRotation(dir, up)`, where `up` flips to `Vector3.forward` when the ray is close to vertical (`LookRotation` degenerates when `dir` and `up` are parallel). Bake the ribbon texture once, small: a soft core across the width and a fade at both ends. A beam that fades out must destroy its own material.

An impact mark lies on the surface at `hit.point + normal * 0.02` (the lift avoids z-fighting), rotated `LookRotation(-normal, tangent)` so local +Z points into the surface; fall back to `-rayDir` when the normal is degenerate. The ray is `Physics.Raycast(start, dir, out hit, 40f, Physics.DefaultRaycastLayers, QueryTriggerInteraction.Ignore)`, with the start stepped 0.04 m past a fingertip muzzle (0.12 m otherwise) so you never hit your own hand.

A flying projectile is the alternative to a beam, also drawn in code: a billboard head quad plus crossed two-quad ribbons for the trail. Spark bursts and fizzle puffs are "motes": quads with velocity, gravity and drag on their own additive material. A cheap particle system you own outright, with no `ParticleSystem` to configure.

### Cloning the game's own particle effects

Every client already has every game asset, so a native effect can be reused instead of drawn:

1. Clone the effect while inactive.
2. Before its first active frame, `DestroyImmediate` every `MonoBehaviour`, joint, collider, rigidbody, audio source and animator. The copy then carries no gameplay or network identity.
3. Activate it, and track and destroy its per-clone material copies.
4. Recolour with hue from your ink and value and alpha from the authored texture.
5. Scale it through the particle modules' `*Multiplier` properties (simulation speed, lifetime, size, rate, speed).

Verified live: cloned flames and a vortex rendered this way over the palm. It is also the only route to a client-local visual effect, because a client spawn request is refused. Only effects loaded in the world scene are reliable on every client; menu-only assets need to be kept and stashed. Fire is asset content: the game's fire effects are `ParticleSystem`s (`FireParticleDivergence` bends the flame around a hand) with a client-only `LightFlicker` for the light, and the main-menu candle is not a prefab. Vanilla flame prefabs (`Flame Step Effect Proto` 24020, `MRK Lantern Fire` 29468, `Ceiling Lantern Lit` 32476, `Torch` 56698, `Wall Torch Holder` 3786) cannot be tinted or hand-parented, and `Fire : HeatSourceBase` means real heat and ignition: test away from wood.

This makes a useful split: mod as engine, server as content. The server pushes only a recipe (the effect's name plus its multipliers, colour, rotation, offset and anchor), and the client looks the name up in its own effect catalogue and replays it, so new flourishes become server data with no client update. A new effect type still needs client code, and unmodded clients see nothing. The recipe split is built, not run. Build the catalogue from a scan on the client. A scan finds both in-memory asset templates and live scene instances; keep the two apart, and prefer names found in a scan of the world scene.

## Performance limits

- Cap live one-shot effects. Eight is a workable cap; arming a ninth dismisses the oldest one that is not already closing. Remote players' effects go through the same path, so the cap is also the only backstop against a spamming peer filling your view.
- One-shot effects churn materials. Destroy every `Material` you created along with the root, or they leak.
- Bake once, cache, prewarm one texture per frame. Never bake on the frame a player is waiting for.
- Keep layers additive where you can (no sort cost, no sort bugs), and give every alpha layer its own render queue.
- Never search the scene per frame to find a hand or a camera; resolve once and re-resolve on respawn. See graphics and performance (see `client/graphics-and-performance.md`) for what per-frame searches cost.

> **Check: Proving an effect before handing it to a player**
>
> 1. The offline preview PNG looks right.
> 2. The prewarm line reports a non-zero lit fraction.
> 3. The material line in world names an additive shader, not `Sprites/Default`.
> 4. In a headset: both hands, palm up and down, walking up to and around the effect.

## What is proven

- Verified in a headset: the additive material route and both material traps, the bone-derived palm frame and its sign fix, feet anchoring, beams and impacts, cloned native effects over the palm, world-space UI render queues and drawing into a book page's render texture.
- Unverified in a headset: whether the panel unfold's overshoot reads as a jolt.

Related traps: client mods and VR (see `traps/client-mods-and-vr.md`) and client dead ends (see `traps/dead-ends/client.md`).


---

# Flatscreen play and the flycam

File: `client/flatscreen-and-flycam.md`

Running the VR game on a monitor for development and testing.

A Township Tale is a VR game, but most mod development does not need a headset on your face. This page covers the two ways to run the PC client on a monitor: the game's own `/fly` flag, which gives a noclip spectator camera, and FlatscreenATTMod, which keeps the normal VR player and feeds it keyboard and mouse input. It then covers what works without a headset, how hands are driven from the keyboard, and what to know when a flatscreen client is the player in your own tests against a local server.

Pick by what you need. Use `/fly` to look at a world, fly around a build or read logs while a scene runs. Use the flatscreen mod when you need a real character: one that saves, grabs, eats, takes damage and counts as a player to server mods.

## The native flycam: `/fly`

`/fly` is a client command line flag and it is self-sufficient. It flips two switches at once:

- `PlayerModeUtilities.PlayerMode` becomes `PlayerMode.Fly`.
- `XRUtility.GetCommandXRMode()` returns `TownshipXRMode.NoVR`. The `/fly` check is the first branch, evaluated before `-vrmode`, so you do not need a second argument.

Verified live: the client rendered flatscreen, SteamVR never started, the log held zero `[XR Management]` lines, login worked and the connection to the server came up (`Successfully connected to server.`).

`CommandLineArguments.Contains` lowercases both sides, so flags are case-insensitive, but they are whole-argument matches. The flags that matter for modding are `/console`, `/join_server`, `/wipe`, `/mods_path`, `/remote_console`, `/app_data_path`, `-vrmode` (or `/vrmode`), `/autocam` and `/fly`. `Alta.CommandLine.dll` holds about 35 flag literals in total. To list them for your build:

```powershell
ilspycmd Alta.CommandLine.dll | Select-String -Pattern '"/[a-z_]+"' -AllMatches
```

`/vrmode` only recognises valve and openvr. Anything else falls through to OpenXR, which on a SteamVR machine starts SteamVR anyway.

### What the flycam cannot do

The flycam is a spectator, not a character. The game declares `forbiddenSaveModes = { AutoCam, Fly }`, so a Fly client has no player save and skips character creation. It has no collision and no hands, and it spawns at the SpawnPoint. One account cannot be in VR and in Fly at the same time.

Under the hood the stack is `FlyCamPlayer : PlayerController`, `FlyCamLocomotionController`, `FlyCamInput` and `FlyCamHands`. On the server a Fly player gets a `FlyCamPlayer` body, and that body drives chunk streaming, so a flycam does load the world around it. The stack drives a separate spectator entity, not a normal player.

From the decompile, the rest of the set is `FlyCamHands : ControllerExtension`, `FlyCamInputController : DeviceInputController` and `FlyCamDeviceController`, and `FlyCamInput` wraps a bound `InputActionAsset` (WASD, mouse look, Q and E for height, Shift and Ctrl for speed, left and right mouse button for the left and right hand grab).

### Joining a community server with `/fly`

Community servers run [TavernLib](https://github.com/ModdingTavern/TavernLib), and [TavernLib](https://github.com/ModdingTavern/TavernLib) has a Harmony prefix named `FlyCamFilter` on the join message. It refuses a join from a client in Fly, AutoCam or an unassigned player mode with the reason "Bizarre mode detected." (the server log says "User kicked for bizarre mode"). The client retries three times and falls back to the main menu.

On [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.2 the filter admits Fly for accounts whose `users.json` role is `fly`, `moderator` or `owner`. It does not accept `admin` or `mod`. Keys are lower-case and the file is re-read on every join, so no restart is needed. A fresh server only gets the account's entry on its first launcher handshake: launch once (refused), add the role, relaunch. With the role in place a Fly join on a stock [TavernLib](https://github.com/ModdingTavern/TavernLib) server worked live. See roles and permissions (see `server/roles-and-permissions.md`) for the role model.

> **Trap: The menu says the headset is not found**
>
> **Cause.** That screen is the main menu's idle device gate. You land there because the join failed, usually because `FlyCamFilter` refused the Fly mode.
>
> **Rule.** Treat it as a symptom. Read the server log for the refusal reason before you debug the client.
>
> **Check.** The server log shows "User kicked for bizarre mode" at the moment of the failed join.

> **Rule: Do not patch someone else's security control on a live server**
>
> `FlyCamFilter` is a deliberate anti-cheat control in another team's assembly. Disabling it lets any client join in noclip. Grant the `fly` role to the accounts that need it instead. The filter alone does not make movement trustworthy: a server that really needs to stop noclip has to validate movement with a server-side check (see server trust (see `hosting/server-trust.md`)).

> **Trap: A hand-made launch script leaks your login**
>
> **Cause.** The launcher starts the game with your auth tokens on the command line. Its window does not let you edit the arguments, so the usual way to add `/fly` is to copy the real command line from the running process into a script. That script now contains live tokens. The game's own log masks tokens as `*`, but your script does not.
>
> **Rule.** Keep such scripts out of every repository and every zip you hand out.
>
> **Check.** Search the script for the token arguments before you share anything near it.

## The flatscreen mod: a real character on a monitor

FlatscreenATTMod is a community mod by Foxydemon88; its public release is 1.4.0. The rest of this section is not a description of that release. It is a design to copy if you write a flatscreen input mod, verified live at the main menu.

### How it works

Rather than overriding the game's input every frame (for example through `SendInputTo`), install your own controller in the slot the game already has for input devices:

```csharp
[HarmonyPatch(typeof(PlayerInput), "SetPlatformController")]
pi.SetPlatformController(new MyDesktopController(pi, original, frame));
s.SmoothLocomotion.SetEnableController(true);
```

Your controller (here `MyDesktopController`) is a `DeviceInputController`, the same base the game's own FlyCam controller uses, so the game does edge detection on the buttons. A postfix on `PlayerInput.SetPlatformController` re-wraps whenever the game assigns a new controller. Stick walking needs `SmoothLocomotion.SetEnableController(true)`; `IsProvidingPosition` is hard-coded true, so no headset pose is required. One-shot buttons are consume-on-read inside `PopulateInput`.

Linking the game assemblies directly, instead of reaching everything through reflection, leaves only a few private members for `AccessTools`: `ControllerAction.OnActionStarted` and `OnActionEnded` (the quick access pulse), `ServerSelectionMenu.boards`, `ServerBoard.lastFilteredServers` and `lastReceivedServers`, and `QuickAccessMenuController.quickAccessMenus`.

Sleep when a headset is present: check `XRSettings.isDeviceActive` and whether an XR display subsystem is running. `XRDevice.isPresent` is an obsolete-as-error member on this Unity version, so it cannot be used. Give the player a config setting that forces flatscreen and overrides the check.

### Controls

A layout that covers what a player does. Make every default rebindable, and map a gamepad too.

| Input | Action |
|---|---|
| Mouse | Look |
| W A S D, Shift | Walk, run |
| R / F | Raise or lower eye height |
| Q / E | Select left or right hand (the selected hand follows the crosshair) |
| Mouse wheel | Hand distance |
| Click | Grab (toggle or hold) |
| Alt | Assist pose, or direct grab at the crosshair |
| T | Teleport |
| I | Reach for the bag |
| V | Third person |
| B | Quick access wheel |
| X | Hand to hand |
| P / G | Photo / point |
| C or middle mouse | Swing |
| Tab | Game menu |
| F8 | Mod menu (F7 belongs to [UnityExplorer](https://github.com/sinai-dev/UnityExplorer)) |
| F9 | Debug overlay |

Direct grabs call `Interactor.StartInteract(target, false, false, true)` after `ResetTimeout`; without the reset, `HasTimedOut` blocks the interaction.

### Camera and keyboard traps

> **Trap: The flatscreen camera sits at the floor**
>
> **Cause.** `VRTrackedDevice.UpdatePosition` only writes the camera when a headset pose exists. A camera parented under the rig therefore stays at the rig origin, which is the floor.
>
> **Rule.** Write the camera in world space at the rig root plus the eye height every frame.
>
> **Check.** At the main menu the view is at standing height and R/F move it.

> **Trap: Holding Ctrl+Q quits to the menu**
>
> **Cause.** `GameModeManager.CheckQuitKeyDuration` treats Ctrl+Q held for 5 seconds as quit to menu (`quitKeys`). On a keyboard, Ctrl is combat and Q is select left hand, so normal play triggers it. Z is the game's camera stabiliser toggle (`CameraStabelizer.StabelizeCamera`, the spelling is the game's).
>
> **Rule.** Patch both inert while a flatscreen mod is active.
>
> **Check.** Hold Ctrl+Q for 6 seconds in a world and stay in it.

A HUD box with fixed size clips its text (size a `TextBox` from its content), and Esc must not lock the user out of the mouse (let Esc toggle capture, and a click re-capture).

> **Trap: Forcing one camera kills every other camera**
>
> **Cause.** A flatscreen tool that forces its camera by disabling every other camera in the scene, and never restores them, leaves a freecam or editor camera opened afterwards dark.
>
> **Rule.** If several tools want the desktop view, give one owner the decision (a small camera director), and restore what you disable.
>
> **Check.** Open an editor camera while the flatscreen mod runs and see that both render.

## What works without a headset

Verified on a local test server with a flatscreen client: walking, running, eye height, single-hand grabs at the crosshair, docking to the belt and bag, eating and drinking, the quick access wheel, swinging a held weapon, teleport, the game menu and joining a dedicated server with a saved character.

Needs a headset: two-handed articulated tasks, gestures, finger poses and true six-degree-of-freedom hand motion (hand velocity, for example). Climbing is a best-effort emulation. If a headset is connected and the mod is forced to flatscreen, the FOV cannot be changed.

The flycam (`/fly`) has no hands at all, so nothing in the second list and little of the first.

> **Note: Input on this build**
>
> Legacy `UnityEngine.Input` throws on this game because input handling is switched to the Input System package. Any flatscreen tool you write reads keys through `UnityEngine.InputSystem.Keyboard.current[Key.F1].wasPressedThisFrame` and `Mouse.current`. See VR input, hands and movement (see `client/vr-input-and-hands.md`).

## Driving hands from the keyboard

The selected hand follows the crosshair, reach-limited, and the mouse wheel sets its distance. Measured on a local test server:

- The flatscreen hand reaches about 0.45 to 0.5 m from the head, and no lower than about 0.55 m below it. Floor items and low chest lid handles are out of reach standing up.
- Crouching (lowering the eye height with R/F) makes a real floor pick-up work without moving the item.
- Grip only grabs on an open-to-closed change near the item. Holding the button closed and sweeping the hand onto an item does nothing.
- A held sword's blade runs along the back of the fist, about 90 degrees up from the hand's aim direction. To chop something, put it about 0.7 m from the hand and sweep the aim downward in quick small steps; slow steps let the item fall before the grip closes.
- A downed player's hands get `Interactor.overrideChannels = DownedCharacter` and every grab fails until they get up. When they do, the game's `DownedState` saves, destroys and respawns hand items, so held items come back under new entity ids.
- The flatscreen camera keeps its own world yaw and ignores `LocomotionController.RotateTo`. A mod that turns the player (a portal, a teleport that sets facing) cannot be judged from a flatscreen client.

When a hand cannot reach, move the thing instead: the stock console `select <id>` then `select move up 0.55` or `select move exact x,y,z` brings any entity into reach. Moving a placed crate this way breaks its saved position match, so do it only on scratch worlds.

## Testing with a flatscreen client on a local server

A flatscreen client against a local dedicated server is enough to check most of what a player does. The client-side facts that matter:

- Point the `XR_RUNTIME_JSON` environment variable at a runtime file that does not exist. SteamVR then never starts, even on a machine with a headset plugged in.
- Use `/fly` only for observation. `FlyCamFilter` refuses it on [TavernLib](https://github.com/ModdingTavern/TavernLib) servers unless the account holds a Fly-capable role, and a Fly client has no save or hands, so it cannot test anything a player does.
- Give each game its own [MelonLoader](https://github.com/LavaGang/MelonLoader) folder with `--melonloader.basedir <profile>` ([MelonLoader](https://github.com/LavaGang/MelonLoader) 0.7.3 honours it): its own `Mods`, `UserData` and `Latest.log`, and the game folder is never written. Add `-logFile` so Unity's `Player.log` stays untouched.
- `--melonloader.basedir` moves only [MelonLoader](https://github.com/LavaGang/MelonLoader)'s own folders. A mod that builds its data path from `Application.dataPath` still writes the real game folder's `UserData`. Use `MelonLoader.Utils.MelonEnvironment.UserDataDirectory` in your mod.
- A fresh world puts the player in the customization room. The room's handlers live on `Cosmetic House(Clone)` (its `ExitCustomizationRoom()` leaves it); `FindObjectOfType` returns the menu's `Cosmetic Interface` first, which has no handlers.

> **Trap: An idle test client freezes after about ten minutes**
>
> **Cause.** The server kicks an idle player for being AFK about 10.5 minutes after the join. The client keeps saying it is playing and its world just freezes, so it reads as "the server lost the player". A look plus a short walk does not reset the timer; only a server-side position change or a tool hit does.
>
> **Rule.** On scratch worlds run `settings changesetting server HasAFKTimer false` then `settings save` before long sessions.
>
> **Check.** The server's game log has a "kicked for: 'being AFK'" line, and `player list` returns an empty result.

> **Trap: Damage reads zero right after a join**
>
> **Cause.** Every join and respawn grants a few seconds of spawn protection (`PlayerHealth.isInvincibleToImpacts`), applied on the server.
>
> **Rule.** Wait out the protection before any damage test.
>
> **Check.** Repeat the hit a few seconds later and the number moves.

> **Trap: Starting a second client leaks the first**
>
> **Cause.** Launching a new client while one runs leaves the old process alive.
>
> **Rule.** Stop the running client first, then start the next one.
>
> **Check.** Only one game process is listed after the restart.

A client restart also truncates `Latest.log`, so copy it first if you need the earlier lines.

## Flatscreen windows inside a VR session

You can also keep the headset on and add a desktop view for a tool. In VR the desktop window mirrors the left eye (`gameViewRenderMode = LeftEye`), so a tool has two working options:

- A detached `Camera` with `stereoTargetEye = None`, `targetDisplay` 0 and a high depth, which paints over the mirror while the headset renders its own pass. The in-game prefab editor works this way; see in-game editors (see `client/in-game-editors.md`). `XRSettings.showDeviceView` and `targetDisplay` routing to display 2 were tried and are no-ops or footguns.
- An IMGUI window, which draws on the desktop view only.

`Camera.main` is null in every mode, flycam included, because nothing is tagged `MainCamera`. Resolve the eye camera from `PlayerController.Current.Camera`.

### UnityExplorer on a monitor

[UnityExplorer](https://github.com/sinai-dev/UnityExplorer) is the usual runtime inspector. On a flatscreen client: F7 frees the cursor, but the mouse still turns the camera. Backspace in one of its text fields leaves the cursor unlocked for the session. Its Object Search can return nothing even with an empty name filter: keep "Searching for" on UnityObject, or use the C# Console tab, where `GameObject.Find("...").SetActive(false)` worked when the search did not. In VR its overlay is visible but cannot be clicked, because the game's VR input module eats the mouse, so probes that run inside a headset session must not need a click. See runtime probes (see `setup/runtime-probes.md`).

## A flycam that asks the server: FlycamBomb

FlycamBomb by TheRavenSeb is a small public example of a flycam client talking to a server half. It shows two rules worth knowing.

A client cannot spawn. A player's game uses `ClientSpawnManager`, and `SpawnInternal` logs "Cant spawn as client" and returns null. So the client sends the flycam position as a UTF8 `x,y,z` string on a custom message, and the server reads the sender from `connection.Player`, queues the request, then in `OnUpdate` spawns Dynamite (`31326`) with `SpawnHelper.Spawn` and calls `Fuse.TryLight()`.

The DLL is one file for both sides, and it detects the server by looking for `/start_server` in `Environment.GetCommandLineArgs()`, not by `ApplicationManager.IsHeadless`. The launcher's "show game" option starts a server without `-batchmode` or `-nographics`, so `IsHeadless` is false on a real server.

Message number 31 is shared by several mods; a new mod picks a free number from the message number registry (see `reference/message-numbers.md`). A server half like this must check who is asking and how often before it spawns anything. Built, not run. See custom network messages (see `server/custom-messages.md`) for the message pattern.

## Related pages

- VR input, hands and movement (see `client/vr-input-and-hands.md`)
- Client mods and VR traps (see `traps/client-mods-and-vr.md`)
- TavernLib (see `server/tavernlib.md`)


---

# In-game editors

File: `client/in-game-editors.md`

How to build a prefab editor and an effects preview that run inside the game.

This page covers editors that run inside the PC client: a prefab editor that moves, copies, replaces and spawns objects in a live world, and an effects preview that shows and tunes the game's particle effects. The prefab editor is the bigger lesson, because it has to answer a hard question first: what does "editing" an object on a running server even mean in this game? Read it if you are building any tool that changes a live world, in the game, in a browser or from a console.

The public example is the [ATT Prefab Editor](https://github.com/calebv2/ATT-Prefab-Editor) kit by VMan, built from an original by Shadow.

## The architecture rule

Client is render and input; server is authority. An in-game editor never changes the world itself. It is a front end on a server-side editing API, the same one a browser editor can use. Every click that changes something becomes one server command, the server applies its vetoes, and the client shows the result once the entity streams back.

Two front ends can share that one API:

- A zero-dependency browser page: canvas 3D, fly keys and drag to look, click to select, drag on the ground plane or in height, with a single move command sent only on mouse release, numeric position and rotation entry, and snap to ground.
- The in-game client mod. It is client-only and must never ship in a server bundle.

## What live editing really is: capture, edit, replace

This was settled by reading the game's spawn and load paths: save strings are consumed only at entity birth. `SpawnFromString` always instantiates a new entity. The deserialize half (`LoadInto`) is called only from spawn and chunk-init paths, never on an entity that is already alive. There is no server API that rewrites a spawned entity's data in place.

The only true live mutation is the transform. A move, rotate or snap-to-ground command writes `transform.position` or `transform.rotation` and calls `entity.ForcePositionSync()`, the same idiom the game's native `select` console module uses (a chunk re-evaluation plus a `MoveEntity` broadcast, cheap enough to call every tick).

Everything else is capture, edit, replace:

1. Export the entity's current save string from the server.
2. Edit the decoded structure, in an editor, by hand, or by script. The format is described in save strings (see `systems/save-strings.md`).
3. Swap the live entity for the edited one with a replace command.

A replace must work in a fixed order, and the order is the safety:

1. Resolve the old entity and veto it with the same guards as delete: players, parts mounted across prefab roots, and designated craft or shop boxes are refused.
2. Capture the old entity's exact position and rotation.
3. Spawn the new string first. A malformed string costs nothing, because the original is untouched until a valid replacement stands.
4. Move and rotate the new entity to the captured transform, assign it a chunk, stop its momentum and call `ForcePositionSync`.
5. Only then destroy the original.

Reply with both records, the new one and the replaced one. The replacement has a brand-new entity id, like any respawn. If destroying the original throws, which is rare, report success with a note that the original could not be removed, so a duplicate is never lost silently. Cap the size of a save string on this path (200 KB is ample).

The client should chain this for you: after a successful replace it drops the dead selection and adopts the successor id as soon as that entity streams into the client's scene, so replace, tweak, replace again never needs a trip to the console.

> **Dead end: Reloading a string into an existing entity**
>
> The game has an id-preserving primitive, `SerializedSavedDynamicObject.GetFromString(str).LoadInto(existingEntity, SaveMode)`. `LoadInto` was written for entity birth, so whether reloading a live entity re-broadcasts its new state to connected clients is unproven and can only be tested in a real session (research only). If you try it and clients show stale visuals, use capture, edit, replace as the permanent answer.

## The server surface

Keep the server's JSON helper free of any game, Unity or Newtonsoft reference: escape strings, format floats with the invariant culture (three decimals is enough), so a server on a comma-decimal locale can never emit a broken JSON number, and build errors as `{"ok":false,"err":"..."}`. Keeping it that narrow lets an offline test compile and check the exact shipped formatting without the game's DLLs.

A complete editing surface needs: list players, scan around a player or a point with a radius, info on one entity, move, rotate, snap to ground, delete, paste a save string at a point, replace, and spawn a prefab at a point.

Every entity-affecting command goes through two shared vetoes. One refuses docked, held and cross-root-mounted entities, with a message that says to move the base. The other refuses any entity bound as a craft box or shop box, and is shared by delete and replace. Delete is two-step: the first call answers, a confirm call acts.

"Mounted" is easy to make too broad: a chest's own lid hinge would veto moving and deleting the chest. Define it as a joint that anchors outside the entity's own prefab root.

A spawn command calls `PrepareSpawnSetups()` once, then resolves its prefab argument down a ladder: hash, then the raw name, then `name.ToLowerInvariant()`, then that with spaces removed. The ladder exists because `PrefabManager.GetPrefab(string)` lowercases its own internal name table but never the caller's input, so a mixed-case name silently fails. After resolving, it checks `CanBeSpawnedThroughCommand`, then runs the same `SpawnHelper`, chunk assign, `StopMomentum`, `ForcePositionSync` sequence as every other spawner. See spawning and save strings (see `server/spawning.md`) and item naming (see `server/item-names.md`). An in-game client should always send the hash, because prefab names contain spaces.

## The in-game client

### Rendering over a VR session

Open one detached `Camera` (`stereoTargetEye = None`, `targetDisplay` 0, depth 99, skybox clear) that paints over the desktop mirror. The headset keeps rendering its own XR pass, so the person in VR is unaffected while someone at the desk edits. Seed the freecam's pose from the live stereo camera (picked by `stereoEnabled`). Read keys and mouse through `Keyboard.current` and `Mouse.current`, because legacy `UnityEngine.Input` throws on this build. Verified live in VR.

`XRSettings.showDeviceView` and `targetDisplay` routing to display 2 and back are no-ops or footguns; display 0 is the one lever that works.

### Selecting what you clicked

Selection is a raycast, then `GetComponentInParent<NetworkEntity>()`, then its `PrefabRoot` if it has one, then `.Identifier` (a uint, the id the server keys on). A naive version always selects the same thing, for three measured reasons:

1. `Camera.main` is null. Nothing in the game is tagged `MainCamera`.
2. The ray starts inside the player's own colliders. The first hit at 0.00 m was the player's `Drinking Mouth` SphereCollider (0.14 m, layer `ParticleOnlyCollisions`), then the `Gradual Drinker` trigger at 0.04 m.
3. World colliders are enormous merged meshes: `Joined Collision - Terrain` is a MeshCollider about 47 x 21 x 53 m, `Joined Collision - Wall` about 43 x 32 x 47 m, `MasterTerrain_Test` a 4096 x 1000 x 4096 TerrainCollider, and an ambience trigger `Indoor Ambience (3)` a 16 x 9 x 17 m BoxCollider on layer `LocalPlayerIdentifier`.

A part-picker fixes all three. Use `RaycastAll` with `QueryTriggerInteraction.Ignore`, a layer mask that drops `Terrain`, `Wall`, `ParticleOnlyCollisions`, `LocalPlayerIdentifier`, `Player` and `UI`, reject colliders whose largest bound is over about 8 m, and reject anything under a `PlayerController`. Resolve the survivors to distinct prefab roots along the ancestor chain, nearest first. Parts of the same root collapse to the root, because the server cannot address them separately. Let a key cycle through the candidates. The part-picker is built, not run, and part-picking on multi-part vehicles is unproven.

Markers that should not block clicks, such as minimap beacons, should destroy their colliders so picking passes through them.

### The gizmo

Draw the transform gizmo from a `MonoBehaviour` on the camera GameObject in `OnPostRender` with GL and the `Hidden/Internal-Colored` shader (SrcAlpha blend, cull off, ZWrite 0, ZTest Always), loading the projection matrix explicitly and setting `GL.modelview = worldToCameraMatrix`. Keep a constant screen size by scaling each pixel spec by `2 * d * tan(fov / 2) / pixelHeight`: arrows of 105 px, rings of 74 px, and a pick tolerance of 12 px work well.

Translate uses the closest point between the mouse ray and the locked axis (refuse a denominator below 1e-4 and clamp a single delta to 300 m). Rotate intersects the ray with the ring plane, takes `atan2`, and unwraps with `Mathf.DeltaAngle`. Ctrl snaps to a 0.25 m grid and 15 degrees; Shift multiplies by four (1 m, 45 degrees). The preview moves only the local copy; release sends exactly one move or rotate command. Esc cancels and restores, and a server refusal rolls the preview back. Offer a ghost preview that leaves the object in place and moves a ghost instead, for objects whose network sync fights the local preview. Leave out a scale handle, because the game may not network scale at all. Verified live.

### Talking to the server

Post with `UnityWebRequest` inside a `MelonCoroutines` coroutine to a panel on loopback, reached through an SSH tunnel to the server, and parse replies with a small hand-rolled JSON reader so the mod has no dependencies. On top of that:

- Copy string: fetch the save string and place it on the clipboard with `GUIUtility.systemCopyBuffer`.
- Paste: a paste command at a point, which calls `SpawnFromString(data, SaveMode.Base)` on the server.
- Replace, as above.
- Spawn with preview: a spawn command with the prefab hash, with a wire-box ghost at the target. Shift-click keeps placing. Gate the freecam while a text field has focus, or typing W, A, S, D into a search box flies the camera.
- Outline all: wire boxes for every entity within a radius (40 m), capped (250 boxes).

Camera, selection, gizmo, copy, paste and outline are verified live in VR. Spawn, replace and the part-picker are built, not run.

## Editing save strings beside the game

Save strings are best edited in a separate local tool built on [att-string-transcoder](https://github.com/mdingena/att-string-transcoder) by mdingena, running on the developer's machine. The design that keeps such a tool cheap to extend: the decoded prefab lives in one place, a session on the tool's own server, and every view (a form editor, a tree editor) is a stateless renderer that sends discrete operations to that one document. The views cannot diverge, and undo is a stack of full encode snapshots.

A useful preflight check proves the document round-trips byte-stable, that the root prefab is flagged spawnable, that no child is docked at an undeclared slot hash, and that liquids are sane (an alpha of 255 is a failure, because colour channels are 0 to 1 floats). Say its limit plainly: structure is all it can promise, and the in-game spawn is the only behaviour test.

Image previews come from community data. A catalog browser can load every prefab at boot (name, hash, spawnable flag, image, label, category, alias, slot reference) and filter on the client. Per-item thumbnails keyed `<hash>.png` can come from a community-maintained published item list, about 600 of them; prefabs with no photo fall back to a glyph by category. Annotated slot diagrams, one per prefab with named dock slots, show which coloured region of the model is which slot. A `spawnable` flag from a historical capture of the spawn list only means the prefab was seen there; the real authority is `CanBeSpawnedThroughCommand` on the running server. The [ATT Prefab Editor](https://github.com/calebv2/ATT-Prefab-Editor) kit credits Hazy's item list images and Ethyn's slot reference; check permission before you bundle those images in a fork. Editor tooling (see `launcher/editor-tooling.md`) covers save-string tooling.

> **Trap: The tunnel to the panel fails while a local tool runs**
>
> **Cause.** A local tool already holds the port on your machine that the tunnel wants for its local end, so `ssh -L 1767:127.0.0.1:1767 <SERVER_HOST>` cannot bind and the panel looks dead.
>
> **Rule.** Tunnel to a different local port (`ssh -L 18767:127.0.0.1:1767 <SERVER_HOST>`) or stop the local tool first. Never start a second instance of a tool on the port a running instance owns.
>
> **Check.** The tunnel command stays up and the panel answers on the new local port.

## The public kit

The [ATT Prefab Editor](https://github.com/calebv2/ATT-Prefab-Editor) kit packages this for self-hosted servers: `PrefabEditorCore.dll` (server), `PrefabEditor.dll` (client: the F1 freecam with part-picker, gizmo, copy, paste, replace and spawn with preview), a web panel on port 1766, a console on `127.0.0.1:1764` and a local save-string editor on 1767. It is pinned to game build `main-1.7.2.1.42203`, [MelonLoader](https://github.com/LavaGang/MelonLoader) 0.7.2 on the server and 0.7.3 on the client, and needs Node.js LTS. Its safety model: the panel has no login, binds 127.0.0.1 only, checks the Host header and accepts JSON only; whoever can read the console private key file is a server admin. Credits include [att-string-transcoder](https://github.com/mdingena/att-string-transcoder) and att-liquids (MIT, mdingena), [attprefabulator](https://github.com/edencomputing/attprefabulator), Hazy's item list images and Ethyn's slot reference.

The client badge means: `OFFLINE`, `GET <PanelUrl>/api/health` failed, so the Node panel is not running; `PANEL ONLY`, the panel is up but the console is unreachable.

Two lessons from server editor cores apply to any server mod.

> **Trap: Console auth rejected (unsupported alg 'HS256') every two seconds**
>
> **Cause.** An old console `AuthModule` that rejects anything not RS256, patched at bare priority with no postfix, runs after [TavernLib](https://github.com/ModdingTavern/TavernLib)'s prefix and overwrites its verdict, so the launcher's HS256 console token is refused and retried forever.
>
> **Rule.** Chain console auth: run at `Priority.First`, decline tokens that are not yours so the next handler can judge them, and use a postfix rather than overwriting someone else's verdict. See auth and tokens (see `integration/auth-and-tokens.md`).
>
> **Check.** With the launcher running, the server log shows no repeated auth rejections.

> **Trap: The server half boots inside the player's game**
>
> **Cause.** A host who plays on the same machine shares one `Mods` folder, and `ServerConsoleManager` exists in the client too. A server core can boot in the client and race the real server for `127.0.0.1:1764`. When the client wins, panel commands run in the player's game.
>
> **Rule.** Guard every server entry point on `/start_server` in `Environment.GetCommandLineArgs()`. `ApplicationManager.IsHeadless` is no guide, because the launcher can show a server's window.
>
> **Check.** Log which half booted, and see the server half only in the server's log.

A mod's source can be newer than its shipped DLL, so diff the shipped DLL before you patch from source.

## Editing a live world safely

Every rule above is reusable in any tool that changes a running world:

- Never mutate in place; spawn the new object first and destroy the old one last, so a bad input costs nothing.
- Expect a new entity id after any replace or paste, and re-resolve by position or by the reply's record. Entity ids also change on every server restart. See entities, prefabs and hashes (see `server/entities-and-prefabs.md`).
- Refuse players, held and docked items, mounted parts and designated boxes before doing anything.
- Make delete two-step.
- Cap input size and validate the save string's charset (digits, commas, pipes and whitespace, with at least one `|`).
- Bind every editing surface to loopback and reach it through a tunnel. Refuse to forward a non-loopback URL.
- Treat the console private key as an admin credential.
- Preview locally, send one command on release, and roll back on refusal.

## Dumping the runtime scene

Names of components, categories, effects and prefabs live as data in scene and asset files, which a decompile cannot see: a census found zero of six real asset-name bindings in the decompiled code. So those names can only be checked live, and a runtime dump turns each one into a regression check after a game update.

A dump that works on this game (research only):

- Walk every loaded scene plus the `DontDestroyOnLoad` pseudo-scene. Chunks stream in additively, so a walk of `GetActiveScene()` alone misses most of a world.
- Stream to disk as you go instead of building one huge string.
- Record component state: enabled, layer, tag, world position, and public members through depth- and cycle-guarded reflection.
- Use stable path strings, so two dumps across a game patch can be diffed, and emit JSON.
- Support a subtree dump from the picked object, and run it from a console with a headset on.

See runtime probes (see `setup/runtime-probes.md`).

## Previewing particle effects

An effects preview spawns a catalogued particle effect, either following the camera or locked in the world, with multipliers for scale, simulation speed, lifetime, size, emission rate and speed, and a colour picker. A recolour has to respawn the clone. Save a preset as one line per effect with every multiplier, so a look can be reproduced.

Effects found in memory come in two kinds: in-memory templates (assets) and live instances in the scene. For anything that will ship, prefer effects that appear in a scan of the world, because those are present in a normal session. A preview over the palm, recoloured live, is also how you tell whether a given flame is greyscale with a tint (recolourable) or a baked orange texture. All of this is built, not run. Procedural art and effects (see `client/procedural-art-and-vfx.md`) and liquids, drinks and buff visuals (see `systems/liquids-and-effects.md`) cover the effects themselves.

> **Rule: Strip a cloned effect before it wakes**
>
> A clone of a game prefab carries its scripts, colliders and network components. Activated as is, it can run game logic or collide with the world. Remove every behaviour, collider, rigidbody, joint, audio source and animator from the inactive clone, then activate it. The clone is then pure look and nothing is networked.

## What is proven

| Piece | State |
|---|---|
| Detached camera, selection, gizmo, copy, paste, outline | Verified live in VR |
| Spawn with preview, replace, part-picker | Built, not run |
| Reloading a string into a live entity | Research only |
| Runtime scene dump | Research only |
| Effects preview | Built, not run |
| Public kit | Released as [ATT Prefab Editor](https://github.com/calebv2/ATT-Prefab-Editor), source public |

## Related pages

- Save strings (see `systems/save-strings.md`)
- Spawning and save strings (see `server/spawning.md`)
- Web admin panels (see `integration/admin-panels.md`)
- Flatscreen play and the flycam (see `client/flatscreen-and-flycam.md`)


---

# Movement experiments: scale, swimming and solo play

File: `client/movement-experiments.md`

Techniques for changing player size, swimming, solo play and colour assistance from a client mod, and the traps behind each.

This page covers four ways to change the player's own experience from a client mod: making the player look tiny or giant, swimming in rivers instead of being teleported to the bank, playing alone in one process with no server box, and helping colour-blind players tell metals and liquids apart. Each one starts from a reasonable idea, runs into how the game actually works, and ends with a mechanism you can reuse. How far each fact is proven is stated with it.

One fact sits under all of them: movement on this game is client-authoritative. The client sends its own position, so what the local client does with its own body is what other players see. That is why a client-only mod can change how you move. It is also why a server cannot trust movement, which is a lesson for server trust (see `hosting/server-trust.md`). Measured speeds and the input channels are on VR input, hands and movement (see `client/vr-input-and-hands.md`).

## Player size

### The idea and the wall

The goal is a tiny or giant player that everyone else sees. The obvious route, scaling the player transform, is a dead end, and the reason is in the player prefab itself.

> **Dead end: Networked player scale**
>
> `VR Player Character New` (prefab 49582) carries four NetworkTransforms: Remote Head, both hands and Body. All four have `isIncludingScale=0`, decoded from the shipped asset file. The root has no NetworkTransform at all. The stock console's `wacky inputscale` is a no-op because the rig has no `InputScaler`, and `PlayerCharacter.ScaleChanged` is never raised. A client can scale itself locally and nobody else will see it. A true miniature would need every viewer modded plus a channel to carry the scale.

### Moving the head through Height Assist

Avatars are legless, so a head that sits low reads as a small player and a head that sits high reads as a giant. The game already moves the head for its accessibility Height Assist, whose vanilla `heights[]` are -0.5, -0.2, 0, 0.2 and 0.5 m. A mod can ride the same path:

```csharp
MethodInfo height = AccessTools.PropertyGetter(typeof(PlayerAdjustableHeightFixerSettings), "Height");
h.Patch(height, postfix: new HarmonyMethod(typeof(Patches).GetMethod("AddOffset", BindingFlags.Public | BindingFlags.Static)));
```

`PlayerAdjustableHeightFixerSettings.get_Height` has exactly one reader, `PlayerHeightFixer.OnPreCull`, so one postfix moves everything that depends on it. Workable offsets are about -1.15 m (tiny), -0.6 m (small), +0.7 m (tall) and +1.5 m (giant). Offsets that large need the local `PlayerHeightFixer` private `minHeight` and `maxHeight` widened from stock 0.5 and 2.5 to about 0.3 and 4 while the size is not normal. `ActualHeightFix` moves the hands as well (through the SteamVR and OpenXR `UpdatePosition` and `PlayerInput.PositionPostProcessor`).

The head leaves the client through its `copyTo` target, the Remote Head NetworkTransform, which is local position and allows up to about 10 m. So every viewer should see the offset head and hands, while the body keeps its real size. A natural home for the size choices is a nest on the quick access wheel (a Priority.Last postfix on `InitializeControllerExtension`, see quick access bubbles (see `client/quick-access-bubbles.md`)), with keys read through `Keyboard.current` for flatscreen.

This approach is built, not run. Not yet known: whether a vanilla client sees the tiny and giant offsets, whether a tiny body clips or jitters on terrain, and how it behaves on a flatscreen client.

### The unexplained true miniature

Players have reported a real miniature, with a tiny head and tiny hands, seen by everyone and able to move freely, appearing rarely after a teleport and cleared by a relog. Moving the head up and down cannot produce that. The cause is unknown. The current lead, unverified: on the teleport the player entity gets a scaled chunking parent (`NetworkEntity.ChunkingParent`, the `ChunkingParent` MonoBehaviour, `IsChunkingParentStatic`), so every client parents the rig under a scaled transform, and since the head and hand NetworkTransforms are local, the whole player shrinks. If you hunt this, start at `Chunk.SerializeChunkAndPosition` and whatever sets `ChunkingParent` on a player, and look for scaled pieces at the teleport target. See the chunk grid (see `server/chunks.md`).

> **Note: Mirroring a player's cosmetics onto another body, research only**
>
> `Player.Customization` (`PlayerCharacterCustomizationManager`) accepts many handlers. `Attach(PlayerCustomizationHandler)` on any body mirrors that player's live cosmetics onto it on that client. Candidate bodies are "Spectral Ghost" (57494, not command-spawnable) and "Fake Player combat_dummy" (45454). A body that follows a player would need a server half to spawn and move it, plus an attach on every viewer. Nothing was probed.

## Swimming instead of the bank teleport

### The idea

In the stock game, walking into deep water teleports you back to the bank. A client mod can let you swim instead, with arm strokes or a slow stick, and skip fall damage when you land in deep water.

### What the decompile settles

- **No server half is needed.** `SendToSafetyLocoAction.Begin` only teleports when `IsLocalPlayer`. Remote and server copies of a player have their CharacterController disabled, so they never trigger the river at all.
- **`SmoothLocomotion.MovementOverride` is a multicast.** It is a `Delegate.Combine` chain where every subscriber runs and the last subscriber's bool wins. The game's climber registers first. A swim delegate should return `climbing || swimming`, and a self-check should verify at runtime that it is last in the invocation list.
- **`TreatAsGrounded` only resets `fallFromHeight`.** That is enough, but prefix `TryApplyFallDamage` as well, to close a race between `FixedUpdate` and `Update` when landing deep.
- **The targets:** `DepthCheckLocoCheck.EnterDepth` and `LeaveDepth`, with private fields `shallowActions`, `deepActions`, `isRaycasting`, `raycastHeight`, `raycastMask`, `minDepth`, `heightModifierForDepth` and `teleportBlock`; `LocomotionModifier.check`, `currentPlayers`, `IsSafeInside` and `bounds`; `RiverCollision.locomotionModifier` and `spawned`.
- **The stroke model.** A linear thrust of `-delta * power` nets zero over any closed stroke, because the hand comes back. Drag thrust, `-power * speed * delta` (speed squared), does not, and a 0.3 m/s deadzone keeps hand jitter from propelling you.
- `GameSettings` is `[Obsolete]` and raises CS0618 at `/warn:4`, so a stick swim along the head direction is simpler than reading the game's turn settings.

### What the live water looks like

> **Trap: The rivers players swim in are not RiverCollision**
>
> **Cause.** Gating on `RiverCollision` is what the decompile suggests. A live census in the overworld showed the water players use is chunk-prefab water, `Chunk X-Y_prefab(Clone)/river_NN` and `/Pond`, each its own `LocomotionModifier` with the shared asset `'Depth Check'`. That asset has `isRaycasting=False`, so its surface is the top of the whole piece's bounds, which can be up to 17 m tall on a slope, with `heightModifierForDepth=0.75`. Only the forest scene's river (`4303 - Forest/River/Collision`) uses `'Depth Check (Raycast)'` (0.34, mask Water). The generated `RiverCollision` trigger boxes almost never fire in the rivers people swim in.
>
> **Rule.** Census the live objects before you gate on a type. Treat `RiverCollision` plus any modifier named river, pond or lake as swimmable, and read the local surface with `Collider.Raycast` downward on that modifier's own colliders.
>
> **Check.** An observe mode that lists every swimmable it found with its collider types, and changes nothing.

With that gate, swimming is verified live: no bank teleports, no errors, and a 6.9 m drop into deep water took no damage. A plain float is not smooth, though, for reasons that come from the water itself:

- The game's Deep line is the bounds top, so floating lifts the feet across it, and every Shallow event drops the player back under stock gravity. The swim then starts and stops over and over. Do not end the swim on a Deep to Shallow change while the body is still inside the modifier; end it only on leaving the modifier, and let another swimmable that holds the body take over.
- At waterfalls the convex hull top reads about 10 m above the feet, so there is no float. Where the hull reads more than 1.5 m above the head, fall back to the stock teleport, at entry or after 1 s.
- A player seated in VR has the head about 1.0 m above the feet, which puts the deep line at about 0.85 m. Test seated as well as standing.
- Reset any speed measuring window when the swim stops: a window that spans non-floating frames reports a swim speed far above the real one.

Every exit that would leave a player in deep water (mode off, drowned, downed, lost the river, repeated swim-step errors) should go through one path that restores the bank position saved at entry and calls `MoveToSafety`. A failed settings read should keep the current settings, because a half-saved file can otherwise drop the swim mid-river. The four fixes in the list and this exit path are built, not run. One assumption is still unverified: that the hands sit under `player.transform`, which the stroke maths relies on.

## Solo play in one process

### The idea

Playing alone normally means two game processes: a local dedicated server and a client joined to it. The game has a lighter option that Alta used for their own testing.

### The mechanism

`LocalTestGameMode : JoinServerGameModeBase` is both client and server in one process. It loads the scene, calls `ServerLifetimePipeline.AttemptToStartServer(access, 1757, isRunningLocally: true)`, connects to itself and spawns the player. It sets `NetworkSceneManager.IsLocalTest`, and more than 30 gameplay sites branch on that flag (carpentry, forging, crafting, alchemy, inventory), which is good evidence the studio played in it. The entry point is `GameModeManager.StartLocalTest(IServerAccess = null)`. The stock console has `game local-test`, but it needs the `debug_features` permission and is marked logged-in only, play only and not allowed remotely.

A client mod can start it, gated on a command-line flag of its own so it does nothing otherwise. Getting the player to spawn hits three traps in order:

> **Trap: Black screen at startup: the boot scene index**
>
> **Cause.** `StartLocalTest(null)` builds its access from `MenuSettings.LocalGameScene`, which is the index of the active scene, an editor convenience. At startup the active scene is the boot scene, so the lookup fails ("Failed to identify currently active scene"), returns -1, and `AltaSceneManager.LoadGameScene` throws IndexOutOfRange on `GameScenes[-1]`. The mode never starts.
>
> **Rule.** Pass an explicit `LocalGameServerAccess(0)` (0 is the main world), exactly what the game does for `/start_server -1`.
>
> **Check.** The log reaches "Started Local Server. Now starting client."

> **Trap: The server library's join filter runs on the client**
>
> **Cause.** [TavernLib](https://github.com/ModdingTavern/TavernLib)'s join filter and `PlayerLimitPatch` run in the client too, and call `GetService<TavernManager>()`, which is null unless `/start_server` was on the command line. The game reads `/start_server` only in `RunStartupActions`, so there is no way to set it later.
>
> **Rule.** Before starting, reflect into [TavernLib](https://github.com/ModdingTavern/TavernLib) and do what server mode does: `AddService<TavernManager>(new TavernManager())` and `Roles.Start()`. Pass `/launcherauth`, or the manager starts its own auth service. Refuse to start if the server settings have `community_listed` true, because the manager would start a public listing. Postfix `ServerPlayerConnectionHandlerOld.InitializeConnection` to re-set the vanilla `CheckApproved` handler while `IsLocalTest`.
>
> **Check.** The log shows the manager loaded with listing inactive and roles read.

> **Trap: User provided invalid token on the self-join**
>
> **Cause.** That message lives only in vanilla `CheckIfPlayerIsAllowed`, the path that wants an Alta API token. `CheckApproved` takes the community path only when `ServerInfo.Identifier == -1`, but inside Local Test the server-side info reports id 0, not -1.
>
> **Rule.** Prefix `ServerPlayerConnectionHandlerOld.CheckIfPlayerIsAllowed` and, while `NetworkSceneManager.IsLocalTest`, set `__result` to a reflected call of `CheckIfPlayerIsAllowedCustom` with the same arguments, then skip the original. Keep the solo server loopback only: with this check in place, anyone who can reach port 1757 joins the solo world.
>
> **Check.** The log shows "Mode 'LocalTestGameMode' started" and the player object spawning.

With all three handled, the spawn is verified live in VR: the player spawns and can play, and on quit the in-process server writes the world save, so the world does persist. Player saving is not proven: `Save\Players` stayed empty. Also not checked: relaunch persistence, the 6 minute autosave and station use. Errors seen while playing this way: a `HeatPoint.OnChanged` NRE near a landmark unload, `LocomotionController` NREs and "Unsupported message type: 35". Server mods that pick their half from `/start_server` stay in client mode in solo, and all server work joins the VR main thread.

A launcher button for solo play fits the [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) 1.8.5 action row through `client.core.addon_hooks.register_launcher_action(key, label, callback)`, verified live. One addon trap: at the hook point (`_finish_dark_window`) the window is withdrawn and `geometry()` reads 1x1, so size the window from `window.minsize()`. See writing a launcher addon (see `launcher/writing-addons.md`).

> **Quest: No solo on Quest**
>
> The Quest IL2CPP build has no `LocalTestGameMode`, no `ServerHostingGameMode` and no `ServerPlayerConnectionHandlerOld` (it has a newer `ServerPlayerConnectionHandler`). Only the `game local-test` command's state machines and `ServerLifetimePipeline` survive. Solo on a headset would mean rebuilding Local Test in an IL2CPP mod within Quest's performance budget. See the Quest build (see `quest/the-quest-build.md`).

## Colour assistance for metals and liquids

### The idea

Several metals and many liquids in the game are told apart only by colour. A client-only mod can give each metal a distinct colour, shift liquid colours for colour-blind players, and label the held item, on any server. It is not movement, but it is the same kind of experiment: changing only what the local player perceives. Everything in this section is built, not run, except where a fact is stated as read from the game.

### Metals

Metals are keyed by `PhysicalMaterial` hash: Iron 1, Silver 28618, Gold 56394, Copper 20186, Red Iron 31468, White Gold 24028, Mythril 31174, Evinon 31502, Orchi 16222, Carsi 24094, Darksteel 55232. Every ingot except Darksteel has a `PhysicalMaterialPart`. Each metal has its own `<Metal>NonForging` material (shader `MetalNonForging`, with `_ColorA` and `_ColorB`, not atlased), plus `Custom/Metal` and a `<..> Static` material (`StaticMetal`). Recolour these shared materials and keep a restore log. A palette can be searched so every pair is at least 0.22 apart under normal, deuteranopia, protanopia and tritanopia simulation; the plain Okabe-Ito palette only reached 0.05. See smelting, moulds and metals (see `systems/smelting-and-metals.md`).

### Liquids

A Harmony postfix on `LiquidData.get_TintedLiquidColor` shifts the colour by type. The getter is 23 bytes of IL, over Mono's 20-byte inlining limit, so the patch is reliable; count the calls in a report, so an inlined getter would show 0. A usable error shift per type is deutan (1,0,1 | 1,0,1), protan (1,0,0 | 1,0,0) and tritan (.7,0,1 | 1,.7,1), applied after clamping the simulated colour. Fidaner's correction matrix was tried and made protan red and green worse. Live liquids refresh through the protected `LiquidSurfaceVisual.SetMaterialsAcordingToLiquid` (the spelling is the game's). Potion visuals reuse stew `LiquidVisualData`, so both change together. See liquids, drinks and buff visuals (see `systems/liquids-and-effects.md`).

### Labels

A `TextMesh` above the held `Pickup` can show the item name, its metal (`PhysicalMaterialPart.PhysicalMaterial.name`) and its liquid (`LiquidContent.Liquid.name`). The local held item is `PlayerController.Current.Left/RightController.Interactor.InteractingWith as Pickup`. See HUD, map overlays and nameplates (see `client/hud-and-overlays.md`).

> **Rule: Assistance never makes anything glow**
>
> A client mod that raises brightness or adds glow is a visibility advantage over other players. Change hue and add labels, and never raise emission or brightness above stock.

Keep the settings in MelonPreferences, so a settings board in the headset, such as the one on the [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) main menu, can toggle them.

## What to reuse

- Find the single reader of a value (`get_Height` has one) and patch that, rather than every consumer.
- Before trusting a network effect, read the NetworkTransform flags on the prefab. Scale is not sent.
- On a multicast delegate, the last subscriber wins: register last and check it at runtime.
- Census the live scene before gating on a type the decompile suggests.
- Route every failure exit through one safe-state function.
- Give a mod an observe mode that changes nothing, and run it first.
- A one-process host and play mode exists in the game; the hard part is the community server library's assumptions, not the game.

## Related pages

- VR input, hands and movement (see `client/vr-input-and-hands.md`)
- Harmony patterns that work (see `client/harmony-patterns.md`)
- Client mods and VR traps (see `traps/client-mods-and-vr.md`)
- Client dead ends (see `traps/dead-ends/client.md`)

