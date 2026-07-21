export function localize(key) {
  return game.i18n.localize(`SACRAMENTO.${key}`);
}

export function format(key, data = {}) {
  return game.i18n.format(`SACRAMENTO.${key}`, data);
}
