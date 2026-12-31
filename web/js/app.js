/**
 * app.js
 * Application Composition Root (DIP).
 * Wires SOLID services, MVC Model, strategy View renderers, Canvas Graph, and Controller.
 */

import { StarController } from './controllers/StarController.js';
import { StarModel } from './models/StarModel.js';
import { AnalyticsEngine } from './services/AnalyticsEngine.js';
import { CsvExportService } from './services/CsvExportService.js';
import { DiscoveryEngine } from './services/DiscoveryEngine.js';
import { GitHubDataSource } from './services/GitHubDataSource.js';
import { GraphEngine } from './services/GraphEngine.js';
import { PerformanceMonitor } from './services/PerformanceMonitor.js';
import { RepositoryQueryEngine } from './services/RepositoryQueryEngine.js';
import { LocalStorageService } from './services/StorageService.js';
import { AnalyticsRenderer } from './views/AnalyticsRenderer.js';
import { ExplorePlaygroundView } from './views/ExplorePlaygroundView.js';
import { GraphCanvasView } from './views/GraphCanvasView.js';
import { CardViewRenderer, TableViewRenderer } from './views/RepositoryRenderer.js';
import { StarView } from './views/StarView.js';

document.addEventListener('DOMContentLoaded', () => {
  const performanceMonitor = new PerformanceMonitor();
  const storage = new LocalStorageService();
  const dataSource = new GitHubDataSource();
  const queryEngine = new RepositoryQueryEngine();
  const analyticsEngine = new AnalyticsEngine();
  const graphEngine = new GraphEngine();
  const discoveryEngine = new DiscoveryEngine();
  const csvExporter = new CsvExportService();

  const model = new StarModel({
    username: 'Andy87877',
    storage,
    dataSource,
    queryEngine,
    analyticsEngine,
    graphEngine,
    discoveryEngine,
    csvExporter,
    performanceMonitor
  });

  const repoGrid = document.getElementById('repoGrid');
  const view = new StarView({
    tableRenderer: new TableViewRenderer(),
    cardRenderer: new CardViewRenderer(),
    analyticsRenderer: new AnalyticsRenderer(),
    graphView: new GraphCanvasView(repoGrid),
    exploreView: new ExplorePlaygroundView(repoGrid),
    performanceMonitor
  });

  const controller = new StarController(model, view, { performanceMonitor });
  controller.init();
});
