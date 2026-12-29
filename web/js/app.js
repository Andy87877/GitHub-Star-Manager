/**
 * app.js
 * Application Composition Root (DIP).
 * Wires SOLID services, MVC Model, strategy View renderers, and Controller.
 */

import { StarController } from './controllers/StarController.js';
import { StarModel } from './models/StarModel.js';
import { AnalyticsEngine } from './services/AnalyticsEngine.js';
import { CsvExportService } from './services/CsvExportService.js';
import { GitHubDataSource } from './services/GitHubDataSource.js';
import { PerformanceMonitor } from './services/PerformanceMonitor.js';
import { RepositoryQueryEngine } from './services/RepositoryQueryEngine.js';
import { LocalStorageService } from './services/StorageService.js';
import { AnalyticsRenderer } from './views/AnalyticsRenderer.js';
import { CardViewRenderer, TableViewRenderer } from './views/RepositoryRenderer.js';
import { StarView } from './views/StarView.js';

document.addEventListener('DOMContentLoaded', () => {
  const performanceMonitor = new PerformanceMonitor();
  const storage = new LocalStorageService();
  const dataSource = new GitHubDataSource();
  const queryEngine = new RepositoryQueryEngine();
  const analyticsEngine = new AnalyticsEngine();
  const csvExporter = new CsvExportService();

  const model = new StarModel({
    username: 'Andy87877',
    storage,
    dataSource,
    queryEngine,
    analyticsEngine,
    csvExporter,
    performanceMonitor
  });

  const view = new StarView({
    tableRenderer: new TableViewRenderer(),
    cardRenderer: new CardViewRenderer(),
    analyticsRenderer: new AnalyticsRenderer(),
    performanceMonitor
  });

  const controller = new StarController(model, view, { performanceMonitor });
  controller.init();
});
