import { supabase } from "../lib/supabase.js";
import { getLocalModelAnnotations } from "../data/localModels.js";
import { isSupabaseConfigured } from "./supabase/supabaseClient.js";
import { clearModelIdentityCache } from "./modelService.js";

function normalizeAnnotation(row = {}) {
  return {
    id: row.id || row.annotation_uid || `annotation-${row.annotation_index}`,
    uid: row.annotation_uid || "",
    index: Number.isInteger(row.annotation_index) ? row.annotation_index : 0,
    name: row.title || "Annotation",
    description: row.description || "",
    eye: row.eye || null,
    target: row.target || null,
    position: row.position || null,
    images: Array.isArray(row.images) ? row.images : []
  };
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// PRESENTATION-ONLY flag: server enforces VERCEL_ENV=preview + attestation + 48h grant.
function isDraftPreviewPresentationEnabled() {
  try {
    return import.meta.env?.VITE_ENABLE_DRAFT_PREVIEW_GRANTS === "true";
  } catch {
    return false;
  }
}

async function fetchAuthorizedPreviewAnnotations(modelId) {
  if (!isDraftPreviewPresentationEnabled() || !UUID_REGEX.test(String(modelId || "")) || typeof fetch !== "function") {
    return [];
  }
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData?.session?.access_token;
    if (!token) return [];
    const resp = await fetch(`/api/preview-catalog?action=annotations&model_id=${encodeURIComponent(modelId)}`, {
      method: "GET",
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store"
    });
    if (!resp.ok) {
      if (resp.status === 401 || resp.status === 403) {
        clearModelIdentityCache();
      }
      return [];
    }
    const json = await resp.json().catch(() => ({}));
    return Array.isArray(json?.annotations) ? json.annotations : [];
  } catch {
    return [];
  }
}

export async function listModelAnnotations(modelId) {
  if (!modelId) return [];

  const localAnnotations = getLocalModelAnnotations(modelId);

  if (!isSupabaseConfigured()) return localAnnotations;

  const { data, error } = await supabase
    .from("model_annotations")
    .select("id, annotation_uid, annotation_index, title, description, eye, target, position, images")
    .eq("model_id", modelId)
    .order("annotation_index", { ascending: true });

  if (error) {
    if (error.code !== "22P02") { // Ignore invalid input syntax for type uuid (slug passed)
      console.warn("[model_annotations] Supabase error:", error.message);
    }
    return localAnnotations;
  }

  const annotations = (data || []).map(normalizeAnnotation);
  if (annotations.length > 0) return annotations;

  const previewRows = await fetchAuthorizedPreviewAnnotations(modelId);
  if (previewRows.length > 0) {
    return previewRows.map(normalizeAnnotation);
  }

  return localAnnotations;
}
