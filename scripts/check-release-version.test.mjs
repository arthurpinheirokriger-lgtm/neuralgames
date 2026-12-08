import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {checkReleaseFiles} from './check-release-version.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const changelog = (version, body = 'Notas da versão.') =>
  `# Changelog\n\n## [Não publicado]\n\n## [${version}] - 2026-12-07\n\n${body}\n`;

test('A tag, o package.json e o changelog precisam ser a mesma versão', () => {
  const notes = checkReleaseFiles({
    version: '0.1.0',
    changelog: changelog('0.1.0', 'Primeira versão.'),
    tag: 'v0.1.0',
  });
  assert.match(notes.notes, /Primeira versão/);
  assert.throws(
    () => checkReleaseFiles({version: '0.1.0', changelog: changelog('0.1.0'), tag: 'v0.2.0'}),
    /v0\.2\.0/,
  );
  assert.throws(
    () => checkReleaseFiles({version: '0.2.0', changelog: changelog('0.1.0'), tag: 'v0.2.0'}),
    /0\.2\.0/,
  );
  assert.throws(
    () => checkReleaseFiles({
      version: '0.1.0',
      changelog: '# Changelog\n\n## [0.1.0]\n\nTexto\n',
      tag: 'v0.1.0',
    }),
    /AAAA-MM-DD/,
  );
  assert.match(
    checkReleaseFiles({
      version: '0.1.0',
      changelog: '# Changelog\n\n## [0.1.0] — 2026-12-07\n\nNota com travessão\n',
      tag: 'v0.1.0',
    }).notes,
    /Nota com travessão/,
  );
  assert.throws(
    () => checkReleaseFiles({version: '0.1.0', changelog: changelog('0.1.0', '')}),
    /vazia/,
  );
  assert.equal(checkReleaseFiles({version: '0.1.0', changelog: changelog('0.1.0')}).tag, null);
});

test('Notas saem só da seção da versão pedida', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ng-release-notes-'));
  try {
    writeFileSync(join(dir, 'package.json'), JSON.stringify({version: '0.1.0'}));
    writeFileSync(
      join(dir, 'CHANGELOG.md'),
      '# Changelog\n\n## [Não publicado]\n\nRascunho\n\n## [0.1.0] - 2026-12-07\n\nTexto da 0.1.0\n\n## [0.0.1] - 2026-11-01\n\nTexto antigo\n',
    );
    const result = spawnSync(
      process.execPath,
      [resolve(root, 'scripts/check-release-version.mjs'), '--root', dir, '--tag', 'v0.1.0', '--notes-file', join(dir, 'notes.md')],
      {encoding: 'utf8'},
    );
    assert.equal(result.status, 0, result.stderr);
    const notes = readFileSync(join(dir, 'notes.md'), 'utf8');
    assert.match(notes, /Texto da 0\.1\.0/);
    assert.doesNotMatch(notes, /Texto antigo/);
    assert.doesNotMatch(notes, /Rascunho/);
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('O repositório atual passa na checagem da 0.1.0 quando package.json tem essa versão', () => {
  const pkg = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'));
  if (pkg.version !== '0.1.0') {
    // Este ramo é independente da identidade; a tríade no clone só fecha depois do PR de identidade.
    return;
  }
  const result = spawnSync(
    process.execPath,
    ['scripts/check-release-version.mjs', '--tag', 'v0.1.0'],
    {cwd: root, encoding: 'utf8'},
  );
  assert.equal(result.status, 0, result.stderr);
  const wrong = spawnSync(
    process.execPath,
    ['scripts/check-release-version.mjs', '--tag', 'v9.9.9'],
    {cwd: root, encoding: 'utf8'},
  );
  assert.notEqual(wrong.status, 0);
  assert.match(wrong.stderr, /v9\.9\.9/);
});
