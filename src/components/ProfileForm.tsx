import { useState } from 'react';
import { Text, View } from 'react-native';
import { profileErrors, type ProfileField } from '../lib/profileCheck';
import { GENDERS, type Gender, type ProfileDetails } from '../lib/types';
import { DobPicker } from './DobPicker';
import { UniversityInput } from './UniversityInput';
import { Button, Chip, ChipRow, ErrorText, Input, Label } from './ui';
import { colors, radius } from './theme';

type Errors = Partial<Record<ProfileField, string>>;

/** Red outline around a question that still needs an answer. */
function Flag({ error, children }: { error?: string; children: React.ReactNode }) {
  if (!error) return <>{children}</>;
  return (
    <View style={{ borderWidth: 1, borderColor: colors.danger, borderRadius: radius, padding: 6 }}>{children}</View>
  );
}

/** Username, date of birth, gender, student, university. Used at sign-up and in Settings. */
export function ProfileForm({
  initial,
  submitLabel,
  onSubmit,
  footer,
}: {
  initial?: Partial<ProfileDetails>;
  submitLabel: string;
  onSubmit: (p: ProfileDetails) => Promise<void>;
  /** Shown just above the button, e.g. the privacy tick-box. */
  footer?: React.ReactNode;
}) {
  const [username, setUsername] = useState(initial?.username ?? '');
  const [dob, setDob] = useState(initial?.dob ?? '');
  const [gender, setGender] = useState<Gender | null>(initial?.gender ?? null);
  const [isStudent, setIsStudent] = useState<boolean | null>(initial?.isStudent ?? null);
  const [university, setUniversity] = useState(initial?.university ?? '');
  const [errors, setErrors] = useState<Errors>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  /** Answering a question clears its error. */
  function clear(field: ProfileField) {
    setErrors((e) => (e[field] ? { ...e, [field]: undefined } : e));
  }

  async function submit() {
    const found = profileErrors({ username, dob, gender, isStudent, university });
    setErrors(found);
    setError(null);
    if (Object.keys(found).length > 0 || !gender || isStudent === null) return;
    setSaving(true);
    try {
      await onSubmit({
        username: username.trim(),
        dob,
        gender,
        isStudent,
        university: isStudent ? university : null,
      });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <Label>Username</Label>
      <Input
        value={username}
        onChangeText={(v) => { setUsername(v); clear('username'); }}
        placeholder="What your housemates will see"
        autoCapitalize="words"
        maxLength={24}
        style={errors.username ? { borderColor: colors.danger } : undefined}
      />
      <ErrorText>{errors.username}</ErrorText>

      <Label>Date of birth</Label>
      <Flag error={errors.dob}>
        <DobPicker value={dob} onChange={(v) => { setDob(v); clear('dob'); }} />
      </Flag>
      <ErrorText>{errors.dob}</ErrorText>

      <Label>Gender</Label>
      <Flag error={errors.gender}>
        <ChipRow>
          {GENDERS.map((g) => (
            <Chip key={g} label={g} selected={gender === g} onPress={() => { setGender(g); clear('gender'); }} />
          ))}
        </ChipRow>
      </Flag>
      <ErrorText>{errors.gender}</ErrorText>

      <Label>University student?</Label>
      <Flag error={errors.student}>
        <ChipRow>
          <Chip label="Yes" selected={isStudent === true} onPress={() => { setIsStudent(true); clear('student'); }} />
          <Chip label="No" selected={isStudent === false} onPress={() => { setIsStudent(false); clear('student'); clear('university'); }} />
        </ChipRow>
      </Flag>
      <ErrorText>{errors.student}</ErrorText>

      {isStudent && (
        <>
          <Label>University</Label>
          <Flag error={errors.university}>
            <UniversityInput value={university} onChange={(v) => { setUniversity(v); clear('university'); setError(null); }} />
          </Flag>
          <ErrorText>{errors.university}</ErrorText>
        </>
      )}

      {footer}
      <ErrorText>{error}</ErrorText>
      <Button title={submitLabel} onPress={submit} loading={saving} />
      <Text style={{ color: colors.muted, fontSize: 12, textAlign: 'center' }}>
        Your date of birth, gender and university are never shown to housemates.
      </Text>
    </>
  );
}
