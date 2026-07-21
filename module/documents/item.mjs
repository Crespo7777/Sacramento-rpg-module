
import { bonusValue, damageActionFlags, getTargetData, renderRollCard } from "../helpers/chat.mjs";
import { format, localize } from "../helpers/i18n.mjs";

function escapeHTML(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function renderInfoRows(details = []) {
  const rows = details.filter(detail => detail.value !== undefined && detail.value !== null && detail.value !== "");
  if (!rows.length) return "";

  return `
    <div class="sr-item-info-grid">
      ${rows.map(detail => `
        <div class="sr-item-info-row">
          <span>${escapeHTML(detail.label)}</span>
          <strong>${escapeHTML(detail.value)}</strong>
        </div>
      `).join("")}
    </div>
  `;
}

function renderItemInfoCard({ item, subtitle = "", description = "", details = [], state = "" } = {}) {
  const img = item?.img ? escapeHTML(item.img) : "icons/svg/item-bag.svg";
  return `
    <div class="sacramento-item-card ${escapeHTML(state)}">
      <div class="sr-item-card-head">
        <img class="sr-item-card-art" src="${img}" alt="${escapeHTML(item?.name || "")}" />
        <div class="sr-item-card-title-block">
          ${subtitle ? `<span class="sr-item-card-kicker">${escapeHTML(subtitle)}</span>` : ""}
          <h3>${escapeHTML(item?.name || "")}</h3>
        </div>
      </div>
      ${renderInfoRows(details)}
      ${description ? `<div class="sr-item-card-description">${description}</div>` : ""}
    </div>
  `;
}

function itemTypeLabel(item) {
  const key = `SACRAMENTO.ItemType${item.type}`;
  return game.i18n?.localize?.(key) ?? item.type;
}

export class SacramentoItem extends Item {

    prepareData() {
    super.prepareData();
  }

    async roll(options = {}) {
    const itemData = this.system;
    const actor = this.actor;
    if (!actor) return null;

    switch (this.type) {
      case "weapon":
        return this._rollWeaponAttack(options);
      case "consumable":
        return this._useConsumable(options);
      default:
        return this._showItemCard();
    }
  }

    async _rollWeaponAttack(options = {}) {
    const actor = this.actor;
    const itemData = this.system;
    const isNPC = actor.type === "npc";
    const bonus = isNPC ? (actor.system.ndc ?? 1) : (actor.system.antecedentes?.violencia?.value ?? 0);
    const bonusLabel = isNPC ? localize("NdC") : localize("Violencia");
    if (itemData.weaponType === "firearm" && itemData.ammoCurrent <= 0) {
      ui.notifications.warn(game.i18n.localize("SACRAMENTO.NoAmmo"));
      return null;
    }

    const roll = new Roll("1d6 + @bonus", { bonus });
    await roll.evaluate();

    const d6 = roll.dice[0].results[0].result;
    const autoFail = d6 === 1;
    let ammoAfter = itemData.ammoCurrent;
    if (itemData.weaponType === "firearm") {
      ammoAfter = Math.max(0, itemData.ammoCurrent - 1);
      await this.update({ "system.ammoCurrent": ammoAfter });
    }

    const damageLabel = localize(itemData.damageType === "vida" ? "Vida" : "Dor");
    const target = getTargetData();
    let verdict = "";
    let success = null;
    if (autoFail) {
      success = false;
      verdict = localize("AutoFailure");
    } else if (target) {
      success = roll.total >= target.defense;
      verdict = format(success ? "HitDefense" : "MissDefense", { defense: target.defense });
    }

    const details = [
      { label: localize("Damage"), value: `${itemData.damage} ${damageLabel}` },
    ];
    if (itemData.weaponType === "firearm") {
      details.push({ label: localize("AmmoCurrent"), value: `${ammoAfter}/${itemData.ammoMax}` });
    }
    if (target) {
      details.unshift({ label: localize("Target"), value: target.name });
    }

    const actions = success === true && target?.uuid ? [{
      id: `damage-${this.id}-${Date.now()}`,
      type: "damage",
      className: "sr-apply-damage",
      label: format("ApplyDamage", { damage: itemData.damage, type: damageLabel }),
      targetUuid: target.uuid,
      targetName: target.name,
      damage: itemData.damage,
      damageType: itemData.damageType,
      sourceType: itemData.weaponType,
    }] : [];
    const chatData = {
      speaker: ChatMessage.getSpeaker({ actor }),
      flags: damageActionFlags(actions),
      flavor: format(target ? "AttackTargetFlavor" : "PrepareAttackFlavor", {
        actor: actor.name,
        target: target?.name,
        attack: this.name,
      }),
      content: renderRollCard({
        title: this.name,
        subtitle: format(target ? "ActorToTarget" : "ActorWithoutTarget", {
          actor: actor.name,
          target: target?.name,
        }),
        total: roll.total,
        breakdown: [
          { label: "d6", value: d6 },
          { label: bonusLabel, value: bonusValue(bonus) },
        ],
        verdict,
        success,
        details,
        actions,
        extraClass: "weapon-roll",
      }),
    };

    await roll.toMessage(chatData);
    return roll;
  }

    async _useConsumable(options = {}) {
    const itemData = this.system;
    if (itemData.uses.value <= 0) {
      ui.notifications.warn(game.i18n.localize("SACRAMENTO.NoUses"));
      return null;
    }

    await this.update({ "system.uses.value": itemData.uses.value - 1 });

    const chatData = {
      speaker: ChatMessage.getSpeaker({ actor: this.actor }),
      content: renderItemInfoCard({
        item: this,
        subtitle: localize("ConsumableUsed"),
        description: itemData.effect || itemData.description || "",
        details: [
          { label: localize("RemainingUses"), value: `${itemData.uses.value - 1}/${itemData.uses.max}` },
          { label: localize("Quantity"), value: itemData.quantity },
          { label: localize("Space"), value: itemData.space },
        ],
        state: "consumable-roll",
      }),
    };

    await ChatMessage.create(chatData);
  }

    async _showItemCard() {
    const itemData = this.system;
    const details = [];

    if (this.type === "armor") {
      details.push(
        { label: localize("Reduction"), value: itemData.reduction },
        { label: localize("Limit"), value: itemData.limit },
        { label: localize("PenaltyMovementShort"), value: itemData.penaltyMovement },
        { label: localize("PenaltyActionsShort"), value: itemData.penaltyActions },
      );
    } else if (this.type === "gear") {
      details.push(
        { label: localize("Price"), value: itemData.price },
        { label: localize("Space"), value: itemData.space },
        { label: localize("Quantity"), value: itemData.quantity },
      );
    } else if (this.type === "skill") {
      details.push(
        { label: localize("Type"), value: localize(itemData.skillType === "combat" ? "SkillCombat" : "SkillProfession") },
        { label: localize("Price"), value: itemData.price },
      );
    } else if (this.type === "signcard") {
      details.push(
        { label: localize("Source"), value: itemData.source },
        { label: localize("State"), value: localize(itemData.used ? "UsedState" : "AvailableState") },
        { label: localize("Price"), value: itemData.price },
      );
    }

    const chatData = {
      speaker: ChatMessage.getSpeaker({ actor: this.actor }),
      content: renderItemInfoCard({
        item: this,
        subtitle: itemTypeLabel(this),
        description: itemData.description || itemData.effect || "",
        details,
      }),
    };
    await ChatMessage.create(chatData);
  }
}
