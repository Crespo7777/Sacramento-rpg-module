import {
  SacramentoCharacterData,
  SacramentoNPCData,
  SacramentoMountData,
  SacramentoWeaponData,
  SacramentoArmorData,
  SacramentoGearData,
  SacramentoConsumableData,
  SacramentoSkillData,
  SacramentoSignCardData,
} from "./data-models.mjs";

import { SacramentoActor } from "./documents/actor.mjs";
import { SacramentoItem } from "./documents/item.mjs";

import { SacramentoCharacterSheet } from "./sheets/character-sheet.mjs";
import { SacramentoNPCSheet } from "./sheets/npc-sheet.mjs";
import { SacramentoMountSheet } from "./sheets/mount-sheet.mjs";
import { SacramentoItemSheet } from "./sheets/item-sheet.mjs";
import { ActorSheetV1, DialogV1, ItemSheetV1 } from "./compat/foundry-v1.mjs";

import { SACRAMENTO } from "./helpers/config.mjs";
import { registerHandlebarsHelpers, preloadTemplates } from "./helpers/templates.mjs";
import { bonusValue, getTargetData, registerChatCardListeners, renderDorOverflowCard, renderRollCard } from "./helpers/chat.mjs";
import * as skillMacros from "./helpers/skill-macros.mjs";
import {
  isActiveGMExecutor,
  migrateExistingActorsAndTokens,
  TOKEN_VISION_MIGRATION_SETTING,
} from "./helpers/token-config.mjs";
import { localize } from "./helpers/i18n.mjs";

Hooks.once("init", function () {
  game.sacramento = {
    SacramentoActor,
    SacramentoItem,
    bonusValue,
    getTargetData,
    renderDorOverflowCard,
    renderRollCard,
    skillMacros,
  };

  CONFIG.SACRAMENTO = SACRAMENTO;

  CONFIG.Actor.dataModels.character = SacramentoCharacterData;
  CONFIG.Actor.dataModels.npc = SacramentoNPCData;
  CONFIG.Actor.dataModels.mount = SacramentoMountData;

  CONFIG.Item.dataModels.weapon = SacramentoWeaponData;
  CONFIG.Item.dataModels.armor = SacramentoArmorData;
  CONFIG.Item.dataModels.gear = SacramentoGearData;
  CONFIG.Item.dataModels.consumable = SacramentoConsumableData;
  CONFIG.Item.dataModels.skill = SacramentoSkillData;
  CONFIG.Item.dataModels.signcard = SacramentoSignCardData;

  CONFIG.Actor.documentClass = SacramentoActor;
  CONFIG.Item.documentClass = SacramentoItem;

  const { DocumentSheetConfig } = foundry.applications.apps;
  DocumentSheetConfig.unregisterSheet(foundry.documents.Actor, "core", ActorSheetV1);
  DocumentSheetConfig.registerSheet(foundry.documents.Actor, "sacramento-rpg", SacramentoCharacterSheet, {
    types: ["character"],
    makeDefault: true,
    label: "SACRAMENTO.SheetCharacter",
  });
  DocumentSheetConfig.registerSheet(foundry.documents.Actor, "sacramento-rpg", SacramentoNPCSheet, {
    types: ["npc"],
    makeDefault: true,
    label: "SACRAMENTO.SheetNPC",
  });
  DocumentSheetConfig.registerSheet(foundry.documents.Actor, "sacramento-rpg", SacramentoMountSheet, {
    types: ["mount"],
    makeDefault: true,
    label: "SACRAMENTO.SheetMount",
  });

  DocumentSheetConfig.unregisterSheet(foundry.documents.Item, "core", ItemSheetV1);
  DocumentSheetConfig.registerSheet(foundry.documents.Item, "sacramento-rpg", SacramentoItemSheet, {
    makeDefault: true,
    label: "SACRAMENTO.SheetItem",
  });

  registerHandlebarsHelpers();
  preloadTemplates();
  registerChatCardListeners();

  
  game.settings.register("sacramento-rpg", "welcomeMessageShown", {
    name: "Welcome Message Shown",
    hint: "Track if the welcome message has been shown for this world.",
    scope: "world",
    config: false,
    type: Boolean,
    default: false
  });

  game.settings.register("sacramento-rpg", TOKEN_VISION_MIGRATION_SETTING, {
    name: "Default Token Vision Migration Version",
    hint: "Track the completed migration version for default token vision.",
    scope: "world",
    config: false,
    type: Number,
    default: 0
  });
});

Hooks.once("ready", async function () {
  if (!isActiveGMExecutor(game.user, game.users.activeGM)) return;

  await migrateExistingActorsAndTokens();

  
  const shown = game.settings.get("sacramento-rpg", "welcomeMessageShown");
  if (shown) return;

  
  const content = `
    <div class="sacramento-rpg welcome-card" style="
      background: radial-gradient(circle at 50% 30%, #fdf9f2 0%, #f6eeda 60%, #eadcae 100%);
      border: 1px solid rgba(73, 56, 34, 0.4);
      border-radius: 5px;
      box-shadow: inset 0 0 15px rgba(73, 56, 34, 0.25), 0 2px 4px rgba(0, 0, 0, 0.15);
      padding: 12px;
      font-family: 'Crimson Text', serif;
      color: #2b1d11;
      font-size: 14.5px;
    ">
      <h3 style="
        font-family: 'Rye', serif;
        text-align: center;
        border-bottom: 1px solid rgba(73, 56, 34, 0.3);
        margin: 0 0 10px 0;
        padding-bottom: 6px;
        color: #4e3c29;
        font-weight: normal;
        text-transform: uppercase;
        font-size: 1.25em;
        letter-spacing: 0.5px;
        text-shadow: 1px 1px 0px rgba(255, 255, 255, 0.6);
      ">
        ${localize("WelcomeTitle")}
      </h3>
      
      <p style="text-align: justify; line-height: 1.35; margin: 0 0 10px 0;">
        ${localize("WelcomeIntro")}
      </p>
      
      <div style="
        background: rgba(108, 89, 63, 0.05);
        border: 1px solid rgba(73, 56, 34, 0.25);
        border-radius: 4px;
        padding: 8px 10px;
        margin-bottom: 10px;
      ">
        <h4 style="
          margin: 0 0 6px 0;
          color: #4e3c29;
          font-weight: bold;
          font-family: 'Rye', serif;
          font-size: 0.9em;
          border-bottom: 1px dashed rgba(73, 56, 34, 0.2);
          padding-bottom: 2px;
        ">
          ${localize("WelcomeQuickRules")}
        </h4>
        
        <div style="margin-bottom: 8px;">
          <div style="font-weight: bold; color: #4e3c29; font-size: 0.95em;">
            ${localize("WelcomeNPCPower")}
          </div>
          <div style="padding-left: 10px; font-size: 0.9em; line-height: 1.3; color: #3c2f21;">
            ${localize("WelcomeNPCPowerText")}
            <div style="margin-top: 2px;">• ${localize("Vida")}: <strong style="color: #9e2a2a;">NdC &times; 3</strong></div>
            <div>• ${localize("Acoes")}: <strong style="color: #9e2a2a;">NdC + 1</strong></div>
            <div>• ${localize("TestsAttacks")}: <strong style="color: #9e2a2a;">1d6 + NdC</strong></div>
          </div>
        </div>

        <div>
          <div style="font-weight: bold; color: #4e3c29; font-size: 0.95em;">
            ${localize("WelcomeTargetNumber")}
          </div>
          <div style="padding-left: 10px; font-size: 0.9em; line-height: 1.3; color: #3c2f21;">
            ${localize("WelcomeStandardDifficultyText")}
          </div>
        </div>
      </div>

      <div style="
        border-top: 1px solid rgba(73, 56, 34, 0.25);
        padding-top: 8px;
        font-size: 0.85em;
        line-height: 1.4;
      ">
        <span style="display: block; font-weight: bold; color: #4e3c29; font-family: 'Rye', serif; font-size: 0.9em; margin-bottom: 2px;">${localize("WelcomeSupport")}</span>
        <span style="display: block;">💬 <strong>${localize("Discord")}:</strong> <a href="https://discord.com" target="_blank" style="color: #9e2a2a; font-weight: bold; text-decoration: none;">crespoh</a></span>
        <span style="display: block;">📧 <strong>${localize("Email")}:</strong> <a href="mailto:projettosrpg@gmail.com" style="color: #9e2a2a; font-weight: bold; text-decoration: none;">projettosrpg@gmail.com</a></span>
      </div>
    </div>
  `;

  
  await ChatMessage.create({
    content: content,
    whisper: [game.user.id]
  });

  
  new DialogV1({
    title: localize("WelcomeTitle"),
    content: content,
    buttons: {
      close: {
        label: localize("StartAdventure"),
        callback: () => {}
      }
    },
    default: "close"
  }, {
    width: 480,
    classes: ["sacramento-rpg", "sheet", "welcome-dialog"]
  }).render(true);

  
  await game.settings.set("sacramento-rpg", "welcomeMessageShown", true);
});
