import path from "path"
import { describe, expect, it } from "vitest"
import { resolveLogDir } from "../src/modules/paypal/utils/request-logger"

/**
 * The request log must not be written where `medusa develop` watches for
 * changes: every logged request restarted the dev server, and each restart
 * logged the admin out (sessions are in memory without Redis).
 */
describe("resolveLogDir", () => {
  const project = path.resolve("/srv/my-store")

  it("defaults to .medusa/paypal-logs in the project, which the dev watcher ignores", () => {
    expect(resolveLogDir(undefined, project)).toBe(
      path.join(project, ".medusa", "paypal-logs")
    )
    expect(resolveLogDir("", project)).toBe(
      path.join(project, ".medusa", "paypal-logs")
    )
    expect(resolveLogDir("   ", project)).toBe(
      path.join(project, ".medusa", "paypal-logs")
    )
  })

  it("never defaults to a plain logs folder inside the project", () => {
    expect(resolveLogDir(undefined, project)).not.toBe(
      path.join(project, "logs")
    )
  })

  it("uses the project root when running the built server from .medusa/server", () => {
    const builtServer = path.join(project, ".medusa", "server")
    // Not .medusa/server/.medusa/paypal-logs, which every build would wipe.
    expect(resolveLogDir(undefined, builtServer)).toBe(
      path.join(project, ".medusa", "paypal-logs")
    )
  })

  it("only treats a real .medusa/server directory as the built server", () => {
    const lookalike = path.join(project, "medusa", "server")
    expect(resolveLogDir(undefined, lookalike)).toBe(
      path.join(lookalike, ".medusa", "paypal-logs")
    )
  })

  it("honors PAYPAL_LOG_DIR, absolute or relative", () => {
    const absolute = path.resolve("/var/log/paypal")
    expect(resolveLogDir(absolute, project)).toBe(absolute)
    expect(resolveLogDir("  custom-logs  ", project)).toBe(
      path.resolve("custom-logs")
    )
  })
})
