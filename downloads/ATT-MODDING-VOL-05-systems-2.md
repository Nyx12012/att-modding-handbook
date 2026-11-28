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

This file is volume 5 of 13: Game systems and content, part 2 of 2. Links written as (see `path`) name a handbook page. A page that is not in this file is in one of the other volumes:

- `ATT-MODDING-VOL-01-start-setup.md`: Getting started and setting up
- `ATT-MODDING-VOL-02-server.md`: Server mods
- `ATT-MODDING-VOL-03-client.md`: PC client mods
- `ATT-MODDING-VOL-04-systems-1.md`: Game systems and content, part 1 of 2
- `ATT-MODDING-VOL-06-quest.md`: Quest mods
- `ATT-MODDING-VOL-07-porting.md`: Porting PC mods to Quest
- `ATT-MODDING-VOL-08-launcher-integration.md`: Launcher addons, bots and outside programs
- `ATT-MODDING-VOL-09-hosting-testing.md`: Hosting and testing
- `ATT-MODDING-VOL-10-traps-1.md`: Traps and dead ends, part 1 of 2
- `ATT-MODDING-VOL-11-traps-2.md`: Traps and dead ends, part 2 of 2
- `ATT-MODDING-VOL-12-history-reference.md`: History, studies and reference tables
- `ATT-MODDING-VOL-13-mods.md`: Mod catalog, one entry per mod

---

# Fishing, food and survival

File: `systems/fishing-food-survival.md`

How to build a fishing loop, add new foods, add a thirst stat and make any item edible.

Four techniques for the game's everyday survival loops: a fishing loop that casts into real water and lands a fish that cooks, new foods cloned from shipped food prefabs that cook, burn, cut and rot like the game's own, a thirst stat the game does not have, fed by the drink path, and making every holdable item edible. The fishing loop and the cloned foods are verified on a local test server; the thirst stat and edible-everything are built, not run.

Cooking internals in depth are on cooking internals (see `systems/cooking.md`), stews and liquids as an API on the cooking library (see `systems/cooking-library.md`), and the drink side on liquids, drinks and buff visuals (see `systems/liquids-and-effects.md`).

## A fishing loop

The design: a rod, a cast into real rivers and ponds, a bite, a flick to hook, a reel, and a fish that lands as a native item you can cook. It needs a mod on both server and client and one custom message number.

### The server can see water

The first question is whether the headless server has any water to hit. It does. The headless server loads a collider-only version of every chunk (`StaticChunkContentManager` picks `LocationChunk.ColliderOnlyPointer` when `ApplicationManager.IsHeadless`). The server chunks, named `Chunk X-Y_prefab_collider N(Clone)`, carry the same water pieces as the client's `Chunk X-Y_prefab N(Clone)`: `Pond_Chunk_64x64`, `Pond`, `river_NN` and `Collider Parent - Water` sphere triggers. These are trigger colliders on layer 4 (Water) with a `LocomotionModifier`. Casts land identically on both sides (verified on a local test server). Nothing shipped needs water on the server; the only Water-layer query in the game is `LocomotionModifier.IsValidTeleportationPosition`, on the client.

Telling water apart:

- No type tells a river from a pond. Piece names do: `river_NN`, `Pond`, `CaveWater`, and `River/Collision` in the forest scene. Match a list of names against the hit collider's transform and its parents and take the first match.
- A `Pond_Chunk_64x64` box covers a whole 64 m chunk, land included; land above its top is hit as ground first.
- The surface is a ray down onto the water piece's own colliders. The bounds top is wrong: pieces can be 17 m tall on slopes, and waterfalls can sit 10 m above.
- Depth is the surface minus a solid ray down from there, checked against a minimum depth.
- A river piece is a convex hull, so a steep dry bank inside it might read as deep water. Not seen, but possible.

The networked water sources that buckets fill from are a different thing from the river surface: `Pond Water` 23384, `Pond Test` 58844, `Cave Water Mound` 57530, `Water Well Dynamic` 14364 (`LiquidContainer` with `isInfiniteSource`).

### There is no buoyancy

The game has no Buoyancy, Float or Submerge type; dropped items sink. So the bobber is not a networked item. It is drawn at the server's landing point, bobbing, and dips on a bite. Its look can be a clone of a custom item's model node.

> **Dead end: A physical bobber**
>
> A pickup bobber would sink, would be grabbable and baggable, and would be saved into the chunk. Draw the bobber on each client at the server's landing point instead.

### Casting as a pure function

The cast never networks a flying object:

1. The client sends Cast (rod entity, tip position, tip velocity).
2. The server checks the holder, clamps the speed and flies a closed-form arc in 20 ms steps (gravity plus a little linear air drag), with `Physics.RaycastAll` between steps against solid layers (triggers ignored) and against Water (triggers hit). It keeps the first hit.
3. Every client in range gets Cast (origin, velocity, start time), flies the same arc with the same code, then Landed snaps the bobber to the server's point.

The arc as a closed form with no Unity types, so the same code runs on both sides and in an offline check (gravity 9.81, drag 0.25, step 0.02 s, at most 6 s):

```csharp
public static V3 At(V3 origin, V3 velocity, float t)
{
    float e = (1f - (float)Math.Exp(-Drag * t)) / Drag;
    float g = Gravity / Drag;
    return new V3(origin.X + velocity.X * e, origin.Y + (velocity.Y + g) * e - g * t, origin.Z + velocity.Z * e);
}
```

The line is a per-client `LineRenderer` (shader `Unlit/Color`) from the rod tip to the bobber. The held rod syncs natively, so its tip is in the right place on every client.

> **Dead end: The game's rope for a fishing line**
>
> The game's `Rope_Length` is a physics rope of linked bodies. It is the wrong tool for a 30 m line. A `LineRenderer` from tip to bobber does the job.

Audience rule: every event after the cast start goes to the cast's audience list, the players within 150 m when it was cast, and they stay on it wherever they walk. If the end event is range-gated instead, a caster who walks out of range keeps a stranded line. A client drops a line after 15 minutes of silence.

### Input and the rod

- Trigger held through the swing and released is a cast, when the tip speed over 0.12 s reaches a threshold (3 works). A cast needs a fresh trigger press, and casts are at least 0.8 s apart. Origin slack is 3 m (not checked against a lagging rod copy).
- An upward flick during a bite hooks (a threshold of 2 works).
- Trigger held reels.
- Grab assist and toggle-hold are off on rods, as for any trigger item (weapons and projectiles (see `systems/weapons-and-projectiles.md`)).
- Haptics: `Controller.TriggerHaptic(float strength, float duration, float frequency = 80f)` on the rod's hand (there is also an `AnimationCurve` overload). The flatscreen client has none, harmlessly.
- Sounds: `WaterSplash` 255 and `WaterFell` 401. Whether they are audible was never confirmed.

A 2 m rod cloned from a small prop such as the spoon needs its own colliders: a thin box along the blank plus a box on the reel, weight 1.5, origin on the handle. There is no shipped long tool to copy a tip from, so the tip position is your own data: a point in item space at the far end of the model.

> **Trap: A re-held rod points backwards**
>
> **Cause.** A Pole grab point is two-way: it lines the hand's forward axis up with the pole in either direction.
>
> **Rule.** Use a Fixed grab point for anything with a front (a rod works with Fixed and rotation `[-50, 0, 0]`).
>
> **Check.** Let go of the rod and grab it again from the other side.

### The catch

The fish flies out client-side: a clone of the item's model node along an arc from the bobber to a point 0.5 m in front of the caster at chest height. The server waits the flight (0.8 s), then spawns a native, saved item with `SpawnHelper.Spawn(NetworkPrefab, SpawnData.Default, null, position, rotation)`. There is no server path that puts an item into a client's hand. See spawning and save strings (see `server/spawning.md`).

A catch-table entry can be a custom item or a shipped prefab hash (`PrefabManager.GetPrefab(uint)`), weighted per water kind. Shipped foods make a stand-in table before any fish exists: Dais Meat 47394, Drumstick 43430 and Babu Leg 2562.

### A fish that cooks

Cooking swaps the prefab (`Cookable.cookedVersion` and `burntVersion`, protected `NetworkPrefab` fields, server only), so each fish needs its own raw, cooked and burnt items whose `Cookable` points at the next custom stage. The half meat chain (`Dais Meat Half Ripe/Cooked/Burnt` 43294, 43502, 43674) looks like the obvious template, since its root has only `Pickup`, `EdibleObject`, `PickupDecay`, `NetworkRigidbody`. The full meat adds `ImpactDetector`, `ImpactHitTrigger` and `Spawner`, so a knife would cut a fish into Dais halves.

What works: the full Dais Meat ripe, cooked and burnt templates with the cut link switched off (see [relinking a cloned food](#relinking-a-cloned-food)). Raw keeps the model's colours; cooked and burnt are tints of it (a warm brown, then near black). One model per fish serves all stages (head +Z, up +Y, centred), with one box collider per fish and tight grip on the colliders.

### Proof and edge cases

The whole loop, from cast to a spawned catch, is verified on a local test server. Feel, scale up close and the haptics need a check in VR.

Edge cases a fishing loop must handle: no bite when no catch table row is loaded, a cast from inside water, a hooked line that times out, refusal logs throttled, and a missing sound cached rather than looked up on every cast.

> **Trap: The cast hits the caster**
>
> **Cause.** The server ray hit the caster's own head collider.
>
> **Rule.** Skip every collider under a `PlayerController` belonging to the caster.
>
> **Check.** Cast straight ahead at head height and log the first hit.

Two smaller lessons: log players by `UserInfo.Username`, not the object name (`4555 - Remote Player X`); and settle credits and licences of third-party models before a pack is shared, since downloaded model bundles often arrive without a licence file.

## New foods from shipped templates

Far more food can be added with no new code per item: each new food is a copy of a shipped food prefab, one copy per stage, with its look replaced and its links rewired.

### How the game's food works

From the decompile, checked against the 133 shipped food prefabs on a running server:

- **Pieces and stages.** Every shipped food is a separate prefab per piece (Full, Half, Piece, Core, Bone) and per stage (Unripe, Ripe, Cooked, Burnt). The stage is an Item component, `CookingStage.stage`.
- **Eating.** One item is eaten in one go. `EdibleObject.StartEating` (held at the mouth) waits `biteEffects.BiteDuration` per bite until `currentBites == biteEffects.NumberOfBites`. Then on the server: `consumer.HandleConsumptionEffects(consumptionEffects)`, `finishedEating.Invoke(this)`, the edible journal page, and `Entity.SceneDestroy()` unless docked. Letting go resets the bites after 0.5 s (`ResetBites`).
- **Leftovers.** Eating never makes a half. What is left comes from `finishedEating`, an `AltaEvent` with persistent calls. Apple Full runs `Spawner 'Apple Core Spawner'.Spawn`, `Pickup.ReplaceWith`, `NetworkEntity.SceneDestroy`, so the core lands in your hand. Spriggull and Babu legs do the same with a `Bone Spawner`. Apple Half, Tomato, Potato and Dais Meat leave nothing.
- **Bites.** Apple Full 5 at 0.5 s, Apple Half 2, Tomato 4, Dais Meat Full 10 at 1 s, Babu Leg 30 at 1 s, Chocolate Easter Egg 2, bones 50 to 100.
- **Cutting.** Halves come from cutting: `ImpactHitTrigger.trigger` on the root runs `Spawner (root).Spawn` then `NetworkEntity.SceneDestroy`, and the root `Spawner.prefab` is the half (Apple 4 halves, Tomato 2, Dais Meat 5, a Pumpkin half 4 pieces).
- **Cooking.** `Alta.Cooking.Cookable` sits on the child `Cooking` (with `CookingPoint`, `HeatPointCollection` and a trigger `SphereCollider`). Heat advances `cookedProgress` and `burntProgress` against `cookingTemperatures` (Apple: weak 80 for 60 s, optimal 180 for 30 s, burning 200 for 10 s, instant burn 220). When done it swaps the prefab: the private `SpawnCookedVersion()` or `SwapToBurntVersion()` calls `ReplaceWith(prefabHash, effect, spawnPoint)` with the protected fields `cookedVersion` and `burntVersion`. Ripe goes to Cooked goes to Burnt; Burnt has both null.
- **Rot.** `PickupDecay : BasicDecay` with a `PickupDecaySettings` asset (Fast Pickup Decay, Slow Pickup Decay, Common Food, Food Waste) and a saved timer (`ISavable<BasicDecayData>`; an entry in state Past on load means gone). `CheckDecay` ends in `Entity.SceneDestroy()`: food rots away, it does not turn into anything. Not while held or docked, and not as a child part of a crafted item. The root of a crafted item does decay: every shipped `PickupDecaySettings` asset has `canDecayWhenCrafted` on, and `craftedDecayTimeMultiplier` stretches the time (1.5 on Fast and Slow Pickup Decay, 1 on Common Food and Food Waste). A copied food rots exactly like its template.
- **Docks.** Docks accept by `PickupDockSettings`: `includedTags` and not `excludedTags`, or the Item in `includedItems`. A copy keeps its template Item's tags (Tomato: All, Small, Cookable, Projectile; Dais Meat: Cookable, All, Small; Easter egg: All, Small, Stackable, Projectile), `storeScale` (Tomato 0.7, Dais Meat 0.2), `dockedStackSize` (30 and 10), size -1, and weight (Tomato 0.1, Dais Meat 1).

### Effects and values

`EdibleObject.consumptionEffects` is an `EffectDefinitionApplication[]` (`effectToModify`, `strengthMultiplier`, `durationInSeconds`; constructor `(EffectDefinition, float, int durationInSeconds = 0)`). `biteEffects` is an `EatenStage` (`numberOfBites`, `biteDuration`, `biteEffect`). Effects are `HashedGeneralValue<EffectDefinition>`:

| Effect | Hash |
|---|---|
| Feed | 3280 |
| Nourish | 20046 |
| Heal (`StatChangeEffect`) | 48456 |
| Speed Indirect Effect | 6764 |
| Damage Indirect effect | 654 |
| Damage Protection Indirect | 64858 |
| Luminosiy indirect effect (the game's spelling) | 65294 |
| Poison over Time | 29250 |

Shipped values: Apple Full Ripe is Heal 0.1 over 10 s, Nourish 0.2, Feed 1; Apple Full Cooked Heal 0.3, Nourish 0.15. Dais Meat Full Ripe is Nourish 0.1, Feed 3, Speed 0.1; Cooked Nourish 0.5, Feed 3, Speed 0.3; Burnt Nourish 0.05, Feed 3. Babu Leg is Feed 5.

Set bites and effects on a copy after its Item has been copied, or the copy overwrites them.

### Template chains

Each pair is prefab / Item:

| Food | Ripe | Cooked | Burnt |
|---|---|---|---|
| Tomato Full | 37454 / 37348 | 38098 / 37992 | 38742 / 38636 |
| Tomato Half | 56890 / 56832 | 57294 / 57236 | 57698 / 57640 |
| Potato Full | 54692 / 39384 | 57840 / 39728 | 1574 / 40072 |
| Potato Half | 48134 / 48048 | 50612 / 50526 | 59748 / 59662 |
| Dais Meat Full | 47394 / 47270 | 43452 / 47262 | 41870 / 47254 |
| SpriggullDrumstick Full | 43430 / 49918 | 33190 / 5268 | 20570 / 5284 |

The drumstick is 5 bites at 0.75 s, cuts into 2 halves and leaves a bone; the Bone (24406 / 32140) is 50 bites at 0.25 s and gives 3 Small Bone Spike. Chocolate Easter Egg (30164 / 64118) has no `Cookable`, takes 2 bites at 0.5 s and is not a stew ingredient. Potato halves keep their grip colliders under `Tight Grip Collision`; the rest use `Collision` plus `Tight Grip`. When the whole look is replaced, the visual node is the root, physics is `Collision` and grip is `Tight Grip`.

### Stews

What a pot takes is the Item component `CookableItem` (`category`, `effects`, `chunkVisual`). A copy that clones every Item component keeps it, and `Item.GetComponent` calls `IItemComponent.Initialize(item)` on first use, so a copied food enters a pot as its template's category with the template's stew effects: a carrot copied from a Tomato is a Tomato to the pot. [CookingLib](https://github.com/Nyx12012/CookingLib) recipes name slots by item name or category (`SlotSpec.Items` or `Category`, resolved once the world is up). Sweets on the Easter egg template stay out of stews.

> **Trap: A cooked custom food turns into the shipped food**
>
> **Cause.** `Cookable.cookedVersion` and `burntVersion`, the cut `Spawner.prefab` and the remnant `Spawner.prefab` on a copied prefab still point at the shipped prefabs.
>
> **Rule.** Every custom food needs its own cooked and burnt items, and every link must be relinked per copy. Switch off any link that has no custom target; never fall back to the shipped item.
>
> **Check.** Cook, burn and cut every item on the server and compare the resulting prefab with the expected custom item.

### Relinking a cloned food

Relink after every custom item is built, on both sides, so every target exists:

- Set every `Cookable` that already has a version to the next custom stage.
- Find the cut `Spawner` through `ImpactHitTrigger.trigger`'s persistent targets, never by name, and the remnant `Spawner` through `EdibleObject.finishedEating`'s persistent targets.
- Each persistent target must be inside the copy. `Instantiate` remaps targets inside the copied hierarchy; a target outside it still points at the shipped prefab, so switch that link off.
- A link to a custom item that failed to register is switched off too.
- Every link the template has must be given a target or switched off, and a template with no food links takes none.

> **Trap: Food vanishes with an exception after it is eaten**
>
> **Cause.** `finishedEating` calls `Spawner.Spawn` then `Pickup.ReplaceWith`, and a spawner with no prefab throws inside the event.
>
> **Rule.** Never empty a remnant spawner. Keep the template's remnant or give it a custom item.
>
> **Check.** Eat every food that has a remnant on the server and watch for exceptions.

> **Trap: A second `Cookable` replaces the food with nothing**
>
> **Cause.** Some templates (potato halves) carry two `Cookable`s, one without a version. A version-less `Cookable` replaces the item with nothing when it finishes.
>
> **Rule.** Set only the `Cookable`s that already have a version; leave version-less spares as shipped.
>
> **Check.** Cook potato-half-based items to completion.

A Tomato-based food smashes when thrown hard (`PickupBreakOnImpact`); a Potato-based one does not.

### Food entry points on the server

Verified on a local test server for copies of every template above: registration on server and client with identical links, cook, burn and cut each landing on the right custom item, and docks behaving exactly as the shipped stage in all nine bag docks, the wooden bag, both belt pouches and both tool slots. Holding food to the mouth by hand is a check in VR (flatscreen reach is about 0.55 m).

The game's own server-side entry point for each food action, useful for checking a food without VR:

- eat: `EdibleObject.StartEat` with the player's own `ConsumptionManager` and mouth;
- cook and burn: the private `SpawnCookedVersion` and `SwapToBurntVersion`;
- cut: the `ImpactHitTrigger` event;
- docks: `PickupDock.CheckAllowed` and `Pickup.DockInto`.

> **Trap: A custom number block holds a shipped prefab**
>
> **Cause.** Shipped hashes are scattered through the high range: 61364, a blacksmithing tutorial prefab, sits among numbers that look free. Anything that spawns by number in that block spawns the shipped prefab.
>
> **Rule.** Number blocks for custom items must skip shipped hashes, and code that spawns by number should only touch your own registered prefabs.
>
> **Check.** Before claiming a block, check every number in it against the shipped prefab and Item lists.

## Hunger and the stat table

The live stat table: health 0 to 2, hunger 0 to 2, fullness 0 to 6, all integers. A full player has health 2. The game's starve damage is -0.05 per stat update down to 0.2 (`HungerStat.ProcessStarveDamage`), and only while hunger is in its lowest band and fullness is below 1. The stat model is on stats, health and buffs (see `server/stats-health-buffs.md`).

> **Trap: A health floor never triggers**
>
> **Cause.** Stats are integers and a full player sits at health 2, so a rule like "skip if base is at most 2" is always true or never useful. A floor of 2 is a no-op.
>
> **Rule.** Build floors and thresholds from the live stat table, not from assumed float ranges.
>
> **Check.** Read the stat table on a live server before writing the rule.

> **Trap: A character set to minimum hunger starves**
>
> **Cause.** Setting hunger to its minimum, for example so food will be accepted, puts the character in the starve band and the starve damage runs.
>
> **Rule.** Only ever raise hunger on a character you want to keep (`player set-stat <player> Hunger 2 Min`), never set it to its minimum.
>
> **Check.** Watch the character's health across a long session.

## A thirst stat

Thirst is not a game stat, so a mod adds its own. Built, not run. One DLL can hold both halves; `/start_server` on the command line tells the server half to run.

- **Server**: a Harmony prefix on `PlayerDrinkingMouth.LiquidAmountChanged`. Who drank: `mouth.consumer.Player.NetworkPlayer`. Units: new amount minus old. Kind: by `LiquidVisual` asset name (`Water`, contains `Stew`, otherwise potion). Gulps: units divided by the mouth's `ContainerSize`.
- **Not a game stat**: a 0 to 100 table keyed by `connection.UserInfo.Identifier`, saved to a file under `UserData`. Dehydration damage copies `HungerStat.ProcessStarveDamage`.
- **Wire**: a custom message carries the level to the client. The client says hello after spawn and retries a few times; until a client has said hello the server can leave that player's thirst alone, so vanilla players are never hurt by a bar they cannot see.
- **Client**: a wrist bar driven by the server's state. See HUD, map overlays and nameplates (see `client/hud-and-overlays.md`).

Message number 40 is used by Hydrate or Diedrate Quest. Each connection keeps one handler per message type (a dictionary), and `SetHandler` overwrites the entry, so of two mods on one number, whichever registers last gets every frame. That is from the code. Claim a free number before you ship; see the message number registry (see `reference/message-numbers.md`).

> **Trap: A drink hook sees an empty mouth**
>
> **Cause.** The `LiquidAmountChanged` subscription is server-only and empties the whole mouth before effects apply, so a postfix finds `ContainedLiquid` already gone.
>
> **Rule.** Use a Harmony prefix, and declare the patch parameter as the interface `ILiquidContainer` (`StaticLiquidContainer` also implements it).
>
> **Check.** Log the contained liquid in the prefix during a drink.

### The drink path

Read from the decompile, not checked live. Every container (bowl, bottle, gourd, potion) drinks the same way:

1. `PourableContainer.LateUpdate` sets a pour strength from the tilt (0 if `!CanRemoveFrom` or submerged).
2. Particles hit a `ContainerLiquidReceiver`.
3. The most-hit container becomes the `LiquidTransition` target. With none, the target is `GlobalLiquidContainer` and the liquid is gone.
4. Each finished transition moves 1 unit.
5. The target's `AddFilter` chain runs. For a mouth that is `CanConsumeLiquid`; a lid refuses while on.
6. `PlayerDrinkingMouth.LiquidAmountChanged` fires.

A liquid's whole effect list applies once per mouth-fill event, not scaled by units. A pour stream moves 1 unit per transition; a dunk fills the mouth's free space in one event (`LiquidContainerTrigger.FillOtherContainer`). Not drinking: a skin splash (`ImpactDetector.HandleParticleAsLiquidCollision` applies `LiquidData.Apply` per particle if `IsConsumableThroughSkin`) and food `EdibleObject`. The teleport potion is a `ChanceBasedEffectDefinition` (it fires when a random number is below strength times `chanceMultiplier`).

The mouth's `AddFilter` refuses a liquid only when its `StatChangeEffect`s on the monitored stat would overflow. That is why a full player is refused stews and the drink event never fires. Water has no Feed, so it passes unless the prefab sets `canConsumeWastefully`. To refuse water at full thirst, subscribe to the mouth container's `AddFilter`, the game's own pattern, with no Harmony needed.

## Making every item edible

The question: can every holdable item be made edible? The research verdict is yes, and it uses the game's own eating code end to end. Food in this game is an item whose prefab carries an `EdibleObject`, and the player's mouth `Eater` (on `Head/Eating Mouth`) eats anything entering its trigger that has one.

### The eat path

`Eater.OnTriggerEnter` takes `other.attachedRigidbody`, its `NetworkEntity`, then `PrefabRoot.GetComponent<EdibleObject>()`. `ConsumptionManager.CanConsumeEdible` refuses in spirit form and when the food's `StatChangeEffect`s on the monitored stat would overflow (the "you're full" rule). `EdibleObject.StartEat` runs `numberOfBites` waits of `biteDuration`. At the end, server only: `HandleConsumptionEffects(consumptionEffects)` (the same as drinks), `GlobalPagesManager.AddPage(5, item.Hash)` (the eaten page record), and `Entity.SceneDestroy()` if not docked. `Eater.FinishEating` reports an `EatingAmountArgument` to `GameTaskManager`.

### Why injection is safe

`EdibleObject` is a `NetworkEntityBehaviour` with no RPCs and is not `INetworkSerialized`, so adding it changes nothing in the entity serializer: each side runs it alone. That means a server alone works (vanilla clients eat a log with no crunch and the item vanishes after a couple of seconds), and the same DLL on a client adds crunch, crumbs and haptics. Every authoritative line in the eat path is gated on `IsServer`, so the client copy is cosmetic. No new hashes, no prefabs, nothing in a save, nothing on the wire; uninstall and it is gone.

### Injecting `EdibleObject`

Built, not run. Postfix `PrefabManager.PrepareSpawnSetups` and add an `EdibleObject` to every prefab with a root `Pickup` whose `Item` is not null. Set the fields by reflection: `entity` and `pickup` are baked `[GetComponent]` fields that stay null after `AddComponent`, `biteEffects` can be copied off an apple, and `consumptionEffects` comes from your own table. The game itself mutates prefabs at runtime at that point (the headless server strips every mesh and material in `PrefabManager.PrepareSpawnSetups`), so this is very likely fine, but runtime `AddComponent` on a prefab is unproven until it runs. Prefab mutation as a technique is covered on registry injection (see `systems/registry-injection.md`).

Each guard exists because the injection would have a real bug without it:

- Skip prefabs whose `Pickup.Item` is null. `StartEating` reads `item.Hash` before `SceneDestroy`, so a null item throws after the effects apply: infinite food.
- Refuse items with docked contents (prefix `CanConsumeEdible`). `SceneDestroy` takes docked children, so eating a backpack would eat its contents.
- Refuse docked items. Vanilla applies effects first and destroys only when not docked.
- Prefix `EdiblePageProvider.GetRandom` so it never picks an injected food. A loot page could roll "Wood", and vanilla clients' `GeneratePage` returns null for it.
- Prefix `GlobalPagesManager.AddPage(5, ours)`, so no junk lands in the world save (this also counts "eaten").
- Block keys, Talem pouches and orbs.
- If any guard patch fails to apply, inject nothing.

Effects per item: match rows by name keyword, first hit wins, at most 3 effects per item (more throws when a food's page unlocks), and resolve effects by hash, never by name. Start the server in an announce-only mode, following the rule that destructive features ship with a dry run first (persistence, dry runs and undo (see `server/persistence-and-safety.md`)).

If injection fails, the fallback is a server postfix on `Eater.OnTriggerEnter` and `OnTriggerExit` with its own bite timer, then `HandleConsumptionEffects` (internal, by reflection) and `SceneDestroy`. Decide up front what biting one part of an assembled weapon does: eat the whole weapon, only the part, or refuse.


---

# Building a wave survival mode

File: `systems/wave-modes.md`

How to build round-based enemies, points and props from game creatures, without Unity.

A round-based survival mode (waves of enemies, points for hits and kills, things to buy, the game's own revives) needs three things the game does not hand you directly: an enemy you control, a way to score hits, and props that are solid for everyone. This page covers how to build each from what the game ships: a game creature as the enemy's host, a navmesh for any map, points from your own hit event, and a prop that is not a game entity at all. It ends with the game systems a full mode would use for waves, doors and downs.

The enemy, the points and the crate prop described here are verified on a local test server, and the enemy and crate also verified live in VR. Waves, a lobby, doors and an economy are research only.

## Structure the mod

Keep weapon code in its own mod with a public API, and keep the mode free of weapon code. The weapon mod then runs without the mode, and the mode only consumes events such as "a hit landed". Weapons themselves are on weapons and projectiles (see `systems/weapons-and-projectiles.md`).

> **Rule: Each mod decides for itself whether it is the server**
>
> Do not read another mod's "am I the server" flag at init. [MelonLoader](https://github.com/LavaGang/MelonLoader)'s init order does not promise the other mod has decided yet. Work it out in your own mod.

## Built without Unity

No asset bundles, no Unity project. Every model is a glTF or GLB file, loaded at runtime or built into the DLL as a resource.

- The enemy is a rigged GLB cut down by a script to one character: mesh, skin and joints, the parent chain baked into a `rig` node, clips copied from other skeletons by joint name, loops cut where the pose matches its start. Output is 0.8 MB and 1,600 triangles.
- At runtime the rig becomes a node tree, a `SkinnedMeshRenderer` (bind poses are the mirrored inverse bind matrices) and a legacy `Animation` holding every clip (`AnimationClip.legacy = true`, `SetCurve` on `localRotation.x/y/z/w` and `localPosition`, linear tangents, quaternion sign continuity). A rig loads in 28 to 45 ms and stands 1.65 m tall. `Township Tale/Cheap/SimpleStandard` draws skinned meshes lit by day and night.

How models get into the game is on from a Blender model to an item (see `systems/models-from-blender.md`) and custom items from templates (see `systems/object-packs.md`).

## The enemy: a hybrid host

The decision, verified on a local test server: a game creature is the host. It brings health, taking hits, network sync, pathing and death. Its own AI is switched off and a brain in the mod drives it on the server. Clients hide the host's look and draw the rigged enemy in its place, picking clips from the host's speed and the brain's state.

A fully custom enemy would mean rebuilding networked movement (a kinematic `NetworkRigidbody` is snapped on clients at about 7 Hz, as measured on vehicles and networked physics (see `systems/vehicles-and-physics.md`)), health, hits and pathing. The host gives all of that for free.

### Choosing a host

| Creature | Prefab | Finding |
|---|---|---|
| Turabada (`Alta.Intelligence.Turabada`) | 13804 | Health 5. Walks to you and, with AI off, never attacks on its own. Hit colliders `Body Collision`, `Arm Collision L`, `Block Players` (layer 16); no head collider. The host. |
| Phantom | 17772 | Health 2. Dies by itself 2.0 s after rising, day or night (`FadeOnDay`). Its `Collision` colliders on layer 20 are all off while immaterial. |
| Spectral Ghost (`PlayerLikeSpectralGhost : Phantom`) | 57494 | Stays put: `Director.WalkTo` does not move it. Hits land on `BoneMeshColliderObject`, layer 0. |
| Phantom_Guard | 6940 | Not a creature: a sword part. |

Other creatures seen in the registry, research only: Turabada variants, Wyrm 21642, Spriggull 62050, Gotera 9466 (a boss). Spawning creatures in general is on NPCs and enemies (see `systems/npcs-and-enemies.md`).

> **Dead end: Phantom and Spectral Ghost as hosts**
>
> The Phantom fades itself 2.0 s after rising whatever the AI settings, and `Director.WalkTo` does not move the Spectral Ghost. Use the Turabada.

### Switching the AI off

Set the private `Agent.isEnabled` field to false with `AccessTools.Field(typeof(Agent), "isEnabled")`. Never use the `IsEnabled` property: it calls SetActive on the Walker and calls `ChangeAction` and `CancelCurrentAction`. Re-check the field every brain tick. With the AI left on, a Turabada punches for 1.0 health by itself; with it off it never attacks.

> **Trap: A creature with its AI off still wanders, or its Walker switches off**
>
> **Cause.** The `Agent.IsEnabled` property does more than set a flag: it SetActives the Walker and changes the current action.
>
> **Rule.** Set the `isEnabled` field by reflection and re-check it every tick.
>
> **Check.** The host never attacks by itself and still walks when told to.

### Moving it

`Director.WalkTo(Vector3, reach)` moves the host with the AI off. `Director.TargetFacing = dir` turns it to face while it attacks. Path requests take frames, so asking every 0.5 s kept a host on its spawn-time wander. Ask when the target has moved 1 m or every 2 s, and call `Director.Stop()` right after spawn. A host sometimes still wanders 20 m or more right after rising.

Teleports: `Director.TeleportTo(Vector3)` for creatures. For players, `PlayerController.ForceTeleportTo(Vector3)` from the server moves the player's client (verified on a local test server). It is what the game's server-only population `teleport` command calls, through `EffectHandler.Teleport` and then `LocomotionController.MoveTo`. The server's own `PlayerFeetPosition` reads the old spot until the client's next update.

> **Trap: A spawned creature stands still though it has a path**
>
> **Cause.** `Walker.Travel` hands every move to its `RVOController` (`hasRVO` is true), and no shipped scene has an `RVOSimulator` (none in levels 1, 5 or 8). Velocity stays 0 while the Navigator holds a good path.
>
> **Rule.** Add a simulator on the `A*` object before the first spawn, with `movementPlane = MovementPlane.XZ`.
>
> **Check.** Host speed is 0 with a path before the fix and walking speed after it.

```csharp
static readonly FieldInfo enabledField = AccessTools.Field(typeof(Agent), "isEnabled");

AstarPath a = AstarPath.active;
if (a != null && RVOSimulator.active == null)
{
    RVOSimulator sim = a.gameObject.AddComponent<RVOSimulator>();
    sim.movementPlane = MovementPlane.XZ;
}
```

With the simulator, hosts walk and avoid each other. Setting `hasRVO` false on the Walker also moves at full speed, with no avoidance. Speeds with RVO: a walker set to 1.4 m/s goes about 0.7 m/s (0.25 m/s for its first 16 s); a runner set to 3.4 goes about 2 m/s.

### A navmesh for any map

Verified on a local test server. The Tutorial scene's `AstarPath` sits on an object named `A*`; a scene `AstarPath` exists only in level5 (Tutorial) and level8. To build a graph:

1. `AstarPath.active.data.AddGraph(typeof(RecastGraph))`.
2. Set `cellSize` 0.2, `useTiles` with `tileSizeX` and `tileSizeZ` 128, `walkableHeight` 1.8, `walkableClimb` 0.65, `characterRadius` 0.35, `maxSlope` 50, `rasterizeColliders` true, `rasterizeMeshes` false, `rasterizeTerrain` true, `mask` layers 0, 8, 10 and 13, and `forcedBoundsCenter` and `forcedBoundsSize`.
3. `AstarPath.active.Scan(graph)`. It is synchronous; `ScanAsync` exists.

This is the game's own method: caves use `Alta.Caves.StreamingSettings.GetCavePathfindingGraph` and `CaveLayerStreamer.GeneratePathfinding`, and the forest uses `ForestGenerator.RegenerateNavmesh`. A 60 by 30 by 60 m plaza at 0.2 m cells scans in 324 to 489 ms with 1,732 to 2,140 walkable nodes, so scan once at map load. `AstarPath.active.GetNearest(pos)` and `PathUtilities.IsPathPossible(a, b)` work. Whether doors can update the graph (`AstarPath.UpdateGraphs(bounds)`) was not probed. Scenes and their indices are on worlds and scenes (see `systems/worlds-and-scenes.md`).

### Attacks

With the host's AI off, the brain hits players itself:

```csharp
ImpactHit hit = new ImpactHit(damage, 0f, 1f, 1f, det, ImpactType.Blunt, to, -dir, dir, col, host.Entity, null);
if (det != null && det.HasHealth) det.OnImpactHit(hit);
else h.DetectImpact(hit);
```

`det` is the player's `ImpactDetector`, and the wielder is the host's entity with no `PlayerController`. Player health is 2, so at a damage of 0.35 six hits down a player (verified on a local test server). `PlayerController.IsAlive`, `IsDowned` and `IsSpirit` pick living targets; stop hunting a downed player. A short stagger (0.45 s) after the host is hit reads well. Not verified in VR: there a swing has not yet been seen to land on the player, and the cause is not known. How `ImpactHit` turns into damage is on weapons and projectiles (see `systems/weapons-and-projectiles.md`).

Verified live: a hit at 0 health puts a player in `Combat`, then `Downed` (a skull orb), downed lasts 60 s, then `Dead`, then a respawn at the map spawn.

### Bodies, heads and health

The Turabada is about 1.2 m tall and is scaled about 1.2 (body collider centre at 0.8 to 0.9 m), against a 1.65 m rigged enemy. So add your own colliders under the host, on layer 0 and solid, because a weapon that ignores triggers will not see trigger colliders:

- A body capsule of 0.24 m radius, up to 0.86 times the enemy's height.
- A head sphere of 0.13 m at 0.92 times height, so 1.52 m in the host's own frame for a 1.65 m enemy. The host's scale of about 1.2 puts it about 1.8 m up in the world.

Shots on them damage the host's own `HealthObject` when the weapon falls back to `GetComponentInParent<HealthObject>()`. `HealthObject.MaxHealth` and `Health` are settable on the server, so the enemy's health is yours to choose.

> **Trap: Many shots hit the host instead of your enemy's body**
>
> **Cause.** The host's own `Block Players` collider (layer 16, up to about 1.5 m) catches many shots first. Those pay a hit but can never be a headshot.
>
> **Rule.** Expect it when you add your own head and body to a host, and decide whether to shrink or switch off the host's blocker for your hosts.
>
> **Check.** Log the collider name of every hit on a host.

`Turabada.Killed` switches its own `ColliderGroup` off. Your own colliders must be switched off when the host dies too, or they keep taking shots on a dead host.

### Death without a corpse or loot

Verified on a local test server. `HealthObject.OnKilled` (on the server, and on clients through `SyncDeath`) invokes the serialized `destroyed` event. On a Turabada that runs its root `Spawner` (prefab `Turabada Destroy` 37508, the falling broken body, a `DelayedEvent` entity that removes itself) and its `MultiSpawner` (the `Turabada Stone Drop Distribution` and `Turabada Ore Drop Distribution`). Left on, each kill leaves 6 to 9 stone, flint and ore items within 20 m.

Every spawner path (`Spawner.Spawn`, `MultiSpawner.Spawn()` and `Spawn(ImpactHit)`, `SpawnDistribution`, `SpawnAndReplace`) ends in `SpawnerBase.Spawn(NetworkPrefab, int)`, which reads `isActive` first. So one line switches them all off on your hosts, and wild creatures keep theirs:

```csharp
foreach (SpawnerBase s in host.Entity.GetComponentsInChildren<SpawnerBase>(true)) s.IsActive = false;
```

A Turabada has 3. Check with a `select find <player> 20` after a kill. Drops of your own (a prefab number with a chance, rolled once per enemy a player killed) replace the host's loot.

### Silencing the host

Verified on a local test server. Players heard stone scraping from enemies that looked silent. It was `Play_Turabada_Passive_Idle` from the host's `RandomAudioPlayer.PlaySound` (`SoundEffectSet.PlayOnObject`), about every 8 s per host. `RandomAudioPlayer` reschedules itself through `AltaCoroutine.DelayCall`, ignores `enabled`, and stops only in `OnDestroy`, so clients destroy it on your hosts. There is also `Play_Turabada_Death` (from `HealthObject.destroyed` through `SoundEffectSet.PlayAtObject` to `AudioManager.PlaySoundEffectAt`) and `Play_Turabada_Uppercut` (an animator `PlaySound` state through `Timeline`, once at spawn).

Prefix the two void one-shot players, `AudioManager.PlaySoundEffectAt(SoundEffectSet, Vector3, GameObject, ISoundProperty[])` and `PlaySoundEffectOnObject(SoundEffectSet, GameObject, GameObject, ISoundProperty[])`, and skip calls whose caller or target is under one of your hosts. Send the host list to clients in the same call that spawns them, so clients know a host before its first sound.

> **Trap: A silenced component keeps making noise**
>
> **Cause.** `RandomAudioPlayer` reschedules itself and ignores `enabled`.
>
> **Rule.** Destroy the component on the client; prefix the one-shot audio calls for the rest.
>
> **Check.** A test-only Harmony postfix on every `AkSoundEngine.PostEvent` and `AK.Wwise.Event.Post` that logs the stack. Position is useless: every game sound posts on a pooled `Temp Wwise Audio(Clone)` at the origin.

### The look on the client

Clients hide the host's renderers (59 on a Turabada) and switch off its `Animator`s, or its footstep dust and step sounds keep playing. Then they draw the rig. The clip comes from the brain state (sent by the server every 0.5 s and on change) plus the host's speed: idle under 0.25 m/s, walk (pace = speed / 1.0), run over 1.8 m/s (pace = speed / 3.0), attack, and a 0.7 s fall backwards on death.

> **Trap: Clients cannot find the host by its creature component**
>
> **Cause.** The `Agent` and `Turabada` components exist only on the server.
>
> **Rule.** On clients find hosts by entity id, from the host list the server sends.
>
> **Check.** Log the components on a host entity on a client.

### Spawning and saving

The spawn recipe, shared with props:

```csharp
NetworkPrefab prefab = PrefabManager.GetPrefab(hash);
NetworkEntity e = SpawnHelper.Spawn(prefab, SpawnData.Default, null, pos, rot);
e.Chunk = LocationChunkHelper.GetBestContaining(pos);
```

Enemies should never be saved: set `NetworkPrefab.SaveMode = ATT.Saving.SaveMode.Ignore` after spawn. See spawning and save strings (see `server/spawning.md`).

### Load

Verified on a local test server: 12 runners and 12 walkers at once cost the server brain 0.05 to 0.07 ms per 0.1 s tick, with the server at 88 fps and the client at 86 fps with all 24 drawn. Verified live in VR: 24 enemies ran at 72 fps, the headset's refresh rate.

## Points and headshots

Score from a hit event your weapon code raises on the server once per damaging pellet, after the damage, carrying the shooter, the target `HealthObject`, the collider struck, the point, the damage, health before and after, and whether this hit killed. The game has no headshot concept, so a headshot is a hit on a collider whose name contains `head`.

Pay a kill instead of its hit, pay one hit per enemy per shot so shotgun pellets pay once, and pay nothing for a body already at 0. Key totals by username so a relog keeps them.

A wrist display can use the game's own `TextRenderer`, copied from a scene text and stripped to the text on a white `Sprites/Default` material. At 1.6 cm tall, with "+N" pops 1.4 cm tall rising 5 cm over 1.4 s, it reads well in VR. This text reads from its +z side, so face it with `LookRotation(eyes - text)` or it mirrors. An offset in the controller's own frame put it inside the forearm, so place it 9 cm straight up from a point 7 cm back along the hand, set every frame. More on HUD, map overlays and nameplates (see `client/hud-and-overlays.md`).

## A prop that is not an entity

A crate players spin for a random weapon shows the technique.

> **Dead end: The game's Storage Chest as a crate**
>
> Storage Chest 63826 kept `SetLocked(true)` was tried first. Live, the lid never popped on unlock (you lift it), and a weapon dropped loose into the chest wedged the lid in 2 of 4 spins. Docking the item fixed the wedge (`PickupDock.CheckAllowed(null, pickup, 1, out dock)` then `((IDockable)dock).Dock(null, pickup, 1, true)`), but a chest is the wrong tool.

> **Trap: A search under a chest never finds the held lid handle**
>
> **Cause.** A held pickup is re-parented under the holder's body on server and client for as long as it is held, while `Entity.Parent` stays the chest. The Storage Chest's `Handle Left` and `Handle Right` are such pickups.
>
> **Rule.** Never find held things with `GetComponentsInChildren` under their owner. Hook `Interactable.InteractionStarted` on the handles instead (`Chest.chestHandles`, private, through `AccessTools`).
>
> **Check.** Log the held handle's parent chain while a hand holds it.

What works is a box model built into the DLL as a GLB resource (712 triangles), with no game entity at all:

- The server keeps the list of boxes (position, yaw) in its own file.
- Both ends add the same `BoxCollider` (1.04 by 0.69 by 0.59 m), so it is solid for everyone.
- Clients load and draw the GLB themselves.
- A spin is an empty hand's grip closing in the lid zone (1.34 by 0.89 m over the box, 0.49 to 1.04 m up), sent as a request to the server. The server accepts it only from a player within 2.5 m, once per 2 s, when the box is idle.
- Weapons cycle at the hover point, slowing. The prize spawns 1.0 m up (0.31 m over the lid) with `Rigidbody.isKinematic = true` on the server, so clients see it still. Once taken (`IsInteractedWith`) it turns physical and falls when let go; untaken, it is `SceneDestroy`ed after a timeout.
- A hovering prize is never saved (`SaveMode = Ignore` until a hand takes it).
- When placing a box by a ray down from the player, limit the ray to 0.5 m below the feet; a 4 m ray put a box 3 m under a floor.

Verified on a local test server.

Coins, if a mode takes payment: one coin prefab, GoldCoin 61648, Item 'Coin' 39398 (stackable, `dockedStackSize` 100; a stack's quantity is its value). On a `PickupDock`, the `DockFilter(Interactor, Pickup, ref bool)` event runs first, then included items and tags; `ItemDocked` fires on server and clients (subscribe on the server); `DestroyAmount(int)` consumes on the server. Shipped coin takers: Mail_Deposit_Box 64204 (`PostboxSender`: `FilterCoins`, `costDock.DestroyAmount`), ATM_Coin_Bank 9780, Trade_Deck 30016 (`TradeVendor`). See containers, fixtures and teleporters (see `systems/containers-and-fixtures.md`). Ship payment switched off first, as any destructive feature should.

Message registration for the host list, the box list, spin requests and points is on custom network messages (see `server/custom-messages.md`), and the numbers in use on the message number registry (see `reference/message-numbers.md`).

## What the rest of a mode would use

Research only, read from the game's code:

- **Waves.** A native wave system exists: `TrialLogic` (phases, `PlayerDetect` participants, reset, teleport out), with console `trial list|progress|reset|players` and `Trial_Spawner_*` prefabs.
- **Doors.** The abstract `Door` (`MethodSync`, saved) has `SetOpen(bool)`; `Sliding_Door` is 33420. Buy inputs: Lever 27966, Tab_Lever 3354, `PhysicalButton`.
- **Downs and revives.** `Alta.PlayerStates.DownedState` with Downed to Playing or Dead transitions, and revive orbs (`Township.Downed.ReviveOrb`, `ReviveCompletableActivity`): a teammate carries orbs to the downed player, each adds `secondsAddedToRevivalTimerPerOrb`, then a gravestone and `RespawnOrb`. The numbers are in `ATT.PlayerStates.DownedStateSettings` (`numberOfRevivalOrbsToSpawn`, `healthPercentageForRevivedPlayers`, respawn debuffs).
- **A party space.** `ATT.Domains.Domain.playerEntryPoints` is a per-player dictionary. A shared party Domain looked possible, but a Domain is one player. A shared arena has to be built in the normal world instead, for example a floored space high above the map that the server teleports the party into. See in-game bots (see `integration/in-game-bots.md`) for that technique, and caves, domains and custom worlds (see `systems/caves-domains-islands.md`).
- **Other game systems.** Drinking is server-side, so brewed drinks can carry perks (see fishing, food and survival (see `systems/fishing-food-survival.md`)); repair boxes and planks can serve as barricades (repair and durability (see `systems/repair-and-durability.md`)).

## What carries over

- A game creature as host, AI off by field, is the cheapest networked enemy. Host plus your own colliders plus a client-side look gives you any creature the art allows.
- Every creature needs an `RVOSimulator` and a scanned graph before it will walk.
- Switch off a host's death spawners through `SpawnerBase.IsActive` and its sounds by destroying `RandomAudioPlayer` and prefixing the two one-shot calls.
- Count kills and headshots yourself from a hit event; the game's own kill credit needs an `ImpactTool`, which a weapon built on a non-tool template does not have.
- A prop that only needs to be solid and drawn does not need to be a game entity at all.

### Licences

A Sketchfab Standard licence model is for your own tests only and can never be in a pack others download. CC-BY models need a credit line; CC-NC models are out for a shared pack. Do not use names, logos or ripped models from a commercial franchise. CC0 low-poly packs are the preferred source, with quirks to expect: materials shipped at alpha 0 (invisible until forced opaque), character models lying on their side, and spare parts left 3 to 7 m away at the wrong scale.


---

# Voice and audio

File: `systems/voice-and-audio.md`

Why voice is missing on community servers and every route that was tried.

A Township Tale shipped with proximity voice, and on every community server it does nothing. This page explains why, what the game's audio stack really is, why the obvious Unity APIs are useless here, and every replacement route that was tried, with the mechanism that made each one fail or work. Read it before you write anything that captures a microphone, plays a sound from code, or moves voice over the network. The voice system that works today is written up separately in Case study: proximity voice (see `systems/proximity-voice.md`). Speech recognition (spoken commands rather than chat) shares the microphone problem and is covered in Speech recognition input (see `systems/magic/incantation-and-voice.md`).

## The game's own voice path, and why it is dead

The game used Vivox, a hosted voice service, for proximity chat. Vivox sessions are provisioned through Alta's backend, and that backend is gone. On a self-hosted or community server the stock voice simply never connects. Server library notes have long called it the known offline-broken feature.

The voice code is still in the build, and its seams are exactly what a replacement hooks:

| Game member | What a replacement does with it |
|---|---|
| `VivoxManager.Awake` | Prefix returning false, so Vivox never starts |
| `IVoiceChat` via `InterfaceResolver` | `InterfaceResolver.SetInstanceOverride<IVoiceChat>(...)` installs your own voice object (per-player mute list, audible scope) |
| `VivoxClient.SetModsMute` | Moderator mute; redirected by a transpiler on `ModsMicMuteManager.UpdateMute` and `SyncRequest` |
| `MicMuteQuickAccessAction` (`IsActive` getter, `Run`) | The wrist mic toggle |
| `AudioCommandModule.Microphone` (`Mute`, `Unmute`) | The console's microphone mute commands |
| `VivoxConnectionQuickAccessAction.IsValid` | Hides or shows the Vivox connection bubble |
| `MicrophoneEnumSettingAccess` (`GetPossibleValue`, `SetValue`, `GetValue`) | The native microphone picker in the settings menu |
| `FlyCamHands.MuteOwnMic` | Flycam mute |
| `VoiceChatMouthController.LateUpdate` | Mouth animation; it reads only Vivox's `player.Voice`, so a replacement must drive it |

The game's own network message type 30 is `MessageType.VoiceChat`. Its payload has no version byte, which matters when two voice mods disagree about the format (see Message number registry (see `reference/message-numbers.md`)).

The game has no push-to-talk of its own. The only `PushToTalk` in the build is an unused enum in the Discord SDK.

The kill switch is one Harmony prefix, as [TavernVoice](https://github.com/Nyx12012/TavernVoice) does it:

```csharp
harmony.Patch(AccessTools.Method(typeof(VivoxManager), "Awake"),
    prefix: new HarmonyMethod(typeof(VivoxRemovalPatches), "DisableVivox"));

private static bool DisableVivox(VivoxManager __instance)
{
    __instance.enabled = false;
    return false;
}
```

The prefix disables the component and returns false, so the original `Awake` never runs and nothing later tries to log in to a service that no longer exists.

## The root blocker: Unity audio is disabled

This is the single fact that shapes every voice mod on this game, and it is verified.

The game's audio engine is Wwise, and the Unity project ships with "Disable Unity Audio" set. That one setting kills both halves of Unity's audio API:

- `UnityEngine.Microphone`: `Microphone.devices` is always empty, and the log says `Couldn't acquire device ID`.
- `UnityEngine.AudioSource`: positional playback produces nothing.

It is not a driver, a privacy setting or a device problem. The proof was a standalone .NET P/Invoke program on the same PC at the same time: it saw `waveInGetNumDevs` return 2 and `waveOutGetNumDevs` return 4 while Unity inside the game saw zero microphones.

The in-game test for "Unity audio is off" is `AudioSettings.outputSampleRate == 0`.

> **Trap: The microphone list is empty, but the mic works everywhere else**
>
> **Cause.** The game disables Unity audio because it uses Wwise. `Microphone.devices` and `AudioSource` are dead in this build, whatever hardware is attached.
>
> **Rule.** Capture with `winmm` `waveIn` on PC or AAudio on Quest, and play through Wwise's Audio Input source. Never use `UnityEngine.Microphone` to judge whether a player's mic works.
>
> **Check.** Call `waveInGetNumDevs` from a standalone program on the same machine. It returns the real device count while Unity reports zero.

Engine facts worth knowing before you touch Wwise:

- The PC game's Wwise is 2019.2.8 build 7432 (read from its `AkSoundEngine.dll`). A bank authored in 2019.2.15 loaded fine; both write soundbank version 135. If you rebuild a bank, match the game's Wwise as closely as you can.
- The game ships `SoundbanksInfo.xml`, which lists every Wwise name it uses. That is where you look up bus and event names.
- The game also ships `Plugins/x86_64/opus_egpv.dll` (a full native Opus encoder and decoder API) and `OVRLipSync.dll`. Neither has been probed: the Opus version is unknown and nobody has cross-decoded against it. Research only.
- There is no `AkRoom` or `AkEnvironment` in the scene dump.

> **Quest: Same blocker on the headset**
>
> The Quest build also runs Wwise with Unity audio off (read from the build). Wwise's `libAkSoundEngine.so` exports libopus 1.2.1 with an `_AK` suffix on each symbol, decoder only. That export turned out to be the way to decode voice on Quest without making Mono garbage, see [Microphone capture on Quest](#microphone-capture-on-quest) below.

## What this forces: capture and playback that work

Because Unity audio is gone, a voice mod on this game is built from two non-Unity pieces.

### Microphone capture on PC

Capture goes through raw `winmm`. The working shape:

- `waveInOpen` at 48 kHz, 16 bit, mono, with `CALLBACK_EVENT` (`0x00050000`), so the driver signals an event when a buffer fills.
- Four buffers of 20 ms (960 samples, 1920 bytes) queued with the driver.
- A background drain thread that waits with `WaitForSingleObject`, copies each finished buffer into a one second float ring and requeues it.
- Opus encoding of 20 ms frames on the main thread, then send.

Six 20 ms buffers cycled by a background thread into a one second ring also works. The event-driven four-buffer shape comes from [CircuitsVoiceChat](https://github.com/CircuitLord/CircuitsVoiceChat) and is the one [TavernVoice](https://github.com/Nyx12012/TavernVoice) uses.

`winmm` captures from the device you open, so a mod can offer a real microphone picker. The game's own settings picker (`MicrophoneEnumSettingAccess`) can be patched to list `winmm` devices, which is what [TavernVoice](https://github.com/Nyx12012/TavernVoice) does.

One thing is unknown: whether `winmm` capture works for players running the PC game under Proton or Wine. Nobody has tested it.

### Positional playback on PC

Two playback routes have been used.

**Hand-rolled `winmm` output (works, with limits).** One stereo 48 kHz `waveOut` stream with four 20 ms buffers, and a mixer thread that applied linear distance gain and a constant-power pan. The pan used `az = dot(horizontal(speaker - listener), head.right)`, `theta = (az + 1) * pi / 4`, left = `cos(theta)`, right = `sin(theta)`. It worked, but it could not tell front from back, had no HRTF, and played to the Windows default output device, which in VR is often not the device the game uses.

**Wwise Audio Input (the route in use).** A tiny soundbank holds an event whose source is a Wwise Audio Input. The mod feeds PCM into the game's own Wwise, so voice gets the game's real 3D spatialisation, the game's output device and the game's mix. The pieces:

1. A soundbank (the one in use is [ModAudio.bnk](https://github.com/CircuitLord/CircuitsVoiceChat), a 534-byte bank from [CircuitsVoiceChat](https://github.com/CircuitLord/CircuitsVoiceChat), MIT licensed) with events `Play_ModVoice` and `Play_ModStream` on an Audio Input source.
2. Load it from an embedded resource: pin the bytes with `GCHandle.Alloc(bytes, GCHandleType.Pinned)` and call `AkSoundEngine.LoadBankMemoryCopy(handle.AddrOfPinnedObject(), (uint)bytes.Length, out bankId)`. Do it only once `AkSoundEngine.IsInitialized()` is true, and retry every 5 s until it is, because the engine is not ready when mods initialise.
3. Per remote speaker, create a GameObject with an `AkGameObj` and parent it to that avatar's head, so position and rotation follow every frame.
4. Post `AkAudioInputManager.PostAudioInputEvent("Play_ModVoice", emitter, ProvideSamples, ProvideFormat)`. Wwise then pulls 48 kHz mono PCM (`AK_SPEAKER_SETUP_MONO`) from your callback on its audio thread.
5. Per-speaker gain through `AkSoundEngine.SetGameObjectOutputBusVolume`.

Because the emitter is an ordinary `AkGameObj`, the game's environment system treats it like any other sound. That has one useful consequence for caves, described under [Research that was never run](#research-that-was-never-run).

> **Trap: Everyone goes silent after death, the customizer or a cave teleporter**
>
> **Cause.** Those transitions rebuild the player rig. The `AkAudioListener` on "VR Head (ears)" is destroyed and a new one registers about 300 ms later (the default listener count goes 1, 0, 1). Wwise copies `AkAudioListener.DefaultListeners.ListenerList` into each emitter when it starts playing, so voices already playing stay bound to the dead listener. The cave teleporter rebuilds the rig without leaving the `Playing` state, so a state-machine trigger misses it. An instance-identity trigger and a stored-reference "bound before" guard (Unity's fake null) both failed.
>
> **Rule.** Watch the default listener set every frame. On a dip (empty, then non-empty), call `StopPlayingID`, destroy the emitter and post again. Guard "bound before" with a plain bool.
>
> **Check.** Log listener count and instance id on every change. Expect a rebind line and continuous audio through death, customizer and teleporter. All three were confirmed live.

> **Trap: One speaker is never audible for the whole session**
>
> **Cause.** `PostAudioInputEvent` returned 0 once (engine busy) and the emitter code returned early without retrying.
>
> **Rule.** Retry the post every 5 s. Run a watchdog on the PCM read counter (a 2 s stall while packets are arriving means the emitter is dead), reapply gain when the emitter is recreated, and feed silence and resync if decoding on the audio thread throws.
>
> **Check.** Count PCM callbacks per speaker in the log; a speaker with packets and no callbacks is the failure.

### Microphone capture on Quest

There is no `winmm` on Android. QuestVoice captures with AAudio through P/Invoke into `libaaudio.so` (`AAudio_createStreamBuilder`, `AAudioStream_read` and the rest): 48 kHz float mono, shared mode. It tries input presets in order, `PresetVoiceCommunication` (7), `PresetVoiceRecognition` (6), then `PresetGeneric` (1), so Android's echo canceller and noise suppressor attach to the stream's session id. A read thread copies frames into a 16-slot ring and nothing else.

Playback on Quest uses the same Wwise Audio Input route with the same bank: one emitter per speaker at the head, full volume to 2 m, fading to silence at 50 m. If the game's audio never asks for samples, it falls back to a stereo AAudio output stream with its own distance and pan (the "Playback" setting).

The game asks for microphone permission at the main menu. Horizon's own API mic mute makes the stream deliver only zeros, and only a headset restart clears it.

> **Quest: Threads on Quest must not make Mono garbage**
>
> Under the Quest loader, Mono and IL2CPP's Boehm collector share the thread-suspend signals. A Mono collection started from one of your threads while Boehm holds the world aborts the game with `Assertion at mono-threads-posix.c:175`. A voice mod runs three busy threads (mic, network, audio callback), so it hits this within minutes. The fix was to decode with Wwise's exported `opus_decode_AK`, allocate nothing on the decode path, have the mic thread only copy into a ring, and encode in the game's update. Details are in the case study (see `systems/proximity-voice.md`) and in IL2CPP rules (see `quest/il2cpp-rules.md`).

## Why in-game transport stutters

Getting audio in and out is half the problem. The other half is moving it between players without lag, and the obvious route (send voice over the game's own connection) has a structural flaw. This is verified on a local test server.

The game reads its KCP socket on the server's main thread (`ServerPacketReceiver.ReceivePackets` into `KcpServerWrapper.ProcessIncoming`). A voice relay inside the server also needs each player's `PlayerController.Head.position` to filter by range, and Unity only allows that on the main thread. So voice is forwarded only when the server frame loop runs. A 300 ms server hitch holds 300 ms of everyone's voice and then dumps it at once. The client side has the same coupling when it encodes in `OnUpdate` and receives on the main thread.

Moving voice to a new port or channel inside the same process does not help. kcp2k's only read seam, `KcpServer.ReceiveFrom`, runs inside the main-thread `TickIncoming`. A background thread with its own socket escapes the frame loop but still stops for Mono's stop-the-world garbage collector. Only a separate process is immune.

The measured gap: with the server main thread blocked for 2 s, the worst voice gap was 26 ms through a separate relay process and 2013 ms through the in-game path. The in-game path also jitters up to about 200 ms with no hitch at all.

## Every route that was tried

In order, with what happened.

### 1. A standalone UDP relay with its own client

The simplest full replacement for Vivox is a small UDP relay process beside the game server and a client DLL with embedded Concentus (a managed Opus codec), `winmm` capture and the hand-written `winmm` mixer described above. The client sends 20 ms Opus frames at 48 kHz mono together with its own position, and the relay filters by range and forwards the audio untouched. Verified live.

Two techniques from this design are worth reusing. Pick the audio backend at runtime: when `AudioSettings.outputSampleRate == 0`, Unity audio is off and only `winmm` will work. And for a one-person test, loop your own voice back as if from a fake speaker placed at `head + head.right * 4`, so you hear it positioned to your right.

The gaps of a design this minimal are the checklist for any voice client: packets decoded in arrival order (no reorder buffer, FEC or loss concealment), a fixed 80 ms prebuffer, a single-threshold voice detector, no gain control or limiter, encoding on the main thread without `Application.runInBackground` (so an alt-tab can stall sending), no per-player mute, and a relay that trusts the id and position each client claims, so both can be spoofed.

### 2. Discord proximity channels

The idea was a bot that watches player positions and moves nearby players into the same Discord voice channel. It was never built. Real positional voice inside the game made it pointless. Research only.

### 3. CircuitsVoiceChat

[CircuitsVoiceChat](https://github.com/CircuitLord/CircuitsVoiceChat) by CircuitLord (MIT, including its soundbank) is the mod that made proximity voice work on community servers. [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) shipped version 1.0.4 as an optional official mod. It sends Opus over the game's own KCP connection as message type 30, range-filters on the server at a hardcoded 50 m, and plays through Wwise Audio Input. Upstream releases end at 1.0.5; versions 1.0.6 to 1.0.8, builds of Shadow's public fork, fixed a run of field bugs. The design is on proximity voice (see `systems/proximity-voice.md`), and the lessons from those bugs are under traps for any voice mod (see `systems/proximity-voice.md`).

Its weakness is the one above: voice shares the game's main-thread network path, so it stutters with every server hitch.

### 4. Hardening a CVC-style client

VMan's unreleased hardening work on CVC suggested fixes that hold for any voice mod on the game connection: resync a speaker after a 1 s gap in forwarded voice, release a speaker's emitter while they have no avatar, guard every Wwise call with `AkSoundEngine.IsInitialized`, and keep relay checks lenient enough that a briefly stale position does not drop a speaker. The forward-gap resync and the relay leniency are in [TavernVoice](https://github.com/Nyx12012/TavernVoice).

### 5. A second socket inside the process

A second UDP socket and background thread on both ends, inside the game processes, can carry voice with the handshake riding on type 30 (so builds that do not know it ignore it) and a fallback to the game connection when the socket does not answer within a few seconds. Built, not run. It does not solve the stutter, because a thread inside the game server still stops for Mono garbage collection, which a separate process does not.

One compile trap from this route: `Socket` is ambiguous with `Alta.Networking.Socket`, so alias it.

### 6. A separate relay process

[TavernVoice](https://github.com/Nyx12012/TavernVoice) 2.0 keeps CVC's audio pipeline and moves forwarding into a small relay executable the server mod spawns beside the game server, on UDP 1759. Positions go to the relay four times a second over loopback; if the server freezes, positions go stale but voice keeps flowing. Clients that cannot reach the relay fall back to sending voice through the game connection. This is the current PC stack, and it is verified with real players over the internet. See Case study: proximity voice (see `systems/proximity-voice.md`).

### 7. Voice on Quest

QuestVoice brought proximity voice to the headset, first speaking CVC's type 30 format, then both CVC and the relay protocol, then mouth animation. Its CVC path is verified live on a headset; its relay path is built, not run on a headset. See the Quest half (see `systems/proximity-voice.md`) of the case study.

## Dead ends in short

> **Dead end: UnityEngine.Microphone and AudioSource**
>
> Dead because Unity audio is disabled in this build. Use `winmm` (PC) or AAudio (Quest) for capture and Wwise Audio Input for playback.

> **Dead end: Voice on the game's own connection as the main path**
>
> It couples voice to server frame time. Keep it only as a fallback for players who cannot reach a separate relay.

> **Dead end: Sharing the game's UDP port with kcp2k**
>
> kcp2k's only read seam is the main-thread `ReceiveFrom`. Rewriting its loop would break on any kcp2k update and still leave voice on the main thread.

> **Dead end: A relay thread inside the game server**
>
> It still stops for Mono's stop-the-world GC. A separate process is the only fix.

> **Dead end: Peer-to-peer voice**
>
> Rejected: it exposes player IP addresses to each other, runs into NAT trouble and gives the server no say over range.

> **Dead end: A separate relay the host must install and run**
>
> Rejected for the current design: the relay is embedded in the server mod and spawned by it, so a host installs nothing extra.

> **Dead end: A relay that trusts client-claimed id and position**
>
> Spoofable. A relay must bind sessions by a server-issued token and take positions only from the server.

> **Dead end: AkSoundEngine.StopAll as the cause of deafness on respawn**
>
> In the game it runs only at engine shutdown and on a debug key combination limited to editor and debug builds. The real cause is the listener rebuild above.

The speech side has its own dead ends (`System.Speech` inside Mono never loads; `UnityEngine.Windows.Speech` reports itself running and hears nothing); see Speech recognition input (see `systems/magic/incantation-and-voice.md`) and Client dead ends (see `traps/dead-ends/client.md`).

## Research that was never run

These are ideas with some groundwork. None has run in game.

**Cave reverb.** The game's `Init.bnk` has one aux bus, `Cave_Reverb` (id 3177428469, a RoomVerb), named by the `Caves` AtmosphereSet on every cave layer chunk, the three trials and the tutorial Domain. `AkGameObjEnvironmentData` sets each environment-aware `AkGameObj`'s sends once per chunk change (full strength, weaker in the outer 20 % of a chunk), so voice emitters are already eligible. The voice sound in `ModAudio.bnk` had "Use game-defined auxiliary sends" off. Turning it on is one byte: offset 445 changed from `0x00` to `0x02` (bank md5 `8663297b` becomes `a3b668d5`). Because the emitter sits on the speaker's head, the echo follows where the speaker stands. Research only.

**Other improvements.** Native noise suppression (RNNoise), VR settings with per-player volume and persistent mutes, speaking indicators with a loudness cap, muffling through walls, and voice channels or rooms where a party hears each other at any distance (a server setting, off by default). For muffling, the game already calls `SetObjectObstructionAndOcclusion` through `AkEmitterObstructionOcclusion`; whether its curves are set has not been probed. Also not probed: the native `opus_egpv.dll` and OVRLipSync without Unity audio. Research only.

## What is live

- PC: [TavernVoice](https://github.com/Nyx12012/TavernVoice) 2.0.3 is the current release and the recommended stack. It also accepts [CircuitsVoiceChat](https://github.com/CircuitLord/CircuitsVoiceChat) clients through a server bridge.
- PC, older servers: [CircuitsVoiceChat](https://github.com/CircuitLord/CircuitsVoiceChat) still runs on many servers; version 1.0.4 to 1.0.8 clients interoperate.
- Quest: QuestVoice 0.2.1, installed from the Download board; verified live on a headset against CVC servers.

More voice and measurement traps are collected in Measurement, voice and process (see `traps/measurement-and-voice.md`). Port numbers are in Network ports (see `reference/ports.md`).


---

# Case study: proximity voice

File: `systems/proximity-voice.md`

The voice system that works: architecture, ports, codec and launcher integration.

This is the working proximity voice for community servers: [TavernVoice](https://github.com/Nyx12012/TavernVoice) 2.0 on PC and QuestVoice on the headset, both built on the audio pipeline of [CircuitsVoiceChat](https://github.com/CircuitLord/CircuitsVoiceChat) (CVC) by CircuitLord. It covers the architecture, the relay and its wire, the codec and jitter settings, positional playback, the Quest half, the launcher and server install, and what was hard. Why voice needs a mod at all, and why Unity's own audio API is useless in this game, is on Voice and audio (see `systems/voice-and-audio.md`). Read that first if you have not.

## What it does

Players within 50 m hear each other in 3D through the game's own audio engine. The server starts a small relay program beside the game server, so voice keeps flowing when the server hitches. Players who cannot reach the relay port still talk through the game connection, with the old lag. On top of that: microphone icons on name boards (speaking, muted, no mic), a customization anchor so a player in the character hut can still be heard where they stood, the native settings mic picker and wrist mute, moderator mute, mouth animation, server console commands, and a bridge so players still running CVC are heard.

Status: [TavernVoice](https://github.com/Nyx12012/TavernVoice) 2.0.3 is a public release. It was verified on a local test server and verified live in two sessions with two real players over the internet. Not tested in those sessions: a CVC player and a [TavernVoice](https://github.com/Nyx12012/TavernVoice) player together on real PCs. Field logs from a community server show the bridge working.

## The earlier mod: CircuitsVoiceChat

CVC is MIT licensed, including its soundbank, and the same DLL runs on client and server (a headless check picks the half). It needs [MelonLoader](https://github.com/LavaGang/MelonLoader), `CircuitsVoiceChat.dll` in `Mods` and `Concentus.dll` (a managed Opus codec) in `UserLibs`. It is still the best on-record picture of a mature voice stack on this game, and most of its pipeline lives on in [TavernVoice](https://github.com/Nyx12012/TavernVoice).

**Transport.** The game's own KCP connection, no extra port. On the client, a Harmony postfix on `ConnectToServerUtility.SetupConnectionToServer` registers a handler for message type 30 and sends on the fastest existing unreliable channel from `GlobalSettings<NetworkingSettings>.Instance.Channels` (it throws if that channel's interval is over 30 ms). After each send, `ChannelFlush` reads the private field `Connection.packetManagerMap` and calls `OutgoingPacketManager.SendAll`, so channel batching does not hold voice back:

```csharp
private static readonly AccessTools.FieldRef<Connection, Dictionary<ConnectionChannel, OutgoingPacketManager>> ManagerMap =
    AccessTools.FieldRefAccess<Connection, Dictionary<ConnectionChannel, OutgoingPacketManager>>("packetManagerMap");

internal static void Flush(Connection connection, ConnectionChannel channel)
{
    if (connection == null || !connection.IsApproved)
        return;
    if (ManagerMap(connection).TryGetValue(channel, out OutgoingPacketManager manager))
        manager.SendAll();
}
```

This is [TavernVoice](https://github.com/Nyx12012/TavernVoice)'s copy, which builds with current C#. On a C# 5 build, declare `manager` before the `TryGetValue` call.

On the server, a postfix on `ServerHandler.ConnectionCreated` starts the in-process relay.

**Wire (type 30).** Client to server: `Talkspurt u16, Seq u16, length (0..512), Opus`. Server to client prepends a 32-bit `SenderId`. Packing uses `Alta.Serialization` (`SerializeIntegerBits`, `SerializeInteger`, `AlignAndSerializeBytes`). There is no position on the wire: the server relay range-filters on its own head positions, hardcoded to 50 m (`sqrMagnitude` 2500).

**Limits.** Per connection, a token bucket with burst 55 and refill 50 per second (one packet per 20 ms frame), plus talkspurt and sequence checks: a new talkspurt must be newer and start at sequence below 25, and inside a talkspurt the sequence must advance by 1 to 50.

**Trust.** The relay stamps the sender id, and it must take that id from the login, `connection.UserInfo.Identifier`, never from an identity the player object reports. A server should also run a join guard set to refuse (for example the join guard of [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials), `joinguard_mode=refuse`), because stock [TavernLib](https://github.com/ModdingTavern/TavernLib) does not check that a join's id belongs to its token. See Players, connections and identity (see `server/players-and-identity.md`) and Server trust (see `hosting/server-trust.md`). On [TavernLib](https://github.com/ModdingTavern/TavernLib) servers, ids are real and distinct, so two players never share one.

**Diagnostics.** An F5 settings window (mic, volume, status), per-remote debug lines, and command-line switches `/voip_test_sender`, `/voip_test_receiver`, `/voip_test_range` and `/voip_test_expect_sender <id>`. In test mode the release DLL sends a tone through the real send path, and a receiver launched with `/voip_test_receiver /voip_test_expect_sender <id>` logs `VOIP_TEST DECODE_OK` when it decodes it.

## Traps for any voice mod on this game

CVC 1.0.4 to 1.0.8 share one wire and mix freely. The traps below were met in the field, and each applies to any voice mod on this game.

> **Trap: A player who restarts the game is silent to everyone who stayed**
>
> **Cause.** Per-speaker state was keyed by the permanent `UserInfo.Identifier`, never removed on leave, and any talkspurt not newer than the stored watermark was dropped. A fresh process restarts its counters at 0, and wrap-safe `short` arithmetic makes every new packet look old. Later joiners heard the player fine, and a soft relog worked, which hid the cause.
>
> **Rule.** Drop per-speaker state when the player leaves, or accept a backward jump as a restart (sequence below 25 and either a jump back of more than 16 talkspurts or a receive gap over 10 s), on the receiver and on the relay.
>
> **Check.** Feed talkspurt 10000 after a watermark of 40001 and assert it is accepted.

> **Trap: Dropped audio and Message Handler VoiceChat errors in the server log**
>
> **Cause.** `DummyPlayerController.Head` throws `NotImplementedException` and `CharacterDummyController.Head` is null. The `?.` operator does not catch a destroyed Unity object. One exception aborted the `foreach` over recipients, robbing everyone after it in the list. The game's dispatcher catches handler exceptions per message, so the symptom is packet loss, never a crash.
>
> **Rule.** Null-check heads, wrap each recipient in its own try/catch, and use `TryGetValue` for per-player state.
>
> **Check.** Join with a dummy or mid-transition player present and confirm no handler errors.

> **Trap: After a server restart the log fills with unauthenticated KCP lines**
>
> **Cause.** A hard server death sends no close. The client's `Connection` stays approved for minutes and keeps transmitting, and kcp2k's `OnError` is unset, so every packet logs `KCP: received unreliable message while not authenticated. Disconnecting the connection` (1,400 to 2,400 lines in about two minutes). Vanilla movement sync produces the same rate.
>
> **Rule.** Gate transmit on liveness. Stamp the last inbound packet from a Harmony hook on `Connection.ReceivePacket(int, ArraySegment<byte>)` and suspend capture after about 6 s of server silence, discarding captured audio while the capture device keeps running and the talkspurt resets. Never stop the device. A server can also wire kcp2k's `OnError` to a rate-limited logger.
>
> **Check.** Kill the server mid-session and count lines. This gate is built, not run: the kill test has not been done.

The others: deafness after death, the customizer or a cave teleporter (the listener rebuild, see Voice and audio (see `systems/voice-and-audio.md`)); one failed `PostAudioInputEvent` silencing a speaker for the session; saved mutes that never load (`JsonUtility` cannot round-trip a bare `List<int>`, wrap it in a serializable class); and one leaked idle Wwise voice per departed speaker (cosmetic). Setting `Application.runInBackground = true` and applying a Windows socket fix on the server are deliberate in a voice mod, not bugs.

> **Trap: Voice breaks after a launcher update**
>
> **Cause.** Older launcher kits applied their `Patch\` folder wholesale, so a hand-placed `CircuitsVoiceChat.dll` beside a versioned `CircuitsVoiceChat-v1.0.x.dll` both loaded and both registered type 30.
>
> **Rule.** One voice DLL in `Mods`. [TavernVoice](https://github.com/Nyx12012/TavernVoice) refuses to start when CVC is loaded.
>
> **Check.** List `Mods\CircuitsVoiceChat*.dll`; there must be at most one, and none beside [TavernVoice](https://github.com/Nyx12012/TavernVoice).

A distribution lesson: when an installer downloads a mod from one place and the fixed builds are published in another, the fixes reach only the players whose download failed and who fell back to a bundled copy. A fix reaches players only through the channel their installer actually downloads from.

## Architecture of TavernVoice 2.0

```
client  --UDP 1759-->  relay (TavernVoiceRelay.exe)  --UDP 1759-->  client
                          ^  loopback: roster, positions
                          |
                    server mod (game server)
```

The server mod is the same DLL as the client mod. It spawns the relay beside the game server, hands each joining player a voice token over the game connection (message type 36), tells the relay the roster of tokens, and feeds it head positions four times a second over loopback. The relay never decodes audio: it forwards Opus datagrams to every bound player in range. If the server freezes, positions go stale but voice keeps flowing. A client that cannot reach the relay sends voice through the game connection on type 36 instead, which is CVC's behaviour and stalls with the server.

Why a separate process: the game reads its network socket and player positions on the main thread, and any thread inside the server still stops for Mono's garbage collector. On a local test server, a 2 s server main-thread block gave a worst gap of 26 ms on the relay path versus 2013 ms on the in-game path. The reasoning is on Voice and audio (see `systems/voice-and-audio.md`).

### The server half

**Am I the server?** The server half runs only when `/start_server` is on the command line (`ServerVoice.IsServerProcess`, from `Environment.GetCommandLineArgs()`). The mod subscribes to `ServerHandler.Initialized` (a public static `Action<ServerHandler>`) and also checks `ServerHandler.Current`, but neither is enough on its own.

> **Trap: A server mod starts its server half on a player's PC**
>
> **Cause.** `IsDummyLocalServer` is false when `Initialized` fires for the main menu's dummy server and for solo Local Test, and the launcher's "show game" option drops `-batchmode`, so `IsHeadless` is false on a real server. A joining client gets no `Initialized` at all.
>
> **Rule.** Gate the server half on `/start_server` in the command line. Inside `Initialized`, read nothing you do not need: `ServerHandler.CurrentServerId` throws a null reference from its getter there.
>
> **Check.** Start the menu, solo and a "show game" server; the relay must start only in the last.

**Starting the relay.** The relay exe is an embedded resource. The mod writes it to `UserData/TavernVoice/` as `TavernVoiceRelay-<hash8>.exe`, rewriting it only when the hash differs, because a running exe cannot be overwritten. Paths come from `MelonEnvironment.UserDataDirectory`, never `Application.dataPath`. It starts with:

```
--port 1759 --parent <server pid> --key <16 random bytes, hex> --range 50 --tap <loopback control port>
```

No shell and no window. A supervisor thread reads stdout into the mod's log with a `[relay]` prefix (stderr goes in as warnings) until the relay exits, then reads the exit code. Exit code 3 means a newer relay replaced this one (do not respawn); any other exit respawns with backoff 1, 2, 4 and so on up to 60 s, reset to 1 s after a run that lasted over a minute. The relay exe's own `--port` default is still 1770; the mod always passes the port.

**Sessions.** On `ServerHandler.PlayerJoined` the server makes a 16-byte token and a 32-bit tag (crypto RNG, tags kept below 2^31) and sends them as a Session message on the fast unreliable channel. A client with no session 2 s after approval sends SessionRequest, then every 2 s. On `PlayerLeft` the entry is dropped. The full roster goes to the relay on every change and every 5 s. A second connection claiming the same user id gets no session. The identity stamped is the login, `connection.UserInfo.Identifier`.

> **Trap: A handshake sent at join arrives eight seconds late**
>
> **Cause.** The reliable channel carries the world download, and a reliable message sent at join waits behind it.
>
> **Rule.** Send join-time handshakes on the fast unreliable channel and have the client retry every 2 s.
>
> **Check.** Log the time from approval to Session; on a local test server it was under 2 s.

**Positions.** Every 250 ms (`PositionRateHz` 4, range 1 to 20), collected on the main thread with CVC's guards: `DummyPlayerController.Head` throws, `CharacterDummyController.Head` is null, and one bad player must not stop the loop.

**Customization anchor.** A server prefix on `PlayingToCustomizationTransition.TransitionToDestinationState` (it runs on the server after the hut's `FromPlayingToCustomization` request and then destroys the player's controller) stores the head position as that player's voice position until `StateManager.CurrentStateType` leaves `Customization`, or for 15 s (`AnchorGiveUpSeconds`) if the state never reaches `Customization`. `FirstJoinToCustomizationTransition` is deliberately left alone, so a first join stays silent. Other clients place that voice at the anchor. The anchored client shifts all its emitters by (own head minus anchor) and may keep sending while its controller is a `CustomizationPlayerController`.

**Console module.** `tavernvoice`, declared with `[Module("tavernvoice")]` and collected with `CommandService.CommandCollection.Collect(asm)` the way [TavernLib](https://github.com/ModdingTavern/TavernLib) does it (see Modules and console commands (see `server/modules-and-commands.md`)). The bare name prints status (`[Command(null)]` plus `[Alias("status")]`).

| Command | Effect |
|---|---|
| `tavernvoice` | Status: relay, sessions, path per player |
| `tavernvoice range <1..1000>` | Hearing range in metres; sent live to the relay as a RANGE datagram |
| `tavernvoice relay on\|off` | Off sends QUIT, kills after 2 s and resends Sessions with port 0; on resends the real port. Clients switch without rejoining |
| `tavernvoice fallback on\|off` | The in-game type 36 path |
| `tavernvoice cvc on\|off` | The bridge for CVC clients |
| `tavernvoice rate <1..20>` | Position updates per second |

Each command saves to MelonPreferences.

**CVC bridge (2.0.3).** The server also handles type 30. A connection that sends it is treated as a CVC session on the in-game path: its voice goes through the in-game relay, and relay voice for it arrives through the tap and is sent back as type 30 in CVC's server format (no Status). Sending type 36 voice, Mode or State ends that. With the bridge off, type 30 is dropped silently instead of logging "Unsupported message type". The bridge is one way: a [TavernVoice](https://github.com/Nyx12012/TavernVoice) client on a CVC-only server has no voice.

### The relay

Written in Go (`relay/` in the repository), built as a static Windows exe with `GOOS=windows GOARCH=amd64 CGO_ENABLED=0 go build -trimpath -ldflags "-s -w"`, about 2 MB, Go 1.22 or newer. The build is reproducible with `-trimpath`. It runs natively on Windows and under Wine on Linux (the dedicated server is a Windows program, so a Linux host always means Wine).

- One UDP socket on `0.0.0.0:<port>`. Control datagrams are accepted only from 127.0.0.1 and only with the 16-byte key from the command line.
- State: token to (sender id, tag), bound endpoint to sender id, sender id to last position. Positions persist through server freezes; a POS datagram updates only the players it lists; a NaN position hears nothing; a sender with no position yet reaches nobody.
- Forwarding: a voice datagram from a bound endpoint with the right tag goes to every other bound endpoint within range of the sender, stamped with the sender id.
- Limits: the token bucket and talkspurt state belong to the session (the token), not the endpoint, with CVC's 55 burst and 50 per second. Payloads over 512 bytes are dropped. A reply is never larger than the datagram it answers, so the relay cannot be used for amplification. UNKNOWN goes to an endpoint at most once per 5 s, with at most 4096 endpoints tracked for 5 s each. Malformed datagrams get no reply. HELLO is not rate limited because its reply is smaller. Logging goes through a 256-line buffer that drops lines rather than block, with repeated lines limited to one per 10 s per kind plus a summary each minute.
- Lifecycle: bind; if the port is taken, send QUIT to loopback and retry the bind every 250 ms for 5 s. It also watches its parent process (waits on it, and polls every 2 s). It never times out on a quiet server, because a quiet server is exactly the hitch case.

| Exit code | Meaning |
|---|---|
| 0 | Parent gone |
| 1 | Bad arguments, or the socket closed under it |
| 2 | Port held by some other program |
| 3 | Replaced by a newer relay (QUIT: no key, loopback only, exactly 2 bytes) |

> **Trap: The relay fails to bind under Wine with winapi error #10045**
>
> **Cause.** Go's `net` package calls `WSAIoctl(SIO_UDP_CONNRESET)` on Windows UDP sockets, and since Go 1.24 also `SIO_UDP_NETRESET`, and treats failure as fatal. Wine refuses both.
>
> **Rule.** Use raw Winsock for the relay socket (`socket`, `bind`, `WSARecvFrom`, `WSASendTo`, `SO_RCVTIMEO`), try both ioctls and ignore their result. That is `relay/sock_windows.go`.
>
> **Check.** Bind and answer a HELLO under Wine. Mono's `Process.Start` with redirected stdout, and `OpenProcess`, `WaitForSingleObject` and `GetExitCodeProcess`, all work under Wine.

The relay has 32 Go tests: wire round trips, range at 49.9 and 50.1 m, the bucket, the talkspurt rules, handover over real sockets, the parent watchdog with a real child, the reply-size rule plus fuzzing, and NAT rebinding. The race detector has not been run.

The game server itself gets the same Windows socket fix CVC applied: a postfix on kcp2k's `KcpServer.Start` calls `Socket.IOControl(unchecked((int)0x9800000C), new byte[4], null)` (`SIO_UDP_CONNRESET`) on the server socket, Windows only, which stops `WSAECONNRESET` spam when a client vanishes.

### Wire version 2

Relay datagrams are little-endian. Byte 0 is the wire version (2), byte 1 the type, then the body.

| Type | Direction | Body |
|---|---|---|
| 1 HELLO | client to relay | token[16] |
| 2 BOUND | relay to client | senderId i32 |
| 3 UNKNOWN | relay to client | none |
| 4 VOICE | client to relay | tag u32, talkspurt u16, seq u16, len u16, opus[len, up to 512] |
| 5 VOICE | relay to client | senderId i32, talkspurt u16, seq u16, len u16, opus[len] |
| 6 BYE | client to relay | tag u32 |
| 16 ROSTER | server mod to relay, loopback | key[16], count u16, {token[16], tag u32, senderId i32} per entry |
| 17 POS | loopback | key[16], count u16, {senderId i32, x f32, y f32, z f32} per entry |
| 18 QUIT | relay to relay, or server mod to relay, loopback | none |
| 19 TAPLIST | loopback | key[16], count u16, {senderId i32}: who is on the in-game fallback |
| 20 TAP | relay to server mod, loopback (`--tap <port>`) | key[16], senderId i32, talkspurt u16, seq u16, len u16, opus: a copy for fallback players in range |
| 21 RANGE | loopback | key[16], count u16 = 1, range f32 (positive, finite metres) |

Message type 36 on the game connection starts with a subtype byte:

| Subtype | Direction | Body |
|---|---|---|
| 0 Session | server to client | wire version, relay port u16, token[16], tag u32, senderId i32 |
| 1 SessionRequest | client to server | none |
| 2 VoiceUp | client to server | talkspurt, seq, len, opus |
| 3 VoiceDown | server to client | senderId, talkspurt, seq, len, opus |
| 4 Mode | client to server | 1 on the in-game fallback, 0 on the relay (feeds TAPLIST) |
| 5 State | client to server, reliable | flags u8: 1 muted, 2 no mic |
| 6 Status | server to client, reliable | whole list on every change: count u16, {senderId i32, flags u8 (4 = anchored), anchor x y z f32 when anchored} |

Type 36 needs [TavernLib](https://github.com/ModdingTavern/TavernLib)'s 8-bit message type patch: the mod's `MessageTypes.Wide` check confirms the game's `MessageProcessor.ProcessSingleMessageFromData` and `OutgoingPacketManager.StartSerialize` are patched. Without it the server hands out no sessions and starts no relay, the client stays off, and one log line on each side says so. See Custom network messages (see `server/custom-messages.md`) and Message number registry (see `reference/message-numbers.md`).

Voice is plain Opus on the wire. The token stops impersonation and position-based eavesdropping; it does not stop someone sniffing traffic on the path.

### Client connection states

- **Idle.** No approved game connection: nothing sent, socket closed.
- **Joining.** Session received; HELLO every 1 s. BOUND within 3 s (`JoinTimeout`) goes to Relay, otherwise Fallback.
- **Relay.** HELLO each second doubles as keepalive and keeps the NAT mapping open. No relay traffic for 3 s (`SilenceTimeout`) goes to Fallback.
- **Fallback.** Voice goes in-game over type 36. The relay is probed with HELLO at 1, 2, 4, 8 and 16 s, then every 30 s, each plus or minus 20 % random. Voice is never sent to a relay that has not answered. BOUND switches back and resets the backoff.

Losing the game connection (`Disconnected`, `GameReload`, or 6 s of server silence) goes straight to Idle. UNKNOWN from the relay triggers another HELLO; if it persists for 5 s (`UnknownPatience`), the client sends SessionRequest at most once per 5 s. NAT rebinding works the same way: a voice packet from an unbound endpoint draws UNKNOWN, and the HELLO that follows rebinds by token. A new talkspurt starts on every path switch and after rebinding, because a stream may only start near sequence 0. Duplicate frames arriving on both paths are dropped in the reorder buffer.

## The audio pipeline

**Capture (PC).** `winmm` `waveIn` at 48 kHz, 16 bit, mono, four 20 ms buffers, an event-driven drain thread (`CALLBACK_EVENT` `0x00050000` plus `WaitForSingleObject`), a one second float ring, and encoding in `Update`. In 2.0, capture is created on the first server connection rather than behind a headless check, so a "show game" server never opens a microphone.

**Encoder (Concentus).**

| Setting | Value |
|---|---|
| Application | `OPUS_APPLICATION_VOIP` |
| Bitrate | 24000, VBR |
| Complexity | 5 |
| `UseInbandFEC` | true |
| `PacketLossPercent` | 10 |
| DTX | off |
| Frame | 20 ms, 960 samples at 48 kHz mono |

Voice detection has hysteresis: open at RMS 0.012 or more, close below 0.008, hang over for 20 frames (400 ms). A reopen starts a new talkspurt. Gain control targets RMS 0.3 with gain from 1 to 16 and asymmetric smoothing (rise 0.05, fall 0.3 per frame), computed only while RMS is at or above the open threshold. A peak limiter follows, ceiling 0.98, release 0.00026 per sample.

**Receive (`RemoteVoice`).** A reorder buffer keyed by sequence, capped at 64 packets. An adaptive jitter target starts at 60 ms and is clamped between 40 ms (two frames) and 240 ms: plus 20 ms on a late packet (at most once a second), minus 20 ms after 10 s without one, and drop from the front when the buffer has exceeded target plus 40 ms for 1.5 s. Opus FEC recovers a single loss (expected packet missing but the next present: decode the next one with `decode_fec`). Loss concealment, `decoder.Decode(null)`, covers up to three consecutive frames. Sequence maths is wrap-safe, `(short)(a - b)`. Decoding happens on demand inside the Wwise pull callback. In 2.0, packets from the relay are received on a background thread: each one goes straight into its sender's `RemoteVoice`, which is created on that thread at the sender's first packet. The Unity emitter is built later, in `Update`. Sending stays in `Update`.

**Late packets and gaps.** The relay and the in-game relay keep a 64-frame seen bitmap. A packet up to 12 frames (240 ms, the receiver's largest jitter target) behind the newest passes once; a repeat does not. A forward jump now resyncs instead of being refused: CVC refused an advance over 50 frames, which muted the rest of a sentence after a 1 s network gap. Duplicates and older packets are still refused. The C# `SpurtCheck.cs` and the Go `validate.go` implement the same rules. `tests/RulesTest` checks the C# side with cases taken from the Go test `TestSequenceRules`. The wrap-safe compare is `short back = (short)(spurt - talkspurt);` and `int advance = (ushort)(seq - sequence);`.

**Playback.** Wwise Audio Input, as described on Voice and audio (see `systems/voice-and-audio.md`): the embedded `ModAudio.bnk`, one `AkGameObj` emitter per remote speaker placed at their head or anchor on every update, `AkAudioInputManager.PostAudioInputEvent("Play_ModVoice", ...)`, 48 kHz mono. Gain 0 to 4 via `AkSoundEngine.SetGameObjectOutputBusVolume`. Gain and mic choice persist in PlayerPrefs under CVC's keys (`CircuitsVoiceChat.OutputGain2`, `CircuitsVoiceChat.MicrophoneDevice`), kept so a player's settings carry over. The result is real 3D with HRTF, on the game's own output device.

**Game integration.** `InterfaceResolver.SetInstanceOverride<IVoiceChat>(ReplacementVoiceChat)` gives the game a voice object with a native per-player mute list and an audible scope (everyone, friends via `FriendshipManager.IsFriendsWith`, or none). The Vivox and microphone patches are listed on Voice and audio (see `systems/voice-and-audio.md`). `MouthAnimationPatch` prefixes `VoiceChatMouthController.LateUpdate` to drive the mouth layer weight and shape from decoded RMS. The mute list persistence bug from CVC is fixed. F5 opens the settings window (`VoiceSettingsGui`).

**Name icons.** A postfix on `NameBoard.Setup` (the `ShowNames` board, 20 m, controlled by `GameSettings.PlayerNamesToggle`). The meshes `microphoneToggle_emblem_body` and `microphoneToggle_emblem_slash` come from `MicMuteQuickAccessAction`'s private `prefab`. Green and pulsing while speaking (a stream from that player arrived in the last 0.3 s and they are audible to you), white with a red slash when muted, grey with an orange slash when they have no mic (capture failed to start).

> **Trap: Name icons come out cyan, or sit in the wrong place**
>
> **Cause.** Icons tinted through `_Color` on the game's "Township Tale/Cheap/SimpleStandard" material came out cyan, so the tint cannot be relied on there. Name board text is fitted (`bestFitToWidth`), so its unscaled line width is wrong.
>
> **Rule.** Use `Shader.Find("Unlit/Color")`. Place the icon with `CurrentLineWidthScaled` and `CurrentCenter` in the text's local space, never `CurrentLineWidth`. This was the 2.0.1 fix.
>
> **Check.** Look at a long and a short name in game; the icon should sit just past the end of each.

## Config and port

MelonPreferences category `TavernVoice`:

| Key | Default | Notes |
|---|---|---|
| `RelayPort` | 1759 | A saved 1770 is rewritten to 1759 at load |
| `RelayEnabled` | true | |
| `RangeMeters` | 50 | |
| `PositionRateHz` | 4 | 1 to 20 |
| `InGameFallback` | true | |
| `CvcBridge` | true | |
| `ForceInGame` | false | Client, test only |

Clients take the relay port from the Session message, so a host who changes the port costs players nothing.

The port is 1759/udp since 2.0.2 (1770 before). It is free because in the game 1759 appears only as `ServerRemoteConsole.ServerLoggingPort`, a TCP port reported to Alta's retired API, and the relay is UDP. The neighbours: 1757 game, 1758 the game's TCP console constant, 1760 [TavernLib](https://github.com/ModdingTavern/TavernLib)'s websocket console (TCP), 1761 and 1762 TCP. The launcher's server guide already forwards TCP and UDP 1757 to 1762, so home hosts need no new rule. A rented server needs one firewall rule (for example `ufw allow 1759/udp`, plus the container port mapping if the server runs in one). On Windows the firewall prompts once for `TavernVoiceRelay.exe`, and an unanswered prompt means blocked, in which case clients use the fallback. All ports are listed in Network ports (see `reference/ports.md`).

## Packaging

Two files:

- `Mods/TavernVoice.dll`
- `UserLibs/Concentus.dll`: CVC's exact build (sha256 prefix `b536a1e8`, 325,120 bytes, NuGet 1.1.7, assembly version 1.1.6.0). Libraries stay out of `Mods/` so other mods can share them and anyone can see the version.

The relay exe and `ModAudio.bnk` are embedded resources. The DLL keeps its earlier file name so it overwrites leftovers; a client on an older wire version gets nothing.

At startup the mod refuses to run if a melon named "[Circuit's Voice Chat](https://github.com/CircuitLord/CircuitsVoiceChat)" or an assembly `CircuitsVoiceChat` is loaded. Two voice mods in one process would both register type 30, both kill Vivox, both override `IVoiceChat` and both post `Play_ModVoice`.

A missing Concentus never crashes the game:

```csharp
[MethodImpl(MethodImplOptions.NoInlining)]
private static string ReadConcentusVersion()
    => typeof(Concentus.Structs.OpusDecoder).Assembly.GetName().Version.ToString();
```

The caller wraps the call in try/catch for `FileNotFoundException`, `FileLoadException` and `TypeLoadException` and logs one line ("Concentus.dll is missing from UserLibs"), then stays off. The load failure is raised where the `NoInlining` method is called, not inside it, which is why the type reference must live in its own method.

> **Note: Why Concentus is in UserLibs**
>
> Embedding Concentus as a resource and loading it through an `AssemblyResolve` hook also works and keeps a mod to one file. Shipped in `UserLibs` instead, so [MelonLoader](https://github.com/LavaGang/MelonLoader) loads it before any mod and other mods can share it. If you do use `AssemblyResolve`, the method that installs the hook must not itself touch a type from the assembly it resolves: the JIT resolves that type before the hook exists.

The build is an SDK-style project targeting net472 with current C#, not the net35 C# 5 build most server mods here use (see Build environment for PC mods (see `setup/pc-environment.md`)). `build.ps1 [-Zip]` runs the Go tests, a style check for the public repository and the build. Zip entries must use forward slashes; PowerShell 5.1's `Compress-Archive` writes backslashes. See Packaging and releasing a mod (see `setup/packaging-and-release.md`).

| Version | Built | Change | DLL | Zip |
|---|---|---|---|---|
| 2.0.0 | 2026-10-31 | First release | `d244792d` | `15758d14` |
| 2.0.1 | 2026-10-31 | Name icon placement fix | `9debd8b1` | `e0cb165e` |
| 2.0.2 | 2026-10-31 | Relay moved to UDP 1759 | `3f6ff028` | `6eb39637` |
| 2.0.3 | 2026-11-05 | Server bridge for CVC clients | `3222de0c` | `f2f76228` |

Dates are build dates; 2.0.0 and 2.0.1 were also published on 2026-10-31. Hashes are sha256 prefixes of the DLL and of the release zip. The relay exe (`93f659c5`) is byte-identical in 2.0.1 and 2.0.2.

## Launcher and server install

The change in [TavernLauncher](https://github.com/ModdingTavern/TavernLauncher) that replaces CVC with [TavernVoice](https://github.com/Nyx12012/TavernVoice) in the Mods window is merged on the 1.8.6 branch of the public repository and is not yet in a release. It installs [TavernVoice](https://github.com/Nyx12012/TavernVoice) the way it installs [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials): the latest release, or else the bundled `Patch/` pair, as two files (`TavernVoice.dll` to `Mods/`, `Concentus.dll` to `UserLibs/`). Details:

- `UserLibs/Concentus.dll` is overwritten only when it is CVC's copy (sha256 `b536a1e8...`) or one [TavernVoice](https://github.com/Nyx12012/TavernVoice) installed (the hash is kept in the launcher's mods meta file).
- Installing deletes every `Mods/CircuitsVoiceChat*.dll`. A leftover CVC shows as a new `replace` state ("Replaces [CircuitsVoiceChat](https://github.com/CircuitLord/CircuitsVoiceChat), which is no longer maintained."). A hand-copied DLL or a missing Concentus shows `outdated`.
- A locked CVC DLL stops the install before anything is written. A release zip missing either DLL is refused.

One launcher trap: run from source, the launcher's `_app_dir()` is `tavern_shared\`, so bundled fallbacks are looked up in `tavern_shared\Patch\`. See TavernLauncher and TavernKeeper (see `launcher/launcher-overview.md`).

A scripted server install should do the same: pin the [TavernVoice](https://github.com/Nyx12012/TavernVoice) version and the sha256 of its zip, verify the zip before touching the game folder, install both DLLs, remove every `Mods/CircuitsVoiceChat*.dll` case-insensitively, and open 1759/udp. A pinned hash that does not match the release asset stops the install, so check the asset hash before pinning. When extracting, pick zip entries by exact name: `unzip`'s `*` matching across `/` differs between builds.

Who hears whom during a switch: a CVC client on a [TavernVoice](https://github.com/Nyx12012/TavernVoice) 2.0.3 server is heard through the bridge; a [TavernVoice](https://github.com/Nyx12012/TavernVoice) client on a CVC-only server has no voice.

## The Quest half

QuestVoice is a catalog mod, not part of the APK, loaded by [LemonLoader](https://github.com/LemonLoader/MelonLoader) and delivered through the Quest mods board (see `quest/mods-board.md`). 0.1.x spoke CVC on type 30; 0.2.0 added [TavernVoice](https://github.com/Nyx12012/TavernVoice) wire 2 beside it ("dual stack"); 0.2.1 added mouth animation.

**Picking a stack on each join.** SessionRequest at +0.5 s, then every 2 s, at most five times. A Session means [TavernVoice](https://github.com/Nyx12012/TavernVoice); type 30 voice arriving, or 10 s of silence, means CVC. A late Session still moves it over, and on CVC by silence it asks again every 30 s. It does not transmit while undecided (up to 10 s). On a Quest build that cannot carry type 36, QuestVoice stays on CVC.

**Capture and playback.** AAudio capture and Wwise playback, as described on Voice and audio (see `systems/voice-and-audio.md`). Falloff is full to 2 m and silent at 50 m (`Falloff.Full = 2`, `Range = 50`). Jitter constants are CVC's.

**Core.** A part with no game types, so a PC check program runs it: CVC's protocol, Opus settings, voice detection, gain control, limiter and jitter buffer; a clock-seeded `TalkspurtCounter` (400 ms ticks, so a restarted sender still reads as newer to old 1.0.4 and 1.0.5 listeners); [TavernVoice](https://github.com/Nyx12012/TavernVoice)'s wire and `RelayPath` rules (`JoinTimeout` 3, `SilenceTimeout` 3, `UnknownPatience` 5, `HitchAllowance` 0.5, `HelloEvery` 1, `LastProbeEvery` 30) with a polled .NET `Socket` relay path; and an `EchoGate`. When the player is not on headphones and remote voice is playing, the echo gate returns a factor of 3 (`ThresholdFactor`) that the encoder multiplies into both the open and the close threshold of the local voice detection, unless the local signal is at least half the remote level (`DominanceRatio` 0.5); remote voice below `RemoteFloor` 0.01 is ignored and the remote level decays over `HoldSeconds` 0.25. This keeps the headset's own speakers from opening the mic.

Settings live on the main menu Mods board under "Voice chat": on or off, microphone, volume, mic sensitivity, headphones, playback.

**Mouths and icons.** The game's `VoiceChatMouthController` reads only Vivox's `player.Voice`. QuestVoice finds that controller while a remote player talks, disables it and drives its animator with the PC formula, rather than hooking `LateUpdate`, so silent players cost nothing. Name icons use a `NameBoard.Setup` postfix refreshed from the mod's late update (no injected MonoBehaviour), with the shader chain `Unlit/Color`, `Sprites/Default`, `UI/Default` (all in the OBB). `ConvertLinearScale` differs only in z on Android, and text renders queued there, so icons are placed every frame.

### What crashed, and the rules it produced

These apply to any Quest mod.

> **Trap: The game exits on the first voice packet**
>
> **Cause.** 0.1.1 created a per-speaker IL2CPP delegate inside the game's type 30 handler, and native `exit()` followed.
>
> **Rule.** Create one static delegate. Have the network handler only queue.
>
> **Check.** Receive voice from several speakers in a row without a crash.

> **Trap: The game dies 13 to 56 seconds after every join**
>
> **Cause.** `MicMuteQuickAccessAction.get_IsValid` compiles to 8 bytes (`return true`). The Quest loader's inline hook writes 16, so hooking it overwrote the start of the neighbouring `get_IsActive` and its hook; opening the wrist wheel jumped into data.
>
> **Rule.** Never hook an IL2CPP method shorter than 16 bytes on Quest. Its size is the next method's address minus its own in the dumped `script.json`. 0.1.3 dropped the `IsValid` hook.
>
> **Check.** Toggle the wrist mic twice and talk both ways. 0.1.3 passed this, verified live on a headset.

> **Trap: Assertion at mono-threads-posix.c:175 a few minutes into voice**
>
> **Cause.** On Android, Mono and IL2CPP's Boehm collector both use SIGPWR (30) to stop threads and SIGXCPU (24) to restart them, and the loader installs one dispatcher for both and adds two fields to Mono's `MonoThreadInfo`. A Mono collection started by a plain Mono thread while Boehm holds the world trips `suspend_source == MONO_THREAD_SUSPEND_SOURCE_RUNTIME`. 0.1.3 had three threads allocating steadily: Concentus decode (26 KB per frame), encode (111 KB per frame) and the Wwise callback.
>
> **Rule.** No thread of ours makes Mono garbage. 0.1.4 decodes with Wwise's exported libopus 1.2.1 (`opus_decode_AK`, its own memory via `get_size` plus `init`; a self-test decodes 25 Concentus frames and needs 10 dB or better, else decode falls back to the main loop with Concentus). The decode path allocates nothing (a `Dictionary` instead of a `SortedDictionary<ushort, byte[]>`, which boxed keys). The mic thread only copies into the ring and the encoder runs in the game's update. Under the Quest loader, a thread attached only to Mono can abort the game.
>
> **Check.** A long session with several speakers and no crash: the 0.2.0 run below.

Also from QuestVoice 0.1.0, which never ran: a method that installs an `AssemblyResolve` hook must not itself touch a type that needs the resolved assembly. See IL2CPP rules (see `quest/il2cpp-rules.md`), Harmony on Quest (see `quest/harmony-on-quest.md`) and the Quest trap list (see `quest/quest-traps.md`).

### Quest evidence

- Off the headset, on PC: the core was checked against the real relay exe and cross-decoded against PC CVC 1.0.8, and its type 36 encoding matched the PC wire code bit for bit on the game's serializer. A PC [TavernVoice](https://github.com/Nyx12012/TavernVoice) 2.0.1 client decoded QuestVoice's Opus (energy 0.36, gaps up to 51 ms) and QuestVoice decoded the PC (energy 0.32).
- Verified live on a headset: 0.2.0 passed on a CVC server (18 minutes, 5 of 5 hooks, up to four speakers, 20,054 packets, none bad, no crash). 0.2.1 mouths passed on a CVC server (mouth layer 5, seven shapes).
- Not run on a headset: the [TavernVoice](https://github.com/Nyx12012/TavernVoice) path (Android socket, type 36 on the Quest build, the in-game fallback, mute slashes, the anchor). Verified only for the CVC path.

## How it was proven on PC

Verified on a local test server:

- A server mod can spawn a Go exe: this worked on a batchmode server, a "show game" server and a Linux container under Wine (after the Winsock fix). `Process.Start` took 14 to 392 ms, and the relay was gone after a hard server kill.
- Session within 2 s of joining, relay bound 0.03 s later, voice energy 0.32 both ways, worst gap 27 ms. With a 2 s main-thread block, the worst gap was 26 ms on the relay and 2013 ms in-game. A killed relay restarted in 1.7 s and the client rebound. A killed server left the client idle in 2.2 s and the relay exited.

The release DLL has a test mode for checks without a second person: `/tavernvoice_test` on the command line replaces the mic with a 440 Hz tone, adds a synthetic player 990001 to the roster and an echo as 990002, and watches for a `test-hitch.txt` file that blocks the server main thread. Never use it on a real server.

Verified live: two sessions with two real players on a test server, relay over the internet. The first ran 23 minutes at 2.4k to 3.4k packets a minute; about 2 % of packets were dropped as "over limit or out of order", which was ordinary internet reordering and led to the late-packet rule. The second ran at 1,822 to 2,370 packets a minute with nothing dropped, the anchor worked both ways, and 11 minutes on mixed paths were fine.

Field logs from a community server running 2.0.3 under Wine showed the relay listening on 1759 but every player on the in-game fallback: UDP 1759 was blocked outside the relay (host firewall, container port mapping or router). They also showed 18 server main-loop stalls of 1 to 3.3 s in 41 minutes (the relay logs `positions resumed after Ns` when the position feed gap exceeds 1 s), and the CVC bridge working. A client on the fallback can throw `WSAENOBUFS` (10055) from `ChannelFlush.Flush` because `SendGame` has no catch; it is harmless, and no release catches it.

## When a player has no voice

1. Is any `Mods\CircuitsVoiceChat*.dll` present? Delete it. [TavernVoice](https://github.com/Nyx12012/TavernVoice) logs that [Circuit's Voice Chat](https://github.com/CircuitLord/CircuitsVoiceChat) is installed too and stays off, and a CVC client on a [TavernVoice](https://github.com/Nyx12012/TavernVoice) server older than 2.0.3 makes the server log "Unsupported message type: VoiceChat".
2. Is `UserLibs\Concentus.dll` present? The log says "Concentus.dll is missing from UserLibs" if not.
3. Open F5: is a microphone chosen, and what does the status line say?
4. On the server, run `tavernvoice`. Check the relay status and which path each player is on, and that UDP 1759 is reachable from outside the host (firewall, router forward, container mapping). A client on the fallback still has voice but suffers every server hitch.

Installing by hand: put `Mods/TavernVoice.dll` and `UserLibs/Concentus.dll` on the server and on every player's PC, remove `Mods/CircuitsVoiceChat*.dll`, open UDP 1759 on the server, and check with `tavernvoice`. When updating a live server, never overwrite a DLL the running server has loaded; see Deploying mods to a live server (see `hosting/deploying-mods.md`).

## What a reader can reuse

- A server mod can spawn a helper process that survives Wine: unpack the embedded exe to `MelonEnvironment.UserDataDirectory` under a hash name, `Process.Start` with redirected stdout, pass `--parent <pid>`, have the exe wait on the parent handle and poll, read stdout on a thread, respawn with backoff, and use raw Winsock in Go.
- Gate server halves on `/start_server`, not on `IsDummyLocalServer` or `IsHeadless`.
- Send join-time handshakes on the fast unreliable channel with client retries.
- Rebind Wwise emitters when the listener set dips.
- Resync on a forward sequence jump instead of rejecting it, and keep a seen bitmap for late packets.
- On a relay: bind sessions by server-issued token, take positions only from the server, never reply larger than the request, and rate limit per session.
- Stamp the login identity (`connection.UserInfo.Identifier`), never one the player object reports.

More voice traps are in Measurement, voice and process (see `traps/measurement-and-voice.md`).


---

# Magic and large systems

File: `systems/magic/index.md`

What the game gives a mod that adds magic or any other large two-sided system, and where each part is documented.

A Township Tale ships no magic. A mod that adds it, or any other large system with a client half and a server half, leans on the same game seams: hand visuals drawn in code, input from outside the game, effects applied on the server with the game's own calls, custom stats, native progression, per-player records, and a decision about players who do not have the mod. This section holds the game facts and traps for those seams. It does not describe any one magic design.

## The pages

1. Circles and procedural art (see `systems/magic/circles-and-procedural-art.md`): the glow shaders in the build, painting textures in code, and a stable frame from the hand bones.
2. Speech recognition input (see `systems/magic/incantation-and-voice.md`): why in-process speech is dead, and the helper process that works.
3. Server effects and custom stats (see `systems/magic/spells-and-effects.md`): damage, healing, movement, spawning and buffs, custom stats on the native stat system, and per-player save records.
4. Custom skill trees and shrines (see `systems/magic/skill-tree-and-shrine.md`): injecting a tree into native progression and pointing a shrine at it.
5. Mixed servers (see `systems/magic/mixed-servers.md`): requiring the mod at the join, and what a client without it does with custom content.

## Which game systems each seam uses

| Seam | Game systems and types |
|---|---|
| Speech input | none in the game: an external process and a loopback TCP socket. In-process speech (`UnityEngine.Windows.Speech`) is dead |
| Buttons | the client's `QuickAccessMenuController` (`ButtonPress`, `ButtonRelease`, `ToggleButtonPress`) |
| Hand visuals | shaders already in the build (`Legacy Shaders/Particles/Additive` and kin), `Alta.Character.MasterHand` for the hand bones, `PlayerController.PlayerFeetPosition` |
| Wire | [TavernLib](https://github.com/ModdingTavern/TavernLib)'s 8-bit message type patch on `MessageProcessor.ProcessSingleMessageFromData` and `OutgoingPacketManager.StartSerialize`; the reliable channel from `GlobalSettings<NetworkingSettings>` |
| Join gate | `ServerHandler.AddConnectionStep` (runs after login, before the save loads), `JoinServerPipeline.ConnectionApprovedByServer` on the client |
| Custom stats | `StatDefinition` created at runtime, `HashedGeneralValue<StatDefinition>`, every player `StatManager` prefab through `GlobalSettings<PlayerControllerPrefabs>`, a copy of the hunger `StatBar` for a wrist bar |
| Effects | `HealthObject.ReceiveDamage`, `StatManager.ApplyTimedModifier`, `LocomotionController.MoveTo`, `SpawnHelper.Spawn`, `Fire.TryLight`, `DownedState`, `RespawnSystem`, `GrowerComponent`, Harmony prefixes on `Explosive.Trigger`, `HealthObject.DetectImpact`, `ImpactDetector` |
| Books and pages | native `Book` (prefab 44174), `PageCollection` registered into `HashedGeneralValue<PageCollection>`, patches on `Book`, `PageInstance`, `PaperPageInstance`, `PageRenderer.Render`, `LiquidContainerTrigger`, `DeadState` |
| World content | the cave mushroom `Distribution` for a new flower, `SpawnManager.SpawnLocal` to find places for world features, `PageInstance.Generate` for loot pages |
| Save records | `PlayerDataFileHelper<T>` with an `IAltaFileFormat` record, `StreamerManager.AutoSavingBehaviours` |
| Progression | `ProfessionSkillTree`, `SkillShrine`, `PlayerProgressionManager` |
| Menus | the tablet's `TouchScreenMenuBase` added to a floating panel, donor buttons cloned from the Social Tablet prefab (51668) |

## Numbers are forever

Every number a mod reserves is permanent once shipped: stat hashes, page collection hashes, liquid hashes, skill slot hashes and saved codes are written into player files, pages and bundles, and a message type identifies traffic on the wire. Check message numbers (see `reference/message-numbers.md`) and hash ranges (see `reference/hash-ranges.md`) before you pick your own, and pick from ranges nobody else uses. A message type shared by accident with another mod breaks both.

Native game hashes are free to use and need no reservation: blank pages can be the game's own Paper prefab `37066` spawned with `SpawnData.DontGenerate`, a new flower can be the native Blue Flower prefab `23514` added to the cave mushroom `Distribution` (hash `24890`), and a book can be the native `Book` prefab `44174`.

The stat count matters as much as the hashes: stats sync by list position, so adding stats to a player is only safe while it does not widen the stat index. That rule is on server effects and custom stats (see `systems/magic/spells-and-effects.md`).

## Rules that carry over

- The server owns every decision. The client draws what the server accepted, and input from voice or buttons never grants more than typing the console command would.
- Paint art in code; a player installs one DLL and any loose file is optional.
- Keep a speech engine out of the game process.
- Build resources from native stats at the wire's own scale, and store per-player data in your own save record keyed by the verified login.
- Make every game seam optional: a patch whose target moved logs one line and turns its part off.

Related pages outside this section: procedural art and effects (see `client/procedural-art-and-vfx.md`), VR input and hands (see `client/vr-input-and-hands.md`), two-sided mods (see `server/two-sided-mods.md`), books, pages and info boards (see `systems/books-and-boards.md`), skills and progression (see `systems/skills-and-progression.md`), voice and audio (see `systems/voice-and-audio.md`), and the progression dead ends (see `traps/dead-ends/progression-and-magic.md`).


---

# Circles and procedural art

File: `systems/magic/circles-and-procedural-art.md`

Painting circle art in code, the glow shaders the build already has, and pinning visuals to the hand bones.

This page covers what the game allows when you draw circle-style art on a player's hands and feet: which shaders exist to glow with, how to paint textures in code so a mod ships as one DLL, how to build a stable frame from the hand bones, and the traps that make such visuals invisible. Read it before you put any custom visual on a player's hands. The general toolbox (other effects, recolour, cloning native particles) is on procedural art and effects (see `client/procedural-art-and-vfx.md`); hand input is on VR input and hands (see `client/vr-input-and-hands.md`).

## What the game allows

- **No new shaders.** Player builds cannot compile shaders at runtime. Everything is composed from shaders already in the game's asset set.
- **No new fonts or meshes.** Font assets are Addressables entries the game does not know, and a server cannot give vanilla clients new assets (see what a server can and cannot add (see `systems/custom-content-limits.md`)). Glyphs have to be strokes a painter draws.
- **Additive glow exists.** A material census taken inside the running game (763 materials over 121 shaders) found these additive candidates:

| Shader | Materials using it in the build |
|---|---|
| `Custom/NonDirectional Standard Surface Particles` | 36 |
| `Legacy Shaders/Particles/Additive` | 16 |
| `Mobile/Particles/Additive` | 14 |
| `Legacy Shaders/Particles/Additive (Soft)` | 11 |
| `Custom/SkillOrbDestroyEffect` | 10 (the game's own arcane look) |

`Sprites/Default`, `Hidden/Internal-Colored` and `Standard` also resolve through `Shader.Find` on this build. Additive blending is commutative, so a stack of additive layers cannot flip its draw order. Any alpha-blended layer can, and needs an explicit `renderQueue`.

- **Who sees it.** The local player sees everything (plain local GameObjects, no server involvement). Other modded players see it only if the server forwards a description of it and their client redraws it. Vanilla players never see it. A vanilla-visible approximation (the server arranging spawnable prefabs such as `Flame Step Effect Proto`, `Arrow Light Beam Effect`, `Skill Orb` or `Puzzle Orb 1/2` in a ring) does not work: those are real items with gameplay side effects and look nothing like a circle.

Unity `LineRenderer` rings (13 exist in the build) are crisp, but rings only, while a painter does rings and runes in one bake.

## Painting textures in code

A seeded, deterministic painter that composites a table of parts into straight-alpha `Texture2D`s needs no asset at all: the same table gives the same image forever. Each part is a flat struct (a kind, a layer, an alpha, an ink slot, a few float parameters, a seed), the rasteriser switches on the kind, and each part computes its own radial bounds so the painter only walks the annulus it can touch. Antialiasing is a 1.3 px linear ramp: `Cov(dist, w) = clamp01((w*0.5 + AA - dist)/AA)`.

Useful primitives: rings, dashed rings, radial ticks, polygrams (`{n/step}`, so `{6/2}` is a hexagram), chord webs, petal lattices, arc segments, small satellite rings, dots, a soft haze `(1 - (r/r0)^2)^2`, a band of glyph cells, straight bars and wedges.

A wedge with its apex at the origin widens away from the centre, so a pictogram built from wedges comes out upside down if you draw it as if the narrow end were the base. When you add a primitive, re-render every existing tile and compare it with the old bake: a maximum channel difference of 0 proves the new kind changed no shipped art.

### Glyphs without fonts

Each band cell can get one glyph generated from a 32-bit hash of the seed and the cell index:

```csharp
static uint H(int a, int b) {
    uint h = unchecked((uint)a * 2246822519u + (uint)b * 2654435761u);
    h ^= h >> 13;  h = unchecked(h * 2246822519u);  h ^= h >> 16;  return h;
}
```

Three stroke families work: a runic spine with hashed branches over a 3 by 3 lattice, a flowing script arc with an optional counter-arc and dot (round the arc ends so strokes do not end square), and a 2 by 3 dot code from six hash bits with at least two lit dots. Draw each cell in a local frame where `u = (theta - cellCentre) * r0` and `v = r - r0`: the band unrolls the annulus into a strip, so strokes keep the same width at any radius.

## Baking without a hitch

Bake one texture per frame from `OnUpdate`, never all at once. A single 512 by 320 bake landing mid-play was already a visible hitch in VR, and a 1024 square bake costs about 6.5 times that. Prewarm: bake the next texture each frame until all of them exist, then sample every 7th pixel of one texture and log the lit fraction.

That one log line separates two failures that look identical in a headset (nothing visible, no errors): a 0 % reading means the painter produced empty textures; a healthy reading means the painter is fine and the material is wrong.

A loose image beside the mod, loaded with `ImageConversion.LoadImage`, can serve as an optional override of a bake, but never as the baseline: a player installs one DLL.

## Preview the art offline

A small script that mirrors the painter one to one (the same part kinds, the same hash; numpy vectorises the pixel loop) and simulates the additive shader honestly (each layer contributes `rgb * a`, summed onto a dark ground, which is what legacy additive does with a neutral tint) renders a PNG contact sheet in seconds. Change the painter and the script together, every time, so they stay identical.

> **Trap: The preview and the painter disagree on wide band glyphs**
>
> **Cause.** A C# painter that assigns each band pixel to exactly one cell clips hard at the cell edge. A preview that lets a cell's glyph reach past the edge and takes the maximum does not. They agree only while every glyph fits inside half a cell.
>
> **Rule.** Keep band glyphs inside half a cell, and keep an offline check that asserts it per band.
>
> **Check.** The check parses the band tables and fails when a glyph would exceed the margin.

## Quads, spin and render order

A disc is a root GameObject (`DontDestroyOnLoad`), one child per baked layer, and a back-to-back quad pair per child. Quads are one-sided, so two at 180 degrees make a disc visible from both sides; destroy the colliders on both. Step the layers a few millimetres apart toward local minus Z and give each its own `renderQueue` (`3050 + i`).

> **Rule: Animate the child, never the root**
>
> The root carries the anchor pose and is re-posed every frame. Rotating it fights the pose code. Spin goes on the children.

Opening and closing a disc is pure transform and alpha math on ease curves, with no measurable cost. Keep any overshoot small: VR punishes a big one. Under additive blending a layer at alpha 0 contributes exactly nothing, so a second layer can sit in the rig from the start and fade up later: a crossfade with no rebuild, which would pop.

### The glow material

```csharp
Material found = FindLoadedMaterial("Legacy Shaders/Particles/Additive");
_template = new Material(found.shader);
```

Acquisition order: a loaded material with that shader, then `Shader.Find` for it, then a loaded `Mobile/Particles/Additive`, then `Shader.Find` for that, then `Sprites/Default` as a degraded last resort. Log which rung won. Every layer then gets its own material from the template with `mainTextureScale = Vector2.one` and `mainTextureOffset = Vector2.zero` set explicitly.

> **Trap: Circles exist, no errors, and nothing is visible**
>
> **Cause.** Cloning a found material (`new Material(found)`) to get its shader also copies the donor's texture transform. The donor here, a slash effect material named `Cross Slash_m`, carried UV tiling and offset that pushed the clamped, transparent-bordered texture entirely off the quads.
>
> **Rule.** Take only the shader: `new Material(found.shader)`, then reset scale and offset yourself. Clone a material only when you want the donor's look.
>
> **Check.** The prewarm line shows a healthy lit fraction, and the in-world material line names an additive shader.

> **Trap: The glow works in the world but the circle is a flat sprite**
>
> **Cause.** World materials do not exist at main-menu time. An acquisition that runs early lands on `Sprites/Default` and, if cached, stays there for the session.
>
> **Rule.** Re-run acquisition while the template is a non-additive fallback.
>
> **Check.** The in-world log line must not say `Sprites/Default`.

Legacy additive computes `frag = 2 * _TintColor * tex`, so 0.5 is the neutral tint and the tint's alpha is the master fade:

```csharp
if (_alphaTint) m.SetColor("_TintColor", new Color(0.5f*t.r, 0.5f*t.g, 0.5f*t.b, 0.5f*a));
else if (_alphaColor) m.color = new Color(t.r, t.g, t.b, a);
```

Probe the template once for `_TintColor`, else `_Color`; with neither, log it and let fades degrade to scale only. Under additive blending a tint toward a dark hue darkens, so an accent has to lift toward white: `Color.Lerp(main, Color.white, 0.25f)`.

### Feet and fixed anchors

- **Feet:** `PlayerController.PlayerFeetPosition` plus a small lift (`Vector3.up * 0.025` avoids z-fighting with the ground), rotation `Euler(90, yaw, 0)` with the yaw frozen when the disc appears. A disc that turns with your head is nauseating.
- **Fixed:** posed once at spawn and never again, for marks left in the world.

## The palm frame: bones, not guesses

This is the most reusable finding on the page.

Riding `Controller.Hand.IKWrist` is the right transform for hand-anchored visuals, but locking whichever local axis pointed most skyward at one moment does not work. The answer depends on how the hand happens to be turned: repeated tries locked onto five different axes, and a hand held down put the disc on its back and kept it there.

Derive the frame from the hand skeleton every frame instead. The component `Alta.Character.MasterHand` sits on the same GameObject as `Controller` and `Hand`; its `MasterHandRoot` is the wrist joint (`wrist_L_jnt` or `wrist_R_jnt`), and the static `GetFingerBonesFromRoot(wrist)` returns `[thumb, index, middle, ring, little]` (child order map `{4,0,2,3,1}`). The bind:

```csharp
Alta.Character.MasterHand mh = ctrl.GetComponent<Alta.Character.MasterHand>();
if (mh != null && mh.MasterHandRoot != null && mh.MasterHandRoot.childCount >= 5)
{
    Transform[] fingers = Alta.Character.MasterHand.GetFingerBonesFromRoot(mh.MasterHandRoot);
    if (fingers != null && fingers.Length >= 3 && Named(fingers[0], "thumb") && Named(fingers[2], "middle"))
    {
        wrist = mh.MasterHandRoot;
        thumb = fingers[0];
        middle = fingers[2];
        tip = TipOf(fingers[1]);
    }
}
```

And the frame:

```csharp
Vector3 m = f.Middle.position - w;
Vector3 t = f.Thumb.position - w;
Vector3 n = right ? Vector3.Cross(m, t) : Vector3.Cross(t, m);
centre = w + m * 0.5f;
normal = n.normalized;
tangent = m.normalized;
```

That is: centre halfway from wrist to the middle finger root; normal `Cross(thumb, middle)` on the left hand and `Cross(middle, thumb)` on the right; tangent along the middle finger, so the art's front faces the fingers.

> **Trap: MasterHand does not bind**
>
> **Cause.** Most of this game's core types are in the global namespace, which makes the exceptions expensive. `MasterHand` lives in `Alta.Character`.
>
> **Rule.** Fully qualify `Alta.Character.MasterHand`.
>
> **Check.** The bind log line names which tier found the bones.

> **Trap: The palm disc sits on the back of the hand in every pose**
>
> **Cause.** The cross product order is mirrored. Such a frame is perfectly stable and consistently on the back of both hands. Reasoning on paper fails here: a palm-up left hand puts the thumb on the side you do not expect.
>
> **Rule.** A bone frame's geometry can be proven offline; its sign only live. Budget one headset check for the sign of any cross product derived from bones. The fix is one line.
>
> **Check.** In a headset, both hands, palm up and palm down.

Bind in tiers and log which one won: first `MasterHand`, double-checked by bone names (`fingers[0]` contains "thumb", `fingers[2]` contains "middle"; never trust a child-order contract you cannot re-check); then a name-scoped recursive find for `wrist_L_jnt` or `wrist_R_jnt` under the controller, picking children whose names contain `thumbroot`, `middleroot` and `indexroot`; last, a warning that the hand has no bones and the frame is a guess.

The fingertip is the index root followed by two `GetChild(0)` hops (`index_01`, then `index_02`), name-checked at the root and guarded by `childCount` at each hop. A rig without it gets no fingertip, and one log line per hand says why. Parent nothing to the hand itself: pose a `DontDestroyOnLoad` root from the bones every frame.

A ray from the wrist to the index fingertip points where a finger gun means even though the real finger is curled round a grip, because the bone chain still points that way.

### Rays from the hand

Start a client ray a few centimetres past the fingertip or off the palm so it never hits your own hand. Cast it with `Physics.RaycastAll(start, dir, range, Physics.DefaultRaycastLayers, QueryTriggerInteraction.Ignore)` and keep the nearest hit that is not part of your own player. A mark on the hit surface goes at `hit.point + normal * 0.02`, rotated `LookRotation(-normal, tangent)` so local plus Z points into the surface; a degenerate normal falls back to the reversed ray. If the hit matters for gameplay, the server re-casts the ray on its own authority; the client's hit is presentation.

A ribbon (two crossed back-to-back quad pairs on one additive material) follows a ray with `Quaternion.LookRotation(dir, up)`, where `up` flips to `Vector3.forward` when the ray is within 0.98 of vertical.

### Cleanup and a cap

One-shot visuals churn materials, so destroying one destroys every `Material` it created as well as the root. If visuals for other players come through the same code path, a cap on live one-shot visuals is also the only backstop against a spamming peer filling your view.

## Other art without painting

**Book page glyphs.** The game ships 434 `Glyph_*` pictograms, and a client patch on `GlyphInstance.Load(Glyph.Positioning)` can tint them. That needs no asset pipeline and no new permanent hashes, and a vanilla client draws the page too. See books, pages and info boards (see `systems/books-and-boards.md`).

**Small icons.** Wheel icons can be 96 by 96 distance-field icons on a back-to-back quad pair with a `Sprites/Default` material, built once and kept with `DontDestroyOnLoad`. If building them fails, borrow a native icon and log it once. See quick access bubbles (see `client/quick-access-bubbles.md`).

**Native glyph style.** The game's native glyph sprites (about 275) are a style reference; never ship copies of them. White hand-inked line art on transparent alpha (preview on white and they look like blank squares), a double-circle rim with dash ticks, sketchy dry-brush strokes, radiating energy lines. Native skill glyphs are 512 square, which is the size and treatment a custom skill-tree icon must match.

## World-space UI lessons

- Give every layer of a world-space panel its own render queue (for example 3000, 3001, 3002, 3010). With panel, buttons and `TextMesh` all at 3000, Unity sorted them by distance and the words sank behind the panel.
- A world `TextMesh` with the built-in font material draws through everything, so a label's back copy shows mirrored. A skinned page's mesh bounds are its rest pose. So never hang a label on a book page: write into the page's own art. `PageRenderer.Render(data)` returns a material whose `mainTexture` is a 640 by 768 `RenderTexture`; draw on it with GL after saving the strip with `Graphics.CopyTexture`. Reading that texture back on the client returns flat grey, so verify stamps by a counter and a screenshot, not by reading pixels.

These were verified on a local test server and in a headset. More on panels in in-game UI surfaces (see `client/ui-surfaces.md`).

## Native effects instead of painted ones

A client can replay a native particle effect from its own catalogue instead of painting. To clone one safely, clone it inactive, strip MonoBehaviours, joints, colliders, rigidbodies, audio and animators with `DestroyImmediate` before the first active frame, then activate; the copy carries no gameplay or network identity. Recolour by taking hue from the ink and value and alpha from the authored texture; drive parameters through the particle modules' `*Multiplier` properties. The game's own `LightHands : ControllerExtension` rides both in-world hand rigs (modes Off, a strong white light, a flickering candle) and a client mod can drive it per hand. Details are on procedural art and effects (see `client/procedural-art-and-vfx.md`).

## Performance

- Prewarm bakes one per frame; nothing bakes while the player is acting.
- A handful of quads and one material per layer with no per-frame allocation is believed to be cheap. That has not been measured against the frame-time baseline of about 14 ms at 72 Hz. Measure it with a frame-time readout if you build something larger (see graphics levers and performance (see `client/graphics-and-performance.md`)).
- Destroy materials with the objects that own them.

> **Check: Proving the visuals work**
>
> 1. The [MelonLoader](https://github.com/LavaGang/MelonLoader) log shows the prewarm line with a non-zero lit fraction.
> 2. In the world, the material acquisition line names an additive shader, not `Sprites/Default`.
> 3. The palm bind line names the bone tier for each hand, and names a fingertip.
> 4. In a headset: discs render additively over daylit terrain, and the palm disc stays on the palm side of both hands in every pose.
>
> All four were verified live.


---

# Speech recognition input

File: `systems/magic/incantation-and-voice.md`

Why speech recognition cannot run inside the game process, and how a helper process gets spoken words into a mod.

This page covers spoken words as input to a mod: why speech recognition cannot run inside the game process, how a helper process does it instead, what the microphone and the recogniser do in VR, how to keep a closed set of words apart, and the input routes that do not work. Getting the result to the server and to other players rides the game's own connection, covered at the end.

## Why speech inside the game process is dead

Unity's speech API ships in this build. The types `KeywordRecognizer`, `GrammarRecognizer`, `DictationRecognizer` and `PhraseRecognitionSystem` are in the game's `UnityEngine.CoreModule.dll`, and a probe compiled against that DLL ran. `PhraseRecognitionSystem.isSupported` reported `True`, the status went from `Stopped` to `Running`, a `KeywordRecognizer` was constructed and ran for 31 minutes with no `SpeechError`. It delivered zero recognitions.

Every other suspect was then removed, one at a time:

- **Wrong microphone.** The engine opens the Windows default capture device. Pickers inside apps, and communication-device or per-app selectors, do not move it; only Settings, Sound, Input (or "Set as Default Device" in the classic sound panel) does. Fixed, still deaf.
- **Privacy policy.** Dictation failed instantly with `0x80045509` ("Dictation support is not enabled on this device") until the Windows online speech recognition toggle was turned on. With it on, dictation completed instantly with `cause=Canceled`, twice, and keywords stayed at zero even at Low confidence.
- **Missing language data.** The en-US desktop recogniser (`MS-1033-80-DESK`) was installed.
- **A broken microphone.** A desk-side listener using `System.Speech` (classic desktop SAPI, the same engine and the same default device) heard 7 recognitions in the same hour, including a test phrase at 0.95 confidence.

Four in-game runs were deaf while the same engine outside the game heard the same phrases. That is the clean comparison: the fault is inside the game process.

The probable mechanism, never proven: Unity's native layer binds the OneCore/WinRT speech stack (the `0x80045509` text is OneCore-era wording, and a OneCore recogniser token exists in the registry), which recent Windows 11 builds have broken for Win32 processes, while `System.Speech` binds classic desktop SAPI, which works.

Two more facts close the door. `UnityEngine.Microphone.devices` returns 0 in this game (Unity audio is disabled in the build, and [MelonLoader](https://github.com/LavaGang/MelonLoader) logs "Audio system is disabled"), so an in-process level meter is impossible too. And `System.Speech` cannot be loaded inside the game's Mono runtime.

> **Dead end: In-process speech recognition**
>
> `UnityEngine.Windows.Speech` constructs, reports supported, runs and hears nothing; dictation cancels instantly. `GrammarRecognizer` rides the same dead `PhraseRecognitionSystem`. Do not re-try it on this game. Run the recogniser in its own process and stream words to the mod.

Other routes exist and were not built: calling classic SAPI over raw COM from inside the mod (fiddly interop in Unity's Mono), bundling the Vosk engine (removes per-player Windows speech differences, costs a 40 to 70 MB model and 200 to 300 MB of RAM), and sending captured audio to a recogniser elsewhere (latency, privacy and opt-in burden).

## A helper process

The route that works is a small .NET Framework 4.x console program using `System.Speech` with `Choices` grammars only (no dictation, so no dependency on the privacy toggle). It is not a [MelonLoader](https://github.com/LavaGang/MelonLoader) mod, so none of the game's net35 constraints apply to it. Embed it in the mod DLL as a resource, so a player still installs one file.

> **Rule: Keep the helper a dumb word streamer**
>
> It recognises words and sends them. All meaning lives in the mod, and anything that matters is decided on the server. Spoofing the helper's socket can then only issue your own words, so it adds no attack surface.

How a mod runs it:

1. **Deploy.** Read the embedded exe and write it to a folder under `UserData` in the game folder, but only when the bytes on disk differ. Rewriting an exe on every launch looks suspicious to antivirus heuristics.
2. **Clear stale helpers.** Kill any helper process left from an earlier run.
3. **Listen.** Open a `TcpListener` on `127.0.0.1` at a configurable port. If the port is taken, report that voice is off.
4. **Start.** Launch the exe hidden, passing the port and the game's process id. The helper connects out to the mod: an outbound loopback connection raises no firewall prompt. It watches the parent process and exits when the game does.
5. **Supervise.** Read lines on a reader thread into a queue and handle them on the game thread, a bounded number per frame. Restart a helper that exits or goes silent, a limited number of times, then report voice offline.

Newline-delimited JSON is enough for the protocol. Sending the word lists over the socket, rather than in a file written before the helper starts, lets the mod change them at any time. `System.Speech` can hold several grammars and switch them with `Grammar.Enabled`, or hold one grammar with every word.

### The microphone

The engine opens the Windows default input device itself, in shared mode. In VR that is the headset's virtual microphone, which is the right device: 71 word events at about 0.95 confidence arrived through it while a proximity voice client captured the same microphone at the same time, so shared-mode use alongside voice chat is verified live (see voice and audio (see `systems/voice-and-audio.md`)). On a desk the default device must be set in Windows, not in an app.

> **Trap: The level meter says silence while words are arriving**
>
> **Cause.** SAPI's `AudioLevelUpdated` reads 0 on the headset microphone even while recognition works. A meter-based silence warning fires mid-stream.
>
> **Rule.** Treat a recognition as proof of audio: every word and every rejected guess counts as sound. Warn about silence only when the level is 0 and nothing has been recognised for a while.
>
> **Check.** Show in the status line when the meter reads zero but words arrive.

### How well classic SAPI hears

Single words were recognised 36 of 37 times at 0.94 confidence or better, and short phrases spoken at a natural pace 3 of 3; fast chaining dropped short words. The fastest natural gap measured between two spoken words was 430 ms. Classic SAPI is good enough for a closed word list. Echo every recognised word with its confidence to the player and the log, including ignored ones: when voice fails you need to know whether the word arrived.

## Keeping the words distinct

A grammar that accepts any text is a much worse product. A word list is a closed set, and phoneme collisions are defects.

The example that sets the rule: the recogniser returned `slow` at 0.82 confidence, twice, when the player said `bloom`. That looked like broken code and was a broken word. Renamed to `blossom`, it worked.

Turn this into a gate that runs at load: score every pair of words that can be heard at the same time by a phoneme-weighted edit distance over ARPAbet phones, `Score(a, b) = 1 - editDistance(phonesA, phonesB) / max(len)`, with substitutions inside one phoneme class (vowel, stop, fricative, affricate, nasal, liquid) costing less than others. Refuse or log pairs that score too close, and keep an offline check that holds the known pairs. A score is a warning, not a verdict: some pairs that score close are still told apart reliably in a desk test, so let evidence override it. The words such a gate refuses are mostly short common ones; longer words take their place.

Keep ids and saved codes separate from spoken words: ids and codes are permanent, spoken words are data, so an id can keep its name while the player says something else.

## Input routes that do not work

> **Dead end: Gesture input on the trigger axis**
>
> `PlayerInput.RawInput.SecondaryAxis` (the trigger) read a flat 0.00 across 5,015 samples over 42 minutes while `GrabAxis` on the same property chain read 1.00. `ControllerInput` has only those two float axes plus `GrabStrength`, so probing another axis is no way out. Untried alternatives are the game's swipe channel and `GrabAxis` with a held-item veto. There are no hotkeys either: legacy `UnityEngine.Input` is dead in this runtime.

Two lessons from that investigation apply to any input probe: debug logging must sit below the gate it debugs (a log behind the very threshold it is meant to diagnose prints nothing), and a shared static log throttle in a per-hand loop only ever logs one hand (zero right-hand lines in 5,015 samples). Make throttles per track.

The quick access wheel's buttons are a working second input: prefixes on `QuickAccessMenuController.ButtonPress`, `ButtonRelease` and `ToggleButtonPress`. See quick access bubbles (see `client/quick-access-bubbles.md`).

## Getting the result to the server and other players

Send what was heard to the server as a request on the game's own KCP connection, and let the server decide. The game-side facts:

- **Message type width.** Without [TavernLib](https://github.com/ModdingTavern/TavernLib) the game serialises the message type in 5 bits (0 to 31; the native enum ends at 30). [TavernLib](https://github.com/ModdingTavern/TavernLib) widens it to 8 bits with Harmony prefixes on `Alta.Networking.Internal.MessageProcessor.ProcessSingleMessageFromData` (read side) and `Alta.Networking.Internal.OutgoingPacketManager.StartSerialize` (write side). A mod on a type above 31 should check at boot that both prefixes exist:

```csharp
Patches p = HarmonyLib.Harmony.GetPatchInfo(method);
if (p == null || p.Prefixes.Count == 0) return null;
```

If either is missing, nothing on the wire can work, so turn the feature off and log why. An unknown type is graceful on the receiving side (one "Unsupported message type" error and a length-framed skip), but a client with the stock 5-bit width cannot finish a join on a [TavernLib](https://github.com/ModdingTavern/TavernLib) server at all. Details are on custom network messages (see `server/custom-messages.md`) and message numbers (see `reference/message-numbers.md`).

- **Size.** The game's `Send` refuses more than 1100 bytes including its header, and there is no fragmentation above KCP, so split a long payload and keep each frame under that limit. Count bytes, not characters: a self-check that encodes a full-size frame with non-ASCII text and decodes it again catches a codec that gets this wrong.
- **Channel.** The reliable channels are in `GlobalSettings<NetworkingSettings>.Instance.Channels`; send on the reliable one with the smallest `MaximumSendInterval`. Reliable channels are ordered, so reassembling chunks is concatenation. A reliable queue of 64 packets force-disconnects, so keep sends small.
- **Identity.** The server stamps who sent a request from the connection's own login record (`connection.UserInfo`), never from anything the client says, and should run a join guard set to refuse (see players, connections and identity (see `server/players-and-identity.md`) and server trust (see `hosting/server-trust.md`)). Speaking a command must never grant more than typing it would.

If other modded players should see something, the server forwards it only to peers that have the mod, and their clients redraw it; vanilla players see nothing. Rate-limit what you forward per sender and drop the overflow rather than disconnect.

## Verifying the pipeline

> **Check: Voice to the mod, step by step**
>
> 1. The [MelonLoader](https://github.com/LavaGang/MelonLoader) log shows the helper written or up to date, started, and its hello naming the speech engine and the microphone.
> 2. The log shows the word list loaded.
> 3. Say a word: a log line with the word and its confidence.
> 4. The server's answer arrives and the client acts on it.
>
> Steps 1 to 4 were verified live through a headset microphone.

Common faults, in the order to check them: the Windows default input device is not the microphone you are speaking into; the port is taken by another program; the word was refused at load (log the refusals); the server is not running [TavernLib](https://github.com/ModdingTavern/TavernLib)'s widened message type.

Related: circles and procedural art (see `systems/magic/circles-and-procedural-art.md`), server effects and custom stats (see `systems/magic/spells-and-effects.md`), and client dead ends (see `traps/dead-ends/client.md`) for the other input and voice routes that failed.


---

# Server effects and custom stats

File: `systems/magic/spells-and-effects.md`

The game APIs behind server-side effects, custom stats built on the native stat system, per-player save records, and the traps of each.

This page covers what the game gives a server mod that applies gameplay effects to players and creatures: the calls behind damage, healing, movement, spawning and buffs, how to add your own stats to the native stat system, how to keep per-player records, and the traps each of those has. Read it when you build any server-authoritative effect, a resource bar, or per-player data on top of the game. Each fact carries its proof level, and the last section sums them up.

## The server decides

The client may draw and report; the server decides. Assume a client DLL has been opened and modified: forged frames, invented names, claimed identities. Each of those must die at a check on the server. Client visuals can be faked freely; they affect one screen.

The rules that hold for any request a client sends:

- Stamp who is asking from the connection's own login, and re-resolve every target id on the server.
- Check the request against the server's own data, never the client's opinion: does the thing exist, may this player use it, in this form.
- Run every check that can fail (target resolves, ray hits, target not already at full health, destination valid) before anything is spent, so a refusal costs nothing.
- Spend, apply, and refund if applying throws after payment.
- A rate limit refuses; it never disconnects.
- Wrap the whole handler, so a bug in one feature cannot cost the connection.
- A refused request can still look perfect on the client. Send the outcome back, and add it as an additive field so older clients ignore it.
- Keep the rules in a class that does not touch Unity, with the game calls behind an interface, so the rules are tested offline.

> **Rule: Stamp the actor from the connection, never from what the client reports**
>
> Identify the player by the login the server saw for that connection, and re-resolve every target id on the server. See players and identity (see `server/players-and-identity.md`).

## Custom stats on the native stat system

A resource such as an energy bar is best built as real game stats, not a number in a mod file. That buys native saving, native sync, native timed modifiers and the console's stat commands for free. A resource needs its current value, its maximum and its regen rate, each its own stat. Their hashes and their order are permanent; record them on the hash registry (see `reference/hash-ranges.md`).

### Registering a stat with no asset

Each definition is made at runtime and inserted into the game's private registries. Retry the install on a short timer until the registry and the player prefabs exist, on both server and client, and never run it at module init.

```csharp
StatDefinition d = ScriptableObject.CreateInstance<StatDefinition>();
d.name = s.Name;
d.hideFlags = HideFlags.HideAndDontSave;
hashF.SetValue(d, (int)s.Hash);
statNameF.SetValue(d, s.Name);
saveF.SetValue(d, true);
syncF.SetValue(d, s.ChangeToSync);
if (cmdF.GetValue(d) == null) cmdF.SetValue(d, Activator.CreateInstance(cmdF.FieldType, true));
items.Add(s.Hash, d); byName.Add(s.Name, d);
```

The fields are private and set by reflection: `hash` (declared on `HashedGeneralValue`, so walk the base types), `statName`, `isSaveSerialized` (true), `changeToSync`, `notchValue`, and `commandMinimumAndMaximumValues`. That last one must be a non-null inactive range, because null makes `IsValueValidForCommands` throw. `HideAndDontSave` matters: without it `Resources.UnloadUnusedAssets` collects the definitions. The definition goes into `HashedGeneralValue<StatDefinition>.items` and, once it exists, `itemsByName`. Then a `StatDefinitionApplication(def, default)` with `defaultMinimumValue` and `defaultMaximumValue` set is appended to every player `StatManager` prefab reached through `GlobalSettings<PlayerControllerPrefabs>`, in the same order on server and client.

Stop the install for good, with a log line, on any structural problem: a hash or name already taken, a missing field, a prefab already carrying yours, or an index width change.

### Wire scale

`Stat.Serialize` sends Base, Min and Max on 0 to 127 at 0.01 resolution, and Extra plus both multipliers on -63 to 64. A resource that needs more range needs a stored scale: store the value, its maximum and its regen in tenths (stored 10 shows as 100, so 0 to 1270 can be shown). `TimedStatModifier.Serialize` carries its value on -30 to 31, narrower than `BuffMultiplier`, so a timed boost is clamped to 31.

> **Trap: Console stat commands read the stored value**
>
> **Cause.** [TavernLib](https://github.com/ModdingTavern/TavernLib)'s `player set-stat`, `check-stat`, `modify-stat` and `list-stats` read and write the stored value, not the displayed one.
>
> **Rule.** For a stat stored in tenths, `player set-stat <player> <stat> 15` means 150 displayed. Give server owners your own commands that take and show displayed units.
>
> **Check.** Set a value with one, read it with the other, and compare.

### Stats sync by list position

Neither stat message carries a count, and the single-stat index is `bits(Count)` wide on each side. Adding stats is safe for a client that lacks them only while `Alta.Serialization.Stream.CalculateRequiredBits(n) == CalculateRequiredBits(n + k)` on every prefab, for `k` added stats. The vanilla count is about 20, so 31 is the ceiling. Refuse the install otherwise:

```csharp
if (AltaStream.CalculateRequiredBits((uint)n) != AltaStream.CalculateRequiredBits((uint)(n + Specs.Length)))
    throw new InvalidOperationException("adding " + Specs.Length + " would widen the stat sync index");
```

A second stat-adding mod must load in the same order on server and client.

> **Trap: The stat install succeeds and then every join is refused**
>
> **Cause.** One player prefab's `StatManager` has zero definitions. The width check threw on it on both ends, and every join failed (verified live).
>
> **Rule.** Skip managers with zero stats, and check every prefab before changing any.
>
> **Check.** Join after the install and read the join log on both sides.

### Server behaviour of the stats

- `Stat.Load` writes only `Base`, after `InitializeAsServer` has pushed defaults. So on the server `.Value` of a max stat and a regen stat is the prefab default after every load until `ForceServerUpdate`. Push all your stats the first time you see a body.
- Run regen from your own tick, with the step capped after a stall. A stat's `Maximum` follows its max stat's value, clamped to 127.
- Force a sync when a change is below `changeToSync`, so the last step to the cap always reaches the client.
- Refill on respawn is a `StatManager.Reset` handler. `DeathReset` raises Reset before the death save and resets only the `DeadStateSettings` list plus hunger, so custom stats survive death. It cancels timed modifiers without removing their effect.
- Keep a timed boost as one timed multiplier per player, found in `StatManager.appliedModifiers` by definition. Removing it takes both calls: `Remove()` does not stop the timer and `Cancel()` does not remove the effect. Call `Cancel()` then `Remove()` on every path.

> **Trap: A removed mod throws on a player's timed modifiers**
>
> **Cause.** An unknown stat hash in a save loads null, logs one line and is dropped at the next save, which is safe. An unknown hash inside a saved timed modifier throws, and that player loses the rest of their timed modifiers on that load (verified live).
>
> **Rule.** Uninstall strips the mod's timed modifiers from online players before the mod goes away.
>
> **Check.** Uninstall on a test server, restart without the DLL, and load a player who had a boost running.

A wrist bar for a custom stat is a copy of the hunger `StatBar` with its `StatBar` component removed (so it cannot track hunger), its own materials (`_FillColor`, `_FillProgress`, `_NegativeChangeProgress`, `_PositiveChangeProgress`), `_AlphaLimit` copied every frame so it fades with the native bars, and notches cloned from `notchPrefab`. A copy that keeps the hunger bar's children and materials draws a grey bar. The general technique is on stats, health and buffs (see `server/stats-health-buffs.md`).

## Effects and the game APIs behind them

All effects run on the server. The members below were verified live or on a local test server.

### Timed stat modifiers

The community-proven seam for buffs. `StatManager.GetStat(name)` is case-insensitive.

```csharp
Alta.StatSystem.StatManager mgr = pc.Health.StatManager;
Alta.StatSystem.Stat stat;
if (!mgr.GetStat(fx.stat, out stat) || stat == null) { /* refuse, and log every name that exists */ }
var mod    = new Alta.StatSystem.StatModifier(stat, fx.amount, fx.multiplier, true);
var handle = mgr.ApplyTimedModifier(mod, fx.seconds);
```

Useful native stat names: `damageprotection` (protection), `speed` (haste and slows), `luminosity` (a light). Refuse `seconds <= 0`, and refuse a multiplier of 0 (it divides by zero on removal).

Stat names are asset-side (`StatDefinition.statName`), so a decompile cannot confirm one. `luminosity` does not appear anywhere in the decompiled code and is real. Treat a name miss as an outcome: refuse, refund, and log the names that do exist. A console command that dumps the live table (`name: value [base] min..max`) turns tuning into a config edit.

> **Trap: Ambiguous `Stat` type**
>
> **Cause.** `Alta.StatSystem.Stat` collides with `Alta.Achievements.Stat`; a `using` for either makes the other ambiguous.
>
> **Rule.** Fully qualify. Note that `Player`, `PlayerController`, `HealthObject`, `Interactor`, `Controller`, `Pickup`, `SkillShrine`, `ProgressionSlot`, `ProfessionSkillTree` and `PlayerProgressionManager` live in the global namespace, while `MasterHand` is `Alta.Character.MasterHand`.
>
> **Check.** The build compiles with both namespaces imported elsewhere in the project.

### Damage and healing

- `HealthObject.ReceiveDamage(float amount, float knockback, DamageData data)` is public, virtual and self-guarding (`if (!IsServer) return;`). `h.ReceiveDamage(amount, 0f, null)` is the harm path; a null `DamageData` means no assailant marking. A negative amount drives a heal over time. `new DamageData(DamageSource.Command)` kills a boulder and yields its mined drops. No native projectile is needed.
- A heal can reuse the game's own admin heal body: `h.Health = Mathf.Min(h.MaxHealth, h.Health + amount)`. Unlike `ReceiveDamage`, those members carry no `IsServer` guard, so guard it yourself. Refuse full health (`Health >= MaxHealth - 0.001f`) before payment.
- Revive calls `DownedState`'s private `activity.AddProgress(1)`.

A ray a client sends is intent only. The server re-raycasts:

```csharp
if ((origin - pc.PlayerFeetPosition).sqrMagnitude > 16f) refuse;
Physics.Raycast(origin, dir, out hit, range, Physics.DefaultRaycastLayers, QueryTriggerInteraction.Ignore);
Alta.Impact.ImpactDetector det = hit.collider.GetComponentInParent<Alta.Impact.ImpactDetector>();
HealthObject target = det != null ? det.HealthTarget : hit.collider.GetComponentInParent<HealthObject>();
```

Because the server re-raycasts, any client aim assist is presentation only. Check every number a client sends for NaN and infinity before using it.

### Health units

The health unit is bars: `1.0` is one bar is four hearts, one heart is `0.25`, and a default player has 2 bars. The console's heal takes an absolute amount in bars; the console's damage takes a fraction of current health (`damage Bob 0.5` halves them, `1` kills). `maxhealth` tops out at 31. Damage written for a 0 to 100 scale one-shots everything in the game.

Creature maxima are tiny: spriggull 0.5, firebug 0.5, dragonfly 0.1, wyrm 3.5, turabada 3, 5 or 7, gotera 5, crystal wyrm 5, babu 45, player 2. To harm only the living, target a player or a prefab carrying `Alta.Intelligence.Agent`; sticks, pots and rocks are ground.

### Movement

- A recall can use `Alta.Alchemy.PlayerEffectController.Teleport(home, 1f)`, falling back to `LocomotionController.MoveTo` when the body has no effect controller. The world's spawn is the player's saved home if set, else the respawn `SpawnArea`. The player's own respawn shrine comes from `RespawnSystem.GetRespawnPosition(player, out world)`, which returns the world spawn when there is none. The game has no beds, only respawn shrines.
- `PlayerController.LocomotionController.MoveTo(feet, LocomotionFunction.Reposition)` moves a client with no cooldown. Stop short of walls and land only where a player can stand.
- `PlayerController.ForceTeleportTo(to)`, the same call an admin `player teleport` uses, also works.

> **Trap: A teleport arrives with no hands**
>
> **Cause.** A teleport with an unset destination sent a player to `0,0,0`. The origin is under the world, no chunk streams in, and the VR rig has nothing to attach to. The player could look around and had no hands. The teleport call was not at fault; the destination guard was.
>
> **Rule.** Treat the origin as unset, refuse NaN, infinity and any component over 100000, and refuse when `LocationChunkHelper.GetBestContaining(to)` is null, all before payment. Do not swap teleport APIs to fix this.
>
> **Check.** Request a teleport with no destination configured: it must refuse and cost nothing.

### Spawning, fire, mail, growth and stuns

- Spawning: `SpawnHelper.Spawn(prefab, SpawnData.Default, chunk, pos, rot, null)` with `LocationChunkHelper.GetBestContaining(pos)`. Set `spawned.Chunk` afterwards, because an unchunked spawn does not persist. See spawning (see `server/spawning.md`).
- Fire: `Fire.TryLight()`, `ForceExtinguish(bool)` and `IFlammable.TryLight`. `ForceExtinguish(false)` is a slow coroutine.
- Mail a held item home with `PostboxManager.Instance.GetContentIfLoaded(player).Push(entity)`.
- Growth effects drive `GrowerComponent`.
- A stun calls `Stun(float)` on Babu, Dragonfly, Gotera, GreaterGotera and Turabada. A Death Fern has 1 health and no speed stat.
- Reading a hand on the server, the game's own idiom:

```csharp
Pickup held;
if (controller.TryGetHeldPickup(out held)) { NetworkPrefab np = held.GetComponentInParent<NetworkPrefab>(); }
```

`np.Hash` is the prefab hash. An older idiom also works: `ctrl.Interactor.InteractingWith as Pickup` on `pc.LeftController` and `pc.RightController`.

### Melee and blasts

A melee hit reaches the server as `ImpactHitWithTool` through `HealthObject.DetectImpact`. Hits are reported by clients, so a server-side check should judge every report it acts on. An effect added to melee hits can patch `HealthObject.DetectImpact` and `ImpactDetector.OnToolHit`.

Overworld ore is boulder prefabs (`HealthObject` + `MultiSpawner` + `ImpactDetector`, the channel named "Mining Impact", so match by containment; hardness copper, stone and coal 0, iron 1, mythril 3). The boulder's detector has no health target, so dynamite reaches it through `ImpactDetector.OnImpactHit` too.

## Player versus player

Make PvP one function that every hostile effect asks, so the rule has one place to live:

```csharp
internal static bool MayHarm(Player caster, Player victim)
{
    if (victim == null) return true;
    if (caster != null && victim == caster) return true;
    return HarmPlayersEnabled;
}
```

A simpler rule also works: damage refuses player targets, checked by scanning `Player.AllPlayers` against the resolved `HealthObject`, before any debit.

> **Trap: Explosions bypass the game's PvP gate**
>
> **Cause.** The game's dynamite does 3.5 health within 3.5 m, which kills a player outright, and its hit carries no wielder, so the game's own PvP check never sees it.
>
> **Rule.** Tag your own blasts by their source with Harmony prefixes on `Explosive.Trigger`, `HealthObject.DetectImpact` and `ImpactDetector.OnImpactHit`, and gate players through one function.
>
> **Check.** With player harm off, explode beside another player: they take nothing.

## Raising maximum health for a while

A timed modifier on `maxhealth` does not raise the health ceiling. This was disproven by decompilation; do not re-derive it.

The game links a max stat to the stat it controls through `MaxStatDefinition`, whose update copies the max stat's `Base` (not its `Value`) into the controlled stat's `Maximum`, at end of frame, through `stat.Bind`. A timed modifier rides `Extra` or `BuffMultiplier`, which feed `Value` only. So it changes the number you can read and moves the real ceiling not one heart.

The obvious alternative is worse: the `HealthObject.MaxHealth` setter heals to full when health equals the maximum, so raising the ceiling at full health is a free heal, and lowering it back does not lower `Base`.

What works is a `Base` write with the mod's own revert: `stat.Base += amount`, recorded, and reverted by the mod at the due time (there is no game timer for a `Base` write). The residual risk is a hard crash mid-effect, which leaks the `+Base` into the save; clean stops revert, and an admin stat set repairs it. That write was verified live (`maxhealth 2` to `2.5`, current health unchanged). For protection without headroom, a timed multiplier on `damageprotection` is the simpler seam.

> **Trap: `damageprotection` exists twice**
>
> **Cause.** Two `StatDefinition`s share the name: hash 44538 (Cripple Damage Protection Stat) and hash 23030 (Damage Protection Stat), both `1 [1] 0.1..10`. In `StatDefinition.All` the cripple one comes first. Combat binds both by definition, so in game they are separate effects; only name lookups, including the console's stat commands, are ambiguous.
>
> **Rule.** Bind by definition where you can (`StatManager.GetStat(StatDefinition, out Stat)`), or accept the ambiguity knowingly.
>
> **Check.** Dump the stat table, apply the modifier, dump again, then take a hit with and without it. Which definition a name lookup moves has not been verified.

## Timed effect hygiene

Track every applied buff in one map keyed by subject and source, and pull the handle on every exit path. Each of these was a real leak:

1. natural expiry,
2. re-application (replace, never stack multipliers),
3. `PlayerController.OnAboutToLeave` (hooked once per controller through a `HashSet`),
4. a periodic sweep for players who vanished without that event,
5. switching the feature off,
6. shutdown.

Shutdown is not cosmetic: `StatManager` saves applied modifiers, so a restart mid-buff persists the boost.

## Items as input

> **Trap: The price table refuses items the player is holding**
>
> **Cause.** One item has three spellings: the friendly catalogue name (`Wood`), the asset name (`WoodcutWedge`, same prefab hash 47118), and the live `Item.name` (`Woodcut Wedge`), which matches neither. A hand-written table also invents names: `Log`, `Plank` and `Ruby` do not exist in this game.
>
> **Rule.** Derive tables from the item catalogue, never from memory, and look items up normalised: exact spelling first, then lower case with non-alphanumerics dropped, then peel state qualifiers (`fullripe`, `halfcooked`, `burnt`, `cooked`, `half`, `piece` and the rest) off both ends. The catalogue's friendly names misspell some items (`Pumkin`, `Dias Meat`); the game spells them `Pumpkin` and `Dais Meat`, and a row has to carry the game's spelling to match.
>
> **Check.** A refusal message that prints the name exactly as the game spells it. See item naming (see `server/item-names.md`).

Game facts for taking items from a player:

- A pouch's contents are reachable through `Pickup.SubDocks.TotalDocks`. `pickup.Entity.SceneDestroy()` destroys an item and takes docked children with it. Consume first, credit second.
- A watched container credits the `Interactor` on the dock event (no interactor means no credit, which also stops a chunk reload from re-crediting a chest). Bind a container by prefab hash and position, not by entity id, which stops resolving after a restart; see entities and prefabs (see `server/entities-and-prefabs.md`).
- The post box needs the game's dead social recipient list, costs coins, and caps at 4 slots.
- The game's Coin Press turns one gold ingot into 5 coins. Taking ingots at that rate converts coins rather than minting them, so the coin economy stays intact.
- The wells on the map are prefabs 14364 and 12356, plus the static town well 43732, reached through `ModifiableStaticManager.GetObject`. Find the dynamic ones with a postfix on `SpawnManager.SpawnLocal` that records entities with those hashes (they cannot be spawned by command). The tunnel well has nothing a ray stops on.

## Per-player save records

Keep a mod's per-player data in its own file per player: a class implementing `IAltaFileFormat` through `PlayerDataFileHelper<T>`, server only, at `Save/<your folder>/<id>.bytes`, keyed by the verified login id and loaded in the connection step before the player exists. `PerPlayerManager` is the wrong tool: it needs a network entity and keys by an id the client can rewrite.

Build the format to survive version skew:

- A 4-byte tag, a version byte, then tagged sections. A new section is additive with no format bump.
- Keep unknown sections as raw bytes and write them back verbatim, so an older build never destroys a newer build's data.
- `ReadFrom` never throws. On a bad tag, version or length it marks the record broken, keeps the bytes, never writes it, and reads `<id>_backup.bytes` itself.
- A size cap, and `Clone()` before saving because the write runs on a pool thread.

```csharp
public override void ReadFrom(FileInfo info, Stream stream)
{
    try { string why = Parse(copy.ToArray()); if (why != null) MarkBroken(why); }
    catch (Exception e) { MarkBroken(e.GetType().Name + ": " + e.Message); }
}
```

> **Trap: A throwing reader destroys the backup**
>
> **Cause.** If `ReadFrom` throws, the game hands back an empty record, and its next save overwrites the good backup.
>
> **Rule.** Read into a flag, never throw, never save a broken record.
>
> **Check.** Truncate a record by hand on a test server and load the player: the log names it broken and the backup is still on disk.

Add your own `IAutoSave` to `StreamerManager.AutoSavingBehaviours` and save with unload on disconnect. A second backup generation, rotated at most once per real day and only when the main file parses, guards against a bad day. Stamp the time yourself after `File.Copy` or `File.Replace`, because both keep the source's time.

An uninstall that zips the save folder first can use the runtime's own `ZipFile` (Mono needs `MonoPosixHelper.dll`, which the game ships); check the entry count before deleting anything. See persistence and safety (see `server/persistence-and-safety.md`).

### The dispose trap

> **Trap: Save chunk unreadable after a restart (\"Reverting 5 - Global Chunk to resources\")**
>
> **Cause.** `Dispose()` on a record from `SerializedSavedDynamicObject.GetFromString`. Its array is a plain `new uint[]`, and Dispose releases it into `UnclearedPower2ArrayPool<uint>.Shared`. That poisons the pool, and the next save writes an unreadable chunk.
>
> **Rule.** Never dispose a `GetFromString` record. A record you hand to the game needs a real pooled copy.
>
> **Check.** Save, restart and watch the boot log for the revert line.

Two related save rules: never parent a `Landmark` (an `ISavable`) under a saved entity, and register map markers with `isKeptAfterUnload=false` and re-register them at boot.

## Game behaviour found on a local test server

- `DownedState` saves each hand's item, destroys it, and respawns it under a new entity id on getting up. An effect that follows a held item must wait and follow the same prefab. Never hold an entity id across a down.
- Planted trees lean and the game's own tree fall is weak, so a felling effect should steer the fall on the server.
- `PageInstance.Generate` runs before the entity is chunked, so `e.Chunk` is null there. Read depth from the `SpawnData` parameter, else the chunk, else `LocationChunkHelper.GetBestContaining(position)`; surface depth is -1.
- `SpawnHelper.Spawn` callbacks: the position overload runs before `InitializeWithChildrenAsServer`, preChunking runs after. A `Book` needs its collection set before init or it destroys itself.
- `HashedGeneralValue<LiquidDefinition>.Get("Water")` returns null. Scan `.All` by name.
- A whole Babu Leg is wider than a cauldron mouth and lids it.

## Config that reaches a live server

A boot merge that adds only missing keys protects tuned numbers, and silently ignores a redefinition: a server that already has the old entry keeps it. The fix is field-by-field untouched detection: rewrite an entry only while every field still equals exactly what the previous build shipped, and log both branches. A new section is an addition and merges cleanly. Nullable floats mean "absent is default", not zero. The full pattern is on config and migration (see `server/config-and-migration.md`).

## What is proven

- Verified live: the damage, heal, spawn and teleport calls, the max-health `Base` write, entity id churn, the zero-stat join failure and the timed-modifier throw after removal.
- Verified on a local test server: custom stats and their sync, regen, refill and death survival, the effects listed, the save records, and the game behaviour above.
- Not verified: which `damageprotection` definition a name lookup moves, and whether protection multiplies or divides damage.
- Research only: what a client without the custom stats does; see mixed servers (see `systems/magic/mixed-servers.md`).

More traps of this kind are collected on stats, health and buffs traps (see `traps/stats-health-buffs.md`) and progression dead ends (see `traps/dead-ends/progression-and-magic.md`).


---

# Custom skill trees and shrines

File: `systems/magic/skill-tree-and-shrine.md`

Injecting a custom tree into native progression and pointing a native shrine at it.

This page is the worked technique for putting a custom skill tree into the game's own progression system: a tree that appears at a native shrine, with its own orbs, dependency chains and icons, without changing a shipped asset. It also covers the numbers a custom tree must hold forever and how many trees the game can carry. Read it before any work on `ProfessionSkillTree`, `SkillShrine` or `PlayerProgressionManager`. For the skill system in general see skills and progression (see `systems/skills-and-progression.md`).

The core of the technique was verified live: injection on both sides, orbs resolving and rendering their icons, chains drawn, the sell-back refusal, a slot dump of a shipped tree, the shrine retarget and binding a shrine by hash and position. What is less proven is marked where it comes up and summed up at the end.

## How native progression is laid out

The game has eight `ProgressionPath` values. Each path has one `ProfessionSkillTree`, kept in a private static `treeMap` (`Dictionary<ProgressionPath, ProfessionSkillTree>`) that is filled once, lazily, by `Resources.LoadAll<ProfessionSkillTree>("ProgressionTrees/")` on the first `GetProfessionTree` call. A shrine (`SkillShrine`) shows one tree as a deck of orbs; pulling an orb buys its slot.

Read from the decompile while surveying a community skill library: `ProfessionSkillTree` is a `ScriptableObject` with per-tree `path`, `pathModel`, `treeIcon`, `isEnabled` and `slots`. `GainExperience` refuses unless `NetworkSceneManager.IsServer && tree.IsEnabled`. `UnlockSlot(ProgressionSlot, bool isConsumingPoints = true, bool isFromLoad = false)` is called with `isConsumingPoints` false on the load path, so a server can grant a slot without spending points. Each player keeps a `HashSet<uint> unlockedSlots` per path, saved by slot hash, which is why a custom slot hash can never change.

A live dump of the shipped trees. Slot counts are dumped values; the enabled flag was dumped for Forging, Cooking, Chiseling and DevDebug, and for the other four it is inferred from native XP working on those paths.

| Path | Enabled | Slots | Notes |
|---|---|---|---|
| Forging | yes | 7 | the one fully finished tree we can measure |
| Woodcutting | yes | 6 | |
| Mining | yes | 9 | |
| Melee | yes | 6 | |
| Ranged | yes | 11 | |
| Cooking | no | 0 | empty, a clean free shelf |
| Chiseling | no | 3 | shipped unfinished |
| DevDebug | no | 2 | placeholder slots 20080 and 60870, no icon or model |

`DevDebug` has exactly two references in the decompiled game: the enum member, and an `isAllPaths` check inside a developer XP panel prefab. Nothing grants XP on it and vanilla never renders it. The three Chiseling slots are 61437, 26848 and 60718, two of them named "Chiseling Power Strike", every position `0, 0, 0`.

Forging's slots, for scale: positions run from y -0.393 to 0.506 and z 0 to 0.354, with x within about 0.1 of zero.

## Choosing where the tree lives

Three routes were weighed:

1. A new tree object replacing an existing `treeMap` entry.
2. A branch on an existing tree.
3. A ninth path, `(ProgressionPath)8`, beyond the enum.

The ninth path was rejected: the shrine's tree carousel iterates `System.Enum.GetValues(typeof(ProgressionPath))` and shows trees where `IsEnabled`, so a value outside the enum is invisible without patching every enumeration site (`GetPathPopupColor` does bounds-check with a white fallback, so odd values do not crash it). A runtime probe settled on route 1: build your own `ProfessionSkillTree` and replace `treeMap[DevDebug]`. The shipped DevDebug asset is never read or changed; its dictionary entry is overwritten.

### Capacity: one tree per path

Building tree objects is free. The scarce thing is the `ProgressionPath` key to file each one under. One tree per path, never two trees on one path and no mixed-subject decks.

That leaves three shelves without inventing a path value: DevDebug, Cooking and Chiseling.

- DevDebug is the safest first shelf, and the one used here.
- Cooking is the cleanest: no slots to preserve, no placeholder hashes to avoid. Enabling it can switch native cooking XP back on, which suits a real cooking tree.
- Chiseling needs work first. All three orbs would spawn on top of each other at the tree origin, and the targets of its dependencies are unknown (the first dump printed the dependency count, not the targets). A dependency that names a slot off the deck crashes the shrine, see below. If the three shipped slots are kept, they keep their hashes, since those may already be in saves.

Beyond three, a synthetic path with one shrine per tree would sidestep the carousel, since `SetNewPath` persists its choice directly. That is research only and depends on how `PathExperience` serialises a path: an int is fine, a name lookup on a nameless value would corrupt a save.

### The only label is the XP popup

`ProfessionSkillTree` has no name field. The skill disk renders `TreeIcon` as a sprite (`ExperienceFillVisualizer.SetPath`) and the shrine renders orbs. The only place a path's enum name reaches a player is the floating XP popup, `path.ToString() + " + " + xp`, which fires only when native XP is granted on an enabled path. (A second `pathName.Text = currentPath.ToString()` site belongs to the developer XP prefab, not the player shrine.)

> **Rule: Put a tree whose subject does not match the path name on a path where no native XP fires**
>
> A climbing tree on the Cooking shelf would show "Cooking +5" while a player climbs. DevDebug is safe because nothing grants DevDebug XP, so the word never appears. Custom XP kept in your own store never touches the native popup; if you want progression feedback, you build it.

The consequence: a tree needs an icon, not a name. An icon-less tree shows a blank entry on the skill disk.

> **Note: Is an enabled DevDebug tree visible at every shrine?**
>
> If the carousel reading above is right, enabling the DevDebug tree makes it reachable by rotating the carousel at any native shrine, not just the one pointed at it. This was never checked live.

## Building and injecting the tree

The tree is made from scratch with `ScriptableObject.CreateInstance<ProfessionSkillTree>()`, its private `path`, `isEnabled` and `slots` set by reflection. Three traps:

1. `treeMap` fills lazily. Replace the entry before it is filled and the first real `GetProfessionTree` call silently overwrites you. Force the fill first.
2. `ForwardLoad()` must run on your instance (private, invoke by reflection). It runs `EnsureFullMap()`, which builds `slotMap` and stamps `slot.Path`. Without it `GetSlot(hash)` returns false, and `GetSlot` is what both the shrine and the client use to resolve an orb.
3. The tree must be injected on both sides. The server builds the deck (`SkillShrine.OpenOnServer` walks `professionTree.Slots` and spawns an orb per slot), but each orb syncs only `(pathIndex, slotHash)` and the client re-resolves it against its own `treeMap` in `SyncSetup`. With no client tree, `GetSlot` fails silently, `InitializeSlot` never runs, and the player sees blank grey balls. The game logs `Orb received unknow slot for tree` (sic), which reads like a game bug.

```csharp
ProfessionSkillTree seed = ProfessionSkillTree.GetProfessionTree(ProgressionPath.Forging);
FieldInfo mapField = typeof(ProfessionSkillTree).GetField("treeMap", BindingFlags.NonPublic | BindingFlags.Static);
var map = (Dictionary<ProgressionPath, ProfessionSkillTree>)mapField.GetValue(null);
map[ProgressionPath.DevDebug] = tree;

ProfessionSkillTree back = ProfessionSkillTree.GetProfessionTree(ProgressionPath.DevDebug);
ProgressionSlot probe;
if (back == null || !back.GetSlot(Rows[0].Hash, out probe) || probe == null) { /* failed */ }
```

The first line forces `LoadAll`. The last block proves the injection through the same public door the shrine uses; a tree that looks injected but whose slots do not resolve is the failure to rule out.

Two more mechanical rules:

- Pin every runtime object with `hideFlags = HideFlags.HideAndDontSave` (the tree, the slots, the skill tokens). A `ScriptableObject` referenced only from a static dictionary is fair game for `Resources.UnloadUnusedAssets`.
- Retry the injection on a timer (every 5 s) because the world is not up at module init. Log loudly on the first failure and once more much later, then stay quiet.

> **Quest: A vanilla client at a custom shrine sees blank orbs**
>
> Because the client re-resolves each orb against its own tree, any client without the mod, PC or Quest, sees grey balls with no icons at a custom deck. There is no server-side way around it. See mixed servers (see `systems/magic/mixed-servers.md`).

## The slot table

`ProgressionSlot` carries everything per slot, all private and set by reflection: `name` (string), `skill` (`ProfessionSkill`), `cost` (uint), `dependencies` (`List<uint>` of slot hashes), `hash`, `indentLevel`, `position` (Vector3) and `slotIcon` (a `Texture2D`, not a Sprite).

Keep the tree as one static table of rows: slot hash, the key of the feature the slot unlocks, the display name, column, tier and dependencies.

```csharp
static readonly TreeRow[] Rows = new TreeRow[] {
    Row(90101, "first/root",  "Root",  0, 0),
    Row(90102, "first/child", "Child", 0, 1, 90101),
    Row(90103, "first/leaf",  "Leaf",  0, 2, 90102),
    Row(90201, "second/root", "Other", 1, 0)
};
```

The numbers show the shape only: pick your own block after checking the hash registry (see `reference/hash-ranges.md`).

The laws behind such a table, each worth an offline test:

- Every dependency names a slot that is on the deck.
- Anything that must always be available (a free starter action) is deliberately not a slot: nobody could buy it and it must never be gated.
- Every slot names a feature your mod knows, or the shrine sells something that can never be used.
- The server and client row tables are identical; a test that parses both files fails on drift.
- No duplicates, no reuse of 20080 or 60870.

> **Trap: Opening the shrine throws `KeyNotFoundException`**
>
> **Cause.** `SkillShrine.ConnectionSyncArgument` looks every dependency up in the spawned-orb map with a raw indexer. A dependency on a slot that is not on the deck throws the moment anyone opens the shrine.
>
> **Rule.** Every dependency must be on the deck. Before enabling a shipped unfinished tree, dump the dependency targets, not the count.
>
> **Check.** An offline test walks every row's dependencies against the row set.

## Hashes and slots are forever

Slot hashes are written into every player's save by `PathExperience.Serialize`, per path. Renumbering one orphans whatever people bought; a duplicate silently loses a slot in the tree's own `slotMap`. Add rows, never renumber.

Two failure modes follow from the decompiled save code:

- A server restarted without the tree loads the player, skips each unknown slot hash with a warning ("had old skill ... lost in serialization") and saves clean. The slots are silently lost.
- A tree un-injected while a slot owner is loaded makes every save of that player throw, because the write path calls `tree.GetSlot(hash, out slot)` and then reads `slot.Dependencies` with no null check.

> **Rule: Keep injecting the tree even when the feature is switched off, and never un-inject it at runtime**
>
> The tree is presentation, but it is also the reader for data already in people's saves. For a clean uninstall, `LockSlot` removes a hash from `unlockedSlots`, and `DebugClearSlots()` clears a path (no client push). Both of these failure modes come from the decompile and are research only.

Moving a tree to another path later is a save migration, not a config change: every bought slot is recorded under the old path, so the new path starts empty unless a migration copies each player's set across on first load, and the old injection has to stay as a read-only shim for old saves. Design that migration before the first player buys a slot.

Allocate a hash block per tree and assert no cross-block collisions. The hash registry (see `reference/hash-ranges.md`) lists the slot blocks already in use, the numbers of the example table above among them: pick your own block and record it there.

## Cost and the skill carrier

- Slot `cost` must be 0. Native cost is paid in profession points, and `IsSlotAvailable` returns `CantBuy` the moment `cost > freePoints`, which would make every orb unbuyable. Any charge for a custom slot has to be taken by your own code, which also means a custom tree never eats a player's build points.
- Every slot needs a `skill`. `UnlockSlot` and `LockSlot` both read `slot.Skill.Hash` with no null check. A good carrier is an instance of `MiningEchoIntensity`, the one concrete `ProfessionSkill` in the game with an empty body (it overrides neither `Unlock` nor `Lock`, and nothing reads it by hash), with its `hash` field set to the slot hash so `PlayerProgressionManager.skillLevel` keeps one entry per slot. The `hash` field is a protected int declared three types up on `Alta.Values.HashedGeneralValue`, so walk the base types. Missing it is not fatal (every token shares hash 0 and their `skillLevel` entries merge) but log it.

The native points cap: `ProgressionSettings.UncapSkillPoints(out maxXp)` sets `maxFreePoints = maxBoughtSkills = 0` (0 means uncapped), the game's own "acquire every skill" lever; partial lifts work by setting those two private fields. Custom slots probably count toward the shared `MaxBoughtSkills` cap, so learned custom slots could block buying native skills (decompile only, never confirmed live). Lift the cap or keep custom slots out of the count.

## Layout

The deck is laid out literally by `slot.Position`, rotated by the shrine's tree target and offset from it, so chains are drawn where you put them. `indentLevel = -1` lets `GetIndentLevel` compute it from dependencies.

> **Trap: The tree lies flat on the floor**
>
> **Cause.** The layout plane is `(y, z)`, not `(x, y)`. A decompile cannot see this because positions are asset data. A live dump of the Mining tree showed every native slot within 0.13 of x = 0 (hand jitter), with the layout in y and z in steps of about 0.26.
>
> **Rule.** Use `across = (col - 2.5) * 0.26 * scale` and `along = (0.26 - tier * 0.26) * scale`, written into y and z. Keep a swap switch, because which of the two runs across and which runs down the chain was never settled.
>
> **Check.** A command that prints a shipped tree's real slots live. Reach for it before guessing a layout.

Compare your deck's footprint with Forging's (y 0.899 by z 0.354) and scale it to match. Orb targets are computed on the server and synced, so scale and axis swap need no client update.

## Icons

- An orb reads `SlotIcon` exactly once, at init, and an icon-less slot has its renderer disabled. Bake every icon before injecting.
- Native skill glyphs are 512 square, white hand-inked line art on transparent alpha (blank when previewed on white), with a double-circle rim and dash ticks, sketchy dry-brush strokes and radiating energy lines. Extract the native sprites as style references only, never ship them.
- Icons can be painted in code by a procedural painter, baked one per frame. See circles and procedural art (see `systems/magic/circles-and-procedural-art.md`).
- Two part kinds suit pictograms: `bar(x0,y0,x1,y1,w)` and `pie(rIn,rOut,a0,span)`. A pie's apex sits at the origin and widens away from the centre, so a shape drawn with it points outward and comes out upside down if you treat the narrow end as the base. When you add part kinds to a painter, re-render the existing tiles and compare them channel by channel: a maximum difference of 0 proves no shipped art changed.

## Hooking the native unlock

Three Harmony patches on `PlayerProgressionManager`, each degrading gracefully if the method moves (log, disable learning, leave the rest of the mod alone):

| Method | Patch | Why |
|---|---|---|
| `UnlockSlot(ProgressionSlot, bool isConsumingPoints, bool isFromLoad)` | prefix | the native "player pulled the orb out" path, where a purchase is charged |
| `LockSlot(ProgressionSlot)` | prefix | the native shrine sells a skill back; for a custom tree that would desync the tree from the store |
| `IsSlotPracticed(ProgressionSlot)` | postfix | a custom subject has nothing to demonstrate in a practice area, so the practice gate would strand every orb |

The unlock prefix in outline:

```csharp
if (slot == null || slot.Path != CustomTree.Path) return true;
if (isFromLoad || _selfUnlock) return true;
TreeRow row = CustomTree.ByHash(slot.Hash);
if (row == null) return true;
if (!TryBuy(__instance.Player, row, out why)) { Refuse(__instance.Player, why); return false; }
isConsumingPoints = false;
return true;
```

`TryBuy` does what any server purchase does: identify the player, check the feature is switched on, check affordability, debit, grant, push the new state to the client, tell the player. Nothing is spent on a refusal. `__instance.Player` gets you from the manager to the player. A `[ThreadStatic] bool _selfUnlock` guards the prefix while your own code is the caller. Any throw inside the hook falls through to vanilla: a throw here would break the native shrine for every path.

The buy path is `SkillOrbReplacer.Operate` calling `targetManager.UnlockSlot(Slot)` (default `isConsumingPoints: true`) after a 3 s hold. `IsSlotPracticed` already short-circuits true when `ServerConfig.Settings.CanOnlyBuySkillsAfterPracticing` is false; the postfix forces it for the custom path regardless. A postfix is better than `MarkSlotPracticed` because saves do not grow.

The sell-back prefix refuses. A custom tree whose store has no refund path should refuse every sell-back rather than let the tree and the store disagree.

## Keeping the tree in step with the store

The server store is the law and the tree is presentation. Sync runs one way, store onto tree, on every console grant or removal and for every online player when the tree is injected, so a restart relights everyone's tree.

```csharp
SkillStatus st = mgr.IsSlotAvailable(slot);
bool owned = st >= SkillStatus.TestingLockedOwned && st <= SkillStatus.Owned;
if (learned == owned) return;
if (learned) mgr.UnlockSlot(slot, false, true);
else         mgr.LockSlot(slot);
```

> **Trap: Owned slots read as not owned**
>
> **Cause.** `SkillStatus` sorts `TestingLockedOwned` (4), `OwnedLocked` (5), `TestingOwned` (6), `Owned` (7), `TestingAllowed` (8), `Allowed` (9). Owned is a band and `Allowed` sorts above it, so `st >= SkillStatus.Owned` is wrong.
>
> **Rule.** Use the game's own band test, from `PracticeSlot`, as above.
>
> **Check.** Grant one slot by console and confirm the reconcile leaves it lit and the others dark.

`isFromLoad: true` skips the native availability check on purpose: `UnlockSlot` otherwise refuses unless the slot is `Allowed`, and a player can legitimately gain a slot out of chain order (a console grant, a discovery).

> **Trap: Orbs never light and nothing logs an error**
>
> **Cause.** The tree was not injected, so the sync returns at once and every sync is a no-op.
>
> **Rule.** Show whether the tree is injected in your status command, and make the boot log say which.
>
> **Check.** Read the status after boot.

> **Check: Testing the buy path**
>
> If the test player already owns every custom slot, injection lights every slot and the only thing a pulled orb can do is hit the sell-back refusal. Remove two slots from the test player's store first, then pull a root orb, then confirm the child orb is ungrabbable until its parent is owned. The buy gesture is native: grab the orb, let go once (that creates the `PathExperience` and turns `CantBuy` into `TestingAllowed`), grab again and pull it away from the deck, hold.

## The shrine

The fixture is a Profession Upgrade Shrine, prefab hash 32200 (a companion Skill Orb prefab is 17270). A spawned shrine is fully functional, deck, tree UI and orbs, but it opens as Blacksmithing, because `SkillShrine.currentPath` is a serialized prefab default.

Retargeting is one public call, server side (it is `IsServer` guarded):

```csharp
shrine.SetNewPath(ProgressionPath.DevDebug);
```

`syncPath.SendToChunks()` re-skins clients and `SkillShrineSaveData.pathIndex` persists the choice. `OpenOnServer()` builds the deck from `GetProfessionTree(currentPath)`; the orbs it spawns are `SaveMode.Ignore`. The deck rebuilds only when the shrine reopens, so after a retarget the player must walk away and back.

Make a retarget command a dry run by default, printing the old and new path and the new deck's slot count, and acting only on an explicit confirm. Have it refuse to point a shrine at an uninjected tree, which would open with an empty deck.

> **Trap: The shrine binding is lost after a restart**
>
> **Cause.** Entity ids churn across restarts. A shrine that was entity 15062 was 34823 after a restart, and the old id answered "no entity".
>
> **Rule.** Never persist a fixture's entity id. Persist prefab hash, world position and a radius (2 m works), and re-resolve by scanning entities for the nearest match. A bind command should take an id only as a hint and refuse an entity with no prefab. A failed resolve should say why: "no prefab 32200 within 2m of x,y,z (chunk not loaded, or it was moved)".
>
> **Check.** Restart the server and read the status. See entities and prefabs (see `server/entities-and-prefabs.md`).

The console's `spawn` verb is an unreliable way to place the shrine, because it binds `[players][prefab][args]` by position; an editor-style spawn is the reliable route. See the console binder (see `server/console-binder.md`).

## Codes in a save are permanent

The same rule holds for any id a mod writes into saves, records or pages, not only slot hashes: the number is permanent and the word a player sees is data. Use 16-bit codes if there is any chance of growth (one byte runs out), and keep an id's name when its display word changes.

## What is proven

- Verified live: injection on both sides, icon rendering, chains, the sell-back refusal, the slot dump, the shrine retarget, and binding by hash and position.
- Built, not run: buying a slot by pulling an orb, the chain gate, console and tree sync in both directions, the reconcile after a restart, which of y and z runs across, the shared bought-skill cap, and carousel visibility at other shrines.
- Research only: capacity beyond three shelves, the Chiseling dependency targets, the synthetic path and the save failure modes.

Related traps: progression and registries (see `traps/progression-and-registries.md`) and progression dead ends (see `traps/dead-ends/progression-and-magic.md`). The general registry technique is on registry injection (see `systems/registry-injection.md`).


---

# Mixed servers

File: `systems/magic/mixed-servers.md`

Requiring a two-sided mod at the join, and what a client without it does with custom stats, liquids, pages and slots.

This page asks whether players without a large two-sided mod could share a server with players who have it: a PC player on the launcher without the mod, or a Quest player. It covers how to require the mod at the join, what each kind of custom content does in front of an unmodded client, and what a mixed mode takes. The mixed mode is research only: the piece-by-piece verdicts come from reading the decompiled game, and none has been tested with a real unmodded client. Use the page as a checklist when you design any system that adds stats, liquids, page collections or message types. The wider study, together with a related one on crafting, is on mixed servers and any-connect crafting (see `history/studies/mixed-and-any-connect.md`).

## Requiring the mod at the join

The simplest honest design is one DLL that every player installs, and a server that turns away a player without it at the join with a readable reason. Refuse any connection that does not announce the mod with a hello message within a few seconds of the connection being approved.

Run the gate as a native connection step. `ServerHandler.AddConnectionStep` (public, unused by the game itself) runs after the login is known and before the player's save loads or the player spawns, it can show a progress line, and a throw inside it denies the join. Add the step once, from the server tick, when `ServerHandler.Current.connectionSteps` exists (`ServerHandler.Initialized` fires inside the constructor, before that queue is built). On the client, register the message type in a postfix on `JoinServerPipeline.ConnectionApprovedByServer` and send the hello at once; the server keeps that hello until the step runs.

Send a refusal as the step's progress text, hold it for a few seconds, then throw, so the player sees why instead of the misleading "Successfully connected" that `PlayerDenied` shows on a client without [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials). This was verified live.

Before any of this, the server must know the join belongs to the account it claims. Stock [TavernLib](https://github.com/ModdingTavern/TavernLib) does not check that a join's id belongs to its token, so run a join guard set to refuse (for example the join guard of [TavernEssentials](https://github.com/ModdingTavern/TavernEssentials), `joinguard_mode=refuse`). Without it, a modified client can play under another account.

> **Rule: Key everything by the connection's login**
>
> Key saves, permissions and any relayed identity by the connection's own login record (`connection.UserInfo`), never by state on the player object that the client can change after join. See players and identity (see `server/players-and-identity.md`) and server trust (see `hosting/server-trust.md`).

### A precondition no mod can lift

A system like this talks on a custom message type above 31, on the game's own connection. Stock clients read message types as 5 bits (0 to 31; the native enum ends at 30). [TavernLib](https://github.com/ModdingTavern/TavernLib) widens that to 8 bits on both sides. A client with no [TavernLib](https://github.com/ModdingTavern/TavernLib) at all cannot finish a join on any [TavernLib](https://github.com/ModdingTavern/TavernLib) server, so "unmodded" on this page means a client that has [TavernLib](https://github.com/ModdingTavern/TavernLib) but not the system's mod. See custom network messages (see `server/custom-messages.md`) and the message number registry (see `reference/message-numbers.md`).

Check that the widening exists before using the wire: list the Harmony prefix owners on `Alta.Networking.Internal.MessageProcessor.ProcessSingleMessageFromData` (read) and `Alta.Networking.Internal.OutgoingPacketManager.StartSerialize` (write) through `Harmony.GetPatchInfo`. If either is missing, nothing on the wire can work: let every player in without the mod's features and log why.

## Piece by piece, if the gate let them in

| Piece | What an unmodded client would get | Verdict |
|---|---|---|
| Custom stats | no crash, an error line per stat change | log spam, fixable |
| A native `Book` with a custom page collection | a book with no collection | cosmetic |
| The custom message type | nothing is sent to them | safe |
| Custom liquids | a blank pot or bottle, error spam | cosmetic breakage |
| Vanilla prefabs, hashes and stats (loot pages, conjured items, buffs) | renders normally | safe |
| Server effects landing on them | the effect happens, with no visuals for them | a policy decision |
| Custom skill tree slots | blank grey orbs at a shrine | cosmetic, no fix |
| Quest | the same as PC | same verdicts, costlier exceptions |

### Stats

Stats sync by list position. `StatManager.SyncFull` writes `definitionApplications.Count` stats; a stock client stops reading at its own count of about 20, and because the message is length framed, the rest is skipped cleanly. `SyncSingleStat` writes an index from 0 to the count; a custom stat's index (20 and up) throws on the stock side. The exception is caught in `HandleMessage`, so the client survives, but it logs one error line per change. A regenerating stat changes often, and each change is sent to everyone in chunk range of that player.

This is why a stat install must refuse to widen the stat index: as long as `CalculateRequiredBits(n) == CalculateRequiredBits(n + k)` on every prefab for `k` added stats, a client without the stats reads the same number of index bits and stays in step. With about 20 vanilla stats, 31 is the ceiling. Keep that check in any stat-adding mod, mixed or not. Details are on server effects and custom stats (see `systems/magic/spells-and-effects.md`).

### A book with a custom page collection

A native `Book` (prefab 44174) given a custom `PageCollection` hash shows a stock client "Missing hash ... for type PageCollection" in its log, the collection is null, the cover has no flair, and `SetDisplay` throws (caught) if the book is opened. If the book is `SaveMode.Ignore` and only its owner can hold it, the damage stays cosmetic.

### Messages

Send on the custom type only to peers that have proven they have the mod and still do, and before proof only to a peer that sent the hello. An unmodded client then never receives the type. Even if a message did arrive, an unknown type is graceful: one "Unsupported message type" error and a length-framed skip.

### Liquids

Custom liquids registered as real `LiquidDefinition`s on both sides appear to a stock client as a null liquid: a blank pot or bottle, and error spam. A mixed mode would either send these liquids by value (as a vanilla liquid with properties) or accept blank bottles.

### Things that are already safe

Anything built from vanilla prefabs and hashes renders normally on a stock client: found pages, native loot, conjured items, and buffs on vanilla stats (`speed`, `damageprotection`, `luminosity`).

### Effects on a player without the mod

Harm, slows, teleports and the rest are server-side, so they land on an unmodded player exactly as on a modded one, but that player sees none of the mod's client-side visuals. Whether a player who cannot see an effect may be hit by it is a policy decision (opt-in, or no harm against unproven players), not a bug. Keep the decision in one function that every hostile effect asks, so the rule has one place to live.

### Custom skill tree slots

Unmodded players never see client-only visuals (unknown addressables, fonts, new meshes). At a custom shrine they see blank grey orbs, because each orb syncs only `(pathIndex, slotHash)` and the client re-resolves it against its own tree (the game logs `Orb received unknow slot for tree`). There is no server-side way around that. An approximation that unmodded players could see, the server arranging spawnable effect prefabs in a ring, was considered and rejected. See custom skill trees and shrines (see `systems/magic/skill-tree-and-shrine.md`).

### Quest

The same verdicts hold on Quest, with costlier exceptions on IL2CPP. A Quest client still needs the server library's widened message type to join a community server at all; see joining community servers from Quest (see `quest/joining-community-servers.md`).

## What a mixed mode takes

Most of it is one patch:

1. Soften the gate: let a connection with no hello join without the mod's features.
2. Send custom stats only to their owner. A Harmony patch on `StatManager.SyncStat` so custom stat changes go only to the owning (proven) client, and skip regeneration for unproven players. This is the main piece, and it removes the error spam.
3. Send custom liquids by value, or accept blank bottles for unmodded players.
4. A harm policy for players who cannot see the effects.

Every verdict above is from reading code, so test a mixed mode with a real client without the mod, on PC and on Quest, before relying on it.

## Lessons for any system

- List every registry your mod adds to (stats, liquids, page collections, prefabs, skill slots) and ask, for each, what a client without the entry does when the server syncs it. Index-synced data throws; hash-synced data usually logs and goes blank.
- Prefer vanilla prefabs, hashes and stats for anything a stock client will see.
- Send custom messages only to peers that have proven they have the mod.
- Keep the stat index width unchanged.
- Decide early whether the mod is required. Requiring it is simple and honest; a mixed mode means every new feature needs this checklist again.

Related: designing a two-sided mod (see `server/two-sided-mods.md`) and what a server can and cannot add (see `systems/custom-content-limits.md`).

