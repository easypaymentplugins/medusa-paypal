"use strict";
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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.setRequestLoggingEnabled = setRequestLoggingEnabled;
exports.isRequestLoggingEnabled = isRequestLoggingEnabled;
exports.redactBody = redactBody;
exports.resolveLogDir = resolveLogDir;
exports.getCurrentLogFilePath = getCurrentLogFilePath;
exports.logOutbound = logOutbound;
exports.logInbound = logInbound;
exports.listLogFiles = listLogFiles;
exports.resolveLogFile = resolveLogFile;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
// ---------------------------------------------------------------------------
// Enable flag
// ---------------------------------------------------------------------------
/**
 * `PAYPAL_REQUEST_LOG=1|true|yes|on` forces logging on regardless of the admin
 * setting — handy on a box where you can't reach the admin UI. The admin
 * setting controls the process-local flag below.
 */
const ENV_FORCE_ON = /^(1|true|yes|on)$/i.test((process.env.PAYPAL_REQUEST_LOG || "").trim());
let settingEnabled = false;
/** Sync the on/off flag from the persisted `additional_settings.debug_logging`. */
function setRequestLoggingEnabled(enabled) {
    settingEnabled = !!enabled;
}
/** Whether request/response logging is currently active in this process. */
function isRequestLoggingEnabled() {
    return ENV_FORCE_ON || settingEnabled;
}
// ---------------------------------------------------------------------------
// Redaction
// ---------------------------------------------------------------------------
// Body keys whose VALUES must never hit the exported file. Card fields are
// included even though they normally never reach the backend (the JS SDK sends
// them straight to PayPal) — defence in depth for the advanced-card flow.
//
// `authorization(?!s$)`: redact `authorization`, `authorization_code`, … but
// not PayPal's `payments.authorizations` collection, which holds the
// authorization id, status, amount and expiry a reviewer needs to see and no
// credential. `client_token` is the JS SDK token, which embeds a live access
// token.
const SENSITIVE_BODY_KEY_RE = /secret|password|client_secret|client_token|access_token|refresh_token|authorization(?!s$)|auth_code|code_verifier|api[_-]?key|private[_-]?key|security_code|\bcvv2?\b|card[_-]?number|(^|_)number$|expiry|exp_(month|year)/i;
// Request/response HEADER names to redact. The BN code header is deliberately
// NOT here — PayPal needs to see it in the log.
const SENSITIVE_HEADER_RE = /^(authorization|proxy-authorization|cookie|set-cookie|x-api-key)$/i;
const REDACTED = "[REDACTED]";
/** Deep-copy `value` with the values of sensitive keys replaced. */
function redactBody(value, depth = 0) {
    if (depth > 8 || value === null || typeof value !== "object") {
        return value;
    }
    if (Array.isArray(value)) {
        return value.slice(0, 200).map((v) => redactBody(v, depth + 1));
    }
    const out = {};
    for (const [k, v] of Object.entries(value)) {
        out[k] = SENSITIVE_BODY_KEY_RE.test(k) ? REDACTED : redactBody(v, depth + 1);
    }
    return out;
}
function redactHeaders(headers) {
    const out = {};
    for (const [k, v] of Object.entries(headers)) {
        out[k] = SENSITIVE_HEADER_RE.test(k) ? REDACTED : v;
    }
    return out;
}
/** Best-effort parse + redact of a body that may be JSON, form-encoded, or text. */
function redactSerializedBody(body) {
    if (body === undefined || body === null)
        return "";
    // Already a plain object/array (inbound res.json payloads).
    if (typeof body === "object" && !(body instanceof Uint8Array)) {
        try {
            return JSON.stringify(redactBody(body), null, 2);
        }
        catch {
            return "[unserializable object]";
        }
    }
    const text = String(body);
    if (!text)
        return "";
    const trimmed = text.trim();
    // JSON?
    if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
        try {
            return JSON.stringify(redactBody(JSON.parse(trimmed)), null, 2);
        }
        catch {
            // fall through to form / raw handling
        }
    }
    // Form-encoded (grant_type=...&code_verifier=...)?
    if (/^[^=\s]+=[^&\s]*(&[^=\s]+=[^&\s]*)*$/.test(trimmed)) {
        try {
            const params = new URLSearchParams(trimmed);
            const obj = {};
            for (const [k, v] of params.entries()) {
                obj[k] = SENSITIVE_BODY_KEY_RE.test(k) ? REDACTED : v;
            }
            return JSON.stringify(obj, null, 2);
        }
        catch {
            // fall through
        }
    }
    return trimmed.slice(0, 20_000);
}
function normalizeHeaders(headers) {
    const out = {};
    if (!headers)
        return out;
    try {
        // Fetch Headers / Response.headers
        if (typeof headers.forEach === "function") {
            ;
            headers.forEach((v, k) => {
                out[k] = v;
            });
            return out;
        }
        if (Array.isArray(headers)) {
            for (const pair of headers) {
                if (pair && pair.length >= 2)
                    out[String(pair[0])] = String(pair[1]);
            }
            return out;
        }
        for (const [k, v] of Object.entries(headers)) {
            out[k] = Array.isArray(v) ? v.join(", ") : String(v);
        }
    }
    catch {
        // ignore malformed header containers
    }
    return out;
}
// ---------------------------------------------------------------------------
// File sink
// ---------------------------------------------------------------------------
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
function resolveLogDir(envDir = process.env.PAYPAL_LOG_DIR, cwd = process.cwd()) {
    const dir = (envDir || "").trim();
    if (dir)
        return path_1.default.resolve(dir);
    const parts = path_1.default.resolve(cwd).split(path_1.default.sep);
    const inBuiltServer = parts.length >= 2 &&
        parts[parts.length - 2] === ".medusa" &&
        parts[parts.length - 1] === "server";
    const projectRoot = inBuiltServer
        ? path_1.default.resolve(cwd, "..", "..")
        : path_1.default.resolve(cwd);
    return path_1.default.join(projectRoot, ".medusa", "paypal-logs");
}
function getLogDir() {
    return resolveLogDir();
}
const LOG_PREFIX = "paypal-requests-";
function dateStamp(d = new Date()) {
    return d.toISOString().slice(0, 10); // YYYY-MM-DD
}
/** Absolute path of the log file for the current day. */
function getCurrentLogFilePath() {
    return path_1.default.join(getLogDir(), `${LOG_PREFIX}${dateStamp()}.log`);
}
let dirEnsured = false;
function ensureDir(dir) {
    if (dirEnsured)
        return true;
    try {
        fs_1.default.mkdirSync(dir, { recursive: true });
        dirEnsured = true;
        return true;
    }
    catch (e) {
        // Only warn once; never throw into the request path.
        console.warn("[paypal_request_log] could not create log dir", dir, e?.message);
        return false;
    }
}
function write(block) {
    try {
        const dir = getLogDir();
        if (!ensureDir(dir))
            return;
        fs_1.default.appendFileSync(getCurrentLogFilePath(), block);
    }
    catch (e) {
        console.warn("[paypal_request_log] write failed:", e?.message);
    }
}
const DIVIDER = "=".repeat(80);
function renderHeaders(headers) {
    const keys = Object.keys(headers);
    if (keys.length === 0)
        return "  (none)";
    return keys.map((k) => `  ${k}: ${headers[k]}`).join("\n");
}
/** Append one outbound (plugin → PayPal / onboarding service) call. */
function logOutbound(entry) {
    if (!isRequestLoggingEnabled())
        return;
    const reqHeaders = redactHeaders(normalizeHeaders(entry.requestHeaders));
    const resHeaders = redactHeaders(normalizeHeaders(entry.responseHeaders));
    const outcome = entry.error
        ? `ERROR ${entry.error?.message || String(entry.error)}`
        : `-> ${entry.status ?? "?"}${entry.statusText ? " " + entry.statusText : ""}`;
    const duration = typeof entry.durationMs === "number" ? ` (${entry.durationMs}ms)` : "";
    const block = [
        DIVIDER,
        `[${new Date().toISOString()}] OUTBOUND ${entry.method} ${entry.url}  ${outcome}${duration}`,
        "Request Headers:",
        renderHeaders(reqHeaders),
        "Request Body:",
        redactSerializedBody(entry.requestBody) || "  (empty)",
        "Response Headers:",
        renderHeaders(resHeaders),
        "Response Body:",
        entry.error
            ? `  ${entry.error?.stack || String(entry.error)}`
            : redactSerializedBody(entry.responseBody) || "  (empty)",
        DIVIDER,
        "",
        "",
    ].join("\n");
    write(block);
}
/** Append one inbound (client → plugin API route) request. */
function logInbound(entry) {
    if (!isRequestLoggingEnabled())
        return;
    const reqHeaders = redactHeaders(normalizeHeaders(entry.requestHeaders));
    const duration = typeof entry.durationMs === "number" ? ` (${entry.durationMs}ms)` : "";
    const query = entry.query && Object.keys(entry.query).length
        ? `?${new URLSearchParams(entry.query).toString()}`
        : "";
    const block = [
        DIVIDER,
        `[${new Date().toISOString()}] INBOUND  ${entry.method} ${entry.path}${query}  -> ${entry.status ?? "?"}${duration}`,
        "Request Headers:",
        renderHeaders(reqHeaders),
        "Request Body:",
        redactSerializedBody(entry.requestBody) || "  (empty)",
        "Response Body:",
        redactSerializedBody(entry.responseBody) || "  (empty)",
        DIVIDER,
        "",
        "",
    ].join("\n");
    write(block);
}
/** List the available daily log files, newest first. */
function listLogFiles() {
    try {
        const dir = getLogDir();
        if (!fs_1.default.existsSync(dir))
            return [];
        return fs_1.default
            .readdirSync(dir)
            .filter((f) => f.startsWith(LOG_PREFIX) && f.endsWith(".log"))
            .map((name) => {
            const stat = fs_1.default.statSync(path_1.default.join(dir, name));
            return {
                name,
                size: stat.size,
                modified: stat.mtime.toISOString(),
            };
        })
            .sort((a, b) => (a.name < b.name ? 1 : -1));
    }
    catch {
        return [];
    }
}
/**
 * Resolve a requested log file name to an absolute path INSIDE the log dir, or
 * null if it escapes the dir / doesn't exist. Guards against path traversal.
 */
function resolveLogFile(name) {
    const dir = getLogDir();
    const target = name && name.trim() ? name.trim() : null;
    const chosen = target
        ? path_1.default.join(dir, path_1.default.basename(target))
        : listLogFiles()[0]
            ? path_1.default.join(dir, listLogFiles()[0].name)
            : null;
    if (!chosen)
        return null;
    // basename() already strips any directory component; verify containment.
    if (path_1.default.dirname(chosen) !== path_1.default.resolve(dir))
        return null;
    if (!fs_1.default.existsSync(chosen))
        return null;
    return chosen;
}
//# sourceMappingURL=request-logger.js.map