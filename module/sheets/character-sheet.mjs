import { fitSheetNameInputs } from "../helpers/sheet-text.mjs";
import { ActorSheetV1, DialogV1 } from "../compat/foundry-v1.mjs";
import { format } from "../helpers/i18n.mjs";
import { escapeHTML } from "../helpers/chat.mjs";

export class SacramentoCharacterSheet extends ActorSheetV1 {

  static get defaultOptions() {
    return foundry.utils.mergeObject(super.defaultOptions, {
      classes: ["sacramento-rpg", "sheet", "actor", "character"],
      template: "systems/sacramento-rpg/templates/actor/character-sheet.hbs",
      width: 720,
      height: 800,
      tabs: [
        { navSelector: ".sheet-tabs", contentSelector: ".sheet-body", initial: "principal" },
      ],
      dragDrop: [{ dragSelector: ".item-list .item", dropSelector: null }],
    });
  }

  async getData(options) {
    const context = await super.getData(options);

    const systemData = this.actor.system;

    context.actor = this.actor;
    context.system = systemData;
    context.config = CONFIG.SACRAMENTO;

    const items = Array.from(this.actor.items.values());
    context.weapons = items.filter(i => i.type === "weapon");
    context.armors = items.filter(i => i.type === "armor");
    context.gear = items.filter(i => i.type === "gear");
    context.consumables = items.filter(i => i.type === "consumable");
    context.skills = items.filter(i => i.type === "skill");
    context.signcards = items.filter(i => i.type === "signcard");

    context.combatSkills = context.skills.filter(s => s.system.skillType === "combat");
    context.professionSkills = context.skills.filter(s => s.system.skillType === "profession");

    context.equippedWeapons = context.weapons.filter(i => i.system.equipped);
    context.equippedArmors = context.armors.filter(i => i.system.equipped);

    context.vidaCircles = this._buildCircles(systemData.conditions.vida.value, systemData.conditions.vida.max);
    context.dorCircles = this._buildCircles(systemData.conditions.dor.value, systemData.conditions.dor.max);

    if (systemData.mount) {
      context.mountVidaCircles = this._buildCircles(systemData.mount.vida.value, systemData.mount.vida.max);
      context.mountDorCircles = this._buildCircles(systemData.mount.dor.value, systemData.mount.dor.max);
    }

    context.totalAttributePts = 4;
    context.spentAttributePts = Object.values(systemData.attributes).reduce((s, a) => s + (a.value || 0), 0);
    context.totalAntecedentePts = 4 + (systemData.attributes.intelecto.value || 0);
    context.spentAntecedentePts = systemData._spentAntecedentePts || 0;

    context.redemptionSteps = [
      systemData.redemption.step1,
      systemData.redemption.step2,
      systemData.redemption.step3,
      systemData.redemption.step4,
      systemData.redemption.step5,
      systemData.redemption.step6,
    ];

    return context;
  }

  _getHeaderButtons() {
    let buttons = super._getHeaderButtons();
    if (this.actor.isOwner) {
      buttons.unshift({
        label: game.i18n.localize("SACRAMENTO.DeathTest"),
        class: "roll-death",
        icon: "fas fa-skull-crossbones",
        onclick: ev => this._onRollDeath(ev)
      });
      buttons.unshift({
        label: game.i18n.localize("SACRAMENTO.Rest"),
        class: "apply-rest",
        icon: "fas fa-bed",
        onclick: ev => this._onApplyRest(ev)
      });
    }
    return buttons;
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

    fitSheetNameInputs(html, ".charname input");

    if (!this.isEditable) return;

    const el = html instanceof jQuery ? html[0] : html;

    el.querySelectorAll(".circle-tracker .circle").forEach(c =>
      c.addEventListener("click", this._onCircleClick.bind(this))
    );

    el.querySelectorAll(".rollable-antecedente").forEach(c =>
      c.addEventListener("click", this._onRollAntecedente.bind(this))
    );

    el.querySelectorAll(".rollable-attribute").forEach(c =>
      c.addEventListener("click", this._onRollAttribute.bind(this))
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
    el.querySelectorAll(".mount-roll").forEach(c =>
      c.addEventListener("click", this._onMountRoll.bind(this))
    );

    el.querySelectorAll(".signcard-used-toggle").forEach(c =>
      c.addEventListener("change", this._onSignCardToggle.bind(this))
    );

    el.querySelectorAll(".band-add-accommodation").forEach(c =>
      c.addEventListener("click", this._onAddAccommodation.bind(this))
    );
    el.querySelectorAll(".band-delete-accommodation").forEach(c =>
      c.addEventListener("click", this._onDeleteAccommodation.bind(this))
    );
    el.querySelectorAll(".band-add-crime").forEach(c =>
      c.addEventListener("click", this._onAddCrime.bind(this))
    );
    el.querySelectorAll(".band-delete-crime").forEach(c =>
      c.addEventListener("click", this._onDeleteCrime.bind(this))
    );
    el.querySelectorAll(".band-add-consequence").forEach(c =>
      c.addEventListener("click", this._onAddConsequence.bind(this))
    );
    el.querySelectorAll(".band-delete-consequence").forEach(c =>
      c.addEventListener("click", this._onDeleteConsequence.bind(this))
    );
  }

  async _onCircleClick(event) {
    event.preventDefault();
    const target = event.currentTarget;
    const field = target.dataset.field;
    const index = parseInt(target.dataset.index);
    const currentValue = foundry.utils.getProperty(this.actor, field);

    let newValue;
    if (index < currentValue) {
      newValue = index;
    } else {
      newValue = index + 1;
    }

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

  async _onRollAntecedente(event) {
    event.preventDefault();
    const key = event.currentTarget.dataset.antecedente;
    await this.actor.rollAntecedente(key);
  }

  async _onRollAttribute(event) {
    event.preventDefault();
    const key = event.currentTarget.dataset.attribute;
    await this.actor.rollAttribute(key);
  }

  async _onRollDeath(event) {
    event.preventDefault();
    await this.actor.rollDeath();
  }

  async _onApplyRest(event) {
    event.preventDefault();

    const content = `
      <form class="sacramento-rest-form">
        <p>${game.i18n.localize("SACRAMENTO.RestRuleHint")}</p>
        <div class="form-group">
          <label>${game.i18n.localize("SACRAMENTO.RestType")}</label>
          <select name="restType">
            <option value="normal">${game.i18n.localize("SACRAMENTO.RestNormal")}</option>
            <option value="medical">${game.i18n.localize("SACRAMENTO.RestMedical")}</option>
            <option value="failed">${game.i18n.localize("SACRAMENTO.RestRiskyFailed")}</option>
          </select>
        </div>
        <div class="form-group">
          <label><input type="checkbox" name="riskySuccess" /> ${game.i18n.localize("SACRAMENTO.RestRiskySuccess")}</label>
        </div>
        <div class="form-group">
          <label>${game.i18n.localize("SACRAMENTO.RestUnguentCount")}</label>
          <input type="number" name="unguentCount" value="0" min="0" step="1" />
        </div>
        <hr />
        <div class="form-group">
          <label><input type="checkbox" name="clearMountDor" /> ${game.i18n.localize("SACRAMENTO.RestClearMountDor")}</label>
        </div>
        <div class="form-group">
          <label>${game.i18n.localize("SACRAMENTO.RestMountHeal")}</label>
          <input type="number" name="mountVidaRecovery" value="0" min="0" step="1" />
          <p class="notes">${game.i18n.localize("SACRAMENTO.RestMountHealHint")}</p>
        </div>
      </form>
    `;

    new DialogV1({
      title: game.i18n.localize("SACRAMENTO.Rest"),
      content,
      buttons: {
        apply: {
          icon: '<i class="fas fa-bed"></i>',
          label: game.i18n.localize("SACRAMENTO.RestApply"),
          callback: async html => {
            const root = html instanceof jQuery ? html[0] : html;
            const form = root.querySelector(".sacramento-rest-form");
            const data = new FormData(form);
            const restType = data.get("restType");
            const unguentCount = Number(data.get("unguentCount") || 0);
            const mountVidaRecovery = Number(data.get("mountVidaRecovery") || 0);

            let vidaRecovery = restType === "medical" ? 3 : restType === "failed" ? 0 : 2;
            if (restType !== "failed") {
              if (data.has("riskySuccess")) vidaRecovery += 2;
              vidaRecovery += Math.max(0, unguentCount);
            }

            await this.actor.applyRest({
              vidaRecovery,
              clearDor: true,
              clearMountDor: data.has("clearMountDor"),
              mountVidaRecovery,
            });
          },
        },
      },
      default: "apply",
    }).render(true);
  }

  async _onItemCreate(event) {
    event.preventDefault();
    const type = event.currentTarget.dataset.type || "gear";
    const typeLabel = game.i18n.localize(`SACRAMENTO.ItemType${type}`);
    const itemData = {
      name: game.i18n.format("SACRAMENTO.NewItem", { type: typeLabel }),
      type: type,
      system: {},
    };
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
    if (item) {
      await item.update({ "system.equipped": !item.system.equipped });
    }
  }

  async _onItemRoll(event) {
    event.preventDefault();
    const li = event.currentTarget.closest(".item");
    const item = this.actor.items.get(li.dataset.itemId);
    if (item) await item.roll();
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

  async _onMountRoll(event) {
    event.preventDefault();
    const attr = event.currentTarget.dataset.attr;
    return this.actor.rollMontaria(attr);
  }

  async _onSignCardToggle(event) {
    event.preventDefault();
    const checkbox = event.currentTarget;
    const itemId = checkbox.dataset.itemId;
    const item = this.actor.items.get(itemId);
    if (item) {
      await item.update({ "system.used": checkbox.checked });
    }
  }

  async _onAddAccommodation(event) {
    event.preventDefault();
    const accommodations = (this.actor.system.band.accommodations || []).map(entry => ({ ...entry }));
    accommodations.push({ type: "descanso", npc: "", bonusLevel: 0 });
    await this.actor.update({ "system.band.accommodations": accommodations });
  }

  async _onDeleteAccommodation(event) {
    event.preventDefault();
    const index = parseInt(event.currentTarget.dataset.index);
    const accommodations = (this.actor.system.band.accommodations || []).map(entry => ({ ...entry }));
    accommodations.splice(index, 1);
    await this.actor.update({ "system.band.accommodations": accommodations });
  }

  async _onAddCrime(event) {
    event.preventDefault();
    const crimes = (this.actor.system.bounty.crimes || []).map(entry => ({ ...entry }));
    crimes.push({ name: "", value: 0 });
    await this.actor.update({ "system.bounty.crimes": crimes });
    await this._recalcBounty();
  }

  async _onDeleteCrime(event) {
    event.preventDefault();
    const index = parseInt(event.currentTarget.dataset.index);
    const crimes = (this.actor.system.bounty.crimes || []).map(entry => ({ ...entry }));
    crimes.splice(index, 1);
    await this.actor.update({ "system.bounty.crimes": crimes });
    await this._recalcBounty();
  }

  async _onAddConsequence(event) {
    event.preventDefault();
    const consequences = [...(this.actor.system.permanentConsequences || [])];
    consequences.push("");
    await this.actor.update({ "system.permanentConsequences": consequences });
  }

  async _onDeleteConsequence(event) {
    event.preventDefault();
    const index = parseInt(event.currentTarget.dataset.index);
    const consequences = [...(this.actor.system.permanentConsequences || [])];
    consequences.splice(index, 1);
    await this.actor.update({ "system.permanentConsequences": consequences });
  }

  async _recalcBounty() {
    const crimes = this.actor.system.bounty.crimes || [];
    const total = crimes.reduce((sum, c) => sum + (c.value || 0), 0);
    await this.actor.update({ "system.bounty.value": total });
  }
}
