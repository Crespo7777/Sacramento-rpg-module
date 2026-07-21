// The current sheet templates and listener lifecycle are ApplicationV1-based.
// Keep the compatibility bridge centralized while v13 and v14 still expose it.
export const ActorSheetV1 = foundry.appv1.sheets.ActorSheet;
export const ItemSheetV1 = foundry.appv1.sheets.ItemSheet;
export const DialogV1 = foundry.appv1.api.Dialog;
