import type { MedusaContainer } from "@medusajs/framework/types";
/**
 * Scheduled job: re-process failed webhook events whose backoff has elapsed
 * and recover events stuck in "processing". Events that exhaust
 * `MAX_WEBHOOK_ATTEMPTS` (or fail non-retryably) are dead-lettered.
 */
export default function paypalWebhookRetry(container: MedusaContainer): Promise<void>;
export declare const config: {
    name: string;
    schedule: string;
};
//# sourceMappingURL=paypal-webhook-retry.d.ts.map