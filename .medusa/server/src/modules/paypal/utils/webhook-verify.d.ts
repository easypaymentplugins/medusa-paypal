/**
 * Helpers for calling PayPal's `verify-webhook-signature` API correctly.
 *
 * PayPal computes the expected signature over the EXACT bytes it transmitted.
 * Re-serializing the parsed body (`JSON.stringify(req.body)`) can change those
 * bytes — key ordering, non-ASCII escaping (`José` vs `José`), number and
 * whitespace formatting — which makes verification intermittently return
 * FAILURE for legitimate webhooks. When the original raw body is available we
 * inject it verbatim as `webhook_event`; otherwise we fall back to serializing
 * the parsed body so behavior never regresses.
 */
/** Normalize Medusa's `req.rawBody` (a Buffer when `preserveRawBody` is set) to a string. */
export declare function rawBodyToString(rawBody: unknown): string | null;
/**
 * Compose the JSON request body for `verify-webhook-signature`.
 *
 * `fields` are the transmission headers + webhook_id; `webhookEventJson` is the
 * raw webhook body verbatim (preferred) or a serialized fallback. Undefined /
 * null header values are omitted. The webhook event is concatenated as raw JSON
 * (not re-encoded) so the bytes PayPal hashes match what it signed.
 */
export declare function composeVerifyRequestBody(fields: Record<string, string | undefined | null>, webhookEventJson: string): string;
/**
 * Pick the bytes to use for `webhook_event`: the raw body when present and
 * non-blank, otherwise a JSON serialization of the parsed body.
 */
export declare function resolveWebhookEventJson(rawBody: string | null | undefined, parsedBody: unknown): string;
/**
 * The registered webhook id for an environment. `settings` is the stored
 * settings `data`: the id registered by `ensureWebhookRegistration()` lives in
 * `api_details.webhook_ids[env]`. A top-level `webhook_ids` / `webhook_id_*`
 * is still honored, then the `PAYPAL_WEBHOOK_ID_*` env override.
 */
export declare function resolveWebhookId(environment: string, settings: Record<string, any> | null | undefined): string | undefined;
/**
 * Whether a `paypal-cert-url` header points at PayPal: an https URL whose
 * host is `paypal.com` or a subdomain of it. PayPal serves certificates from
 * several hosts (`api.paypal.com`, `api.sandbox.paypal.com`, `api-m.*`), so a
 * fixed prefix list rejects genuine deliveries.
 */
export declare function isTrustedPayPalCertUrl(certUrl: string): boolean;
/**
 * PayPal's verify-webhook-signature API answers `SUCCESS` or `FAILURE`.
 */
export declare function isWebhookVerificationSuccess(status: unknown): boolean;
//# sourceMappingURL=webhook-verify.d.ts.map