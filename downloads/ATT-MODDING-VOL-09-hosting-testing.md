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

This file is volume 9 of 13: Hosting and testing. Links written as (see `path`) name a handbook page. A page that is not in this file is in one of the other volumes:

- `ATT-MODDING-VOL-01-start-setup.md`: Getting started and setting up
- `ATT-MODDING-VOL-02-server.md`: Server mods
- `ATT-MODDING-VOL-03-client.md`: PC client mods
- `ATT-MODDING-VOL-04-systems-1.md`: Game systems and content, part 1 of 2
- `ATT-MODDING-VOL-05-systems-2.md`: Game systems and content, part 2 of 2
- `ATT-MODDING-VOL-06-quest.md`: Quest mods
- `ATT-MODDING-VOL-07-porting.md`: Porting PC mods to Quest
- `ATT-MODDING-VOL-08-launcher-integration.md`: Launcher addons, bots and outside programs
- `ATT-MODDING-VOL-10-traps-1.md`: Traps and dead ends, part 1 of 2
- `ATT-MODDING-VOL-11-traps-2.md`: Traps and dead ends, part 2 of 2
- `ATT-MODDING-VOL-12-history-reference.md`: History, studies and reference tables
- `ATT-MODDING-VOL-13-mods.md`: Mod catalog, one entry per mod

---

# Hosting and operations

File: `hosting/index.md`

Running a community server, deploying mods, fixing joins, performance and trust.

For the person who runs the server. These pages cover the dedicated server and its files (Running a community server (see `hosting/running-a-server.md`) is the place to start), what happens between a player clicking join and standing in the world, replacing a mod on a server that is running, and which client messages a server has to check for itself.

When someone cannot join, go straight to Join triage (see `hosting/join-triage.md`). It walks the join in order from the cheapest check. When a deploy went wrong, Deploying mods to a live server (see `hosting/deploying-mods.md`) has the rule that prevents it next time.

Server performance (see `hosting/server-performance.md`) is measured results, not advice. Server trust (see `hosting/server-trust.md`) is the list of things a server must validate, and the public guards that check them ([TavernAnti](https://github.com/Nyx12012/TavernAnti), which is public as source with no release, and the join guard of [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials)). Version compatibility (see `hosting/version-compatibility.md`) is what to check before updating anything.


---

# Running a community server

File: `hosting/running-a-server.md`

The dedicated server, its ports, containers and the files that matter.

This page is for anyone who wants a community server that players can join by IP or from the community list: what the dedicated server actually is, which ports it needs and why, how to run it on a Linux box in Docker, which files hold its state, and how to stop it without losing the world. Joining in detail is on the join path and server config (see `hosting/join-path-and-config.md`), and broken joins on join triage (see `hosting/join-triage.md`).

## What the dedicated server is

The game has no first party tooling for community servers, and Alta's cloud auth for them is gone. Every community server today runs on the third party [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) project from the ModdingTavern team. A release of it contains:

- a Client launcher (a PyInstaller Python program) that patches a player's own install and adds join by IP and the server browser;
- a [Server launcher](https://github.com/ModdingTavern/TavernLauncher) that patches a game folder for hosting and can host it on Windows;
- [TavernLib](https://github.com/ModdingTavern/TavernLib), a [MelonLoader](https://github.com/LavaGang/MelonLoader) plugin (`TavernLib.dll`, installed in `Plugins\`, not `Mods\`);
- `themoddingtavern.dll`, a patched replacement for the game's core assembly, copied over `Managed\Root.Township.dll`.

The two DLLs ship in the same release and change together. You can only pin a launcher release, not a [TavernLib](https://github.com/ModdingTavern/TavernLib) version: the launcher bundles whichever [TavernLib](https://github.com/ModdingTavern/TavernLib) it was cut against. [TavernLib](https://github.com/ModdingTavern/TavernLib)'s self reported version string is not reliable (launcher 1.8.2 bundles a [TavernLib](https://github.com/ModdingTavern/TavernLib) that says `v1.4.0` but is older than 1.4.2) and its assembly metadata says `1.0.0.0` on every release, so identify a build by file hash and size. Pin any patcher you script to an exact tag, never "latest".

[TavernLib](https://github.com/ModdingTavern/TavernLib) runs in the server process and in every launcher patched client. On the server it runs the auth and join listener, the community list heartbeat and the console permission model. On the client it widens the network message type to 8 bits, among other things. Because both ends widen it, a client without [TavernLib](https://github.com/ModdingTavern/TavernLib) cannot join a [TavernLib](https://github.com/ModdingTavern/TavernLib) server. Everything about the library itself is on TavernLib (see `server/tavernlib.md`).

The server is the ordinary game executable on Mono (Unity 2020.3.23f1, [MelonLoader](https://github.com/LavaGang/MelonLoader) 0.7.2 or 0.7.3), started headless. It is the same `A Township Tale.exe` a player runs. See how the game is built (see `start/how-the-game-is-built.md`).

### The start command and the two kinds of headless

A headless server is started with `-batchmode` (or `-nographics`) and `/start_server -1 false 1757`. The `-1` is the instance id and `1757` the base game port. The second positional value (`false`) only chooses between `StartServer()` and a self relaunch path. Keep it `false` while `-batchmode` is present and do not "fix" it to match anything.

"Headless" means two different things here, and mods get this wrong:

- `ApplicationManager.IsHeadless` is true when the process was started with `-batchmode` or `-nographics`. It is cached once and gates more than 300 client only branches in the game.
- The [Server launcher](https://github.com/ModdingTavern/TavernLauncher)'s "show game" option starts a server without those flags, so `IsHeadless` is false on a perfectly real server.

> **Rule: To ask \"am I the server\", read the command line**
>
> Check for `/start_server` in the process arguments, not `IsHeadless`. The test is `CommandLineArguments.Contains(CommandLineArguments.StartServerArgument)`. `IsHeadless` misses a server started with a visible window.

Add `/questScene` to the server command line to host the Quest scene. The server picks its scene only from that argument ([TavernLib](https://github.com/ModdingTavern/TavernLib)'s `TeenyPatches.LocalGameServerInfo_Postfix`); a `quest_scene` value in the settings file only tells joining launchers which scene to load. The Quest scene saves under the same `Save/Chunks` names as the overworld, so only use it on a fresh world. Scenes are covered on worlds and scenes (see `systems/worlds-and-scenes.md`).

To keep a PC world and a Quest-scene world on one server, swap folders while the server is stopped: rename `Save` to `Save.<map>` (never delete it), bring the other world's folder back as `Save`, then start with the matching command line. Never start a scene over the other scene's world: if you script the swap, have it check which world is in `Save` and refuse to launch on a mismatch. The swap is verified on a local test server.

## Ports

| Port | Protocol | What it is | Firewall |
|---|---|---|---|
| 1757 | UDP (KCP) | Game traffic. Players connect here. | Open |
| 1761 | TCP | The game's EmbedIO web server: `/cache` serves world and terrain downloads. Hardcoded (`public const int Port = 1761`), not derived from the base port. | Open |
| 1762 | TCP | The auth service, the front door of every join since launcher 1.8.1: [TavernLib](https://github.com/ModdingTavern/TavernLib)'s `AuthManager` on a headless server, the [Server launcher](https://github.com/ModdingTavern/TavernLauncher)'s own service when the launcher hosts | Open, including any provider panel firewall |
| 1763 | TCP | The community list API run by the [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) project | Outbound only |
| 1758, 1759, 1760 | TCP | The game's own remote console (1760 is the WebSocket console, `WebSocketCommandHandler`) | Keep closed |

Notes on each:

- 1757 is UDP. A TCP probe of 1757 failing means nothing. Some installers open 1757/tcp as well; nothing listens there.
- If 1761 is closed, the join still works but the player arrives in a world with buildings and no forest terrain. Buildings come over the game channel, terrain over HTTP `/cache`. The client log shows `ClientCacheManager ... Download failed` then `ForestGenerator Error generating terrain`. It is easy to miss in a firewall pass and looks like a world generation bug.
- 1762 must be reachable from outside, not merely "not refused". On launcher versions before 1.8.1 a headless server never opened it, and probe tools still report such servers as refused. That is expected for those servers.
- The pong on 1762 reports `game_port` hardcoded as 1757, so you cannot advertise another game port through it.
- 1758 to 1760 only exist when the server's own login token carries `debug_features`. [Server launcher](https://github.com/ModdingTavern/TavernLauncher) style tokens carry it; older hand made `startServer.bat` tokens do not. The console command `debug remote-console` opens it at runtime only (re-run it after every restart). Opening a firewall port does not create a listener. Console transports are on reaching the console (see `integration/console-transports.md`).

Mods add their own ports. Any mod port that is meant to be private must bind `127.0.0.1` and stay closed in the firewall; why that matters more under Docker host networking is below. The full list, including tool ports, is on network ports (see `reference/ports.md`).

> **Rule: One game server per box**
>
> Host networking plus fixed ports (1757, the hardcoded 1761, [TavernLib](https://github.com/ModdingTavern/TavernLib)'s 1762) means one game server per host. Test servers work as a switch: stop the main one, start the test one on the same ports, switch back, and pause anything that talks to the main server's console in between.

## Running it on Linux in Docker

There is no native Linux server. The proven route is the Windows server under Wine inside Docker. It ran this way for months and is verified live on two independent boxes.

### Use host networking

Under Docker's default bridge network the game, running under Wine, bound UDP 1757 on the IPv6 wildcard only: `/proc/net/udp6` showed it, `/proc/net/udp` did not. `docker-proxy` forwards inbound IPv4 to the container's IPv4 address, where nothing listens, so every KCP join silently timed out while `docker ps` showed the container Up with ports published.

The fix is `network_mode: host` in `docker-compose.yml` and no `ports:` block (it is ignored in host mode and misleading to keep). Afterwards `ss -ulnp` on the host shows `*:1757` owned by the game and `wineserver`. The host default `net.ipv6.bindv6only=0` is what lets that wildcard accept IPv4.

```yaml
services:
  att-server:
    network_mode: host
    restart: unless-stopped
```

> **Trap: Container Up, world loaded, nobody can join, no error**
>
> **Cause.** Bridge networking: the game bound UDP 1757 on IPv6 only and Docker forwards IPv4.
>
> **Rule.** Use `network_mode: host` and remove `ports:`.
>
> **Check.** `ss -ulnp` on the host shows `*:1757` held by the game and `wineserver`.

Debugging notes for this fault:

- `/proc/net/udp` prints ports in hex (1757 is `06DD`), `ss` in decimal. Grepping one format against the other finds nothing.
- In bridge mode Docker's iptables rules bypass ufw, so a published port is reachable whatever ufw says. If it is not reachable, suspect the listener.
- In host mode this inverts: ufw is the only barrier. Any private port a mod binds (an admin console on loopback, say) must be explicitly denied, and you must never `ufw allow` a port that should be private.

> **Note: Wine faults during startup**
>
> Two fixes for early Wine faults that we never needed live: `cap_add: [SYS_PTRACE]` with `security_opt: [seccomp:unconfined]` for ptrace or seccomp faults, and `winetricks -q vcrun2019` for a crash during Unity init. Treat them as untested suggestions.

### Getting the game files onto the box

The game is free to play, which is not the same as free to redistribute. Do not host a shared pre-patched game folder for others to download. The route we use:

1. On your own Windows PC, with your own copy of the game, run the official [Server launcher](https://github.com/ModdingTavern/TavernLauncher) and press Patch (then Mods, if you use any). The folder must then contain `A Township Tale.exe`, `version.dll` ([MelonLoader](https://github.com/LavaGang/MelonLoader)), `A Township Tale_Data/`, `MelonLoader/`, `Plugins/TavernLib.dll`, `UserLibs/`, `Mods/` and `UserData/`.
2. Zip that folder (`tar -czf` on Windows works too).
3. Upload it to your own server and extract it into the folder the container mounts.

Make sure every player uses the same launcher generation as the server. Launcher 1.8.1 was a hard break (the core DLL changed and the join gained a real handshake): an unpatched server and a 1.8.1 client cannot talk, and the only fix is to re-patch the game folder. Version history is on launcher versions (see `launcher/launcher-versions.md`) and version compatibility (see `hosting/version-compatibility.md`).

A server hosted natively on Windows through the [Server launcher](https://github.com/ModdingTavern/TavernLauncher) works too (verified live with players), including the Quest map with [QuestForest](https://github.com/Nyx12012/QuestForest), [QuestPCContent](https://github.com/Nyx12012/QuestPCContent), [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) and [TavernVoice](https://github.com/Nyx12012/TavernVoice). Copy the game files from a PC install with an allowlist: the exe, `UnityCrashHandler64`, `UnityPlayer.dll`, the game's extensionless `version` file (not [MelonLoader](https://github.com/LavaGang/MelonLoader)'s `version.dll`), `A Township Tale_Data` (without stray logs) and `MonoBleedingEdge`; leave out [MelonLoader](https://github.com/LavaGang/MelonLoader), mods, `UserData` and saves, and let the launcher patch the copy. One trap: the launcher decides whether a folder is patched by comparing `Root.Township.dll` with its own copy, `Patch/themoddingtavern.dll`, byte for byte (`_patch_is_applied`). The DLL a PC runs can differ from the one in a given launcher's `Patch/`, so the launcher shows such a folder as unpatched and its patch step replaces the DLL.

### The parts of a Docker setup

A Docker setup for this stack has four parts:

- A compose file with the server on `network_mode: host`. A server older than launcher 1.8.1 also needs a listing heartbeat sidecar.
- An image on Ubuntu 22.04 with winehq-stable and Xvfb that seeds the Wine prefix.
- An entrypoint that writes `server_settings.json` and `tavern_server.json` from environment values on every boot, keeps an existing listing token and password hash, and handles SIGTERM.
- A firewall set up in this order: allow SSH first so you cannot lock yourself out, then 1757/udp, 1761/tcp and 1762/tcp, never 1763 or any private mod port.

Rules for the settings such a setup takes: an environment file that is sourced by a shell under `set -e` breaks on a quoted server name, so keep such values unquoted; a blank password setting must not clear a password already stored, so fall back to the stored hash; when the public hostname is left blank, detect the box's IPv4 address; generate a random listing token once and keep it; and use offline login tokens that contact no Alta service. A boot-time patcher that pulls a pinned launcher release, installs [MelonLoader](https://github.com/LavaGang/MelonLoader), the core DLL patch, [TavernLib](https://github.com/ModdingTavern/TavernLib) and the bundled voice mod, and writes a version stamp file so it runs once, makes an upgrade a matter of changing the pins (launcher version, [TavernLib](https://github.com/ModdingTavern/TavernLib) version, [TavernLib](https://github.com/ModdingTavern/TavernLib) sha256); a server that still pins the old [TavernLib](https://github.com/ModdingTavern/TavernLib) does not upgrade from new scripts alone.

> **Trap: Quest scene option that only half works**
>
> **Cause.** Writing `quest_scene` into `server_settings.json` makes launchers load scene 4, but the server picks its scene only from `/questScene` on its command line. A setup that writes the setting and never passes the argument does half the job.
>
> **Rule.** Pass `/questScene` on the server command line, on a fresh world.
>
> **Check.** The server log and a joining client both load the Quest scene.

### Stand up a server step by step

1. Prepare and upload your patched game folder as above.
2. On a fresh Ubuntu VPS, install Docker and put the game folder where your compose file mounts it.
3. Write `server_settings.json` and `tavern_server.json` (see the join path and server config (see `hosting/join-path-and-config.md`)) or let an entrypoint write them from environment values.
4. Start the server with host networking.
5. Open 1757/udp, 1761/tcp and 1762/tcp in ufw and in the provider's own panel firewall. Do not open 1763 inbound or any private mod port.
6. Check it.

> **Check: The server is up and joinable**
>
> - `docker compose logs | grep -a TavernLib` shows `Melon Assembly loaded: 'Plugins/TavernLib.dll'`. Always `grep -a` on container logs: plain `grep` silently stops at non-text bytes.
> - `ss -ulnp | grep 1757` shows `*:1757`.
> - The log shows `Alta.WebServer.WebServerThread ... Running web server` (1761 is up).
> - If listed, the community list lookup for your bare IPv4 (no port) returns `found:true`.
> - A real launcher Client of the same generation joins by typing the server's IPv4.
> - Build something, restart, rejoin: the build, the settings and your account are still there.

Red errors about the game's original web API on boot are expected; that service is gone.

## The files that matter

Inside a Docker and Wine deployment, `%APPDATA%` resolves to `<WINEPREFIX>/drive_c/users/root/AppData/Roaming/`, which lives in the named volume that holds the Wine prefix. On a Windows server it is the normal user profile.

| File | Where | What |
|---|---|---|
| `server_settings.json` | `%APPDATA%\TheModdingTavern\` | Name, password hash, whitelist and IP limit toggles, listing, max players, public hostname, GC timer |
| `tavern_server.json` | `%APPDATA%\TheModdingTavern\` | `server_port`; defaults to 0 if never written, and a server that never had it written advertises port 0 |
| `users.json` | `%APPDATA%\TheModdingTavern\` | The account and credential store, whitelist, blacklist and roles. Never share it. |
| `ServerConfiguration.json` | `%APPDATA%\A Township Tale\Servers\<name>\` | The game's own server settings |
| `Save\` | `%APPDATA%\A Township Tale\Servers\-1\Save` | The world |
| `unity-log.csv` | `...\Servers\-1\Logs\logs\` | The game's own server log |
| `Latest.log` and dated logs | `<GAME_DIR>\MelonLoader\Logs\` | [MelonLoader](https://github.com/LavaGang/MelonLoader) log; the server's says `Booting TavernLib in server mode` |
| `UserData\` | `<GAME_DIR>\UserData\` | Mod config files |

The [TavernLib](https://github.com/ModdingTavern/TavernLib) files are explained field by field on the join path and server config (see `hosting/join-path-and-config.md`).

The game's own `ServerConfiguration.json` has `PlayerLimit` (default `-1`, uncapped on a vanilla server), `MinutesBetweenAutoSaving` (default 5), `SpawningRateMultiplier`, `DecayMultiplier` and physics keys. `/app_data_path` on the command line moves its base folder. The physics and autosave keys are marked dev only in the game code, so check they persist to disk before you rely on them. Writing the live `ServerSettings` object from a mod gets it saved back to this file by the game's own settings save, so a mod that wants a private value should work on a clone. Tuning is on server performance (see `hosting/server-performance.md`).

> **Trap: Game logs that leak accounts**
>
> **Cause.** [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.1 logs the full join JWT in plaintext, 1.5.3 logs the listing token on every heartbeat, and join tokens never expire.
>
> **Rule.** Never post `Latest.log` or `Player.log` publicly. Scrub them before sharing.
>
> **Check.** Search the file for JWT shaped strings (three base64 segments joined by dots) and for `listing_token` before sending it.

### What survives a restart

Survives: anything in a Docker named volume, which covers `users.json`, whitelist and blacklist data, mod console keys and mod config JSON. A volume survives `docker compose down` and `up`, container recreation and a host reboot. Deleting the Wine prefix volume wipes every player's account and the world settings with it.

Does not survive: in-game entity ids (resolve fixtures by prefab hash plus position, see entities and prefabs (see `server/entities-and-prefabs.md`)), and a changed config default when your config merge only adds missing keys (see config and migration (see `server/config-and-migration.md`)).

### Client and server from the same install

Do not run a client and a server from the same game folder. They overwrite each other's `Latest.log`, each launch rotates the shared error CSV mid-session, and client mods load into the server. Keep separate installs.

For a cheap test copy on a Linux host, hardlink `A Township Tale_Data` from the main install except `Managed\`, because the patcher copies `Root.Township.dll` over the file in place. Any other in-place write under `_Data` reaches every server that shares the links. Seed a per-server Wine prefix as a bind mount by running the image once with `--entrypoint cp`. This is verified live.

## Hosting on Windows with the Server launcher

The [Server launcher](https://github.com/ModdingTavern/TavernLauncher) can host directly on Windows. It then binds 1762 itself, in a daemon thread of the launcher process, and starts the game with `/launcherauth`, so [TavernLib](https://github.com/ModdingTavern/TavernLib)'s own `AuthManager` stays off. Its own auth defaults `enforce_ip_limit` on with five accounts per IP, counted correctly.

> **Trap: Everyone gets \"Cannot reach server at ...:1762\"**
>
> **Cause.** The [Server launcher](https://github.com/ModdingTavern/TavernLauncher) window was closed. It is the process holding 1762.
>
> **Rule.** Keep the launcher open for as long as the server runs, or host headless so [TavernLib](https://github.com/ModdingTavern/TavernLib)'s `AuthManager` holds 1762.
>
> **Check.** The launcher's log pane prints an auth line for each join.

Its world is `%APPDATA%\A Township Tale\Servers\-1\Save`. Back that folder up before any scene or mod experiment.

## Saving and stopping

`docker compose down` is never a clean shutdown in this stack, and `docker stop` does not save the world. Two defects combine. The game's listing code returns `false` from a "may I quit" callback, which cancels the quit. A container entrypoint that traps SIGTERM and force-kills Wine ends the process without waiting. A `down` then completes in about a second without the game ever trying to save.

> **Rule: Send `save now` before you stop the server**
>
> Run the console command `save now`, wait for it, then stop or restart. Anything changed since the last autosave is otherwise lost. A host that kills the server process gives mods no `OnApplicationQuit` either, so mods must not rely on it to save.

> **Dead end: Making container shutdown graceful on its own**
>
> If the entrypoint waited for the game instead of killing it, shutdown would hang for the full grace period, because the game cancels its own quit. The quit-cancel bug and the force kill have to be fixed together or not at all.

After a restart a server can exit cleanly several times (about 10 s each, exit code 0, just after [TavernLib](https://github.com/ModdingTavern/TavernLib) loads) before it boots. The cause is not known; ports not yet free is a guess. When reading logs after a restart, read the newest log, not the first.

## Admin tooling on top

Admin tools (a console mod, a Discord bot such as the [ATT Admin Bot](https://github.com/Nyx12012/att-admin-bot), a web panel) sit on top of a running server and must not widen its exposure: bind them to loopback and reach them through SSH. Nothing an installer for such tools sets up should listen on a public address.

> **Trap: Voice chat vanishes after an install and never comes back**
>
> **Cause.** An installer or deploy deleted every DLL in `Mods` except its own. A boot-time patcher installs the bundled voice mod once, and its version stamp file stops it from putting the mod back.
>
> **Rule.** Remove only named stale files. To force a re-patch, delete the stamp.
>
> **Check.** List `Mods` after the change and confirm the launcher's own DLLs are still there.

Replacing a mod DLL on a running server has its own rules: see deploying mods to a live server (see `hosting/deploying-mods.md`). Who may run which console command is on roles and permissions (see `server/roles-and-permissions.md`), and the server's overall exposure on security posture (see `integration/security-posture.md`).


---

# The join path and server config

File: `hosting/join-path-and-config.md`

The ports, the config files and the failure messages behind a join to a community server.

A join on a community server passes through the launcher, a sign-in with [TavernLib](https://github.com/ModdingTavern/TavernLib) on TCP 1762, the game connection on UDP 1757 and an HTTP download on TCP 1761 before the player spawns. This page gives a host the outline of that path for current servers (launcher 1.8.1 and later, [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.3 and later), what a failed join looks like and what to do about it, every config file that shapes a join, and why `users.json` must be treated as a credential file. Read it before you change a server's settings or try to work out why someone cannot get in (join triage (see `hosting/join-triage.md`) is the checklist version).

## The join in outline

### 1. The launcher asks the server on 1762

The player types an address (or picks a server from the list) in the [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) Client. The launcher opens a TCP connection to port 1762, where [TavernLib](https://github.com/ModdingTavern/TavernLib)'s `AuthManager` listens, and sends a ping. The server answers with a pong:

```json
{"status": "pong", "server_name": "...", "password_required": false, "whitelist_enabled": false, "game_port": 1757}
```

`game_port` is hardcoded to 1757 whatever the server actually uses. The stock launcher reads the reply with a single `recv(4096)`, so a mod must never put a long payload (a mod list, say) into the ping reply. The service answers only the launcher's own requests and has no routes for mods.

The launcher then signs the player in to that server. The server answers with a welcome (current builds add `quest_scene_required`, which tells the launcher which scene to load) or with one of the refusals listed under "What a failed join looks like" below.

### 2. The launcher starts the game

The launcher starts the game with the player's login for that server on the command line, along with a dev-server join to the address. In the game log a healthy join reads:

```text
Logging in with Tokens from command line
[LoginManager] Automatic login successful.
Joining local DEV server, skipping API check
Got server response: JoinAccepted
```

`Joining local DEV server, skipping API check` comes from `GameServerInfoExtensions.JoinServerAsync`: when the server info is a `DevGameServerInfo`, the game skips Alta's API and connects straight to the given IP and port. [TavernLib](https://github.com/ModdingTavern/TavernLib)'s client half turns the `/join_local_server` argument into exactly that call (a patch on `ApplicationStartupManager.RunStartupActions`).

> **Dead end: A .bat file with baked tokens**
>
> A shortcut that starts the game with saved launch arguments does work, but it skips the 1762 step, so a password, whitelist or wipe change on the server turns into a silent loading screen loop. The file also holds the player's account for that server, so sharing it hands the account over. Join through the launcher.

### 3. The server accepts or refuses the join

The KCP connection on UDP 1757 carries the join request. A [TavernLib](https://github.com/ModdingTavern/TavernLib) server checks it against `users.json` and then accepts or refuses it.

> **Rule: Run a join guard set to refuse**
>
> Stock [TavernLib](https://github.com/ModdingTavern/TavernLib) does not check that a join's id belongs to its token, so a modified client could play under another account. A server should run a join guard set to refuse, for example the join guard of [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) with `joinguard_mode=refuse`. In your own server mods, make role and whitelist decisions on the connection's login, never on player data the client fills in, and use `NetworkEntity.Identifier` for per-session ties.

More on who a player really is: players, connections and identity (see `server/players-and-identity.md`) and server trust (see `hosting/server-trust.md`).

A refusal at this point is sent through `ServerPlayerConnectionHandlerOld.PlayerDenied`, which (as read from the code) uses result code 33, the code for `JoinAccepted`. The client shows that code's fixed line, "Successfully connected to server.", never the server's reason, and retries up to 24 times, about two minutes. The real reason is only in the client log (`Server rejected join request ... with error: ...`) and the server log. The looping line is verified live. A mod could send its own readable refusal (a `RequestJoinResponse` with `false`, `false`, an unknown int code `0`, then the reason string); that is built, not run.

### 4. Connection steps, then spawn

After the join is accepted and before the player spawns, the server runs every registered connection step:

```csharp
ServerHandler.AddConnectionStep(Task step(Connection connection, Action<string> progress))
```

A step that throws refuses the join; a step that returns lets it continue. Text passed to `progress` reaches the player's loading screen after two seconds. Register steps before any player joins. This is the seam for a mod that needs to do work (load a player's data, check something) as part of the join.

### 5. Terrain over 1761

While loading, the client downloads world and terrain data over HTTP `/cache` on TCP 1761. If that port is closed the player still gets in, with buildings and without forest terrain.

## What a failed join looks like

The refusals a player or a host meets, and what to do about each. The 1762 answers are read from the stock source of the 1.5.4 branch (not re-checked against the released 1.5.3 DLL).

| What you see | What it means | What to do |
|---|---|---|
| "Cannot reach server at ...:1762" in the launcher | Nothing answered TCP 1762 | Check the address, the port forward and both firewalls (the box and the provider panel). On a Windows host, check the [Server launcher](https://github.com/ModdingTavern/TavernLauncher) window is still open. |
| The launcher asks for a password (`needs_password`) | The server has a join password and none was sent | Give the player the password. |
| `wrong_password` | The password sent is not the server's | Check for a typo. If you changed the password, tell your players. |
| `not_whitelisted` | A whitelist list is non-empty and the player is not on it | Add the name to `whitelist.usernames` in `users.json`, in the exact case the player uses. |
| `whitelist_application_received` | The launcher filed a whitelist application for the player | Read `whitelist_requests.json` (name, address and time of each application) and add the player if you want them in. |
| "Name taken by someone else, or you lost the token to your account!" (the [Server launcher](https://github.com/ModdingTavern/TavernLauncher)'s wording is "That name is taken by someone else.") | The name already has an account on this server, and this launcher is not the one that holds it | Join from the device, and by the address, that first registered the name (see "Accounts are kept per address" below), or pick another name. |
| "Too many accounts with same origin." | The per-address registration limit | On [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.1 or older, turn `enforce_ip_limit` off or upgrade (see the IP limit note below). |
| "Successfully connected to server." repeating on the loading screen | The server refused the join on the game connection | Read the real reason in the client log or the server log (step 3 above). "Data mismatch or account not found" usually means the game was not started by the launcher for this server. |
| The player is in, with buildings and no forest terrain | TCP 1761 is closed | Open 1761/tcp in the box firewall and the provider panel. |

Join triage (see `hosting/join-triage.md`) walks the same failures in order, with the log lines for each.

## The config files

All of [TavernLib](https://github.com/ModdingTavern/TavernLib)'s files are JSON under `%APPDATA%\TheModdingTavern\` on the machine running the game process. Under Docker and Wine that is inside the Wine prefix volume (`<WINEPREFIX>/drive_c/users/root/AppData/Roaming/TheModdingTavern/`).

### server_settings.json

| Field | Meaning |
|---|---|
| `name` | Server name shown in the list and the pong |
| `password_hash` | The join password in hashed form; see below |
| `whitelist_enabled` | Cosmetic on its own; see below |
| `enforce_ip_limit` | Per-IP registration cap. Never on [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.1 or older. |
| `community_listed` | Whether the server posts itself to the community list |
| `max_players` | Player cap |
| `community_listing_token` | 24 character urlsafe token; generated and written back if blank |
| `public_hostname` | Address advertised in the listing |
| `garbage_collection_timer` | Seconds between forced GCs on a headless server; added in 1.5.2, default 30 (the game's own value) |
| `quest_scene` | Becomes `quest_scene_required` in the server's welcome, which tells joining launchers to load the Quest scene; it does not choose the server's own scene. Added in [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.3. |
| `tutorial_scene` | The same for the tutorial scene (`tutorial_scene_required`); the launch arguments win when present |
| `region` | Listing tag, default `"unknown"` |
| `server_backup_time`, `server_backup_max_backups` | Hours between `ServerBackup` zips and how many to keep (1.5.3, headless servers only) |

**Password.** `password_hash` holds the join password in hashed form, never the password itself. Let the tool that sets the password write the value (the launcher, or the setup scripts of your hosting kit) instead of typing one in by hand. Joining a password-protected server has not been tested live here, so check it on the [TavernLib](https://github.com/ModdingTavern/TavernLib) version you run before you rely on it. Treat the password as a gate against strangers, not as a secret: use one you use nowhere else, and use the whitelist when access really matters.

**Whitelist.** `whitelist_enabled` does not gate anything by itself. The real gate is whether `users.json`'s `whitelist.usernames` or `whitelist.ips` lists are non-empty. The username match is case-sensitive, so an entry typed in the wrong case is silently unreachable. [TavernLib](https://github.com/ModdingTavern/TavernLib) reads `whitelist_enabled` only at start but reads the lists at every join, so a live edit of the list takes effect without a restart (verified live). Blacklist names, unlike the whitelist, match case-insensitively since 1.5.2.

**IP limit.** [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.1 and older apply the limit to the whole server instead of to one address: after five registered users in total, every join fails with "Too many accounts with same origin." 1.5.2 fixed it. The [Server launcher](https://github.com/ModdingTavern/TavernLauncher)'s own auth defaults this on with five per IP, counted correctly ("Too many accounts registered from your address.").

### tavern_server.json

Holds `server_port`. With no initializer it defaults to 0 if nothing ever wrote the file. The launcher normally writes it; a headless boot does not run the launcher, so such a server advertises port 0 in its listing. Write it yourself, for example from the container entrypoint on every boot.

### users.json

The account store, described in its own section below. The config folder also has `whitelist.json` and `blacklist.json` paths defined, but the audited [TavernLib](https://github.com/ModdingTavern/TavernLib) never reads them; the real lists live inside `users.json`.

### The community listing

With `community_listed` on, the server POSTs to the community list (`http://<COMMUNITY_HOST>:1763/servers`) about every three seconds with eight fixed fields, including a `hostname`. The `listing_token` is chosen by the server owner, not issued by anyone; it is how you later update or remove the listing. `GET /servers` returns rows of `name, address, player_count, player_limit, has_password, kind, region, version`, where `address` is `host:port` and the host may be a hostname. `GET /servers/lookup?address=<bare IP>` keys on the IP with no port.

[TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.3 added a Quest board at `/servers/quest` and `quest` and `tutorial` flags on each row; a headset joins only from that board. A listed server appears there in about 20 seconds. 1.5.2 sends no `quest` field, so a server for Quest players needs launcher 1.8.5 or later ([TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.3). Joining from a headset is on joining community servers from Quest (see `quest/joining-community-servers.md`).

> **Trap: A new server never appears in the list, and the log says nothing**
>
> **Cause.** The community list answers HTTP 429 `too many listings from this address` once an address holds several listings, and [TavernLib](https://github.com/ModdingTavern/TavernLib) ignores the reply. The list's rule is not documented, so the exact limit is unknown. Reusing another listing's token did not help.
>
> **Rule.** Ask the list's maintainers to clear the address.
>
> **Check.** A manual POST from that address shows the 429 body.

## users.json is a credential store

Treat `users.json` as a password file, not as save data. Each entry pairs a username with a per-server `user_id`, a `token` and `roles`. The `token` is that player's secret for this server.

- Never ship, commit or share the file, or the Docker volume that holds it. Anyone with it can play as any player on that server. The damage stops at that one server, but there it is complete.
- Never hand-create an entry, and never blank or change a `token`: the name ends up locked out or in the wrong hands until someone repairs the file.
- [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.1 and 1.5.2 re-read `users.json` at every 1762 sign-in and every join, and write it only when a new player registers. An edit applies at that player's next join with no restart, but it races a registration write: edit while nobody is joining, and write through a temp file and a rename, not in place.
- Roles live under `users.<lowercase name>.roles`. In 1.5.2 fly permission maps to `fly`, `moderator` and `owner`. An entry only exists after the player's first join. See roles and permissions (see `server/roles-and-permissions.md`).

From a mod, the live account list is `TavernServices.GetService<TavernManager>().UserConfig.LastRead.Users` (keys lower-case, `UserId` a `ulong`). Read it by reflection.

> **Trap: Patches on `ServerConfigFile<T>` break every join**
>
> **Cause.** Under Mono, reference-type instantiations of a generic class share one native body, so a Harmony patch on a `ServerConfigFile<T>` method runs for every `T`. A patch there broke every join on [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.1.
>
> **Rule.** Never patch `ServerConfigFile<T>`. Read the config by reflection.
>
> **Check.** A real join succeeds with your mod loaded.

### Truncated files and empty stores

`ServerConfigFile<T>` writes without awaiting the write task inside a `using`, so an interrupted write can leave a truncated or empty file. Up to 1.5.1 the read path assigned a deserialized `null` straight into the cache with no null guard, so a truncated `users.json` made the next join throw and the server accepted nobody. 1.5.2 assigns `LastRead = result ?? new T()`, so an empty file now reads as zero accounts: the server runs, the whitelist is off, and returning players are registered again as new accounts with new ids, so they load empty characters. A repair that checks for a null `LastRead` no longer fires on 1.5.2; check for empty file text, or for zero accounts while a backup holds more, and never let a backup refresh shrink the backup.

The [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.4 line, public so far only as the preview release `v1.5.4-preview1`, has a related race on a missing file: `ReadFromFile` and `WriteToFile` call `File.CreateText` plus an un-awaited `WriteAsync` and then dispose, throwing "The stream is currently in use by a previous operation". A mod using the same config class failed to load on a fresh install until it wrote its defaults synchronously first.

> **Dead end: Write-side repair of users.json**
>
> A server mod can guard these files. A read-side repair (last known good copy in memory, a `.bak` taken on every successful read) is safe. A write-side reconcile for `users.json` (merging back accounts and re-issuing duplicate ids) made a real join hang: the TCP listener accepted it and never answered, with no error on either side. The likely cause is that it changed the entry `AuthManager` had just read mid-flow. Do not rewrite `users.json` from a mod while joins are running, and never switch such a repair on without a live join test immediately after.

### Identity changes on an upgrade

Launcher 1.8.1 introduced the per-server ids. Before it, players kept ids tied to their Alta accounts; after it, each server gives every player a new id of its own, and the game's saves and currency are keyed on that id. Every returning player loaded a fresh, empty character.

To restore a player (verified live): stop the server, set that player's `user_id` in `users.json` back to the old id and leave `token` alone, start the server, have them rejoin. Their old character comes back. Do not pre-create entries to get ahead of this, for the reasons above.

### Accounts are kept per address

The launcher keeps a player's account for a server under the address it joined by. A hostname is resolved to its IP first, but `127.0.0.1`, the LAN IP and the public IP are three different addresses to it. A host who first joined with the address box blank (which means `127.0.0.1`) and later joins by public IP arrives as a new player with a name the server already knows, and gets "That name is taken by someone else." Join a given server by one address.

## Before launcher 1.8.1

You will still meet old game folders. Before 1.8.1 the server read `server-config.yaml` from the game root (`name`, `description`, `ports` with `game`, `forest` and `rcon`, `max-players`, `pc-world`, `rcon-password`, `listing-token`), only when started with `/start_server` and without `/noapi`. A headless server never opened 1762. The launcher's 1762 pre-flight failed, it fell back to a community list lookup by bare IP, and if the address was a known headless server it started the game with `/join_local_server /dev_server_ip <ip> /dev_server_port 1757`, which joined without the 1762 handshake. That is why registering with the community list made join by IP work, and why a VPS needed a `curl -4` heartbeat (an IPv6-preferring box otherwise registered its IPv6 address). All of this is superseded once a server is patched to 1.8.1 or later: 1.8.1 removed YAML, added the real `AuthManager` and native listing with a `hostname` field, and dropped the `description` field.

## Joining another server from inside the game

The login the launcher hands the game fits one server: the one whose `users.json` holds that account. A client mod that joins a different server from the main menu has to do the launcher's work itself: sign in on 1762, keep the player's account for each server the way the launcher does (per resolved IP, saved before it is first sent), and join with that server's own login. A menu join that skips this matches no account, and every server refuses it with "Data mismatch or account not found", shown as the looping "Successfully connected to server." This was verified live against every listed server. The menu side is on main menu and boards (see `client/main-menu-and-boards.md`).


---

# Join triage

File: `hosting/join-triage.md`

Diagnosing a failed join in order, from the cheapest check.

When a player says "I can't join", work through the checks below in order. The early ones cost a minute and settle most cases; the later ones need logs from both ends. The path the checks follow is described on the join path and server config (see `hosting/join-path-and-config.md`); the server setup they assume is on running a community server (see `hosting/running-a-server.md`).

The log readings on this page were checked against healthy client and server logs (launcher 1.8.4, [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.2) and against real failed joins. Where a reading comes only from the code, it says so.

## Get the right logs first

Ask for the client's `unity-log.csv`, not `Player.log`. After the line `[TRACE] Setting up Custom Logging` the game writes only to the CSV, so `Player.log` is useless for joins.

| Log | Where |
|---|---|
| Client game log | `%APPDATA%\A Township Tale\Client\logs\unity-log.csv` (the Client launcher's log pane tails it) |
| Server game log | `%APPDATA%\A Township Tale\Servers\-1\Logs\logs\unity-log.csv` (the [Server launcher](https://github.com/ModdingTavern/TavernLauncher)'s pane tails it) |
| [MelonLoader](https://github.com/LavaGang/MelonLoader) log | `<GAME_DIR>\MelonLoader\Logs\` (`Latest.log` plus dated files) |
| Docker server | `docker compose logs`, always read with `grep -a` |

> **Trap: A shared log hands over accounts**
>
> **Cause.** [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.1 logs full join tokens, 1.5.3 logs the listing token on every heartbeat, and join tokens never expire.
>
> **Rule.** Ask for logs privately and never repost them. Scrub token shaped strings before passing a log on.
>
> **Check.** Search the file for `listing_token` and for JWT shaped strings before sharing.

Archives: [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.2 rolls `unity-log.csv` into `Archives/` at every boot and at 10 MB, keeping 20. The [Server launcher](https://github.com/ModdingTavern/TavernLauncher)'s `unity-log.N.csv` archives count up and can split mid-session, so make sure you are reading the file that covers the failed join.

## The triage tree

### 1. Did the game start from the launcher?

In the client log:

- `No valid command line arguments found.` from `AuthenticationUtility`, followed by `No refresh token found. Login attempt aborted.` and no join attempt: the game was started outside the launcher (Steam, a VR library, a desktop shortcut). The check only looks for `/access_token` on the command line (presence, not validity). Every launch path of the [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) Client passes the token. Fix: start the game from the launcher.
- Healthy: `Logging in with Tokens from command line`, `[LoginManager] Automatic login successful.`, then `Joining local DEV server, skipping API check`, then `Got server response: JoinAccepted`.

> **Trap: Citing MelonLoader's Command-Line line**
>
> **Cause.** [MelonLoader](https://github.com/LavaGang/MelonLoader)'s `Command-Line:` line prints empty even on a launcher launch that carries tokens.
>
> **Rule.** Never use it as evidence of how the game was started. Use the `AuthenticationUtility` lines.
>
> **Check.** Compare with a known good launcher launch: the line is empty there too.

### 2. Is it the right protocol and the right ports?

- The game port 1757 is UDP (KCP). A TCP probe of 1757, including `Test-NetConnection`, proves nothing.
- Port 1762/tcp must be reachable from outside the server's network, not merely "not refused". Check the provider's panel firewall as well as the box's own firewall.
- On Docker, the server must use host networking. A bridge-networked container is Up and unjoinable with no error anywhere (see running a community server (see `hosting/running-a-server.md`)).
- When you check a listener on Linux, remember `/proc/net/udp` shows ports in hex (1757 is `06DD`) and `ss` in decimal.

### 3. Hosted by the Server launcher on Windows? Read its pane

When the [Server launcher](https://github.com/ModdingTavern/TavernLauncher) hosts, it runs its own auth on 1762 inside the launcher process. It binds 1762 on a daemon thread (`start_auth_service`) and starts the game with `/launcherauth`, so [TavernLib](https://github.com/ModdingTavern/TavernLib)'s own `AuthManager` stays off in that setup. Its log pane prints a line for nearly every join attempt (written by `auth_service._handle_auth`):

| Pane line | Meaning |
|---|---|
| `'name' (ID n) from ip` | Known player authenticated |
| `New player:` | New registration |
| `Token mismatch:` | The client's cached token does not match; the player sees "That name is taken by someone else." |
| `Blocked (...)` | Blacklist or whitelist refusal |
| `Wrong password:` | Password refused |
| `Registration limit hit:` | Per-IP account limit (five per IP by default) |

It is silent on pings, on the first password prompt and on throttle refusals. Read it like this:

- A healthy boot (`Bootup status: Ready`) and no auth line for the attempt: the client never finished the 1762 handshake. Usual causes are a wrong address, NAT hairpin (the host typed their own public IP from inside their own network), a firewall, the game started outside the launcher, or a connection behind carrier-grade NAT that cannot be port-forwarded.
- An auth line with no in-game join after it: the 1762 step worked and UDP 1757 is blocked.
- Everyone gets "Cannot reach server at ...:1762": the [Server launcher](https://github.com/ModdingTavern/TavernLauncher) window was closed. It holds 1762; closing it kills logins.

The [Server launcher](https://github.com/ModdingTavern/TavernLauncher)'s "Server ready" can come well before the game is ready: in one observed case it came about a minute before `Bootup status: Ready`. A join attempted in between fails, so wait for the game's own line.

### 4. Quest headset messages

A headset on the community Quest build runs the same handshake on TCP 1762 as the PC launcher, and shows the result when it fails:

- `no auth service at IP:1762 (SocketTimeoutException: failed to connect ...)`: nothing answered. No port forward, a Windows firewall dropping it, a closed [Server launcher](https://github.com/ModdingTavern/TavernLauncher), carrier-grade NAT, or a friend on the same LAN using the public IP.
- `ECONNREFUSED`: the packet reached a PC with nothing listening on 1762.

A headset only sees servers on the community list's Quest board, which needs [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.3 (launcher 1.8.5) on the server. More on joining community servers from Quest (see `quest/joining-community-servers.md`).

### 5. "Successfully connected to server." repeating

The loading screen shows "Successfully connected to server." again every five seconds or so. This means the server refused the join. Every refusal, including [TavernLib](https://github.com/ModdingTavern/TavernLib)'s own filters, goes through `PlayerDenied` with result code 33, the code for `JoinAccepted`, so the client shows that code's fixed text and retries up to 24 times (about two minutes). The real reason is in the client log:

```text
Server rejected join request ... with error: ...
```

and in the server log. This comes from reading the code and from seeing the loop in a real run; check the client log before telling a player their join "worked".

> **Trap: Telling a player the join succeeded**
>
> **Cause.** The client prints the success line for every refusal.
>
> **Rule.** Treat a repeating "Successfully connected" as a refusal and read the reason in the logs.
>
> **Check.** The client log has `Server rejected join request ... with error:` with the real reason.

Common reasons behind the loop:

- **Token mismatch.** The client's cached token does not match `users.json`. Tokens are cached per address: `127.0.0.1`, the LAN IP and the public IP are three different keys. A host who joined once with a blank address box and then by public IP hits this. So does a player whose entry was hand-edited or blanked.
- **Whitelist.** A non-empty whitelist with the name in the wrong case. The match is case-sensitive. An empty whitelist admits everyone whatever `whitelist_enabled` says.
- **IP limit on old [TavernLib](https://github.com/ModdingTavern/TavernLib).** On [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.1 or older, `enforce_ip_limit` counts every registered user, so after five users in total every join fails with "Too many accounts with same origin." Turn it off or upgrade to 1.5.2.
- **Data mismatch or account not found.** The client sent an identity that matches no `users.json` entry, typically a launch path that did not run the handshake for this server (a baked `.bat`, or a menu join from a client mod that did not mint a per-server token).
- **A mod's join gate.** A server mod may refuse players that lack its client half. Its own log line names the reason.

### 6. Version mismatch between client and server

- Launcher 1.8.1 was a hard break: an unpatched server and a 1.8.1 or later client cannot talk, because the client's 1762 step expects a real answer. Re-patch the server's game folder with the same launcher generation. There is no server-side workaround.
- A client without [TavernLib](https://github.com/ModdingTavern/TavernLib) cannot join a [TavernLib](https://github.com/ModdingTavern/TavernLib) server (both ends widen the message type to 8 bits).
- `TavernLib v0.0.1` in a [MelonLoader](https://github.com/LavaGang/MelonLoader) log is a build from before the message type expander existed. [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) then logs "8-bit message type patch is missing on the reading side ... Social is off". Fix: put a current [TavernLib](https://github.com/ModdingTavern/TavernLib) in `Plugins\`.

Version history is on launcher versions (see `launcher/launcher-versions.md`) and version compatibility (see `hosting/version-compatibility.md`).

### 7. Joined, but terrain is missing

Buildings load and the forest terrain does not, with `ClientCacheManager ... Download failed` and `ForestGenerator Error generating terrain` in the client log. TCP 1761 is closed. Open it in the box firewall and the provider panel, then check from another machine with `curl http://<SERVER_HOST>:1761/cache/`.

### 8. The player gets in and then drops

Find the first line of the leave in the server log. It tells you who hung up:

| Server line | Meaning |
|---|---|
| `KCP: received disconnect message` | The player's game left. The server's "Disconnect sending from Server" right after is only the echo. |
| `Connection timed out ... 100000ms` | Silence for 100 seconds |
| `User: N is trying to connect multiple times` | A dead connection still holds the slot, so rejoins bounce until its 100 s run out (stock behaviour) |
| `No respond from connection: X check has been cancelled` | The two minute "ready to spawn" timer, printed for anyone who leaves within two minutes of joining. A marker, not a cause. |
| `Received connection pause` then `User has been paused for N seconds` | A pause timeout |

The leave line always names "Unknown Player". [TavernLib](https://github.com/ModdingTavern/TavernLib)'s three second "Server listing heartbeat" line in `Latest.log` doubles as a freeze detector: gaps in it mean the server stalled.

To line up a client log with a server log you need the time zone offset. Find an event both logged in the same second (for example a voice session start on the client and the matching roster line on the server).

With [TavernVoice](https://github.com/Nyx12012/TavernVoice) on both ends, match the client's `Voice session` or `relay doesn't answer` line against the server's relay line `roster: N players (+1, -0)` or its `Player N is on the in-game fallback` line. In one incident the two landed within about 0.2 s of each other, so the gap between the two timestamps is the time zone offset. The wording above is the current [TavernVoice](https://github.com/Nyx12012/TavernVoice) build's; an older build may phrase these lines differently.

> **Trap: \"Lost connection to server\" that is the player's own PC**
>
> **Cause.** The client log shows `Error in kcp socket. Error: ConnectionClosed ... Disconnecting because SocketException ... lacked sufficient buffer space or because a queue was full` (WSAENOBUFS, 10055) from `kcp2k.KcpClientConnection.RawSend`. The game's kcp2k treats one failed reliable UDP send as fatal and closes the connection itself; its goodbye fails too, so the server logs the leave about 100 s later, with no `No server traffic for 6 s` line on the client before it. The "Lost connection to server" wording is wrong: the client closed itself. Windows on that PC refused the send (network adapter or driver, Wi-Fi, VPN, filter or "booster" software, exhausted buffers).
>
> **Rule.** Fix the player's network stack. A client mod can also absorb the fault: a Harmony finalizer on `RawSend` that swallows the two transient socket errors (10055 and 10035) lets KCP retransmit instead of closing the connection. That is verified on a local test server; a long outage still ends the connection by KCP's own dead-link rules.
>
> **Check.** The client log has the `lacked sufficient buffer space` line, and the server's `Player left` comes about 100 s after the client's `SYNC_CLIENT_CONNECTION_RESET`. The line `RecvBuf/SendBuf 65536=>102465536 ... increased to OS limits` is normal and not related.

### 9. The client crashes on join

A PC client that dies a few seconds after joining, in `UnityPlayer.dll` (we saw `+0x580b86`), with `d3d11: failed to create 2D texture ... 8007000e` in `Player.log` and SteamVR crashing after it, is usually out of virtual memory. Check Windows event 2004 ("low virtual memory") first:

```powershell
Get-WinEvent -FilterHashtable @{LogName='System'; Id=2004}
```

Fix: reboot, close memory-hungry programs, and have about 8 GB of commit free before starting VR. Crash files are in `%TEMP%\Alta\A Township Tale\Crashes` and `%USERPROFILE%\AppData\LocalLow\Alta\A Township Tale\Player.log` (and `Player-prev.log`). A related sign when a server runs on the same PC: the client dies in `UnityPlayer` on world load while the server logs "Invalid path in AssetBundleProvider". Same cause.

## Normal noise

These lines appear on healthy clients and servers. Do not chase them.

On a healthy launcher 1.8.4 client:

- three "referenced script ... is missing" lines (`MetaAbuseSdkInitializer`, `Server API Command Handler`);
- `Loading Mods from: ` with no path;
- failing calls to the game's original web API (analytics, friends, shop, voice token, permissions);
- `[TavernLib] ERROR ... Service of type TavernManager was not found!`;
- an older [CircuitsVoiceChat](https://github.com/CircuitLord/CircuitsVoiceChat) and an inert `UserLibs\YamlDotNet.dll`.

On a healthy server: missing-script lines, "serialization layout (Read 56/1232, 52/64 bytes)", "Kinematic body only supports Speculative", "Button Visual unofficially destroyed" with "Null entity in chunk", "Unchilding child ... Global Respawn Shrine", Blueberry "Invalid spawn position index", "No prefabs for Christmas Gift Box", "Backing up 0 files", "Failed to get public ip address" and the web API failures.

> **Note: Huge logs full of HTML**
>
> The domain behind the game's original web API has lapsed and now serves a web page. Two game code paths log the whole response (`HttpResponseExtensionMethods.LogDebugResponse` after every POST and `HttpContentExtensions.ReadAsJsonAsync` on the parse error), so a client log can be mostly HTML: in one case 841 KB of a 954 KB log came from 17 API calls. It is noise for join triage, but it buries the lines you want. A mod on the client and the server can answer those calls inside the game with a 401 and drop their log lines, so that nothing is sent out and the logs stay readable (verified on a local test server). Since the calls go through the game's logged-in web client, assume they may carry the player's token to whoever now holds the domain.

## A server that keeps dying

A crash loop looks like a join problem to players. The case below comes from reading one community server's logs (Windows 10, [MelonLoader](https://github.com/LavaGang/MelonLoader) 0.7.3, [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.1 and eleven mods); none of it was reproduced on our side.

1. **Compare death times with the wall clock.** On that server every death was a hard cut mid-write, with no shutdown lines and the GC ticks steady at 30.19 s right up to the last line. The kills landed at the same clock minutes every six hours, three per window, whether the session had run 46 minutes or 5 hours. That is an external scheduled killer on the box (Task Scheduler, a backup, antivirus, a hosting panel watchdog). If deaths follow the clock rather than uptime, stop reading game logs and look at the scheduler.
2. **Check for a native crash.** A death with no shutdown lines and healthy managed logs to the end is a hard kill or a native crash. Ask for Windows Event Viewer (Application log, Event ID 1000 with `UnityPlayer.dll` and its fault offset), Task Scheduler, the dated [MelonLoader](https://github.com/LavaGang/MelonLoader) logs and the crash dumps. Group repeated `UnityPlayer.dll` offsets: with Unity's symbol file they name the function. On a different busy server 21 of 23 such faults were in PhysX; why is still unknown (server performance (see `hosting/server-performance.md`) has the detail).
3. **Separate client and server installs.** A client and a server run from the same folder clobber each other's logs, rotate the shared error CSV mid-session and load client mods into the server.
4. **Look for third-party mods throwing in hot patches.** On that server a mod's postfix on `Spriggull.InitializeAi` threw a NullReferenceException up to 443 times per session on spawn waves, leaving half-initialised creatures. Not fatal on its own, but remove or update such a mod.
5. **A flood of `received unreliable message while not authenticated. Disconnecting the connection`** (1,400 to 2,400 lines within two minutes of the socket coming up) right after a hard death means stale clients whose connection still counted as approved are spraying the reborn server. It clears on its own; it is a symptom of the kill, not the cause.
6. **After a normal restart,** a server may exit cleanly several times right after [TavernLib](https://github.com/ModdingTavern/TavernLib) loads before it boots. Read the newest log, not the first.

Side findings from the same logs: a player whose save path is empty never saves (`saveFile () not saving` at every autosave), and an orb stuck in the global chunk spams won't-save lines.

## When it is still not clear

- Restore a player who lost their character after a launcher upgrade by editing only their `user_id` (see the join path and server config (see `hosting/join-path-and-config.md`)).
- Check that a status command ran on the machine you think it did. A build machine and the live host look alike in a terminal.
- Hosting and deploy traps are collected on deploy, hosting and operations traps (see `traps/deploy-and-hosting.md`), networking ones on networking and integration traps (see `traps/networking-and-integration.md`).


---

# Deploying mods to a live server

File: `hosting/deploying-mods.md`

Replacing a DLL without corrupting a running server.

This page covers putting a new or updated mod DLL onto a dedicated server that is already running and that other people play on. It is written for the common Linux host (the game under Wine in Docker, see running a community server (see `hosting/running-a-server.md`)), with notes for a Windows server hosted by the [Server launcher](https://github.com/ModdingTavern/TavernLauncher). The short version: copy to a new name, rename over the old one, restart, then prove from the boot log which build loaded. Every step below exists because skipping it cost real debugging time.

## Two machines, and which one you are looking at

A deploy involves two machines and confusing them is the most common mistake.

- **The build machine.** Mods are compiled here, and it usually holds a full game install as a build target and a local test mirror. It has its own credentials, for example its own console keypair if your server mod provisions one.
- **The production host.** The always-on server other people join. It has its own, independently provisioned credentials. A console mod that self-provisions a keypair on first boot gives each box a different key by design; that is expected, not a sync failure.

Deploying is a deliberate file copy to the host, not a build step. Building and copying into the build machine's own `Mods\` folder changes nothing on the host. Before you trust any "what version is running" check, confirm which machine it ran on. A status command run on the build box can report the new build while the host still runs the old binary. The shell prompts differ; read them.

> **Rule: Print the build identity on the host, never on the build box**
>
> Read the file's modification time or a short hash on the host itself, or read the mod's boot line in the host's log. A check run on the wrong machine produces a confident wrong answer.

## Why you never copy over a loaded DLL

On the Linux host, `scp` (and a plain `cp`) onto an existing path truncates the file and rewrites it in place, reusing the same inode. The Mono runtime running the server has every loaded assembly memory mapped. Rewriting that inode under it corrupts the process's view of the assembly: method bodies Mono has not paged in yet now read as nothing.

The symptom is misleading. You get `BadImageFormatException: Method has zero rva`, thrown from inside `MonoMethod.InternalInvoke`, on arbitrary console commands, including commands whose code the change never touched. Other commands, such as `help`, keep working because Mono had already resolved their metadata. It looks exactly like a broken build. It is not: checked offline, such a DLL has a non-zero RVA on every concrete method. The file on disk is fine; only the running process's mapping was damaged, and only a restart remaps it. This was verified live.

The safe shape is copy to a temporary name in the same folder, then `mv` it onto the real name. A rename within one filesystem is atomic and points the path at a new inode. The running process keeps the old inode open, untouched, until it restarts and opens the path fresh. You need the restart anyway to load the new code, so the safe route costs nothing.

```bash
scp build/MyServerMod.dll <SERVER_HOST>:~/server/game/Mods/MyServerMod.dll.new
ssh <SERVER_HOST> 'mv ~/server/game/Mods/MyServerMod.dll{.new,}'
ssh <SERVER_HOST> 'cd ~/server && docker compose restart'
```

The danger is specific to files a live process has mapped. A command line helper script that the server never loads can be copied straight to its final path.

> **Trap: Zero rva on commands your change never touched**
>
> **Cause.** The DLL was overwritten in place while the server had it mapped.
>
> **Rule.** Treat `Method has zero rva` on unrelated code as evidence against the deploy, not against the source. Restart first, then judge the build.
>
> **Check.** Prove the file on disk is clean with [Mono.Cecil](https://github.com/jbevain/cecil) (below). If it is clean, the deploy mechanism was the fault.

### Proving a DLL is clean offline

[MelonLoader](https://github.com/LavaGang/MelonLoader) ships [Mono.Cecil](https://github.com/jbevain/cecil), so you can inspect a DLL from PowerShell without building anything. The script below is a minimal check: it reads every type's methods and counts those with RVA 0. Methods with no body (abstract, extern) legitimately have RVA 0, so it counts only methods that have one.

```powershell
Add-Type -Path "<GAME_DIR>\MelonLoader\net472\Mono.Cecil.dll"
$asm = [Mono.Cecil.AssemblyDefinition]::ReadAssembly("<WORKSPACE>\build\MyServerMod.dll")
$methods = $asm.MainModule.GetTypes() | ForEach-Object { $_.Methods } | Where-Object { $_.HasBody }
"concrete: " + @($methods).Count
"rva zero: " + @($methods | Where-Object { $_.RVA -eq 0 }).Count
```

A clean build reports zero in the second line.

### A Windows-hosted server

On Windows the problem shows up differently: [MelonLoader](https://github.com/LavaGang/MelonLoader) 0.7.3 loads each mod once with `Assembly.LoadFrom` and holds the file open, so the mod set can only change while the game is closed. Stop the server, replace the file, start it again. The [Server launcher](https://github.com/ModdingTavern/TavernLauncher) source on the 1.8.6 branch of the public repository sends `save now` and then `quit` when you press Stop. Unless you have seen your own launcher do that, send `save now` on the console yourself first. Remember that closing the [Server launcher](https://github.com/ModdingTavern/TavernLauncher) window also stops logins, because the launcher itself serves the join port 1762 when it hosts. This procedure follows from the file hold above. It is research only: it has not been run as a deploy on a Windows host.

## The deploy, step by step

This is the shape of a deploy for a server mod on a Docker host. Adapt paths to your layout.

1. **Pre-checks on the host.** Confirm [MelonLoader](https://github.com/LavaGang/MelonLoader) is present (`version.dll` and the `MelonLoader` folder in the game directory). Confirm any existing credentials your mod reads are present, so you know whether the boot log should say "provisioned fresh" or "kept". List `Mods/` and note anything that does not belong on a server: client-only mods sometimes get copied into a server's folder by accident. A server should run its own server mods plus whatever the launcher patcher installs.
2. **Back up.** Archive the key or credential directory and copy every existing `Mods/*.dll`. It takes seconds and turns a bad deploy into a rename.
3. **Copy to `.new`, then rename.** Copy to `Mods/<Name>.dll.new`, then `mv` it to `Mods/<Name>.dll` on the host. Never target the live file name.
4. **Do not blanket-delete `Mods/`.** Remove only DLLs you can name as stale or superseded. See the trap below.
5. **Save, then restart.** If the world matters, send `save now` on the console first, then `docker compose restart` (or `docker compose down` and `up -d` if the container must be recreated). Stopping the container does not save the world.
6. **Smoke-test the boot log.** Find the mod's own startup banner with its build stamp, and its self-check block. Use `grep -a`.
7. **Check network posture from outside.** From a different machine, confirm that any loopback-only service your mod runs (an admin console, a panel) refuses or times out. It should answer only from `127.0.0.1` on the host or through an SSH tunnel.
8. **Rollback if needed.** Delete the new DLL, restore the backup from step 2, restart. If step 2 shows the keys were untouched, there is nothing else to roll back; a mod that only reads existing keys rather than rewriting them makes rollback trivial.

> **Trap: Voice chat disappeared after a deploy and never came back**
>
> **Cause.** A boot-time patcher that installs the launcher's files, including a version-stamped voice mod (`CircuitsVoiceChat.dll`), records a version stamp file so that it runs only once. A deploy step that moved "every DLL except ours" out of `Mods/` removed the voice mod, and the stamp told the patcher nothing needed reinstalling.
>
> **Rule.** Remove only named stale files, for example an old `CircuitsVoiceChat-v1.0.4.dll` left beside the current one. To force a re-patch, delete the stamp file.
>
> **Check.** `ls Mods` after the deploy still shows the launcher-owned DLLs.

Install scripts make the same mistake. If you reuse an old one, check it for a blanket move or delete of `Mods/`.

> **Trap: Deleted files keep loading after an update**
>
> **Cause.** Unzipping a newer release over an existing folder cannot delete anything. Files the new version dropped stay in place and stay loadable.
>
> **Rule.** Ship a list of removed files with the update, or stage a clean folder beside the live one and swap.
>
> **Check.** Diff the folder's file list against the release's file list after the update.

## Make the boot line answer "which build is loaded"

With a copy-and-restart deploy, a stale DLL is indistinguishable from a broken one until somebody asks which file the server actually loaded. Settle that in the first line your mod logs by printing the loaded DLL's own modification time:

```csharp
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
```

Log it together with the version and build profile, for example `MyServerMod 1.0.0 (full, dll 2026-08-02 14:10Z) up: ...`. This is C# 5 and builds on net35.

### A self-check beats "no errors seen"

The absence of a crash proves little. A self-check that runs at boot and asserts the specific facts the deploy was meant to change is far more useful: a summary line `Self-check: N/N passed`, one `[ok]` line per fact, and any `[FAIL]` line named. After a deploy you grep for the summary and require zero `[FAIL]` lines. For a mod that binds a private port, useful smoke checks are:

- the boot banner with the expected build stamp;
- `Self-check: N/N passed` with no `[FAIL]`;
- `ss -tlnp` on the host shows the private port on `127.0.0.1`, not `*`;
- an unauthenticated request to a protected endpoint returns 401;
- an authenticated round trip succeeds, and the mod's audit log, if it keeps one, shows it admitted.

## What survives a restart

A restart or redeploy keeps:

- Everything in a Docker named volume: `users.json` and its lists, console keypairs and trust files, mod config JSON, the world. Deleting the volume that holds the Wine prefix wipes every player's account and the world settings. Never delete it.
- Console keys across a mod redeploy. A mod that provisions keys only when its key directory is empty keeps them silently, so "nothing logged about provisioning" is the correct result on a box that already had keys. Confirm the same key identifier before and after rather than reading silence as loss.

A restart does not keep, or you must not assume it keeps:

- **In-game entity ids.** They churn across restarts. One fixture's id changed across a single restart. Find objects again by prefab hash plus position, never by a cached id. See entities, prefabs and hashes (see `server/entities-and-prefabs.md`).
- **A changed config default.** If your config loader only adds missing keys, an existing server keeps the old value forever. Migrate explicitly, only when the stored value equals exactly the last shipped default. See config and migration (see `server/config-and-migration.md`).
- **A quarantine by omission.** In a config scheme where a missing key means enabled, removing a key does not turn a feature off. Write the key and set it to false.
- **Unsaved world changes.** See the next section.

## Shutdown is never clean in Docker

`docker compose down` can finish in about a second, which looks like a fast clean shutdown and is the opposite. Two defects combine. A "may I quit" callback in the game's listing code returns `false`, which cancels the quit. A container entrypoint that traps the stop signal and force-kills Wine ends the process without waiting. So nothing ever waits for the game's graceful path. `docker stop` does not save the world either, and a host that kills the server process gives it no `OnApplicationQuit`.

> **Rule: Send save now before any stop or restart**
>
> Plain stops lose everything since the last autosave. A wrapper script can send `save now` before stopping; plain Docker commands do not.

The two defects are coupled. Making the entrypoint wait politely without fixing the quit cancel would turn a fast unclean shutdown into one that hangs for the whole grace period. Fix both together or neither.

## The first minutes after a restart

A freshly restarted server is not ready when the container says Up, and a few things are expected in that window.

- **Boot retries.** After one restart the server exited about six times, roughly 10 seconds each with exit code 0, right after [TavernLib](https://github.com/ModdingTavern/TavernLib) loaded, then booted normally. The cause is not established (ports not yet released is the guess). Read the newest log, not the first one.
- **Ready lines.** On a Windows server the [Server launcher](https://github.com/ModdingTavern/TavernLauncher)'s "Server ready" can come well before the game is ready (about a minute before the game's own `Bootup status: Ready` in one observed case). Wait for the game's line before sending players in or running console commands.
- **A flood from stale clients.** After a hard server death, clients whose connection still counted as approved keep sending to the reborn socket. One server logged `received unreliable message while not authenticated. Disconnecting the connection` 1,400 to 2,400 times in about two minutes after socket-up, 20 to 30 per second. It stops on its own; it is not your new mod.
- **The remote console may be gone.** The game's WebSocket console on 1760 only opens at boot when the server's own login token carries `debug_features`. On servers without such a token it can be opened at runtime with the console command `debug remote-console`, which has to be re-run after every restart. Tools that talk to 1760 fail until then. See reaching the console (see `integration/console-transports.md`).
- **Joins may be refused.** If your mod adds connection steps or a join gate, test a real join right after the restart; a refused join shows on the player's loading screen as a repeating "Successfully connected to server." See join triage (see `hosting/join-triage.md`).

## Reading logs without fooling yourself

- **Use `grep -a`.** Plain `grep` on `docker compose logs` can silently stop at non-text bytes, and a truncated match looks identical to a missing line.
- **Know which log has what.** [MelonLoader](https://github.com/LavaGang/MelonLoader) writes `MelonLoader/Latest.log` and dated copies in `MelonLoader/Logs/`; the server's log says "Booting [TavernLib](https://github.com/ModdingTavern/TavernLib) in server mode". The game's own `Running Command <text>` lines go to the server's stdout through NLog (loggers named `Alta.Console.*`), not to `Latest.log`, so they end up in `docker logs`. Never put a secret on a console line.
- **Logs carry credentials.** A [TavernLib](https://github.com/ModdingTavern/TavernLib) server's log can hold players' join tokens and the community listing token. Never paste these logs publicly. See server trust (see `hosting/server-trust.md`).
- **Suspect the tunnel first.** If a loopback-only service checked through `ssh -L` returns `curl: (52)` or a connection reset, the tunnel is the likely fault, not the service. A local bind error when opening the tunnel means something on your own machine already holds that local port; forward from a different local port (`-L <FREE_LOCAL_PORT>:127.0.0.1:<SERVICE_PORT>`).
- **Do not run a client from the server's install.** Client and server in one folder overwrite each other's `Latest.log`, rotate the shared error CSV mid-session and load client mods into the server.

> **Check: The deploy took**
>
> 1. On the host, the boot banner shows the new build stamp and the expected version.
> 2. The self-check line reports all passed with zero `[FAIL]`.
> 3. `grep -a` for the mod's name in the log shows no load error and no `patch target missing` style lines.
> 4. From another machine, private ports refuse.
> 5. A real client joins and the feature you changed does what it should.

More deploy and hosting traps are collected in deploy, hosting and operations traps (see `traps/deploy-and-hosting.md`).


---

# Server performance

File: `hosting/server-performance.md`

What the stock server does, the costs measured on busy servers, how a server mod can cut them, the client send fix and why multicore is out.

This page collects what is known about dedicated server performance on this game: what the stock server already does to protect itself, the costs we measured on busy servers, the cuts a server mod can make from those measurements, the client-side send fix that ends a class of "lost connection" drops, and why "make the server use more cores" is not a mod. Read it before you try to fix a laggy server, and before you blame the server for lag that lives on a client.

## What the stock server already does

These come from reading the decompiled server (game build `main-1.7.2.1.42203`). They are research only unless a line says otherwise.

### Two meanings of headless

- `ApplicationManager.IsHeadless` is true when the game starts with `-batchmode` or `-nographics`. It is cached once and gates several hundred client-only branches. The [Server launcher](https://github.com/ModdingTavern/TavernLauncher)'s "show game" option starts a server without those flags, so there `IsHeadless` is false. A mod that needs "am I the server" should look for `/start_server` in `Environment.GetCommandLineArgs()`, or use the game's own `CommandLineArguments.Contains(CommandLineArguments.StartServerArgument)`.
- The second positional boolean of the startup command only chooses between `StartServer()` and the game's self-relaunch path. Keep it `false` even with `-batchmode` present. They are independent switches; do not "fix" one to match the other.

### The physics governor

The game already has an adaptive physics governor. `DynamicPhysicsTimeSet` runs every 5 seconds and sets `Time.fixedDeltaTime = 1 / Lerp(min, max)` from `FPSCounter.FPS`. Defaults: physics between 15 and 45 Hz, driven by an FPS range of 5 to 20, with `IsUpdatingPhysicsFixedFrameCount = true`. This is the strongest existing lever over server load. Cooperate with it; do not replace it. When a server is overloaded, physics drops toward 15 Hz on purpose. Changing the governor's bounds changes gameplay, so leave them at the game's values.

### Frame rate cap and garbage collection

- `Application.targetFrameRate = 90` is set unconditionally, even on a headless process that never renders. Capping it lower on a server is a free saving, but stay at 30 or above: below that the governor's FPS input pins physics at its 15 Hz floor. This comes from reading the code and was not measured.
- A headless-only `GarbageCollectTimer` forces `GC.Collect` on an interval. On [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.2 and later the interval is `garbage_collection_timer` in `server_settings.json`, default 30 (the game's own value); live logs show GC ticks about 30.2 seconds apart. An older reading of the decompile said every 2 seconds; treat that as superseded. One server we looked at had set it to 200. It is a tuning lever, not something to remove.
- The game already strips rendering, particles, audio and VR when headless. The wins left are tuning and fixing specific costs, not deleting subsystems.

### Server config knobs

`ServerConfiguration.json` lives in `%APPDATA%\A Township Tale\Servers\<name>\` (a startup argument `/app_data_path` moves the base). It holds `PlayerLimit` (default `-1`, meaning uncapped on a vanilla server), `MinutesBetweenAutoSaving` (default 5), `SpawningRateMultiplier`, `DecayMultiplier` and the physics governor's bounds.

> **Trap: A physics or autosave value set in the config file has no effect**
>
> **Cause.** The physics and autosave keys are marked `[DevOnly][JsonProperty]`, which suggests they may not persist to disk like the other settings. This was never confirmed either way.
>
> **Rule.** Before relying on config-only tuning, write the value, restart, and read the file back. If it did not stick, tune through a mod.
>
> **Check.** Compare the file before and after a restart.

A related trap for mod authors: the live `ServerSettings` object is written back to `ServerConfiguration.json` by the settings save and by the in-game settings boards. A mod that wants a private value for the governor must hand it a clone, or the change leaks into the server's saved config.

## Measured costs on busy servers

The costs below were found by reading the decompile and then measured on a local test server and with a recorder on a busy live server (up to about 26 players, frames over one second, freezes and crashes). Each one is a real stock game behaviour.

| Cost | What happens | Measured |
|---|---|---|
| A* graph limit | The game stops at 255 navigation graphs. Each cave layer adds graphs; after the limit, new cave layers get no pathfinding at all. About 28 MB per graph. | Hit in 3 of 4 recorded runs on the busy server, up to 85 graphs per hour |
| GC per cave scan | Every new cave graph ends in a blocking `GC.Collect` inside `AstarPath.ScanAsync`, then a second identical navmesh cut pass | Cave scans of 140 to 270 ms with a GC in the frame |
| Forest tile recut | `RecastGraph.UpdateAreaPost` hands every tile to the cut handler, so each forest chunk's first load re-cuts all 18,769 overworld tiles | 2,401 ms per first load, 408 ms when only changed tiles are cut |
| Nearest-node search | `Walker.Start` calls `AstarPath.GetNearest`, which loops every graph | 17.667 ms per call, 0.389 ms when limited by bounds; frames over 250 ms went 16 to 0 |
| Scan and update collision | Cave nav scans queued with overworld updates froze the server | Frames of 2.3 to 11.8 s inside `caveScan`, `flushWork`, `recastArea` |
| Cave wipe during a scan | A cave wipe that lands on a layer scan throws in `SpawnManager.DestroyChildPrefabs` | Join lock left on, scan abandoned, no new creature paths until restart (stock bug, verified on a local test server with no fix loaded) |
| Stuck wander | A directional wander's `GetPointsOnNodes` on an empty list throws inside the path callback; `ReturnPaths` has no try, so the navigator keeps `isRequestingPath` forever | The creature stands still for good |

Other numbers from the same work, all with one player on a local test server: the overworld graph is 628,718 nodes over 137 by 137 tiles; walking caves spawns 1,000 to 3,000 entities a minute; the heap grows about 1 GB on the first forest visit and settled around 930 MB after GC.

The cave wipe bug leaves three things behind, all until the next restart: the join lock stays on; the scan's iterator is abandoned with `isScanning` and the path lock still held, so no creature gets a path and no new graph is built; and `Mining Base Generator(Clone)` pieces stay at the scene root. It fires when a wipe (`ServerWipeManager.IsWiping`) lands while a cave layer is being scanned.

## Cutting the costs with a server mod

Every cost in the table can be cut by a server-only mod that patches the game's pathfinding and cave generation code with Harmony. The cuts below were written against game build `main-1.7.2.1.42203`. They are verified on a local test server, and most of them also ran live on a busy server; the numbers are further down. A public pair of mods that works on the same costs is [ATT-Optimizations](https://github.com/calebv2/ATT-Optimizations) by VMan, described in the trap at the end of this section.

### The cuts

| What is cut | How | What to watch |
|---|---|---|
| Graph limit | Remove the graphs of unloaded procedural cave layers nobody is near, oldest first, and any left behind by a mine wipe, so the count holds under a cap (64 worked). A layer gets its graph back when it next loads | Refuse to remove graphs when `euclideanEmbedding.mode` is not None |
| Nearest-node search | Make `GetNearest` search only the graphs whose bounds can contain the point | Compare a sample of searches (every 256th) with the game's own |
| Scan and update collision | Hold a new layer's scan for up to 10 seconds so overworld updates stay on their own thread, and take a non-blocking pause lease on the path workers before a scan | A player entering a brand new layer can wait that much longer |
| A scan that throws or ends early | Remove the graph and rescan, up to 3 times, 5 seconds apart | |
| Stuck wander | Turn the throw into a normal failed wander, and clear an uncleared request after `OnPathFindFailed` | |
| Cave wipe during a scan | Guard the scan against the wipe | Act only while `ServerWipeManager.IsWiping` |
| GC per cave scan | Skip the blocking collection after a cave scan | A suspect in the crash trap below |
| Second cut pass | Run the navmesh cut pass once instead of twice | A suspect in the crash trap below |
| Forest tile recut | Re-cut only the tiles that changed | A suspect in the crash trap below |
| Flood fill | Recalculate reachable areas only for graphs that changed | Fall back to the full pass when graphs are linked. A suspect in the crash trap below |
| Graph mask | Stop forest updates also hitting cave graphs 32, 64, 96 and so on | A suspect in the crash trap below |
| Navmesh cut checks | Check cuts once instead of once per graph, every 0.25 seconds | |
| Forced GC timer | Replace the forced full collection with incremental collection in 3 ms slices (the slice the game also uses) | |
| Forest piece placement | The game places forest pieces 10 to a frame on a chunk's first load. A lower number spreads the cost | The chunk takes longer to appear |

> **Note: Keeping cave layers loaded does not pay**
>
> Keeping a cave layer loaded for a while after the last player leaves held 25 layers in one test and saved no rebuilds. Saves of held layers also happen that much later, so a host kill loses changes in that window. Do not do it unless a log shows layers being reused.

### Rules for a mod that patches pathfinding

- Give every cut a setting that returns it to the game's own behaviour, and apply setting changes live (within seconds, with no restart), so any cut can be switched off on a running server.
- Make each cut check itself and fall back to the game's own code on a mismatch or an exception, and log why. A failed graph removal, for example, should log a warning, release pathfinding and switch the graph cap off.
- Print the state on the console: fps, frames over one second, heap, navigation graph count and whether each cut is active.
- Write nothing into world saves.
- If the mod copies crash or log lines into its own reports, scrub tokens, passwords and IP addresses from them. The game's own `Latest.log` and `Player.log` are not scrubbed and can hold login tokens.
- A mod that replaces an older one should move the older DLL aside and unpatch its Harmony id at start, so two generations never patch the same methods.

### What the cuts measured

With one player walking 100 cave layers on a local test server, the graph cap held the count at 64 with a median removal cost of 1.0 ms, creatures kept finding paths, and no frame went over one second. Every sampled nearest-node search matched the game's own result.

Verified live on a busy server at 16 to 19 players, with the cuts in the table against only a few of them: fps 43.2 to 69.2, p99 frame 132 to 55 ms, frames over 250 ms per minute 16.5 to 1.1, frames over one second per hour 16.6 to 0. This was not a fair race (one run was freshly started at about 1 GB of memory, the other up to 13 hours old), so read it as direction, not a precise gain.

> **Trap: Crashes became more frequent after the pathfinding cuts**
>
> **Cause.** Unknown. On a busy live server, crashes went from about one per 13 to 16 hours to about one per 1.8 hours once five of the cuts were switched on together: the skipped scan GC, the single cut pass, the changed-tile recut, the changed-graph flood fill and the graph mask. That is far outside chance at the old rate. Those five are suspects with no known mechanism.
>
> **Rule.** Do not call those cuts proven safe. The deciding test is a control run with all of them switched back to the game's behaviour: 10 clean hours convicts the cuts, a crash inside 3 hours clears them.
>
> **Check.** If your server crashes more after adding such cuts, switch them off live and compare crash intervals.

### Native crashes and NaN bodies

The busy server also had native crashes: 23 `UnityPlayer.dll` faults over two weeks. Grouped by offset and read against Unity's symbols, 21 of 23 were in PhysX: the broad phase (`internalABP::boxPruningKernel<1>`, on a job worker while the main thread was in `PhysicsManager::Simulate`), a contact sort (`physx::shdfnd::sort<Dy::ContactPatch*, ...>`) and `PxsNphaseImplementationContext::unregisterContactManager`. The last box in one dump had min and max of `0xffffffff`, PhysX 4.1's end-of-list marker, which looks like add and remove bookkeeping rather than a NaN body. Neighbouring Unity issues were fixed only in Unity versions the game does not use. Why it happens is unknown. Changing the broad phase type in the server's project data is an untried idea, and would not touch every crash site.

A physics recorder caught NaN bodies entering through `velocity`, `AddForce`, `Rigidbody.position`, `transform.position`, `centerOfMass` and `inertiaTensorRotation`, spreading by contact. A server ran 49 to 50 minutes with NaN bodies and did not crash, so NaN is not what crashes it. NaN does not survive a save or restart.

Still unexplained: the cause of memory growth (339 MB of growth while graphs held at 48 weakens the theory that graphs cause it). Untried ideas: spreading spawns over frames, a NaN guard, a per-layer graph cache.

> **Trap: Two pathfinding mods on one server**
>
> **Cause.** Any two mods that cut these costs patch the same methods. [ATT-Optimizations](https://github.com/calebv2/ATT-Optimizations) by VMan (Cave Performance and Forest Performance) patches `UpdateAreaPost`, `GetNearest`, `FloodFill`, the `ScanAsync` state machine and `GeneratePathfinding`. Read from its source and not run here, it has a stuck-wander fix, a scan retry, a shared 4 ms cave generation budget, a non-blocking scan pause, two path workers and Wyrm targets at 75%.
>
> **Rule.** Run one pathfinding mod, never two.
>
> **Check.** `Harmony.GetPatchInfo` on `RecastGraph.UpdateAreaPost` lists more than one owner.

## Measure before you tune

Mean fps hides the frames that players feel. The method that worked:

1. Run a recorder that names the worst frames (which coroutine or step, spawn bursts, whether a GC landed in the frame), counts navigation graphs and heap after GC, and writes a per-second physics log that survives a kill. End the log with a marker on a clean quit, so a log without the marker ended in a crash or a kill.
2. Take a baseline at the same player-count band: frames over 250 ms per minute, frames over one second per hour, and p99, not just mean fps.
3. Change one setting at a time, with the game's value one setting away. Confirm live that nothing fell back.
4. For anything suspected of causing crashes, run a control with every setting at the game's value for more than 10 hours before blaming or clearing it.

Also check the server's mods before the game. On a client, a census found that one third-party mod's `OnUpdate` called `Resources.FindObjectsOfTypeAll<QuickAccessMenuController>()` every frame and cost 15.2 ms per frame, while every game system together cost under 2 ms. Cutting that scan and two others took the same scene from 30.5 to 70.7 fps. That was measured on one PC, not a server, but the lesson transfers: per-frame scans in mods are cheaper to find than engine problems.

### Server lag versus client lag

A report of "the town is laggy" is often about client frame time, not the server. On the client, a sweep of seven graphics levers (Overview Camera off, `renderViewportScale` 0.7, shadows off, shadow distance halved, `pixelLightCount` 0, LOD bias 0.5, far clip 200) landed within 1.3% of each other because the client was locked at 72 Hz by the OpenVR compositor. A later unlocked run showed `renderViewportScale` 0.7 applying and still not paying. None of the seven was worth keeping. The client side is covered in graphics levers and performance (see `client/graphics-and-performance.md`). The server's governor dropping physics under load is a different system with different fixes.

## Drops that are not the server: the send fix

A player sees "Lost connection to server" mid-session and the server logs them leaving exactly about 100 seconds later. The client log shows `Error in kcp socket. Error: ConnectionClosed ... Disconnecting because SocketException ... lacked sufficient buffer space or because a queue was full`, from `kcp2k.KcpClientConnection.RawSend` inside `Kcp.Flush` and `TickOutgoing`. That is Windows error WSAENOBUFS (10055). The game's KCP library treats one failed UDP send on the reliable path as fatal and closes the connection itself; its goodbye also fails to send, which is why the server only notices at its 100 second timeout. The message says "lost connection" but the client hung up on itself.

The cause is on the player's PC: adapter or driver, Wi-Fi, VPN, filtering or "booster" software, exhausted buffers. Not the server. A line like `RecvBuf/SendBuf 65536=>102465536 ... increased to OS limits` is normal and unrelated.

There are two send paths. Unreliable sends (`SendUnreliable`) already catch the error and log `Error when sending from socket`, which is harmless. Only the reliable flush (`Kcp.Flush`, `RawSendReliable`, `RawSend` inside `TickOutgoing`) kills the connection.

The fix is a client mod with one Harmony finalizer on `kcp2k.KcpClientConnection.RawSend(byte[], int)`, found by name so it needs no reference to kcp2k. The finalizer swallows a `SocketException` with code 10055 or 10035 (`SocketError.NoBufferSpaceAvailable` or `WouldBlock`) and rethrows anything else. KCP's own retransmission resends the lost packet. Log the first drop at once, then a summary at most every 10 seconds. The one patch also covers `KcpClientConnectionNonAlloc`, which does not override the method. A minimal version at C# 5 level:

```csharp
Type type = AccessTools.TypeByName("kcp2k.KcpClientConnection");
MethodInfo target = AccessTools.DeclaredMethod(type, "RawSend", new[] { typeof(byte[]), typeof(int) });
HarmonyInstance.Patch(target, finalizer: new HarmonyMethod(typeof(Mod).GetMethod("Finalizer", BindingFlags.Static | BindingFlags.NonPublic)));

static Exception Finalizer(Exception __exception)
{
    SocketException socket = __exception as SocketException;
    if (socket == null || !IsSendQueueFull(socket)) return __exception;
    Interlocked.Increment(ref dropped);
    return null;
}
```

Verified on a local test server by throwing `SocketException(10055)` from `RawSend` on reliable sends. With no fix, one refused reliable send closed the connection. With the fix, dozens of refused reliable sends left the player connected, grabbing still worked, and no new log signatures appeared. A long real outage still ends through KCP's dead-link limit (20 retransmits) and timeout, by design.

> **Trap: A fault test that proves nothing**
>
> **Cause.** Injecting failures on the unreliable path tests code the game already handles.
>
> **Rule.** Target the reliable flush path, and confirm the control (no fix) disconnects before you trust a pass.
>
> **Check.** A prefix on `RawSendReliable` counts how many injected failures hit reliable sends.

## Why multicore is out

A community request asked for a multi-core server after a report of "cave plus 20 players: 90 to 2.5 fps". The verdict (research only, nothing built) is that it is not doable as a mod, and for the game it would be a rewrite. The full study is in a multicore server (see `history/studies/server-multicore.md`).

- The game is Unity 2020.3.23 on Mono. Every `MonoBehaviour`, `Transform`, `Rigidbody` and network message is main-thread only.
- Already off the main thread: cave generation (`Alta.Caves.ChunkThread`), A* pathfinding (`Pathfinding.PathProcessor.threads`, `GraphUpdateProcessor`), the web server, the remote console and console input. PhysX already uses Unity's job workers. Later measurement confirmed path search runs off the main thread.
- Still on the main thread: all game scripts, KCP send, receive and message dispatch, and cave collider cooking (`MarchingCubesChunkDisplay.Render` setting `MeshCollider.sharedMesh`, with no `Physics.BakeMesh` anywhere). Caves are not dug, so collider cooking is a layer-load cost, not a steady one.
- The arithmetic: 90 to 2.5 fps is a 36 times drop. Perfect scaling over 8 cores would still leave about 20 fps. Something specific is pathological, and it has to be found and cut, not spread over cores. That is the route the cuts above take.

Related pages: running a community server (see `hosting/running-a-server.md`), join triage (see `hosting/join-triage.md`) for drops that look like performance, measurement traps (see `traps/measurement-and-voice.md`).


---

# Server trust

File: `hosting/server-trust.md`

What a server must check for itself, how to write a guard that does it, and what the public guards cover.

This page is for server owners and server mod authors. It sets out what a dedicated server of this game takes on trust from clients, which classes of client message a server should validate, how to write a guard without breaking the game, and what the public guards check. It is defensive only: it says what to validate, not how anyone abuses a gap. The facts were read from the decompiled game and the [TavernLib](https://github.com/ModdingTavern/TavernLib) source. Where a check is called verified, the words say whether that was live or on a local test server.

## The trust model in one paragraph

The game ships no anti-cheat layer. Player movement is client-authoritative with no server sanity checks, and many interaction messages are checked only for "the hand belongs to the sender and the sender is alive". Vanilla clients never send some of the messages a modified client can, so "no normal player does that" is not a defence. A client-side anti-cheat cannot stop someone who does not install it. Only checks on the server count.

## Identity: trust the login, not the avatar

The server holds two `UserInfo` objects per player and only one is trustworthy.

- `connection.UserInfo` is the login. It is set once from the join result, and a second connection with the same id is refused.
- `player.UserInfo` is the avatar's synced copy. It is not fixed at the join the way the login is, so nothing read from it proves who a player is or what they may do.

> **Rule: Authorize on the connection login, never on Player.UserInfo**
>
> Stamp identity, check roles and match allow-lists against `connection.UserInfo`. To tie an avatar to a session, use the server-assigned `NetworkEntity.Identifier`. Grant staff by login or key fingerprint, never by display name. Never use a per-server [TavernLib](https://github.com/ModdingTavern/TavernLib) `UserId` as a cross-server identity. To audit a mod, grep it for `Player.UserInfo` reads that feed a decision. It is an easy pattern to write by accident.

### Token claims and the join id

The join path does not prove the claims inside a join token. Two things follow for a server:

- **Roles from the token are claims, not facts.** A role, status or `Policy` claim in a join token proves nothing, so never grant developer, moderator or supporter status from one. Refuse such claims at the join, or pin the status after the join. The join gate of [TavernAnti](https://github.com/Nyx12012/TavernAnti) does both.
- **The join id needs a join guard.** Stock [TavernLib](https://github.com/ModdingTavern/TavernLib) does not check that a join's id belongs to its token, so a modified client could play under another account. Run a join guard set to refuse, for example the join guard of [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) with `joinguard_mode=refuse` (its default is `log`, which protects nothing). Any server check that trusts the connection id is only as good as that guard. The [TavernLib overhaul](https://github.com/ModdingTavern/TavernLib) (security fixes, named console tokens) is merged on the 1.8.6 branch of the public repository and is not yet in a release.

Do not count on the vanilla join checks either. On a [TavernLib](https://github.com/ModdingTavern/TavernLib) server the join is decided by [TavernLib](https://github.com/ModdingTavern/TavernLib)'s own account check, not by the vanilla player limit, version, allow-list or headset checks.

### The console has no in-game path

Ordinary players on a [TavernLib](https://github.com/ModdingTavern/TavernLib) server have no in-game route to the console. The stock command sync (`CommandSync`) stores a string a client sends and never runs it, and [TavernLib](https://github.com/ModdingTavern/TavernLib) cancels the game's command routing. The console token is the real gate. Commands from the WebSocket console on 1760 run on the main thread through `MainThreadDispatcher.Run`. See auth and tokens (see `integration/auth-and-tokens.md`) and security posture (see `integration/security-posture.md`).

## Classes of client message a server should validate

### Grabs and interactions

On a grab the server checks only that the grabbing hand belongs to the sender and that the sender is alive. The item and wrist positions that arrive with an interaction are the client's claim; never trust them. Use server transforms: the hand is `Controller.transform`, the head is `PlayerController.Head`, the body is the root transform.

Every route by which an item changes hands needs its own check: a grab by hand or by grab point, a dock or undock request, a pouch taken from a container, a stack move and a crafting part being attached. A check on grabs alone leaves the others open. What a reach and ownership guard should validate:

1. **Ownership.** Refuse an item held by another player, docked on their body, belt or back, or inside a bag they wear. Walk Pickup, Dock, parent Pickup (32 nodes is deep enough). Allow items made for shared carry.
2. **Hand to item**: a little more than vanilla reach.
3. **Hand to head**: arm reach.
4. **Head to body**: a few metres.
5. **Hand to destination dock**: a few metres.
6. **A grab right after a long move**: refuse grabs for a few seconds after a jump far longer than a dash. Moves the server made itself (command teleports, respawns) do not count, so mark them where they happen, for example in a postfix on `PlayerEffectController.Teleport`.
7. **Dock and undock requests**: they must name the sender's own hand and come from a living player. Check an undock exactly like a grab.
8. **Pouches and stack moves**: sender, distance and ownership.
9. **Crafting parts**: refuse a part that another player holds or wears, or that is not near the sender's hands.
10. **Personal tablets**: only their owner.
11. **Trade deck and ATM docks**: see the next section.

Reference numbers for distance checks: vanilla grab assist reaches 2.00 m plus a 0.25 m radius, measured live. Set each limit from a log-mode run on your own server: the right numbers are the ones that refuse nothing in normal play. A normal handover between players works because the receiving client waits for the holder's release before it sends its grab. A grab request for an item another player still holds does not come from a vanilla client, unless the item's `multipleAllowance` allows `MultiplePlayers`.

The ownership, reach and long-move checks are verified live: takes from other players and far grabs were refused, and normal play produced no refusals. The crafting, tablet, deck and ATM checks are verified on a local test server. A handover between two human players and grabs from a Quest headset were not part of the live check, so watch for them in log mode first. [TavernAnti](https://github.com/Nyx12012/TavernAnti) has a built-in grab guard.

A reach guard has limits. It cannot stop a player who really travels to an item, which is a movement check's job, or a player who throws away what they hold themselves. An owner check that compares against the connection id also needs the join guard described under token claims.

### Trade decks, ATMs and tablets

Ownership of a Trade Deck (`TradeVendor`, prefab 30016) and of an ATM (`ATMMachine`) needs a server-side check. It has to:

- keep a deck's stock, payments and tax to its owner;
- keep a deck's display docks closed to everyone, because the items on display are real items (read from the code);
- let a deck's tax dock accept coins only while the deck's `Owner` is 0;
- keep an ATM's base, deposit and withdraw docks and its throttle to the player who has that ATM open.

When the server performs an interaction that the item's own filter refused, it logs `Network Interaction forcing interaction that failed interactable assessment`. That line is a useful forensic fingerprint on a live server.

A server-side check should refuse a personal tablet, such as the social tablet (`SocialTablet`), that belongs to another player. `FriendRequestToken` is built to be grabbed by another player and has to stay open.

### Developer tools and identity rewrites

The game's developer tools and its server settings sync need a server-side staff check. Decide staff from the connection login, through the roles API of [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.3 and later, never from the avatar. A server should:

- pin a joining player's shield status to None, and refuse developer, moderator and supporter claims in the join token;
- refuse identity and mode rewrites that arrive after the join;
- make developer tools and server settings changes staff-only.

The join gate and the dev-tool guard of [TavernAnti](https://github.com/Nyx12012/TavernAnti) do this. The checks are verified on a local test server, and the staff-only rule for developer tools is verified live. Developer status plays no part in a grab, so these checks and a reach guard never overlap.

### Vanilla ATM arithmetic

Some duplication reports are plain vanilla bugs, not cheating. The vanilla ATM (`ATMMachine`) can end up holding coins that no longer match a player's balance on a server where something other than the ATM changes balances, for example the console `trade atm` command or a bot shop. Such a server needs a server-side fix that makes the ATM recount the coins it really holds before it adds or removes any. Verified on a local test server, where the fixed totals matched the balance exactly.

### Movement

Movement checks need these facts:

- `LocomotionController.IsGrounded` is a plain property that is always `true` on the server (only the local client writes it). Grounding must be a server raycast.
- Fall damage is reported by the client, so a server that cares about falls has to work them out itself.
- Climbing is visible on the server (`ClimbingHandler`), but the server does not check the grip point. Riding is visible (`MovementContext` not null on a `MovingPlatform`).
- A headless server keeps colliders loaded around each player: overworld terrain, static scenery and dynamic entities.
- Measured speed bands: walk about 2.8 m/s, run 3.5 to 4, sprint 6 to 6.5, almost nothing legitimate between 7 and 20, teleports 150 and up. Vertical: up to +5.7 and -9.3 m/s.
- Vanilla arc-teleport glides `transform.localPosition` with `SmoothDamp` and streams as 20 to 30 m/s of smooth travel. A vanilla client announces each local teleport with a trail effect first, which lets a movement check recognise a dash, within limits. Vanilla dashes are one instant frame of up to 5 m out and 5 m up or down. There is no jump; gravity times `gravityMultiplier` 1, no fall cap found. Shovels dig entities, not terrain.

> **Trap: A server pullback is ignored**
>
> **Cause.** A client ignores a server effect teleport for a short time after a teleport of its own.
>
> **Rule.** Pull back with `PlayerLocomotionController.MoveTo(pos, Reposition)`, which that cooldown does not cover, plus a server hold on the position.
>
> **Check.** Test the pullback against a move made on the client, not against a server teleport command.

### Message size and rate

Message types are 5 bits on a vanilla stack and 8 bits under [TavernLib](https://github.com/ModdingTavern/TavernLib) (see custom network messages (see `server/custom-messages.md`)). One message must stay under about 1.1 KB: `KcpTransport.PacketSize` is 1200 and `Send` refuses `byteCount + 2 + 1 > 1100`, with no fragmentation. The reliable channel force-disconnects a client at 64 queued packets, so put server to client pushes behind a token bucket (burst 4, refill 2 per second) and drop and count. Never disconnect a client for flooding you.

### Out of scope for server checks

ESP, wallhacks, radar and map reveal cannot be stopped on the server: the client already receives that data, and the game has no interest management. Code running inside a cheater's own process is likewise out of reach.

## Writing a guard that does not break the game

> **Trap: Block mode looks fine, but allowed docks and pouch moves silently do nothing**
>
> **Cause.** A prefix that read the message arguments and then rewound the real stream with `BackTrack` made the game's handler read garbage, and the pouch handler threw a null error. Why `BackTrack` failed here is not traced; other mods use it and work on headsets, so do not call it broken in general.
>
> **Rule.** Peek a `stream.Clone()`, decide from the clone, and on a refusal leave the real stream unread. Each message is size-prefixed (`MessageProcessor.ProcessSingleMessageFromData`), so an unread message is skipped cleanly.
>
> **Check.** In log mode, send the guarded messages and require the effect to happen. Only that control catches it.

> **Trap: Your verdict is overwritten a millisecond later**
>
> **Cause.** A Harmony prefix that returns `false` does not reliably stop other prefixes on the same target, and the last writer to `__result` wins. `Priority.First` buys ordering, not the verdict.
>
> **Rule.** Own a final verdict in a postfix, and only for cases you positively identified. After patching, call `Harmony.GetPatchInfo(target)` and confirm your Harmony id owns a patch.
>
> **Check.** Timestamped log lines from both patches show yours last.

> **Trap: A patch on a generic class breaks every join**
>
> **Cause.** Under Mono, reference-type instantiations of a generic class share one native body. A patch on `ServerConfigFile<T>` ran for every `T` and broke every join on [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.1.
>
> **Rule.** Never patch methods on a generic class. Read by reflection, or patch a non-generic caller.
>
> **Check.** A real join works with the patch present.

More patterns that held up:

- Gate the whole mod on being the server (`CommandLineArguments.Contains(CommandLineArguments.StartServerArgument)`), so a copy loaded on a client is a silent no-op.
- Patch each target separately, so a missing target switches off only that check, with a log line, instead of aborting the rest.
- Give the guard a log mode that writes what it would refuse and lets the action through, and run normal play in that mode before you block. Reload settings live, so a threshold can be raised without a restart.
- Refuse and log. Leave kicks and bans to an explicit enforcement ladder, and rate-limit refusal lines (one per player and kind every 2 seconds is enough).
- Take names and identity from the connection login, and exempt staff through [TavernLib](https://github.com/ModdingTavern/TavernLib)'s roles API (`TavernLib.ModdingApi.Roles.GetRoles(login)`, [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.3 and later). On 1.5.2 the API is missing: detect that at boot, say so in the log, and check staff like anyone else.
- A prefix that replaces a game method should wrap its work in try and catch and return `!applied`, so the game's own code still runs when the replacement failed before changing anything. Run it only when `NetworkSceneManager.IsServer`, and log only when the game's own result would have differed.

The first two in code:

```csharp
_server = CommandLineArguments.Contains(CommandLineArguments.StartServerArgument);
if (!_server) { Log.Msg("only runs on a server, nothing to do here."); return; }
MethodInfo target = args == null ? AccessTools.Method(type, name) : AccessTools.Method(type, name, args);
if (target == null) { Log.Error("patch target missing: " + label + ". That guard is OFF."); return; }
h.Patch(target, isPrefix ? patch : null, isPrefix ? null : patch);
Log.Msg("guarding " + label + ".");
```

## TavernAnti

[TavernAnti](https://github.com/Nyx12012/TavernAnti) is a server-authoritative anti-cheat plugin by Shadow, a fork and rework of an original by FTWImCody. The reworked source is public in Shadow's fork. No release has been published, so a server that runs it builds it from that source. It is a [MelonLoader](https://github.com/LavaGang/MelonLoader) plugin (it goes in `Plugins/`) with a hard dependency on [TavernLib](https://github.com/ModdingTavern/TavernLib); its patches gate on `NetworkSceneManager.IsServer && !IsLocalTest`, so a client copy does nothing. The dependency is real at runtime: it uses [TavernLib](https://github.com/ModdingTavern/TavernLib)'s service locator, `ServerConfigFile<T>`, `TavernManager.UserConfig` and the roles API.

- **Enforcement ladder** `log`, `alert`, `kick`, `ban`, default `log`: apart from the dev-tool guard, which refuses at every level, it refuses nothing until the owner runs `tavernanti enforcement alert`. Violations are weighted over a time window, and the threshold for each step is a config value (`tavernanti settings` lists every setting with its value on your server). Bans go to the [TavernLib](https://github.com/ModdingTavern/TavernLib) blacklist.
- **Config** in `%AppData%\TheModdingTavern\TavernAnti\anticheat_config.json`. The URL of an optional Discord webhook is set in that file only, never on the console, because the game prints every console line to stdout.
- **Console module** `tavernanti`: `status`, `settings`, `set`, `enforcement`, `weight`, `reload`, `webhook`, `player`, `clear`, `keys`.
- **Checks**: a movement monitor (speed over `max_player_speed_mps`, teleport over `max_teleport_distance` pulled back, flying by a server gravity rule, hovering, underground, deep water), interaction reach and rate (`max_interacts_per_second`), escalation of the game's log-only `StreamAuthorityHelper.LogUnauthorizedMessage` into tracked violations, command permissions, a join gate (the token's id and name claims checked, policy or role claims refused, shield status pinned to None, fails closed when blocking and open under log), a dev-tool guard, a built-in grab guard and an optional key guard.

The movement rules in the public repository are verified on a local test server; the earlier rules for teleport, water, underground and speed are verified live. The speed limit scales with the server's Speed stat (`LocomotionController.statSettings.SpeedStat` and `StatManager.GetStat`). Flying and hovering are judged by a server gravity rule: a player well off the ground whose vertical speed does not fall the way free fall would is flagged, and the server holds the height to a fall from the last good sample. Pullback uses `MoveTo(pos, Reposition)` plus a server hold (`ServerForcePosition` after every streamed read). Ground is a server raycast that ignores items the player holds or wears. On the overworld, feet far under the terrain collider flag Underground and pull back. Every server move path grants a grace, and a vanilla dash is recognised within limits. `movement_log_only` (on by default) keeps the speed, fly, hover, underground and water findings as log lines while you tune the limits. Teleport findings still count as violations. Cost is about 1.3 to 1.4 ms per second per player.

> **Trap: Movement checks switched off to quiet the log**
>
> **Cause.** With `movement_checks` off the monitor re-baselines every frame, so the check on a grab right after a long move has nothing to go on.
>
> **Rule.** Never turn `movement_checks` off. Keep `movement_log_only` on until the numbers are tuned for your server instead.
>
> **Check.** `tavernanti status` shows `checks: movement on`.

The optional key guard (config key `key_guard`, default off) adds a connection step that checks the join's id against the login's entry in `users.json`, plus an RSA key proof after spawn. Staff are not exempt from it, and with it on, staff rights wait for the key proof. Its proof side stands down if [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) owns message 35 on the server, if [TavernLib](https://github.com/ModdingTavern/TavernLib)'s 8-bit patch is missing, or if the bindings file is unreadable.

## Running guards beside other mods

Two guards on the same handlers should detect each other and defer rather than double-patch. A guard built into a larger mod should stand down when a standalone copy of the same guard is loaded. [TavernAnti](https://github.com/Nyx12012/TavernAnti) does this for the join: a join guard postfix owned by `tavernessentials.joinguard` (from [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials)) makes its id check stand down.

Other rules for a guarded server:

- Staff exemptions need [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.3 or later (the roles API). On 1.5.2, staff are checked like players.
- Do not remove another plugin's Harmony patches from a guard on someone else's server. Stripping a plugin's patches in your own init is possible ([MelonLoader](https://github.com/LavaGang/MelonLoader) 0.7.3 applies plugin patches at `MelonHarmonyEarlyInit`, before mods load), but do it only on your own server and report it in the boot self-check.
- After an aborted guard test, check the live config. A test that raises enforcement and is killed before it restores the config leaves the server enforcing: with [TavernAnti](https://github.com/Nyx12012/TavernAnti) that can mean `alert` with `movement_log_only` false.
- Check `Harmony.GetPatchInfo` on shared targets if you add any other mod that touches grabs, docks or movement. Never run two pathfinding mods (see server performance (see `hosting/server-performance.md`)).

## Logs and tokens

Server logs are credential-bearing. [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.1 logs the full join token of every player, 1.5.3 logs the community listing token on every heartbeat, and the tokens the launcher builds never expire. Never post `Latest.log` or `Player.log` publicly, and scrub before sharing. `users.json` is a credential file: it holds every player's account secret for the server. Never ship, commit or share it.

The game also calls the original developer's web API on every client and server. That domain lapsed and now answers with an auction page, which the game logs in full. Because those calls go through the game's logged-in web client, they may carry a player's token to whoever holds the domain; this is our inference with no wire capture. A mod on either side can answer those calls inside the game with a 401 and drop their log lines, so nothing leaves the machine. That technique is verified on a local test server.

## Checklist for server owners

> **Check: Before you call a server guarded**
>
> 1. Run current [TavernLib](https://github.com/ModdingTavern/TavernLib) (1.5.2 or later fixes the blank-token and IP-count bugs; 1.5.3 adds the roles API that guards use for staff).
> 2. Run a join guard set to refuse, for example [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) with `joinguard_mode=refuse`.
> 3. If you run [TavernAnti](https://github.com/Nyx12012/TavernAnti) (public source, no release, so a build of your own), leave enforcement at `log` for a few sessions. Play normally, with handovers, belts, bags, pouches, crafting, teleports and deaths, and read `tavernanti player <login>` per player. A violation from normal play is a false alarm: raise the number it names. Then move to `alert`. Keep movement log-only until tuned.
> 4. Run any other guard in its log mode first, the same way, before you let it block.
> 5. If anything other than the ATM changes balances on your server (console trades, a bot shop), the vanilla ATM arithmetic needs a server-side fix.
> 6. Put staff roles in `users.json` under `users.<lowercase name>.roles`, and check that staff are exempt in the boot log.
> 7. Grep every server mod you run for `Player.UserInfo` reads that feed a permission or identity decision.
> 8. Watch the log for `Network Interaction forcing interaction that failed interactable assessment`.
> 9. Keep secrets (webhooks, tokens) in config files, never on a console line, and never share raw logs.

Related pages: players, connections and identity (see `server/players-and-identity.md`), roles and permissions (see `server/roles-and-permissions.md`), harmony patterns (see `client/harmony-patterns.md`), networking and integration traps (see `traps/networking-and-integration.md`).


---

# Version compatibility for server owners

File: `hosting/version-compatibility.md`

What to check before updating the game, the server library, the launcher or a mod.

A community server is a stack: the game build, the launcher's patched core assembly, [TavernLib](https://github.com/ModdingTavern/TavernLib) on the server and on every player's client, [MelonLoader](https://github.com/LavaGang/MelonLoader), and your mods. They do not all move independently, and some updates break joins for everyone on the same day. This page says what each kind of update can break, the order to update in, what to back up, how to roll back, the combinations known to be bad, and the extra rules when PC and Quest players share a server. The full launcher history is on launcher versions and what broke (see `launcher/launcher-versions.md`), and the tested matrix on runtime and version matrix (see `reference/runtime-and-versions.md`).

## What sits in the stack

- **The game.** PC build `main-1.7.2.1.42203`, Unity 2020.3.23f1 on Mono x64. The Quest build carries the same build string on IL2CPP.
- **The launcher.** [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) patches a player's own install and a server's install. Each release bundles `TavernLib.dll` (a [MelonLoader](https://github.com/LavaGang/MelonLoader) plugin, in `Plugins/`, not `Mods/`) and `themoddingtavern.dll`, a patched replacement for the game's core assembly that is copied over `Managed\Root.Township.dll`. They ship together and move together.
- **[TavernLib](https://github.com/ModdingTavern/TavernLib).** Runs in the server and in every launcher-patched client. On a headless server it serves the join handshake on TCP 1762 (when the [Server launcher](https://github.com/ModdingTavern/TavernLauncher) hosts, the launcher serves 1762 itself and starts the game with `/launcherauth`), posts the community listing, owns the console permission model and the `users.json` accounts. On both ends it widens the network message type from 5 to 8 bits, which is why a client without [TavernLib](https://github.com/ModdingTavern/TavernLib) cannot join a [TavernLib](https://github.com/ModdingTavern/TavernLib) server (its join request reads as message 79, "Unsupported message type: 79").
- **[MelonLoader](https://github.com/LavaGang/MelonLoader)** 0.7.3 on PC. Mods target net35, C# 5.
- **Mods**, server-only, client-only, or two-sided with halves that must agree.

> **Rule: Pin the launcher release, and identify TavernLib by file hash**
>
> You cannot pin [TavernLib](https://github.com/ModdingTavern/TavernLib) on its own: the launcher release decides which [TavernLib](https://github.com/ModdingTavern/TavernLib) it bundles. [TavernLib](https://github.com/ModdingTavern/TavernLib)'s self-reported version is unreliable (launcher 1.8.2 bundles a [TavernLib](https://github.com/ModdingTavern/TavernLib) that says `v1.4.0` but predates 1.4.2, and the version string cannot tell 1.4.0 from 1.4.1; assembly metadata says 1.0.0.0 on every release). Pin your patcher to an exact release tag, never `latest`, and record the SHA-256 and size of the DLL you run.

## What each kind of update can break

### The game itself

The core assembly on a patched install is the launcher's copy, and server mods patch game methods by name (several record the exact `Root.Township` module identity they were built against). A game update would therefore need a new launcher release cut against it, and every Harmony-patching mod would need checking. The game build has been stable for the whole period this handbook covers, so this is reasoning from the structure, not an observed update. The original developer's web services are gone: every API call fails, and since the domain lapsed those calls return an auction page that the game logs in full (see logs and tokens (see `hosting/server-trust.md`)).

### The launcher and TavernLib

This is where real breaks happened.

| Launcher | [TavernLib](https://github.com/ModdingTavern/TavernLib) | What changed for server owners |
|---|---|---|
| 1.8.0 and earlier | pre-1.3 | Core patch unchanged for a long stretch; `server-config.yaml` in the game root; no join authentication |
| 1.8.1 | 1.3 | Hard break. Real auth service on TCP 1762 (`AuthManager`), YAML config gone (JSON under `%APPDATA%\TheModdingTavern\`), native listing every ~3 s with a `hostname` field, `description` gone. Core DLL changed (+52 KB) at exactly this release. An unpatched server and a 1.8.1 client cannot talk |
| 1.8.2 | 1.4.0 to 1.4.2 | 1.4.2 is a 61-line diff whose only functional change routes the listing HTTP client through the Windows system proxy (harmless under Wine). Native `PlayerJoined` and `PlayerLeft` console events never fire in this release. Module and Harmony collisions with server mods surfaced here |
| 1.8.3 | 1.5.1 | `enforce_ip_limit` counts all users; a truncated `users.json` reads as null and the server accepts nobody; logs full join tokens; a mod's Harmony patch on its generic `ServerConfigFile<T>` breaks every join |
| 1.8.4 | 1.5.2 | Bundles [CircuitsVoiceChat](https://github.com/CircuitLord/CircuitsVoiceChat) 1.0.8. Core patch unchanged from 1.8.3. `users.json` null guard (an empty file reads as zero accounts), blank-token joins denied, blacklist case-insensitive, IP count fixed, `garbage_collection_timer` (default 30), log archiver keeping 20 archives. No message or KCP change. Sends no `quest` listing field |
| 1.8.5 | 1.5.3 | `quest` and `tutorial` listing fields and the Quest board, the roles API (`TavernLib.ModdingApi.Roles`), logs the listing token every heartbeat, installs [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) |
| preview | 1.5.4-preview1 | `/questScene` makes a simple server Quest players can target (the source of the change is on the `1.5.4` branch); a create race in `ServerConfigFile<T>` when a config file is missing ("The stream is currently in use by a previous operation") |

The [TavernLib overhaul](https://github.com/ModdingTavern/TavernLib) (security fixes, named console tokens) is merged on the 1.8.6 branch of the public repository and is not yet in a release.

What a [TavernLib](https://github.com/ModdingTavern/TavernLib) release can change under your mods:

- **Console modules.** `CommandCollection.ProcessModule` deletes any existing module with the same name before adding the new one. If your mod and [TavernLib](https://github.com/ModdingTavern/TavernLib) both register a module called `player`, whichever registers later wins and the other's commands vanish with no error. Merge into [TavernLib](https://github.com/ModdingTavern/TavernLib)'s module with `CommandCollection.GetCommands(Type, Module)` instead (it walks methods only, so nested submodules cannot be merged this way). See modules and console commands (see `server/modules-and-commands.md`).
- **Harmony ordering.** If your mod chains a prefix with a [TavernLib](https://github.com/ModdingTavern/TavernLib) prefix on the same target, a new release can reorder them, and the last writer to `__result` wins. Own final verdicts in a postfix and check `Harmony.GetPatchInfo` at boot.
- **Config schema and location**, and the **identity scheme**, on any release that touches the auth path.
- **Mods that pin [TavernLib](https://github.com/ModdingTavern/TavernLib).** A mod that checks [TavernLib](https://github.com/ModdingTavern/TavernLib)'s size and hash disarms itself on every new release. Public mods should target stock [TavernLib](https://github.com/ModdingTavern/TavernLib) only and not pin it.

### The voice mod and other launcher-installed files

The launcher installs launcher-owned mods such as [CircuitsVoiceChat](https://github.com/CircuitLord/CircuitsVoiceChat) with a version stamp. Compatibility between [CircuitsVoiceChat](https://github.com/CircuitLord/CircuitsVoiceChat) 1.0.7 and 1.0.8 was not verified. The launcher change from [CircuitsVoiceChat](https://github.com/CircuitLord/CircuitsVoiceChat) to [TavernVoice](https://github.com/Nyx12012/TavernVoice) is merged on the 1.8.6 branch of the public repository and is not yet in a release. Do not delete launcher-owned DLLs during a mod deploy; see deploying mods (see `hosting/deploying-mods.md`).

### A mod

A mod update can change its config defaults (which a "missing keys only" merge never applies to an existing server), its network message number, its saved data, or its custom hashes. Hashes in a save are forever: a mod that renumbers its items orphans them in every world. Two-sided mods need their server and client halves on matching versions; read the release notes for which side changed. Mod sets only change while the game is closed, because [MelonLoader](https://github.com/LavaGang/MelonLoader) 0.7.3 holds each loaded mod file open.

## Before you update: back up

- `users.json`, `server_settings.json` and `tavern_server.json` (in a Docker install, inside the Wine prefix volume under `.../AppData/Roaming/TheModdingTavern/`). `users.json` is a credential store; keep the backup private.
- The world: on a launcher-hosted Windows server, `%APPDATA%\A Township Tale\Servers\-1\Save`; in Docker, the Wine prefix volume. Send `save now` first, because a container stop does not save.
- Every DLL in `Mods/` and `Plugins/`, and each mod's config under `UserData/`.
- Console keys and any mod key directories.
- The exact launcher tag, and the SHA-256 of `TavernLib.dll` and `themoddingtavern.dll` you are leaving.

## The order to update in

1. **Read the release.** Diff the new [TavernLib](https://github.com/ModdingTavern/TavernLib) source against the exact tag you are moving to, and verify the DLL by hash rather than by version string. Look for the four things above: module names, Harmony prefixes on targets your mods also patch, config schema, identity scheme.
2. **Test on a copy.** Run the new stack on a test server with your mod set before the live one. A cheap test copy on Linux hardlinks `A Township Tale_Data` from the main install except `Managed/` (the patcher overwrites `Root.Township.dll` there); any in-place write elsewhere under `_Data` reaches every server sharing the links. One game server per box, because the ports are fixed: stop the main server, start the test one, switch back.
3. **Update the server.** On a scripted install (a Docker image, for example) an upgrade is three pins that move together: the launcher version, the [TavernLib](https://github.com/ModdingTavern/TavernLib) version and the [TavernLib](https://github.com/ModdingTavern/TavernLib) SHA-256. A server that pins an older [TavernLib](https://github.com/ModdingTavern/TavernLib) explicitly does not upgrade when only the launcher pin moves. On Windows, update the [Server launcher](https://github.com/ModdingTavern/TavernLauncher) and re-patch.
4. **Update players together when the core patch changes.** At 1.8.1 the core DLL changed and an unpatched side could not talk to a patched one. When a release changes `themoddingtavern.dll` or the message layer, every client has to re-patch with the same launcher generation. When it does not (1.8.4 did not), clients can follow at their own pace.
5. **Update mods last**, one at a time, with a restart and a real join after each.
6. **Verify.** The [MelonLoader](https://github.com/LavaGang/MelonLoader) log (`MelonLoader\Latest.log`) lists every loaded mod's file, SHA-256, name, version and author; compare it with what you meant to install. Join from a real client, check terrain loads (TCP 1761), check the console answers, and check any guard mod's boot lines.

> **Trap: The launcher updater installs whatever is latest**
>
> **Cause.** The launcher's mod installer fetches [MelonLoader](https://github.com/LavaGang/MelonLoader), [TavernLib](https://github.com/ModdingTavern/TavernLib) and [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) from each project's latest release, and the 1.8.6 branch, not yet in a release, adds [TavernVoice](https://github.com/Nyx12012/TavernVoice) the same way. The SHA-256 in the installer is there to skip unchanged files; it does not pin a version.
>
> **Rule.** On a server, pin versions and expected hashes yourself rather than trusting the updater.
>
> **Check.** Compare the hashes in the [MelonLoader](https://github.com/LavaGang/MelonLoader) log with the ones you recorded.

## Rolling back

Stop the server with a save, restore the previous launcher tag (or the three pins of a scripted install), restore `Plugins/TavernLib.dll`, the core assembly and `Mods/` from the backup, restore the config files if the new release rewrote them, and restart. Clients that already re-patched to a newer core patch generation cannot join a rolled-back server until they re-patch too.

> **Trap: Every returning player loaded a fresh, empty character after the 1.8.1 upgrade**
>
> **Cause.** 1.8.1's auth service gives each username a new per-server `UserId` on its first join, and saves key off the id in the join token. The new id did not match the old save.
>
> **Rule.** To restore a player: stop the server, set that player's `user_id` in `users.json` back to the old id, leave `token` alone, restart, have them rejoin. Verified live. Never pre-create an entry, and never blank or change a `token`, to get ahead of it: the name ends up locked out or in the wrong hands until someone repairs the file.
>
> **Check.** The player's inventory and character return on rejoin.

## Known bad combinations

- **`enforce_ip_limit` on [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.1 or older.** The check counts every registered user instead of those from one address, so after 5 total users every join fails with "Too many accounts with same origin". Leave it off below 1.5.2.
- **`whitelist_enabled` as the gate.** It is cosmetic; the real gate is a non-empty list in `users.json`, and usernames match case-sensitively.
- **Any Harmony patch on `ServerConfigFile<T>`.** One shared native body under Mono; it broke every join on 1.5.1.
- **A same-named console module** beside [TavernLib](https://github.com/ModdingTavern/TavernLib)'s, as above.
- **Two mods on one message number.** One handler per number per connection; the second silently takes the first's traffic. Never install two mods that claim the same number, and check a new mod's number against message numbers (see `reference/message-numbers.md`) before you add it.
- **[ATT-Optimizations](https://github.com/calebv2/ATT-Optimizations) with another pathfinding mod**, or any two mods that patch pathfinding and cave generation. See server performance (see `hosting/server-performance.md`).
- **An old [TavernLib](https://github.com/ModdingTavern/TavernLib) on a client.** A log showing `TavernLib v0.0.1` is a build from before the message widening patch; [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) then logs that the 8-bit patch is missing and turns its social features off. Install a current [TavernLib](https://github.com/ModdingTavern/TavernLib) in `Plugins\`.
- **Guard mods on [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.2.** They work, but without the roles API staff are checked like players.
- **[TavernAnti](https://github.com/Nyx12012/TavernAnti)'s key guard with [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials) owning message 35** on the server: the key proof stands down.
- **`quest_scene` in the settings without `/questScene` on the command line.** With `quest_scene` in `server_settings.json` launchers load the Quest scene, but the server chooses its scene only from `/questScene` on its command line. A headless start script that never passes it leaves the two sides on different maps. The Quest scene also saves over the overworld's chunk file names, so use it on fresh worlds only.

## Mixed PC and Quest player bases

Quest players run the same game build on IL2CPP, on a community Quest build that logs in on the headset and joins through the same [TavernLib](https://github.com/ModdingTavern/TavernLib) handshake as the PC launcher. What a host has to get right:

- **Listing.** A headset's server board shows the community list's entries marked for Quest (`quest: true`). [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.2 sends no `quest` field; it arrived in 1.5.3. A server meant for Quest players must run launcher 1.8.5 with [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.3 or later, run the Quest scene and be listed. A listed server appears on the Quest board within about 20 seconds. The full host list is on joining community servers from Quest (see `quest/joining-community-servers.md`).
- **Message width.** The community Quest build uses [TavernLib](https://github.com/ModdingTavern/TavernLib)'s 8-bit message types, so a headset looks like a launcher client on the wire and a [TavernLib](https://github.com/ModdingTavern/TavernLib) server needs no extra mod to accept it. A stock client reads message types as 5 bits and cannot join (its join request reads as message 79). A server cannot serve both widths by converting finished messages: a finished 8-bit message cannot be turned into a 5-bit one.
- **Choosing numbers.** Because a headset reads 8 bits, a custom message number above 31 works on Quest as on PC. Unknown types arrive as `Unsupported message type: N` in the client log and are dropped. A number whose 5-bit shadow (n AND 31) lands on a stock gap (3, 5, 8, 14, 16, 18, 19, 27 or 31) stays harmless if a 5-bit reader ever sees it.
- **Two-sided mods.** A PC client half does not load on Quest; it needs its own Quest port. Until one exists, Quest players get only the server half's effects and whatever stock messages carry.
- **Unmodded players on a modded server.** Whether players without a server's client mod can share it was studied from the decompile and never tested live: custom stats cause log spam on stock clients, custom liquids show as blank pots, vanilla prefabs and hashes are safe, and IL2CPP exceptions cost more on Quest. Treat it as research only; see mixed servers and any-connect crafting (see `history/studies/mixed-and-any-connect.md`).
- **Quest mods arrive through a board and catalog**, not through the launcher. See delivering mods (see `quest/mods-board.md`) and joining community servers from Quest (see `quest/joining-community-servers.md`).

> **Check: After any update**
>
> 1. The [MelonLoader](https://github.com/LavaGang/MelonLoader) log lists the mods and hashes you intended.
> 2. A PC client on the same launcher generation joins by address and the terrain loads.
> 3. A Quest client (if you have Quest players) sees the server on the Quest board and joins.
> 4. The console answers, and module lists still contain both [TavernLib](https://github.com/ModdingTavern/TavernLib)'s commands and yours.
> 5. Returning players keep their characters.

Related pages: the join path and server config (see `hosting/join-path-and-config.md`), join triage (see `hosting/join-triage.md`), deploy and hosting traps (see `traps/deploy-and-hosting.md`).


---

# Testing

File: `testing/index.md`

Offline check suites, and the rules that keep any test of a mod honest.

A mod that compiles has proven almost nothing in this game, so testing is its own section. Test from cheapest to most expensive: checks that run without the game, then the mod on a local test server with a flatscreen client, then only what is left in VR or on a headset.

Offline check suites (see `testing/offline-suites.md`) catch more than you would expect, including house rules a compiler cannot see.

A few rules hold for any test that runs the game:

- **Prove from the log that your mod loaded before you trust a result.** [MelonLoader](https://github.com/LavaGang/MelonLoader) prints a `Melon Assembly loaded` line with the file name and its `SHA256 Hash` for each mod. A test that started without the DLL you meant to test passes every check that looks only for errors.
- **Read the log only from the moment the test began.** A check that searches the whole file can match a line written before the action it is meant to prove. Note the log's length before acting and read only what came after it; if the file is shorter than your mark, the game restarted and all of it is new.
- **Check the build stamp first.** After a copy-the-file deploy a stale DLL looks exactly like a broken one (see The boot self check (see `testing/offline-suites.md`)).
- **Pick message numbers and hashes nobody else uses.** Two mods that register the same message number break each other silently, and a hash that reached a save is permanent. The claimed numbers are on Message number registry (see `reference/message-numbers.md`) and Hash registry (see `reference/hash-ranges.md`).

Quest builds have extra checks of their own: see Testing Quest mods (see `quest/testing-quest-mods.md`) and The porting toolkit (see `porting/toolkit.md`).


---

# Offline check suites

File: `testing/offline-suites.md`

Tests that run without the game and still catch real bugs.

An offline suite is a test that needs no game process, no server, no headset and no Discord. It cannot tell you that a mod feels right in VR, but it can tell you that the code you are about to ship still compiles against the real game, still parses its own tables the same way on both sides, still migrates a changed config default and still matches the signature of the launcher it plugs into. Most patterns on this page answer a bug that would otherwise surface only on a live server or a live launcher. Use this page when you are about to write a check for a mod, change a shipped default, or hand over a change you cannot run live yourself.

The one idea behind all of it: a green suite proves the code you shipped, not the code running in production, and a check that would pass against a slightly wrong stub is worse than no check.

## The shape of a suite

A suite needs no test framework. No NUnit, no Jest, no pytest fixtures beyond plain scripts. A PowerShell driver script that does the following is enough:

1. Creates a scratch directory under `$env:TEMP` with a GUID suffix.
2. Compiles a small C# console test program with the .NET Framework 4 `csc.exe` (the same legacy compiler the mods are built with, see Build environment for PC mods (see `setup/pc-environment.md`)).
3. Runs the test program, then runs any Node or Python check scripts that belong to the suite.
4. Prints one `PASS` or `FAIL` line per assertion and adds failures to a counter.
5. Deletes the scratch directory only when everything passed. A failed run leaves its work directory behind and prints the path, so you can inspect what it produced.
6. Exits non-zero if anything failed.

Things that are worth covering offline, because each fails silently or only in front of players:

- Token handling: mint, verify and tamper tests run against the real signer of the other program, not a copy of its logic.
- A websocket handshake, its auth and its broadcast, hosted outside the game and driven by a real client (see below).
- A store that writes the same file as [TavernLib](https://github.com/ModdingTavern/TavernLib)'s auth manager, raced in both directions against a fake that behaves like it.
- Data tables: no duplicate inputs, no output that is also its own input, every costed row priced, and an embedded copy of a table equal to the repository copy.
- Every regex a client uses to read a reply, re-checked against the real reply text the server sends.
- A launcher addon against a stubbed launcher (see [The addon check script](#the-addon-check-script)), and any tool that edits a file, run on throwaway temp files only.
- Shell scripts that run unattended, by lifting the real function out of the real script.

That last kind is the general shape of a test worth writing. A nightly backup script that sources an env file dies silently from cron if a literal `<webhook url>` placeholder is left in that file, because bash reads `<` as a redirect. Nothing notices until someone needs the backup. A test that runs the script's real parse function on a sample env file catches it in a second.

## Compile the test program against shipped source, never a stub

Compile every C# test program together with the actual production `.cs` files it tests. Not a mock, not a reimplementation, not a stub with the same method names.

```powershell
$src = @(
    (Join-Path $here 'StoreTests.cs'),
    (Join-Path $mod 'Store.cs'),
    (Join-Path $mod 'Config.cs'),
    (Join-Path $mod 'Log.cs')
)
& $csc (@('/nologo', '/target:exe', "/out:$exe") + $refs + $src)
```

The reason: a signature drift breaks the build, not a runtime assertion. If someone changes the parameter order of `Store.Debit`, the test program fails at `csc` time, before the suite runs. A hand-written stub would have accepted the new signature silently while the real caller broke. Aim for no regex over source in a behavioural test: every assertion runs the real code against a real file on disk.

Two extensions of the same idea:

- **Host the real thing outside the game.** A mod's websocket class and its token check can be hosted on a real `EmbedIO.WebServer` (the game's own `EmbedIO.dll`, copied out of `Managed`) listening on a loopback URL, and a real Node websocket client can drive the handshake, auth and broadcast end to end. The only thing not real is that it is not inside the game process. See The event feed (see `integration/event-feed.md`) for what such a feed carries.
- **Read the other side's file, do not copy it.** When two programs share a list, for example the permission keys a bot defines and the operations a panel declares, pass the repository root to the test so it can open the other program's real file and cross-check every entry. A copy is a second source of truth, and that pair is exactly the one that drifts.

> **Trap: A desktop test host throws FileLoadException 0x8013141A**
>
> **Cause.** The game's own `Newtonsoft.Json.dll` in `Managed` is a patched netstandard2.0 build whose strong name no longer validates. The in-game Mono never checks; the desktop CLR does.
>
> **Rule.** Reference [MelonLoader](https://github.com/LavaGang/MelonLoader)'s copy (`MelonLoader/net35/Newtonsoft.Json.dll`: net35, correctly signed, same `JsonConvert` surface) and copy it and `MelonLoader.dll` next to the test exe. A `/r:` at compile time is not enough: the DLL must sit beside the executable to load. Do not "fix" it with `sn.exe -Vr`, which changes a machine security setting.
>
> **Check.** The test exe loads and runs a `JsonConvert` call.

> **Trap: A PowerShell probe that loads game DLLs is blocked before it parses**
>
> **Cause.** A reflection-heavy script (`LoadFrom` plus reflected `Invoke`) trips AMSI as malicious content.
>
> **Rule.** Compile the same probe as a C# console exe with the legacy csc (plain `/target:exe`, no `/nostdlib`, add `UnityEngine.CoreModule.dll` when game types are touched) and hook `AssemblyResolve` at `Managed` and `MelonLoader/net35`.
>
> **Check.** The exe runs where the script was refused.

## Techniques worth carrying into any new suite

**Dual runtime.** Run each test exe on the desktop CLR and on Mono. On Windows the Unity editor's `mono.exe` works; on Linux, apt `mono-mcs` and `mono-runtime` plus the xml, core, security and numerics libraries, compiled with `mcs -langversion:5 -warn:4 -warnaserror+`. The two runtimes disagree in ways that matter to mods, so a desktop pass does not prove the game's Mono. Run as a non-root user: root ignores file permissions and defeats a read-only-file test.

**Mutation check.** A script copies the sources to scratch, breaks one invariant at a time, and asserts the suite fails for each. Require each mutation's search text to match exactly once, and give the script an `-Only <text>` switch to rerun one. A fresh worktree gets CRLF line endings from `core.autocrlf`, which breaks multi-line mutations written against an LF checkout.

**Seam probe.** Apply every name-based Harmony patch for real, with the game's [HarmonyX](https://github.com/BepInEx/HarmonyX) against the installed DLLs, in a desktop process, and prove the probe can fail. It can also execute a third-party patch ([TavernLib](https://github.com/ModdingTavern/TavernLib)'s own prefix on a real game method) and then your unpatch. `AccessTools.TypeByName` only sees loaded assemblies, so load `UnityEngine.VRModule` and reference `Alta.Build.dll` (a transitive dependency of `PlayerController`) first. See Harmony patterns that work (see `client/harmony-patterns.md`).

**MelonPreferences offline.** It runs in a test program once `LoaderConfig.Current.Loader.BaseDirectory` points at a temp folder. `MelonEvent.Subscribe` wants a `LemonAction`, not an `Action`. Its file watcher still will not fire on the desktop CLR.

**Reflection-contract checks without loading anything.** A module that reaches private game or library members by name reads `null` or `false` at runtime when a game update renames them: an access list that silently never writes. A Python check using [dnfile](https://github.com/malwarefrank/dnfile) on the metadata tables, with no game process, can prove that every private field and method a module reaches by name still exists in `Root.Township.dll`. The same kind of check can prove that every reflected [TavernLib](https://github.com/ModdingTavern/TavernLib) and game member exists and pin the exact library build by size and sha256, the same build a boot assert in the mod refuses to run without.

## The real console, offline

A desktop exe can run the game's own `CommandService.Handle`, tokenizer, binder and converters included. This is the cheapest way to test command parsing and role checks (see The console argument binder (see `server/console-binder.md`) for what the binder does).

Compile with Framework csc against `Root.Township`, `Alta.Api.DataTransferModels`, `UnityEngine.CoreModule` and `MelonLoader`, and resolve everything else with an `AssemblyResolve` handler that tries the exe's folder, then `Managed`, then `MelonLoader\net35`. The step that makes it work: set the private static `CommandService.collection` to a new `CommandCollection` before anything reads `CommandService.CommandCollection`. Otherwise the lazy getter runs `Collect(Root.Township)`, whose `GetTypes()` dies outside the game. Then register only what you test and call `Handle` with an explicit context.

```csharp
typeof(CommandService).GetField("collection", BindingFlags.Static | BindingFlags.NonPublic)
    .SetValue(null, new CommandCollection());
CommandCollection c = CommandService.CommandCollection;
Type help = typeof(CommandService).Assembly.GetType("Alta.Console.Commands.BaseCommands");
c.ProcessModule(help, help.Assembly, null);
CommandResult r = CommandService.Handle("help", new CommandContext(null)).Result;
```

Read `r.Exception` or `r.ResultString` afterwards. A role check is driven with `new CommandContext(new UserInfoWithPermissions(7, "bob", true, policies))`. A dependency such as [TavernLib](https://github.com/ModdingTavern/TavernLib)'s `TavernServices` can be faked by a small stand-in class declared under the real namespace inside the test program.

Limits: anything that touches the game's Newtonsoft still cannot run, `Player.AllPlayers` works but is empty, and the desktop CLR is not the game's Mono, so a command tested this way still needs a run on a real server.

## The lockstep pattern

Some tables exist twice, written by hand: once in server C#, once in client C# (or JS), because the two halves compile separately and share no assembly. An entry on one side and missing on the other produces a failure that looks nothing like a data bug. The client plays the animation and deploys the effect, the server silently rejects it, and it reads exactly like an input bug.

Typical pairs: a table of the actions a server accepts against the client's copy (groups, entries per group and a setting per entry), and a custom skill-tree row table on both sides (slot hashes, labels, column, tier and dependency edges; see Custom skill trees and shrines (see `systems/magic/skill-tree-and-shrine.md`)). A tree injected on both sides is built into the shrine's deck from the server's copy, while the client re-resolves every synced path and hash against its own. A row in only one file is an orb that spawns and never renders, and the log line for that is the game's own `Orb received unknow slot for tree`, which looks like a game bug.

The check has the same three steps for any pair:

1. **Parse both sides independently**, each with a regex tuned to that file's literal syntax. Do not invent a shared format after the fact. Read constants such as mode values from the source rather than assuming them. When membership is positional (a flat client array where a row's group is implied by where it sits), attribute each row by something in the source itself, such as a trailing comment.
2. **Diff the parsed structures**, not the text. Group sets must match, member sets per group must match, and every per-row attribute must agree on both sides. A tree check compares row objects (`{hash, key, label, col, tier, deps}`) row for row.
3. **Assert the specific rows the current build ships**, by exact key, on both sides. This is what stops a parser regression (as opposed to a real data drift) from producing a silent false pass.

A skill-tree check adds three invariants that are cheap to state and expensive to discover live:

- No duplicate slot hashes. The hash is what a player's save serializes against (`PathExperience.Serialize`); a duplicate silently loses a slot in the tree's internal `slotMap`.
- No dangling dependency. The shrine looks each dependency up in its spawned-orb map with a raw indexer, not `TryGetValue`, so a dependency on a missing slot is a `KeyNotFoundException` the instant a player opens the shrine.
- Every slot names something the mod can actually grant, or the shrine sells something that does nothing.

### Generating a data file from lockstep sources

When several hand-written tables feed one generated file (for example server and client tables feeding one addon's JSON):

- Stamp the output with a digest of the source bytes plus the last commit that touched those files (`git log -1` limited to their paths), never HEAD. HEAD churns on every unrelated commit and breaks "regenerates byte-identical from unchanged source".
- Refuse to write on any disagreement between sources or any reference to a missing row or link. A table merged by accident is worse than no export. Offer a `--check` mode that proves the committed output still matches.
- A guard that cannot fail reads as proof. Plant a dozen realistic single-file drifts and require each to be refused.
- Parse the C# factory signatures for parameter names and types, so the JSON is self-describing and an `int` stays an `int`.

## The config migration test

This is the check most worth having, because the failure it catches is invisible on the server. The full pattern is on Config and migration (see `server/config-and-migration.md`); this is the part a test must enforce.

A boot-time merge that adds only absent keys is right for new keys and silently wrong for a changed default. A server that booted once on the old build already has the key on disk, so `ContainsKey` is true, the merge skips it, and the new build changes nothing on that server. Nobody can tell from the boot log. The fix is an explicit migration run in addition to the additive merge, gated on the live entry still equalling exactly the previous build's default, every field of it:

```csharp
static void MigrateEffect(string key, ModConfig d)
{
    Effect have;
    if (!_cfg.effects.TryGetValue(key, out have)) return;
    bool untouched = have.kind == "shield" && have.radius == 4f
                   && have.amount == 0.5f && have.seconds == 120f;
    if (!untouched)
    {
        log.Msg(key + " was tuned by the owner, left alone");
        return;
    }
    _cfg.effects[key] = d.effects[key];
}
```

It is called once per changed key during boot, beside the additive merge.

A source-contract check asserts three things for every changed default: a migration call exists for that key; its guard checks the exact set of fields the previous build shipped (a partial guard would also overwrite an owner's tuning that happens to match on one field); and the "left alone" path is reachable and logs.

A map with no merge line at all never receives a rebuilt table, however many rows changed. So the check also asserts that the boot merge walks every map the schema has, not only the maps that needed one so far.

## The boot self check

A large share of failures in a Harmony-patched, reflection-heavy mod are silent: a patch that no longer binds because a method was renamed, a command module replaced by another mod's load order, a config that deserializes to `null`, a reflection lookup that found a field instead of a property. Each leaves a process that looks fine. A self-check makes "looks fine" and "is fine" the same statement, once, in the boot log.

On the server, let each module report a name, a pass flag and a detail during boot, and after command registration print one summary line (passed out of total) followed by one ok or FAIL line per check. A good built-in check covers a half-success: a mod that adds its commands into the `player` console module that [TavernLib](https://github.com/ModdingTavern/TavernLib) owns can half-succeed, so check for one command that is definitely yours and, when [TavernLib](https://github.com/ModdingTavern/TavernLib) is loaded, one that is definitely theirs (`count`). A missing `count` means [TavernLib](https://github.com/ModdingTavern/TavernLib)'s half was replaced and its launcher player tab is broken, which otherwise surfaces only when a player reports a missing command days later.

On the client, the self check can be a timed one-shot block armed on first scene load. It fires a configurable delay after the local player exists, capped at 40 seconds so a run where the player never spawns still prints (the absence is the finding), and reports every reflection-bound subsystem. Three rules carry over to any check like it:

- **Report what resolved, not what was attempted.** "Tried to bind X" says nothing when X silently fails. Logging the resolved value, or its absence, catches a Harmony patch on a method that exists nowhere in the assembly, or a `GetProperty` on what is really a field, which can silently disable a whole post-processing block.
- **Three states, not two.** A feature the owner switched off is `N-A` with a reason, not `FAIL`. Printing `FAIL` for correct behaviour (for example a grass setting that hides zero grass objects on purpose) trains you to skim past real failures.
- **Prove an invariant, not a state.** For a mod that suspends the game's native quality auto-scaler while it holds a quality lever, the useful check is that the auto-scaler is suspended exactly when a lever is held. Either direction being wrong is its own `FAIL`.

> **Rule: Print a build stamp in the boot line**
>
> After a copy-the-file deploy, a stale DLL is indistinguishable from a broken one. Print the loaded assembly's own modification time, from `Assembly.GetExecutingAssembly().Location`, in the one boot line every restart prints (for example `(dll 2026-08-16 20:33Z)`). The first step of any live check is reading that line. See Deploying mods to a live server (see `hosting/deploying-mods.md`).

## The addon check script

Launcher addons are Python and, in production, import modules that exist only inside the launcher. The offline check builds fake modules, registers them in `sys.modules`, and then imports the addon's real `client.py`. The checks for [Prefab Loader](https://github.com/Nyx12012/Prefab-Loader), [Auto Join](https://github.com/Nyx12012/-Client-Launcher-Addon-Auto-Join-Steam-Launch-Support) (plain, join-last and join-host-port scenarios), [Modpacks](https://github.com/Nyx12012/-Client-Addon-Modpacks), [Playtime Tracker](https://github.com/Nyx12012/-Client-Launcher-Addon-Playtime-Tracker), [Field Guide](https://github.com/Nyx12012/-Client-Addon-Field-Guide) and [Launcher Themes](https://github.com/Nyx12012/-Client-Addon-Launcher-Themes) all work this way.

```python
def _stub_launcher_modules():
    registry = types.ModuleType("client.core.tavernkeeper.registry")

    def register_tab(key, label, build_fn, built_in=False):
        REGISTERED.append((key, label, build_fn, built_in))

    registry.register_tab = register_tab
    sys.modules["client.core.tavernkeeper.registry"] = registry
```

> **Trap: The stub-backed check is green and the real addon raises TypeError at import**
>
> **Cause.** A call such as `register_tab(key, label, build_fn, after="admin")`, with a keyword guessed from a string scan of the packed launcher, passes against a stub that accepts any keyword. The real `register_tab` has no `after=` parameter; the call raises at import, the addon loader swallows the exception into a log with no UI, and the tab never appears. Tab order in that launcher is set by `tavernkeeper_tab_order.json` and a Reorder Tabs dialog, not at registration.
>
> **Rule.** Every stub mirrors the real signature exactly: the same required positionals, the same keywords, no catch-all `**kwargs` unless the real function has one. Before calling an addon done, run it once against the real launcher: clone it, point its data directory at a scratch folder, put the clone first on `sys.path`, import the real modules and run the addon's entry point. That needs Python and tkinter, not the game. Keep the always-run suite stub-based so it runs without the clone.
>
> **Check.** Call the stub with an unknown keyword and see it raise.

More addon pitfalls are on Addon traps (see `launcher/addon-traps.md`).

## A fake console for bots and clients

A bot or a client library can be built and tested with no game server at all, against a small fake that speaks the console protocol faithfully. A Node websocket server bound to loopback is enough. What it has to reproduce:

- **The console** (port 1760 on a real server). The client speaks first: the first frame is the raw token, answered by `{"type":"SystemMessage","data":"Connection Succeeded"}`. A refused token gets no answer and the socket is left open, as stock [TavernLib](https://github.com/ModdingTavern/TavernLib) 1.5.2 does; make the fake able to answer an `Invalid Token` line and close instead, so a client handles both. Commands go in as `{"id":n,"content":"<cmd>"}` and come back as `{"type":"CommandResult","data":{"ResultString":"...","Result":...},"commandId":n}`. `player list` should return a player, and `websocket subscribe|unsubscribe <EventType>` and `websocket subscriptions` should be tracked per connection. Anything else can answer `ResultString "ok"`, `Result null`: never invent a reply shape, and add canned shapes only as they are captured from a real server.
- **A mod's push-only event feed**, if your client reads one. The server speaks first and asks for a token; the client's first text frame is the token; a bad token gets one rejection frame and a close, a good one an authenticated frame. After that it is push-only, and keepalive is a text `ping` answered by a pong system message. See The event feed (see `integration/event-feed.md`).
- **Control commands** that let a test steer the fake: broadcast an event to every subscriber and report how many it reached, swallow a reply (client timeout test), delay a reply, return an explicit `Exception` field, return a .NET-shaped `ResultString`, and drop the connection with no close frame. An option to delay every outbound frame tests a slow link.

With those, subscribe-to-event and reconnect-with-resubscribe can be proven end to end, including a kill and restart of the fake. Real servers serve the two planes separately; a fake can route them by path on one port. See Reaching the console (see `integration/console-transports.md`) and The result envelope and silent no-ops (see `server/result-envelope.md`).

> **Trap: An empty result wins over the real payload**
>
> **Cause.** Console replies carry both `Result` and `ResultString`, and which holds the payload depends on the command. `dict.get("Result", fallback)` and `Result ?? ResultString` fall back only when the key is missing, but the key is always present, sometimes empty.
>
> **Rule.** Fall back when the value is empty, not only when the key is absent.
>
> **Check.** Feed the client a reply with `Result: []` and a filled `ResultString`.

## A check for code you cannot compile

When you have the source and nothing else (no game, so no references to compile against), two scripts still catch most mistakes before a build. A syntax check flags what Framework csc will reject (`?.`, `$"..."`, `nameof`, `out var`, pattern matching, tuples and the rest of the post-C# 5 list) and house rules such as legacy `UnityEngine.Input` and `[HarmonyPatch(typeof(Generic<...>))]`. A reference check tests every `Type.Member`, `typeof`, attribute and `AccessTools` lookup against a text index of the game's API, dumped once from the game's assemblies on a machine that has them. It cannot see overloads, generic constraints or accessibility, so a clean run is not a compile. Treat code that passes only these checks as uncompiled until a machine with the game builds it. How to dump such an index is on Runtime probes (see `setup/runtime-probes.md`).

## Keeping the suites honest

- **When a probe pins a bug as the spec, flip it.** A probe that asserts expired listings are deleted from the file, when that deletion is the bug, goes red the moment the fix lands. Rewrite it to assert the correct behaviour with the reason at the check. Never weaken it, and re-derive exact counts rather than loosening them (a write-count check that goes from 3 to 5 because every write became preview plus commit).
- **Break-test every new check.** Revert the fix, see the check fail, restore. A guard that has never failed has not been shown to work.
- **Prove a flaky neighbour is pre-existing.** When a different probe fails in the same run, run it alone on a clean tree before ignoring it.
- **Patches must assert they matched.** A scripted `str.replace` that matches nothing still "succeeds", and the build that follows can overwrite a pinned release. `assert s.count(a) == 1` before writing, and always give a scripted build an explicit output folder.
- **Test a shell command on a scratch copy in Python, never by `eval`.** Build the command with `str.replace`, `assert real_path not in code and scratch_path in code`, print the target, then run it. A bash `${var/pattern/repl}` on a backslash path can silently do nothing, and an `eval` after it then runs the original against a real folder. An unchanged scratch checksum is what shows it.
- **Check that the interpreter exists.** On some Windows setups a bare `python` in PowerShell resolves to a 0-byte file: no output, exit 0, and a zip build "succeeds" with nothing in it. Use `py -3` or a full path and check the output file exists.

More of these, with the cause and the check for each, are on Tests and verification traps (see `traps/tests-and-verification.md`). Offline suites are the first layer; the next is running the mod on a local test server, and the last is checking it in VR.

