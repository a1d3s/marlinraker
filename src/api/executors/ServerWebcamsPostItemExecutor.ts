import { randomUUID } from "crypto";
import { IMethodExecutor, TSender } from "./IMethodExecutor";
import MarlinRaker from "../../MarlinRaker";
import { IWebcamItem, loadWebcams, saveWebcams } from "./ServerWebcamsListExecutor";

interface IResult {
    webcam: IWebcamItem;
}

class ServerWebcamsPostItemExecutor implements IMethodExecutor<Partial<IWebcamItem>, IResult> {

    public readonly name = "server.webcams.post_item";
    public readonly httpMethod = "post";
    private readonly marlinRaker: MarlinRaker;

    public constructor(marlinRaker: MarlinRaker) {
        this.marlinRaker = marlinRaker;
    }

    public async invoke(_: TSender, params: Partial<IWebcamItem>): Promise<IResult> {
        const webcams = await loadWebcams(this.marlinRaker);
        const uid = typeof params.uid === "string" && params.uid.trim().length > 0
            ? params.uid.trim()
            : randomUUID();

        const existingIndex = webcams.findIndex((item) => item.uid === uid);
        const current = existingIndex >= 0 ? webcams[existingIndex] : undefined;

        const webcam: IWebcamItem = {
            ...current,
            ...params,
            uid,
            name: typeof params.name === "string" && params.name.trim().length > 0
                ? params.name.trim()
                : current?.name ?? "Webcam",
            enabled: params.enabled ?? current?.enabled ?? true
        };

        if (existingIndex >= 0) {
            webcams[existingIndex] = webcam;
        } else {
            webcams.push(webcam);
        }

        await saveWebcams(this.marlinRaker, webcams);
        return { webcam };
    }
}

export default ServerWebcamsPostItemExecutor;
