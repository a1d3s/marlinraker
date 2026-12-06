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

interface IBackupSnapshot {
    history?: unknown;
    totals?: unknown;
    webcams?: unknown;
}

class ServerDatabaseRestoreExecutor implements IMethodExecutor<IParams, IResult> {

    public readonly name = "server.database.restore";
    public readonly httpMethod = "post";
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

        if (!fs.existsSync(targetPath)) {
            throw new Error("Backup file not found");
        }

        const raw = fs.readFileSync(targetPath, "utf8");
        const snapshot = JSON.parse(raw) as IBackupSnapshot;

        const historyCount = Array.isArray(snapshot.history) ? snapshot.history.length : 0;
        const webcamCount = Array.isArray(snapshot.webcams) ? snapshot.webcams.length : 0;

        if (Array.isArray(snapshot.history)) {
            await this.marlinRaker.database.addItem("history", "jobs", snapshot.history);
        }
        if (snapshot.totals && typeof snapshot.totals === "object") {
            await this.marlinRaker.database.addItem("history", "totals", snapshot.totals);
        }
        if (Array.isArray(snapshot.webcams)) {
            await this.marlinRaker.database.addItem("webcams", "items", snapshot.webcams);
        }

        logger.info(`Database backup restore from "${safeName}" (history=${historyCount}, webcams=${webcamCount})`);

        return {
            result: "ok"
        };
    }
}

export default ServerDatabaseRestoreExecutor;
