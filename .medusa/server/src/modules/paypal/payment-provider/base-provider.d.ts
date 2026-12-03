import { AbstractPaymentProvider } from "@medusajs/framework/utils";
import type { CapturePaymentInput, CapturePaymentOutput, CreateAccountHolderInput, CreateAccountHolderOutput, DeletePaymentInput, DeletePaymentOutput, ProviderWebhookPayload, WebhookActionResult } from "@medusajs/framework/types";
import { PayPalCredentialResolver } from "../utils/credential-resolver";
export type Options = Record<string, unknown>;
/**
 * Shared base for the two PayPal payment providers (wallet buttons and advanced
 * card fields). Both providers ran nearly identical credential/token handling,
 * order-detail fetching, idempotency-key generation, amount normalization, and
 * PayPal→Medusa status mapping — that logic lives here once. Each provider
 * supplies its own `sessionPrefix` / `idempotencyPrefix` and keeps the pieces
 * that genuinely differ (create/authorize/capture/refund/cancel business logic,
 * metric recording, 3-D Secure handling, provider-id passthrough).
 */
export declare abstract class PayPalProviderBase extends AbstractPaymentProvider<Options> {
    protected readonly options_: Options;
    protected paypal: PayPalCredentialResolver;
    /** Prefix for generated session ids (e.g. "pp" or "pp_card"). */
    protected abstract readonly sessionPrefix: string;
    /** Prefix for generated idempotency keys (e.g. "pp" or "pp-card"). */
    protected abstract readonly idempotencyPrefix: string;
    constructor(cradle: Record<string, any>, options: Options);
    protected static resolvePgConnection(cradle: Record<string, any>): any;
    /** Serialize an error for audit metadata without losing cause chains. */
    protected serializeError(error: unknown): {
        name: string;
        message: string;
        stack: string | undefined;
        cause: unknown;
    } | {
        message: string;
        name?: undefined;
        stack?: undefined;
        cause?: undefined;
    };
    protected recordFailure(eventType: string, metadata?: Record<string, unknown>): Promise<void>;
    protected recordSuccess(metricName: string): Promise<void>;
    protected recordPaymentEvent(eventType: string, metadata?: Record<string, unknown>): Promise<void>;
    protected generateSessionId(): string;
    resolveSettings(): Promise<import("../utils/credential-resolver").ResolvedSettings>;
    /**
     * `fallback` is used only when the cart has no currency; `override` is set
     * only when the merchant explicitly restricts PayPal to one currency.
     */
    protected resolveCurrencyConfig(): Promise<{
        fallback: string;
        override?: string;
    }>;
    protected getPayPalAccessToken(): Promise<import("../utils/credential-resolver").AccessTokenResult>;
    protected getOrderDetails(orderId: string): Promise<any>;
    /**
     * Resolve and validate the refund amount Medusa passed.
     *
     * A PayPal refund request with an EMPTY body refunds the FULL remaining
     * capture. A missing/zero/NaN amount must therefore never fall through to
     * an empty payload — a buggy BigNumber coercion would silently turn a
     * partial refund into a full one. Refunds always require an explicit
     * positive amount; a merchant refunding everything passes the full amount.
     */
    protected resolveRefundAmount(input: {
        amount?: unknown;
    }): number;
    protected getIdempotencyKey(input: {
        context?: {
            idempotency_key?: string;
        };
    }, suffix: string): string;
    protected normalizePaymentData(input: {
        data?: Record<string, unknown>;
    }): Promise<{
        data: Record<string, any>;
        amount: number;
        currencyCode: string;
    }>;
    /**
     * Session data for a new session. `input.data` comes straight from the
     * client: the store route `POST /store/payment-collections/:id/payment-sessions`
     * accepts any `data` object and Medusa hands it to `initiatePayment`. None
     * of it may become provider state — a client-planted
     * `paypal.capture.status: "COMPLETED"` used to complete carts as paid with
     * no PayPal order behind them.
     *
     * Medusa also stores `{ ...input.data, ...providerData }`, so dropping the
     * client keys from the returned object is not enough: every client key is
     * overwritten with null here. Only Medusa's own `session_id` and a string
     * `provider_id` survive.
     */
    protected buildInitialSessionData(input: {
        data?: Record<string, unknown>;
        amount?: unknown;
    }, currencyCode: string): Record<string, unknown>;
    /**
     * Refuse to authorize against a PayPal order that does not belong to this
     * session. The order is fetched live by the caller; this checks it against
     * the session row in the database (not the session's `data`): the order's
     * `custom_id` must be the session's cart, and its amount and currency must
     * equal the session's. Fails closed when the session can't be resolved.
     */
    protected assertOrderMatchesSession(order: any, input: {
        context?: {
            idempotency_key?: string;
        };
    }): Promise<void>;
    protected formatAmount(amount: number, currencyCode?: string): string;
    /**
     * Amount to send to PayPal for a capture. Medusa invokes the provider's
     * capturePayment with only `{ data, context: { idempotency_key } }` — the
     * admin's requested (possibly partial) capture amount is never passed in the
     * input. The idempotency_key IS the Medusa `capture` row id, so resolve the
     * requested amount from that row; otherwise a partial capture would silently
     * charge the buyer the full session total. Falls back to the session amount
     * when the row can't be resolved (preserving full-capture behavior), and
     * never returns more than the session amount.
     */
    protected resolveRequestedCaptureAmount(input: {
        context?: {
            idempotency_key?: string;
        };
    }, sessionAmount: number): Promise<number>;
    /**
     * When the session amount or currency changes while a not-yet-approved PayPal
     * order is stored on the session, drop the stored order reference so the next
     * create-order call mints a fresh order at the correct total. Without this, a
     * buyer who opens PayPal (order created for the old total), backs out, and
     * changes the cart gets charged the stale amount. Returns a `{ paypal }`
     * patch to spread into the updated session data, or `{}` when nothing needs
     * invalidating. Sessions that already carry a capture/authorization are never
     * touched.
     */
    protected invalidateStaleOrder(input: {
        data?: Record<string, unknown>;
        amount?: unknown;
    }, nextCurrencyCode: string): Record<string, unknown>;
    protected mapCaptureStatus(status?: string): "pending" | "error" | "captured" | "canceled" | null;
    protected mapAuthorizationStatus(status?: string): "error" | "authorized" | "canceled" | null;
    protected mapOrderStatus(status?: string): "pending" | "error" | "authorized" | "captured" | "canceled";
    /**
     * Capture funds for a session — one PayPal capture per Medusa capture row.
     *
     * Medusa calls this once per admin capture (full or partial) with the
     * requested amount living on the Medusa capture row (see
     * `resolveRequestedCaptureAmount`). The decision to call PayPal is driven by
     * what PayPal already holds for the order, NOT by whether the session happens
     * to carry a `capture_id`: after a first partial capture the session always
     * has one, and short-circuiting on it silently skipped every later capture
     * (Medusa recorded the money, PayPal never took it).
     *
     * - Order already fully captured at PayPal → idempotent success with the
     *   latest COMPLETED capture (a retry after a crash between the PayPal call
     *   and the session write, or a storefront capture-order that Medusa never
     *   saw). If everything it holds is still PENDING, fail — funds in flight
     *   are not settled money.
     * - Otherwise capture exactly the requested amount; refuse (rather than
     *   silently clamp) if more than what remains capturable is requested, since
     *   Medusa records the requested amount regardless of what is returned.
     * - The last capture that exhausts the session amount closes the
     *   authorization (`final_capture`), unless the session says otherwise.
     */
    capturePayment(input: CapturePaymentInput): Promise<CapturePaymentOutput>;
    createAccountHolder(input: CreateAccountHolderInput): Promise<CreateAccountHolderOutput>;
    deletePayment(_input: DeletePaymentInput): Promise<DeletePaymentOutput>;
    getWebhookActionAndData(payload: ProviderWebhookPayload["payload"]): Promise<WebhookActionResult>;
}
//# sourceMappingURL=base-provider.d.ts.map