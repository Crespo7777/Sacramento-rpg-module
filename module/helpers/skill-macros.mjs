import { bonusValue, damageActionFlags, getTargetData, renderDorOverflowCard, renderRollCard } from "./chat.mjs";
import { DialogV1 } from "../compat/foundry-v1.mjs";
import { format, localize } from "./i18n.mjs";

function selectedActor() {
  return canvas.tokens.controlled[0]?.actor ?? game.user.character ?? null;
}

function targetActors({ fallbackToSelected = true } = {}) {
  const targets = Array.from(game.user.targets).map(target => target.actor).filter(Boolean);
  if (targets.length) return targets;
  const actor = fallbackToSelected ? selectedActor() : null;
  return actor ? [actor] : [];
}

function speakerFor(actor) {
  const token = canvas.tokens.controlled.find(controlled => controlled.actor?.id === actor?.id);
  return ChatMessage.getSpeaker({ actor, token });
}

function esc(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function field(html, selector) {
  return html?.[0]?.querySelector?.(selector)
    ?? html?.querySelector?.(selector)
    ?? html?.find?.(selector)?.[0]
    ?? null;
}

function num(html, selector, fallback = 0) {
  const value = Number(field(html, selector)?.value ?? fallback);
  return Number.isFinite(value) ? value : fallback;
}

function str(html, selector, fallback = "") {
  return String(field(html, selector)?.value ?? fallback);
}

function checked(html, selector) {
  return Boolean(field(html, selector)?.checked);
}

function actorLevel(actor) {
  return Number(actor?.system?._computedLevel ?? actor?.system?.level ?? 1) || 1;
}

function levelValue(level, table) {
  if (level >= 6) return table[6] ?? table[3] ?? table[1] ?? 0;
  if (level >= 3) return table[3] ?? table[1] ?? 0;
  return table[1] ?? 0;
}

function canUseSorteDosCovardes(actor) {
  return actorBonus(actor, "attribute", "intelecto") <= 1
    && actorBonus(actor, "antecedente", "violencia") <= 2;
}

function cancaoBenefitAccess(level) {
  return {
    move: level >= 1,
    action: level >= 3,
    violence: level >= 4,
    vida: level >= 6,
  };
}

function actorBonus(actor, kind, key) {
  if (!actor) return 0;
  if (kind === "attribute") return Number(actor.system?.attributes?.[key]?.value ?? 0) || 0;
  if (kind === "antecedente") return Number(actor.system?.antecedentes?.[key]?.value ?? 0) || 0;
  if (kind === "npc") return Number(actor.system?.ndc ?? 0) || 0;
  return 0;
}

function bonusSource(actor, source) {
  if (!source || source === "manual") return { label: localize("Manual"), bonus: 0 };
  if (source === "npc.ndc") return { label: "NdC", bonus: actorBonus(actor, "npc") };

  const [kind, key] = source.split(".");
  const config = kind === "attribute" ? CONFIG.SACRAMENTO.attributes : CONFIG.SACRAMENTO.antecedentes;
  const label = game.i18n.localize(config?.[key] ?? key);
  return { label, bonus: actorBonus(actor, kind, key) };
}

function damageTypeLabel(type) {
  return localize(type === "vida" ? "Vida" : "Dor");
}

function weaponOptions(actor) {
  const weapons = Array.from(actor?.items?.values?.() ?? []).filter(item => item.type === "weapon");
  const equipped = weapons.find(item => item.system?.equipped) ?? weapons[0] ?? null;
  const options = [
    `<option value="" ${equipped ? "" : "selected"}>${localize("NoWeaponManual")}</option>`,
    ...weapons.map(item => `<option value="${esc(item.id)}" ${item.id === equipped?.id ? "selected" : ""}>${esc(item.name)}</option>`),
  ];
  return { weapons, equipped, html: options.join("") };
}

function normalizedText(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function weaponNameIncludes(weapon, terms) {
  const name = normalizedText(weapon?.name);
  return terms.some(term => name.includes(term));
}

function isRevolverWeapon(weapon) {
  return weaponNameIncludes(weapon, ["revolver", "magnum"]);
}

function isFuzilOrLongbow(weapon) {
  return weaponNameIncludes(weapon, ["fuzil", "rifle", "arco"]);
}

function damageSourceFromWeapon(weapon, mode) {
  if (mode === "valeiMe") return "explosive";
  if (["marretada", "quebraOssos"].includes(mode)) return "natural";
  return weapon?.system?.weaponType || "physical";
}

function skillAttackPreset(actor, mode) {
  const level = actorLevel(actor);
  const fisico = actorBonus(actor, "attribute", "fisico");
  const preset = {
    label: localize("Attack"),
    testBonus: 0,
    damageBonus: 0,
    fixedBaseDamage: null,
    bonusSource: "antecedente.violencia",
    na: 6,
    note: "",
  };

  switch (mode) {
    case "armasNatureza":
      return { ...preset, label: localize("SkillArmasNatureza"), damageBonus: fisico, note: format("SkillNoteArmasNatureza", { bonus: fisico }) };
    case "ataqueSacana":
      return { ...preset, label: localize("SkillAtaqueSacana"), damageBonus: levelValue(level, { 1: 1, 3: 3, 6: 6 }), note: localize("SkillNoteAtaqueSacana") };
    case "brigaPequena":
      return { ...preset, label: localize("SkillBrigaBar"), fixedBaseDamage: 3, note: localize("SkillNoteBrigaPequena") };
    case "brigaGrande":
      return { ...preset, label: localize("SkillBrigaBar"), testBonus: -1, fixedBaseDamage: 1, note: localize("SkillNoteBrigaGrande") };
    case "dedoQuente":
      return { ...preset, label: localize("SkillDedoQuente"), testBonus: 1, damageBonus: levelValue(level, { 1: 1, 3: 2, 6: 3 }), note: localize("SkillNoteDedoQuente") };
    case "furia":
      return { ...preset, label: localize("SkillFuriaAflitos"), damageBonus: 3, note: localize("SkillNoteFuriaAflitos") };
    case "marretada":
      return { ...preset, label: localize("SkillMarretada"), damageBonus: fisico, note: format("SkillNoteMarretada", { bonus: fisico }) };
    case "punhosOriente":
      return { ...preset, label: localize("SkillPunhosOriente"), fixedBaseDamage: 1, note: localize("SkillNotePunhosOriente") };
    case "quebraOssos":
      return { ...preset, label: localize("SkillQuebraOssos"), damageBonus: levelValue(level, { 1: 1, 3: 2, 6: 3 }), note: localize("SkillNoteQuebraOssos") };
    case "valeiMe":
      return { ...preset, label: localize("SkillValeiMe"), damageBonus: levelValue(level, { 1: 1, 3: 2, 6: 3 }), bonusSource: "antecedente.tradicao", na: 7, note: localize("SkillNoteValeiMe") };
    case "zoiGaviao":
      return { ...preset, label: localize("SkillZoiGaviao"), testBonus: 1, damageBonus: levelValue(level, { 1: 1, 3: 2, 6: 3 }), note: localize("SkillNoteZoiGaviao") };
    default:
      return preset;
  }
}

async function createTemporaryEffect(actor, name, changes, { rounds = 10, icon = "icons/svg/aura.svg" } = {}) {
  if (!actor) return null;
  const effectChanges = Array.isArray(changes) ? changes : [];
  const effect = {
    name,
    icon,
    origin: actor.uuid,
    duration: rounds > 0 ? { rounds } : {},
    changes: effectChanges,
  };
  return actor.createEmbeddedDocuments("ActiveEffect", [effect]);
}

async function addTemporaryVida(actor, amount) {
  const vida = actor.system?.conditions?.vida;
  if (!vida || amount <= 0) return;
  const current = Number(vida.value ?? 0) || 0;
  await actor.update({ "system.conditions.vida.value": current + amount });
}

async function postSimpleCard(actor, data) {
  await ChatMessage.create({
    speaker: speakerFor(actor),
    content: renderRollCard(data),
  });
}

export async function runSkillAttackMacro() {
  const actor = selectedActor();
  if (!actor) return ui.notifications.warn(localize("SelectUserActor"));

  const { equipped, html: weaponSelect } = weaponOptions(actor);
  const baseDamage = Number(equipped?.system?.damage ?? 1) || 1;
  const damageType = equipped?.system?.damageType ?? "vida";
  const target = getTargetData();

  new DialogV1({
    title: localize("SkillAttackDialog"),
    content: `
      <form class="sacramento-dialog">
        <div class="form-group">
          <label>${localize("Skill")}</label>
          <select id="srMode">
            <option value="">${localize("NormalAttackManual")}</option>
            <option value="armasNatureza">${localize("SkillArmasNatureza")}</option>
            <option value="ataqueSacana">${localize("SkillAtaqueSacana")}</option>
            <option value="brigaPequena">${localize("SkillBrigaBarSmall")}</option>
            <option value="brigaGrande">${localize("SkillBrigaBarLarge")}</option>
            <option value="dedoQuente">${localize("SkillDedoQuente")}</option>
            <option value="furia">${localize("SkillFuriaAflitos")}</option>
            <option value="marretada">${localize("SkillMarretada")}</option>
            <option value="punhosOriente">${localize("SkillPunhosOriente")}</option>
            <option value="quebraOssos">${localize("SkillQuebraOssos")}</option>
            <option value="valeiMe">${localize("SkillValeiMe")}</option>
            <option value="zoiGaviao">${localize("SkillZoiGaviao")}</option>
          </select>
        </div>
        <div class="form-group"><label>${localize("WeaponBase")}</label><select id="srWeapon">${weaponSelect}</select></div>
        <div class="form-group"><label>${localize("BaseDamage")}</label><input id="srBaseDamage" type="number" value="${baseDamage}" min="0" step="1" /></div>
        <div class="form-group">
          <label>${localize("DamageType")}</label>
          <select id="srDamageType">
            <option value="vida" ${damageType === "vida" ? "selected" : ""}>${localize("Vida")}</option>
            <option value="dor" ${damageType === "dor" ? "selected" : ""}>${localize("Dor")}</option>
          </select>
        </div>
        <div class="form-group"><label>${localize("ExtraTestAdjustment")}</label><input id="srExtraTest" type="number" value="0" step="1" /></div>
        <div class="form-group"><label>${localize("ExtraDamageAdjustment")}</label><input id="srExtraDamage" type="number" value="0" step="1" /></div>
        <div class="form-group"><label>${localize("NoTargetTN")}</label><input id="srNa" type="number" value="${target ? target.defense : 6}" min="2" step="1" /></div>
        <div class="form-group"><label><input id="srApplyFury" type="checkbox" /> ${localize("ApplyFuryDefense")}</label></div>
        <fieldset>
          <legend>${localize("SkillConditions")}</legend>
          <label><input id="srDedoNoCover" type="checkbox" /> ${localize("DedoNoCoverCondition")}</label>
          <label><input id="srZoiAdvantage" type="checkbox" /> ${localize("ZoiAdvantageCondition")}</label>
        </fieldset>
        <p class="notes">${format("CurrentTargetHint", { target: esc(target?.name ?? localize("None")) })}</p>
      </form>
    `,
    buttons: {
      ok: {
        label: localize("Roll"),
        callback: async html => {
          const mode = str(html, "#srMode");
          const preset = skillAttackPreset(actor, mode);
          const weapon = actor.items.get(str(html, "#srWeapon"));
          if (mode === "dedoQuente" && !isRevolverWeapon(weapon)) return ui.notifications.warn(localize("RequiresRevolver"));
          if (mode === "zoiGaviao" && !isFuzilOrLongbow(weapon)) return ui.notifications.warn(localize("RequiresLongWeapon"));
          const source = bonusSource(actor, preset.bonusSource);
          const base = preset.fixedBaseDamage ?? Math.max(0, Math.floor(num(html, "#srBaseDamage", baseDamage)));
          const conditionalSkill = ["dedoQuente", "zoiGaviao"].includes(mode);
          const conditionDamageApplies = mode === "dedoQuente" ? checked(html, "#srDedoNoCover") : mode === "zoiGaviao" ? checked(html, "#srZoiAdvantage") : true;
          const conditionalDamageBonus = conditionalSkill ? (conditionDamageApplies ? preset.damageBonus : 0) : preset.damageBonus;
          const testBonus = source.bonus + preset.testBonus + num(html, "#srExtraTest", 0);
          const damage = Math.max(0, base + conditionalDamageBonus + num(html, "#srExtraDamage", 0));
          const finalDamageType = str(html, "#srDamageType", damageType);
          const na = mode === "valeiMe" ? 7 : Math.max(2, Math.floor(num(html, "#srNa", target?.defense ?? preset.na)));
          const finalTarget = getTargetData();

          if (weapon?.system?.weaponType === "firearm") {
            const ammo = Number(weapon.system.ammoCurrent ?? 0);
            if (ammo <= 0) return ui.notifications.warn(format("WeaponOutOfAmmo", { name: weapon.name }));
            await weapon.update({ "system.ammoCurrent": Math.max(0, ammo - 1) });
          }

          if (mode === "furia" && checked(html, "#srApplyFury")) {
            await createTemporaryEffect(actor, localize("FuriaDefenseEffect"), [{
              key: "system.conditions.defesa.coverBonus",
              mode: CONST.ACTIVE_EFFECT_MODES.ADD,
              value: "-1",
              priority: 20,
            }], { icon: "icons/svg/terror.svg" });
          }

          const roll = new Roll("1d6 + @bonus", { bonus: testBonus });
          await roll.evaluate();
          const d6 = roll.dice[0].results[0].result;
          const autoFail = d6 === 1;
          const targetDefense = finalTarget?.defense;
          const threshold = finalTarget && mode !== "valeiMe" ? targetDefense : na;
          const success = !autoFail && roll.total >= threshold;
          const title = weapon?.name || preset.label || localize("Attack");
          const damageLabel = damageTypeLabel(finalDamageType);
          const details = [
            ...(finalTarget ? [{ label: localize("Target"), value: finalTarget.name }] : []),
            { label: localize("Skills"), value: preset.label },
            { label: localize("Damage"), value: `${damage} ${damageLabel}` },
          ];
          if (conditionalSkill) details.push({ label: localize("DamageCondition"), value: localize(conditionDamageApplies ? "AppliedState" : "NotAppliedState") });
          if (preset.note) details.push({ label: localize("Rule"), value: preset.note });
          if (weapon?.system?.weaponType === "firearm") {
            details.push({ label: localize("AmmoCurrent"), value: `${Math.max(0, Number(weapon.system.ammoCurrent ?? 0))}/${weapon.system.ammoMax}` });
          }

          const actions = success && finalTarget?.uuid && damage > 0 ? [{
            id: `skill-damage-${Date.now()}`,
            type: "damage",
            className: "sr-apply-damage",
            label: format("ApplyDamage", { damage, type: damageLabel }),
            targetUuid: finalTarget.uuid,
            targetName: finalTarget.name,
            damage,
            damageType: finalDamageType,
            sourceType: damageSourceFromWeapon(weapon, mode),
          }] : [];
          await roll.toMessage({
            speaker: speakerFor(actor),
            flags: damageActionFlags(actions),
            flavor: finalTarget
              ? format("AttackTargetFlavor", { actor: actor.name, target: finalTarget.name, attack: title })
              : format("UseSkillFlavor", { actor: actor.name, skill: preset.label }),
            content: renderRollCard({
              title,
              subtitle: format(finalTarget ? "ActorToTarget" : "ActorWithoutTarget", { actor: actor.name, target: finalTarget?.name }),
              total: roll.total,
              breakdown: [
                { label: "d6", value: d6 },
                { label: source.label, value: bonusValue(source.bonus) },
                ...(preset.testBonus ? [{ label: localize("Skills"), value: bonusValue(preset.testBonus) }] : []),
                ...(num(html, "#srExtraTest", 0) ? [{ label: localize("Adjustment"), value: bonusValue(num(html, "#srExtraTest", 0)) }] : []),
              ],
              verdict: autoFail
                ? localize("AutoFailure")
                : success
                  ? (finalTarget ? format("HitDefense", { defense: threshold }) : localize("Success"))
                  : (finalTarget ? format("MissDefense", { defense: threshold }) : localize("Failure")),
              success,
              details,
              actions,
              extraClass: "weapon-roll",
            }),
          });
        },
      },
      cancel: { label: localize("Cancel") },
    },
    default: "ok",
  }).render(true);
}

export async function runGatilhoFuriosoMacro() {
  const actor = selectedActor();
  if (!actor) return ui.notifications.warn(localize("SelectAttacker"));
  const firearms = Array.from(actor.items.values()).filter(item => item.type === "weapon" && item.system?.weaponType === "firearm" && isRevolverWeapon(item));
  if (!firearms.length) return ui.notifications.warn(format("FuriousTriggerNoRevolver", { name: actor.name }));
  const equipped = firearms.find(item => item.system?.equipped) ?? firearms[0];

  new DialogV1({
    title: localize("FuriousTriggerDialog"),
    content: `
      <form>
        <div class="form-group">
          <label>${localize("Weapon")}</label>
          <select id="srWeapon">${firearms.map(item => `<option value="${esc(item.id)}" ${item.id === equipped.id ? "selected" : ""}>${esc(item.name)} (${item.system.ammoCurrent}/${item.system.ammoMax})</option>`).join("")}</select>
        </div>
        <div class="form-group"><label>${localize("Shots")}</label><input id="srShots" type="number" value="2" min="2" step="1" /></div>
        <p class="notes">${localize("FuriousTriggerHint")}</p>
      </form>
    `,
    buttons: {
      ok: {
        label: localize("Shoot"),
        callback: async html => {
          const weapon = actor.items.get(str(html, "#srWeapon")) ?? equipped;
          const shots = Math.max(2, Math.floor(num(html, "#srShots", 2)));
          const ammo = Number(weapon.system?.ammoCurrent ?? 0);
          if (ammo < shots) return ui.notifications.warn(format("WeaponNotEnoughAmmo", { name: weapon.name, shots }));
          await postSimpleCard(actor, {
            title: localize("FuriousTrigger"),
            subtitle: actor.name,
            total: shots,
            verdict: format("FuriousTriggerVerdict", { shots, weapon: weapon.name }),
            details: [{ label: localize("Cost"), value: localize("CombatActionMoveCost") }],
            extraClass: "sr-compact-card",
          });
          for (let i = 0; i < shots; i++) await weapon.roll();
        },
      },
      cancel: { label: localize("Cancel") },
    },
    default: "ok",
  }).render(true);
}

const BEST_OF_TWO = {
  asNaManga: ["BestSkillAsNaManga", "manual", "BestRuleAsNaManga"],
  bocaNaBotija: ["BestSkillBocaNaBotija", "antecedente.atencao", "BestRuleBocaNaBotija"],
  chamego: ["BestSkillChamego", "manual", "BestRuleChamego"],
  fogoNoCeu: ["BestSkillFogoNoCeu", "antecedente.tradicao", "BestRuleFogoNoCeu"],
  fumacaNaAgua: ["BestSkillFumacaNaAgua", "antecedente.roubo", "BestRuleFumacaNaAgua"],
  galopeCerteiro: ["BestSkillGalopeCerteiro", "antecedente.montaria", "BestRuleGalopeCerteiro"],
  naoVaiDoer: ["BestSkillNaoVaiDoer", "antecedente.medicina", "BestRuleNaoVaiDoer"],
  naturalNatureza: ["BestSkillNaturalNatureza", "antecedente.suor", "BestRuleNaturalNatureza"],
  sabiaImperatriz: ["BestSkillSabiaImperatriz", "antecedente.negocios", "BestRuleSabiaImperatriz"],
  salveSeQuemPuder: ["BestSkillSalveSe", "manual", "BestRuleSalveSe"],
  zoiCoruja: ["BestSkillZoiCoruja", "antecedente.tradicao", "BestRuleZoiCoruja"],
};

export async function runBestOfTwoTestMacro() {
  const actor = selectedActor();
  if (!actor) return ui.notifications.warn(localize("SelectUserActor"));

  new DialogV1({
    title: localize("Best2d6Dialog"),
    content: `
      <form>
        <div class="form-group">
          <label>${localize("Skill")}</label>
          <select id="srAbility">
            ${Object.entries(BEST_OF_TWO).map(([key, value]) => `<option value="${key}">${esc(localize(value[0]))}</option>`).join("")}
          </select>
        </div>
        <div class="form-group"><label>${localize("ManualExtraBonus")}</label><input id="srExtra" type="number" value="0" step="1" /></div>
        <div class="form-group"><label>NA</label><input id="srNa" type="number" value="6" min="2" step="1" /></div>
      </form>
    `,
    buttons: {
      ok: {
        label: localize("Roll"),
        callback: async html => {
          const ability = BEST_OF_TWO[str(html, "#srAbility")] ?? BEST_OF_TWO.asNaManga;
          const source = bonusSource(actor, ability[1]);
          const extra = num(html, "#srExtra", 0);
          const na = Math.max(2, Math.floor(num(html, "#srNa", 6)));
          const roll = new Roll("2d6");
          await roll.evaluate();
          const dice = roll.dice[0].results.map(result => result.result);
          const best = Math.max(...dice);
          const total = best + source.bonus + extra;
          const success = total >= na;

          await ChatMessage.create({
            speaker: speakerFor(actor),
            flavor: `${actor.name} — ${localize(ability[0])}`,
            content: renderRollCard({
              title: localize(ability[0]),
              subtitle: localize("Best2d6"),
              total,
              breakdown: [
                { label: localize("DieOne"), value: dice[0] },
                { label: localize("DieTwo"), value: dice[1] },
                { label: localize("Best"), value: best },
                { label: source.label, value: bonusValue(source.bonus) },
                ...(extra ? [{ label: localize("Adjustment"), value: bonusValue(extra) }] : []),
              ],
              verdict: localize(success ? "Success" : "Failure"),
              success,
              details: [{ label: "NA", value: na }, { label: localize("Rule"), value: localize(ability[2]) }],
              extraClass: "sr-compact-card",
            }),
          });
        },
      },
      cancel: { label: localize("Cancel") },
    },
    default: "ok",
  }).render(true);
}

const SUITS = {
  hearts: { labelKey: "SuitHearts", effectKey: "SuitEffectHearts", changes: [{ key: "system.conditions.acoes.bonus", value: "2" }] },
  diamonds: { labelKey: "SuitDiamonds", effectKey: "SuitEffectDiamonds", changes: [{ key: "system.conditions.movimento.bonus", value: "2" }] },
  clubs: { labelKey: "SuitClubs", effectKey: "SuitEffectClubs", changes: [{ key: "system.antecedentes.violencia.value", value: "1" }] },
  spades: { labelKey: "SuitSpades", effectKey: "SuitEffectSpades", changes: [{ key: "system.conditions.vida.bonus", value: "2" }], tempVida: 2 },
};

export async function runSuitBenefitMacro() {
  const actor = selectedActor();
  if (!actor) return ui.notifications.warn(localize("SelectCharacterToken"));
  const level = actorLevel(actor);
  const access = cancaoBenefitAccess(level);

  new DialogV1({
    title: localize("SuitBenefitDialog"),
    content: `
      <form>
        <div class="form-group">
          <label>${localize("Mode")}</label>
          <select id="srMode">
            <option value="sorte">${localize("SkillSorteCovardes")}</option>
            <option value="cancao">${localize("SkillCancaoEmocao")}</option>
          </select>
        </div>
        <div class="form-group">
          <label>${localize("SuitLuck")}</label>
          <select id="srSuit">
            <option value="random">${localize("Draw1d4")}</option>
            ${Object.entries(SUITS).map(([key, suit]) => `<option value="${key}">${localize(suit.labelKey)} - ${localize(suit.effectKey)}</option>`).join("")}
          </select>
        </div>
        <fieldset>
          <legend>${format("SongBenefits", { level })}</legend>
          <label><input type="checkbox" id="srMove" ${access.move ? "" : "disabled"} /> ${localize("SongBenefitMove")}</label>
          <label><input type="checkbox" id="srAction" ${access.action ? "" : "disabled"} /> ${localize("SongBenefitAction")}</label>
          <label><input type="checkbox" id="srViolence" ${access.violence ? "" : "disabled"} /> ${localize("SongBenefitViolence")}</label>
          <label><input type="checkbox" id="srVida" ${access.vida ? "" : "disabled"} /> ${localize("SongBenefitLife")}</label>
        </fieldset>
        <div class="form-group"><label>${localize("DurationRounds")}</label><input id="srRounds" type="number" value="10" min="0" step="1" /></div>
        <p class="notes">${localize("SongTargetHint")}</p>
      </form>
    `,
    buttons: {
      ok: {
        label: localize("Apply"),
        callback: async html => {
          const mode = str(html, "#srMode", "sorte");
          const rounds = Math.max(0, Math.floor(num(html, "#srRounds", 10)));

          if (mode === "sorte") {
            if (!canUseSorteDosCovardes(actor)) return ui.notifications.warn(localize("CowardLuckRequirement"));
            let suitKey = str(html, "#srSuit", "random");
            let roll = null;
            const keys = Object.keys(SUITS);
            if (suitKey === "random") {
              roll = new Roll("1d4");
              await roll.evaluate();
              suitKey = keys[(roll.total - 1) % keys.length];
            }
            const suit = SUITS[suitKey];
            const changes = suit.changes.map(change => ({
              key: change.key,
              mode: CONST.ACTIVE_EFFECT_MODES.ADD,
              value: change.value,
              priority: 20,
            }));
            const suitLabel = localize(suit.labelKey);
            const suitEffect = localize(suit.effectKey);
            await createTemporaryEffect(actor, `${localize("SkillSorteCovardes")} - ${suitLabel}`, changes, { rounds, icon: "icons/svg/card-joker.svg" });
            if (suit.tempVida) await addTemporaryVida(actor, suit.tempVida);
            return postSimpleCard(actor, {
              title: localize("SkillSorteCovardes"),
              subtitle: actor.name,
              total: roll?.total ?? suitLabel,
              verdict: `${suitLabel}: ${suitEffect}`,
              details: [{
                label: localize("Duration"),
                value: rounds ? format("Rounds", { rounds }) : localize("NoAutomaticDuration"),
              }],
              extraClass: "sr-compact-card",
            });
          }

          const recipients = targetActors();
          const changes = [];
          const details = [];
          let tempVida = 0;
          if (checked(html, "#srMove")) {
            if (!access.move) return ui.notifications.warn(localize("SongMoveRequirement"));
            changes.push({ key: "system.conditions.movimento.bonus", mode: CONST.ACTIVE_EFFECT_MODES.ADD, value: "1", priority: 20 });
            details.push({ label: localize("Movimento"), value: "+1" });
          }
          if (checked(html, "#srAction")) {
            if (!access.action) return ui.notifications.warn(localize("SongActionRequirement"));
            changes.push({ key: "system.conditions.acoes.bonus", mode: CONST.ACTIVE_EFFECT_MODES.ADD, value: "1", priority: 20 });
            details.push({ label: localize("Acoes"), value: "+1" });
          }
          if (checked(html, "#srViolence")) {
            if (!access.violence) return ui.notifications.warn(localize("SongViolenceRequirement"));
            changes.push({ key: "system.antecedentes.violencia.value", mode: CONST.ACTIVE_EFFECT_MODES.ADD, value: "1", priority: 20 });
            details.push({ label: localize("Violencia"), value: "+1" });
          }
          if (checked(html, "#srVida")) {
            if (!access.vida) return ui.notifications.warn(localize("SongLifeRequirement"));
            changes.push({ key: "system.conditions.vida.bonus", mode: CONST.ACTIVE_EFFECT_MODES.ADD, value: "3", priority: 20 });
            details.push({ label: localize("Vida"), value: "+3" });
            tempVida = 3;
          }
          if (!changes.length) return ui.notifications.warn(localize("ChooseBenefit"));
          for (const recipient of recipients) {
            await createTemporaryEffect(recipient, localize("SkillCancaoEmocao"), changes, { rounds, icon: "icons/svg/music.svg" });
            if (tempVida) await addTemporaryVida(recipient, tempVida);
          }
          return postSimpleCard(actor, {
            title: localize("SkillCancaoEmocao"),
            subtitle: recipients.map(recipient => recipient.name).join(", "),
            total: recipients.length,
            verdict: localize("BenefitApplied"),
            details,
            extraClass: "sr-compact-card",
          });
        },
      },
      cancel: { label: localize("Cancel") },
    },
    default: "ok",
  }).render(true);
}

export async function runSpecialInitiativeMacro() {
  const actor = selectedActor();
  if (!actor) return ui.notifications.warn(localize("SelectToken"));
  const bonus = actor.type === "npc"
    ? actorBonus(actor, "npc")
    : actor.type === "mount"
      ? Number(actor.system?.potencia?.value ?? 0)
      : actorBonus(actor, "attribute", "velocidade") + Number(actor.system?.conditions?.iniciativa?.value ?? 0);

  const roll = new Roll("2d6");
  await roll.evaluate();
  const dice = roll.dice[0].results.map(result => result.result);
  const high = Math.max(...dice) + bonus;
  const low = Math.min(...dice) + bonus;
  const combatant = game.combat?.combatants?.find(combatant => combatant.actor?.id === actor.id);

  await ChatMessage.create({
    speaker: speakerFor(actor),
    flavor: `${actor.name} — ${localize("SpecialInitiative")}`,
    content: renderRollCard({
      title: localize("SpecialInitiative"),
      subtitle: localize("SpecialInitiativeSource"),
      total: `${low} / ${high}`,
      breakdown: [
        { label: localize("DieOne"), value: dice[0] },
        { label: localize("DieTwo"), value: dice[1] },
        { label: localize("Bonus"), value: bonusValue(bonus) },
      ],
      verdict: localize("SpecialInitiativeVerdict"),
      details: [{ label: localize("Lower"), value: low }, { label: localize("Higher"), value: high }],
      extraClass: "sr-compact-card",
    }),
  });

  if (!combatant || !game.user.isGM) return;
  new DialogV1({
    title: localize("ApplyInitiative"),
    content: `<p>${format("ApplyInitiativePrompt", { name: esc(actor.name) })}</p>`,
    buttons: {
      low: { label: `${localize("Lower")} (${low})`, callback: () => game.combat.setInitiative(combatant.id, low) },
      high: { label: `${localize("Higher")} (${high})`, callback: () => game.combat.setInitiative(combatant.id, high) },
      none: { label: localize("ShowOnly") },
    },
    default: "high",
  }).render(true);
}

export async function runLivramentoMacro() {
  const actor = selectedActor();
  if (!actor) return ui.notifications.warn(localize("SelectCharacter"));
  const vida = actor.system?.conditions?.vida;
  if (!vida) return ui.notifications.warn(localize("ActorNoLife"));

  const ok = await DialogV1.confirm({
    title: localize("LivramentoDialog"),
    content: `<p>${format("LivramentoPrompt", { name: esc(actor.name) })}</p>`,
    yes: () => true,
    no: () => false,
    defaultYes: true,
  });
  if (!ok) return;

  const before = Number(vida.value ?? 0) || 0;
  const max = Number(vida.max ?? before) || before;
  const after = Math.min(max, before + 2);
  await actor.update({ "system.conditions.vida.value": after });
  await createTemporaryEffect(actor, localize("LivramentoEffect"), [{
    key: "flags.sacramento-rpg.livramentoUsado",
    mode: CONST.ACTIVE_EFFECT_MODES.OVERRIDE,
    value: "true",
    priority: 20,
  }], { rounds: 10, icon: "icons/svg/angel.svg" });
  await postSimpleCard(actor, {
    title: localize("SkillLivramento"),
    subtitle: actor.name,
    total: "+2",
    verdict: localize("DeathTestAvoided"),
    details: [{ label: localize("Vida"), value: `${before} → ${after}` }, { label: localize("Warning"), value: localize("LivramentoWarning") }],
    extraClass: "sr-compact-card",
  });
}

export async function runSkillHealMacro() {
  const healer = selectedActor();
  const recipients = targetActors();
  if (!healer || !recipients.length) return ui.notifications.warn(localize("SelectHealerAndTarget"));

  const level = actorLevel(healer);
  const medicineBonus = levelValue(level, { 1: 1, 3: 2, 6: 3 });

  new DialogV1({
    title: localize("SkillHealDialog"),
    content: `
      <form>
        <div class="form-group">
          <label>${localize("Source")}</label>
          <select id="srSource">
            <option value="cuspe">${localize("SkillCuspeCola")}</option>
            <option value="medicina">${localize("BestSkillNaoVaiDoer")}</option>
            <option value="manual">${localize("ManualHeal")}</option>
          </select>
        </div>
        <div class="form-group"><label>${localize("BaseHeal")}</label><input id="srBase" type="number" value="1" min="0" step="1" /></div>
        <div class="form-group"><label>${localize("ExtraBonus")}</label><input id="srExtra" type="number" value="0" min="0" step="1" /></div>
        <div class="form-group"><label><input id="srMedicineBonus" type="checkbox" /> ${format("AddMedicineBonus", { bonus: medicineBonus })}</label></div>
        <p class="notes">${format("TargetsList", { targets: esc(recipients.map(actor => actor.name).join(", ")) })}</p>
      </form>
    `,
    buttons: {
      ok: {
        label: localize("Heal"),
        callback: async html => {
          const source = str(html, "#srSource", "cuspe");
          const amount = Math.max(0, Math.floor(num(html, "#srBase", 1) + num(html, "#srExtra", 0) + (checked(html, "#srMedicineBonus") ? medicineBonus : 0)));
          if (!amount) return ui.notifications.warn(localize("HealMustBePositive"));
          const details = [];
          for (const recipient of recipients) {
            const before = recipient.system?.conditions?.vida?.value ?? 0;
            await recipient.applyManualHeal?.(amount);
            const after = recipient.system?.conditions?.vida?.value ?? before;
            details.push({ label: recipient.name, value: `${before} → ${after}` });
          }
          await postSimpleCard(healer, {
            title: source === "cuspe" ? localize("SkillCuspeCola") : source === "medicina" ? localize("BestSkillNaoVaiDoer") : localize("Heal"),
            subtitle: healer.name,
            total: amount,
            verdict: localize("LifeRecovered"),
            details,
            extraClass: "sr-compact-card",
          });
        },
      },
      cancel: { label: localize("Cancel") },
    },
    default: "ok",
  }).render(true);
}

export async function runPoisonMacro() {
  const actor = selectedActor();
  const targets = targetActors({ fallbackToSelected: false });
  if (!actor || !targets.length) return ui.notifications.warn(localize("SelectPoisonerAndTarget"));

  new DialogV1({
    title: localize("PoisonDialog"),
    content: `
      <form>
        <div class="form-group"><label>${localize("DamagePerAction")}</label><input id="srDamage" type="number" value="1" min="1" step="1" /></div>
        <div class="form-group"><label>${localize("TargetActions")}</label><input id="srActions" type="number" value="1" min="1" step="1" /></div>
        <div class="form-group">
          <label>${localize("Type")}</label>
          <select id="srType"><option value="dor">${localize("Dor")}</option><option value="vida">${localize("Vida")}</option></select>
        </div>
      </form>
    `,
    buttons: {
      ok: {
        label: localize("Apply"),
        callback: async html => {
          const amount = Math.max(1, Math.floor(num(html, "#srDamage", 1))) * Math.max(1, Math.floor(num(html, "#srActions", 1)));
          const type = str(html, "#srType", "dor");
          for (const target of targets) {
            const before = target.system?.conditions?.[type]?.value ?? 0;
            const result = await target.applyManualDamage?.(amount, type, { createOverflowChat: false });
            const after = target.system?.conditions?.[type]?.value ?? before;
            await ChatMessage.create({
              speaker: speakerFor(target),
              content: renderRollCard({
                title: localize("PoisonApplied"),
                subtitle: target.name,
                total: amount,
                verdict: localize(type === "vida" ? "LifeReduced" : "PainMarked"),
                details: [{ label: damageTypeLabel(type), value: `${before} → ${after}` }, { label: localize("Source"), value: localize("PoisonSource") }],
                extraClass: "damage-apply-card sr-compact-card",
              }),
            });
            for (const overflow of result?.overflows ?? []) {
              await ChatMessage.create({
                speaker: speakerFor(target),
                flavor: game.i18n.localize("SACRAMENTO.DorOverflow"),
                content: renderDorOverflowCard({ actorName: target.name, total: overflow.total, effect: overflow.effect, vidaAfter: overflow.vidaAfter }),
              });
            }
          }
        },
      },
      cancel: { label: localize("Cancel") },
    },
    default: "ok",
  }).render(true);
}

export async function runParrudezaMacro() {
  const actor = selectedActor();
  if (!actor) return ui.notifications.warn(localize("SelectCharacter"));

  new DialogV1({
    title: localize("ParrudezaDialog"),
    content: `
      <form>
        <div class="form-group"><label>${localize("TimesChosen")}</label><input id="srRanks" type="number" value="1" min="1" step="1" /></div>
        <div class="form-group"><label><input id="srHealToo" type="checkbox" checked /> ${localize("IncreaseCurrentLife")}</label></div>
      </form>
    `,
    buttons: {
      ok: {
        label: localize("Apply"),
        callback: async html => {
          const amount = Math.max(1, Math.floor(num(html, "#srRanks", 1))) * 2;
          const beforeBonus = Number(actor.system?.conditions?.vida?.bonus ?? 0) || 0;
          const beforeVida = Number(actor.system?.conditions?.vida?.value ?? 0) || 0;
          const update = { "system.conditions.vida.bonus": beforeBonus + amount };
          if (checked(html, "#srHealToo")) update["system.conditions.vida.value"] = beforeVida + amount;
          await actor.update(update);
          await postSimpleCard(actor, {
            title: localize("SkillParrudeza"),
            subtitle: actor.name,
            total: `+${amount}`,
            verdict: localize("MaxLifeIncreased"),
            details: [{ label: localize("LifeBonusDetail"), value: `${beforeBonus} → ${beforeBonus + amount}` }],
            extraClass: "sr-compact-card",
          });
        },
      },
      cancel: { label: localize("Cancel") },
    },
    default: "ok",
  }).render(true);
}

export async function runTemporaryEffectMacro() {
  const actor = selectedActor();
  const recipients = targetActors();
  if (!actor || !recipients.length) return ui.notifications.warn(localize("SelectTokenOrTargets"));

  new DialogV1({
    title: localize("TemporaryAdjustmentDialog"),
    content: `
      <form>
        <div class="form-group"><label>${localize("Name")}</label><input id="srName" type="text" value="${localize("SituationalAdjustment")}" /></div>
        <div class="form-group">
          <label>${localize("Adjustment")}</label>
          <select id="srPath">
            <option value="system.antecedentes.violencia.value">${localize("Violencia")}</option>
            <option value="system.conditions.defesa.coverBonus">${localize("Defesa")}</option>
            <option value="system.conditions.movimento.bonus">${localize("Movimento")}</option>
            <option value="system.conditions.acoes.bonus">${localize("Acoes")}</option>
            <option value="system.conditions.vida.bonus">${localize("TemporaryMaximumLife")}</option>
          </select>
        </div>
        <div class="form-group"><label>${localize("Value")}</label><input id="srValue" type="number" value="1" step="1" /></div>
        <div class="form-group"><label>${localize("DurationRounds")}</label><input id="srRounds" type="number" value="10" min="0" step="1" /></div>
        <div class="form-group"><label><input id="srTempVida" type="checkbox" /> ${localize("AddCurrentLifeIfLife")}</label></div>
      </form>
    `,
    buttons: {
      ok: {
        label: localize("Apply"),
        callback: async html => {
          const name = str(html, "#srName", localize("SituationalAdjustment"));
          const path = str(html, "#srPath");
          const value = num(html, "#srValue", 1);
          const rounds = Math.max(0, Math.floor(num(html, "#srRounds", 10)));
          const details = [];
          for (const recipient of recipients) {
            await createTemporaryEffect(recipient, name, [{
              key: path,
              mode: CONST.ACTIVE_EFFECT_MODES.ADD,
              value: String(value),
              priority: 20,
            }], { rounds });
            if (path === "system.conditions.vida.bonus" && checked(html, "#srTempVida") && value > 0) await addTemporaryVida(recipient, value);
            details.push({ label: recipient.name, value: bonusValue(value) });
          }
          await postSimpleCard(actor, {
            title: name,
            subtitle: recipients.map(recipient => recipient.name).join(", "),
            total: bonusValue(value),
            verdict: localize("TemporaryAdjustmentApplied"),
            details,
            extraClass: "sr-compact-card",
          });
        },
      },
      cancel: { label: localize("Cancel") },
    },
    default: "ok",
  }).render(true);
}

export async function runCommerceMacro() {
  new DialogV1({
    title: localize("CommerceDialog"),
    content: `
      <form>
        <div class="form-group"><label>${localize("BasePriceCurrency")}</label><input id="srPrice" type="number" value="100" min="0" step="1" /></div>
        <div class="form-group">
          <label>${localize("Operation")}</label>
          <select id="srMode"><option value="buy">${localize("BuyWithDiscount")}</option><option value="sell">${localize("SellWithBonus")}</option></select>
        </div>
      </form>
    `,
    buttons: {
      ok: {
        label: localize("Calculate"),
        callback: async html => {
          const price = Math.max(0, num(html, "#srPrice", 0));
          const mode = str(html, "#srMode", "buy");
          const finalPrice = Math.round(price * (mode === "buy" ? 0.75 : 1.25));
          await ChatMessage.create({
            content: renderRollCard({
              title: localize("SkillCommerce"),
              subtitle: localize(mode === "buy" ? "Buy" : "Sell"),
              total: `$${finalPrice}`,
              verdict: localize(mode === "buy" ? "BuyDiscount" : "SellBonus"),
              details: [{ label: localize("BasePrice"), value: `$${price}` }, { label: localize("FinalPrice"), value: `$${finalPrice}` }],
              extraClass: "sr-compact-card",
            }),
          });
        },
      },
      cancel: { label: localize("Cancel") },
    },
    default: "ok",
  }).render(true);
}
