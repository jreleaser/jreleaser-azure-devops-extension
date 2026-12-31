# JReleaser CLI compatibility matrix

**Azure DevOps extension 0.8.0 candidate · JReleaser CLI 1.27.0**

The Invoker provides a command selector for **20 of 21 executable commands**. Use `custom` for shell completion. The 21 commands expose **90 distinct option names** and **461 command–option pairs**. Of those pairs, 364 have a dedicated input. The remaining 97 use `arguments` or `custom`.

[Command index](#command-index) · [Usage notes](#usage-notes) · [Root and template group](#root-and-template-group) · [Sources and scope](#sources-and-scope)

## Command index

Choose a CLI command to see every option, its short alias where available, and the corresponding `JReleaserInvoker@0` input.

- **Input** — a task field or selector value supplies the option.
- **Args** — pass the option in `arguments` on the named task command.
- **Custom** — select `command: custom` and put the entire CLI invocation after `jreleaser` in `arguments`.

| CLI command | Task command | Options | Input | Args | Custom |
|---|---|---:|---:|---:|---:|
| [`env`](#env) | `env` | 4 | 1 | 3 | 0 |
| [`init`](#init) | `init` | 11 | 8 | 3 | 0 |
| [`config`](#config) | `config` | 25 | 22 | 3 | 0 |
| [`template generate`](#template-generate) | `templateGenerate` | 17 | 14 | 3 | 0 |
| [`template eval`](#template-eval) | `templateEval` | 27 | 24 | 3 | 0 |
| [`download`](#download) | `download` | 21 | 18 | 3 | 0 |
| [`assemble`](#assemble) | `assemble` | 23 | 20 | 3 | 0 |
| [`changelog`](#changelog) | `changelog` | 17 | 14 | 3 | 0 |
| [`catalog`](#catalog) | `catalog` | 27 | 24 | 3 | 0 |
| [`checksum`](#checksum) | `checksum` | 21 | 18 | 3 | 0 |
| [`sign`](#sign) | `sign` | 21 | 18 | 3 | 0 |
| [`deploy`](#deploy) | `deploy` | 21 | 18 | 3 | 0 |
| [`upload`](#upload) | `upload` | 28 | 25 | 3 | 0 |
| [`release`](#release) | `release` | 67 | 29 | 38 | 0 |
| [`prepare`](#prepare) | `prepare` | 23 | 20 | 3 | 0 |
| [`package`](#package) | `package` | 24 | 21 | 3 | 0 |
| [`publish`](#publish) | `publish` | 24 | 21 | 3 | 0 |
| [`announce`](#announce) | `announce` | 19 | 16 | 3 | 0 |
| [`full-release`](#full-release) | `fullRelease` | 36 | 33 | 3 | 0 |
| [`generate-completion`](#generate-completion) | `custom` | 2 | 0 | 0 | 2 |
| [`json-schema`](#json-schema) | `jsonSchema` | 3 | 0 | 3 | 0 |
| **Total** | **21** | **461** | **364** | **95** | **2** |

## Usage notes

- **Release modes.** The 35 options in the CLI's `release` Auto Config group, including `--previous-tag-name`, `--project-version` and `--draft`, have no dedicated inputs. This group is specific to `release`. Do not assume those options exist on `full-release`. Check the CLI synopsis for mutually exclusive groups.
- **Repeated options.** Use one value per line for repeatable inputs. Both `@foo` and `@@foo` mean the literal `@foo`. Use `@@@foo` for `@@foo`. Only use `arguments` for argument files. Avoid setting an option both in a file and in a task input.
- **Selectors.** Use `configType` for the five mapped views, including `deploy`. For `templateGenerate`, choose `templateGenerateType` first (`announcer`, `assembler` or `packager`). For `templateEval`, supply a mode, an input file or directory, and a target directory.
- **Paths.** `init` accepts `outputDirectory`, but CLI 1.27.0 still writes its configuration and trace in the base directory. Template generation uses `templateGenerateOutputDirectory`. See [directory precedence](../README.md#output-file-location).
- **Values.** A selector such as `logLevel=debug` means YAML `logLevel: debug`. Use double quotes around arguments containing spaces. Avoid providing the same option through both routes. `properties` maps to `-P`, while JVM-style `-D` assignments use `arguments`.
- **Azure features.** `githubConnection` is offered for `release` and `fullRelease`. `custom` does not enable that connection, `publishSummary` or `exportOutputProperties`. Prefer the named command with extra arguments where possible.

For example, select two distributions and request reproducible artifacts during a dry run. Replace the distribution names with ones from your project.

```yaml
- task: JReleaserInvoker@0
  inputs:
    command: fullRelease
    dryRun: true
    reproducible: true
    distribution: |
      app
      cli
```

## Sources and scope

This snapshot uses the standalone macOS arm64 CLI revision `5c0aa952d47977a2ace7fae9399e44909d8131a4`. The inventory covers the public option tables from `jreleaser --help`, `jreleaser template --help` and all 21 leaf help pages. Short and long aliases count once. Shared options count once per command. The same spelling can have different meanings across commands.

The mapping uses the [task manifest](../tasks/JReleaserTask/task.json), [command registry](../tasks/JReleaserTask/task.ts), [input readers](../tasks/JReleaserTask/context/taskContext.ts), [command handlers](../tasks/JReleaserTask/commands/) and [directory resolution](../tasks/JReleaserTask/directories.ts). Routes reflect static input and argument handling. No release operations or exhaustive runtime tests of option combinations were performed. Hidden flags, configuration file keys, environment variables and build-tool plugins are outside this inventory.

## Command details

### env

Task command `env`.

| CLI option | Repeatable | Route | Task input or selection |
|---|:---:|---|---|
| `-D=<key=value>` | Yes | Args | `arguments` |
| `-h, --help` | — | Args | `arguments` |
| `--settings-file=<file>` | — | Input | `settingsFile` |
| `-V, --version` | — | Args | `arguments` |

### init

Task command `init`.

| CLI option | Repeatable | Route | Task input or selection |
|---|:---:|---|---|
| `-b, --basedir=<directory>` | — | Input | `baseDirectory` |
| `-D=<key=value>` | Yes | Args | `arguments` |
| `-f, --format=<format>` | — | Input | `initFormat` |
| `-g, --debug` | — | Input | `logLevel=debug` |
| `-h, --help` | — | Args | `arguments` |
| `-i, --info` | — | Input | `logLevel=info` |
| `-o, --overwrite` | — | Input | `initOverwrite` |
| `-od, --output-directory=<directory>` | — | Input | `outputDirectory` |
| `-q, --quiet` | — | Input | `logLevel=quiet` |
| `-V, --version` | — | Args | `arguments` |
| `-w, --warn` | — | Input | `logLevel=warn` |

### config

Task command `config`.

| CLI option | Repeatable | Route | Task input or selection |
|---|:---:|---|---|
| `-a, --assembly` | — | Input | `configType=assembly` |
| `--announce` | — | Input | `configType=announce` |
| `-b, --basedir=<directory>` | — | Input | `baseDirectory` |
| `-c, --config-file=<file>` | — | Input | `configFile` |
| `--changelog` | — | Input | `configType=changelog` |
| `-d, --download` | — | Input | `configType=download` |
| `-D=<key=value>` | Yes | Args | `arguments` |
| `--deploy` | — | Input | `configType=deploy` |
| `-f, --full` | — | Input | `configFull` |
| `-g, --debug` | — | Input | `logLevel=debug` |
| `-grs, --git-root-search` | — | Input | `gitRootSearch` |
| `-h, --help` | — | Args | `arguments` |
| `-i, --info` | — | Input | `logLevel=info` |
| `-od, --output-directory=<directory>` | — | Input | `outputDirectory` |
| `-P, --set-property=<key=value>` | Yes | Input | `properties` |
| `-q, --quiet` | — | Input | `logLevel=quiet` |
| `--reproducible` | — | Input | `reproducible` |
| `-rp, --reject-platform=<platform>` | Yes | Input | `rejectPlatform` |
| `-scp, --select-current-platform` | — | Input | `selectCurrentPlatform` |
| `--settings-file=<file>` | — | Input | `settingsFile` |
| `-sp, --select-platform=<platform>` | Yes | Input | `selectPlatform` |
| `--strict` | — | Input | `strict` |
| `-V, --version` | — | Args | `arguments` |
| `-w, --warn` | — | Input | `logLevel=warn` |
| `--yolo` | — | Input | `yolo` |

### template generate

Task command `templateGenerate`.

| CLI option | Repeatable | Route | Task input or selection |
|---|:---:|---|---|
| `-b, --basedir=<directory>` | — | Input | `baseDirectory` |
| `-D=<key=value>` | Yes | Args | `arguments` |
| `-g, --debug` | — | Input | `logLevel=debug` |
| `-h, --help` | — | Args | `arguments` |
| `-i, --info` | — | Input | `logLevel=info` |
| `-o, --overwrite` | — | Input | `templateGenerateOverwrite` |
| `-od, --output-directory=<directory>` | — | Input | `templateGenerateOutputDirectory` |
| `-q, --quiet` | — | Input | `logLevel=quiet` |
| `-sn, --snapshot` | — | Input | `templateGenerateSnapshot` |
| `-V, --version` | — | Args | `arguments` |
| `-w, --warn` | — | Input | `logLevel=warn` |
| `-a, --announcer=<announcer>` | — | Input | `templateGenerateAnnouncer` |
| `-s, --assembler-name=<name>` | — | Input | `templateGenerateAssemblerName` |
| `-st, --assembler-type=<type>` | — | Input | `templateGenerateAssemblerType` |
| `-d, --distribution=<distribution>` | — | Input | `templateGenerateDistribution` |
| `-dt, --distribution-type=<type>` | — | Input | `templateGenerateDistributionType` |
| `-p, --packager=<packager>` | — | Input | `templateGeneratePackager` |

### template eval

Task command `templateEval`.

| CLI option | Repeatable | Route | Task input or selection |
|---|:---:|---|---|
| `--announce` | — | Input | `templateEvalType=announce` |
| `--assembly` | — | Input | `templateEvalType=assembly` |
| `-b, --basedir=<directory>` | — | Input | `baseDirectory` |
| `-c, --config-file=<file>` | — | Input | `configFile` |
| `--changelog` | — | Input | `templateEvalType=changelog` |
| `-D=<key=value>` | Yes | Args | `arguments` |
| `--download` | — | Input | `templateEvalType=download` |
| `-g, --debug` | — | Input | `logLevel=debug` |
| `-grs, --git-root-search` | — | Input | `gitRootSearch` |
| `-h, --help` | — | Args | `arguments` |
| `-i, --info` | — | Input | `logLevel=info` |
| `--input-directory=<directory>` | — | Input | `templateInputType=directory + templateEvalInput` |
| `--input-file=<file>` | — | Input | `templateInputType=file + templateEvalInput` |
| `-o, --overwrite` | — | Input | `templateEvalOverwrite` |
| `-od, --output-directory=<directory>` | — | Input | `outputDirectory` |
| `-P, --set-property=<key=value>` | Yes | Input | `properties` |
| `-q, --quiet` | — | Input | `logLevel=quiet` |
| `--reproducible` | — | Input | `reproducible` |
| `-rp, --reject-platform=<platform>` | Yes | Input | `rejectPlatform` |
| `-scp, --select-current-platform` | — | Input | `selectCurrentPlatform` |
| `--settings-file=<file>` | — | Input | `settingsFile` |
| `-sp, --select-platform=<platform>` | Yes | Input | `selectPlatform` |
| `--strict` | — | Input | `strict` |
| `--target-directory=<directory>` | — | Input | `templateEvalTargetDirectory` |
| `-V, --version` | — | Args | `arguments` |
| `-w, --warn` | — | Input | `logLevel=warn` |
| `--yolo` | — | Input | `yolo` |

### download

Task command `download`.

| CLI option | Repeatable | Route | Task input or selection |
|---|:---:|---|---|
| `-b, --basedir=<directory>` | — | Input | `baseDirectory` |
| `-c, --config-file=<file>` | — | Input | `configFile` |
| `-D=<key=value>` | Yes | Args | `arguments` |
| `--dry-run` | — | Input | `dryRun` |
| `-g, --debug` | — | Input | `logLevel=debug` |
| `-grs, --git-root-search` | — | Input | `gitRootSearch` |
| `-h, --help` | — | Args | `arguments` |
| `-i, --info` | — | Input | `logLevel=info` |
| `-od, --output-directory=<directory>` | — | Input | `outputDirectory` |
| `-P, --set-property=<key=value>` | Yes | Input | `properties` |
| `-q, --quiet` | — | Input | `logLevel=quiet` |
| `--reproducible` | — | Input | `reproducible` |
| `--settings-file=<file>` | — | Input | `settingsFile` |
| `--strict` | — | Input | `strict` |
| `-V, --version` | — | Args | `arguments` |
| `-w, --warn` | — | Input | `logLevel=warn` |
| `--yolo` | — | Input | `yolo` |
| `-d, --downloader=<downloader>` | Yes | Input | `downloader` |
| `-dn, --downloader-name=<name>` | Yes | Input | `downloaderName` |
| `-xd, --exclude-downloader=<downloader>` | Yes | Input | `excludeDownloader` |
| `-xdn, --exclude-downloader-name=<name>` | Yes | Input | `excludeDownloaderName` |

### assemble

Task command `assemble`.

| CLI option | Repeatable | Route | Task input or selection |
|---|:---:|---|---|
| `-b, --basedir=<directory>` | — | Input | `baseDirectory` |
| `-c, --config-file=<file>` | — | Input | `configFile` |
| `-D=<key=value>` | Yes | Args | `arguments` |
| `-g, --debug` | — | Input | `logLevel=debug` |
| `-grs, --git-root-search` | — | Input | `gitRootSearch` |
| `-h, --help` | — | Args | `arguments` |
| `-i, --info` | — | Input | `logLevel=info` |
| `-od, --output-directory=<directory>` | — | Input | `outputDirectory` |
| `-P, --set-property=<key=value>` | Yes | Input | `properties` |
| `-q, --quiet` | — | Input | `logLevel=quiet` |
| `--reproducible` | — | Input | `reproducible` |
| `-rp, --reject-platform=<platform>` | Yes | Input | `rejectPlatform` |
| `-scp, --select-current-platform` | — | Input | `selectCurrentPlatform` |
| `--settings-file=<file>` | — | Input | `settingsFile` |
| `-sp, --select-platform=<platform>` | Yes | Input | `selectPlatform` |
| `--strict` | — | Input | `strict` |
| `-V, --version` | — | Args | `arguments` |
| `-w, --warn` | — | Input | `logLevel=warn` |
| `--yolo` | — | Input | `yolo` |
| `-d, --distribution=<distribution>` | Yes | Input | `distribution` |
| `-s, --assembler=<assembler>` | Yes | Input | `assembler` |
| `-xd, --exclude-distribution=<distribution>` | Yes | Input | `excludeDistribution` |
| `-xs, --exclude-assembler=<assembler>` | Yes | Input | `excludeAssembler` |

### changelog

Task command `changelog`.

| CLI option | Repeatable | Route | Task input or selection |
|---|:---:|---|---|
| `-b, --basedir=<directory>` | — | Input | `baseDirectory` |
| `-c, --config-file=<file>` | — | Input | `configFile` |
| `-D=<key=value>` | Yes | Args | `arguments` |
| `--dry-run` | — | Input | `dryRun` |
| `-g, --debug` | — | Input | `logLevel=debug` |
| `-grs, --git-root-search` | — | Input | `gitRootSearch` |
| `-h, --help` | — | Args | `arguments` |
| `-i, --info` | — | Input | `logLevel=info` |
| `-od, --output-directory=<directory>` | — | Input | `outputDirectory` |
| `-P, --set-property=<key=value>` | Yes | Input | `properties` |
| `-q, --quiet` | — | Input | `logLevel=quiet` |
| `--reproducible` | — | Input | `reproducible` |
| `--settings-file=<file>` | — | Input | `settingsFile` |
| `--strict` | — | Input | `strict` |
| `-V, --version` | — | Args | `arguments` |
| `-w, --warn` | — | Input | `logLevel=warn` |
| `--yolo` | — | Input | `yolo` |

### catalog

Task command `catalog`.

| CLI option | Repeatable | Route | Task input or selection |
|---|:---:|---|---|
| `-b, --basedir=<directory>` | — | Input | `baseDirectory` |
| `-c, --config-file=<file>` | — | Input | `configFile` |
| `-D=<key=value>` | Yes | Args | `arguments` |
| `-g, --debug` | — | Input | `logLevel=debug` |
| `-grs, --git-root-search` | — | Input | `gitRootSearch` |
| `-h, --help` | — | Args | `arguments` |
| `-i, --info` | — | Input | `logLevel=info` |
| `-od, --output-directory=<directory>` | — | Input | `outputDirectory` |
| `-P, --set-property=<key=value>` | Yes | Input | `properties` |
| `-q, --quiet` | — | Input | `logLevel=quiet` |
| `--reproducible` | — | Input | `reproducible` |
| `-rp, --reject-platform=<platform>` | Yes | Input | `rejectPlatform` |
| `-scp, --select-current-platform` | — | Input | `selectCurrentPlatform` |
| `--settings-file=<file>` | — | Input | `settingsFile` |
| `-sp, --select-platform=<platform>` | Yes | Input | `selectPlatform` |
| `--strict` | — | Input | `strict` |
| `-V, --version` | — | Args | `arguments` |
| `-w, --warn` | — | Input | `logLevel=warn` |
| `--yolo` | — | Input | `yolo` |
| `--cataloger=<cataloger>` | Yes | Input | `cataloger` |
| `--distribution=<distribution>` | Yes | Input | `distribution` |
| `-y, --deployer=<deployer>` | Yes | Input | `deployer` |
| `-yn, --deployer-name=<name>` | Yes | Input | `deployerName` |
| `--exclude-cataloger=<cataloger>` | Yes | Input | `excludeCataloger` |
| `--exclude-distribution=<distribution>` | Yes | Input | `excludeDistribution` |
| `-xy, --exclude-deployer=<deployer>` | Yes | Input | `excludeDeployer` |
| `-xyn, --exclude-deployer-name=<name>` | Yes | Input | `excludeDeployerName` |

### checksum

Task command `checksum`.

| CLI option | Repeatable | Route | Task input or selection |
|---|:---:|---|---|
| `-b, --basedir=<directory>` | — | Input | `baseDirectory` |
| `-c, --config-file=<file>` | — | Input | `configFile` |
| `-D=<key=value>` | Yes | Args | `arguments` |
| `-g, --debug` | — | Input | `logLevel=debug` |
| `-grs, --git-root-search` | — | Input | `gitRootSearch` |
| `-h, --help` | — | Args | `arguments` |
| `-i, --info` | — | Input | `logLevel=info` |
| `-od, --output-directory=<directory>` | — | Input | `outputDirectory` |
| `-P, --set-property=<key=value>` | Yes | Input | `properties` |
| `-q, --quiet` | — | Input | `logLevel=quiet` |
| `--reproducible` | — | Input | `reproducible` |
| `-rp, --reject-platform=<platform>` | Yes | Input | `rejectPlatform` |
| `-scp, --select-current-platform` | — | Input | `selectCurrentPlatform` |
| `--settings-file=<file>` | — | Input | `settingsFile` |
| `-sp, --select-platform=<platform>` | Yes | Input | `selectPlatform` |
| `--strict` | — | Input | `strict` |
| `-V, --version` | — | Args | `arguments` |
| `-w, --warn` | — | Input | `logLevel=warn` |
| `--yolo` | — | Input | `yolo` |
| `-d, --distribution=<distribution>` | Yes | Input | `distribution` |
| `-xd, --exclude-distribution=<distribution>` | Yes | Input | `excludeDistribution` |

### sign

Task command `sign`.

| CLI option | Repeatable | Route | Task input or selection |
|---|:---:|---|---|
| `-b, --basedir=<directory>` | — | Input | `baseDirectory` |
| `-c, --config-file=<file>` | — | Input | `configFile` |
| `-D=<key=value>` | Yes | Args | `arguments` |
| `-g, --debug` | — | Input | `logLevel=debug` |
| `-grs, --git-root-search` | — | Input | `gitRootSearch` |
| `-h, --help` | — | Args | `arguments` |
| `-i, --info` | — | Input | `logLevel=info` |
| `-od, --output-directory=<directory>` | — | Input | `outputDirectory` |
| `-P, --set-property=<key=value>` | Yes | Input | `properties` |
| `-q, --quiet` | — | Input | `logLevel=quiet` |
| `--reproducible` | — | Input | `reproducible` |
| `-rp, --reject-platform=<platform>` | Yes | Input | `rejectPlatform` |
| `-scp, --select-current-platform` | — | Input | `selectCurrentPlatform` |
| `--settings-file=<file>` | — | Input | `settingsFile` |
| `-sp, --select-platform=<platform>` | Yes | Input | `selectPlatform` |
| `--strict` | — | Input | `strict` |
| `-V, --version` | — | Args | `arguments` |
| `-w, --warn` | — | Input | `logLevel=warn` |
| `--yolo` | — | Input | `yolo` |
| `-d, --distribution=<distribution>` | Yes | Input | `distribution` |
| `-xd, --exclude-distribution=<distribution>` | Yes | Input | `excludeDistribution` |

### deploy

Task command `deploy`.

| CLI option | Repeatable | Route | Task input or selection |
|---|:---:|---|---|
| `-b, --basedir=<directory>` | — | Input | `baseDirectory` |
| `-c, --config-file=<file>` | — | Input | `configFile` |
| `-D=<key=value>` | Yes | Args | `arguments` |
| `--dry-run` | — | Input | `dryRun` |
| `-g, --debug` | — | Input | `logLevel=debug` |
| `-grs, --git-root-search` | — | Input | `gitRootSearch` |
| `-h, --help` | — | Args | `arguments` |
| `-i, --info` | — | Input | `logLevel=info` |
| `-od, --output-directory=<directory>` | — | Input | `outputDirectory` |
| `-P, --set-property=<key=value>` | Yes | Input | `properties` |
| `-q, --quiet` | — | Input | `logLevel=quiet` |
| `--reproducible` | — | Input | `reproducible` |
| `--settings-file=<file>` | — | Input | `settingsFile` |
| `--strict` | — | Input | `strict` |
| `-V, --version` | — | Args | `arguments` |
| `-w, --warn` | — | Input | `logLevel=warn` |
| `--yolo` | — | Input | `yolo` |
| `-y, --deployer=<deployer>` | Yes | Input | `deployer` |
| `-yn, --deployer-name=<name>` | Yes | Input | `deployerName` |
| `-xy, --exclude-deployer=<deployer>` | Yes | Input | `excludeDeployer` |
| `-xyn, --exclude-deployer-name=<name>` | Yes | Input | `excludeDeployerName` |

### upload

Task command `upload`.

| CLI option | Repeatable | Route | Task input or selection |
|---|:---:|---|---|
| `-b, --basedir=<directory>` | — | Input | `baseDirectory` |
| `-c, --config-file=<file>` | — | Input | `configFile` |
| `-D=<key=value>` | Yes | Args | `arguments` |
| `--dry-run` | — | Input | `dryRun` |
| `-g, --debug` | — | Input | `logLevel=debug` |
| `-grs, --git-root-search` | — | Input | `gitRootSearch` |
| `-h, --help` | — | Args | `arguments` |
| `-i, --info` | — | Input | `logLevel=info` |
| `-od, --output-directory=<directory>` | — | Input | `outputDirectory` |
| `-P, --set-property=<key=value>` | Yes | Input | `properties` |
| `-q, --quiet` | — | Input | `logLevel=quiet` |
| `--reproducible` | — | Input | `reproducible` |
| `-rp, --reject-platform=<platform>` | Yes | Input | `rejectPlatform` |
| `-scp, --select-current-platform` | — | Input | `selectCurrentPlatform` |
| `--settings-file=<file>` | — | Input | `settingsFile` |
| `-sp, --select-platform=<platform>` | Yes | Input | `selectPlatform` |
| `--strict` | — | Input | `strict` |
| `-V, --version` | — | Args | `arguments` |
| `-w, --warn` | — | Input | `logLevel=warn` |
| `--yolo` | — | Input | `yolo` |
| `--cataloger=<cataloger>` | Yes | Input | `cataloger` |
| `-d, --distribution=<distribution>` | Yes | Input | `distribution` |
| `-u, --uploader=<uploader>` | Yes | Input | `uploader` |
| `-un, --uploader-name=<name>` | Yes | Input | `uploaderName` |
| `--exclude-cataloger=<cataloger>` | Yes | Input | `excludeCataloger` |
| `-xd, --exclude-distribution=<distribution>` | Yes | Input | `excludeDistribution` |
| `-xu, --exclude-uploader=<uploader>` | Yes | Input | `excludeUploader` |
| `-xun, --exclude-uploader-name=<name>` | Yes | Input | `excludeUploaderName` |

### release

Task command `release`.

| CLI option | Repeatable | Route | Task input or selection |
|---|:---:|---|---|
| `-b, --basedir=<directory>` | — | Input | `baseDirectory` |
| `-c, --config-file=<file>` | — | Input | `configFile` |
| `-D=<key=value>` | Yes | Args | `arguments` |
| `--dry-run` | — | Input | `dryRun` |
| `-g, --debug` | — | Input | `logLevel=debug` |
| `-grs, --git-root-search` | — | Input | `gitRootSearch` |
| `-h, --help` | — | Args | `arguments` |
| `-i, --info` | — | Input | `logLevel=info` |
| `-od, --output-directory=<directory>` | — | Input | `outputDirectory` |
| `-P, --set-property=<key=value>` | Yes | Input | `properties` |
| `-q, --quiet` | — | Input | `logLevel=quiet` |
| `--reproducible` | — | Input | `reproducible` |
| `-rp, --reject-platform=<platform>` | Yes | Input | `rejectPlatform` |
| `-scp, --select-current-platform` | — | Input | `selectCurrentPlatform` |
| `--settings-file=<file>` | — | Input | `settingsFile` |
| `-sp, --select-platform=<platform>` | Yes | Input | `selectPlatform` |
| `--strict` | — | Input | `strict` |
| `-V, --version` | — | Args | `arguments` |
| `-w, --warn` | — | Input | `logLevel=warn` |
| `--yolo` | — | Input | `yolo` |
| `--cataloger=<cataloger>` | Yes | Input | `cataloger` |
| `-d, --distribution=<distribution>` | Yes | Input | `distribution` |
| `-u, --uploader=<uploader>` | Yes | Input | `uploader` |
| `-un, --uploader-name=<name>` | Yes | Input | `uploaderName` |
| `-y, --deployer=<deployer>` | Yes | Input | `deployer` |
| `-yn, --deployer-name=<name>` | Yes | Input | `deployerName` |
| `--exclude-cataloger=<cataloger>` | Yes | Input | `excludeCataloger` |
| `-xd, --exclude-distribution=<distribution>` | Yes | Input | `excludeDistribution` |
| `-xu, --exclude-uploader=<uploader>` | Yes | Input | `excludeUploader` |
| `-xun, --exclude-uploader-name=<name>` | Yes | Input | `excludeUploaderName` |
| `-xy, --exclude-deployer=<deployer>` | Yes | Input | `excludeDeployer` |
| `-xyn, --exclude-deployer-name=<name>` | Yes | Input | `excludeDeployerName` |
| `--author=<author>` | Yes | Args | `arguments` |
| `--auto-config` | — | Args | `arguments` |
| `--branch=<branch>` | — | Args | `arguments` |
| `--changelog=<changelog>` | — | Args | `arguments` |
| `--changelog-formatted` | — | Args | `arguments` |
| `--commit-author-email=<email>` | — | Args | `arguments` |
| `--commit-author-name=<name>` | — | Args | `arguments` |
| `--draft` | — | Args | `arguments` |
| `--file=<file>` | Yes | Args | `arguments` |
| `--glob=<glob>` | Yes | Args | `arguments` |
| `--milestone-name=<name>` | — | Args | `arguments` |
| `--overwrite` | — | Args | `arguments` |
| `--prerelease` | — | Args | `arguments` |
| `--prerelease-pattern=<pattern>` | — | Args | `arguments` |
| `--previous-tag-name=<tag>` | — | Args | `arguments` |
| `--project-copyright=<copyright>` | — | Args | `arguments` |
| `--project-description=<description>` | — | Args | `arguments` |
| `--project-inception-year=<year>` | — | Args | `arguments` |
| `--project-name=<name>` | — | Args | `arguments` |
| `--project-snapshot-full-changelog` | — | Args | `arguments` |
| `--project-snapshot-label=<label>` | — | Args | `arguments` |
| `--project-snapshot-pattern=<pattern>` | — | Args | `arguments` |
| `--project-stereotype=<stereotype>` | — | Args | `arguments` |
| `--project-version=<version>` | — | Args | `arguments` |
| `--project-version-pattern=<pattern>` | — | Args | `arguments` |
| `--release-name=<name>` | — | Args | `arguments` |
| `--signing-armored` | — | Args | `arguments` |
| `--signing-enabled` | — | Args | `arguments` |
| `--skip-checksums` | — | Args | `arguments` |
| `--skip-release` | — | Args | `arguments` |
| `--skip-tag` | — | Args | `arguments` |
| `--tag-name=<tag>` | — | Args | `arguments` |
| `--update` | — | Args | `arguments` |
| `--update-section=<section>` | Yes | Args | `arguments` |
| `--username=<username>` | — | Args | `arguments` |

### prepare

Task command `prepare`.

| CLI option | Repeatable | Route | Task input or selection |
|---|:---:|---|---|
| `-b, --basedir=<directory>` | — | Input | `baseDirectory` |
| `-c, --config-file=<file>` | — | Input | `configFile` |
| `-D=<key=value>` | Yes | Args | `arguments` |
| `-g, --debug` | — | Input | `logLevel=debug` |
| `-grs, --git-root-search` | — | Input | `gitRootSearch` |
| `-h, --help` | — | Args | `arguments` |
| `-i, --info` | — | Input | `logLevel=info` |
| `-od, --output-directory=<directory>` | — | Input | `outputDirectory` |
| `-P, --set-property=<key=value>` | Yes | Input | `properties` |
| `-q, --quiet` | — | Input | `logLevel=quiet` |
| `--reproducible` | — | Input | `reproducible` |
| `-rp, --reject-platform=<platform>` | Yes | Input | `rejectPlatform` |
| `-scp, --select-current-platform` | — | Input | `selectCurrentPlatform` |
| `--settings-file=<file>` | — | Input | `settingsFile` |
| `-sp, --select-platform=<platform>` | Yes | Input | `selectPlatform` |
| `--strict` | — | Input | `strict` |
| `-V, --version` | — | Args | `arguments` |
| `-w, --warn` | — | Input | `logLevel=warn` |
| `--yolo` | — | Input | `yolo` |
| `-d, --distribution=<distribution>` | Yes | Input | `distribution` |
| `-p, --packager=<packager>` | Yes | Input | `packager` |
| `-xd, --exclude-distribution=<distribution>` | Yes | Input | `excludeDistribution` |
| `-xp, --exclude-packager=<packager>` | Yes | Input | `excludePackager` |

### package

Task command `package`.

| CLI option | Repeatable | Route | Task input or selection |
|---|:---:|---|---|
| `-b, --basedir=<directory>` | — | Input | `baseDirectory` |
| `-c, --config-file=<file>` | — | Input | `configFile` |
| `-D=<key=value>` | Yes | Args | `arguments` |
| `--dry-run` | — | Input | `dryRun` |
| `-g, --debug` | — | Input | `logLevel=debug` |
| `-grs, --git-root-search` | — | Input | `gitRootSearch` |
| `-h, --help` | — | Args | `arguments` |
| `-i, --info` | — | Input | `logLevel=info` |
| `-od, --output-directory=<directory>` | — | Input | `outputDirectory` |
| `-P, --set-property=<key=value>` | Yes | Input | `properties` |
| `-q, --quiet` | — | Input | `logLevel=quiet` |
| `--reproducible` | — | Input | `reproducible` |
| `-rp, --reject-platform=<platform>` | Yes | Input | `rejectPlatform` |
| `-scp, --select-current-platform` | — | Input | `selectCurrentPlatform` |
| `--settings-file=<file>` | — | Input | `settingsFile` |
| `-sp, --select-platform=<platform>` | Yes | Input | `selectPlatform` |
| `--strict` | — | Input | `strict` |
| `-V, --version` | — | Args | `arguments` |
| `-w, --warn` | — | Input | `logLevel=warn` |
| `--yolo` | — | Input | `yolo` |
| `-d, --distribution=<distribution>` | Yes | Input | `distribution` |
| `-p, --packager=<packager>` | Yes | Input | `packager` |
| `-xd, --exclude-distribution=<distribution>` | Yes | Input | `excludeDistribution` |
| `-xp, --exclude-packager=<packager>` | Yes | Input | `excludePackager` |

### publish

Task command `publish`.

| CLI option | Repeatable | Route | Task input or selection |
|---|:---:|---|---|
| `-b, --basedir=<directory>` | — | Input | `baseDirectory` |
| `-c, --config-file=<file>` | — | Input | `configFile` |
| `-D=<key=value>` | Yes | Args | `arguments` |
| `--dry-run` | — | Input | `dryRun` |
| `-g, --debug` | — | Input | `logLevel=debug` |
| `-grs, --git-root-search` | — | Input | `gitRootSearch` |
| `-h, --help` | — | Args | `arguments` |
| `-i, --info` | — | Input | `logLevel=info` |
| `-od, --output-directory=<directory>` | — | Input | `outputDirectory` |
| `-P, --set-property=<key=value>` | Yes | Input | `properties` |
| `-q, --quiet` | — | Input | `logLevel=quiet` |
| `--reproducible` | — | Input | `reproducible` |
| `-rp, --reject-platform=<platform>` | Yes | Input | `rejectPlatform` |
| `-scp, --select-current-platform` | — | Input | `selectCurrentPlatform` |
| `--settings-file=<file>` | — | Input | `settingsFile` |
| `-sp, --select-platform=<platform>` | Yes | Input | `selectPlatform` |
| `--strict` | — | Input | `strict` |
| `-V, --version` | — | Args | `arguments` |
| `-w, --warn` | — | Input | `logLevel=warn` |
| `--yolo` | — | Input | `yolo` |
| `-d, --distribution=<distribution>` | Yes | Input | `distribution` |
| `-p, --packager=<packager>` | Yes | Input | `packager` |
| `-xd, --exclude-distribution=<distribution>` | Yes | Input | `excludeDistribution` |
| `-xp, --exclude-packager=<packager>` | Yes | Input | `excludePackager` |

### announce

Task command `announce`.

| CLI option | Repeatable | Route | Task input or selection |
|---|:---:|---|---|
| `-b, --basedir=<directory>` | — | Input | `baseDirectory` |
| `-c, --config-file=<file>` | — | Input | `configFile` |
| `-D=<key=value>` | Yes | Args | `arguments` |
| `--dry-run` | — | Input | `dryRun` |
| `-g, --debug` | — | Input | `logLevel=debug` |
| `-grs, --git-root-search` | — | Input | `gitRootSearch` |
| `-h, --help` | — | Args | `arguments` |
| `-i, --info` | — | Input | `logLevel=info` |
| `-od, --output-directory=<directory>` | — | Input | `outputDirectory` |
| `-P, --set-property=<key=value>` | Yes | Input | `properties` |
| `-q, --quiet` | — | Input | `logLevel=quiet` |
| `--reproducible` | — | Input | `reproducible` |
| `--settings-file=<file>` | — | Input | `settingsFile` |
| `--strict` | — | Input | `strict` |
| `-V, --version` | — | Args | `arguments` |
| `-w, --warn` | — | Input | `logLevel=warn` |
| `--yolo` | — | Input | `yolo` |
| `-a, --announcer=<announcer>` | Yes | Input | `announcer` |
| `-xa, --exclude-announcer=<announcer>` | Yes | Input | `excludeAnnouncer` |

### full-release

Task command `fullRelease`.

| CLI option | Repeatable | Route | Task input or selection |
|---|:---:|---|---|
| `-b, --basedir=<directory>` | — | Input | `baseDirectory` |
| `-c, --config-file=<file>` | — | Input | `configFile` |
| `-D=<key=value>` | Yes | Args | `arguments` |
| `--dry-run` | — | Input | `dryRun` |
| `-g, --debug` | — | Input | `logLevel=debug` |
| `-grs, --git-root-search` | — | Input | `gitRootSearch` |
| `-h, --help` | — | Args | `arguments` |
| `-i, --info` | — | Input | `logLevel=info` |
| `-od, --output-directory=<directory>` | — | Input | `outputDirectory` |
| `-P, --set-property=<key=value>` | Yes | Input | `properties` |
| `-q, --quiet` | — | Input | `logLevel=quiet` |
| `--reproducible` | — | Input | `reproducible` |
| `-rp, --reject-platform=<platform>` | Yes | Input | `rejectPlatform` |
| `-scp, --select-current-platform` | — | Input | `selectCurrentPlatform` |
| `--settings-file=<file>` | — | Input | `settingsFile` |
| `-sp, --select-platform=<platform>` | Yes | Input | `selectPlatform` |
| `--strict` | — | Input | `strict` |
| `-V, --version` | — | Args | `arguments` |
| `-w, --warn` | — | Input | `logLevel=warn` |
| `--yolo` | — | Input | `yolo` |
| `-a, --announcer=<announcer>` | Yes | Input | `announcer` |
| `--cataloger=<cataloger>` | Yes | Input | `cataloger` |
| `-d, --distribution=<distribution>` | Yes | Input | `distribution` |
| `-p, --packager=<packager>` | Yes | Input | `packager` |
| `-u, --uploader=<uploader>` | Yes | Input | `uploader` |
| `-un, --uploader-name=<name>` | Yes | Input | `uploaderName` |
| `-y, --deployer=<deployer>` | Yes | Input | `deployer` |
| `-yn, --deployer-name=<name>` | Yes | Input | `deployerName` |
| `--exclude-cataloger=<cataloger>` | Yes | Input | `excludeCataloger` |
| `-xa, --exclude-announcer=<announcer>` | Yes | Input | `excludeAnnouncer` |
| `-xd, --exclude-distribution=<distribution>` | Yes | Input | `excludeDistribution` |
| `-xp, --exclude-packager=<packager>` | Yes | Input | `excludePackager` |
| `-xu, --exclude-uploader=<uploader>` | Yes | Input | `excludeUploader` |
| `-xun, --exclude-uploader-name=<name>` | Yes | Input | `excludeUploaderName` |
| `-xy, --exclude-deployer=<deployer>` | Yes | Input | `excludeDeployer` |
| `-xyn, --exclude-deployer-name=<name>` | Yes | Input | `excludeDeployerName` |

### generate-completion

Task command `custom` with `arguments: generate-completion` as the starting point.

| CLI option | Repeatable | Route | Task input or selection |
|---|:---:|---|---|
| `-h, --help` | — | Custom | `arguments` |
| `-V, --version` | — | Custom | `arguments` |

### json-schema

Task command `jsonSchema`.

| CLI option | Repeatable | Route | Task input or selection |
|---|:---:|---|---|
| `-D=<key=value>` | Yes | Args | `arguments` |
| `-h, --help` | — | Args | `arguments` |
| `-V, --version` | — | Args | `arguments` |

## Root and template group

These two dispatchers add six option rows outside the 21-command totals. For example, use `command: custom` with `arguments: 'template --help'` to inspect the template group.

### Root

Task command `custom`.

| CLI option | Repeatable | Route | Task input or selection |
|---|:---:|---|---|
| `-D=<key=value>` | Yes | Custom | `arguments` |
| `-h, --help` | — | Custom | `arguments` |
| `-V, --version` | — | Custom | `arguments` |

### template

Task command `custom` with `arguments: template` as the starting point.

| CLI option | Repeatable | Route | Task input or selection |
|---|:---:|---|---|
| `-D=<key=value>` | Yes | Custom | `arguments` |
| `-h, --help` | — | Custom | `arguments` |
| `-V, --version` | — | Custom | `arguments` |
