import PrinterObject from "./PrinterObject";
import { config } from "../../Server";
import Utils from "../../util/Utils";
import MarlinRaker from "../../MarlinRaker";
import {
    getPendingSaveConfigItems,
    hasPendingSaveConfig,
    onSaveConfigPendingChange,
    readScrewsTiltAdjustConfig,
    TPendingConfigItems
} from "../../config/SaveConfig";

interface IObject {
    config: unknown;
    settings: unknown;
    save_config_pending: boolean;
    save_config_pending_items: TPendingConfigItems;
}

class ConfigFileObject extends PrinterObject<IObject> {

    public readonly name = "configfile";
    private readonly marlinRaker: MarlinRaker;

    public constructor(marlinRaker: MarlinRaker) {
        super();
        this.marlinRaker = marlinRaker;

        this.marlinRaker.on("stateChange", this.emit.bind(this));
        onSaveConfigPendingChange(() => {
            this.emit();
        });
    }

    protected get(): IObject {
        let klipperPseudoConfig = { ...config.klipperPseudoConfig };

        if (this.marlinRaker.printer) {
            const limits = this.marlinRaker.printer.limits;
            klipperPseudoConfig = {
                ...klipperPseudoConfig,
                printer: {
                    kinematics: "cartesian",
                    max_velocity: Math.min(limits.maxFeedrate[0], limits.maxFeedrate[1]),
                    max_accel: Math.min(limits.maxAccel[1], limits.maxAccel[1]),
                    max_z_velocity: limits.maxFeedrate[2],
                    max_z_accel: limits.maxAccel[2]
                }
            };
        }

        const screwsCfg = readScrewsTiltAdjustConfig();
        if (screwsCfg.screws.length > 0) {
            const screwsSection: Record<string, unknown> = {
                speed: screwsCfg.speed,
                horizontal_move_z: screwsCfg.horizontalMoveZ,
                screw_thread: screwsCfg.screwThread
            };
            screwsCfg.screws.forEach((s, idx) => {
                screwsSection[`screw${idx + 1}`] = [s.x, s.y];
                screwsSection[`screw${idx + 1}_name`] = s.name;
            });
            klipperPseudoConfig = {
                ...klipperPseudoConfig,
                screws_tilt_adjust: screwsSection
            };
        }

        return {
            config: klipperPseudoConfig,
            settings: Utils.toLowerCaseKeys(klipperPseudoConfig),
            save_config_pending: hasPendingSaveConfig(),
            save_config_pending_items: getPendingSaveConfigItems()
        };
    }
}

export default ConfigFileObject;
