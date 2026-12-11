import PrinterObject from "./PrinterObject";
import MarlinRaker from "../../MarlinRaker";

export interface IScrewTiltResultEntry {
    adjust: string;
    z: number;
    is_base: boolean;
}

export interface IScrewsTiltAdjustStatus {
    error: boolean;
    max_deviation: number | null;
    results: Record<string, IScrewTiltResultEntry>;
}

class ScrewsTiltAdjustObject extends PrinterObject<IScrewsTiltAdjustStatus> {

    public readonly name = "screws_tilt_adjust";
    private readonly marlinRaker: MarlinRaker;
    private status: IScrewsTiltAdjustStatus = {
        error: false,
        max_deviation: null,
        results: {}
    };

    public constructor(marlinRaker: MarlinRaker) {
        super();
        this.marlinRaker = marlinRaker;
    }

    public setResults(results: Record<string, IScrewTiltResultEntry>): void {
        this.status = {
            error: false,
            max_deviation: null,
            results
        };
        this.emit();
    }

    public clearResults(): void {
        this.status = {
            error: false,
            max_deviation: null,
            results: {}
        };
        this.emit();
    }

    protected get(): IScrewsTiltAdjustStatus {
        return this.status;
    }

    public isAvailable(): boolean {
        return this.marlinRaker.state === "ready";
    }
}

export default ScrewsTiltAdjustObject;
