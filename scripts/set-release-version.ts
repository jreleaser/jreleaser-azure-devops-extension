#!/usr/bin/env node

import fs from 'node:fs';
import path from 'node:path';

import { releaseVersion, tasks, type TaskVersion } from './release-version';

const rootDir = process.cwd();
const extensionVersion = process.argv[2] || process.env.EXTENSION_VERSION;

// Checked-in manifests use 0.0.0 as a baseline; release tags provide the packaged version.
if (!extensionVersion) {
  throw new Error('Usage: node scripts/dist/set-release-version.js <version>');
}

const normalizedExtensionVersion = releaseVersion(extensionVersion);
if (!normalizedExtensionVersion) {
  throw new Error(`Invalid extension version: ${extensionVersion}. Expected X.Y.Z or vX.Y.Z.`);
}
const [Major, Minor, Patch] = normalizedExtensionVersion.split('.');

function updateJson<T>(file: string, updater: (manifest: { version: T }) => void) {
  const filePath = path.join(rootDir, file);
  const json = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  updater(json);
  fs.writeFileSync(filePath, `${JSON.stringify(json, null, 2)}\n`);
}

updateJson<string>('jreleaser-azure-devops-extension.json', manifest => {
  manifest.version = normalizedExtensionVersion;
});

for (const name of tasks) {
  updateJson<TaskVersion>(`tasks/${name}/task.json`, task => {
    task.version = { ...task.version, Major, Minor, Patch };
  });
}

console.log(`Updated extension manifest to ${normalizedExtensionVersion}`);
console.log(`Updated task versions to ${normalizedExtensionVersion}`);
