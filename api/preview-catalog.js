// AA-3D-EXP-001 — GATE 02 E1-R: Server-Side Preview Catalog Endpoint
// Security invariants:
//   - Runs ONLY when platform-managed process.env.VERCEL_ENV === "preview",
//     process.env.VERCEL_GIT_COMMIT_REF is explicitly listed in server-only
//     ATLAS_PREVIEW_ALLOWED_BRANCHES (exact names, no wildcards),
//     AND ATLAS_PREVIEW_ATTESTATION_SECRET (>= 32 chars) is present server-side.
//   - NEVER trusts client headers (x-vercel-env, x-vercel-git-commit-ref,
//     x-preview-grant, etc.) or query flags.
//   - Emits defensive anti-cache & security headers on every response.
//   - Operates strictly with anon key + caller JWT (zero privileged admin credentials).
//   - Forwards the caller's own Bearer JWT + anon key to read-only SECURITY DEFINER RPCs
//     so Session Guard, institution isolation, and individual 48h grant checks remain
//     enforced inside PostgreSQL.
//   - NEVER logs, echoes, or caches JWTs or secrets.

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BEARER_JWT_REGEX = /^Bearer\s+[A-Za-z0-9._-]{20,}$/;

function sendJson(res, statusCode, body) {
  res.statusCode = statusCode;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, private");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Vary", "Authorization");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("X-Robots-Tag", "noindex, nofollow");
  res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
  res.end(JSON.stringify(body));
}

function isAuthorizedPreviewBranch(env) {
  const gitBranch = String(env.VERCEL_GIT_COMMIT_REF || "").trim();
  const rawAllowed = String(env.ATLAS_PREVIEW_ALLOWED_BRANCHES || "").trim();
  if (!gitBranch || !rawAllowed) {
    return false;
  }
  const allowedBranches = rawAllowed
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
  if (allowedBranches.length === 0) {
    return false;
  }
  // Reject wildcard entries fail-closed so branch scoping stays exact.
  if (allowedBranches.some((entry) => entry.includes("*"))) {
    return false;
  }
  return allowedBranches.includes(gitBranch);
}

function getQueryParam(req, name) {
  if (req?.query && typeof req.query === "object" && name in req.query) {
    const val = req.query[name];
    return Array.isArray(val) ? val[0] : val;
  }
  try {
    const url = new URL(req?.url || "/", "https://localhost");
    return url.searchParams.get(name);
  } catch {
    return null;
  }
}

export function createPreviewCatalogHandler({ env = process.env, fetchImpl = fetch } = {}) {
  return async function previewCatalogHandler(req, res) {
    if (String(req?.method || "").toUpperCase() !== "GET") {
      return sendJson(res, 405, { error: "METHOD_NOT_ALLOWED" });
    }

    // Hard server-side environment gate (ignores all client-supplied headers/params)
    const vercelEnv = String(env.VERCEL_ENV || "").trim().toLowerCase();
    const attestationSecret = String(env.ATLAS_PREVIEW_ATTESTATION_SECRET || "").trim();
    const supabaseUrl = String(env.VITE_SUPABASE_URL || "").trim().replace(/\/+$/, "");
    const supabaseAnonKey = String(env.VITE_SUPABASE_ANON_KEY || "").trim();

    if (
      vercelEnv !== "preview" ||
      attestationSecret.length < 32 ||
      !supabaseUrl ||
      !supabaseAnonKey
    ) {
      return sendJson(res, 403, {
        error: "PREVIEW_ENVIRONMENT_REQUIRED",
        models: [],
        annotations: []
      });
    }

    if (!isAuthorizedPreviewBranch(env)) {
      return sendJson(res, 403, {
        error: "PREVIEW_BRANCH_NOT_AUTHORIZED",
        models: [],
        annotations: []
      });
    }

    const authHeader = String(req?.headers?.authorization || req?.headers?.Authorization || "").trim();
    if (!BEARER_JWT_REGEX.test(authHeader)) {
      return sendJson(res, 401, {
        error: "AUTHENTICATION_REQUIRED",
        models: [],
        annotations: []
      });
    }

    const action = String(getQueryParam(req, "action") || "models").toLowerCase();

    let rpcName = "";
    let rpcBody = null;
    let payloadKey = "";

    if (action === "models") {
      rpcName = "get_authorized_preview_models";
      rpcBody = { p_env_attestation: attestationSecret };
      payloadKey = "models";
    } else if (action === "annotations") {
      const modelId = String(getQueryParam(req, "model_id") || "").trim();
      if (!UUID_REGEX.test(modelId)) {
        return sendJson(res, 400, {
          error: "INVALID_MODEL_ID",
          annotations: []
        });
      }
      rpcName = "get_authorized_preview_annotations";
      rpcBody = { p_env_attestation: attestationSecret, p_model_id: modelId };
      payloadKey = "annotations";
    } else {
      return sendJson(res, 400, { error: "INVALID_ACTION" });
    }

    try {
      const upstream = await fetchImpl(`${supabaseUrl}/rest/v1/rpc/${rpcName}`, {
        method: "POST",
        headers: {
          apikey: supabaseAnonKey,
          Authorization: authHeader,
          "Content-Type": "application/json"
        },
        body: JSON.stringify(rpcBody)
      });

      if (!upstream.ok) {
        const status = upstream.status === 401 || upstream.status === 403 ? upstream.status : 502;
        return sendJson(res, status, {
          error: status === 502 ? "UPSTREAM_ERROR" : "UNAUTHORIZED",
          [payloadKey]: []
        });
      }

      const data = await upstream.json().catch(() => []);
      const rows = Array.isArray(data) ? data : [];
      return sendJson(res, 200, { [payloadKey]: rows });
    } catch {
      return sendJson(res, 502, {
        error: "UPSTREAM_UNAVAILABLE",
        [payloadKey]: []
      });
    }
  };
}

export default createPreviewCatalogHandler();
