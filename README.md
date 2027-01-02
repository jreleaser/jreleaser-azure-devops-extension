# JReleaser Azure Pipelines Extension

Build: ![Build Status](https://dev.azure.com/JReleaser/jreleaser-azure-devops-extension/_apis/build/status/Build)

## Overview

Use [JReleaser](https://jreleaser.org/guide/latest/index.html) in Azure Pipelines to create releases, generate
changelogs, sign artifacts, and publish packages.

- `JReleaserInstaller@0` installs the standalone distribution, including its Java runtime.
- `JReleaserInvoker@0` runs a JReleaser command and can export results to later steps and jobs.

## Prerequisites

Install the [JReleaser extension](https://marketplace.visualstudio.com/items?itemName=JReleaser.jreleaser-azure-devops-extension)
in your Azure DevOps organization. The Installer needs GitHub access to resolve `latest` or download an uncached version.
If `jreleaser` is already on the agent's `PATH`, you can skip the Installer.

Both tasks require Azure Pipelines agent 3.232.1 or later with a compatible Node.js task runner.
Use Node 24. The Node 20 runner remains available for older agents that include it.
Agents with only the Node 16 runner must be upgraded.

## Quick Start

To check the installation without publishing a release, save this minimal `jreleaser.yml` in your repository root
or use your existing configuration.

```yaml
project:
  name: sample
  version: 1.2.3
```

Add these steps to your pipeline. The Invoker runs `jreleaser config --assembly` to validate and display the
assembly configuration. The sample above needs no release credentials.

```yaml
steps:
- task: JReleaserInstaller@0
  inputs:
    version: '1.27.0'

- task: JReleaserInvoker@0
  inputs:
    command: 'config'
    configType: 'assembly'
```

## Run a Release

Configure the release service and build any artifacts referenced by your configuration before running
`fullRelease`. This GitHub example uses a pipeline secret named `JRELEASER_GITHUB_TOKEN` and fetches Git history
and tags for the changelog.

```yaml
steps:
- checkout: self
  fetchDepth: 0
  fetchTags: true

- task: JReleaserInstaller@0
  inputs:
    version: '1.27.0'

- task: JReleaserInvoker@0
  env:
    JRELEASER_GITHUB_TOKEN: $(JRELEASER_GITHUB_TOKEN)
  inputs:
    command: 'fullRelease'
    configFile: '$(System.DefaultWorkingDirectory)/jreleaser.yml'
    dryRun: true
    logLevel: 'info'
```

Review the dry run before removing `dryRun: true` to publish. A dry run can still require credentials and network
access. To supply a version or tag from the pipeline, set `JRELEASER_PROJECT_VERSION` or `JRELEASER_TAG_NAME` in
the Invoker's `env` block.

## Pass Secrets Safely

Map Azure Pipelines secret variables through the task's `env` block. Keep credentials out of `arguments` and
`properties` because command-line arguments can appear in logs.

```yaml
steps:
- task: JReleaserInvoker@0
  env:
    JRELEASER_GITHUB_TOKEN: $(JRELEASER_GITHUB_TOKEN)
    JRELEASER_GPG_PASSPHRASE: $(JRELEASER_GPG_PASSPHRASE)
  inputs:
    command: 'release'
    dryRun: true
```

## Pass Additional Arguments

Use `settingsFile` to load a JReleaser settings file with `env` or any command that accepts `configFile`.
Supply the path to an existing file. Relative paths start at the task working directory,
even when `baseDirectory` points to a subdirectory. Leave this input empty to use JReleaser's defaults.

```yaml
steps:
- task: JReleaserInvoker@0
  inputs:
    command: 'config'
    configType: 'assembly'
    settingsFile: 'ci/build settings.properties'
```

Use `arguments` for additional CLI options. An explicit `--settings-file` in `arguments` takes precedence
over `settingsFile`. If an argument file supplies this option, leave the task input empty.

The Invoker supplies `--config-file` for commands that use a configuration file. Set `configFile` to change its
path. Passing `--config-file` again in `arguments` causes a duplicate option error.

With `command: custom`, put the command name and all its options in `arguments`.

```yaml
steps:
- task: JReleaserInvoker@0
  inputs:
    command: 'custom'
    arguments: 'env --settings-file "$(System.DefaultWorkingDirectory)/jreleaser.properties"'
```

## Publish a pipeline summary

Set `publishSummary: true` to add a Markdown report to the Azure Pipelines run. For example, after installing
JReleaser and building your artifacts, use a dry run to preview the release. Configure any credentials your project
requires, including for dry runs.

```yaml
- task: JReleaserInvoker@0
  inputs:
    command: release
    dryRun: true
    publishSummary: true
```

Open the pipeline run and select **Extensions** next to **Summary** to view the report.
Each invocation that publishes a summary adds a separate report.

The summary reports CLI success or an explicit dry run, without claiming that a release was published.
Use the `dryRun` input or a literal `--dry-run` argument for the dry-run label. The Invoker cannot inspect
flags in argument files. You can enable `exportOutputProperties` independently.

Supported commands are `release`, `fullRelease`, `changelog`, `checksum`, `assemble`, `package`, `publish`,
`deploy`, `sign`, and `upload`. The Invoker reads selected project and Git fields from a fresh
`jreleaser/output.properties` under the [output directory](#output-file-location). It includes up to 20
SHA-256 entries and 20 lines of changelog text when those files are updated. Optional reports larger than
4 MiB are skipped. Failed commands and missing or unchanged properties produce no summary.
A summary generation error is a warning and does not change the command result.

Only enable summaries for metadata, filenames and changelogs safe for everyone who can view the run.
The task does not include raw logs or arbitrary properties. Treat summary content as visible to run viewers.

## Use Output Properties

Set `exportOutputProperties: true` and give the Invoker step a `name`. The task exports variables only when a
successful command creates or updates `output.properties`.

The following example uses `config` to read the project version. In the same job, reference the output as
`$(jreleaser.JRELEASER_PROJECTVERSION)`. In a downstream job, use `dependsOn` and map the output through
`dependencies`.

```yaml
jobs:
- job: inspect
  steps:
  - task: JReleaserInstaller@0
    inputs:
      version: '1.27.0'

  - task: JReleaserInvoker@0
    name: jreleaser
    env:
      JRELEASER_GITHUB_TOKEN: $(JRELEASER_GITHUB_TOKEN)
    inputs:
      command: 'config'
      configFile: '$(System.DefaultWorkingDirectory)/jreleaser.yml'
      exportOutputProperties: true

  - script: echo "$(jreleaser.JRELEASER_PROJECTVERSION)"

- job: notify
  dependsOn: inspect
  variables:
    jreleaserVersion: $[ dependencies.inspect.outputs['jreleaser.JRELEASER_PROJECTVERSION'] ]
  steps:
  - script: echo "$(jreleaserVersion)"
```

### Variable names

The Invoker uppercases each property key and adds the `JRELEASER_` prefix. It replaces runs of characters outside
`A-Z`, `a-z`, and `0-9` with a single underscore and trims leading and trailing underscores. It keeps camelCase
words together.

| JReleaser property | Azure Pipelines output variable |
| --- | --- |
| `projectName` | `JRELEASER_PROJECTNAME` |
| `projectVersion` | `JRELEASER_PROJECTVERSION` |
| `projectVersionMajor` | `JRELEASER_PROJECTVERSIONMAJOR` |
| `commitFullHash` | `JRELEASER_COMMITFULLHASH` |
| `releaseName` | `JRELEASER_RELEASENAME` |
| `tagName` | `JRELEASER_TAGNAME` |

Use `JRELEASER_PROJECT_VERSION` in `env` to set the project version. To read it back, use the output variable
`JRELEASER_PROJECTVERSION`. A custom key such as `project.version` produces `JRELEASER_PROJECT_VERSION`.
If two keys produce the same variable name, the Invoker keeps the first and warns about the duplicate.

Use this feature only for non-sensitive values. The Invoker skips keys that look secret-like and passes exported
values to Azure Pipelines through `task.setvariable` as non-secret output variables.

### Output file location

Set `outputDirectory` on commands that accept `configFile` to choose where JReleaser writes its reports.
For example, `baseDirectory: 'app'` and `outputDirectory: 'build files'` produce
`app/build files/jreleaser/output.properties`. Both output variables and pipeline summaries use this location.
For `templateGenerate`, keep using `templateGenerateOutputDirectory` for the trace log.

Relative output directories start at the [JReleaser base directory](#configuration-and-base-directory).
The Invoker uses the first available setting in this order.

1. `-Djreleaser.output.directory` in `arguments`
2. The `JRELEASER_OUTPUT_DIRECTORY` environment variable
3. `--output-directory` or `-od` in `arguments`
4. The `outputDirectory` input
5. The default directory `out`

If an argument file supplies `--output-directory`, leave `outputDirectory` empty to avoid a duplicate option.

If you set the base directory only through JVM options, an argument file, or combined short options, the Invoker
cannot infer the report location from those settings. To export variables, set `JRELEASER_OUTPUT_DIRECTORY` to
an absolute path such as `$(System.DefaultWorkingDirectory)/reports` in the task's `env`.

The Invoker warns and skips export if the file is missing or unchanged. The `custom`, `env`, `init`, `jsonSchema`,
and `templateGenerate` commands do not support output variables.

## Tasks

### JReleaser Installer

The Installer defaults to `version: 'latest'`. Pin a version such as `'1.27.0'` for repeatable builds. The
`@0` in `JReleaserInstaller@0` selects the Azure task's major version.

The Installer selects a standalone archive for the agent's platform. JReleaser 1.27.0 provides x64 and ARM64
archives for Linux (glibc and musl), macOS, and Windows. Available archives depend on the selected release.

For a pinned version, the Installer checks the agent's tool cache for the matching platform archive before
contacting GitHub. A valid cache hit needs no GitHub access. If extraction or executable verification fails for a cached archive, the Installer downloads and verifies a fresh copy once. With `latest`, the Installer first asks GitHub which
version to use, then checks the cache for that version.

On a cache miss, the Installer verifies the archive's SHA-256 checksum and stores it in the Azure Pipelines tool
cache. It extracts the archive and runs the installed executable with `--version` before adding it to `PATH`
for subsequent steps in the same job. Run the Installer in each job that needs it.

### JReleaser Invoker

`JReleaserInvoker@0` runs a JReleaser command. Use it after `JReleaserInstaller@0` or after another step has made
`jreleaser` available on `PATH`.

Common inputs:

| Input | Description |
| --- | --- |
| `command` | JReleaser command to run. |
| `githubConnection` | Optional GitHub App service connection for `release` and `fullRelease`. |
| `configFile` | Path to the JReleaser configuration file. |
| `settingsFile` | Path to an optional JReleaser settings file. |
| `baseDirectory` | [Base directory](#configuration-and-base-directory) for project files and output. |
| `outputDirectory` | [Output directory](#output-file-location) for reports, relative to the base directory or absolute. |
| `reproducible` | Enable reproducible artifacts on commands that accept `configFile`. Defaults to `false`. |
| `yolo` | Skip unconfigured operations on the same commands. Defaults to `false`. |
| `dryRun` | Pass `--dry-run` to a supported command to preview its actions. |
| `publishSummary` | Add a [pipeline summary](#publish-a-pipeline-summary) after success. Defaults to `false`. |
| `exportOutputProperties` | Export [output properties](#use-output-properties) as Azure Pipelines output variables. |
| `arguments` | Extra command-line arguments passed to JReleaser. |
| `logLevel` | One of `debug`, `info`, `warn`, or `quiet`. |

Explicit `--reproducible` or `--yolo` in `arguments` takes precedence over the corresponding input.
If an argument file sets either switch, leave its task input off to avoid duplicate options.

### GitHub App authentication

With JReleaser on PATH, select a GitHub App service connection authorized for this pipeline. The app needs
Contents write access to the target repository to publish releases.

```yaml
- task: JReleaserInvoker@0
  inputs:
    command: release
    githubConnection: 'my-github-connection'
```

Omit `githubConnection` to continue using the existing environment, including `JRELEASER_GITHUB_TOKEN`.
When specified, the connection takes precedence. Missing or unsupported credentials stop the task before the
CLI starts. The token is passed to the CLI process and inherited by its hooks. Use trusted release branches,
configuration files and hooks. Do not run this step on untrusted pull requests.

### Repeating CLI options

Use a YAML literal block (`|`) for `properties`, `selectPlatform`, `rejectPlatform`, `distribution`,
`excludeDistribution`, `packager` and `excludePackager`. Each nonblank line becomes a separate option.
In these fields and the release filters below, both `@foo` and the 0.7.0 escape `@@foo` select the literal
name `@foo`. Use `@@@foo` for a name starting with two at signs. These values never load argument files.
If you used a file in a filter input, move the option and file reference to `arguments` (for example,
`arguments: '--exclude-distribution @exclude.args'` when the file contains the distribution name).
Single values still work. Keep spaces and commas within values and avoid mixing include and exclude filters.

```yaml
- task: JReleaserInvoker@0
  inputs:
    command: fullRelease
    dryRun: true
    distribution: |
      app
      cli
```

The Invoker forwards `properties` as repeated `--set-property` options. JReleaser determines which values take effect.

### Configuration and base directory

`configFile` defaults to `$(System.DefaultWorkingDirectory)/jreleaser.yml`. Specify the file explicitly for a
different location or format, such as `jreleaser.toml` or `jreleaser.json`.

For commands that load a project configuration, the Invoker checks these settings in order.

1. `--basedir` or `-b` in `arguments`
2. The `baseDirectory` input
3. `-Djreleaser.basedir` in `arguments`
4. The `JRELEASER_BASEDIR` environment variable
5. The task working directory (`$(System.DefaultWorkingDirectory)`)

For a directory named `@scope/project`, use `baseDirectory: '@scope/project'` or
`arguments: '--basedir @@scope/project'`. With an equals sign, use `--basedir=@scope/project`.

If your Git repository is at the task working directory, you can set `configFile` to `app/jreleaser.yml` and
leave `baseDirectory` unset. By default, JReleaser still looks for Git history and project files at the repository
root and writes `out/jreleaser/output.properties` there.

The Invoker sets `JRELEASER_BASEDIR` for the child process and its hooks to the absolute path selected above.
It resolves a relative `-Djreleaser.basedir` in place so that JReleaser can still apply a higher-priority CLI option.

If you supply the base directory through JVM options, an argument file such as `@release.args`, or combined
short options, leave `baseDirectory` unset. JReleaser interprets those options itself. Hooks that read
`JRELEASER_BASEDIR` still see the path selected by the Invoker.

To resolve project paths under `app` instead, set `baseDirectory: 'app'` and enable `gitRootSearch` to find the
parent repository. This example writes `app/out/jreleaser/output.properties`.

```yaml
steps:
- task: JReleaserInvoker@0
  inputs:
    command: 'config'
    configType: 'assembly'
    configFile: '$(System.DefaultWorkingDirectory)/app/jreleaser.yml'
    baseDirectory: 'app'
    gitRootSearch: true
```

`init`, `templateGenerate`, and `release --auto-config` default to the task working directory. Use
`baseDirectory` or `--basedir` to select a different directory for these commands.

For `command: config`, choose `configType: deploy` to display the deployment configuration (`config --deploy`).
This does not run the `deploy` command.

For `init`, `outputDirectory` forwards `--output-directory` unless supplied in `arguments`.
JReleaser 1.27.0 still writes the configuration file and trace log in the base directory.
Use `baseDirectory` to choose where to create them.

### Generate and evaluate templates

`templateGenerate` writes templates under `src/jreleaser` in the base directory. This example creates Homebrew templates under
`app/src/jreleaser/distributions/sample/brew/` and writes the trace log to `logs/jreleaser/trace.log`.

```yaml
steps:
- task: JReleaserInvoker@0
  inputs:
    command: 'templateGenerate'
    baseDirectory: 'app'
    templateGenerateType: 'packager'
    templateGenerateDistribution: 'sample'
    templateGeneratePackager: 'brew'
    templateGenerateOutputDirectory: '$(System.DefaultWorkingDirectory)/logs'
```

With JReleaser 1.27.0, `init` and `templateGenerate` can report success while keeping existing files. Set
`initOverwrite` or `templateGenerateOverwrite` to `true` only when you intend to replace them.

For `templateEval`, select one `templateEvalType` (`announce`, `assembly`, `changelog`, or `download`), then set
`templateEvalInput` and `templateEvalTargetDirectory`. Set `templateInputType: 'directory'` to evaluate a directory
of templates.

For `templateEval`, specify the base directory directly with `baseDirectory` or `--basedir` if you need to
change it. The Invoker sets both the CLI base directory and the working directory to keep writes in the intended location.

With JReleaser 1.27.0, use a subdirectory such as `app/generated` for `templateEvalTargetDirectory` when
`baseDirectory` is `app`. Writing a file directly into the base directory can cause a `NullPointerException`
in JReleaser, both for a single template and for top-level files in a template directory.

Relative template input and target paths start at the task working directory. The same applies to argument
files passed directly in `arguments`, such as `@render.args` or `@"render options.args"`. To pass a literal
value starting with `@`, double the first `@`. For example, `--output-directory @@reports` selects `@reports`.

For `templateEval`, JReleaser resolves nested argument files from the base directory. With
`baseDirectory: 'app'`, a reference to `@common.args` inside `render.args` reads `app/common.args`.
To use `common.args` from the task working directory, use its absolute path in `render.args` or move
the reference into the task's `arguments` input.

The following step evaluates `app/version.txt.tpl` and writes `app/generated/version.txt`.
Set `templateEvalOverwrite: true` to replace existing files in the target directory.

```yaml
steps:
- task: JReleaserInvoker@0
  inputs:
    command: 'templateEval'
    configFile: 'app/jreleaser.yml'
    baseDirectory: 'app'
    templateEvalType: 'assembly'
    templateEvalInput: 'app/version.txt.tpl'
    templateEvalTargetDirectory: 'app/generated'
```

### Filter release operations

Each input below has an exclusion counterpart such as `excludeUploaderName`. Use one value per line.
Choose inclusion or exclusion for a command. JReleaser treats those two groups as alternatives.
Use filters only on the listed commands. Other commands ignore them. For `release`, use `--auto-config` without filters.

| Inputs | Commands |
| --- | --- |
| `assembler` | `assemble` |
| `downloader`, `downloaderName` | `download` |
| `deployer`, `deployerName` | `catalog`, `deploy`, `release`, `fullRelease` |
| `uploader`, `uploaderName` | `upload`, `release`, `fullRelease` |
| `cataloger` | `catalog`, `upload`, `release`, `fullRelease` |
| `announcer` | `announce`, `fullRelease` |

```yaml
- task: JReleaserInvoker@0
  inputs:
    command: fullRelease
    dryRun: true
    excludeAnnouncer: slack
    excludeUploaderName: internal
```

## Supported Commands

Use these values in the `command` input. See the [CLI compatibility matrix](https://github.com/jreleaser/jreleaser-azure-devops-extension/blob/81aaae02456f04e9851e64846575fd14f77ac001/docs/cli-compatibility.md) for the options supported by each command.

| Input value | JReleaser command |
| --- | --- |
| `announce` | `jreleaser announce` |
| `assemble` | `jreleaser assemble` |
| `catalog` | `jreleaser catalog` |
| `changelog` | `jreleaser changelog` |
| `checksum` | `jreleaser checksum` |
| `config` | `jreleaser config` |
| `custom` | Arguments are passed directly to `jreleaser` |
| `deploy` | `jreleaser deploy` |
| `download` | `jreleaser download` |
| `env` | `jreleaser env` |
| `fullRelease` | `jreleaser full-release` |
| `init` | `jreleaser init` |
| `jsonSchema` | `jreleaser json-schema` |
| `package` | `jreleaser package` |
| `prepare` | `jreleaser prepare` |
| `publish` | `jreleaser publish` |
| `release` | `jreleaser release` |
| `sign` | `jreleaser sign` |
| `templateEval` | `jreleaser template eval` |
| `templateGenerate` | `jreleaser template generate` |
| `upload` | `jreleaser upload` |

## CI validation

The existing Azure Build pipeline and the manual release pipeline share the same build and test stages:

- `Build` installs locked dependencies with `npm ci`, runs both task test suites, and runs the package smoke regression tests against the assembled task artifacts. It then creates one VSIX.
- `Test` downloads that same VSIX on Ubuntu 24.04 and Windows Server 2022, with Node 20 and 24. Each job verifies installation, checksums, cache reuse, executable paths, and Invoker success/failure using JReleaser 1.27.0. Logs are saved as `Smoke-<OS>-Node<version>-<JobId>` pipeline artifacts so reruns preserve each attempt's logs without name collisions.
- Both Node 24 jobs run `config` and `fullRelease` (dry run) with a configuration file in a subdirectory of a temporary Git checkout. They verify that the report stays at the repository root and exports the expected commit and project version.
- They also verify the checksum of a nested artifact when JVM options, an argument file, or combined short options select its base directory.
- The Node 24 jobs also run `config --assembly` outside the checkout. They check custom output paths, confirm that unchanged reports and failed commands produce no variables, and check where `init`, `template generate`, and `template eval` write files.
- The manual release pipeline publishes the tested VSIX only after every test job succeeds. It does not repackage it.

Normal CI packages use version `0.0.<BuildId>`. Release builds require a version tag and apply that version before packaging and testing. Pushing a commit does not publish an extension.

To run the script regression tests locally, use Node 24 and install the dependencies at the repository root
and in both task directories:

```sh
npm ci
npm --prefix tasks/JReleaserInstaller ci
npm --prefix tasks/JReleaserTask ci
npm run test:smoke
```

The build compiles the TypeScript scripts once and shares the two smoke scripts with all four test jobs.
To test an unpacked VSIX locally, run `npm ci` and `npm run build:scripts` at the repository root with Node 24
if you skipped the regression tests. Then use Node 20 or 24 to run the compiled script.
It defaults to JReleaser 1.27.0. Pass a version as the third argument to check another release.
Append `--integration` to include the Node 24 jobs' additional checks.
The integration checks require Git and a local checkout of this repository. They copy its current HEAD into a
temporary repository without checking out source files. No release credentials are required.

```sh
node scripts/dist/smoke-test-package.js ./unpacked-vsix ./smoke
node scripts/dist/smoke-test-package.js ./unpacked-vsix ./smoke-integration --integration
node scripts/dist/smoke-test-package.js ./unpacked-vsix ./smoke-1.26.0 1.26.0
```

## Publishing the Extension

Use a three-part numeric tag such as `0.5.1` or `v0.5.1`. Either form sets the extension and both tasks to
`0.5.1`. GitHub keeps the original tag. The build rejects tags with prerelease or build suffixes before packaging.

Release notes start at the most recently published stable GitHub release with a lower version and a tag
on an ancestor of the selected commit. For example, if only `0.5.1` was published and `0.6.0` was tagged,
the notes for `0.6.1` cover `0.5.1..0.6.1`. The pipeline stops before publishing if it cannot read the
public GitHub release list or find a qualifying release.

1. Run the `Release` pipeline (`azure-pipelines-publish-release.yml`) on a version tag such as `0.5.1`. It checks the
   extension and task versions in the VSIX, tests the package, and publishes it to the Marketplace.
2. After the run succeeds, select the same tag in the GitHub release pipeline (`azure-pipelines-release-github.yml`).
   Enter the numeric **Release run ID** from the Azure Pipelines URL (`buildId`) as `releaseRunId`.
   The pipeline verifies the run, tag, commit and completed stages, then downloads `JReleaserExtension-vsix` from
   that run. Both pipelines log the VSIX SHA-256 for comparison.

Before running the GitHub pipeline, verify that the organization has installed the updated Invoker with
`githubConnection` support. The pipeline reads the Release run and its artifacts through `System.AccessToken`.
It runs the checksum-verified standalone CLI through the Invoker with the `jreleaser` GitHub App connection.

If the GitHub step fails, rerun only the GitHub pipeline with the same tag and run ID. For an existing release,
JReleaser replaces matching assets and adds missing ones, preserving the release title and notes.

## Roadmap

Possible future improvements:

- A single task that installs and runs JReleaser in one step.
