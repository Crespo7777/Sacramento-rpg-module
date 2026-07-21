
import { bonusValue, renderDorOverflowCard, renderRollCard } from "../helpers/chat.mjs";
import { applyDefaultTokenVision } from "../helpers/token-config.mjs";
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

export class SacramentoActor extends Actor {

  async _preCreate(data, options, user) {
    const allowed = await super._preCreate(data, options, user);
    if (allowed === false) return false;

    const defaultToken = applyDefaultTokenVision(this.prototypeToken?.toObject?.() ?? data.prototypeToken ?? {});
    this.prototypeToken.updateSource(defaultToken);
    return true;
  }

    prepareData() {
    super.prepareData();
  }

    prepareDerivedData() {
    super.prepareDerivedData();

    const systemData = this.system;
    const type = this.type;

    if (type === "character") {
      this._prepareCharacterData(systemData);
    } else if (type === "npc") {
      this._prepareNPCData(systemData);
    } else if (type === "mount") {
      this._prepareMountData(systemData);
    }
  }

    _prepareCharacterData(systemData) {
    if (systemData.conditions.vida.value > systemData.conditions.vida.max) {
      systemData.conditions.vida.value = systemData.conditions.vida.max;
    }
    if (systemData.conditions.dor.value > systemData.conditions.dor.max) {
      systemData.conditions.dor.value = systemData.conditions.dor.max;
    }
    if (systemData.mount.vida.value > systemData.mount.vida.max) {
      systemData.mount.vida.value = systemData.mount.vida.max;
    }
    const antes = systemData.antecedentes;
    systemData._spentAntecedentePts = Object.values(antes).reduce((sum, a) => sum + (a.value || 0), 0);
    const xpTable = CONFIG.SACRAMENTO?.xpTable || { 1: 0, 2: 10, 3: 20, 4: 30, 5: 45, 6: 65 };
    let computedLevel = 1;
    for (let lvl = 6; lvl >= 1; lvl--) {
      if (systemData.xp >= xpTable[lvl]) {
        computedLevel = lvl;
        break;
      }
    }
    systemData._computedLevel = computedLevel;
    const inv = systemData.inventory;
    systemData.inventory.totalSpaces = (inv.backpackSpaces || 10) + (inv.mountSpaces || 0) + (inv.wagonSpaces || 0);

    let usedSpaces = 0;
    for (const item of this.items.values()) {
      usedSpaces += (item.system.space || 0) * (item.system.quantity || 1);
    }
    systemData.inventory.usedSpaces = usedSpaces;
    systemData.inventory.freeSpaces = Math.max(0, systemData.inventory.totalSpaces - usedSpaces);
    systemData.mountedMovementPerAction = 10;
  }

    _prepareNPCData(systemData) {
    if (systemData.conditions.vida.value > systemData.conditions.vida.max) {
      systemData.conditions.vida.value = systemData.conditions.vida.max;
    }
    if (systemData.conditions.vida.value < 0) {
      systemData.conditions.vida.value = 0;
    }
    if (systemData.conditions.dor?.value > systemData.conditions.dor?.max) {
      systemData.conditions.dor.value = systemData.conditions.dor.max;
    }
    if (systemData.conditions.dor?.value < 0) {
      systemData.conditions.dor.value = 0;
    }
  }

    _prepareMountData(systemData) {
    if (systemData.conditions.vida.value > systemData.conditions.vida.max) {
      systemData.conditions.vida.value = systemData.conditions.vida.max;
    }
    if (systemData.conditions.vida.value < 0) {
      systemData.conditions.vida.value = 0;
    }
    if (systemData.conditions.dor?.value > systemData.conditions.dor?.max) {
      systemData.conditions.dor.value = systemData.conditions.dor.max;
    }
    if (systemData.conditions.dor?.value < 0) {
      systemData.conditions.dor.value = 0;
    }
    systemData.movementPerAction = 10;
    const fid = systemData.fidelidade || 0;
    systemData.fidelidadeBonusAttribute = 0;
    if (fid >= 2) systemData.fidelidadeBonusAttribute += 1;
    if (fid >= 5) systemData.fidelidadeBonusAttribute += 1;
    systemData.effectivePotencia = (systemData.potencia.value || 0) + mountFidelityBonus(systemData, "potencia");
    systemData.effectiveResistencia = (systemData.resistencia.value || 0) + mountFidelityBonus(systemData, "resistencia");
  }

    getInitiativeFormula() {
    const actor = this;
    if (actor.type === "character") {
      const velocidade = actor.system.attributes.velocidade.value || 0;
      const bonus = actor.system.conditions.iniciativa.value || 0;
      return `1d6 + ${velocidade + bonus}`;
    } else if (actor.type === "npc") {
      return `1d6 + ${actor.system.ndc || 1}`;
    } else if (actor.type === "mount") {
      const potencia = actor.system.potencia.value || 0;
      return `1d6 + ${potencia}`;
    }
    return "1d6";
  }

    _computeLevelFromXP(xp = 0) {
    const xpTable = CONFIG.SACRAMENTO?.xpTable || { 1: 0, 2: 10, 3: 20, 4: 30, 5: 45, 6: 65 };
    for (let lvl = 6; lvl >= 1; lvl--) {
      if (xp >= xpTable[lvl]) return lvl;
    }
    return 1;
  }

    async _onUpdate(data, options, userId) {
    await super._onUpdate(data, options, userId);
    if (userId !== game.user.id) return;
    if (this.type === "character" && foundry.utils.hasProperty(data, "system.xp") && !options.sacramentoLevelSync) {
      const computedLevel = this._computeLevelFromXP(this.system.xp);
      if (this.system.level !== computedLevel) {
        await this.update(
          { "system.level": computedLevel },
          { sacramentoLevelSync: true, prevLevel: this.system.level }
        );
      }
    }
    if (foundry.utils.hasProperty(data, "system.level") && this.type === "character") {
      const newLevel = foundry.utils.getProperty(data, "system.level");
      const oldLevel = options.prevLevel ?? 1;
      if (newLevel > oldLevel) {
        const bonuses = CONFIG.SACRAMENTO.levelBonuses[newLevel];
        if (bonuses) {
          let bonusText = "";
          if (bonuses.vida) {
            const vidaGain = bonuses.vida === true ? Math.max(1, this.system.attributes?.fisico?.value || 0) : bonuses.vida;
            bonusText += `<li>${format("LevelBonusMaxLife", { amount: vidaGain })}</li>`;
          }
          if (bonuses.antecedente) bonusText += `<li>${format("LevelBonusBackground", { amount: bonuses.antecedente })}</li>`;
          if (bonuses.atributo) bonusText += `<li>${format("LevelBonusAttribute", { amount: bonuses.atributo })}</li>`;
          if (bonuses.habilidade) bonusText += `<li>${format("LevelBonusSkill", { amount: bonuses.habilidade })}</li>`;

          ChatMessage.create({
            speaker: ChatMessage.getSpeaker({ actor: this }),
            content: `
              <div class="sacramento-roll level-up">
                <h3>${format("LevelUpTitle", { level: newLevel })}</h3>
                <p>${localize("LevelUpPrompt")}</p>
                <ul>${bonusText}</ul>
              </div>
            `
          });
        }
      }
    }
  }

      
    async rollMontaria(attr = "potencia") {
    const pAnt = this.system.antecedentes?.montaria?.value ?? 0;
    const fid = this.system.mount?.fidelidade || 0;
    const baseAttr = this.system.mount?.[attr]?.value ?? 0;
    const fidelityBonus = mountFidelityBonus(this.system.mount, attr);
    const mAttr = baseAttr + fidelityBonus;
    const bonus = pAnt + mAttr;
    const label = `${localize(attr === "potencia" ? "MountPotencia" : "MountResistencia")} (${localize("Mount")})`;
    const na = 6;

    const roll = new Roll("1d6 + @bonus", { bonus });
    await roll.evaluate();

    const success = roll.total >= na;
    const d6 = roll.dice[0].results[0].result;

    const chatData = {
      speaker: ChatMessage.getSpeaker({ actor: this }),
      flavor: format("RollThreshold", { name: format("TestOf", { name: label }), na }),
      content: renderRollCard({
        title: label,
        subtitle: localize("TestMount"),
        total: roll.total,
        breakdown: [
          { label: "d6", value: d6 },
          { label: localize("Mount"), value: bonusValue(pAnt) },
          { label: localize(attr === "potencia" ? "MountPotencia" : "MountResistencia"), value: bonusValue(mAttr) },
        ],
        verdict: localize(success ? "Success" : "Failure"),
        success,
        details: [{ label: "NA", value: na }],
      }),
    };

    await roll.toMessage(chatData);
    return roll;
  }

    async rollAntecedente(antecedente, options = {}) {
    const bonus = this.system.antecedentes?.[antecedente]?.value ?? 0;
    const label = game.i18n.localize(`SACRAMENTO.Ant${antecedente.charAt(0).toUpperCase() + antecedente.slice(1)}`) || antecedente;
    const na = options.na ?? 6;

    const roll = new Roll("1d6 + @bonus", { bonus });
    await roll.evaluate();

    const success = roll.total >= na;
    const d6 = roll.dice[0].results[0].result;
    const autoFail = antecedente === "violencia" && d6 === 1;

    const chatData = {
      speaker: ChatMessage.getSpeaker({ actor: this }),
      flavor: format("RollThreshold", { name: label, na }),
      content: renderRollCard({
        title: label,
        subtitle: localize("TestBackground"),
        total: roll.total,
        breakdown: [
          { label: "d6", value: d6 },
          { label: localize("Bonus"), value: bonusValue(bonus) },
        ],
        verdict: localize(autoFail ? "AutoFailure" : success ? "Success" : "Failure"),
        success: autoFail ? false : success,
        details: [{ label: "NA", value: na }],
      }),
    };

    await roll.toMessage(chatData);
    return roll;
  }

    async rollAttribute(attribute, options = {}) {
    const bonus = this.system.attributes?.[attribute]?.value ?? 0;
    const label = game.i18n.localize(`SACRAMENTO.Attr${attribute.charAt(0).toUpperCase() + attribute.slice(1)}`) || attribute;
    const na = options.na ?? 6;

    const roll = new Roll("1d6 + @bonus", { bonus });
    await roll.evaluate();

    const success = roll.total >= na;
    const d6 = roll.dice[0].results[0].result;

    const chatData = {
      speaker: ChatMessage.getSpeaker({ actor: this }),
      flavor: format("RollThreshold", { name: format("TestOf", { name: label }), na }),
      content: renderRollCard({
        title: label,
        subtitle: localize("TestAttribute"),
        total: roll.total,
        breakdown: [
          { label: "d6", value: d6 },
          { label: localize("Bonus"), value: bonusValue(bonus) },
        ],
        verdict: localize(success ? "Success" : "Failure"),
        success,
        details: [{ label: "NA", value: na }],
      }),
    };

    await roll.toMessage(chatData);
    return roll;
  }

    async rollDeath() {
    const roll = new Roll("1d6");
    await roll.evaluate();
    const d6 = roll.dice[0].results[0].result;
    const survived = d6 === 1 || d6 === 6;

    const chatData = {
      speaker: ChatMessage.getSpeaker({ actor: this }),
      flavor: localize("DeathTest"),
      content: renderRollCard({
        title: localize("DeathTest"),
        subtitle: localize("SurvivesOn"),
        total: d6,
        verdict: localize(survived ? "Survived" : "Died"),
        success: survived,
        extraClass: "death-roll",
      }),
    };

    await roll.toMessage(chatData);
    return roll;
  }

    async applyCombatDamage(amount, type, { sourceType = "" } = {}) {
    const rawDamage = Math.max(0, Math.floor(Number(amount) || 0));
    const before = foundry.utils.getProperty(this, `system.conditions.${type}.value`) ?? 0;

    if (rawDamage === 0) {
      return { rawDamage, finalDamage: 0, before, after: before, protectionReduction: 0 };
    }

    if (type !== "vida" && type !== "dor") {
      ui.notifications.warn(localize("InvalidDamageType"));
      return { rawDamage, finalDamage: 0, before, after: before, protectionReduction: 0 };
    }

    const protection = await this._consumeProtection(rawDamage, sourceType);
    const finalDamage = Math.max(0, rawDamage - protection.reduction);

    const damageResult = finalDamage > 0
      ? await this.applyManualDamage(finalDamage, type, { createOverflowChat: false })
      : { overflows: [] };

    const after = foundry.utils.getProperty(this, `system.conditions.${type}.value`) ?? before;

    return {
      rawDamage,
      finalDamage,
      before,
      after,
      protectionReduction: protection.reduction,
      protectionName: protection.name,
      protectionLimitBefore: protection.limitBefore,
      protectionLimitAfter: protection.limitAfter,
      protectionBroken: protection.broken,
      sourceType,
      overflows: damageResult?.overflows ?? [],
    };
  }

  async _consumeProtection(rawDamage, sourceType = "") {
    const empty = {
      name: "",
      reduction: 0,
      limitBefore: "",
      limitAfter: "",
      broken: false,
    };

    if (!this._sourceUsesProtection(sourceType)) return empty;

    const protections = Array.from(this.items.values())
      .filter(item =>
        item.type === "armor"
        && item.system?.equipped
        && Number(item.system?.limit ?? 0) > 0
        && Number(item.system?.reduction ?? 0) > 0
      )
      .sort((a, b) =>
        (Number(b.system.reduction || 0) - Number(a.system.reduction || 0))
        || (Number(b.system.limit || 0) - Number(a.system.limit || 0))
      );

    const protection = protections[0];
    if (!protection) return empty;

    const limitBefore = Number(protection.system.limit || 0);
    const limitAfter = Math.max(0, limitBefore - 1);
    const reduction = Math.min(rawDamage, Number(protection.system.reduction || 0));

    await protection.update({ "system.limit": limitAfter });

    return {
      name: protection.name,
      reduction,
      limitBefore,
      limitAfter,
      broken: limitAfter === 0,
    };
  }

  _sourceUsesProtection(sourceType = "") {
    const source = String(sourceType || "").toLowerCase();
    if (source === "explosive" || source === "explosion") return false;
    return ["firearm", "melee", "thrown", "npc", "natural", "physical", "weapon"].includes(source);
  }

    async applyManualDamage(amount, type, { createOverflowChat = true } = {}) {
    const n = Math.max(0, Math.floor(Number(amount) || 0));
    if (n === 0) return { applied: 0, overflows: [] };

    const cond = this.system?.conditions;
    if (!cond?.vida || !cond?.dor) {
      ui.notifications.warn(localize("ActorNoLifePain"));
      return { applied: 0, overflows: [] };
    }

    if (type !== "vida" && type !== "dor") {
      ui.notifications.warn(localize("InvalidDamageType"));
      return { applied: 0, overflows: [] };
    }

    if (type === "vida") {
      const cur = cond.vida?.value ?? 0;
      await this.update({ "system.conditions.vida.value": Math.max(0, cur - n) });
      return { applied: n, overflows: [] };
    }

    let d = cond.dor?.value ?? 0;
    const max = cond.dor?.max ?? 6;
    const overflows = [];

    for (let i = 0; i < n; i++) {
      if (d >= max - 1) {
        const overflow = await this._resolveDorOverflow({ createChat: createOverflowChat });
        overflows.push(overflow);
        d = 0;
      } else {
        d++;
      }
    }
    await this.update({ "system.conditions.dor.value": d });
    return { applied: n, overflows };
  }

    async applyManualHeal(amount) {
    const n = Math.max(0, Math.floor(Number(amount) || 0));
    if (n === 0) return;

    const vida = this.system?.conditions?.vida;
    if (!vida) {
      ui.notifications.warn(localize("ActorNoLife"));
      return;
    }
    const cur = vida.value ?? 0;
    const max = vida.max ?? cur;
    await this.update({ "system.conditions.vida.value": Math.min(max, cur + n) });
  }

    async _resolveDorOverflow({ dorPath = "system.conditions.dor.value", vidaPath = "system.conditions.vida.value", createChat = true } = {}) {
    const currentVida = foundry.utils.getProperty(this, vidaPath) ?? 0;
    const roll = new Roll("1d6");
    await roll.evaluate();
    const vidaAfter = Math.max(0, currentVida - 1);

    await this.update({
      [dorPath]: 0,
      [vidaPath]: vidaAfter,
    });

    const effect = game.i18n.localize(`SACRAMENTO.DorEffect${roll.total}`);
    const result = {
      roll,
      total: roll.total,
      effect,
      vidaBefore: currentVida,
      vidaAfter,
      dorPath,
      vidaPath,
    };

    if (createChat) {
      await roll.toMessage({
        speaker: ChatMessage.getSpeaker({ actor: this }),
        flavor: game.i18n.localize("SACRAMENTO.DorOverflow"),
        content: renderDorOverflowCard({
          actorName: this.name,
          total: roll.total,
          effect,
          vidaAfter,
        }),
      });
    }

    return result;
  }

    async resolveDorOverflow(options = {}) {
    const result = await this._resolveDorOverflow({ ...options, createChat: options.createChat ?? true });
    return result.roll;
  }

    async applyRest({ vidaRecovery = 2, clearDor = true, clearMountDor = false, mountVidaRecovery = 0 } = {}) {
    if (this.type !== "character") return;

    const system = this.system;
    const vida = system.conditions.vida;
    const dor = system.conditions.dor;
    const mount = system.mount;

    const oldVida = vida.value ?? 0;
    const oldDor = dor.value ?? 0;
    const newVida = Math.min(vida.max ?? oldVida, oldVida + Math.max(0, vidaRecovery));
    const newDor = clearDor ? 0 : oldDor;

    const updateData = {
      "system.conditions.vida.value": newVida,
      "system.conditions.dor.value": newDor,
    };

    let mountSummary = "";
    if (mount) {
      const oldMountVida = mount.vida?.value ?? 0;
      const oldMountDor = mount.dor?.value ?? 0;
      const newMountVida = Math.min(mount.vida?.max ?? oldMountVida, oldMountVida + Math.max(0, mountVidaRecovery));
      const newMountDor = clearMountDor ? 0 : oldMountDor;

      if (clearMountDor || mountVidaRecovery > 0) {
        updateData["system.mount.vida.value"] = newMountVida;
        updateData["system.mount.dor.value"] = newMountDor;
        mountSummary = game.i18n.format("SACRAMENTO.RestMountContent", {
          oldVida: oldMountVida,
          newVida: newMountVida,
          oldDor: oldMountDor,
          newDor: newMountDor,
        });
      }
    }

    await this.update(updateData);

    ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor: this }),
      content: `
        <div class="sacramento-roll rest-roll">
          <h3>${game.i18n.localize("SACRAMENTO.RestApplied")}</h3>
          <p>${game.i18n.format("SACRAMENTO.RestAppliedContent", {
            name: this.name,
            oldVida,
            newVida,
            oldDor,
            newDor,
          })}</p>
          ${mountSummary ? `<p>${mountSummary}</p>` : ""}
        </div>
      `,
    });
  }
}
