import {
  SESSION_COOKIE,
  buildCookie,
  getPublicOrigin,
  jsonResponse,
} from "../_lib/auth.js";

export async function POST(request: Request): Promise<Response> {
  const isHttps = getPublicOrigin(request).startsWith("https://");
  return jsonResponse(
    { ok: true },
    200,
    { "Set-Cookie": buildCookie(SESSION_COOKIE, "", 0, isHttps) },
  );
}
