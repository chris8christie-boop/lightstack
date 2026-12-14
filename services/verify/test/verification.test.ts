// The job's list of verification results stays in step with the database check.
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { VERIFICATION } from '../src';

test('verification results match the check in the migration', () => {
  const sql = readFileSync(new URL('../../../supabase/migrations/20261215000000_init.sql', import.meta.url), 'utf8');
  const found = /check \(verification in \(([^)]*)\)\)/.exec(sql);
  expect(found).not.toBeNull();
  const values = (found?.[1] ?? '').split(',').map(v => v.trim().replace(/'/g, ''));
  expect([...VERIFICATION]).toEqual(values);
});
