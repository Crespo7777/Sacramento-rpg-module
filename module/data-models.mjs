
const { SchemaField, NumberField, StringField, BooleanField, ArrayField, HTMLField, ObjectField } = foundry.data.fields;

function mountFidelityBonus(data, attr) {
  const fid = Number(data?.fidelidade ?? 0) || 0;
  const bonus1 = data?.fidelidadeBonus1 ?? "potencia";
  const bonus2 = data?.fidelidadeBonus2 ?? "resistencia";
  let bonus = 0;
  if (fid >= 2 && bonus1 === attr) bonus += 1;
  if (fid >= 5 && bonus2 === attr) bonus += 1;
  return bonus;
}


export class SacramentoCharacterData extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    return {
      biography: new HTMLField({ required: false, blank: true }),
      concept: new StringField({ required: true, blank: true, initial: "" }),
      level: new NumberField({ required: true, nullable: false, integer: true, initial: 1, min: 1, max: 6 }),
      xp: new NumberField({ required: true, nullable: false, integer: true, initial: 0, min: 0 }),
      money: new NumberField({ required: true, nullable: false, initial: 200, min: 0 }),
      redemption: new SchemaField({
        trail: new StringField({ required: false, blank: true, initial: "" }),
        step1: new BooleanField({ initial: false }),
        step2: new BooleanField({ initial: false }),
        step3: new BooleanField({ initial: false }),
        step4: new BooleanField({ initial: false }),
        step5: new BooleanField({ initial: false }),
        step6: new BooleanField({ initial: false }),
        completed: new BooleanField({ initial: false }),
      }),
      attributes: new SchemaField({
        fisico: new SchemaField({
          value: new NumberField({ required: true, nullable: false, integer: true, initial: 0, min: 0 }),
        }),
        velocidade: new SchemaField({
          value: new NumberField({ required: true, nullable: false, integer: true, initial: 0, min: 0 }),
        }),
        intelecto: new SchemaField({
          value: new NumberField({ required: true, nullable: false, integer: true, initial: 0, min: 0 }),
        }),
        coragem: new SchemaField({
          value: new NumberField({ required: true, nullable: false, integer: true, initial: 0, min: 0 }),
        }),
      }),
      conditions: new SchemaField({
        vida: new SchemaField({
          value: new NumberField({ required: true, nullable: false, integer: true, initial: 6, min: 0 }),
          max: new NumberField({ required: true, nullable: false, integer: true, initial: 6, min: 1 }),
          bonus: new NumberField({ required: true, nullable: false, integer: true, initial: 0 }),
        }),
        dor: new SchemaField({
          value: new NumberField({ required: true, nullable: false, integer: true, initial: 0, min: 0 }),
          max: new NumberField({ required: true, nullable: false, integer: true, initial: 6 }),
        }),
        defesa: new SchemaField({
          value: new NumberField({ required: true, nullable: false, integer: true, initial: 5, min: 0 }),
          coverBonus: new NumberField({ required: true, nullable: false, integer: true, initial: 0 }),
        }),
        movimento: new SchemaField({
          value: new NumberField({ required: true, nullable: false, integer: true, initial: 1, min: 0 }),
          max: new NumberField({ required: true, nullable: false, integer: true, initial: 1, min: 0 }),
          bonus: new NumberField({ required: true, nullable: false, integer: true, initial: 0 }),
        }),
        acoes: new SchemaField({
          value: new NumberField({ required: true, nullable: false, integer: true, initial: 1, min: 0 }),
          max: new NumberField({ required: true, nullable: false, integer: true, initial: 1, min: 0 }),
          bonus: new NumberField({ required: true, nullable: false, integer: true, initial: 0 }),
        }),
        iniciativa: new SchemaField({
          value: new NumberField({ required: true, nullable: false, integer: true, initial: 0 }),
        }),
      }),
      antecedentes: new SchemaField({
        atencao: new SchemaField({
          value: new NumberField({ required: true, nullable: false, integer: true, initial: 0, min: 0 }),
        }),
        medicina: new SchemaField({
          value: new NumberField({ required: true, nullable: false, integer: true, initial: 0, min: 0 }),
        }),
        montaria: new SchemaField({
          value: new NumberField({ required: true, nullable: false, integer: true, initial: 0, min: 0 }),
        }),
        negocios: new SchemaField({
          value: new NumberField({ required: true, nullable: false, integer: true, initial: 0, min: 0 }),
        }),
        roubo: new SchemaField({
          value: new NumberField({ required: true, nullable: false, integer: true, initial: 0, min: 0 }),
        }),
        suor: new SchemaField({
          value: new NumberField({ required: true, nullable: false, integer: true, initial: 0, min: 0 }),
        }),
        tradicao: new SchemaField({
          value: new NumberField({ required: true, nullable: false, integer: true, initial: 0, min: 0 }),
        }),
        violencia: new SchemaField({
          value: new NumberField({ required: true, nullable: false, integer: true, initial: 0, min: 0 }),
        }),
      }),
      mount: new SchemaField({
        name: new StringField({ required: false, blank: true, initial: "" }),
        potencia: new SchemaField({
          value: new NumberField({ required: true, nullable: false, integer: true, initial: 0, min: 0 }),
        }),
        resistencia: new SchemaField({
          value: new NumberField({ required: true, nullable: false, integer: true, initial: 0, min: 0 }),
        }),
        fidelidade: new NumberField({ required: true, nullable: false, integer: true, initial: 0, min: 0, max: 5 }),
        fidelidadeBonus1: new StringField({ required: true, initial: "potencia", choices: { potencia: "SACRAMENTO.MountPotencia", resistencia: "SACRAMENTO.MountResistencia" } }),
        fidelidadeBonus2: new StringField({ required: true, initial: "resistencia", choices: { potencia: "SACRAMENTO.MountPotencia", resistencia: "SACRAMENTO.MountResistencia" } }),
        vida: new SchemaField({
          value: new NumberField({ required: true, nullable: false, integer: true, initial: 6, min: 0 }),
          max: new NumberField({ required: true, nullable: false, integer: true, initial: 6, min: 1 }),
        }),
        dor: new SchemaField({
          value: new NumberField({ required: true, nullable: false, integer: true, initial: 0, min: 0 }),
          max: new NumberField({ required: true, nullable: false, integer: true, initial: 6 }),
        }),
      }),
      inventory: new SchemaField({
        backpackSpaces: new NumberField({ required: true, nullable: false, integer: true, initial: 10, min: 0 }),
        mountSpaces: new NumberField({ required: true, nullable: false, integer: true, initial: 0, min: 0 }),
        wagonSpaces: new NumberField({ required: true, nullable: false, integer: true, initial: 0, min: 0 }),
        wornItems: new ArrayField(new StringField({ initial: "" }), { initial: [] }),
      }),
      band: new SchemaField({
        baseLevel: new NumberField({ required: true, nullable: false, integer: true, initial: 0, min: 0, max: 12 }),
        notoriety: new NumberField({ required: true, nullable: false, integer: true, initial: 0, min: 0, max: 6 }),
        accommodations: new ArrayField(
          new SchemaField({
            type: new StringField({ required: true, initial: "" }),
            npc: new StringField({ required: true, initial: "" }),
            bonusLevel: new NumberField({ required: true, nullable: false, integer: true, initial: 0, min: 0, max: 1 }),
          }),
          { initial: [] },
        ),
        communalSignCards: new NumberField({ required: true, nullable: false, integer: true, initial: 0, min: 0 }),
      }),
      duel: new SchemaField({
        handCards: new ArrayField(new StringField({ initial: "" }), { initial: [] }),
        betLife: new NumberField({ required: true, nullable: false, integer: true, initial: 0, min: 0 }),
        betAttributes: new NumberField({ required: true, nullable: false, integer: true, initial: 0, min: 0 }),
        folded: new BooleanField({ initial: false }),
      }),
      bounty: new SchemaField({
        value: new NumberField({ required: true, nullable: false, integer: true, initial: 0, min: 0 }),
        crimes: new ArrayField(
          new SchemaField({
            name: new StringField({ required: true, initial: "" }),
            value: new NumberField({ required: true, nullable: false, integer: true, initial: 0, min: 0 }),
          }),
          { initial: [] },
        ),
      }),
      permanentConsequences: new ArrayField(
        new StringField({ initial: "" }),
        { initial: [] },
      ),
      sinacards: new NumberField({ required: true, nullable: false, integer: true, initial: 0, min: 0, max: 2 }),
    };
  }

    prepareDerivedData() {
    const attrs = this.attributes;
    this.conditions.vida.max = 6 + (attrs.fisico.value || 0) + (this.conditions.vida.bonus || 0);
    this.conditions.dor.max = 6;
    let penaltyMovement = 0;
    let penaltyActions = 0;
    
    if (this.parent && this.parent.items) {
      for (const item of this.parent.items.values()) {
        if (item.type === "armor" && item.system.equipped) {
          penaltyMovement += (item.system.penaltyMovement || 0);
          penaltyActions += (item.system.penaltyActions || 0);
        }
      }
    }
    const dor = this.conditions.dor.value || 0;
    let dorPenaltyMov = (dor >= 3) ? 1 : 0;
    let dorPenaltyActions = (dor >= 5) ? 1 : 0;
    this.conditions.defesa.value = 5 + (this.conditions.defesa.coverBonus || 0);

    const movementAfterArmor = Math.max(1, 1 + (attrs.velocidade.value || 0) - penaltyMovement);
    const actionsAfterArmor = Math.max(1, 1 + (attrs.coragem.value || 0) - penaltyActions);

    const movementBonus = this.conditions.movimento.bonus || 0;
    const actionsBonus = this.conditions.acoes.bonus || 0;
    this.conditions.movimento.max = Math.max(0, movementAfterArmor - dorPenaltyMov + movementBonus);
    this.conditions.acoes.max = Math.max(0, actionsAfterArmor - dorPenaltyActions + actionsBonus);
    this.mount.vida.max = 6 + (this.mount.resistencia.value || 0);
    this._totalAntecedentePts = 4 + (attrs.intelecto.value || 0);
    this.inventory.totalSpaces = (this.inventory.backpackSpaces || 10) + (this.inventory.mountSpaces || 0) + (this.inventory.wagonSpaces || 0);
    let usedSpaces = 0;
    if (this.parent && this.parent.items) {
      for (const item of this.parent.items.values()) {
        usedSpaces += (item.system.space || 0) * (item.system.quantity || 1);
      }
    }
    this.inventory.usedSpaces = usedSpaces;
    this.inventory.freeSpaces = Math.max(0, this.inventory.totalSpaces - usedSpaces);
    this.mountedMovementPerAction = 10;
  }
}


export class SacramentoNPCData extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    return {
      biography: new HTMLField({ required: false, blank: true }),
      concept: new StringField({ required: true, blank: true, initial: "" }),
      category: new StringField({
        required: true,
        initial: "common",
        choices: {
          common: "SACRAMENTO.NPCTypeCommon",
          special: "SACRAMENTO.NPCTypeSpecial",
          monster: "SACRAMENTO.NPCTypeMonster",
          legend: "SACRAMENTO.NPCTypeLegend",
        },
      }),
      ndc: new NumberField({ required: true, nullable: false, integer: true, initial: 1, min: 1, max: 6 }),
      isSpecial: new BooleanField({ initial: false }),
      mainAttack: new SchemaField({
        name: new StringField({ required: false, blank: true, initial: "" }),
        damage: new NumberField({ required: true, nullable: false, integer: true, initial: 1, min: 0 }),
        damageType: new StringField({
          required: true,
          initial: "vida",
          choices: {
            vida: "SACRAMENTO.DamageVida",
            dor: "SACRAMENTO.DamageDor",
          },
        }),
      }),
      conditions: new SchemaField({
        vida: new SchemaField({
          value: new NumberField({ required: true, nullable: false, integer: true, initial: 3, min: 0 }),
          max: new NumberField({ required: true, nullable: false, integer: true, initial: 3, min: 1 }),
          bonus: new NumberField({ required: true, nullable: false, integer: true, initial: 0 }),
        }),
        dor: new SchemaField({
          value: new NumberField({ required: true, nullable: false, integer: true, initial: 0, min: 0 }),
          max: new NumberField({ required: true, nullable: false, integer: true, initial: 6, min: 1 }),
        }),
        defesa: new SchemaField({
          value: new NumberField({ required: true, nullable: false, integer: true, initial: 5, min: 0 }),
        }),
      }),
    };
  }

    prepareDerivedData() {
    const ndc = this.ndc || 1;
    const specialLifeScale = this.isSpecial || this.category === "special" || this.category === "legend";
    const usesVillainSkillTable = this.category === "special";
    const multiplier = specialLifeScale ? 6 : 3;
    this.conditions.vida.max = (ndc * multiplier) + (this.conditions.vida.bonus || 0);
    this.conditions.dor.max = 6;
    this.attackBonus = ndc; 
    this.actionsPerTurn = specialLifeScale ? ndc + 3 : ndc + 1;
    this.expectedSkillCount = usesVillainSkillTable ? (ndc <= 2 ? 1 : ndc <= 4 ? 2 : ndc === 5 ? 4 : 5) : 0;
  }
}


export class SacramentoMountData extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    return {
      biography: new HTMLField({ required: false, blank: true }),
      concept: new StringField({ required: true, blank: true, initial: "" }),
      mountType: new StringField({
        required: true,
        initial: "horse",
        choices: {
          horse: "SACRAMENTO.MountTypeHorse",
          donkey: "SACRAMENTO.MountTypeDonkey",
          mule: "SACRAMENTO.MountTypeMule",
          ox: "SACRAMENTO.MountTypeOx",
          other: "SACRAMENTO.MountTypeOther",
        },
      }),
      potencia: new SchemaField({
        value: new NumberField({ required: true, nullable: false, integer: true, initial: 0, min: 0, max: 3 }),
      }),
      resistencia: new SchemaField({
        value: new NumberField({ required: true, nullable: false, integer: true, initial: 0, min: 0, max: 3 }),
      }),
      fidelidade: new NumberField({ required: true, nullable: false, integer: true, initial: 0, min: 0, max: 5 }),
      fidelidadeBonus1: new StringField({ required: true, initial: "potencia", choices: { potencia: "SACRAMENTO.MountPotencia", resistencia: "SACRAMENTO.MountResistencia" } }),
      fidelidadeBonus2: new StringField({ required: true, initial: "resistencia", choices: { potencia: "SACRAMENTO.MountPotencia", resistencia: "SACRAMENTO.MountResistencia" } }),
      conditions: new SchemaField({
        vida: new SchemaField({
          value: new NumberField({ required: true, nullable: false, integer: true, initial: 6, min: 0 }),
          max: new NumberField({ required: true, nullable: false, integer: true, initial: 6, min: 1 }),
          bonus: new NumberField({ required: true, nullable: false, integer: true, initial: 0 }),
        }),
        dor: new SchemaField({
          value: new NumberField({ required: true, nullable: false, integer: true, initial: 0, min: 0 }),
          max: new NumberField({ required: true, nullable: false, integer: true, initial: 6 }),
        }),
      }),
      owner: new StringField({ required: false, blank: true, initial: "" }),
    };
  }

    prepareDerivedData() {
    this.conditions.vida.max = 6 + (this.resistencia.value || 0) + (this.conditions.vida.bonus || 0);
    this.conditions.dor.max = 6;
    const fid = this.fidelidade || 0;
    this.fidelidadeBonusAttribute = 0;
    if (fid >= 2) this.fidelidadeBonusAttribute += 1;
    if (fid >= 5) this.fidelidadeBonusAttribute += 1;
    this.movementPerAction = 10;
    this.effectivePotencia = (this.potencia.value || 0) + mountFidelityBonus(this, "potencia");
    this.effectiveResistencia = (this.resistencia.value || 0) + mountFidelityBonus(this, "resistencia");
  }
}


export class SacramentoWeaponData extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    return {
      description: new HTMLField({ required: false, blank: true }),
      weaponType: new StringField({
        required: true,
        initial: "firearm",
        choices: {
          firearm: "SACRAMENTO.WeaponFirearm",
          melee: "SACRAMENTO.WeaponMelee",
          explosive: "SACRAMENTO.WeaponExplosive",
          thrown: "SACRAMENTO.WeaponThrown",
        },
      }),
      damage: new NumberField({ required: true, nullable: false, integer: true, initial: 1, min: 0 }),
      damageType: new StringField({
        required: true,
        initial: "vida",
        choices: {
          vida: "SACRAMENTO.DamageVida",
          dor: "SACRAMENTO.DamageDor",
        },
      }),
      ammoMax: new NumberField({ required: true, nullable: false, integer: true, initial: 6, min: 0 }),
      ammoCurrent: new NumberField({ required: true, nullable: false, integer: true, initial: 6, min: 0 }),
      reloadActions: new NumberField({ required: true, nullable: false, integer: true, initial: 2, min: 0 }),
      range: new StringField({
        required: true,
        initial: "medio",
        choices: {
          curto: "SACRAMENTO.RangeCurto",
          medio: "SACRAMENTO.RangeMedio",
          longo: "SACRAMENTO.RangeLongo",
        },
      }),
      price: new NumberField({ required: true, nullable: false, initial: 0, min: 0 }),
      space: new NumberField({ required: true, nullable: false, initial: 1, min: 0 }),
      quantity: new NumberField({ required: true, nullable: false, integer: true, initial: 1, min: 1 }),
      equipped: new BooleanField({ initial: false }),
    };
  }
}


export class SacramentoArmorData extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    return {
      description: new HTMLField({ required: false, blank: true }),
      reduction: new NumberField({ required: true, nullable: false, integer: true, initial: 1, min: 0 }),
      limit: new NumberField({ required: true, nullable: false, integer: true, initial: 2, min: 0 }),
      penaltyMovement: new NumberField({ required: true, nullable: false, integer: true, initial: 0, min: 0 }),
      penaltyActions: new NumberField({ required: true, nullable: false, integer: true, initial: 0, min: 0 }),
      price: new NumberField({ required: true, nullable: false, initial: 0, min: 0 }),
      space: new NumberField({ required: true, nullable: false, initial: 2, min: 0 }),
      quantity: new NumberField({ required: true, nullable: false, integer: true, initial: 1, min: 1 }),
      equipped: new BooleanField({ initial: false }),
    };
  }
}


export class SacramentoGearData extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    return {
      description: new HTMLField({ required: false, blank: true }),
      price: new NumberField({ required: true, nullable: false, initial: 0, min: 0 }),
      space: new NumberField({ required: true, nullable: false, initial: 1, min: 0 }),
      quantity: new NumberField({ required: true, nullable: false, integer: true, initial: 1, min: 1 }),
    };
  }
}


export class SacramentoConsumableData extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    return {
      description: new HTMLField({ required: false, blank: true }),
      effect: new StringField({ required: false, blank: true, initial: "" }),
      uses: new SchemaField({
        value: new NumberField({ required: true, nullable: false, integer: true, initial: 1, min: 0 }),
        max: new NumberField({ required: true, nullable: false, integer: true, initial: 1, min: 1 }),
      }),
      price: new NumberField({ required: true, nullable: false, initial: 0, min: 0 }),
      space: new NumberField({ required: true, nullable: false, initial: 1, min: 0 }),
      quantity: new NumberField({ required: true, nullable: false, integer: true, initial: 1, min: 1 }),
    };
  }
}


export class SacramentoSkillData extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    return {
      description: new HTMLField({ required: false, blank: true }),
      skillType: new StringField({
        required: true,
        initial: "combat",
        choices: {
          combat: "SACRAMENTO.SkillCombat",
          profession: "SACRAMENTO.SkillProfession",
        },
      }),
      effect: new StringField({ required: false, blank: true, initial: "" }),
      price: new NumberField({ required: true, nullable: false, initial: 0, min: 0 }),
    };
  }
}


export class SacramentoSignCardData extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    return {
      description: new HTMLField({ required: false, blank: true }),
      source: new StringField({ required: false, blank: true, initial: "" }),
      used: new BooleanField({ initial: false }),
      price: new NumberField({ required: true, nullable: false, initial: 0, min: 0 }),
    };
  }
}
