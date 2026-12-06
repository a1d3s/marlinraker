import fs from "fs";
import path from "path";
import { IMethodExecutor, TSender } from "./IMethodExecutor";
import MarlinRaker from "../../MarlinRaker";
import { logger } from "../../Server";

interface IParams {
    filename?: string;
}

interface IResult {
    result: string;
}

class ServerDatabaseDeleteBackupExecutor implements IMethodExecutor<IParams, IResult> {

    public readonly name = "server.database.delete_backup";
    public readonly httpMethod = "delete";
    private readonly marlinRaker: MarlinRaker;

    public constructor(marlinRaker: MarlinRaker) {
        this.marlinRaker = marlinRaker;
    }

    public async invoke(_: TSender, params: Partial<IParams>): Promise<IResult> {
        if (!params.filename || typeof params.filename !== "string") {
            throw new Error("Missing filename");
        }

        const safeName = path.basename(params.filename.trim());
        const backupDir = path.resolve(process.cwd(), "backups");
        const targetPath = path.resolve(backupDir, safeName);

        if (!targetPath.startsWith(backupDir + path.sep)) {
            throw new Error("Invalid backup path");
        }

        const existed = fs.existsSync(targetPath);
        if (existed) {
            fs.unlinkSync(targetPath);
        }

        const existing = (await this.marlinRaker.database.getItem("moonraker", "backups")) as string[] | null;
        if (Array.isArray(existing)) {
            const filtered = existing.filter((item) => item !== safeName);
            await this.marlinRaker.database.addItem("moonraker", "backups", filtered);
        }

        logger.info(`Database backup delete for "${safeName}" (existed=${existed})`);

        return {
            result: "ok"
        };
    }
}

export default ServerDatabaseDeleteBackupExecutor;
