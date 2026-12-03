"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("@medusajs/framework/utils");
/**
 * Named operational counter (`data.count`, `data.last_recorded_at`, plus any
 * merged metadata). Upserted atomically — see `utils/metrics.ts`.
 */
const PayPalMetric = utils_1.model.define("paypal_metric", {
    id: utils_1.model.id().primaryKey(),
    name: utils_1.model.text().unique(),
    data: utils_1.model.json().default({}),
});
exports.default = PayPalMetric;
//# sourceMappingURL=paypal_metric.js.map