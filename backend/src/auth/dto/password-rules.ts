export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 72;

export const PASSWORD_TOO_SHORT = `Password must be at least ${PASSWORD_MIN_LENGTH} characters`;
// bcrypt ignores everything after the first 72 bytes, and é or emoji take 2-4 bytes each,
// so the limit is checked in bytes (IsByteLength), not in characters.
export const PASSWORD_TOO_LONG = `Password must be at most ${PASSWORD_MAX_LENGTH} bytes (fewer if it uses accents or emoji)`;
