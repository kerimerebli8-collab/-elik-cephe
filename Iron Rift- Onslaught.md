# Iron Rift: Onslaught

A hyper-real, push-forward first-person shooter that runs in the browser (three.js + Rapier). As Kai,
lead a two-bot squad through the storm-lit Kestrel Terminal against **8 waves** of masked mercenaries,
humanoid robots, robot hounds and powered exoskeletons, ending in a boss fight against **The Warden**.
Kills drop shards that restore health, armor and ammo, so aggression keeps you alive. Chain kills
to climb the style ranks, pick an augment between waves, and fire off Overdrive when it is charged.
Classic **Deathmatch** against five bots (first to 20 frags) and the new **Sis Hattı** map variant
(cold dense fog, 4 minutes, first to 15 frags) are available from the title screen. The offline
single-player modes remain playable without login or a server; Onslaught now includes two allied
combat bots that respawn and coordinate fire with the player.

The current (V4) design, its reference analysis (Halo, Apex, CoD MW, Payday 2, DOOM Eternal, ULTRAKILL,
Titanfall 2) and concept art are in [`docs/concept/v4/PROPOSAL.md`](docs/concept/v4/PROPOSAL.md); earlier
rounds are in `docs/concept/`.

## Controls

| Input | Action |
| --- | --- |
| Mouse | Look (pointer lock; click the game to capture the mouse) |
| W A S D / arrows | Move |
| Shift | Sprint |
| Space | Jump |
| C / Left Ctrl | Hold to crouch (real cover: smaller hitbox, bots aim lower); tap while running to slide |
| Left mouse | Fire |
| Right mouse | Aim down sights |
| R | Reload |
| 1 / 2 / 3 / 4, mouse wheel, Q | Rifle / shotgun / rocket launcher / pulse rifle, cycle, last weapon |
| G | Throw grenade |
| F | Overdrive (when charged) |
| 1 / 2 / 3 or click | Choose an augment between waves |
| Tab (hold) | Scoreboard |
| Esc / P | Pause, settings and controls |

Gamepad (standard mapping): RT fire, LT aim, A jump, X reload, Y/RB next weapon, LB previous,
L3 sprint, R3 slide, D-pad up Overdrive, D-pad down grenade, Start pause.

## Game systems
- **Arena — Kestrel Terminal (V5):** a wet 80 × 80 m container yard ringed by three-high walls of
  procedural ISO containers (`src/game/containers.ts`: real corrugation, castings, door gear, stencilled
  codes), a Tripo RTG crane straddling the central deck, reach stackers as heavy cover, painted lanes and
  bay stencils on wet concrete with puddles and rain ripples, drizzle (medium/high quality), and an open
  north quay with ship-to-shore cranes (streamed with stage 2), harbour water and a container ship.
- **Deathmatch robots:** two of the six Deathmatch bots (WRAITH, NOVA) are Sentinel robots.
- **Low health:** a sharp, pulsing blood-red vignette closes in below 35 HP (no blur or heavy desaturation).

- **Enemies:** Wolf-masked riflemen and Boar-masked shotgun breachers, Sentinel humanoid robots
  (join the rifle rotation from wave 2), robot Hounds with back turrets, Exo minigun heavies (back power
  cell = 3x weak point), and The Warden, a 3 m assault exoskeleton with slam, cannon and drone phases.
  Characters are textured Tripo scans re-skinned onto shared rigs (`scripts/v4-rig-transfer.mjs`).
- **Recharging armor:** 150 armor over 100 health. After 1 s without taking damage, armor refills
  (segmented cyan bar, RECHARGING shimmer, HUD sparks, recharge whine, full chime, break shatter).
- **Player body:** Kai's rigged body is rendered into the shadow map only, so your own silhouette
  moves across the ground.
- **Style meter:** ranks D → C → B → A → S → SS → RIFTBREAKER. Variety, headshots, multi-kills and
  environmental kills pay more; the meter decays when you play passively. Rank multiplies score.
- **Augments:** eight stackable perks (Hollow Points, Quick Hands, Plated, Scavenger, Overclock,
  Demolitions, Vampire Core, Choke), offered three at a time after each wave.
- **Overdrive:** a charged state with faster fire, infinite ammo and a distinct colour grade.
- **Weapons:** M4 carbine (holographic sight), M870 pump shotgun (ghost-ring rear and fiber-optic
  front sight, shell-by-shell reload), RPG-X (rocket launcher with splash damage), Darbe pulse rifle,
  and frag grenades.
- **Feedback:** recoil and camera kick, muzzle flash and smoke, tracers, flipbook sparks, decals,
  shells, debris, shockwaves, hit-stop, hitmarkers, damage arcs, and HUD spark bursts on hits,
  kills, pickups and rank changes.
- **Presentation:** HDRI sky and image-based lighting, a shadow-casting sun, fog, world-space
  grime on PBR surfaces (reflections and emission kept low to avoid glare), HDR bloom and a
  cinematic grade with damage, low-health and Overdrive looks. The HUD scales down on short
  viewports.

## Loading

Boot loads only what the title screen and wave 1 need (arena, Wolf/Boar rigs, Kai's body, rifle and
shotgun, core VFX and SFX, title music), then shows the title immediately. Later content (Sentinel and
Hounds, Exo and launcher, Warden, boss audio and music) streams through a staged queue in `src/game/stages.ts`.
The queue pauses while combat is busy (many effects or enemies on screen) and resumes when it calms
down. If a stage is still late when its wave starts, it is promoted to urgent and a "syncing
wave data" tag is shown.

## Development

```bash
pnpm install
pnpm dev      # dev server (Tweak panel available in Manus Preview)
pnpm build    # typecheck + production build + boot/total size budget + sharing metadata
pnpm test     # unit tests (deathmatch rules, onslaught style/waves/perks, save, tuning bridge)
pnpm smoke    # after build: headless Onslaught and Deathmatch runs with screenshots in shots/
```

`scripts/debug.mjs` is a dev-only probe. It runs JavaScript steps from a file (separated by `---`
lines) against the running dev server and captures a screenshot after each step.

Asset pipeline (sources in `.asset-src/`, not shipped):

- `scripts/fetch-assets.py` downloads the CC0 Poly Haven HDRI, textures and props.
- `scripts/build-assets.py` converts them into web-ready files.
- `scripts/build-v2.py` packs the VFX flipbook atlases, HUD art, music and SFX.
- `scripts/prune-chars.mjs` trims, welds and meshopt-compresses the character rig.

## Layout

| Path | Role |
| --- | --- |
| `src/main.ts` | Bootstrap, staged loading, busy-aware streaming, screen flow, perk flow, music |
| `src/engine/` | Fixed-step loop, input, Rapier physics, renderer + post-processing, Web Audio mixer (staged samples, streamed music), save, i18n |
| `src/game/config.ts` / `tuning.ts` | Gameplay tuning and the Preview Tweak catalog bound to it |
| `src/game/onslaught.ts` | Pure style-meter, wave-plan and perk logic (unit tested) |
| `src/game/rules.ts` | Pure deathmatch rules (unit tested) |
| `src/game/game.ts` | Wave director, combat resolution, projectiles, explosions, camera feel, HUD state |
| `src/game/stages.ts` | Staged asset loader with the busy-aware background queue |
| `src/game/weapons.ts` / `guns.ts` | Player arsenal logic and procedural modeled viewmodels with gloved arms |
| `src/game/bots.ts` / `robot.ts` / `hornet.ts` / `nav.ts` | Enemy AI, rigged robots with armour kits and IK, drones, navigation grid |
| `src/game/arena.ts` / `props.ts` / `library.ts` | Level build, explosive props + pickups, asset loading and PBR materials |
| `src/game/fx.ts` | Flipbook-atlas GPU particles, decals, shells, debris, light pool, shockwaves, explosions |
| `src/ui/ui.ts` / `sparks.ts`, `src/styles/main.css` | DOM HUD and menus, and the HUD spark particle layer |
| `game-sharing.json`, `assets/share/` | Link-preview title/description, OG cover and favicon |

## Rules for changes

- **Simulation in `step()`, visuals in `render()`/`animate()`.** Gameplay state only changes in
  fixed steps; read presses there with `input.consume(action)`.
- **Rules stay pure.** Scoring, style, waves and perks go in `onslaught.ts`/`rules.ts` with tests.
- **No new lights at runtime.** Dynamic lights come from the pre-allocated pool in `fx.ts`, so
  explosions never trigger shader recompiles.
- **Keep glare low.** Environmental reflections and emission are deliberately subdued; use them sparingly.
- Keep `pnpm build` within budget and `pnpm smoke` green.

## Preview Tweak

`src/game/tuning.ts` is the game's parameter manager, and `config.ts` owns the source defaults
and the active configuration. The manager registers through `scripts/manus-tuning/adapter.js`
only under `import.meta.env.DEV`. Keep the Vite plugin and the `scripts/__manus__/` helpers
intact; production builds exclude the adapter and never inject the bridge.

Parameters apply at different points:

- `LIVE` parameters apply on the next update.
- `NEXT_ACTION` parameters apply at the next jump.
- `NEXT_RUN` parameters apply when a match starts.

Apply changes preview state only; Save with Manus edits `DEFAULT_CONFIG`. While any gameplay
value differs from its default, the manager latches `tuning.unranked`. `Game` copies that flag
onto the match, so modified runs are not saved as best scores.

## Credits

- HDRI, PBR textures and prop models: [Poly Haven](https://polyhaven.com), CC0 (*The Sky Is On Fire*
  HDRI; Concrete Floor 03, Concrete Floor Worn 001, Concrete Wall 008, Rusty Metal 02, Metal Plate
  and Corrugated Iron 02 textures; Barrel 03, Old Military Crate, Wooden Military
  Crate, Medical Box, Ammo Box, Propane Tank, Utility Box 02 and Security Light models).
- Port props (RTG crane, ship-to-shore crane, reach stacker) and the clean Sentinel: generated with Tripo
  from AI concept references for this project (`scripts/build-v5-props.sh`).
- Character rig and animations: Mixamo X Bot, as distributed in the three.js examples.
- Enemy armour, weapons, drones and arms: procedural geometry built in code for this project.
- Music (title, combat and boss themes) and sound effects: AI-generated for this project.
- VFX flipbooks, HUD icons, loading and title backgrounds, and concept art: AI-generated for this project.
- Fonts: SIL Open Font License 1.1 (see `public/fonts/*-OFL.txt`).
- Libraries: three.js (MIT), Rapier (Apache-2.0), meshoptimizer (MIT).
- Sharing artwork (OG cover, favicon): AI-generated for this project.

## Çevrimiçi özellikler (isteğe bağlı)

Oyun girişsiz ve çevrimdışı tamamen oynanabilir. Başlık ekranındaki panel Manus girişi ve `onslaught-v1` küresel liderlik tablosunu sunar.

- `server/`: Express + tRPC API (kimlik doğrulama adaptörü, liderlik tablosu). `pnpm api` geliştirmede 3001 portunda çalışır; Vite `/api` isteklerini oraya yönlendirir.
- `src/online/online.ts`: giriş, tablo ve skor gönderimi arayüzü. Ağ hataları oynanışı hiç kesmez; skorlar istemci tarafından bildirilir (gündelik sıralama, doğrulanmış anti-hile değil).
- Veritabanı: `server/0000_initial_users.sql` ve `server/leaderboard/migrations/*.sql` (`npm --prefix server run db:migrate:leaderboard`). Tahta tanımı `004_onslaught_board.sql` olup değişmezdir; kurallar değişirse yeni tahta kimliği kullanın.
- Dağıtım: statik `dist/` + `server/Dockerfile` (sağlık yolu `/api/health`).
- Stripe: bu hesapta bölge desteği olmadığından etkinleştirilemedi; ödeme akışı eklenmedi.

### Multiplayer hazırlığı

`server/multiplayer/authoritative_server.mjs` oda kodu, 8 koltuk, izleyici sınırı, 60 saniyelik resume
token, 30 Hz poz relay, ping/pong, hız/konum/mesaj hızı doğrulaması ve round referee akışının ilk
sunucu katmanını içerir. Yerel test için `npm --prefix server run multiplayer` komutu ile `ws://127.0.0.1:8787/ws`
üzerinde çalışır. Yayın ortamında gerçek Cloud Computer seçimi ve doğrulanmış `wss://` endpoint
olmadan `public/multiplayer/bootstrap.json` yazılmaz; oda ve poz istemci entegrasyonu bu seçimden
sonra bağlanacaktır. Ayrıntılı protokol ve yetki sınırları [`docs/multiplayer-architecture.md`](docs/multiplayer-architecture.md)
dosyasındadır.

### Hesap, profil ve bulut kayıtları

Başlık ekranındaki **Manus ilə giriş** düyməsi oyunçunun hesabını oyuna bağlayır. Girişdən sonra
profil adı, oyun sayı, qələbələr, ən yaxşı skor, son oyun qeydləri, lokal liderlik skorları və oyun
ayarları hesabın bulud yaddaşına sinxronlaşdırılır. Eyni hesabla başqa cihazda açıldıqda məlumatlar
geri yüklənir; oyun girişsiz və offline işləməyə davam edir.

Yeni backend cədvəllərini tətbiq etmək üçün server mühitində bir dəfə:

```bash
npm --prefix server run db:migrate:player-data
```

Hesab məlumatlarının sahibi serverdəki sessiyadan çıxarılır; brauzer user ID-si qəbul edilmir.
Leaderboard skorları ayrıca qorunur və oyun qeydləri profil sinxronizasiyasından asılı olmayaraq
lokal olaraq saxlanılır.

Profil paneli artık **Komuta Profili** görünümündedir. Oyuncu beş avatar temasından ve beş rozet
tasarımından seçim yapabilir; seçimler `SaveData` içinde tutulur ve giriş yapılmışsa mevcut bulut
profiliyle birlikte senkronize edilir. Aynı panelde oyuncu istatistikleri, üç modun küresel skor
tabloları ve son beş bulut oyun kaydı tek bir arayüzde gösterilir.
