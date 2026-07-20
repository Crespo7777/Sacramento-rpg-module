import test from 'node:test';
import assert from 'node:assert/strict';

import { applyDefaultTokenVision } from '../module/helpers/token-config.mjs';

test('aplica visão habilitada quando não há dados de token', () => {
  const result = applyDefaultTokenVision();

  assert.equal(result.vision, true);
  assert.equal(result.sight.enabled, true);
});

test('preserva configurações existentes e força a visão', () => {
  const result = applyDefaultTokenVision({ actorLink: false, displayName: 20 });

  assert.equal(result.actorLink, false);
  assert.equal(result.displayName, 20);
  assert.equal(result.vision, true);
  assert.equal(result.sight.enabled, true);
});
