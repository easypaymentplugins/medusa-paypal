"use strict";
const jsxRuntime = require("react/jsx-runtime");
const adminSdk = require("@medusajs/admin-sdk");
const reactRouterDom = require("react-router-dom");
const React = require("react");
const _interopDefault = (e) => e && e.__esModule ? e : { default: e };
const React__default = /* @__PURE__ */ _interopDefault(React);
const config$1 = adminSdk.defineRouteConfig({
  label: "PayPal"
});
const PayPalSettingsIndexRoute = () => {
  return /* @__PURE__ */ jsxRuntime.jsx(reactRouterDom.Navigate, { to: "connection", replace: true });
};
const BASE = "/settings/paypal";
const TABS = [
  { label: "PayPal Connection", to: `${BASE}/connection` },
  { label: "PayPal Settings", to: `${BASE}/paypal-settings` },
  { label: "Advanced Card Payments", to: `${BASE}/advanced-card-payments` },
  { label: "Additional Settings", to: `${BASE}/additional-settings` }
];
function isActive(pathname, to) {
  return pathname === to || pathname.startsWith(to + "/");
}
function PayPalTabs() {
  const { pathname } = reactRouterDom.useLocation();
  return /* @__PURE__ */ jsxRuntime.jsx("div", { className: "border-b border-ui-border-base", children: /* @__PURE__ */ jsxRuntime.jsx("div", { className: "flex flex-wrap gap-6 text-sm", children: TABS.map((t) => {
    const active = isActive(pathname, t.to);
    return /* @__PURE__ */ jsxRuntime.jsx(
      reactRouterDom.Link,
      {
        to: t.to,
        className: active ? "border-b-2 border-ui-fg-base pb-2 font-medium text-ui-fg-base" : "pb-2 text-ui-fg-subtle hover:text-ui-fg-base",
        children: t.label
      },
      t.to
    );
  }) }) });
}
function SectionCard({
  title,
  description,
  children,
  right
}) {
  return /* @__PURE__ */ jsxRuntime.jsxs("div", { className: "rounded-xl border border-ui-border-base bg-ui-bg-base shadow-sm", children: [
    /* @__PURE__ */ jsxRuntime.jsxs("div", { className: "flex items-start justify-between gap-4 border-b border-ui-border-base p-4", children: [
      /* @__PURE__ */ jsxRuntime.jsxs("div", { children: [
        /* @__PURE__ */ jsxRuntime.jsx("div", { className: "text-base font-semibold text-ui-fg-base", children: title }),
        description ? /* @__PURE__ */ jsxRuntime.jsx("div", { className: "mt-1 text-sm text-ui-fg-subtle", children: description }) : null
      ] }),
      right
    ] }),
    /* @__PURE__ */ jsxRuntime.jsx("div", { className: "p-4", children })
  ] });
}
function FieldRow({
  label,
  hint,
  htmlFor,
  children
}) {
  return /* @__PURE__ */ jsxRuntime.jsxs("div", { className: "grid grid-cols-12 items-start gap-4 py-3", children: [
    /* @__PURE__ */ jsxRuntime.jsxs("div", { className: "col-span-12 md:col-span-4", children: [
      htmlFor ? /* @__PURE__ */ jsxRuntime.jsx(
        "label",
        {
          htmlFor,
          className: "text-sm font-medium text-ui-fg-base",
          children: label
        }
      ) : /* @__PURE__ */ jsxRuntime.jsx("div", { className: "text-sm font-medium text-ui-fg-base", children: label }),
      hint ? /* @__PURE__ */ jsxRuntime.jsx("div", { className: "mt-1 text-xs text-ui-fg-subtle", children: hint }) : null
    ] }),
    /* @__PURE__ */ jsxRuntime.jsx("div", { className: "col-span-12 md:col-span-8", children })
  ] });
}
function Toast({ toast, onClose }) {
  React.useEffect(() => {
    if (!toast) return;
    const duration = toast.kind === "error" ? 5e3 : 2500;
    const t = setTimeout(() => onClose(), duration);
    return () => clearTimeout(t);
  }, [toast, onClose]);
  if (!toast) return null;
  const isSuccess = toast.kind === "success";
  return /* @__PURE__ */ jsxRuntime.jsx("div", { className: "fixed right-6 top-6 z-[9999]", children: /* @__PURE__ */ jsxRuntime.jsx(
    "div",
    {
      className: [
        "min-w-[280px] max-w-[420px] rounded-lg border px-4 py-3 shadow-md",
        isSuccess ? "border-emerald-500/30 bg-emerald-500/10" : "border-rose-500/30 bg-rose-500/10"
      ].join(" "),
      role: isSuccess ? "status" : "alert",
      "aria-live": isSuccess ? "polite" : "assertive",
      children: /* @__PURE__ */ jsxRuntime.jsxs("div", { className: "flex items-start gap-3", children: [
        /* @__PURE__ */ jsxRuntime.jsx(
          "div",
          {
            className: [
              "mt-0.5 h-2.5 w-2.5 rounded-full",
              isSuccess ? "bg-emerald-500" : "bg-rose-500"
            ].join(" ")
          }
        ),
        /* @__PURE__ */ jsxRuntime.jsx("div", { className: "flex-1 text-sm text-ui-fg-base", children: toast.message }),
        /* @__PURE__ */ jsxRuntime.jsx(
          "button",
          {
            type: "button",
            onClick: onClose,
            className: "text-ui-fg-subtle hover:text-ui-fg-base",
            "aria-label": "Close",
            children: "×"
          }
        )
      ] })
    }
  ) });
}
async function adminFetch(path, opts = {}) {
  var _a;
  const { method = "GET", body, query } = opts;
  let url = path;
  if (query && Object.keys(query).length > 0) {
    const params = new URLSearchParams(query);
    url = `${path}?${params.toString()}`;
  }
  const headers = { Accept: "application/json" };
  if (body !== void 0) headers["Content-Type"] = "application/json";
  if (typeof window !== "undefined") {
    const token = (_a = window.__medusa__) == null ? void 0 : _a.token;
    if (token) headers["Authorization"] = `Bearer ${token}`;
  }
  const res = await fetch(url, {
    method,
    headers,
    credentials: "include",
    body: body !== void 0 ? JSON.stringify(body) : void 0
  });
  const text = await res.text().catch(() => "");
  if (!res.ok) {
    if (res.status === 401)
      throw new Error(
        "Unauthorized (401) - session may have expired. Please reload and log in again."
      );
    if (res.status === 403)
      throw new Error(
        "Forbidden (403) - you do not have permission to perform this action."
      );
    throw new Error(text || `Request failed with status ${res.status}`);
  }
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    return {};
  }
}
const DEFAULT_FORM$1 = {
  paymentAction: "capture",
  brandName: "",
  landingPage: "login",
  requireInstantPayment: false,
  sendItemDetails: true,
  sendShippingAddress: true,
  invoicePrefix: "PP-",
  creditCardStatementName: "",
  debugLogging: false
};
function isPlaceholderName(value) {
  return typeof value === "string" && value.trim().toLowerCase() === "paypal";
}
function mergeWithDefaults$1(saved) {
  if (!saved) return { ...DEFAULT_FORM$1 };
  const entries = Object.entries(saved).filter(
    ([, value]) => value !== void 0
  );
  const merged = {
    ...DEFAULT_FORM$1,
    ...Object.fromEntries(entries)
  };
  if (merged.landingPage !== "billing") merged.landingPage = "login";
  if (isPlaceholderName(merged.brandName)) merged.brandName = "";
  if (isPlaceholderName(merged.creditCardStatementName)) {
    merged.creditCardStatementName = "";
  }
  return merged;
}
function AdditionalSettingsTab() {
  const [form, setForm] = React.useState(() => ({
    ...DEFAULT_FORM$1
  }));
  const [loading, setLoading] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [downloading, setDownloading] = React.useState(false);
  const [toast, setToast] = React.useState(null);
  const didInit = React.useRef(false);
  const dismissToast = React.useCallback(() => setToast(null), []);
  async function onDownloadLog() {
    var _a;
    try {
      setDownloading(true);
      setToast(null);
      const headers = { Accept: "text/plain" };
      if (typeof window !== "undefined") {
        const token = (_a = window.__medusa__) == null ? void 0 : _a.token;
        if (token) headers["Authorization"] = `Bearer ${token}`;
      }
      const res = await fetch("/admin/paypal/logs?download=1", {
        headers,
        credentials: "include"
      });
      if (!res.ok) {
        if (res.status === 404) {
          throw new Error(
            "No log file yet. Enable logging, run a test transaction, then download."
          );
        }
        throw new Error(`Download failed (${res.status})`);
      }
      const blob = await res.blob();
      const dispo = res.headers.get("Content-Disposition") || "";
      const match = dispo.match(/filename="?([^"]+)"?/);
      const filename = (match == null ? void 0 : match[1]) || "paypal-requests.log";
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      setToast({
        kind: "error",
        message: e instanceof Error ? e.message : "Failed to download log"
      });
    } finally {
      setDownloading(false);
    }
  }
  React.useEffect(() => {
    if (didInit.current) return;
    didInit.current = true;
    (async () => {
      try {
        setLoading(true);
        const json = await adminFetch("/admin/paypal/settings");
        const payload = (json == null ? void 0 : json.data) ?? json;
        const saved = payload == null ? void 0 : payload.additional_settings;
        if (saved && typeof saved === "object")
          setForm(mergeWithDefaults$1(saved));
      } catch {
      } finally {
        setLoading(false);
      }
    })();
  }, []);
  async function onSave() {
    try {
      setSaving(true);
      setToast(null);
      const json = await adminFetch("/admin/paypal/settings", {
        method: "POST",
        body: {
          additional_settings: form
        }
      });
      const payload = (json == null ? void 0 : json.data) ?? json;
      const saved = payload == null ? void 0 : payload.additional_settings;
      if (saved && typeof saved === "object") setForm(mergeWithDefaults$1(saved));
      setToast({ kind: "success", message: "Settings saved" });
    } catch (e) {
      setToast({
        kind: "error",
        message: e instanceof Error ? e.message : "Failed to save settings"
      });
    } finally {
      setSaving(false);
    }
  }
  return /* @__PURE__ */ jsxRuntime.jsx("div", { className: "p-6", children: /* @__PURE__ */ jsxRuntime.jsxs("div", { className: "flex flex-col gap-6", children: [
    /* @__PURE__ */ jsxRuntime.jsx("div", { className: "flex items-start justify-between gap-4", children: /* @__PURE__ */ jsxRuntime.jsx("div", { children: /* @__PURE__ */ jsxRuntime.jsx("h1", { className: "text-xl font-semibold text-ui-fg-base", children: "PayPal Gateway By Easy Payment" }) }) }),
    /* @__PURE__ */ jsxRuntime.jsx(PayPalTabs, {}),
    /* @__PURE__ */ jsxRuntime.jsx(Toast, { toast, onClose: dismissToast }),
    /* @__PURE__ */ jsxRuntime.jsx(
      SectionCard,
      {
        title: "Additional Settings",
        description: "These settings control checkout behavior and PayPal experience.",
        right: /* @__PURE__ */ jsxRuntime.jsxs("div", { className: "flex items-center gap-3", children: [
          /* @__PURE__ */ jsxRuntime.jsx(
            "button",
            {
              type: "button",
              onClick: onSave,
              disabled: saving || loading,
              className: "transition-fg relative inline-flex w-fit items-center justify-center overflow-hidden rounded-md outline-none shadow-buttons-neutral text-ui-fg-base bg-ui-button-neutral after:transition-fg after:absolute after:inset-0 after:content-[''] after:button-neutral-gradient hover:bg-ui-button-neutral-hover hover:after:button-neutral-hover-gradient active:bg-ui-button-neutral-pressed active:after:button-neutral-pressed-gradient focus-visible:shadow-buttons-neutral-focus disabled:bg-ui-bg-disabled disabled:border-ui-border-base disabled:text-ui-fg-disabled disabled:shadow-buttons-neutral disabled:after:hidden txt-compact-small-plus px-3 py-1.5",
              children: saving ? "Saving..." : "Save settings"
            }
          ),
          loading ? /* @__PURE__ */ jsxRuntime.jsx("span", { className: "text-sm text-ui-fg-subtle", children: "Loading…" }) : null
        ] }),
        children: /* @__PURE__ */ jsxRuntime.jsxs("div", { className: "divide-y divide-ui-border-base", children: [
          /* @__PURE__ */ jsxRuntime.jsx(FieldRow, { label: "Payment action", htmlFor: "as-payment-action", children: /* @__PURE__ */ jsxRuntime.jsxs(
            "select",
            {
              id: "as-payment-action",
              value: form.paymentAction,
              onChange: (e) => setForm((p) => ({
                ...p,
                paymentAction: e.target.value
              })),
              className: "w-full rounded-md border border-ui-border-base bg-ui-bg-base px-3 py-2 text-sm text-ui-fg-base outline-none focus:ring-2 focus:ring-ui-border-interactive",
              children: [
                /* @__PURE__ */ jsxRuntime.jsx("option", { value: "capture", children: "Capture" }),
                /* @__PURE__ */ jsxRuntime.jsx("option", { value: "authorize", children: "Authorize" })
              ]
            }
          ) }),
          /* @__PURE__ */ jsxRuntime.jsx(
            FieldRow,
            {
              label: "Brand Name",
              htmlFor: "as-brand-name",
              hint: "The business name customers see in the PayPal checkout. Leave empty to use your store's name.",
              children: /* @__PURE__ */ jsxRuntime.jsx(
                "input",
                {
                  id: "as-brand-name",
                  value: form.brandName,
                  onChange: (e) => setForm((p) => ({ ...p, brandName: e.target.value })),
                  className: "w-full rounded-md border border-ui-border-base bg-ui-bg-base px-3 py-2 text-sm text-ui-fg-base outline-none focus:ring-2 focus:ring-ui-border-interactive",
                  placeholder: "Your store name"
                }
              )
            }
          ),
          /* @__PURE__ */ jsxRuntime.jsx(FieldRow, { label: "Landing Page", htmlFor: "as-landing-page", children: /* @__PURE__ */ jsxRuntime.jsxs(
            "select",
            {
              id: "as-landing-page",
              value: form.landingPage,
              onChange: (e) => setForm((p) => ({
                ...p,
                landingPage: e.target.value
              })),
              className: "w-full rounded-md border border-ui-border-base bg-ui-bg-base px-3 py-2 text-sm text-ui-fg-base outline-none focus:ring-2 focus:ring-ui-border-interactive",
              children: [
                /* @__PURE__ */ jsxRuntime.jsx("option", { value: "login", children: "Login (PayPal account)" }),
                /* @__PURE__ */ jsxRuntime.jsx("option", { value: "billing", children: "Guest checkout (card form)" })
              ]
            }
          ) }),
          /* @__PURE__ */ jsxRuntime.jsx(FieldRow, { label: "Instant Payments", children: /* @__PURE__ */ jsxRuntime.jsxs("label", { className: "inline-flex items-center gap-2", children: [
            /* @__PURE__ */ jsxRuntime.jsx(
              "input",
              {
                type: "checkbox",
                checked: form.requireInstantPayment,
                onChange: (e) => setForm((p) => ({
                  ...p,
                  requireInstantPayment: e.target.checked
                })),
                className: "h-4 w-4 rounded border-ui-border-base"
              }
            ),
            /* @__PURE__ */ jsxRuntime.jsx("span", { className: "text-sm text-ui-fg-base", children: "Require Instant Payment" })
          ] }) }),
          /* @__PURE__ */ jsxRuntime.jsx(
            FieldRow,
            {
              label: "Send Item Details",
              hint: "Include all line item details in the payment request to PayPal so that they can be seen from the PayPal transaction details page.",
              children: /* @__PURE__ */ jsxRuntime.jsxs("label", { className: "inline-flex items-center gap-2", children: [
                /* @__PURE__ */ jsxRuntime.jsx(
                  "input",
                  {
                    type: "checkbox",
                    checked: form.sendItemDetails,
                    onChange: (e) => setForm((p) => ({
                      ...p,
                      sendItemDetails: e.target.checked
                    })),
                    className: "h-4 w-4 rounded border-ui-border-base"
                  }
                ),
                /* @__PURE__ */ jsxRuntime.jsx("span", { className: "text-sm text-ui-fg-base", children: "Send line item details to PayPal" })
              ] })
            }
          ),
          /* @__PURE__ */ jsxRuntime.jsx(
            FieldRow,
            {
              label: "Send Shipping Address",
              hint: "Send the shipping address the customer entered at checkout to PayPal, so PayPal shows that address instead of the ones saved on the customer's PayPal account. Needed for PayPal Seller Protection.",
              children: /* @__PURE__ */ jsxRuntime.jsxs("label", { className: "inline-flex items-center gap-2", children: [
                /* @__PURE__ */ jsxRuntime.jsx(
                  "input",
                  {
                    type: "checkbox",
                    checked: form.sendShippingAddress,
                    onChange: (e) => setForm((p) => ({
                      ...p,
                      sendShippingAddress: e.target.checked
                    })),
                    className: "h-4 w-4 rounded border-ui-border-base"
                  }
                ),
                /* @__PURE__ */ jsxRuntime.jsx("span", { className: "text-sm text-ui-fg-base", children: "Send the checkout shipping address to PayPal" })
              ] })
            }
          ),
          /* @__PURE__ */ jsxRuntime.jsx(FieldRow, { label: "Invoice prefix", htmlFor: "as-invoice-prefix", children: /* @__PURE__ */ jsxRuntime.jsx(
            "input",
            {
              id: "as-invoice-prefix",
              value: form.invoicePrefix,
              onChange: (e) => setForm((p) => ({ ...p, invoicePrefix: e.target.value })),
              className: "w-full rounded-md border border-ui-border-base bg-ui-bg-base px-3 py-2 text-sm text-ui-fg-base outline-none focus:ring-2 focus:ring-ui-border-interactive",
              placeholder: "PP-"
            }
          ) }),
          /* @__PURE__ */ jsxRuntime.jsx(
            FieldRow,
            {
              label: "Credit Card Statement Name",
              htmlFor: "as-cc-statement",
              hint: "Shown on the customer's card statement (up to 22 characters). Leave empty to use the name on your PayPal account.",
              children: /* @__PURE__ */ jsxRuntime.jsx(
                "input",
                {
                  id: "as-cc-statement",
                  value: form.creditCardStatementName,
                  onChange: (e) => setForm((p) => ({
                    ...p,
                    creditCardStatementName: e.target.value
                  })),
                  className: "w-full rounded-md border border-ui-border-base bg-ui-bg-base px-3 py-2 text-sm text-ui-fg-base outline-none focus:ring-2 focus:ring-ui-border-interactive",
                  placeholder: "Your business name",
                  maxLength: 22
                }
              )
            }
          )
        ] })
      }
    ),
    /* @__PURE__ */ jsxRuntime.jsx(
      SectionCard,
      {
        title: "Integration logging (PayPal review)",
        description: "Write every PayPal API request/response and plugin API request/response to a log file you can download and send to PayPal for integration approval. Credentials (auth tokens, client secrets, card fields) are redacted; the BN code is kept. Keep this OFF in normal production use.",
        right: /* @__PURE__ */ jsxRuntime.jsx("div", { className: "flex items-center gap-3", children: /* @__PURE__ */ jsxRuntime.jsx(
          "button",
          {
            type: "button",
            onClick: onDownloadLog,
            disabled: downloading,
            className: "transition-fg relative inline-flex w-fit items-center justify-center overflow-hidden rounded-md outline-none shadow-buttons-neutral text-ui-fg-base bg-ui-button-neutral after:transition-fg after:absolute after:inset-0 after:content-[''] after:button-neutral-gradient hover:bg-ui-button-neutral-hover hover:after:button-neutral-hover-gradient active:bg-ui-button-neutral-pressed active:after:button-neutral-pressed-gradient focus-visible:shadow-buttons-neutral-focus disabled:bg-ui-bg-disabled disabled:border-ui-border-base disabled:text-ui-fg-disabled disabled:shadow-buttons-neutral disabled:after:hidden txt-compact-small-plus px-3 py-1.5",
            children: downloading ? "Preparing…" : "Download log"
          }
        ) }),
        children: /* @__PURE__ */ jsxRuntime.jsx("div", { className: "divide-y divide-ui-border-base", children: /* @__PURE__ */ jsxRuntime.jsx(
          FieldRow,
          {
            label: "Request/response logging",
            hint: "When enabled, the plugin appends each request and response to .medusa/paypal-logs/paypal-requests-YYYY-MM-DD.log in your project (path configurable via PAYPAL_LOG_DIR). Remember to save after toggling.",
            children: /* @__PURE__ */ jsxRuntime.jsxs("label", { className: "inline-flex items-center gap-2", children: [
              /* @__PURE__ */ jsxRuntime.jsx(
                "input",
                {
                  type: "checkbox",
                  checked: form.debugLogging,
                  onChange: (e) => setForm((p) => ({
                    ...p,
                    debugLogging: e.target.checked
                  })),
                  className: "h-4 w-4 rounded border-ui-border-base"
                }
              ),
              /* @__PURE__ */ jsxRuntime.jsx("span", { className: "text-sm text-ui-fg-base", children: "Enable request/response log file" })
            ] })
          }
        ) })
      }
    )
  ] }) });
}
const URL_RE = /(https?:\/\/[^\s]+[^\s.,!?])/g;
function NoticeText({ message }) {
  const parts = message.split(URL_RE);
  return /* @__PURE__ */ jsxRuntime.jsx(jsxRuntime.Fragment, { children: parts.map(
    (part, i) => /^https?:\/\//.test(part) ? /* @__PURE__ */ jsxRuntime.jsx(
      "a",
      {
        href: part,
        target: "_blank",
        rel: "noopener noreferrer",
        className: "underline",
        children: part
      },
      i
    ) : /* @__PURE__ */ jsxRuntime.jsx(React__default.default.Fragment, { children: part }, i)
  ) });
}
function MerchantStatusNotices({
  environment,
  only,
  reloadKey
}) {
  const [notices, setNotices] = React.useState([]);
  React.useEffect(() => {
    let cancelled = false;
    setNotices([]);
    (async () => {
      try {
        const json = await adminFetch(
          "/admin/paypal/merchant-status",
          environment ? { query: { environment } } : {}
        );
        if (cancelled) return;
        setNotices(Array.isArray(json == null ? void 0 : json.notices) ? json.notices : []);
      } catch {
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [environment, reloadKey]);
  const visible = only ? notices.filter((notice) => only.includes(notice.code)) : notices;
  if (visible.length === 0) return null;
  return /* @__PURE__ */ jsxRuntime.jsx("div", { className: "flex flex-col gap-2", "data-testid": "paypal-merchant-notices", children: visible.map((notice) => /* @__PURE__ */ jsxRuntime.jsx(
    "div",
    {
      role: "alert",
      className: "rounded border p-3 text-sm",
      style: notice.level === "error" ? {
        background: "#fef2f2",
        borderColor: "#fecaca",
        color: "#b91c1c"
      } : {
        background: "#fffbeb",
        borderColor: "#fde68a",
        color: "#92400e"
      },
      children: /* @__PURE__ */ jsxRuntime.jsx(NoticeText, { message: notice.message })
    },
    notice.code
  )) });
}
const DEFAULT_FORM = {
  enabled: true,
  title: "Credit or Debit Card",
  threeDS: "when_required"
};
function mergeWithDefaults(saved) {
  if (!saved) return { ...DEFAULT_FORM };
  const entries = Object.entries(saved).filter(
    ([, value]) => value !== void 0
  );
  return {
    ...DEFAULT_FORM,
    ...Object.fromEntries(entries)
  };
}
const THREE_DS_OPTIONS = [
  {
    value: "when_required",
    label: "3D Secure when required",
    hint: "Triggers 3DS only when the card / issuer requires it."
  },
  {
    value: "sli",
    label: "3D Secure (SCA) / liability shift (recommended)",
    hint: "Attempts to optimize for liability shift while remaining compliant."
  },
  {
    value: "always",
    label: "Always request 3D Secure",
    hint: "Forces 3DS challenge whenever possible (may reduce conversion)."
  }
];
function AdvancedCardPaymentsTab() {
  var _a, _b;
  const [form, setForm] = React.useState(() => ({
    ...DEFAULT_FORM
  }));
  const [loading, setLoading] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [toast, setToast] = React.useState(null);
  const didInit = React.useRef(false);
  const dismissToast = React.useCallback(() => setToast(null), []);
  React.useEffect(() => {
    if (didInit.current) return;
    didInit.current = true;
    (async () => {
      try {
        setLoading(true);
        const json = await adminFetch("/admin/paypal/settings");
        const payload = (json == null ? void 0 : json.data) ?? json;
        const saved = payload == null ? void 0 : payload.advanced_card_payments;
        if (saved && typeof saved === "object")
          setForm(mergeWithDefaults(saved));
      } catch {
      } finally {
        setLoading(false);
      }
    })();
  }, []);
  async function onSave() {
    try {
      setSaving(true);
      const json = await adminFetch("/admin/paypal/settings", {
        method: "POST",
        body: {
          advanced_card_payments: form
        }
      });
      const payload = (json == null ? void 0 : json.data) ?? json;
      const saved = payload == null ? void 0 : payload.advanced_card_payments;
      if (saved && typeof saved === "object") setForm(mergeWithDefaults(saved));
      setToast({ kind: "success", message: "Settings saved" });
    } catch (e) {
      setToast({
        kind: "error",
        message: (e instanceof Error ? e.message : "") || "Failed to save settings."
      });
    } finally {
      setSaving(false);
    }
  }
  return /* @__PURE__ */ jsxRuntime.jsx("div", { className: "p-6", children: /* @__PURE__ */ jsxRuntime.jsxs("div", { className: "flex flex-col gap-6", children: [
    /* @__PURE__ */ jsxRuntime.jsx("div", { className: "flex items-start justify-between gap-4", children: /* @__PURE__ */ jsxRuntime.jsx("div", { children: /* @__PURE__ */ jsxRuntime.jsx("h1", { className: "text-xl font-semibold text-ui-fg-base", children: "PayPal Gateway By Easy Payment" }) }) }),
    /* @__PURE__ */ jsxRuntime.jsx(PayPalTabs, {}),
    /* @__PURE__ */ jsxRuntime.jsx(Toast, { toast, onClose: dismissToast }),
    /* @__PURE__ */ jsxRuntime.jsx(MerchantStatusNotices, { only: ["card_payments_not_enabled"] }),
    /* @__PURE__ */ jsxRuntime.jsx(
      SectionCard,
      {
        title: "Advanced Card Payments",
        description: "Control card checkout settings and 3D Secure behavior.",
        right: /* @__PURE__ */ jsxRuntime.jsxs("div", { className: "flex items-center gap-3", children: [
          /* @__PURE__ */ jsxRuntime.jsx(
            "button",
            {
              type: "button",
              onClick: onSave,
              disabled: saving || loading,
              className: "transition-fg relative inline-flex w-fit items-center justify-center overflow-hidden rounded-md outline-none shadow-buttons-neutral text-ui-fg-base bg-ui-button-neutral after:transition-fg after:absolute after:inset-0 after:content-[''] after:button-neutral-gradient hover:bg-ui-button-neutral-hover hover:after:button-neutral-hover-gradient active:bg-ui-button-neutral-pressed active:after:button-neutral-pressed-gradient focus-visible:shadow-buttons-neutral-focus disabled:bg-ui-bg-disabled disabled:border-ui-border-base disabled:text-ui-fg-disabled disabled:shadow-buttons-neutral disabled:after:hidden txt-compact-small-plus px-3 py-1.5",
              children: saving ? "Saving..." : "Save settings"
            }
          ),
          loading ? /* @__PURE__ */ jsxRuntime.jsx("span", { className: "text-sm text-ui-fg-subtle", children: "Loading…" }) : null
        ] }),
        children: /* @__PURE__ */ jsxRuntime.jsxs("div", { className: "divide-y divide-ui-border-base", children: [
          /* @__PURE__ */ jsxRuntime.jsx(FieldRow, { label: "Enable/Disable", children: /* @__PURE__ */ jsxRuntime.jsxs("label", { className: "inline-flex items-center gap-2", children: [
            /* @__PURE__ */ jsxRuntime.jsx(
              "input",
              {
                type: "checkbox",
                checked: form.enabled,
                onChange: (e) => setForm((p) => ({ ...p, enabled: e.target.checked })),
                className: "h-4 w-4 rounded border-ui-border-base"
              }
            ),
            /* @__PURE__ */ jsxRuntime.jsx("span", { className: "text-sm text-ui-fg-base", children: "Enable Advanced Credit/Debit Card" })
          ] }) }),
          /* @__PURE__ */ jsxRuntime.jsx(FieldRow, { label: "Title", htmlFor: "acp-title", children: /* @__PURE__ */ jsxRuntime.jsx(
            "input",
            {
              id: "acp-title",
              value: form.title,
              onChange: (e) => setForm((p) => ({ ...p, title: e.target.value })),
              className: "w-full rounded-md border border-ui-border-base bg-ui-bg-base px-3 py-2 text-sm text-ui-fg-base outline-none focus:ring-2 focus:ring-ui-border-interactive",
              placeholder: "Credit or Debit Card"
            }
          ) }),
          /* @__PURE__ */ jsxRuntime.jsx(
            FieldRow,
            {
              label: "Contingency for 3D Secure",
              hint: "Choose when 3D Secure should be triggered during card payments.",
              htmlFor: "acp-threeds",
              children: /* @__PURE__ */ jsxRuntime.jsxs("div", { className: "flex flex-col gap-2", children: [
                /* @__PURE__ */ jsxRuntime.jsx(
                  "select",
                  {
                    id: "acp-threeds",
                    value: form.threeDS,
                    onChange: (e) => setForm((p) => ({
                      ...p,
                      threeDS: e.target.value
                    })),
                    className: "w-full rounded-md border border-ui-border-base bg-ui-bg-base px-3 py-2 text-sm text-ui-fg-base outline-none focus:ring-2 focus:ring-ui-border-interactive",
                    children: THREE_DS_OPTIONS.map((o) => /* @__PURE__ */ jsxRuntime.jsx("option", { value: o.value, children: o.label }, o.value))
                  }
                ),
                ((_a = THREE_DS_OPTIONS.find((o) => o.value === form.threeDS)) == null ? void 0 : _a.hint) ? /* @__PURE__ */ jsxRuntime.jsx("div", { className: "text-xs text-ui-fg-subtle", children: (_b = THREE_DS_OPTIONS.find((o) => o.value === form.threeDS)) == null ? void 0 : _b.hint }) : null
              ] })
            }
          )
        ] })
      }
    )
  ] }) });
}
function PayPalApplePayPage() {
  return /* @__PURE__ */ jsxRuntime.jsx(reactRouterDom.Navigate, { to: "/settings/paypal/connection", replace: true });
}
const config = adminSdk.defineRouteConfig({
  label: "PayPal Connection"
});
const SESSION_EXPIRED_MESSAGE = "Your admin session has expired. Reload this page and log in again.";
function describeFailure(status, body, fallback) {
  var _a;
  if (status === 401) return SESSION_EXPIRED_MESSAGE;
  try {
    const message = (_a = JSON.parse(body)) == null ? void 0 : _a.message;
    if (typeof message === "string" && message.trim()) return message.trim();
  } catch {
  }
  const text = body.trim();
  return text && !text.startsWith("<") ? text.slice(0, 300) : fallback;
}
const PARTNER_JS_URL = "https://www.paypal.com/webapps/merchantboarding/js/lib/lightbox/partner.js";
const PARTNER_SCRIPT_ID = "paypal-partner-js";
const PARTNER_HELPER_SCRIPT_IDS = [
  "rampConfig-js",
  "signup-js",
  "zoidMiniBrowser-js"
];
const MINI_BROWSER_POLL_MS = 50;
const MINI_BROWSER_POLL_ATTEMPTS = 200;
function getMiniBrowser() {
  var _a, _b;
  const signup = (_b = (_a = window.PAYPAL) == null ? void 0 : _a.apps) == null ? void 0 : _b.Signup;
  return (signup == null ? void 0 : signup.MiniBrowser) || (signup == null ? void 0 : signup.miniBrowser);
}
function isMiniBrowserReady() {
  const mb = getMiniBrowser();
  return typeof (mb == null ? void 0 : mb.startFlow) === "function" || !!(mb == null ? void 0 : mb.component);
}
let miniBrowserLoad = null;
function loadMiniBrowser() {
  if (isMiniBrowserReady()) return Promise.resolve(true);
  if (miniBrowserLoad) return miniBrowserLoad;
  miniBrowserLoad = new Promise((resolve) => {
    var _a;
    for (const id of [PARTNER_SCRIPT_ID, ...PARTNER_HELPER_SCRIPT_IDS]) {
      (_a = document.getElementById(id)) == null ? void 0 : _a.remove();
    }
    const script = document.createElement("script");
    script.id = PARTNER_SCRIPT_ID;
    script.src = PARTNER_JS_URL;
    script.async = true;
    document.head.appendChild(script);
    let attempts = 0;
    const poll = () => {
      if (isMiniBrowserReady()) {
        miniBrowserLoad = null;
        resolve(true);
        return;
      }
      attempts++;
      if (attempts >= MINI_BROWSER_POLL_ATTEMPTS) {
        miniBrowserLoad = null;
        resolve(false);
        return;
      }
      setTimeout(poll, MINI_BROWSER_POLL_MS);
    };
    poll();
  });
  return miniBrowserLoad;
}
const SERVICE_URL = "/admin/paypal/onboarding-link";
const CACHE_PREFIX = "pp_onboard_cache";
const CACHE_EXPIRY = 6 * 60 * 60 * 1e3;
const ONBOARDING_COMPLETE_ENDPOINT = "/admin/paypal/onboard-complete";
const STATUS_ENDPOINT = "/admin/paypal/status";
const SAVE_CREDENTIALS_ENDPOINT = "/admin/paypal/save-credentials";
const DISCONNECT_ENDPOINT = "/admin/paypal/disconnect";
const ENVIRONMENT_ENDPOINT = "/admin/paypal/environment";
const cacheKeyFor = (env) => `${CACHE_PREFIX}_${env}`;
function readCachedUrl(env) {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(cacheKeyFor(env));
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (data && typeof data.url === "string" && Date.now() - (Number(data.ts) || 0) < CACHE_EXPIRY) {
      return data.url;
    }
  } catch {
  }
  return null;
}
function writeCachedUrl(env, url) {
  try {
    localStorage.setItem(
      cacheKeyFor(env),
      JSON.stringify({ url, ts: Date.now() })
    );
  } catch {
  }
}
function clearCachedUrl(env) {
  try {
    if (env) {
      localStorage.removeItem(cacheKeyFor(env));
    } else {
      localStorage.removeItem(cacheKeyFor("sandbox"));
      localStorage.removeItem(cacheKeyFor("live"));
    }
  } catch {
  }
}
function PayPalConnectionPage() {
  const [env, setEnv] = React.useState("live");
  const [envReady, setEnvReady] = React.useState(false);
  const [connState, setConnState] = React.useState("loading");
  const [error, setError] = React.useState(null);
  const [finalUrl, setFinalUrl] = React.useState("");
  const [showManual, setShowManual] = React.useState(false);
  const [clientId, setClientId] = React.useState("");
  const [secret, setSecret] = React.useState("");
  const [statusInfo, setStatusInfo] = React.useState(null);
  const [onboardingInProgress, setOnboardingInProgress] = React.useState(false);
  const initLoaderRef = React.useRef(null);
  const paypalButtonRef = React.useRef(null);
  const errorLogRef = React.useRef(null);
  const runIdRef = React.useRef(0);
  const currentRunId = React.useRef(0);
  const completedRef = React.useRef(false);
  const boundButtonsRef = React.useRef(
    /* @__PURE__ */ new WeakMap()
  );
  const envRef = React.useRef(env);
  envRef.current = env;
  const pollTimerRef = React.useRef(null);
  const pollAttemptsRef = React.useRef(0);
  const ppBtnMeasureRef = React.useRef(null);
  const [ppBtnWidth, setPpBtnWidth] = React.useState(null);
  const canSaveManual = React.useMemo(() => {
    return clientId.trim().length > 0 && secret.trim().length > 0;
  }, [clientId, secret]);
  const showError = React.useCallback((msg) => {
    setConnState("error");
    setError(msg);
  }, []);
  const closeMiniBrowser = React.useCallback(() => {
    var _a, _b, _c, _d, _e, _f, _g, _h;
    try {
      const close1 = (_d = (_c = (_b = (_a = window.PAYPAL) == null ? void 0 : _a.apps) == null ? void 0 : _b.Signup) == null ? void 0 : _c.MiniBrowser) == null ? void 0 : _d.closeFlow;
      if (typeof close1 === "function") close1();
    } catch {
    }
    try {
      const close2 = (_h = (_g = (_f = (_e = window.PAYPAL) == null ? void 0 : _e.apps) == null ? void 0 : _f.Signup) == null ? void 0 : _g.miniBrowser) == null ? void 0 : _h.closeFlow;
      if (typeof close2 === "function") close2();
    } catch {
    }
  }, []);
  const stopStatusPolling = React.useCallback(() => {
    if (pollTimerRef.current) {
      clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    pollAttemptsRef.current = 0;
  }, []);
  const refreshStatusAndMaybeConnect = React.useCallback(
    async (activeEnv) => {
      try {
        const res = await fetch(`${STATUS_ENDPOINT}?environment=${activeEnv}`, {
          method: "GET",
          credentials: "include"
        });
        const st = await res.json().catch(() => ({}));
        const connected = (st == null ? void 0 : st.status) === "connected" && (st == null ? void 0 : st.seller_client_id_present) === true;
        if (connected) {
          completedRef.current = true;
          setStatusInfo(st);
          setConnState("connected");
          setShowManual(false);
          setOnboardingInProgress(false);
          clearCachedUrl(activeEnv);
          closeMiniBrowser();
          stopStatusPolling();
        }
        return connected;
      } catch {
        return false;
      }
    },
    [closeMiniBrowser, stopStatusPolling]
  );
  const startStatusPolling = React.useCallback(() => {
    stopStatusPolling();
    const MAX_ATTEMPTS = 100;
    const tick = async () => {
      pollAttemptsRef.current += 1;
      const connected = await refreshStatusAndMaybeConnect(envRef.current);
      if (connected || completedRef.current) return;
      if (pollAttemptsRef.current >= MAX_ATTEMPTS) {
        stopStatusPolling();
        return;
      }
      pollTimerRef.current = setTimeout(tick, 3e3);
    };
    pollTimerRef.current = setTimeout(tick, 3e3);
  }, [refreshStatusAndMaybeConnect, stopStatusPolling]);
  const completeOnboarding = React.useCallback(
    async (authCode, sharedId) => {
      if (!authCode || !sharedId) return;
      if (completedRef.current) return;
      completedRef.current = true;
      try {
        window.onbeforeunload = null;
      } catch {
      }
      const activeEnv = envRef.current === "sandbox" ? "sandbox" : "live";
      setOnboardingInProgress(true);
      setConnState("loading");
      setError(null);
      try {
        const res = await fetch(ONBOARDING_COMPLETE_ENDPOINT, {
          method: "POST",
          headers: { "content-type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ authCode, sharedId, env: activeEnv })
        });
        if (!res.ok) {
          const txt = await res.text().catch(() => "");
          throw new Error(
            describeFailure(
              res.status,
              txt,
              `Onboarding exchange failed (${res.status})`
            )
          );
        }
        closeMiniBrowser();
        clearCachedUrl(activeEnv);
        try {
          const statusRes = await fetch(
            `${STATUS_ENDPOINT}?environment=${activeEnv}`,
            { method: "GET", credentials: "include" }
          );
          const refreshedStatus = await statusRes.json().catch(() => ({}));
          setStatusInfo(refreshedStatus || null);
        } catch {
        }
        setConnState("connected");
        setShowManual(false);
        stopStatusPolling();
      } catch (e) {
        completedRef.current = false;
        console.error(e);
        setConnState("error");
        setError((e == null ? void 0 : e.message) || "Exchange failed while saving credentials.");
      } finally {
        setOnboardingInProgress(false);
      }
    },
    [closeMiniBrowser, stopStatusPolling]
  );
  const isConnectButtonBound = React.useCallback(() => {
    const anchor = paypalButtonRef.current;
    const mb = getMiniBrowser();
    return !!anchor && !!mb && isMiniBrowserReady() && boundButtonsRef.current.get(anchor) === mb;
  }, []);
  const initPartner = React.useCallback(() => {
    const anchor = paypalButtonRef.current;
    const mb = getMiniBrowser();
    if (!anchor || !mb || !isMiniBrowserReady()) return false;
    if (boundButtonsRef.current.get(anchor) === mb) return true;
    if (typeof mb.init !== "function") return false;
    try {
      mb.init();
      boundButtonsRef.current.set(anchor, mb);
      return true;
    } catch (e) {
      console.error("[paypal] partner.js init failed:", e);
      return false;
    }
  }, []);
  React.useEffect(() => {
    void loadMiniBrowser();
  }, []);
  const activatePayPal = React.useCallback(
    (url, runId) => {
      if (paypalButtonRef.current) {
        paypalButtonRef.current.href = url;
      }
      setFinalUrl(url);
      void (async () => {
        const loaded = await loadMiniBrowser() || await loadMiniBrowser();
        if (runId !== currentRunId.current) return;
        if (!paypalButtonRef.current) return;
        if (!loaded || !initPartner()) {
          showError(
            "PayPal partner script failed to load. Please refresh and try again."
          );
          return;
        }
        setConnState("ready");
      })();
    },
    [initPartner, showError]
  );
  const fetchFreshLink = React.useCallback(
    async (targetEnv, runId) => {
      if (initLoaderRef.current) {
        const loaderText = initLoaderRef.current.querySelector("#loader-text");
        if (loaderText)
          loaderText.textContent = "Generating onboarding session...";
      }
      try {
        const res = await fetch(SERVICE_URL, {
          method: "POST",
          headers: { "content-type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ products: ["PPCP"], environment: targetEnv })
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error((data == null ? void 0 : data.message) || `Service returned ${res.status}`);
        }
        if (runId !== currentRunId.current) return;
        const href = data == null ? void 0 : data.onboarding_url;
        if (!href) {
          showError("Onboarding URL not returned.");
          return;
        }
        const url = href + (href.includes("?") ? "&" : "?") + "displayMode=minibrowser";
        writeCachedUrl(targetEnv, url);
        activatePayPal(url, runId);
      } catch (err) {
        if (runId !== currentRunId.current) return;
        showError((err == null ? void 0 : err.message) || "Unable to connect to service.");
      }
    },
    [activatePayPal, showError]
  );
  React.useEffect(() => {
    let alive = true;
    fetch(ENVIRONMENT_ENDPOINT, { method: "GET", credentials: "include" }).then((r) => r.json()).then((d) => {
      if (!alive) return;
      setEnv((d == null ? void 0 : d.environment) === "sandbox" ? "sandbox" : "live");
    }).catch(() => {
    }).finally(() => {
      if (alive) setEnvReady(true);
    });
    return () => {
      alive = false;
    };
  }, []);
  React.useEffect(() => {
    if (!envReady) return;
    currentRunId.current = ++runIdRef.current;
    const runId = currentRunId.current;
    let cancelled = false;
    completedRef.current = false;
    const run = async () => {
      setConnState("loading");
      setError(null);
      setFinalUrl("");
      try {
        const r = await fetch(`${STATUS_ENDPOINT}?environment=${env}`, {
          method: "GET",
          credentials: "include"
        });
        const st = await r.json().catch(() => ({}));
        if (cancelled || runId !== currentRunId.current) return;
        setStatusInfo(st);
        const isConnected = (st == null ? void 0 : st.status) === "connected" && (st == null ? void 0 : st.seller_client_id_present) === true;
        if (isConnected) {
          setConnState("connected");
          setShowManual(false);
          return;
        }
      } catch (e) {
        console.error(e);
      }
      if (cancelled || runId !== currentRunId.current) return;
      const cached = readCachedUrl(env);
      if (cached) {
        activatePayPal(cached, runId);
        return;
      }
      await fetchFreshLink(env, runId);
    };
    run();
    return () => {
      cancelled = true;
    };
  }, [env, envReady, fetchFreshLink, activatePayPal]);
  React.useLayoutEffect(() => {
    window.onboardingCallback = (authCode, sharedId) => {
      void completeOnboarding(authCode, sharedId);
    };
    return () => {
      window.onboardingCallback = void 0;
    };
  }, [completeOnboarding]);
  React.useEffect(() => {
    const onMessage = (event) => {
      const data = event == null ? void 0 : event.data;
      if (!data || data.source !== "paypal-onboarding-return") return;
      void refreshStatusAndMaybeConnect(envRef.current);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [refreshStatusAndMaybeConnect]);
  React.useEffect(() => stopStatusPolling, [stopStatusPolling]);
  React.useLayoutEffect(() => {
    const el = ppBtnMeasureRef.current;
    if (!el) return;
    const update = () => {
      const w = Math.round(el.getBoundingClientRect().width || 0);
      if (w > 0) setPpBtnWidth(w);
    };
    update();
    let ro = null;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(() => update());
      ro.observe(el);
    } else {
      window.addEventListener("resize", update);
    }
    return () => {
      if (ro) ro.disconnect();
      else window.removeEventListener("resize", update);
    };
  }, [connState, env, finalUrl]);
  const handleConnectClick = (e) => {
    if (connState !== "ready" || !finalUrl || onboardingInProgress) {
      e.preventDefault();
      return;
    }
    if (!isConnectButtonBound()) {
      e.preventDefault();
      currentRunId.current = ++runIdRef.current;
      setConnState("loading");
      activatePayPal(finalUrl, currentRunId.current);
      return;
    }
    completedRef.current = false;
    startStatusPolling();
  };
  const handleSaveManual = async () => {
    if (!canSaveManual || onboardingInProgress) return;
    setOnboardingInProgress(true);
    setConnState("loading");
    setError(null);
    try {
      const res = await fetch(SAVE_CREDENTIALS_ENDPOINT, {
        method: "POST",
        headers: { "content-type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          clientId: clientId.trim(),
          clientSecret: secret.trim(),
          environment: env
        })
      });
      if (!res.ok) {
        const txt = await res.text().catch(() => "");
        throw new Error(
          describeFailure(
            res.status,
            txt,
            `Save credentials failed (${res.status})`
          )
        );
      }
      const statusRes = await fetch(`${STATUS_ENDPOINT}?environment=${env}`, {
        method: "GET",
        credentials: "include"
      });
      const refreshedStatus = await statusRes.json().catch(() => ({}));
      setConnState("connected");
      setStatusInfo(refreshedStatus || null);
      setShowManual(false);
      clearCachedUrl(env);
    } catch (e) {
      console.error(e);
      setConnState("error");
      setError((e == null ? void 0 : e.message) || "Failed to save credentials.");
    } finally {
      setOnboardingInProgress(false);
    }
  };
  const handleDisconnect = async () => {
    if (onboardingInProgress) return;
    if (!window.confirm("Disconnect PayPal for this environment?")) return;
    stopStatusPolling();
    setOnboardingInProgress(true);
    setConnState("loading");
    setError(null);
    setFinalUrl("");
    setShowManual(false);
    setStatusInfo(null);
    try {
      const res = await fetch(DISCONNECT_ENDPOINT, {
        method: "POST",
        headers: { "content-type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ environment: env })
      });
      if (!res.ok) {
        const t = await res.text().catch(() => "");
        throw new Error(
          describeFailure(res.status, t, `Disconnect failed (${res.status})`)
        );
      }
      clearCachedUrl(env);
      completedRef.current = false;
      currentRunId.current = ++runIdRef.current;
      await fetchFreshLink(env, currentRunId.current);
    } catch (e) {
      console.error(e);
      const stillConnected = await refreshStatusAndMaybeConnect(env);
      if (!stillConnected) setConnState("error");
      setError((e == null ? void 0 : e.message) || "Failed to disconnect.");
    } finally {
      setOnboardingInProgress(false);
    }
  };
  const handleEnvChange = async (e) => {
    const next = e.target.value;
    if (next === env || onboardingInProgress) return;
    stopStatusPolling();
    completedRef.current = false;
    clearCachedUrl();
    setConnState("loading");
    try {
      await fetch(ENVIRONMENT_ENDPOINT, {
        method: "POST",
        headers: { "content-type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ environment: next })
      });
    } catch {
    }
    setEnv(next);
  };
  return /* @__PURE__ */ jsxRuntime.jsxs("div", { className: "p-6", children: [
    /* @__PURE__ */ jsxRuntime.jsxs("div", { className: "flex flex-col gap-6", children: [
      /* @__PURE__ */ jsxRuntime.jsx("div", { className: "flex items-start justify-between gap-4", children: /* @__PURE__ */ jsxRuntime.jsx("div", { children: /* @__PURE__ */ jsxRuntime.jsx("h1", { className: "text-xl font-semibold text-ui-fg-base", children: "PayPal Gateway By Easy Payment" }) }) }),
      /* @__PURE__ */ jsxRuntime.jsx(PayPalTabs, {}),
      /* @__PURE__ */ jsxRuntime.jsx("div", { className: "rounded-xl border border-ui-border-base bg-ui-bg-base shadow-sm", children: /* @__PURE__ */ jsxRuntime.jsxs("div", { className: "grid grid-cols-1 gap-y-6 p-4 md:grid-cols-[260px_1fr] md:items-start", children: [
        /* @__PURE__ */ jsxRuntime.jsx("div", { className: "text-sm font-medium pt-2", children: "Environment" }),
        /* @__PURE__ */ jsxRuntime.jsx("div", { className: "max-w-xl", children: /* @__PURE__ */ jsxRuntime.jsxs(
          "select",
          {
            value: env,
            onChange: handleEnvChange,
            disabled: onboardingInProgress,
            className: "w-full rounded-md border border-ui-border-base bg-transparent px-3 py-2 text-sm",
            children: [
              /* @__PURE__ */ jsxRuntime.jsx("option", { value: "sandbox", children: "Sandbox (Test Mode)" }),
              /* @__PURE__ */ jsxRuntime.jsx("option", { value: "live", children: "Live (Production)" })
            ]
          }
        ) }),
        /* @__PURE__ */ jsxRuntime.jsx("div", { className: "text-sm font-medium pt-2", children: env === "sandbox" ? "Connect to PayPal (Sandbox)" : "Connect to PayPal" }),
        /* @__PURE__ */ jsxRuntime.jsx("div", { className: "max-w-xl", children: connState === "connected" ? /* @__PURE__ */ jsxRuntime.jsxs("div", { children: [
          /* @__PURE__ */ jsxRuntime.jsxs("div", { className: "flex items-center gap-2 text-sm text-green-600 bg-green-50 p-3 rounded border border-green-200", children: [
            /* @__PURE__ */ jsxRuntime.jsxs(
              "svg",
              {
                width: "16",
                height: "16",
                viewBox: "0 0 24 24",
                fill: "none",
                stroke: "currentColor",
                strokeWidth: "2.5",
                strokeLinecap: "round",
                strokeLinejoin: "round",
                "aria-hidden": "true",
                style: { flexShrink: 0 },
                children: [
                  /* @__PURE__ */ jsxRuntime.jsx("circle", { cx: "12", cy: "12", r: "10" }),
                  /* @__PURE__ */ jsxRuntime.jsx("path", { d: "m8 12 3 3 5-6" })
                ]
              }
            ),
            /* @__PURE__ */ jsxRuntime.jsx("span", { children: "Successfully connected to PayPal" }),
            /* @__PURE__ */ jsxRuntime.jsx(
              "a",
              {
                "data-paypal-button": "true",
                "data-paypal-onboard-complete": "onboardingCallback",
                href: "#",
                style: { display: "none" },
                children: "PayPal"
              }
            )
          ] }),
          /* @__PURE__ */ jsxRuntime.jsx("div", { className: "mt-3", children: /* @__PURE__ */ jsxRuntime.jsx(
            MerchantStatusNotices,
            {
              environment: env,
              reloadKey: (statusInfo == null ? void 0 : statusInfo.seller_client_id_masked) || ""
            }
          ) }),
          /* @__PURE__ */ jsxRuntime.jsxs("div", { className: "mt-3 rounded-md border border-ui-border-base bg-ui-bg-subtle p-3 text-xs text-ui-fg-subtle", children: [
            /* @__PURE__ */ jsxRuntime.jsx("div", { className: "font-medium text-ui-fg-base", children: "Connected PayPal account" }),
            /* @__PURE__ */ jsxRuntime.jsxs("div", { className: "mt-1", children: [
              "Email:",
              " ",
              /* @__PURE__ */ jsxRuntime.jsx("span", { className: "font-mono text-ui-fg-base", children: (statusInfo == null ? void 0 : statusInfo.seller_email) || "Unavailable" })
            ] })
          ] }),
          error ? /* @__PURE__ */ jsxRuntime.jsx(
            "div",
            {
              role: "alert",
              className: "mt-3 text-left text-xs bg-red-50 text-red-600 p-3 border border-red-200 rounded",
              children: error
            }
          ) : null,
          /* @__PURE__ */ jsxRuntime.jsx("div", { className: "mt-3 flex items-center gap-2", children: /* @__PURE__ */ jsxRuntime.jsx(
            "button",
            {
              type: "button",
              onClick: handleDisconnect,
              disabled: onboardingInProgress,
              className: "transition-fg relative inline-flex w-fit items-center justify-center overflow-hidden rounded-md outline-none shadow-buttons-neutral text-ui-fg-base bg-ui-button-neutral after:transition-fg after:absolute after:inset-0 after:content-[''] after:button-neutral-gradient hover:bg-ui-button-neutral-hover hover:after:button-neutral-hover-gradient active:bg-ui-button-neutral-pressed active:after:button-neutral-pressed-gradient focus-visible:shadow-buttons-neutral-focus disabled:bg-ui-bg-disabled disabled:border-ui-border-base disabled:text-ui-fg-disabled disabled:shadow-buttons-neutral disabled:after:hidden txt-compact-small-plus px-3 py-1.5",
              children: "Disconnect"
            }
          ) })
        ] }) : /* @__PURE__ */ jsxRuntime.jsxs(jsxRuntime.Fragment, { children: [
          /* @__PURE__ */ jsxRuntime.jsxs(
            "div",
            {
              ref: initLoaderRef,
              id: "init-loader",
              className: `status-msg mb-4 ${connState !== "loading" ? "hidden" : "block"}`,
              children: [
                /* @__PURE__ */ jsxRuntime.jsx("div", { className: "loader inline-block align-middle mr-2" }),
                /* @__PURE__ */ jsxRuntime.jsx("span", { id: "loader-text", className: "text-sm", children: onboardingInProgress ? "Configuring connection to PayPal…" : "Checking connection..." })
              ]
            }
          ),
          /* @__PURE__ */ jsxRuntime.jsxs(
            "div",
            {
              className: `${connState === "ready" ? "block" : "hidden"}`,
              children: [
                /* @__PURE__ */ jsxRuntime.jsx(
                  "a",
                  {
                    ref: (node) => {
                      paypalButtonRef.current = node;
                      ppBtnMeasureRef.current = node;
                    },
                    id: "paypal-button",
                    "data-paypal-button": "true",
                    href: finalUrl || "#",
                    "data-paypal-onboard-complete": "onboardingCallback",
                    onClick: handleConnectClick,
                    className: "transition-fg relative inline-flex w-fit items-center justify-center overflow-hidden rounded-md outline-none no-underline shadow-buttons-neutral text-ui-fg-base bg-ui-button-neutral after:transition-fg after:absolute after:inset-0 after:content-[''] after:button-neutral-gradient hover:bg-ui-button-neutral-hover hover:after:button-neutral-hover-gradient active:bg-ui-button-neutral-pressed active:after:button-neutral-pressed-gradient focus-visible:shadow-buttons-neutral-focus disabled:bg-ui-bg-disabled disabled:border-ui-border-base disabled:text-ui-fg-disabled disabled:shadow-buttons-neutral disabled:after:hidden txt-compact-small-plus px-3 py-1.5",
                    style: {
                      cursor: onboardingInProgress ? "not-allowed" : "pointer",
                      opacity: onboardingInProgress ? 0.6 : 1,
                      pointerEvents: onboardingInProgress ? "none" : "auto"
                    },
                    children: "Connect to PayPal"
                  }
                ),
                /* @__PURE__ */ jsxRuntime.jsx(
                  "div",
                  {
                    className: "mt-2",
                    style: {
                      width: ppBtnWidth ? `${ppBtnWidth}px` : "auto",
                      marginTop: "20px",
                      marginBottom: "10px"
                    },
                    children: /* @__PURE__ */ jsxRuntime.jsx("div", { className: "flex justify-center", children: /* @__PURE__ */ jsxRuntime.jsx("span", { className: "text-[11px] text-ui-fg-muted leading-none", children: "OR" }) })
                  }
                ),
                /* @__PURE__ */ jsxRuntime.jsx("div", { className: "mt-1", children: /* @__PURE__ */ jsxRuntime.jsx(
                  "button",
                  {
                    type: "button",
                    onClick: () => setShowManual(!showManual),
                    disabled: onboardingInProgress,
                    className: "text-sm text-ui-fg-interactive underline whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed",
                    children: "Click here to insert credentials manually"
                  }
                ) })
              ]
            }
          ),
          /* @__PURE__ */ jsxRuntime.jsx(
            "div",
            {
              className: `${connState === "ready" ? "hidden" : "block"} mt-3`,
              children: /* @__PURE__ */ jsxRuntime.jsx(
                "button",
                {
                  type: "button",
                  onClick: () => setShowManual(!showManual),
                  disabled: onboardingInProgress,
                  className: "text-sm text-ui-fg-interactive underline whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed",
                  children: "Click here to insert credentials manually"
                }
              )
            }
          ),
          /* @__PURE__ */ jsxRuntime.jsx(
            "div",
            {
              ref: errorLogRef,
              id: "error-log",
              className: `mt-4 text-left text-xs bg-red-50 text-red-600 p-3 border border-red-200 rounded ${connState === "error" && error ? "block" : "hidden"}`,
              children: error
            }
          )
        ] }) }),
        showManual && /* @__PURE__ */ jsxRuntime.jsx("div", { className: "md:col-span-2", children: /* @__PURE__ */ jsxRuntime.jsxs("div", { className: "ml-[260px] max-w-xl mt-4 grid grid-cols-1 gap-3 md:grid-cols-2", children: [
          /* @__PURE__ */ jsxRuntime.jsxs("div", { className: "flex flex-col gap-1", children: [
            /* @__PURE__ */ jsxRuntime.jsx(
              "label",
              {
                htmlFor: "pp-manual-client-id",
                className: "text-sm font-medium",
                children: "Client ID"
              }
            ),
            /* @__PURE__ */ jsxRuntime.jsx(
              "input",
              {
                id: "pp-manual-client-id",
                type: "text",
                value: clientId,
                onChange: (e) => setClientId(e.target.value),
                disabled: onboardingInProgress,
                className: "rounded-md border border-ui-border-base bg-transparent px-3 py-2 text-sm disabled:opacity-50",
                placeholder: env === "sandbox" ? "Sandbox Client ID" : "Live Client ID"
              }
            )
          ] }),
          /* @__PURE__ */ jsxRuntime.jsxs("div", { className: "flex flex-col gap-1", children: [
            /* @__PURE__ */ jsxRuntime.jsx(
              "label",
              {
                htmlFor: "pp-manual-secret",
                className: "text-sm font-medium",
                children: "Secret"
              }
            ),
            /* @__PURE__ */ jsxRuntime.jsx(
              "input",
              {
                id: "pp-manual-secret",
                type: "password",
                value: secret,
                onChange: (e) => setSecret(e.target.value),
                disabled: onboardingInProgress,
                className: "rounded-md border border-ui-border-base bg-transparent px-3 py-2 text-sm disabled:opacity-50",
                placeholder: env === "sandbox" ? "Sandbox Secret" : "Live Secret"
              }
            )
          ] }),
          /* @__PURE__ */ jsxRuntime.jsxs("div", { className: "md:col-span-2 rounded-md border border-ui-border-base bg-ui-bg-subtle p-4 text-sm text-ui-fg-subtle", children: [
            /* @__PURE__ */ jsxRuntime.jsx("p", { className: "font-medium text-ui-fg-base", children: "Get your Client ID and Secret in 3 steps:" }),
            /* @__PURE__ */ jsxRuntime.jsxs("ol", { className: "mt-2 list-decimal space-y-2 pl-5", children: [
              /* @__PURE__ */ jsxRuntime.jsxs("li", { children: [
                "Open",
                " ",
                /* @__PURE__ */ jsxRuntime.jsx(
                  "a",
                  {
                    href: "https://developer.paypal.com/dashboard/",
                    target: "_blank",
                    rel: "noreferrer",
                    className: "text-ui-fg-interactive underline",
                    children: "Log in to Dashboard"
                  }
                ),
                " ",
                "and sign in or create an account."
              ] }),
              /* @__PURE__ */ jsxRuntime.jsxs("li", { children: [
                "Select",
                " ",
                /* @__PURE__ */ jsxRuntime.jsx("span", { className: "font-medium text-ui-fg-base", children: "Apps & Credentials" }),
                ", then choose",
                " ",
                /* @__PURE__ */ jsxRuntime.jsx("span", { className: "font-medium text-ui-fg-base", children: "Create App" }),
                " ",
                "if you need a new project."
              ] }),
              /* @__PURE__ */ jsxRuntime.jsxs("li", { children: [
                "Copy your app's",
                " ",
                /* @__PURE__ */ jsxRuntime.jsx("span", { className: "font-medium text-ui-fg-base", children: "Client ID" }),
                " ",
                "and",
                " ",
                /* @__PURE__ */ jsxRuntime.jsx("span", { className: "font-medium text-ui-fg-base", children: "Secret" }),
                ", paste them above, then click",
                " ",
                /* @__PURE__ */ jsxRuntime.jsx("span", { className: "font-medium text-ui-fg-base", children: "Save credentials" }),
                "."
              ] })
            ] })
          ] }),
          /* @__PURE__ */ jsxRuntime.jsxs("div", { className: "md:col-span-2 flex items-center gap-2 mt-2", children: [
            /* @__PURE__ */ jsxRuntime.jsx(
              "button",
              {
                type: "button",
                className: "transition-fg relative inline-flex w-fit items-center justify-center overflow-hidden rounded-md outline-none shadow-buttons-neutral text-ui-fg-base bg-ui-button-neutral after:transition-fg after:absolute after:inset-0 after:content-[''] after:button-neutral-gradient hover:bg-ui-button-neutral-hover hover:after:button-neutral-hover-gradient active:bg-ui-button-neutral-pressed active:after:button-neutral-pressed-gradient focus-visible:shadow-buttons-neutral-focus disabled:bg-ui-bg-disabled disabled:border-ui-border-base disabled:text-ui-fg-disabled disabled:shadow-buttons-neutral disabled:after:hidden txt-compact-small-plus px-3 py-1.5",
                onClick: () => setShowManual(false),
                disabled: onboardingInProgress,
                children: "Cancel"
              }
            ),
            /* @__PURE__ */ jsxRuntime.jsx(
              "button",
              {
                type: "button",
                className: "transition-fg relative inline-flex w-fit items-center justify-center overflow-hidden rounded-md outline-none shadow-buttons-neutral text-ui-fg-base bg-ui-button-neutral after:transition-fg after:absolute after:inset-0 after:content-[''] after:button-neutral-gradient hover:bg-ui-button-neutral-hover hover:after:button-neutral-hover-gradient active:bg-ui-button-neutral-pressed active:after:button-neutral-pressed-gradient focus-visible:shadow-buttons-neutral-focus disabled:bg-ui-bg-disabled disabled:border-ui-border-base disabled:text-ui-fg-disabled disabled:shadow-buttons-neutral disabled:after:hidden txt-compact-small-plus px-3 py-1.5",
                disabled: !canSaveManual || onboardingInProgress,
                onClick: handleSaveManual,
                children: "Save credentials"
              }
            )
          ] })
        ] }) })
      ] }) })
    ] }),
    /* @__PURE__ */ jsxRuntime.jsx("style", { children: `
        .loader {
          border: 3px solid #f3f3f3;
          border-top: 3px solid #0070ba;
          border-radius: 50%;
          width: 18px;
          height: 18px;
          animation: spin 1s linear infinite;
          display: inline-block;
          vertical-align: middle;
          margin-right: 8px;
        }
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      ` })
  ] });
}
function PayPalGooglePayPage() {
  return /* @__PURE__ */ jsxRuntime.jsx(reactRouterDom.Navigate, { to: "/settings/paypal/connection", replace: true });
}
function PayPalPayLaterMessagingPage() {
  return /* @__PURE__ */ jsxRuntime.jsx(reactRouterDom.Navigate, { to: "/settings/paypal/connection", replace: true });
}
const COLOR_OPTIONS = [
  { value: "gold", label: "Gold (Recommended)" },
  { value: "blue", label: "Blue" },
  { value: "silver", label: "Silver" },
  { value: "black", label: "Black" },
  { value: "white", label: "White" }
];
const SHAPE_OPTIONS = [
  { value: "rect", label: "Rect (Recommended)" },
  { value: "pill", label: "Pill" }
];
const WIDTH_OPTIONS = [
  { value: "small", label: "Small" },
  { value: "medium", label: "Medium" },
  { value: "large", label: "Large" },
  { value: "responsive", label: "Responsive" }
];
const HEIGHT_OPTIONS = [32, 36, 40, 44, 48, 52, 56];
const LABEL_OPTIONS = [
  { value: "paypal", label: "PayPal" },
  { value: "checkout", label: "Checkout" },
  { value: "buynow", label: "Buy Now" },
  { value: "pay", label: "Pay" }
];
function PayPalSettingsTab() {
  const [form, setForm] = React.useState({
    enabled: true,
    title: "PayPal",
    description: "Pay via PayPal; you can pay with your credit card if you don't have a PayPal account",
    buttonColor: "gold",
    buttonShape: "rect",
    buttonWidth: "medium",
    buttonHeight: 48,
    buttonLabel: "paypal"
  });
  const [loading, setLoading] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [toast, setToast] = React.useState(null);
  const didInit = React.useRef(false);
  const dismissToast = React.useCallback(() => setToast(null), []);
  React.useEffect(() => {
    if (didInit.current) return;
    didInit.current = true;
    (async () => {
      try {
        setLoading(true);
        const json = await adminFetch("/admin/paypal/settings");
        const payload = (json == null ? void 0 : json.data) ?? json;
        const saved = payload == null ? void 0 : payload.paypal_settings;
        if (saved && typeof saved === "object") {
          setForm((prev) => ({
            ...prev,
            ...saved
          }));
        }
      } catch {
      } finally {
        setLoading(false);
      }
    })();
  }, []);
  async function onSave() {
    try {
      setSaving(true);
      const cleaned = { ...form };
      const json = await adminFetch("/admin/paypal/settings", {
        method: "POST",
        body: {
          paypal_settings: cleaned
        }
      });
      const payload = (json == null ? void 0 : json.data) ?? json;
      const saved = payload == null ? void 0 : payload.paypal_settings;
      if (saved && typeof saved === "object") {
        setForm((prev) => ({
          ...prev,
          ...saved
        }));
      }
      setToast({ kind: "success", message: "Settings saved" });
    } catch (e) {
      setToast({
        kind: "error",
        message: (e instanceof Error ? e.message : "") || "Failed to save settings."
      });
    } finally {
      setSaving(false);
    }
  }
  return /* @__PURE__ */ jsxRuntime.jsx("div", { className: "p-6", children: /* @__PURE__ */ jsxRuntime.jsxs("div", { className: "flex flex-col gap-6", children: [
    /* @__PURE__ */ jsxRuntime.jsx("div", { className: "flex items-start justify-between gap-4", children: /* @__PURE__ */ jsxRuntime.jsx("div", { children: /* @__PURE__ */ jsxRuntime.jsx("h1", { className: "text-xl font-semibold text-ui-fg-base", children: "PayPal Gateway By Easy Payment" }) }) }),
    /* @__PURE__ */ jsxRuntime.jsx(PayPalTabs, {}),
    /* @__PURE__ */ jsxRuntime.jsx(Toast, { toast, onClose: dismissToast }),
    /* @__PURE__ */ jsxRuntime.jsx(
      SectionCard,
      {
        title: "PayPal Settings",
        description: "Enable PayPal and configure checkout title.",
        right: /* @__PURE__ */ jsxRuntime.jsxs("div", { className: "flex items-center gap-3", children: [
          /* @__PURE__ */ jsxRuntime.jsx(
            "button",
            {
              type: "button",
              onClick: onSave,
              disabled: saving || loading,
              className: "transition-fg relative inline-flex w-fit items-center justify-center overflow-hidden rounded-md outline-none shadow-buttons-neutral text-ui-fg-base bg-ui-button-neutral after:transition-fg after:absolute after:inset-0 after:content-[''] after:button-neutral-gradient hover:bg-ui-button-neutral-hover hover:after:button-neutral-hover-gradient active:bg-ui-button-neutral-pressed active:after:button-neutral-pressed-gradient focus-visible:shadow-buttons-neutral-focus disabled:bg-ui-bg-disabled disabled:border-ui-border-base disabled:text-ui-fg-disabled disabled:shadow-buttons-neutral disabled:after:hidden txt-compact-small-plus px-3 py-1.5",
              children: saving ? "Saving..." : "Save settings"
            }
          ),
          loading ? /* @__PURE__ */ jsxRuntime.jsx("span", { className: "text-sm text-ui-fg-subtle", children: "Loading…" }) : null
        ] }),
        children: /* @__PURE__ */ jsxRuntime.jsxs("div", { className: "divide-y divide-ui-border-base", children: [
          /* @__PURE__ */ jsxRuntime.jsx(FieldRow, { label: "Enable/Disable", children: /* @__PURE__ */ jsxRuntime.jsxs("label", { className: "inline-flex items-center gap-2", children: [
            /* @__PURE__ */ jsxRuntime.jsx(
              "input",
              {
                type: "checkbox",
                checked: form.enabled,
                onChange: (e) => setForm((p) => ({ ...p, enabled: e.target.checked })),
                className: "h-4 w-4 rounded border-ui-border-base"
              }
            ),
            /* @__PURE__ */ jsxRuntime.jsx("span", { className: "text-sm text-ui-fg-base", children: "Enable PayPal" })
          ] }) }),
          /* @__PURE__ */ jsxRuntime.jsx(FieldRow, { label: "Title", htmlFor: "pp-title", children: /* @__PURE__ */ jsxRuntime.jsx(
            "input",
            {
              id: "pp-title",
              value: form.title,
              onChange: (e) => setForm((p) => ({ ...p, title: e.target.value })),
              className: "w-full rounded-md border border-ui-border-base bg-ui-bg-base px-3 py-2 text-sm text-ui-fg-base outline-none focus:ring-2 focus:ring-ui-border-interactive",
              placeholder: "PayPal"
            }
          ) })
        ] })
      }
    ),
    /* @__PURE__ */ jsxRuntime.jsx(
      SectionCard,
      {
        title: "Button Appearance",
        description: "Control PayPal Smart Button styling (color/shape/size/label).",
        children: /* @__PURE__ */ jsxRuntime.jsxs("div", { className: "divide-y divide-ui-border-base", children: [
          /* @__PURE__ */ jsxRuntime.jsx(FieldRow, { label: "Button Color", htmlFor: "pp-btn-color", children: /* @__PURE__ */ jsxRuntime.jsx(
            "select",
            {
              id: "pp-btn-color",
              value: form.buttonColor,
              onChange: (e) => setForm((p) => ({
                ...p,
                buttonColor: e.target.value
              })),
              className: "w-full rounded-md border border-ui-border-base bg-ui-bg-base px-3 py-2 text-sm text-ui-fg-base outline-none focus:ring-2 focus:ring-ui-border-interactive",
              children: COLOR_OPTIONS.map((o) => /* @__PURE__ */ jsxRuntime.jsx("option", { value: o.value, children: o.label }, o.value))
            }
          ) }),
          /* @__PURE__ */ jsxRuntime.jsx(FieldRow, { label: "Button Shape", htmlFor: "pp-btn-shape", children: /* @__PURE__ */ jsxRuntime.jsx(
            "select",
            {
              id: "pp-btn-shape",
              value: form.buttonShape,
              onChange: (e) => setForm((p) => ({
                ...p,
                buttonShape: e.target.value
              })),
              className: "w-full rounded-md border border-ui-border-base bg-ui-bg-base px-3 py-2 text-sm text-ui-fg-base outline-none focus:ring-2 focus:ring-ui-border-interactive",
              children: SHAPE_OPTIONS.map((o) => /* @__PURE__ */ jsxRuntime.jsx("option", { value: o.value, children: o.label }, o.value))
            }
          ) }),
          /* @__PURE__ */ jsxRuntime.jsx(FieldRow, { label: "Button Width", htmlFor: "pp-btn-width", children: /* @__PURE__ */ jsxRuntime.jsx(
            "select",
            {
              id: "pp-btn-width",
              value: form.buttonWidth,
              onChange: (e) => setForm((p) => ({
                ...p,
                buttonWidth: e.target.value
              })),
              className: "w-full rounded-md border border-ui-border-base bg-ui-bg-base px-3 py-2 text-sm text-ui-fg-base outline-none focus:ring-2 focus:ring-ui-border-interactive",
              children: WIDTH_OPTIONS.map((o) => /* @__PURE__ */ jsxRuntime.jsx("option", { value: o.value, children: o.label }, o.value))
            }
          ) }),
          /* @__PURE__ */ jsxRuntime.jsx(FieldRow, { label: "Button Height", htmlFor: "pp-btn-height", children: /* @__PURE__ */ jsxRuntime.jsx(
            "select",
            {
              id: "pp-btn-height",
              value: String(form.buttonHeight),
              onChange: (e) => setForm((p) => ({
                ...p,
                buttonHeight: Number(e.target.value)
              })),
              className: "w-full rounded-md border border-ui-border-base bg-ui-bg-base px-3 py-2 text-sm text-ui-fg-base outline-none focus:ring-2 focus:ring-ui-border-interactive",
              children: HEIGHT_OPTIONS.map((h) => /* @__PURE__ */ jsxRuntime.jsxs("option", { value: h, children: [
                h,
                " px"
              ] }, h))
            }
          ) }),
          /* @__PURE__ */ jsxRuntime.jsx(FieldRow, { label: "Button Label", htmlFor: "pp-btn-label", children: /* @__PURE__ */ jsxRuntime.jsx(
            "select",
            {
              id: "pp-btn-label",
              value: form.buttonLabel,
              onChange: (e) => setForm((p) => ({
                ...p,
                buttonLabel: e.target.value
              })),
              className: "w-full rounded-md border border-ui-border-base bg-ui-bg-base px-3 py-2 text-sm text-ui-fg-base outline-none focus:ring-2 focus:ring-ui-border-interactive",
              children: LABEL_OPTIONS.map((o) => /* @__PURE__ */ jsxRuntime.jsx("option", { value: o.value, children: o.label }, o.value))
            }
          ) })
        ] })
      }
    )
  ] }) });
}
const widgetModule = { widgets: [] };
const routeModule = {
  routes: [
    {
      Component: PayPalSettingsIndexRoute,
      path: "/settings/paypal"
    },
    {
      Component: AdditionalSettingsTab,
      path: "/settings/paypal/additional-settings"
    },
    {
      Component: AdvancedCardPaymentsTab,
      path: "/settings/paypal/advanced-card-payments"
    },
    {
      Component: PayPalApplePayPage,
      path: "/settings/paypal/apple-pay"
    },
    {
      Component: PayPalConnectionPage,
      path: "/settings/paypal/connection"
    },
    {
      Component: PayPalGooglePayPage,
      path: "/settings/paypal/google-pay"
    },
    {
      Component: PayPalPayLaterMessagingPage,
      path: "/settings/paypal/pay-later-messaging"
    },
    {
      Component: PayPalSettingsTab,
      path: "/settings/paypal/paypal-settings"
    }
  ]
};
const menuItemModule = {
  menuItems: [
    {
      label: config$1.label,
      icon: void 0,
      path: "/settings/paypal",
      nested: void 0,
      rank: void 0,
      translationNs: void 0
    },
    {
      label: config.label,
      icon: void 0,
      path: "/settings/paypal/connection",
      nested: void 0,
      rank: void 0,
      translationNs: void 0
    }
  ]
};
const formModule = { customFields: {} };
const displayModule = {
  displays: {}
};
const i18nModule = { resources: {} };
const plugin = {
  widgetModule,
  routeModule,
  menuItemModule,
  formModule,
  displayModule,
  i18nModule
};
module.exports = plugin;
