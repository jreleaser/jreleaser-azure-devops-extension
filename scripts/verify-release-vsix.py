"""Check the packaged extension and both Azure task versions against the release tag."""

import hashlib
import json
import os
import re
import sys
import xml.etree.ElementTree as ET
from pathlib import Path
from zipfile import ZipFile


def verify(file, ref):
    pattern = Path(__file__).with_name("release-tag.pattern").read_text().strip()
    tag = ref.removeprefix("refs/tags/")
    if not ref.startswith("refs/tags/") or not re.fullmatch(pattern, tag):
        raise SystemExit("Release builds require a tag in the form X.Y.Z or vX.Y.Z.")
    version = tag.removeprefix("v")
    with ZipFile(file) as vsix:
        manifest = ET.fromstring(vsix.read("extension.vsixmanifest"))
        identity = manifest.find("{*}Metadata/{*}Identity")
        if (
            identity is None
            or identity.get("Publisher") != "JReleaser"
            or identity.get("Id") != "jreleaser-azure-devops-extension"
            or identity.get("Version") != version
        ):
            raise SystemExit(f"Expected the JReleaser extension at version {version}.")

        for task in ("JReleaserInstaller", "JReleaserTask"):
            data = json.loads(vsix.read(f"tasks/{task}/task.json"))
            actual = ".".join(str(data["version"][part]) for part in ("Major", "Minor", "Patch"))
            if actual != version:
                raise SystemExit(f"{task} version {actual} does not match {version}.")

    print(f"Verified extension {version} VSIX, SHA-256 {hashlib.sha256(file.read_bytes()).hexdigest()}")


if __name__ == "__main__":
    verify(Path(sys.argv[1]), os.environ["BUILD_SOURCEBRANCH"])
