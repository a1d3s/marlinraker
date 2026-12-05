import { IMethodExecutor, TSender } from "./IMethodExecutor";
import { Socket } from "net";
import MarlinRaker from "../../MarlinRaker";

class AccessOneshotTokenExecutor implements IMethodExecutor<undefined, string> {

    public readonly name = "access.oneshot_token";
    private readonly marlinRaker: MarlinRaker;

    public constructor(marlinRaker: MarlinRaker) {
        this.marlinRaker = marlinRaker;
    }

    public invoke(sender: TSender, _: undefined): string {
        const socket = sender instanceof Socket ? sender : ({} as Socket);
        return this.marlinRaker.accessManager.generateOneshotToken(socket);
    }
}

export default AccessOneshotTokenExecutor;
