// AA-3D-EXP-001 — GATE 02 E1-R (LOW-02): Temporary Preview Grant Cache Policy
// Ensures temporary E1-R preview_grant identities are NEVER persisted in client
// memory caches and always revalidate server-side against Session Guard + 48h grant.

export function isPreviewGrantIdentity(identity) {
  return Boolean(
    identity &&
      (identity.source === "preview_grant" ||
        identity.modelRecord?.isPreviewGrant === true)
  );
}

export function createScopedModelIdentityCache({
  normalizeRole,
  getUserInstitutionId,
  ttlMs = 5 * 60 * 1000
} = {}) {
  return {
    data: new Map(),
    ttlMs,

    buildKey(identifier, user = null, options = {}) {
      const role = (typeof normalizeRole === "function" ? normalizeRole(user?.role, user) : user?.role) || "anon";
      const inst = (typeof getUserInstitutionId === "function" ? getUserInstitutionId(user) : user?.institutionId) || "none";
      const uid = user?.id || "anon";
      const inc = options?.includeInactive ? "1" : "0";
      return `${uid}|${role}|${inst}|${inc}|${String(identifier || "").toLowerCase()}`;
    },

    get(identifier, user = null, options = {}) {
      const key = this.buildKey(identifier, user, options);
      const cached = this.data.get(key);
      if (!cached) return null;
      if (Date.now() - cached.timestamp > this.ttlMs || isPreviewGrantIdentity(cached.identity)) {
        this.data.delete(key);
        return null;
      }
      return cached.identity;
    },

    set(identifier, identity, user = null, options = {}) {
      if (isPreviewGrantIdentity(identity)) {
        this.invalidate(identifier);
        if (identity?.modelUuid) this.invalidate(identity.modelUuid);
        if (identity?.slug) this.invalidate(identity.slug);
        return false;
      }
      const key = this.buildKey(identifier, user, options);
      this.data.set(key, { identity, timestamp: Date.now() });
      if (identity?.modelUuid && identifier !== identity.modelUuid) {
        const uuidKey = this.buildKey(identity.modelUuid, user, options);
        this.data.set(uuidKey, { identity, timestamp: Date.now() });
      }
      return true;
    },

    invalidate(identifier) {
      const needle = String(identifier || "").toLowerCase();
      if (!needle) return;
      for (const k of this.data.keys()) {
        if (k.endsWith(`|${needle}`)) {
          this.data.delete(k);
        }
      }
    },

    clear() {
      this.data.clear();
    }
  };
}
