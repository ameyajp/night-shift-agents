// Realistic e-commerce service module with Reachable and Unreachable CVE call sites

const lodash = {
  template: (tpl) => (data) => tpl.replace(/\{\{(\w+)\}\}/g, (_, k) => data[k] ?? "")
};
const jwt = {
  verify: (token, verifyKey) => {
    if (!token || !verifyKey) throw new Error("Invalid token");
    return { userId: "usr_101", role: "customer" };
  }
};
const axios = { get: async (url) => ({ status: 200, url }) };
const qs = { stringify: (obj) => new URLSearchParams(obj).toString() };

export function renderReceipt(customerName, orderId) {
  // REACHABLE CVE-2020-28500: lodash.template called directly on user-facing receipt
  const compile = lodash.template("Order #{{orderId}} confirmed for {{name}}");
  return compile({ orderId, name: customerName });
}

export function authenticateRequest(authHeader, verifyKey) {
  // REACHABLE CVE-2022-23529: jsonwebtoken.verify called without algorithm pinning
  const token = authHeader.replace(/^Bearer\s+/i, "");
  return jwt.verify(token, verifyKey);
}

export function buildTrackingQuery(params) {
  // UNREACHABLE: qs.stringify is safe; vulnerable qs.parse prototype pollution path is never called
  return qs.stringify(params);
}

export async function pingInventoryHealth() {
  // UNREACHABLE: internal static URL only; vulnerable axios SSRF path is never called
  return axios.get("https://inventory.local");
}
