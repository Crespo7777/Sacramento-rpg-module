
import { ItemSheetV1 } from "../compat/foundry-v1.mjs";

export class SacramentoItemSheet extends ItemSheetV1 {

    static get defaultOptions() {
    return foundry.utils.mergeObject(super.defaultOptions, {
      classes: ["sacramento-rpg", "sheet", "item"],
      template: "systems/sacramento-rpg/templates/item/item-sheet.hbs",
      width: 600,
      height: 520,
      tabs: [{ navSelector: ".sheet-tabs", contentSelector: ".sheet-body", initial: "details" }],
    });
  }

  async getData(options) {
    const context = await super.getData(options);
    context.config = CONFIG.SACRAMENTO;
    context.systemData = this.item.system;
    context.itemType = this.item.type;
    context.isEmbedded = this.item.isEmbedded;
    return context;
  }

    activateListeners(html) {
    super.activateListeners(html);

    const root = html instanceof jQuery ? html[0] : html;
    const textareas = root?.querySelectorAll?.(".item-description-input") ?? [];
    textareas.forEach(textarea => this._resizeDescriptionInput(textarea));

    if (!this.isEditable) return;
    textareas.forEach(textarea =>
      textarea.addEventListener("input", event => this._resizeDescriptionInput(event.currentTarget))
    );
  }

  _resizeDescriptionInput(textarea) {
    if (!textarea) return;
    textarea.style.height = "auto";
    textarea.style.height = `${textarea.scrollHeight}px`;
  }
}
