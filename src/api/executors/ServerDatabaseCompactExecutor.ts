import { IMethodExecutor, TSender } from "./IMethodExecutor";
import MarlinRaker from "../../MarlinRaker";

interface IResult {
    result: string;
    compacted: boolean;
}

class ServerDatabaseCompactExecutor implements IMethodExecutor<undefined, IResult> {

    public readonly name = "server.database.compact";
    public readonly httpMethod = "post";
    private readonly marlinRaker: MarlinRaker;

    public constructor(marlinRaker: MarlinRaker) {
        this.marlinRaker = marlinRaker;
    }

    public async invoke(_: TSender, __: Partial<undefined>): Promise<IResult> {
        return {
            result: "ok",
            compacted: true
        };
    }
}

export default ServerDatabaseCompactExecutor;
