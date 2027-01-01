// Preserve embedded spaces and commas. YAML literal blocks use one value per line.
export function repeatedOptions(flag: string, input?: string): string[] {
  const args: string[] = [];
  for (const line of input?.split(/\r?\n/) ?? []) {
    const value = line.trim();
    if (!value) continue;

    // Keep Picocli's @@ escape, but attach the value to prevent argument file expansion.
    if (value.startsWith('@')) {
      const literal = value.startsWith('@@') ? value.slice(1) : value;
      args.push(`${flag}=${literal}`);
    } else {
      args.push(flag, value);
    }
  }
  return args;
}
