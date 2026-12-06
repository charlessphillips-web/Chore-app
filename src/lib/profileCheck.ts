import { dobError } from './dob.ts';
import { isAllowedUniversity } from './universities.ts';
import type { Gender } from './types.ts';

export type ProfileField = 'username' | 'dob' | 'gender' | 'student' | 'university';

/** Checks every sign-up answer at once, so each missing one gets its own message. */
export function profileErrors(p: {
  username: string;
  dob: string;
  gender: Gender | null;
  isStudent: boolean | null;
  university: string;
}): Partial<Record<ProfileField, string>> {
  const errors: Partial<Record<ProfileField, string>> = {};
  if (p.username.trim().length < 2) errors.username = 'Pick a username (at least 2 characters).';
  const dErr = dobError(p.dob);
  if (dErr) errors.dob = dErr;
  if (!p.gender) errors.gender = 'Please choose a gender option.';
  if (p.isStudent === null) errors.student = 'Let us know if you are a university student.';
  else if (p.isStudent && !isAllowedUniversity(p.university)) {
    errors.university = 'Pick your university from the list (or tap "My university isn\'t listed").';
  }
  return errors;
}
