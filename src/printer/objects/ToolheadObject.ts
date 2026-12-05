import PrinterObject from "./PrinterObject";
import { config } from "../../Server";
import { TVec3 } from "../../util/Utils";
import MarlinRaker from "../../MarlinRaker";

interface IObject {
    homed_axes: string;
    print_time: number;
    estimated_print_time: number;
    extruder: string;
    position: number[];
    max_velocity?: number;
    max_accel?: number;
    max_accel_to_decel?: number;
    square_corner_velocity?: number;
    axis_minimum: number[];
    axis_maximum: number[];
}

class ToolheadObject extends PrinterObject<IObject> {

    public readonly name = "toolhead";
    private readonly marlinRaker: MarlinRaker;
    private readonly printVolume: TVec3;

    public constructor(marlinRaker: MarlinRaker) {
        super();
        this.marlinRaker = marlinRaker;

        setInterval(() => {
            if (this.isAvailable()) this.emit();
        }, 250);

        this.marlinRaker.on("stateChange", (state) => {
            if (state === "ready") {
                this.marlinRaker.printer?.on("homedAxesChange", this.emit.bind(this));
                this.marlinRaker.printer?.on("limitsChange", this.emit.bind(this));
            }
        });

        this.printVolume = config.getGeneric<TVec3>("printer.print_volume",
            [220, 220, 240], (x): x is TVec3 =>
                typeof x === "object" && Array.isArray(x) && x.length === 3
        );
    }

    protected get(): IObject {
        const printer = this.marlinRaker.printer;
        const maxFeedrate = printer?.limits.maxFeedrate ?? [300, 300, 5];
        const maxAccel = printer?.limits.maxAccel ?? [3000, 3000, 100];
        const maxVel = Math.min(maxFeedrate[0], maxFeedrate[1]);
        const maxAcc = Math.min(maxAccel[0], maxAccel[1]);

        return {
            homed_axes: printer?.getHomedAxesString() ?? "",
            print_time: 0,
            estimated_print_time: 0,
            extruder: "extruder",
            position: printer?.actualPosition ?? [0, 0, 0, 0],
            max_velocity: maxVel,
            max_accel: maxAcc,
            max_accel_to_decel: (printer as unknown as { overrideMaxAccelToDecel?: number }).overrideMaxAccelToDecel ?? maxAcc / 2,
            square_corner_velocity: (printer as unknown as { overrideSquareCornerVelocity?: number }).overrideSquareCornerVelocity ?? 5,
            axis_minimum: [0, 0, 0, 0],
            axis_maximum: [...this.printVolume, 0]
        };
    }

    public isAvailable(): boolean {
        return this.marlinRaker.state === "ready";
    }
}

export default ToolheadObject;
