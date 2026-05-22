
function escapeHTML(value) {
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
          ${escapeHTML(action.label || "Aplicar")}
        </button>
      `).join("")}
    </div>
  `;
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
    title: "Dor no limite",
    subtitle: actorName,
    total,
    verdict: "Vida -1, Dor zerada",
    details: [
      { label: "Efeito", value: effect },
      { label: "Vida restante", value: vidaAfter },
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
  Hooks.on("renderChatMessage", (message, html) => {
    const root = html instanceof jQuery ? html[0] : html;
    if (!root?.querySelectorAll) return;

    const applied = message.getFlag("sacramento-rpg", "appliedDamage") ?? {};
    root.querySelectorAll(".sr-chat-action[data-action-type='damage']").forEach(button => {
      const actionId = button.dataset.actionId || "primary";
      if (applied[actionId]) {
        button.disabled = true;
        button.classList.add("applied");
        button.textContent = "Dano aplicado";
      }
      button.addEventListener("click", event => handleDamageAction(event, message));
    });
  });
}

async function handleDamageAction(event, message) {
  event.preventDefault();
  const button = event.currentTarget;
  const actionId = button.dataset.actionId || "primary";
  const applied = message.getFlag("sacramento-rpg", "appliedDamage") ?? {};
  if (applied[actionId]) {
    ui.notifications.info("Este dano ja foi aplicado.");
    return;
  }

  const damage = Math.max(0, Number(button.dataset.damage || 0));
  const damageType = button.dataset.damageType;
  if (!damage || !["vida", "dor"].includes(damageType)) {
    ui.notifications.warn("Dados de dano invalidos no card.");
    return;
  }

  const targetActor = await resolveTargetActor(button.dataset.targetUuid);
  if (!targetActor) {
    ui.notifications.warn("Nao encontrei o alvo deste ataque. O token ainda existe na cena?");
    return;
  }
  if (typeof targetActor.applyManualDamage !== "function") {
    ui.notifications.warn(`${targetActor.name} nao aceita dano do Sacramento.`);
    return;
  }

  const before = getConditionValue(targetActor, damageType);
  const result = typeof targetActor.applyCombatDamage === "function"
    ? await targetActor.applyCombatDamage(damage, damageType, { sourceType: button.dataset.sourceType || "" })
    : await applyLegacyDamage(targetActor, damage, damageType, before);
  const after = result.after ?? getConditionValue(targetActor, damageType);
  const finalDamage = result.finalDamage ?? damage;

  await message.setFlag("sacramento-rpg", "appliedDamage", {
    ...applied,
    [actionId]: {
      targetUuid: button.dataset.targetUuid,
      targetName: targetActor.name,
      damage,
      damageType,
      sourceType: button.dataset.sourceType || "",
      before,
      after,
      finalDamage,
      protectionReduction: result.protectionReduction ?? 0,
      protectionName: result.protectionName ?? "",
      appliedBy: game.user.id,
      appliedAt: Date.now(),
    },
  });

  button.disabled = true;
  button.classList.add("applied");
  button.textContent = "Dano aplicado";

  const damageLabel = damageType === "vida" ? "Vida" : "Dor";
  await ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ actor: targetActor }),
    content: renderRollCard({
      title: "Dano aplicado",
      subtitle: targetActor.name,
      total: finalDamage,
      verdict: finalDamage > 0
        ? (damageType === "vida" ? "Vida reduzida" : "Dor marcada")
        : "Proteção absorveu",
      details: buildDamageAppliedDetails({ damageLabel, damage, finalDamage, before, after, result }),
      extraClass: "damage-apply-card sr-compact-card",
    }),
  });

  for (const overflow of result.overflows ?? []) {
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
}

function buildDamageAppliedDetails({ damageLabel, damage, finalDamage, before, after, result }) {
  const details = [];
  if (damage !== finalDamage) {
    details.push({ label: "Dano", value: `${damage} → ${finalDamage}` });
  }
  if (result.protectionName) {
    details.push({
      label: "Proteção",
      value: `-${result.protectionReduction}; Limite ${result.protectionLimitBefore} → ${result.protectionLimitAfter}${result.protectionBroken ? " (quebrou)" : ""}`,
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
