/**
 * Opt-in request/response file logger for the PayPal integration.
 *
 * Purpose: produce a complete, human-readable log of the HTTP traffic between
 * this plugin and PayPal (outbound) plus the plugin's own API routes (inbound),
 * so it can be exported and handed to PayPal's integration-review team.
 *
 * Disabled by default. Turned on from the admin settings (the
 * `additional_settings.debug_logging` flag, synced into this module via
 * `setRequestLoggingEnabled`) or, as a convenience, by the `PAYPAL_REQUEST_LOG`
 * env var. When off, every entry point here is a cheap no-op.
 *
 * The log intentionally KEEPS the `PayPal-Partner-Attribution-Id` (BN code)
 * header — PayPal validates it during review — while redacting credentials
 * (Authorization headers, access/refresh tokens, client secrets, raw card
 * fields) so the exported file is safe to share.
 */
/** Sync the on/off flag from the persisted `additional_settings.debug_logging`. */
export declare function setRequestLoggingEnabled(enabled: boolean): void;
/** Whether request/response logging is currently active in this process. */
export declare function isRequestLoggingEnabled(): boolean;
/** Deep-copy `value` with the values of sensitive keys replaced. */
export declare function redactBody(value: unknown, depth?: number): unknown;
/**
 * Where the request log is written: `PAYPAL_LOG_DIR` when set, otherwise
 * `<project>/.medusa/paypal-logs`.
 *
 * The default used to be `<cwd>/logs`. `medusa develop` restarts the server
 * whenever a file changes inside the project, so every logged request
 * restarted it — and with in-memory sessions each restart logged the admin
 * out. `.medusa` is ignored by that watcher (and by git in Medusa projects).
 * The built server runs from `<project>/.medusa/server`, which each build
 * wipes, so the project root is used there too and the logs survive rebuilds.
 */
export declare function resolveLogDir(envDir?: string | undefined, cwd?: string): string;
/** Absolute path of the log file for the current day. */
export declare function getCurrentLogFilePath(): string;
export type OutboundLog = {
    method: string;
    url: string;
    requestHeaders?: unknown;
    requestBody?: unknown;
    status?: number;
    statusText?: string;
    responseHeaders?: unknown;
    responseBody?: unknown;
    durationMs?: number;
    error?: unknown;
};
/** Append one outbound (plugin → PayPal / onboarding service) call. */
export declare function logOutbound(entry: OutboundLog): void;
export type InboundLog = {
    method: string;
    path: string;
    query?: unknown;
    requestHeaders?: unknown;
    requestBody?: unknown;
    status?: number;
    responseBody?: unknown;
    durationMs?: number;
};
/** Append one inbound (client → plugin API route) request. */
export declare function logInbound(entry: InboundLog): void;
export type LogFileInfo = {
    name: string;
    size: number;
    modified: string;
};
/** List the available daily log files, newest first. */
export declare function listLogFiles(): LogFileInfo[];
/**
 * Resolve a requested log file name to an absolute path INSIDE the log dir, or
 * null if it escapes the dir / doesn't exist. Guards against path traversal.
 */
export declare function resolveLogFile(name?: string): string | null;
//# sourceMappingURL=request-logger.d.ts.map