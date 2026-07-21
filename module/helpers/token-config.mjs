export const TOKEN_VISION_MIGRATION_SETTING = "defaultTokenVisionMigrationVersion";
// Revision 2 deliberately re-runs the idempotent migration for worlds which
// may have loaded an intermediate build of the original vision fix.
export const TOKEN_VISION_MIGRATION_VERSION = 2;

export function isActiveGMExecutor(user, activeGM) {
  return Boolean(user?.isGM && user.id && user.id === activeGM?.id);
}

export function applyDefaultTokenVision(tokenData = {}) {
  return {
    ...tokenData,
    sight: {
      ...(tokenData.sight || {}),
      enabled: true,
    },
  };
}

export async function migrateExistingActorsAndTokens({
  actors = globalThis.game?.actors,
  scenes = globalThis.game?.scenes,
  settings = globalThis.game?.settings,
} = {}) {
  if (!actors || !scenes || !settings) {
    return { migrated: false, actorCount: 0, tokenCount: 0 };
  }

  const migratedVersion = Number(settings.get("sacramento-rpg", TOKEN_VISION_MIGRATION_SETTING) || 0);
  if (migratedVersion >= TOKEN_VISION_MIGRATION_VERSION) {
    return { migrated: false, actorCount: 0, tokenCount: 0 };
  }

  const actorUpdates = [];
  for (const actor of actors.values()) {
    if (actor.prototypeToken?.sight?.enabled !== true) {
      actorUpdates.push(actor.update({
        "prototypeToken.sight.enabled": true,
      }));
    }
  }

  const sceneUpdates = [];
  let tokenCount = 0;
  for (const scene of scenes) {
    const updates = [];
    for (const token of scene.tokens ?? []) {
      if (token.sight?.enabled !== true) {
        updates.push({
          _id: token.id,
          "sight.enabled": true,
        });
      }
    }
    if (updates.length) {
      tokenCount += updates.length;
      sceneUpdates.push(scene.updateEmbeddedDocuments("Token", updates));
    }
  }

  await Promise.all([...actorUpdates, ...sceneUpdates]);
  await settings.set("sacramento-rpg", TOKEN_VISION_MIGRATION_SETTING, TOKEN_VISION_MIGRATION_VERSION);

  return { migrated: true, actorCount: actorUpdates.length, tokenCount };
}
