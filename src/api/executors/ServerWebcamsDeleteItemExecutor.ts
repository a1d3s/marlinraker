import { IMethodExecutor, TSender } from "./IMethodExecutor";
import MarlinRaker from "../../MarlinRaker";
import { IWebcamItem, loadWebcams, saveWebcams } from "./ServerWebcamsListExecutor";

interface IDeleteParams {
    uid: string;
}

interface IResult {
    webcam?: IWebcamItem;
}

class ServerWebcamsDeleteItemExecutor implements IMethodExecutor<IDeleteParams, IResult> {

    public readonly name = "server.webcams.delete_item";
    public readonly httpMethod = "delete";
    private readonly marlinRaker: MarlinRaker;

    public constructor(marlinRaker: MarlinRaker) {
        this.marlinRaker = marlinRaker;
    }

    public async invoke(_: TSender, params: Partial<IDeleteParams>): Promise<IResult> {
        if (!params.uid) {
            throw new Error("Missing uid");
        }
        const webcams = await loadWebcams(this.marlinRaker);
        const idx = webcams.findIndex((item) => item.uid === params.uid);
        if (idx === -1) {
            return {};
        }
        const [removed] = webcams.splice(idx, 1);
        await saveWebcams(this.marlinRaker, webcams);
        return { webcam: removed };
    }
}

export default ServerWebcamsDeleteItemExecutor;
