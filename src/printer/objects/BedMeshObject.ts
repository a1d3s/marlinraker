import fs from "fs";
import path from "path";
import PrinterObject from "./PrinterObject";
import { TVec2 } from "../../util/Utils";
import MarlinRaker from "../../MarlinRaker";
import { config } from "../../Server";

interface IBedMeshParams {
    min_x: number;
    max_x: number;
    min_y: number;
    max_y: number;
    x_count: number;
    y_count: number;
    mesh_x_pps: number;
    mesh_y_pps: number;
    algo: string;
    tension: number;
}

interface IBedMeshStoreData {
    activeProfile?: string;
    profiles: Record<string, IBedMeshProfile>;
}

interface IBedMeshProfile {
    points: number[][];
    mesh_matrix: number[][];
    probed_matrix: number[][];
    mesh_min: TVec2;
    mesh_max: TVec2;
    mesh_params: IBedMeshParams;
}

interface IObject {
    profile_name: string;
    mesh_min: TVec2;
    mesh_max: TVec2;
    probed_matrix?: number[][];
    mesh_matrix?: number[][];
    profiles?: Record<string, IBedMeshProfile>;
}

class BedMeshObject extends PrinterObject<IObject> {

    public readonly name = "bed_mesh";
    private readonly marlinRaker: MarlinRaker;
    private readonly isBedMesh: boolean;
    private profile?: string;
    private min: TVec2;
    private max: TVec2;
    private grid: number[][];
    private profiles: Record<string, IBedMeshProfile> = {};
    private readonly storePath: string;

    public constructor(marlinRaker: MarlinRaker) {
        super();

        this.marlinRaker = marlinRaker;
        this.isBedMesh = config.getBoolean("printer.bed_mesh", false);
        this.min = [0, 0];
        this.max = [0, 0];
        this.grid = [[]];
        this.storePath = path.resolve(process.cwd(), "data/bed_mesh_profiles.json");
        this.loadFromDisk();

        if (this.isBedMesh) {
            this.marlinRaker.on("stateChange", (state) => {
                if (state === "ready") {
                    this.marlinRaker.printer?.on("updateBedMesh", (bedMesh) => {
                        Object.assign(this, bedMesh);
                        const profileKey = bedMesh.profile || "default";
                        this.profiles[profileKey] = this.createProfileEntry(this.grid, this.min, this.max);
                        this.saveToDisk();
                        this.emit();
                    });
                }
            });
        }
    }

    private createProfileEntry(grid: number[][], min: TVec2, max: TVec2): IBedMeshProfile {
        const yCount = grid.length;
        const xCount = grid[0]?.length ?? 0;
        return {
            points: grid.map((row) => [...row]),
            mesh_matrix: grid.map((row) => [...row]),
            probed_matrix: grid.map((row) => [...row]),
            mesh_min: [...min] as TVec2,
            mesh_max: [...max] as TVec2,
            mesh_params: {
                min_x: min[0],
                max_x: max[0],
                min_y: min[1],
                max_y: max[1],
                x_count: xCount,
                y_count: yCount,
                mesh_x_pps: 0,
                mesh_y_pps: 0,
                algo: "lagrange",
                tension: 0.2
            }
        };
    }

    private loadFromDisk(): void {
        try {
            const raw = fs.readFileSync(this.storePath, "utf8");
            const parsed = JSON.parse(raw) as IBedMeshStoreData;
            this.profiles = parsed.profiles;
            if (parsed.activeProfile !== undefined && Object.prototype.hasOwnProperty.call(this.profiles, parsed.activeProfile)) {
                const prof = this.profiles[parsed.activeProfile];
                this.profile = parsed.activeProfile;
                this.grid = prof.mesh_matrix.map((row) => [...row]);
                this.min = [...prof.mesh_min] as TVec2;
                this.max = [...prof.mesh_max] as TVec2;
            }
        } catch (_) {
            // Ignoriere defekte oder unlesbare Store-Datei beim Start
        }
    }

    private saveToDisk(): void {
        try {
            fs.mkdirSync(path.dirname(this.storePath), { recursive: true });
            const payload: IBedMeshStoreData = {
                activeProfile: this.profile,
                profiles: this.profiles
            };
            fs.writeFileSync(this.storePath, JSON.stringify(payload, null, 2), "utf8");
        } catch (_) {
            // Ignoriere Schreibfehler, damit der Dienst weiterläuft
        }
    }

    public clearMesh(): void {
        this.profile = undefined;
        this.grid = [[]];
        this.saveToDisk();
        this.emit();
    }

    public saveProfile(name: string): void {
        if (!name) return;
        this.profiles[name] = this.createProfileEntry(this.grid, this.min, this.max);
        this.saveToDisk();
        this.emit();
    }

    public loadProfile(name: string): boolean {
        const prof = Object.prototype.hasOwnProperty.call(this.profiles, name)
            ? this.profiles[name]
            : undefined;
        if (!prof) return false;
        this.grid = prof.mesh_matrix.map((r) => [...r]);
        this.min = [...prof.mesh_min] as TVec2;
        this.max = [...prof.mesh_max] as TVec2;
        this.profile = name;
        this.saveToDisk();
        this.emit();
        return true;
    }

    public removeProfile(name: string): boolean {
        if (!Object.prototype.hasOwnProperty.call(this.profiles, name)) return false;
        const nextProfiles: Record<string, IBedMeshProfile> = {};
        for (const [key, value] of Object.entries(this.profiles)) {
            if (key !== name) {
                nextProfiles[key] = value;
            }
        }
        if (this.profile === name) {
            this.profile = undefined;
        }
        this.profiles = nextProfiles;
        this.saveToDisk();
        this.emit();
        return true;
    }

    protected get(): IObject {
        const clonedProfiles: Record<string, IBedMeshProfile> = {};
        for (const [key, prof] of Object.entries(this.profiles)) {
            clonedProfiles[key] = this.createProfileEntry(prof.mesh_matrix, prof.mesh_min, prof.mesh_max);
        }
        return {
            profile_name: this.profile ?? "",
            mesh_min: [...this.min] as TVec2,
            mesh_max: [...this.max] as TVec2,
            mesh_matrix: this.grid.map((row) => [...row]),
            probed_matrix: this.grid.map((row) => [...row]),
            profiles: clonedProfiles
        };
    }

    public isAvailable(): boolean {
        return this.isBedMesh;
    }
}

export default BedMeshObject;