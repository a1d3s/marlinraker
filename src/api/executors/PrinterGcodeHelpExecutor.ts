import { IMethodExecutor, TSender } from "./IMethodExecutor";

type TResult = Record<string, string>;

class PrinterGcodeHelpExecutor implements IMethodExecutor<undefined, TResult> {

    public readonly name = "printer.gcode.help";

    public invoke(_: TSender, __: undefined): TResult {
        return {
            Z_OFFSET_APPLY_ENDSTOP: "Apply Z offset to endstop"
        };
    }
}

export default PrinterGcodeHelpExecutor;
