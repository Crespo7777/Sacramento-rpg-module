
import { format, localize } from "./i18n.mjs";

export function escapeHTML(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function renderBreakdown(parts = []) {
  if (!parts.length) return "";
  return `
    <div class="sr-breakdown">
      ${parts.map(part => `
        <span class="sr-breakdown-chip">
          <span class="sr-breakdown-label">${escapeHTML(part.label)}</span>
          <strong>${escapeHTML(part.value)}</strong>
        </span>
      `).join("")}
    </div>
  `;
}

function renderDetails(details = []) {
  if (!details.length) return "";
  return `
    <div class="sr-details">
      ${details.map(detail => `
        <div class="sr-detail">
          <span>${escapeHTML(detail.label)}</span>
          <strong>${escapeHTML(detail.value)}</strong>
        </div>
      `).join("")}
    </div>
  `;
}

function renderActions(actions = []) {
  if (!actions.length) return "";
  return `
    <div class="sr-actions">
      ${actions.map(action => `
        <button type="button"
          class="sr-chat-action ${escapeHTML(action.className || "")}"
          data-action-id="${escapeHTML(action.id || "primary")}"
          data-action-type="${escapeHTML(action.type || "")}"
          data-target-uuid="${escapeHTML(action.targetUuid || "")}"
          data-target-name="${escapeHTML(action.targetName || "")}"
          data-damage="${escapeHTML(action.damage ?? "")}"
          data-damage-type="${escapeHTML(action.damageType || "")}"
          data-source-type="${escapeHTML(action.sourceType || "")}">
          ${escapeHTML(action.label || localize("Apply"))}
        </button>
      `).join("")}
    </div>
  `;
}

const PACKAGE_ID = "sacramento-rpg";
const pendingDamageActions = new Set();
const DAMAGE_ACTION_ID_PATTERN = /^[A-Za-z0-9_-]{1,100}$/;

export function damageActionFlags(actions = []) {
  const damageActions = Object.fromEntries(actions
    .filter(action => action?.type === "damage" && DAMAGE_ACTION_ID_PATTERN.test(action.id))
    .map(action => [action.id, {
      id: action.id,
      type: "damage",
      targetUuid: action.targetUuid || "",
      targetName: action.targetName || "",
      damage: Math.max(0, Math.floor(Number(action.damage) || 0)),
      damageType: action.damageType || "",
      sourceType: action.sourceType || "",
    }]));

  return { [PACKAGE_ID]: { damageActions } };
}

export function selectDamageExecutor({ message, targetActor, activeGM }) {
  const author = message?.author;
  const canExecute = user => Boolean(
    user?.active
    && message?.canUserModify?.(user, "update")
    && targetActor?.canUserModify?.(user, "update")
  );

  if (canExecute(author)) return author;
  if (canExecute(activeGM)) return activeGM;
  return null;
}

export function damageStateUpdate(actionId, state) {
  if (!DAMAGE_ACTION_ID_PATTERN.test(actionId)) throw new Error("Invalid damage action ID");
  return { [`flags.${PACKAGE_ID}.appliedDamage.${actionId}`]: state };
}

export function renderRollCard({
  title,
  subtitle = "",
  total,
  breakdown = [],
  verdict = "",
  success = null,
  details = [],
  actions = [],
  extraClass = "",
} = {}) {
  const stateClass = success === true ? "success" : success === false ? "failure" : "";
  const verdictHtml = verdict
    ? `<span class="roll-verdict ${stateClass}">${escapeHTML(verdict)}</span>`
    : "";

  return `
    <div class="sacramento-roll sr-chat-card ${escapeHTML(extraClass)}">
      <div class="sr-card-head">
        ${subtitle ? `<span class="sr-card-kicker">${escapeHTML(subtitle)}</span>` : ""}
        <strong class="sr-card-title">${escapeHTML(title)}</strong>
      </div>
      <div class="roll-result ${stateClass}">
        <span class="dice-result">${escapeHTML(total)}</span>
        ${renderBreakdown(breakdown)}
        ${verdictHtml}
      </div>
      ${renderDetails(details)}
      ${renderActions(actions)}
    </div>
  `;
}

export function renderDorOverflowCard({ actorName = "", total, effect, vidaAfter } = {}) {
  return renderRollCard({
    title: localize("DorOverflow"),
    subtitle: actorName,
    total,
    verdict: localize("PainLimitVerdict"),
    details: [
      { label: localize("Effect"), value: effect },
      { label: localize("LifeRemaining"), value: vidaAfter },
    ],
    extraClass: "dor-overflow sr-compact-card",
  });
}

export function bonusValue(value) {
  const n = Number(value || 0);
  return n === 0 ? "nenhum" : `+${n}`;
}

export function getTargetData() {
  const target = Array.from(game.user.targets)[0] ?? null;
  if (!target) return null;
  return {
    token: target,
    actor: target.actor,
    name: target.actor?.name || target.name,
    uuid: target.document?.uuid || target.actor?.uuid || "",
    defense: target.actor?.system?.conditions?.defesa?.value ?? 5,
  };
}

export function registerChatCardListeners() {
  Hooks.on("renderChatMessageHTML", (message, html) => {
    const root = html instanceof HTMLElement ? html : html?.[0];
    if (!root?.querySelectorAll) return;

    const applied = message.getFlag(PACKAGE_ID, "appliedDamage") ?? {};
    root.querySelectorAll(".sr-chat-action[data-action-type='damage']").forEach(button => {
      const actionId = button.dataset.actionId || "primary";
      if (applied[actionId]) {
        setDamageButtonState(button, applied[actionId]);
      }
      button.addEventListener("click", event => handleDamageAction(event, message));
    });
  });
}

export async function handleDamageAction(event, message) {
  event.preventDefault();
  const button = event.currentTarget;
  const actionId = button.dataset.actionId || "primary";
  if (!DAMAGE_ACTION_ID_PATTERN.test(actionId)) {
    ui.notifications.warn(localize("InvalidDamageCard"));
    return;
  }
  const lockId = `${message.id}:${actionId}`;
  const applied = message.getFlag(PACKAGE_ID, "appliedDamage") ?? {};
  if (applied[actionId]) {
    ui.notifications.info(localize("DamageAlreadyApplied"));
    return;
  }
  if (pendingDamageActions.has(lockId)) return;

  const action = getDamageAction(message, button, actionId);
  const damage = Math.max(0, Math.floor(Number(action.damage) || 0));
  const damageType = action.damageType;
  if (!damage || !["vida", "dor"].includes(damageType) || !action.targetUuid) {
    ui.notifications.warn(localize("InvalidDamageCard"));
    return;
  }

  const targetActor = await resolveTargetActor(action.targetUuid);
  if (!targetActor) {
    ui.notifications.warn(localize("DamageTargetMissing"));
    return;
  }

  const executor = selectDamageExecutor({
    message,
    targetActor,
    activeGM: game.users.activeGM,
  });
  if (!executor || executor.id !== game.user.id) {
    ui.notifications.warn(localize("DamageExecutorOnly"));
    return;
  }
  if (typeof targetActor.applyManualDamage !== "function") {
    ui.notifications.warn(format("TargetRejectsDamage", { name: targetActor.name }));
    return;
  }

  pendingDamageActions.add(lockId);
  button.disabled = true;
  const claimId = foundry.utils.randomID();
  const claim = {
    state: "processing",
    claimId,
    targetUuid: action.targetUuid,
    targetName: targetActor.name,
    damage,
    damageType,
    sourceType: action.sourceType || "",
    appliedBy: game.user.id,
    claimedAt: Date.now(),
  };
  let summary = null;

  try {
    await updateDamageState(message, actionId, claim);
    const persistedClaim = message.getFlag(PACKAGE_ID, "appliedDamage")?.[actionId];
    if (persistedClaim?.claimId !== claimId) return;

    const before = getConditionValue(targetActor, damageType);
    const result = typeof targetActor.applyCombatDamage === "function"
      ? await targetActor.applyCombatDamage(damage, damageType, { sourceType: action.sourceType || "" })
      : await applyLegacyDamage(targetActor, damage, damageType, before);
    const after = result.after ?? getConditionValue(targetActor, damageType);
    const finalDamage = result.finalDamage ?? damage;
    const completed = {
      ...claim,
      state: "applied",
      before,
      after,
      finalDamage,
      protectionReduction: result.protectionReduction ?? 0,
      protectionName: result.protectionName ?? "",
      appliedAt: Date.now(),
    };
    await updateDamageState(message, actionId, completed);
    setDamageButtonState(button, completed);
    summary = { before, after, finalDamage, result };
  } catch (error) {
    const latest = message.getFlag(PACKAGE_ID, "appliedDamage") ?? applied;
    const failed = { ...claim, state: "failed", failedAt: Date.now() };
    if (latest[actionId]?.claimId === claimId) {
      await updateDamageState(message, actionId, failed).catch(() => {});
    }
    setDamageButtonState(button, failed);
    console.error(`${PACKAGE_ID} | Falha ao aplicar dano`, error);
    ui.notifications.error(localize("DamageFailedBlocked"));
  } finally {
    pendingDamageActions.delete(lockId);
  }

  if (!summary) return;
  try {
    const damageLabel = localize(damageType === "vida" ? "Vida" : "Dor");
    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor: targetActor }),
      content: renderRollCard({
        title: localize("DamageApplied"),
        subtitle: targetActor.name,
        total: summary.finalDamage,
        verdict: summary.finalDamage > 0
          ? localize(damageType === "vida" ? "LifeReduced" : "PainMarked")
          : localize("ProtectionAbsorbed"),
        details: buildDamageAppliedDetails({
          damageLabel,
          damage,
          finalDamage: summary.finalDamage,
          before: summary.before,
          after: summary.after,
          result: summary.result,
        }),
        extraClass: "damage-apply-card sr-compact-card",
      }),
    });

    for (const overflow of summary.result.overflows ?? []) {
      await ChatMessage.create({
        speaker: ChatMessage.getSpeaker({ actor: targetActor }),
        flavor: game.i18n.localize("SACRAMENTO.DorOverflow"),
        content: renderDorOverflowCard({
          actorName: targetActor.name,
          total: overflow.total,
          effect: overflow.effect,
          vidaAfter: overflow.vidaAfter,
        }),
      });
    }
  } catch (error) {
    console.error(`${PACKAGE_ID} | Dano aplicado, mas falhou ao criar o resumo no chat`, error);
    ui.notifications.warn(localize("DamageSummaryFailed"));
  }
}

function getDamageAction(message, button, actionId) {
  const stored = message.getFlag(PACKAGE_ID, "damageActions")?.[actionId];
  if (stored) return stored;
  return {
    id: actionId,
    type: button.dataset.actionType,
    targetUuid: button.dataset.targetUuid,
    targetName: button.dataset.targetName,
    damage: button.dataset.damage,
    damageType: button.dataset.damageType,
    sourceType: button.dataset.sourceType,
  };
}

async function updateDamageState(message, actionId, state) {
  await message.update(damageStateUpdate(actionId, state));
}

function setDamageButtonState(button, state) {
  button.disabled = true;
  button.classList.add(state?.state === "applied" || !state?.state ? "applied" : state.state);
  button.textContent = state?.state === "failed"
    ? localize("DamageBlocked")
    : state?.state === "processing" ? localize("ApplyingDamage") : localize("DamageApplied");
}

function buildDamageAppliedDetails({ damageLabel, damage, finalDamage, before, after, result }) {
  const details = [];
  if (damage !== finalDamage) {
    details.push({ label: localize("Damage"), value: `${damage} → ${finalDamage}` });
  }
  if (result.protectionName) {
    details.push({
      label: localize("Protection"),
      value: format("ProtectionDetail", {
        reduction: result.protectionReduction,
        before: result.protectionLimitBefore,
        after: result.protectionLimitAfter,
        broken: result.protectionBroken ? localize("ProtectionBroken") : "",
      }),
    });
  }
  details.push({ label: damageLabel, value: `${before} → ${after}` });
  return details;
}

async function applyLegacyDamage(actor, damage, damageType, before) {
  await actor.applyManualDamage(damage, damageType);
  return {
    rawDamage: damage,
    finalDamage: damage,
    protectionReduction: 0,
    before,
    after: getConditionValue(actor, damageType),
  };
}

async function resolveTargetActor(uuid) {
  if (!uuid) return null;
  const document = await fromUuid(uuid);
  if (!document) return null;
  return document.actor ?? document;
}

function getConditionValue(actor, type) {
  return foundry.utils.getProperty(actor, `system.conditions.${type}.value`) ?? 0;
}
