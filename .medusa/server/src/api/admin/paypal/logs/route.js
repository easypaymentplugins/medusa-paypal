"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.GET = GET;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const request_logger_1 = require("../../../../modules/paypal/utils/request-logger");
/**
 * GET /admin/paypal/logs
 *   → { enabled, files: [{ name, size, modified }] }
 *
 * GET /admin/paypal/logs?file=<name>&download=1  (file optional → newest)
 *   → the raw log file as a text/plain attachment, for sending to PayPal.
 */
async function GET(req, res) {
    try {
        const query = req.query;
        const wantsDownload = query.download === "1" ||
            query.download === "true" ||
            typeof query.file === "string";
        if (wantsDownload) {
            const filePath = (0, request_logger_1.resolveLogFile)(query.file);
            if (!filePath) {
                return res.status(404).json({ message: "Log file not found" });
            }
            const name = path_1.default.basename(filePath);
            res.setHeader("Content-Type", "text/plain; charset=utf-8");
            res.setHeader("Content-Disposition", `attachment; filename="${name}"`);
            return res.send(fs_1.default.readFileSync(filePath, "utf8"));
        }
        return res.json({
            enabled: (0, request_logger_1.isRequestLoggingEnabled)(),
            files: (0, request_logger_1.listLogFiles)(),
        });
    }
    catch (e) {
        console.error("[PayPal] logs GET failed:", e instanceof Error ? e.message : e);
        return res.status(500).json({ message: "Failed to read PayPal logs" });
    }
}
//# sourceMappingURL=route.js.map