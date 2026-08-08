// Reexport the native module. On web, it will be resolved to TinyDaysMonitorModule.web.ts
// and on native platforms to TinyDaysMonitorModule.ts
export { default } from './src/TinyDaysMonitorModule';
export * from  './src/TinyDaysMonitor.types';
