import { bonusValue, getTargetData, renderDorOverflowCard, renderRollCard } from "./chat.mjs";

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
  if (!source || source === "manual") return { label: "Manual", bonus: 0 };
  if (source === "npc.ndc") return { label: "NdC", bonus: actorBonus(actor, "npc") };

  const [kind, key] = source.split(".");
  const config = kind === "attribute" ? CONFIG.SACRAMENTO.attributes : CONFIG.SACRAMENTO.antecedentes;
  const label = game.i18n.localize(config?.[key] ?? key);
  return { label, bonus: actorBonus(actor, kind, key) };
}

function damageTypeLabel(type) {
  return type === "vida" ? "Vida" : "Dor";
}

function weaponOptions(actor) {
  const weapons = Array.from(actor?.items?.values?.() ?? []).filter(item => item.type === "weapon");
  const equipped = weapons.find(item => item.system?.equipped) ?? weapons[0] ?? null;
  const options = [
    `<option value="" ${equipped ? "" : "selected"}>Sem arma / manual</option>`,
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
    label: "Ataque",
    testBonus: 0,
    damageBonus: 0,
    fixedBaseDamage: null,
    bonusSource: "antecedente.violencia",
    na: 6,
    note: "",
  };

  switch (mode) {
    case "armasNatureza":
      return { ...preset, label: "Armas da Natureza", damageBonus: fisico, note: `+${fisico} dano por Físico com arma rústica.` };
    case "ataqueSacana":
      return { ...preset, label: "Ataque Sacana", damageBonus: levelValue(level, { 1: 1, 3: 3, 6: 6 }), note: "Use apenas quando o ataque surpresa com lâmina oculta se aplica." };
    case "brigaPequena":
      return { ...preset, label: "Briga de Bar", fixedBaseDamage: 3, note: "Objeto improvisado pequeno/médio: 3 de dano." };
    case "brigaGrande":
      return { ...preset, label: "Briga de Bar", testBonus: -1, fixedBaseDamage: 1, note: "Objeto improvisado grande: 1 de dano e -1 no teste de Violência." };
    case "dedoQuente":
      return { ...preset, label: "Dedo Quente", testBonus: 1, damageBonus: levelValue(level, { 1: 1, 3: 2, 6: 3 }), note: "Use com revólver; bônus de dano apenas contra alvo sem cobertura." };
    case "furia":
      return { ...preset, label: "Fúria dos Aflitos", damageBonus: 3, note: "+3 dano corpo a corpo; reduza sua Defesa em 1 até o fim do combate." };
    case "marretada":
      return { ...preset, label: "Marretada", damageBonus: fisico, note: `Ataque desarmado: +${fisico} dano por Físico.` };
    case "punhosOriente":
      return { ...preset, label: "Punhos do Oriente", fixedBaseDamage: 1, note: "Ataque desarmado feito com Movimento; ajuste o dano base se a cena exigir." };
    case "quebraOssos":
      return { ...preset, label: "Quebra-Ossos", damageBonus: levelValue(level, { 1: 1, 3: 2, 6: 3 }), note: "Gasta 1 Movimento + 1 Ação de Combate; pode imobilizar ou aumentar dano." };
    case "valeiMe":
      return { ...preset, label: "Valei-me", damageBonus: levelValue(level, { 1: 1, 3: 2, 6: 3 }), bonusSource: "antecedente.tradicao", na: 7, note: "Explosivo improvisado: NA 7, gasta 2 Ações de Combate + 1 Movimento por explosivo." };
    case "zoiGaviao":
      return { ...preset, label: "Zói de Gavião", testBonus: 1, damageBonus: levelValue(level, { 1: 1, 3: 2, 6: 3 }), note: "Use com fuzil/arco longo; bônus de dano apenas em posição vantajosa." };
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
  if (!actor) return ui.notifications.warn("Selecione um token ou configure um personagem do usuário.");

  const { equipped, html: weaponSelect } = weaponOptions(actor);
  const baseDamage = Number(equipped?.system?.damage ?? 1) || 1;
  const damageType = equipped?.system?.damageType ?? "vida";
  const target = getTargetData();

  new Dialog({
    title: "Sacramento - Ataque com habilidade",
    content: `
      <form class="sacramento-dialog">
        <div class="form-group">
          <label>Habilidade</label>
          <select id="srMode">
            <option value="">Ataque normal com ajuste manual</option>
            <option value="armasNatureza">Armas da Natureza</option>
            <option value="ataqueSacana">Ataque Sacana</option>
            <option value="brigaPequena">Briga de Bar - objeto pequeno/médio</option>
            <option value="brigaGrande">Briga de Bar - objeto grande</option>
            <option value="dedoQuente">Dedo Quente</option>
            <option value="furia">Fúria dos Aflitos</option>
            <option value="marretada">Marretada</option>
            <option value="punhosOriente">Punhos do Oriente</option>
            <option value="quebraOssos">Quebra-Ossos</option>
            <option value="valeiMe">Valei-me</option>
            <option value="zoiGaviao">Zói de Gavião</option>
          </select>
        </div>
        <div class="form-group"><label>Arma/base</label><select id="srWeapon">${weaponSelect}</select></div>
        <div class="form-group"><label>Dano base</label><input id="srBaseDamage" type="number" value="${baseDamage}" min="0" step="1" /></div>
        <div class="form-group">
          <label>Tipo de dano</label>
          <select id="srDamageType">
            <option value="vida" ${damageType === "vida" ? "selected" : ""}>Vida</option>
            <option value="dor" ${damageType === "dor" ? "selected" : ""}>Dor</option>
          </select>
        </div>
        <div class="form-group"><label>Ajuste extra no teste</label><input id="srExtraTest" type="number" value="0" step="1" /></div>
        <div class="form-group"><label>Ajuste extra no dano</label><input id="srExtraDamage" type="number" value="0" step="1" /></div>
        <div class="form-group"><label>NA sem alvo</label><input id="srNa" type="number" value="${target ? target.defense : 6}" min="2" step="1" /></div>
        <div class="form-group"><label><input id="srApplyFury" type="checkbox" /> Aplicar -1 Defesa por Fúria dos Aflitos</label></div>
        <fieldset>
          <legend>Condições de habilidade</legend>
          <label><input id="srDedoNoCover" type="checkbox" /> Dedo Quente: alvo sem cobertura</label>
          <label><input id="srZoiAdvantage" type="checkbox" /> Zói de Gavião: posição vantajosa com fuzil/arco longo</label>
        </fieldset>
        <p class="notes">Alvo atual: <strong>${esc(target?.name ?? "nenhum")}</strong>. O botão de dano só aparece se o ataque acertar um alvo marcado.</p>
      </form>
    `,
    buttons: {
      ok: {
        label: "Rolar",
        callback: async html => {
          const mode = str(html, "#srMode");
          const preset = skillAttackPreset(actor, mode);
          const weapon = actor.items.get(str(html, "#srWeapon"));
          if (mode === "dedoQuente" && !isRevolverWeapon(weapon)) return ui.notifications.warn("Dedo Quente exige revólver.");
          if (mode === "zoiGaviao" && !isFuzilOrLongbow(weapon)) return ui.notifications.warn("Zói de Gavião exige fuzil ou arco longo.");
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
            if (ammo <= 0) return ui.notifications.warn(`${weapon.name} está sem munição.`);
            await weapon.update({ "system.ammoCurrent": Math.max(0, ammo - 1) });
          }

          if (mode === "furia" && checked(html, "#srApplyFury")) {
            await createTemporaryEffect(actor, "Fúria dos Aflitos (-1 Defesa)", [{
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
          const title = weapon?.name || preset.label || "Ataque";
          const damageLabel = damageTypeLabel(finalDamageType);
          const details = [
            ...(finalTarget ? [{ label: "Alvo", value: finalTarget.name }] : []),
            { label: "Habilidade", value: preset.label },
            { label: "Dano", value: `${damage} ${damageLabel}` },
          ];
          if (conditionalSkill) details.push({ label: "Condição de dano", value: conditionDamageApplies ? "aplicada" : "não aplicada" });
          if (preset.note) details.push({ label: "Regra", value: preset.note });
          if (weapon?.system?.weaponType === "firearm") {
            details.push({ label: "Munição", value: `${Math.max(0, Number(weapon.system.ammoCurrent ?? 0))}/${weapon.system.ammoMax}` });
          }

          await roll.toMessage({
            speaker: speakerFor(actor),
            flavor: finalTarget ? `${actor.name} ataca ${finalTarget.name} com ${title}` : `${actor.name} usa ${preset.label}`,
            content: renderRollCard({
              title,
              subtitle: finalTarget ? `${actor.name} → ${finalTarget.name}` : `${actor.name} → sem alvo`,
              total: roll.total,
              breakdown: [
                { label: "d6", value: d6 },
                { label: source.label, value: bonusValue(source.bonus) },
                ...(preset.testBonus ? [{ label: "Habilidade", value: bonusValue(preset.testBonus) }] : []),
                ...(num(html, "#srExtraTest", 0) ? [{ label: "Ajuste", value: bonusValue(num(html, "#srExtraTest", 0)) }] : []),
              ],
              verdict: autoFail ? "Falha automática (1)" : success ? (finalTarget ? `ACERTOU (Defesa ${threshold})` : "Sucesso") : (finalTarget ? `ERROU (Defesa ${threshold})` : "Fracasso"),
              success,
              details,
              actions: success && finalTarget?.uuid && damage > 0 ? [{
                id: `skill-damage-${Date.now()}`,
                type: "damage",
                className: "sr-apply-damage",
                label: `Aplicar ${damage} ${damageLabel}`,
                targetUuid: finalTarget.uuid,
                targetName: finalTarget.name,
                damage,
                damageType: finalDamageType,
                sourceType: damageSourceFromWeapon(weapon, mode),
              }] : [],
              extraClass: "weapon-roll",
            }),
          });
        },
      },
      cancel: { label: "Cancelar" },
    },
    default: "ok",
  }).render(true);
}

export async function runGatilhoFuriosoMacro() {
  const actor = selectedActor();
  if (!actor) return ui.notifications.warn("Selecione o token atacante.");
  const firearms = Array.from(actor.items.values()).filter(item => item.type === "weapon" && item.system?.weaponType === "firearm" && isRevolverWeapon(item));
  if (!firearms.length) return ui.notifications.warn(`${actor.name} não possui revólver para Gatilho Furioso.`);
  const equipped = firearms.find(item => item.system?.equipped) ?? firearms[0];

  new Dialog({
    title: "Sacramento - Gatilho Furioso",
    content: `
      <form>
        <div class="form-group">
          <label>Arma</label>
          <select id="srWeapon">${firearms.map(item => `<option value="${esc(item.id)}" ${item.id === equipped.id ? "selected" : ""}>${esc(item.name)} (${item.system.ammoCurrent}/${item.system.ammoMax})</option>`).join("")}</select>
        </div>
        <div class="form-group"><label>Tiros</label><input id="srShots" type="number" value="2" min="2" step="1" /></div>
        <p class="notes">Gasta 1 Ação de Combate e 1 Movimento. Use apenas com revólver; cada tiro gera seu próprio card com botão de dano.</p>
      </form>
    `,
    buttons: {
      ok: {
        label: "Disparar",
        callback: async html => {
          const weapon = actor.items.get(str(html, "#srWeapon")) ?? equipped;
          const shots = Math.max(2, Math.floor(num(html, "#srShots", 2)));
          const ammo = Number(weapon.system?.ammoCurrent ?? 0);
          if (ammo < shots) return ui.notifications.warn(`${weapon.name} não tem munição suficiente para ${shots} tiros.`);
          await postSimpleCard(actor, {
            title: "Gatilho Furioso",
            subtitle: actor.name,
            total: shots,
            verdict: `${shots} tiros com ${weapon.name}`,
            details: [{ label: "Custo", value: "1 Ação de Combate + 1 Movimento" }],
            extraClass: "sr-compact-card",
          });
          for (let i = 0; i < shots; i++) await weapon.roll();
        },
      },
      cancel: { label: "Cancelar" },
    },
    default: "ok",
  }).render(true);
}

const BEST_OF_TWO = {
  asNaManga: ["Às na Manga", "manual", "Jogos de cartas: role 2d6 e use o melhor."],
  bocaNaBotija: ["Boca na Botija", "antecedente.atencao", "Atenção: surpresa não reduz sua Defesa."],
  chamego: ["Chamego", "manual", "Laço: alvo sofre -1 para escapar."],
  fogoNoCeu: ["Fogo no Céu", "antecedente.tradicao", "Explosivos: falha crítica não explode na própria mão."],
  fumacaNaAgua: ["Fumaça na Água", "antecedente.roubo", "Furtar, esconder-se ou agir em silêncio."],
  galopeCerteiro: ["Galope Certeiro", "antecedente.montaria", "Teste de Montaria no próprio animal."],
  naoVaiDoer: ["Não Vai Doer Nadinha", "antecedente.medicina", "Medicina: cura adicional por nível deve ser somada na macro de cura."],
  naturalNatureza: ["Natural da Natureza", "antecedente.suor", "Suor: abrigo, plantas e comida em ermos podem dispensar teste."],
  sabiaImperatriz: ["Sabiá Imperatriz", "antecedente.negocios", "Negócios."],
  salveSeQuemPuder: ["Salve-se Quem Puder", "manual", "Fuga: +1 Movimento apenas para escapar."],
  zoiCoruja: ["Zói de Coruja", "antecedente.tradicao", "Tradição para lembrar conhecimento."],
};

export async function runBestOfTwoTestMacro() {
  const actor = selectedActor();
  if (!actor) return ui.notifications.warn("Selecione um token ou configure um personagem do usuário.");

  new Dialog({
    title: "Sacramento - Habilidade 2d6 melhor",
    content: `
      <form>
        <div class="form-group">
          <label>Habilidade</label>
          <select id="srAbility">
            ${Object.entries(BEST_OF_TWO).map(([key, value]) => `<option value="${key}">${esc(value[0])}</option>`).join("")}
          </select>
        </div>
        <div class="form-group"><label>Bônus manual/extra</label><input id="srExtra" type="number" value="0" step="1" /></div>
        <div class="form-group"><label>NA</label><input id="srNa" type="number" value="6" min="2" step="1" /></div>
      </form>
    `,
    buttons: {
      ok: {
        label: "Rolar",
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
            flavor: `${actor.name} — ${ability[0]}`,
            content: renderRollCard({
              title: ability[0],
              subtitle: "2d6, usa o melhor",
              total,
              breakdown: [
                { label: "dado 1", value: dice[0] },
                { label: "dado 2", value: dice[1] },
                { label: "melhor", value: best },
                { label: source.label, value: bonusValue(source.bonus) },
                ...(extra ? [{ label: "Ajuste", value: bonusValue(extra) }] : []),
              ],
              verdict: success ? "Sucesso" : "Fracasso",
              success,
              details: [{ label: "NA", value: na }, { label: "Regra", value: ability[2] }],
              extraClass: "sr-compact-card",
            }),
          });
        },
      },
      cancel: { label: "Cancelar" },
    },
    default: "ok",
  }).render(true);
}

const SUITS = {
  hearts: { label: "Copas", effect: "+2 Ações de Combate", changes: [{ key: "system.conditions.acoes.bonus", value: "2" }] },
  diamonds: { label: "Ouros", effect: "+2 Movimentos", changes: [{ key: "system.conditions.movimento.bonus", value: "2" }] },
  clubs: { label: "Paus", effect: "+1 em Violência", changes: [{ key: "system.antecedentes.violencia.value", value: "1" }] },
  spades: { label: "Espadas", effect: "+2 Vida temporária", changes: [{ key: "system.conditions.vida.bonus", value: "2" }], tempVida: 2 },
};

export async function runSuitBenefitMacro() {
  const actor = selectedActor();
  if (!actor) return ui.notifications.warn("Selecione o token do personagem.");
  const level = actorLevel(actor);
  const access = cancaoBenefitAccess(level);

  new Dialog({
    title: "Sacramento - Sorte/Canção",
    content: `
      <form>
        <div class="form-group">
          <label>Modo</label>
          <select id="srMode">
            <option value="sorte">Sorte dos Covardes</option>
            <option value="cancao">Canção da Emoção</option>
          </select>
        </div>
        <div class="form-group">
          <label>Naipe (Sorte)</label>
          <select id="srSuit">
            <option value="random">Sortear 1d4</option>
            ${Object.entries(SUITS).map(([key, suit]) => `<option value="${key}">${suit.label} - ${suit.effect}</option>`).join("")}
          </select>
        </div>
        <fieldset>
          <legend>Benefícios da Canção (nível ${level})</legend>
          <label><input type="checkbox" id="srMove" ${access.move ? "" : "disabled"} /> +1 Movimento (nível 1)</label>
          <label><input type="checkbox" id="srAction" ${access.action ? "" : "disabled"} /> +1 Ação de Combate (nível 3)</label>
          <label><input type="checkbox" id="srViolence" ${access.violence ? "" : "disabled"} /> +1 Violência (nível 4)</label>
          <label><input type="checkbox" id="srVida" ${access.vida ? "" : "disabled"} /> +3 Vida temporária (nível 6)</label>
        </fieldset>
        <div class="form-group"><label>Duração em rodadas</label><input id="srRounds" type="number" value="10" min="0" step="1" /></div>
        <p class="notes">Canção aplica nos alvos marcados; se não houver alvo, aplica no token selecionado.</p>
      </form>
    `,
    buttons: {
      ok: {
        label: "Aplicar",
        callback: async html => {
          const mode = str(html, "#srMode", "sorte");
          const rounds = Math.max(0, Math.floor(num(html, "#srRounds", 10)));

          if (mode === "sorte") {
            if (!canUseSorteDosCovardes(actor)) return ui.notifications.warn("Sorte dos Covardes exige Intelecto no máximo 1 e Violência no máximo 2.");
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
            await createTemporaryEffect(actor, `Sorte dos Covardes - ${suit.label}`, changes, { rounds, icon: "icons/svg/card-joker.svg" });
            if (suit.tempVida) await addTemporaryVida(actor, suit.tempVida);
            return postSimpleCard(actor, {
              title: "Sorte dos Covardes",
              subtitle: actor.name,
              total: roll?.total ?? suit.label,
              verdict: `${suit.label}: ${suit.effect}`,
              details: [{ label: "Duração", value: rounds ? `${rounds} rodadas` : "sem duração automática" }],
              extraClass: "sr-compact-card",
            });
          }

          const recipients = targetActors();
          const changes = [];
          const details = [];
          let tempVida = 0;
          if (checked(html, "#srMove")) {
            if (!access.move) return ui.notifications.warn("Canção da Emoção: +1 Movimento exige nível 1.");
            changes.push({ key: "system.conditions.movimento.bonus", mode: CONST.ACTIVE_EFFECT_MODES.ADD, value: "1", priority: 20 });
            details.push({ label: "Movimento", value: "+1" });
          }
          if (checked(html, "#srAction")) {
            if (!access.action) return ui.notifications.warn("Canção da Emoção: +1 Ação de Combate exige nível 3.");
            changes.push({ key: "system.conditions.acoes.bonus", mode: CONST.ACTIVE_EFFECT_MODES.ADD, value: "1", priority: 20 });
            details.push({ label: "Ação", value: "+1" });
          }
          if (checked(html, "#srViolence")) {
            if (!access.violence) return ui.notifications.warn("Canção da Emoção: +1 Violência exige nível 4.");
            changes.push({ key: "system.antecedentes.violencia.value", mode: CONST.ACTIVE_EFFECT_MODES.ADD, value: "1", priority: 20 });
            details.push({ label: "Violência", value: "+1" });
          }
          if (checked(html, "#srVida")) {
            if (!access.vida) return ui.notifications.warn("Canção da Emoção: +3 Vida temporária exige nível 6.");
            changes.push({ key: "system.conditions.vida.bonus", mode: CONST.ACTIVE_EFFECT_MODES.ADD, value: "3", priority: 20 });
            details.push({ label: "Vida temporária", value: "+3" });
            tempVida = 3;
          }
          if (!changes.length) return ui.notifications.warn("Escolha pelo menos um benefício.");
          for (const recipient of recipients) {
            await createTemporaryEffect(recipient, "Canção da Emoção", changes, { rounds, icon: "icons/svg/music.svg" });
            if (tempVida) await addTemporaryVida(recipient, tempVida);
          }
          return postSimpleCard(actor, {
            title: "Canção da Emoção",
            subtitle: recipients.map(recipient => recipient.name).join(", "),
            total: recipients.length,
            verdict: "Benefício aplicado",
            details,
            extraClass: "sr-compact-card",
          });
        },
      },
      cancel: { label: "Cancelar" },
    },
    default: "ok",
  }).render(true);
}

export async function runSpecialInitiativeMacro() {
  const actor = selectedActor();
  if (!actor) return ui.notifications.warn("Selecione um token.");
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
    flavor: `${actor.name} — iniciativa especial`,
    content: renderRollCard({
      title: "Iniciativa especial",
      subtitle: "Coldre de Sabão / Redenção",
      total: `${low} / ${high}`,
      breakdown: [
        { label: "dado 1", value: dice[0] },
        { label: "dado 2", value: dice[1] },
        { label: "Bônus", value: bonusValue(bonus) },
      ],
      verdict: "Escolha menor ou maior conforme a estratégia",
      details: [{ label: "Menor", value: low }, { label: "Maior", value: high }],
      extraClass: "sr-compact-card",
    }),
  });

  if (!combatant || !game.user.isGM) return;
  new Dialog({
    title: "Aplicar iniciativa",
    content: `<p>Aplicar qual valor no Combat Tracker para <strong>${esc(actor.name)}</strong>?</p>`,
    buttons: {
      low: { label: `Menor (${low})`, callback: () => game.combat.setInitiative(combatant.id, low) },
      high: { label: `Maior (${high})`, callback: () => game.combat.setInitiative(combatant.id, high) },
      none: { label: "Só mostrar" },
    },
    default: "high",
  }).render(true);
}

export async function runLivramentoMacro() {
  const actor = selectedActor();
  if (!actor) return ui.notifications.warn("Selecione o personagem.");
  const vida = actor.system?.conditions?.vida;
  if (!vida) return ui.notifications.warn("Este ator não possui Vida.");

  const ok = await Dialog.confirm({
    title: "Sacramento - Livramento",
    content: `<p>Aplicar <strong>Livramento</strong> em ${esc(actor.name)}? A Vida recupera 2 e o Teste de Morte é evitado nesta primeira queda.</p>`,
    yes: () => true,
    no: () => false,
    defaultYes: true,
  });
  if (!ok) return;

  const before = Number(vida.value ?? 0) || 0;
  const max = Number(vida.max ?? before) || before;
  const after = Math.min(max, before + 2);
  await actor.update({ "system.conditions.vida.value": after });
  await createTemporaryEffect(actor, "Livramento usado neste combate", [{
    key: "flags.sacramento-rpg.livramentoUsado",
    mode: CONST.ACTIVE_EFFECT_MODES.OVERRIDE,
    value: "true",
    priority: 20,
  }], { rounds: 10, icon: "icons/svg/angel.svg" });
  await postSimpleCard(actor, {
    title: "Livramento",
    subtitle: actor.name,
    total: "+2",
    verdict: "Teste de Morte evitado",
    details: [{ label: "Vida", value: `${before} → ${after}` }, { label: "Aviso", value: "Se cair de novo no mesmo combate, teste morte normalmente." }],
    extraClass: "sr-compact-card",
  });
}

export async function runSkillHealMacro() {
  const healer = selectedActor();
  const recipients = targetActors();
  if (!healer || !recipients.length) return ui.notifications.warn("Selecione o curandeiro e marque o alvo, ou selecione quem será curado.");

  const level = actorLevel(healer);
  const medicineBonus = levelValue(level, { 1: 1, 3: 2, 6: 3 });

  new Dialog({
    title: "Sacramento - Cura de habilidade",
    content: `
      <form>
        <div class="form-group">
          <label>Fonte</label>
          <select id="srSource">
            <option value="cuspe">Cuspe e Cola</option>
            <option value="medicina">Não Vai Doer Nadinha</option>
            <option value="manual">Cura manual</option>
          </select>
        </div>
        <div class="form-group"><label>Cura base</label><input id="srBase" type="number" value="1" min="0" step="1" /></div>
        <div class="form-group"><label>Bônus extra</label><input id="srExtra" type="number" value="0" min="0" step="1" /></div>
        <div class="form-group"><label><input id="srMedicineBonus" type="checkbox" /> Somar bônus de Não Vai Doer Nadinha (+${medicineBonus})</label></div>
        <p class="notes">Alvo(s): ${esc(recipients.map(actor => actor.name).join(", "))}</p>
      </form>
    `,
    buttons: {
      ok: {
        label: "Curar",
        callback: async html => {
          const source = str(html, "#srSource", "cuspe");
          const amount = Math.max(0, Math.floor(num(html, "#srBase", 1) + num(html, "#srExtra", 0) + (checked(html, "#srMedicineBonus") ? medicineBonus : 0)));
          if (!amount) return ui.notifications.warn("Cura precisa ser maior que 0.");
          const details = [];
          for (const recipient of recipients) {
            const before = recipient.system?.conditions?.vida?.value ?? 0;
            await recipient.applyManualHeal?.(amount);
            const after = recipient.system?.conditions?.vida?.value ?? before;
            details.push({ label: recipient.name, value: `${before} → ${after}` });
          }
          await postSimpleCard(healer, {
            title: source === "cuspe" ? "Cuspe e Cola" : source === "medicina" ? "Não Vai Doer Nadinha" : "Cura",
            subtitle: healer.name,
            total: amount,
            verdict: "Vida recuperada",
            details,
            extraClass: "sr-compact-card",
          });
        },
      },
      cancel: { label: "Cancelar" },
    },
    default: "ok",
  }).render(true);
}

export async function runPoisonMacro() {
  const actor = selectedActor();
  const targets = targetActors({ fallbackToSelected: false });
  if (!actor || !targets.length) return ui.notifications.warn("Selecione quem aplicou o veneno e marque o alvo.");

  new Dialog({
    title: "Sacramento - Veneno",
    content: `
      <form>
        <div class="form-group"><label>Dano por ação</label><input id="srDamage" type="number" value="1" min="1" step="1" /></div>
        <div class="form-group"><label>Ações realizadas pelo alvo</label><input id="srActions" type="number" value="1" min="1" step="1" /></div>
        <div class="form-group">
          <label>Tipo</label>
          <select id="srType"><option value="dor">Dor</option><option value="vida">Vida</option></select>
        </div>
      </form>
    `,
    buttons: {
      ok: {
        label: "Aplicar",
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
                title: "Veneno aplicado",
                subtitle: target.name,
                total: amount,
                verdict: type === "vida" ? "Vida reduzida" : "Dor marcada",
                details: [{ label: damageTypeLabel(type), value: `${before} → ${after}` }, { label: "Origem", value: "Sabugos e Peçonhas / veneno" }],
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
      cancel: { label: "Cancelar" },
    },
    default: "ok",
  }).render(true);
}

export async function runParrudezaMacro() {
  const actor = selectedActor();
  if (!actor) return ui.notifications.warn("Selecione o personagem.");

  new Dialog({
    title: "Sacramento - Parrudeza",
    content: `
      <form>
        <div class="form-group"><label>Vezes escolhida</label><input id="srRanks" type="number" value="1" min="1" step="1" /></div>
        <div class="form-group"><label><input id="srHealToo" type="checkbox" checked /> Aumentar Vida atual junto</label></div>
      </form>
    `,
    buttons: {
      ok: {
        label: "Aplicar",
        callback: async html => {
          const amount = Math.max(1, Math.floor(num(html, "#srRanks", 1))) * 2;
          const beforeBonus = Number(actor.system?.conditions?.vida?.bonus ?? 0) || 0;
          const beforeVida = Number(actor.system?.conditions?.vida?.value ?? 0) || 0;
          const update = { "system.conditions.vida.bonus": beforeBonus + amount };
          if (checked(html, "#srHealToo")) update["system.conditions.vida.value"] = beforeVida + amount;
          await actor.update(update);
          await postSimpleCard(actor, {
            title: "Parrudeza",
            subtitle: actor.name,
            total: `+${amount}`,
            verdict: "Vida máxima aumentada",
            details: [{ label: "Bônus de Vida", value: `${beforeBonus} → ${beforeBonus + amount}` }],
            extraClass: "sr-compact-card",
          });
        },
      },
      cancel: { label: "Cancelar" },
    },
    default: "ok",
  }).render(true);
}

export async function runTemporaryEffectMacro() {
  const actor = selectedActor();
  const recipients = targetActors();
  if (!actor || !recipients.length) return ui.notifications.warn("Selecione um token ou marque alvos.");

  new Dialog({
    title: "Sacramento - Ajuste temporário",
    content: `
      <form>
        <div class="form-group"><label>Nome</label><input id="srName" type="text" value="Ajuste situacional" /></div>
        <div class="form-group">
          <label>Ajuste</label>
          <select id="srPath">
            <option value="system.antecedentes.violencia.value">Violência</option>
            <option value="system.conditions.defesa.coverBonus">Defesa</option>
            <option value="system.conditions.movimento.bonus">Movimento</option>
            <option value="system.conditions.acoes.bonus">Ações de Combate</option>
            <option value="system.conditions.vida.bonus">Vida temporária/máxima</option>
          </select>
        </div>
        <div class="form-group"><label>Valor</label><input id="srValue" type="number" value="1" step="1" /></div>
        <div class="form-group"><label>Duração em rodadas</label><input id="srRounds" type="number" value="10" min="0" step="1" /></div>
        <div class="form-group"><label><input id="srTempVida" type="checkbox" /> Se for Vida, somar também na Vida atual</label></div>
      </form>
    `,
    buttons: {
      ok: {
        label: "Aplicar",
        callback: async html => {
          const name = str(html, "#srName", "Ajuste situacional");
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
            verdict: "Ajuste temporário aplicado",
            details,
            extraClass: "sr-compact-card",
          });
        },
      },
      cancel: { label: "Cancelar" },
    },
    default: "ok",
  }).render(true);
}

export async function runCommerceMacro() {
  new Dialog({
    title: "Sacramento - Comércio",
    content: `
      <form>
        <div class="form-group"><label>Preço base ($)</label><input id="srPrice" type="number" value="100" min="0" step="1" /></div>
        <div class="form-group">
          <label>Operação</label>
          <select id="srMode"><option value="buy">Compra com 25% desconto</option><option value="sell">Venda com 25% a mais</option></select>
        </div>
      </form>
    `,
    buttons: {
      ok: {
        label: "Calcular",
        callback: async html => {
          const price = Math.max(0, num(html, "#srPrice", 0));
          const mode = str(html, "#srMode", "buy");
          const finalPrice = Math.round(price * (mode === "buy" ? 0.75 : 1.25));
          await ChatMessage.create({
            content: renderRollCard({
              title: "Sorrisão, Chapéu na Mão",
              subtitle: mode === "buy" ? "Compra" : "Venda",
              total: `$${finalPrice}`,
              verdict: mode === "buy" ? "25% de desconto" : "25% a mais na venda",
              details: [{ label: "Preço base", value: `$${price}` }, { label: "Preço final", value: `$${finalPrice}` }],
              extraClass: "sr-compact-card",
            }),
          });
        },
      },
      cancel: { label: "Cancelar" },
    },
    default: "ok",
  }).render(true);
}
