import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { extname, join } from "node:path";
import test from "node:test";

const ROOT = new URL("../", import.meta.url);
const LANG_FILES = ["i18n/pt-BR.json", "i18n/en.json"];

async function read(relativePath) {
  return readFile(new URL(relativePath, ROOT), "utf8");
}

async function sourceFiles(relativeDirectory) {
  const directory = new URL(`${relativeDirectory}/`, ROOT);
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const relativePath = join(relativeDirectory, entry.name).replaceAll("\\", "/");
    if (entry.isDirectory()) files.push(...await sourceFiles(relativePath));
    else if ([".mjs", ".hbs"].includes(extname(entry.name))) files.push(relativePath);
  }
  return files;
}

test("catálogos são válidos, sem duplicatas e possuem as mesmas chaves", async () => {
  const catalogs = [];
  for (const path of LANG_FILES) {
    const source = await read(path);
    const catalog = JSON.parse(source);
    const rawKeys = Array.from(source.matchAll(/^\s*"([^"]+)"\s*:/gm), match => match[1]);
    assert.equal(new Set(rawKeys).size, rawKeys.length, `${path} contém chave duplicada`);
    catalogs.push(catalog);
  }

  assert.deepEqual(Object.keys(catalogs[0]).sort(), Object.keys(catalogs[1]).sort());
});

test("toda referência estática de localização existe nos dois catálogos", async () => {
  const catalogs = await Promise.all(LANG_FILES.map(async path => JSON.parse(await read(path))));
  const files = [...await sourceFiles("module"), ...await sourceFiles("templates")];
  const references = new Set();
  const dynamicPrefixes = new Set([
    "SACRAMENTO.Ant",
    "SACRAMENTO.Attr",
    "SACRAMENTO.DorEffect",
    "SACRAMENTO.ItemType",
  ]);

  for (const path of files) {
    const source = await read(path);
    for (const match of source.matchAll(/["']SACRAMENTO\.([A-Za-z0-9_]+)["']/g)) {
      references.add(`SACRAMENTO.${match[1]}`);
    }
    for (const match of source.matchAll(/\b(?:localize|format)\("([A-Za-z0-9_]+)"/g)) {
      references.add(`SACRAMENTO.${match[1]}`);
    }
  }

  for (const key of references) {
    if (dynamicPrefixes.has(key)) continue;
    for (const catalog of catalogs) assert.ok(key in catalog, `chave ausente: ${key}`);
  }
});
