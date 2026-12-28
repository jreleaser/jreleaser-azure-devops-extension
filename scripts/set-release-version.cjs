#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

const rootDir = process.cwd();
const extensionVersion = process.argv[2] || process.env.EXTENSION_VERSION;

// Checked-in manifests use 0.0.0 as a baseline; release tags provide the packaged version.
if (!extensionVersion) {
  throw new Error('Usage: node scripts/set-release-version.cjs <version>');
}

const releaseTag = new RegExp(fs.readFileSync(path.join(__dirname, 'release-tag.pattern'), 'utf8').trim());
if (!releaseTag.test(extensionVersion)) {
  throw new Error(`Invalid extension version: ${extensionVersion}. Expected X.Y.Z or vX.Y.Z.`);
}

const normalizedExtensionVersion = extensionVersion.replace(/^v/, '');
const [Major, Minor, Patch] = normalizedExtensionVersion.split('.');

function updateJson(file, updater) {
  const filePath = path.join(rootDir, file);
  const json = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  updater(json);
  fs.writeFileSync(filePath, `${JSON.stringify(json, null, 2)}\n`);
}

updateJson('jreleaser-azure-devops-extension.json', manifest => {
  manifest.version = normalizedExtensionVersion;
});

for (const taskJson of ['tasks/JReleaserInstaller/task.json', 'tasks/JReleaserTask/task.json']) {
  updateJson(taskJson, task => {
    task.version = { ...task.version, Major, Minor, Patch };
  });
}

console.log(`Updated extension manifest to ${normalizedExtensionVersion}`);
console.log(`Updated task versions to ${normalizedExtensionVersion}`);
