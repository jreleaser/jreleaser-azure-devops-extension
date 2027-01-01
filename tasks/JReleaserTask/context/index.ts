export interface ITaskContext {
  command: string;
  githubConnection?: string;
  baseDirectory: string;
  outputDirectory?: string;
  logLevel: string;
  arguments: string;
  dryRun: boolean;
  exportOutputProperties: boolean;
  publishSummary?: boolean;
  setVariable: (name: string, val: string, secret?: boolean, isOutput?: boolean) => void;

  // AbstractModelCommand
  configFile: String;
  settingsFile?: string;
  reproducible?: boolean;
  yolo?: boolean;
  strict: boolean;
  gitRootSearch: boolean;
  properties: string;

  // AbstractPlatformAwareModelCommand
  selectCurrentPlatform: boolean;
  selectPlatform: string;
  rejectPlatform: string;

  // AbstractPackagerModelCommand
  distribution: string;
  packager: string;
  excludeDistribution: string;
  excludePackager: string;

  // Filter Arguments
  downloader?: string;
  downloaderName?: string;
  excludeDownloader?: string;
  excludeDownloaderName?: string;
  assembler?: string;
  excludeAssembler?: string;
  cataloger?: string;
  deployer?: string;
  deployerName?: string;
  excludeCataloger?: string;
  excludeDeployer?: string;
  excludeDeployerName?: string;
  uploader?: string;
  uploaderName?: string;
  excludeUploader?: string;
  excludeUploaderName?: string;
  announcer?: string;
  excludeAnnouncer?: string;

  // Init Arguments
  initFormat: string;
  initOverwrite: boolean;

  // Config Arguments
  configType: string;
  configFull: boolean;

  // Template Eval Arguments
  templateEvalTargetDirectory: string;
  templateEvalOverwrite: boolean;
  templateInputType: string;
  templateEvalInput: string;
  templateEvalType: string;

  // Template Generate Arguments
  templateGenerateType: string;
  templateGenerateAnnouncer: string;
  templateGenerateAssemblerType: string;
  templateGenerateAssemblerName: string;
  templateGenerateDistribution: string;
  templateGeneratePackager: string;
  templateGenerateDistributionType: string;
  templateGenerateOverwrite: boolean;
  templateGenerateSnapshot: boolean;
  templateGenerateOutputDirectory: string;
}

export { default as TaskContext } from './taskContext';
