import { publicAppOrigin } from "./app-origin";

const localBrowserHosts = new Set(["localhost", "127.0.0.1", "[::1]"]);
const localServerHosts = new Set([...localBrowserHosts, "0.0.0.0", "[::]"]);

export function isCalculatorRequest(
  request: Request,
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  if (request.headers.get("sec-fetch-site") === "cross-site") return false;
  const origin = request.headers.get("origin");
  // CLI clients may omit Origin. Body, rate, and budget checks still apply.
  if (!origin) return true;
  try {
    const source = new URL(origin);
    const target = new URL(request.url);
    if (source.origin !== origin) return false;
    if (source.origin === target.origin) return true;
    // Reverse proxies can expose a different public origin from the internal URL.
    if (env.APP_URL) {
      try {
        if (source.origin === publicAppOrigin(env).origin) return true;
      } catch {
        /* An invalid configured URL does not widen the allowlist. */
      }
    }
    // `next dev --hostname 0.0.0.0` can construct an internal URL using the
    // bind address even though the browser is on localhost. Keep this exception
    // restricted to development loopback, with the same scheme and port.
    return (
      env.NODE_ENV !== "production" &&
      localServerHosts.has(target.hostname) &&
      localBrowserHosts.has(source.hostname) &&
      source.protocol === target.protocol &&
      source.port === target.port
    );
  } catch {
    return false;
  }
}
