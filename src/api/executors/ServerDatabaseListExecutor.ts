import fs from "fs";
import path from "path";
import { IMethodExecutor, TSender } from "./IMethodExecutor";
import MarlinRaker from "../../MarlinRaker";

interface IResult {
    namespaces: string[];
    backups: string[];
}

class ServerDatabaseListExecutor implements IMethodExecutor<undefined, IResult> {

    public readonly name = "server.database.list";
    private readonly marlinRaker: MarlinRaker;

    public constructor(marlinRaker: MarlinRaker) {
        this.marlinRaker = marlinRaker;
    }

    public async invoke(_: TSender, __: undefined): Promise<IResult> {
        const backupDir = path.resolve(process.cwd(), "backups");
        let backups: string[] = [];

        if (fs.existsSync(backupDir)) {
            backups = fs.readdirSync(backupDir, { withFileTypes: true })
                .filter((entry) => entry.isFile())
                .map((entry) => entry.name);
        }

        return {
            namespaces: await this.marlinRaker.database.getNamespaces(),
            backups
        };
    }
}

export default ServerDatabaseListExecutor;
