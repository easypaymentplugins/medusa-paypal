"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("@medusajs/framework/utils");
/**
 * Durable record of every verified webhook delivery. `event_id` and
 * `transmission_id` drive deduplication; `status` / `attempt_count` /
 * `next_retry_at` drive the async subscriber and the retry cron
 * (`pending` → `processing` → `processed` | `failed` | `dead_letter` |
 * `ignored`).
 */
const PayPalWebhookEvent = utils_1.model
    .define("paypal_webhook_event", {
    id: utils_1.model.id().primaryKey(),
    event_id: utils_1.model.text().unique(),
    event_type: utils_1.model.text(),
    event_version: utils_1.model.text().nullable(),
    transmission_id: utils_1.model.text().nullable(),
    transmission_time: utils_1.model.dateTime().nullable(),
    status: utils_1.model.text().default("pending"),
    attempt_count: utils_1.model.number().default(0),
    next_retry_at: utils_1.model.dateTime().nullable(),
    processed_at: utils_1.model.dateTime().nullable(),
    last_error: utils_1.model.text().nullable(),
    resource_id: utils_1.model.text().nullable(),
    payload: utils_1.model.json().default({}),
})
    .indexes([
    // Declared on the model (with the migrations' exact names and predicates)
    // so a future `db:generate` diff doesn't try to drop or duplicate the
    // indexes the migrations created.
    // Dedup lookup on every incoming delivery.
    {
        name: "idx_paypal_webhook_event_transmission_id",
        on: ["transmission_id"],
        where: '"transmission_id" IS NOT NULL',
    },
    // Retry sweep: failed events ordered by next_retry_at.
    {
        name: "idx_paypal_webhook_event_status_retry",
        on: ["status", "next_retry_at"],
        where: "status = 'failed'",
    },
    {
        name: "idx_paypal_webhook_event_type",
        on: ["event_type"],
    },
]);
exports.default = PayPalWebhookEvent;
//# sourceMappingURL=paypal_webhook_event.js.map