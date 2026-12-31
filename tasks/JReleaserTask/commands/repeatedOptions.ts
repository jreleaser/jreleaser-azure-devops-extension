// Preserve embedded spaces and commas. YAML literal blocks use one value per line.
export function repeatedOptions(flag: string, input?: string): string[] {
  const args: string[] = [];
  for (const line of input?.split(/\r?\n/) ?? []) {
    const value = line.trim();
    // Picocli expands standalone @values as argument files.
    if (value.startsWith('@')) args.push(`${flag}=${value}`);
    else if (value) args.push(flag, value);
  }
  return args;
}
