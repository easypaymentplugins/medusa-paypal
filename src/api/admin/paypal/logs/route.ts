import fs from "fs"
import path from "path"
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import {
  isRequestLoggingEnabled,
  listLogFiles,
  resolveLogFile,
} from "../../../../modules/paypal/utils/request-logger"

/**
 * GET /admin/paypal/logs
 *   → { enabled, files: [{ name, size, modified }] }
 *
 * GET /admin/paypal/logs?file=<name>&download=1  (file optional → newest)
 *   → the raw log file as a text/plain attachment, for sending to PayPal.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  try {
    const query = req.query as Record<string, string | undefined>
    const wantsDownload =
      query.download === "1" ||
      query.download === "true" ||
      typeof query.file === "string"

    if (wantsDownload) {
      const filePath = resolveLogFile(query.file)
      if (!filePath) {
        return res.status(404).json({ message: "Log file not found" })
      }
      const name = path.basename(filePath)
      res.setHeader("Content-Type", "text/plain; charset=utf-8")
      res.setHeader("Content-Disposition", `attachment; filename="${name}"`)
      return res.send(fs.readFileSync(filePath, "utf8"))
    }

    return res.json({
      enabled: isRequestLoggingEnabled(),
      files: listLogFiles(),
    })
  } catch (e: unknown) {
    console.error(
      "[PayPal] logs GET failed:",
      e instanceof Error ? e.message : e
    )
    return res.status(500).json({ message: "Failed to read PayPal logs" })
  }
}
