/**
 * Plugin settings singleton. All admin-configurable sections
 * (`paypal_settings`, `advanced_card_payments`, `additional_settings`,
 * `api_details`, `onboarding_config`, …) are stored as keys of `data`.
 */
declare const PayPalSettings: import("@medusajs/framework/utils").DmlEntity<import("@medusajs/framework/utils").DMLEntitySchemaBuilder<{
    id: import("@medusajs/framework/utils").PrimaryKeyModifier<string, import("@medusajs/framework/utils").IdProperty>;
    data: import("@medusajs/framework/utils").NullableModifier<Record<string, unknown>, import("@medusajs/framework/utils").JSONProperty>;
}>, "paypal_settings">;
export default PayPalSettings;
//# sourceMappingURL=paypal_settings.d.ts.map