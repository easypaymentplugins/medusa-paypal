/**
 * Named operational counter (`data.count`, `data.last_recorded_at`, plus any
 * merged metadata). Upserted atomically — see `utils/metrics.ts`.
 */
declare const PayPalMetric: import("@medusajs/framework/utils").DmlEntity<import("@medusajs/framework/utils").DMLEntitySchemaBuilder<{
    id: import("@medusajs/framework/utils").PrimaryKeyModifier<string, import("@medusajs/framework/utils").IdProperty>;
    name: import("@medusajs/framework/utils").TextProperty;
    data: import("@medusajs/framework/utils").JSONProperty;
}>, "paypal_metric">;
export default PayPalMetric;
//# sourceMappingURL=paypal_metric.d.ts.map