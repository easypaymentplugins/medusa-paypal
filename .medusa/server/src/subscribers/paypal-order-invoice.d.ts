import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework";
/**
 * On `order.placed`, stamp the Medusa order's display id (with the configured
 * invoice prefix) onto the PayPal order as `invoice_id`, so the two are easy
 * to reconcile from the PayPal dashboard. Best-effort: a captured order is
 * immutable at PayPal, in which case the mapping is logged instead.
 */
export default function paypalOrderInvoiceHandler({ event, container, }: SubscriberArgs<{
    id: string;
}>): Promise<void>;
export declare const config: SubscriberConfig;
//# sourceMappingURL=paypal-order-invoice.d.ts.map