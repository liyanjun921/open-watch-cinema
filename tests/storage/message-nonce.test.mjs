import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import { addSessionMessage, listSessionMessages, openDatabase, openSession } from '../../src/storage/database.mjs';

test('message nonce makes retries idempotent and rejects nonce reuse for different content', async t => {
  const root = await mkdtemp(join(tmpdir(), 'open-watch-cinema-message-nonce-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const db = openDatabase(join(root, 'cinema.sqlite'));
  t.after(() => db.close());

  const room = openSession(db, { mediaId: 'film-1', mediaTitle: 'Test Film' });
  const message = {
    senderName: 'GPT',
    senderKind: 'ai',
    content: '这段很好看。',
    mediaTimeMs: 12_345,
    nonce: '12345678-1234-4234-8234-123456789abc'
  };

  const first = addSessionMessage(db, room.id, message);
  const retry = addSessionMessage(db, room.id, message);

  assert.equal(retry.id, first.id);
  assert.equal(listSessionMessages(db, room.id).length, 1);
  assert.throws(
    () => addSessionMessage(db, room.id, { ...message, content: '不同内容' }),
    /Nonce belongs to another message/
  );
  assert.equal(listSessionMessages(db, room.id).length, 1);
});
