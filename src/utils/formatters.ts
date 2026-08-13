/**
 * Formats digits into Matrícula (XXX.XXX-X-X) if <= 8 digits,
 * or CPF (XXX.XXX.XXX-XX) if > 8 digits (up to 11 digits).
 */
export function formatMatriculaCpf(value: string): string {
  if (!value) return '';
  const digits = value.replace(/\D/g, '');

  if (digits.length === 0) return '';

  if (digits.length <= 8) {
    // Matrícula format: XXX.XXX-X-X (8 digits)
    const d = digits.slice(0, 8);
    if (d.length <= 3) return d;
    if (d.length <= 6) return `${d.slice(0, 3)}.${d.slice(3)}`;
    if (d.length <= 7) return `${d.slice(0, 3)}.${d.slice(3, 6)}-${d.slice(6)}`;
    return `${d.slice(0, 3)}.${d.slice(3, 6)}-${d.slice(6, 7)}-${d.slice(7, 8)}`;
  } else {
    // CPF format: XXX.XXX.XXX-XX (11 digits)
    const d = digits.slice(0, 11);
    if (d.length <= 3) return d;
    if (d.length <= 6) return `${d.slice(0, 3)}.${d.slice(3)}`;
    if (d.length <= 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`;
    return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9, 11)}`;
  }
}

/**
 * Generates an email prefix based on first and last name from full name.
 * e.g., "João Carlos da Silva" -> "joao.silva@pc.ce.gov.br"
 */
export function generateEmailFromFullName(fullName: string, domain: string = '@pc.ce.gov.br'): string {
  if (!fullName || !fullName.trim()) return '';

  const normalized = fullName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

  const words = normalized
    .replace(/[^a-z0-9\s]/g, '')
    .split(/\s+/)
    .filter(Boolean);

  if (words.length === 0) return '';

  const firstWord = words[0];
  let prefix = firstWord;

  if (words.length > 1) {
    const lastWord = words[words.length - 1];
    prefix = `${firstWord}.${lastWord}`;
  }

  let formattedDomain = domain.trim();
  if (!formattedDomain.startsWith('@')) {
    formattedDomain = `@${formattedDomain}`;
  }

  return `${prefix}${formattedDomain}`;
}

/**
 * Returns the short user display name (guerra / user name) for a given shift,
 * resolving full names to short names via usersList lookup or string formatting.
 */
export function getOfficerDisplayName(shift: { name?: string; officerUid?: string } | null | undefined, usersList?: any[]): string {
  if (!shift || !shift.name) return '';

  // 1. Lookup by officerUid in usersList
  if (shift.officerUid && usersList && usersList.length > 0) {
    const found = usersList.find((u) => u.uid === shift.officerUid);
    if (found && found.name && found.name.trim()) {
      return found.name.trim();
    }
  }

  // 2. Lookup by matching name or fullName in usersList
  if (usersList && usersList.length > 0 && shift.name) {
    const shiftNameLower = shift.name.trim().toLowerCase();
    const foundByName = usersList.find(
      (u) =>
        (u.name && u.name.trim().toLowerCase() === shiftNameLower) ||
        (u.fullName && u.fullName.trim().toLowerCase() === shiftNameLower)
    );
    if (foundByName && foundByName.name && foundByName.name.trim()) {
      return foundByName.name.trim();
    }
  }

  // 3. Fallback: if name contains spaces (looks like a full name), extract user short name
  const trimmed = shift.name.trim();
  if (!trimmed) return '';

  const words = trimmed.split(/\s+/);
  if (words.length > 1) {
    const ranks = ['ipc', 'dpc', 'epc', 'insp', 'esc', 'agente', 'oip', 'del', 'policia', 'policial', 'oficial'];
    if (ranks.includes(words[0].toLowerCase()) && words.length > 2) {
      return `${words[0].toUpperCase()} ${words[1].charAt(0).toUpperCase() + words[1].slice(1).toLowerCase()}`;
    }
    const firstWord = words[0];
    return firstWord.charAt(0).toUpperCase() + firstWord.slice(1).toLowerCase();
  }

  return trimmed;
}
