/** The text sent when inviting housemates. No link until the App Store listing exists. */
export function inviteMessage(houseName: string, code: string): string {
  return [
    `Join our house "${houseName}" on Rotawise 🏠`,
    '1. Download Rotawise from the App Store',
    `2. Enter code: ${code}`,
  ].join('\n');
}
