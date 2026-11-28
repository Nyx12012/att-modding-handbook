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

This file is volume 8 of 13: Launcher addons, bots and outside programs. Links written as (see `path`) name a handbook page. A page that is not in this file is in one of the other volumes:

- `ATT-MODDING-VOL-01-start-setup.md`: Getting started and setting up
- `ATT-MODDING-VOL-02-server.md`: Server mods
- `ATT-MODDING-VOL-03-client.md`: PC client mods
- `ATT-MODDING-VOL-04-systems-1.md`: Game systems and content, part 1 of 2
- `ATT-MODDING-VOL-05-systems-2.md`: Game systems and content, part 2 of 2
- `ATT-MODDING-VOL-06-quest.md`: Quest mods
- `ATT-MODDING-VOL-07-porting.md`: Porting PC mods to Quest
- `ATT-MODDING-VOL-09-hosting-testing.md`: Hosting and testing
- `ATT-MODDING-VOL-10-traps-1.md`: Traps and dead ends, part 1 of 2
- `ATT-MODDING-VOL-11-traps-2.md`: Traps and dead ends, part 2 of 2
- `ATT-MODDING-VOL-12-history-reference.md`: History, studies and reference tables
- `ATT-MODDING-VOL-13-mods.md`: Mod catalog, one entry per mod

---

# Launcher and tools

File: `launcher/index.md`

TavernLauncher, TavernKeeper addons in Python, modpacks and editor tooling.

[TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) starts the game and the server for most of the community, and its [TavernKeeper](https://github.com/ModdingTavern/TavernLauncher) side runs addons written in Python. An addon is the right tool for anything that happens before the game starts or beside it: switching sets of mods, opening folders, tracking playtime, managing a server.

TavernLauncher and TavernKeeper (see `launcher/launcher-overview.md`) explains what the launcher does and where addons fit. Writing a launcher addon (see `launcher/writing-addons.md`) goes from manifest to window, and Addon traps (see `launcher/addon-traps.md`) is required reading before you ship one, because the toolkit can crash the whole launcher from a single call. Launcher versions and what broke (see `launcher/launcher-versions.md`) is the compatibility history.

The section also covers modpacks and profiles (see `launcher/modpacks.md`), the public addons and upstream launcher work (see `launcher/addon-catalogue.md`), and techniques for editor tooling (see `launcher/editor-tooling.md`) aimed at mod authors.


---

# TavernLauncher and TavernKeeper

File: `launcher/launcher-overview.md`

What the launcher does for players and server owners, and where addons fit.

Alta's own backend for community servers is gone, so the whole self-hosting ecosystem for A Township Tale runs on one community project, [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher). It patches a player's game, authenticates them against a server, starts the game pointed at that server, hosts dedicated servers for owners, and loads Python addons. [TavernKeeper](https://github.com/ModdingTavern/TavernLauncher) is the admin window inside it. Read this page before you write an addon, before you debug a join that the launcher handles, or when you need to know which part of the stack owns a behaviour.

## What the project is

[TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) is maintained by the ModdingTavern team, MIT licensed and open source. It is about 10,000 lines of Python with a Tkinter UI, packed with PyInstaller into two onefile executables:

- `TavernLauncher - Client.exe`, the player launcher. It patches the player's own game install, lists community servers, joins by address and opens [TavernKeeper](https://github.com/ModdingTavern/TavernLauncher).
- `TavernLauncher - Server.exe`, the server launcher. It hosts a local dedicated server (the headless game) and has its own Console, Players, settings, tickets and log archive windows.

The stock executables were built with Python 3.14. You only need Python to build or to run from source; players and owners run the exes.

The source tree is the reference for every claim on this page and every addon you write:

| Folder | What lives there |
|---|---|
| `client/` | `main.py`, `version.py`, and `core/` with `addon_loader`, `auth`, `community_browser`, `config`, `game_settings_window`, `launch_hooks`, `launcher_window`, `remote_console`, `server_list_panel`, `tickets_window`, `tavernkeeper/` (`registry`, `window`) |
| `server/` | `core/` with `addon_loader`, `advanced_settings`, `auth_service`, `console_window`, `data_store`, `header_registry`, `launcher_window`, `player_manager`, `server_settings`, `tickets_window` |
| `tavern_shared/` | code both launchers use: `addon_manager_window`, `addon_manifest`, `theme`, `window_chrome`, `paths`, `ws_console_client`, `log_tailer`, `log_archive`, `mod_install`, `mods_window`, `orderable_registry`, `help_pane`, `console_commands` and others |
| `addons/` | only the stock [Macros (stock)](https://github.com/ModdingTavern/TavernLauncher) addon ships as source |
| `Patch/` | the files the patcher copies into a game install |

> **Rule: Read the source, not the exe**
>
> Reverse engineering the packed exe (a PyInstaller archive walk and string scans of `.pyc` files) has produced a wrong claim about the `register_tab` signature. Clone the tagged source of the version your users run and read it. Decompiling a shipped binary is only useful to catch places where a release diverges from its tag.

To run from source, start it as a module from the repository root: `python -B -m client.main` or `python -B -m server.main`. Running `client\main.py` directly fails. Point `APPDATA` (and `USERPROFILE`) at a scratch folder first, because the data folder holds real accounts and tokens.

## What the launcher installs into a game

The patcher puts these into a player's game folder and into a server's game folder:

- `themoddingtavern.dll`, a patched copy of the game's core assembly, copied over `Managed\Root.Township.dll`. It is not a mod.
- [MelonLoader](https://github.com/LavaGang/MelonLoader), the mod loader.
- [TavernLib](https://github.com/ModdingTavern/TavernLib), a [MelonLoader](https://github.com/LavaGang/MelonLoader) plugin in `Plugins\`, running both on the server and in every launcher-patched client. On the server it runs the join service, the listing heartbeat and the console permission model. On the client it makes the leave orb quit the game, turns the launcher's join arguments into a direct server join, and widens network message types to 8 bits. Because both ends widen the type, a client without [TavernLib](https://github.com/ModdingTavern/TavernLib) cannot join a [TavernLib](https://github.com/ModdingTavern/TavernLib) server. See TavernLib (see `server/tavernlib.md`).
- [CircuitsVoiceChat](https://github.com/CircuitLord/CircuitsVoiceChat) and, from 1.8.5, [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) (fetched from its GitHub releases, with a fallback to the copy in `Patch\`). The change from [CircuitsVoiceChat](https://github.com/CircuitLord/CircuitsVoiceChat) to [TavernVoice](https://github.com/Nyx12012/TavernVoice) is merged on the 1.8.6 branch of the public repository and is not yet in a release.

The patch DLL and [TavernLib](https://github.com/ModdingTavern/TavernLib) move together: a launcher release bundles whichever [TavernLib](https://github.com/ModdingTavern/TavernLib) it was cut against, so you pin the launcher release, not [TavernLib](https://github.com/ModdingTavern/TavernLib) on its own. Launcher versions and what broke (see `launcher/launcher-versions.md`) has the history.

> **Trap: A launcher update changes every bundled component**
>
> **Cause.** `tavern_shared/mod_install.py` fetches [MelonLoader](https://github.com/LavaGang/MelonLoader), [TavernLib](https://github.com/ModdingTavern/TavernLib), [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) and the voice chat mod ([CircuitsVoiceChat](https://github.com/CircuitLord/CircuitsVoiceChat) in released launchers, [TavernVoice](https://github.com/Nyx12012/TavernVoice) on the 1.8.6 branch) from each project's `releases/latest`. The SHA-256 it computes comes from the downloaded bytes and is only used to skip unchanged files.
>
> **Rule.** Treat a launcher update as a change of every bundled component. On a server you control, pin exact versions and expected hashes.
>
> **Check.** Compare the file hash of `Plugins\TavernLib.dll` before and after a launcher update. The version string inside [TavernLib](https://github.com/ModdingTavern/TavernLib) is not reliable (see the versions page).

## How a player joins

Since 1.8.1 a join goes through the server's auth service on TCP 1762 before the game starts:

1. The launcher validates the username, sends a ping to `<host>:1762` and reads the reply (server name, whether a password is needed, whitelist state, game port).
2. It signs the player in with the account it keeps for that host, and a password if the server asks for one. The server answers with the player's per-server user id ("Welcomed as X (ID n)" in the launcher log).
3. It starts the game with `/force_offline`, the player's login for that server, `/join_local_server`, `/dev_server_ip <resolved ip>` and `/dev_server_port`. The server refuses a join whose account does not match `users.json` ("Bad token").

If the 1762 handshake cannot reach the server, the launcher asks the community listing whether the address is a headless server and, if it is, joins with no auth. That fallback survives from the pre-1.8.1 era.

The client keeps one token file per server and user under `%APPDATA%\TheModdingTavern\tokens\`, keyed by the resolved address. `127.0.0.1`, a LAN address and a public address for the same machine are three different identities. The outline of the path, the config files and the failure modes are on The join path and server config (see `hosting/join-path-and-config.md`).

Servers appear in the launcher's Community browser because they post a heartbeat to the community listing service on port 1763 (plain HTTP). The client has that listing host hard coded, so the listing is a single point of failure for discovery.

## The server launcher

The [Server launcher](https://github.com/ModdingTavern/TavernLauncher) starts the headless game, writes the config files [TavernLib](https://github.com/ModdingTavern/TavernLib) reads from `%APPDATA%\TheModdingTavern\` (`server_settings.json`, `tavern_server.json`, `users.json`), and gives the owner a console. A launcher-hosted server opens the console WebSocket for itself; a server started some other way needs `debug remote-console` run once per boot to bring port 1760 up.

Behaviour worth knowing when you build on it:

- From 1.8.4 a log archiver rolls `unity-log.csv` into `Archives\` at every boot and at 10 MB, keeping 20. The [Server launcher](https://github.com/ModdingTavern/TavernLauncher) also auto-archives the real game log at startup, so a test that starts `ServerLauncher` or its exe without stubbing that step moves your real log.
- In the source on the 1.8.6 branch of the public repository, which is not yet in a release, Stop sends `save now` and then `quit`, and waits up to 60 seconds. `quit` saves; a hard kill loses whatever changed since the last save, such as freshly spawned items.
- On the 1.8.6 line, `server/core/server_process.py` tracks the game process through ctypes and `server_process.json`, and adopts a server left running only when the PID, start time and exe all match. Port 1762 is bound with `SO_EXCLUSIVEADDRUSE`.
- A server hosted by the [Server launcher](https://github.com/ModdingTavern/TavernLauncher) uses the launcher's own auth service, where `enforce_ip_limit` defaults on with 5 accounts per address, counted correctly.

## TavernKeeper

[TavernKeeper](https://github.com/ModdingTavern/TavernLauncher) is not a separate app. It is the tabbed admin window the client launcher opens from its [TavernKeeper](https://github.com/ModdingTavern/TavernLauncher) button, and it talks to a server's console over the WebSocket on port 1760 with a console token. Until you connect, the window shows only a connect form: the tabs are built only after a connection succeeds. Anything that should work without a server does not belong in a [TavernKeeper](https://github.com/ModdingTavern/TavernLauncher) tab.

The stock tabs have the keys `spawn`, `saveload` and `admin`. The 1.8.6 overhaul reorganised the window (contributed by Shadow and merged upstream): the default order is Players, World, Build, Server, Save & Load, with a console drawer, a player sidebar fed by `player list-detailed` every 10 seconds, confirm prompts on red buttons, an error card for a tab whose build raises, and a built-in Prefabs tab that replaced the separate [Prefab Loader](https://github.com/Nyx12012/Prefab-Loader) addon. The old tab keys stayed (`admin` is Players, `settings` is Server, `spawn` is Build, `saveload` is Prefabs), so a saved tab order still applies. The overhaul was verified on a local test server with a real set of addons installed.

> **Note: Console safety**
>
> The console token is an HS256 token with an expiry of 9999999999 and it does not rotate. It gives full control of the world. Keep 1760 on loopback or behind a firewall and reach it through an SSH tunnel with [TavernKeeper](https://github.com/ModdingTavern/TavernLauncher)'s address set to `127.0.0.1`. See Reaching the console (see `integration/console-transports.md`) and Security posture (see `integration/security-posture.md`).

## Where addons fit

An addon is a Python package in an `addons\<name>\` folder next to the exe. The client launcher imports `client.py`, the server launcher imports `server.py`, and `author.json` describes the addon for the Addons window. There is no sandbox: an addon is arbitrary Python running in the launcher's process, so it can patch anything the launcher does.

### Discovery and loading

- `discover_addons()` lists folder names in sorted order and skips any that start with `_`. Load order is alphabetical and an addon cannot change it.
- The loader puts the parent of `addons\` on `sys.path` and runs `importlib.import_module("addons.<name>.client")`, so an addon is a real package and `from . import sibling` works. Because of the `_` skip, a folder such as `addons\_shared\` would be importable as `addons._shared` by other addons but never loaded on its own. That follows from the loader source and has not been tried; whether the updater keeps such a folder was not checked either.
- `client/main.py` loads enabled addons before it imports any window code. An addon can therefore replace module-level names (theme constants, the shared `_btn` button builder) and every window builds already patched, but nothing at import time can touch a real Tk window.
- An addon on disk does nothing until it is ticked in the Addons window. The enabled sets live in `client_enabled_addons.json` and `server_enabled_addons.json` under `%APPDATA%\TheModdingTavern\`, separate so a client and a server on one machine can run different addons. Enabling needs a full restart.
- The launcher's updater syncs `addons\` from the release zip. An addon copied in by hand is kept forever and never updated. The Addons window (`AddonManagerWindow`) only toggles folders already on disk; it installs nothing.

### The manifest

`author.json` keys that do anything: `name`, `author`, `version`, and the pairs `required_mods_title` / `required_mods_filename` and `required_plugins_title` / `required_plugins_filename`. The pairs are a loose, case-insensitive starts-with match against the game's `Mods\` and `Plugins\` folders (`tavern_shared/addon_manifest.py`) and only colour a dot in the Addons window. The loader never reads the manifest. Unknown keys are dropped silently, so extra metadata is safe.

### What the host calls

The stock contract (1.8.3 to 1.8.5 source) is four functions:

| Function | Module | Surface |
|---|---|---|
| `register_tab(key, label, build_fn)` | `client/core/tavernkeeper/registry.py` | a [TavernKeeper](https://github.com/ModdingTavern/TavernLauncher) tab; `build_fn(parent, window)` |
| `register_post_auth_hook(fn)` | `client/core/launch_hooks.py` | runs after "Welcomed as ...", before the game starts |
| `register_auth_handler(predicate, handler)` | `server/core/auth_service.py` | a new request type on the 1762 service |
| `register_header_button(key, icon_text, command_attr, label=None, built_in=False)` | `server/core/header_registry.py` | a button in the [Server launcher](https://github.com/ModdingTavern/TavernLauncher) header |

The 1.8.6 line adds `register_main_button` and gives `register_launcher_action` its `after=` and `row=` arguments (`client/core/addon_hooks.py`; 1.8.5 already has the three-argument `register_launcher_action(key, label, callback)`), `register_launch_hook` with a `LaunchContext` (`client/core/launch_hooks.py`), `register_app_ready` (`tavern_shared/app_ready.py`, both launchers), `command=` and `after=` on `register_header_button`, and the `window.api` object inside [TavernKeeper](https://github.com/ModdingTavern/TavernLauncher). Writing a launcher addon (see `launcher/writing-addons.md`) covers each one and what to do on older versions.

### When an addon does not appear

A failed import and a disabled addon look the same in the UI. The full traceback of every failed import, and every exception thrown from a Tk callback, goes to `%APPDATA%\TheModdingTavern\addon_load_errors.log`, appended each launch. Read it first. On the 1.8.6 line the Addons window also shows each addon's load state (green, red with Show error, amber, grey). Then check the enabled set, the manifest, a tab key collision with another addon, and whether an addon that sorts earlier imported `launcher_window` at load. A launcher that dies with nothing in the log points at a Tkhtml crash in a widget-tree walk. All of these are on Addon traps (see `launcher/addon-traps.md`).

## Ports the launcher touches

| Port | Service |
|---|---|
| 1757 UDP | the game itself (the ping reply always says 1757) |
| 1760 TCP | console WebSocket (`WsConsoleClient`) |
| 1762 TCP | the launcher auth service: JSON over TCP, ping, auth, tickets, whitelist |
| 1763 TCP | community listing, plain HTTP |

Other server software has used 1762 for a REST console. Same number, unrelated protocol: name the service when you report a "connection refused", not just the port. The full list is on Network ports (see `reference/ports.md`).

## Contributing upstream

Upstream accepts addons and fixes by pull request. Target the active version branch (1.8.4, then 1.8.5, then 1.8.6), never `main`: a pull request to `main` is asked to retarget. The team discusses work on Discord rather than in GitHub issues. An existing hack in someone's addon matches buttons by text, rows and method names, so a change to the launcher should only add, never rename those.

For what has been built on this host, see the Addon catalogue (see `launcher/addon-catalogue.md`); for switching mod sets per server, Modpacks and profiles (see `launcher/modpacks.md`).


---

# Launcher versions and what broke

File: `launcher/launcher-versions.md`

The compatibility history from 1.8.1 on.

Every [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) release can change the patched game assembly, the bundled [TavernLib](https://github.com/ModdingTavern/TavernLib), the join protocol and the addon API at once. This page lists, release by release, what changed and what it broke for server mods, client mods and launcher addons, then the two fatal collisions a bump exposed, the credential file every server carries, and the rules to follow before the next bump. Server owners should also read Version compatibility for server owners (see `hosting/version-compatibility.md`).

## How to identify what you are running

A launcher release bundles whichever [TavernLib](https://github.com/ModdingTavern/TavernLib) it was cut against, so you pin the launcher release and get its [TavernLib](https://github.com/ModdingTavern/TavernLib). Neither version string helps much:

- [TavernLib](https://github.com/ModdingTavern/TavernLib)'s assembly metadata says `1.0.0.0` on every release.
- The [TavernLib](https://github.com/ModdingTavern/TavernLib) bundled with launcher 1.8.2 reports `v1.4.0` but is older than 1.4.2 (it has no `WindowsProxy` class), and 1.4.0 and 1.4.1 both report `v1.4.0`.

Releases 1.8.1 to 1.8.5 each unpack to two folders, `TavernLauncher-Client-v<ver>` and `TavernLauncher-Server-v<ver>`, holding `TavernLauncher - Client.exe` or `TavernLauncher - Server.exe` and a `Patch/` folder. 1.8.1 to 1.8.3 also carry an `Instructions.txt`, which says the launcher is for owners of the game and distributes no game files. The stock [Macros (stock)](https://github.com/ModdingTavern/TavernLauncher) addon ships in an `addons/` folder in the 1.8.3 client zip and in the server zips from 1.8.3 to 1.8.5. 1.8.6 is a branch of the public repository, not yet in a release, so it has no release layout.

Identify a build by file hash and size. To investigate compatibility, clone the tagged source of both projects and read it end to end, and decompile the shipped DLL only to catch where a release differs from its tag.

## Version by version

### Before 1.8.1

Up to 1.8.0, `themoddingtavern.dll` (the patched `Root.Township.dll` the launcher copies over `Managed\`) stayed byte-identical for a long stretch, and so did the server side, so everything kept working. Servers read `server-config.yaml` from the game folder (YamlDotNet). The launcher's 1762 pre-flight always failed against a headless server, and players got in through the community listing's headless fallback. You will only meet this on an old game folder.

### 1.8.1 (TavernLib 1.3): the breaking release

The first change to both DLLs: the core assembly grew by about 52 KB and [TavernLib](https://github.com/ModdingTavern/TavernLib) changed with it. An unpatched server and a 1.8.1 client cannot talk at all. Verified live.

- Join requires the launcher's sign-in on TCP 1762 (`AuthManager`). The launcher pings, signs the player in, prompts for a password if needed, logs "Welcomed as X (ID n)", then starts the game with `/force_offline`, the player's login, `/join_local_server`, `/dev_server_ip <resolved ip>` and `/dev_server_port`.
- The server gives each player a per-server user id and account. A join that does not match the stored account is refused ("Bad token"). The old direct join that skipped the launcher is dead.
- `server-config.yaml` is gone. [TavernLib](https://github.com/ModdingTavern/TavernLib) reads `users.json`, `server_settings.json` and `tavern_server.json` from `%APPDATA%\TheModdingTavern\`.
- The server posts to the community listing itself about every 3 seconds, with a `hostname` field the listing trusts, replacing the external heartbeat scripts of the YAML era.

What it broke:

- **Every existing character.** Saves key on the user id in the join token, and the new per-server id did not match the old one, so returning players loaded empty characters. The fix that worked live: stop the server, set that player's `user_id` in `users.json` back to the old id, leave `token` alone, restart, rejoin.
- **Headless boots that never ran the launcher.** `ServerConfigFile<T>` does not create its parent folder, so a missing data folder kills [TavernLib](https://github.com/ModdingTavern/TavernLib) at boot. `tavern_server.json` has `server_port` defaulting to 0, so a boot that never writes it advertises port 0. Write the folder and the file on every boot.
- `enforce_ip_limit` counts every registered user instead of those from one address, so once a server has five accounts every join fails with "Too many accounts with same origin." Fixed in [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.2.
- `whitelist_enabled` is cosmetic: the gate is whether the whitelist lists inside `users.json` are non-empty.

Treat the join password as light protection: never reuse a valuable password for it, and use the whitelist when access really matters.

### 1.8.2 (TavernLib 1.4.x)

- The released [TavernLib](https://github.com/ModdingTavern/TavernLib) did not contain its `ConsoleEventsPatch`, so the console's native `PlayerJoined` and `PlayerLeft` events never fire: the game declares them and nothing raises them. A server that needs join and leave events has to synthesise them. Verified live.
- 1.4.2 is nearly inert: its only functional change routes the listing HTTP client through the Windows system proxy, inside a try/catch.
- Launcher console tokens are HS256 and in practice never expire, and per-command permissions do not apply on the 1760 path, so keep 1760 on loopback or firewalled.
- The two collisions below show up on this release whenever another server mod with its own console commands or console auth runs in the same process as [TavernLib](https://github.com/ModdingTavern/TavernLib)'s command and auth code.

### 1.8.3

- `register_tab` takes no `after=` keyword. Passing it raises `TypeError` at import, the loader swallows it into `addon_load_errors.log`, and the tab never appears.
- The shipped 1.8.3 client zip's stock [Macros (stock)](https://github.com/ModdingTavern/TavernLauncher) addon still called `after="admin"` (the source was already fixed), and the 1.8.3 server zip shipped that addon with the client's `client.py` and no `server.py`. Shipped zips drift from source: check the artifact your users have.

### 1.8.4 (TavernLib 1.5.2, CircuitsVoiceChat 1.0.8)

- A built-in help book (`tavern_shared/help_pane.py`, a tkinterweb `HtmlFrame` whose widget class is `Html`). Tkhtml crashes the whole launcher, with nothing in the error log, when anything calls `cget` on an option it lacks such as `-background`. An addon that walks the widget tree must only `cget` keys in `set(widget.keys())`. Verified with a scratch repro.
- 1.8.4 also attaches the help book through a separate borderless `HelpTab` toplevel titled like the launcher, which shows on its own when an addon tries to keep the launcher hidden.
- `addons/custom_models` (TavernModels by Teeny, client and server, depending on `Patch\TavernModels.dll`).
- `register_tab` accepts `after=`, but it is ignored once the user has saved a tab order. Three positional arguments remain the safe call.
- A `garbage_collection_timer` setting in `server_settings.json` (default 30, the game's value) and the log archiver (rolls `unity-log.csv` into `Archives\` at boot and at 10 MB, keeps 20).
- [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.2 security fixes: `ReadFromFile` assigns `LastRead = result ?? new T()`, a blanked `users.json` entry no longer lets anyone in, blacklist names are case-insensitive, the per-address count is fixed.
- The stock Server window is 39 px too short and hides its bottom row, with no addon installed. Not checked on 1.8.6.
- No network message or transport change, so not a hard break for joins. Whether [CircuitsVoiceChat](https://github.com/CircuitLord/CircuitsVoiceChat) 1.0.7 and 1.0.8 interoperate was not checked.
- On a container kit the upgrade is three pins: launcher version, [TavernLib](https://github.com/ModdingTavern/TavernLib) version, [TavernLib](https://github.com/ModdingTavern/TavernLib) SHA-256. A server that pins the old [TavernLib](https://github.com/ModdingTavern/TavernLib) explicitly does not upgrade from a kit bump alone.

### 1.8.5

- The addon hooks `register_post_auth_hook` (client) and `register_auth_handler` (server) are in use. They are not new here: both are in the 1.8.4 source and were already present against 1.8.3, and which release first added them is not recorded. `register_post_auth_hook` is skipped for a localhost server and never called for a headless join, so it is the wrong seam for "a game started".
- The launcher installs [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) from its GitHub releases, falling back to `Patch\`.
- A batch of small upstream fixes merged, including a `users.json` save fix and a console client fix.
- The Tkhtml crash above still reproduces on 1.8.5 source.

### 1.8.6 (branch, not yet in a release)

The [TavernKeeper](https://github.com/ModdingTavern/TavernLauncher) overhaul and a set of addon hooks (contributed by Shadow) are merged on the 1.8.6 branch of the public repository and are not yet in a release. Each step was verified on a local test server with a real addon set unchanged.

- [TavernKeeper](https://github.com/ModdingTavern/TavernLauncher) split into mixins per tab, a console drawer, a player sidebar, `window.api` with a `Result` type that tells a timeout from an error, tabs Players, World, Build, Server and Prefabs (old keys kept), and the Prefabs tab built in: an installed `addons/prefabloader` is skipped and the reason logged.
- Tabs are built once when [TavernKeeper](https://github.com/ModdingTavern/TavernLauncher) connects. Reorder Tabs moves built pages instead of rebuilding them, and a Reconnect button reconnects in place with the same host and token, keeping the tabs and firing `api.on_connected` again (source read; a live reconnect was not tested). Both change the lifecycle older addons were written around.
- New hooks: `register_launch_hook(key, before, after)` with a `LaunchContext` that can change `argv` or `cancel(reason)`; `launcher.spawn_game(...)` for joins, headless joins and the main menu; post-auth hooks that take `is_local` also run for localhost; `register_main_button` and `register_launcher_action` with `after=` kept against a saved order; `register_app_ready(fn)` on both launchers; `command=` and `after=` on `register_header_button`.
- Both addon loaders keep load results and the Addons window shows each addon's state and error. The client's built-in list gains `mainmenu`.
- Stop is `save now` then `quit`; the server process is tracked and adopted only on a PID, start time and exe match.
- `player ban` is "Command not found" on stock [TavernLib](https://github.com/ModdingTavern/TavernLib), so Kick & Ban uses `player kick <account id>` with a roster check.
- `BUILD_EXECUTABLES.bat` installs `websocket-client`: without it an exe built on a clean machine had no console client. Both `main.py` route `threading.excepthook` to the load-errors log.
- The launcher reads no command-line arguments except the updater's finish flag, and the updater relaunches with `Popen([old_exe])`, dropping any flags on the run that applies an update.

Old hacks keep working on 1.8.6 because the overhaul only added names, never renamed a button text, row or method that existing addons match.

The [TavernLib](https://github.com/ModdingTavern/TavernLib) overhaul (security fixes and named console tokens) and the launcher's change from [CircuitsVoiceChat](https://github.com/CircuitLord/CircuitsVoiceChat) to [TavernVoice](https://github.com/Nyx12012/TavernVoice) are merged on the 1.8.6 branch of the public repository and are not yet in a release. The [Tokens window](https://github.com/ModdingTavern/TavernLauncher) for the [Server launcher](https://github.com/ModdingTavern/TavernLauncher), which edits those named console tokens, is public source with no release. Because no [TavernLib](https://github.com/ModdingTavern/TavernLib) release carries named tokens, the 1.8.6 line downloads `v1.5.4-preview1` while its bundled DLL is 1.5.3, so the window says it needs 1.5.4.

## Two fatal collisions a bump exposed

Both surfaced on 1.8.2 and both only show when two Harmony-patched mods share a process. Neither is about the launcher's Python; they are what a launcher bump does to a server mod.

### A module with the same name replaces the other

[TavernLib](https://github.com/ModdingTavern/TavernLib)'s console groups commands into named modules, and `CommandCollection.ProcessModule` removes any existing module with the same name before adding the new one. Two mods that both register a `player` module do not merge: whichever registers later deletes the other's whole command set, including commands that did not overlap, with no error. A server mod usually registers after [TavernLib](https://github.com/ModdingTavern/TavernLib), so it is [TavernLib](https://github.com/ModdingTavern/TavernLib)'s `player` module that vanishes, not the mod's.

Different module names always coexist, and the dispatcher ranks candidates by parse success and then `Command.Priority`, so same-named commands with different parameters both work. The fix is structural: never register a module under a name [TavernLib](https://github.com/ModdingTavern/TavernLib) already uses. Find [TavernLib](https://github.com/ModdingTavern/TavernLib)'s module after boot and append your commands with the public `CommandCollection.GetCommands(Type, Module)`. It walks methods only, never nested `[Module]` types, so upstream submodules stay upstream's. Modules and console commands (see `server/modules-and-commands.md`) has the details.

### A Harmony prefix does not own a verdict

Picture a server mod that adds its own console auth: it prefixes the same token-validation method as [TavernLib](https://github.com/ModdingTavern/TavernLib)'s auth, with `Priority.First`, so that its own RS256 tokens are judged by the mod and everything else falls through to [TavernLib](https://github.com/ModdingTavern/TavernLib)'s HS256 check. That refuses every token (verified live). A prefix returning `false` does not reliably stop later prefixes: the mod's prefix set `__result` to admit, and [TavernLib](https://github.com/ModdingTavern/TavernLib)'s prefix ran a moment later and overwrote it. Priority buys order, not finality.

The fix is a postfix: it runs after every prefix and the original body, so it is independent of upstream's priority. Override the result only for tokens you positively identify as yours (an algorithm mismatch, RS256 against HS256, is a cheap discriminator) and leave every other verdict as upstream computed it. Add a boot self-check that logs loudly if the assumption stops holding. See Harmony patterns that work (see `client/harmony-patterns.md`).

## users.json is a credential store

Since 1.8.1 every [TavernLib](https://github.com/ModdingTavern/TavernLib) server keeps `users.json` in its data folder. Each entry pairs a username with a per-server `user_id` and a `token`, which is that player's secret for this server. Treat the file as a password file.

- Never ship, commit or share the file, or the container volume it lives in. Wiping it wipes every account.
- Tokens are per server, so one leaked file exposes that server's players only, but anyone holding it can be anyone in it.
- Stock [TavernLib](https://github.com/ModdingTavern/TavernLib) does not check that a join's id belongs to its token, so run a join guard set to refuse, for example the join guard of [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) with `joinguard_mode=refuse`.
- Never hand-create an entry, and never blank or change a token: the name ends up locked out or in the wrong hands until someone repairs the file.
- [TavernLib](https://github.com/ModdingTavern/TavernLib) re-reads `users.json` at every handshake and join and writes it only on a new registration, so a whitelist or role edit applies at the player's next join with no restart (verified for the whitelist). Edits still race a registration write: make them while nobody is joining.
- Roles live under `users.<lowercase name>.roles`; in 1.5.2 fly permission maps to `fly`, `moderator` and `owner`. An entry exists only after a first join.
- Up to 1.5.1 a truncated file read back as `null` and the next join threw, so a fresh deploy could accept nobody. From 1.5.2 an empty file reads as zero accounts: the whitelist turns off and returning players are registered again as new accounts with new ids. A repair that waits for `null` no longer fires; check for empty file text or a sudden zero, and never let a backup refresh shrink the backup.
- The [Server launcher](https://github.com/ModdingTavern/TavernLauncher)'s config and tickets saves in `server/core/data_store.py` are non-atomic plain writes: each opens the file in `"w"` mode, which empties it, and then streams the JSON in, so a crash mid-save can leave a truncated file, and the loader reads an unparsable file back as empty settings. Keep a backup of its data folder, and in your own addons write to a temporary file and replace. This is from reading the launcher source (research only) and may have changed upstream since.

Roles and permissions (see `server/roles-and-permissions.md`) and Auth and tokens (see `integration/auth-and-tokens.md`) cover what a mod may read from it.

## Rules for the next bump

1. Pin an exact launcher tag, never `latest`, and record the hashes of `themoddingtavern.dll` and `TavernLib.dll` it installs.
2. Clone both tagged sources and diff them against the previous tag. Look for changes to the join path, `ServerConfigFile<T>`, the command collection and every method your mods patch.
3. Boot your full server mod set in one process against the new [TavernLib](https://github.com/ModdingTavern/TavernLib) on a local test server. Check that each of your console modules still lists its commands and that no stock module vanished.
4. Join with a real launcher, a returning account and a new account. Check the user id and the character.
5. For addons, run the import probe against a clone of the new tag, then load the frozen exe with your real enabled set (see Writing a launcher addon (see `launcher/writing-addons.md`)).
6. Back up `users.json` and the world save first, and keep the old release to roll back to.
7. Pull requests to the launcher go to the active version branch, never `main`.

Related traps are collected on Deploy, hosting and operations traps (see `traps/deploy-and-hosting.md`) and Launcher addon traps (see `traps/launcher-addons.md`).


---

# Writing a launcher addon

File: `launcher/writing-addons.md`

A Python addon from manifest to window.

A [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) addon is a Python package the launcher imports at startup. It can add a tab to [TavernKeeper](https://github.com/ModdingTavern/TavernLauncher), a button to the main window, a hook on every game launch, a request type on the server's 1762 service, or a window in the [Server launcher](https://github.com/ModdingTavern/TavernLauncher). This page takes you from an empty folder to a working addon and a check script that proves it loads before anyone installs it. Read TavernLauncher and TavernKeeper (see `launcher/launcher-overview.md`) first for how loading works, and keep Addon traps (see `launcher/addon-traps.md`) open while you write.

## Prerequisites

- A clone of the launcher source at the tag your users run. Every name on this page was checked against source; the version an API appeared in is given each time.
- Python 3 for your check scripts. The stock exes were built with 3.14; any Python 3 with Tk runs the import probe.
- Only the standard library and what the launcher already imports. PyInstaller onefile builds cannot see site-packages and the build script adds no hidden imports, so you cannot `pip install` a dependency for your users. You may vendor pure Python. The exe bundles `websocket` (websocket-client), `ctypes`, `tkinter`, and what core uses (`socket`, `json`, `urllib`, `csv`, `zipfile`, `hashlib`). It does not bundle `tkinter.font`.

## Step 1: the folder and the manifest

```
addons/<name>/
  __init__.py
  author.json
  client.py
  server.py
  README.md
```

`__init__.py` can be empty: it makes the folder a package. Ship `client.py` for the client launcher, `server.py` for the [Server launcher](https://github.com/ModdingTavern/TavernLauncher), or both. The folder name must not start with `_`, and it decides load order (alphabetical).

```json
{
    "name": "Player Count",
    "author": "Shadow",
    "version": "1.0.0"
}
```

Add `required_mods_title` / `required_mods_filename` or `required_plugins_title` / `required_plugins_filename` only when the addon needs a game-side DLL to be useful. They only colour a dot in the Addons window; the loader ignores the manifest.

## Step 2: pick the surface

Decide this before you scope anything. The [TavernKeeper window](https://github.com/ModdingTavern/TavernLauncher) builds its tabs only after it connects to a server console, so a tab is unreachable without a running server, an address and a console token.

| You need | Surface | API |
|---|---|---|
| console commands against a server | [TavernKeeper](https://github.com/ModdingTavern/TavernLauncher) tab | `register_tab` (all versions), `window.api` (1.8.6) |
| something a player uses with no server | main window button | `register_main_button` (1.8.6), `_btn` wrap before that |
| to see or change every game launch | launch hook | `register_launch_hook` (1.8.6), `subprocess` proxy before that |
| a new request on the server's 1762 service | server auth handler | `register_auth_handler(predicate, handler)` |
| a window in the [Server launcher](https://github.com/ModdingTavern/TavernLauncher) | header button | `register_header_button` |
| the finished window object | app ready | `register_app_ready(fn)` (1.8.6, both launchers) |

Here and below, 1.8.6 is the 1.8.6 branch of the public repository: merged, not yet in a release. Released launchers (up to 1.8.5) need the older pattern given beside each API. See launcher versions (see `launcher/launcher-versions.md`).

## Step 3a: a TavernKeeper tab

```python
from client.core.tavernkeeper.registry import register_tab
register_tab(key, label, build_fn)
```

Call it at module level, as the last line of `client.py`, with exactly three positional arguments. `after=` raises `TypeError` on 1.8.3 and is ignored once a user has saved a tab order on 1.8.4 and later; the user controls order through Reorder Tabs and `tavernkeeper_tab_order.json`. Pick a key nobody else uses: the core keys are `spawn`, `saveload`, `admin` (and `settings` on 1.8.6). With duplicate keys the last registered wins, and if the key is in the saved order the first addon's tab silently disappears.

`build_fn(parent, window)` builds your widgets into `parent` and receives the [TavernKeeper window](https://github.com/ModdingTavern/TavernLauncher). The connection is already live when it runs.

What the window gives you on every version:

- `window._connected`, a bool. Check it before every command.
- `window._send_and_capture(cmd, on_result)`: the round trip runs on a worker thread and `on_result(result_string, result_data)` comes back on the Tk thread. `result_data` is the parsed JSON when the server returned some; check it first and fall back to the string.
- `window._ws_client.send(cmd)`: fire and forget. It returns silently on a dead socket, so a sequence "completes" into nothing.
- `window._append_log(text, tag)` with tags `ok`, `err`, `warn`, `cyan`, `normal`.
- `window.v_target`, the player picker's variable. `window._current_target()` pops a modal when nothing is picked: fine behind a button, wrong for anything unattended.

On the 1.8.6 line prefer `window.api`: `api.run(cmd, on_result, timeout=20.0, quiet=False)` calls back with a `Result` (`ok`, `value`, `text`, `error`, `timed_out`, `void`, `raw`); `api.send`, `api.log(text, tone)`, `api.is_connected`, `api.players`, `api.target`, `api.selection`; `api.on_connected`, `api.on_disconnected`, `api.on_target_changed`; and `api.add_toolbar_button(text, command, style)` from inside a build function. A 1.8.6 tab whose build raises shows an error card and its handlers and toolbar buttons are removed. The old underscore names keep working.

### Lifecycle rules

- Up to 1.8.5, Reorder Tabs calls `_rebuild_tabs()`, which runs every `build_fn` again while connected, and replaces `window._nb` (the notebook). On 1.8.6 tabs are built once and Reorder moves them. Write for both: keep per-tab state on the window object, never in a module global or a closure in `build_fn`, and re-bind `<<NotebookTabChanged>>` when the notebook object changes.
- Up to 1.8.5 a window is one connection for its life: no reconnect, so once per window is once per connect. The 1.8.6 source adds a Reconnect button that reconnects in place, keeps the built tabs and fires `api.on_connected` again, so on 1.8.6 "once per window" and "once per connect" differ: put on-connect work in an `api.on_connected` handler, not in `build_fn`. This comes from reading the source; a live reconnect on 1.8.6 was not tested.
- Never `time.sleep()` on the Tk thread: it freezes the whole launcher. Chain steps with `window.after(ms, fn)`. Blocking calls such as `WsConsoleClient.send_capture` belong on a worker thread.
- No characters outside the Basic Multilingual Plane (`ord(c) > 0xFFFF`, most emoji) in any string: Tk 8.6 throws while building, and the error goes to the same invisible log as a failed import.
- Tolerate reply shapes you do not recognise. A server whose `player list` answers in prose made the stock picker adopt the word `Online` or `No` as a player, and an 11-item rebuild became 11 silent no-op spawns. Treat unknown as unknown, stop when nobody is online, and log the server's reply on failure.

### A minimal complete tab

This is the whole `client.py` of a tab that counts players. It uses only theme names proven importable on 1.8.3 and keeps its state on the window.

```python
import tkinter as tk

from tavern_shared.theme import BG, PARCH, _btn
from client.core.tavernkeeper.registry import register_tab


def _state(window):
    st = getattr(window, "_playercount_state", None)
    if st is None:
        st = {"busy": False}
        window._playercount_state = st
    return st


def _refresh(window, label):
    st = _state(window)
    if st["busy"] or not window._connected:
        return
    st["busy"] = True

    def done(text, data):
        st["busy"] = False
        if isinstance(data, list):
            label.config(text="%d online" % len(data))
        else:
            label.config(text="Unknown reply")
            window._append_log("player list-detailed: %s\n" % text, "warn")

    window._send_and_capture("player list-detailed", done)


def build(parent, window):
    frame = tk.Frame(parent, bg=BG)
    frame.pack(fill="both", expand=True, padx=12, pady=12)
    label = tk.Label(frame, text="", bg=BG, fg=PARCH)
    label.pack(anchor="w")
    _btn(frame, "Refresh", lambda: _refresh(window, label)).pack(anchor="w", pady=(8, 0))


register_tab("playercount", "Player Count", build)
```

`player list-detailed` is the JSON roster the 1.8.6 sidebar polls. The sidebar accepts the reply only when its data is a list and ignores anything else; a server that answers differently is reported here, not guessed at. Other commands that are safe for tools: `help modules` (the server's real command tree, PascalCase JSON), `settings list server`, `time toggle`. See the Stock command catalogue (see `server/command-catalogue.md`).

## Step 3b: a main window button

On 1.8.6:

```python
from client.core.addon_hooks import register_main_button, register_launcher_action

register_main_button("playtime", "Playtime", lambda launcher: open_window(launcher), after="join")
```

`register_main_button(key, label, command, after=None)` adds a big button to the row with Check Server and Join Server. `register_launcher_action(key, label, callback, after=None, row="servers")` adds a small one under Destination (`row="servers"`) or beside Patch and Mods (`row="mods"`). Launcher 1.8.5 already has the three-argument form, `register_launcher_action(key, label, callback)`, which adds a small button with no choice of place. Built-in keys usable as `after=` targets, by row: `patch` and `mods` (row `mods`); `saved`, `community`, `tickets`, `remote_console` and `tavernkeeper` (row `servers`); `check`, `join` and `menu` (the main row). An `after=` target in another row, or one that is missing, puts the button at the end of its own row, and an addon's own key works as a target for the next addon. Callbacks receive the launcher, and an exception is logged in the launcher's output instead of escaping. The same module also has `register_before_launch_hook(key, callback)`, from an earlier contributor's pull request: `callback(host, game_exe, log_fn)` runs after auth for normal and headless joins, not for the main menu, and cannot stop a launch. `register_launch_hook` (below) covers more.

Before 1.8.6 there is no API for a big main button, and the working pattern is to wrap the shared button builder at import:

```python
import tavern_shared.theme as _theme

def _wrap(orig):
    def _btn(parent, text, cmd, style="normal", **kw):
        button = orig(parent, text, cmd, style, **kw)
        if text == ANCHOR_TEXT:
            button.after_idle(lambda: _add_my_button(button))
        return button
    return _btn

_theme._btn = _wrap(_theme._btn)
```

`_add_my_button` builds its button with the same `_btn` and packs it with `pack(side="left", after=anchor)`. Rules that came from real failures:

- Anchor by button text, in three tiers: exact text, then any `Button` (never a `Label`) whose text squashed to lowercase letters and digits contains `tavernkeeper`, then a quiet no-op. Carry a `seen` set in any tree walk and wrap the injection in `try/except Exception: pass`; the feature must work without its button.
- Inject from the `_btn` wrap through `after_idle`. `ClientLauncher.__init__` measures `fit_w = max(540, winfo_reqwidth())` after `update_idletasks()`, which runs your idle callback first. A button added later is clipped with no way to reach it.
- The row has room for about four extra buttons: stock is 656 px and four addon buttons brought it to 1111 px, locked as the window's minimum, one button short of a 1280 px display. Plan a second row before a fifth.
- Never import `client.core.launcher_window` at load. It binds `_btn` at its own import, so an earlier-sorted addon that imports it makes every later addon's wrap invisible. Defensive fix: also wrap `_btn` inside `client.core.launcher_window`, `server.core.launcher_window` and `tavern_shared.addon_manager_window` when they are already in `sys.modules`, and guard against adding your button twice.

Other hook shapes that worked live on older versions: a one-shot wrap of `tkinter.Tk.mainloop` for `ClientLauncher`, a wrap of `CommunityBrowser._build` to add a button there, and wrapping `window_chrome._finish_dark_window` at import (it works because `launcher_window` binds that name after addons load). On 1.8.6 `register_app_ready(fn)` replaces all of them.

## Step 3c: seeing every game launch

On 1.8.6, `register_launch_hook(key, before=None, after=None)` sees every launch: joins, headless joins, the main menu, and anything started through `launcher.spawn_game(kind, argv, host, port, label)`. `before(ctx)` gets a `LaunchContext` (`kind`, `argv` with the game exe at `argv[0]`, `host`, `port`, `label`, `user`, `platform`) and may edit `ctx.argv` or call `ctx.cancel(reason)`; `after(ctx)` also gets `ctx.proc`. A hook that raises is reported and skipped; only `cancel` stops a launch.

Before 1.8.6 the clean seam is the `subprocess` name in `client.core.launcher_window`, which holds the only `Popen` calls that start the game (normal and headless launch, plus the main menu launch on 1.8.5). Replace it with a proxy whose `Popen` calls the real one and hands you `argv` and the real process, so `proc.poll()` answers "has the game ended" exactly. [Playtime Tracker](https://github.com/Nyx12012/-Client-Launcher-Addon-Playtime-Tracker) does this. [Modpacks](https://github.com/Nyx12012/-Client-Addon-Modpacks) instead subclasses `subprocess.Popen` globally with a guard attribute, so it can apply packs and raise to veto a launch. Do not wrap `_do_launch` (it has six early-return failure paths, each a phantom launch) and do not use `register_post_auth_hook` for this (skipped for localhost before 1.8.6 and never called for headless joins).

Addons that add command-line flags read `sys.argv` themselves and must ignore arguments they do not know (Steam appends the game path).

## Step 3d: a server-side addon

`server.py` is loaded by the [Server launcher](https://github.com/ModdingTavern/TavernLauncher)'s own loader and enabled in its own Addons window (`server_enabled_addons.json`). There is no [TavernKeeper window](https://github.com/ModdingTavern/TavernLauncher) to borrow a connection from, so open your own:

```python
from tavern_shared.ws_console_client import WsConsoleClient
from server.core.data_store import CONSOLE_TOKEN_FILE


def _read_token():
    try:
        with open(CONSOLE_TOKEN_FILE, "r", encoding="utf-8") as handle:
            return handle.read().strip() or None
    except Exception:
        return None


def _connect(host, on_line, on_disc):
    client = WsConsoleClient()
    ok, message = client.connect(host, _read_token(), on_line=on_line, on_disc=on_disc)
    if ok:
        client.send("websocket subscribe PlayerJoined")
    return client if ok else None
```

Run connect and reconnect on a background thread with a bounded interval (5 seconds worked), and drain parsed events from a `queue.Queue` on a separate worker so a slow handler never stalls the receive thread. Clear per-player state on every reconnect. Native `PlayerJoined` and `PlayerLeft` do not fire on some [TavernLib](https://github.com/ModdingTavern/TavernLib) releases (see Launcher versions (see `launcher/launcher-versions.md`)), and the event feed (see `integration/event-feed.md`) page covers subscriptions.

For a button in the [Server launcher](https://github.com/ModdingTavern/TavernLauncher) header, 1.8.6 takes a callable: `register_header_button(key, icon_text, command=fn, after=None)`, where `fn(launcher)` runs on a click. Older versions only take a method name (`command_attr`) resolved on `ServerLauncher`, so the addon assigns the method onto the class and registers its name:

```python
from server.core.launcher_window import ServerLauncher
from server.core.header_registry import register_header_button

ServerLauncher._open_my_window = _open_my_window
register_header_button("mykey", "My Addon", "_open_my_window")
```

That import loads `server.core.launcher_window` at addon load, and the module binds `_btn` from the theme when it is imported (`from tavern_shared.theme import ... _btn`), so it is the same load-order trap as on the client side for any later addon that wraps `_btn` in the Server window. This follows from the source and was not tested live. On 1.8.6, pass `command=` and skip the import.

To extend the 1762 service, `register_auth_handler(predicate, handler)` adds a request type. The stock launcher reads the ping reply with one `recv(4096)`, so never put a long payload in the ping.

## Step 4: theme, dialogs and state files

Import colours and builders from `tavern_shared.theme` so your addon matches the launcher and follows any reskin. Source exports `BG SURF SURF2 BORDER AMBER AMBERDIM PARCH MUTED GREEN RED CYAN MONO` and `_divider _section_label _field _hint _btn _fix_combobox_popdown_colors _mk_combobox _mk_scrollbar _mk_tree`; `_btn(parent, text, cmd, style="normal", **kw)` takes styles `normal`, `primary`, `danger`, `success`, `dim`. Only `BG SURF BORDER AMBER PARCH MUTED MONO _btn _mk_scrollbar` were proven against the packed 1.8.3 exe, and an `ImportError` on a theme name is as invisible as any other. For your own `Toplevel`, `tavern_shared.window_chrome` has `_set_window_icon`, `_start_hidden` and `_finish_dark_window`.

Tk details that bit real addons: a `BooleanVar` nobody references is garbage collected and its checkbox shows unticked; in a fixed-size window only one grid column may expand; never name a Tk subclass attribute `_options` or `_name`; measure text with `tk.call("font", "measure", ...)` because `tkinter.font` is missing from the exe. Stub every `messagebox` in tests.

State:

- Keep your files in `tavern_shared.paths._tavern_data_dir()` (`%APPDATA%\TheModdingTavern\`), in files your addon owns. Never write into the launcher's config or another addon's file.
- Never open a state file in `"w"` mode to patch it. Write a `.tmp` and `os.replace()` it, or use an append-only log. `os.replace()` fails with WinError 5 while another process holds the target open. UTF-8 throughout.
- If you add data to a shared file the stock UI also saves, such as the stock Macros tab's `tavern_macros.json`, keep your extra fields in a sidecar keyed by name: the stock `_normalize_macros()` strips every macro to `{name, commands}` on its next save. Reach a stock addon with `sys.modules.get("addons.macros.client")`, never by importing it, which loads an addon the user may have disabled.
- The "current server" is `cfg["last_ip"]` and `cfg["last_port"]` in `tavern_launcher.json` (blank means localhost, host as typed); `cfg["recent_servers"]` holds friendly names. Key per-server data on the lowercased host plus `:port`, never on `config._safe_part()`, which strips dots. The launcher window's `_save()` writes `last_ip` and `last_port` on a Saved select, a Community select and every join; the host is never resolved. `recent_servers` is a list of `{name, ip, port}`, most recent first (capped at 20), so the friendly name of the server just joined is `recent_servers[0]["name"]`; `saved_servers` entries carry a name too, but only for servers the user saved. With dots stripped, `10.0.0.5` and `100.0.5` collide.
- `client.core.auth` has `ping_server` (info and latency), `authenticate`, `ticket_request` and `register_whitelist_application`.
- `tavern_shared.log_tailer.GameLogTailer(path, on_line, on_status)` replays about 50 old rows before it calls `on_status("watching")`; ignore lines until then.

## Step 5: prove it loads

Build the proof in four layers. Each layer caught bugs the one before it missed.

1. **An offline suite** at `test/<name>-checks.py`, runnable with plain `py -3`, with stub modules for the launcher that mirror the real signatures exactly. A stub that accepts more than the real API (an `after=` it should reject) hides exactly the bug you most need to catch. Add static checks: no string literal with `ord(c) > 0xFFFF`; every `open()` with a `w`, `a` or `x` mode targets the temp file (walk the AST); for loaders of user files, no `eval(`, `exec(`, `pickle`, `marshal`, `__import__`, `subprocess`, `importlib.import_module` or `yaml`.
2. **The import probe** against a real clone. Point `APPDATA` (and `USERPROFILE`) at a temp folder, put the clone on `sys.path`, import the real modules, then execute your addon. Any missing theme name or bad `register_tab` call throws a readable traceback here instead of vanishing into the error log. Stronger: copy the addon into the clone's `addons\` and `importlib.import_module("addons.<name>.client")`, the loader's own path, which also proves multi-file packages. Keep this out of the committed suite so the suite runs without a clone.
3. **The real launcher in process** per scenario, with `APPDATA` and `USERPROFILE` sandboxed (the pre-join archive would otherwise move your real `unity-log.csv`), the updater nulled, a fake 1762 server on `127.0.0.1`, and a `.bat` in place of the game that records its arguments.
4. **The frozen exe.** Copy it to a scratch folder with an `addons\` beside it, add a probe addon named to sort first (`aaprobe`) plus your users' real enabled set, and inspect from inside the process (`dis` works in the frozen build). Load order matters, so test with real neighbours. Stop it with `Stop-Process -Id` afterwards, and never check whether it is alive with `os.kill(pid, 0)`, which terminates the process on Windows.

```python
import importlib.util
import os
import sys

sys.path.insert(0, CLONE)
os.environ["APPDATA"] = TEMP_DIR

import tavern_shared.theme
import tavern_shared.window_chrome
import tavern_shared.paths
from client.core.tavernkeeper.registry import register_tab

spec = importlib.util.spec_from_file_location("addon_under_test", ADDON_CLIENT_PY)
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)
```

> **Check: The addon is installed and loaded**
>
> Copy the folder into `addons\` beside the exe, tick it in the Addons window, Save, restart the launcher. Your tab or button appears. If it does not, read `%APPDATA%\TheModdingTavern\addon_load_errors.log`, then `client_enabled_addons.json`. On 1.8.6 the Addons window shows the load state and error directly.

Unattended console actions (schedules, actions on connect) should default off and log every fire, and no destructive command should be armed in an example config.

## Releasing

For a public addon we use a repository with a root README, an MIT `LICENSE` at the root only, a `.gitignore` and the addon folder; a zip whose top folder is the addon, with forward-slash paths and no `__pycache__`; and a tag such as `V1.3.0`. Users install by copying the folder into `addons\`, ticking it, saving and restarting. Our public addons also carry no comments, no docstrings and no em or en dashes, enforced by the suite. To get an addon into the launcher itself, open a pull request against the active version branch. More on Packaging and releasing a mod (see `setup/packaging-and-release.md`), and finished examples on the Addon catalogue (see `launcher/addon-catalogue.md`).


---

# Addon traps

File: `launcher/addon-traps.md`

Window lifecycle, toolkit crashes and other things that bite addon authors.

These are the traps that cost real time while building addons for [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) and its admin window [TavernKeeper](https://github.com/ModdingTavern/TavernLauncher). Almost all of them share one property: the launcher shows nothing when they fire. A failed import, a crash while building a tab and an addon that is simply switched off all look the same on screen. Read Writing a launcher addon (see `launcher/writing-addons.md`) first for the addon layout and the four registration functions. The full trap list for addons, including the smaller ones, is on Launcher addon traps (see `traps/launcher-addons.md`); version-specific breakage is on Launcher versions and what broke (see `launcher/launcher-versions.md`).

Unless a trap says otherwise, it was confirmed against the launcher's open source and reproduced live or in a probe of the real launcher.

## The first place to look

When a tab or a button does not appear, read `%APPDATA%\TheModdingTavern\addon_load_errors.log` before anything else. Every failed import is written there with a full traceback, appended on each launch, and exceptions thrown inside Tk callbacks land there too. Then check `client_enabled_addons.json` (or `server_enabled_addons.json` for the server launcher) in the same folder: an addon on disk is not running until it is ticked in the Addons window, and ticking it needs a full launcher restart. On the 1.8.6 line the Addons window itself also shows each addon's load state (green, red with a Show error button, amber, grey), and says "Enabled since this start: restart to load it" for one you just ticked.

One trap below (the HTML widget crash) leaves nothing in that log at all, because it kills the process.

## Window lifecycle

The [TavernKeeper window](https://github.com/ModdingTavern/TavernLauncher) is built only after a console connection succeeds. `TavernKeeperWindow.__init__` builds a connect form; `_build_main_ui()`, the only reader of the ordered tab list, runs from `_connect_succeeded()`. Every trap in this section follows from how that window lives and rebuilds.

### Work done "once, on build" runs again on every tab reorder

**Cause.** `_rebuild_tabs()` re-runs every tab's `build_fn` while the window is still connected. The Reorder Tabs dialog calls it. Anything your `build_fn` does once (arming a schedule, seeding a cache, printing a banner, starting a timer) happens again every time the user reorders tabs. A module-level dict or a variable closed over inside `build_fn` does not survive this.

**Rule.** Key all per-tab state to the window object with a get-or-create:

```python
def _state(window):
    st = getattr(window, "_myaddon_state", None)
    if st is None:
        st = {"notebook": None, "armed": False}
        window._myaddon_state = st
    return st
```

Pick an attribute name with your addon's prefix so it cannot collide with another addon or with the window's own fields.

**Check.** Open the window against a live server, arm whatever your tab arms, reorder the tabs twice, and confirm it fired once.

### There is no reconnect inside a live window (up to 1.8.5)

**Cause.** Up to 1.8.5, a [TavernKeeper window](https://github.com/ModdingTavern/TavernLauncher) is one connection for its whole life. `_build_connect_form()` runs only from `__init__`, `_connect_succeeded()` destroys the Connect button, and `_on_disconnected()` only flips the `_connected` flag. To reconnect, the user closes the window and opens a new one, which is a fresh instance with every tab built from scratch. `build_fn` always runs with `_connected` already `True`.

**Rule.** Treat "once per window" and "once per connect" as the same guarantee. That is what makes the state-on-window pattern above also de-duplicate on-connect logic correctly. Do not build a reconnect path into a tab: there is nothing to reconnect.

The 1.8.6 source changes this. Its window has a Reconnect button that reconnects in place with the same host and token, keeps the built tabs and fires `api.on_connected` again. On 1.8.6 the two guarantees differ: on-connect work belongs in an `api.on_connected` handler, and per-player state should be cleared there. This was read from source, not tested live.

**Check.** Stop the server while the window is open, then start it again. Up to 1.8.5 the old window stays disconnected, and a new window connects and builds your tab fresh with fresh state.

### The notebook is replaced, so tab-change bindings go stale

**Cause.** Reorder Tabs sets `window._nb` (the `ttk.Notebook`) to a new object before the `build_fn` loop runs. A binding on `<<NotebookTabChanged>>` made on the old notebook is gone. On the 1.8.6 overhaul line tab names became one scrolling `TabBar` and Reorder moves already-built pages with `nb.insert` without building again, but `_nb` is still the real notebook, so code that must run on both lines should still check identity.

**Rule.** Re-bind whenever the notebook's identity changes, tracked in the per-window state:

```python
def _bind_tab_change(window):
    st = _state(window)
    notebook = getattr(window, "_nb", None)
    if notebook is None or notebook is st["notebook"]:
        return
    st["notebook"] = notebook
    notebook.bind("<<NotebookTabChanged>>", lambda e: _on_tab_changed(window), add="+")
```

**Check.** Reorder, then switch tabs and confirm the refresh still fires.

### A command sequence "completes" into nothing on a dead socket

**Cause.** `WsConsoleClient.send()` returns silently when the socket is down. Its guard is exactly `if not self._connected or not self._ws: return`. A macro or a spawn, rotate, move chain sent through `send()` after the server went away logs nothing and raises nothing, and reads in the log like success. `send_capture()` is safer here (it returns `("", None, "Not connected")`), but a long chain is still easy to misread.

**Rule.** Re-check `window._connected` before every command, not once at the start. When it is false, stop, log the step you stopped at, and clear any queue.

**Check.** Kill the server in the middle of a long sequence. The log must say where it stopped, and nothing after that point may claim success.

### The whole launcher freezes during a sequence

**Cause.** Tk is single threaded. `time.sleep()` on the Tk thread blocks the mainloop, so every launcher window stops repainting, not just your tab.

**Rule.** Chain steps with `window.after(delay_ms, callback)`. A recursive `after(1, ...)` chain also avoids Python's recursion limit on long sequences. Blocking calls such as `WsConsoleClient.send_capture(cmd)` belong on a worker thread; `window._send_and_capture(cmd, on_result)` already does that and calls `on_result` back on the Tk thread.

**Check.** Run the longest sequence your addon has and drag another launcher window while it runs. It must keep repainting.

### Calling `after` from a worker thread dies when Tk is not in its mainloop

**Cause.** Scheduling `after` from a background thread fails when the Tk interpreter is not running its mainloop at that moment. This came up building the server launcher's named console tokens window.

**Rule.** Have the worker put results on a `queue.Queue` and poll that queue from the Tk thread with `after`. Never touch a widget from the worker.

**Check.** Drive the window from a test where the worker returns before the mainloop starts, and confirm nothing raises.

## Toolkit crashes

### The launcher dies with an empty error log when an addon walks the widget tree

**Cause.** Launcher 1.8.4 added a built-in help book (`tavern_shared/help_pane.py`), which uses `tkinterweb.HtmlFrame` with a Tkhtml widget of class `Html`. Tkhtml segfaults the whole process on `cget` of an option it does not have, such as `-background` or `-foreground`. A segfault is not a Python exception, so nothing reaches `addon_load_errors.log`. Any addon that sweeps every widget to read or recolour it (a theme addon, a find-by-text search that reads more than `text`) will hit the help book's widget.

**Rule.** Only `cget` options that the widget reports:

```python
opts = set(widget.keys())
if "background" in opts:
    value = widget.cget("background")
```

`widget.keys()` on the `Html` widget is safe and returns an empty list, so the guard skips it cleanly. Reproduced in a scratch probe on 1.8.5 source and fixed this way in [Launcher Themes](https://github.com/Nyx12012/-Client-Addon-Launcher-Themes).

**Check.** On 1.8.4 or later, open the help book, then run your sweep. The launcher must stay up.

### Astral-plane characters crash the tab build

**Cause.** Tk 8.6 mishandles characters outside the Basic Multilingual Plane (`ord(c) > 0xFFFF`), such as the wastebasket emoji U+1F5D1. The throw happens while the tab builds and goes to the same invisible load-errors log as a failed import.

**Rule.** Keep every glyph inside the BMP. Arrows and shapes such as `⟳ ▶ ◀ ▲ ▼ ■ ⤓ ⟲ ✖ ◣ ◥ ⏱ ⛰` are fine. Add a static check to your offline suite that fails on any string literal containing a character above `0xFFFF`, instead of trusting a visual read.

**Check.** The static check passes, and the tab builds in a real launcher.

### Works from source, missing in the exe

**Cause.** The released launcher is a PyInstaller onefile exe. It bundles only what the launcher's own code imports. `tkinter.font` is not bundled, so an addon that imports it runs from source and fails in the exe, with the traceback only in the load-errors log and the button simply absent. Pip packages are not available either: the frozen exe cannot see site-packages and the build script adds no hidden imports.

**Rule.** Vendor only pure Python, and check that every module you import exists in the frozen exe. Measure text with `tk.call("font", "measure", ...)` instead of `tkinter.font`. A quick check for a module name is a binary-safe count of the string inside `TavernLauncher - Client.exe`.

**Check.** Copy the exe to a scratch folder, put your addon in the `addons\` folder beside it with a tiny probe addon named to sort first (for example `aaprobe`), and confirm your addon loads inside the frozen process.

### A theme name that does not exist fails the import

**Cause.** `tavern_shared.theme` exports in source are `BG SURF SURF2 BORDER AMBER AMBERDIM PARCH MUTED GREEN RED CYAN MONO` and helpers `_divider _section_label _field _hint _btn _fix_combobox_popdown_colors _mk_combobox _mk_scrollbar _mk_tree`. Only `BG SURF BORDER AMBER PARCH MUTED MONO _btn _mk_scrollbar` were proven present in the packed 1.8.3 exe. An `ImportError` on any name is as silent as any other import failure.

**Rule.** Import only names you have proven in the oldest launcher you support. When in doubt, stick to the proven list.

**Check.** The real-module import probe (below) against each launcher version you claim.

### Other Tk behaviour that looks like a bug in your code

- A `BooleanVar` that nothing keeps a reference to is garbage collected, and its checkbox shows unticked. Keep a reference, for example in a list on the window.
- In a fixed-size window only one column may expand.
- Never name an attribute of a Tk subclass `_options` or `_name`: Tk uses those.
- `winfo_x()` reads 0 on a withdrawn toplevel. To check button order, read `pack_info()` instead.
- `ImageGrab` of a Tk window whose parent is withdrawn captures the desktop. Set `attributes("-topmost", True)` before a screenshot.
- Stub every `messagebox` in a test suite. An unstubbed `showerror` pops a real modal on the screen of whoever runs it.

## Main-window injection

There is no official API for putting a button on the client launcher's main window before 1.8.5. Launcher 1.8.5 has `register_launcher_action(key, label, callback)` for a small button, and the 1.8.6 line adds `register_main_button` for a big one. The working pattern wraps `tavern_shared.theme._btn` at import, waits for the first real button, and anchors a new one beside the [TavernKeeper](https://github.com/ModdingTavern/TavernLauncher) button. It has three traps of its own.

### A button that shows in your tests is missing for the user

**Cause.** Addons load in `sorted()` folder order, before any window code is imported, and `client.core.launcher_window` binds `_btn` from the theme module when it is imported. If an addon that sorts earlier than yours does `from client.core import launcher_window` at load time, that module is imported with the original `_btn`, and every later addon's wrap is invisible to the main window. Your test passes with your addon alone and fails with the user's real set.

**Rule.** A public addon never imports `launcher_window` at load. To be robust against other addons that do, also wrap `_btn` on any of `client.core.launcher_window`, `server.core.launcher_window` and `tavern_shared.addon_manager_window` already in `sys.modules`, and guard against adding a duplicate button. This is the fix [Open Folders](https://github.com/Nyx12012/-Client-Addon-OpenFolders) 1.0.1 shipped.

**Check.** Test with the user's real enabled set plus a probe addon that sorts first and imports `launcher_window` at load. Your button must still appear exactly once.

### Anchoring by object or attribute breaks; anchoring by text breaks only on a rename

**Cause.** Widget objects and internal attribute names are not part of any contract and change between releases. The visible button text is the only stable handle, and even that can be renamed upstream.

**Rule.** Find the anchor by text in three tiers: the exact label, then any `Button` whose text, squashed to lowercase letters and digits, contains `tavernkeeper`, then a quiet no-op. Never match a `Label`. Carry a `seen` set through the tree walk. Wrap the whole injection in `try/except Exception: pass` so the feature behind the button keeps working when the anchor is gone. The reverse rule applies to anyone reskinning the launcher: move buttons between rows if you must, never rename them, because addons find them by text.

**Check.** Rename the anchor in a scratch copy and confirm the launcher starts cleanly with your button absent.

### A fifth main-window button clips or locks the window size

**Cause.** `ClientLauncher.__init__` sets `fit_w = max(540, winfo_reqwidth())` after `update_idletasks()`, and `after_idle` callbacks run inside that call. A button injected through the `_btn` wrap and `after_idle` lands before the measurement and fits. One injected later is clipped with no way to scroll to it, because the geometry is then set explicitly. The measured width also becomes `minsize(fit_w, fit_h)`. Measured with real fonts: the stock row is 656 px; [Launcher Themes](https://github.com/Nyx12012/-Client-Addon-Launcher-Themes) adds 88, [Playtime Tracker](https://github.com/Nyx12012/-Client-Launcher-Addon-Playtime-Tracker) 91 and [Field Guide](https://github.com/Nyx12012/-Client-Addon-Field-Guide) 105, and a fourth addon button of 131 px brings the row to 1071 px, and the window settles at 1111 px, about one button short of a 1280 px display.

**Rule.** Inject inside the first `after_idle`, and plan a second row or an overflow menu before a fifth button. When two addons both inject after the same anchor, a double `after_idle` makes placement independent of load order ([Modpacks](https://github.com/Nyx12012/-Client-Addon-Modpacks) uses this to land after [Toggle Mods](https://github.com/Nyx12012/-Client-Addon-ToggleMods)).

**Check.** Run with every main-window addon the user has and confirm the window still fits the smallest display you support.

### The server launcher window hides its bottom row

**Cause.** The stock Server window on 1.8.4 and later is 39 px too short and hides its whole bottom row. It is an upstream bug, present with no addon installed. Whether 1.8.6 fixed it has not been checked.

**Rule.** Do not assume a bottom-row button you added is visible. In tests, resize the window before checking it.

## Launch hooks

### Phantom sessions from the wrong launch seam

**Cause.** Two seams look right and are not. `ClientLauncher._do_launch` has six early-return failure paths (no exe, bad username, a password-needed retry, not whitelisted, cannot reach the server and falling back to headless), so a wrapper records a launch that never happened. `register_post_auth_hook` is skipped by `_do_launch` for localhost and never called by `_do_launch_headless`.

**Rule.** The `subprocess.Popen` calls at the ends of `_do_launch` and `_do_launch_headless`, and on 1.8.5 the one in `_do_launch_menu`, are the only ones in `client/core/launcher_window.py`. Replace that module's `subprocess` name with a proxy that calls the real `Popen` and reports the argv and the process object. You then see every game launch and nothing else, `proc.poll()` is an exact end signal, and the argv carries `/dev_server_ip` (already resolved), `/dev_server_port` and `/vrmode` or `/fly`. To veto a launch rather than observe it, subclass `subprocess.Popen` globally with a guard attribute so it is never wrapped twice, as [Modpacks](https://github.com/Nyx12012/-Client-Addon-Modpacks) does. On the 1.8.6 line, `register_launch_hook(key, before, after)` and `launcher.spawn_game(...)` give a supported seam, and a post-auth hook that takes an `is_local` argument also runs for localhost (an old two-argument hook is still skipped there).

**Check.** Point the game path at a `.bat` that records its arguments, then try each failure path (wrong password, unreachable host). None may produce a session.

### Reading `sys.argv` and the updater

**Cause.** The launcher reads no command-line arguments except the updater's own finish flag, and the updater relaunches with `Popen([old_exe])`, dropping every flag on the run that applies an update. Steam appends the game path to the argument list. There is no single-instance guard, so a second launch starts a second game.

**Rule.** An addon that adds flags parses `sys.argv` itself, ignores anything it does not know, and tolerates flags vanishing on an update run.

## Console and data traps

### Every targeted command aims at a player called "Online" or "No"

**Cause.** The stock player picker adopts the first token of the `player list` reply. A server that answers with prose, such as `Online (2): a, b` or `No players online.`, makes the picker adopt `Online` or `No`, and every targeted command silently aims at a player who does not exist. A rebuild with nobody online then produces one silent no-op spawn per item, which is easy to misread as spawn string rot.

**Rule.** Treat an unknown reply shape as unknown, never guess. Stop when nobody is online, and log the server's actual reply on any spawn failure. `player list-detailed` returns a JSON roster and is the better source when the server supports it.

**Check.** Against a fake console that answers `No players online.`, a rebuild must send exactly one `player list` and zero spawns.

### Old spawn files "did not spawn" (spawn string version rot)

**Cause.** A spawn string is `<prefabHash>,<size>,<uint>,<uint>,...|<componentVersionTable>`. The decoder splits on `|`, and if the table is missing it falls back to `SavingSystem.LatestChunkVersioning`, reading old bytes with today's component layouts. When a component's layout has changed since capture, decoding throws, and `SpawnFromString` catches the exception and returns null. The only trace is in the server log. Older tooling ([attprefabulator](https://github.com/edencomputing/attprefabulator)) deliberately discarded the table with `ResultString.split('|',1)[0]`, so every file it saved is exposed. Freshly captured strings carry the live table and are immune.

**Rule.** Never strip the `|` tail when you save a string. Log the server's reply for every spawn so a failure is visible. To recover an old file, rebuild the version table with [att-string-transcoder](https://github.com/mdingena/att-string-transcoder), or spawn one current copy of the same hash, take its string with `select tostring` or `blueprint string <id>`, and graft the old transform onto it. More on the format on Save strings (see `systems/save-strings.md`).

**Check.** Rebuild a file captured on an older game version and read the server log for a null spawn.

### The log tailer hands you the previous session first

**Cause.** `tavern_shared.log_tailer.GameLogTailer(path, on_line, on_status)` replays the last 50 or so existing rows of the client log through `on_line` before it calls `on_status("watching")`. Those rows belong to the previous game session. Anything that derives live state from them ("who is here", "has the world started") reports stale data as live. A stub tailer that just calls the callbacks in order never reproduces this; it was found only with the real tailer against a real multi-session log.

**Rule.** Ignore every line until the status arrives:

```python
def _on_status(self, status):
    if status == "watching":
        self._watching = True

def _on_line(self, ts, level, logger, message):
    if not self._watching:
        return
```

**Check.** Start the tailer on a log that already holds a finished session. Nothing from that session may reach your live state.

### Extra fields in the shared macro file vanish

**Cause.** The stock [Macros (stock)](https://github.com/ModdingTavern/TavernLauncher) tab's `_normalize_macros()` strips every macro to `{name, commands}` on its next save, destroying any extra key another addon wrote into `tavern_macros.json`. Stock also holds the whole library in `window._macros` and writes that copy back wholesale.

**Rule.** Keep your own per-macro data in a sidecar file keyed by macro name. Anything you write into the shared file must be a fixed point of the stock normaliser; test that against a verbatim copy of it. Never `import addons.macros.client` to reach the stock tab, because that loads an addon the user may have disabled; use `sys.modules.get("addons.macros.client")` and touch it only if it is already loaded.

### Two addons with the same tab key

**Cause.** `OrderableRegistry.register()` appends and `ordered_items()` builds a dict, so the last registration wins. If the key is in the user's saved tab order, the first addon's tab silently disappears. An addon and a fork of it that keep the same key must never be installed together.

**Rule.** Pick a key no other addon uses, and say in a fork's README that it replaces the original.

### State files corrupted on a crash

**Cause.** Opening a state file in `"w"` mode truncates it first; a crash between truncate and write leaves it empty. Separately, `os.replace()` fails with WinError 5 while another process holds the target open.

**Rule.** Write a `.tmp` file and `os.replace()` it over the target, or use an append-only log. Keep your files under `%APPDATA%\TheModdingTavern\` (via `tavern_shared.paths._tavern_data_dir()`), and never write into another addon's file or the launcher's config. An AST check in the suite can walk every `open()` with a `w`, `a` or `x` mode and assert the target is the temp name.

### Keying data on the wrong server identity

**Cause.** `config._safe_part()` strips dots, so `10.0.0.5` and `100.0.5` produce the same key. Client token files are keyed by the resolved address, so `127.0.0.1`, a LAN address and a public address are three different identities for the same server.

**Rule.** Key per-server data on the lowercased host as typed plus `:port` when the port is not the default. The "current server" is `cfg["last_ip"]` plus `cfg["last_port"]` in `tavern_launcher.json`; blank means localhost.

## Windows and testing traps

### `os.kill(pid, 0)` terminates the process

**Cause.** On Windows, signal 0 is not a liveness probe: it kills the target.

**Rule.** Use `OpenProcess(SYNCHRONIZE)` and `WaitForSingleObject(handle, 0)` through `ctypes`. Windows reuses PIDs, so match the creation time as well (`GetProcessTimes`) when you re-adopt a process across a launcher restart.

### A hidden launcher appears on the desktop anyway

**Cause.** From 1.8.4, `attach_help_tab` creates a separate override-redirect `HelpTab` toplevel titled like the launcher. Hiding the root does not hide it, and Tk's `state()` on the root cannot see other toplevels.

**Rule.** Defer every window's show while hidden, not just the root's. To check, test `IsWindowVisible(GetParent(winfo_id()))` through Win32 over every toplevel. [Auto Join](https://github.com/Nyx12012/-Client-Launcher-Addon-Auto-Join-Steam-Launch-Support) holds the help tab for its `--hide` flag.

### A self-restarting onefile exe dies silently

**Cause.** A PyInstaller onefile exe that relaunches itself starts a copy that reuses the old `_MEI` temp folder, which is deleted as the old process exits.

**Rule.** Set `PYINSTALLER_RESET_ENVIRONMENT=1` before the relaunch.

### Tests that touch the user's real data

**Cause.** `%APPDATA%\TheModdingTavern\` holds the real `users.json`, identity tokens and console token files (`console_token.txt`, and `console_tokens.json` for named tokens: a test of a tokens window writes the real file unless the folder is sandboxed, so back it up and restore it). The client game-log path uses `expanduser`, and the launcher's pre-join archive moves the real `unity-log.csv`. The server launcher auto-archives the real game log at startup.

**Rule.** Point both `APPDATA` and `USERPROFILE` at a scratch folder for every test, stub `should_auto_archive`, and never start the server launcher's exe or `ServerLauncher` unstubbed in a test. Any tool that connects to `127.0.0.1:1760` with the real console token also reaches any other local server using that token.

### A stub that accepts more than the real API

**Cause.** The `after=` keyword on `register_tab` is accepted by 1.8.4 and later and is a `TypeError` at import on 1.8.3, so the tab never appears. A permissive stub let that pass offline. Reverse engineering the packed exe produced the same wrong answer.

**Rule.** Call `register_tab(key, label, build_fn)` with exactly three positional arguments. Make stubs mirror the real signatures exactly. Before handing an addon over, run the real-module import probe: clone the launcher, set `APPDATA` to a temp folder, put the clone on `sys.path`, import `tavern_shared.theme`, `tavern_shared.window_chrome`, `tavern_shared.paths` and `client.core.tavernkeeper.registry` for real, then load your addon. The stronger variant copies the addon into the clone's `addons/` and imports `addons.<name>.client`, the loader's own path. Read the open source, not the packed exe. See Offline check suites (see `testing/offline-suites.md`).

An addon that wants `after=` where it exists and must still load on 1.8.3 can drop any keyword the installed function does not take: check each one against `inspect.signature(register_tab).parameters` before the call. This was proposed in research for a shared compatibility module and is not part of any launcher release.


---

# Addon catalogue

File: `launcher/addon-catalogue.md`

The public launcher addons and upstream launcher work, with what each does, the hook it uses and how far it is proven.

This page lists the public [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) addons, the work contributed upstream and the third-party addons studied closely, with what each does, the hook it uses and how far it was proven. It is a reference: the mechanisms are explained in Writing a launcher addon (see `launcher/writing-addons.md`) and the failures in Addon traps (see `launcher/addon-traps.md`). Each addon also has a catalog page reached through its name.

Status words follow the rest of the handbook: "verified live" means it ran in a real launcher against a real game or server, "verified on a local test server" means it ran against a server on the same machine, "built, not run" means it passed its offline checks but nobody has used it live, and "research only" means it was designed and never built. The check counts are the size of each addon's own offline suite.

## How the addons divide up

Addons sit on one of four surfaces, and the choice decides most of the design.

| Surface | Hook | Needs a console connection | Addons here |
|---|---|---|---|
| [TavernKeeper](https://github.com/ModdingTavern/TavernLauncher) tab | `register_tab(key, label, build_fn)` | yes | [Prefab Loader](https://github.com/Nyx12012/Prefab-Loader), [Macros (stock)](https://github.com/ModdingTavern/TavernLauncher) |
| Client main window | `_btn` wrap and text anchor; `register_main_button` on 1.8.6 | no | [Playtime Tracker](https://github.com/Nyx12012/-Client-Launcher-Addon-Playtime-Tracker), [Field Guide](https://github.com/Nyx12012/-Client-Addon-Field-Guide), [Open Folders](https://github.com/Nyx12012/-Client-Addon-OpenFolders), [Toggle Mods](https://github.com/Nyx12012/-Client-Addon-ToggleMods), [Modpacks](https://github.com/Nyx12012/-Client-Addon-Modpacks), [Launcher Themes](https://github.com/Nyx12012/-Client-Addon-Launcher-Themes) |
| Launch path | `subprocess` proxy or global `Popen` subclass; `register_launch_hook` on 1.8.6 | no | [Playtime Tracker](https://github.com/Nyx12012/-Client-Launcher-Addon-Playtime-Tracker), [Modpacks](https://github.com/Nyx12012/-Client-Addon-Modpacks), [Auto Join](https://github.com/Nyx12012/-Client-Launcher-Addon-Auto-Join-Steam-Launch-Support) |
| [Server launcher](https://github.com/ModdingTavern/TavernLauncher) | `register_header_button`, `register_auth_handler` | own socket | [Tokens window](https://github.com/ModdingTavern/TavernLauncher) |

The [TavernKeeper](https://github.com/ModdingTavern/TavernLauncher) window cannot be opened without a running server, an address and a console token, so anything a player uses without admin rights belongs on the main window.

## Mod management

### Open Folders

[Open Folders](https://github.com/Nyx12012/-Client-Addon-OpenFolders) 1.2.0 adds three buttons: a Mods Folder button after Mods, an Addons Folder button on the bottom row, and an Open Addons Folder button under Save in the Addons window. Folders open with `os.startfile`. The Mods Folder button opens the `Mods` folder next to the game exe set in the launcher. The two addons buttons always point at the folder of the launcher that is running, read from `sys.modules["client.core.addon_loader"]` (or the server one), never from a guess. Works in both the client and the server launcher.

How: a `_btn` wrap that matches the exact stock button text, then `after_idle` packing with `after=anchor`. Version 1.0.1 fixed the load-order trap: it also wraps `_btn` in `client.core.launcher_window`, `server.core.launcher_window` and `tavern_shared.addon_manager_window` when another addon has already imported them, and guards against duplicate buttons. Tested on launchers 1.8.3 to 1.8.5 with 23 offline checks; the server window's bottom row needs a resize in tests because the stock window is 39 px short. Public release (tag `V1.2.0`).

### Toggle Mods

[Toggle Mods](https://github.com/Nyx12012/-Client-Addon-ToggleMods) 1.0.0 opens a window that lists every `Mods\*.dll` and every mod subfolder that carries a manifest, plus the same in a sibling `Mods-disabled\` folder. Apply moves files with `os.rename` and never overwrites; the change takes effect at the next game start. Config `.txt` files and folders that are not mods are never moved, mod folders whose names start with `~` or `.` are skipped, and a mod present in both folders shows as a locked red row. A move that fails because the game holds the file open is reported in red and that mod stays where it was; the other changes still apply.

Why a sibling folder and not `Mods\Disabled\`: [MelonLoader](https://github.com/LavaGang/MelonLoader) scans subfolders that contain a `manifest.json`, so a disabled folder inside `Mods` can still load. The button packs after Mods Folder when [Open Folders](https://github.com/Nyx12012/-Client-Addon-OpenFolders) is present, else after Mods, so order comes out right whichever idle callback runs first. One bug worth knowing: the locked rows showed unticked until their `BooleanVar` was kept referenced. 31 offline checks; a real 1.8.4 exe round trip (off, then on) verified. Public release (tag `V1.0.0`).

### Modpacks

[Modpacks](https://github.com/Nyx12012/-Client-Addon-Modpacks) 1.3.0 keeps mods in named packs under `<GAME_DIR>\Modpacks\<name>\` with a `pack.json`, and turns each pack Off, On everywhere, or On these servers. Several packs can be on at once. At every game launch it copies the mods of each pack that is on for that server into `Mods`, and removes the copies it placed earlier that are no longer wanted. Packs can be exported and imported as zips, can update from a link, and the launch dialog says when the same mod is present twice.

How: a global `subprocess.Popen` subclass applies packs before the game starts and can veto the launch; a ledger of path plus SHA-256 means only files the addon placed are ever removed. Offline suite 978 checks. Public release (tag `V1.3.0`); live evidence is a community server owner's use of 1.3.0. The design, the rules and a research-only idea (never built) for servers that announce their mods are on Modpacks and profiles (see `launcher/modpacks.md`).

## Joining and launching

### Auto Join

[Auto Join](https://github.com/Nyx12012/-Client-Launcher-Addon-Auto-Join-Steam-Launch-Support) 1.2.0 (its own release is the `autojoin` folder; the stock 1.8.4 and 1.8.5 client zips carry it as `Steam&Args`) adds command-line flags so Steam's Play button can go straight into a server:

- `--join-last` joins the last server used.
- `--join host:port` joins a given server; the port defaults to 1757.
- `--home` opens the game's main menu with headless tokens and no join arguments.
- `--hide` keeps the launcher hidden and closes it with the game.

A Steam Launch Options button in the Community browser shows copyable lines. In ATT's own Steam launch options, `"<launcher exe>" <flags> %command%` makes Steam start the launcher instead of the game (the launcher ignores the appended game path); a non-Steam shortcut per server also works, and "Include in VR Library" launches it from the SteamVR dashboard. Steam does not bounce a launcher-started game, because the game's `SteamManager.RestartAppIfNecessary(589030)` is reached only from `AchievementManager.Awake` and those games log no "Initializing Steam". A launcher left hidden and running keeps Steam showing Stop, which is why `--hide` exits with the game.

How: a one-shot wrap of `tkinter.Tk.mainloop` that fires for `ClientLauncher`; a wrap of `CommunityBrowser._build` for the button; then the real Join button is pressed with `_action_btn.invoke()` about 700 ms later, so password prompts, whitelist checks, the headless fallback and asset sync all still run. `--hide` wraps `window_chrome._finish_dark_window` (bound by `launcher_window` at its own import, after addons load), holds every window's show including the separate help tab toplevel, wraps `messagebox` and `simpledialog`, polls the game with `WaitForSingleObject` every 2 s, and reveals the launcher if no game appears within 20 s. The launcher does not remember whether the last server was headless (`_selected_kind` is not saved), so an auto join to a headless server first tries the 1762 handshake, waits out its 8 second timeout, and then joins through `_try_headless_fallback`.

Rejected on purpose: a `.bat` that starts the game with saved tokens. It would run, but the file holds the player's account for that server, so sharing it hands the account over, and it skips the 1762 handshake, so a password, whitelist or wipe change becomes a silent loading-screen loop. Writing Steam's `shortcuts.vdf` and a `tavern://` protocol handler were left out of version 1.

Proof: 1.0.0 (`--join`, `--join-last`, a bare `--join` refused) verified live through Steam. `--hide` and `--home` were built later and have offline suites only (424 checks across builds and the exe), so they are built, not run. Needs launcher 1.8.3 or later. Public release.

### Main Menu launch button

The [TavernEssentials launcher bundle](https://github.com/ModdingTavern/TavernLauncher) includes a `mainmenu` addon that launches the game to its main menu, where [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) draws its server boards. The stock 1.8.4 and 1.8.5 client zips also ship it in `addons\mainmenu`. On the 1.8.6 line the client loader lists `mainmenu` as built in. Its failures log as `Menu launch failed:` from its own catch, not the launcher's `Launch failed:`, which matters when you grep for launch errors. Public source.

## Player tools

### Playtime Tracker

[Playtime Tracker](https://github.com/Nyx12012/-Client-Launcher-Addon-Playtime-Tracker) 1.0.0 records real play sessions with no clicks: server, start, duration, time actually in a joined world, and "players seen". A Playtime button beside the [TavernKeeper](https://github.com/ModdingTavern/TavernLauncher) button opens a last-14-days chart, a per-server breakdown, streaks, the longest session and CSV export. It was the first main-window addon and established the `_btn` wrap pattern.

How:

- It proxies `client.core.launcher_window.subprocess`, so it sees exactly the game launches and holds the real `Popen` object; the end of a session is an exact `proc.poll()`.
- Sessions are written start first to an append-only `playtime_sessions.jsonl` (`start`, `mark`, `end` rows folded on read), with progress flushed every few minutes, so nothing depends on a clean shutdown.
- On the next launcher start an open record is reconciled: if the game process is still alive (matched by PID and creation time from `GetProcessTimes`, since Windows reuses PIDs) the session continues; if not, `unity-log.csv` is scanned backward for the last session-end marker; if the log is gone, the file's modified time is the last fallback. Each row records which path produced it: `exit`, `reconciled-log`, `reconciled-mtime` or `reconciled-unknown`.
- In-world time comes from the session quartet in the client log: `Creating JoinedServerGameMode for server <n>`, `Mode 'JoinedServerGameMode' started.`, `Stopping current game mode: JoinedServerGameMode`, `Application Quit`.
- Players are named only from two prefix-anchored log shapes, `[Player (NAME:ID)] linked to player character N - VR Player Character New(Clone)` and `[PlayerStates] (NAME:ID) activated state: ...`. A bare `(name:id)` match records the word "Chunk" as a player.

The log has no named leave line (only `Destroying connection to player: Unknown Player`), so "time played with X" does not exist in the data and the addon never prints it. "Players seen" is proximity, not a server roster, and the labels say so ("launcher-observed time"). The tailer's replay of the previous session is gated on the `watching` status. 175 offline checks; verified live in daily use. Public.

### Field Guide

[Field Guide](https://github.com/Nyx12012/-Client-Addon-Field-Guide) 2.1.0 is an offline reference book that starts empty and reads packs: one JSON file each, or a bundle of packs. It offers pages, `[[link]]` navigation, tags, `#tag` search, sortable embedded tables, per-server scoping (it reads the launcher's current server from `last_ip` and `last_port`), and a Packs window to switch packs on and off, export, remove (to a `removed` folder), start a new pack and keep personal notes. The button sits beside the [TavernKeeper](https://github.com/ModdingTavern/TavernLauncher) button.

Pack format 2 carries `format`, `format_version`, `id`, `title`, `category`, `version`, `author`, `license`, `verified_against`, `verified_on`, `servers`, `home`, and pages with `chapter` and sections that may hold a `table` of `columns`, `rows` and a `note`. Importing a pack whose `id` is already installed replaces the installed copy.

How it stays safe with user files: `pack.py` imports no Tk; `json.loads` is the only reader, and the suite greps the source for `eval(`, `exec(`, `pickle`, `marshal`, `__import__`, `subprocess`, `importlib.import_module` and `yaml`; a malformed pack becomes an explanation, never a traceback (bad JSON, wrong top-level types, a 400-deep nesting bomb caught as `RecursionError`, a 5000-page cap, an 8 MB size check before reading, non-UTF-8 bytes); documents round-trip exactly so unknown keys survive; the navigation list fills in slices of 200 rows per `after()` tick. State lives in `%APPDATA%\TheModdingTavern\fieldguide\`. Measure text with `tk.call("font", "measure", ...)`, because `tkinter.font` is not in the frozen exe.

Suite 549 checks at 2.1.0, plus a real-launcher probe. Public release (tag `V2.1.0`); it ships with no packs.

### Macros (stock) and scheduling on top of it

[Macros (stock)](https://github.com/ModdingTavern/TavernLauncher) is the only example addon that ships as source with the launcher: a [TavernKeeper](https://github.com/ModdingTavern/TavernLauncher) tab of saved console macros stored in `tavern_macros.json`. Its source registers its tab positionally. The 1.8.3 client zip shipped a copy that still passed `after="admin"`, which is a `TypeError` on that version, so copy its idioms and not its registration call, and do not assume a shipped zip matches source.

A tab that adds triggers to these macros (run one once on connect, repeat one every N minutes while connected) can share the stock library instead of copying it. Leave macro bodies in `tavern_macros.json`, so a macro written in the stock tab is schedulable at once, and keep triggers in a sidecar file of your own keyed by macro name, because the stock `_normalize_macros()` strips extra keys. Re-read the body from disk before every fire. Watch the rising edge of `window._connected` with a 1 Hz poll. Run one macro at a time with a bounded queue, drop a macro that comes due while it is still running, and re-check the connection at every step. Imported macro packs should arrive disarmed, so opening a file never starts commands firing at a server. Reach the stock tab only through `sys.modules.get("addons.macros.client")`.

### Prefab Loader

[Prefab Loader](https://github.com/Nyx12012/Prefab-Loader) 1.2.0 saves and rebuilds groups of objects with their positions and rotations: Open, Capture Nearby, Save Collection, rebuild at the original coordinates or anchored to a player with an XYZ offset, then Move, Turn (in world space), Snap to Ground, Delete All and Untrack on the tracked group. It reads [attprefabulator](https://github.com/edencomputing/attprefabulator) files (`{header, prefabs[]}`), the stock flat `[{name, string}]` list and its own rows, and writes a flat list with extra `position` and `rotation` keys so stock Save & Load can still open the file.

How it talks to the console:

- Capture Nearby: `select find <player> <distance>`, then per id `select <id>`, `select get` (position, rotation, prefab hash, parent; it takes an optional id and reads without selecting) and `select tostring`. It skips anything with `ChunkingParent != 0` (docked children ride inside the parent's string) and prefab hashes 0 (Respawn Point), 37940 (Discovery Landmark) and 49582 (VR Player Character New).
- Rebuild: `spawn string <target> <string>`, `select rotate exact <x> <y> <z>`, `select move exact <x> <y> <z>`. `spawn string` is used because it sets `Selection.Current`, so the two follow-ups need no id tracking. Ids come free out of the `spawn string` reply.
- Turn: `select rotate yaw` is object-local (a right multiply), wrong for tilted items. The addon computes the world rotation as a left multiply in its own quaternion code and sends `select rotate exact`. Unity composes `Quaternion.Euler(x, y, z)` as Ry, then Rx, then Rz, and the identity `Qy(t) * Euler(a, b, c) = Euler(a, b + t, c)` is used as a unit test of the whole stack. Positions rotate about the pivot with `x' = cx + dx*cos(t) + dz*sin(t)`, `z' = cz - dx*sin(t) + dz*cos(t)`.
- Move uses `select move <direction> <amount>`, which is a plain world-axis add. Scale is baked into the string, so there is no scale command and none is needed.

Cost per item: Delete, Move and Snap take 2 console calls, Rebuild 3, Turn 4 (one extra `select get` refresh so a stale pivot cannot send the group somewhere wrong). One shared step walker, `_run_steps(window, label, items, action, done)`, drives every group operation, so Stop and the progress counter work everywhere and an interrupted run stays tracked. It never fires `select destroy` on a selection it could not confirm, since `select destroy` acts on whatever `Selection.Current` holds. Rebuilding twice adds to the tracked group, so use Untrack first to protect an earlier build. 154 offline checks; verified live; public. On the 1.8.6 line it is built into [TavernKeeper](https://github.com/ModdingTavern/TavernLauncher) as the Prefabs tab (key `saveload`), and the loader skips an installed `addons/prefabloader` and logs why.

A server whose `player list` answers in prose (`Online (2): a, b`, `No players online.`) breaks the stock player picker, which adopts `Online` or `No` as a player name. A tolerant parser, a list of bad tokens (`online`, `no`), a hard stop when nobody is online and the server's reply logged on every spawn failure handle it; see Addon traps (see `launcher/addon-traps.md`). When an upstream cleanup removes a workaround your server still needs, keep an explicit fork that re-applies only the difference, and give it a tab key of its own or say that it replaces the original.

### Launcher Themes

[Launcher Themes](https://github.com/Nyx12012/-Client-Addon-Launcher-Themes) 0.3.1 (published as [Tavern Themes](https://github.com/Nyx12012/-Client-Addon-Launcher-Themes)) reskins the whole launcher with four presets and a custom palette stored in `launcher_theme.json`, switching live. It rewrites the `tavern_shared.theme` constants at load, sweeps the widget tree, re-issues named ttk styles, runs a slow repeating sweep for dialogs that appear later, remaps colour literals at call sites by value as pseudo-roles (with a `SEEN` map of every value each role has held), and injects its button by text through the `_btn` wrap. It also registers a [TavernKeeper](https://github.com/ModdingTavern/TavernLauncher) tab, `register_tab("launchertheme", "Themes", ...)`.

The widget sweep is where the Tkhtml `cget` segfault was found, and the fix (only `cget` keys in `widget.keys()`) came from here. Recolouring by sweeping widgets fights the launcher instead of working with it, so some surfaces (canvases drawn by code, dialogs between sweeps) can lag behind a preset change. It is a public release with that limit. 53 offline checks.

## Admin tools

### TavernKeeper overhaul

The [TavernKeeper](https://github.com/ModdingTavern/TavernLauncher) admin window was reworked and merged into upstream on the 1.8.6 line. It split the old single window file into mixins (`connection.py` and `tabs/` for spawn, select, move, settings, saveload and admin), added `window.api` with a `Result` type (and a `WsConsoleClient.request` that tells a timeout from an error), a console drawer, a player sidebar that polls `player list-detailed` every 10 s, red buttons that confirm, an error card for a tab whose build raises, and a scrolling `TabBar`. Tabs became Players (key `admin`), World and Server (key `settings`), Build (key `spawn`) and Prefabs (key `saveload`), so saved tab orders still apply. Stop became `save now` then `quit`, waiting up to 60 s; a hard kill lost spawned items that `quit` kept. Kick and Ban uses `player kick <account id>` with a roster check, because `player ban` is "Command not found" on current servers.

The same line added the addon hooks: `register_launch_hook(key, before, after)` and `launcher.spawn_game(kind, argv, host, port, label)`; `register_main_button(key, label, command, after=)` and `register_launcher_action(..., after=, row=)`; `register_app_ready(fn)` on both launchers, where `fn(launcher)` runs once the window is built; `command=` on server header buttons; and visible load results in the Addons window. Old hacks keep working because the rule was to only add, never rename a button text, row or method they rely on. Each step was verified on a local test server with a real set of six addons installed. Public, merged upstream on the 1.8.6 line.

### Tokens window

[Tokens window](https://github.com/ModdingTavern/TavernLauncher) is a server launcher window (`server/core/tokens_window.py`) for creating and editing named console tokens with chosen permissions, a feature of the [TavernLib](https://github.com/ModdingTavern/TavernLib) overhaul. That overhaul (security fixes and named console tokens) is merged on the 1.8.6 branch of the public repository and is not yet in a release, so the window says which [TavernLib](https://github.com/ModdingTavern/TavernLib) it needs. It builds the command tree from `help modules` (PascalCase JSON) and hides `token` and `repeat`, client-only commands, commands not allowed remotely, and permission-gated commands outside the named roles; token JSON fields are snake_case. It runs the console on a worker thread with a queue polled by Tk. Enforcement of a token's permissions has to live in [TavernLib](https://github.com/ModdingTavern/TavernLib) on the server, never in the window. Verified on a local test server. Public source, no release.

### Live console autocomplete

Both launcher consoles build autocomplete from a hardcoded `tavern_shared/console_commands.py` of 294 entries, so commands that a server's mods add never complete. The fix is to lay the server's own `help modules` tree over the hardcoded list once the console connects, and to say in the console how many commands came from the server. Built, not run.

## Launcher forks and third-party addons

### Reskinning the launcher as a fork

A reskinned build of the launcher can sit beside the stock exe and share its addons and settings, as long as it keeps its own settings in a file of its own. Make every `_btn` return a `tk.Button` subclass so addons that wrap `_btn` keep working, and load fonts privately from the launcher's own folder. The lessons:

- Addons anchor by button text, so buttons may move between rows but must never be renamed.
- A Tk subclass must not use `_options` or `_name` as attribute names.
- A onefile exe that restarts itself needs `PYINSTALLER_RESET_ENVIRONMENT=1`.
- The fork's self-updater must not run as is: it would replace the fork's exe with the stock one. Let it only log.

### TavernModels (custom models)

Launcher 1.8.4 shipped `addons/custom_models`, TavernModels by Teeny, with both a client and a server half. It depends on a DLL in the launcher's `Patch` folder. Its internals are not covered here; see What a server can and cannot add (see `systems/custom-content-limits.md`) for the limits any custom-model route runs into.

## Building blocks for other addons

These are research only: launcher facts and design limits found while planning addons, not tested in a built addon.

- A server status window (saved and recent servers with live up or down, `players n/limit`, lock, whitelist and latency) needs no console. `client.core.auth.ping_server(host)` returns `(info, latency_ms)`, and the saved list comes from `saved_servers` and `recent_servers` in `tavern_launcher.json`. Run pings on a worker thread with strict timeouts and an interval floor.
- A shared compatibility module vendored into each addon (safe tab registration, a main-window button helper, error reporting, a launcher version check) is mostly unnecessary on the 1.8.6 line, whose hooks cover the same ground.
- A capability manifest cannot make an addon safe: an addon is in-process Python and cannot be sandboxed.


---

# Modpacks and profiles

File: `launcher/modpacks.md`

Switching sets of mods, and the rule that a server only adds mods.

Players on community servers end up with mods that suit one server and break or clutter another. This page is the case study of [Modpacks](https://github.com/Nyx12012/-Client-Addon-Modpacks), the [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) addon we built to switch sets of mods per server: the research behind it, the design rules, how the apply engine works, what went wrong in testing, and, as a research-only idea for any launcher, how servers could announce the mods they need. For simply turning single mods on and off, [Toggle Mods](https://github.com/Nyx12012/-Client-Addon-ToggleMods) is the smaller tool; both are listed in the Addon catalogue (see `launcher/addon-catalogue.md`).

Status: version 1.3.0 is a public release, verified live by a community server's players using it.

## What the loader allows

Everything here follows from how [MelonLoader](https://github.com/LavaGang/MelonLoader) 0.7.3 loads mods on this game.

- It loads each mod once at startup with `Assembly.LoadFrom`, which keeps the files open. A mod set can only change while the game is closed. Switching sets from the in-game main menu would need a "restart and join".
- `MelonLoader\Latest.log` lists every loaded mod's file, SHA-256, name, version and author. It is the ground truth for what actually loaded, and the addon's own reader was proven against it.
- `--no-mods` disables [MelonLoader](https://github.com/LavaGang/MelonLoader) entirely: no [TavernLib](https://github.com/ModdingTavern/TavernLib) and no launcher joins. A "vanilla" profile on a community server therefore still means the launcher's own mods.
- `--melonloader.basedir` exists in the 0.7.3 bootstrap and relocates the whole root, `Plugins\` included, so each profile would need a full `MelonLoader\` folder that goes stale whenever [TavernLib](https://github.com/ModdingTavern/TavernLib) updates. A missing basedir also falls back silently to the game folder. It was tried as a spike only and rejected.
- Do not hide disabled mods in a `Mods\Disabled\` subfolder: [MelonLoader](https://github.com/LavaGang/MelonLoader) scans subfolders that carry a `manifest.json`. A sibling `Mods-disabled\` folder is safe.

So the only reliable way to switch sets is to change the files in `Mods\` before the game starts. That is what the addon does.

## Design rules

These were fixed before any code was written, and they still hold.

> **Rule: A server can only add mods**
>
> A server may say which mods it needs. It can never remove a player's own mods, client-only ones included, and there is no "forbidden" list. A server that wants to ban a mod refuses the player server-side. This keeps a player's setup theirs and stops a server from turning a launcher into a remote uninstaller.

> **Rule: A server never pushes code to a PC**
>
> The launcher may download a file a player agreed to from a list, check its hash and install it. It never runs or installs something because a server sent it. Prior art made the case: Factorio, Modrinth and Prism Launcher fetch a list plus hashes from a trusted host, while tModLoader lets the server push files and has had malware reports.

> **Rule: Only remove what you placed**
>
> The addon removes a file from `Mods\` only when its own ledger lists that path with a matching SHA-256. A mod the player dropped in by hand is never touched, whatever its name.

The research also settled a three-layer model:

1. Launcher mods: [MelonLoader](https://github.com/LavaGang/MelonLoader), [TavernLib](https://github.com/ModdingTavern/TavernLib), [CircuitsVoiceChat](https://github.com/CircuitLord/CircuitsVoiceChat) and [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials). They belong to the launcher, are installed by it, and are never moved or put in a pack.
2. The player's own named profiles, which only the player switches.
3. Server mods, copied in while the player is on that server.

An early server-side variant was also designed: one active pack, each file tagged Server, Client or Both (pre-filled from `.Client.` or `.Server.` in the file name) so a server-only mod is never copied to a client, a "make player zip" of the Client and Both files, and a save backup before a server switch. The choice for version 1 was a client launcher addon only, with no server-to-client talk, packs that stack, and quality from the start.

## The pack model

A pack is a folder `<GAME_DIR>\Modpacks\<name>\` holding the mod files and a `pack.json`. Each pack has one of three modes: Off, On everywhere, or On these servers (a list of servers). Several packs can be on at once. Loose files in `Mods\` that no pack placed are always on and never touched.

Some defaults that came out of testing:

- A new or newly made pack starts On everywhere; an imported pack starts Off.
- `*.Server.dll` files are unticked however they arrive, through an explicit `on` list in `pack.json`.
- Export keeps the per-file off ticks and drops the mode, the server list and any update link.
- A launcher mod found in a pack is noted and not copied.
- "Game running" counts only an `A Township Tale.exe` in the same folder; an unknown path is treated as running, so the addon errs on the safe side.

Pack operations in the engine: make a pack from loose files, unpack a pack back to loose files, add and delete files, export and import zips, and link a pack to an update list. Unpack releases the ledger row first and then moves the file, because a manual drag out of a pack would leave a ledger copy that the next launch would clean away. An identical ledger copy is released first and put back if the pack file is held open; a different, older ledger copy is discarded (deleted if a pack file holds its hash, otherwise sent to the Recycle Bin).

`delete_mods(targets)` returns `(deleted, notes, cleared, left)`: the pack file goes to the Recycle Bin, then the ledger copy in `Mods` too, unless the game is running or another pack holds the same hash. Every pack's `pack.json` keeps a `dropped` map of `{name: sha}`, and `pack_hashes` includes it, so a copy left behind by a running game is deleted (not just moved aside) at the next start.

## How a launch applies packs

The addon replaces `subprocess.Popen` globally with a subclass, guarded so it is never wrapped twice:

```python
class _Popen(subprocess.Popen):
    _modpacks = True
    def __init__(self, args, *rest, **kwargs):
        before_launch(args)
        super().__init__(args, *rest, **kwargs)
if not getattr(subprocess.Popen, "_modpacks", False):
    subprocess.Popen = _Popen
```

A subclass, rather than the module-level `subprocess` proxy that [Playtime Tracker](https://github.com/Nyx12012/-Client-Launcher-Addon-Playtime-Tracker) uses, because Modpacks must act before the game starts and must be able to refuse the launch by raising. `before_launch` reads the target server from the argv, works out the wanted set (every pack that is on everywhere or on for that server), copies those files into `Mods`, and removes the ledger copies that are no longer wanted.

One thread fact makes this safe: every game launch calls `Popen` on the Tk main thread. On 1.8.3 the join handler calls `_do_launch` or `_do_launch_headless` directly. On 1.8.4 and 1.8.5 the join goes to a worker thread for the log archive and comes back with `after(0, ...)` before launching. The community-list headless fallback runs inside `_do_launch`, and the main-menu launch is a button command. This was checked in 1.8.3, 1.8.4 and 1.8.5, and a local test server proves it for the official, headless and main-menu paths. Because of it, the conflict dialog below can be a real modal. Off the main thread the addon shows no dialog and refuses the launch, with the conflict text in the error it raises.

Removal is staged. A file to remove is first renamed to `X.dll.modpacks-old` on the same volume ([MelonLoader](https://github.com/LavaGang/MelonLoader) ignores anything that is not `.dll`), so a file held open fails the rename and nothing half-happens. Leftovers are cleaned on the next apply.

## Mods that are present twice

Version 1.3.0 came from a real report: a mod that was in a pack was also present loose under a different file name, which blocked the launch. The engine now classifies every problem as a `Conflict(str)` that keeps its text and adds `.kind` (`packs`, `loose`, `twice` or `unreadable`), `.packs` as `(pack, file)` pairs and `.loose` as a file list. A clash between packs on one name keeps that name out of the wanted set, so its loose copy is not flagged as well, and Run anyway then loads the loose one.

The dialog offers three choices:

- **Remove and play** removes the loose copies (`remove_loose()` takes only files in `plan.loose`, never a ledger copy, and never a launcher mod), then shows the dialog again without that button if anything is left.
- **Run anyway** launches once with the clashing files left out for this launch (`left_out(conflicts)` feeds `apply(..., leave_out=)`; `pack.json` is untouched). The log says `Modpacks: left out for this launch: X from P`.
- **Close** cancels, as before.

Loose removal stages every file as `X.dll.modpacks-hold` first; if any file is held open it is renamed back and the dialog says "Nothing was changed". Then the files go to the Recycle Bin (`Modpacks: X went to the Recycle Bin`). `clean_leftovers` puts a `.modpacks-hold` file back unless its name is now taken.

> **Note: Wording matters**
>
> The first 1.3.0 dialog said the mods "clash". Players read that as having to delete mods everywhere by hand. The released text says "Some mods are here twice. The game can only load one copy of each:" and "You don't need to delete anything yourself. Pick one:", with amber bullets and no red cross. Keep player-facing text free of "clash" and "conflict".

## Update links

A pack can be linked to an update list in the same shape a community mod-updater addon already uses: `{"files": [{"filename", "sha256", "url"}]}`, with optional `name` and `servers`. The rules:

- https only, and every file must be on the list's own host.
- Every file's SHA-256 is checked. Downloads are staged in `Modpacks\_downloads`, and nothing in the pack changes unless every file verifies. Local copies with a matching hash are reused.
- At launcher start, linked packs are checked on a worker thread and the player is asked before anything downloads.
- Files the player changed or added are never overwritten. Names the player deleted are recorded in `dropped` and skipped ("Removed by you, not downloaded").
- Superseded versions are recorded in `source.seen`, so apply deletes them instead of setting them aside.
- `source.preview(pack, found)` prints the prompt lines with each mod's current name and version, and `source.summary(found)` reports the result, in lines like `updated DyeingAPI 1.0.0 to 1.1.0, new ..., removed OldMod`.

A real community list of 25 files matched completely. An existing pack cannot be linked after the fact yet: unpack it, then create it again from the link.

> **Trap: An updater addon re-offers files you moved into a pack**
>
> **Cause.** A separate updater addon that writes straight into `Mods\` checks its own files at launcher start. If those files were moved into a pack, it sees them missing and offers them again as loose files. An identical copy is harmless; a newer version becomes a "here twice" case that blocks the launch.
>
> **Rule.** Leave files managed by another updater loose. Link a pack to the list instead, if you want the pack to own them.
>
> **Check.** After moving files, restart the launcher and confirm the other updater offers nothing.

## Reading mod identity from a DLL

The pack window shows each mod's name and version, read from the DLL's `MelonInfo` attribute by `melon.py` without loading the assembly. It was proven against `Latest.log`: every loaded mod matched by hash, and synthetic DLLs covered an integer constructor argument and an attribute defined in the same DLL. Two findings:

- A mod can call the seven-parameter `MelonInfo` constructor in a way that makes its author read as `beta` (for arguments like `(..., 4, 5, 6, "beta", "Cy")`). [MelonLoader](https://github.com/LavaGang/MelonLoader) shows the same, so the reader matches it rather than "fixing" it.
- The `MelonInfo` download link is empty on every real mod checked. It cannot be used to find updates.

## Testing it

An addon like this is worth checking with an offline suite in plain `py -3` against a scratch work folder and real launcher archives: the MelonInfo reader, the engine, each conflict path (run anyway, remove, a second conflict, a held file, a headless join, a main-menu launch), and the real launchers 1.8.3, 1.8.4 and 1.8.5 with a real enabled-addon set. Swap the recycle function for a scratch bin so tests never fill the real Recycle Bin. The apply engine and the conflict dialog were verified on a local test server against those three launchers. See Offline check suites (see `testing/offline-suites.md`) for the general approach.

The addon's button uses a double `after_idle` so it lands after [Toggle Mods](https://github.com/Nyx12012/-Client-Addon-ToggleMods) whatever the load order. A row of seven buttons (Patch, Mods, Mods Folder, Toggle, Modpacks, Check Mod Updates, Game Settings) fits at 747 px. The pack window is 920 px wide with a 370 px loose-files column.

## Releasing it

Releases follow the pattern in Packaging and releasing a mod (see `setup/packaging-and-release.md`): a repository with the README at the root, an MIT `LICENSE` at the root only, the addon folder `modpacks/`, a zip with `modpacks/` as its top folder and forward-slash paths, a `V<x.y.z>` tag, and a check that every published file equals the local folder. Install is: copy the folder into `addons\` beside the launcher exe, tick it in the Addons window, Save, restart. It supports client launchers 1.8.3 to 1.8.5.

If you correct a release in place rather than cutting a new version (moving the tag to the new commit and replacing the release zip), verify afterwards that the tag points at the new commit and the zip's digest equals a zip of the local folder.

## Idea: servers announcing their mods

This is research only and was never built; it is not a feature of [Modpacks](https://github.com/Nyx12012/-Client-Addon-Modpacks). The idea, sometimes called the Minecraft method: when a player joins, the server announces the mods it needs, and a launcher offers to make or update a pack for that server. What the research found:

- Transport: a new request type on the launcher's port 1762 auth service, added through `register_auth_handler` in a Python server addon, plus a C# [TavernLib](https://github.com/ModdingTavern/TavernLib) mod for servers that run in a container without the server launcher. [TavernLib](https://github.com/ModdingTavern/TavernLib)'s `AuthManager` answers an unknown 1762 payload with a log line and a close, which a client can read as "no list".
- The ping reply must not grow: the stock launcher reads it with a single `recv(4096)`.
- Trust: a file is "Verified" when its SHA-256 equals the `digest` GitHub publishes for the release asset. There is no central list; the player trusts a GitHub account once. Files hosted elsewhere are unverified and start unticked.
- Client halves come from the same release as the server half, or from a `ClientMods\` folder.
- Auto-update on join is off by default.
- GitHub's unauthenticated API allows 60 requests an hour, so cache by release and remember hashes already verified.
- Headless servers have no 1762 gate and keep the paste-a-link path.

The design rules above would still bind it: the server only adds, never removes, and never pushes code.


---

# Editor tooling

File: `launcher/editor-tooling.md`

How to build editor diagnostics for ATT mod code and a local save string editor, and what building them taught.

Two kinds of tool sit outside the game and the launcher and make day-to-day modding faster: editor diagnostics that turn the known traps into warnings while you type, and a local editor for save strings that decodes, edits and assembles them. This page is about how to build each one well and what the work taught about the game.

## Diagnostics for mod code in the editor

### What is worth checking

The traps that cost the most time are the ones a machine can see in source before anything runs:

- C# 6 syntax in a PC mod. A `$"..."` string, `?.` or an expression-bodied member compiles with a Roslyn `csc` and fails with the .NET Framework `csc`, which stops at C# 5. A rule that says "C# 6 syntax; the Framework csc stops at C# 5; use string.Format" saves a build round.
- Launcher addon registration. `register_tab` called with any keyword other than `built_in=`, or with the wrong number of arguments: `after=` is in the 1.8.4 source, unconfirmed in the frozen 1.8.4 exe, and a `TypeError` at import on 1.8.3 (see Addon traps (see `launcher/addon-traps.md`)).
- References to game types and members that do not exist in the user's game version.
- Console command strings in code, checked against the known command catalog.
- Harmony patterns that are known to fail, and secrets or tokens pasted into source.

An install check is just as useful: report the game path, which compiler is in use and its C# ceiling (5 for the .NET Framework `csc`, higher for a Roslyn `csc`), `MelonLoader\net35\MelonLoader.dll` and `0Harmony.dll`, the [TavernLib](https://github.com/ModdingTavern/TavernLib) identity by SHA-256 (its version string is not reliable), the `Latest.log` header, and whether a game API index is available.

### Keep the rule engine free of the editor

Put every rule in a package that imports nothing from the editor API, and make the editor extension and a command line checker two thin front ends over it. The same rules then run in CI, from a terminal and in the editor, and a rule is tested once.

Rules come in tiers by cost:

- Regular expressions over source with comments and strings stripped first, so a trap mentioned in a comment does not fire. Most rules live here.
- External checkers spawned on save when they resolve on the machine (a C# 5 syntax checker, a reference checker), skipped quietly when they do not.
- Syntax tree rules (tree-sitter for C#) for the cases a regular expression cannot judge.

### A names-and-signatures index from the user's own install

Hover text and reference checks need the game's types, members and signatures. Generate that index on the user's machine from the user's own game install, as plain text parsed lazily (the root game assembly parses in about 65 ms). It has no method bodies, so it narrows a behaviour question and never answers one. A project that references a library also needs that library's types: scan the nearest `.csproj` and every `ProjectReference` target, so a misspelled type in such a project is an error rather than a demoted warning.

Fingerprint the install by the SHA-256 of the game's core DLLs plus the Unity version, so the index is rebuilt when the game changes and never mixed across versions.

### Scaffolds

A project template is only worth shipping if it builds, so compile every template in the tool's own tests. Store template C# sources as `.cs.tmpl`, because C# linters would otherwise read `{{Name}}` placeholders as code. A small marker file in each project (its kind, its sides, its language version and its references) lets the tool pick the right rules per project.

Never turn a catalogued dead end into a template. Spawning from a client mod, `Camera.main`, reading `Chunk` on a player and patching a generic method under Mono belong in rules and hover text, not in starters. Do not offer hotkeys in a scaffold either: legacy `UnityEngine.Input` throws on every read in this build. There is no debug adapter for [MelonLoader](https://github.com/LavaGang/MelonLoader) on this game, so a scaffold cannot promise debugging. The Traps (see `traps/index.md`) and Dead ends (see `traps/dead-ends/index.md`) sections are the source for those messages.

> **Rule: Stable ids for a growing list are frozen**
>
> When a tool publishes ids for entries of a list that keeps growing (trap ids users suppress or link to), freeze the numbering the tool shipped with in a data file and append new entries after the last id. A catalogue that later gains rows in the middle of its table must not renumber, or every suppression and every link a user has silently re-points.

### Helpers for server owners and players

Some editor features touch a live server or a player's install. These rules keep them safe:

- Keep the console token in the editor's secret storage, asked for once, never in a settings file.
- Require a typed confirmation for `quit` and `save wipe`.
- Refuse account edits while the server runs, and write them as a `.tmp` file renamed over the target, with a backup beside it.
- A Players view can poll `player list-detailed` every 10 s.
- Compose deploy commands into a document and the clipboard; never run them. See Deploying mods to a live server (see `hosting/deploying-mods.md`) for why their order matters.
- Enable and disable a mod by renaming it between `Mods\` and a sibling `Mods-disabled\`, refused while the game runs, never deleting anything. Flag a mod present in both folders.
- Read what a mod is from its `MelonInfo` and `MelonGame` attributes and its references on disk.
- List identity token files by name without ever opening one.

Against [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.2, verified live: a refused console token gets no answer at all (silence, not an error), join and leave events fire on the console socket, and a server restart stalls the connection.

### What never to ship

Game-derived text (the names index, string tables, scene trees, reference assemblies) is generated on the user's machine and never packed. A packaging test that fails the build on any game file, any `*.strings.txt` or `*.pickle`, a JWT header prefix or a stray 64-hex digest catches the mistake before it is published. A tool of this kind also has no business running anything on a server, over ssh or in a container, being a mod index, adding a native Node module, running a hosted service or sending telemetry.

### Build lessons

- C# 5 is the ceiling of the .NET Framework `csc`. A Roslyn `csc` is an opt-in path: published third-party mods built for `net472` with modern C# load on this [MelonLoader](https://github.com/LavaGang/MelonLoader). C# 5 on `net35` stays the safe default until your own build script has done the Roslyn route once. See Build environment for PC mods (see `setup/pc-environment.md`).
- Git Bash rewrites compiler switches such as `/r:` into paths. Call the build through `powershell.exe -NoProfile -File` instead.

## A local save string editor

A save string editor decodes one of the game's save strings, lets you edit it as structure, assembles new objects from parts, checks the result and exports it. The format itself, and the community codec [att-string-transcoder](https://github.com/mdingena/att-string-transcoder) that such an editor is built on, are covered on Save strings (see `systems/save-strings.md`).

### One document, many views

Keep the decoded `Prefab` in one place only, on the server side of the editor, in a session. Every view (a form-style property editor, a tree of blocks for structure) is a stateless renderer that sends discrete operations to that one document. There is never a second copy of the model in the browser, so views cannot drift apart. Undo is cheap as a stack of full encode snapshots taken around every operation (60 deep is plenty).

A root-level diff (prefab identity, transform, components, property values and child count, deliberately not recursive into children) and copy and paste of a component between objects of the same type are the two operations that pay for themselves first.

### Keeping a local web tool local

An editor that can also spawn, capture or replace objects on a server holds real power, so it must stay on your machine:

- Listen on `127.0.0.1` only, and take another port for a second instance instead of the port a running one owns.
- Refuse to forward to a non-loopback URL at both ends, and reach the server through a loopback tunnel.
- Reject a non-loopback `Host` header (DNS rebinding) and any POST that is not JSON.
- A share build should hide every server action, so a copy you hand out is an offline authoring tool.

> **Trap: An ssh tunnel fails while a local tool holds the same port**
>
> **Cause.** If your local tool listens on the same port number as the remote service it talks to, `ssh -L <PORT>:127.0.0.1:<PORT> <SERVER_HOST>` cannot bind its local end while the tool is up, and the failure looks like a dead service.
>
> **Rule.** Tunnel to a different local port, for example `ssh -L 1<PORT>:127.0.0.1:<PORT> <SERVER_HOST>`, or stop the local tool first.
>
> **Check.** With the tool running, the alternate tunnel connects and the remote service answers on the alternate port.

### Checking a string before you spawn it

A preflight check confirms that the document round-trips byte-stable through encode and decode, that the root prefab is spawnable in the catalog, that no child is docked at a slot hash the parent does not declare, and that component versions are in the newest supported set. Liquid checks: an alpha of 255 fails, because alpha is the same 0 to 1 float as the colour channels; an effect hash outside the roughly 12 known effects warns; a negative content level fails. Say in the tool what this cannot promise: structural validity is all it checks, and spawning in game is the only real behaviour test.

### The edit loop

Save strings are read only when an entity is born, so a live object cannot be rewritten in place. An editor drives capture, edit, replace instead: export the object's string (`blueprint string <id>` from the [ATT Prefab Editor](https://github.com/calebv2/ATT-Prefab-Editor) server half, or `select tostring`), edit it, then swap the live entity for the edited one with a server-side replace that spawns the new string first and deletes the old object only once the replacement stands. The replacement gets a new entity id. Reloading a string into the live entity would keep the id, but whether that re-broadcasts to connected clients is unproven, so leave any "apply in place" action disabled. The full loop is on In-game editors (see `client/in-game-editors.md`).

### What working with strings taught

- Liquid colour in a string is a Unity float from 0 to 1 on all four channels. A 0 to 255 value spawns without error and clamps to 1, so the potion renders white. When a source value is over 1, divide the whole RGB triplet by 255 together, never one channel at a time.
- A pouch holding 30 flint is one child prefab plus a `PickupDock` with `{dockedTypeHash, quantity, childIndex}`. `dockedTypeHash` is the hash of the docked item's `Item`, not the prefab hash (flint is prefab 39484, Item 42570); that holds for every item, stackable or not, and the item list (see `reference/item-list.md`) gives it for every item.
- A live capture and a canonical re-encode of the same object both spawn. The canonical one is far shorter (a 2494-character capture re-encoded to 443 characters, its length field moving from 182 to 184).
- In a liquid preset library, "recipe" is a bad name: logs about saved liquid presets, cooking recipes and crafting recipes then look alike.

The public [ATT Prefab Editor](https://github.com/calebv2/ATT-Prefab-Editor) kit (an editor-only server DLL, a web panel, a client mod and a workbench) is the released route to editing, spawning and capturing structures in game.


---

# Outside the game

File: `integration/index.md`

Talking to a server from other programs: the console, the event feed, bots and panels.

A server can be driven from outside the game. The console is reachable over the network, the server publishes events, and a custom message type carries richer traffic between the game and another process. Bots, web panels and scripts are all built on those three things.

Read Reaching the console (see `integration/console-transports.md`) and Auth and tokens (see `integration/auth-and-tokens.md`) first, then The event feed (see `integration/event-feed.md`). Client libraries (see `integration/client-libraries.md`) lists the JavaScript and Python libraries that already do the plumbing.

The second half is what gets built on top: Discord bots, bots with a body in the world, web admin panels with preview then commit, and webhooks posted from inside the server. Security posture (see `integration/security-posture.md`) says what is closed, what is deliberately open and what an operator has to check.


---

# Reaching the console

File: `integration/console-transports.md`

The web server, its ports and the HTTP and websocket transports.

A running dedicated server can be driven from another program through its admin console: a Discord bot, a web panel, a command-line tool or a test script all end up sending the same console command text. There is not one console endpoint, though. There are several servers on several ports, each with its own wire format and its own auth, and which of them exist depends on the stack the server runs: the bare game, stock [TavernLib](https://github.com/ModdingTavern/TavernLib), a [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) server, or a server mod that hosts a console port of its own. This page maps them, shows how to send a command and read the reply on each, and covers what happens around a restart and how each one refuses you.

How the caller proves who it is lives on Auth and tokens (see `integration/auth-and-tokens.md`). Subscribing to events lives on The event feed (see `integration/event-feed.md`). Reading the reply body correctly is covered in depth on The result envelope and silent no-ops (see `server/result-envelope.md`), and how the console turns your text into typed arguments on The console argument binder (see `server/console-binder.md`).

## The port map

| Port | Protocol | What serves it | Auth | Where it exists |
|---|---|---|---|---|
| 1757 | UDP (KCP) | the game transport itself | join token | every server (the base port from `/start_server -1 false 1757`) |
| 1758 | TCP | `ServerRemoteConsole` raw command socket | token as first message | the game; [TavernLib](https://github.com/ModdingTavern/TavernLib) closes it |
| 1759 | TCP | `ServerRemoteConsole` logging socket | token as first message | the game; pairs with 1758 |
| 1760 | TCP, `ws://` | `WebSocketRemoteConsole` with `WebSocketCommandHandler` | raw console token as the first frame | stock [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.x servers and [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) servers |
| 1761 | TCP, HTTP | one EmbedIO `WebServerThread`: `/console`, `/cache`, `/output`, CORS | a JWT the console gate accepts | every server |
| 1762 | TCP | the launcher's join auth listener (on [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) 1.8.1 and later) | its own JSON protocol | launcher servers; it is the join path |

A server mod can add listeners of its own on loopback, such as [a dedicated console port](#a-dedicated-console-port) or an admin panel (see `integration/admin-panels.md`). Those ports are whatever the mod chooses, so they are not in the table.

Port 1757 is UDP. A TCP probe of 1757 tells you nothing: nothing listens there. The full list of every port the game and the tools use is on Network ports (see `reference/ports.md`).

> **Rule: Never expose 1758, 1759, 1760, a dedicated console port or a panel port to the internet**
>
> Every one of them runs admin commands. Remote work goes over a VPN or an SSH tunnel (`ssh -L`). Port 1761 is the one port that must stay open, because `/cache` on it is the world and terrain download every joining client needs. The reasoning, and what is deliberately left reachable, is on Security posture (see `integration/security-posture.md`).

### Why 1758 is gone and 1760 stays

`ServerConsoleManager.StartRemoteConsole` starts the game's console transports. [TavernLib](https://github.com/ModdingTavern/TavernLib) ships `InstantCloseRemoteConsole`, a postfix on `StartRemoteConsole` that closes only `remoteConsole`, the TCP half on 1758. The WebSocket half on 1760 stays up, and a second start call only logs a warning that it is already started. On a launcher server the 1760 console is up from boot because the server's offline signed token carries `debug_features`; where it is not listening, the console command `debug remote-console` brings it up.

## Which transport to use

- **Stock [TavernLib](https://github.com/ModdingTavern/TavernLib) or launcher server:** the 1760 WebSocket. It is what both public client libraries, [tavern-client](https://github.com/Nyx12012/tavern-client) for Node and [tavernpy](https://github.com/Nyx12012/tavernpy) for Python, speak, and it is the only stock transport that carries events. Verified live on [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.1 and 1.5.2.
- **One-shot command over HTTP:** `POST /console` on 1761. It only works if something patches the console gate, because the game's own validator refuses every token while a server runs (see Auth and tokens (see `integration/auth-and-tokens.md`)). [TavernLib](https://github.com/ModdingTavern/TavernLib) prefixes that gate to admit its own `server_owner` tokens, so the stock console token may work here on a [TavernLib](https://github.com/ModdingTavern/TavernLib) server; that is not verified live.
- **A server mod that hosts its own console port:** `POST /console` on a dedicated loopback port, with any routes the mod adds (a roster, an event socket) on the same server. It is described below as a technique, under [A dedicated console port](#a-dedicated-console-port).
- **A modded client that needs server data:** none of the above. Use a custom message type on the player's own game connection, described on The game channel link (see `integration/game-channel.md`).

If you are writing a bot or a tool for a stock server, use a library instead of the raw wire: Client libraries (see `integration/client-libraries.md`).

## The 1760 WebSocket console

This is the console the stock stack gives you. The wire contract below was verified live on [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.2 with both public libraries.

### Login

Connect to `ws://<SERVER_HOST>:1760`. Send the console token as the first frame, as raw text, not wrapped in JSON. On success the server answers:

```json
{"type":"SystemMessage","eventType":"InfoLog","data":"Connection Succeeded, Authenticated as: (Server:0)"}
```

The token for a stock or launcher server is the text of `console_token.txt` in the `TheModdingTavern` app data folder (`%APPDATA%\TheModdingTavern\console_token.txt` on Windows). The server writes it on first start, so start the server once before you look for it. What the token is and when it changes is on Auth and tokens (see `integration/auth-and-tokens.md`).

> **Trap: A wrong token gets no answer at all**
>
> **Cause.** The 1760 console sends nothing back for a bad token and leaves the socket open. The decompile shows possible `Invalid Token` and refusal system messages, and the launcher's own admin tool reports "Unexpected auth response", but on [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.2 the server was silent.
>
> **Rule.** Start a timer when you send the token and treat silence as a refusal. Both public libraries use a 10 second auth timeout and also match the spoken refusal texts in case another build sends them. Tell the user to copy a fresh `console_token.txt`. A timeout before the socket even opens is the network, not the token.
>
> **Check.** Connect with a deliberately wrong token and time the refusal. [tavern-client](https://github.com/Nyx12012/tavern-client) measured 10.2 seconds on its first live run.

### Commands and replies

A command is one JSON frame:

```json
{"id":17,"content":"player list"}
```

The `id` must be numeric (an unsigned integer). A non-numeric `id` never gets a reply. The answer comes back on the same socket:

```json
{"type":"CommandResult","data":{"Result":[],"ResultString":"System.Collections.Generic.List`1[System.Object]","Exception":null,"Command":"..."},"commandId":17}
```

Correlate on `commandId`, never on arrival order: during a restart stall replies can arrive minutes late, and other frames (events, log lines) interleave with them. Points that matter when reading `data`:

- A void command answers `"Success"` in `ResultString`.
- An enumerable result puts a useless .NET type name in `ResultString` and the real list in `Result`. An empty `player list` is `Result []` with `ResultString` `System.Collections.Generic.List`1[System.Object]`.
- A refused command carries `Exception` as an object, for example `{"ClassName":"System.Exception","Message":"[CommandService.Handle] Command not found"}`. On other paths `Exception` can be a plain string, and some failures arrive as an exception-shaped `ResultString` such as `System.Exception: ...` with `Result` null. Treat all three as errors and surface the message verbatim.
- On a stock server `player list` returns `Result` as `[{id, username}]` and `player detailed` returns `{id, username, Position:[x,y,z], ..., Chunk}`. The list shape is verified live on 1.5.2; the detailed shape comes from the decompile.

The frame `type` can arrive as a name or as an integer index into `["SystemMessage","Subscription","CommandResult"]`. Accept both.

> **Trap: Commands come back empty when the answer is in the other field**
>
> **Cause.** `Result` and `ResultString` both arrive on every reply. Which one carries the answer depends on the command. `Result ?? ResultString` (or `dict.get("Result", dict.get("ResultString"))`) falls back only when the key is missing, but `Result` is present and empty for prose commands, so the real text is thrown away.
>
> **Rule.** Fall back from `Result` to `ResultString` when `Result` is absent or empty (empty list, empty string, empty object). Do it once, at the transport boundary. An empty `ResultString` is a real answer: most upstream `player` commands return void, so success is the empty string.
>
> **Check.** Run a command that returns prose, such as `help`, and confirm your client prints it. The full rules are on The result envelope and silent no-ops (see `server/result-envelope.md`).

### Selection survives within one socket

`WebSocketCommandHandler` keeps one `CommandContext` per connection. `select <id>` followed by `select tostring` works inside one WebSocket session, which makes 1760 the transport for anything that needs the console's selection. The REST path builds a fresh context per request and loses it.

### Keepalive and reconnect

Keepalive is WebSocket-level ping and pong. [tavern-client](https://github.com/Nyx12012/tavern-client) pings every 20 seconds and drops the socket after `2 x pingInterval + 5 s` of silence. Reconnect with capped backoff: [tavern-client](https://github.com/Nyx12012/tavern-client) doubles from 1 second to a 30 second cap with up to 250 ms of jitter, [tavernpy](https://github.com/Nyx12012/tavernpy) retries every 10 seconds. A server that is down is simply retried until it answers.

On every reconnect re-send your subscriptions. The details, including why one send is not enough, are on The event feed (see `integration/event-feed.md`).

> **Trap: Your own game client owns 127.0.0.1:1760**
>
> **Cause.** The PC game client opens its own console on loopback port 1760. A script run on the same machine with the default host talks to the local game, not the server you meant, and appears to work.
>
> **Rule.** Always pass an explicit host for a remote server, and never rely on the default while a game is running.
>
> **Check.** Run `player list` and compare it with who is actually on the server.

> **Trap: 1760 answered HTTP 404 on an early build**
>
> **Cause.** The decompile shows a Fleck WebSocket on 1760, which invites designing event ingestion on it. A live probe of an early stock build got an EmbedIO HTTP 404 ("No module was able to serve the requested path") at `ws://127.0.0.1:1760`. The classes were real; that build did not serve them, and the only way to watch players there was polling `player list` over REST. Later stacks ([TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.x, [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) 1.8.x) do serve the real WebSocket console.
>
> **Rule.** Before designing against any console port, check it on the exact build you target.
>
> **Check.** `netstat -an` for a LISTENING socket on the port, then a real WebSocket handshake.

## The 1761 web server and REST `/console`

Port 1761 is one hardcoded EmbedIO server: `Alta.WebServer.WebServerThread`, `public const int Port = 1761`, URL `http://*:1761`, `HttpListenerMode.EmbedIO`. It is not derived from the launch base port. `WebServerThread.Create()` registers four modules on that one listener:

- `CorsModule("/")`
- `AltaFolderModule(ServerHandler.Current.SaveUtility.CacheFolder, "/cache")`, the world and save cache. Its `OnRequestAsync` does a blocking `IRemoteAltaFile.EnsureCopied()` per request.
- `OutputFolderModule("/output")`
- `AltaConsoleModule("/console")`, the admin console.

> **Trap: Closing 1761 breaks the forest, not the join**
>
> **Cause.** Players join and buildings load, because buildings come over the game connection. Terrain comes over HTTP `/cache` on 1761. With 1761 closed the client logs `ClientCacheManager ... Download failed` then `ForestGenerator Error generating terrain`, and players stand in a world with missing forest terrain.
>
> **Rule.** Keep 1761/tcp open in the firewall on every server. It is the port that gets missed in practice, even from a list that names 1757, 1761 and 1762.
>
> **Check.** Join and walk into the forest; look for those two log lines on the client.

### The REST wire format

```
POST /console
Authorization: Bearer <JWT>
Content-Type: application/json

{"content":"player list","id":"<random>"}
```

`AltaConsoleModule.OnRequestAsync` accepts POST only, reads the `Authorization` header (at least 8 characters, `Bearer ` stripped), parses the token without verifying it, asks `ServerConsoleManager.ValidateConsoleToken` and throws 401 if that says no. The game's own gate never says yes while the server runs, so REST `/console` is only usable when a mod patches it ([TavernLib](https://github.com/ModdingTavern/TavernLib) does, for its own tokens; a gate of your own can do it for RS256 tokens). What the gate is and how a patch should verify tokens is on Auth and tokens (see `integration/auth-and-tokens.md`).

### The REST reply is double encoded

The REST body is BOM-prefixed and wrapped twice:

```
{"data":{"ResultString":"<BOM>{...a whole serialized CommandResult...}\r\n"}}
```

The inner string is itself a serialized `CommandResult` whose own `data.ResultString` holds the real text. Peel layers until the inner string no longer parses as a `CommandResult`, and bound the loop (6 layers is enough). Normalise once at the transport boundary, not per command. The WebSocket path has a single layer. Verified live.

```python
def unwrap(s):
    s = s.lstrip("﻿")
    try:
        node = json.loads(s)
    except Exception:
        return s
    for _ in range(6):
        d = node.get("data", node) if isinstance(node, dict) else node
        if not isinstance(d, dict):
            break
        if d.get("Exception"):
            return "EXCEPTION: " + str(d["Exception"])
        rs = d.get("Result")
        if rs is None or rs == [] or rs == "" or rs == {}:
            rs = d.get("ResultString")
        if not isinstance(rs, str):
            return json.dumps(rs, indent=2) if rs is not None else "(no output)"
        inner = rs.lstrip("﻿").strip()
        if inner.startswith("{") and "CommandResult" in inner:
            node = json.loads(inner)
            continue
        return rs.replace("\r\n", "\n").rstrip()
    return s
```

The unwrapper does four things: surface `Exception` first, fall back on empty as well as absent, strip the BOM, and go round again while the string is another `CommandResult`.

### Two contention vectors on 1761

Console traffic on 1761 shares a listener with `/cache`, so loading a forest region and running console commands contend with each other. Verified live: on a server running around the clock with steady console traffic, this is what made the forest lag.

There is a second vector that no port move fixes. `AltaConsoleModule.OnRequestAsync` runs every command through `MainThreadDispatcher.RunAsync(() => CommandService.Handle(...))`, on the Unity main thread, the same thread that streams and serialises chunks. A slow command stalls world streaming whichever port carried it. If hitching persists after moving the console off 1761, the fix is to throttle heavy commands, not more networking.

### The public `/console` on 1761

An off-host `POST /console` to 1761 is reachable from the internet on any server, because 1761 must be open for `/cache`. It is gated only by the token check: on a server with a verifying gate an unauthenticated call answers 401 (verified live). Confirm that on your own server. This is the stack's owner-issued remote console, so leaving it in place is a reasonable choice. If you want it gone, the surgical shape is a Harmony prefix on `WebServerThread.Create` that returns a server built from the same module list minus `AltaConsoleModule`: `/cache` and `/output` keep working and `/console` becomes a structural 404 on the public port. That patch is research only.

> **Note: Know what `/output` serves on your server**
>
> `OutputFolderModule("/output")` shares the public port with `/cache`. Look at what that folder holds on your own server, and keep nothing in it that you would not publish.

### Delivering files through `/cache`

Research only, from the decompile: a server mod can copy bytes into the server's `Save/Cache` and call `ServerCacheManager.EnsureDownloadedToClient`; the client fetches them over HTTP on 1761 `/cache`, the same path terrain uses, with no chunking needed. A file written there with plain IO is found (`AltaFolder.FileExists` falls back to `File.Exists`). A wipe deletes `Save/Cache`, so re-copy at boot. A per-world data file can live at `ServerHandler.Current.SaveUtility.ServerFolder` instead: a normal wipe keeps it, a full wipe deletes it.

## A dedicated console port

The fix for the first contention vector is to stand up a second EmbedIO server that hosts only the console, without touching the game's. A server mod does it like this (verified live):

```csharp
string url = "http://127.0.0.1:" + port;
_server = new EmbedIO.WebServer(o => o.WithUrlPrefix(url).WithMode(HttpListenerMode.EmbedIO));
_server.WithModule(new AltaConsoleModule("/console"));
foreach (IWebModule m in Pending) _server.WithModule(m);
new Thread(Run) { IsBackground = true }.Start();
```

The auth patch on `ServerConsoleManager.ValidateConsoleToken` applies whichever server served the request, so auth does not change. The rules this shape encodes are worth copying:

1. **Loopback only.** A wildcard bind leaves the firewall as the only shield. A bot, CLI or panel on the same host reaches it; Docker host networking shares the host's loopback, which is why containers can too.
2. **A new capability is a new path, never a new port.** Other parts of the mod hand their web modules to the console host while they initialise (the `Pending` list in the snippet), and the server is built only after all of them have, because EmbedIO locks its module list once started. That is how a roster route and an event socket join `/console` on one port.
3. **The port is written to a file.** The mod writes the chosen port to a small file under `UserData`. Every client reads that file and falls back to 1761 if it is absent, which makes a migration graceful. Read the file, never hardcode: a default can change between builds, and different servers can be pinned differently.

`HttpListenerMode.EmbedIO` means no `netsh` URL ACL is needed on Windows. EmbedIO targets netstandard2.0, so a net35 build needs `EmbedIO.dll`, `Swan.Lite.dll` and `netstandard.dll` on the compiler reference list, or it fails with CS0012. A `ThreadAbortException` logged at server shutdown is benign.

A roster route on the same server (bearer console JWT, answering each player's id, username, position and chunk as JSON) saves clients a console round trip. It reads Unity state on the main thread through a dispatcher hop that the HTTP worker awaits, with deliberately no artificial timeout: if the dispatcher is not draining, the console is equally dead, and EmbedIO's own request timeout is the backstop.

> **Trap: `curl: (52)` through an SSH tunnel**
>
> **Cause.** With a loopback-only console every remote call goes over `ssh -L`. An empty reply (`curl: (52) Empty reply from server`) on every route, while the server is healthy, was the tunnel's local end, for example a local port already taken by another program.
>
> **Rule.** A 401 is the auth gate answering. An empty reply is not the gate at all: suspect the tunnel first, and never diagnose a server through a tunnel.
>
> **Check.** Run the same request on the server itself against `127.0.0.1`.

## After a server restart

Verified live with both public libraries on [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.2. A restarted server goes through this sequence on 1760:

1. The login is accepted at once.
2. [TavernLib](https://github.com/ModdingTavern/TavernLib) commands such as `player list` answer `Command not found` for about 30 seconds.
3. Then no command runs at all, for anywhere between 46 and 258 seconds in our measurements (one to four minutes), while the server swaps to the game scene. Events, log lines and pings keep flowing.
4. Then every queued command runs in order and answers under its own `commandId`.

Before an old server closes it also holds commands for about 13 seconds and answers them just before the close.

> **Trap: A timed-out command may still run**
>
> **Cause.** A command sent during the stall times out on the client, but the server queued it and runs it later.
>
> **Rule.** Never blindly resend a command that changes something. Keep a memory of timed-out ids and match late replies to them ([tavern-client](https://github.com/Nyx12012/tavern-client) emits a `late` event and remembers 1000; [tavernpy](https://github.com/Nyx12012/tavernpy) matches late subscribe replies silently). Log one line when the stall starts and one when answers return, so an operator knows what is happening. A disconnect clears that memory, since a new socket will not get the old replies.
>
> **Check.** Restart a test server with a client attached: commands queue, events keep arriving, and the answers turn up later with the old ids. [tavern-client](https://github.com/Nyx12012/tavern-client)'s first live run saw `Command not found`, a 46 second stall, then 11 late answers matched in send order with nothing resent.

A `player message` shown within about 15 seconds of a `PlayerJoined` event is not displayed, because the player is still loading. 25 to 30 seconds works; the example bots of both public libraries wait 30 seconds.

## Refusal modes, side by side

| What you see | Transport | Meaning |
|---|---|---|
| Silence after the token, socket open | 1760 | token refused; treat 10 s of silence as refusal |
| `Command not found` in `Exception` | 1760 | the module is not loaded yet (restart window), or the command does not exist |
| No reply to a command | 1760 | non-numeric `id`, or the restart stall; wait for a late reply before resending |
| HTTP 404 at `ws://...:1760` | 1760 | that build serves EmbedIO there, not the WebSocket console |
| HTTP 401 | REST `/console` | the gate refused the token; a gate that keeps an audit log names the reason there |
| `curl: (52)` | REST through `ssh -L` | the tunnel, not the server |
| Empty `ResultString`, no change in game | any | often a real success; or a write that matched nobody (see below) |
| About 7 s of waiting, then an exception | any | the command resolves a possibly offline account (`UserInfoAccess`) through the dead Alta web API, for example `trade atm`, `trade post`, `player inventory save`; it needs a server-side patch on `UserInfoAccess.SearchForUserAsync` |

> **Trap: A write that touched nobody reads as success**
>
> **Cause.** `PlayerList` arguments go through `PlayerListConverter`, which silently skips terms it cannot resolve. A heal or stat change sent to an offline or mistyped id touches nobody, and the void verb still answers empty, which is success.
>
> **Rule.** Check the player is online before the console hop for destructive verbs, and send numeric ids. Refuse `"`, `'`, CR and LF in any value that reaches a command line (a quote regroups the line and changes which command runs), and refuse commas and `*` from machine callers, since `PlayerList` splits on commas and treats `*` as every player.
>
> **Check.** Send the verb to an offline id and confirm your client reports a failure, not a green tick. Binding rules are on The console argument binder (see `server/console-binder.md`).

## Prove it works

> **Check: A console client that is ready for a real server**
>
> 1. Connect with the right token and see `Connection Succeeded`; connect with a wrong one and see your refusal fire after the auth timeout.
> 2. Send `player list` with nobody online and get an empty list, not a type name. Send `help` and get the prose.
> 3. Send a command that does not exist and see the `Exception` message surfaced.
> 4. Restart the server with the client attached. The client reconnects on its own, reports the stall once, matches the late answers and does not resend anything.
> 5. Run the client on a machine that also runs the game, with an explicit host, and confirm it reached the server you meant.

More traps on this surface are collected on Networking and integration traps (see `traps/networking-and-integration.md`).


---

# Auth and tokens

File: `integration/auth-and-tokens.md`

How a console client proves who it is, in concept.

Every console transport wants a token before it runs anything. This page explains what those tokens are, which claims the game actually reads, where the gate sits in the game's code, why a stock server's HTTP console refuses everything, and how to replace that gate with a real signature check in a server mod of your own. It ends with what a client library must do with a token and what must never reach a log. No real tokens, keys or hosts appear here: every value is a placeholder.

The ports and wire formats are on Reaching the console (see `integration/console-transports.md`). What is exposed on purpose and what an operator must check is on Security posture (see `integration/security-posture.md`).

## Two kinds of console token

**The stock console token** is what a stock [TavernLib](https://github.com/ModdingTavern/TavernLib) or [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) server uses for its 1760 WebSocket console. It is an HS256 JWT with the `server_owner` role, signed with the server's `server_secret.key`, with `exp` set to 9999999999, so it never expires. It is written to `console_token.txt` in the `TheModdingTavern` app data folder (`%APPDATA%\TheModdingTavern\console_token.txt` on Windows). The launcher's Server tool rewrites it on every Start (its "Copy Console Token" button copies it); a headless [TavernLib](https://github.com/ModdingTavern/TavernLib) server writes it only if it is missing, and only when `/launcherauth` is absent. It changes if `server_secret.key` is deleted. It runs every console command, and the 1760 console is plain `ws://`, so whoever holds the file owns the server.

**A short-lived signed token** is what a server mod uses when it gates REST `/console`, and any routes it adds beside it, with its own check. It is an RS256 JWT minted per request by a signer that holds a per-server private key, with a 900 second lifetime. The rest of this page is mostly about that model, because it is the one you build when you patch the console gate yourself. It is verified live.

> **Rule: Treat the stock console token as a root password**
>
> It never expires and it is not scoped. Keep 1760 off the internet, keep the file off shared drives and out of repositories, and copy it to a bot host only over a channel you trust.

## The gate in the game's code

The REST seam is `Alta.WebServer.AltaConsoleModule.OnRequestAsync(IHttpContext)`:

1. POST only. Read `Authorization`, require at least 8 characters, `Substring(7)` strips `Bearer `.
2. `JWTUtility.CreateFromString(text, includeRawData: true)` parses the token. It does not verify any signature.
3. `if (!await ServerConsoleManager.ValidateConsoleToken(token))` throws 401. This is the gate.
4. `UserInfoWithPermissions.FromToken(token)` builds the caller's identity.
5. `new CommandContext(userInfo)`, then `CommandService.Handle(content, ctx)`. The identity becomes `context.CallingUser`.

The WebSocket path (`WebSocketCommandHandler.ProcessAuthorization`) and `ClientHandler..ctor` are the other two callers of `FromToken`, so every console entry path builds identity the same way.

The original `ValidateConsoleToken` can never return true while a server runs. When `ServerHandler.Current != null` it looks for a `server_id` claim and returns false whether the claim is present ("Token was for a different server") or absent ("Token didnt have a server_id claim"). It only returns true when no server is running. That is why REST `/console` needs a patch to work at all.

> **Dead end: A blanket `return true` on the gate**
>
> A patch that simply forces `ValidateConsoleToken` to true makes the console work and removes the only gate in front of it. Use the signature ladder below instead. If you patch this method, verify something.

## The claims the game reads

`UserInfoWithPermissions.FromToken(JwtSecurityToken)` lives in `Alta.Api.DataTransferModels.dll` and reads exactly four claims:

| Claim | How it is read | Maps to | Required |
|---|---|---|---|
| `UserId` | first match, `int.Parse` | `Identifier` | yes, throws if missing |
| `Username` | first match, value | `Username` | yes, throws if missing |
| `is_verified` | presence only, the value is ignored | `IsVerified = true` | no |
| `Policy` | every matching claim, each split on `,` | the `Policies` set | no |

`UserInfoWithPermissions` extends `UserInfo` (`int Identifier`, `string Username`) with `HashSet<string> Policies` and `bool IsVerified`. `role` and `roles` claims are not read, even though the game's own baked tokens carry them. The native per-command permission attributes (`WithPermissionOnlyAttribute`, `GroupPermissionAttribute`) key off `CallingUser.Policies`; `DevOnlyAttribute` keys off a separate `IsDeveloper` that comes from the identity token, not from this object. This was read from the decompile and then confirmed by the tokens below working live.

A token shape that `FromToken` accepts, and that every signer should produce identically (values are placeholders):

```
header  {"alg":"RS256","typ":"JWT","kid":"<KID>"}
payload {"UserId":1,"Username":"Owner","is_verified":"true",
         "Policy":"game_access_public,server_access_pre_alpha,server_access_tutorial",
         "jti":"<random hex>","iat":<unix>,"exp":<unix + ttl>}
```

`Username` is not optional: `FromToken` throws without it. The header must carry a `kid` for the ladder below. A lifetime of 900 seconds works well; a long-running signer refreshes 60 seconds before expiry.

## The `raw` claim trap

> **Trap: A correct RS256 verifier returns 401 on every call**
>
> **Cause.** `JWTUtility.CreateFromString(text, includeRawData: true)` does not hand the gate your token. It repackages the bearer string into a new `alg:none` `JwtSecurityToken` whose payload copies the claims as strings and adds a `raw` claim holding the original compact JWT. `RawHeader`, `RawPayload` and `RawSignature` on the object the gate receives describe the `none` wrapper, with an empty signature. Verifying them fails, because the wrapper carries no signature to check. A unit test on the desktop CLR passes; the live server answers 401.
>
> **Rule.** Read the `raw` claim, split it on `.`, verify the signature over its `header.payload`, and read `alg` and `kid` from its decoded header and `UserId` and `exp` from its decoded payload (`exp` is numeric there). Fall back to `RawHeader`, `RawPayload` and `RawSignature` only when `raw` is absent.
>
> **Check.** Log the algorithm your patch sees on the wrapper object. It will be `none`.

The same shape exists on the client side: the game's join `JwtSecurityToken` is built from claims, so `RawData` and `RawPayload` are null, the compact JWT is in claim `raw`, and `JwtTokenHandler.Write(token)` returns it. Read it that way if a client mod needs the join token it was given. This is verified live on a Quest headset; on PC it is research only. The `raw` claim is what makes it work: a `JwtSecurityToken` that has no `raw` claim gives a null `Write()`.

## A real gate: the RS256 ladder

The design rule: the server only authenticates the caller and admits or rejects. It never decides whether a specific command is allowed. Once admitted, a caller is fully trusted, and per-command policy lives in whatever client sits in front (a Discord bot, for example, maps roles to allowed commands and filters before forwarding; untrusted users never hold a token). That keeps the server-side gate small enough to audit.

The verifier is a Harmony patch on `ServerConsoleManager.ValidateConsoleToken`. It runs this ladder on the unwrapped `raw` token and fails closed on every path, exceptions included:

| Check | Reason to log on failure |
|---|---|
| `alg == "RS256"` (this kills `none`) | `unsupported alg '<x>'` |
| `kid` non-empty | `no kid` |
| a public key file named after the `kid` exists in the trusted key directory | `unknown signing key` |
| RS256 verify over `ASCII(header + "." + payload)` | `bad signature` |
| `exp` present | `no expiry` |
| `now <= exp + 60` (60 s skew) | `expired` |
| `UserId` listed in the allowlist file | `identity not allowlisted` |

The patch on the gate runs these rungs with one difference: it treats a non-RS256 token as not its own. It refuses that token when it is the sole gate, and leaves it to the other gate when another mod's patch is chained behind it (see below).

Append every decision to an audit log as one tab-separated line: an ISO 8601 timestamp, `ADMIT` or `REJECT`, the user id, the `kid`, the `jti` and the reason. Re-read the trusted keys and the allowlist on every request, so provisioning a new client takes effect without a server restart. Keep the ladder as plain code that does not depend on the patch, and use it to gate every other route the mod adds beside `/console`. Verified live.

RS256 is the choice the runtime allows: the verifier runs in the game's net35 Mono, where `RSACryptoServiceProvider` with SHA-256 is reliable, ECDsa was never confirmed and Ed25519 does not exist.

```csharp
byte[] hash = SHA256.Create().ComputeHash(signingInput);
RSACryptoServiceProvider rsa = new RSACryptoServiceProvider();
rsa.FromXmlString(pubXml);
return rsa.VerifyHash(hash, CryptoConfig.MapNameToOID("SHA256"), sig);
```

A fallback was designed in case Mono's SHA-256 verify misbehaved (re-importing the public parameters into a `PROV_RSA_AES` (24) provider before `VerifyHash`); it was never needed. Measured in the game's Mono with RSA-2048: key generation about 1 second, one signature 12 to 22 ms, a verify under 1 ms. Put key generation and signing on a worker thread if a mod does them in process.

### Signers must agree byte for byte

A token can be signed from Python (`cryptography`), Node (`crypto`) and C# (`RSACryptoServiceProvider`), and all three must produce the same bytes. Signing is PKCS#1 v1.5 over SHA-256. The private key is stored as a .NET RSA XML blob whose CRT parameters (`P Q D DP DQ InverseQ Exponent Modulus`) are standard base64 of big-endian unsigned integers; the Node side maps them to a JWK as `Modulus` to `n`, `Exponent` to `e`, `D` to `d`, `P` to `p`, `Q` to `q`, `DP` to `dp`, `DQ` to `dq`, `InverseQ` to `qi`, re-encoded as base64url. All three build the same signing input with the same claim order. Never sign re-serialised JSON: the same data can be written several ways, and a signature needs exact bytes.

The verifier reads claims with deliberately minimal string scanners, not a JSON parser. That is acceptable only because a failed scan fails the check, which fails closed. It has one sharp edge, covered under the panel handoff below.

### On-disk layout

One folder under the server's `UserData` holds everything, with each kind of file in its own place; the separation is the point, not the names. Console public keys the gate trusts sit in a directory of their own, one `<kid>.pub.xml` each, and nothing else goes there. A panel's public key lives in a second, separate directory and is never copied into the console one. The signer's private key and its settings (server URL, `kid`, owner `UserId`) sit apart again and never leave the signing host. Beside them: the console allowlist (one `UserId` per line), a panel allowlist created empty on purpose, the audit log of every ADMIT and REJECT, and the small file the mod writes the dedicated console port to.

On first run, generate a per-server RSA-2048 keypair with a random 8-byte hex `kid`, and skip that whole step if any `*.pub.xml` already exists in the console key directory. The trust set decides, so re-running never rotates a working key. A key from one server is not valid on another, which is correct.

### Provisioning a new console client

1. Generate an RSA-2048 keypair. Write the public half as .NET RSA XML to `<kid>.pub.xml` in the console key directory; keep the private half on the signer host only.
2. Add the client's `UserId` to the console allowlist.
3. Mint tokens with a 900 second lifetime and read the port file for the port.
4. On a 401, read the audit log. The reason names the failed rung.

No restart is needed for any of it.

## Two mods on the same gate

[TavernLib](https://github.com/ModdingTavern/TavernLib) also prefixes `ValidateConsoleToken`, to admit its own HS256 console tokens; its gate cannot decline, it refuses any token without a `server_owner` claim. Running both naively fails in a way that is very hard to see.

> **Trap: The audit log says ADMIT while every call returns 401**
>
> **Cause.** A Harmony prefix returning `false` did not reliably skip the other prefixes in this build. Both ran, and the last writer to `__result` won. Verified live: the RS256 gate wrote ADMIT, and the other mod's prefix overwrote `__result = false` one millisecond later. `Priority.First` buys order, not the verdict.
>
> **Rule.** Own the verdict in a postfix, which runs after every prefix and after the original. Bracket the call with `[ThreadStatic]` flags so the postfix only touches calls your prefix decided (the console serves requests concurrently). Tell the two token kinds apart by `alg`: [TavernLib](https://github.com/ModdingTavern/TavernLib)'s are HS256 with no `kid`, yours are RS256. Keep `Priority.First` on your prefix as well: because [TavernLib](https://github.com/ModdingTavern/TavernLib)'s gate refuses anything without `server_owner`, the chain only works with yours running first. Only decline (leave `__result` alone) when another patch is actually chained behind you; with nobody behind, declining falls through to the game's validator, which refuses everything, so the sole-gate case must decide itself. Detect chaining at startup with `Harmony.GetPatchInfo(target)` and walk `info.Prefixes` for a foreign owner.
>
> **Check.** Compare the audit log's timestamps with the HTTP status codes. Assert the chain order loudly at startup: if a foreign prefix ever appears with `priority >= Priority.First`, log a full sentence naming the consequence (every RS256 token refused) and fail the mod's self-check.

```csharp
[ThreadStatic] static bool _weDecided;
[ThreadStatic] static bool _ourVerdict;
static void Postfix(ref Task<bool> __result)
{
    if (!_weDecided) return;
    _weDecided = false;
    __result = Task.FromResult(_ourVerdict);
}
```

More on why prefixes behave like this is on Harmony patterns that work (see `client/harmony-patterns.md`).

## Keeping a panel token from becoming a console token

A web panel hosted by a server mod is opened with a handoff token, minted for example by a Discord bot. That token must never work as a console credential, and the separation is structural rather than a rule someone has to remember:

- The panel's public key lives in its own directory (the layout above). The console verifiers hardcode the console key directory, so a panel handoff posted to `/console` cannot resolve a key and dies on `unknown signing key`, with no change to any verifier. The verify function takes the key XML as a string and knows nothing about directories; every directory decision lives in the callers. Verified on a local test server: the panel accepts a real handoff while the console check refuses the identical token.
- Handoff constants that work: one fixed `kid`, lifetime 120 seconds, skew 5 seconds, single use.
- The purpose claim has a name of its own and is never `typ`. The minimal scanner returns the first textual match of a claim name anywhere in the string, and the header already carries `"typ":"JWT"`. A `typ` payload claim would be shadowed by the header, and the panel and console separation would invert with no error anywhere. Check every new claim name against the header.
- The token travels in the URL fragment, never the query string, so it is not sent in `Referer` and never lands in proxy access logs.

The panel side is covered on Web admin panels (see `integration/admin-panels.md`).

## What a client library must do

Any client of your own should follow these rules. Both public console libraries ([tavern-client](https://github.com/Nyx12012/tavern-client) and [tavernpy](https://github.com/Nyx12012/tavernpy)) follow the ones that apply to the 1760 console.

- **Read the token from the file, on every connection attempt.** The launcher rewrites the stock token on every Start, so a token read once at startup goes stale. [tavern-client](https://github.com/Nyx12012/tavern-client) accepts a function as `token` and calls it per attempt; [tavernpy](https://github.com/Nyx12012/tavernpy) takes `token_file=`. Strip a BOM, and fail clearly when the file is missing or empty. A token passed in an environment variable goes stale the same way, so a long-running bot should warn about it and read the file anyway.
- **Treat silence as refusal** on 1760, and say what to do: copy a fresh `console_token.txt`.
- **Keep retrying after a refusal when the fix is on the server.** A long-running consumer keeps retrying after a refusal on purpose, because keys and allowlists can be fixed server-side without restarting the client.
- **Mint short-lived tokens** for a signed gate, cache until 60 seconds before expiry, and keep the private key on the one host that signs.
- **Never put a token in a URL query string,** a command line visible to other users, or an error message.
- **Mask the token in any trace.** [tavernpy](https://github.com/Nyx12012/tavernpy)'s frame trace writes the token as `***`.

## What never to log

A log is a credential store unless you filter it. On a [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) 1.8.x stack the server's logs carry credential material in several places: join tokens and console tokens both appear. The raw on-disk [TavernLib](https://github.com/ModdingTavern/TavernLib) log prints the join JWT.

> **Rule: Sanitise before you forward any log line**
>
> Anything you pipe the server's log streams into (a Discord channel, a file, a webhook, an event feed) receives those credentials. Drop known credential lines, replace anything shaped like a JWT or a 64-character hex digest, and refuse to forward a line you cannot sanitise. Do the same when you ask someone to send you a server log. The log streams themselves are described on The event feed (see `integration/event-feed.md`).

How identity is handled for players who join (as opposed to console callers), and which identity fields a server can trust, is on Players, connections and identity (see `server/players-and-identity.md`).


---

# The event feed

File: `integration/event-feed.md`

Subscribing to what happens on a server.

A bot that welcomes players, a panel that shows who is online, a logger that records kills: all of them want the server to push events rather than be polled. The game has a native event system behind its console, and a stock [TavernLib](https://github.com/ModdingTavern/TavernLib) server exposes it over the 1760 WebSocket console. This page lists the events, shows how to subscribe and what the frames look like, explains the timing problems around reconnects and restarts, and shows how a server mod can serve a push-only feed of its own. It assumes you can already log in to the console: see Reaching the console (see `integration/console-transports.md`) and Auth and tokens (see `integration/auth-and-tokens.md`).

## Where events come from

`Alta.Console.ConsoleEvents` holds 16 static `ConsoleEvent<T>` fields for gameplay events, and `ConsoleLogEvents` holds 6 log streams. `ConsoleEventProcessor`'s static constructor puts both into one name-keyed dictionary, so `ConsoleEventProcessor.Subscribe(name, handler)`, the same lookup `websocket subscribe` uses, reaches every one of them by name. `ConsoleEvent<T>.Invoke(Func<T>)` only builds a payload when something listens, so an event with no listeners costs nothing. Keep that property: attach handlers only while someone is consuming.

There are two ways to get events out of a server:

- **The 1760 WebSocket console** on stock [TavernLib](https://github.com/ModdingTavern/TavernLib) and [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) servers. You subscribe per event with a console command and pushes arrive on the same socket as your command replies. Verified live on [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.2. This is what the public libraries use.
- **A push-only WebSocket served by a server mod**, which subscribes in process with `ConsoleEventProcessor.Subscribe` and pushes every frame to its own clients. Described below as a technique.

Subscriptions cannot work over REST `/console`. `websocket subscribe` needs `WebSocketCommandHandler.Current != null`, which is only set while a command is running on that WebSocket handler. Use REST for one-shot commands and a WebSocket for events.

## The event catalogue

On a stock server `websocket subscriptions` lists 23 entries, each `{type, HasListeners, name}`:

| Group | Events |
|---|---|
| Players | `PlayerJoined`, `PlayerLeft`, `PlayerStateChanged`, `PlayerKilled`, `PlayerMovedChunk` |
| World and items | `ObjectKilled`, `InventoryChanged`, `PopulationModified` |
| Economy and trade | `AtmBalanceChanged`, `TradeDeckUsed` |
| Trials | `TrialStarted`, `TrialFinished` |
| Moderation | `SocialTabletPlayerBanned`, `SocialTabletPlayerReported` |
| Server | `CommandExecuted`, `ServerSettingsChanged`, `ProfilingData` |
| Log streams | `TraceLog`, `DebugLog`, `InfoLog`, `WarnLog`, `ErrorLog`, `FatalLog` |

That is 16 gameplay events, `ProfilingData` (seen live; an earlier count from the decompile gave 22 and missed it) and 6 log streams. `InventoryChanged`, `PlayerMovedChunk` and `ProfilingData` are chatty. For a general admin feed subscribe to a low-volume set (join, leave, state, killed, command, ban, report, the log levels you need) and leave the chatty ones alone unless you need them.

Payload types seen include `PlayerJoinLeaveData`, `PlayerStateChangeData`, `PlayerKilledData` and `CommandExecutedData` with fields `Command`, `WasSuccessful` and `Message`. Only the join and leave, state change and command shapes are documented from live captures; for the others, capture a frame on your own server before you parse it.

Server mods can add events of their own. [tavernpy](https://github.com/Nyx12012/tavernpy) matches event names case-insensitively and passes unknown names through for that reason, and [tavern-client](https://github.com/Nyx12012/tavern-client)'s `ConsoleEventType` accepts any string next to its list of 23 known names (exported as `CONSOLE_EVENT_TYPES`).

## Subscribing on the 1760 console

Subscribing is an ordinary console command sent as a command frame:

```json
{"id":5,"content":"websocket subscribe PlayerJoined"}
```

The module is `websocket` with three commands:

| Command | Answers |
|---|---|
| `websocket subscribe <EventName>` | `Success`, `Unchanged` (already subscribed) or `NotFound` |
| `websocket unsubscribe <EventName>` | `Success`, then `Unchanged` if repeated |
| `websocket subscriptions` | the list of all 23 entries |

There is no wildcard: subscribe to each event by name ([tavern-client](https://github.com/Nyx12012/tavern-client) throws on `subscribe("*")`). Subscriptions belong to the socket, so a new connection starts with none.

Pushes arrive on the same socket:

```json
{"type":"Subscription","timeStamp":"...","eventType":"PlayerJoined","data":{"user":{"id":1000000000,"username":"Name"},"mode":"OpenVR","position":[0,0,0]}}
```

This is the envelope the old Alta cloud console used, so code written against the cloud feed reads it unchanged. A system message is never an event: real log lines arrive as `Subscription` frames with an `eventType` such as `InfoLog`, while the login reply is a `SystemMessage` that happens to carry `eventType` `InfoLog` too. Dispatch on `type` first.

## Join and leave

`PlayerJoined` and `PlayerLeft` on stock [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.2 fire when the player's client connects or leaves, with the payload `{user:{id, username}, mode:"OpenVR", position:[...]}`. Use `PlayerJoined` for joins, not `PlayerStateChanged` entering `Playing`. Verified live with both public libraries.

This was not always true, and older material says otherwise. On a server whose [TavernLib](https://github.com/ModdingTavern/TavernLib) lacks the patch described next, `PlayerJoined` and `PlayerLeft` never fire, verified live: their `Invoke` sites live in the dead Alta cloud console layer, while the other fourteen gameplay events fire from live game code. [TavernLib](https://github.com/ModdingTavern/TavernLib)'s `ConsoleEventsPatch` makes them fire: a postfix on `Player.InitializePlayerOnServer` for `PlayerJoined`, and a `UserLeft +=` subscription in a constructor postfix on `ServerPlayerConnectionHandlerOld` for `PlayerLeft`. It appears in the 1.4.1 source, but the [TavernLib](https://github.com/ModdingTavern/TavernLib) DLL that [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) 1.8.2 bundled did not contain it; the 1.5.0, 1.5.1 and 1.5.2 DLLs do, and on 1.5.2 the events were seen live. A version string cannot tell 1.4.0 from 1.4.1, so on anything older than 1.5 subscribe and check before you rely on them. Because the leave hook subscribes in a constructor postfix, be ready to de-duplicate.

For a server that does not send them, synthesise both:

- **Join, instant:** look in the already-serialised `PlayerStateChanged` frame for `"state":"Playing"` together with `"isEnter":true`, and de-duplicate against a roster set so a known player re-entering `Playing` emits nothing. The live shape was `{"user":{"id":N,"username":"X"},"state":"Playing","isEnter":true}`.
- **Leave, and any join the sniff missed:** diff `Player.AllPlayers` against the roster every 15 seconds while a consumer is attached, from a server mod (an in-memory walk, no console traffic). From outside, poll `player list` instead.
- Re-seed the roster silently on every attach, so a reconnecting consumer does not get a join storm for players already online.

[tavernpy](https://github.com/Nyx12012/tavernpy) has this built in as `poll_join_leave=True`: while something listens for joins or leaves it polls `player list` every 10 seconds and emits synthetic events with `source` `"poll"` about 20 seconds after the change (`poll_grace`); the first real event from the server stops the polling. That path is tested offline only.

> **Trap: A welcome message sent on join is never seen**
>
> **Cause.** `PlayerJoined` fires on client connect, while the player is still loading. A `player message` within about 15 seconds of it is not displayed.
>
> **Rule.** Wait 25 to 30 seconds before messaging a new player. The example bots of both public libraries wait 30 seconds. Send the message through a library helper so the name and text are sanitised (names limited to `[A-Za-z0-9 _.\-]{1,32}` and sent quoted; control characters, `"` and `\` dropped from text; text capped at 500 characters).
>
> **Check.** Join a test server and watch for the message after the delay.

## Resubscribing after a reconnect

Two live findings shape how a client must subscribe:

- A reconnected session can ignore a subscribe sent as its first command until it has been primed with another command. Both libraries prime with a `websocket subscriptions` round trip (8 second timeout) before reporting ready.
- After a restart, commands are accepted 10 to 30 seconds before events flow.

So both libraries re-send every subscription after each reconnect and again 8, 20 and 40 seconds after connecting (`resubscribeDelaysMs` in [tavern-client](https://github.com/Nyx12012/tavern-client), `settle_delays` in [tavernpy](https://github.com/Nyx12012/tavernpy)). A repeated subscribe answers `Unchanged`, so the repeats are harmless.

> **Trap: Subscribes resent after a timeout, and late replies dropped**
>
> **Cause.** After a server restart no command runs for one to four minutes, then every queued command runs and answers under its original id (the sequence is on Reaching the console (see `integration/console-transports.md`)). An early [tavernpy](https://github.com/Nyx12012/tavernpy) build gave up on a subscribe after its 30 second timeout and discarded the reply when it finally came: the "lost subscribe replies" bug. Resending instead piles up duplicate commands in the queue.
>
> **Rule.** Keep timed-out command ids and match late replies to them. Do not resend an unanswered subscribe for 10 minutes ([tavern-client](https://github.com/Nyx12012/tavern-client)'s `resendUnansweredMs`, [tavernpy](https://github.com/Nyx12012/tavernpy)'s `resend_unanswered`); rely on the settle-window repeats. Never resend a command that changes state just because it timed out.
>
> **Check.** Restart a test server with a subscribed client attached. Events and pings keep flowing during the stall, and the subscribe answers arrive later under the old ids.

> **Trap: Missed events are not replayed**
>
> **Cause.** The feed pushes live events only. Nothing we have seen keeps a history or lets a client ask for what happened while it was disconnected, so events during a reconnect or the restart window are simply gone.
>
> **Rule.** Anything that must be exact (who is online, a balance) is re-read with a command after every `ready`, not reconstructed from events. Use events as a trigger, and a `player list` as the truth.
>
> **Check.** Disconnect a client, have a player join and leave, reconnect, and confirm your state still matches `player list`.

A fake console used in offline tests must answer `websocket subscriptions`, or a client that primes with it hangs on every reconnect. It should also refuse a bad token silently, as the real server does. Testing approaches are on Offline check suites (see `testing/offline-suites.md`).

## The log streams

The six `*Log` events carry the server's own log output. They are the cheapest way to watch a server from outside, and the most dangerous to forward.

> **Trap: Credentials leak through a log bridge**
>
> **Cause.** On a [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) 1.8.x stack several log lines carry credential material, join tokens and console tokens among them, some at Warn level. Subscribing to `WarnLog` and posting it to a Discord channel posts those.
>
> **Rule.** Sanitise every line before it leaves the server process or your consumer: drop the known credential lines, replace anything shaped like a JWT or a 64-character hex digest, and refuse a line you cannot sanitise. The same applies to files, webhooks and the raw server log on disk: treat it as holding credentials and never share it unsanitised.
>
> **Check.** Join the server once with the bridge running and search its output for `eyJ` (the start of every JWT).

Log call sites are hot and run on arbitrary threads, so a bridge inside the server must never do work in the handler. The pattern: attach by name through `ConsoleEventProcessor.Subscribe`, enqueue only, and flush on the main thread every 0.5 seconds, broadcasting at most 20 frames from a 400-deep queue (about 40 frames per second). On overflow, drop the oldest first and report the drop count in a synthetic `InfoLog` frame, so a log storm cannot bury the socket. Unity's own log can be mirrored into the same envelopes from `Application.logMessageReceivedThreaded` (Log to `InfoLog`, Warning to `WarnLog`, Error and Exception to `ErrorLog`, Assert to `DebugLog`). Keep that mirror an option that is off by default: with both sources on, lines are reported twice.

## A push-only feed from a server mod

A server mod that already serves routes of its own on a loopback port can serve a feed beside them. On stock servers the 1760 console carries every event, which is why the public [tavern-client](https://github.com/Nyx12012/tavern-client) has no second transport.

The exchange is short. The server speaks first and asks for a token. The client sends its console token as the first message. A good token gets one "authenticated" frame and then the events; a bad token gets exactly one rejection frame carrying the reason, and then a close. After auth everything the client sends is ignored except a `ping`, which is answered with a pong. There is no per-client subscription: an authenticated client receives the whole feed. Event frames are the game's own `WebSocketCommandHandler.ResponseData.GetSerialized()` output, the same old cloud envelope as on 1760, so a consumer written for the console reads them unchanged.

Design points worth copying:

- **Game-free socket code.** A `WebSocketModule` subclass that references only EmbedIO and the token check can be compiled outside the game against the game's own `EmbedIO.dll` and hosted on a loopback port by an offline test: auth, frames, ping, host killed, polling fallback, host respawned, reconnect with backoff, feed resumes, clean stop, bad-token rejection. Killing the host stands in for a server restart.
- **Lazy listeners.** Attach the event handlers when the first authenticated client arrives and detach them when the last one leaves, on the main thread, the thread the game fires events from, so no listeners means no cost.
- **Same auth everywhere.** Run the feed and every other route the mod serves through one token check. See Auth and tokens (see `integration/auth-and-tokens.md`).

## The consumer side

A consumer must never let the feed take the application down. Give the event source a module of its own that owns connect, auth, keepalive, a liveness watchdog and reconnect with capped exponential backoff, never throws upward, and emits four signals: up, down, an event frame, and rejected with a reason. Workable defaults: 20 second ping, 30 second maximum backoff, 10 second auth timeout. On a rejection, keep retrying on purpose, because keys and allowlists can be fixed on the server without restarting the consumer. While the feed is down, keep working on commands and polling.

The public libraries expose the same lifecycle: [tavern-client](https://github.com/Nyx12012/tavern-client) emits `ready`, `close`, `rejected`, `event` and `late`; [tavernpy](https://github.com/Nyx12012/tavernpy) accepts `"ready"` (again after every reconnect), `"close"`, `"rejected"` and `"event"` in `on()`, alongside handlers for named events. `ready` after a reconnect is your cue to re-read state. Library details are on Client libraries (see `integration/client-libraries.md`), and a bot built on this feed is on Discord bots (see `integration/discord-bots.md`).

> **Check: Prove a feed consumer works**
>
> 1. Subscribe to `PlayerJoined`, `PlayerLeft` and `CommandExecuted`; each answers `Success`, and a second subscribe answers `Unchanged`.
> 2. Join with a test client and see `PlayerJoined` with the user's id and name; leave and see `PlayerLeft`.
> 3. Run any command and see `CommandExecuted` with `WasSuccessful`.
> 4. Restart the server with the consumer attached. It reconnects, primes, resubscribes, does not resend unanswered subscribes, and events resume without a join storm.
> 5. With a log stream subscribed, join once and confirm no JWT reaches your output.


---

# The game channel link

File: `integration/game-channel.md`

A custom message type for richer two-way traffic between the game and another process.

A client mod that needs data only the server has (a bank balance, a shop catalogue, what another player just did) has two choices: open a new socket to the server, or ride the connection the player already holds. This page describes the second route: one custom network message type on the game's own KCP connection, with a small framed protocol on top. It covers the wire rules the game imposes, a frame format, the handshake and identity rules, rate limits, requests and push events, and the traps. Read it before you design any request and answer traffic between a server mod and a client mod. For the general mechanics of sending your own messages, see custom network messages (see `server/custom-messages.md`); for a two-sided design that stays honest, see designing a two-sided mod (see `server/two-sided-mods.md`).

The technique is verified live: the codec round trip, the handshake after spawn, rate limiting without a disconnect, a welcome carrying the player's real id and a live balance read all ran on a real server, and pushes and a relay between players ran live in parts.

## Why a message type and not a socket

A second socket means a second port to open, a pairing step to tie the socket to a player, and a second identity problem. A message type on the existing KCP connection has none of that:

- No new listener and no exposed port. Nothing changes in the firewall.
- No pairing. The server already knows which connection a frame arrived on.
- A vanilla client never sees a byte of it, because the server only sends to clients that asked (see the handshake below).

Which identity to trust for that connection is a separate question, answered under [identity](#identity-read-the-login-never-the-avatar).

## Wire rules the game imposes

These were read from the game's own code and confirmed on installed binaries. Do not re-derive them.

### Message type width

Vanilla serializes `MessageType` in 5 bits: `MessageProcessor.ProcessSingleMessageFromData` calls `SerializeBits(ref value, 5)`, so legal values are 0 to 31. The native enum `Alta.Networking.MessageType` ends at `VoiceChat = 30` (community voice mods use 30). Stock gaps exist at 3, 5, 8, 14, 16, 18, 19 and 27, and 31 is free; nothing native references it.

[TavernLib](https://github.com/ModdingTavern/TavernLib) widens the field to 8 bits. Its `TavernLib.Patches.MessageExpanderPatch` prefixes `MessageProcessor.ProcessSingleMessageFromData` (read) and `OutgoingPacketManager.StartSerialize` (write) with `SerializeBits(ref x, 8)`. [TavernLib](https://github.com/ModdingTavern/TavernLib) runs on the server and on every launcher client, so a [TavernLib](https://github.com/ModdingTavern/TavernLib) to [TavernLib](https://github.com/ModdingTavern/TavernLib) link can use types up to 255. This was checked against [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.1. [TavernLib](https://github.com/ModdingTavern/TavernLib) itself sends 32 and 33.

> **Trap: A stock client on a TavernLib server never finishes joining**
>
> **Cause.** The widening is not graceful. A stock client writes its `RequestJoin` with a 5-bit type, and a [TavernLib](https://github.com/ModdingTavern/TavernLib) server reads 8 bits, so the type and payload are misread and the join never completes.
>
> **Rule.** Before you register a type above 31, confirm both ends carry [TavernLib](https://github.com/ModdingTavern/TavernLib)'s prefixes on those two methods with `Harmony.GetPatchInfo`. Below 32 works against any server.
>
> **Check.** Log the owners of the prefixes on `ProcessSingleMessageFromData` and `StartSerialize` at startup on both sides.

### Unknown types, dispatch and handler faults

- An unknown type is graceful in both directions. With no handler, the game logs `Unsupported message type` and skips the message using its length prefix (messages are `[len:ushort][body]` inside a packet). No throw, no disconnect. That covers a modded client on a vanilla server and an extra type between two [TavernLib](https://github.com/ModdingTavern/TavernLib) ends.
- Dispatch is a `Dictionary<MessageType, SerializeConnectionMethod>` per `Connection`. `SetHandler` overwrites, so two mods on the same number means one of them silently stops receiving.
- A throwing handler loses its message, not the session. The dispatcher (`HandleMessage` in `Root.Township`) catches handler exceptions per message, so a bug in your handler shows as lost messages and `Message Handler` errors in the log, never a crash or a kick.
- Client inbound packets arrive through `ClientPacketReceiver.Process` and then `Connection.ReceivePacket(int, ArraySegment<byte>)`, once per packet on the main thread, so a plain field write there (a last-inbound timestamp, say) needs no lock.

### Size cap and channels

- A message is capped at about 1100 bytes. `KcpTransport.PacketSize` is 1200, `OutgoingPacketManager.PacketSize` is 1200 minus 100, and `Send` refuses when `byteCount + 2 + 1 > 1100` with `Message too large`. There is no fragmentation above KCP. The receive buffer is 8 KB, but 1100 governs. You must chunk at the application layer.
- Channels are `ConnectionChannel` assets from `GlobalSettings<NetworkingSettings>.Instance.Channels`. `isReliable` defaults to true and maps to kcp2k `KcpChannel.Reliable`, which is reliable and ordered, so chunk reassembly is plain concatenation. `MaximumSendInterval` drives an automatic flush (default 0.03 s), so you never flush by hand.

> **Trap: A client is kicked when the server pushes a lot**
>
> **Cause.** When 64 packets are queued on the reliable channel, the transport force-disconnects the client.
>
> **Rule.** Keep server pushes small and throttled, and drop on overflow instead of queueing. A push bucket of burst 4, refill 2 per second, is enough.
>
> **Check.** Flood pushes at one test client and watch your drop counter rise while the client stays connected.

### Serialization primitives

`Alta.Serialization.Stream` provides `SerializeBits(ref uint, n)` and `SerializeString(ref string, Stream.StringEncoding.UTF8)`. `StringEncoding` is nested inside `Stream`, not a top-level enum. Writing uses `StreamWriter(uint[])` followed by `AlignAndFlush()`; reading uses `StreamReader(uint[], int)`.

## Attaching to connections

The server needs no Harmony patch. `ISocket` publicly exposes `ConnectionCreated`, `SocketDestroyed` and `Connections`. Reach it through `Alta.Networking.Socket.Current`, retry from `OnUpdate` until it is a server with a transport socket, then subscribe and catch up on connections that were already open:

```csharp
bool TryAttach()
{
    ISocket s = Alta.Networking.Socket.Current;
    if (s == null || !s.IsServer || s.TransportSocket == null) return false;
    s.ConnectionCreated += OnConnectionCreated;
    s.SocketDestroyed  += OnSocketDestroyed;
    foreach (Connection c in s.Connections) Register(c);
    return true;
}

void Register(Connection connection)
{
    connection.SetHandler((MessageType)31, Receive);
    connection.Disconnected += OnDisconnected;
}
```

The client attaches with exactly one Harmony postfix on `ConnectToServerUtility.SetupConnectionToServer`. It is private static and its parameter is named `connection`; Harmony binds hook arguments by name, so your postfix parameter must use that name too.

## Frame format

One codec method serves both directions. That is the point: encode and decode cannot drift, because they are the same code. The server and client copies are the same six lines in two files and must be kept identical.

```csharp
static void Codec(AltaStream s, ref uint ver, ref uint kind, ref uint reqId,
                  ref uint seq, ref uint fin, ref string payload)
{
    s.SerializeBits(ref ver,   8);
    s.SerializeBits(ref kind,  8);
    s.SerializeBits(ref reqId, 16);
    s.SerializeBits(ref seq,   16);
    s.SerializeBits(ref fin,   8);
    s.SerializeString(ref payload, AltaStream.StringEncoding.UTF8);
}
```

`AltaStream` is an alias for `Alta.Serialization.Stream`. The version byte rarely has to change: keep new requests and new push events additive, and have both sides ignore what they do not know.

A handful of frame kinds is enough for request, answer and push: a hello from the client that says it is modded, a welcome back that carries the protocol version, the mode and the player's identity as the server sees it, a request naming an operation and its arguments, the answer as a series of chunks with the last one flagged final, a short error, and an unsolicited push that only helloed clients receive.

Payloads are JSON written by Newtonsoft with `StringEscapeHandling.EscapeNonAscii`. That guarantees one byte per character, so an 800-character chunk is about 815 bytes on the wire, well under the 1100 cap. Limits that fit: a request payload of at most 2000 characters, a whole response of at most 16000 characters (beyond that the answer is an error saying the response is too large), and a chunk size of 800. `reqId` ties response chunks to their request and `seq` orders the chunks.

## Handshake and modes

- The server sends frames of this type only to connections that have said hello. A vanilla client never receives any.
- Hello is accepted only once `connection.Player != null` and `Player.UserInfo != null`. Before the player has spawned it is silently ignored. The client sends hello up to 3 times, 2.5 s apart, then gives up and shows that there is no link. Against a vanilla or foreign server, that costs at most three `Unsupported message type` lines in that server's log.
- Start in an announce mode: hello and welcome are answered, so the client can show its link state, but every request is refused with an error naming the mode until the operator switches the channel live from the console. Persist the mode across restarts.

Give the server three console verbs for the channel:

- A status verb: socket and channel state, mode, per-client counters and drop counters.
- A mode switch between announce and live.
- A selftest that round-trips a frame through the real `StreamWriter` and `StreamReader` in process, so the serializer shapes are proven with no client connected.

> **Trap: Every request is refused although the channel works**
>
> **Cause.** The persisted mode is back at announce (a fresh server, a wiped config), and the refusal reads like a broken channel.
>
> **Rule.** Start every live test by reading the status verb and switching the mode to live.
>
> **Check.** The status output names the mode before the first request is sent.

## Identity: read the login, never the avatar

The server holds two `UserInfo` objects per player, and only one of them is worth anything.

- `connection.UserInfo` is the login, set once from the join result. On a custom-server join (`ServerInfo.Identifier == -1`) it is built from the claims of the join token. It is the same key the native `atm` module and `PerPlayerManager` use.
- `connection.Player.UserInfo` is the avatar's synced copy. It is data the player's own client supplies, so it proves nothing.

So: stamp identity on the server from `connection.UserInfo`, never from anything the client puts in a frame and never from `connection.Player.UserInfo`. Stock [TavernLib](https://github.com/ModdingTavern/TavernLib) does not check that a join's id belongs to its token, so a server should also run a join guard set to refuse (for example the join guard of [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials), `joinguard_mode=refuse`); without one, a player could play under another account. To tie an avatar to a session, use its server-assigned `NetworkEntity.Identifier`. Which client messages a server must check in general is covered in server trust (see `hosting/server-trust.md`) and players, connections and identity (see `server/players-and-identity.md`).

> **Note: Client-side remote identities start wrong**
>
> On a client, a remote avatar starts with the local user's `UserInfo` until that avatar's first sync arrives. Never read a remote player's identity at spawn time. A client that does so sees the same wrong id for every remote player, while the server's view is correct.

## Rate limiting: drop, never disconnect

Each connection has two independent token buckets:

| Bucket | Burst | Refill | When empty |
|---|---|---|---|
| inbound requests | 8 | 2 per second | drop and count |
| outbound pushes | 4 | 2 per second | drop and count |

Malformed frames, a wrong protocol version, oversized payloads and floods are all dropped and counted, never answered with a disconnect. This is deliberate. The reliable channel force-disconnects at 64 queued packets, so no event source on the server may ever be allowed to pressure it, and a misbehaving client should cost itself messages, not cost the server a session.

## What flows over it

### Requests

The request body is one flat class; fields an operation does not use deserialize to defaults.

```csharp
sealed class RequestBody
{
    public string op;
    public string item;
    public int qty;
}
```

Rules for the operations behind it:

- **Answer the caller about the caller.** A balance request returns the balance of the login on that connection, never of a player named in the request.
- **Recompute on the server.** For a purchase the server looks up every price itself and refunds when the spawn fails. The client says what it wants, never what it costs.
- **Gate a risky feature on its own switch.** A feature that spends or grants something gets a mode of its own beside the channel's, so the channel can go live while that feature is still off.

A balance is read through `PerPlayerManager<CentralGoldCoinBank, PlayerGoldBankAccount, PlayerGoldBankAccountData>.Instance.GetContentAsync(id).Content.Quantity`, the game's own money and the same call the native `atm` console module makes. That call returns a `Task`. A mod compiled as C# 5 against net35 references has no `async`/`await`: bridge with `ContinueWith`, hop back to the main thread through a dispatcher, and check the connection still exists before answering (the player may have left while the task ran). Community mods do ship net472 builds with modern compiler output on the same loader, so the language constraint is probably looser than that, but a raised target for a mod like this is research only.

### Push events

A push helper takes a player id and a body, finds the helloed connection for that player, spends a push token and sends one frame. It returns `false` for a vanilla client, a player who left, or an empty bucket, and all three are normal.

Give every push body an event name field (`ev`) for the client to dispatch on. Three shapes cover most needs:

- **A notification for one player:** a header, a body and an optional outcome word.
- **A relay:** one player's action, validated and stamped by the server, sent to every other helloed connection.
- **A state snapshot:** sent at hello and again after every change, so the client can refuse locally what the server would refuse anyway. Make it fail open: a client that never receives the snapshot behaves as it did before.

> **Trap: Turning one feature off also killed every other push**
>
> **Cause.** The client's push handler returned early on one feature's off switch, above the JSON parse, so a player who disabled that feature silently dropped every other event type, and every type added later.
>
> **Rule.** Parse first, then let each feature knob gate only its own `ev`.
>
> **Check.** Turn the option off and confirm the other event types still arrive.

### Validating what the client sends

A relay passes one client's input to other players, so the server checks all of it first. Every enumerated field is validated against a server-side table that mirrors the client's table, so arbitrary strings never cross to other players. The client claims nothing about who acted: the server stamps the sender from the helloed connection's login. Numbers are checked before relay: for a ray, origin components finite with magnitude at most 100000, direction and normal components finite with magnitude at most 2, and a length that is finite and inside a fixed range (for example 0 to 64). Anything else is counted as a malformed client, answered with an error, and never relayed.

> **Trap: The client performs an action in full, then the server answers that it is unknown**
>
> **Cause.** The client's table and the server's table are one table living in two files. An entry present on only one side is an action the client performs in full (animation, sound, wind-up) and the server rejects. In a headset that looks exactly like an input bug, which is the most expensive place to look for a bug that is not there.
>
> **Rule.** Edit both tables together, and enforce it with a source-text test: parse both tables straight from the two source files with regular expressions, read any shared constants from the source instead of assuming them, and assert the same groups, the same entries per group and the same mode per entry.
>
> **Check.** Add an entry on one side only and watch the test fail before anything is compiled.

## Choosing a number

A number below 32, such as the free 31, needs no widening and works against any server. Above 31, numbers are only safe between [TavernLib](https://github.com/ModdingTavern/TavernLib) ends, and there is no central allocator: mods simply pick one. Known collisions exist, 36 and 40 are each claimed by more than one mod, and because `SetHandler` overwrites, the loser of a collision just stops receiving with no error. Check the message number registry (see `reference/message-numbers.md`) before you claim one.

## Delivering files without a channel

For bulk data a channel is the wrong tool. A server can copy bytes into its `Save/Cache` folder and call `ServerCacheManager.EnsureDownloadedToClient`; the client fetches them over HTTP on port 1761 `/cache`, the same path terrain uses, with no chunking. A wipe deletes `Save/Cache`, so re-copy at boot. This is research only: read from the decompile, not confirmed live.

## How to prove it works

> **Check: A new message type, end to end**
>
> 1. Run the in-process selftest on the server with no client connected. It proves the codec against the game's real `StreamWriter` and `StreamReader`.
> 2. Join with the modded client and check the server log for the hello being accepted after spawn, not before.
> 3. Confirm the welcome's id and username equal the login you joined with.
> 4. Send a request in announce mode and expect the refusal; switch to live and expect a real answer.
> 5. Flood requests from one client and confirm the drop counter rises and the client stays connected.
> 6. Join with a vanilla client and confirm it receives nothing and the server logs nothing unusual.

## Related pages

- Custom network messages (see `server/custom-messages.md`) for the general send and receive mechanics.
- Reaching the console (see `integration/console-transports.md`) for the HTTP and websocket routes, which suit outside programs better than a client mod.
- Security posture (see `integration/security-posture.md`) for why the channel adds no exposed port.
- Networking and integration traps (see `traps/networking-and-integration.md`) for the full trap list.


---

# Client libraries

File: `integration/client-libraries.md`

The JavaScript and Python libraries for the console, and others like them.

Every outside program that drives a community server (a Discord bot, a logger, a dashboard) needs the same awkward plumbing: log in to the websocket console, match answers to commands, subscribe to events, survive a server restart without losing or doubling commands. We packaged that plumbing twice, once for Node and once for Python, so a bot becomes connect, command, handle events. This page is the reference for both, with notes on testing a client without a server and on reading a REST reply, and a list of the older libraries by other authors that targeted Alta's cloud. The wire protocol they speak is described in reaching the console (see `integration/console-transports.md`) and the events in the event feed (see `integration/event-feed.md`).

| Library | Language | Talks to | Author | Status |
|---|---|---|---|---|
| [tavern-client](https://github.com/Nyx12012/tavern-client) | TypeScript for Node 18+ | port 1760 websocket console | Shadow | public, verified live |
| [tavernpy](https://github.com/Nyx12012/tavernpy) | Python 3.11+ | port 1760 websocket console | Shadow | public, verified live |
| att-client | JavaScript | Alta's cloud console relay | mdingena | discontinued |
| alta-jsapi | JavaScript | Alta's web API | Alta | discontinued |

## What both public libraries handle for you

[tavern-client](https://github.com/Nyx12012/tavern-client) and [tavernpy](https://github.com/Nyx12012/tavernpy) implement the same rules, all learned against a live stock [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.2 server. If you write your own client, these are the rules you have to reproduce.

- **Login.** Open `ws://<host>:1760` and send the console token as the first frame, raw, not wrapped in JSON. Success is a system message reading `Connection Succeeded, Authenticated as: (Server:0)`.
- **Silent refusal.** A wrong token gets no answer at all and the socket stays open. Both libraries start a 10 s timer after sending the token and treat silence as a refusal. The decompile shows spoken `Invalid Token` or refusal messages too, and both libraries match those, but the live server was silent.
- **Correlation.** Commands go out as `{"id":<int>,"content":"<text>"}` and answers come back as `CommandResult` frames carrying `commandId`. A non-numeric `id` never gets an answer.
- **Frame types.** A frame's `type` can arrive as a name or as an integer index into `SystemMessage`, `Subscription`, `CommandResult`; both are accepted.
- **Priming.** After login both libraries send one `websocket subscriptions` round trip (8 s timeout) before reporting ready, because a reconnected session can ignore a first-command subscribe until it has run another command.
- **Settle window.** Subscriptions are sent again after every reconnect and again at 8, 20 and 40 s after connecting, because events can lag commands by 10 to 30 s on a fresh session.
- **Restart stall.** On a restarted server, the login is accepted at once, [TavernLib](https://github.com/ModdingTavern/TavernLib) commands answer `Command not found` for about 30 s, and then no command runs at all for between 46 and 258 s while the world loads (events, logs and pings keep flowing). Then every queued command runs in order and answers under its original id. Both libraries keep late answers and match them by id, never resend a command after a timeout, and do not resend an unanswered subscribe for 10 minutes. Each logs one line when a stall starts and one when answers return.
- **Reply shape.** `Result` and `ResultString` arrive on every answer, and which one carries the payload depends on the command. Both libraries keep them apart and promote an exception-shaped `ResultString` (`System.Exception: ...` with a null `Result`) to an error. [tavernpy](https://github.com/Nyx12012/tavernpy) also blanks a bare .NET type name (such as ``System.Collections.Generic.List`1[System.Object]``) when a real `Result` sits next to it; [tavern-client](https://github.com/Nyx12012/tavern-client) returns that name unchanged in `resultString`. See the result envelope (see `server/result-envelope.md`).
- **Name and text safety.** A player name must match `[A-Za-z0-9 _.\-]{1,32}` and is sent quoted. Message text loses control characters (below 0x20 and 0x7F), `"` and `\`, is cut to 500 characters, and an empty result after cleaning is refused. The console's tokenizer regroups the line on quotes, so the libraries refuse rather than escape. See the console argument binder (see `server/console-binder.md`).
- **Reconnect.** Capped exponential backoff: [tavern-client](https://github.com/Nyx12012/tavern-client) starts at 1 s and doubles to a 30 s cap with up to 250 ms of jitter; [tavernpy](https://github.com/Nyx12012/tavernpy) retries every 10 s.

> **Trap: A script works, but against the wrong server**
>
> **Cause.** A PC game client opens its own console on `127.0.0.1:1760`. A script run without an explicit host while the game is open talks to your local game, not your server.
>
> **Rule.** Always pass the server's host explicitly. Never rely on the default while a game is running on the same machine.
>
> **Check.** Run `player list` and compare the names with who is actually on the server.

## tavern-client (Node)

```powershell
npm install tavern-client
```

MIT, Node 18 or later, one dependency (`ws`). Version 1.0.0 was the first published release. Version 1.0.1 adds a dual ESM and CommonJS build, so it loads through both `import` and `require`, after a CommonJS bot crashed on 1.0.0 with `ERR_PACKAGE_PATH_NOT_EXPORTED`; it is on npm, and [ATT Admin Bot](https://github.com/Nyx12012/att-admin-bot) installs it from there.

```ts
import { TavernClient, readToken } from "tavern-client";

const tavern = new TavernClient({ host: "127.0.0.1", token: readToken("console_token.txt") });
tavern.on("event", (ev) => console.log(ev.type, ev.data));
await tavern.connect();
await tavern.subscribe("PlayerJoined");
console.log(await tavern.players());
await tavern.message("SomePlayer", "Hello from the console");
```

### Constructor options

`new TavernClient({ ... })` takes:

| Option | Default | Meaning |
|---|---|---|
| `host` | required | server address |
| `port` | `1760` | console port |
| `token` | required | the token string, or a function returning a string or a promise of one; a function is called on every connection attempt, so a replaced token file is picked up |
| `authTimeoutMs` | `10000` | silence after the token that counts as a refusal |
| `commandTimeoutMs` | `30000` | per command |
| `pingIntervalMs` | `20000` | websocket ping; the watchdog drops the socket after `2 x pingInterval + 5 s` of silence |
| `maxBackoffMs` | `30000` | reconnect cap |
| `autoReconnect` | `true` | |
| `resubscribeDelaysMs` | `[8000, 20000, 40000]` | the settle window |
| `retrySubscribeMs` | `15000` | while connected, re-sends every wanted subscription not yet confirmed at this interval (skipping one still in flight, waiting out `resendUnansweredMs`, or answered `NotFound`); `0` turns it off |
| `resendUnansweredMs` | `600000` | how long an unanswered subscribe waits before it is sent again |
| `log` | console | a logging callback `(level, message)`; pass `() => {}` to silence |

### Methods

- `connect(): Promise<void>` rejects with `TokenRefusedError` on refusal, with an overall 30 s connect deadline.
- `command(text, timeoutMs?)` resolves to `{result, resultString, error?}`. A command the server refused still resolves; check `error`. No answer at all rejects with `CommandTimeoutError`.
- `subscribe(type)` returns `"Success"`, `"Unchanged"` (already subscribed), `"NotFound"` or `"Queued"` (while disconnected). `unsubscribe(type)`. There is no wildcard: `subscribe("*")` throws.
- `players()` returns `{id, username}[]`; `message(player, text)` shows text in game; `close()`.
- Getters `connected` and `subscriptions`.
- `readToken(path?)` reads `console_token.txt`, strips a BOM and errors if the file is missing or empty. The default is `%APPDATA%\TheModdingTavern\console_token.txt`, also available as `defaultTokenFile()`.
- Exports `CONSOLE_EVENT_TYPES` (the 23 names a stock server lists) and the type `ConsoleEventType` (the known names, or any string, so events added by server mods work).

### Events and errors

`TavernClient` is an `EventEmitter`. It emits `ready`, `close(why)`, `rejected(why)`, `event({type, data, timeStamp})`, `late(command, result)` for an answer that arrived after its timeout, `line(text)` for log lines, and `error(Error)` (logged once if nobody listens). A system message is never turned into an event, even though system messages carry an `eventType` too (`"InfoLog"` on the login reply), so do not route frames on `eventType` alone: check `type` first.

Errors: `TokenRefusedError`, `NotConnectedError`, `CommandTimeoutError` (carries `command` and `timeoutMs`, and its message says the server may still run the command).

Internally, command ids are a counter that wraps at 2147483647 and the client remembers the last 1000 timed-out commands for late matching.

> **Check: Proven on a live server**
>
> The 1.0.0 release run on a test server read a wrong token as refused in 10.2 s, then survived a server restart: `Command not found`, a 46 s stall, 11 late answers matched in send order with no resend, and a clean close. The public [ATT Admin Bot](https://github.com/Nyx12012/att-admin-bot) is built on this library and leaves reconnecting after a server restart to it: its own code only retries a failed first connect every 15 s and logs a refused token; see Discord bots (see `integration/discord-bots.md`).

## tavernpy (Python)

```powershell
pip install tavernpy
```

Version 1.0.0, MIT, Python 3.11 or newer, one dependency (`aiohttp`). It is the rebuilt successor of py-tale, which talked to Alta's cloud and died with it; the multi-server `Tavern` class keeps py-tale's method names so old bots port with little change.

```python
import asyncio
from tavernpy import Console

console = Console("127.0.0.1", token_file="console_token.txt")

@console.on("PlayerJoined")
async def welcome(event):
    await asyncio.sleep(30)
    await console.message(event.data["user"]["username"], "Welcome to the server!")

async def main():
    async with console:
        print(await console.players())
        await console.run()

asyncio.run(main())
```

The 30 s wait is not decoration: a `player message` sent within about 15 s of `PlayerJoined` is not shown because the player is still loading, and 25 to 30 s works.

### Console

`Console(host="127.0.0.1", port=1760, *, token=None, token_file=None, server_id=None, trace=None, ...)`. Timing keywords, with defaults: `retry=10`, `command_timeout=30`, `ping_interval=30`, `auth_timeout=10`, `settle_delays=(8, 20, 40)`, `prime_timeout=8`, `retry_subscribe=15`, `resend_unanswered=600`, `poll_join_leave=False`, `poll_interval=10`, `poll_grace=20`.

- `await connect(timeout=None)` raises `ConsolePermissionsDenied` for a refused token, `ConsoleCreateFailedException` for a missing or empty token file, `ConsoleTimeoutException` when the timeout runs out. A server that is down is retried every 10 s.
- `start()` connects in the background and never raises; `await run()` waits until `close()`; `close()` or `await aclose()`; the console is also an async context manager.
- `await command(text, timeout=None)` returns a `Reply`.
- `on(name, cb)` or the `@console.on(name)` decorator, and `off`. Callbacks may be plain or async. Besides event names, `on` takes `"ready"` (again after every reconnect), `"close"` (`console.closed` tells a lost connection from your own close), `"rejected"` and `"event"` (every event).
- `await subscribe(name)` and `await unsubscribe(name)` return `"Success"`, `"Unchanged"` or `"NotFound"`.
- `await players()` returns `[Player(username, id)]`; `await message(player, text)`.
- State: `connected`, `closed`, `subscriptions`, `handlers`, `feed_live`.

Event names match in any case and unknown names pass through. `EVENTS` holds the 17 game events (including `ProfilingData`), `LOG_EVENTS` the 6 log streams, `CHATTY` the busy ones (`InventoryChanged`, `PlayerMovedChunk`, `ProfilingData`) and `tavernpy.events.JOIN_LEAVE` the join and leave pair, the only one of the four that the package root does not export. Each callback gets an `Event(type, data, timestamp, source, server_id)`, where `source` is `"feed"` or `"poll"`.

`poll_join_leave=True` is for servers that do not send `PlayerJoined` and `PlayerLeft` natively: while something listens for them, the console polls `player list` every 10 s and emits synthetic events about 20 s after the change, and the first real event from the server stops the polling. Stock [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.x sends both natively, so you rarely need it; this mode is built, not run against a live server.

### Reply

`Reply` keeps the three parts of an answer apart: `result` (structured value), `result_string` (text, with a bare .NET type name blanked) and `error` (set when the server refused). `ok` is `not error`; `check()` raises `CommandFailedException`; `value` is `result` if present, else `result_string`; `text` is a string form; `json()` parses JSON text and unwraps a one-element list of a dict; `raw` is the frame as received; `roster()` reads a player list.

### Many servers

```python
tavern = Tavern()
await tavern.create_console("home", "127.0.0.1", token_file="home_token.txt", ensure_open=True)
await tavern.console_sub("PlayerKilled", on_killed)
reply = await tavern.send_command_console("home", "player list")
```

`Tavern` also has `console_unsub`, `get_active_consoles`, `get_console_subs`, `wait_for_ready`, `run`, `get_console`, `remove_console` and `aclose`. A `console_sub` without a `server_id` covers every console, including ones created later, and returns each server's answer as `{server_id: outcome}`. Keywords given to `Tavern()` go to every `Console` it creates.

### Errors and tracing

Every error subclasses `tavernpy.Error`: `ConsolePermissionsDenied`, `ConsoleTimeoutException`, `ConsoleCreateFailedException`, `ConsoleAlreadyCreatedException`, `CommandTimeoutException`, `ConsoleNotConnectedException`, `ConsoleClosedException`, `CommandFailedException`, `BadPlayerNameException` (also a `ValueError`).

`trace="frames.txt"` or the environment variable `TAVERN_TRACE` appends every frame with a timestamp, console name and direction (`>` sent, `<` received, `*` connection events). The token is written as `***`. `trace=False` turns it off.

> **Check: Proven on a live server**
>
> Built and run against a test server on stock [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.2. The restart stall was found there: an early build dropped late subscribe answers after its 30 s timeout, which looked like lost subscriptions. The release ships 158 passing tests.

## The token both libraries read

On a stock [TavernLib](https://github.com/ModdingTavern/TavernLib) or launcher-hosted server the token is the whole of `console_token.txt` in the server's `TheModdingTavern` app-data folder (`%APPDATA%\TheModdingTavern\console_token.txt` on Windows). The server writes it on first start. It is an HS256 token with the `server_owner` role, signed with the server's `server_secret.key`, and its expiry is set so far out it never expires. The launcher's server tool rewrites it on every start, and headless [TavernLib](https://github.com/ModdingTavern/TavernLib) writes it only when missing; deleting `server_secret.key` changes it. Read the file on every connect rather than once at startup, which is why `token` accepts a function in [tavern-client](https://github.com/Nyx12012/tavern-client).

> **Rule: Keep port 1760 off the internet**
>
> The token runs every console command and the console is plain `ws://`. Connect on the same machine, over a VPN or through an SSH tunnel. See security posture (see `integration/security-posture.md`) and auth and tokens (see `integration/auth-and-tokens.md`).

## Testing a client without a server

A bot or a library can be tested against a small fake of the 1760 console, a websocket server on `127.0.0.1` that plays the server's side of the contract above. What the fake has to do:

- The client speaks first. The first frame is the token and gets the `Connection Succeeded` system message. One known bad token is refused silently, as the real server does; make a spoken refusal an option for the one test that needs it.
- `player list` returns a `Result` list of `{id, username}` objects.
- `websocket subscribe`, `unsubscribe` and `subscriptions` are tracked per connection.
- Any other command gets a `CommandResult` under its `commandId`.

Give the fake a few control commands of its own, so a test can make it emit an event of a given type, withhold a reply, delay a reply, answer with an error (as an `Exception` and as an exception-shaped `ResultString`), drop the socket, and play the restart stall: `Command not found` first, then silence, then every queued answer in order. Let it bind port 0 so the OS picks a free port, and add an option that delays outbound frames. One rule keeps a fake honest: it never invents a wire shape that was not captured from a live server. A fuller fake, with a push-only event feed beside the console, is on Offline check suites (see `testing/offline-suites.md`).

> **Trap: A primed client is ready 8 s late on every reconnect against a fake**
>
> **Cause.** Both libraries prime a session with `websocket subscriptions` before reporting ready. A fake that does not answer it delays `ready` by the 8 s priming timeout on every connect, and each library logs that the priming round trip failed.
>
> **Rule.** Any fake of this console must answer `websocket subscriptions`, and must refuse a bad token silently.
>
> **Check.** Reconnect a client against the fake ten times and confirm `ready` fires each time with no priming warning in the log.

## A client for REST `/console`

Neither library speaks the other console transport: REST `/console`, which only answers on a server whose console gate is patched, and which a server mod can move to a loopback port behind an RS256 check (see Reaching the console (see `integration/console-transports.md`)). A command-line client for that path runs on the server host. It builds an RSA key from the .NET RSA XML parameters, mints a 900 s token and caches it until 60 s before expiry, reads the port from the file the server mod writes, and unwraps the double-encoded REST answer. On a 401 it should tell the user to read the gate's audit log. If the client has an interactive shell, the shell must catch `quit`, `exit` and `q` itself: sent to the server as a command, `quit` shuts the server down.

The reply normaliser is the part everyone gets wrong:

```python
for _ in range(6):
    d = node.get("data", node) if isinstance(node, dict) else node
    if not isinstance(d, dict):
        break
    if d.get("Exception"):
        return "EXCEPTION: " + str(d["Exception"])
    rs = d.get("Result")
    if rs is None or rs == [] or rs == "" or rs == {}:
        rs = d.get("ResultString")
    if not isinstance(rs, str):
        return json.dumps(rs, indent=2) if rs is not None else "(no output)"
    inner = rs.lstrip("﻿").strip()
    if inner.startswith("{") and "CommandResult" in inner:
        node = json.loads(inner)
        continue
    return rs.replace("\r\n", "\n").rstrip()
```

The loop is bounded (at most 6 layers) because the REST body is BOM-prefixed and double-encoded: the inner string is itself a serialized `CommandResult`. The whole function, with its BOM strip and first parse, is on Reaching the console (see `integration/console-transports.md`).

> **Trap: Commands print nothing, or an empty list**
>
> **Cause.** `Result ?? ResultString` (or `dict.get("Result", dict.get("ResultString"))`) falls back only when `Result` is missing. Prose commands send a present but empty `Result`, so the real text is discarded. The mistake is easy to repeat at every call site that reads a reply.
>
> **Rule.** Fall back on absent and on empty (empty list, string or object), once, at the transport boundary.
>
> **Check.** Run `help` and confirm the client prints its text.

How the token is built and verified is in auth and tokens (see `integration/auth-and-tokens.md`).

## Bots built on the same rules

- [ATT Admin Bot](https://github.com/Nyx12012/att-admin-bot), our public Node Discord bot, uses [tavern-client](https://github.com/Nyx12012/tavern-client) for its whole console layer. See Discord bots (see `integration/discord-bots.md`).
- TownwatcherBot by Tavern-Watcher is a Discord bot skeleton with a Python console websocket client for watching events. It speaks the same 1760 wire format directly; research only, read from its source, not run.

## Older libraries by other authors

These targeted Alta's cloud, which is gone. None of them can reach a community server today, but they explain the names and shapes newer code inherited.

- att-client by mdingena was the Node client for Alta's API and its cloud console relay, where each server's websocket console was reached through Alta's services. [tavern-client](https://github.com/Nyx12012/tavern-client) is its successor for self-hosted servers. Discontinued.
- alta-jsapi was Alta's official JavaScript API client. Discontinued.
- py-tale was the Python equivalent; [tavernpy](https://github.com/Nyx12012/tavernpy) replaces it and keeps its multi-server method names.
- [att-voodoo](https://github.com/mdingena/att-voodoo) and [att-voodoo-server](https://github.com/mdingena/att-voodoo-server) by mdingena are the best example of a console consumer with no game mod on either side: voice-driven spellcasting on vanilla servers. A hosted bot joined each server group as a bot account with the Moderator role, which granted console access through the cloud relay. Players sent only predefined requests; the bot turned them into console commands (`spawn string-raw <s>`, `player check-stat`, `set-stat`, `modify-stat <id[,id]> <stat> <delta> <duration> <mult-bool>`, bursts with `repeat N 0.2`) and verified belt items with `player inventory` and `select tostring`. Its design lesson, that every player input is a fixed request the server side translates and checks, still applies. Discontinued with the cloud.

## Related pages

- Reaching the console (see `integration/console-transports.md`) for ports and transports.
- The event feed (see `integration/event-feed.md`) for event names and payloads.
- Console traps (see `traps/console.md`) and networking and integration traps (see `traps/networking-and-integration.md`).


---

# Security posture

File: `integration/security-posture.md`

What is closed, what is deliberately open and what an operator must check.

A modded community server has more doors than its owner usually realises: the game's own console sockets, a web server that also serves terrain, the launcher's join listener, and whatever consoles, feeds and panels the mods add. This page lists every one of them, says which must never face the internet and why, which one is open on purpose, how to reach the closed ones safely, and the mistakes that expose a server or lock its owner out. It is written for server operators and for authors of mods that add an outside surface. The ports themselves are listed in full in network ports (see `reference/ports.md`); how a console client authenticates is in auth and tokens (see `integration/auth-and-tokens.md`).

## The model in one paragraph

The server's only job at each door is to authenticate the caller and admit or reject. It never decides whether a specific command is allowed. Once admitted, a caller is fully trusted. Per-command policy lives in whichever client sits in front: a Discord bot maps Discord roles to allowed commands and filters before it forwards anything, and untrusted users never hold a console token at all. This keeps the server-side gate small enough to audit. The consequence is blunt: anyone who reaches a console door with a valid token owns the server, so the doors themselves must be unreachable from the internet.

## Every surface, and its exposure

| Port | What | Exposure rule |
|---|---|---|
| 1757 UDP | the game transport (KCP) | open, it is the game |
| 1758, 1759 TCP | `ServerRemoteConsole` command and logging sockets | never public; [TavernLib](https://github.com/ModdingTavern/TavernLib) closes the 1758 half |
| 1760 TCP | the websocket console on stock [TavernLib](https://github.com/ModdingTavern/TavernLib) and launcher servers | never public |
| 1761 TCP | the game's web server: `/cache`, `/output`, `/console` | must be open, see below |
| 1762 TCP | the launcher's join and auth listener ([TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) 1.8.1 and later) | open, it is the join path |
| a port a mod adds | a console server, an event feed or an admin panel hosted by a server mod | loopback only, reached by tunnel |

### Closed: the consoles

- **1758 and 1759.** The game's raw command and logging sockets take a token as their first message. Nothing on a modded server needs them, and [TavernLib](https://github.com/ModdingTavern/TavernLib)'s `InstantCloseRemoteConsole` postfix closes the command half. Do not port-forward either.
- **1760.** On stock [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.x and launcher-hosted servers this is the real websocket console that [tavern-client](https://github.com/Nyx12012/tavern-client) and [tavernpy](https://github.com/Nyx12012/tavernpy) speak. Its token, `console_token.txt` in the `TheModdingTavern` app-data folder, is an HS256 `server_owner` token that never expires and runs every console command, and the transport is plain `ws://` with no TLS. On [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) 1.8.2 servers it is upstream's own console, and a caller it admits runs every command with no per-command permission check. Treat it as an admin backdoor: same machine, a VPN or an SSH tunnel only.
- **A console server a mod adds.** A server mod that hosts its own `/console`, data routes or event feed binds them to `127.0.0.1` only. A wildcard bind leaves the firewall as the only shield; `/console` runs arbitrary admin commands and must never become publicly routable. A bot and command-line tools reach a loopback server because they run on the same host, and Docker host networking shares the host's loopback. Add new capabilities as new paths on that one server, never as new exposed ports.
- **An admin panel.** Bind it to loopback and reach it over `ssh -L`. Making a panel public is a designed owner action gated on TLS, not a source edit or a config flip: refuse in code any setting that asks for a public bind.

> **Rule: Never port-forward 1758, 1759, 1760 or a console or panel port a mod adds**
>
> Each of them admits a caller with one credential and then trusts it completely. Reach them from the same machine, over a VPN, or through an SSH tunnel.

### Deliberately open: 1761

Port 1761 is one hardcoded EmbedIO server (`Alta.WebServer.WebServerThread`, `public const int Port = 1761`) and it must stay open, because `/cache` on it is the world and terrain download every joining client needs. Its other modules come along: `/output` and the game's own `/console`.

An off-host `POST` to `1761/console` is reachable from the internet and gated only by the token check. An unauthenticated call must return 401; confirm that on your own server. There is a case for leaving the route in place: it is upstream's owner-issued remote console for launcher users, an intended feature. Which tokens it admits depends on the mods that patch the gate (`ServerConsoleManager.ValidateConsoleToken`). [TavernLib](https://github.com/ModdingTavern/TavernLib)'s gate, by its source, admits its own `server_owner` tokens (a stock console token admitted on 1761 is not verified live), and a mod that replaces the verdict admits whatever its own check accepts. Either way, the 1761 `/console` is exactly as safe as the token files are.

If you want it gone on your own server, the surgical shape is a Harmony prefix on `WebServerThread.Create` that returns a server built from the identical module list minus `AltaConsoleModule`. `/cache` and `/output` keep working and `/console` becomes a structural 404 on the public port rather than a password-protected one. This is research only.

`/output` on 1761 (`OutputFolderModule`) is public as well. Look at what that folder holds on your own server, and keep nothing in it that you would not publish.

> **Trap: Players join but the forest is missing**
>
> **Cause.** 1761 was closed or forgotten in the firewall. Buildings come over the game channel, terrain comes over HTTP `/cache` on 1761. The client log shows `ClientCacheManager ... Download failed`, then `ForestGenerator Error generating terrain`.
>
> **Rule.** Keep 1761/tcp open on both IPv4 and IPv6. Do not "fix" the public `/console` by closing the port.
>
> **Check.** Join from outside and walk into the forest; the client log must show no cache download failure.

### Open because it is the join path: 1762

On [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) 1.8.1 and later stacks, 1762 is the join and auth listener (`AuthManager`, bound to `IPAddress.Any`). It cannot be firewalled, because it is how players join. That makes it a public listener anyone can connect to, so a server must not take what a client sends through it as proven.

> **Rule: Run a join guard set to refuse**
>
> Stock [TavernLib](https://github.com/ModdingTavern/TavernLib) does not check that a join's id belongs to its token, so a modified client could play under another account. A server should run a join guard set to refuse, for example the join guard of [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) with `joinguard_mode=refuse`.

More on what a server must check is on server trust (see `hosting/server-trust.md`) and players, connections and identity (see `server/players-and-identity.md`). Pre-1.8.1 headless servers never open 1762 at all.

### Firewall shape that worked

Verified live on a headless Linux host: allow 22, 1757/udp, 1761/tcp, and 1762/tcp, the last even where nothing binds it (so probes are refused rather than dropped, which the launcher's pre-flight tells apart). Opening 1757/tcp as well, as some install scripts do, is harmless and pointless; nothing listens there. Never open 1758, 1759, 1760 or a console or panel port a mod adds.

> **Trap: A Docker port is reachable even though the firewall blocks it**
>
> **Cause.** Docker's iptables rules bypass the host firewall, so a published container port is reachable whatever the firewall says.
>
> **Rule.** Do not rely on the host firewall for anything a container publishes. Bind closed services to loopback inside the process instead. With `network_mode: host` (which the game needs anyway to bind UDP correctly) the process binds directly on the host, so its own loopback binding is what protects it, and for anything bound wider the host firewall becomes the only shield. Never allow a port in the host firewall that is meant to be private just because it seemed to need opening somewhere else.
>
> **Check.** From an outside machine, probe each closed port and expect a refusal.

## Reaching closed surfaces safely

Use an SSH tunnel or a VPN. A tunnel to a loopback-bound service, here the websocket console on 1760, looks like this:

```powershell
ssh -L 11760:127.0.0.1:1760 <SERVER_HOST>
```

Pick a free local port (here 11760) and write the IPv4 literal `127.0.0.1`, not `localhost`: Windows may resolve `localhost` to `::1` while ssh bound only IPv4.

> **Trap: curl: (52) Empty reply from server, through a tunnel**
>
> **Cause.** `ssh -L` accepts the local TCP connection unconditionally and only then tries the remote hop. When the local port is already taken, the channel closes with zero bytes, which looks exactly like a server that accepted and hung up. A common culprit is a tunnel that reuses the remote port number on the local end while a dev tool on your machine already listens on that number.
>
> **Rule.** Never diagnose a server through a tunnel. Prove the server with a request run on the server itself and check its listener with `ss -ltnp`. Then use a different local port.
>
> **Check.** `curl -is http://127.0.0.1:<port>/` on the server returns the page; the same request through the tunnel does not until the local port is changed.

For a bot or panel that must reach a server whose owner opens no ports, the opposite direction works: the server mod dials out. The mod opens an outbound TLS connection to the hosted service, logs in to its own local console on `127.0.0.1:1760` (so the console token never leaves the machine), and relays console frames both ways. Whoever runs the hosted service can then run every console command, so dial out only to a service you would make server owner. The transport is verified on a local test server: a hand-rolled websocket client over `TcpClient` and `SslStream` handles TLS, login and relay in both directions. A complete mod of that kind is research only.

> **Dead end: ClientWebSocket for a pinned outbound connection**
>
> Under the game's Mono, `ClientWebSocket` has no options callback for certificate checks and ignores `ServicePointManager.ServerCertificateValidationCallback`, so it cannot pin a certificate. Setting that global callback is also wrong in any case: it belongs to the whole game process. A per-stream check on `SslStream` works: pin the base64 SHA-256 of `cert.GetPublicKey()` for a self-signed certificate, and accept only when the single error is chain trust, never a name mismatch.

TLS itself is not a problem from a server mod: in-process TLS 1.2 works from a worker thread with `HttpWebRequest` and `ServicePointManager.SecurityProtocol = (SecurityProtocolType)3072`, verified live by [DiscordNotifier](https://github.com/Nyx12012/Discord-Notifier). The server's Mono (5.11.0 with UnityTLS) validates real certificate chains and refuses expired and wrong-name certificates, but does not check revocation. See webhooks from inside the server (see `integration/webhooks-from-the-server.md`).

## Credentials that leak by themselves

Several parts of the stack log secrets. On a [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) 1.8.x stack at least five places log credential material: the auth payload, the join JWT, a whole join-confirmation message at Warn level, and two places inside the game that log console tokens. The raw [TavernLib](https://github.com/ModdingTavern/TavernLib) log on disk prints the join JWT.

> **Trap: Tokens appear in a Discord channel or a shared log**
>
> **Cause.** A log bridge, webhook or "send me the logs" habit forwards whatever the server logged, including join tokens and console tokens.
>
> **Rule.** Sanitise before forwarding anything. A log bridge should drop the `AuthManager` credential lines, replace JWTs and 64-hex digests, and refuse any line it cannot sanitise. A panel view of server logs or server health should mask JWTs for the same reason. Never paste a raw server log into a public place.
>
> **Check.** Join once, then search everything your bridge forwarded for `eyJ` (the start of every JWT).

Two more credential rules:

- A panel or handoff token travels in the URL fragment, never the query string, so it is not sent in `Referer` and never lands in proxy access logs.
- Launch records that hold launch tokens ([BotCore.Server](https://github.com/Nyx12012/att-admin-bot) writes one so that a bot can restart the server) stay on disk on the server and are never sent over the console.

## What a panel exposes, stated plainly

Before you decide to expose any admin web page, say its blast radius out loud. For a session-based panel: an attacker who fully owns a panel session can run every operation in the panel's registry, on every player, with that session's permissions, for as long as the session lives. Plain HTTP on a public interface loses not only confidentiality (a passive tap reads the bearer session id) but integrity: an on-path attacker rewrites the security headers, injects script into the page the panel itself serves and reads the session id even where the page keeps it out of reach of other script. The confirm step and the audit trail then run inside a page the attacker controls. That is why a panel should refuse a public bind in code.

The same posture gives a checklist for any web surface a mod adds:

- Bind `127.0.0.1` by default, allow one extra address from config (meant for a VPN or trusted LAN address), and refuse `0.0.0.0`.
- Every request's `Host` header must be the bound address, or it gets 421 (this stops DNS rebinding).
- Every POST needs `Content-Type: application/json` and an `Origin` equal to the panel's own (this stops cross-site POSTs).
- CSP `default-src 'self'` with no inline script, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, and `Cache-Control: no-store` on API answers.
- Remote sessions are HttpOnly, SameSite=Strict cookies stored hashed; links are single use and short lived (10 minutes for a one-time staff link); the role is re-read on every request, so removing it locks the person out on the next click.
- An audit line for every action, including denials.
- Identity is always the connection's login (`connection.UserInfo.Username`), never player state that a client can influence.
- Commands run in-process with the staff member's own no-policy `CommandContext`, never the default context.

> **Trap: A staff button runs a command the role should never reach**
>
> **Cause.** `CommandService.Handle` with the default context runs as user `Server`, id 0, which passes `server_owner` gates.
>
> **Rule.** Build an own context for each staff action: `new CommandContext(new UserInfoWithPermissions(id, name, true, policies))` with no owner policy. Gated commands then answer `Command not found`.
>
> **Check.** Run an owner-only command through the staff context and expect `Command not found`.

The preview then commit discipline that panels use for writes is in web admin panels (see `integration/admin-panels.md`) and two-step writes and admin surfaces (see `traps/admin-surfaces.md`).

## Mistakes that open or break a server

- **Wildcard binds.** A console server bound to `*` or `0.0.0.0` makes the firewall the only shield. Bind loopback in code.
- **Treating the token check as command policy.** The gate admits callers; it does not filter commands. Put the policy in the client in front and never hand a console token to anyone you would not make server owner.
- **Two auth mods on one gate.** When two mods both prefix `ServerConsoleManager.ValidateConsoleToken`, returning `false` from one prefix did not reliably skip the other on this build, and the last writer to `__result` won: every console call returned 401 while one mod's audit log said ADMIT. Own the verdict in a postfix, and assert the patch order loudly at startup. Details in auth and tokens (see `integration/auth-and-tokens.md`).
- **A blanket `return true` on the console gate.** The game's original check can never pass while a server runs, so the tempting first patch is one that admits every call. It admits everyone who can reach the port. Replace the check with a real one.
- **Trusting the avatar's identity.** Identity read from the player's avatar is synced state, not proof of who is connected. Authorize on `connection.UserInfo`, the login, and on stock [TavernLib](https://github.com/ModdingTavern/TavernLib) run a join guard set to refuse (the rule in the 1762 section above). See the game channel link (see `integration/game-channel.md`).
- **Building console lines from free text.** A crafted player name with a quote changes which command runs. Refuse quotes, CR and LF in every value; allowlist names; bind numeric ids. See the console argument binder (see `server/console-binder.md`).
- **Exposing the game channel as a port.** It needs none: a custom message type rides the player's existing connection, and the server sends only to clients that said hello.
- **Overwriting a loaded DLL.** Not a security hole, but the usual way an operator "breaks" a hardened server: `scp` over a DLL the running server has memory-mapped gives `BadImageFormatException: Method has zero rva` on unrelated commands. Copy to a `.new` file and rename. See deploying mods (see `hosting/deploying-mods.md`).

## Operator checklist

> **Check: Before a server goes public**
>
> 1. From an outside machine, probe 1758, 1759, 1760 and any console or panel port a mod adds, and expect every one refused.
> 2. From outside, join and load the forest: 1757/udp and 1761/tcp work.
> 3. On the server, list listeners (`ss -ltnp` on Linux, `netstat -an` on Windows) and confirm every console and panel binds `127.0.0.1`.
> 4. Confirm no console token has been copied to a machine or person that should not be server owner.
> 5. Search anything your logs feed (a channel, a webhook, a file share) for `eyJ`.
> 6. If you run two mods that both gate the console, call the console once with each client and confirm the HTTP status agrees with each mod's audit log.

## Related pages

- Reaching the console (see `integration/console-transports.md`) and network ports (see `reference/ports.md`).
- Auth and tokens (see `integration/auth-and-tokens.md`).
- Server trust (see `hosting/server-trust.md`) for the client messages a server must validate.
- Deploy, hosting and operations traps (see `traps/deploy-and-hosting.md`) and networking and integration traps (see `traps/networking-and-integration.md`).


---

# Discord bots

File: `integration/discord-bots.md`

A bot that drives a server through the console.

This page is a case study of [ATT Admin Bot](https://github.com/Nyx12012/att-admin-bot), a Discord bot that runs a self-hosted A Township Tale server from slash commands, and of [BotCore.Server](https://github.com/Nyx12012/att-admin-bot), the server mod that fills the gaps in the stock console for it. Read it when you are building any outside program that sends console commands for people: the transport, the console behaviour you can rely on, how to shape and permission commands, the safety rules, and how to package the result so it does not leak live state.

The tablet menu, menus drawn on the client and crowds of fake players are on In-game bots (see `integration/in-game-bots.md`). The console itself is on Reaching the console (see `integration/console-transports.md`) and Auth and tokens (see `integration/auth-and-tokens.md`).

## Three ways to drive a server from outside

There are three shapes in use, and a bot project usually ends up with more than one of them:

1. **A console client.** A separate process (here Node with discord.js) opens the server's admin console and runs commands as the server owner. This is the [Admin Bot](https://github.com/Nyx12012/att-admin-bot).
2. **A server mod that serves a page** and runs commands in-process with `CommandService.Handle`. See Web admin panels (see `integration/admin-panels.md`).
3. **A server mod that adds commands and network messages** the stock console lacks, plus a client mod that draws a menu for players. This is [BotCore.Server](https://github.com/Nyx12012/att-admin-bot) plus [BotCore.Client](https://github.com/Nyx12012/att-admin-bot).

A rule that runs under all of them: the stock console was built for the server owner. Whatever you put in front of it decides who else can reach it.

## The bot at a glance

The [Admin Bot](https://github.com/Nyx12012/att-admin-bot) is public, MIT licensed, by Shadow. It is built on [tavern-client](https://github.com/Nyx12012/tavern-client), the public console client package. That package already handles restart stalls, late replies and a token that is silently refused, so the bot leaves reconnecting to it: its own code only retries a failed first connect every 15 s and logs a refused token. It targets stock [TavernLib](https://github.com/ModdingTavern/TavernLib) only (1.5.3 or 1.5.4 on a [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) server) and needs Node 18.17 or newer and a Discord application. [BotCore.Server](https://github.com/Nyx12012/att-admin-bot) is optional, and needed for the economy and the tablet.

Scale at the 2.3 line: 59 slash commands, registered per Discord server (instant, no global registration wait), with most subcommands also available as tablet forms. The bot needs no privileged Discord intents. A bot that does ask for `GuildMembers` or `MessageContent` must have them switched on in the Developer Portal, or the gateway refuses the login.

Source layout, which is a reasonable template for any bot of this kind:

- `src/index.js`, `src/bot.js`, `src/config.js`, `src/autostart.js`
- `src/commands/*.js`: one file per slash command, exporting one command object or an array of them
- `src/core/`: `registry.js` (loads commands, checks permission, defers, audits), `context.js`, `permissions.js`, `store.js`, `audit.js`, `targets.js`, `materials.js`, `items.js`, `opts.js`, `autocomplete.js`, `ui.js`, `tabletctx.js`
- `src/features/`: long-lived modules (`cleanup`, `plots`, `economy`, `links`, `logs`, `playerlist`, `alchemy`, `power`, `tablet`, `markers`, `bans`, `stats`, `reports`, `announce`, `autobuff`)
- `src/game/server.js` (`GameServer`) and `src/game/text.js` (quoting helpers and `UserError`)
- `src/tablet/` (`engine`, `forms`, `pages`, `ui`), which builds every tablet page
- `botcore/`: the C# source of the server and client mods

The public style is strict: no comments in JS, C#, `.ps1`, `.bat` or `.sh` files, no em or en dashes, no tokens in examples.

## Transport: the `GameServer` class

`GameServer` wraps a `TavernClient`. Its constructor takes `{id, name, guildId, host, port, token | tokenFile}` and an optional `options.client` seam, which lets a different transport (a tunnel client, for example) be plugged in without touching any command.

On a stock [TavernLib](https://github.com/ModdingTavern/TavernLib) server the console is a Fleck WebSocket on port 1760. The token is the text of `console_token.txt` under `%APPDATA%/TheModdingTavern/` (a Linux host that runs the server under Wine has the same path inside its wine prefix), sent as the first frame. It is a never-expiring HS256 `server_owner` JWT signed with the server's `server_secret.key`.

> **Rule: Read the token file on every connect**
>
> The launcher rewrites `console_token.txt` on every server start. A bot that reads it once at boot works until the first server restart and then fails authentication forever. `GameServer` takes a `tokenFile` and re-reads it each time it connects.

The wire, for reference (details on Reaching the console (see `integration/console-transports.md`)):

- Login reply: a `SystemMessage` frame whose data reads `Connection Succeeded, Authenticated as: (Server:0)`.
- Request: `{id: <uint>, content: "<command>"}`. A non-numeric id never gets a reply.
- Reply: `{type: "CommandResult", commandId, data: {ResultString, Result?, Exception?}}`.
- Events: send `websocket subscribe <Event>`, then receive `{type: "Subscription", eventType, data}` frames. Subscribing before anyone has joined works.

The bot subscribes to `InventoryChanged` and `CommandExecuted` only while a feature needs them, and always to these events: `PlayerJoined`, `PlayerLeft`, `PlayerKilled`, `PlayerStateChanged`, `PlayerMovedChunk`, `ObjectKilled`, `ServerSettingsChanged`, `SocialTabletPlayerReported`, `SocialTabletPlayerBanned`, `AtmBalanceChanged`, `TradeDeckUsed`, `PopulationModified`, `TrialStarted`, `TrialFinished`, and `BotCoreTablet` ([BotCore](https://github.com/Nyx12012/att-admin-bot)'s own event). Payload shapes verified live: `PlayerMovedChunk` carries `{player: {id, username}, oldChunk: "Chunk 21-34", newChunk}`; `PlayerStateChanged` carries `{user, state: "Downed", isEnter}`; a fall death fires `PlayerKilled` with source `FallDamage`; `InventoryChanged` carries the save string and the change type as a word. `CommandExecuted {Command, WasSuccessful, Message}` fires for every console command, so leave it off unless you want the noise. More on the event feed (see `integration/event-feed.md`).

Connection management: one connect attempt in flight at a time and a retry every 15 seconds, with one warning line for each failed attempt. A reconnect loop without the in-flight guard can make over a thousand attempts, and twice as many log lines, in a ten-minute outage. Logging once per outage instead of once per attempt keeps the log readable. The roster is refreshed with `player list` every 60 seconds, and [tavern-client](https://github.com/Nyx12012/tavern-client) itself backs off to about 30 seconds.

### Reading a reply

Every reply has two fields, `Result` and `ResultString`, and which one carries the answer depends on the command. Data commands put only a `System.*` type name in `ResultString` and the real data in `Result`. Void commands answer `Success`. The bot reads replies through one helper:

```js
async value(command, options) {
  const r = await this.run(command, options);
  if (r.result != null && !(typeof r.result === 'string' && r.result.trim() === '')) return r.result;
  return r.resultString;
}
```

> **Trap: A command \"says nothing\" and gets blamed on the connection**
>
> **Cause.** `Result ?? ResultString` only falls through on `null` or `undefined`. A command that answers `Result: ""` and puts its text in `ResultString` returns an empty string. Written out in each command file, the line comes back with every new file, and the symptom reads as a connection or player-state bug.
>
> **Rule.** One helper for every reply. An empty array is a real answer (nobody online) and must not be discarded. For ids, `||` is wrong the other way: id `0` is falsy, so use `??`. Know which falsy values are real answers before you pick a fallback operator.
>
> **Check.** Grep the bot for `??` next to `Result` and `ResultString`, and unit test the helper with a blank `Result`.

A console client can also split the helper three ways. One function returns the payload with its type intact (array, object, string, number) for code that branches on it; it treats only a blank string as absent. One flattens the payload to a display string, with `JSON.stringify` for objects and arrays instead of dropping them. One parses the payload as JSON, because mod commands that answer JSON still arrive over the console as text, and one missing `JSON.parse` makes a working command look dead. The JSON reader also unwraps the one-element array around an object that some commands answer, and returns `null` on anything unparseable instead of throwing, so callers need no try/catch of their own.

Two more console facts the bot is built around:

- A console command that throws shows only `Exception has been thrown by the target of an invocation.` on the 1760 console. Any verb the bot reads therefore answers plain text such as `error no player` or `unknown` instead of throwing, so the bot can tell the user why.
- The game's console keeps a dead WebSocket subscriber until it next sends something to it: `HasListeners` stayed true for over 30 seconds after the bot was killed. [BotCore.Server](https://github.com/Nyx12012/att-admin-bot) pings the `BotCoreTablet` event with id `-1` every 5 seconds so dead listeners are dropped, and the bot ignores ids below zero.

### Probing for BotCore

On every connect the bot sends `botcore version` and expects a reply matching `/^BotCore \d/`. While [BotCore.Server](https://github.com/Nyx12012/att-admin-bot) is unknown the probe repeats every minute. When it is absent, commands that need it probe once more, then refuse with "needs the [BotCore](https://github.com/Nyx12012/att-admin-bot) server mod" and send nothing else. Player lookups for the ATM and mail go through `botcore user "<name>"`, which answers `online|offline <id> <name>`.

## What the stock console really does

These are the facts the bot depends on, verified on a local test server. Several of them contradict an earlier reading of the decompiled code, which is why they are worth stating.

- `wacky destroy-free <hash> [chunk]` removes only items on the ground. A held item (its `ChunkingParent` is the hand) and a bagged one survive. It answers `Success` with no count. `wacky destroyall` reaches loaded chunks only, and by the decompile (not checked live) it also deletes from storage, so it is not used for cleanup.
- `select get <id>` reports `ChunkingParent`: `0` means loose on the ground, otherwise it is the id of whatever holds or docks it. `select find <player> 100000` lists every loaded entity (4,550 in 109 ms in one measurement), docked items included, with names like `X(Clone)`. Twenty parallel `select get` calls took 35 ms. Shelves and open crates have no docks, so items on them count as loose; a Storage Chest has a `PickupDockGroup` and is safe.
- `debug count <prefab>` prints to the server log only, not to the reply.
- `settings list server` returns all settings as JSON (`DecayMultiplier`, `FixedDaytime` of `-1`, `SpawningRateMultiplier`); `settings changesetting server X v` applies live; `settings possible` only logs.
- `player set-stat` clamps to the max. `list-stats` returns `{Name, Min, Max, Value}` where `Value` includes modifiers while `set-stat` sets the base. `player check-stat` over the console returns a type name (`TavernLib...StatValue`), so read stats via `list-stats`. `player kill` puts the player into Downed (`DownedStateDuration` 60) and then Dead. `player message * "<text>" <secs>` works. `player inventory` omits empty hands, and the belt is 4 slots with nulls.
- Stock has no `heal`, `god-mode-toggle`, `stats`, ban module or sweep. Native `spawn <player> <prefab>` with an offline target spawns at the world spawn point, and a count above 1 only pouches stackable items. Bans in the bot are therefore bot-side: a banned list with expiry, a kick on join, and a 3 second dedupe window so a quick rejoin is not skipped.
- `trade atm get` and `trade post` fail on stock for every player ("Failed sending request"), because `UserInfoAccess.SearchForUserAsync` asks Alta's web API, which no longer exists. [BotCore.Server](https://github.com/Nyx12012/att-admin-bot) exists largely to fix this.
- `player list` answers usernames only on some builds; `player list-detailed` has ids. [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.4 answers `Success` for an unmatched player name. See the result envelope (see `server/result-envelope.md`).

### Teleporting to coordinates

On stock, `player teleport <p> x,y,z` fails. The working route is a home dance: read `get-home`, `set-home <p> x,y,z`, `teleport <p> Home`, then restore the old home (the default is `[0,0,0]`). The bot holds a lock per player (`homeLocks`) for the sequence and refuses a second teleport for that player while one is running, so two teleports cannot interleave and leave someone with the wrong home.

> **Trap: A coordinate list binds to the wrong overload**
>
> **Cause.** The console binds by type. An integer list such as `100,50,200` can bind to the `SpawnAreaIdentifier` overload instead of a position.
>
> **Rule.** Always send three decimals: `100.000,50.000,200.000`. See the console binder (see `server/console-binder.md`).
>
> **Check.** Teleport to a whole-number spot and confirm where the player lands.

On a server running a mod that implements a working `player teleport "<name>" x.xxx,y.yyy,z.zzz`, send that directly and skip the home dance.

### Spawning, materials and stacks

`spawn` returns the new entity's identifier. The game has one material slot: `PhysicalMaterialPart.CheckArguments` takes the first valid name, so `spawn x 47118 oak redwood` gives Oak and ignores the second word. Names match without spaces and in any case (`carsialloy`). Finished items with no material part, such as the Short Sword (38566), ignore the word. The bot keeps a flag (`m:1`) in `data/items.json` for the 165 of 1,145 prefabs that accept a material, a list made by really spawning all 1,145 on a local test server.

So send one material name, and only for items that have a material part. Two material words do not combine into one metal's look with another's stats: on a Short Sword Blade (55310), `mythril evinonsteelalloy` saved and rendered exactly like `mythril` alone (verified on a local test server).

One console `spawn p <hash> 45` put 45 into one pouch, over Flint's stack size of 30. A stack in this game is one entity plus a dock count: counting entities always gives 1. Read the real count from `dock.QuantityStored`, which the `botcore take ... 0 count all` verb does.

> **Trap: Items in a bag's side pouch are missed**
>
> **Cause.** A side pouch is not in a bag slot. `JointSlot.TryConnect` sets `pouch.SubDocks.Parent = bag.SubDocks`, so the pouch's slots appear only in the bag's `TotalDocks`; `Docks` holds the bag's own slots. A Pouch (38942) docked into a bag slot instead unpacks into a plain stack.
>
> **Rule.** Walk `TotalDocks` with a seen set over a copied list. More on items and containers (see `server/items-and-containers.md`).
>
> **Check.** Put a clipped pouch on a bag and count with both walks.

## Slash command design

A command file exports `{data, access, public, defer, audit, run(ctx)}`. `data` is a `SlashCommandBuilder`. `access` is a level (`everyone`, `admin` or `owner`) or a map from subcommand key to level, with `*` as the default.

The registry builds a key `command.group.sub`, checks `bot.permissions.allows(interaction, key, level, {baseCovers})`, defers the reply ephemerally unless the command is `public`, refreshes the roster if it is older than 15 seconds, runs the command, and audits the outcome as one of `ok`, `denied`, `refused`, `error` or `cancelled`. Expected refusals are thrown as `UserError` and shown to the user. Anything else is logged and the user is told to read the bot window.

The steps for a command that changes game state:

1. Create `src/commands/<name>.js` exporting `data`, `access` and `run(ctx)`.
2. In `run`, resolve the target with `ctx.player()` (online players only) or `ctx.name()` (for options that may be offline: ban, ATM, mail, stats, link, plot trust).
3. Run read-only preconditions first.
4. Send the console lines, holding a lock if the sequence reads, checks and then changes anything.
5. Reply. The registry has already deferred and will audit.

### Permissions

`src/core/permissions.js` resolves in this order: owner ids from the environment, then the Discord server owner; then a per-key grant (lists of `roles` and `users`), where a grant on a base command covers its subcommands unless the leaf is owner-only; then the level (`admin` means the Discord Administrator permission). A grant for a whole command leaves out its owner-only subcommands, which must be granted by name (`kit.give`). `interaction.gameLevel` lets an actor coming from the in-game tablet pass as owner or admin using their [TavernLib](https://github.com/ModdingTavern/TavernLib) roles. See roles and permissions (see `server/roles-and-permissions.md`).

Owner-only by default: `/bot`, `/cmd`, `/cc`, `/string`, `/spawn`, `/kit give`, `/mail`, `/atm add|take|set`, `/alchemy create|hold|edit|delete|toggle|test`, `/report action|clear`, `/chunks wipe`, `/settings set`, `/world`, `/permissions`.

A stricter default is worth copying in any bot: no configuration means Discord Administrator only, never open, and the administrator check fails closed on a missing `member` or `member.permissions` (both happen in DMs and with partial members). A thrown permission check must never look like a denial or an approval.

### Targeting players

`src/core/targets.js` accepts plain digits as the number from the last `/l` list (admin only), `<@id>` as that member's linked player, refuses a role mention, and otherwise treats the text as a name.

Numbers are sticky: a player keeps theirs until they leave, and a freed number goes to the next newcomer. This is so a second admin running `/l` cannot quietly point "3" at someone else. A number whose player left says so instead of guessing. A player whose name is literally digits still resolves when no number matches. `#3` was rejected on purpose, because `#` is read as part of a name.

> **Rule: Keep ownership records by name**
>
> Plot ownership and similar records are kept by player name, not by id, because stock [TavernLib](https://github.com/ModdingTavern/TavernLib) does not check that a join's id belongs to its token. A server should also run a join guard set to refuse (for example the join guard of [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials), `joinguard_mode=refuse`). See players and identity (see `server/players-and-identity.md`).

### Audit and options

Every admin action writes one JSON line under `data/audit/`, optionally mirrored to a Discord channel. Have one audit primitive that slash commands and button clicks both funnel through, because a logging shim built for one path is one refactor away from logging nothing.

`addMaterial` in `src/core/opts.js` gives one `material` option to `/spawn`, `/mail`, `/shop add` and `/sell add`, and `src/core/materials.js` holds the material names. `/sell` keys are `hash` or `hash:material`, and `all:hash` sells every kind the player carries, best price first.

## Feature case studies

### Ground cleanup

Modelled on the old [Town-Cleanup](https://github.com/Ravens-TavL-addons/Town-Cleanup) launcher addon: a periodic `wacky destroy-free <hash>` per rule category, a count threshold, an optional in-game warning (off by default) and the native `DecayMultiplier` knob. There are no protected zones. Presets: spriggull, rocks, cave, trees, mushrooms, rusty, scraps. "Raw meat" means Spriggull Drumstick, not Dais meat. Verified live.

The implementation counts before it deletes: `select find "<name>" 100000`, then `select get` per candidate, keeping only `ChunkingParent == 0` with the same `PrefabHash`, then `wacky destroy-free <hash>`. If the server answers that the command is not found, the bot instead checks each item with a second `select get` and removes it with `wacky destroy <id>`.

> **Rule: Every new cleanup rule starts in preview**
>
> A new rule counts and reports and deletes nothing until someone switches it live. Destructive features ship with a dry run first; see persistence, dry runs and undo (see `server/persistence-and-safety.md`).

> **Trap: \"Clear near me\" killed the player's own tablet**
>
> **Cause.** The summoned Social Tablet floats loose (`SocialTablet : ActionItem`), so a near sweep counted it as ground litter and destroyed it, which ended the tablet session.
>
> **Rule.** The loose check skips anything that is an `ActionItem`. Clean sweep names too: `4646 - Stick(Clone)` was per entity, not per kind.
>
> **Check.** Sweep with the tablet summoned and confirm it survives.

### Plots and the plot tree

Plots claim whole chunks for a player. Anyone who is not the owner or trusted gets a warning or is teleported to a chosen spot; linked Discord admins can enter unless `/plot adminpass` is turned off; `/plot why` explains an allow or a deny. The plot tree is on by default at chunk `17-34`, whole chunk only, and fires on `PlayerMovedChunk` into it (never a periodic sweep), does nothing without a plot, has a 15 second cooldown and skips downed players. `/plot tree action:set chunk:` moves it; `off` saves `tree: null`. Verified live.

`/chunk show` marks a chunk with graves at the corners (the Player Grave has a tall light beam and cannot be picked up) and lamp posts along the sides (Lamp Post and Street Post stay where they are moved). See the chunk grid (see `server/chunks.md`).

### Shop, sell, job roles and the ATM rule

Shop and sell need [BotCore.Server](https://github.com/Nyx12012/att-admin-bot). Bought items arrive in the mailbox as pouches, one per full stack, because `PostBox` calls `SpawnCommandModule.Spawn(prefab, count)`, which only pouches items where `Item.IsStackable`. `/sell` quotes and then does. A sell price at or above the shop price is refused so nobody can print coins, and a sale is capped at that player's buy price minus 1.

Job role rates (`/shop rate role|gamerole buy sell [item]`) are a percent of price: the best buy and the best sell among the player's matching roles, optionally scoped to one item (key `d:<id>|<hash>` for Discord roles, `g:<name>|<hash>` for game roles; `economy.priceFor(rate, hash)` takes the best of the global and that item's rates). Daily limits are optional.

The ATM rule: buy, sell and withdraw are refused within `atmDistance` of an ATM (default 15 m, `/shop atmdistance meters:`, `0` turns it off). The presence check is `select find "<player>" <m>` for a name starting `ATM Coin Bank`, which is prefab 9780. The `ATM Manager` at `0,0,0` has hash `0` and is ignored. The money pouch prefab is 61648. In `trade post '<name>' <hash> <amount>` the count is the first integer of at least 1 among the parameters, in the order `<code> [texture] <amount> [forged]`.

A fix in 2.1.1 is instructive: with no amount, `/sell item` now sends `take ... 0 count` (the `take` verb reads 0 as no limit), and a sale whose payout would push the ATM past 2147483647 is refused before anything is taken.

> **Trap: A double click pays out twice**
>
> **Cause.** A withdraw command reads the balance, checks it, then deducts and posts, with nothing held across the awaits. Discord dispatches the second click while the first is still waiting on the console, so both read the same balance and both pass.
>
> **Rule.** Wrap every read, check, change sequence in one exclusive-run helper, keyed per server and per player. Refuse the overlap, do not queue it: a queue makes the second withdrawal silent. Keep a stale-lock timeout (2 minutes) as a backstop that logs loudly. A `Map` lock is valid only while the bot is the only writer and a single process; otherwise the guard has to move into the server.
>
> **Check.** Fire two overlapping invocations and expect exactly one refusal.

### Alchemy, power and the bot's own process

`/alchemy` lets the owner define recipes: items in front pockets, up to five console commands, give items or a buff, consume items, a cooldown, a delay, a whitelist and an area, with `{player}` and `{caster}` placeholders. `/alchemy hold` gives a buff while an item is carried, and `/alchemy edit` has 25 options. It is a bot feature, unrelated to [the cooking library](https://github.com/Nyx12012/CookingLib).

Server power (`features/power.js`): `/boot`, `/shutdown` and `/restart` replay a launch record [BotCore.Server](https://github.com/Nyx12012/att-admin-bot) writes (`UserData/BotCore/server-start.txt`: pid, exe, working folder and arguments; it holds launch tokens, so it is never sent over the console), or `SERVER_START` in `.env`. Shutdown is `save now` then `quit`, which closes a native Windows server in about 2.7 seconds. `/bot stop|restart` controls the bot itself. On a restart under pm2 it just exits, under a `start.bat` window it exits with code 75 and the batch file starts it again, otherwise it spawns a detached copy. Under pm2 `/bot stop` is refused, because pm2 would start the bot again.

### Autostart and the single-instance lock

[BotCore.Server](https://github.com/Nyx12012/att-admin-bot) can start the bot together with the game server. It scans `UserData` plus one nested level for a folder holding `src/index.js` with the right package name, prefers the copy with a settings file and then the one used last, runs `npm install` hidden through `cmd` into `logs/install.log`, and if needed downloads a Node zip (Node 24.22.2 as of [BotCore](https://github.com/Nyx12012/att-admin-bot) 1.4.0) checked against a hardcoded SHA-256, into `node.part` and then renamed to `node`. All of this runs on a background STA thread with `UseShellExecute=true` and a hidden window, so a bot that outlives the server inherits none of its handles. The off switch is the file `UserData/BotCore/autostart-off.txt`.

The lock is per Discord token and machine wide: `ProgramData/ATT-Admin-Bot/<first 16 hex of sha256>.pid`, plus `data/bot.pid` in the bot folder for the server mod to read. The claim is an exclusive create; a copy that sees another live owner stops; shutdown has a 15 second limit. An older idle-stop was removed in 2.1.0, so the bot stays up until it is stopped. Verified on a local test server. Not tested: two copies on two PCs, and a launcher that reads the server's output.

> **Trap: Notepad saves `.env.txt`**
>
> **Cause.** Windows hides known extensions, so a user who saves `.env` in Notepad gets `.env.txt`, sometimes in UTF-16 or with a BOM.
>
> **Rule.** Accept `.env.txt` and `env`, read BOM and UTF-16 files, and print the folder the bot looked in.

## BotCore.Server

[BotCore.Server](https://github.com/Nyx12012/att-admin-bot) is a C# server mod with one console module, `botcore`. Its first edition had six commands (`version`, `user <name|id>`, `heal <players> [amount]`, `stats <player>`, `sweep count [item]`, `sweep run [item] [max]`, with an optional protect list in `UserData/BotCore/sweep-protect.txt`) and logged `BotCore 1.0.0: 6 commands ready`. To add economy to a stock server: install it in `Mods`, check the log for its boot line (`BotCore 1.6.0: 16 commands ready` in the current release), and let the bot's probe find it; ATM and mail then work through the native `trade atm ...` and `trade post ...`.

The verbs of the released 1.6.0, from the `[Command]` attributes:

| Verb | What it does |
|---|---|
| `version`, `user` | Probe and player lookup |
| `heal`, `stats` | What stock lacks |
| `ground` | Height of the ground under a point |
| `startfile` | Names the file that holds the launch record |
| `stack <prefab>` | Pouch stack size, or `single` |
| `carried` | What a player carries |
| `take <player> <prefab> <max> <mode> ...` | Mode `count` only counts; where is all, hands or belt; material is any, none or a name |
| `sweep count`, `sweep run`, `sweep near <player> <m> count\|run` | Ground cleanup |
| `tablet status`, `tablet roles`, `tablet hello`, `tablet answer` | Tablet gate, and the bot's side of the tablet |

### The resolver: answering a dead web lookup locally

The economy fix is a Harmony prefix (id `botcore.resolver`) on the private `UserInfoAccess.SearchForUserAsync`. It reads private fields by reflection (`isByUsername`, `userIdentifier`, `username`, `hasSearched`, `userInfo`), resolves the player online through `PlayerConverter` first and then from `users.json` under `%APPDATA%/TheModdingTavern/` (`users.<lowercased name>.user_id`), sets `userInfo` and `hasSearched`, and skips the original:

```csharp
MethodInfo target = typeof(UserInfoAccess).GetMethod("SearchForUserAsync", BindingFlags.NonPublic | BindingFlags.Instance);
new HarmonyLib.Harmony("botcore.resolver").Patch(target, new HarmonyMethod(prefix));

static bool SearchPrefix(object __instance, ref Task __result)
{
    _fiUserInfo.SetValue(__instance, resolved);
    _fiHasSearched.SetValue(__instance, true);
    __result = Task.FromResult(true);
    return false;
}
```

If nothing resolves, the lookup stays invalid, so `trade atm` returns 0 and `trade post` refuses. That is deliberate: no phantom `-1` accounts. If a private field is missing on some build, it logs and leaves the economy verbs alone.

> **Rule: Never name a module `player`**
>
> A second console module with the same name replaces [TavernLib](https://github.com/ModdingTavern/TavernLib)'s whole `player` module. Put your verbs in a module of your own (`botcore`). And when zero players match, answer `No connected players matched.`, never an empty success. See modules and console commands (see `server/modules-and-commands.md`).

Verbs that write to a player, such as inventory edits, need more guarding than verbs that read. Gate the module with `[WithPermissionOnly("server_owner")]` and check the caller again in every verb body, keep a kill-switch file that turns all edits off, write a backup before every write, and put edits for offline players in a queue.

### Version history

1.1.0 added autostart. 1.2.0 added `take` and `ground`. 1.4.0 added `carried`, `take` with a material and `startfile`, moved setup to a background thread and added the Node download. 1.4.1 walks `TotalDocks` with a seen set. 1.5.0 split the mod into `BotCore.Server.dll` (formerly `BotCore.dll`; boot refuses while an old `BotCore` assembly is loaded) and `BotCore.Client.dll`. 1.6.0 (16 commands) added `stack`, `sweep near` and `tablet roles`.

With a [BotCore.Server](https://github.com/Nyx12012/att-admin-bot) older than 1.6, `/spawn` items arrive one by one because `botcore stack` does not exist, and `/spawn` says so.

## Injection safety

The console takes a command line, so every player-supplied string you interpolate is an injection point. A convention such as "wrap the name in quotes" is not a defence: it gets applied at six call sites and forgotten at the seventh, and a player-chosen name then reaches the console as written.

- **Names are validated, never escaped.** The console's quoting rules are documented nowhere, so an escaping function is a guess about a parser nobody can read. An allowlist does not need to know the parser: `/^[A-Za-z0-9 _.-]{1,32}$/`, and a helper that throws on anything else.
- **Free text is treated differently.** Refusing every chat message with an apostrophe makes the feature useless, so free text goes through a sanitiser that strips control characters (CR and LF included), `"` and `\`, and reports how many characters it removed. Write the exclusion as an explicit function, not a regex character class: one extra backslash in a regex class turns it into a range that eats most letters and digits.
- **Structured values refuse quotes and newlines.** A shared argument helper throws on a value containing a double quote or a newline.

That makes three helpers: one that quotes a player name and throws on a name outside the allowlist (fail closed), a sanitiser for free text such as a chat message or a ban reason, and the explicit exclusion function behind it. Make one rule of the lint or style test that every console line naming a player goes through the quoting helper, so a new call site cannot skip it.

Three more holes that any bot of this shape should check for:

- **Panel buttons with no permission gate.** A button handler that only looks up the linked player runs for anyone who can press the button. Every button needs the same permission check as the command it stands for.
- **Text triggers gated by channel alone.** Free-text triggers that run admin actions must not be allowed in a channel with no role check. Gate them by channel and by role.
- **A role check that checks one role.** `.some(r => r.name == "Admin", "Owner")` passes `"Owner"` as the `thisArg` of `some`, not as a second name, so only `Admin` is ever matched. Write the names as a list and test each one.

The same rules apply on the panel side; see Web admin panels (see `integration/admin-panels.md`) and server trust (see `hosting/server-trust.md`).

## Player cards and event loggers

A player card is one message with a roster embed, a player picker and a row of per-player action buttons (inventory, stat, message, teleport, kick, kill). The design below is built, not run. The rules that keep it safe:

- Each action is gated by the same permission key its standalone command uses, so existing permission setups apply with no migration.
- Permission is checked twice: when drawing (a forbidden button is drawn disabled, never hidden, because a missing Kick button reads as "kicking is impossible") and again on click (a card can outlive the role that drew it). Someone who holds none of the actions is refused the card.
- Kick and kill ask for a confirm.
- The collector is scoped to the message, with a per-invocation nonce in every custom id (for example `card:<nonce>:pick`), so two admins with two cards open in one channel cannot act on each other's target.
- Card actions reach the command audit under a name of their own (for example `card:<action>`), because a button that kills someone must leave the same trail in the audit as the slash command does.

Four defects to look for in a logger that posts joins, leaves and other events to a channel:

- **Duplicate join and leave lines, one reading `ID: Unknown`.** Both the event feed and a 10 second `player list` poller stay armed until a native frame arrives, and polled frames have no id. Hold polled joins and leaves for a grace period (20 seconds) and cancel the held copy when the feed reports the same player (matched case-insensitively). Mark every frame with its source, feed or poll. The poller re-arms on every feed drop, which is why the duplicates come back after each restart. And only a real `PlayerJoined` or `PlayerLeft` frame retires the poller: an authenticated socket is not proof that events flow.
- **A field that reads `Unknown` on every line.** A logger that prints `data.mode` prints `Unknown` whenever a frame lacks it. A wire capture of a stock [TavernLib](https://github.com/ModdingTavern/TavernLib) console shows `PlayerLeft` frames carrying `mode` (for example `"OpenXR"`), so do not assume the field is always there or always empty. In the same path, `data.user?.id || ...` reports id 0 as unknown; use `??`.
- **Timestamps about six hours off.** `toLocaleTimeString()` formats in the bot host's timezone. Use Discord's `<t:unix:T>` markup, which every reader sees in their own timezone.
- **Events out of order.** Draining batches per event type mixes up their order. Drain one batch per channel, sorted by timestamp, titled "Server Activity" when mixed.

A live "who is online" message has a bug of its own: when it is deleted and reposted on every update, two overlapping updates both post. Edit in place (repost only on Discord error 10008, Unknown Message), keep one serialised, coalescing update chain per server, and sweep stale lists on connect by a footer marker plus legacy titles, never touching any message that has `interaction` or `interactionMetadata`.

## Packaging discipline

Build the bot zip with a pack script and nothing else. A hand-built zip can carry the live bot's runtime state (linked players, permission configuration, pending verifications), and the install step on a server is an overwriting unzip, so such a zip replaces a running server's configuration with stale data from the packager's machine. A hand-built zip also tends to miss what a fresh install needs, such as a config module the bot requires at startup or the lockfile, and then a fresh install crashes.

What the script does:

- Stages the source plus shipped static data, strips `.env` and `*.log` unconditionally, deletes `data/` and puts back only static reference data.
- Ships `.env.example`, `start.bat` and `package-lock.json`: the fresh-install contract.
- Builds the zip with `tar`, not `Compress-Archive`. PowerShell 5.1's `Compress-Archive` writes backslash entry names, which Linux `unzip` extracts as literal file names like `lib\file.js` instead of folders.
- Runs as the closing step after the suites are green, never as a save hook. The zip is never committed: a committed zip can hide a live `.env`.

> **Check: Check a bot zip before it leaves**
>
> List the zip. It must hold `.env.example` and no `.env`, no `data/` state beyond the static files, no logs, and forward-slash paths. See packaging and releasing a mod (see `setup/packaging-and-release.md`).

## Porting a cloud-era bot, and other dead ends

A bot written for Alta's cloud console can be moved to a local console without changing its command files: a transport shim recreates the dead cloud SDK's `Client` and `connection` API (`client.on('ready'|'connect'|'error')`, `openServerConnection(id)`, `connection.send`, `.subscribe`, `.on('close')`) on top of the local console. What goes wrong around a port like that:

> **Dead end: WebSocket to the wrong port, or tokens from a CLI**
>
> A WebSocket client pointed at an HTTP port gets EmbedIO 404s. On stock [TavernLib](https://github.com/ModdingTavern/TavernLib) the console is the 1760 WebSocket with the console token. A client that has to sign tokens of its own should sign them in-process: shelling out to a CLI to mint tokens does not work on a headless Linux host, and a native Node signer does. See Auth and tokens (see `integration/auth-and-tokens.md`).

> **Dead end: Stripping a large bot down to a generic core**
>
> Cutting an inherited bot down to a "generic admin" scope costs more than keeping the tree and fixing its bugs. The dependency strip is worth doing, though: dropping unused packages (voice stack, cloud SDK, databases, tunnels) can take `node_modules` from 234 MB to 24 MB.

> **Trap: Replies parsed as prose are a protocol**
>
> **Cause.** A feature that routes on phrases inside console replies, or pulls ids out of them with a regular expression, breaks with no error when a reply is reworded, even in its punctuation.
>
> **Rule.** If a bot pattern-matches a reply, its exact wording is part of the wire protocol. Grep the bot before changing a reply string, and prefer structured answers.

> **Trap: Two copies of the bot drift**
>
> **Cause.** A second copy of the source tree, maintained separately, ends up ahead on some files and behind on others. A clean merge is not proof that the two match, and a deploy from the wrong copy deletes files a live server relies on.
>
> **Rule.** Treat one copy as canonical, diff both ways, compare blob hashes file by file, and port named fixes instead of copying trees.

## Versions

| Piece | Version | State |
|---|---|---|
| [ATT Admin Bot](https://github.com/Nyx12012/att-admin-bot) | 1.0.0 | First public release, verified on a local test server |
| [ATT Admin Bot](https://github.com/Nyx12012/att-admin-bot) | 2.0 to 2.1.1 | Plot tree, shop, sell, alchemy, `/l` targeting, materials and power (2.1.0), pouch fix (2.1.1) |
| [ATT Admin Bot](https://github.com/Nyx12012/att-admin-bot) | 2.2.0 | Released with [BotCore](https://github.com/Nyx12012/att-admin-bot) 1.5.0, the server and client split and the tablet |
| [ATT Admin Bot](https://github.com/Nyx12012/att-admin-bot) | 2.3.0 to 2.3.5 | Released: form tablet, pouches, job roles |
| [BotCore.Server](https://github.com/Nyx12012/att-admin-bot) | 1.6.0 | Released with the bot |

More traps of this kind are collected on networking and integration traps (see `traps/networking-and-integration.md`).


---

# In-game bots

File: `integration/in-game-bots.md`

Giving a bot a body: a tablet menu, menus drawn on the client, a shared room in the sky and crowds of fake players.

A Discord bot lives outside the game. This page covers the work of bringing a bot into the world. The tablet menu players open in VR is shown through [BotCore.Server](https://github.com/Nyx12012/att-admin-bot) and [BotCore.Client](https://github.com/Nyx12012/att-admin-bot) (the two halves behind [ATT Admin Bot](https://github.com/Nyx12012/att-admin-bot)). After it come techniques for any mod of this kind: a menu drawn entirely on the client, the game's map with live player dots, moving things by a handle the server checks, and a room in the sky that several players share. The page ends with what holds when a server mod puts many fake players on a server at once.

The console side of the bot, its commands and its permissions are on Discord bots (see `integration/discord-bots.md`).

## The two halves

[BotCore](https://github.com/Nyx12012/att-admin-bot) was one DLL until 1.5.0, when it split into `BotCore.Server.dll` and `BotCore.Client.dll`. The server boot refuses to run while an old `BotCore` assembly is still loaded, so a stale DLL in `Mods` is reported instead of fighting the new one.

- **[BotCore.Server](https://github.com/Nyx12012/att-admin-bot)** adds a `botcore` console module the bot drives (see the verb table on Discord bots (see `integration/discord-bots.md`)), owns the server half of a custom network message, and applies a per-page permission gate.
- **[BotCore.Client](https://github.com/Nyx12012/att-admin-bot)** is a PC client mod. It shows a [Bot Menu bubble](https://github.com/Nyx12012/att-admin-bot) on the quick access wheel, and renders tablet pages the bot sends.
- **The bot** builds every page. From 2.3.0 the client is a plain renderer.

Requirements: [BotCore.Client](https://github.com/Nyx12012/att-admin-bot) needs [BotCore.Server](https://github.com/Nyx12012/att-admin-bot) and a connected bot on the server. The bubble does not show on a server without [BotCore.Server](https://github.com/Nyx12012/att-admin-bot) or when the player's roles open no page, and it turns grey while the bot is not connected.

## The wire: message 155

The halves talk over custom message type 155, which only [BotCore](https://github.com/Nyx12012/att-admin-bot) claims in the message number registry (see `reference/message-numbers.md`). It rides the reliable channel and uses one codec for both directions:

```csharp
public static void Codec(AltaStream s, ref uint ver, ref uint kind, ref string payload)
{
    s.SerializeBits(ref ver, 8);
    s.SerializeBits(ref kind, 8);
    s.SerializeString(ref payload, AltaStream.StringEncoding.UTF8);
}
c.Send(_channel, (MessageType)155, delegate(Connection x, AltaStream s) { Codec(s, ref ver, ref k, ref p); });
```

Kinds are `Hello=1` and `Ask=2` from client to server, `Menu=1` and `Answer=2` from server to client. The payload is capped at 900 characters (400 for the route inside an ask). The channel is the reliable `ConnectionChannel` with the smallest `MaximumSendInterval`. The Hello payload is the client's version, and 1.5 clients are told to update.

> **Rule: Wide message types need TavernLib's patches**
>
> An 8-bit message type above the stock range only works when `MessageProcessor.ProcessSingleMessageFromData` and `OutgoingPacketManager.StartSerialize` carry [TavernLib](https://github.com/ModdingTavern/TavernLib)'s Harmony prefixes. `TabletWire.Wide` checks for them before the mod relies on the channel. See custom network messages (see `server/custom-messages.md`).

> **Trap: \"IL Compile Error (unknown location)\" on a connection hook**
>
> **Cause.** Harmony binds hook arguments by name. A parameter named `c` instead of the game's `connection` on a `SetupConnectionToServer` hook fails to compile at patch time.
>
> **Rule.** Name hook arguments exactly as the game method names them. See Harmony patterns (see `client/harmony-patterns.md`).
>
> **Check.** Load the mod and read the Harmony error in the log.

## The server gate

Page rules live in `UserData/BotCore/tablet.txt` and gate each page by role: `everyone`, `nobody`, or role names from the [Server launcher](https://github.com/ModdingTavern/TavernLauncher)'s Edit Roles, such as `owner`, `admin` and `moderator`. Roles come from [TavernLib](https://github.com/ModdingTavern/TavernLib) by reflection on `TavernLib.ModdingApi.Roles.GetRoles` (the [TavernLib roles API](https://github.com/ModdingTavern/TavernLib)). A player whose roles open no page gets an empty menu, so no bubble shows at all.

[BotCore.Server](https://github.com/Nyx12012/att-admin-bot) answers one tablet ask per player at a time and otherwise replies `Wait for the last answer first.`. The client therefore ignores a row pressed while an answer is pending, except Back, and shows `Waiting for the bot`.

## Tablet pages built by the bot

The bubble is a quick access wheel entry (see quick access bubbles (see `client/quick-access-bubbles.md`)). It opens the player's own Social Tablet with a bot page injected into it (see tablet pages (see `client/tablet-pages.md`)).

The bot side lives in `src/tablet/` (`engine`, `forms`, `pages`, `ui`). A fake interaction (`src/core/tabletctx.js`) lets the existing slash commands run unchanged when a tablet row is pressed, so the tablet and Discord share one implementation, one permission check and one audit. Commands that need typed text stay on Discord.

The client works out how many rows fit on the tablet at its native spacing, from 2 to 6. Back is its own arrow button when there is room for one. When there is not, Back takes a row slot, but only on pages more than one step below the menu. The tablet's own Home button always goes back to the menu. Buy offers 1, 5 or 10; Ban offers 1 day, 1 week or Forever.

Pages as of 2.3.0:

- **Shop** and **Sell**
- **Me**: coins, withdraw presets, and a 6-digit link code made in game and accepted by `/link confirm` in Discord (5 wrong tries per 10 minutes)
- **Plots**: list, create where you stand, edit, delete, trust, main plot, arrival spot
- **Players**: bring, teleport to, heal, freeze and unfreeze (speed base 0), kick, ban, kill, god mode, inventory, info
- **Cleanup**, **Server**, **Commands**, **Spawn**, and actions defined with `/cc tablet`

Each page is built from the tablet's own parts: its title is a clone of the `Title` text on the tablet's Recent Players page, and each row is a clone of the tablet's `Add Friend Button`.

The Social Tablet vanishes when its player teleports 6 m away. Any row that moves the player, and any test that does, has to reopen the menu afterwards.

## A menu drawn on the client

A menu can be drawn entirely on the client, with the server doing only what the menu asks of it. Build it from plain GameObjects, never a `NetworkEntity`, so sweeps and saves cannot see it. Draw your own quads, do your own fingertip hit test, and use the game's `TouchScreenKeyboard` for search (see In-game UI surfaces (see `client/ui-surfaces.md`)). Verified on a local test server.

- A 4 by 3 picture grid with tabs and type-to-search works. Keep an LRU of textures (36 is enough) and decode only the pictures on screen.
- A list of what can be spawned is `PrefabManager.AllPrefabs` entries with `CanBeSpawnedThroughCommand`.
- A spawn asked for from the client should run through one server-side code path shared with every other way of spawning, so pouches, undo and the audit all apply. The server denies player bodies, the `ATM Manager` and any hash with no prefab.
- On the server, move things with the game's own `select <id>`, `select move exact` and `select rotate exact`, inside one select lock.
- Key spawn undo by the actor and keep the last few batches. Check ids against the same prefab hash, only within 10 minutes, and drop the record on a server reconnect because entity ids churn on restart (see `server/entities-and-prefabs.md`). Show a batch and ask to confirm before undoing it.

Such a menu can ride the player's Social Tablet: 80 percent of its size, 3 cm above, 15 cm behind, upright, with a dead zone of 3 cm and 5 degrees before it glides after the tablet. A control to pin it fixes it in place, and the keyboard opens beside the tablet on the free hand's side.

> **Trap: Menu text is mirrored, or never draws**
>
> **Cause.** The game's `TextRenderer` faces +z and runs along -x. Text cloned from any donor except the player's own Social Tablet never draws, and the keyboard prefab has no `TextRenderer` at all.
>
> **Rule.** Turn menu text a fixed 180 degrees about Y. Clone text only from the player's own Social Tablet, such as its "Title" text. Refuse to build a menu before the tablet has started.
>
> **Check.** Look at the menu in the game after every visual change. Text bugs do not show up in logs.

Hazy's Item List, a community sheet with a picture per prefab hash, gives build-time item thumbnails: fit them in 96 px as palette PNGs, pack them into one file and join on prefab hash. Credit the set.

Some items cannot be spawned: Darksteel, Bronze Alloy and Steel Alloy Ingot and 27 pickup items lack the spawn mark. For those, `spawn` answers `NetworkPrefab prefab : value was null` and they are not in the spawnable list. Verified on a local test server.

## The game's map with live player dots

A client menu can draw the game's own map texture. It is the private field `MapBoardDirectRenderer.map`, found through `Resources.FindObjectsOfTypeAll`: a 2048 by 2048 texture named `Game_Map_export`, whose corners from `mapBoard.Map` span x from -1688 to 190 and z from -805 to 1073. Put it on a quad with your own mesh UVs to zoom (whole map, 1 km, 200 m, 50 m). Poll the server for player positions every few seconds and send the nearest players that fit one answer: 16 fit in 850 bytes. Verified on a local test server.

> **Trap: Dots land in the wrong place on the map**
>
> **Cause.** `MapBoard.WorldToMapPosition` on the prefab board applies that board's own zoom and offset, which differ from the raw texture.
>
> **Rule.** Map world positions with an inverse lerp over the map corners above.

## Moving things by a handle the server checks

Verified on a local test server:

- **Handles on the client**: draw arrows and rings on the selected thing, and send one move request on release, not during the drag. The server checks that the prefab is the same, that nothing holds it, and a distance cap (50 m), and keeps the move undoable.
- **Fixed steps**: the game's `select move N/S/E/W` moves along the compass; add yaw, tip and roll about the thing's own axes for turns.

> **Trap: A closed fist walking past a pad presses it**
>
> **Cause.** The game's own `TouchScreenMenuBase.UpdateButtonPresses` only skips a hand that holds something.
>
> **Rule.** In your own pads, ignore a hand with `ControllerInput.GrabAxis` of at least 0.5, an index curl of at least 0.75, or anything held.
>
> **Check.** Walk past a pad with a closed fist: nothing fires.

## A shared room in the sky

A room that several invited players share can sit high above the map. The game's Domain looks like the natural home for it and is not:

> **Dead end: A Domain as a shared room**
>
> The game's Domain is one player's pocket. `Domain.Player` is a single creator, `MovePlayerToSpawnPoint` moves the creator again on every join, `playerEntryPoints` is never emptied, slots are 400 m apart, and entering swaps the body. What looks like the server body staying at the entry point is the client rescuing itself from an infinite fall. With two players it breaks. See caves, domains and custom worlds (see `systems/caves-domains-islands.md`).

What works instead, verified on a local test server:

1. A spot high above the map, for example `-300,900,700`, with y within 300 to 990 and x and z within 2040.
2. Before the server moves the player, the client builds a 16 by 16 floor on the game's Ground layer (layer 10, checked against `SmoothLocomotionSettings.StandableMask`, 9472), invisible walls and a void.
3. Then the server teleports the player with the home-point teleport, with god mode on. Only the server decides who is sent there, so only invited players reach the room.
4. Inside, `SmoothLocomotion.IsSafe` is set false, so the sky never becomes the game's rescue spot.
5. Leaving returns the player to where they stood and turns god mode off.

Rejoins: the client remembers the spot and rebuilds the floor when it spawns there, and the server keeps who is inside. On `PlayerJoined` it retries every 3 seconds for up to 60 seconds to send them back. One try is not enough: 4 seconds after the join the teleport throws `Exception has been thrown by the target of an invocation.` because the body has not spawned yet.

> **Rule: Build the floor before the teleport**
>
> A player teleported into the sky before the client-built floor exists falls, and the game's fall rescue then fights you. The order is floor, walls and void first, teleport second.

## On the Quest build

A client menu of any kind meets three differences on the Quest build, verified live on a headset:

> **Quest: Cloned buttons, JSON and the prefab list**
>
> `UnityEventBase.SetPersistentListenerState` is stripped on Quest. Silence the events of a cloned button by setting `ev.m_PersistentCalls.m_Calls[i].m_CallState = Off` for each call, then `ev.m_CallsDirty = true`.
>
> There is no managed Newtonsoft on the headset, so a Quest mod reads payloads with a small JSON reader of its own.
>
> A spawn list built from `PrefabManager.AllPrefabs`, filtered by `CanBeSpawnedThroughCommand` and with 36 prefabs left out by name, held 424 prefabs at first open on the headset, against 1,082 on PC. The PC figure is the 1,118 flagged prefabs on the prefab list (see `reference/prefab-list.md`) less those 36. The cause of the short headset list is unknown.

The rules behind the first two are on the IL2CPP rules (see `quest/il2cpp-rules.md`).

## Crowds of fake players

A server mod can make players itself. A fake player is a real `Player` object on a stub socket: it appears in `player list`, and stock clients draw it as a normal player. The recipe, and what a fake owes the game, are on NPCs and enemies (see `systems/npcs-and-enemies.md`). The points below are what matters once there are many of them, verified on a local test server.

- **Stable ids outside the real range.** Derive each id from the fake's name (a high base plus a hash of the name), so a fake that leaves and comes back returns under the same id and never collides with an account.
- **Other mods are driven through the console.** A fake is dressed by running another mod's command through `CommandService.Handle`, for example `armor wear <name> metal all` from [ArmorRestored](https://github.com/Nyx12012/ArmorRestored). [ArmorRestored](https://github.com/Nyx12012/ArmorRestored) 0.5.0 dresses fakes cleanly because its join check is a `ServerHandler` connection step, which a fake never meets.
- **The server cannot render.** How a fake looks, and what clients draw in its hands, has to be checked from a real client.

Measured cost: the server alone ran at 88.0 fps (11.35 ms frame), with 10 armoured fakes 87.3 fps (11.45 ms). Five fakes left frame time unchanged at about 3.8 ms of work per second and 0.1 KB/s each. The heap grew 3.75 MB a minute while fakes were rejoining every 3.5 minutes or so.

> **Trap: Every fake player disconnects at once, about every 30 seconds**
>
> **Cause.** The stub socket's `OutgoingQueueSize` was a plain counter that only grew, because nothing drains it the way a real socket does, until `ReliableOverflow` disconnected every fake together.
>
> **Rule.** A fake socket reports an empty queue: `public int OutgoingQueueSize => 0;` and `public bool IsFlooded => false;`.
>
> **Check.** Run 10 fakes with armour traffic for several minutes and watch for waves of disconnects.

> **Trap: Clients keep drawing the stick in the fake's hand after it let go**
>
> **Cause.** `StopInteract` with `isFromServer` true lets go on the server only.
>
> **Rule.** Grab with `interactor.StartInteract(pickup, false, true, true)` and release with `interactor.StopInteract(false, true)`, which sends the end of the grab to clients. Empty hands hang naturally at local `(0.25, 0.82, 0.02)`.
>
> **Check.** Watch the fake from a real client after the release. The server's own state does not show what clients draw.

> **Dead end: A crowd of real game clients**
>
> A real client draws and sees what a player would, which a server-made fake cannot, but it is heavy: a windowed client measured 2.4 GB working set, 5.3 GB committed, 2.6 GB of GPU memory and 0.8 of a core. A client started with `-batchmode -nographics` joins but never walks, because flatscreen movement is ticked from a keyboard and mouse, and virtual input devices did not help. Make the crowd from server-made fakes and look at it from one real client. An idle real client is kicked for being AFK after about 10.5 minutes: see flatscreen play (see `client/flatscreen-and-flycam.md`).

## Status

| Piece | Version | State |
|---|---|---|
| [BotCore.Server](https://github.com/Nyx12012/att-admin-bot) | 1.6.0 | Released with the bot |
| [BotCore.Client](https://github.com/Nyx12012/att-admin-bot) | 1.6.1 | Released with the bot |


---

# Web admin panels

File: `integration/admin-panels.md`

Sessions, operations and preview then commit.

A web admin panel is a page that lets staff run server operations from a browser. It is also the easiest way to put the server owner's console on the network by accident. This page describes how to build one as a server mod: where it listens, how a session is minted, how an operation is declared, and how a two-step write is bound to its preview. Every rule on it came from a defect or a threat model. Read it before you mint a panel session, add an operation, or build any two-step write.

Proof levels differ by part. The separate listener, the gate, the handoff, sessions and read operations are verified live. The preview and commit rails are built, not run. Running console commands in process is verified on a local test server.

The console itself is on Reaching the console (see `integration/console-transports.md`). Short versions of the traps below are on two-step writes and admin surfaces (see `traps/admin-surfaces.md`).

## Why a panel lives inside the server

The console's `/console` route runs any admin command. A console server bound to loopback must never become publicly routable, and a panel must never turn into a second way to reach it. One decision follows from that: the server mod serves the page and the data, writes go through console verbs that already carry their own dry run, ceiling and audit, and the data model and command envelope are kept independent of the transport. Anything outside the server, a Discord bot for example, only mints a one-time link.

A panel inside the process also has advantages a bot-hosted page lacks: it reads roles live, it can reuse C# code instead of a console hop, and it keeps working when the bot is down.

## A separate web server, not a route

Give the panel its own `EmbedIO.WebServer` on its own loopback port, rather than a route on the web server that hosts the console. A server that carries `AltaConsoleModule` serves `/console` to everyone who can reach its port, so any module registered beside it inherits `/console`'s exposure. Several EmbedIO web servers in one server process (a console, an event socket, a panel) run side by side without trouble.

Turn the separation into a hard failure at boot: refuse to start the panel listener if any module attached to it is an `AltaConsoleModule`, or if its first module is not the gate described below.

Keep the panel's on switch out of any config file that is generated or merged: a config merge can flip a flag in such a file. A dedicated file whose presence turns the panel on, and which holds only the port, cannot be changed that way. Bind `http://127.0.0.1:<port>` unconditionally, and refuse in code any setting that asks for a public bind.

> **Dead end: A panel on a public interface without TLS**
>
> Plain HTTP on a public bind has no confidentiality (a passive tap reads the session id on every request) and no integrity: an on-path attacker can rewrite the CSP header and inject script into the panel page itself, then read the session id from the closure that exists to protect it. Every mechanism below assumes the page is trustworthy. Someone who fully compromises one session can run every operation in the registry against every player, with that session's permissions, for as long as the session lives. Do not bind a panel to a public interface until TLS is in front of it.

Reach the panel over an SSH tunnel: `ssh -L <free local port>:127.0.0.1:<panel port> <SERVER_HOST>`, then `http://127.0.0.1:<local port>/`. Printing that command in the boot log saves the operator a lookup.

> **Trap: `curl: (52) Empty reply from server` through the tunnel**
>
> **Cause.** `ssh -L` accepts the local TCP connection unconditionally. When the local end of the tunnel is already bound (another local program holds the same port), the channel closes with no bytes, which looks exactly like a hung server.
>
> **Rule.** Use a free local port and the literal `127.0.0.1`, not `localhost`. Never diagnose a server through a tunnel alone.
>
> **Check.** Curl the loopback port on the server itself and list listeners with `ss -ltnp` before trusting any symptom relayed by the tunnel.

## Minting a session: the handoff

A session starts from a handoff, not from a login form. Something the staff member is already signed in to (a Discord bot's slash command is the usual choice) is the only entry point. It mints a single-use RS256 JWT, a handoff and not a session, carrying the invoker's Discord id and the permission keys resolved from their Discord roles, and replies privately with the URL. The token rides in the URL fragment, never the query string: a fragment is never sent in a `Referer` and never lands in an access log. The page reads it once and calls `history.replaceState()` in the same tick, before any other script can read it.

The server validates the handoff offline, in this order:

1. `alg` is `RS256` and `kid` is the one fixed key id the panel expects.
2. A purpose claim is in the payload, and the header is asserted not to carry one. A minimal claim reader returns the first textual match of a claim name; if a future reader scanned the whole token, a header field could shadow a payload field and silently invert the panel and console purposes.
3. The signature verifies against a public key in a directory that holds only panel keys, using `RSACryptoServiceProvider` with PKCS#1 v1.5 and SHA-256, the one RSA path proven on the game's Mono. A missing key file is an unknown signing key.
4. `exp` is checked with a 5 second skew, and with a 120 second handoff a lifetime over 125 seconds is refused as a minting bug or a forgery.
5. A server id claim matches this server's own id, so a link minted for one server does not open another.
6. `jti` is burned once, so even the rightful holder clicking twice fails the second time.
7. `sub` is a bare 5 to 24 digit number (a Discord id shape, never a username) and appears in the panel's own allowlist, separate from the console's allowlist.
8. The permission keys are one comma-separated string claim, each key checked against `[A-Za-z0-9._-]`, at most 40 characters, deduplicated. Not a JSON array, so no second parser has to be correct.

> **Rule: The key directory split is the real control**
>
> The panel's public key lives in its own directory, never in the directory the console's token verifiers read. Those verifiers look only in their own trusted directory, so a handoff posted straight to `/console` dies on an unknown signing key with no purpose logic needed anywhere. Verified on a local test server with a real handoff. Keep the handoff signing key apart from the console signing key on the minting side as well.

## The gate

The gate is a `WebModuleBase` at module index 0, on base route `"/"`, with `IsFinalHandler => false`. Assert all three at boot.

- Route `"/"` matches every request (EmbedIO's `RouteMatcher.Match` returns `UnsafeFromRoot` for a one-character route), so the page, the API routes and the images are all guarded. A gate on the API path alone would leave the page and its scripts open, which is enough to enumerate every operation and key.
- EmbedIO keeps dispatching modules until one calls `SetHandled()`. An allowed request falls through. To deny, the gate must write its own response body and call `SetHandled()`; setting a status code and returning lets the next module serve the page anyway.

In order, the gate resolves the source IP, applies the security headers (on denials too), and refuses an unresolvable IP, an IP not on the allowlist, a temporarily blocked IP, or one over its rate limit. The headers:

```
Cache-Control: no-store
Referrer-Policy: no-referrer
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self';
    img-src 'self' data:; connect-src 'self'; form-action 'none';
    frame-ancestors 'none'; base-uri 'none'; object-src 'none'
```

Fail the build if inline script or an external reference reaches the static files. EmbedIO's `FileModule.SetDefaultCacheHeaders` runs after the gate and overwrites `no-store` with `max-age=0, must-revalidate` on static files; that is harmless as long as static files hold no secrets, and API answers keep `no-store`.

Source IP is one function used by both the gate and the router. `X-Forwarded-For` is refused unless a setting names a trusted proxy; otherwise a proxy in front would collapse every address into one, the allowlist would pass everyone, and the IP pin on sessions would never fire, while a status command still reported the filter as on.

Limits that held up in use: 240 requests a minute per IP, and 10 per 10 seconds on the route that exchanges a handoff. Five failed handoffs from one address block it for 15 minutes; one failure is not enough because an expired link is the ordinary case. The IP allow file is re-read at most once a second, supports CIDR, and an empty or missing list fails closed. The gate catches its own exceptions, logs them, and falls through rather than silently refusing every request.

## Sessions

Sessions are in memory only; a restart drops them all, which is the intended behaviour for an admin surface. A session id is 256 bits from `RNGCryptoServiceProvider`, hex encoded, never a JWT or a cookie, sent as `Authorization: Bearer <sid>`, and held by the page only in a closure.

| Limit | Value | Meaning |
|---|---|---|
| Absolute lifetime | 900 s | Hard lifetime from mint |
| Idle lifetime | 600 s | Dropped if unused this long |
| Preview lifetime | 90 s | How long a preview stays redeemable |
| Sessions per user | 3 | Concurrent sessions per Discord id; oldest evicted |
| Destructive budget | 25 | Destructive commits per session |

Permissions are frozen at mint. Only the bot can read Discord roles, so removing someone's role does not end an open session; an operator command that revokes one session, or all of them, does. A callback from the server into Discord is the wrong fix, because it opens a new inbound trust surface. Sessions are pinned to the IP they were minted from, and a session seen from another address is dropped. A file holding a UTC time before which every session is invalid is read at boot. An idempotency cache (60 seconds) returns the first answer to a retried request with the same client-minted idempotency token. In practice the page mints a fresh token per call, so the cache only serves real retries; the short expiry matters because a polling dashboard stores about ten full answers a minute.

## Routes and envelopes

The API stays small:

| Purpose | Verb |
|---|---|
| Exchange a handoff for a session | POST |
| Who am I, what keys, how long is left | GET |
| Live roster, read in process | GET |
| Operations filtered to this session's grants | GET |
| Dry-run a destructive operation and mint a preview hash | POST |
| Run a read, or commit a previewed write | POST |
| Revoke this session | POST |

A request to run an operation names the operation and carries its arguments by name, a client-minted idempotency token and, for a destructive operation, the preview hash. A success carries the exact console line that ran, so an operator can paste it into the console and reproduce what the panel did. Failures always have one shape (not ok, a short code, a message) with a fixed set of codes: not found, unauthorized, forbidden, invalid argument, preview required, budget spent, preview stale, offline, not previewable and server error. No CORS headers are ever sent.

> **Trap: A declined command renders as a success**
>
> **Cause.** A console verb can answer its own refusal as data, for example `{"ok": false, "err": "..."}`, inside a successful HTTP 200 and a successful console reply. The console ran the command; the command declined.
>
> **Rule.** Check the inner payload's `ok` as well as the envelope's.

## Adding an operation

The operation registry is the only place that builds a console line. There is no free-text command field anywhere: a text box that posts an arbitrary string is `/console` with extra steps. Each operation is a row:

```csharp
public sealed class Operation {
    public string Name;
    public string PermKey;
    public ArgSpec[] Args;
    public string Template;
    public Source From;
    public bool Destructive;
    public bool PreviewSupported;
    public bool RequiresOnline;
    public bool RequiresPreviewHash;
    public string Summary;
    public string ConfirmArg;
}
```

To add one:

1. Pick a permission key. Keep keys fine grained (an admin trusted with a harmless buff is not trusted to empty a backpack), and pin the full key list with a test, so a new key is a deliberate two-file change: the registry and the key list of whatever mints the handoff. A key missing from an old session's list refuses its operation (403) for that session's whole life.
2. Write the row: a `Template` with `{token}` placeholders for a console operation (`From = Console`), or no template for an in-process operation.
3. Give every argument a type from the table below.
4. Mark it `Destructive` if it changes anything. `RequiresPreviewHash` is then set automatically.
5. Verify the whole table at boot. If verification throws, the listener does not start. Set the "configured" flag only after verification passes, so a later operator restart of the panel cannot serve a table that failed its own check.

The rules that boot verification enforces, each from a real failure:

- Every operation has a `PermKey`, or anyone holding any key could call it.
- A console operation has a template; an in-process operation has none and may not declare `RequiresOnline`, because the router checks that only on the console branch and the catalogue would advertise a check that never runs.
- A destructive console operation binding a player id must declare `RequiresOnline`. `PlayerListConverter.ConvertFrom` skips ids it cannot resolve and returns an empty list, so a verb aimed at an offline or mistyped id loops over nothing and returns an empty "success".
- Every `{token}` maps to a declared argument and every declared argument appears in the template.
- Any token that looks like an identity (`player`, `username`, `user`, `name`, `playerid`) must be typed as a player id, never bound by name.
- At most one optional argument, and it is last in both the arguments and the template.
- A two-step verb's `ConfirmArg` is that one trailing optional, typed as an enum accepting only `confirm`. A destructive operation with `PreviewSupported` but no `ConfirmArg` is refused, because previewing it would run it. A destructive operation with a confirm argument but no preview support is refused too.

> **Trap: An omitted optional shifts every argument after it**
>
> **Cause.** The console binds arguments positionally by type. An omitted optional in the middle of a line collapses, so every later argument moves one slot early. Against an `int` the call fails with "Command not found"; against a `string` it silently accepts the wrong value, so a number meant for a later parameter ends up bound to the string one.
>
> **Rule.** At most one optional per template, and it is last. Supply every other optional as a required value; a UI has the value in hand anyway. See the console binder (see `server/console-binder.md`).
>
> **Check.** Render the command with and without the optional and read the console's answer.

### Argument types: refuse, never escape

The console splits arguments on quote characters, so a value containing one changes which command runs. Refuse any string containing `"`, CR or LF, and check the fully rendered line again.

| Type | Accepts |
|---|---|
| `PlayerId` | A positive integer up to `int.MaxValue`, never a name |
| `Int` | A whole number in a declared range |
| `Float` | A finite double in a declared range, rendered with `"R"` formatting |
| `Text` | Up to 120 characters, quotes and newlines refused |
| `Message` | Free text, substituted instead of refused |
| `Enum` | An exact case-insensitive match from a declared list |

A structured value such as an inventory slot or an item reference gets its own type with one strict pattern, never `Text`.

`Message` is the one exception, used only for the body of a message shown to a player: CR and LF become spaces, `"` becomes `'`, the text is capped at 200 characters, and the result records that it changed so the caller can flag it. Refusing a whole sentence over one quote mark is worse than changing it, and substitution is allowed only for this least dangerous row.

## Preview then commit

A two-step verb is a console command that takes a trailing `confirm` argument: without it, the verb answers what it would do and changes nothing. Preview then commit ties a click in the browser to that dry run. Two guarantees, two mechanisms.

**The preview happened.** The hash is SHA-256 over the session id, the operation name, the canonical arguments and the dry run's own answer from the game, each length-prefixed (`name=<len>:<value>;`) so no separator has to be forbidden in a value. Because it covers the game's reply, nobody can compute it without taking the preview, and it changes if the world changed between preview and commit, which turns "the state moved under me" into a clean refusal.

**The commit matches the preview.** A session can hold several previews, so the stored record names the operation and its canonical arguments, and the commit compares both as whole ordinal strings. Without that, a hash minted for one inventory slot would authorise a commit against another. The confirm token is always left out of the canonical form, since it differs by design between the preview (`""`) and the commit (`"confirm"`).

The rest of the binding:

- **The preview is consumed on read.** When the lookup only peeks, one confirmation click authorises every identical commit for 90 seconds, up to the budget of 25.
- **The confirm token is minted on the server from which route runs.** The preview route always renders it empty and the commit route always renders `confirm`, overwriting whatever the caller sent. A hand-made preview request carrying `"confirm": "confirm"` still only previews.
- **The preview route runs the same checks as a commit**: session, permission, arguments and the online gate. Otherwise it would be a side door for reading state. Only destructive operations are previewable; others are answered as not previewable.
- **Two-step verbs get a real dry run.** The panel sends the same line without the confirm token and the console's own verb answers with what it would do. Single-shot verbs (`set-stat`, `damage`, `teleport`, `kill`) get an echo preview: the rendered line is shown and nothing is sent. They still cost a preview, a click and a unit of budget.
- **A refused dry run mints no hash.** The console reply succeeds whether the verb approved or refused, so read the dry run's own approval field strictly: a missing field means no. A refusal goes back to the page as a refused preview with no hash.
- **Order of budget checks.** Peek the budget, then consume the preview, then spend the budget after the record matches. The wrong order burns the preview on a request that is then refused for budget.

> **Check: Proving the preview rails**
>
> Rails tested with no UI caller hide defects: the consumed-on-read, strict-approval and budget-order rules above only showed up with a first real caller. Test a preview path from a real caller, then aim it at an empty slot and expect a refused preview with no hash.

## The console call and the audit trail

A panel that reaches the console over HTTP keeps one backend for it. That backend mints a fresh RS256 console token per call (120 second expiry, claims in the order `UserId, Username, is_verified, Policy, jti, iat, exp`, the same bytes every other signer produces, see auth and tokens (see `integration/auth-and-tokens.md`)) and posts it to the loopback `/console`, one HTTP call per operation with keep-alive and proxy off. Unwrap the reply once, at that boundary, by the rules on Reaching the console (see `integration/console-transports.md`), recursing at most 6 levels into re-wrapped `CommandResult` strings. A void verb such as `kill` answers an empty string on success, so an empty answer is not an error. The alternative with no HTTP hop and no token is [running the command in process](#running-console-commands-in-process).

The audit log is one JSON line per call, append-only, rotated at 8 MB. If another tool on the server (a bot) already keeps an audit, use the same field names so one reader handles both. Every call is audited, including every denial, with arguments, outcome, elapsed milliseconds and the exact console line. Session ids are truncated to 8 hex characters, and the file is treated as credential-adjacent and kept out of any public repository. The audit never throws: a logging failure must not block or corrupt the action.

Operator commands run over the ordinary console, so operating the panel never depends on the panel working. A useful set: status; a list of sessions, each with its frozen key list (the only way to see what a role removal has not undone); revoke by session id prefix, or all; stop, which disposes the web server and clears every session, preview and idempotency entry; and start, which refuses if the registry never finished configuring.

## The front end

Static files, no build step, no npm, no CDN. Views talk only through document-level `CustomEvent`s. One script is the only file that knows the panel speaks HTTP; the session id lives in its closure, with no cookie (CSRF) and no `localStorage` (which would turn an XSS into permanent theft). Every `fetch` sets `credentials: 'omit'` and `redirect: 'error'`, and any 401 clears the session with no silent retry. Every game string goes through an escaping function or `textContent`.

Details that came from live data: the roster edits rows in place (a full redraw every 3 seconds fights the admin's click) and keeps a "recently offline" group of up to 25; stats render as an ordered list because a live server returns `damageprotection` twice and keying by name drops one, and stat names are never case-normalised (`Frost`, `left-hand-stamina` and `maxHandStamina` were all seen); an inventory grid is driven only by the slots the server reports (a worn Hoarder Bag showed 26 sub-docks), empty docks are drawn, and "no snapshot" is never drawn as an empty inventory.

> **Dead end: Drag and drop for composite items**
>
> A drag built from "take" and "give" is destructive: taking an item drops it to the ground, and giving respawns a new entity, which destroys durability and contents. Ship a move that keeps the same entity, or a "move to" menu.

## What a panel should leave out

No free-text command field. No item creation: verbs that create or restore items need an explicit grant, are never implied by an administrator default, and a test asserts they are disjoint from the panel keys (a restore can duplicate items). No transforming existing world entities. No editing `users.json`, keys, allowlists or config from the panel, since a stolen session would become permanent. No log viewing, because logs can hold credentials. No event WebSocket on the panel listener: a socket that authenticates on its first frame has no `Origin` check, and WebSockets are not bound by same-origin rules.

If a Discord bot with its own inventory editor runs beside a server mod panel, exactly one of them owns inventory edits. Only one offline edit queue and one backup store may exist, or an edit applies twice.

## Redeploying a panel

> **Trap: Controls are greyed out (403) after a good deploy**
>
> **Cause.** Permissions are frozen at mint, so a session opened before a key-list change keeps the old keys for its whole life; reloading the tab changes nothing. Partial deploys look the same.
>
> **Rule.** Move three pieces together: the server DLL (copied to a `.new` path and then renamed, see deploying mods (see `hosting/deploying-mods.md`)), the whole web folder, and the key list of whatever mints the handoff, with a restart of that minter. Then mint a fresh link.
>
> **Check.** List the open sessions and read the frozen key list of each.

## Running console commands in-process

A panel inside the server does not need the HTTP hop. Verified on a local test server: `CommandService.Handle(text, context)` must be called on the main thread and returns `Task<CommandResult>`. The first call takes about 1 second cold, later ones 5 to 15 ms. Read `CommandResult<T>.Result` by reflection and serialise it with the game's own Newtonsoft; `ResultString` is only the type name for data commands.

```csharp
static CommandContext Context(bool owner)
{
    if (owner) return new CommandContext(new UserInfoWithPermissions(-7, "Panel", true, new string[] { "server_owner" }));
    return new CommandContext(new UserInfoWithPermissions(-8, "PanelStaff", true, new string[0]));
}
task = CommandService.Handle(line, Context(owner));
task.ContinueWith(..., TaskContinuationOptions.ExecuteSynchronously);
```

> **Trap: A staff button runs a command the role should not reach**
>
> **Cause.** The default command context is user `Server`, id 0, which passes `server_owner` gates.
>
> **Rule.** Always pass your own context. For staff, a context with no policies keeps the game's own `[WithPermissionOnly]` gates in force: gated commands then answer "Command not found". Treat `Success` as "ran", never as "did something": [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.4 answers `Success` for an unmatched player name.
>
> **Check.** Run a gated command through the staff context and expect "Command not found".

For the web side, a `TcpListener` with one thread per connection is enough. Queue game calls and drain them in `OnUpdate`, and run continuations with `TaskContinuationOptions.ExecuteSynchronously`. Blocking pool threads while continuations also needed the pool made 20 commands take 3.3 seconds; a thread per connection did them in 25 ms (50 in 49 ms).

> **Dead end: The game's dev-board console as an admin channel**
>
> [TavernLib](https://github.com/ModdingTavern/TavernLib) cancels `CommandSync.RouteCommand`, so the game's own dev-board console is dead on [TavernLib](https://github.com/ModdingTavern/TavernLib) servers.

## A panel that reads roles on the server

The handoff model above freezes permissions at mint because only the bot can read Discord roles. When the roles live on the server instead, in [TavernLib](https://github.com/ModdingTavern/TavernLib)'s `users.json`, a panel needs no bot at all. Parts of this model are verified on a local test server and the rest is research only; none of it is verified live.

The server PC itself, at 127.0.0.1, is the owner with no login. Staff need a role in `users.json` and a one-time link that only the owner's console can mint: single use, valid 10 minutes, then a session of up to 7 days. `owner` gets everything; `admin` and `moderator` get the buttons, with no console and no raw replies. The web files can be embedded as resources in the mod's DLL, which makes the panel a one-file install.

### The security list

Bind 127.0.0.1 by default plus at most one configured address, meant for a private VPN or a trusted LAN. Refuse a wildcard bind (`0.0.0.0`) on purpose: plain HTTP never goes on the internet. Every request's `Host` must be the bound address (421 otherwise, which stops DNS rebinding). Every POST needs `Content-Type: application/json` and an `Origin` equal to the panel's own (stops cross-site POSTs). Send CSP `default-src 'self'` with no inline script, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, and `Cache-Control: no-store` on API answers. Remote sessions are HttpOnly SameSite=Strict cookies stored hashed. Links are single use (an invite 24 hours, a login link 10 minutes) and carried in the URL fragment. The role is re-read on every request, so removing a role in `users.json` locks the person out on their next click. Every action including denials is audited. Any view of server logs or server health masks JWTs, because [TavernLib](https://github.com/ModdingTavern/TavernLib) logs raw join tokens.

> **Rule: Identity is the connection's username**
>
> Take the caller's identity from the connection (`connection.UserInfo.Username`), never from player state that a client can influence. See players and identity (see `server/players-and-identity.md`).

Read roles through [TavernLib](https://github.com/ModdingTavern/TavernLib)'s `Roles.GetRoles(string)` and `HasRole(Connection, string)`, by reflection if the mod should not hard-reference the library. There is one `users.json` under `%APPDATA%/TheModdingTavern/`, both on servers that use [TavernLib](https://github.com/ModdingTavern/TavernLib)'s own auth and on launcher-hosted servers (the launcher's Edit Roles writes it), and no [TavernLib](https://github.com/ModdingTavern/TavernLib) console command sets roles. Do not write `users.json` from a panel: [TavernLib](https://github.com/ModdingTavern/TavernLib) and the launcher both write it, and a third writer would tear it. No ban command exists on stock or on [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.x, so a panel that offers bans has to bring its own. See roles and permissions (see `server/roles-and-permissions.md`).

## Reskinning a panel

Two traps when restyling a panel. If the CSP has no `font-src`, `'self'` does not admit `data:` URIs, so self-hosted fonts need a server route and a `.woff2` MIME type, which turns a CSS change into a server restart. An unset session-signing secret means a random key per process, so every restart logs everyone out.

> **Dead end: Item thumbnails from the UI glyph atlas**
>
> Only 6.4 percent of prefabs matched, because that atlas holds HUD glyphs, not item icons. Use a set of item pictures made for the purpose instead.

## Why not a hosted multi-server panel

A hosted panel that serves many servers carries two problems that do not go away. A command queue in a hosted database could run admin commands on other people's servers, which makes the service key a master key, and the service would store other servers' players' personal data. The alternative for several servers is "two bookmarks, not a protocol": one panel per server, no federation, no shared database, no central command queue.

If a shared sign-in is ever wanted, the shape that keeps the damage bounded (research only) is Discord OAuth for identity and revocable scoped keys for authorisation, with grants refused at write time unless they are a subset of the panel keys, and revocation ending live sessions. In the same shape a client mod gets its own credential: 32 random bytes shown once, stored only as a SHA-256 in a grant row, presented as `Authorization: Bearer`, with a smaller key set than a browser session. A browser cookie is never a mod credential and the other way round.

> **Note: Preview then commit outside the panel**
>
> A preview hash belongs to a panel session and does not carry over to a web page served by something else, such as a bot. What carries over is the discipline, in about 60 lines: run the verb's own dry run, hash the session, verb, arguments and dry-run text, return the text and the hash, and consume the hash on commit. Built, not run. One catch: a verb with no confirm parameter has no dry run to run, so its preview is a fresh read of the target slot, labelled live or snapshot, and an unreadable slot is never shown as empty.

See also security posture (see `integration/security-posture.md`) for what an operator must check before exposing anything.


---

# Webhooks from inside the server

File: `integration/webhooks-from-the-server.md`

Posting to a web service from a net35 server mod.

A server mod can post to a web service directly: a Discord webhook, a status page, a hosted service. You do not need a bot or a second process. This page shows how, using [DiscordNotifier](https://github.com/Nyx12012/Discord-Notifier) as the worked example. It is a public server mod by Shadow that posts joins, leaves, deaths, reports and bans to a Discord webhook. Version 1.0.0 was verified live on a running server. The page covers TLS that works on the server's Mono, keeping network calls off the game thread, binding the game's events without a compile-time reference, deduplicating presence, and an offline test suite. A final section covers outbound WebSockets and certificate pinning.

If you need commands as well as notifications, use the console instead; see Discord bots (see `integration/discord-bots.md`).

## TLS works on this Mono

The old verdict that the game's Mono "cannot do modern TLS" is wrong. In-process TLS 1.2 works from a worker thread with `HttpWebRequest`, once the protocol is set:

```csharp
ServicePointManager.SecurityProtocol = (SecurityProtocolType)3072;
```

`3072` is TLS 1.2. The net35 enum has no named member for it, so you cast the number.

These facts were measured on the dedicated server:

- The server's Mono is 5.11.0 and its TLS stack is UnityTLS. It speaks TLS 1.2 only. A Node server offering 1.3 negotiated `TLSv1.2 ECDHE-RSA-AES128-GCM-SHA256`.
- Normal certificate validation is real. Let's Encrypt chains and a large public site validated with no errors. An expired certificate was refused (`NotTimeValid`). A wrong host name was refused inside UnityTLS before any validation callback ran.
- Revocation is not checked. A test site with a revoked certificate connected.
- `SslStream.CipherAlgorithm` reads `None` under this Mono, even on a working connection. Do not log it as proof of anything.

> **Trap: \"TLS is impossible here\" is folklore**
>
> **Cause.** The verdict gets repeated as a rule without being measured. Without the `3072` setting a net35 request does not offer TLS 1.2, which is the likely origin.
>
> **Rule.** Before you design a workaround such as a sidecar process or a plain-HTTP relay, measure on the actual server. Set `SecurityProtocol` to `3072` and post to a known-good HTTPS endpoint from a worker thread.
>
> **Check.** A webhook post returns 2xx and the message appears. Do not read the cipher property as proof.

## Never block the game thread

A web request takes tens to hundreds of milliseconds and can hang for much longer. On the main thread that is a server hitch for every player. The pattern is a worker that owns all network I/O and a pump on the main thread for anything that must touch the game:

- Game events are turned into small messages and put on a queue.
- A background thread takes from the queue and posts. It never touches a Unity or game object.
- Anything that must go back to the game is posted to a list that the mod drains in `OnUpdate`.

[DiscordNotifier](https://github.com/Nyx12012/Discord-Notifier) follows this shape. `EventWire.Pump()` runs from `OnUpdate`; console event frames arrive on other threads; the presence set is locked.

A minimal sender in C# 5 for net35 (an illustration of the technique, not [DiscordNotifier](https://github.com/Nyx12012/Discord-Notifier)'s source):

```csharp
static void Post(string url, string json)
{
    ServicePointManager.SecurityProtocol = (SecurityProtocolType)3072;
    HttpWebRequest req = (HttpWebRequest)WebRequest.Create(url);
    req.Method = "POST";
    req.ContentType = "application/json";
    req.Timeout = 10000;
    byte[] body = Encoding.UTF8.GetBytes(json);
    req.ContentLength = body.Length;
    using (Stream s = req.GetRequestStream()) s.Write(body, 0, body.Length);
    using (HttpWebResponse r = (HttpWebResponse)req.GetResponse()) { }
}

static void Start(Queue<string> queue, object gate, string url)
{
    Thread t = new Thread(delegate()
    {
        while (true)
        {
            string next = null;
            lock (gate) { if (queue.Count > 0) next = queue.Dequeue(); }
            if (next == null) { Thread.Sleep(250); continue; }
            try { Post(url, next); } catch (Exception) { }
        }
    });
    t.IsBackground = true;
    t.Start();
}
```

A real sender also needs backoff on 429 and 5xx answers, a cap on the queue, and a log line on failure. Swallowing every error, as above, is only acceptable in an example.

> **Rule: Do not touch the global certificate callback**
>
> `ServicePointManager.ServerCertificateValidationCallback` belongs to the whole game process: every TLS connection any mod or the game makes goes through it. A mod that sets it to "accept everything" disables certificate checks for everyone. Default validation already works here; if you need pinning, do it per stream (below).

## Binding game events without referencing the game

[DiscordNotifier](https://github.com/Nyx12012/Discord-Notifier) references no game assembly at all. Its build script loads the built DLL with `ReflectionOnlyLoadFrom`, reads its references, and fails if any starts with `Alta.`, `Root.Township`, `TavernLib` or `themoddingtavern`. That makes the rule structural: a mod that cannot reference the game cannot break at load time when the game's assemblies differ, and a missing type becomes a logged "doing nothing" instead of a crash.

The binding lives in one class, `GameBridge`:

- Every binding is resolved once at boot in `internal static bool Bind()`. The host reads only `Ready`, `RosterReady` and `Why` (which says "not initialised" until bound).
- The console's event processor is found by name: `AccessTools.TypeByName("Alta.Console.ConsoleEventProcessor")`. Its subscribe method is found by shape (two parameters, the first a `string`, the second a `Delegate`) rather than by exact signature.
- The frame type is taken from the delegate's `Invoke` parameter, and `AccessTools.Method(_frameType, "GetSerialized")` reads a frame.
- `Player` is in the global namespace: `AccessTools.TypeByName("Player")`.
- `Roster()` returns `null`, not an empty dictionary, when the list cannot be read. "Unknown" and "nobody" are different answers.
- Nothing throws to the caller. `TargetInvocationException` is unwrapped for the log.

Only `Main.cs` references [MelonLoader](https://github.com/LavaGang/MelonLoader). `GameBridge` may reference 0Harmony for `AccessTools`. Everything else is plain C# that the offline suite can compile.

### Build the delegate by exact signature

The event processor expects a delegate of a game type whose parameter is a game frame type. You cannot write that type in source if you do not reference the game, so you build it at run time. The trap is in how you build it.

> **Trap: The event handler is bound and never fires**
>
> **Cause.** Relaxed delegate binding fails silently under this Mono. Relaxed binding means a target method whose signature only loosely matches the delegate, for example a parameter typed `object` where the delegate passes the game's frame type. Only the silent failure is established, not its exact mechanism.
>
> **Rule.** Build the delegate against a method whose parameter is exactly the frame type. A generic shim closed over the frame type at run time does this.
>
> **Check.** Subscribe, cause the event (a player joins), and see your handler's log line. A bound handler with no log line is this trap.

A minimal shim showing the idea ([DiscordNotifier](https://github.com/Nyx12012/Discord-Notifier)'s is `FrameShim<T>.Handle(T frame)` with `Delegate.CreateDelegate(delegateType, h)`):

```csharp
sealed class FrameShim<T>
{
    readonly Action<object> _sink;
    public FrameShim(Action<object> sink) { _sink = sink; }
    public void Handle(T frame) { _sink(frame); }
}

static Delegate Make(Type delegateType, Type frameType, Action<object> sink)
{
    Type shimType = typeof(FrameShim<>).MakeGenericType(frameType);
    object shim = Activator.CreateInstance(shimType, new object[] { sink });
    MethodInfo handle = shimType.GetMethod("Handle");
    return Delegate.CreateDelegate(delegateType, shim, handle);
}
```

### Boot late

[DiscordNotifier](https://github.com/Nyx12012/Discord-Notifier) defers its boot: `OnInitializeMelon` subscribes `MelonEvents.OnApplicationLateStart.Subscribe(Boot, 0, false)`, because by then the game's types are loaded and its event streams are registered. The boot body is one `try` that logs and stops on failure. The log lines a server owner sees:

- `could not bind to this game version's console events: <why>`
- `DiscordNotifier is doing nothing. Your server is unaffected.`
- `listening to <n> stream(s): ...`
- `ready.`

The second line matters. A public mod that fails should say plainly that it is inert and harmless, so nobody blames it for an unrelated problem. See anatomy of a server mod (see `server/server-mod-anatomy.md`) for where Unity-touching work belongs.

## Deduplicating presence by state

Joins and leaves can be reported more than once: by several event streams, around reconnects, and when a player drops and rejoins quickly. A time window ("ignore a second join within 5 seconds") still double-posts when the duplicate arrives late, and it swallows real fast rejoins.

[DiscordNotifier](https://github.com/Nyx12012/Discord-Notifier)'s `Presence` deduplicates by state, not by a time window. It keeps a set of who is online, locked because event frames arrive on other threads. The idea: post a join only when a player is not already in the set and a leave only when they are, so a duplicate frame changes nothing and posts nothing, however late it arrives. The exact rules of its implementation are not documented here.

The same lesson applies to a Discord bot that reads both a polled roster and the event feed, because both report the same leave; see Discord bots (see `integration/discord-bots.md`).

## Config

Settings live in a plain text file, `UserData/DiscordNotifier/config.txt`, re-read when its last-write time changes, checked every 30 seconds. The webhook URL is a secret: anyone holding it can post to that channel. Keep it out of logs, screenshots and support pastes, and never ship a real one in an example config. See config and migration (see `server/config-and-migration.md`).

## The offline test suite

The suite has 92 checks and needs no game. Its runner compiles every `.cs` file except `Main.cs` (the only file that references [MelonLoader](https://github.com/LavaGang/MelonLoader)) with a reference to `0Harmony.dll`, plus the test file, into one console executable at `/warn:1`. It runs that executable on the .NET Framework and then again on Mono, because the game runs on Mono, and a suite that skips Mono is not enough to call green. The executable is a plain `static int Main()` with pass and fail counters, a `Check(name, ok)` helper, named sections, and a throwaway temp folder per run.

Because `GameBridge` is the only place that touches the game, and it binds by name, the rest (presence, formatting, config, the queue) runs for real in the suite instead of against stubs. More on this shape in offline check suites (see `testing/offline-suites.md`).

The project layout, which works as a template for any small public server mod: `build.ps1` (recursive sources plus the banned-reference check), `Main.cs`, `Mod.cs` (`Mod.Name`, `Mod.Version` and a `Log` of `Action<string>` delegates for `Info`, `Warning` and `Failure`, bound by the host), `GameBridge.cs`, `EventWire.cs`, `Config.cs`, feature files, `test/run-tests.ps1`, `test/Tests.cs`, `.gitignore` (the DLL, `dist/`, the test executable), `LICENSE`, and `README.md`.

## Outbound WebSockets and pinning

A server mod can also hold a long-lived encrypted connection out of the server. One use is a mod that dials out to a hosted bot or panel over TLS, so the server owner opens no ports: it logs in to its own local console on `127.0.0.1:1760`, so the console token never leaves the machine, and relays frames both ways. The transport described here is verified on a local test server. A complete mod of that kind is research only.

> **Dead end: `ClientWebSocket` for a pinned connection**
>
> `ClientWebSocket` logs in to a plain local console fine, but it cannot pin a certificate under this Mono. Its options have no `RemoteCertificateValidationCallback`, and it never calls the global `ServicePointManager.ServerCertificateValidationCallback` (tried: the callback never ran). Use a hand-rolled WebSocket client over `TcpClient` and `SslStream` instead.

A client that works is about 90 lines: the upgrade handshake, frame masking, ping and pong, close, fragmented messages and a 1 MB cap. In the test it did TLS to the remote end, the WebSocket handshake, the login to the local console, and relay in both directions on background threads.

Pinning per stream works. `SslStream` takes a validation callback for that one connection. For a self-signed certificate the callback sees `RemoteCertificateChainErrors` (an untrusted root) and may accept it by key. The pin is the base64 SHA-256 of `cert.GetPublicKey()`; for RSA that is the PKCS#1 public key. An impostor key was refused, and the right key under a wrong host name was refused with `RemoteCertificateNameMismatch`.

> **Rule: Accept a pin only for a chain-trust error**
>
> Accept when the policy errors are `None` for the expected host name; that covers a normal public certificate. Also accept a configured key pin, but only when the single error is chain trust: never for a name mismatch, never for a missing certificate, and never return true for everything. If you pin a certificate that renews, the renewal must reuse the key or every client's link breaks.

Not verified: reconnects, re-reading the console token after a restart, connections that stay up for hours, and NAT keepalive.

## What goes wrong

| Symptom | Cause | Fix |
|---|---|---|
| Handshake fails on every HTTPS post | Default protocol setting | `SecurityProtocol = (SecurityProtocolType)3072` |
| Server hitches when a post is slow | Network call on the main thread | Worker thread plus an `OnUpdate` pump |
| Handler bound, never called | Relaxed delegate binding under Mono | Delegate with the exact frame type |
| Mod fails to load after a game update | Compile-time reference to a game assembly | Bind by name, ban references in the build |
| Duplicate join and leave posts | Several reporting paths, time-window dedupe | Deduplicate by state |
| Other mods' TLS stops checking certificates | A mod set the global validation callback | Per-stream callbacks only |

More traps between the game and other programs are on networking and integration traps (see `traps/networking-and-integration.md`).

