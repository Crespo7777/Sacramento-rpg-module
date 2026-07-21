import { damageActionFlags, escapeHTML, getTargetData, renderRollCard } from "../helpers/chat.mjs";
import { fitSheetNameInputs } from "../helpers/sheet-text.mjs";
import { ActorSheetV1, DialogV1 } from "../compat/foundry-v1.mjs";
import { format, localize } from "../helpers/i18n.mjs";

export class SacramentoNPCSheet extends ActorSheetV1 {

  static get defaultOptions() {
    return foundry.utils.mergeObject(super.defaultOptions, {
      classes: ["sacramento-rpg", "sheet", "actor", "npc"],
      template: "systems/sacramento-rpg/templates/actor/npc-sheet.hbs",
      width: 740,
      height: 720,
      tabs: [],
    });
  }

  async getData(options) {
    const context = await super.getData(options);
    const systemData = this.actor.system;

    context.actor = this.actor;
    context.system = systemData;
    context.config = CONFIG.SACRAMENTO;

    const ndc = systemData.ndc || 1;
    const legacySpecial = systemData.isSpecial && (!systemData.category || systemData.category === "common");
    context.npcCategory = legacySpecial ? "special" : (systemData.category || "common");
    context.isSpecialNPC = this._isSpecialCategory(context.npcCategory);
    context.actionsPerTurn = systemData.actionsPerTurn ?? (context.isSpecialNPC ? ndc + 3 : ndc + 1);

    context.vidaCircles = this._buildCircles(systemData.conditions.vida.value, systemData.conditions.vida.max);
    context.dorCircles = this._buildCircles(systemData.conditions.dor?.value ?? 0, systemData.conditions.dor?.max ?? 6);

    const items = Array.from(this.actor.items.values());
    context.skills = items.filter(i => i.type === "skill");
    context.weapons = items.filter(i => i.type === "weapon");
    context.armors = items.filter(i => i.type === "armor");
    context.expectedSkillCount = this._getExpectedSkillCount(ndc, context.npcCategory, context.skills.length);

    return context;
  }

  _isSpecialCategory(category) {
    return category === "special" || category === "legend";
  }

  _getExpectedSkillCount(ndc, category, actualSkills = 0) {
    if (category === "monster" || category === "legend") return actualSkills;
    if (category !== "special") return 0;
    if (ndc <= 2) return 1;
    if (ndc <= 4) return 2;
    return ndc === 5 ? 4 : 5;
  }

  _buildCircles(current, max) {
    const circles = [];
    for (let i = 0; i < max; i++) {
      circles.push({
        index: i,
        filled: i < current,
      });
    }
    return circles;
  }

  activateListeners(html) {
    super.activateListeners(html);
    fitSheetNameInputs(html, ".npc-name input");

    if (!this.isEditable) return;

    const el = html instanceof jQuery ? html[0] : html;

    el.querySelectorAll(".circle-tracker .circle").forEach(c =>
      c.addEventListener("click", this._onCircleClick.bind(this))
    );
    el.querySelectorAll('[name="system.category"]').forEach(c =>
      c.addEventListener("change", this._onCategoryChange.bind(this))
    );
    el.querySelectorAll(".item-create").forEach(c =>
      c.addEventListener("click", this._onItemCreate.bind(this))
    );
    el.querySelectorAll(".item-edit").forEach(c =>
      c.addEventListener("click", this._onItemEdit.bind(this))
    );
    el.querySelectorAll(".item-delete").forEach(c =>
      c.addEventListener("click", this._onItemDelete.bind(this))
    );
    el.querySelectorAll(".item-equip").forEach(c =>
      c.addEventListener("click", this._onItemEquipToggle.bind(this))
    );
    el.querySelectorAll(".item-reload").forEach(c =>
      c.addEventListener("click", this._onItemReload.bind(this))
    );
    el.querySelectorAll(".item-roll").forEach(c =>
      c.addEventListener("click", this._onItemRoll.bind(this))
    );
    el.querySelectorAll(".roll-npc-attack").forEach(c =>
      c.addEventListener("click", this._onRollAttack.bind(this))
    );
  }

  async _onCircleClick(event) {
    event.preventDefault();
    const target = event.currentTarget;
    const field = target.dataset.field;
    const index = parseInt(target.dataset.index);
    const currentValue = foundry.utils.getProperty(this.actor, field);
    const newValue = index < currentValue ? index : index + 1;

    if (field.endsWith(".dor.value")) {
      const maxPath = field.replace(".value", ".max");
      const maxValue = foundry.utils.getProperty(this.actor, maxPath) ?? 6;
      if (newValue >= maxValue) {
        const vidaPath = field.replace(".dor.value", ".vida.value");
        await this.actor.resolveDorOverflow({ dorPath: field, vidaPath });
        return;
      }
    }

    await this.actor.update({ [field]: newValue });
  }

  async _onCategoryChange(event) {
    const category = event.currentTarget.value;
    await this.actor.update({
      "system.category": category,
      "system.isSpecial": this._isSpecialCategory(category),
    });
  }

  async _onRollAttack(event) {
    event.preventDefault();
    const ndc = this.actor.system.ndc || 1;
    const mainAttack = this.actor.system.mainAttack ?? {};
    const attackName = mainAttack.name || game.i18n.localize("SACRAMENTO.MainAttack");
    const damage = mainAttack.damage ?? 0;
    const damageTypeKey = mainAttack.damageType === "dor" ? "SACRAMENTO.DamageDor" : "SACRAMENTO.DamageVida";
    const damageType = game.i18n.localize(damageTypeKey);
    const roll = new Roll("1d6 + @ndc", { ndc });
    await roll.evaluate();
    const d6 = roll.dice[0].results[0].result;
    const autoFail = d6 === 1;
    const target = getTargetData();
    let verdict = autoFail ? localize("AutoFailure") : "";
    let success = autoFail ? false : null;
    if (!autoFail && target) {
      success = roll.total >= target.defense;
      verdict = format(success ? "HitDefense" : "MissDefense", { defense: target.defense });
    }

    const details = [{ label: localize("Damage"), value: `${damage} ${damageType}` }];
    if (target) details.unshift({ label: localize("Target"), value: target.name });

    const actions = success === true && target?.uuid ? [{
      id: `damage-main-${this.actor.id}-${Date.now()}`,
      type: "damage",
      className: "sr-apply-damage",
      label: format("ApplyDamage", { damage, type: damageType }),
      targetUuid: target.uuid,
      targetName: target.name,
      damage,
      damageType: mainAttack.damageType === "dor" ? "dor" : "vida",
      sourceType: "npc",
    }] : [];
    const chatData = {
      speaker: ChatMessage.getSpeaker({ actor: this.actor }),
      flags: damageActionFlags(actions),
      flavor: format(target ? "AttackTargetFlavor" : "PrepareAttackFlavor", {
        actor: this.actor.name,
        target: target?.name,
        attack: attackName,
      }),
      content: renderRollCard({
        title: attackName,
        subtitle: format(target ? "ActorToTarget" : "ActorWithoutTarget", {
          actor: this.actor.name,
          target: target?.name,
        }),
        total: roll.total,
        breakdown: [
          { label: "d6", value: d6 },
          { label: "NdC", value: `+${ndc}` },
        ],
        verdict,
        success,
        details,
        actions,
      }),
    };
    await roll.toMessage(chatData);
  }

  async _onItemCreate(event) {
    event.preventDefault();
    const type = event.currentTarget.dataset.type || "skill";
    const typeLabel = game.i18n.localize(`SACRAMENTO.ItemType${type}`);
    const itemData = { name: game.i18n.format("SACRAMENTO.NewItem", { type: typeLabel }), type, system: {} };
    return this.actor.createEmbeddedDocuments("Item", [itemData]);
  }

  _onItemEdit(event) {
    event.preventDefault();
    const li = event.currentTarget.closest(".item");
    const item = this.actor.items.get(li.dataset.itemId);
    item?.sheet.render(true);
  }

  async _onItemDelete(event) {
    event.preventDefault();
    const li = event.currentTarget.closest(".item");
    const item = this.actor.items.get(li.dataset.itemId);
    if (!item) return;
    const confirmed = await DialogV1.confirm({
      title: game.i18n.localize("SACRAMENTO.RemoveItem"),
      content: `<p>${game.i18n.format("SACRAMENTO.RemoveItemConfirm", { name: escapeHTML(item.name) })}</p>`,
    });
    if (confirmed) await item.delete();
  }

  async _onItemEquipToggle(event) {
    event.preventDefault();
    const li = event.currentTarget.closest(".item");
    const item = this.actor.items.get(li.dataset.itemId);
    if (item) await item.update({ "system.equipped": !item.system.equipped });
  }

  async _onItemReload(event) {
    event.preventDefault();
    const li = event.currentTarget.closest(".item");
    const item = this.actor.items.get(li.dataset.itemId);
    if (!item || item.type !== "weapon") return;
    const { ammoMax, ammoCurrent, reloadActions } = item.system;
    if (ammoCurrent >= ammoMax) {
      return ui.notifications.info(format("ItemReloadFull", { name: item.name }));
    }
    await item.update({ "system.ammoCurrent": ammoMax });
    ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor: this.actor }),
      content: `<div class="sacramento-roll">${format("ItemReloaded", {
        name: `<strong>${escapeHTML(item.name)}</strong>`,
        current: ammoMax,
        max: ammoMax,
        actions: reloadActions,
      })}</div>`,
    });
  }

  async _onItemRoll(event) {
    event.preventDefault();
    const li = event.currentTarget.closest(".item");
    const item = this.actor.items.get(li.dataset.itemId);
    if (item) await item.roll();
  }
}
