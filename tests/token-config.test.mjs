import test from 'node:test';
import assert from 'node:assert/strict';

import {
  applyDefaultTokenVision,
  isActiveGMExecutor,
  migrateExistingActorsAndTokens,
  TOKEN_VISION_MIGRATION_SETTING,
  TOKEN_VISION_MIGRATION_VERSION,
} from '../module/helpers/token-config.mjs';

test('seleciona somente o GM ativo como executor global', () => {
  const activeGM = { id: 'gm-active', isGM: true };

  assert.equal(isActiveGMExecutor(activeGM, activeGM), true);
  assert.equal(isActiveGMExecutor({ id: 'gm-other', isGM: true }, activeGM), false);
  assert.equal(isActiveGMExecutor({ id: 'player', isGM: false }, activeGM), false);
  assert.equal(isActiveGMExecutor(activeGM, null), false);
});

test('aplica visão habilitada quando não há dados de token', () => {
  const result = applyDefaultTokenVision();

  assert.equal(result.sight.enabled, true);
});

test('preserva configurações existentes e força a visão', () => {
  const input = {
    actorLink: false,
    displayName: 20,
    sight: { enabled: false, range: 12, visionMode: 'darkvision' },
  };
  const result = applyDefaultTokenVision(input);

  assert.equal(result.actorLink, false);
  assert.equal(result.displayName, 20);
  assert.equal(result.sight.enabled, true);
  assert.equal(result.sight.range, 12);
  assert.equal(result.sight.visionMode, 'darkvision');
  assert.equal(input.sight.enabled, false);
});

test('migra atores e tokens em lote e só marca a versão após concluir', async () => {
  const actorPatches = [];
  const sceneBatches = [];
  const settingWrites = [];
  const actors = new Map([
    ['a1', {
      prototypeToken: { sight: { enabled: false } },
      update: async patch => actorPatches.push(patch),
    }],
    ['a2', {
      prototypeToken: { sight: { enabled: true } },
      update: async patch => actorPatches.push(patch),
    }],
  ]);
  const scenes = [{
    tokens: [
      { id: 't1', sight: { enabled: false } },
      { id: 't2', sight: { enabled: true } },
    ],
    updateEmbeddedDocuments: async (documentName, updates) => sceneBatches.push({ documentName, updates }),
  }];
  const settings = {
    get: () => 0,
    set: async (...args) => settingWrites.push(args),
  };

  const result = await migrateExistingActorsAndTokens({ actors, scenes, settings });

  assert.deepEqual(result, { migrated: true, actorCount: 1, tokenCount: 1 });
  assert.deepEqual(actorPatches, [{
    'prototypeToken.sight.enabled': true,
  }]);
  assert.deepEqual(sceneBatches, [{
    documentName: 'Token',
    updates: [{ _id: 't1', 'sight.enabled': true }],
  }]);
  assert.deepEqual(settingWrites, [[
    'sacramento-rpg',
    TOKEN_VISION_MIGRATION_SETTING,
    TOKEN_VISION_MIGRATION_VERSION,
  ]]);
});

test('corrige documentos legados existentes sem excluir ou recriar atores e tokens', async () => {
  let actorCreates = 0;
  let actorDeletes = 0;
  let tokenCreates = 0;
  let tokenDeletes = 0;
  const actor = {
    id: 'legacy-actor',
    prototypeToken: {},
    update: async patch => {
      actor.prototypeToken.sight = { enabled: patch['prototypeToken.sight.enabled'] };
    },
    delete: async () => { actorDeletes += 1; },
  };
  const token = { id: 'legacy-token' };
  const actors = {
    values: () => [actor].values(),
    createDocument: async () => { actorCreates += 1; },
  };
  const scene = {
    tokens: [token],
    updateEmbeddedDocuments: async (documentName, updates) => {
      assert.equal(documentName, 'Token');
      for (const update of updates) {
        const existing = scene.tokens.find(candidate => candidate.id === update._id);
        existing.sight = { enabled: update['sight.enabled'] };
      }
    },
    createEmbeddedDocuments: async () => { tokenCreates += 1; },
    deleteEmbeddedDocuments: async () => { tokenDeletes += 1; },
  };
  const settings = {
    get: () => TOKEN_VISION_MIGRATION_VERSION - 1,
    set: async () => {},
  };

  const result = await migrateExistingActorsAndTokens({ actors, scenes: [scene], settings });

  assert.deepEqual(result, { migrated: true, actorCount: 1, tokenCount: 1 });
  assert.equal(actor.prototypeToken.sight.enabled, true);
  assert.equal(token.sight.enabled, true);
  assert.equal(actorCreates, 0);
  assert.equal(actorDeletes, 0);
  assert.equal(tokenCreates, 0);
  assert.equal(tokenDeletes, 0);
});

test('não repete uma migração já concluída', async () => {
  let writes = 0;
  const result = await migrateExistingActorsAndTokens({
    actors: new Map(),
    scenes: [],
    settings: {
      get: () => TOKEN_VISION_MIGRATION_VERSION,
      set: async () => { writes += 1; },
    },
  });

  assert.deepEqual(result, { migrated: false, actorCount: 0, tokenCount: 0 });
  assert.equal(writes, 0);
});

test('não marca a migração quando uma atualização falha', async () => {
  let writes = 0;
  const actors = new Map([['a1', {
    prototypeToken: { sight: { enabled: false } },
    update: async () => { throw new Error('falha de persistência'); },
  }]]);

  await assert.rejects(
    migrateExistingActorsAndTokens({
      actors,
      scenes: [],
      settings: {
        get: () => 0,
        set: async () => { writes += 1; },
      },
    }),
    /falha de persistência/,
  );
  assert.equal(writes, 0);
});
