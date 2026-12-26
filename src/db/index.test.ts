import assert from 'node:assert/strict';
import test from 'node:test';
import { getDbErrorCode, isTransientDbError } from './index.ts';

test('isTransientDbError detects Cloud SQL scale-to-zero and socket disconnect errors', () => {
  assert.equal(isTransientDbError(new Error('Connection terminated unexpectedly')), true);
  assert.equal(
    isTransientDbError(
      Object.assign(new Error('read ECONNRESET'), { code: 'ECONNRESET' })
    ),
    true
  );
  assert.equal(
    isTransientDbError(
      new Error('wrapped', {
        cause: Object.assign(new Error('terminating connection due to administrator command'), {
          code: '57P01',
        }),
      })
    ),
    true
  );
  assert.equal(
    isTransientDbError(
      Object.assign(new Error('deadlock/connection'), { code: '08006' })
    ),
    true
  );
});

test('isTransientDbError does not treat unique or check constraint violations as transient', () => {
  const uniqueErr = Object.assign(new Error('duplicate key value violates unique constraint'), {
    code: '23505',
  });
  const checkErr = Object.assign(new Error('violates check constraint'), {
    code: '23514',
  });
  assert.equal(getDbErrorCode(uniqueErr), '23505');
  assert.equal(isTransientDbError(uniqueErr), false);
  assert.equal(isTransientDbError(checkErr), false);
  assert.equal(isTransientDbError(new Error('Invalid tracking code')), false);
});
