import {
  getSessionFromRequest,
  jsonResponse,
  type ProfileTarget,
} from "./_lib/auth.js";
import {
  readBioFromGitHub,
  sanitizeBioInput,
  writeBioToGitHub,
} from "./_lib/github.js";

function parseTarget(request: Request): ProfileTarget | null {
  const t = new URL(request.url).searchParams.get("target");
  if (t === "silo" || t === "yui") return t;
  return null;
}

export async function GET(request: Request): Promise<Response> {
  const user = getSessionFromRequest(request);
  if (!user) {
    return jsonResponse({ error: "Vui lòng đăng nhập Discord." }, 401);
  }

  const target = parseTarget(request);
  if (!target) {
    return jsonResponse({ error: "Thiếu hoặc sai tham số target (silo | yui)." }, 400);
  }

  if (!user.allowedTargets.includes(target)) {
    return jsonResponse({ error: "Bạn không có quyền xem hoặc sửa hồ sơ này." }, 403);
  }

  try {
    const data = await readBioFromGitHub(target);
    return jsonResponse(data);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Lỗi đọc dữ liệu từ GitHub.";
    return jsonResponse({ error: msg }, 502);
  }
}

export async function PUT(request: Request): Promise<Response> {
  const user = getSessionFromRequest(request);
  if (!user) {
    return jsonResponse({ error: "Vui lòng đăng nhập Discord." }, 401);
  }

  const target = parseTarget(request);
  if (!target) {
    return jsonResponse({ error: "Thiếu hoặc sai tham số target (silo | yui)." }, 400);
  }

  if (!user.allowedTargets.includes(target)) {
    return jsonResponse({ error: "Bạn không có quyền chỉnh sửa hồ sơ này." }, 403);
  }

  let body: { bio?: unknown; sha?: string };
  try {
    body = (await request.json()) as { bio?: unknown; sha?: string };
  } catch {
    return jsonResponse({ error: "Payload JSON không hợp lệ." }, 400);
  }

  const sha = typeof body.sha === "string" ? body.sha.trim() : "";
  if (!sha) {
    return jsonResponse({ error: "Thiếu SHA phiên bản file hiện tại." }, 400);
  }

  try {
    const sanitized = sanitizeBioInput(target, body.bio);
    const saved = await writeBioToGitHub(target, sanitized, sha, user.username);
    return jsonResponse({
      ok: true,
      bio: sanitized,
      sha: saved.sha,
      commitSha: saved.commitSha,
      commitUrl: saved.commitUrl,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Lỗi đồng bộ lên GitHub.";
    return jsonResponse({ error: msg }, 502);
  }
}
