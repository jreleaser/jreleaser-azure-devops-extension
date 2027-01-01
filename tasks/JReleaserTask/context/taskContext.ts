import * as path from 'node:path';
import { ITaskContext } from '.';
import * as tasks from 'azure-pipelines-task-lib/task';

export default class TaskContext implements ITaskContext {
  private getInput: (name: string, required?: boolean | undefined) => string;
  private getBoolInput: (name: string, required?: boolean | undefined) => boolean;

  public getVariable: (name: string) => string | undefined;
  public setVariable: (name: string, val: string, secret?: boolean | undefined, isOutput?: boolean | undefined) => void;

  constructor() {
    this.getInput = <(name: string, required?: boolean | undefined) => string>tasks.getInput;
    this.getBoolInput = tasks.getBoolInput;
    this.getVariable = tasks.getVariable;
    this.setVariable = tasks.setVariable;
  }

  get command() {
    return this.getInput('command');
  }

  get githubConnection() {
    return this.getInput('githubConnection');
  }

  // Resolve task paths before template eval switches to the JReleaser base directory.
  private getPathInput(name: string) {
    const value = this.getInput(name);
    return value ? path.resolve(value) : value;
  }

  get configFile() {
    return this.getPathInput('configFile');
  }

  get settingsFile() {
    return this.getInput('settingsFile');
  }

  // Advanced Arguments
  get baseDirectory() {
    return this.getInput('baseDirectory');
  }

  get outputDirectory() {
    return this.getInput('outputDirectory');
  }

  get logLevel() {
    return this.getInput('logLevel');
  }

  get gitRootSearch() {
    return this.getBoolInput('gitRootSearch');
  }

  get reproducible() {
    return this.getBoolInput('reproducible');
  }

  get yolo() {
    return this.getBoolInput('yolo');
  }

  get strict() {
    return this.getBoolInput('strict');
  }

  get properties() {
    return this.getInput('properties');
  }

  get dryRun() {
    return this.getBoolInput('dryRun');
  }

  get exportOutputProperties() {
    return this.getBoolInput('exportOutputProperties');
  }

  get publishSummary() {
    return this.getBoolInput('publishSummary');
  }

  // AbstractPlatformAwareModelCommand
  get selectCurrentPlatform() {
    return this.getBoolInput('selectCurrentPlatform');
  }

  get selectPlatform() {
    return this.getInput('selectPlatform');
  }

  get rejectPlatform() {
    return this.getInput('rejectPlatform');
  }

  // AbstractPackagerModelCommand
  get distribution() {
    return this.getInput('distribution');
  }

  get packager() {
    return this.getInput('packager');
  }

  get excludeDistribution() {
    return this.getInput('excludeDistribution');
  }

  get excludePackager() {
    return this.getInput('excludePackager');
  }

  get arguments() {
    return this.getInput('arguments');
  }

  // Filter Arguments
  get downloader() {
    return this.getInput('downloader');
  }

  get downloaderName() {
    return this.getInput('downloaderName');
  }

  get excludeDownloader() {
    return this.getInput('excludeDownloader');
  }

  get excludeDownloaderName() {
    return this.getInput('excludeDownloaderName');
  }

  get assembler() {
    return this.getInput('assembler');
  }

  get excludeAssembler() {
    return this.getInput('excludeAssembler');
  }

  get cataloger() {
    return this.getInput('cataloger');
  }

  get deployer() {
    return this.getInput('deployer');
  }

  get deployerName() {
    return this.getInput('deployerName');
  }

  get excludeCataloger() {
    return this.getInput('excludeCataloger');
  }

  get excludeDeployer() {
    return this.getInput('excludeDeployer');
  }

  get excludeDeployerName() {
    return this.getInput('excludeDeployerName');
  }

  get uploader() {
    return this.getInput('uploader');
  }

  get uploaderName() {
    return this.getInput('uploaderName');
  }

  get excludeUploader() {
    return this.getInput('excludeUploader');
  }

  get excludeUploaderName() {
    return this.getInput('excludeUploaderName');
  }

  get announcer() {
    return this.getInput('announcer');
  }

  get excludeAnnouncer() {
    return this.getInput('excludeAnnouncer');
  }

  // Init Arguments
  get initFormat() {
    return this.getInput('initFormat');
  }

  get initOverwrite() {
    return this.getBoolInput('initOverwrite');
  }

  // Config Arguments
  get configType() {
    return this.getInput('configType');
  }

  get configFull() {
    return this.getBoolInput('configFull');
  }

  // Template Eval Arguments
  get templateEvalTargetDirectory() {
    return this.getPathInput('templateEvalTargetDirectory');
  }

  get templateEvalOverwrite() {
    return this.getBoolInput('templateEvalOverwrite');
  }

  get templateInputType() {
    return this.getInput('templateInputType');
  }

  get templateEvalInput() {
    return this.getPathInput('templateEvalInput');
  }

  get templateEvalType() {
    return this.getInput('templateEvalType');
  }

  // Template Generate Arguments
  get templateGenerateType() {
    return this.getInput('templateGenerateType');
  }

  get templateGenerateAnnouncer() {
    return this.getInput('templateGenerateAnnouncer');
  }

  get templateGenerateAssemblerType() {
    return this.getInput('templateGenerateAssemblerType');
  }

  get templateGenerateAssemblerName() {
    return this.getInput('templateGenerateAssemblerName');
  }

  get templateGenerateDistribution() {
    return this.getInput('templateGenerateDistribution');
  }

  get templateGeneratePackager() {
    return this.getInput('templateGeneratePackager');
  }

  get templateGenerateDistributionType() {
    return this.getInput('templateGenerateDistributionType');
  }

  get templateGenerateOverwrite() {
    return this.getBoolInput('templateGenerateOverwrite');
  }

  get templateGenerateSnapshot() {
    return this.getBoolInput('templateGenerateSnapshot');
  }

  get templateGenerateOutputDirectory() {
    return this.getInput('templateGenerateOutputDirectory');
  }
}
