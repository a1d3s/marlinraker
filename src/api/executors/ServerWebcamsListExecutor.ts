import { IMethodExecutor } from "./IMethodExecutor";
import MarlinRaker from "../../MarlinRaker";

export interface IWebcamItem {
    uid: string;
    name: string;
    location?: string;
    service?: string;
    target_fps?: number;
    target_fps_idle?: number;
    stream_url?: string;
    snapshot_url?: string;
    flip_horizontal?: boolean;
    flip_vertical?: boolean;
    rotation?: number;
    aspect_ratio?: string;
    enabled?: boolean;
    extra_data?: Record<string, unknown>;
}

interface IResult {
    webcams: IWebcamItem[];
}

export async function loadWebcams(marlinRaker: MarlinRaker): Promise<IWebcamItem[]> {
    const db = marlinRaker.database as unknown as {
        getItem?: (ns: string, key: string) => Promise<unknown>;
    };
    if (typeof db.getItem === "function") {
        const stored = await db.getItem("webcams", "items");
        if (Array.isArray(stored)) {
            return stored as IWebcamItem[];
        }
    }
    return [];
}

export async function saveWebcams(marlinRaker: MarlinRaker, items: IWebcamItem[]): Promise<void> {
    await marlinRaker.database.addItem("webcams", "items", items);
}

class ServerWebcamsListExecutor implements IMethodExecutor<Record<string, never>, IResult> {

    public readonly name = "server.webcams.list";
    public readonly httpMethod = "get";
    private readonly marlinRaker: MarlinRaker;

    public constructor(marlinRaker: MarlinRaker) {
        this.marlinRaker = marlinRaker;
    }

    public async invoke(): Promise<IResult> {
        const webcams = await loadWebcams(this.marlinRaker);
        return { webcams };
    }
}

export default ServerWebcamsListExecutor;
