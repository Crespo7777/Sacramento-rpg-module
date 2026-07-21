
export function registerHandlebarsHelpers() {
  Handlebars.registerHelper("eq", function (a, b) {
    return a === b;
  });
  Handlebars.registerHelper("neq", function (a, b) {
    return a !== b;
  });
  Handlebars.registerHelper("or", function (a, b) {
    return a || b;
  });
  Handlebars.registerHelper("gt", function (a, b) {
    return a > b;
  });
  Handlebars.registerHelper("lt", function (a, b) {
    return a < b;
  });
  Handlebars.registerHelper("times", function (n, block) {
    let result = "";
    for (let i = 0; i < n; i++) {
      result += block.fn(i);
    }
    return result;
  });
  Handlebars.registerHelper("concat", function (...args) {
    args.pop(); 
    return args.join("");
  });
  Handlebars.registerHelper("capitalize", function (value) {
    const str = String(value ?? "");
    return str.charAt(0).toUpperCase() + str.slice(1);
  });
  Handlebars.registerHelper("add", function (a, b) {
    return Number(a) + Number(b);
  });
  Handlebars.registerHelper("sub", function (a, b) {
    return Number(a) - Number(b);
  });
  Handlebars.registerHelper("circleState", function (index, currentValue) {
    return index < currentValue ? "filled" : "empty";
  });
}

export async function preloadTemplates() {
  const templatePaths = [
    "systems/sacramento-rpg/templates/actor/character-sheet.hbs",
    "systems/sacramento-rpg/templates/actor/npc-sheet.hbs",
    "systems/sacramento-rpg/templates/actor/mount-sheet.hbs",
    "systems/sacramento-rpg/templates/item/item-sheet.hbs",
    "systems/sacramento-rpg/templates/chat/roll-result.hbs",
  ];
  return foundry.applications.handlebars.loadTemplates(templatePaths);
}
