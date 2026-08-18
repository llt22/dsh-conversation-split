import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

test('client bundle registers with the DSH module loader', async () => {
  const bundle = await readFile(new URL('../lib/client.js', import.meta.url), 'utf8')
  assert.match(bundle, /window\.__ModuleLoader__\.load/)
  assert.match(bundle, /dsh-conversation-split/)
  assert.match(bundle, /require\("react-dom"\)/)
  assert.match(bundle, /dsh-split-modal-root/)
  assert.doesNotMatch(bundle, /from ["']react["']/)
})

test('host bundle contains its shared validation code', async () => {
  const bundle = await readFile(new URL('../lib/index.js', import.meta.url), 'utf8')
  assert.match(bundle, /parseModelProposal/)
  assert.doesNotMatch(bundle, /from ["']\.\/core\.js["']/)
})
