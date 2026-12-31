// Preserve embedded spaces and commas. YAML literal blocks use one value per line.
export function repeatedOptions(flag: string, input?: string): string[] {
  const args: string[] = [];
  for (const line of input?.split(/\r?\n/) ?? []) {
    const value = line.trim();
    // Keep Picocli's @@ escape, but attach the value to prevent argument file expansion.
    if (value.startsWith('@')) args.push(`${flag}=${value.startsWith('@@') ? value.slice(1) : value}`);
    else if (value) args.push(flag, value);
  }
  return args;
}
