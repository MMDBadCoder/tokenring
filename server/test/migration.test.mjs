import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import Database from 'better-sqlite3';
import { migrations } from '../dist/db/schema.js';

test('upgrade preserves disabled keys and activity across restarts', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'ring-upgrade-'));
  process.env.TOKENRING_DATA_DIR = dir;
  const old = new Database(join(dir, 'tokenring.db'));
  old.exec(migrations[0].sql);
  old.exec(`
    CREATE TABLE schema_migrations(id TEXT PRIMARY KEY, applied_at INTEGER NOT NULL);
    INSERT INTO schema_migrations VALUES ('001_initial',1);
    INSERT INTO providers VALUES ('p','Mock','http://localhost',1,1,1);
    INSERT INTO upstream_keys(id,provider_id,label,secret_encrypted,secret_hint,enabled,created_at,updated_at)
      VALUES ('k','p','test','mock','mock',0,1,1);
    INSERT INTO request_logs(created_at,method,path,model) VALUES (1,'POST','/v1/chat/completions','old');
  `);
  old.close();
  const { db, closeDb } = await import('../dist/db/database.js');
  try {
    for (let i = 0; i < 2; i++) {
      assert.equal(db().prepare('SELECT enabled FROM upstream_keys').get().enabled, 0);
      assert.deepEqual(db().prepare('SELECT model,route FROM request_logs').get(), { model: 'old', route: '[]' });
      closeDb();
    }
  } finally {
    closeDb();
    await rm(dir, { recursive: true, force: true });
  }
});
