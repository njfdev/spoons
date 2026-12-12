import assert from 'node:assert/strict';
import { test } from 'node:test';
import { schoolIdentity } from '../lib/school-auth';

test('school sign-in requires a verified Workspace identity', () => {
  const account = {
    email: 'Student@NCSSM.EDU',
    email_verified: true,
    hd: 'ncssm.edu',
    sub: 'school-user-1',
  };
  assert.deepEqual(schoolIdentity(account), {
    email: 'student@ncssm.edu',
    subject: 'school-user-1',
  });
  assert.equal(schoolIdentity({ ...account, hd: undefined }), null);
  assert.equal(schoolIdentity({ ...account, hd: 'elsewhere.edu' }), null);
  assert.equal(schoolIdentity({ ...account, email_verified: false }), null);
  assert.equal(
    schoolIdentity({ ...account, email: 'student@ncssm.edu.example' }),
    null
  );
});
