export function publicAppOrigin(env: NodeJS.ProcessEnv = process.env): URL {
  const configured =
    env.APP_URL ||
    (env.NODE_ENV === "production" ? undefined : "http://localhost:3000");
  if (!configured) throw new Error("Set APP_URL to the deployed HTTPS origin.");
  const url = new URL(configured);
  const local =
    env.NODE_ENV !== "production" &&
    url.protocol === "http:" &&
    ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (
    (!local && url.protocol !== "https:") ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    url.pathname !== "/"
  )
    throw new Error("Invalid public app URL.");
  return url;
}
