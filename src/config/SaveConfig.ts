import fs from "fs";
import path from "path";
import TOML from "@iarna/toml";
import { TVec2 } from "../util/Utils";

export interface ISavedBedMeshProfile {
    mesh_min: TVec2;
    mesh_max: TVec2;
    mesh_matrix: number[][];
}

export interface ISaveConfigData {
    z_offset?: number;
    active_bed_mesh?: string;
    bed_mesh?: Record<string, ISavedBedMeshProfile>;
}

export type TPendingConfigItems = Record<string, Record<string, unknown>>;

const SAVE_CONFIG_MARKER = "# <---------------------- SAVE_CONFIG ---------------------->";
const SAVE_CONFIG_HEADER = [
    SAVE_CONFIG_MARKER,
    "# DO NOT EDIT THIS BLOCK OR BELOW. The contents are auto-generated."
].join("\n");

let pendingSaveConfig: Partial<ISaveConfigData> | null = null;
let pendingSaveConfigItems: TPendingConfigItems = {};
const pendingListeners = new Set<(pending: boolean) => void>();

function notifyPendingListeners(isPending: boolean): void {
    for (const listener of pendingListeners) {
        listener(isPending);
    }
}

export function onSaveConfigPendingChange(listener: (pending: boolean) => void): () => void {
    pendingListeners.add(listener);
    return () => {
        pendingListeners.delete(listener);
    };
}

export function hasPendingSaveConfig(): boolean {
    return pendingSaveConfig !== null;
}

export function getPendingSaveConfigItems(): TPendingConfigItems {
    const copy: TPendingConfigItems = {};
    for (const [section, entries] of Object.entries(pendingSaveConfigItems)) {
        copy[section] = { ...entries };
    }
    return copy;
}

export function stageSaveConfig(patch: Partial<ISaveConfigData>, items?: TPendingConfigItems): void {
    pendingSaveConfig = pendingSaveConfig ? { ...pendingSaveConfig, ...patch } : { ...patch };
    if (items) {
        for (const [section, entries] of Object.entries(items)) {
            pendingSaveConfigItems[section] = { ...pendingSaveConfigItems[section], ...entries };
        }
    }
    notifyPendingListeners(true);
}

export function clearPendingSaveConfig(): void {
    const hadPending = pendingSaveConfig !== null || Object.keys(pendingSaveConfigItems).length > 0;
    pendingSaveConfig = null;
    pendingSaveConfigItems = {};
    if (hadPending) {
        notifyPendingListeners(false);
    }
}

export function getPrinterConfigPath(): string {
    const candidates: string[] = [];
    if (process.env.MARLINRAKER_DIR) {
        candidates.push(path.resolve(process.env.MARLINRAKER_DIR, "config/printer.toml"));
    }
    candidates.push(
        path.resolve(process.cwd(), "data/config/printer.toml"),
        path.resolve(process.cwd(), "config/printer.toml"),
        path.resolve(__dirname, "../../data/config/printer.toml"),
        path.resolve(__dirname, "../../config/printer.toml")
    );
    for (const candidate of candidates) {
        if (fs.existsSync(candidate)) {
            return candidate;
        }
    }
    return candidates[0];
}

function formatFileTimestamp(date: Date): string {
    const pad = (n: number): string => String(n).padStart(2, "0");
    const year = date.getFullYear();
    const month = pad(date.getMonth() + 1);
    const day = pad(date.getDate());
    const hours = pad(date.getHours());
    const minutes = pad(date.getMinutes());
    const seconds = pad(date.getSeconds());
    return `${year}${month}${day}_${hours}${minutes}${seconds}`;
}

export function backupPrinterConfigFile(configPath: string): string | undefined {
    try {
        if (!fs.existsSync(configPath)) return undefined;
        const stat = fs.statSync(configPath);
        const sourceDate = stat.mtime instanceof Date && !Number.isNaN(stat.mtime.getTime())
            ? stat.mtime
            : new Date();
        const stamp = formatFileTimestamp(sourceDate);
        const dir = path.dirname(configPath);
        const ext = path.extname(configPath) || ".toml";
        const baseName = path.basename(configPath, ext);
        let backupPath = path.join(dir, `${baseName}-${stamp}${ext}`);

        if (fs.existsSync(backupPath)) {
            backupPath = path.join(dir, `${baseName}-${stamp}_${Date.now()}${ext}`);
        }

        fs.copyFileSync(configPath, backupPath);
        return backupPath;
    } catch (_) {
        return undefined;
    }
}

function isVec2(val: unknown): val is TVec2 {
    return Array.isArray(val) && val.length === 2 && typeof val[0] === "number" && typeof val[1] === "number";
}

function isNumberMatrix(val: unknown): val is number[][] {
    return Array.isArray(val) && val.every((row) => Array.isArray(row) && row.every((n) => typeof n === "number"));
}

export function readSaveConfig(): ISaveConfigData {
    try {
        const configPath = getPrinterConfigPath();
        const raw = fs.readFileSync(configPath, "utf8");
        const markerIndex = raw.indexOf(SAVE_CONFIG_MARKER);
        if (markerIndex === -1) return {};

        const blockContent = raw.slice(markerIndex + SAVE_CONFIG_MARKER.length);
        const parsed = TOML.parse(blockContent) as { save_config?: unknown };
        const section = parsed.save_config;
        if (!section || typeof section !== "object") return {};

        const rec = section as Record<string, unknown>;
        const result: ISaveConfigData = {};

        if (typeof rec.z_offset === "number" && Number.isFinite(rec.z_offset)) {
            result.z_offset = rec.z_offset;
        }
        if (typeof rec.active_bed_mesh === "string" && rec.active_bed_mesh.length > 0) {
            result.active_bed_mesh = rec.active_bed_mesh;
        }

        if (rec.bed_mesh && typeof rec.bed_mesh === "object") {
            const profiles: Record<string, ISavedBedMeshProfile> = {};
            for (const [profileName, rawProfile] of Object.entries(rec.bed_mesh as Record<string, unknown>)) {
                if (!rawProfile || typeof rawProfile !== "object") continue;
                const p = rawProfile as Record<string, unknown>;
                if (isVec2(p.mesh_min) && isVec2(p.mesh_max) && isNumberMatrix(p.mesh_matrix)) {
                    profiles[profileName] = {
                        mesh_min: [p.mesh_min[0], p.mesh_min[1]],
                        mesh_max: [p.mesh_max[0], p.mesh_max[1]],
                        mesh_matrix: p.mesh_matrix.map((row) => [...row])
                    };
                }
            }
            result.bed_mesh = profiles;
        }

        return result;
    } catch (_) {
        return {};
    }
}

export function writeSaveConfig(patch: Partial<ISaveConfigData>, createBackup = false): void {
    try {
        const configPath = getPrinterConfigPath();
        const current = readSaveConfig();
        const merged: ISaveConfigData = {
            z_offset: patch.z_offset !== undefined ? patch.z_offset : current.z_offset,
            active_bed_mesh: "active_bed_mesh" in patch ? patch.active_bed_mesh : current.active_bed_mesh,
            bed_mesh: patch.bed_mesh !== undefined ? patch.bed_mesh : current.bed_mesh
        };

        let baseContent = "";
        if (fs.existsSync(configPath)) {
            if (createBackup) {
                backupPrinterConfigFile(configPath);
            }
            const raw = fs.readFileSync(configPath, "utf8");
            const markerIndex = raw.indexOf(SAVE_CONFIG_MARKER);
            baseContent = markerIndex === -1 ? raw.trimEnd() : raw.slice(0, markerIndex).trimEnd();
        }

        const saveConfigObj: Record<string, unknown> = {};
        if (merged.z_offset !== undefined && Number.isFinite(merged.z_offset)) {
            saveConfigObj.z_offset = Number(merged.z_offset.toFixed(4));
        }
        if (merged.active_bed_mesh !== undefined && merged.active_bed_mesh.length > 0) {
            saveConfigObj.active_bed_mesh = merged.active_bed_mesh;
        }
        if (merged.bed_mesh && Object.keys(merged.bed_mesh).length > 0) {
            const bedMeshObj: Record<string, unknown> = {};
            for (const [name, prof] of Object.entries(merged.bed_mesh)) {
                bedMeshObj[name] = {
                    mesh_min: [prof.mesh_min[0], prof.mesh_min[1]],
                    mesh_max: [prof.mesh_max[0], prof.mesh_max[1]],
                    mesh_matrix: prof.mesh_matrix
                };
            }
            saveConfigObj.bed_mesh = bedMeshObj;
        }

        const tomlSection = TOML.stringify({ save_config: saveConfigObj } as TOML.JsonMap).trim();
        const combined = [baseContent, SAVE_CONFIG_HEADER, tomlSection].filter(Boolean).join("\n\n") + "\n";

        fs.mkdirSync(path.dirname(configPath), { recursive: true });
        fs.writeFileSync(configPath, combined, "utf8");
    } catch (_) {
        // Ignoriere Schreibfehler, damit der Dienst weiterläuft
    }
}

export function commitPendingSaveConfig(): boolean {
    if (!pendingSaveConfig) return false;
    const patch = pendingSaveConfig;
    writeSaveConfig(patch, true);
    clearPendingSaveConfig();
    return true;
}

export interface IScrewPointConfig {
    name: string;
    x: number;
    y: number;
}

export interface IScrewsTiltAdjustConfig {
    screws: IScrewPointConfig[];
    speed: number;
    horizontalMoveZ: number;
    screwThread: string;
}

function parseScrewCoords(raw: unknown): [number, number] | null {
    if (Array.isArray(raw) && raw.length >= 2) {
        const x = Number(raw[0]);
        const y = Number(raw[1]);
        if (Number.isFinite(x) && Number.isFinite(y)) return [x, y];
    }
    if (typeof raw === "string") {
        const parts = raw.split(",").map((s) => Number.parseFloat(s.trim()));
        if (parts.length >= 2 && Number.isFinite(parts[0]) && Number.isFinite(parts[1])) {
            return [parts[0], parts[1]];
        }
    }
    return null;
}

export function readScrewsTiltAdjustConfig(): IScrewsTiltAdjustConfig {
    const fallback: IScrewsTiltAdjustConfig = {
        screws: [
            { name: "screw 1", x: 30, y: 30 },
            { name: "screw 2", x: 190, y: 30 },
            { name: "screw 3", x: 190, y: 190 },
            { name: "screw 4", x: 30, y: 190 }
        ],
        speed: 50,
        horizontalMoveZ: 10,
        screwThread: "CW-M4"
    };

    try {
        const configPath = getPrinterConfigPath();
        if (!fs.existsSync(configPath)) return fallback;
        const raw = fs.readFileSync(configPath, "utf8");
        const markerIndex = raw.indexOf(SAVE_CONFIG_MARKER);
        const headContent = markerIndex === -1 ? raw : raw.slice(0, markerIndex);
        const parsed = TOML.parse(headContent) as Record<string, unknown>;
        const section = parsed.screws_tilt_adjust;
        if (!section || typeof section !== "object") return fallback;

        const rec = section as Record<string, unknown>;
        const screws: IScrewPointConfig[] = [];

        for (let idx = 1; idx <= 16; idx++) {
            const coords = parseScrewCoords(rec[`screw${idx}`]);
            if (!coords) continue;
            const customName = rec[`screw${idx}_name`];
            const screwName = typeof customName === "string" && customName.trim().length > 0
                ? customName.trim()
                : `screw ${idx}`;
            screws.push({ name: screwName, x: coords[0], y: coords[1] });
        }

        const speedNum = typeof rec.speed === "number" ? rec.speed : Number.parseFloat(String(rec.speed ?? ""));
        const moveZNum = typeof rec.horizontal_move_z === "number"
            ? rec.horizontal_move_z
            : Number.parseFloat(String(rec.horizontal_move_z ?? ""));
        const threadStr = typeof rec.screw_thread === "string" && rec.screw_thread.trim().length > 0
            ? rec.screw_thread.trim()
            : fallback.screwThread;

        return {
            screws: screws.length > 0 ? screws : fallback.screws,
            speed: Number.isFinite(speedNum) && speedNum > 0 ? speedNum : fallback.speed,
            horizontalMoveZ: Number.isFinite(moveZNum) ? moveZNum : fallback.horizontalMoveZ,
            screwThread: threadStr
        };
    } catch (_) {
        return fallback;
    }
}
