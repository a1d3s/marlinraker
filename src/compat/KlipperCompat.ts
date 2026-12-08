import MarlinRaker from "../MarlinRaker";
import { commitPendingSaveConfig, ISavedBedMeshProfile, stageSaveConfig } from "../config/SaveConfig";

class KlipperCompat {

    private readonly marlinRaker: MarlinRaker;

    public constructor(marlinRaker: MarlinRaker) {
        this.marlinRaker = marlinRaker;
    }

    private resetLimitOverrides(): void {
        const printer = this.marlinRaker.printer;
        if (!printer) return;
        printer.overrideMaxAccelToDecel = undefined;
        printer.overrideSquareCornerVelocity = undefined;
        printer.emit("limitsChange");
    }

    public translateCommand(klipperCommand: string): (() => Promise<void>) | null {

        if (/^SET_HEATER_TEMPERATURE(\s|$)/i.test(klipperCommand)) {

            if (!this.marlinRaker.printer) return null;
            const args = klipperCommand.split(" ").slice(1);

            const heaterName = args.find((s) => s.toUpperCase().startsWith("HEATER="))?.substring(7);
            if (!heaterName) {
                throw new Error("missing HEATER");
            }
            const marlinHeater = Array.from(this.marlinRaker.printer.heaterManager.klipperHeaterNames.entries())
                .find(([_, value]) => value === heaterName)?.[0];
            if (!marlinHeater) {
                throw new Error(`The value '${heaterName}' is not valid for HEATER`);
            }

            const targetStr = args.find((s) => s.toUpperCase().startsWith("TARGET="))?.substring(7);
            if (!targetStr) {
                throw new Error("missing TARGET");
            }
            let target: number;
            try {
                target = Number.parseFloat(targetStr);
            } catch (e) {
                throw new Error(`unable to parse ${targetStr}`);
            }

            if (marlinHeater.startsWith("T")) {
                return async () => {
                    if (!this.marlinRaker.printer) return;
                    const param = marlinHeater + (marlinHeater.length === 1 ? "0" : "");
                    await this.marlinRaker.printer.queueGcode(`M104 ${param} S${target}`, false, false);
                };
            } else if (marlinHeater === "B") {
                return async () => {
                    if (!this.marlinRaker.printer) return;
                    await this.marlinRaker.printer.queueGcode(`M140 S${target}`, false, false);
                };
            } else {
                throw new Error("Internal error");
            }

        } else if (/^BED_MESH_CALIBRATE(\s|$)/i.test(klipperCommand)) {

            /*
            Klipper doesn't do anything with the profile name so I won't too
            const profileName = klipperCommand.split(" ")
                .find(s => s.toUpperCase().startsWith("PROFILE="))
                ?.substring(8) ?? "default";
             */
            return async () => {
                if (!this.marlinRaker.printer) return;
                const response = await this.marlinRaker.printer.queueGcode("G29 V4", false, false);
                if (!response) return;

                // Bed X: >???< Y: >???< Z: ???
                const [minX, minY, maxX, maxY] = response.split(/\r?\n/)
                    .filter((s) => s.startsWith("Bed"))
                    .map((s) => s.split(" ")
                        .filter((_, i) => i === 2 || i === 4)
                        .map((f) => Number.parseFloat(f))
                    )
                    .map((arr) => [arr[0], arr[1], arr[0], arr[1]])
                    .reduce((a, b) => [
                        Math.min(a[0], b[0]), Math.min(a[1], b[1]),
                        Math.max(a[2], b[2]), Math.max(a[3], b[3])
                    ]);

                const grid: number[][] = [];
                response.split(/\r?\n/)
                    .filter((s) => s.startsWith(" "))
                    .map((s) => s.trim().split(" "))
                    .map((arr) => arr.map((s) => Number.parseFloat(s)))
                    .forEach((arr) => grid[arr[0]] = arr.slice(1));

                const mean = grid.flat().reduce((a, b) => a + b) / grid.flat().length;
                grid.forEach((arr) => arr.forEach((_, i) => arr[i] = Math.round((arr[i] - mean) * 100) / 100));

                const meshData: ISavedBedMeshProfile = {
                    mesh_min: [minX, minY],
                    mesh_max: [maxX, maxY],
                    mesh_matrix: grid.map((row) => [...row])
                };
                stageSaveConfig(
                    {
                        active_bed_mesh: "default",
                        bed_mesh: { default: meshData }
                    },
                    {
                        "bed_mesh default": { ...meshData }
                    }
                );

                this.marlinRaker.printer.emit("updateBedMesh", {
                    grid,
                    min: [minX, minY],
                    max: [maxX, maxY],
                    profile: "default"
                });
            };

        } else if (/^BED_MESH_PROFILE(\s|$)/i.test(klipperCommand)) {
            return async () => {
                if (!this.marlinRaker.printer) return;
                const saveMatch = klipperCommand.match(/\bSAVE=([^\s]+)/i);
                const loadMatch = klipperCommand.match(/\bLOAD=([^\s]+)/i);
                const removeMatch = klipperCommand.match(/\bREMOVE=([^\s]+)/i);
                const bedMeshObj = this.marlinRaker.objectManager.objects.get("bed_mesh") as {
                    saveProfile?: (n: string) => void;
                    loadProfile?: (n: string) => boolean;
                    removeProfile?: (n: string) => boolean;
                    clearMesh?: () => void;
                } | undefined;

                if (saveMatch?.[1]) {
                    const profileName = saveMatch[1];
                    bedMeshObj?.saveProfile?.(profileName);
                    const rawProfile = (bedMeshObj as {
                        profiles?: Record<string, Partial<ISavedBedMeshProfile> & {
                            min?: [number, number];
                            max?: [number, number];
                            grid?: number[][];
                        }>;
                    } | undefined)?.profiles?.[profileName];
                    const minVec: [number, number] = rawProfile?.mesh_min ?? rawProfile?.min ?? [20, 20];
                    const maxVec: [number, number] = rawProfile?.mesh_max ?? rawProfile?.max ?? [190, 190];
                    const matrix: number[][] = (rawProfile?.mesh_matrix ?? rawProfile?.grid ?? []).map((row) => [...row]);
                    const meshData: ISavedBedMeshProfile = {
                        mesh_min: [minVec[0], minVec[1]],
                        mesh_max: [maxVec[0], maxVec[1]],
                        mesh_matrix: matrix
                    };
                    stageSaveConfig(
                        {
                            active_bed_mesh: profileName,
                            bed_mesh: { [profileName]: meshData }
                        },
                        {
                            [`bed_mesh ${profileName}`]: { ...meshData }
                        }
                    );
                    await this.marlinRaker.printer.queueGcode("M500", false, false);
                } else if (loadMatch?.[1]) {
                    bedMeshObj?.loadProfile?.(loadMatch[1]);
                    await this.marlinRaker.printer.queueGcode("M420 S1", false, false);
                } else if (removeMatch?.[1]) {
                    bedMeshObj?.removeProfile?.(removeMatch[1]);
                }
            };

        } else if (/^BED_MESH_CLEAR(\s|$)/i.test(klipperCommand)) {
            return async () => {
                if (!this.marlinRaker.printer) return;
                const bedMeshObj = this.marlinRaker.objectManager.objects.get("bed_mesh") as {
                    clearMesh?: () => void;
                } | undefined;
                bedMeshObj?.clearMesh?.();
                await this.marlinRaker.printer.queueGcode("M420 S0", false, false);
            };

        } else if (/^RESTART(\s|$)/i.test(klipperCommand)) {
            return async () => {
                this.resetLimitOverrides();
                await this.marlinRaker.restart();
            };

        } else if (/^FIRMWARE_RESTART(\s|$)/i.test(klipperCommand)) {
            return async () => {
                this.resetLimitOverrides();
                await this.marlinRaker.reconnect();
            };
        } else if (/^M502(\s|$)/i.test(klipperCommand)) {
            return async () => {
                if (!this.marlinRaker.printer) return;
                this.resetLimitOverrides();
                await this.marlinRaker.printer.queueGcode("M502\nM503", false, false);
            };
        } else if (/^SET_GCODE_OFFSET(\s|$)/i.test(klipperCommand)) {
            return async () => {
                if (!this.marlinRaker.printer) return;
                const args = klipperCommand.split(/\s+/).slice(1);
                const zAdjustArg = args.find((s) => s.toUpperCase().startsWith("Z_ADJUST="))?.substring(9);
                const zArg = args.find((s) => s.toUpperCase().startsWith("Z="))?.substring(2);

                const currentOffset = this.marlinRaker.printer.zOffset;
                let delta = 0;

                if (zAdjustArg !== undefined) {
                    const parsed = Number.parseFloat(zAdjustArg);
                    if (Number.isNaN(parsed)) throw new Error(`unable to parse Z_ADJUST=${zAdjustArg}`);
                    delta = parsed;
                    this.marlinRaker.printer.zOffset = Number((currentOffset + delta).toFixed(4));
                } else if (zArg !== undefined) {
                    const parsed = Number.parseFloat(zArg);
                    if (Number.isNaN(parsed)) throw new Error(`unable to parse Z=${zArg}`);
                    delta = Number((parsed - currentOffset).toFixed(4));
                    this.marlinRaker.printer.zOffset = Number(parsed.toFixed(4));
                }

                if (delta !== 0) {
                    this.marlinRaker.printer.emit("zOffsetChange");
                    await this.marlinRaker.printer.queueGcode(`M290 Z${delta}`, false, false);
                }
            };

        } else if (/^Z_OFFSET_APPLY_(ENDSTOP|PROBE)(\s|$)/i.test(klipperCommand)) {
            return async () => {
                if (!this.marlinRaker.printer) return;
                const zOffset = Number(this.marlinRaker.printer.zOffset.toFixed(3));
                stageSaveConfig(
                    { z_offset: zOffset },
                    { "z_offset": { z_offset: zOffset.toFixed(4) } }
                );
                this.marlinRaker.printer.emit("zOffsetChange");
                await this.marlinRaker.printer.queueGcode(`M118 z_offset: ${zOffset.toFixed(3)}`, false, false);
                await this.marlinRaker.printer.queueGcode("M118 The SAVE_CONFIG command will update the printer config file with the above and restart the printer.", false, false);
                await this.marlinRaker.printer.queueGcode("M500", false, false);
            };

        } else if (/^SAVE_CONFIG(\s|$)/i.test(klipperCommand)) {
            return async () => {
                this.resetLimitOverrides();
                commitPendingSaveConfig();
                if (this.marlinRaker.printer) {
                    await this.marlinRaker.printer.queueGcode("M118 Restarting printer...", false, false);
                }
                await this.marlinRaker.restart();
            };
        } else if (/^SET_VELOCITY_LIMIT(\s|$)/i.test(klipperCommand)) {
            return async () => {
                if (!this.marlinRaker.printer) return;
                const args = klipperCommand.split(/\s+/).slice(1);
                const parseParam = (prefix: string): number | undefined => {
                    const raw = args.find((s) => s.toUpperCase().startsWith(prefix))?.substring(prefix.length);
                    if (raw === undefined) return undefined;
                    const num = Number.parseFloat(raw);
                    if (Number.isNaN(num)) throw new Error(`unable to parse ${prefix}${raw}`);
                    return num;
                };

                const vel = parseParam("VELOCITY=");
                const accel = parseParam("ACCEL=");
                const accelToDecel = parseParam("ACCEL_TO_DECEL=");
                const squareCornerVel = parseParam("SQUARE_CORNER_VELOCITY=");

                const printer = this.marlinRaker.printer as unknown as {
                    limits: { maxFeedrate: [number, number, number]; maxAccel: [number, number, number] };
                    overrideMaxAccelToDecel?: number;
                    overrideSquareCornerVelocity?: number;
                    emit: (event: string, ...args: unknown[]) => void;
                    queueGcode: (cmd: string, wait?: boolean, log?: boolean) => Promise<string>;
                };

                if (vel !== undefined) {
                    printer.limits.maxFeedrate[0] = vel;
                    printer.limits.maxFeedrate[1] = vel;
                    await printer.queueGcode(`M203 X${vel} Y${vel}`, false, false);
                }
                if (accel !== undefined) {
                    printer.limits.maxAccel[0] = accel;
                    printer.limits.maxAccel[1] = accel;
                    await printer.queueGcode(`M204 P${accel}`, false, false);
                }
                if (accelToDecel !== undefined) {
                    printer.overrideMaxAccelToDecel = accelToDecel;
                    await printer.queueGcode(`M204 R${accelToDecel}`, false, false);
                }
                if (squareCornerVel !== undefined) {
                    printer.overrideSquareCornerVelocity = squareCornerVel;
                }

                printer.emit("limitsChange");
            };
        } else if (/^TURN_OFF_HEATERS(\s|$)/i.test(klipperCommand)) {
            return async () => {
                if (this.marlinRaker.printer) {
                    await this.marlinRaker.printer.queueGcode("M104 S0\nM140 S0", false, false);
                }
            };
        }
        return null;
    }
}

export default KlipperCompat;