import assert from "node:assert/strict";
import test from "node:test";

import { damageActionFlags, damageStateUpdate, selectDamageExecutor } from "../module/helpers/chat.mjs";

function user(id, active = true) {
  return { id, active };
}

function modifiableDocument(allowedIds) {
  return {
    canUserModify(candidate, action) {
      assert.equal(action, "update");
      return allowedIds.includes(candidate.id);
    },
  };
}

test("damageActionFlags stores only validated damage action fields", () => {
  const flags = damageActionFlags([{
    id: "damage-1",
    type: "damage",
    className: "ignored",
    label: "ignored",
    targetUuid: "Scene.scene.Token.token",
    targetName: "Alvo",
    damage: 3.9,
    damageType: "vida",
    sourceType: "firearm",
  }, { id: "not-damage", type: "link" }]);

  assert.deepEqual(flags, {
    "sacramento-rpg": {
      damageActions: {
        "damage-1": {
          id: "damage-1",
          type: "damage",
          targetUuid: "Scene.scene.Token.token",
          targetName: "Alvo",
          damage: 3,
          damageType: "vida",
          sourceType: "firearm",
        },
      },
    },
  });
});

test("damage state uses an isolated Document update path", () => {
  const state = { state: "processing", claimId: "claim" };
  assert.deepEqual(damageStateUpdate("damage-1", state), {
    "flags.sacramento-rpg.appliedDamage.damage-1": state,
  });
  assert.throws(() => damageStateUpdate("damage.1", state), /Invalid damage action ID/);
});

test("selectDamageExecutor prefers an active authorized author", () => {
  const author = user("author");
  const gm = user("gm");
  const message = { author, ...modifiableDocument(["author", "gm"]) };
  const targetActor = modifiableDocument(["author", "gm"]);

  assert.equal(selectDamageExecutor({ message, targetActor, activeGM: gm }), author);
});

test("selectDamageExecutor falls back to the active GM", () => {
  const author = user("author", false);
  const gm = user("gm");
  const message = { author, ...modifiableDocument(["author", "gm"]) };
  const targetActor = modifiableDocument(["gm"]);

  assert.equal(selectDamageExecutor({ message, targetActor, activeGM: gm }), gm);
});

test("selectDamageExecutor rejects users without permission on both documents", () => {
  const author = user("author");
  const gm = user("gm");
  const message = { author, ...modifiableDocument(["author", "gm"]) };
  const targetActor = modifiableDocument([]);

  assert.equal(selectDamageExecutor({ message, targetActor, activeGM: gm }), null);
});
