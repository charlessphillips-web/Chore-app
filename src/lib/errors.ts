/** Plain-English fallback for an error we did not expect. Keeps the code so a screenshot is still useful. */
export function fallbackError(what: string, code: string): string {
  return `Couldn't ${what}. Please try again later.${code ? ` (${code})` : ''}`;
}
