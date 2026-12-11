## [0.2.25-5]

### Added
- Added `ScrewsTiltAdjustObject` and registered it in `ObjectManager` to expose `screws_tilt_adjust` status (`error`, `max_deviation`, `results`) to Fluidd.
- Added calculation of screw adjustment strings (`MM:SS` with CW/CCW direction and relative/absolute Z deltas) in `KlipperCompat` for `SCREWS_TILT_CALCULATE`.

### Fixed
- Updated `getPendingSaveConfigItems()` in `SaveConfig` to return fresh copies per section/entry so `PrinterObject.getDifference()` (`Object.freeze` and `assert.deepEqual`) reliably propagates `save_config_pending_items` updates (`z_offset` and `bed_mesh`) to Fluidd's pending configuration changes modal.

## [0.2.5-4] - 2026-12-08

### Fixed
- Fixed saving and restoring `z_offset` and `bed_mesh` state across `SaveConfig`, `KlipperCompat`, `Printer`, `BedMeshObject`, and `ConfigFileObject`.

## [0.2.5-3] - 2026-12-06

### Added
- Added persistent bed mesh profile storage in `data/bed_mesh_profiles.json` (`saveProfile`, `loadProfile`, `removeProfile`, `clearMesh`) in `BedMeshObject`.
- Added Klipper compatibility handlers for `BED_MESH_PROFILE` (`SAVE=`, `LOAD=`, `REMOVE=`) and `BED_MESH_CLEAR` in `KlipperCompat`.

### Changed
- Added `deploy/` to `.gitignore`.

## [0.2.5-2] - 2026-12-06

### Added
- **Webcam HTTP & Fluidd Init Support:** Registered `server.webcams.list`, `server.webcams.post_item`, and `server.webcams.delete_item` in `HttpHandler` and exposed both `"webcams"` and `"webcam"` components in `server.info` so Fluidd automatically initializes and persists camera configurations.
- **Database Backup & Maintenance Endpoints:** Added `server.database.backup`, `server.database.restore`, `server.database.delete_backup`, and `server.database.compact` executors to both HTTP and WebSocket handlers, and extended `server.database.list` to return available backup files.

### Changed
- **Repository Hygiene:** Ignored the runtime `backups/` directory in `.gitignore`.


## [0.2.5-1] - 2026-12-06

### Fixed
- **Update Routines (`marlinraker.sh`, `fluidd.sh`, `crowsnest.sh`, `fluidd-config.sh`):** Resolved hardcoded user paths by introducing dynamic path resolution (`common-paths.sh`) with symlink support (`readlink -f`).
- **Component & Self-Update Flow:** Fixed version detection and execution paths across update scripts so status checks (`-i`) and updates (`-u`) run reliably regardless of the installation user or directory.
 

## 0.2.5 - 2026-12-05

### Added
- Add update scripts for fluidd, crowsnest, and fluidd-config

### Fixed
- Support symbolic links when loading update scripts
- Avoid control characters in script update error output

# Changelog

All notable changes to Marlinraker will be documented in this file.
## 0.2.5-alpha - 2026-12-04
### Bug Fixes

- Reset persistent toolhead limit overrides on `RESTART`, `FIRMWARE_RESTART`, and `M502` (`M502\nM503`)
- Support `P` fan index and clamp PWM values (`0..255`) when parsing `M106` in `ParserUtil`
- Report active/feedrate speed in `GcodeMoveObject` instead of static `0.0`
- Update `config/marlinraker.toml` default port (`7127`) and serial settings (`/dev/ttyUSB1`, `250000` baud)
- Avoid unused `TSender` import warning in `ServerWebcamsListExecutor`

### Features

- Add `SET_GCODE_OFFSET` (`Z=` / `Z_ADJUST=` via `M290`), `Z_OFFSET_APPLY_ENDSTOP` / `Z_OFFSET_APPLY_PROBE` (`M500`), `zOffset` tracking on `Printer`, and `homing_origin` Z offset in `GcodeMoveObject`
- Expose `Z_OFFSET_APPLY_ENDSTOP` in `printer.gcode.help` (`PrinterGcodeHelpExecutor`)
- Add `SET_VELOCITY_LIMIT` (`VELOCITY=`, `ACCEL=`, `ACCEL_TO_DECEL=`, `SQUARE_CORNER_VELOCITY=` via `M203`/`M204`) with persistent overrides on `Printer` and `ToolheadObject` (`limitsChange`)
- Add `server.webcams.list`, `server.webcams.post_item`, and `server.webcams.delete_item` WebSocket RPC executors and register them in `SocketHandler`

## 0.2.3-alpha - 2023-04-10

### Bug Fixes

- Add misc.allowed_services to config/marlinraker.toml and docs ([b3d4abd](b3d4abdcbaf019286a0ca141db06729c7b3befbb))
- Don't crash when udevadm isn't found ([223d6e9](223d6e97eee9fce9779955f2381ce6c4660ff3b2))
- Fix Docker image ([9db7b09](9db7b0948c82812d0eeba57569f5039444f401fd))
- Fix "Printer initialization took too long" on Prusa printers ([b76f0c2](b76f0c2241e181cfb6712ac1d5af858ca8e02e54))
- Show velocity while printing when "report_velocity" is enabled ([70a4866](70a4866f3404ae4c37fe98474dc8226d9f17fb6e))

### Features

- Add and document 'cors_domains' configuration option ([b2965e3](b2965e3359a4485c071d49b3a6f7a61f2977f025))
- Add printer.extruder.filament_diameter property ([cda5adb](cda5adbd689228fbcb23651bcd85e50f4c6c342c))

