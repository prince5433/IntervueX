export function parseStreamWebhook(client, rawBody, signature) {
  if (!signature || !client.verifyWebhook(rawBody, signature)) {
    throw new Error("Invalid webhook signature");
  }
  return JSON.parse(rawBody);
}

export function streamCallIdFromEvent(body) {
  const cid = body.call_cid ?? body.call?.cid ?? "";
  if (typeof cid !== "string") return "";
  const separator = cid.indexOf(":");
  return separator < 0 ? cid : cid.slice(separator + 1);
}
