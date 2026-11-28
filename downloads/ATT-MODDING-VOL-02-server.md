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

This file is volume 2 of 13: Server mods. Links written as (see `path`) name a handbook page. A page that is not in this file is in one of the other volumes:

- `ATT-MODDING-VOL-01-start-setup.md`: Getting started and setting up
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

# Server mods

File: `server/index.md`

The authoritative side: TavernLib, the console, players, entities, items and the world.

The dedicated server is the authority for items, stats, spawns and persistence. If a feature has to be true for every player, or has to survive a restart, it belongs here. Every community server runs [TavernLib](https://github.com/ModdingTavern/TavernLib), so a server mod can rely on it. TavernLib (see `server/tavernlib.md`) says what it gives a mod and what changed between versions.

The section runs in four parts.

**The console.** A server mod's public face is its console commands. Read Anatomy of a server mod (see `server/server-mod-anatomy.md`), then Modules and console commands (see `server/modules-and-commands.md`), The console argument binder (see `server/console-binder.md`) and The result envelope (see `server/result-envelope.md`). The binder and the envelope are where most silent failures start. The stock command catalogue (see `server/command-catalogue.md`) lists what a stock server already exposes.

**Players.** Who a player is, which identity fields a mod may believe, roles, and every way to put words in front of someone.

**The world.** Entities and prefab hashes, spawning from save strings, the chunk grid, items and containers, the three spellings of an item name, and the stat model.

**Shipping it.** Custom network messages, mods with a client half, config that can change a default on servers that already exist, and destructive features that ship with a dry run first. The section ends with how to organise a server mod that has grown large.


---

# TavernLib

File: `server/tavernlib.md`

The library every community server runs, what it gives a mod and what changed between versions.

[TavernLib](https://github.com/ModdingTavern/TavernLib) is the community library that keeps A Township Tale playable after the official backend shut down. It replaces the dead Alta services a server needs: account auth, identities and roles, the join filter, the console token, the community server listing, offline cosmetics and scene selection. It also restores the `player` and `chunks` console modules the shipped game no longer has. Read this page before you write any server mod, because everything your mod does runs on top of it.

## What it is

[TavernLib](https://github.com/ModdingTavern/TavernLib) is a [MelonLoader](https://github.com/LavaGang/MelonLoader) **plugin**, not a mod: `public class Tavern : MelonPlugin`, loaded from the game's `Plugins\TavernLib.dll`. The same DLL runs on the dedicated server and on every client started by [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher). It is maintained by the ModdingTavern team (its `MelonInfo` author is "Tavern Team"), with outside contributions from several modders including Shadow.

It ships inside the launcher. The launcher's `Patch\` folder carries `TavernLib.dll` next to `themoddingtavern.dll`, the launcher's replacement `Root.Township.dll` (the "core patch"). So the game assembly a [TavernLib](https://github.com/ModdingTavern/TavernLib) server runs is the launcher's patched one, not the stock assembly [TavernLib](https://github.com/ModdingTavern/TavernLib) compiles against. That matters when a command exists in one and not the other: `wacky destroy-free`, for example, is absent from the stock `Root.Township.dll` and present in the patched one. Check which assembly a server actually runs before you rely on a game member.

> **Rule: Every server runs TavernLib. Do not write fallbacks for a server without it.**
>
> No community server runs without [TavernLib](https://github.com/ModdingTavern/TavernLib): without it there is no working auth, no console token and no join filter. Its commands (`player list-detailed`, `player set-stat`, `player modify-stat`, the whole `player` module) are the baseline every mod and tool may assume. Code paths for a TavernLib-less server are dead weight that nobody tests.

[TavernLib](https://github.com/ModdingTavern/TavernLib) itself is written in modern C# (primary constructors, collection expressions, file-scoped namespaces) and builds with the VS 2022 toolchain against a publicized game assembly. Its `AssemblyVersion` stays `1.0.0.0`; the real version is the `MelonInfo` string and the `Tavern.Version` constant. Your own mod does not have to match its language level. See the PC build environment (see `setup/pc-environment.md`).

To build [TavernLib](https://github.com/ModdingTavern/TavernLib) itself (verified): its csproj asks for `LangVersion` 14, but it builds with the VS 2022 MSBuild and `-p:LangVersion=13` after a solution-level restore, `msbuild ATTModding.sln -t:Restore -p:RestorePackagesConfig=true` (packages.config, about 20 packages). `Dependencies/` holds the game DLLs upstream tracks and `Generated/Root.Township-publicized.dll` is the publicized game assembly.

## Versions and what each added

Version strings are inconsistent in old tags: v1.2 and v1.3 still say `"0.0.1"` in `MelonInfo`, v1.4 says `v1.4.0`, and v1.5.0 has `MelonInfo` `v1.4.2` but `Tavern.Version = "1.5.0"`. From 1.5.2 on, both match.

| Version | What it added |
|---|---|
| `Release` | First cut: cosmetics patches and offline API shims. |
| v1.2 | Launch-argument dev join (`/join_local_server`, `/dev_server_ip`, `/dev_server_port`), a first security patch, community listing POST and DELETE on shutdown. Config was a YAML `server-config.yaml`. |
| v1.3 | Real account auth on TCP 1762 (`AuthManager`), JSON configs in `%APPDATA%\TheModdingTavern\` (YAML removed), `/launcherauth` so the launcher can own auth, a per-IP account limit, port assignment in `tavern_server.json`, `DocumentModule`, listing token autogeneration. The game-port join gate `FilterInvalidTokens` appears. |
| v1.4 | Three of Alta's command modules ported in (`player`, `chunks`, `document`), the `SelectionFix` hook, `CancelRouteCommand`, the TCP remote console on 1758 closed, the console permission bypass, the headless console token (`console_token.txt`). |
| v1.4.1 | `PlayerJoined` and `PlayerLeft` console events fixed, JWTs trimmed. |
| v1.4.2 | A forward proxy (`WindowsProxy.cs`). |
| v1.5.0 / v1.5.1 | Same commit. `TavernModAttribute` and `ModSide`, users.json `roles` (`owner`, `moderator`, `fly`) with the fly-mode gate, a server settings board for moderators (message 32), user lookup helpers (`GetUser`, `TryGetUser`), headless whitelist applications, a `region` tag, the quest scene in the ping reply. A later fix ("fix KCP errors for new joiners") landed between 1.5.1 and 1.5.2. |
| v1.5.2 | Security fixes: a config that reads as null becomes an empty config instead of throwing, a join is refused while the users.json token is blank, blacklist names compare case-insensitively, the IP-limit count is fixed. Also the `garbage_collection_timer` setting and `LogArchiver`. |
| v1.5.3 | `quest_scene` and `tutorial_scene` options, the public roles API `TavernLib.ModdingApi.Roles` ([TavernLib roles API](https://github.com/ModdingTavern/TavernLib), by Shadow), tutorial scene restore, `ServerBackup`. |
| 1.5.4 | A `/questScene` server adds the Quest flag (value 2) to `GameServerInfo.Target`, which makes it a game "simple server" (by CG-Nik). Released as `v1.5.4-preview1`; the source of the change is on the `1.5.4` branch. |

Launcher pairing: [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) 1.8.1 shipped [TavernLib](https://github.com/ModdingTavern/TavernLib) v1.3, 1.8.2 shipped v1.4.1, 1.8.3 shipped v1.5.1, 1.8.4 shipped v1.5.2 and 1.8.5 shipped v1.5.3. The 1.8.3 and 1.8.5 pairings come from deploy stamps, not release pages. Launcher versions and what broke (see `launcher/launcher-versions.md`) has the compatibility story from the launcher side.

The v1.3 auth is verified live on a hosted server; the 1.5.x stack is verified on a local test server; the 1.5.4 simple-server effects are partly verified live.

## Boot sequence

Stock 1.5.4 overrides three [MelonLoader](https://github.com/LavaGang/MelonLoader) hooks. Because it is a plugin, all of this happens before any MelonMod exists.

1. `OnEarlyInitializeMelon()` stores the logger and calls `SetupServices()`:
    - With the `/debug_helper` argument it adds a `DebugHelper` service that forwards the game's NLog lines (Trace included) into the [MelonLoader](https://github.com/LavaGang/MelonLoader) log.
    - On a server only (`/start_server` on the command line) it logs "Booting [TavernLib](https://github.com/ModdingTavern/TavernLib) in server mode". Unless `/launcherauth` is set it writes the console token if missing (`TeenyPatches.EnsureConsoleToken()`) and starts the log archive timer (first run after 10 s, then every 60 s). Then it adds `TavernManager`, which reads every config file in its constructor, starts `Roles`, and, unless `/launcherauth`, starts `ServerBackup` (launcher-run servers are backed up by the launcher).
    - On both sides it adds `EntranceMessageHandler`.
    - Any exception logs "Error when setting up base [TavernLib](https://github.com/ModdingTavern/TavernLib) services!!!!!" and rethrows.
2. `OnInitializeMelon()` calls `Alta.Console.CommandService.CommandCollection.Collect(Assembly.GetExecutingAssembly())`, which registers [TavernLib](https://github.com/ModdingTavern/TavernLib)'s `player`, `chunks` and `document` modules.
3. `OnLateInitializeMelon()` installs the `SelectionFix`: a MonoMod `Hook` (not Harmony, which did not work there) on `SelectionCommandModule.FindObjects`.

Every other [TavernLib](https://github.com/ModdingTavern/TavernLib) patch is a class-level `[HarmonyPatch]`, applied when the plugin loads.

> **Dead end: Repairing TavernLib's first config read from a mod**
>
> `TavernManager` reads all config files at `OnEarlyInitializeMelon`, before any MelonMod is loaded, so no mod can patch that read. A mod can only repair state afterwards, by reflection, once it boots. Patching `ServerConfigFile<T>.ReadFromFile` instead is worse: see the generic-class trap below.

## The public modding API

[TavernLib](https://github.com/ModdingTavern/TavernLib) has no SDK. This is everything a mod can reach without reflection in stock 1.5.x.

### Roles (1.5.3 and later)

```csharp
public sealed class RolesChange(string username, IReadOnlyList<string> oldRoles, IReadOnlyList<string> newRoles)
    { string Username; IReadOnlyList<string> OldRoles; IReadOnlyList<string> NewRoles; }

public static class Roles
{
    public static readonly TavernEvents.TavernEvent<RolesChange> RolesChanged;
    public static bool HasRole(Connection connection, string role);
    public static IReadOnlyList<string> GetRoles(Connection connection);
    public static IReadOnlyList<string> GetRoles(string username);
}
```

`TavernLib.ModdingApi.Roles` keeps its own immutable snapshot (a case-insensitive dictionary of username to role list) and never touches `UserConfig.LastRead`, which the 1762 auth mutates on pool threads. It polls the modification time of `users.json` once a second from `MelonEvents.OnUpdate`, reloads only after the timestamp has held still for one tick, keeps the old copy and warns once when the file is broken, and diffs by role set so a rewrite that changes nothing stays silent. On a real change it re-sends message 32 to every online connection with that username, then raises `RolesChanged` on the main thread; a throwing handler is caught and logged. `HasRole` is case-insensitive and `GetRoles(Connection)` keys on `connection.UserInfo.Username`.

It runs on the server only. On a client the dictionary is empty. Verified on a local test server: a `[] -> [fly]` change reached the client 12 ms after the reload, and a broken file warned once and kept the old roles. How to use it from a mod is on roles and permissions (see `server/roles-and-permissions.md`).

### TavernModAttribute (1.5.0 and later)

```csharp
public enum ModSide { None, Server, Client, Both }

[AttributeUsage(AttributeTargets.Class, Inherited = false)]
public class TavernModAttribute(ModSide side) : Attribute { public ModSide Side { get; } }

public static class TavernMelonBaseExtension { public static ModSide GetModSide(this MelonBase melonMod); }
```

Put `[TavernMod(ModSide.Server)]` on your MelonMod class to declare its side. `GetModSide()` answers `None` when the attribute is absent. Nothing inside [TavernLib](https://github.com/ModdingTavern/TavernLib) reads it; we assume it exists for the launcher or other tools.

### TavernEvents

```csharp
public static class TavernEvents
{
    public static readonly TavernEvent<ISocket> SocketCreated;
    public sealed class TavernEvent<T>
    {
        public void Subscribe(Action<T> handler);
        public void Unsubscribe(Action<T> handler);
    }
}
```

`SocketCreated` fires from a postfix on the `Alta.Networking.Socket` constructor and passes `Socket.Current` (a cleanup note upstream says it should pass the new socket). Subscribe to it to hook `socket.ConnectionCreated` and set your own message handlers per connection, which is exactly what [TavernLib](https://github.com/ModdingTavern/TavernLib)'s `EntranceMessageHandler` does. See custom network messages (see `server/custom-messages.md`).

`TavernEvents.SocketCreated` and `Roles.RolesChanged` are the only events [TavernLib](https://github.com/ModdingTavern/TavernLib) owns.

### TavernServices and TavernManager

```csharp
public interface IService { }
public static class TavernServices
{
    public static void AddService<T>(T instance) where T : IService;
    public static T GetService<T>() where T : class, IService;
}
```

A service locator keyed by `typeof(T)`. A second `AddService` for the same type only warns. `GetService` logs an error and returns null when the service is missing, so on every healthy client you will see `[TavernLib] ERROR ... Service of type TavernManager was not found!`: that line is normal noise, not a fault. The backing dictionary is the private static `ServiceEntries`; a mod can reach [TavernLib](https://github.com/ModdingTavern/TavernLib)'s config instances by reflecting that field.

`TavernLib.Backend.Api.TavernManager` is the server-only service that owns the config files:

| Member | What it holds |
|---|---|
| `UserConfig` (`UserConfigFile`) | `users.json` |
| `ServerConfig` (`ServerSettingsConfig`) | `server_settings.json` |
| `TavernConfig` (`TavernServerConfig`) | `tavern_server.json` |
| `WhitelistRequests` (`WhitelistRequestsConfigFile`) | `whitelist_requests.json` |
| `AuthManager` (internal) | null under `/launcherauth` |
| `ListingController` (internal) | null unless `community_listed` |

At boot it logs `Listing Is Active: <bool>, Managing Auth: <bool>`, which is a useful health line.

That line does not prove the server is listed. In stock [TavernLib](https://github.com/ModdingTavern/TavernLib), `ServerListingController.HeartbeatAsync` logs `Error when publishing data to api!` and rethrows when the first listing ping fails (its HTTP client times out after 6 s), and never reaches its heartbeat loop, so a server that booted while the community list was unreachable stays unlisted until it restarts. The list also answers HTTP 429 to a new listing token from a host that already runs many servers, and [TavernLib](https://github.com/ModdingTavern/TavernLib) does not log the reply. See the forest case study (see `quest/forest-and-overworld.md`) for the headset side.

### Other public pieces

- `TavernLib.Backend.EntranceMessageHandler` (both sides): on a client it handles message 32 on each new connection and fills `public UserConfig.User LocalUser` with the roles the server sent. A client mod can read `TavernServices.GetService<EntranceMessageHandler>().LocalUser.Roles` or `.IsModerator`.
- `TavernLib.TavernDirectories`: static paths `AppData`, `ATTSave` (`%APPDATA%\A Township Tale`), `ModdingTavern` (`%APPDATA%\TheModdingTavern`), `ServerSettings`, `Users`, `WhitelistRequests`, `TavernServer`, plus `Blacklist` and `Whitelist`, which name files that are never read.
- `TavernLib.TavernArgs`: `DontManageAuth = "/launcherauth"`, `JoinLocalServer = "/join_local_server"`, `DevServerIp = "/dev_server_ip"`, `DevServerPort = "/dev_server_port"`, `QuestScene = "/questScene"`, `TutorialScene = "/tutorialScene"`.
- `TavernLib.Backend.BackendUtils`: `HashDigest(string)` and `TokenUrlSafe(int nbytes = 32)` (URL-safe base64, no padding).
- `TavernLib.Backend.TavernMessages`: `ReceiveRoles = 32`, `ReceiveSceneIndex = 33`. 33 is unused; treat it as reserved. Message 32 is an `int` count followed by that many strings (the role names), written with `stream.SerializeInteger` and `SerializeString` and sent with `connection.Send(null, (MessageType)32, ...)`; `ServerSettingsRolePatch.SendRolesToUser`, a postfix on `Player.InitializePlayerOnServer`, sends it to every joining player. Both are in the message number registry (see `reference/message-numbers.md`).

`TavernLogger` and most patch classes are public but are internals, not an API.

## Config files

All live in `%APPDATA%\TheModdingTavern\` and are JSON read through `ServerConfigFile<T>`, which exposes `LastRead`, `ReadFromFile()` (a missing file is written with defaults) and `WriteToFile()`. All model setters are private, so a mod cannot change settings through the model. The keys and safe-editing procedure are covered on the join path and server config (see `hosting/join-path-and-config.md`); the points a modder needs are these.

- `users.json` holds `users` keyed by the **lower-cased** username, each with `user_id`, `token` and `roles`, plus `whitelist` and `blacklist` blocks with `usernames`, `ips` and `user_ids`. `UserConfig.User` has `HasRole(string)` (case-insensitive), `IsModerator` (role `moderator` or `owner`) and `CanEnterFlyMode` (`IsModerator` or role `fly`). `UserConfigFile` has `GetUser(string)`, `GetUser(int)`, `TryGetUser(string, out User)` and `TryGetUser(int, out User)`.
- The `user_id` is an index, not a credential; the `token` is the secret.
- On a server run by [the Server launcher](https://github.com/ModdingTavern/TavernLauncher), the launcher owns these files and [TavernLib](https://github.com/ModdingTavern/TavernLib) only reads them. Headless [TavernLib](https://github.com/ModdingTavern/TavernLib) writes `users.json` itself whenever it runs auth.
- In v1.3, `ServerConfigFile` did not create its parent folder: a missing `TheModdingTavern` folder made [TavernLib](https://github.com/ModdingTavern/TavernLib) throw at boot.

## How a join is authenticated

There are two layers, and a mod that cares about identity needs to know both. The host's view of the path, with every refusal a player can meet, is on the join path and server config (see `hosting/join-path-and-config.md`).

**Layer 1, the 1762 pre-flight.** A TCP JSON service (`AuthManager`, headless only; on launcher-run servers the launcher's own auth service listens on 1762 and [TavernLib](https://github.com/ModdingTavern/TavernLib)'s stays off because of `/launcherauth`). It answers a `ping` with the server name, whether a password is needed, whether a whitelist is on and the game port (hardcoded 1757), and it signs players in: a new name is registered in `users.json`, and a known name must be the account that registered it. The reply carries the `user_id` and whether the quest or tutorial scene is required.

The launcher then starts the game with `/join_local_server /dev_server_ip <ip> /dev_server_port <port>` and the player's login for that server. Verified live.

**Layer 2, the game port.** [TavernLib](https://github.com/ModdingTavern/TavernLib)'s `PlayerJoinFilter`, a prefix on `ServerPlayerConnectionHandlerOld.InitializeConnection`, replaces the `RequestJoin` handler. It refuses a `PlayerMode` of `Fly`, `AutoCam` or `Unassigned` unless the user has `CanEnterFlyMode` ("Bizarre mode detected."), and it refuses a join whose account does not match `users.json` ("Data mismatch or account not found"). The game's own join checks run after it: `CheckApproved`, and `CheckIfPlayerIsAllowedCustom`, which [TavernLib](https://github.com/ModdingTavern/TavernLib) also prefixes to build the join result.

Every game-side refusal is sent with result code 33 (`JoinAccepted`). The client shows "Successfully connected to server." about every 5 seconds and retries up to 24 times; the real reason is only in the client and server logs. This comes from reading the decompile; see join triage (see `hosting/join-triage.md`).

> **Trap: Stock TavernLib does not check that a join's id belongs to its token**
>
> **Cause.** Stock 1.5.x does not check that a join's id belongs to its token, so a modified client could play under another account.
>
> **Rule.** Run a join guard set to refuse, for example the join guard of [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) with `joinguard_mode=refuse`. In your own mod, trust only `connection.UserInfo.Username` and map it to the `users.json` `user_id` yourself, and read identity from the login connection, not from the player object.
>
> **Check.** The details are on players and identity (see `server/players-and-identity.md`).

Member status (the nameboard shield) is not checked against anything on stock. Never key powers on `MemberStatus`. [TavernLib](https://github.com/ModdingTavern/TavernLib)'s `users.json` roles never reach it on stock; they go only to [TavernLib](https://github.com/ModdingTavern/TavernLib)'s own client through message 32.

## Hooks and patches a mod should know about

- **Console events.** `ConsoleEventsPatch` makes the game's declared but never-fired `ConsoleEvents.PlayerJoined` (postfix on `Player.InitializePlayerOnServer`) and `ConsoleEvents.PlayerLeft` (via `ServerPlayerConnectionHandlerOld.UserLeft`) fire. It is in the 1.5.x source and DLLs, and the public console libraries received both events live from a stock 1.5.2 server; 1.5.0 and 1.5.1 were not checked, and the 1.4.x DLL bundled with launcher 1.8.2 lacked the patch. On any other build, check with a live subscription before you depend on them; see the event feed (see `integration/event-feed.md`).
- **Message type widening.** `MessageExpanderPatch` replaces `MessageProcessor.ProcessSingleMessageFromData` and `OutgoingPacketManager.StartSerialize` to widen the message type field from the vanilla 5 bits (0 to 31) to 8 bits (0 to 255), on the server and every launcher client. This is what lets mods use numbers above 31. Both ends must carry it: a client without it cannot finish a join on a [TavernLib](https://github.com/ModdingTavern/TavernLib) server, because its `RequestJoin` is read as type 79. See custom network messages (see `server/custom-messages.md`).
- **Player limit.** `PlayerLimitPatch` makes the `ServerHandler.PlayerLimit` getter return `max_players`, lifting the game's simple-server cap of 8. The number is not enforced at the join, so do not rely on it as a hard cap.
- **Scene selection.** `/tutorialScene` forces scene 1 and `/questScene` scene 4 (tutorial wins). From 1.5.4, scene 4 also sets the Quest target, so the server becomes a game simple server: smelter gems ungated, cave trials gone, PC-only loot skipped, creature populations halved, and `[NonSimpleServer("debug_features")]` commands need that policy on the caller. Content mods that depend on those must check `NetworkSceneManager.Current.IsSimpleServer`. See worlds and scenes (see `systems/worlds-and-scenes.md`).
- **Others.** `GarbageCollectIntervalPatch` (applies `garbage_collection_timer`), offline cosmetics shims, `ApiAccess.IsConnectedToInternetInternal` forced true, and the leave orb quitting the game. The version gate is not one of them: on Windows the game itself binds `IValidVersionService` to `Alta.Platform.Fakes.FakeValidVersionService`, whose `IsVersionValid` always passes, so the gate never blocks a PC join (read from the game's assemblies; [TavernLib](https://github.com/ModdingTavern/TavernLib) has no patch on it).
- **Patch targets, for when you need to patch next to them.** The scene override is `SceneIndexPatches.OverrideSceneIndex`, a postfix on the `JoinedServerGameMode(GameServerInfo)` constructor, plus `TeenyPatches.LocalGameServerInfo_Postfix` on `MenuSettings.LocalGameServerInfo`; from 1.5.4, scene 4 sets `Target |= 2` (`GameServerInfo.Target` is an `int`; 2 is `PlatformTarget.Quest`), so `NetworkScene.InitializeAsServer` marks the server `IsSimpleServer`, and clients never get that flag. `GarbageCollectIntervalPatch` is a prefix on `GarbageCollectTimer.Start`. On a simple server, `LootHelper.Spawn` skips any item with `Item.IsDisabledOnSimpleServer` (read from the decompile). The listing controller sends its DELETE (with the listing token) from a handler on `Application.wantsToQuit`.

## Console access

The game's admin console on a [TavernLib](https://github.com/ModdingTavern/TavernLib) server is its own WebSocket on port 1760. [TavernLib](https://github.com/ModdingTavern/TavernLib) closes the TCP remote console on 1758 (`CommandSecurityPatches.InstantCloseRemoteConsole`). The REST `/console` rides the 1761 HTTP server next to `/cache`. Logins use `console_token.txt`, an HS256 JWT signed with `server_secret.key` (32 bytes, hex) whose claims include `UserId "0"`, `Username "Server"`, a `Policy` that includes `server_owner` and `debug_features`, and `exp` 9999999999. Stock headless [TavernLib](https://github.com/ModdingTavern/TavernLib) writes it only when one of the two files is missing; [the Server launcher](https://github.com/ModdingTavern/TavernLauncher) rewrites it on every start.

The stock login check, which also gates the REST `/console`, requires a `server_owner` policy and a valid signature. Treat every issued token as permanent: the only way to revoke one on stock is a new `server_secret.key`. An unreadable `server_secret.key` is silently replaced, which locks every console client out with nothing in the log. Back the secret up, keep 1760 off the internet, and never treat the stock check as more than "holds the owner token".

There is no per-command permission on the stock console: any valid console token can run anything, including `save full-wipe`. The game's own gates (`[DevOnly]`, `[LoggedInOnly]`, `[WithPermissionOnly]`, `[GroupPermission]`, `[WithGroupPermissionsOnly]`) consult Alta's dead identity service, and [TavernLib](https://github.com/ModdingTavern/TavernLib)'s `SortPermissions` patch answers `GroupPermissions.Console` for the logged-in user. Its `CancelRouteCommand` blocks every client `CommandSync.RouteCommand`; it guards nothing, but it does break in-VR command boards. The transports are on reaching the console (see `integration/console-transports.md`) and the token model on auth and tokens (see `integration/auth-and-tokens.md`).

[TavernLib](https://github.com/ModdingTavern/TavernLib) adds no command API of its own. It declares its modules with the game's `Alta.Console` attributes like any mod; see modules and console commands (see `server/modules-and-commands.md`) and the stock command catalogue (see `server/command-catalogue.md`).

## Traps specific to TavernLib

> **Trap: Every join dies with a NullReferenceException in CheckIfPermitted after you patch the config reader**
>
> **Cause.** Mono shares one native body across reference-type instantiations of a generic class. Three postfixes on `ServerConfigFile<T>.ReadFromFile` for three `T` landed on one body, and the users read stored a `TavernServer` object. Verified live failure on [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.1.
>
> **Rule.** Never Harmony-patch a method on a generic class under Mono. Call such methods by reflection.
>
> **Check.** `Harmony.GetPatchInfo` on the method; if you see several patches meant for different closed types, they share one body.

> **Trap: The server boots with 0 accounts and returning players get colliding ids**
>
> **Cause.** From 1.5.2 to 1.5.4, `LastRead = result ?? new T()` turns an empty or half-written file into an empty config, writes are a plain non-atomic `File.WriteAllText`, and nothing locks the 1762 pool threads against the main-thread join filter. Up to 1.5.1 a null config made every join throw instead.
>
> **Rule.** Key any repair on empty file text or a shrinking account count, never on a null `LastRead`. Never substitute an empty user list. Keep backups that never shrink. Never delete `users.json` entries on stock: a new player can inherit a deleted player's id and save.
>
> **Check.** Compare the account count at boot with your last backup.

> **Trap: A ban or the whitelist does not stop a registered player**
>
> **Cause.** On stock, bans and the whitelist exist only on the 1762 pre-flight, not on the game port. `whitelist_enabled` is ignored: the whitelist is on exactly when one of its lists is non-empty, whitelist names compare case-sensitively, `user_ids` are never read and an IP entry admits any name.
>
> **Rule.** A ban that must hold needs a game-port check: the overhaul below, or a mod that refuses in the join filter.
>
> **Check.** Ban a test account and confirm the game port refuses it, not only the 1762 pre-flight.

> **Trap: Hiding the settings board is not a permission check**
>
> **Cause.** On stock, [TavernLib](https://github.com/ModdingTavern/TavernLib)'s moderator role only hides the settings board on the client. The server itself does not check who sent a settings change.
>
> **Rule.** Run a server-side check that tests the role on the login connection. The [TavernLib overhaul](https://github.com/ModdingTavern/TavernLib) and [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) make it; in your own mod it is a postfix on `ServerSettingsSync.IsServerSyncPermitted` (see roles and permissions (see `server/roles-and-permissions.md`)).
>
> **Check.** With the check in place, a settings change from an account with no role is refused and the setting reads back unchanged.

> **Trap: The first person to type a name gets its roles**
>
> **Cause.** A `users.json` entry made by hand, or one whose token was blanked, does not belong to the player who owns the name. Depending on the [TavernLib](https://github.com/ModdingTavern/TavernLib) version, the entry and its roles end up in the wrong hands, or the name is locked out.
>
> **Rule.** Never hand-create an entry or blank a token to pre-grant a role. Grant roles to an entry that already has a token.
>
> **Check.** Read the entry after the player's first join and confirm the token is theirs.

> **Dead end: Editing TavernLib's live config objects from a mod**
>
> Mutating `UserConfig.LastRead.Whitelist.Usernames` in place loses the change: a concurrent join swaps `LastRead` between your mutation and the write, so the verb reports success and nothing reaches disk, and `CheckIfPermitted` enumerates the live list without a lock. A mod-side lock cannot help either, because [TavernLib](https://github.com/ModdingTavern/TavernLib)'s own users.json read and write span awaits on different threads. Build a new list and assign it, or, on a build with the overhaul, use its `Update`. Pinning [TavernLib](https://github.com/ModdingTavern/TavernLib) by file size and hash to guard such code is no better: a mod pinned that way disarms itself on every [TavernLib](https://github.com/ModdingTavern/TavernLib) update. Probe for the member you need instead.

Logs from a stock [TavernLib](https://github.com/ModdingTavern/TavernLib) server carry credentials. Scrub logs before you share them. More hosting traps are on deploy, hosting and operations traps (see `traps/deploy-and-hosting.md`).

## The overhaul (not released)

[TavernLib overhaul](https://github.com/ModdingTavern/TavernLib) is a security and correctness pass by Shadow: ten steps on top of the `1.5.4` branch, with a companion launcher change. Each step is verified on a local test server. The overhaul and the launcher change are merged on the 1.8.6 branch of the public repository and are **not yet in a release.** Nothing in this section is true of a server you can download today.

| Step | What changes |
|---|---|
| 1 | A join whose id does not belong to its token is refused. Member status comes only from `users.json` roles `dev`, `mod` and `supporter`. The join handler never rethrows. |
| 2 | `ServerConfigFile<T>` writes through `.tmp` plus `File.Replace` with a `.bak`, under one lock, with `public T Read()`, `public void Update(Func<T, bool> change)` (read, change, write under the lock, write only when changed) and `public bool Readable`. An empty or unparseable file keeps the last good copy, unknown keys survive (`[JsonExtensionData]`), ids become highest plus one, and joins are refused while a file is unreadable. |
| 3 | No credentials in logs. |
| 4 | Bans and the whitelist hold on the game port (the address comes from kcp2k, since `Connection.IpAddress` is null on a server). New commands `player ban <name> [reason]`, `player unban <name>`, `player banlist`. |
| 5 | A postfix on `ServerSettingsSync.IsServerSyncPermitted`: only `owner` or `moderator` change server settings. |
| 6 | The listing heartbeat never stops, backs off to 60 s, and logs status changes once; `/listing_api <url>`. |
| 7 | 1762 hardening: `JoinRules` shared by 1762 and the game port (`whitelist_enabled` honoured, case-insensitive names, `user_ids` on both lists) and `AuthLimits` (failure and socket limits per address); the IP limit counts new names only; whitelist applications capped. |
| 8 | Named console tokens with per-command access and a log: `ConsoleAuth`, `ConsoleTokenStore`, `ConsoleTokenLog`, a `token` console module, and a postfix on `CommandPart.RequirementsAreMet` that denies by default for limited tokens. The validator reads every claim from the verified token and checks `exp`. New setting `console_owner_local_only`. |
| 9 | Owner token rotation (`owner_generation` in `console_tokens.json`, `token rotate owner`), with a matching launcher change. |
| 10 | Commands answer what they did or why not: `CommandResultPatches` hands back a command's own exception instead of "Exception has been thrown by the target of an invocation." and refuses a `PlayerList` that matched nobody; `GameCommandPatches` makes several game commands (`time ofday`, `time set`, `settings possible`, `select move` and `rotate exact`, `wacky destroy`, `world caves teleport`) answer honestly. [TavernLib](https://github.com/ModdingTavern/TavernLib)'s own list commands return `Lines<T>`, a `List<T>` whose `ToString()` is one line per item. |

On a server that runs it, owners see member status from roles only, a settings board that needs `owner` or `moderator`, bans that hold on the game port, two new files next to `users.json` (`console_tokens.json`, `console_token_log.jsonl`), and commands that answer data or an error where they used to answer "Success". Still open with it: `max_players` unenforced, `UserInfoAccess` commands failing (they look users up through Alta's dead API), the settings board getting no answer to `ServerSettingsSync.RequestSettings`, and the listing over plain HTTP.

Step 10 also shows the late-patch rule: game patches that reach Unity, applied as attributes at plugin load, hang the server silently. The overhaul applies them in `OnLateInitializeMelon` with `GameCommandPatches.Apply(HarmonyInstance)`. The rule and its mechanism are on anatomy of a server mod (see `server/server-mod-anatomy.md`).

## Related libraries

- [TavernLib (MrDuck fork)](https://github.com/MrDuckTheFifth/TavernLib) by MrDuckTheFifth is an early fork that adds a runtime custom-item library (`NetworkPrefabRegistry.CreateNewItem`, `RegisterAsNetworkPrefab`, an `ItemSettings` class, a per-mod hash registry file and a JSON sync on message 18). It was never merged upstream. See registry injection (see `systems/registry-injection.md`).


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

# Modules and console commands

File: `server/modules-and-commands.md`

Declaring a module and its commands so the console finds them.

Console commands are how admins, bots and panels drive a server, and how you test your own mod. The game has a complete command framework in `Alta.Console`, and every mod, [TavernLib](https://github.com/ModdingTavern/TavernLib) included, uses it as is. This page covers declaring a module, registering it so the console finds it, the gates that make commands invisible, naming, adding commands to a module another mod owns, permissions, a worked example with its call and reply, and the argument types and boot checks that make commands safer.

How the console turns your typed arguments into parameters is its own page, the console argument binder (see `server/console-binder.md`). How to read what comes back is the result envelope (see `server/result-envelope.md`).

## Declaring a module

A module is a static class carrying `[Module]`. Its commands are static methods carrying `[Command]` (public or not).

```csharp
using Alta.Console;

[Module("grounditems", "Loose ground items: count (dry run) then run (despawn)")]
public static class GroundItemCommands
{
    [Command("count", "Dry run: count loose ground items, optional prefab-name filter")]
    [Alias(new string[] { "c", "dry" })]
    public static string Count(string filter = null)
    {
        return "...";
    }
}
```

This is called as `grounditems count` or `grounditems c`. The pieces:

| Attribute | Meaning |
|---|---|
| `[Module(name, desc)]` | On a static class. A `[Module]` class nested inside another is a submodule (`player progression ...`). |
| `[Command(name, desc)]` | On a static method. `[Command(null, desc)]` is the module's default verb: you type the module name and go straight to arguments, like the game's `repair-box <player> <item> <n> <prefab>`. |
| `[Alias(new string[] { ... })]` | Other names for a command. It takes a `string[]`, not `params`. |
| `[Param(desc)]` | Describes a parameter in `help`. |
| `[Priority(n)]` | Tie-break between commands with the same name. |
| `[AllowNull]` | Lets a parameter bind as null. |

Return a `string` (or `Task<string>`, which the console awaits). The string is the answer. A `void` command answers the stock text "Success" whatever it did, and most of [TavernLib](https://github.com/ModdingTavern/TavernLib)'s own `player` verbs are `void` and log at Trace, which is why they look silent. Anything else you return is serialised as JSON into the result's `Result` field; a lazy `IEnumerable` is flattened. Return text for every outcome, including "nothing matched". To fail on purpose, `CommandService.ThrowError(string, params object[])`.

> **Trap: Command not found, in every case you try**
>
> **Cause.** `CommandService.Search` lower-cases each typed token and matches module, command and alias names exactly. `[Module("Loud")]` or `[Command("doThing")]` registers without complaint and can never be called.
>
> **Rule.** Every module, command and alias name is lower case.
>
> **Check.** `help yourmodule` lists the command and calling it by that exact text works.

## Registering

A `[Module]` class in your DLL is not found on its own: every mod registers its modules itself, through the public `CommandService.CommandCollection`:

| Member | What it does |
|---|---|
| `Collect(Assembly)` | Registers every `[Module]` class in the assembly. The proven path. |
| `ProcessModule(Type, Assembly, Module parent)` | Builds and registers one module. The third argument is a parent for submodule nesting, not a merge target: it always builds a new `Module`. |
| `CommandCollection.GetCommands(Type, Module)` (static) | Appends a type's `[Command]` methods onto an existing module object. Walks methods only, never nested modules. |
| `Unload(Assembly)` | Removes the assembly's modules. |
| `Modules` | The live `HashSet<Module>`. |
| `GetParams` | Parameter metadata. |

Two more seams, read from the game code. `new Command(method, module, attr)` is public, so a library can build commands at runtime (aliases a server owner defines, say) and add them to a module. And `HandleMatchedCommand` runs a command through `command.InvokeCommand(null, args)`, a `Func<ProgressiveHandler, object[], Task<CommandResult>>` auto-property: swapping it per command by reflection (through its setter, or through the compiler's `<InvokeCommand>k__BackingField` when the setter cannot be reached) is a middleware hook that can wrap errors and log callers (built, not run on a server). Inside a command, `CommandContext.RawCommand` is the typed line and `Selection` the session's selection. The WebSocket path raises `ConsoleEvents.CommandExecuted` (command, success, output) after each command, which is the audit feed on the event feed (see `integration/event-feed.md`).

Registration is per assembly, so do it once, from your entry point, not from each feature. Otherwise a feature you turned off in config still registers. If you need some modules off by config, register per type:

```csharp
CommandCollection collection = CommandService.CommandCollection;
Alta.Console.Module m = collection.ProcessModule(typeof(GroundItemCommands), typeof(GroundItemCommands).Assembly, null);
if (m != null && !collection.Modules.Contains(m)) collection.Modules.Add(m);
```

[TavernLib](https://github.com/ModdingTavern/TavernLib) registers at `OnInitializeMelon`. Registering later, at `OnApplicationLateStart`, and calling `Unload(assembly)` at quit also works. Both timings work; the timing matters only when you add to a module someone else owns (below). Once registered, your commands appear in `help` and bind typed arguments exactly like the game's own. Verified live.

> **Trap: Another mod's player commands vanished after yours loaded**
>
> **Cause.** `ProcessModule` replaces by name: it runs `Modules.RemoveWhere(item.Name == result.Name)` and then adds yours. `Collect` goes through it too. Register a root module called `player` and you delete [TavernLib](https://github.com/ModdingTavern/TavernLib)'s `player` module wholesale, taking `kill`, `set-home`, `inventory` and `progression` with it, and any admin tool built on them. A mod registering after [TavernLib](https://github.com/ModdingTavern/TavernLib) always wins this, silently.
>
> **Rule.** Give your module a name nobody else uses, normally your mod's name. To add verbs to an existing module, mesh (below).
>
> **Check.** `help player` after your mod loads still lists [TavernLib](https://github.com/ModdingTavern/TavernLib)'s verbs.

Never name a root module `help` or `mods`: those belong to the game.

## Discovering what is registered

- `help` lists what the caller can see. `help <module>` lists one module.
- On the WebSocket console, `help modules` returns the whole module, command and parameter tree as JSON.
- In process, walk `CommandService.CommandCollection.Modules` and each module's `Commands` for `Name`, `Parameters` and `Priority`. That walk answers questions such as "does `setstat` exist in the stock build?" (it does not; [TavernLib](https://github.com/ModdingTavern/TavernLib)'s `player set-stat` is the one everyone uses).

`Command.Method` is always null: it is a getter-only property nothing assigns. The `MethodInfo` lives in the private field `method`.

```csharp
static readonly FieldInfo MethodField =
    typeof(Command).GetField("method", BindingFlags.Instance | BindingFlags.NonPublic);

static MethodInfo MethodOf(Command command)
{
    if (command.Method != null) return command.Method;
    return MethodField == null ? null : MethodField.GetValue(command) as MethodInfo;
}
```

## Gates: why half the command set can be invisible

Gates are subclasses of the abstract `RequirementAttribute`, which has `virtual bool Check(CommandContext)`. They sit on modules or commands. They are checked when the console **searches** for a command, not when it runs: a failed check makes the command answer "Command not found" and hides it from `help`. So `help` lies by omission, and absence from `help` proves nothing on its own.

| Gate | What it checks on a community server |
|---|---|
| `[ServerOnly]` | The command runs on a server. [TavernLib](https://github.com/ModdingTavern/TavernLib)'s `player` verbs carry it in 1.5.4. |
| `[PlayOnly]` | A world is being played. [TavernLib](https://github.com/ModdingTavern/TavernLib)'s `player` and `chunks` modules carry it. |
| `[NonSimpleServer("debug_features")]` | Passes unconditionally unless the server is a simple server; on one, the caller needs the `debug_features` policy. `select`, `spawn`, `repair-box` and [TavernLib](https://github.com/ModdingTavern/TavernLib)'s `player set-unlock` carry it. The console token [TavernLib](https://github.com/ModdingTavern/TavernLib) and the launcher write carries `debug_features`, so these keep working for the owner on a `/questScene` server while players and other tokens lose them. |
| `[DevOnly]`, `[LoggedInOnly]`, `[WithPermissionOnly]`, `[GroupPermission]`, `[WithGroupPermissionsOnly]` | Consult Alta's dead cloud identity service. |

Those last five are the reason whole command sets disappeared on self-hosted servers. [TavernLib](https://github.com/ModdingTavern/TavernLib)'s console permission patch (`CommandSecurityPatches.SortPermissions`) makes `WebSocketCommandHandler.GetCurrentServerPermissionsForLoggedInUser` answer `GroupPermissions.Console`. The other way is to force each gate's `Check()` to true with a Harmony prefix (`static bool ForceTrue(ref bool __result) { __result = true; return false; }`). Either way, once the gates pass there is no per-command authorisation left: anyone holding a valid console token can run everything.

Some older descriptions call [TavernLib](https://github.com/ModdingTavern/TavernLib)'s top-level `player` verbs `[DevOnly]`; the 1.5.4 source shows `[ServerOnly]`. If a `player` verb is missing from `help` on your server, enumerate the modules in process before you conclude it was removed.

You can write your own gate by subclassing `RequirementAttribute`; the console picks it up. Remember the search-time behaviour: a gate that fails hides the command rather than explaining why. For a refusal the caller can read, check inside the command and return the reason.

## Naming

- Lower case everything: modules, commands, aliases.
- One root module per mod, named after the mod (`grounditems`, `mymod`). It cannot collide and `help <mod>` lists everything you add.
- Hyphenate multi-word verbs (`set-home`, `list-detailed`), as the game and [TavernLib](https://github.com/ModdingTavern/TavernLib) do.
- Do not reuse `player` unless you mesh, and never `help` or `mods`.
- Two commands with the same name and different parameter types are fine, inside one module or across a mesh. `CommandService.Handle` orders candidates by how well the line parses first and `Command.Priority` second, so the one that parses wins. [TavernLib](https://github.com/ModdingTavern/TavernLib)'s own `player teleport` is declared twice (to a player, or to a spawn area). Only identical signatures need a tie-break.

## Adding commands to another mod's module: the player mesh

Admins expect player commands under `player`. [TavernLib](https://github.com/ModdingTavern/TavernLib) owns that module. If your verbs must live there, add them to [TavernLib](https://github.com/ModdingTavern/TavernLib)'s `Module` object instead of registering a rival one. Verified live:

1. **Before registering anything**, find the existing module: walk `CommandCollection.Modules` for `Name == "player"` whose `Assembly` is not yours.
2. Register normally. Yours now displaces theirs.
3. Remove **your** module object from `Modules` and put **theirs** back, so anything holding a reference to it keeps working.
4. Append your commands onto theirs: `CommandCollection.GetCommands(typeof(YourPlayerCommands), upstream)`.
5. Resolve collisions, then log the arithmetic in one line, in the shape `player module meshed: <theirs> upstream + <ours> = <total> commands, N signature tie-breaks, M name overrides.`, with every number computed at boot so a regression shows in one line.

```csharp
Alta.Console.Module upstream = FindModule("player", asm);
CommandService.CommandCollection.Collect(asm);
collection.Modules.Remove(ours);
if (!collection.Modules.Contains(upstream)) collection.Modules.Add(upstream);
CommandCollection.GetCommands(typeof(YourPlayerCommands), upstream);

const int OursPriority = 10000;
if (mine.Priority < OursPriority) mine.Priority = OursPriority;
```

For collisions, decide per verb. Where your implementation and theirs have identical signatures and theirs is better, let theirs win, as with [TavernLib](https://github.com/ModdingTavern/TavernLib)'s `kill` (it clears god mode and the damage multiplier first, so it can kill an invulnerable player) and `set-home` (it writes the real save field). Where yours must win, pin a constant priority on yours.

Write the two decisions down as two name sets in the mesh code: the verbs where upstream wins (here `kill` and `set-home`) and the verbs where yours wins by name. Every other verb needs no decision: `CommandService.Handle` sorts candidates by parse result first, and `CommandResultSuccess` ranks from `NotEnoughParameters` (0) up to `Success` (4), so a viable parse always outranks a failed one.

> **Trap: Your override never answers, and the log said there were no rivals**
>
> **Cause.** A mesh that measures rival priorities when it runs can find none and log "0 name overrides". A native `player inventory [players (PlayerList)]` registers after a mesh done at late start. When its signature differs from yours (a `UserInfoAccess` parameter, say), nothing ties, priority decides, and the native one answers every call with raw entity records instead of your output. Any number computed from the rivals visible now is computed from a set that is still being filled.
>
> **Rule.** Claim the priority outright with a constant (10000, say). Count rivals only for the log line, never to decide.
>
> **Check.** Call the verb some time after boot and confirm your output shape. Running the same check automatically about 30 seconds after the server is up catches late registrations.

One side effect: after a mesh your commands live in a module whose `Assembly` is [TavernLib](https://github.com/ModdingTavern/TavernLib)'s, so `Unload(yourAssembly)` at quit no longer removes them. Harmless at shutdown; just never rely on `Unload` for correctness.

## Permissions

There is no per-command permission on a stock console. Any valid console token runs anything, including `save full-wipe`. `CommandContext.CallingUser` (built from the console token by `UserInfoWithPermissions.FromToken`, which copies every `Policy` claim into `Policies`) tells you who called, and `CommandService.CurrentContext` gives you the context from inside a command. What `CallingUser` holds for the launcher's console token has not been checked.

What you can do:

- **Gate on [TavernLib](https://github.com/ModdingTavern/TavernLib) roles inside the command.** When a command acts for a player (a bot relaying a player's request, say), check their `users.json` roles with `TavernLib.ModdingApi.Roles` on the player's login connection and return a refusal. See roles and permissions (see `server/roles-and-permissions.md`).
- **Make destructive commands two-step.** The first call counts and describes; only a trailing `confirm` acts. Ship the dry run first. The binder rules for `confirm` are on the console argument binder (see `server/console-binder.md`), and the pattern is on persistence, dry runs and undo (see `server/persistence-and-safety.md`).
- **Keep per-command policy in the client.** When the server's console only authenticates and admits, which commands a Discord bot or a panel may send is decided by that bot or panel. See Discord bots (see `integration/discord-bots.md`) and web admin panels (see `integration/admin-panels.md`).

> **Note: Named console tokens (unreleased)**
>
> The [TavernLib overhaul](https://github.com/ModdingTavern/TavernLib) is merged on the 1.8.6 branch of the public repository and is not yet in a release. It adds named console tokens with per-command access: `token create <name> <access> [days] [preset]`, where access is `full` or comma-separated command or module paths such as `"player kick,player list"`. A postfix on `CommandPart.RequirementsAreMet` denies by default for limited tokens, so an ungranted command is invisible to that token exactly like a failed gate. `repeat` and `token *` can never be granted. See auth and tokens (see `integration/auth-and-tokens.md`).

## Shaping parameters

The binder is positional and by type, with no keywords and no way to skip an argument. The rules that follow from it, each explained on the console argument binder (see `server/console-binder.md`):

- At most one optional parameter, and it is last. A caller that cannot supply every optional must supply none.
- A `string` in the last position takes the rest of the line; one in the middle swallows whatever lands there, `confirm` included.
- Prefer `Player` (a connected player, by name or numeric id) over `PlayerList`. `PlayerList` silently skips names it cannot resolve, so a write that touched nobody answers like a success. If you take a `PlayerList`, return an explicit line when it is empty.
- Avoid `UserInfoAccess`: it looks users up through Alta's dead API and fails on every self-hosted server.
- A `Stat` parameter reads the player from the most recent `Player` conversion, so put a `Player` before it.
- `Vector3` binds `1,2,3` with no spaces.

If a command needs a grammar the binder cannot express (keywords, free text in the middle), a mod can take the whole line instead, as CustomModelImporter does for its `cmi` commands: a Harmony prefix on `Alta.Console.CommandService.Handle(string, CommandContext)` owns the whole grammar of its own leading word and returns `Task.FromResult(new CommandResult(text, null))`. That bypasses the binder, and with it the gates and the `help` listing for that word, so the mod must do its own permission check against the context. Research only: the pattern was read in that mod's code, not run.

## Worked example

A module with two read-only commands. `who` lists online players by their login identity; `find` takes one connected player.

```csharp
[Module("roster", "Who is online, by login identity")]
public static class RosterCommands
{
    [Command("who", "List online players: id and login name")]
    public static string Who()
    {
        List<string> lines = new List<string>();
        foreach (Player p in Player.AllPlayers)
        {
            Connection c = p.ConnectionToRemotePlayer;
            if (c == null || c.UserInfo == null) continue;
            lines.Add(c.UserInfo.Identifier + " " + c.UserInfo.Username);
        }
        return lines.Count == 0 ? "No players are online." : string.Join("\n", lines.ToArray());
    }

    [Command("find", "Show one connected player's login id and name")]
    public static string Find(Player player)
    {
        Connection c = player == null ? null : player.ConnectionToRemotePlayer;
        if (c == null || c.UserInfo == null) return "That player has no login connection.";
        return c.UserInfo.Identifier + " " + c.UserInfo.Username;
    }
}
```

The example is written from members shown elsewhere on this site; this exact module has not been compiled. It needs `using System.Collections.Generic;`, `using Alta.Console;` and `using Alta.Networking;` (for `Connection`); `Player` is in the global namespace. Register it once from your entry point with `CommandService.CommandCollection.Collect(typeof(RosterCommands).Assembly)`.

On the WebSocket console (port 1760, first frame the console token), a call is a JSON frame with a numeric id:

```json
{"id": 7, "content": "roster find bob"}
```

and the reply correlates on `commandId` (the id and name here are illustrative):

```json
{"type": "CommandResult", "commandId": 7,
 "data": {"ResultString": "1000000003 Bob", "Result": [], "Exception": null}}
```

A string-returning command puts its text in `ResultString` and leaves `Result` an empty list, so a client must fall back to `ResultString` when `Result` is absent or empty. If `bob` is not connected, the `Player` converter fails, no candidate parses and `data.Exception` carries `{"ClassName":"System.Exception","Message":"[CommandService.Handle] Command not found"}`: that message almost always means an argument did not bind, not that the command is missing. A non-numeric `id` never gets a reply. Transports are on reaching the console (see `integration/console-transports.md`).

> **Check: Prove the module is live**
>
> 1. `help roster` lists `who` and `find`.
> 2. `roster who` with nobody online answers `No players are online.`, not an empty string.
> 3. `roster find <name>` and `roster find <id>` give the same line for one connected player.
> 4. `help player` still lists [TavernLib](https://github.com/ModdingTavern/TavernLib)'s verbs (you did not delete its module).

## Safer commands: argument types and boot checks

Whether a mod registers its commands itself or through a helper shared by several mods, these rules stop mods breaking each other's commands and catch bad declarations before an admin meets them.

- **Join, never replace.** When a module with your name already exists, append your commands to it (the mesh above) instead of letting `ProcessModule` delete it. Record exactly what you added, so that unloading takes back that and nothing else. Never throw from registration: return what was registered and what was wrong.
- **Override on purpose.** Let a command win over one with the same name and arguments only when its author asks for it, with a constant high priority (10000). Otherwise leave the existing command answering and report the clash.
- **Mark destructive commands** and require a last optional parameter that binds only the word `confirm`.
- **Check roles inside the command.** Limit a command to players with a given [TavernLib](https://github.com/ModdingTavern/TavernLib) `users.json` role, and decide explicitly what a console token that is not a player in `users.json` counts as.
- **Argument types that refuse instead of skipping.** A connected player by name or id that is refused with a clear message otherwise; a comma list or `*` that refuses any name it cannot find, unlike `PlayerList`; a confirm type that binds only `confirm`; a duration that reads `90`, `90s`, `5m`, `2h` or `1d`. Keep the game's own types working beside them.
- **Wrap every command** through the `InvokeCommand` swap described under Registering, so that an exception comes back as one line with its message, a command that returns nothing answers `ok`, and every destructive run, role-gated command, refusal or error is logged with its caller.

Declarations worth flagging at boot:

| Declaration | Why |
|---|---|
| An optional parameter that is not last | The binder fills optionals positionally and cannot skip one. |
| A name with a capital letter | It registers and can never be called. Skip it. |
| A command that returns nothing | It answers "Success" whatever happened. |
| An async command that can complete with null | It gives no answer; map null to a real reply. |
| A `PlayerList` parameter | It silently skips names it cannot resolve. |
| A destructive command without a last confirm parameter | One call acts with no dry run. |
| A `string` or `bool` confirm parameter | It takes any word, so a stray argument confirms. |
| A `UserInfoAccess` parameter | It needs an offline-user resolver on a self-hosted server (see Players, connections and identity (see `server/players-and-identity.md`)). |
| Same name and arguments as an existing command, with no deliberate override | One of the two silently stops answering. |
| A module named `help` or `mods` | Those belong to the game. Skip it. |

Run the audit again some time after boot (about 30 seconds after the server is up): it finds commands that another command now answers, or that another mod removed, which no check at registration time can see.

If such a helper ships as its own DLL, a mod that should run with or without it declares it with `[assembly: MelonOptionalDependencies("<library>")]`, keeps the call into the library in its own method, and falls back to `ProcessModule` in a catch, only for a module name no other mod uses and only with the game's own argument types.

More console traps, each with a check, are on console and commands traps (see `traps/console.md`). The commands a stock server already has are on the stock command catalogue (see `server/command-catalogue.md`).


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

# Stock command catalogue

File: `server/command-catalogue.md`

The commands a stock server exposes, grouped by module.

This is the command surface of a stock community server: the game's own modules plus the modules [TavernLib](https://github.com/ModdingTavern/TavernLib) adds, with no other server mod loaded. Every command uses the grammar `<module> <verb> <args>`, and arguments bind positionally by type (see The console argument binder (see `server/console-binder.md`)). Before relying on any reply, read The result envelope and silent no-ops (see `server/result-envelope.md`): most `player` verbs return nothing useful, and a `PlayerList` verb that matched nobody still reads as success.

## Sources and how sure each part is

- **[TavernLib](https://github.com/ModdingTavern/TavernLib)'s own modules** (`player`, `chunks`, `document`) come from [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.4 source. Signatures are exact.
- **The game's modules** (`save`, `spawn`, `select`, `settings` and the rest) come from a community command reference for the old Alta-hosted servers, cross-checked against a decompile of this build. Treat them as documented, not guaranteed present on your build. Where a verb was used live, it says so.
- **Not on a stock server**, despite appearing in older references and in bot code: a heal verb, a god-mode toggle, a stats read-out, a ban module, a ground sweep and JSON inventory verbs. These came from server mods. The section at the end says where to get them.

`help` is the cheapest inventory of what your build really has, but it respects requirement gates (`[DevOnly]`, `[ServerOnly]`, `[NonSimpleServer]` and others), so a gated verb is hidden. On the WebSocket console, `help modules` returns the whole module, command and parameter tree as JSON. Enumerating `CommandService.CommandCollection.Modules` in-process is the definitive answer.

## Argument types used below

| In a signature | What you type |
|---|---|
| `PlayerList` | a name, a numeric id, a comma list, or `*` for everyone. Unknown terms are skipped silently. |
| `Player` / `IPlayer` | one connected player, by name or numeric id |
| `UserInfoAccess` | a possibly-offline account. Fails on a self-hosted server without a resolver mod (see the two user resolution paths (see `server/result-envelope.md`)). |
| `Vector3` | `x,y,z` with no spaces |
| `StatDefinition`, `Stat` | a stat name, any case |
| `ProgressionPath` | a skill path: `Mining`, `Forging`, `Woodcutting`, `Melee`, `Ranged` |
| `SpawnAreaIdentifier` | a named location (list under `player teleport`) |
| `NetworkPrefab` | a prefab name or hash |
| `Chunk` | `global`, or a word of the chunk's identifier |

## The `player` module (TavernLib)

The vanilla `Root.Township.dll` has no `player` module at all. [TavernLib](https://github.com/ModdingTavern/TavernLib) ships `PlayerCommandModule`, a restoration of Alta's original, declared `[PlayOnly] [Module("player", "Commands to interact with a player.")]`. In 1.5.4 its top-level verbs are `[ServerOnly]` (a reading of 1.4.1 gave `[DevOnly]`; which release changed the gate was not traced). Registering your own module named `player` deletes this one unless you mesh onto it; see Modules and console commands (see `server/modules-and-commands.md`).

### Players and messages

| Command | Signature | Notes |
|---|---|---|
| `player list` | `IEnumerable<UserInfo> List()` | Answers `[{id, username}]` in `Result`. Live. |
| `player list-detailed` | `IEnumerable<UserInfoDetailed> ListDetailed()` | |
| `player detailed` | `UserInfoDetailed ListDetailed(IPlayer player)` | `{id, username, Position:[x,y,z], ..., Chunk}` |
| `player count` | `int Count()` | |
| `player username` | `UserInfo GetUsername(int userId)` | Calls Alta's dead user API directly. |
| `player id` | `UserInfo GetIdentifier(string username)` | Same; a resolver patch on `UserInfoAccess` does not cover it. |
| `player kick` | `void KickPlayer(PlayerList players, string reason = "No reason provided")` | |
| `player message` | `void Message(PlayerList players, string message, float duration = 10f)` | The message is one token: quote it. Live (quoted name and text). Not shown if sent within about 15 s of the join. |
| `player kill` | `void KillPlayer(PlayerList players)` | |
| `player cripple` | `void CripplePlayer(PlayerList players)` | See the behaviour notes below. |
| `player god-mode` (alias `godmodeon`) | `void GodMode(PlayerList players, bool isOn)` | |

### Position and teleport

| Command | Signature |
|---|---|
| `player teleport` (alias `tp`) | `void Teleport(PlayerList players, Player targetPlayer)` |
| `player teleport` (alias `tp`) | `void Teleport(PlayerList players, SpawnAreaIdentifier target = SpawnAreaIdentifier.RespawnPoint)` |
| `player get-home` | `Vector3 GetHome(Player player)` |
| `player set-home` | `void SetHome(PlayerList players, Vector3 home = default)` |

`teleport` is declared twice; the binder picks whichever signature parses the line. Named destinations from the community reference: `Default`, `Home`, `OriginalSpawnPoint`, `RespawnPoint`, `FinishRecustomization`, `TestingArea`, `OutsideTower`, `TowerCP1` to `TowerCP5`, `TowerEnd`, `OutsideCave`, `OutsideForest`, `OutsideLake`, `OutsideRockArena`, `HolidayZone`, `MountainPass`, `MountainPassEnd`, `BattleField`, `Glades`, `WoodcuttingShrine`, `ArcheryShrine`, `MeleeShrine`.

`player set-home Bob 100,50,200` binds; `player set-home Bob 100, 50, 200` does not.

### Stats and damage

| Command | Signature |
|---|---|
| `player set-stat` (alias `setstat`) | `void SetStat(PlayerList players, StatDefinition statDefinition, float value, StatApplicationType applicationType = StatApplicationType.Base)` |
| `player modify-stat` (alias `modifystat`) | `void ModifyStat(PlayerList players, StatDefinition statDefinition, float valueModifier, float duration, bool isMultiplier = false)` |
| `player check-stat` (alias `checkstat`) | `StatValue CheckStat(Player player, Stat stat)` |
| `player list-stats` (alias `list-stat`) | `IEnumerable<StatDefinitionInfo> ListStats(Player player)` |
| `player setdamagemulti` | `void SetDamageMultiplier_Command(float multiplier)` |
| `player getdamagemulti` | `void GetDamageMultiplier_Command()` |

`setdamagemulti` and `getdamagemulti` set and report a damage multiplier. `getdamagemulti` is `void`, so its value goes to the log, not to the caller. The stat model itself is on Stats, health and buffs (see `server/stats-health-buffs.md`).

### Inventory, progression and unlocks

| Command | Signature |
|---|---|
| `player inventory` (default verb) | `IEnumerable<Inventory> Inventory(PlayerList players)` |
| `player inventory save` | `Task<string> Save(UserInfoAccess user)` |
| `player inventory load` | `Task Load(UserInfoAccess user, string save)` |
| `player progression list` | `void List()` |
| `player progression pathxp` | `void GainPathXp(PlayerList players, ProgressionPath path, int xp)` |
| `player progression allxp` | `void GainXp(PlayerList players, int xp)` |
| `player progression pathlevelup` | `void GainPathLevel(PlayerList players, ProgressionPath path)` |
| `player progression checkallxp` | `void CheckAllXP(PlayerList players)` |
| `player progression clearpath` | `void ClearPath(Player player, ProgressionPath path)` |
| `player progression clearall` | `void ClearAll(PlayerList players)` |
| `player progression showskills` | `void ShowAvailableSkills(Player player)` |
| `player progression buyskill` | `void BuySkill(int slotIndex, bool isConsumingExperience = true)` |
| `player progression offlinelevels` (aliases `offlvl`, `lvl`) | `Task AddOfflineLevels(UserInfoAccess userInfo, ProgressionPath path, int levels)` |
| `player progression printofflinelevels` (aliases `printofflvl`, `print-lvl`) | `void PrintOfflineLevels()` |
| `player unlock-cancel` | `void UnlockCancel(Player player)` |
| `player set-unlock` | `void CheckStat(PlayerList players, PlayerUnlock unlock, bool isUnlocked = true)` |
| `player unlock-check` | `bool CheckStat(Player player, PlayerUnlock unlock)` |

`player set-unlock` carries `[NonSimpleServer("debug_features")]`. The `inventory save`, `inventory load` and `offlinelevels` verbs take `UserInfoAccess` and fail on a self-hosted server without a resolver. `buyskill` takes a slot index (the community reference gives 1 to 15) and no player argument. The game's `player inventory` returns raw `EntityInfo` records with no offline fallback; `load` refuses an online player. More on Skills and progression (see `systems/skills-and-progression.md`) and Items, containers and inventory (see `server/items-and-containers.md`).

### Behaviour a caller has to allow for

Read from the [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.4.1 and 1.5.4 source; recheck on your version. `cripple` throws a NullReferenceException for a player without a controller. `player inventory` can yield null entries, so check each one. `showskills` and `buyskill` keep static state that is shared across console sessions, so do not run them from two sessions at once. `player kill` turns damage avoidance off while it runs and does not put it back if the kill throws. The chunk CSV header has one more column than its rows.

## The `chunks` module (TavernLib)

`[PlayOnly] [Module("chunks", "Various chunk console commands")]`. How the grid works is on The chunk grid (see `server/chunks.md`).

| Command | What it does |
|---|---|
| `chunks wipe <Chunk>` | Reverts one chunk to its default save. |
| `chunks check-wipe` | |
| `chunks entities <Chunk>` | Lists entities in a chunk. |
| `chunks info <Chunk>` | |
| `chunks force-load <Chunk> <bool>` | |
| `chunks loadall [bool]` | |
| `chunks print-all`, `chunks print-loaded` | Return a `FileDownload`. |
| `chunks merge <NetworkPrefab>` | Merges the current save with the default, replacing the given hash. |
| `chunks merge <uint...>` | Same, with `params uint[] prefabHashes`. |
| `chunks set-load` | Two overloads: floats or `Vector3`s. |
| `chunks set-timed`, `set-receive-count`, `set-receive-ms`, `set-static-load`, `set-static-sequence`, `set-static-per-frame` | Streaming tuning. |
| `chunks set-sync-amount`, `set-sync-interval` | Streaming tuning, `[ServerOnly]`. |

## The `document` module (TavernLib)

`[Module("document", ...)]` with one default verb, `FileDownload Document()`, which builds an HTML page of every command. It downloads assets from Alta's old storage bucket on the main thread and opens the page on the host, so do not run it on a busy server.

## The `websocket` module

`websocket subscribe <Event>`, `websocket unsubscribe <Event>` and `websocket subscriptions` (lists all 23 entries). Subscriptions only work over the WebSocket console, never over REST. `subscribe` answers `Success`, `Unchanged` or `NotFound`. The event list and its quirks are on The event feed (see `integration/event-feed.md`).

## Game modules

These are the game's own modules, from the community reference and the decompile.

### `save`

| Command | What it does |
|---|---|
| `save now` | A synchronous `SaveWorld(true)`. Run it before any stop: a container stop saves nothing. |
| `save wipe-forced true\|false` | Wipes the world; `true` keeps player data, `false` wipes everything. |
| `save wipecaves` | Wipes the caves. |
| `save full-wipe` | Wipes everything. |
| `save player-wipe <user>` | `UserInfoAccess`: needs a resolver on a self-hosted server. |

### `spawn`

| Command | What it does |
|---|---|
| `spawn <player> <prefab> [amount\|args]` | With an offline target it spawns at the world spawn. A count above 1 only pouches stackables. |
| `spawn list`, `spawn find <substr>` | Browse prefabs. |
| `spawn moulds list`, `spawn moulds <player> <mould>` | Moulds. |
| `spawn string-raw <string>` | Spawns from a save string. |
| `spawn pages list`, `spawn pages spawn <players> <collection>` | Page collections. |

`SpawnCommandModule` is `[NonSimpleServer("debug_features")]`. The `spawn string` reply carries the new `"Identifier"`, which saves a `select get` per item; a regex for it needs the leading quote, or `"RootIdentifier"` matches first. Save strings are covered on Spawning and save strings (see `server/spawning.md`).

### `select` (alias `s`)

`[NonSimpleServer("debug_features")]`. Verbs: `get` or `entity <id>`, `find <player> <dist>`, `destroy`, `tostring`, `prefab <name> <player>`, `move`, `rotate`, `snap-to <id>`, `snap-ground`. Details from the decompile, used live by the [Prefab Loader](https://github.com/Nyx12012/Prefab-Loader) addon:

- `select get [id]` takes an optional id and reads **without** selecting. It returns `EntityInfo {Position, Rotation, Name, Identifier, RootIdentifier, PrefabHash, ChunkingParent}`. `Rotation` is already `eulerAngles` in degrees, exactly what `select rotate exact` takes.
- The full verb set with aliases, read twice from the decompile: `select <id>` (`object`, `entity`), `select get` (`current`), `select destroy` (`del`, `rm`), `select move exact|left|right|up|down|forward|back` (`m`), `select rotate exact|yaw|pitch|roll` (`r`), `select tostring` (`str`, `export`), `select find <player> <distance=10>`, `select snap-to <id>`, `select snap-ground` (`ground`), `select unselect` (`clear`, `deselected`), `select prefab`, `select look-at` (`face`). There is no `select scale`: scale is baked into the save string.
- `select move` adds along world axes. `select rotate yaw` is object-local: it right-multiplies `rotation *= AngleAxis(deg, up)` about the object's own up axis, which is wrong for anything already tilted. A world yaw (a left multiply) is not exposed, so compute the target euler yourself and send `select rotate exact`.
- `select destroy` nulls `Selection.Current` afterwards, so re-select before every destroy.
- No `select` verb carries `[WithPermissionOnly]`, and every one calls `ForcePositionSync()`, so moves replicate.
- `keystandard` is a prefab name (`select prefab keystandard <user>`), not a command.
- Stock has no blueprint-string verb. Use `select <id>` then `select tostring` in one WebSocket session (the REST path loses the selection between requests), and restore with `spawn string-raw <string>`.

### `settings`

| Command | What it does |
|---|---|
| `settings list server` | Lists server settings. |
| `settings possible <setting>` | Possible values. |
| `settings changesetting server <Setting> <Value>` | Changes one. |
| `settings infoboard <identifier> <value>` | Writes an info board's text file and refreshes it. See Books, pages and info boards (see `systems/books-and-boards.md`). |
| `settings infoboard-list` | Lists info boards. |

Settings worth knowing: `DropAllOnDeath`, `RespawnTimeSeconds` (4 in the generated server configs we have read; an older reference gives 5), `DownedStateDuration` (0 means no gravestone), `IsPVPEnabled`, `PVPMultiplier` (0.1), `XPX` (1), `PlayerLimit` (-1 is unlimited, and not enforced by [TavernLib](https://github.com/ModdingTavern/TavernLib)'s join check), `InitialPlayerInventory` (`None`, `Default` or `DeckedOut`), `CommunityStorageMultiplier`.

### `time`

`time set <time>`, `time ofday`, `time keywords`, `time toggle`, `time future <n> <measure>`. `set` and `toggle` are one-shot jumps. There is no freeze, so an always-night world needs a mod.

> **Note: Game verbs that answer without saying what happened**
>
> On stock, `time ofday` does not answer the time, and `time set`, `settings possible`, `select move`, `select rotate exact` and `wacky destroy` answer without refusing what they cannot do; `world caves teleport` does not reliably move players to an existing layer. The [TavernLib overhaul](https://github.com/ModdingTavern/TavernLib), merged on the 1.8.6 branch of the public repository and not yet in a release, patches these to answer honestly. On a released server, read the result back with another command.

### `repair-box`

`[ServerOnly][PlayOnly][NonSimpleServer("debug_features")]`. The default verb has no verb word: `repair-box <player> <item> <n> <prefab>`, with one, two or three item and count pairs and an optional trailing local offset (the default output offset is 5 m forward). `repair-box list-items` lists the items. Verified live: `repair-box <player> flint 3 lectern` built a working box. See Repair and durability (see `systems/repair-and-durability.md`).

### `progress`

`progress finishboxes`, `progress fillbooks`, `progress forgeall`, `progress fillcaveteleporter <layer> <fuel>`, `progress generatecaves <layer>`, `progress repaircaveteleporters <layer>`.

### `trade`

| Command | What it does |
|---|---|
| `trade atm get\|set\|add <user> [amount]` | `add` returns the new balance, and 0 for an invalid user: verify every change against it. |
| `trade empty` | |
| `trade post <user> <prefab> [args]` | `(UserInfoAccess, NetworkPrefab, params string[])`. The count is the first int of at least 1 in the params: keep `<code> [texture] <amount> [forged]`. The gold pouch is `61648`. |
| `trade post-string <user> <string>` | Mails a save string. |

Every `trade` verb that takes a user goes through the dead cloud lookup, so economy and mail need a resolver mod on a self-hosted server.

### `debug` and `debug static`

`debug server-stats`, `debug count <prefab>`, `debug count-all`, `debug modify` (modifiable static objects) and `debug set` (spawns a QA item set). Neither `modify` nor `set` touches stats.

`debug static list`, `check-current`, `modify <hash> <bool>`, `fix <hashes...>`: `[ServerOnly][PlayOnly]`, no policy gate. `list` hard-codes twelve repairable world statics, and the live list matched:

| Static | Hash | Static | Hash |
|---|---|---|---|
| Blacksmith Stairs | 21316 | Glade Bridge | 59306 |
| Carpentry Bridge | 10984 | Maze Bridge | 29822 |
| Cliff Zone Stairs | 16746 | Mining Shrine Access Bridge | 2518 |
| Field to Town Bridge | 46504 | Water Well | 43732 |
| Forge Shrine Stairs | 48548 | Woodcut Shrine Path | 3692 |
| Glade Shortcut | 9046 | Woodcut Shrine Shortcut | 32808 |

### `festivities`

`festivities start`, `festivities stop`, `festivities list`. Holiday ids: Christmas 9252, Easter 53442, Halloween 13820, New Years 36358, Valentine 55286.

### `wacky`

`wacky marcopolo <username>`, `wacky smelter`, `wacky chisel-deck`, `wacky ow-loot`, `wacky destroy <entityId>`, `wacky inputscale`, `wacky setvolume`, `wacky replace`, `wacky replace-selected`. `wacky cleanup` takes a `UserInfoAccess`.

> **Trap: wacky destroy-free works on one server and is missing on another**
>
> **Cause.** `wacky destroy-free` and `destroyall` (and `cleanplayerbody`, `cleanplayerstate`) are absent from the stock game assembly and present in the [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) patch DLL that launcher-run servers load as `Root.Township.dll`. A raw byte scan for the verb is the wrong tool for telling the two files apart: .NET string literals are UTF-16 in the `#US` heap.
>
> **Rule.** Do not wire `destroy-free` to a button without a count and a warning in front. Run on a local test server it removed only items on the ground (a held item and a bagged one survived), but it has no dry run, no count, and clears shelves and open crates. Use a ground cleanup that counts first, such as `sweep count` then `sweep run` in [BotCore.Server](https://github.com/Nyx12012/att-admin-bot), or write one on the loose-item predicate in spawning (see `server/spawning.md`).
>
> **Check.** One `help wacky` on your own server shows which assembly you have.

### `social`, `users`, top level

- `social listfriends <user>` and `users statistics <user>` take `UserInfoAccess` and need a resolver.
- `help`, `quit` (shuts the server down and kicks everyone) and `repeat last` are top-level verbs.

## Stat names

The community reference lists these stats with documented maxima:

| Stat | Max | Stat | Max |
|---|---|---|---|
| Health | 10 | Aggro | 10 |
| MaxHealth | 31 | Frost | 1 |
| Speed | 15 | Nightmare | 1 |
| Damage | 15 | ExperienceBoost | 10 |
| PlayerWeight | 999999 | Luminosity | 15 |
| Hunger | 2 | Poison | 31 |
| Fullness | 5 | RecentDamage | 1 |
| DamageProtection | 10 | CrippleHealth | 1 |
| | | CrippleDamageProtection | 10 |

A live capture of the stat table on a running server disagreed with it: `luminosity` is real, `health` reads in **bars** on a 0 to 2 scale rather than 0 to 10, and `damageprotection` appears twice in the live stat dictionary. Do not hardcode the table. Enumerate the live names with `player list-stats <player>` and read values with `player check-stat <player> <stat>`. Traps in this model are on Stats, health and buffs traps (see `traps/stats-health-buffs.md`).

## Not on a stock server

Older references and bot code use verbs that neither the game nor [TavernLib](https://github.com/ModdingTavern/TavernLib) has: a heal, a damage verb, a toggle form of god mode, a stats read-out, a ban module, a ground sweep, and JSON inventory verbs. They came from server mods. `help` on your own server settles it: a verb it does not list, and that no requirement gate hides, is not there.

- [BotCore.Server](https://github.com/Nyx12012/att-admin-bot) adds a console module of its own, `botcore`, with `heal`, `stats`, `sweep count` and `sweep run` among its verbs.
- The [TavernLib overhaul](https://github.com/ModdingTavern/TavernLib), merged on the 1.8.6 branch of the public repository and not yet in a release, adds `player ban`, `player unban` and `player banlist`.

If you need another of them on a stock server, you are writing a server mod: start at Anatomy of a server mod (see `server/server-mod-anatomy.md`). How a server mod with many command modules can be organised is on the large server mod page (see `server/large-mod-architecture.md`).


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

# Roles and permissions

File: `server/roles-and-permissions.md`

The role model a stock server has and how a mod checks it.

The game shipped with a permission system that asked the original publisher's identity service who you were. That service is gone, so on a self-hosted server the game's own gates either fail for everyone or trust whatever the client says. The working role model on a community server is the `roles` list in [TavernLib](https://github.com/ModdingTavern/TavernLib)'s `users.json`, and since [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.3 a mod can ask it through a small public API. This page covers that model, how a mod checks it, how console commands are and are not gated, the developer tools a server must guard, and how to harden a server that has no identity service behind it.

Read Players, connections and identity (see `server/players-and-identity.md`) first. Every check on this page is only as good as the identity it is keyed on, and that must be the connection login.

## What the game's own gates do now

Console commands carry requirement attributes from `Alta.Console`, all subclasses of the abstract `RequirementAttribute` with a `virtual bool Check(CommandContext)`. They are checked at search time: a failed check makes the command invisible ("Command not found") and hides it from `help`.

| Attribute | On a self-hosted server |
|---|---|
| `[ServerOnly]`, `[PlayOnly]` | Work as intended. |
| `[NonSimpleServer("debug_features")]` | Passes on a normal server. On a simple server (a [TavernLib](https://github.com/ModdingTavern/TavernLib) `/questScene` server, 1.5.4 and later) the caller needs the `debug_features` policy. |
| `[DevOnly]` | Reads `IsDeveloper` from the identity token. Fails. |
| `[LoggedInOnly]` | Reads `LoginManager.IsLoggedIn`. Fails. |
| `[WithPermissionOnly]`, `[GroupPermission]`, `[WithGroupPermissionsOnly]` | Read the caller's policies against the dead service. Fail or depend on token policies. |

The console builds `CommandContext.CallingUser` from the console token with `UserInfoWithPermissions.FromToken`, which reads exactly `UserId`, `Username`, `is_verified` (presence only) and every `Policy` claim (each split on commas). It does not read `role` or `roles` claims. So a console caller's permissions are the `Policy` list in its token and nothing else.

> **Rule: There is no per-command permission on a stock console**
>
> Any valid console token can run anything, including `save full-wipe`. [TavernLib](https://github.com/ModdingTavern/TavernLib)'s headless `console_token.txt` carries `server_owner` and `debug_features`, which is why it can still use `spawn`, `select`, `repair-box` and `player set-unlock` on a simple server. Per-command policy belongs to the tool in front of the console (a bot, a panel), not to the server. See Auth and tokens (see `integration/auth-and-tokens.md`).

The [TavernLib overhaul](https://github.com/ModdingTavern/TavernLib) adds named console tokens with per-command access (`token create <name> <access> [days] [preset]`, access `full` or a comma list of command paths such as `"player kick,player list"`), enforced by a postfix on `CommandPart.RequirementsAreMet` with default deny for limited tokens. It is merged on the 1.8.6 branch of the public repository and not yet in a release, so no released server has it.

## TavernLib's role list

Roles are a list of strings on a user's entry in `users.json`, in [TavernLib](https://github.com/ModdingTavern/TavernLib)'s `TheModdingTavern` app-data folder.

| Role | Meaning in stock [TavernLib](https://github.com/ModdingTavern/TavernLib) |
|---|---|
| `owner` | Passes [TavernLib](https://github.com/ModdingTavern/TavernLib)'s `IsModerator`. |
| `moderator` | Passes `IsModerator`: sees the in-game server settings board. |
| `fly` | May join in fly or spectator modes. |
| `dev`, `mod`, `supporter` | Overhaul only: set the nameboard member status. |

Any other string is allowed, and mods define their own. `admin` is used by [BotCore.Server](https://github.com/Nyx12012/att-admin-bot) alongside `owner` and `moderator`. If you invent a role, document its exact spelling; matching is case-insensitive in the roles API.

### Grant a role

1. Open `users.json` on the server. On a headless server, stop it first, because stock [TavernLib](https://github.com/ModdingTavern/TavernLib) rewrites the file on every join without a lock. On a launcher-run server use the launcher's role editor, or stop the server.
2. Find the user under `users` by the lower-cased username and add the role, for example `"roles": ["moderator"]`. Never create an entry by hand with a blank `token`: the next person to type that name adopts the entry and its roles.
3. Save. On [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.3 and later the roles API reloads within about two seconds after the file stops changing, logs `Roles for <name>: [..] -> [..]`, and re-sends the roles to that player if they are online. Verified on a local test server.

[TavernLib](https://github.com/ModdingTavern/TavernLib) has no console command that sets roles. A mod should not write `users.json` either: [TavernLib](https://github.com/ModdingTavern/TavernLib) and the launcher both write it already, and a third writer will tear it.

### What TavernLib itself does with roles

- **Fly join gate.** `PlayerJoinFilter.FilterFlyCam` refuses a `PlayerMode` of `Fly`, `AutoCam` or `Unassigned` unless the user may enter fly mode ("Bizarre mode detected."). The mode is declared by the client, so this is an honesty gate, not enforcement.
- **Message 32.** `ServerSettingsRolePatch.SendRolesToUser`, a postfix on `Player.InitializePlayerOnServer`, sends every joining player its roles as message 32 (`int count`, then `count` strings, sent with `connection.Send(null, (MessageType)32, ...)`). [TavernLib](https://github.com/ModdingTavern/TavernLib)'s client half stores them in `TavernServices.GetService<EntranceMessageHandler>().LocalUser`, so a client mod can read `LocalUser.Roles` and `LocalUser.IsModerator`. The client uses it to show the quick-access server settings board to moderators.

> **Rule: Check the role on the server when a client sends server settings**
>
> Hiding the settings board from players without a role is not a check. The server must refuse a settings change from a client whose connection login holds no staff role, with a server-side check: a postfix on `ServerSettingsSync.IsServerSyncPermitted` that tests the role on the connection login (a complete example is on anatomy of a server mod (see `server/server-mod-anatomy.md`)). The [TavernLib overhaul](https://github.com/ModdingTavern/TavernLib) makes this check. [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) makes the same role test in a prefix on `ServerSettingsSync.SaveServerSettingsFromClient`.
>
> **Check.** With a client that has no role, try a settings change and confirm the server refuses it.

## The roles API

`TavernLib.ModdingApi.Roles` is static, server only, and present from [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.3. It was contributed upstream as [TavernLib roles API](https://github.com/ModdingTavern/TavernLib).

```
public sealed class RolesChange
    string Username { get; } IReadOnlyList<string> OldRoles { get; } IReadOnlyList<string> NewRoles { get; }
public static class Roles
    public static readonly TavernEvents.TavernEvent<RolesChange> RolesChanged;
    public static bool HasRole(Connection connection, string role);
    public static IReadOnlyList<string> GetRoles(Connection connection);
    public static IReadOnlyList<string> GetRoles(string username);
```

How it behaves:

- `HasRole` is case-insensitive. The `Connection` overloads key on `connection.UserInfo.Username`, the login, so they cannot be fooled by a rewritten `Player.UserInfo`.
- It keeps its own immutable snapshot (`OrdinalIgnoreCase` dictionary) and never touches [TavernLib](https://github.com/ModdingTavern/TavernLib)'s shared `UserConfig.LastRead`, which the pre-join auth code mutates on pool threads.
- It polls the file's modification time once a second from `MelonEvents.OnUpdate` and reloads only after the stamp has held still for one tick. A broken file keeps the old roles and warns once per stamp. Changes are diffed by role set, so a rewrite that changes nothing stays silent.
- On a change it re-sends message 32 to every online connection with that username, then invokes `RolesChanged` on the main thread. A throwing handler is caught and logged.
- On a client the dictionary is empty: `Roles.Start()` runs only under `/start_server`.

Verified on a local test server: a change from `[]` to `[fly]` reached the client 12 ms after the reload, and a broken file warned once and kept the roles.

### Check a role from a server mod

1. Reference `TavernLib.dll` from the game's `Plugins` folder.
2. Get the login connection: `player.ConnectionToRemotePlayer` on the server, or the `Connection` your message handler received.
3. Call `Roles.HasRole(connection, "moderator")`. Decide whether `owner` passes too; [TavernLib](https://github.com/ModdingTavern/TavernLib)'s own `IsModerator` treats it that way.
4. To react to changes without a restart, `Roles.RolesChanged.Subscribe(handler)`.

```csharp
static bool IsStaff(Player player)
{
    Connection connection = player.ConnectionToRemotePlayer;
    if (connection == null) return false;
    return Roles.HasRole(connection, "owner") || Roles.HasRole(connection, "moderator");
}
```

Most published mods that read roles do it by reflection instead of a compile-time reference, so one DLL loads on any [TavernLib](https://github.com/ModdingTavern/TavernLib) version and fails cleanly when the API is missing. That also sidesteps `IReadOnlyList<T>`, which a net35 reference set does not have: enumerate the result as a plain `IEnumerable`.

```csharp
static MethodInfo _getRoles;

static List<string> RolesOf(string username)
{
    List<string> roles = new List<string>();
    if (_getRoles == null)
    {
        Type t = Type.GetType("TavernLib.ModdingApi.Roles, TavernLib");
        if (t != null) _getRoles = t.GetMethod("GetRoles", new Type[] { typeof(string) });
    }
    if (_getRoles == null) return roles;
    IEnumerable found = _getRoles.Invoke(null, new object[] { username }) as IEnumerable;
    if (found != null) foreach (object r in found) roles.Add(r.ToString());
    return roles;
}
```

Pass it `connection.UserInfo.Username`, never `player.UserInfo.Username`. What to do when the API is absent is a design choice: a guard can log an error and treat nobody as staff, with no fallback, while [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) falls back to [TavernLib](https://github.com/ModdingTavern/TavernLib)'s `UserConfig.GetUser(name).Roles`.

> **Check: Prove a role check works**
>
> Join a client whose entry has no roles and confirm the gated action is refused. Add the role to `users.json`, wait for the `Roles for <name>` log line, and confirm the action is allowed without a rejoin (or, if your mod caches at join, after a rejoin). Remove the role and confirm it locks again.

## Gating console commands on roles

A console command has no player behind it unless you put one there. Three cases:

- **A command typed at the console.** The caller is the console token. Gate on its policies with a `RequirementAttribute` subclass of your own (the game picks it up), or not at all and leave policy to the tool in front.
- **A command run in process from a mod.** `CommandService.Handle(line, context)` with the default context runs as user `Server`, id 0, and passes `server_owner` gates.
- **A request from a player in game.** Check the role on the connection the request arrived on, in your handler, before you do anything.

> **Trap: A staff button runs a command the role should not reach**
>
> **Cause.** The default in-process `CommandContext` is the server itself, with owner powers.
>
> **Rule.** Build your own context. For staff, give it no policies, so the game's own `[WithPermissionOnly]` gates stay in force and gated commands answer "Command not found". Treat "Success" as "ran", never as "did something".
>
> **Check.** Run a gated command through the staff context and expect "Command not found".

Two contexts, one for the owner and one for staff (verified on a local test server):

```csharp
static CommandContext Context(bool owner)
{
    if (owner) return new CommandContext(new UserInfoWithPermissions(-7, "MyTool", true, new string[] { "server_owner" }));
    return new CommandContext(new UserInfoWithPermissions(-8, "MyToolStaff", true, new string[0]));
}
```

Registration itself is on Modules and console commands (see `server/modules-and-commands.md`).

## Developer tools a server must guard

The game's developer surfaces were gated on member status and identity token policies. On a self-hosted server both come from the client.

- **Client-only gates.** The developer menu and the developer board are local objects, enabled from the client's own token claims. A server cannot stop a client from opening them, and a client's local movement changes can only be detected from positions.
- **Requests the server acts on.** These are what a server must authorize with a server-side check, because the server carries them out:
  - a client's own report of its id, name and member status after join (trust only the connection login);
  - moderator actions, such as muting, that trust the requester's member status;
  - requests to spawn action-bar items;
  - developer requests on building and repair surfaces;
  - server settings changes (see the rule above).
- **Dead.** Console "run on server" from the in-game console: [TavernLib](https://github.com/ModdingTavern/TavernLib) cancels every client route request, and the server only reads the string.

A guard for these follows a few rules. Strip member status from every successful join on the server, so nothing downstream trusts the client's claim. Log or refuse a token that claims a developer, moderator or supporter policy without a staff role. Find a game item by a component on its prefab, never by asset name, and fail closed when it is not found. Read staff (`admin`, `moderator` or `owner`) through the roles API by reflection. Stripping member status at join is verified on a local test server. The full table is on Server trust (see `hosting/server-trust.md`).

> **Note: Guards must agree on who is staff**
>
> A guard that keeps its own grant file, and has no grants yet, answers no for everyone on the settings check, which also blocks [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials)' settings board saves. Two mods guarding the same seam must read the same roles, or one will lock out the staff the other admits.

## Hardening a server without the identity service

A line that works with or without the roles API: the server only authenticates the caller and admits or rejects; it never decides which command is allowed. Per-command policy lives in the client in front (a Discord bot that maps Discord roles to allowed commands), untrusted users never hold a token, and every path fails closed.

Three techniques fit that design:

- **Forcing the dead requirement checks open.** With the identity service gone, `[DevOnly]`, `[LoggedInOnly]` and the permission attributes hide most of the console. A Harmony prefix forcing `Check` to true, applied only to the `Check` declared on each of those five types (`mi.Name == "Check" && mi.DeclaringType == t`), unlocked seven hidden modules (verified live). Leave `ClientOnly` and `EditorOnly` alone, because they correctly hide commands that would crash on a server, and patching the base class would surface them. After this, the console's token gate in front is the only access control there is.
- **Hardening [TavernLib](https://github.com/ModdingTavern/TavernLib)'s account store.** One prefix on `AuthManager.ManageAuthRequest` can stamp each join, refresh a backup of `users.json` from the pre-join content, and let your own writer wait out [TavernLib](https://github.com/ModdingTavern/TavernLib)'s unlocked read and write. A null config read can be repaired by reflection at boot, because [TavernLib](https://github.com/ModdingTavern/TavernLib), a plugin, reads its configs before any mod exists. Since [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.2 an empty file means an empty config (zero accounts, whitelist off, returning players registered again with colliding ids), so the repair rule is: key on empty file text or an account count below the backup's, never on null, never let a backup refresh shrink the backup, and never substitute an empty user list for a corrupt one. Failing joins is the safe outcome.
- **Identity from the login.** Stamp every action with `connection.UserInfo`, never `Player.UserInfo`.

> **Dead end: Patching `ServerConfigFile<T>` to repair configs**
>
> A postfix on `ServerConfigFile<T>.ReadFromFile` broke every join on [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.1. Under Mono, reference-type instantiations of a generic class share one native body, so three postfixes for three `T` landed on one body and the users read stored the wrong type. `Harmony.GetPatchInfo` reports every instantiation as patched while they collide. Never patch a method on a generic class; call it by reflection after [TavernLib](https://github.com/ModdingTavern/TavernLib)'s boot read.

The [TavernLib overhaul](https://github.com/ModdingTavern/TavernLib), merged on the 1.8.6 branch of the public repository and not yet in a release, moves the account store fixes into [TavernLib](https://github.com/ModdingTavern/TavernLib) itself (atomic writes under one lock, an `Update(Func<T, bool>)` read-change-write, last good copy kept on a bad read), which is the right home for them. How a server mod with many features is laid out is on Organising a large server mod (see `server/large-mod-architecture.md`).


---

# Messaging players from the server

File: `server/messaging-players.md`

Every way a server can put words in front of a player.

A server mod often needs to tell a player something: a welcome, a warning before a wipe, the result of a command, a cave layer they just entered. There is exactly one on-screen text channel that works against an unmodded client, and several more that need a client mod or go through objects in the world. This page lists each one with the exact call, what an unmodded client shows, its limits, and how to prove it worked.

| Channel | Needs a client mod | What the player sees |
|---|---|---|
| `PlayerCommunicationManager` | No | Head-locked text for a few seconds. |
| Console `player message` | No (needs [TavernLib](https://github.com/ModdingTavern/TavernLib) on the server) | The same text, sent from a tool. |
| Hidden player messages as data | Yes | Nothing, if the client mod swallows them. |
| A custom message type | Yes | Whatever the client mod draws. |
| Mail, the social tablet, friend cards | No, but the server must restore them | Native social surfaces. |
| Books, pages and info boards | No | Text on objects in the world. |

## The one channel every client shows: `PlayerCommunicationManager`

`PlayerCommunicationManager` is a singleton in the global namespace:

```csharp
PlayerCommunicationManager.Instance.SendMessageToPlayer(IPlayer player, string message, float displayDuration = 5f);
PlayerCommunicationManager.Instance.SendMessageToAllPlayers(string message, float displayDuration = 5f);
```

On the server, `SendMessageToPlayer` sends `syncMessage.SendToPlayer(player, new PlayerTextMessage(message, duration))`, a `MethodSyncStruct<PlayerTextMessage>` on `EntityMessageType.PlayerMessage`. The unmodded client already handles it: `HandlePlayerMessage` calls `PlayerController.MessageDisplay.Display(message, duration)`. The game uses this itself for AFK warnings and host-migration notices. `SendMessageToAllPlayers` loops `Player.AllPlayers`. Verified live.

A minimal use, announcing the cave layer a player walks into (the CaveLayer pattern): subscribe `Player.OnPlayerAdded`, subscribe each player's `player.ChunkManager.ChunkChanged`, resolve the `ICaveLayer` from the new chunk, and send:

```csharp
PlayerCommunicationManager.Instance.SendMessageToPlayer(player, "Cave Layer " + (id + 1), 4f);
```

Measured cost of one send is about 0.03 ms, so this is safe to call from gameplay hooks.

Limits and behaviour:

- **A new message replaces the current one.** The default display type is `ForceNextKillCurrent` (`MessageDisplay.Display(string message, float duration = 2f, DisplayMessageType type = 2)`). Two sends in quick succession show only the second. The enum also has `Queue`, `ForceNext` and `OnEmptyQueueOnly`, so code that calls `Display` with `Queue` stacks its lines, but the `PlayerMessage` path above passes no type and gets the default. Combine lines into one message, or space them out by the display duration.
- **A player still loading gets nothing.** If `player.PlayerController` is null the send is dropped with a warning. Skip such players. In practice a message sent within about 15 seconds of the join is not shown; 25 to 30 seconds works, which is why the public example bots wait 30 seconds before a welcome.
- **It is short.** About 90 characters show per popup, so split a longer text into separate sends spaced by the display duration.
- **It is plain text.** There is no styling, no history and no reply.

> **Dead end: Calling MessageDisplay.Display on the server**
>
> `PlayerController.MessageDisplay.Display` drives a client-local Unity text object. On the dedicated server that object is headless and not networked, so nothing reaches the player: a command written this way returns normally and shows nothing. Send through `PlayerCommunicationManager` instead. In a client mod, `PlayerController.Current.MessageDisplay.Display(msg, secs)` is the way to show local head-locked text to yourself.

> **Trap: A public mod shells out to a message command that is not there**
>
> **Cause.** The vanilla game assembly has no `player message` command: a scan finds 259 `[Command]` declarations and none named `message` or `msg`. The whole `player` module was cut when the original backend went away, though the mechanic underneath survived. The command you see on community servers comes from [TavernLib](https://github.com/ModdingTavern/TavernLib).
>
> **Rule.** A server mod calls `PlayerCommunicationManager` directly. Use the console command only from outside the game process.
>
> **Check.** Grep your mod for console strings containing `player message`.

## From a tool: the `player message` console command

[TavernLib](https://github.com/ModdingTavern/TavernLib) restores the `player` module, including:

```
player message <players> <message> [duration]
```

The 1.5.4 source signature is `void Message(PlayerList players, string message, float duration = 10f)`, and it calls the same manager. `players` is a `PlayerList`: a name, a numeric id, a comma list, or `*` for everyone. The duration is optional and defaults to 10 seconds; `player message * "<text>" <secs>` is verified from the public Discord bot.

This is what bots and launcher addons use. The public [tavern-client](https://github.com/Nyx12012/tavern-client) (Node) and [tavernpy](https://github.com/Nyx12012/tavernpy) (Python) console libraries wrap it in a `message()` helper. The Join_Leave_Alerts server addon by TheRavenSeb subscribes to `PlayerJoined` and `PlayerLeft` over the console websocket and sends `player message * "<name> has joined the game!"`.

### Welcome new players from a bot

1. Subscribe to `PlayerJoined` on the console websocket.
2. Read `event.data.user.username`.
3. Wait about 30 seconds.
4. Send `player message "<name>" "<text>"` through the library's helper, so the name and text are sanitised.

The libraries' sanitising rules are worth copying in any client of your own, because a quote in a value changes which command runs:

- A player name must match `[A-Za-z0-9 _.\-]{1,32}` and is sent quoted.
- Message text drops control characters (below 0x20, and 0x7F), `"` and `\`, is truncated to 500 characters, and an empty message after cleaning is refused.
- Refuse, do not escape, `"`, `'`, CR and LF in anything that reaches a command line. A name containing a space cannot be addressed once quotes are refused; use the numeric id.

> **Trap: The message command answers success and nobody saw it**
>
> **Cause.** `PlayerListConverter` silently skips a name or id it cannot resolve, the verb loops over nobody, and a `void` command answers with an empty `ResultString`, which reads as success. A player who is online but still loading also sees nothing.
>
> **Rule.** Check that the player is in `player list` before you send, and send no earlier than about 30 seconds after the join.
>
> **Check.** Send to a name that is not online and confirm your tool reports it, rather than a success.

The reply format is on The result envelope (see `server/result-envelope.md`), the transports on Reaching the console (see `integration/console-transports.md`), and the bot side on Discord bots (see `integration/discord-bots.md`).

## Hidden player messages as a data channel

Because every client already receives `PlayerMessage`, a mod pair can use it as a cheap server to client data channel: the server sends a text with a fixed prefix, and the client mod swallows it before it is displayed. VMan's [ATT Repair Shop Standalone](https://github.com/calebv2/ATT-Repair-Shop-Standalone) works this way, and our Quest port [Repair Shop Quest](https://github.com/TownshipHarbor/RepairShop) speaks the same protocol. The client announces itself with a console command (`repairshop ping <nonce>`, sent through `CommandSync`), and the server answers with messages such as `REPAIR_SHOP_READY_V1|<nonce>`, `REPAIR_SHOP_CLONE_V1|<id>`, `REPAIR_SHOP_WORKER_V2|`, `WORK_ITEM_V1|`, `STATION_V1|` and `SEQUENCE_V1|`. A prefix on `PlayerMessageDisplay.Display(string, float, DisplayMessageType)` on the client routes them and returns false so nothing is drawn. The Quest port is verified on a local test server only.

> **Rule: Send hidden messages only after the client announced itself**
>
> An unmodded client displays every `PlayerMessage`, so a prefixed data line would appear on its screen as text. Answer only a client that has sent a hello or ping, and keep each message small. It also shares the single display slot: a hidden message that the client fails to swallow will kill a real message on screen.

## A custom message type and a client mod

For anything richer (toasts, panels, chat, structured replies) the server sends its own `MessageType` on the KCP connection every player already holds, and a client mod draws it. An unmodded client logs "Unsupported message type" and skips it, so it sees nothing.

- On [TavernLib](https://github.com/ModdingTavern/TavernLib) the message type field is 8 bits wide on both ends, so numbers up to 255 are possible; on a stock build it is 5 bits (0 to 31). Check that both ends carry [TavernLib](https://github.com/ModdingTavern/TavernLib)'s widening before using a number above 31.
- Register with `connection.SetHandler((MessageType)n, handler)` and send with `connection.Send(channel, (MessageType)n, (conn, stream) => ...)`. `SetHandler` overwrites, so two mods on one number silently kill one of them: claim a number from Message number registry (see `reference/message-numbers.md`).
- One message is capped at about 1100 bytes, and 64 queued reliable packets force-disconnect the client. Chunk long text and rate-limit pushes; drop, never queue without bound.
- Send only to connections that said hello, so vanilla clients receive zero bytes.

The wire details are on Custom network messages (see `server/custom-messages.md`) and The game channel link (see `integration/game-channel.md`); what a client can draw is on In-game UI surfaces (see `client/ui-surfaces.md`) and HUD, map overlays and nameplates (see `client/hud-and-overlays.md`).

> **Trap: A feature switch on the client eats every other push**
>
> **Cause.** A client that tests `if (!Toasts) return;` before parsing the push discards every event type, not just toasts.
>
> **Rule.** Parse first, then gate each feature on its own event name.
>
> **Check.** Turn toasts off and confirm other pushes still arrive.

## Mail, the social tablet and friend cards

The game's social surfaces look dead on a self-hosted server, because the publisher's social API is gone, but every in-world surface reads one local object, `FriendshipManager` (one per `Player`, public `AddFriend(FriendshipInfo)`). A server mod can restore them, and they then work for unmodded clients. [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials), a two-sided mod, restores them for players whose games run it too; the client side is on Friends, chat and cross-server identity (see `client/social-and-chat.md`).

### The postbox

Mail is the only native way to send a player something while they are offline. `FriendSelector` on the postbox intersects `Player.Current.FriendshipManager.Friends` with an id set the server is meant to send over `EntityMessageType.SyncB`. Nothing sends it, and `SetPlayer(IPlayer)` has an empty body, so `CurrentFriend` stays -1 and `PostboxSender.CheckSend()` always bails.

- **Restore it** from the server by filling the selector's private `friends` list and invoking `syncFilter.SendToPlayer`. Verified live.
- **Refill on change.** The wheel fills only from `PostboxSender.SetupForPlayer`, called from `UpdateOwnership` when the holder changes, so refill it yourself when friends change.
- **The pick is an id.** It reaches the server through `PostboxSender.SyncSend` as an id, not an index.
- **Validate before the original runs.** `PostboxSender.Send` destroys the goods before its name lookups, which are dead. Validate in a prefix and never let a send that cannot complete reach the original, or the items are lost.
- **Offline delivery is native.** Mail to an absent recipient lands in their storage file. Each friend can be sent 3 times until they collect.

### The social tablet

The social tablet shows Recent Players plus per-player Add, Remove, Respond, Report, Ban and Unban pages. The dead calls behind it are `IRecentPlayersClient.GetAllAsync` and `RecordInteractionAsync`, `IUserApiClient.GetUserInfoAsync` and `IServerApiClient.GetServerAsync`. A report reaches the server as `SyncSocialTabletAction`; a server prefix there can take the reporter from the connection login and fire `ConsoleEvents.SocialTabletPlayerReported`, which a bot can forward to staff. Verified live. Take the reporter from the connection, not from the tablet's payload or `Player.UserInfo` (see Players, connections and identity (see `server/players-and-identity.md`)).

### Friend cards

The friend request card is `FriendRequestToken : ActionItem` (global namespace, non-generic, so patchable). The two consent halves go from client to server on the token entity, and the second to land within `TimeoutTime = 2f` calls `AddFriend()`. That method is `async void` and awaits `SocialClient.GetFriendship` and then `SocialService.RequestFriend`; a faulted await silently skips the friendship events, effects and fade, and the card hangs in the hand. A server-side stand-in must answer `GetFriendship` with null and `CreateFriendshipBetweenUsers` synchronously. `FriendRequestedType.Befriended = 0` is the default, so a refusal has to be set explicitly. The two sync fields are cross-wired (the field named `syncFriendshipRequestEffect` is registered on `EntityMessageType.syncFriendshipRequest` and the other way round), so bind by field name.

## Text in the world

For information that should stay up rather than flash past, put it on an object. Books, pages and info boards are written content that unmodded clients render; they are covered on Books, pages and info boards (see `systems/books-and-boards.md`). VMan's [Live Info Boards](https://github.com/calebv2/Live-Info-Boards) is a server mod that keeps boards updated with live text; its source is public and it has no release.

## Choosing a channel

- A short notice to everyone, from a mod: `SendMessageToAllPlayers`.
- A notice from a bot, panel or addon: `player message` over the console, with the sanitising rules above.
- Something the player must still see tomorrow: an info board or mail.
- Anything interactive or longer than one line: a custom message type and a client mod, with the stock message as the fallback for players without it.

> **Check: Prove a message reached the player**
>
> On a local server with a flatscreen client joined for more than 30 seconds, send the message and look at the client: the text appears head-locked for the duration. Then send two messages back to back and confirm only the second is shown, which proves you understand the replacement behaviour before relying on it.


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

# Spawning and save strings

File: `server/spawning.md`

Creating items and structures from code and from text.

This page is the working recipe for putting things into the world from a server mod: spawning a prefab by hash, putting an item into a container, spawning from a save string, exporting one, placing a structure, and removing what you made. It assumes you know how prefabs and hashes work (entities, prefabs and hashes (see `server/entities-and-prefabs.md`)). The save string format itself, and the tools for writing one by hand, are covered in save strings (see `systems/save-strings.md`).

## Prerequisites

- A server mod. Real spawning is server-only, full stop. Every spawn console command is `[ServerOnly]` and routes through networked `SpawnHelper.Spawn`; `ClientSpawnManager.SpawnInternal` refuses with "Cant spawn as client", and `SpawnUnchunked` on a client throws a null reference rather than giving a local ghost (decompile; the client case was never run live). For a client-local visual, `Object.Instantiate` a loaded GameObject and strip its networking and gameplay components while it is inactive.
- Code running on the Unity main thread, inside a console command or your module's tick. Not inside a `ConsoleEvents` handler, which runs on a background task (see the chunk grid (see `server/chunks.md`)).
- The prefab hash of what you want. Console `spawn` and `SpawnHelper` take the **prefab** hash, not the Item hash: the medium potion bottle is prefab `23644`, while its item is `37408`.

## Spawning a prefab into the world

```csharp
static bool _spawnSetupsPrepared;

static string SpawnAt(uint hash, Vector3 pos)
{
    if (!_spawnSetupsPrepared)
    {
        try { PrefabManager.PrepareSpawnSetups(); } catch { }
        _spawnSetupsPrepared = true;
    }
    NetworkPrefab prefab = PrefabManager.GetPrefab(hash);
    if (prefab == null) return "no prefab with hash " + hash;

    NetworkEntity spawned = SpawnHelper.Spawn(prefab, SpawnData.Default, null, pos, Quaternion.identity);
    if (spawned == null) return "SpawnHelper returned null";
    spawned.Chunk = LocationChunkHelper.GetBestContaining(pos);
    return "spawned " + spawned.Identifier;
}
```

This exact call shape is verified live. Keep it as written:

- The `null` third argument resolves to the overload that takes a `Chunk` only because argument four is a `Vector3`. Changing the argument types can silently pick another overload.
- **Always set `Chunk` after the spawn.** An entity without a chunk does not persist. `LocationChunkHelper.GetBestContaining(pos)` returns `null` when nothing is loaded at that position, and indoors it can return the coarse global chunk. If it returns `null`, do not spawn there.
- Call `PrepareSpawnSetups()` once before the first `GetPrefab` or `AllPrefabs` walk.

`SpawnHelper.Spawn` from a mod never checks `CanBeSpawnedThroughCommand`, so a command-blocked prefab spawns fine from code.

> **Trap: NullReferenceException from a spawn in a background module**
>
> **Cause.** `SpawnCommandModule.Spawn` reads `CommandService.CurrentContext`, which is null outside a console command.
>
> **Rule.** Call `SpawnHelper` directly from modules. The command module's pouch path (spawn `CommonPrefabs.PouchPrefab`, then `DockInto` the stack) is still worth reading as a reference for stackable counts.
>
> **Check.** Run your feature from a timer, not only from the console.

### In front of a player

There is no verified server path that puts an item straight into a player's hand. The idiom used in production is to spawn at chest height, an arm's length in front of the player, where they can grab it:

```csharp
Vector3 fwd = pc.transform.forward; fwd.y = 0f;
if (fwd.sqrMagnitude < 0.001f) fwd = Vector3.forward;
fwd.Normalize();
Vector3 pos = pc.transform.position + fwd * 0.9f + Vector3.up * 1.1f;
```

`pc` is the player's `PlayerController`. Item physics is server-authoritative, so the item falls and settles the same for everyone (clients snap to the server within about 2 s). If you need the item to arrive somewhere certain, dock it into a belt or bag slot instead.

## Spawning into a container

The correct give or insert shape is unchunked, then dock:

```csharp
NetworkEntity e = SpawnHelper.SpawnUnchunked(prefab, SpawnData.Default);
Pickup pickup = e.CommonPickup;
PickupDock.AllowedResult r = pickup.DockInto(null, dock, count, true);
if (r != PickupDock.AllowedResult.Ok)
{
    if (e.Spawner != null) e.Spawner.Destroy(e);
    else e.SceneDestroy();
}
```

- `DockInto(Interactor interactor, PickupDock dock, int quantity, bool isInstantMovementForced = false)` accepts a null interactor. That is the server path, used by about 40 call sites in the game.
- `DockInto` sets `ChunkingParent = dock.Entity`, so the dock supplies chunking. Spawning into the world first leaves a loose item on the ground for the frames before it docks.
- Pass a real `quantity`. With `quantity > 0` the server runs `dock.CheckAllowed(...)` and aborts on anything but `Ok`. `quantity: 0` skips the check entirely, which some game call sites use to force a dock. Never force.
- `DockInto` returns `Ok` at once when the destination is already the pickup's current dock, so refuse a move onto itself yourself.

> **Trap: A failed give leaves a duplicate item on the floor**
>
> **Cause.** The spawn succeeded, the dock refused, and nothing destroyed the spawned entity.
>
> **Rule.** If the dock does not return `Ok`, destroy the entity: `e.Spawner.Destroy(e)`, falling back to `e.SceneDestroy()`. This is the one way an inventory feature quietly inflates an economy.
>
> **Check.** Give an item to a full belt and count the floor afterwards.

To test an item type against a dock without spawning anything, call `CheckAllowed(Item)` with the prefab's item, reachable as `prefab.Entity.CommonPickup.Item`. It compares the type with what is docked, or on an empty dock with the dock settings' lists, and nothing else: it skips the stack limit, the crafted item rules, the size limits and the dock filters, so `Ok` from it can still end in a refusal. The other overload, `CheckAllowed(Interactor, Pickup, int, out PickupDock finalDock)`, can reassign the destination: render `finalDock` in any preview, not the dock you asked about.

For a stack straight into a dock, the game also has `SpawnHelper.SpawnDocked`, with two overloads: `(Item, int, SpawnData, PickupDock, Chunk, Action<Pickup>)` and `(uint, int, SpawnData, PickupDock, Chunk, Action<Pickup>)`. The `Action<Pickup>` can be left out: `SpawnDocked(item, count, SpawnData.Default, dock, null)` returns a `bool`. Re-read the dock afterwards rather than trusting that return value. Returning goods to a shelf this way is verified on a local test server. A `DockFilter` you put on a dock refuses the server's own `SpawnDocked` too.

Which docks to target, the `Docks` versus `TotalDocks` trap and the slot address grammar are on items, containers and inventory (see `server/items-and-containers.md`).

## Save strings

Every dynamic object (a loose item, a chest with its contents, a crafted assembly, a filled potion) serialises to one string of unsigned integers:

```
<prefab hash>,<size>,<uint>,<uint>,...|<component version table>
```

The string carries the item and all its modifiers, so it is the complete description of an object. Before accepting one from a caller, validate the charset: digits, commas, pipes and whitespace only, with at least one `|`.

### Export and import from code

```csharp
string s = SavedDynamicObject.GetSaveOf(entity.PrefabRoot).StringVersion();

NetworkEntity e = SerializedSavedDynamicObject.SpawnFromString(s, SaveMode.Base);
if (e != null) e.Chunk = LocationChunkHelper.GetBestContaining(pos);
```

- Export from `PrefabRoot`, so docked children and mounted parts ride along.
- `SpawnFromString` ignores the `SaveMode` you pass and sets no chunk: assign one yourself, as with `SpawnHelper.Spawn`. Assigning a chunk that is not loaded swallows the object into that chunk's save or destroys it.
- The object lands at the position encoded in the string. To place it elsewhere, set `transform.position` and `rotation` after the spawn, assign the chunk, then call `entity.ForcePositionSync()`; the reposition is broadcast separately from the spawn.
- `SpawnFromString` catches its own exceptions and returns `null`. Check for it.
- `SavedDynamicObject.GetPositionlessSaveOf(...)` exists and compiles for inventory backups; it has not been proven live.

A restore path should spawn from the string first, then destroy the old object, then dock. A stale string throws, and spawning first makes that failure free.

### From the console

| Command | What it does |
|---|---|
| `spawn <players> <prefab> [count]` | Spawns a registered prefab at each player. |
| `spawn find <name>` | Lists command-spawnable prefabs matching a substring. |
| `spawn string <player> <string>` | Spawns a string in front of the player, ignoring its baked position and rotation. The reply carries the new `"Identifier"`. |
| `spawn string-raw <string>` | Spawns at the baked position and rotation. |
| `select <id>` then `select tostring` | Prints an entity's save string. |
| `repeat <count> <interval> <command>` | Native repeat, handy for bulk spawns. |

The stock `spawn` and `select` modules are marked `[NonSimpleServer("debug_features")]`. They work on a normal server; on a simple server (a [TavernLib](https://github.com/ModdingTavern/TavernLib) `/questScene` server) a caller without the `debug_features` policy gets "Command not found". [TavernLib](https://github.com/ModdingTavern/TavernLib)'s own console token carries that policy. The full list is on the stock command catalogue (see `server/command-catalogue.md`).

> **Trap: \"incorrect parameter types\" for a prefab that exists**
>
> **Cause.** The console's `NetworkPrefabConverter` refuses any prefab with `CanBeSpawnedThroughCommand == false`, and it dereferences the lookup before null-checking, so an unknown name also surfaces as a type error rather than "not found". The gate is only in the parser.
>
> **Rule.** Read the message as "unknown or command-blocked". Spawn a blocked prefab from a save string (`spawn string`), or from a mod through `SpawnHelper.Spawn` or an editor paste command.
>
> **Check.** `spawn find <name>` lists only command-spawnable prefabs; compare with an `AllPrefabs` dump.

> **Trap: `select tostring` throws over the HTTP console**
>
> **Cause.** Each HTTP request to the console gets a fresh command context, so the selection made by `select <id>` is gone when `select tostring` runs.
>
> **Rule.** Over a remote transport, use a verb of your own that takes the entity id as an argument and calls the same `SavedDynamicObject.GetSaveOf(e).StringVersion()`.
>
> **Check.** Run both commands over the transport you actually use.

### Strings cannot edit a live object

Save strings are consumed only at entity birth. `SpawnFromString` always makes a new entity, and the deserialise half (`LoadInto`) runs only from spawn and chunk init paths. There is no server API that rewrites a live entity's data in place. The only live mutation is transform-only: write `transform.position` or `rotation`, then `entity.ForcePositionSync()` (the idiom the native `select` module uses).

So editing is capture, edit, replace: export the string, change it, spawn the new string at the old transform, and only when the new entity stands, destroy the old one. The replacement gets a new entity id. `SerializedSavedDynamicObject.GetFromString(str).LoadInto(existingEntity, SaveMode)` would keep the id, but whether it re-broadcasts to connected clients is unproven, so do not offer it as a live edit. [ATT Prefab Editor](https://github.com/calebv2/ATT-Prefab-Editor) is a public editor built on capture, edit, replace.

### Traps in strings you did not capture yourself

- **Old strings have no `|` table.** `GetFromString` splits on `|`; with no tail it decodes with `SavingSystem.LatestChunkVersioning`, which misreads old bytes, and `SpawnFromString` returns `null`. Community archives from 2020 to 2023 and one older community tool that dropped the table on save are affected. Recover by spawning one current copy of the same hash, taking its string, rewriting words 3 to 10 (position, rotation, scale) and pasting, or by transcoding with each component's version picked by bit length, which keeps contents.
- **`AdditionalStaticContent` rawData "0".** An upgraded old string can carry it, and the station then has no body on either end (an invisible lectern whose book falls through). Set it to "1" before pasting.
- **Colours are 0 to 1 floats** on all four channels. 0 to 255 values spawn without error and clamp to white. If a source value is above 1, divide the whole triplet by 255 together.
- **A pouch of N items is one child plus a count**: `{dockedTypeHash, quantity, childIndex}` on the `PickupDock` entity, where `dockedTypeHash` is the Item registry hash, not the prefab hash (Flint `39484` docks as `42570`). Read it from the item list (see `reference/item-list.md`), then confirm it against one real pouch: only Flint has been checked that way.
- **An InfoBoard string holds only a file name.** The text lives in the save folder's `InfoBoard/<identifier>` file; set it with `settings infoboard <identifier> <value>`.
- **Mount joints are not docks.** A guard on a stick or a wedge in a tree is a Unity `Joint` on the mounted item with `connectedBody` set to the base. Mounted parts ride inside the base's string.
- **Live and hand-written strings differ in length.** A live capture carries the full 165-entry version tail; a canonical re-encode of the same object was 443 characters against 2,494. Both spawn.

## Placing a structure

A structure is a list of save strings with positions, and every part is a shipped prefab, so stock clients see it with no client mod. A workable file format is JSON: `prefabs[]` with `string`, `hash`, `Position {x,y,z}`, `scale` and `rotquaternion {x,y,z,w}`.

1. Build it on a test server, or capture each part's string.
2. Store offsets from a capture centre rather than world coordinates, so the structure can be dropped anywhere.
3. Place it from a mod: spawn each string with `SpawnFromString`, move it to `target + offset` plus a 0.05 m lift so nothing spawns clipped into the ground, assign a chunk, `ForcePositionSync()`.
4. Time-slice large placements. 3 entities per frame, with a cap of 500 entities per structure on both capture and place, holds up.
5. Make placement preview-gated: without a trailing `confirm` the verb prints the per-prefab breakdown and target and spawns nothing.
6. Make sure the target chunks are fully loaded (see the chunk grid (see `server/chunks.md`)), run `save now`, restart, and look again.

A capture should take only free items (not docked, not held, not environmental, not mounted) and furniture that carries docks, so a chest's contents ride inside its own string. Exclude player and character entities. When testing whether something is mounted for a capture, count a `Joint` only if its `connectedBody` sits under a different `NetworkEntity` root, under none, or is null: an "any joint" test skips every lidded chest, because the lid hinge is a joint. On any error, treat it as mounted.

Spawned crafting stations (54 prefabs, among them the forge, smelter, anvil, cooking stand, both mould presses, recycler, barrels and lamps) need a server-side body built for them, or items fall through. The fix is in containers, fixtures and teleporters (see `systems/containers-and-fixtures.md`) and the world-building pages under caves, domains and custom worlds (see `systems/caves-domains-islands.md`).

## Finding loose items

The game's own free-floating test in `Pickup` is `Entity.Parent == null && !isEnvironmentalJoint && !isChunkingParentStatic && IsNetworked`. A cleanup job needs a stricter one. This predicate is verified live except for the joint clause, which is built, not run, and every clause is there for a reason:

```csharp
static bool IsLoose(NetworkEntity e)
{
    if (e == null || e.Parent != null || e.IsBeingDestroyed) return false;
    Pickup p = e.CommonPickup;
    if (p == null) return false;
    if (p.IsDocked || p.IsInteractedWith) return false;
    if (p.IsEnvironmental || p.IsChunkingParentStatic) return false;
    if (IsMounted(e)) return false;
    return true;
}

static bool IsMounted(NetworkEntity e)
{
    try
    {
        Joint[] joints = e.GetComponentsInChildren<Joint>(true);
        return joints != null && joints.Length > 0;
    }
    catch { return true; }
}
```

Items in chests, racks, belts, backs and on players are all docked, so the predicate never touches storage or equipment. Held in hand is `IsInteractedWith` (`Interactable.Interactors` non-empty). Without `IsMounted`, a sweep eats mounted parts: a guard and pouches mounted on a player's held stick are loose by every other clause, and only the held stick survives. Hand joints are destroyed on release, so any joint left means "attached to something". Fail closed: if you cannot tell, do not delete.

> **Rule: Count before you destroy**
>
> Ship a dry run first: a count verb that reports how many loose items and prefabs match, and a separate run verb that takes the same filter and a maximum. Let a numeric filter mean a prefab hash and anything else a normalised name substring, and re-read a protect list of name substrings on every call. See persistence, dry runs and undo (see `server/persistence-and-safety.md`).

## Destroying

```csharp
if (e.Spawner != null) e.Spawner.Destroy(e);
else e.SceneDestroy();
```

The first is what native `select destroy` does, the second what `wacky destroy` does. `wacky destroy` is a silent no-op unless the id is an unparented prefab root. `pickup.Entity.SceneDestroy()` takes docked children with it, so destroying a pouch destroys its contents. A removal reaches disk only on `save now`.

> **Dead end: `wacky destroy-free` as a safe cleanup**
>
> `wacky destroy-free` and `destroyall` are absent from the stock game assembly that [TavernLib](https://github.com/ModdingTavern/TavernLib) vendors, and present in the patched `Root.Township.dll` that [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) runs. So a bot command calling `destroy-free` that did nothing on one server works on another. Run on a local test server, `destroy-free` removed only items on the ground (a held item and a bagged one survived), but it has no dry run, no count, and clears shelves and open crates, which have no docks. Use the predicate above with `Spawner.Destroy`.

Never destroy scene network entities (chunks, managers, spawn areas including the spawn point): destroying one empties its id link and leaves the object. Never destroy an ATM a player has open. A Discovery Landmark or Map Board carries a Landmark, so destroying it removes the marker from online players' saves.

## What goes wrong

| Symptom | Cause | Fix |
|---|---|---|
| Spawned object is gone after a restart | No `Chunk` assigned, or the chunk was not fully loaded, or no `save now` | Assign `GetBestContaining`, wait for `IsFullyLoaded`, save, restart |
| `SpawnFromString` returns null | Missing or wrong `\|` version table | Rebuild from a current capture or transcode |
| "incorrect parameter types" | Unknown or command-blocked prefab | Spawn from a string or from code |
| "Cant spawn as client" or an NRE in a client mod | Spawning is server-only | Move it to the server half |
| NRE from a module timer | `SpawnCommandModule.Spawn` outside a command | Use `SpawnHelper` |
| Duplicate item on the floor after a failed give | Orphan not destroyed | Destroy when `DockInto` is not `Ok` |
| Item briefly on the ground before docking | Spawned chunked | `SpawnUnchunked`, then `DockInto` |
| Items fall through a spawned forge | No server body for the station | Station body fix |
| Potion spawns white | 0 to 255 colours | 0 to 1 floats |
| Wrong thing spawns | Item hash used where a prefab hash belongs | Use the prefab hash |

More traps are on the items, entities and world trap page (see `traps/items-entities-world.md`).


---

# The chunk grid

File: `server/chunks.md`

How the world is divided, and the split between a player's chunk and their body's chunk.

The world is split into chunks, and almost everything a server mod does depends on them: which entities exist right now, where a spawned object is saved, which player is "in" an area, and whether a cleanup job sees anything at all. This page covers the chunk types and names, how to look a chunk up, how the server loads chunks, the trap that makes a player's own chunk read as "Global Chunk", and what that means for area effects and cleanup jobs.

## The grid and the chunk types

The PC overworld (scene "Overworld Chunked") is one Unity terrain of 4096 by 4096 metres, covered by 4096 overworld chunks of 64 m each. Every chunk is itself a network entity. On top of the grid sit hand-authored chunks for building interiors and cave entrances, one chunk per cave layer, and a global chunk that holds things which must replicate everywhere.

| Type | Example `ChunkIdentifier` | `ChunkRegion` |
|---|---|---|
| `Alta.Chunks.OverworldChunk : LocationChunk` | `Chunk 17-33` | `overworld` |
| `Alta.Chunks.CaveLayerChunk` | `Cave Layer 0`, `Cave Layer 1` | `caves` |
| Hand-authored `Alta.Chunks.LocationChunk` | `Townhall Building Chunk`, `Blacksmith Building Chunk` | `town`, `townHall` |
| Hand-authored `LocationChunk` | `Mine Entrance 3`, `Mine Entrance 4`, `Mine Entrance 5` | `caves` |
| Global chunk | `Global Chunk` | |

`OverworldChunk` carries `GridXIndex` and `GridZIndex` (ints) and a static `CreateChunkIdentifier(x, y)` that produces `"Chunk {x}-{y}"`. That string is the familiar `##-##` chunk naming players and admins use. These types and identifiers were captured live from chunk transitions.

Position does not imply a single chunk. One box can touch several chunks (the Town Hall plot touches three), and a building interior is often its own chunk, so a player standing inside the Town Hall is in `Townhall Building Chunk`, not in `Chunk 17-33`.

## Looking chunks up

```csharp
Chunk.ChunksByIdentifier
Chunk.ChunksByIndex
chunk.ChunkIdentifier
chunk.name
chunk.Index

LocationChunkHelper.GetBestContaining(Vector3 position)
LocationChunkHelper.GetChunksWithinRadius(...)
LocationChunkHelper.RegisterOtherChunk(chunk)
```

- `Chunk.ChunksByIdentifier` is a static `Dictionary<string, Chunk>`: resolve a chunk by its name.
- `Chunk.ChunksByIndex` is a static `Dictionary<uint, Chunk>` keyed by a **runtime** index, not by grid position.
- `chunk.ChunkIdentifier` is the clean name (`Cave Layer 3`). `chunk.name` is the Unity object name, `"{entityId} - {name}"` (`123 - Cave Layer 3`). Prefer `ChunkIdentifier` for display and for keys.
- `GetBestContaining(pos)` maps a position to a chunk and returns `null` if nothing is loaded there. Indoors it can return the coarse global chunk. Test `is OverworldChunk` before reading `GridXIndex` and `GridZIndex`.
- `RegisterOtherChunk` is how the game adds a runtime chunk (Domains use it, see below).

> **Trap: A chunk lookup by its object name finds the wrong chunk**
>
> **Cause.** The identifier is not derived from the Unity object name. A probe saw the object `Cave Entrance Chunk 3` carry `ChunkIdentifier = Mine Entrance 3`.
>
> **Rule.** Never guess one from the other. Key on `ChunkIdentifier`.
>
> **Check.** Log both for every chunk in `Chunk.ChunksByIdentifier` once.

### Cave layers

`LocationChunk.ChunkRegion` is a serialized field defaulting to `overworld`. `CaveLayerChunk` hard-codes `caves`, but so do the three `Mine Entrance` chunks, which are not cave layers at all (plain `LocationChunk`, no `ICaveLayer` by any lookup route). Verified by a runtime probe.

> **Trap: Mine entrances are counted as cave layers**
>
> **Cause.** `ChunkRegion == caves` is true for the Mine Entrance chunks.
>
> **Rule.** The only safe "is this a cave layer" test is resolving an `Alta.Chunks.ICaveLayer`: try `GetComponent`, then `GetComponentInParent`, then `GetComponentInChildren` (a hand-built layer can sit on a parent).
>
> **Check.** Walk into a mine entrance and into layer 1 and log both results.

`ICaveLayer` exposes `LayerIdentifier` (int, the first layer is `0`), `Depth` (reads 0 on every real layer, useless), `Manager`, `Chunk` and `GetIdentifier(int)`. It is implemented by `CaveLayerStreamer` (procedural; `GetIdentifier(layer)` returns `"Cave Layer {layer}"`) and `StaticCaveChunk` (hand-authored special layers; `GetIdentifier` returns the prefab-authored `ChunkIdentifier` unchanged). Never parse a layer number out of a chunk name: read `LayerIdentifier`. The game never shows players a layer number, so if your mod shows one, `LayerIdentifier + 1` reads better than a layer 0; that number then deliberately does not match `ChunkIdentifier`. More on layers is in caves, domains and custom worlds (see `systems/caves-domains-islands.md`).

## A player's chunk is not on the Player

Reading the chunk from the `Player` silently reports the wrong chunk for every player, and nothing errors. Verified live.

There are two network entities per player, chunked differently on purpose:

- The `Player` object (the connection and user) is pinned to `Scene.GlobalChunk` at spawn and never moved, so it replicates to everyone wherever the body is.
- The `PlayerController` (the body) carries the real `LocationChunk`, set as the body moves (`PlayerChunkManager.LoadFromPosition`).

So `p.Chunk` always says "Global Chunk", and `/position` reports the same. `p.PositionChunk` does not save you: its default getter returns the chunker parent's `PositionChunk` if there is one and `Chunk` otherwise, and the Player entity has no chunker parent, so it collapses back to the global chunk.

```csharp
LocationChunk c = p.ChunkManager.Chunk;
if (c == null && p.PlayerController != null) c = p.PlayerController.Entity.Chunk;
```

`p.ChunkManager.Chunk` is authoritative; the body's `Entity.Chunk` is the fallback. When a player is not spawned (`PlayerController` null, for example during loading), neither answers, and your code should treat the player as nowhere.

> **Check: Prove you read the right chunk**
>
> Log both `p.Chunk.ChunkIdentifier` and `p.ChunkManager.Chunk.ChunkIdentifier` while a player walks from the overworld into a building and down into a cave layer. The first stays "Global Chunk"; the second must change at each step.

## Watching a player change chunk

| Route | Thread | Gives | Weakness |
|---|---|---|---|
| `Player.OnPlayerAdded` (static `Action<Player>`), then `player.ChunkManager`, then `PlayerChunkManager.ChunkChanged` (`event Action<LocationChunk>`) | Unity main thread | The `LocationChunk` object | Subscribe and unsubscribe per player; fires for every chunk |
| `ConsoleEvents.PlayerMovedChunk` | Background | Chunk name strings only | Must marshal to the main thread; breaks on special layers |
| Harmony on `CaveLayerChunk.PlayerEnteredChunk` | Main | The exact layer, caves only | Needs Harmony; skipped when `PlayerController` is null |

Route 1 is the one to use, and it is verified safe: on the server `ChunkManager` is constructed in `Player.Initialize` before `OnPlayerAdded` fires. It is what CaveLayer runs on.

```csharp
Player.OnPlayerAdded += OnAdded;

static void OnAdded(Player player)
{
    if (!NetworkSceneManager.IsServer) return;
    uint id = player.Identifier;
    player.ChunkManager.ChunkChanged += delegate (LocationChunk chunk) { OnChunk(id, chunk); };
}
```

> **Trap: Unity calls from a ConsoleEvents handler fault at random**
>
> **Cause.** `ConsoleEvent.Invoke` queues onto a static `BlockingCollection` drained by a background `Task`, so every `ConsoleEvents.*.Invoked` handler runs off the Unity main thread. Calling anything Unity-touching there, including `PlayerCommunicationManager.SendMessageToPlayer`, is a threading bug. `ConsoleEvent<T>.Invoke` also short-circuits when nothing listens.
>
> **Rule.** Use `ChunkChanged`, or marshal the work to the main thread.
>
> **Check.** Log `Thread.CurrentThread.ManagedThreadId` in the handler and in `OnUpdate`.

Two behaviours of `ChunkChanged` you must code around, both found by building against it:

- **`PlayerChunkManager.HandleLeave()` re-raises `ChunkChanged` with the chunk the player is already standing in.** It nulls `Chunk` first, invokes with the old one, and runs before `OnPlayerRemoved`. A dedup on the last value is what keeps a disconnect silent. It is load-bearing, not an optimisation.
- **Key per-player state on `player.Identifier` (`uint`), never on the `Player` object.** `UnityEngine.Object.Equals` treats any two destroyed objects as equal, and `OnPlayerRemoved` fires from `Player.OnDestroy`, so a `Dictionary<Player, T>` is a guaranteed leak or mix-up.

## Loading chunks on the server

A headless server loads chunks per player, from the `PlayerController`'s `LocomotionController` position. The loader depends on the player's platform (`PlayerChunkManager.SetLoader`), verified on a local test server:

| Platform | Loader | What stays loaded |
|---|---|---|
| PC | `NormalChunkLoader` | 3 chunks around the player, 192 m. The only loader `quality static-load-x` scales. |
| Quest | `OptimisedChunkLoader` | Chunks touching a 20 m box (`StreamingSettings.loadBounds`), kept within a 50 x 30 x 50 `unloadBounds` |
| PC and Quest bits both set | None | `LoadFromPosition` throws a null reference and the player is stuck loading |

A Quest player who sees a blank chunk while walking is seeing the server's loader, not a client fault. More on that in the Quest build (see `quest/the-quest-build.md`).

A Fly mode player gets a `FlyCamPlayer` body on the server, which also drives streaming. That body is a separate root `NetworkEntity` with `SaveMode.Ignore` and is not a `Player`; tell it apart with `GetComponent<PlayerController>()`.

Each `LocationChunk` lists its streamed content three times: `NormalPointer` (PC), `androidNormalPointer` (Quest) and `ColliderOnlyPointer` (headless server, colliders only). Streaming goes through `Alta.Chunks.ChunkPrefabPointer.LoadAndUnload(float)`. Never edit the pointer lists at runtime: the pointer count is frozen.

### Force-loading an area

To work on an area nobody is standing in, force-load it:

- `Chunk.IsForceLoaded` is one shared bool with no reference count, and `ChunkPhysicsResolver` flips it while the server is empty. Re-assert it for the whole duration of your work and release it when done.
- Wait on `Chunk.IsFullyLoaded`, not `IsLoaded`, which flips first.

> **Trap: A restored object vanishes**
>
> **Cause.** Setting `Chunk` to a chunk that is not fully loaded swallows the object into that chunk's save or destroys it.
>
> **Rule.** Force-load, wait for `IsFullyLoaded`, then spawn or restore.
>
> **Check.** Restore into an empty area with nobody near, `save now`, restart, walk there.

## Chunk saves

Each chunk saves to `<save folder>/Chunks/<identifier>.bytes`, readable with `ChunkSaveFormat.ReadFrom`. A saved root is exactly what `SaveEntities` writes: `Prefab.SaveMode == Base && Parent == null && ChunkingParent == null`. Docked and held items have a `ChunkingParent` and ride inside their root's string.

- `Chunk.Save` swallows errors and skips a chunk that is still loading. `SaveWorld(true)`, the console `save now`, is synchronous.
- A faulted instant save stops autosave until a `save now` succeeds.
- Stopping or restarting a server container does not save. Run `save now` first.
- Only a restart proves persistence.
- Timers save as absolute times, so a capture never contains a lit fire.

A forced scene on the default local profile saves into the overworld's save folder and overwrites its chunk files, including its Global Chunk. See worlds and scenes (see `systems/worlds-and-scenes.md`) before you force one.

## Runtime chunks

Two parts of the game build chunks at runtime, and both are useful models:

- **Domains.** `DomainController.CreateDomainForPlayer(IPlayer)` spawns a `Domain` at `(0, -200, idx * 400)`, one slot per player, recycled. Each owns its own `LocationChunk`, registered with `LocationChunkHelper.RegisterOtherChunk` and pushed to clients, then cleared (`Chunk.ClearSave()`, `ClearEntities()`) so every visit is fresh. The player's own save is blocked while inside. A player in the blacksmith tutorial reads "Domain Chunk" (verified in VR).
- **`GymnasiumChunkResizer`** in the shipped Gymnasium scene (an editor tool) is a worked example of building a `LocationChunk` grid in code: objects named `"{x}-{z}"` with `ChunkIdentifier` `"gym {x}-{z}"`, 100 m tall, with 8-way adjacency.

## What this means for area effects and cleanup jobs

- **Use the body's chunk for "where is this player".** Anything that announces, gates or charges by area (cave layer messages, no-build zones, an arena) must read `p.ChunkManager.Chunk`. Reading `p.Chunk` makes every player appear in the global chunk.
- **Test region by type, not by enum.** `ChunkRegion == caves` includes mine entrances; `ChunkRegion == overworld` is the default for anything not set. Resolve `ICaveLayer` or check `is OverworldChunk`.
- **A position can sit in several chunks.** For a box-shaped area, collect chunks with `GetChunksWithinRadius` or test entity positions against the box, not one chunk name.
- **A cleanup job only sees loaded chunks.** A sweep on an empty server finds almost nothing. Either accept "clean what is loaded around players", or force-load the target chunks, wait for `IsFullyLoaded`, run, save, and release.
- **Destroy only what you can prove you own.** Never remove chunk entities, managers or spawn areas. Use the loose-item predicate in spawning (see `server/spawning.md`), count first, then run.
- **Removals and placements reach disk on save.** Run `save now` after a job and prove it with a restart.
- **Main thread only.** Drive area logic from `ChunkChanged` or your module tick, never from a `ConsoleEvents` handler.
- **Teleports need a loaded destination.** Teleporting a player to `0,0,0` or to a place with no chunk leaves them with no hands, because no chunk streams in. Validate finite coordinates, not the origin, and `LocationChunkHelper.GetBestContaining(to) != null` before `PlayerController.ForceTeleportTo`. See stats, health and buffs (see `server/stats-health-buffs.md`).

A read-only inspection verb of your own only needs to iterate `Chunk.ChunksByIdentifier` and `ChunksByIndex` and read each chunk's region and grid indices (research only). Hide the 4096 grid chunks by default and list only the hand-named ones, or the output is unreadable.

Related: entities, prefabs and hashes (see `server/entities-and-prefabs.md`), players, connections and identity (see `server/players-and-identity.md`), and the items, entities and world trap page (see `traps/items-entities-world.md`).


---

# Items, containers and inventory

File: `server/items-and-containers.md`

Reading and changing what a player or a chest holds.

Everything a player carries and everything a chest holds is the same machinery: single-slot docks, arrays of docks, and pickups that may carry docks of their own. This page covers the types and members involved, how to read a player's or a container's contents without double counting, how to remove, move and give items so vanilla clients see it correctly, and how to design an inventory read and edit command on top of it. All of it is server-side work: the server is authoritative for items, so a change made here replicates to unmodded clients.

For finding entities and prefab hashes see Entities, prefabs and hashes (see `server/entities-and-prefabs.md`); for creating items from a hash or a save string see Spawning and save strings (see `server/spawning.md`). The world fixtures built on these types (chests, bags, racks, teleporters) are covered in Containers, fixtures and teleporters (see `systems/containers-and-fixtures.md`).

## The types

Namespaces matter here. `Pickup`, `Controller`, `Interactor`, `PlayerController` and `PickupDockGroup` live in the global namespace. `PlayerCharacter` lives in `Alta.Character`. `PickupDock`, `DockArray`, `Item` and `PersonalChunk` live in `Alta.Inventory`.

### PickupDock: one slot

`Alta.Inventory.PickupDock : Interactable` is exactly one slot. Its read members:

| Member | Meaning |
|---|---|
| `HasDockedPickup` | the slot is occupied |
| `DockedPickup` | the `Pickup` in the slot |
| `QuantityStored` | stack count |
| `dockedType` | public field, lowercase `d`: the `Item` type in the slot |
| events `ItemDocked`, `ItemUndocked`, `QuantityChanged` | fire when an item is docked, when one is taken out and when the count changes |
| event `UpdateContent` | fires only when a part is attached to the item sitting in the slot |

The events are what a watched container (a crafting box, a donation chest, a shop stall) binds to. They fire in bursts for one physical action, so anything that reacts to them needs a debounce. For a crafting container, 0.3 s of debounce and a 2 s per-container cooldown work.

### DockArray: a group of slots

`Alta.Inventory.DockArray` has two views, both an `IEnumerable<PickupDock>`, and the player's own docks use a different type:

- `Docks`: this container's own docks.
- `TotalDocks`: this container's own docks, then the docks of parts attached to it that carry docks of their own, such as a side pouch on a bag. A pouch or bag docked in one of the slots is not included.
- The player's `BeltDocks` and `BackDocks` are not a `DockArray`. They are a `PickupDockGroup`, and its `Components` is a `List<PickupDock>`.

> **Trap: An item moved into a bag slot falls on the floor**
>
> **Cause.** The code indexed `TotalDocks` to address "slot N inside this bag". `TotalDocks` lists the bag's own docks first and then the docks of parts attached to the bag, such as side pouches, so an index past the bag's own docks addresses a dock on an attachment, which can refuse the item and leave it on the floor.
>
> **Rule.** Index with `Docks`. Use `TotalDocks` only when you also want the docks of attached parts, for example every slot of a bag with its side pouches. Neither view reaches inside a container docked in a slot: read that item's own `SubDocks`.
>
> **Check.** Address a slot in a bag that has a side pouch attached and confirm the item lands in the bag, not the pouch and not the floor.

### Pickup: the item itself

`Pickup` is the item component on an entity. The members inventory code uses:

- `Item`, also reachable from the dock as `dock.dockedType`
- `Dock`: non-null when docked, so `IsDocked` follows from it
- `IsInteractedWith`: held in a hand (`Interactable.Interactors` is non-empty)
- `SubDocks`: a `DockArray` of docks on the item itself (pouches, racks, bags)
- `IsCrafted` / `IsCraftedChild`: assembled from parts
- `TotalWeight`
- `DurabilityModule`
- `Entity`, and from an entity `entity.CommonPickup` gets back to the pickup

## A player's inventory

The game's own inventory read walks three places:

```csharp
Pickup HeldBy(Controller ctrl)
{
    if (ctrl == null || ctrl.Interactor == null) return null;
    return ctrl.Interactor.InteractingWith as Pickup;
}

void ReadPlayer(Player player)
{
    PlayerController pc = player.PlayerController;
    if (pc == null) return;
    Pickup left = HeldBy(pc.LeftController);
    Pickup right = HeldBy(pc.RightController);

    PlayerCharacter character = player.PlayerCharacter;
    if (character == null) return;
    List<PickupDock> belt = character.BeltDocks.Components;
    List<PickupDock> back = character.BackDocks.Components;
    for (int i = 0; i < belt.Count; i++)
    {
        Pickup p = belt[i].HasDockedPickup ? belt[i].DockedPickup : null;
    }
}
```

- **Hands**: `PlayerController.LeftController` and `.RightController` are `Controller`s; `ctrl.Interactor.InteractingWith as Pickup` is the game's own held-item idiom.
- **Belt**: `PlayerCharacter.BeltDocks`, 4 docks (the count comes from the game's own `Inventory` constructor).
- **Back**: `PlayerCharacter.BackDocks` is one dock: the peg the backpack hangs on.
- **Nested contents**: `Pickup.SubDocks` on whatever sits in a slot, or the entity's `Children` where `child.PrefabRoot == child`.

`PlayerCharacter` is null when the player is not spawned yet, and `PlayerController` is null while they are still loading. Check both.

> **Trap: A worn bag reports one slot**
>
> **Cause.** `BackDocks` is a single dock, the peg. A worn bag's capacity lives in the bag, not on the player: the bag's own `SubDocks` (18 docks on a Hoarder Bag) plus, through `SubDocks.TotalDocks`, the docks of parts attached to it, such as side pouches. A worn Hoarder Bag was observed live as `bag:0` with 26 contiguous sub-slots (`bag:0.0` to `bag:0.25`). Every plausible constant (4, 8, 16, 20) was wrong.
>
> **Rule.** Never hardcode a container size. Drive every layout from what you enumerate.
>
> **Check.** Print the worn bag's `SubDocks.Count` (its own docks) and `SubDocks.TotalCount` (with the docks of attached parts) before you lay out anything.

## Chests and lockboxes

A chest is `Chest : LockableHinge`, holding its contents in a private serialized `AutomaticDockArea[] autoDocks`. Each area exposes its docks as the public property `PickupDock[] Docks` (the private field behind it is the lower-case `docks`), but the chest's own array is private. Do not fight the private field. Enumerate the docks on the chest entity instead:

```csharp
PickupDock[] docks = chestEntity.GetComponentsInChildren<PickupDock>(true);
```

A lockbox is different in kind. It is an `Alta.Inventory.PersonalChunk` that exists in memory only while its owner has it open. To read one:

- Capture on close with a Harmony prefix on `PersonalChunk.Unload`. At that moment the docks are still populated; `Unload` then releases the chunk. The prefix must always return true. Give it its own Harmony id, so you can check that it bound (see below).
- Find an open one with `UnityEngine.Object.FindObjectsOfType<PersonalChunk>()`. A remembered handle goes stale whenever the chunk unloads without `Unload` being called (disconnect, crash).
- After patching, ask Harmony whether the patch bound: `Harmony.GetPatchInfo(target)` and look for your owner id among the prefixes. A patch that silently did not bind looks exactly like a feature nobody uses.
- When matching the lockbox's owner to a player, compare by user identifier. The current player is an `IPlayer` and your variable is a `Player`; reference equality across that boundary silently answers false.

Lockbox capture through the `PersonalChunk.Unload` prefix is verified live.

> **Trap: Nested items are counted twice**
>
> **Cause.** `GetComponentsInChildren<PickupDock>(true)` already reaches docks at every depth. If the per-pickup recorder also walks a docked container's `SubDocks`, a bag inside a lockbox has its contents recorded twice. Observed live: 25 rows for 16 real items.
>
> **Rule.** Thread a `HashSet<PickupDock> seen` through the recorder and claim each dock the first time you see it. Flat arrays (`BeltDocks`, `BackDocks`) cannot double-visit and can pass `null`.
>
> **Check.** Put a bag holding 3 items and a quiver in a lockbox, close it and read the capture: each container should appear once with its contents nested under it and no stray top-level rows. (This fix is built, not run.)

## Removing items

The consume verbs are on `PickupDock`:

```csharp
void DestroyAmount(int n)
bool UndockQuantity(int n, out Pickup undocked)
bool UndockMaximum(out Pickup undocked, int max = int.MaxValue)
Pickup UndockAll(Interactor interactor = null, Transform target = null)
void ClearDocked()   // not a consume verb: only sets DockedPickup to null, the count stays
```

`DestroyAmount` is the right verb for removing inventory. It is the game's own consume path (crafting eats ingredients this way), and it replicates to vanilla clients exactly like a craft does.

To destroy a held, non-docked pickup, the game's own eating idiom is `pickup.Entity.SceneDestroy()`. It takes docked children with it, so consuming a pouch consumes its contents in one call. That is a feature when you priced the contents, and a disaster when you did not: a feature that destroys a carrier must first check that everything inside is something it meant to take.

For entities that are not inventory, the canonical destroy is `e.Spawner.Destroy(e)`, falling back to `e.SceneDestroy()` when `Spawner` is null.

> **Dead end: Deleting an inventory item by entity id with a world delete**
>
> A world-editing delete that refuses anything with `Pickup.IsDocked`, as it sensibly should, can never remove an inventory row, because every inventory row is docked. The entity id was the right handle; delete was the wrong verb. Use `DestroyAmount` on the dock that holds it.

Order matters when removal pays for something. Consume first, credit second: if `DestroyAmount` throws, nothing has been credited and the item is still the player's. The failure mode is then "nothing happened", never "paid twice" or "paid for air". Never destroy inside the dock's own event handler either: queue the work and do it from your module's tick, which also settles re-entrancy.

## Moving and giving items

### DockInto

```csharp
public PickupDock.AllowedResult DockInto(Interactor interactor, PickupDock dock,
                                         int quantity, bool isInstantMovementForced = false)
```

- `interactor` may be null. That is the server path, used by roughly 40 first-party call sites.
- It returns `PickupDock.AllowedResult`, a 23-value enum with `Ok = 0`.
- With `quantity > 0` it runs `dock.CheckAllowed(...)`, and on the server it aborts on anything but `Ok`. With `quantity: 0` it skips that check entirely, which several game call sites use to force a dock. Always pass a real quantity so the game's own filter applies. Never force.
- It returns `Ok` immediately when the destination is the pickup's current dock, so a move onto itself reports success while doing nothing. Refuse that case yourself.

There is no window during a move where the item belongs to neither dock. `PickupDocker.DockInto` tests the destination first and returns with the source still docked if it refuses. Do not add a rollback limb: it would be the bug. An entity's id, durability and contents survive a move into an empty dock. A move onto a dock that already holds a stack of the same item is different: the server destroys the moved entity and raises the dock's count (`PickupDock.DestroyPickupIfStackedInDock`), so its id is gone.

### Dry runs with CheckAllowed

```csharp
public AllowedResult CheckAllowed(Item item);
public AllowedResult CheckAllowed(Interactor i, Pickup p, int qty, out PickupDock finalDock);
```

The `Item` overload needs no spawned item, but it is only the first step of the real test. On an occupied dock it compares the item with what is already docked; on an empty one it reads the dock settings' three lists (`IncludedItems`, `ExcludedTags`, `IncludedTags`). It skips the stack limit, the crafted item rules, the size limits and the dock filters, so it can answer `Ok` for a dock that then refuses the real item, such as a slot whose stack is already full. It also answers `WrongItem` for an occupied dock whose settings pass items on to carried docks (the player's back slot), where the other overload can redirect the item into the worn bag. The `Item` for a prefab is `prefab.Entity.CommonPickup.Item`. Use it to say the item type fits, and still handle a refusal from `DockInto`.

> **Trap: A preview shows the item landing in the slot you asked for, and it lands elsewhere**
>
> **Cause.** `CheckAllowed`'s `out finalDock` is where the item will actually land, and the game may reassign it.
>
> **Rule.** Render `finalDock`, and flag that a redirect happened.
>
> **Check.** Preview a move into a slot that redirects and confirm the preview names the final dock.

### Giving: spawn unchunked, then dock

The correct give shape is the one the game's own spawn command uses:

```csharp
NetworkEntity e = SpawnHelper.SpawnUnchunked(prefab, SpawnData.Default);
Pickup pickup = e.CommonPickup;
PickupDock.AllowedResult r = pickup.DockInto(null, dock, count, true);
if (r != PickupDock.AllowedResult.Ok)
{
    if (e.Spawner != null) e.Spawner.Destroy(e);
    else e.SceneDestroy();
}
```

`DockInto` sets `ChunkingParent = dock.Entity`, so the dock supplies chunking. Spawning into the world first leaves a loose item on the ground for the frames before it docks.

> **Trap: A refused give leaves a duplicate on the ground**
>
> **Cause.** The spawn succeeded and the dock refused. The new entity is now loose in the world.
>
> **Rule.** Orphan cleanup is not optional: destroy the entity with `e.Spawner.Destroy(e)`, falling back to `e.SceneDestroy()`. This is the one way an inventory feature quietly inflates an economy.
>
> **Check.** Give an item into a dock that refuses it, then run a loose-item count around the player: nothing new should appear.

A container with contents can be delivered in one spawn: a save string for a pouch holding 30 flint spawns the pouch with its stack, because contents ride inside the container's own save string. See Save strings (see `systems/save-strings.md`).

## Durability

One hop from any inventory row: `Pickup.DurabilityModule`.

```csharp
public class DurabilityModule : NetworkEntityBehaviour, ISavable<DurabilityModuleSaveData>
{
    [SerializeField][Range(0f,1f)] private float integrity = 1f;
    public float Integrity => integrity;
    public int CurrentStage { get; private set; }
}
```

`Integrity` runs 0 to 1 and is the only persisted field. Every part of a crafted tool has its own module and pool. One hit wears both the striking part and the tool's root part, and only small add-ons such as guards and pommels attach to another part (`AttachedTo` / `attachedModules`), so the parts sit at different integrities. Use `GetComponentsInChildren<DurabilityModule>()` and report the worst, or you will show a half-worn handle for a tool whose blade is about to break.

`AffectDurability(float)` can only damage; it returns early on `damage <= 0`. There is no public repair. Repair is three steps by reflection: set `integrity`, call the private `ReevaluateRemainingDurabilityFromIntegrity()` to refill the pool, then `OnDurabilityChanged(hasEffects: false)`. The game has no such sequence of its own: its `IEntityReplaceHandler.ReplacedWith` only copies `integrity` to the replacement and calls `OnDurabilityChanged`, and nothing in the game calls the reevaluate method, which also brings in the material's otherwise unused `durabilityMultiplier`. An `integrity <= 0` breaks the item on the next `CheckBreak()`. A durability read with a per-part breakdown is verified live against a real entity. More in Repair and durability (see `systems/repair-and-durability.md`).

## Loose items versus stored items

A ground sweeper must never touch storage. The game's own free-floating test, in `Pickup`, is `Entity.Parent == null && !isEnvironmentalJoint && !isChunkingParentStatic && IsNetworked`. A sweeper should be stricter:

```csharp
static bool IsLoose(NetworkEntity e)
{
    if (e == null || e.Parent != null || e.IsBeingDestroyed) return false;
    Pickup p = e.CommonPickup;
    if (p == null) return false;
    if (p.IsDocked || p.IsInteractedWith) return false;
    if (p.IsEnvironmental || p.IsChunkingParentStatic) return false;
    try
    {
        Joint[] joints = e.GetComponentsInChildren<Joint>(true);
        if (joints != null && joints.Length > 0) return false;
    }
    catch { return false; }
    return true;
}
```

Items in chests, racks, belts, backs and on players are all docked, so the predicate cannot match storage by construction. The joint clause matters. Verified live, a sweep without it ate the mounted guard and pouches off a player's held stick. Runtime attachment (a guard slid onto a stick, a pouch on a guard, a wedge in a tree) is a Unity `Joint` on the mounted item with `connectedBody` set to the base. It is not a dock and not `Entity.Parent`, so nothing else caught it. If you cannot tell whether something is attached, do not delete it.

Two more facts shape any sweep. Entities only exist near players, so a sweep on an empty server sees almost nothing. And never mutate the entity list while iterating: collect hits into a list, then destroy.

## Designing an inventory command

An admin command that reads and edits a player's inventory is built entirely from the pieces above. This section is the design that holds up. The read path and lockbox capture are verified live; the edit verbs, undo and restore are built, not run.

One console fact first: the console returns command results as text, so a caller that asked for a JSON reply must parse it before it reads a field.

### Reading and snapshots

- Walk hands, `BeltDocks` and `BackDocks`, and flatten one level of contents through `DockedPickup.SubDocks`. When the player is offline, answer from the last snapshot.
- Keep one snapshot file per player, with each section merged independently and stamped with its own as-of time. Take snapshots on `ConsoleEvents.InventoryChanged`, throttled to one per 20 s per player (the event fires on every dock, undock and stack change), plus a 30 s sweep, because a player who logs in, walks and logs out without docking anything never fires the event.
- Capture lockboxes on close through the `PersonalChunk.Unload` prefix described above. Key every snapshot by one resolved username. A watcher that keys by the raw argument while every writer keys by username makes capture look dead for lookups by numeric id.

### The address grammar

An empty dock has no entity and therefore no id, so an insert cannot be addressed the way a delete is. Fix two address forms before writing any code:

```
18288        a network entity id (an item that exists now)
belt:3       section + slot, occupied or not
bag:0.4      sub-slot 4 inside whatever sits in bag slot 0
```

> **Trap: Clearing `bag` destroys the player's whole backpack**
>
> **Cause.** `bag` with no sub-slot resolves to the peg the backpack hangs on. Clearing it destroys the bag with everything in it.
>
> **Rule.** Separate them by name: `bag` must name a sub-slot, `back` is the peg and takes no sub-slot. Enforce it at the lowest level, so no caller can be the one that forgets.
>
> **Check.** A command addressed to a bare `bag` must be refused.

Do not group rows by item name. The slot field is the address any write must name; grouping reads nicer and throws that address away. Mark rows that are container contents, not slots: reading one as a top-level dock docks a bag's guts into the belt.

> **Rule: Absent is not empty**
>
> An absent section key means "never captured". An empty array means "captured, and they had nothing". Render them differently, with a per-section as-of time. Rendered alike, an admin reads "we have no data" as "they own nothing", and that is how people get wrongly accused.

### The edit verbs

A useful set covers listing slots, counting, delete, give, insert from a save string, take (undock to the player's feet), set quantity, set durability, move, inspect and an audit read. Make every verb two-step (a dry run, then `confirm`) and audit it, dry runs included. Destroy through `PickupDock.DestroyAmount`. A move is one `DockInto` call that refuses a move onto itself, a container into its own sub-slot (`bag:0` into `bag:0.4`) and a quantity below 1. Offer only rows that are addressable, live and not from a lockbox for deletion (never a cached or offline snapshot), because an old snapshot's entity id may now belong to a different item.

Console traps shape the signatures. A delete takes a `uint`, not an address, because the binder refuses an address string in a `uint` slot and the caller sees "Command not found". Take optional tails as strings and sort them by shape, because the console binds positionally by type and a bare trailing `confirm` otherwise lands in the first optional slot. See The console argument binder (see `server/console-binder.md`). A command named `player inventory` must claim a fixed high priority (a constant such as 10000), because the native `player inventory` registers after a mod's boot-time registration and wins otherwise. Measuring rival priorities at boot finds none and then loses every call: pin a constant, never compute it from the rivals visible at startup.

### Undo

Write a backup as one JSON file per capture, whole and never rewritten, holding the rows plus the game's save string for each occupied top-level dock (`SavedDynamicObject.GetPositionlessSaveOf`, which compiles but is not proven live). Take backups every 30 s and on chunk change (both skipped when the contents fingerprint is unchanged, otherwise a standing player writes 2,880 identical files a day), on death, and before every destructive edit. Destructive verbs (delete, a lowering quantity change, durability, restore) should refuse to run without a backup; take and move can warn and proceed. Prune timer and chunk backups beyond the newest few hundred per player; keep death and pre-edit backups.

Rebuild the death backup from remembered state, because the game empties the docks before `PlayerKilled` arrives. Restore should leave matching slots alone (destroy and respawn would strip wear and contents), and spawn first, then destroy, then dock, because a stale save string from an older build throws and spawning first makes that failure free. It should refuse another player's backup, take its own backup first and stop at a fixed spawn cap such as 64. Restore creates items, so treat it as a creation permission and never offer it on the same surface as ordinary edits. More on this shape in Persistence, dry runs and undo (see `server/persistence-and-safety.md`).

## Items that go missing on their own

Two out-of-world safety nets mail an item to `Pickup.LastInteractorPlayerId`, or delete it if it has no last holder: `Chunker.EvaluateChunk` finding a loose item outside every chunk box, and `StreamerHelper.SerializePrefab` at save time for y below -15000 or NaN. Held and docked items ride their parent's chunk. Loose items have been seen live falling through the ground in some chunks when players load the area; the cause is unknown. If a player reports vanished items, search the server log for `ran out of chunks`, `Post box pushing`, `will be destroyed (or posted)` and `moved from`. Chunk geometry is on The chunk grid (see `server/chunks.md`).

## Related

- Item naming (see `server/item-names.md`): resolving the item in a slot to a name you can key on.
- Items, entities and the world traps (see `traps/items-entities-world.md`)
- Server trust (see `hosting/server-trust.md`): which client item messages a server must check.


---

# Item naming

File: `server/item-names.md`

One item, three spellings: resolving names without guessing.

An item in this game has no single name. The community catalogue, the prefab registry and the running game each spell it their own way, all at the same prefab hash, and the game's own by-name lookups are case-fragile on top of that. Any table your mod keys on a name (prices, recipes, conversions, filters) will miss real items unless you resolve names deliberately. This page explains the spellings, why a decompile cannot tell you which is right, and gives a resolver that works.

For hashes themselves, and why they are the real identity, see Entities, prefabs and hashes (see `server/entities-and-prefabs.md`) and Prefab and component data (see `reference/prefab-data.md`).

## Three spellings of one item

| Hash | Catalogue "friendly" name | Catalogue asset name | Prefab registry and live `Item.name` |
|---|---|---|---|
| 47118 | `Wood` | `WoodcutWedge` | `Woodcut Wedge` |
| 61652 | `Iron Ore` | `IronOre` | `Iron Ore` |
| 58838 | `Carrot` | `CarrotFullRipe` | `Carrot Full Ripe` |

The community item catalogue we use holds 1021 entries across 36 categories, and it lists both of its spellings under the same hash in different category sections. The live runtime `Item.name` is a third form again, and it matches neither catalogue column exactly in the first and third rows. Some items have a fourth spelling in a different registry.

The catalogue's friendly names misspell some items: `Pumkin`, and `Dias Meat` beside its own asset spelling `DaisMeat`. The game spells them `Pumpkin` (lower case on the prefab, as in `pumpkin full ripe`) and `Dais Meat`, so a row keyed on the misspelling never matches the live name; the game's spellings are on the item list (see `reference/item-list.md`). The game does misspell some of its own assets: the luminosity buff is registered as `Luminosiy indirect effect`, without the second "t". Asset spellings drift between related assets too: the progression enum says `Chiseling` while its tree asset is named `Chiselling Skill Tree`.

> **Trap: A conversion table refuses Woodcut Wedge**
>
> **Cause.** A conversion table had been written from ten hand-guessed item names. Three of them (`Log`, `Plank`, `Ruby`) are words this game has never used, and the rest were keyed on catalogue spellings that do not match the live `Item.name`. Players offering chopped wood were refused with the item's real name printed in the refusal.
>
> **Rule.** Never key a table on a guessed item name. Derive the table from the catalogue, resolve through the normaliser below, and take the live spelling from the game itself.
>
> **Check.** Offer or look up the item in game and read the name the game prints. That string, exactly as printed, is the source of truth.

## Why the decompile cannot help

Item names, like stat names, effect names and recipe names, are asset-side data in serialized ScriptableObjects and prefabs. They are not in the assembly. A whole-assembly search returning nothing about a name proves nothing, and a search returning something proves only that some code literal happens to match. A stat named `luminosity` exists and appears nowhere in a 462,000-line decompile.

The only authority for an asset string is a live dump: walk `PrefabManager.AllPrefabs` or `HashedGeneralValue<T>.All` in the running game and write the names out, or read the name the game prints in a refusal or log line. Copy names from that dump, never from memory and never from a config file someone typed. The workflow for dumps is on Runtime probes and a game reference index (see `setup/runtime-probes.md`).

## The game's own lookups are case-fragile

Two first-party lookups fail on input that looks right:

- `HashedGeneralValue<T>.Get(string)` strips spaces from your input but never lowercases it, while the dictionary it searches was built with lowercased keys. A mixed-case lookup misses.
- `PrefabManager.GetPrefab(string)` lowercases its own names but not the caller's input. Same failure.

The console's `HashedGeneralValueConverter` lowercases first, so names typed as console arguments resolve fine. Code that calls these methods directly does not get that help. Verified live: correctly named stew recipe looks were "not found" until every by-name lookup went through a normalised enumeration of the registry.

Two more rules on those lookups:

- `PrefabManager.AllPrefabs` is empty or throws until `PrefabManager.PrepareSpawnSetups()` has run once. Call it before your first walk, as the native `spawn list` does.
- `HashedGeneralValue<T>.Get(uint)` on a miss sets an internal fail flag when the registry has not loaded yet, which breaks that registry for good. Never call it from early mod code.

> **Trap: A correctly named item is not found**
>
> **Cause.** `Get(string)` and `GetPrefab(string)` do not lowercase your input against lowercased keys, or the name is the game's own misspelling.
>
> **Rule.** Build your own normalised dictionary from `.All` or `PrefabManager.AllPrefabs` (after `PrepareSpawnSetups`). Match against both `item.name` and `item.Prefab.name`.
>
> **Check.** Query the same name in two casings through your resolver. Both must hit.

## A resolver that works

Exact first, then normalise, then peel state qualifiers in a bounded loop.

### Normalise

Lower-case and drop every non-alphanumeric character. `WoodcutWedge` and `Woodcut Wedge` both become `woodcutwedge`, so a pair of spellings differing only in spacing or case needs one row.

```csharp
internal static string NormalizeItem(string s)
{
    if (string.IsNullOrEmpty(s)) return null;
    StringBuilder sb = new StringBuilder(s.Length);
    for (int i = 0; i < s.Length; i++)
    {
        char c = s[i];
        if (c >= 'A' && c <= 'Z') sb.Append((char)(c + 32));
        else if ((c >= 'a' && c <= 'z') || (c >= '0' && c <= '9')) sb.Append(c);
    }
    return sb.ToString();
}
```

Normalising does not join `Wood` to `woodcutwedge`. Different words still need both rows (the table below has both); the normaliser only removes spacing and case as sources of misses.

### Peel state qualifiers

Plants and food come in many states: ripe, unripe, cooked, burnt, half, piece, core. Peeling qualifiers off both ends collapses about 150 ripe, cooked, burnt and half plant prefabs onto one row each.

```csharp
static readonly string[] StatePrefixes =
    { "uncooked", "cooked", "burnt", "charred", "unripe", "ripe", "raw" };

static readonly string[] StateSuffixes =
{
    "fullripe", "fullcooked", "fullunripe", "fullburnt",
    "halfripe", "halfcooked", "halfunripe", "halfburnt",
    "coreripe", "corecooked", "coreunripe", "coreburnt",
    "uncooked", "unripe", "charred", "cooked", "burnt", "ripe",
    "full", "half", "piece"
};

static readonly string[] HalfMarkers = { "half", "piece", "core" };
```

Order matters: try the longest suffix first, so `fullripe` peels before `full` or `ripe`, and `uncooked` before `cooked`.

### Lookup order

1. **Exact spelling.** A config key typed exactly as the game spells it is honoured first, so an author who typed the real name gets exactly what they asked for.
2. **The normalised map.**
3. **Peel and retry**, in a bounded loop of 6 iterations. A pathological name must not spin.
4. **Halves.** If the match came through a half, piece or core marker, value it at half, rounded up and never below 1: `(per + 1) / 2`. Return a new entry object for it, so the configured entry is never mutated.

### Caching

Every docked item and every item event hits this path, so cache the normalised map. Rebuild it when the underlying table instance changes, for example with `ReferenceEquals(_normOf, spec.table)` against the instance you last built from. When building the map, "last spelling wins" is safe precisely because duplicate spellings of one item carry the same value.

This resolver is verified live, including on the contents of pouches.

## Building the table

Derive rows from the catalogue rather than typing them: the catalogue's categories map cleanly onto groups of your own. Sample rows, kept because the spellings are the point:

```csharp
AddRow(t, "Wood", 2);
AddRow(t, "WoodcutWedge", 2);
AddRow(t, "Pumkin", 2);
AddRow(t, "Dias Meat", 3);
AddRow(t, "DaisMeat", 3);
AddRow(t, "Iron Ore", 3);
AddRow(t, "Coal", 3);
AddRow(t, "Crystal Gem", 5);
AddRow(t, "Mythril Ingot", 10);
```

The `Pumkin` and `Dias Meat` rows carry the catalogue's friendly spellings, so they match nothing the game reports. `DaisMeat` is the row that matches `Dais Meat`, and the pumpkin needs a row spelt `Pumpkin`.

Leaving an item out is a decision too. A table that prices items for consumption can deliberately leave out gold coins, tools, weapons, armour, containers, furniture and skill orbs, and the rule that a feature never destroys what it did not price protects them regardless.

> **Trap: The fixed name table never reaches the live server**
>
> **Cause.** The config merge only added missing keys. The server's existing config file still held the old, broken table, so the new build changed nothing live. It read exactly like a missed deploy. A merge that does not walk the table's config map at all has the same effect.
>
> **Rule.** Adding missing keys is right for tuning and wrong when you redefine a shipped default. Migrate explicitly: rewrite or prune a row only while it still equals exactly what the previous build shipped, and log both outcomes. Prune rows naming items the game does not have the same way.
>
> **Check.** The boot log line names how many rows were added, migrated, dropped and left alone. "Did the migration fire" must be a log search, not an inference from behaviour. An offline test can also assert that the merge code walks every config map, this one included.

The general pattern is on Config and migration (see `server/config-and-migration.md`).

## Human filters versus data keys

A friendly-name filter on a human command is fine and useful. A good shape for one, for example on a ground sweep command, is a normalised substring of the prefab name (lowercase, strip space, dash, underscore and apostrophe), or a number, which means a prefab hash, so catalogue codes pass straight through. The native `spawn find` is a case-insensitive substring on `prefab.name` too.

What you must not do is let a human-facing matcher become a data key. A substring that finds the right item in a search box will also find the wrong ones in a table. For data, key on the prefab hash wherever you can, and use the resolver above only where the input is a name by nature (a config row an owner types, an item name the game hands you).

## Related

- Prefab list (see `reference/prefab-list.md`) and item list (see `reference/item-list.md`): every registry name with its numbers, and the 61 items whose name differs from their prefab's.
- Items, containers and inventory (see `server/items-and-containers.md`): getting the `Item` out of a slot in the first place.
- The cooking library (see `systems/cooking-library.md`): resolves effects by number, exact game name, then alias, and refuses an unknown name with up to 3 close matches.
- Items, entities and the world traps (see `traps/items-entities-world.md`)


---

# Stats, health and buffs

File: `server/stats-health-buffs.md`

The stat model, damage, healing, teleport and timed effects.

Health, speed, hunger, carry weight and every buff a potion gives are stats on one `StatManager` per body. This page covers the stat model with its exact members, the difference between a base write and a modifier (which decides whether a change persists, whether it glows and whether it moves a ceiling at all), health and damage and their units, teleporting a player safely, timed buffs and their visuals, and the stat commands a stock server does not have. Everything here is server-side unless it says otherwise.

The trap list for this area is Stats, health and buffs traps (see `traps/stats-health-buffs.md`). What happens when a player drinks a potion is on Liquids, drinks and buff visuals (see `systems/liquids-and-effects.md`), and larger effects and custom stats built on these seams are on Server effects and custom stats (see `systems/magic/spells-and-effects.md`).

## The stat model

The types live in `Alta.StatSystem`: `Stat`, `StatManager`, `StatDefinition`, `StatModifier` and `TimedStatModifier`.

> **Trap: `Stat` is ambiguous and the build fails**
>
> **Cause.** `Alta.StatSystem.Stat` collides with `Alta.Achievements.Stat`. A `using` on either namespace makes the other ambiguous.
>
> **Rule.** Fully qualify `Alta.StatSystem.Stat`. Note too that `Player`, `PlayerController` and `HealthObject` are in the global namespace.
>
> **Check.** The file compiles with no `using Alta.StatSystem;` line.

### Stat

```
float  Base                 setter clamps: baseFlat = Mathf.Clamp(value, minimum, maximum)
float  Extra                extraFlat + nonBuffExtra
float  BuffMultiplier
float  NonBuffMultiplier
float  Minimum / Maximum    set together with SetRange(min, max)
float  Value                Base + Extra, scaled by BuffMultiplier * NonBuffMultiplier
                            (one source clamps Base + Extra to Minimum..Maximum first; unsettled)
event  Changed
void   ForceServerUpdate()  OnChanged(forceNetwork: true, forceEvent: true)
StatDefinition Definition   .Name is the serialized statName
```

A stat has buff channels (`Extra`, which holds `extraFlat`, and `BuffMultiplier`) and non-buff channels (`Base`, `NonBuffExtra`, `NonBuffMultiplier`). Which channel you write decides three things: whether the change is permanent, whether the player sees the buff glow, and whether a ceiling moves.

Because `Value` adds modifiers on top of `Base`, pinning `Base` cannot zero `Value` while modifiers add to it. That is the cause of a whole family of failed "set it to 0" toggles.

### StatManager

```
Dictionary<StatDefinition, Stat> Stats
bool GetStat(string name, out Stat stat)          case-insensitive
bool GetStat(StatDefinition definition, out Stat stat)
TimedStatModifier ApplyTimedModifier(StatModifier modifier, float duration)
```

Reach it from a player through the health object:

```csharp
static Alta.StatSystem.StatManager GetStatManager(Player player)
{
    PlayerController pc = player.PlayerController;
    if (pc == null) return null;
    HealthObject h = pc.Health;
    return h != null ? h.StatManager : null;
}
```

Avoid `StatDefinition.Get(string)` for lookups: it needs the asset database. Either use `GetStat`, or scan `Stats.Keys` comparing `k.Name` case-insensitively.

### Authority is on the server

`StatManager.Awake` registers drains (`StatDefinition.Applied(...)`) only when `NetworkSceneManager.IsServer`. The `Tick` timeline that fires `Updated` and the `NetworkChanged += SyncStat` subscription are server-only too. So:

- On a remote client, `ForceServerUpdate()` is a network no-op, because nobody subscribes `NetworkChanged` there.
- A client `Base` write changes only the local copy. The server's next `SyncStat` / `SyncFull` (`EntityMessageType.StatSyncFull`, `SingleStatSync`) overwrites it.
- A client-side stat toggle works if and only if the gameplay consumer of that stat runs on the client. Movement speed works, because locomotion is client-authoritative and subscribes `stat.Changed` into `SpeedStatModifier`. Damage and damage protection are sometimes listed as consumed in the local client's combat path; that is not checked against the decompile (`HealthObject` itself holds a `damageProtectionStat` field and its `ReceiveDamage` is server-guarded), so test it before relying on a client-side damage toggle. Hunger and fullness do not work: drain and authority are both on the server, and a client pin just fights the incoming sync and jitters.

> **Rule: Server writes end with ForceServerUpdate**
>
> A server-side write that skips `stat.ForceServerUpdate()` can snap back: a `heal` or `kill` verb without it does, while native commands that call it work. Call it after every write you mean players to see.

### The floor is the fix for a drain

To stop a server drain, do not pin the value. Raise the floor: `Base` clamps to `Minimum`, so a drain can never pull below it. Setting hunger's `Minimum` to 2 is permanent, jitter-free "never hungry". A carry-weight ceiling works the same way through `Max`.

### Wire ranges and loading

`Stat.Serialize` sends `Base`, `Minimum` and `Maximum` on 0..127 at 0.01 resolution, and `Extra` plus both multipliers on -63..64. `TimedStatModifier.Serialize` carries its value on -30..31. A custom stat that needs bigger numbers must store a scale (for example tenths) and convert for display. On the server, `Stat.Load` writes only `Base`, so a stat's `Value` reads the prefab default after a load until something calls `ForceServerUpdate()`.

## Confirmed stat names

Stat names are asset-side, so the decompile cannot list them. Two are code literals: `GetStat("Hunger", ...)` and `GetStat("Fullness", ...)` appear in the locomotion path. The rest come from dumping a live player's `StatManager.Stats` in the format `name value [base] min..max`:

| Stat | Value [base] | Range | Notes |
|---|---|---|---|
| `health` | 2 [2] | 0..2 | the unit is bars, see below |
| `maxhealth` | 2 [2] | 0..31 | the ceiling; 31 bars (124 hearts) is the hard cap |
| `speed` | 1 (1.15 in another capture) | 0..15 | client-consumed |
| `damage` | 1 [1] | 0..15 | |
| `damageprotection` | 1 [1] | 0.1..10 | defined twice, see below |
| `poison` | 0 [0] | 0..31 | |
| `hunger` | 1.311 to 1.984 | 0..2 | server-drained |
| `fullness` | 0 to 3 [0] | 0..6 | server-drained; gates running |
| `luminosity` | 1 [1] | 0..15 | real, though it appears nowhere in the assembly |
| `xpboost` | 1 [1] | 0.1..10 | |
| `aggro` | 1 [1] | 1..10 | |
| `playerweight` | 1.05 to 38.5 | 0..99999 | the real name for carry weight |
| `recentdamage` | 0 | 0..1 | |
| `cripplehealth` | 1 | 0..1 | |
| `nightmare` | 0 | 0..1 | flag-shaped |
| `Frost` | 0 [0] | 0..1 | flag-shaped; note the capital F |
| `left-hand-stamina`, `right-hand-stamina` | 0.4 | 0..0.4 | |
| `maxHandStamina` | 0.4 | 0.2..0.4 | |

Values drift between captures; only the names and ranges are stable. Tune against a dump taken now. There is no locomotion "Stamina" stat: running is gated by hunger and fullness through `SmoothLocomotionSettings.CanRun(Stat, Stat)`.

Always dump before you tune. It is trivial, and a console verb that prints it turns tuning from a live round into a config edit:

```csharp
foreach (KeyValuePair<Alta.StatSystem.StatDefinition, Alta.StatSystem.Stat> kv in mgr.Stats)
    line(kv.Key.Name + " " + kv.Value.Value + " [" + kv.Value.Base + "] "
         + kv.Value.Minimum + ".." + kv.Value.Maximum);
```

When a lookup misses, treat it as a first-class outcome: refuse, refund anything charged, and log every name that does exist on that body.

> **Trap: `damageprotection` resolves to the wrong one**
>
> **Cause.** Two `StatDefinition`s share the name `damageprotection`, both `1 [1] 0.1..10`. `GetStat("damageprotection")` returns whichever the dictionary yields first, and code cannot tell you which.
>
> **Rule.** Bind by definition (walk `mgr.Stats` and pick deliberately), or accept the ambiguity knowingly and make the stat name configurable so it can be retargeted live.
>
> **Check.** Not settled. Which definition a write moves, and whether protection multiplies or divides incoming damage, are both open. The test is a stat dump, a buff, another dump, then a hit taken with and without the buff.

## Health and damage

`HealthObject` (global namespace) hangs off `PlayerController.Health`:

```
float         Health          settable
float         MaxHealth       setter has a side effect, see below
StatManager   StatManager
NetworkEntity Entity
void ReceiveDamage(float healthDamage, float crippleDamage, DamageData impact = null)
void Die()
event Action<DamageData> Killed
```

### The unit is bars

`1.0` is one bar, which is four hearts. One heart is `0.25`. A default player has `health 2`: two bars, eight hearts.

| Write | Means |
|---|---|
| heal `1` | +1 bar, 4 hearts (half a default player) |
| heal `0.25` | +1 heart |
| `MaxHealth` `Base` set to `0.25` | a one-heart player (verified live with a command that writes `Base`; [TavernLib](https://github.com/ModdingTavern/TavernLib)'s `player set-stat` writes `Base` the same way but was not checked for this) |

Keep heal and damage units apart. A heal is naturally an absolute amount in bars, clamped to `MaxHealth`. A damage command written as a fraction of current health calls `ReceiveDamage(Health * fraction, 0)`: `0.5` halves the player, `1` kills. `ReceiveDamage` itself takes an amount of health in bars. Never infer one from the other. Anything written on a 0 to 100 scale will one-shot everything in the game; a meaningful PvE bolt is 0.25 to 0.5.

### Heal

This body is verified live:

```csharp
h.Health = Mathf.Min(h.MaxHealth, h.Health + amount);
```

`HealthObject`'s setters carry no `IsServer` guard of their own, so check `NetworkSceneManager.IsServer` yourself. If a heal costs something, refuse a player already at full health (`Health >= MaxHealth - 0.001f`) before you charge them.

### Damage

`target.ReceiveDamage(amount, 0f, null)`. The second argument is cripple damage; pass 0. It is public, virtual and self-guarding on `IsServer`, so it is safe from a server module. A null `DamageData` marks no assailant. You do not need a native projectile.

To find what a ray hit, server-side:

```csharp
RaycastHit hit;
if (!Physics.Raycast(origin, dir, out hit, range,
        Physics.DefaultRaycastLayers, QueryTriggerInteraction.Ignore))
    return null;

HealthObject target = null;
Alta.Impact.ImpactDetector det = hit.collider.GetComponentInParent<Alta.Impact.ImpactDetector>();
if (det != null) target = det.HealthTarget;
if (target == null) target = hit.collider.GetComponentInParent<HealthObject>();
```

If a client supplied the ray, it is intent, not authority. Re-raycast on the server and check the origin against the caster's real body: an origin more than about 4 m from `pc.PlayerFeetPosition` (`sqrMagnitude > 16f`) is forged, not a tall player. To keep a damage effect off players, compare each `Player.AllPlayers` entry's `PlayerController.Health` with the resolved target and refuse before charging anything. Server-side damage through this seam is verified live against a creature.

### Other health levers

- God mode is one field: `pc.IsIgnoringDamage = true`. It is the reliable one.
- `HealthObject.Die()` kills.
- `IsDowned`, `IsAlive` and `IsSpirit` on `PlayerController` are plain auto-properties. Setting them desyncs: downed and revive are driven by a state machine (`PlayingToDownedTransition.HandlePlayerDowned`, `DownedToPlayingTransition.HandleRevive`).
- Death triggers: `PlayerCharacter.Health.Killed` is a free one; per-player `PlayerEventsManager.OnHitWithTool` and the static `ImpactTool.OnHitAny` fire on hits.

## Moving a ceiling: timed modifiers cannot

This is read from the decompile, and it is easy to believe the opposite.

`MaxStatDefinition`'s update copies the max-stat's `Base`, not its `Value`, into the controlled stat's `Maximum`, at end of frame, through `stat.Bind`. A `TimedStatModifier` rides `Extra` or `BuffMultiplier`, so it moves `Value`. A timed modifier on `maxhealth` therefore changes the `maxhealth` number you can read and moves the real health ceiling not one heart.

To move any ceiling you need a direct `stat.Base += amount` and your own revert. Do not reach for the `HealthObject.MaxHealth` setter instead: after raising the maximum it does `if (Base == Maximum) Base = Maximum`, so raising it at full health also heals to the new maximum (a free heal), and lowering it back does not lower `Base`.

The `Base` write is verified live: `maxhealth` went from 2 to 2.5 with current health unchanged. Because there is no game timer on a `Base` write, your module is the expiry timer, and it must revert at the due time on every exit path:

1. expiry,
2. re-cast,
3. the player leaving,
4. a sweep for players who vanished without a leave event,
5. the feature being disabled,
6. server shutdown.

A hard crash mid-effect still leaks the extra `Base` into the save; the repair is a manual `set-stat`.

> **Dead end: A timed modifier on maxhealth**
>
> The modifier moves `maxhealth.Value`; the ceiling follows `maxhealth.Base`. Use a `Base` write with your own revert, as above.

## Timed buffs

The community-proven seam for a temporary effect:

```csharp
Alta.StatSystem.StatModifier mod = new Alta.StatSystem.StatModifier(stat, amount, isMultiplier, true);
Alta.StatSystem.TimedStatModifier handle = mgr.ApplyTimedModifier(mod, seconds);
stat.ForceServerUpdate();
```

The constructor is `new StatModifier(Stat stat, float value, bool isMultiplier = false, bool isBuff = true)` (a second overload takes a `StatDefinition`). `isMultiplier` false adds to `Extra`; true multiplies through `BuffMultiplier`. `isBuff: true` puts it on the buff channel, which is what lights the game's own glow. Refuse `seconds <= 0`, and refuse a multiplier of 0, which divides by zero on removal.

### Removing one

> **Trap: A removed buff comes back, or its timer fires on nothing**
>
> **Cause.** `TimedStatModifier.Remove()` does not cancel its own timer, and `Cancel()` alone does not remove the effect. `Modifier.Remove()` is guarded by `IsApplied`, so removing twice is harmless to the stat, but the timer lives on.
>
> **Rule.** Always `handle.Remove();` then `handle.Cancel();`, in that order.
>
> **Check.** Remove a buff early, wait past its original duration, and confirm nothing fires.

Track every handle you apply, keyed by player and effect, and pull it on every exit path: natural expiry, a re-cast (replace rather than stack multipliers), `PlayerController.OnAboutToLeave`, a once-a-second sweep for vanished players, the feature being switched off, and shutdown. Shutdown is not cosmetic: `StatManager` saves applied modifiers, so a server that stops mid-buff persists the buff across the restart. Buffs from potions survive logout and restart the same way and end on death.

### The glow

The buff glow is entirely client-side. `PlayerEffectManager.Start()` destroys itself on a headless build, and `ShellAnimator.Initialize` and `SpecialEffectsController` are guarded by `!ApplicationManager.IsHeadless`. A server mod cannot change how the glow looks for vanilla players.

What a server controls is whether it fires. `StatEffectApplication.ValueChanged` computes the buff portion as `stat.Value / NonBuffMultiplier - NonBuffExtra - Base`, active above 0.001 and a debuff below -0.001; a non-zero buff portion fires `ActiveChanged`, which is what starts the shell. So only a buff-channel modifier glows, and a `Base` write never does. Only stats with a configured `StatDrivenEffect` glow at all (speed is one). Only one shell renders at a time, so overlapping buffs queue rather than stack, and colours key off the stat, not the potion. The visual layers and how a client mod can recolour them are on Liquids, drinks and buff visuals (see `systems/liquids-and-effects.md`); that material is research only.

## Teleporting a player

```csharp
PlayerController pc = player.PlayerController;
pc.ForceTeleportTo(new Vector3(x, y, z));
```

That routes to `PlayerEffectController.Teleport` and is the whole call path, verified live. Player movement is client-authoritative, so a server that cares about movement has to check positions itself (see the movement check at the end of this page). The console has an `Alta.Console.Vector3Converter`, so a `Vector3` command parameter parses `x,y,z`.

> **Trap: The player arrives with no hands**
>
> **Cause.** A teleport with an unset destination sends the player to `0,0,0`. The origin is under the world, no chunk streams in, and the VR rig has nothing to attach to. The player can look around and has no hands. The teleport call is not at fault.
>
> **Rule.** Validate the destination before you move the player and before you charge them. Do not fix this by switching teleport seams.
>
> **Check.** Ask for a teleport to `0,0,0` and to a point outside the world: both must be refused.

```csharp
static bool DestOk(float[] dest)
{
    if (dest == null || dest.Length < 3) return false;
    for (int i = 0; i < 3; i++)
    {
        if (float.IsNaN(dest[i]) || float.IsInfinity(dest[i])) return false;
        if (Math.Abs(dest[i]) > 100000f) return false;
    }
    if (dest[0] == 0f && dest[1] == 0f && dest[2] == 0f) return false;
    return true;
}
```

The world origin reads as unset, not as a coordinate; magnitude is bounded at 100000; and separately, `LocationChunkHelper.GetBestContaining(to) == null` means there is no world there. Wrap that chunk check in try/catch and fall through to the coordinate guard if the helper is unavailable. With this guard in place, a teleport home is verified live with hands intact.

### Named destinations

Named places are `SpawnArea` objects in the static `SpawnArea.InstanceMap` (`Dictionary<SpawnAreaIdentifier, SpawnArea>`, global namespace). The identifiers: `OriginalSpawnPoint` 0, `RespawnPoint` 1, `FinishRecustomization` 2, `OutsideCave` 10, `OutsideForest` 11, `OutsideTower` 12, `TowerCP1` to `TowerCP5` 13 to 17, `TowerEnd` 18, `OutsideLake` 19, `TeleportDestinationA/B/C` 20 to 22, `OutsideRockArena` 23, `HolidayZone` 24, `MountainPass` 25, `Glades` 26, `MountainPassEnd` 27, `BattleField` 28, `WoodcuttingShrine` 30, `ArcheryShrine` 31, `MeleeShrine` 32, `TestingArea` 50, `Home` 60, `Default` 99.

To resolve a name: normalise it (lowercase, strip spaces and underscores), match it against `Enum.GetNames(typeof(SpawnAreaIdentifier))`, `InstanceMap.TryGetValue`, then `area.GetRandomSpawnPosition()`. Not every identifier is present in a given scene; only a dump of `InstanceMap` shows which are. A `GameObject.Find` or `TeleportationPoint` scan does not find them.

A player's home is the respawn shrine system, `IRespawnSystem.SetRespawnShrineForPlayer(shrineId, player)` and `ResetRespawnShrineForPlayer(player)`, exposed natively as `set-shrine` and `reset-shrine`. A home kept in a mod's own in-memory dictionary is lost on restart; the shrine is the game's own record.

Potion teleports are a different mechanism (effect assets with a baked landing target and a 2 s per-target cooldown); see Liquids, drinks and buff visuals (see `systems/liquids-and-effects.md`).

## The stat commands

The stock game assembly has no `player setstat` or `player modifystat`. Enumerating every `[Module]` in the stock `Root.Township.dll` finds no `player` module and no `setstat`. The stat backend types exist as strings in the binary, so the command was removed or never shipped rather than hidden, and there is nothing hidden to unlock. There is no literal `SetStat` method to wrap either. Stat-adjacent stock commands live in `progression`, `debug`, `users`, `spawn` and `wacky`. The stock modules are listed on Stock command catalogue (see `server/command-catalogue.md`).

[TavernLib](https://github.com/ModdingTavern/TavernLib), which every community server runs, registers its own `player` module, including:

| Command | Signature |
|---|---|
| `player set-stat` (alias `setstat`) | `SetStat(PlayerList players, StatDefinition statDefinition, float value, StatApplicationType applicationType = StatApplicationType.Base)` |
| `player modify-stat` (alias `modifystat`) | `ModifyStat(PlayerList players, StatDefinition statDefinition, float valueModifier, float duration, bool isMultiplier = false)` |
| `player check-stat` (alias `checkstat`) | `CheckStat(Player player, Stat stat)` |
| `player list-stats` (alias `list-stat`) | `ListStats(Player player)` |

These write the stored value. A stat a mod stores in scaled units (for example tenths) is set in those stored units through these commands.

When you need more than these, write your own commands against the game API: reach each `Stat` through `player.PlayerController.Health.StatManager.Stats`, write the channel you mean, and end with `ForceServerUpdate()`. The channel decides the behaviour:

- `Base` is permanent and never glows.
- `Minimum` and `Maximum` move the floor and the ceiling (the hunger floor above, a carry-weight ceiling).
- `NonBuffMultiplier` scales the stat without a glow.
- A timed buff through `ApplyTimedModifier` glows and expires on its own.
- Clearing buffs is `Extra = 0` and `BuffMultiplier = 1`.

Health commands use the units above, and a teleport command can accept `x,y,z`, a player name or a named location (see [Teleporting a player](#teleporting-a-player)). A kick can use `Player.Kick(string)` and, through reflection, `ConnectionToRemotePlayer.Disconnect`. The `Base` write is verified live (a `MaxHealth` of 0.25 gives a one-heart player); the floor and ceiling writes, timed buffs, damage and named locations written this way were not all checked live.

A public mod must not shell out to another mod's commands: on a server without that mod they are a silent "Command not found". Call the game API directly. And on any `<player>` argument, remember that the console's `PlayerListConverter` skips an id it cannot resolve and hands the command an empty list, so a heal, damage or teleport aimed at an offline or mistyped id "succeeds" with empty output and does nothing. Validate the target yourself and treat an empty result as no answer. See The result envelope and silent no-ops (see `server/result-envelope.md`) and The console argument binder (see `server/console-binder.md`).

## Hooks for progression and movement checks

All decompile-read, not run live:

- `PlayerProgressionManager.GetLevel(ProgressionPath)` gives `CurrentLevel`; `PathExperiences` holds raw XP; `ProgressionSettings.ExperiencePerLevel` is the native curve. The static `GainExperience(IPlayer, ProgressionPath, int)` is server-gated and honours the `xpboost` stat. There is no native "XP gained" event, so a postfix on `GainExperience` is the hook.
- A server-side movement sanity check samples `PlayerController.transform.position` on an interval, takes the speed ceiling from `LocomotionController`'s modifiers (speed stat, environment, crippled, weight), reads the networked `LocomotionController.IsGrounded`, and bounces a cheater back with `ForceTeleportTo`. See Server trust (see `hosting/server-trust.md`).

## Related

- Skills and progression (see `systems/skills-and-progression.md`)
- Persistence, dry runs and undo (see `server/persistence-and-safety.md`): announce-only modes and reverts for features that change stats.
- Players, connections and identity (see `server/players-and-identity.md`): which player a stat command really targets.


---

# Custom network messages

File: `server/custom-messages.md`

Sending your own messages between a server mod and a client mod.

A server mod can only change what the game already syncs. The moment a feature needs the client to show something the game has no message for (a chat line, a tablet page built on the server, a custom prefab map), the server half and the client half need their own wire. This page covers the route every working mod on this game uses: a custom message type on the KCP connection the player already holds. No new socket, no open port, no pairing. It covers claiming a number, registering a handler on PC and on Quest, framing a payload, the size and rate limits, the numbers already taken, and the shared library that syncs custom prefabs.

For which half should own what, read Designing a two-sided mod (see `server/two-sided-mods.md`). For numbers already claimed, the table lives in the message number registry (see `reference/message-numbers.md`).

## How the game numbers messages

Every message inside a game packet starts with a `MessageType` (`Alta.Networking.MessageType`) and is framed as `[len:ushort][body]`. The stock enum is:

| Value | Name | Value | Name |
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

The stock game writes the type in **5 bits**, so the legal range is 0 to 31. Gaps inside that range: 3, 5, 8, 14, 16, 18, 19, 27 and 31 (nothing native references 31).

[TavernLib](https://github.com/ModdingTavern/TavernLib) widens the field to **8 bits**. Its `MessageExpanderPatch` Harmony-prefixes `Alta.Networking.Internal.MessageProcessor.ProcessSingleMessageFromData` (read side) and `Alta.Networking.Internal.OutgoingPacketManager.StartSerialize` (write side) with `SerializeBits(ref x, 8)`. [TavernLib](https://github.com/ModdingTavern/TavernLib) runs on every community server and on every launcher-patched PC client, so between two such ends any number from 0 to 255 works. This is verified in the game code and on installed binaries (library version 1.5.1 onward).

> **Trap: A stock client never finishes joining a TavernLib server**
>
> **Cause.** The width is not negotiated. A client without [TavernLib](https://github.com/ModdingTavern/TavernLib) writes its `RequestJoin` (type 9 in 5 bits, `01001`, followed by payload bits) and the 8-bit server reads those 5 bits plus 3 payload bits as a type between 72 and 79. The server logs `Unsupported message type: 79` (the value seen live) and the join hangs with no error on the client.
>
> **Rule.** Any custom number above 31 assumes the widened type on both ends. On Quest that means the community headset build (see below).
>
> **Check.** Read the server log for `Unsupported message type: 79` while a client joins.

### Unknown types are dropped, not fatal

When a message arrives with no handler for its type, the game logs `Unsupported message type: N`, skips the length-framed body and carries on. No throw, no disconnect. That is what makes optional client halves possible: a modded client on a server without your mod costs at most a few log lines, and an unmodded client never sees your type at all if the server only sends it to connections that asked for it.

A throwing handler is also contained. The dispatcher (`HandleMessage` in `Root.Township`) catches handler exceptions per message, so a bug in your handler shows up as lost messages and `Message Handler ...` log errors, never as a disconnect.

## Claiming a number

Dispatch is a `Dictionary<MessageType, SerializeConnectionMethod>` per `Connection`, and `SetHandler` overwrites. There is exactly one handler per number per connection. A number is therefore a wire contract between your two halves, not a namespace: if two mods register the same number, the one that registers last receives everything and the other goes silent with no error.

> **Trap: One of two mods stops receiving and nothing is logged**
>
> **Cause.** Both mods called `SetHandler` on the same number. The second registration replaced the first.
>
> **Rule.** Look the number up in the registry (see `reference/message-numbers.md`) before you claim it, add your row before you ship, and put your own sub-channels (kinds) inside the frame instead of claiming a second number.
>
> **Check.** Scan the installed DLLs for constant first arguments to `SetHandler`, `Send`, `SendTo`, `SendToAll`, `SendToServer` and `Broadcast`.

Numbers shared on purpose:

- **36**: [TavernVoice](https://github.com/Nyx12012/TavernVoice) 2.0.x and QuestVoice share it by design.
- **18**: [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) and the Quest ports that read its traffic; see the section on message 18 below.

**31** is the one stock gap at the top of the 5-bit range, and several mods have used it, FlycamBomb among them. Avoid it for anything new.

Other claims you will meet: 32 and 33 belong to [TavernLib](https://github.com/ModdingTavern/TavernLib) (`TavernMessages.ReceiveRoles`, `ReceiveSceneIndex`; 1.5.2 sends only 32, the roles, once per join and on change), 34 is claimed by [Tavern Native Menu](https://github.com/wolftech07/Wolf-s-core-mods) (not confirmed from its code), 35 is [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) Social, 40 is Hydrate or Diedrate (PC and Quest), 137 is [ArmorRestored](https://github.com/Nyx12012/ArmorRestored) and 155 is [BotCore](https://github.com/Nyx12012/att-admin-bot).

### Picking a number that degrades well

Prefer a number above 31 whose 5-bit shadow lands on a stock gap. A client that reads 5 bits sees `n & 31`, so pick a number for which this misread is a harmless unknown type rather than a real game message. Examples: 40 shadows to 8, 67 writes as 3 and reads as 8, all gaps. Check both the written and the read shadow.

## Proving the wide type is there before you use it

Do not assume the [TavernLib](https://github.com/ModdingTavern/TavernLib) patch is present. On PC, ask Harmony who prefixes the two methods. This is the check [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) runs once per session before it touches type 35 (lightly trimmed from its `Social/Game/Wire.cs`):

```csharp
Type reader = AccessTools.TypeByName("Alta.Networking.Internal.MessageProcessor");
Type writer = AccessTools.TypeByName("Alta.Networking.Internal.OutgoingPacketManager");
MethodBase read = reader == null ? null : AccessTools.Method(reader, "ProcessSingleMessageFromData",
    new Type[] { typeof(Connection), typeof(ArraySegment<byte>), typeof(ConnectionChannel), typeof(MessageType).MakeByRefType() });
MethodBase write = writer == null ? null : AccessTools.Method(writer, "StartSerialize",
    new Type[] { typeof(Connection), typeof(MessageType) });
if (read == null || write == null) return false;
return HasPrefix(read) && HasPrefix(write);

static bool HasPrefix(MethodBase m)
{
    Patches p = HarmonyLib.Harmony.GetPatchInfo(m);
    return p != null && p.Prefixes.Count > 0;
}
```

If either side is missing, stay quiet on the wire and log one clear line saying why. A mod whose feature depends on the wire can go further: let every player in without the feature, and say so in the log.

## Attaching on the server

The server needs no Harmony patch. `ISocket` publicly exposes `ConnectionCreated`, `SocketDestroyed` and `Connections`. Reach it through `Alta.Networking.Socket.Current`, retry from your update tick until it is up, then catch up over connections that already exist:

```csharp
ISocket s = Alta.Networking.Socket.Current;
if (s == null || !s.IsServer || s.TransportSocket == null) return;
s.ConnectionCreated += Register;
s.SocketDestroyed += OnSocketDestroyed;
foreach (Connection c in s.Connections) Register(c);

static void Register(Connection c)
{
    c.SetHandler((MessageType)WireType, Receive);
    c.Disconnected += OnDisconnected;
}

static void Receive(Connection c, AltaStream s) { /* read the frame, queue the work */ }
```

`AltaStream` is an alias: `using AltaStream = Alta.Serialization.Stream;`. This shape is shipped in [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials)' `ServerSide.cs`, verified live.

## Attaching on the PC client

The client needs one hook that hands you the server connection. Two seams are in use:

- A postfix on `ConnectToServerUtility.SetupConnectionToServer` (private static, parameter named `connection`).
- A postfix on `JoinServerPipeline.ConnectionApprovedByServer`. A mod can register its type here and send its hello at once, provided its server half keeps that hello until its own join step runs.

Register the handler and `Disconnected` in the hook, then send your hello from your update tick once the connection is approved and the local player exists. [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) waits for `_server.IsApproved && Player.Current != null`. Dropping the `Player.Current` check lets hellos land during loading.

## Encoding a payload

Serialization goes through `Alta.Serialization.Stream`: `SerializeBits(ref uint, int bits)` and `SerializeString(ref string, Stream.StringEncoding.UTF8)`. `StringEncoding` is nested inside `Stream`, not a top-level enum. To build or read a frame outside a send (for a self-test), use `StreamWriter(uint[])` plus `AlignAndFlush()` (returns the byte count) and `StreamReader(uint[], int)`.

Write one codec method that serves both directions with `ref` parameters. Encode and decode then cannot drift, because they are the same lines:

```csharp
static void Codec(AltaStream s, ref uint ver, ref uint kind, ref uint msg,
                  ref uint seq, ref uint fin, ref string payload)
{
    s.SerializeBits(ref ver, 8);
    s.SerializeBits(ref kind, 8);
    s.SerializeBits(ref msg, 16);
    s.SerializeBits(ref seq, 8);
    s.SerializeBits(ref fin, 8);
    s.SerializeString(ref payload, AltaStream.StringEncoding.UTF8);
}
```

That header is the one [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) uses: protocol version, kind (your sub-channel), message id, chunk index, last-chunk flag, then a text body. Use a 16-bit sequence instead if a message can run past 255 chunks. [BotCore](https://github.com/Nyx12012/att-admin-bot)'s 155 wire is the smallest useful form, `ver(8) kind(8) payload`. Body formats that work:

- `key=value` lines, ASCII ([TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) `Fields`).
- Fields separated by a control character such as U+001F, which no typed text contains.
- JSON written with Newtonsoft `StringEscapeHandling.EscapeNonAscii`, so one character is one byte and an 800-character chunk is about 815 bytes.
- A packed binary frame of a few bytes, for a small value that changes often.

The game ships Newtonsoft.Json in `Managed\`. Avoid it where you sign text, because a signature needs byte-exact input.

### Sending

```csharp
connection.Send(channel, (MessageType)WireType,
    delegate(Connection c, AltaStream s) { Codec(s, ref ver, ref k, ref m, ref seq, ref fin, ref piece); });
```

`Send` returns false when it refuses. Pick the channel once: walk `GlobalSettings<NetworkingSettings>.Instance.Channels`, keep the ones with `IsReliable`, and take the smallest `MaximumSendInterval`. Reliable maps to kcp2k `KcpChannel.Reliable`, which is reliable and ordered, so reassembling chunks is plain concatenation in `seq` order. `MaximumSendInterval` drives the automatic flush (default 0.03 s), so you do not need to flush by hand.

## Size and rate limits

> **Rule: Keep every message under about 1100 bytes, and chunk yourself**
>
> `KcpTransport.PacketSize` is 1200, `OutgoingPacketManager.PacketSize` is 1200 minus 100, and `Send` refuses with "Message too large" when `byteCount + 2 + 1 > 1100`. There is no fragmentation above KCP. The receive buffer is 8 KB but the 1100 cap governs. [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) sets its own ceiling at 1097 bytes (`MaxMessageBytes`).

Working chunk sizes: 800 characters a chunk, at most 8 chunks a message ([TavernEssentials](https://github.com/ModdingTavern/TavernEssentials)). A build-time check that pushes your largest frame through the real `StreamWriter` and asserts a byte maximum catches a frame that grew past the cap.

> **Check: Self-test the frame at startup**
>
> Encode a full-size frame with non-ASCII text through a real `StreamWriter`, call `AlignAndFlush()`, read it back with `StreamReader` and the same codec, and fail if it reads back different or exceeds your byte ceiling. The `Wire.SelfTest` of [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) runs this test, but with an ASCII body: its `Fields` escape every non-ASCII character before the frame is built. Exposing the same self-test as a console command on the server proves the serializer with no client connected.

> **Trap: A client drops when the server pushes too much**
>
> **Cause.** 64 queued packets on the reliable channel force-disconnect the client.
>
> **Rule.** Rate-limit outbound pushes and drop the excess, never queue unbounded. Two token buckets per connection work well: inbound requests burst 8 refill 2 per second, outbound pushes burst 4 refill 2 per second. An empty bucket means drop and count, never disconnect. Treat malformed frames, a wrong version, oversized payloads and floods the same way.
>
> **Check.** Count drops in a status command and watch it under load.

## Threading

On the PC client, inbound packets arrive through `ClientPacketReceiver.Process` and `Connection.ReceivePacket(int, ArraySegment<byte>)` on the main thread. Do not rely on that for heavy work, and never assume it on Quest: [SyncLib Quest](https://github.com/TownshipHarbor/SyncLib) reads its string on the network path, stores it under a lock, and parses it from `OnUpdate`. The same pattern (store in the handler, act in the tick) is what [Portal Gun Quest](https://github.com/TownshipHarbor/PortalGun) and [Repair Shop Quest](https://github.com/TownshipHarbor/RepairShop) use. If the work behind a message is a `Task` (the game's bank read is one), bridge with `ContinueWith` and a hop back to the main thread, and check the connection still exists before you answer.

## Identity on a message

The connection tells you which session sent a frame. Which identity to trust for that session is a separate question:

- `connection.UserInfo` is the login, set at join. Authorize on it.
- `connection.Player.UserInfo` is the avatar's synced copy, and the player's own client can change it after join. Never authorize on it.
- Stock [TavernLib](https://github.com/ModdingTavern/TavernLib) does not check that a join's id belongs to its token, so a server should run a join guard set to refuse (for example the join guard of [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials), `joinguard_mode=refuse`).
- To tie an avatar to a session, use the server-assigned `NetworkEntity.Identifier`.

Stamp the sender on the server from the login. Never let the client claim who it is inside the payload. More on this in Players, connections and identity (see `server/players-and-identity.md`).

## On Quest

> **Quest: What changes on the headset**
>
> The Quest build has no [TavernLib](https://github.com/ModdingTavern/TavernLib), but the community headset build uses [TavernLib](https://github.com/ModdingTavern/TavernLib)'s 8-bit message type, so on the wire a headset is an 8-bit client like a launcher PC. The Harmony check above does not apply there: write Quest mods for that build.
>
> `connection.SetHandler` and `connection.Send` on custom types are verified live from Quest mods. The handler must be a native delegate: `DelegateSupport.ConvertDelegate<SerializeConnectionMethod>(action)` where `action` is an `Action<Connection, Stream>` (on PC, `new SerializeConnectionMethod(a)`). Make delegates in `OnUpdate`, never inside a game handler.
>
> `Stream.SerializeByte` is stripped on the headset: use `SerializeBits(ref v, 8)`, which puts the same bits on the wire (verified live on a headset).

Entity-level messages work too, on both platforms: `entity.MessageHandler.SetHandler(type, delegate)` and, to the server, `InternalMessage.SendToServer(i, type, m, null)` (on Quest the entity must first be `TryCast<INetworkEntity>()`). Never construct a `MethodSync` on Quest: building a game type with `new` exits the game natively. See IL2CPP rules (see `quest/il2cpp-rules.md`).

## SyncLib: the shared library on message 18

[SyncLib](https://github.com/MrDuckTheFifth/SyncLib) by MrDuckTheFifth is the library other mods use to ship custom networked items authored in Unity. Mod authors build prefabs in the "[ATT Workshop](https://github.com/MrDuckTheFifth/SyncLib)" Unity 2020.3.23f1 project with marker components from `ATT Workshop Utilities.dll` (Item, Pickup, GrabPoint, JointSlot, JointInsert, CraftingPart, DurabilityModule, ImpactTool, ImpactorMap, Impactor, ChildNetworkEntity), embed the bundle, and in the library's `RegisterPrefabs` event call `RegisterCustomPrefab(prefab, "Id")` and `RegisterCustomItem()`. The library adds the network components, turns the markers into real game components, injects the prefab through the private `PrefabManager.AddToPrefabMap`, and the **server assigns the hashes**: they live in `Servers/-1/Save/modHashIds.json`, numbered from 1 and skipping the 1345 known game hashes. After connection approval the server sends the map to each client on message 18. Keys look like `"<Id> (<ModName>)"`, which is why a client build of a content mod must carry the same `MelonInfo` name as the server's. Verified on PC (an example sphere kept hash 1 across rejoin and restart).

Two wire versions exist:

- **1.0.4** (the public source): one `SerializeString` with the whole JSON map, sent once from a handler on the server-side `connection.Approved` event (confirmed in the source).
- **1.1.1** (shipped inside a third-party pack): chunks `SLCH1|<guid N>|<i>|<n>|<len>|<SHA256 hex upper>|<base64 384 B>`, and the client answers `SLPF1|...` in the same envelope with the prefab hashes it can show. The server spawns a custom prefab to a client only once that client's report lists it. In Required mode it kicks a client with no report after 60 s. A stock headset on a 1.1.1 server simply never gets the custom items. 1.1.1 loads a 1.0.4 `modHashIds.json` as is.

Message 18 has one handler per connection, and three Quest mods want it: [SyncLib Quest](https://github.com/TownshipHarbor/SyncLib), [Portal Gun Quest](https://github.com/TownshipHarbor/PortalGun) and [Repair Shop Quest](https://github.com/TownshipHarbor/RepairShop). The older two parse only single-message JSON, not `SLCH1|` chunks. The fix in use: the [SyncLib Quest](https://github.com/TownshipHarbor/SyncLib) postfix on `JoinServerPipeline.ConnectionApprovedByServer` runs at Harmony priority -1000 so its handler is set last, assembles the JSON, and forwards it to the other two by writing their own pending fields and publishing it as AppDomain data `"SyncLib.Quest.Json"`. It logs "does not run [SyncLib](https://github.com/MrDuckTheFifth/SyncLib)" after 30 s with no registry. [Repair Shop Quest](https://github.com/TownshipHarbor/RepairShop) does the same forwarding from a `Priority.Last` postfix, which owns the handler when the port above is absent, and logs after 20 s in a world with no message 18 that the server does not run [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) or another headset mod took the number. The port is verified on a local test server against both 1.0.4 and 1.1.1 servers; it has not run on a headset, and 1.1 workbench recipes are not ported. Detail is in the SyncLib port case study (see `porting/case-studies/synclib.md`).

> **Note: Every mod owns its number**
>
> No public library offers a shared channel that other mods can put their own frames on. Each mod claims its own number and rolls its own join hold or modded-client check.

## A minimal server plus client pair

The pieces above, put together. Both halves compile from the same file under C# 5 on net35. `WireType` is a placeholder: claim your own number in the registry first.

```csharp
const int WireType = 0; // claim a free number first; 0 is not usable
const uint Ver = 1, Hello = 1, Welcome = 2;

static void Codec(AltaStream s, ref uint ver, ref uint kind, ref string body)
{
    s.SerializeBits(ref ver, 8);
    s.SerializeBits(ref kind, 8);
    s.SerializeString(ref body, AltaStream.StringEncoding.UTF8);
}

static bool SendFrame(Connection c, ConnectionChannel ch, uint kind, string body)
{
    uint v = Ver, k = kind; string b = body;
    return c.Send(ch, (MessageType)WireType,
        delegate(Connection x, AltaStream s) { Codec(s, ref v, ref k, ref b); });
}

static void ServerReceive(Connection c, AltaStream s)
{
    uint v = 0, k = 0; string b = null;
    try { Codec(s, ref v, ref k, ref b); } catch { return; }
    if (v != Ver || k != Hello || c.Player == null) return;
    lock (Pending) Pending.Enqueue(c);
}

static void ServerTick()
{
    lock (Pending)
        while (Pending.Count > 0)
        {
            Connection c = Pending.Dequeue();
            SendFrame(c, Channel, Welcome, "name=" + c.UserInfo.Username);
        }
}
```

The client registers `ClientReceive` with the same `Codec` in its connection hook, sends `Hello` from its tick once `IsApproved && Player.Current != null` (retry three times a few seconds apart, then give up), and treats `Welcome` as "this server runs my mod". The server answers only connections that said hello, so a vanilla client sees nothing, and a modded client on a server without the mod costs that server three `Unsupported message type` lines. This is the shape of [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) and [BotCore](https://github.com/Nyx12012/att-admin-bot); the snippet itself is a reduction and has not been run as written.

## What goes wrong

- **Silence after a clash.** Two mods on one number: the last `SetHandler` wins. Check the registry.
- **"Message too large".** A frame over about 1100 bytes is refused. Chunk at the app layer.
- **Client dropped under load.** 64 queued reliable packets disconnect the client. Throttle and drop.
- **A feature knob that eats other events.** A client that read `if (!featureOn) return;` above the JSON parse would have discarded every other push type. Gate each feature on its own event after the parse.
- **Hello ignored.** The server accepts a hello only once `connection.Player != null` and `Player.UserInfo != null`; before spawn it is dropped and the client must retry.
- **Quest never receives.** A headset build that does not use the 8-bit type, or a native delegate was not made with `DelegateSupport.ConvertDelegate`. The client log shows `Unsupported message type: N` for the first.

More in Networking and integration traps (see `traps/networking-and-integration.md`). For a different custom channel between the game and an outside process, see the game channel link (see `integration/game-channel.md`).


---

# Designing a two-sided mod

File: `server/two-sided-mods.md`

A server half and an optional client half that stay honest with each other.

Most interesting mods on this game end up with two halves: a server mod that owns the rules and the saves, and a client mod that draws what the stock game cannot. The hard part is not the wire (that is Custom network messages (see `server/custom-messages.md`)). It is deciding what each half owns, what happens to players who lack the client half, how the halves find out they speak the same version, and how to keep tables that exist in both halves from drifting. This page collects the decisions that held up across the mods we built and ported, with the mechanism behind each.

## Decide what each half owns

> **Rule: The server decides, the client shows**
>
> Anything that changes the world, a save, a stat, an inventory or money is computed and applied on the server. The client half sends intent and draws results. A modded client is still a client: anything it sends can be forged.

How that plays out in practice:

- **Prices and purchases.** A shop that takes `buy` requests from a client recomputes every price on the server and refunds failed spawns. The client's number is never used.
- **Abilities.** The client sends the request and draws the effect; the server checks the request, the player's state and the cost, then applies the effects through `HealthObject.ReceiveDamage`, `StatManager.ApplyTimedModifier` and friends. A refused action comes back with an outcome, and the client tears down its own visuals on anything short of success.
- **Identity.** The server stamps who sent a frame from the connection's login (`connection.UserInfo`), never from a field in the payload and never from the player object's own copy. See Players, connections and identity (see `server/players-and-identity.md`).
- **Validation of client geometry.** When a client reports a position, direction or length, check every component is finite and inside a bound that fits the action (an origin within world bounds, a unit direction, a length no longer than the effect can reach) before anything is applied or relayed. Anything else is a malformed client: counted, answered with an error, never forwarded.

The client half owns presentation: meshes and procedural art, wrist bars, tablet pages, chat boards, toasts, sounds. Some presentation must come from the client because a server cannot add art at all; see What a server can and cannot add (see `systems/custom-content-limits.md`).

There is a third option worth knowing: sometimes the client half is not needed at all because every machine builds the same object from the same code. [Satchel](https://github.com/Cheeto35/Satchel) registers prefab 52400 (a trimmed clone of Bag 35324 with 13 embedded entities), item 52401, recipe 52402 and glyph 52403 on every machine; the server spawns with the stock spawn message and each client looks 52400 up locally. No custom message. The price is that every build must produce an identical shape: same 13 sub-entities, same order, hashes and network behaviours. [The Lucky Spriggull](https://github.com/EpicSn1pez02/TheLuckySpriggull) works the same way and desyncs its coin slot, bubble and lever if the server's and client's embedded entities differ.

## Work for players without the client half

Decide early whether the client half is optional or required, and write it down, because the two designs differ everywhere.

### Optional client half

The server must never push your traffic at a connection that did not ask for it. The pattern every working mod uses:

1. The client sends a hello after it spawns (the server ignores a hello until `connection.Player != null` and `Player.UserInfo != null`).
2. The server marks that connection as modded and from then on sends your message type only to marked connections.
3. A vanilla client therefore sees zero bytes of your type.
4. A modded client on a server without your mod retries a few times and gives up. [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) sends 5 hellos over about 35 s (waits of 2.5, 2.5, 5, 10, 15 s, because on a rejoin `Player.Current` can still hold the last session's player) then stops. The cost to that server is one `Unsupported message type` log line per hello.

Hide client UI that would do nothing. A wrist bubble can stay hidden until the server has answered the hello: a bubble whose `IsIgnored` returns true is removed, while `IsValid` false only greys it.

Then check what a vanilla client sees of everything else your server half does. These are the cases we hit:

> **Trap: Extra stats crash or spam clients without the mod**
>
> **Cause.** Stats sync by list position and neither stat message carries a count. The single-stat index is `bits(Count)` wide on each side. If your added stats change the bit width, a vanilla client reads the stream with fewer index bits and desyncs.
>
> **Rule.** Adding N stats is safe for a client without the mod only while `Alta.Serialization.Stream.CalculateRequiredBits(n) == CalculateRequiredBits(n + N)` on every player prefab (vanilla is about 20 stats, so 31 is the ceiling). Refuse to install otherwise. Skip a prefab `StatManager` with zero definitions: an empty manager makes the width check throw on both ends and refuses every join. A second stat-adding mod must load in the same order on server and client.
>
> **Check.** Make the install refuse with a reason in the log when the width would change, and join with a vanilla client after it installs.

- **Custom page collections, liquids and skill slots.** A hash the vanilla client does not have resolves to null. A custom `PageCollection` logs "Missing hash ... for type PageCollection" and NREs if opened; custom `LiquidDefinition`s show blank pots and bottles with error spam; a vanilla client at a custom skill shrine sees blank orbs ("Orb received unknow slot for tree") because each orb syncs only a path index and slot hash.
- **Effects on unmodded players.** Server-side effects land fine, but the player without the mod gets no visuals. Whether that is acceptable (opt-in only, or no harm to unmodded players) is a policy call you have to make.
- **Vanilla prefabs and hashes are safe.** Anything your server spawns from stock prefabs, stock items and stock stats needs nothing on the client.

A fuller analysis of letting stock clients onto a server with custom stats and content, with costs per system, is in Mixed servers (see `systems/magic/mixed-servers.md`). It is research only.

### Required client half

If the mod is meaningless without its client, refuse at the door instead of letting players in to a broken experience. Two working mechanisms:

- **A join step.** `ServerHandler.AddConnectionStep` (public, unused by the game) runs after the login is known and before the player save loads and before spawn. It can show a progress line, and a throw denies the join with "Failed join prerequisites". Add it once from the server tick when `ServerHandler.Current.connectionSteps` exists (`ServerHandler.Initialized` fires inside the constructor, before that queue is built). A pattern that works: register the message handler on `ConnectionCreated`, keep the client's early hello until the step runs, and refuse a connection with no hello within 5 s with a readable reason. Send the refusal as the step's progress text, hold it 3 s, then throw, because the game's own denial screen says "Successfully connected" and retries (result code 33) on a client without [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials). Verified on a local test server.
- **A mark in the join request.** A client mod can append a mark in `RequestJoinMessage.Serialize`; the server checks it in its join step and refuses with its own `RequestJoinResponse` code. [QuestForest](https://github.com/Nyx12012/QuestForest) used code 1000: the client shows the reason with "Unknown connection error 1000" and does not retry, where the stock refusal (code 33) retries 24 times and looks like lag. Verified live.

> **Trap: A fixed hello timeout refuses every modded client**
>
> **Cause.** The client half needs time to register its items. [ArmorRestored](https://github.com/Nyx12012/ArmorRestored)'s PC client took about 5.2 s, so a flat 5 s hello wait refused all of them.
>
> **Rule.** Let the server speak first and give an acknowledged client longer. The [ArmorRestored](https://github.com/Nyx12012/ArmorRestored) server sends `Here` (kind 20) first; the client acks (kind 4), registers at least two frames and 0.2 s later, then sends hello. The server waits 5 s for an ack or hello, and 60 s once acked. A Quest half should stay idle unless the server speaks first.
>
> **Check.** Time the gap between connection and hello in the server log with the real client installed.

[SyncLib](https://github.com/MrDuckTheFifth/SyncLib) 1.1.1 has both modes. The server spawns a custom prefab to a client only once the client's report lists it, so a client without the library simply never gets the custom items; in Required mode it kicks a client with no report after 60 s, or at once when recipes are missing.

## Version handshakes

Put a protocol version in every frame header and check it on read: the [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) `Wire.Read` returns false when `ver != Proto.Version`, and the frame is dropped. Then try hard never to bump it:

- **Additive changes degrade quietly.** Add new ops and new push events by having both sides log and continue on anything unknown, so an older client against a newer server, or the reverse, loses only the new feature. A protocol built this way can stay at version 1 for its whole life.
- **Say what you are in the hello.** [BotCore.Client](https://github.com/Nyx12012/att-admin-bot)'s hello payload is its version string (for example `"1.6.1"`). Send the same hello from every platform. The server can then log, refuse or adapt.
- **Feature flags beat version numbers.** [Repair Shop Quest](https://github.com/TownshipHarbor/RepairShop) sends `work-v1`, `stations-v1` and `sequence-v1` feature pings next to its ready ping. Without the feature flags the server sends no animation stream. A server that does not know a flag ignores it.
- **Send the data, not just the version.** The server can send each client a table at hello carrying the actions it accepts, the stat list and its own version. The client then learns the table from the server instead of trusting its own copy (see the next section).
- **Report what you can show.** The [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) 1.1.1 client answers the server's prefab map with the list of prefab hashes it can display. This is the most robust handshake in the ecosystem because it is about content, not version strings.

If you need to tell the server "this client is modded" before the player exists (to refuse or prepare a save), use one of the join-time mechanisms above. A hello on your own message type arrives only after approval.

> **Note: Handshake without a message type**
>
> [Repair Shop Quest](https://github.com/TownshipHarbor/RepairShop) talks to VMan's unmodified [Repair Shop](https://github.com/calebv2/ATT-Repair-Shop-Standalone) server half without any custom message. It sends a console command (`repairshop ping <nonce>`) through the game's `CommandSync`, backing off from 1 s doubling to 30 s, then every 10 s once acknowledged. The server answers with hidden player messages (`REPAIR_SHOP_READY_V1|nonce` and others), and a prefix on `PlayerMessageDisplay.Display(string, float, DisplayMessageType)` swallows and routes them. Verified on a local test server with a PC twin build only. It is a useful trick when you cannot change the server half.

## Constants shared in lockstep

Any table that exists in both halves is one table living in two files, and it will drift.

> **Trap: An action animates fully, then the server refuses it as unknown**
>
> **Cause.** The server's table of accepted actions mirrors the client's. An entry on only one side is an action the client performs in full (animation, sound) and the server rejects. In a headset it looks like an input bug.
>
> **Rule.** Either keep one table and send it, or test the two copies against each other at edit time.
>
> **Check.** A script that parses both tables out of the source files and asserts the same entries and the same settings for every shared entry. Read the constants off the source rather than assuming them. Run it before a compile and long before a live test.

The better fix is to remove the second copy. Compile one table from a shared source folder into the mod and have the server send it to each client at hello. Content that adds entries then registers on the server only and clients learn them from the table, so there is no drift by construction. The parsing check is only needed while a table lives in two files.

Other constants that must match, and why:

- **Codecs.** Write one codec method with `ref` parameters that both directions call. Two hand-written codecs, one per direction, are the same lines in two files and drift the same way; a shared method or a shared source file removes the risk.
- **Hashes and order.** Custom stat hashes and their order are forever, because stats sync by list position and saves keep the hash. Codes saved in records and pages are permanent too: labels may change, ids and codes never do.
- **Prefab shape.** A content prefab built on both sides must match field for field. [SyncLib Quest](https://github.com/TownshipHarbor/SyncLib) deliberately reproduces what a [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) 1.0.4 server builds (ImpactTool XP left unset, durability settings kept on the Workshop marker, and others) because the client prefab must match the server's exactly. It checks this by dumping the prefab on client and server and comparing field by field.
- **Mod names.** [SyncLib](https://github.com/MrDuckTheFifth/SyncLib) keys custom prefabs as `"<id> (<mod name>)"`, so the client build's `MelonInfo` name must equal the server build's.

Claim the numbers in the hash registry (see `reference/hash-ranges.md`) and the message number registry (see `reference/message-numbers.md`) before the first save contains them.

## Relaying an effect between modded clients

A client never sends to another client. To show one player's effect to others, the client sends it to the server, the server checks and stamps it, then forwards it. The rules that hold up:

- **Validate, stamp, forward.** The server checks the request against its own table and the geometry bounds above, stamps the sender from the hello'd identity, and pushes the effect to every other connection that said hello. Arbitrary strings never cross, and the client claims nothing about who acted.
- **Range and proof.** Send the effect only to identity-checked peers within a range of the actor's feet (a few tens of metres). Let the actor mark an effect as unseen to suppress the relay, and still send the actor its own copy.

> **Rule: Relays are pushes: budget them**
>
> A relay multiplies one client's traffic by the number of peers. Range-limit it, send only to connections that said hello, and spend from a per-connection push bucket (burst 4, refill 2 per second is a workable start) that drops on empty. The reliable channel force-disconnects a client at 64 queued packets.

A relayed effect is visuals only. Damage, healing and stat changes from the same action are applied by the server through the stock game systems, so unmodded players near the actor still take the effect even though they see nothing.

## Mixed PC and Quest audiences

A Quest client half is a separate build of the same protocol, not a separate mod. Plan for it from the start:

- **One protocol, two builds.** The registry lists [TavernVoice](https://github.com/Nyx12012/TavernVoice) and QuestVoice, [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) PC and Quest, and both halves of Hydrate or Diedrate as one shared protocol, not a clash. A source layout that works: game-free `Core/`, shared `Client/` code behind `#if QUEST` usings, and `Pc/` and `Quest/` folders for what differs, built into one PC DLL (client and server) and one Quest DLL (client only). Keep the wire and the hello identical in both builds.
- **Message numbers.** On a headset, message numbers above 31 work only on the community Quest build. Custom network messages (see `server/custom-messages.md`) covers the ranges.
- **Keep the server half PC only.** The dedicated server is the PC build. The Quest half is a client, and its port rules (no `new` of game types, native delegates, stripped members) are in IL2CPP rules (see `quest/il2cpp-rules.md`) and the port case studies (see `porting/case-studies/index.md`). The Gourd Hoops (see `porting/case-studies/gourdhoops.md`) port shows a server half with two client builds.
- **Let the server speak first to Quest.** A Quest half that stays idle until the server announces the mod (a `Here` message, say) does nothing at all on a server without the mod.
- **Expect server content to reach Quest.** Server-side loot tables are the server's. Players saw PC-only loot (crystal wyrm, pages, spyglass) on Quest-scene servers: that is the server, not a client bug.
- **Test against a twin.** Several Quest ports are proven first against a PC twin build of the Quest code on a local test server, then on a headset. See Testing Quest mods (see `quest/testing-quest-mods.md`).

## Checklist

- The server owns every state change; client input is validated, bounded and stamped with the login identity.
- The server sends your type only to connections that said hello.
- You know what a vanilla client sees of every hash, stat and prefab you add, and you have decided optional or required.
- A required client is enforced at join (connection step or join mark), with timeouts that fit the real client's start-up time.
- Every frame carries a protocol version; new features are additive and unknown ops or events are logged and skipped.
- Shared tables exist once (sent by the server) or are checked against each other by a test that runs at edit time.
- Message numbers and hashes are claimed in the registry before the first release.
- Relays are range-limited and rate-limited, and drop rather than queue.
- The Quest half, if any, speaks the same protocol and uses message numbers the community Quest build supports.


---

# Config and migration

File: `server/config-and-migration.md`

Loading config, merging defaults and shipping a changed default to servers that already exist.

A server mod's config file is written once, on the first boot of the first build, and from then on it belongs to the operator. Every later build has to reconcile "what we ship as the default now" with "what is already on disk". This page covers how to lay the files out, how a load and merge should behave, the trap that makes a fixed default never reach a live server, the migration pattern that fixes it, and how to prove that a default actually arrived.

## Where the files live

Resolve every path from the assembly's own location, never from `Environment.CurrentDirectory`. A dedicated server often runs under Wine in a container and its working directory is not the game directory, so a file written relative to the current directory lands somewhere nobody looks.

```csharp
string modsDir  = Path.GetDirectoryName(Assembly.GetExecutingAssembly().Location);
string gameDir  = Directory.GetParent(modsDir).FullName;
string userData = Path.Combine(gameDir, "UserData");
string modDir   = Path.Combine(userData, "MyMod");
```

Keep one folder per mod under `UserData\`. Inside it, split files by who owns them:

- `<thing>.json` is operator-authored content: recipes, shop menus, tuning tables.
- `<thing>-state.json` is runtime state the mod owns: a mode flag, a list of designated containers.
- One small file holds module enable flags, separate from content, so a content file never grows switches.

A state file always starts in the safe mode, even when the content file next to it is fully populated. A server that receives a new recipe table should not start consuming items because the table happens to be complete. See Persistence, dry runs and undo (see `server/persistence-and-safety.md`) for the announce-first rule behind this.

Never wipe your own folder on update or uninstall; it holds the operator's work.

Two conventions worth copying:

- **Presence as a flag.** An empty marker file whose existence turns a fallback on, and whose deletion turns it off. There is no parse, no default and no ambiguity about what "absent" means.
- **Absent is not empty.** A snapshot file that merges sections captured at different moments should give each section its own `<section>AsOf` stamp. A missing key means "never captured", an empty array means "captured, and they had nothing". Rendered alike, an admin reads "no data" as "owns nothing". A single file-level timestamp would misdate whichever section was not just written, and a wrong age is worse than no age because it gets believed.

## Enable flags and what a missing key means

A mod with several modules can write its flags file on first boot from its module name list:

```json
{
  "Modules": {
    "Market": true,
    "Notices": true,
    "Cleanup": true
  }
}
```

Flags that apply at boot only mean a restart for every change, so say so in the file or the docs.

A flags loader does not need a JSON library. Scanning for `"key"`, the next `:`, then a literal `true` or `false` is dependency free and safe on net35, and it works only while no module name appears inside another's quoted form. Add a module called `Market2` beside `Market` and check that assumption first. Content files can use Newtonsoft, which ships in the game's `Managed` folder.

A lookup that defaults to on:

```csharp
public bool ModuleEnabled(string name)
{
    bool on;
    return _flags.TryGetValue(name, out on) ? on : true;
}
```

With it, a missing key means enabled. A value that is not literal `true` or `false` (a comment, a number, a quoted `"false"`) also reads as missing, so enabled. A file that fails to read should log `Config load failed (<path>), all modules enabled: <message>` and enable everything, so the fallback is visible. To turn a module off the key must be present and `false`. Renaming a module orphans its old key and the new name defaults to on.

That default suits a mod whose modules are all meant to run. If your mod has a module that opens something dangerous, such as an admin listener, do not gate it on a flag that defaults on, and do not put its flag one word away from a harmless one. Gate it on the existence of a separate file the operator creates by hand, with no key for it in the generated config, so a generated config can never carry a line that opens the listener on every install.

> **Trap: You deleted a flag to disable a module and it still loads**
>
> **Cause.** `ModuleEnabled` treats a missing or unparseable key, and a failed read, as enabled.
>
> **Rule.** Disable only with a present `false` key. Treat a rename as a migration of the flag.
>
> **Check.** The boot line lists `<Name> off` for the module.

## Loading content config: three passes

A content file needs a merge every boot, so that a server holding an old file still gets new keys without a hand edit. A content loader wants three passes:

1. **Section fill.** A whole section missing (an old file, a hand-edited file) takes the default. Range guards go here too: a value below the legal floor is treated as absent.
2. **Additive key merge.** New keys arrive; existing keys are never touched.
3. **Explicit migration.** The only pass that may change a value already on disk.

```csharp
if (_cfg.features == null) _cfg.features = d.features;
if (_cfg.effects == null) _cfg.effects = d.effects;
if (_cfg.prices == null) _cfg.prices = d.prices;
if (_cfg.ratePerMinute <= 0f) _cfg.ratePerMinute = d.ratePerMinute;

foreach (KeyValuePair<string, bool> kv in d.features)
    if (!_cfg.features.ContainsKey(kv.Key)) _cfg.features[kv.Key] = kv.Value;
foreach (KeyValuePair<string, int> kv in d.prices)
    if (!_cfg.prices.ContainsKey(kv.Key)) _cfg.prices[kv.Key] = kv.Value;

MigrateEffect("buff/protection", d);
```

Every map that ships defaults needs its own merge line. If a table is rebuilt with new rows and the merge covers every map except that one, a live server that has already written the file never receives the new rows, however often the DLL is redeployed.

## The merge trap

A merge that only adds missing keys cannot ship a changed default. If the operator's file already has the key with the old value, the new build changes nothing live. The deploy looks clean, the boot log is green, and the feature stays broken. The same goes for an entry whose meaning you redefine (an effect that used to raise one stat and now raises another): without an explicit migration, every existing server keeps the old definition.

> **Trap: Green deploy, the fixed default never arrives**
>
> **Cause.** The additive merge skips any key that already exists, and a server that booted once on the old build has every old key.
>
> **Rule.** Before changing the value of a key that already shipped, ask whether the boot merge covers that map and whether it migrates. If it only adds, write a migration.
>
> **Check.** The migration's log line says the entry was migrated, or that it was left alone and why.

## The migration pattern

The rule: you may overwrite an on-disk value only while it still equals, field for field, exactly what your previous build wrote there. Anything else is the operator's decision, and you log that you left it alone. Never gate on "the key exists" (that stomps tuning) and never overwrite unconditionally (same).

```csharp
static void MigrateEffect(string key, ModConfig d)
{
    EffectSpec have, want;
    if (!_cfg.effects.TryGetValue(key, out have) || have == null) return;
    if (!d.effects.TryGetValue(key, out want) || want == null) return;

    bool untouched = have.kind == "buff"
        && have.stat == "maxhealth"
        && have.amount == 0.5f
        && have.seconds == 120f
        && !have.multiplier;

    if (!untouched)
    {
        _log.Msg(key + " is tuned in the config and was left alone; it still writes "
            + (have.stat ?? "?") + ", not damageprotection. Retune it by hand if you want the new effect.");
        return;
    }
    _cfg.effects[key] = want;
    _log.Msg(key + " migrated: maxhealth -> damageprotection.");
}
```

The guard checks every field the previous build shipped, not just the one that changed. A partial guard would also migrate an operator's tuning that happens to match on one field.

Deletions follow the same rule. To drop rows keyed on item names that never existed in the game, keep a map of each dead name to the exact value the old build wrote, and drop a row only while it still holds that value, so a row the operator repriced survives:

```csharp
m["Log"]      = 2;
m["Plank"]    = 1;
m["Ruby"]     = 5;
m["Sapphire"] = 5;
m["Emerald"]  = 5;
```

These five are typical guesses that are not game items. The real items are `Woodcut Wedge` for logs and `Crystal Gem` or `Crystal Shard` for gems; no plank item ships. A table keyed on guessed names is its own trap: see Item naming (see `server/item-names.md`).

Every merge decision logs one line, for example `price table merged: 3 item(s) added, 5 dead row(s) dropped.` Without that line you cannot tell a merge that did nothing from a merge that never ran.

## Writing config back

Write through a temp file and replace, never `File.WriteAllText` over the live file:

```csharp
public static void SaveConfig()
{
    string tmp = _cfgPath + ".tmp";
    try
    {
        File.WriteAllText(tmp, JsonConvert.SerializeObject(_cfg, Formatting.Indented));
        if (File.Exists(_cfgPath))
        {
            try { File.Replace(tmp, _cfgPath, null); }
            catch (Exception) { File.Delete(_cfgPath); File.Move(tmp, _cfgPath); }
        }
        else File.Move(tmp, _cfgPath);
    }
    catch (Exception e)
    {
        _log.Error("config write FAILED (" + e.Message + "): the change is live but will not survive a restart.");
        try { if (File.Exists(tmp)) File.Delete(tmp); } catch { }
    }
}
```

An exception halfway through an in-place write leaves an empty file, and an empty policy file reads on the next boot as "defaults": every feature back at its default and every tuned number lost. `File.Replace` falls back to delete and move because it fails across some filesystems under Wine. Use the same temp-then-rename shape for every file you write, snapshots and backups included.

If a file is also written by another program, think twice before becoming a second writer. [TavernLib](https://github.com/ModdingTavern/TavernLib) owns the server's `users.json`, and its join path (`AuthManager.ManageAuthRequest`) re-reads and rewrites it with no lock a few milliseconds apart. A mod that edits that file can stamp the time of each join with a Harmony prefix on that method and wait 2 s from the last stamp before writing; a tool that edits it offline should stop the server first and take a backup copy before it touches an entry.

### Appending new keys to a player's key=value file

[TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) (client and server) shows a shape for a plain `key=value` file that players edit by hand: write it once, then never rewrite it, only append. Its one file, `UserData\TavernEssentials\config.txt`, is written from a template held in code (an array of lines with headings and comments) on first start, through a `.tmp` file and a move. That first start also carries over older settings (an old social config with prefix `social_` and an old board config with prefix `board_`) and logs `wrote a config ..., carrying over ...`.

On every later start it reads the keys the file has, and `Settings.Missing(template, have, added)` builds the text for each template key the file lacks: one `# Added by TavernEssentials <version>: settings this file did not have yet, each at its default.` line, then each missing key with its own comment, under its heading. That text is appended with `FileMode.Append` in the file's own encoding, detected from its byte order mark (UTF-8, UTF-16 or UTF-32, no BOM read as UTF-8), and the log says `config: added N settings (...)`. A line the player deleted comes back at its default on the next start. A boolean value that is not 0, 1, true, false, on, off, yes or no keeps the default and logs. If the append fails, the missing keys keep their code defaults and the log says so; code defaults only matter when the file cannot be written. This is how a new setting reaches an old install without touching the player's own values. The description is read from the mod's source.

## Proving a default reached a live server

A green test suite proves the code you shipped, not the file on the server. Prove the live state in this order:

1. **The right DLL is running.** Print the loaded assembly's own file time in the boot line, so a stale deploy names itself: `MyMod 1.2.0 (dll 2026-08-17 09:41Z) up: Market on, Notices on, ...`. Compute it from `File.GetLastWriteTimeUtc(Assembly.GetExecutingAssembly().Location)`. Deploys by file copy have no other version record. See Deploying mods to a live server (see `hosting/deploying-mods.md`).
2. **The merge ran.** Find the module's merge line (`... migrated`, `... left alone`, `N item(s) added`). No line means the merge did not run or does not cover that map.
3. **The value is on disk.** Read the file on the server, not the repo default.
4. **The behaviour changed.** Only now test the feature itself.

When you search the [MelonLoader](https://github.com/LavaGang/MelonLoader) log with `grep`, pass `-a`. The log picks up binary bytes, and plain `grep` prints only "Binary file matches", which reads exactly like "the line is not there".

> **Check: A changed default, end to end**
>
> Boot line shows the new build stamp. The module logs a migrated or left-alone line naming the key. The key on disk holds the new value (or the operator's own value, with the left-alone line explaining why). The feature behaves the new way.

## Testing merges offline

Merges are cheap to test without the game. A unit test can assert, for every changed default, that a migration call exists for that exact key, that its guard checks the exact set of fields the previous build shipped, and that the left-alone path is reachable and logs. It should also assert that the boot merge walks every map the schema has, not only the maps that needed one so far, because a map added later with no merge line is the same trap again. If a content table has a repository default copy next to the one embedded in the C#, a small check that fails when the two drift keeps them honest. See Offline check suites (see `testing/offline-suites.md`).

More traps in this area are collected in Config and migration traps (see `traps/config-and-migration.md`).


---

# Persistence, dry runs and undo

File: `server/persistence-and-safety.md`

Keeping state across restarts and making destructive features safe to ship.

A server mod that only reads is easy to get right. The moment it remembers things across restarts, or deletes, moves or creates items, two kinds of bug appear: state that silently points at the wrong thing after a restart, and a destructive action that runs once in front of players and cannot be taken back. This page collects the rules for both. Each rule says whether it was verified live, built but not run, or is a design only. Config loading and default migration have their own page: Config and migration (see `server/config-and-migration.md`).

## Where a mod may write

Write under `UserData\<YourMod>\`, with the path resolved from the assembly location (`Assembly.GetExecutingAssembly().Location`, then up one folder from `Mods`), never from `Environment.CurrentDirectory`. A dedicated server under Wine in a container does not run with the game folder as its working directory, so a file written to the current directory lands where nobody finds it.

Rules for the folder:

- **Never wipe it from the mod.** Operators expect state to survive an update.
- **Write through a temp file and replace.** An exception during an in-place write leaves an empty file, and an empty file reads as "defaults" on the next boot. `File.Replace` can fail across filesystems under Wine, so fall back to delete then move.
- **Append, do not rewrite, anything that is a queue.** Keep a queue as a journal, a `.jsonl` file with one line per event (queued, applied, refused, cancelled). The outstanding set is what you get by replaying the file. A crash can damage at most the line being written. Rewriting a queue file to drop a finished entry is how the other entries get lost.
- **Escape anything user-supplied that becomes a file name.** Percent-escape a username before you name a file after it, as a path traversal guard.
- **Stay out of files another program owns.** The server's `users.json` is written by [TavernLib](https://github.com/ModdingTavern/TavernLib) on every join, with no lock. If you must change it, do it with the server stopped and a backup taken, or time the write away from joins. See Config and migration (see `server/config-and-migration.md`).

The game's own save folder is not yours to edit while the server runs. Use the game's own paths (save strings, docks, the bank) to change game state, so it replicates to clients and saves the way the game expects.

## Binding saved state to world objects

Entity ids churn. They are assigned per load, so a container you designated by id yesterday has a different id after a restart or a chunk reload, and every lookup by the stored id reports "not resolved". Verified live.

Persist a binding as the prefab hash plus the last known position, and re-resolve it:

1. On boot (and on a retry every 15 s until it resolves), look for the nearest entity with the same prefab hash within 2 m of the stored position.
2. When found, adopt its current id for this session and log the migration.
3. When an admin tool moves the bound object, have it tell the feature that owns the binding so the stored position is updated, or the next 2 m search looks in the wrong place.

Entities only exist near players because of chunk loading, so a binding in an area nobody is standing in will not resolve until someone walks there. That is why the retry exists. See Entities, prefabs and hashes (see `server/entities-and-prefabs.md`) and The chunk grid (see `server/chunks.md`).

The same churn applies to item ids in inventories. An old snapshot's ids may now belong to a different item, so offer a delete only on rows that are live, addressable, not in a lockbox and not from a cached snapshot (`id >= 0`, not offline). Address a live item by its network entity id, a `uint`.

> **Trap: A designated box or shrine reads 'not resolved' after a restart**
>
> **Cause.** The binding stored an entity id, and ids are reassigned on every load.
>
> **Rule.** Store prefab hash and position, re-resolve within 2 m on a retry, re-save on any move.
>
> **Check.** Restart the server, walk to the object, and see the mod log the re-resolve with the new id.

## Announce first, then live

Rule: a destructive or economy-touching feature ships with a dry run, count or announce-only mode first, and that mode is persisted and reversible.

Announce mode runs the real logic (matching, pricing, resolving names against live registries) and reports what would happen, without consuming or spawning anything. Keep the mode in the feature's own state file, start it as announce even when the content file is full, and give the operator a console verb to flip it each way.

What announce means for some common features:

- **A crafting container** that consumes docked inputs matching a recipe and spawns the output: announce reports the match and the output without touching the inputs.
- **Injected cooking recipes**: announce resolves every recipe and can dump the vanilla recipe table for authoring, without injecting. Switching a live server back to announce should remove the injected recipes at runtime, a full rollback with no restart.
- **A shop**: announce by default, so a shop left unfinished stays inert.

Purely cosmetic notices (XP toasts pushed to modded clients) can default on, because they change nothing.

Design your announce output to be the same report the live action would print, so an operator can compare the two.

## Count, then run

For bulk deletions, the dry run is a separate verb that comes first and prints exactly what the run would touch.

A cleanup of loose ground items has a count verb, which lists per-prefab counts of genuinely loose items (top 30 and a remainder line), and a run verb, which collects first and destroys afterwards, each entity in its own try/catch. Keep protections in a plain text file, one substring per line, re-read on every call so that adding one needs no restart. A bot in front of it can show the count, then a confirm button that expires after 30 s, then run; keep the unfiltered run on the console only.

The predicate is what makes the run safe: it mirrors the game's own free-floating test (`Parent == null`, not being destroyed, has a `CommonPickup`, not `IsDocked`, not held, not environmental, not static), so chest, rack and equipment contents can never match. Storage is untouchable by construction, not by a rule someone has to remember. One more condition is needed: parts mounted on a tool (a guard slid onto a stick, a pouch attachment) are held by a Unity `Joint` on the mounted item, not by a dock, and an unfiltered despawn without that check deletes them (verified live). Treat any `Joint` under the entity as "not loose", and an error while checking as "not loose" too.

> **Rule: When the mod cannot tell, it does not delete**
>
> Every guard in a destructive path returns the safe answer on an exception. A predicate that throws and defaults to "delete" will eventually delete something it should not.

Other count-first shapes:

- A command that places a saved build reports only what would spawn unless the line ends with a literal `confirm`.
- A delete by entity id reports only, without `confirm`, and refuses anything with `Pickup.IsDocked`, so it can never touch an inventory item.
- Of the game's own wipe commands, `save wipecaves` is the only safe one to test. `save wipe-forced` and `save full-wipe` kick everyone and quit the process when they finish, by design. Do not test those casually.

## Two-step verbs at the console

Make every write verb two-step: called without `confirm` it returns the dry run, called with `confirm` it writes. That is easy to break with the console's binder, which fills optional arguments positionally by type. A bare trailing `confirm` lands in the first optional slot: an `int` slot refuses the whole call ("Command not found"), and a `string` slot swallows it as an address. So two-step verbs take their optional tail as strings and sort it by shape, pulling the word `confirm` out first. Details in The console argument binder (see `server/console-binder.md`).

A destructive verb that takes a player must also require that player to be online, checked before the console call. The native player list converter skips an id it cannot resolve and hands the command an empty list, so a heal, kill or teleport on an offline id loops over nothing, returns an empty string, and reads downstream as success. Treat an empty reply as no answer, not as "done".

A dry run should render the final outcome, not the request. `Pickup.DockInto` runs `PickupDock.CheckAllowed`, which can reassign the destination dock, so a move's dry run should show the final dock and flag that it was redirected.

## Preview then commit from a web panel

A web surface needs a stronger binding between what an admin saw and what runs. A design for it (not run live):

- A preview call runs the dry run and stores a record. Its hash is SHA-256 over the length-prefixed session id, operation, canonical arguments and dry-run answer.
- The commit names the same operation and arguments and must match the record. The preview is consumed on read and expires after 90 s.
- The confirm flag is minted server-side from which route runs, never taken from the request; the preview route is always unconfirmed.
- A refused dry run mints no hash. A verb with no dry run gets an echo preview.
- Cap the number of destructive commits per session (25 is plenty).
- Every success reply carries the exact console line that ran.

Traps in these flows are collected in Two-step writes and admin surfaces (see `traps/admin-surfaces.md`).

## Audit everything, including dry runs

Every destructive verb appends a line to an audit journal, including its dry runs, because who looked matters as much as who did. Keep audit files append-only, like journals.

Keep logs out of chat. The game and its server library log credential material at Info or Warn in several places, so a bridge that mirrors log streams to a chat channel mirrors tokens to it.

## Order operations so failures land safely

When an action has two halves, order them so a failure in the second half leaves the world in the player's favour or unchanged.

- **Money before goods, refund the rest.** A shop debits real gold from the native bank first, spawns second, and refunds whatever failed to spawn. Money and items can only disagree in the buyer's favour.
- **Spawn, then dock, then clean up.** The game's own spawn command spawns unchunked and then docks with a real quantity (`SpawnHelper.SpawnUnchunked`, then `CommonPickup.DockInto(null, dock, count, isInstantMovementForced: true)`). If the dock refuses, destroy the new entity (`e.Spawner.Destroy(e)`, else `e.SceneDestroy()`). Skipping that leaves a duplicate loose in the world, the one way an inventory tool quietly inflates the economy.
- **Do not add a rollback the game already does.** A move needs one `DockInto` call and no rollback limb. The dock call tests the destination first and leaves the source docked if it refuses, so a rollback would be the bug.
- **Restore by spawning first.** A restore spawns the replacement, then destroys the old item, then docks. A stale save string from an older build throws at spawn, and spawning first makes that failure free.

See Items, containers and inventory (see `server/items-and-containers.md`) and Spawning and save strings (see `server/spawning.md`).

## Backups before bulk edits, and undo

A design for per-player inventory backups (not run live):

- One JSON file per backup, in a folder per player, named by time stamp and reason, written whole and never rewritten. It holds the rows plus the game's save string for each occupied top-level dock (`SavedDynamicObject.GetPositionlessSaveOf`, research only).
- Triggers: a timer every 30 s and a chunk change, both skipped when a contents fingerprint is unchanged (otherwise a player standing still writes 2,880 identical files a day); death, forced; and a backup before every destructive edit, forced.
- **Capture before overwrite.** A delete, a quantity decrease, a durability change and a restore refuse to run if their backup cannot be written, because they destroy state that exists nowhere else. A take or a move can warn and proceed, because the item still exists afterwards.
- **The death backup records the moment before.** The game empties the docks before the `PlayerKilled` event arrives, so a backup taken in the handler is empty. Rebuild it from the last remembered state and stamp it with the time that state was captured.
- **Retention.** Prune only timer and chunk backups, beyond the newest few hundred per player, and log the prune. Keep death backups and every pre-edit backup forever.
- **Restore is two-step and conservative.** Leave slots that already match alone (destroy and respawn would strip wear and contents), flag slots without a save string as approximate, refuse another player's file (the file carries the owner id), take a backup of its own first, and stop at a fixed spawn cap such as 64. Container contents ride inside the container's own save string; docking them as top-level items would empty a bag into the belt.
- **The fingerprint covers contents only, and is computed before save strings are added.** Keep the complete last capture, save strings included, in a separate map, so a forced death backup still carries the strings even though the fingerprint never saw them.
- **Read verbs take a name, not a live player**, because backups outlive the player's session.
- **One restore implementation.** A single restore routine serves every surface: a JSON reply, a prose reply, and an offline queue in which an edit for a player who is not online waits and is applied when they return.

A restore can create items (back up, the player stashes the item, restore, and it exists twice), so it is a creation permission, never granted by default to a panel. Keep separate permissions, none implying another: read, delete, edit (take, set quantity, durability), give (it creates items, so it is duplication with a UI) and restore. Test that the set of item-creating permissions and the set a panel may hold are disjoint.

Backups of server files follow one rule too: never let a backup refresh shrink the backup. A guard that refreshes `users.json.bak` from the pre-join content on every join should repair only when the file is empty, or has 0 accounts while the backup holds more. It must not substitute an empty user list for a corrupt `users.json`, because that would look like a clean recovery and re-mint every returning player under a new identity. Failing joins is the safe outcome.

> **Check: Proving a backup chain**
>
> These steps are a design; they have not been run.
>
> 1. The boot log states each backup trigger that is on.
> 2. After a minute, the player's backup list shows timer backups.
> 3. Stand still two minutes: the count barely moves.
> 4. Delete something cheap and find the backup taken before the delete.
> 5. Restore as a dry run, then with `confirm`.
> 6. Repeat with a bag holding items, which proves the save-string path.
> 7. Try to restore another player's file: it must refuse.
> 8. Die somewhere safe and check the death backup holds the pre-death contents, stamped with the time of the state it was rebuilt from.

## Game objects that persist differently than you expect

Some of the game's own objects have save behaviour that changes what "undo" means. The repair box is the clearest case:

- A repeatable box reopens the instant it finishes, so it never reads as done and never removes itself. Verified live.
- A one-shot box deletes itself from the save on completion (`Finish()` sets `SaveMode.Ignore`), so it vanishes at the next restart, not when it builds. Research only: this comes from reading the game code. Default to repeatable unless you mean it.

See Repair and durability (see `systems/repair-and-durability.md`).

## Checklist

- State under `UserData\<YourMod>\`, path from the assembly, temp-then-replace writes, journals append-only.
- Bindings by prefab hash and position, re-resolved, never by entity id.
- Announce or count mode first, persisted in a state file, safe by default, reversible.
- Two-step verbs with a shape-sorted tail; dry runs show the final outcome.
- Audit every dry run and every write.
- Money first, refund on failure; destroy orphans; spawn before destroy on restore.
- A backup before anything that destroys unique state, and refuse if it cannot be written.


---

# Organising a large server mod

File: `server/large-mod-architecture.md`

How to structure a server mod that has grown past a handful of features, and the rules that keep it working.

A server mod that started as one feature tends to grow into a whole admin plane: console authentication, a loopback web surface, an event feed, player administration, moderation, inventory tools, world editing and gameplay systems. This page describes how to organise such a mod as one [MelonLoader](https://github.com/LavaGang/MelonLoader) DLL with a small kernel and toggleable modules, and the rules that keep it working.

Read this if your server mod is growing past a handful of features, or if two of your mods are starting to fight over load order.

## Why one mod with a kernel

On a server with no mod, the stock console cannot admit anyone: `ServerConsoleManager.ValidateConsoleToken` authenticates through the developer's cloud identity service, which is gone. A mod that owns console authentication is therefore not an optional layer on a working server.

Separate drop-in DLLs, one per feature, work, but each re-derives paths, each registers console commands on its own, and their init order is whatever [MelonLoader](https://github.com/LavaGang/MelonLoader) chooses. Folding them into one mod with a kernel gives deterministic order, one config file, one log prefix scheme and one place to assert that everything bound.

Such a mod coexists with [TavernLib](https://github.com/ModdingTavern/TavernLib), the server library [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) ships, which patches some of the same methods. Several of the sharpest rules below exist only because two mods patch the same seam.

Two design decisions are worth copying:

- **The server only authenticates.** Its job is to verify the caller and admit or reject. Which command a person may run is decided by the client that sent it (a Discord bot, a panel). Every path fails closed; no code path defaults to allow.
- **No new exposed ports.** Exposed ports stay exactly the game's. Console, events, bot and panel are loopback only. A new capability is a new path on the loopback server, never a new port. Idle listeners cost nothing; per-frame main-thread work is what causes lag, so that is what gets budgeted.

A Discord bot inside the DLL is a poor fit: it couples Discord's churn to the game process. TLS 1.2 from a worker thread does work on net35 (see Webhooks from inside the server (see `integration/webhooks-from-the-server.md`)), but keep the bot an external program that talks to loopback.

## The kernel

The kernel needs about 160 lines plus a small logger. Four roles:

| Role | What it holds |
|---|---|
| Dispatcher | A locked `Queue<Action>`. `Post(Action)` is safe from any thread; `Drain(int max)` runs items outside the lock, each in its own try/catch. Drain 64 per frame. |
| Context | One instance handed to every module: game folder, `UserData` folder, the console trust store folder, the mod's own folder, config, the dispatcher and the raw log. |
| Config | Module enable flags, loaded or created on first boot. |
| Module base | An abstract class: `Name` (log prefix and config key), `Boot(ctx)`, `protected abstract Init()`, `virtual PostInit()`, `virtual OnUpdate()`, `virtual Shutdown()`, `Initialized`. |

Modules never touch [MelonLoader](https://github.com/LavaGang/MelonLoader) types. The base wraps the raw logger in a delegate-backed logger with a `[<ModuleName>] ` prefix before calling `Init`. That is what lets the game-free files (a websocket helper, JSON parsing, key provisioning, JWT checks) compile standalone in an offline test project and be tested as the shipped code, not a copy.

There is no service locator and no dependency injection. A module that needs another calls that module's static engine directly, and the order of the module array guarantees boot order. Content modules can share one pattern: the engine is a static class with a `_gate` lock, data are plain classes read with Newtonsoft (it ships in the game's `Managed` folder), and each has a seeded `UserData` JSON file, a repository default copy, and a check that fails if the two drift.

### The off-thread hop

Unity and game APIs are main-thread only. A mod like this has three sources of off-thread work: EmbedIO HTTP workers, the websocket, and timers. All of them go through the dispatcher. An HTTP handler pairs the post with a `TaskCompletionSource` and returns a continuation on its task (C# 5 on net35, so `ContinueWith`, not `await`):

```csharp
TaskCompletionSource<string> snapshot = new TaskCompletionSource<string>();
Ctx.Dispatcher.Post(delegate
{
    try { snapshot.TrySetResult(PlayersJson()); }
    catch (Exception e) { snapshot.TrySetException(e); }
});
```

There is deliberately no timeout on that hop. The dispatcher drains every frame, and if the game loop is frozen the console is dead anyway; EmbedIO's own request timeout is the backstop. The 64-per-frame bound means a burst drains over a few frames instead of stalling one.

## Boot order

`OnInitializeMelon()` does one thing: `MelonEvents.OnApplicationLateStart.Subscribe(Boot, 0, false)`. Late start, because game types, the console command collection and networking do not exist at mod init. `Boot` is one try/catch, so a boot failure logs instead of killing the server. Inside it, in order:

1. Resolve paths from the assembly location, never the working directory (a server may run under Wine in a container).
2. Build the context. If you ever rename the mod, keep the trust store where external tools already look for it.
3. Construct the module array in a fixed, commented order.
4. Load or create the config.
5. Run the key provisioner, before console auth, in its own try/catch.
6. For each enabled module, `Boot(ctx)` then `Init()`. A module that throws is logged as `FAILED`, stays uninitialized, and is skipped by `OnUpdate` and `Shutdown`. One broken module does not take the server down.
7. `PostInit()` on every initialized module.
8. Register console commands (kernel owned; see below).
9. Print the boot line with the build profile and the DLL's own file time.
10. Run the self check last, because the console module check needs registration to be finished.

Order inside the array is load-bearing. A module that repairs a known null config read in another mod must run first, and every module that depends on another sits after it.

Per frame, the kernel drains the dispatcher and calls `OnUpdate` on each initialized module. Periodic work keeps its own next-run timestamp and returns at once otherwise (a roster scan every 15 s, a log flush every 0.5 s, an inventory snapshot sweep every 30 s). At quit, `Shutdown` runs in reverse array order, each in its own try/catch, then `CommandService.CommandCollection.Unload(typeof(Entry).Assembly)`.

## Gating modules

Write a config file on first boot with `"Modules": { "<Name>": true, ... }`. Flags apply at boot. Simple semantics have sharp edges: if a missing or unparseable key means enabled, and a failed read enables everything, then disabling a module needs the key present and `false`. Full detail and the reasoning are on Config and migration (see `server/config-and-migration.md`).

Dependencies degrade with a warning, not a crash: with the console host off, modules that serve paths on it skip themselves. Disabling console auth closes the console entirely, because the stock path needs the dead cloud.

Gate anything that opens an admin listener on the existence of a file the host creates by hand, not on a config key, so no generated config ever carries a line one word away from a key that opens an admin listener.

### Adding a module

1. Write a sealed class deriving from the module base, with `Name` returning the log prefix and config key, an `Init()` that only sets up (and contributes its web path there if it serves one), and `PostInit`, `OnUpdate` or `Shutdown` only if it needs them.
2. Put its console commands in a separate static class marked `[Module("foo", "...")]`, with `[Command]` methods that return `string`.
3. Add the module to the array at the place its dependencies require, and to the list the first-boot config is written from. Add the command class to the per-type registration list. For a feature a reduced build profile drops, add every one of its file names to that profile's exclude list and guard its array entry with `#if`.
4. If it has content config, seed a repository default JSON and a check that fails when the shipped copy drifts from it.

## Console commands and the shared `player` module

The game registers console commands per assembly through `CommandService.CommandCollection`, so registration is a kernel job. Commands are plain static classes with `[Module]`, `[Command]` and `[Alias(new string[] { ... })]` attributes, returning `string`. With every command-owning module on, the kernel calls `Collect(asm)`; with a subset, it calls `ProcessModule(type, asm, null)` per type and adds each to `Modules`. See Modules and console commands (see `server/modules-and-commands.md`).

`ProcessModule` replaces by name. [TavernLib](https://github.com/ModdingTavern/TavernLib) registers its own `player` module at `OnInitializeMelon`; a mod that registers its own `player` module later, naively, deletes theirs wholesale. The fix is a mesh: capture their `player` module object first, register, remove yours and put theirs back as the survivor, then append your commands onto it with `CommandCollection.GetCommands(typeof(YourPlayerCommands), upstream)`. Merging is free because the console's `CommandService.Handle` orders candidates by parse success, then `Priority`, so same-named commands with different signatures both stay callable.

Settle collisions by constants. Let upstream win where its version is more correct: [TavernLib](https://github.com/ModdingTavern/TavernLib)'s `kill` clears god mode first and its `set-home` writes the real save field. Where yours must win by name, claim a fixed high priority such as `const int OursPriority = 10000`. Measuring rival priorities at mesh time finds none, because the game registers its own `player inventory` after the mesh runs. Claim priority outright; never compute it from the rivals visible now. Have the mesh log how many commands came from each side, how many signature tie-breaks and how many name overrides it made.

## The loopback web surface

The game's own EmbedIO server (port 1761) hosts `/console` beside `/cache`, which serves world data, so console traffic contends with region loading. Build a second EmbedIO server bound to `http://127.0.0.1:<port>`, never `http://*:<port>`. Binding every interface and relying on the firewall is how a console ends up exposed. Typical paths on it:

| Path | Handler | Auth |
|---|---|---|
| `/console` | the game's `AltaConsoleModule` | RS256 token, checked by a Harmony patch on the validator |
| `/events` | a `WebSocketModule` | first text frame must be the token |
| `/api/players` | an `ActionModule` | `Authorization: Bearer <token>` |

The game ships `EmbedIO.dll` 3.4.3, which includes `EmbedIO.WebSockets.WebSocketModule`, so an event feed needs no new dependency. `ActionModule` lives in the `EmbedIO.Actions` namespace. Read the port from a file in the trust store folder and write it back after start, so external tools find it.

The `Init`/`PostInit` split exists for one reason: EmbedIO locks its module list when the server starts. Modules contribute their web modules in `Init`, and the server is built in `PostInit`. A web module that 404s was probably contributed from `PostInit`.

An admin panel belongs on a third EmbedIO server on its own loopback port that never contributes to the console server, because anything contributed lands beside `/console` and inherits its exposure. It should refuse to start if the console is bound to anything but loopback, and the console should have commands to show, revoke and stop the panel, so it can be killed from a surface that does not depend on it. See Reaching the console (see `integration/console-transports.md`), The event feed (see `integration/event-feed.md`), Web admin panels (see `integration/admin-panels.md`) and Network ports (see `reference/ports.md`).

## Self-provisioning

A fresh install has no keys. Run a provisioner before console auth on every boot, in pure BCL so an offline test compiles the shipped file. Gate it on the trust set, not a flag: if any trusted public key exists, the server is provisioned and nothing is regenerated (regenerating would add a second signer). Otherwise create an RSA-2048 key pair, a CLI config that adopts it, the port file and the allow lists. The goal is a zip another host can install with the console working after zero manual steps.

Keep a panel's signing key in separate folders from the console's, so a panel token sent to `/console` cannot resolve a key at all, and so a bot signer that refuses a folder with two private keys keeps working. The concept is on Auth and tokens (see `integration/auth-and-tokens.md`).

## Self check at boot

Nearly every failure in this environment is silent. A patch that no longer binds because a method was renamed, a console module replaced by another mod, a config that deserialised to null: each leaves a working-looking server that does the wrong thing. So have each load-bearing init report a named pass or fail, and print one block last: every failure as an error line with the check's name and the detail, a count, then the full pass and fail list.

Check the console auth patch, every other Harmony patch, other mods' configs you depend on, and both halves of a meshed `player` module. The mesh can half-succeed, so prove one command from each side by name (for example `count` from [TavernLib](https://github.com/ModdingTavern/TavernLib)), and skip the upstream half when [TavernLib](https://github.com/ModdingTavern/TavernLib) is not loaded.

Ask Harmony whether a patch took instead of trusting that the call did not throw:

```csharp
Patches info = HarmonyLib.Harmony.GetPatchInfo(target);
if (info == null) return false;
foreach (Patch p in info.Prefixes) if (p.owner == HarmonyId) return true;
foreach (Patch p in info.Postfixes) if (p.owner == HarmonyId) return true;
foreach (Patch p in info.Finalizers) if (p.owner == HarmonyId) return true;
return false;
```

That is necessary, not sufficient. On a generic class under Mono, `GetPatchInfo` reports every closed instantiation as patched while the detours share one body. Three postfixes on `ServerConfigFile<T>.ReadFromFile` broke every join on [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.1. Never patch a method on a generic class; call it by reflection. More in Harmony patterns that work (see `client/harmony-patterns.md`).

## Logging

Three surfaces, not interchangeable:

- The module logger, into the [MelonLoader](https://github.com/LavaGang/MelonLoader) log as `[<ModName>] [<Module>]`. Search it with `grep -a`, because the log contains binary bytes.
- The self check block, for facts that make the server lie when false.
- Append-only audit JSONL for every destructive verb, dry runs included.

Make the boot line name the running build: version, profile, the DLL's file time and which modules are on. Deploys are "copy a file and restart", and a boot line settles which DLL is actually running.

## Build profiles from one tree

Call the .NET Framework 4 `csc.exe` with `/nostdlib+ /noconfig /target:library` and reference every DLL in the game's `Managed` folder plus [MelonLoader](https://github.com/LavaGang/MelonLoader)'s net35 `MelonLoader.dll` and `0Harmony.dll`, so the compile-time surface is exactly the server's runtime surface. That compiler gives C# 5: no `?.`, no string interpolation, no `nameof`. See Build environment for PC mods (see `setup/pc-environment.md`).

Build reduced profiles from one source tree, not a fork, so security fixes reach every profile. A reduced profile with its own `/define:` symbol can keep administration and moderation and drop the gameplay content. Exclude twice: `#if` around the module array entries, and a file exclude list so the source is absent from the assembly, not merely unregistered.

> **Trap: A reduced build ships a file you meant to exclude**
>
> **Cause.** The source glob is recursive and the exclude list matches file names only.
>
> **Rule.** List every file of an excluded feature by name.
>
> **Check.** Reflect over the reduced DLL and assert that every excluded type is absent.

Keep `.ps1` build scripts ASCII: Windows PowerShell 5.1 reads a UTF-8 file without a BOM as cp1252, and a smart quote inside a string ends it.

Never copy a new DLL over the one the running server has loaded. Copy it beside the old one as `.new`, stop the server, move it into place, start. Rewriting a loaded assembly in place showed up as `BadImageFormatException: Method has zero rva` in unrelated commands. See Deploying mods to a live server (see `hosting/deploying-mods.md`).

## Lessons

Patterns that hold up:

- **A tiny kernel, no framework.** Fixed array order, a dispatcher, one context object. Every dependency is visible at the construction site.
- **Late-start boot with Init then PostInit**, and a throwing module that fails alone.
- **A boot line that names the build**, and a self check that turns silent failures into one red line.
- **Loopback only, new paths not new ports**, and refuse to start when the binding is wrong.
- **Mesh shared console modules, never replace them**, and claim priority by constant.
- **Own a verdict with a postfix.** A prefix returning `false` did not reliably skip another mod's prefix in this build; both ran and the last writer to `__result` won (one mod logged admit, the other overwrote it a millisecond later, the console returned 401). `Priority.First` buys order, not the verdict.
- **Never patch a generic class's method.**
- **Explicit migrations for changed defaults**, and announce-first for anything destructive.
- **Test the shipped game-free files offline**, and keep game-touching behaviour for a live check. See Offline check suites (see `testing/offline-suites.md`).
- **One source tree for every profile**, with an exclude list that names every file.

Patterns that cause trouble:

- Separate DLLs per feature, before a kernel exists.
- The console events most wanted for an event feed (`PlayerJoined`, `PlayerLeft`) never fired on the headless stack of [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.4.x; their invoke sites are in the dead cloud layer, so a feed had to synthesize them. The [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.x DLLs carry the patch, and stock 1.5.2 sends both natively (see the event feed (see `integration/event-feed.md`)).
- Mixing gameplay features into an admin platform. A reduced profile can cut it back out, but keep gameplay in its own mod and the platform for administration.
- Post-join checks that trust fields a client can update after join. Compare against the identity the connection authenticated with, and audit every module for this. See Server trust (see `hosting/server-trust.md`).

