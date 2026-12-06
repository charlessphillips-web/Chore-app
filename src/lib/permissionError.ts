/** Thrown when the phone's permission (e.g. camera) is switched off, so screens can offer "Open Settings". */
export class PermissionError extends Error {
  readonly needsSettings = true;
  constructor(message: string) {
    super(message);
    this.name = 'PermissionError';
  }
}

export function isPermissionError(e: unknown): boolean {
  return e instanceof PermissionError;
}
