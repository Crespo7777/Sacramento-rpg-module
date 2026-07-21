
import { bonusValue, renderRollCard } from "../helpers/chat.mjs";
import { fitSheetNameInputs } from "../helpers/sheet-text.mjs";
import { ActorSheetV1 } from "../compat/foundry-v1.mjs";
import { format, localize } from "../helpers/i18n.mjs";

function mountFidelityBonus(systemData, attr) {
  const fid = Number(systemData?.fidelidade ?? 0) || 0;
  const bonus1 = systemData?.fidelidadeBonus1 ?? "potencia";
  const bonus2 = systemData?.fidelidadeBonus2 ?? "resistencia";
  let bonus = 0;
  if (fid >= 2 && bonus1 === attr) bonus += 1;
  if (fid >= 5 && bonus2 === attr) bonus += 1;
  return bonus;
}

export class SacramentoMountSheet extends ActorSheetV1 {

    static get defaultOptions() {
    return foundry.utils.mergeObject(super.defaultOptions, {
      classes: ["sacramento-rpg", "sheet", "actor", "mount", "mount-sheet-v2"],
      template: "systems/sacramento-rpg/templates/actor/mount-sheet.hbs",
      width: 760,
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
    context.vidaCircles = this._buildCircles(systemData.conditions.vida.value, systemData.conditions.vida.max);
    context.dorCircles = this._buildCircles(systemData.conditions.dor?.value ?? 0, systemData.conditions.dor?.max ?? 6);
    const fid = systemData.fidelidade || 0;
    context.fidelidadeBonuses = this._buildFidelidadeBonuses(fid);
    context.fidelidadeRows = [
      { step: 1, label: "SACRAMENTO.MountFidelity1", unlocked: fid >= 1 },
      { step: 2, label: "SACRAMENTO.MountFidelity2", unlocked: fid >= 2 },
      { step: 3, label: "SACRAMENTO.MountFidelity3", unlocked: fid >= 3 },
      { step: 4, label: "SACRAMENTO.MountFidelity4", unlocked: fid >= 4 },
      { step: 5, label: "SACRAMENTO.MountFidelity5", unlocked: fid >= 5 },
    ];
    context.effectivePotencia = this._getEffectiveAttribute("potencia");
    context.effectiveResistencia = this._getEffectiveAttribute("resistencia");
    context.attributePoints = (systemData.potencia.value || 0) + (systemData.resistencia.value || 0);
    context.movementPerAction = 10;
    context.ownerActor = this._getOwnerActor();
    context.ownerDisplay = context.ownerActor?.name || systemData.owner || "";

    return context;
  }

  _buildFidelidadeBonuses(fid) {
    return {
      respondsToName: fid >= 1,
      bonusAttribute1: fid >= 2,
      comesWhenCalled: fid >= 3,
      noDangerousObstaclePenalty: fid >= 4,
      bonusAttribute2: fid >= 5,
    };
  }

  _getEffectiveAttribute(attr) {
    const base = this.actor.system[attr]?.value || 0;
    return base + mountFidelityBonus(this.actor.system, attr);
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
    fitSheetNameInputs(html, ".mount-v2-name input");

    if (!this.isEditable) return;

    const el = html instanceof jQuery ? html[0] : html;

    el.querySelectorAll(".circle-tracker .circle").forEach(c =>
      c.addEventListener("click", this._onCircleClick.bind(this))
    );
    el.querySelectorAll(".roll-mount-test").forEach(c =>
      c.addEventListener("click", this._onRollMountTest.bind(this))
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

  async _onRollMountTest(event) {
    event.preventDefault();
    const attr = event.currentTarget.dataset.attr || "potencia";
    const ownerActor = this._getOwnerActor();
    const montariaAnt = ownerActor?.system.antecedentes?.montaria?.value ?? 0;
    const mountAttr = this._getEffectiveAttribute(attr);
    const bonus = montariaAnt + mountAttr;
    const na = 6;

    const roll = new Roll("1d6 + @bonus", { bonus });
    await roll.evaluate();

    const d6 = roll.dice[0].results[0].result;
    const success = roll.total >= na;
    const label = localize(attr === "potencia" ? "MountPotencia" : "MountResistencia");

    const chatData = {
      speaker: ChatMessage.getSpeaker({ actor: this.actor }),
      flavor: format("TestOf", { name: label }),
      content: renderRollCard({
        title: label,
        subtitle: format("TestMountNamed", { name: this.actor.name }),
        total: roll.total,
        breakdown: [
          { label: "d6", value: d6 },
          { label: localize("Mount"), value: bonusValue(montariaAnt) },
          { label, value: bonusValue(mountAttr) },
        ],
        verdict: localize(success ? "Success" : "Failure"),
        success,
        details: [{ label: "NA", value: na }],
      }),
    };

    await roll.toMessage(chatData);
  }

  _getOwnerActor() {
    const ownerId = this.actor.system.owner;
    if (!ownerId) return null;
    return game.actors.get(ownerId) || game.actors.find(a => a.name === ownerId) || null;
  }
}
