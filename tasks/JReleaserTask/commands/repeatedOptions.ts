// Preserve embedded spaces and commas. YAML literal blocks use one value per line.
export function repeatedOptions(flag: string, input?: string): string[] {
  const args: string[] = [];
  for (const line of input?.split(/\r?\n/) ?? []) {
    const value = line.trim();
    if (value) args.push(flag, value);
  }
  return args;
}
