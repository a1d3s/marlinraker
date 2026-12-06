import fs from "fs";
import path from "path";
import { IMethodExecutor, TSender } from "./IMethodExecutor";
import MarlinRaker from "../../MarlinRaker";

interface IParams {
    filename?: string;
}

interface IResult {
    result: string;
    backup_path: string;
}

class ServerDatabaseBackupExecutor implements IMethodExecutor<IParams, IResult> {

    public readonly name = "server.database.post_backup";
    public readonly httpMethod = "post";
    private readonly marlinRaker: MarlinRaker;

    public constructor(marlinRaker: MarlinRaker) {
        this.marlinRaker = marlinRaker;
    }

    public async invoke(_: TSender, params: Partial<IParams>): Promise<IResult> {
        const rawName = params.filename && params.filename.trim().length > 0
            ? params.filename.trim()
            : `backup-${Date.now()}.db`;
        const safeName = path.basename(rawName);

        const backupDir = path.resolve(process.cwd(), "backups");
        fs.mkdirSync(backupDir, { recursive: true });

        const fullPath = path.join(backupDir, safeName);
        const snapshot = {
            created_at: new Date().toISOString(),
            filename: safeName,
            history: await this.marlinRaker.database.getItem("history", "jobs") ?? [],
            totals: await this.marlinRaker.database.getItem("history", "totals") ?? {},
            webcams: await this.marlinRaker.database.getItem("webcams", "items") ?? []
        };
        fs.writeFileSync(fullPath, JSON.stringify(snapshot, null, 2), "utf8");

        const existing = (await this.marlinRaker.database.getItem("moonraker", "backups")) as string[] | null;
        const backups = Array.isArray(existing) ? existing : [];
        if (!backups.includes(safeName)) {
            backups.push(safeName);
            await this.marlinRaker.database.addItem("moonraker", "backups", backups);
        }

        return {
            result: "ok",
            backup_path: safeName
        };
    }
}

export default ServerDatabaseBackupExecutor;
