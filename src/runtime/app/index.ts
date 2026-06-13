import type {
  MenavConfig,
  RuntimeDom,
  RuntimeRoutingApi,
  RuntimeSearchApi,
  RuntimeState,
  RuntimeUiApi,
} from '../types';

const initUi = require('./ui.ts') as (state: RuntimeState, dom: RuntimeDom) => RuntimeUiApi;
const initSearch = require('./search/index.ts') as (state: RuntimeState, dom: RuntimeDom) => RuntimeSearchApi;
const initRouting = require('./router.ts') as (
  state: RuntimeState,
  dom: RuntimeDom,
  api: { ui: RuntimeUiApi; search: RuntimeSearchApi }
) => RuntimeRoutingApi;
const { SELECTORS, byId, qs, qsa } = require('../dom/selectors.ts') as typeof import('../dom/selectors');
const { getRuntimeConfig } = require('../runtime-config.ts') as typeof import('../runtime-config');

function getDomIdFromSelector(selector: string): string {
  const match = selector.match(/#([\w-]+)/);
  return match ? match[1] : '';
}

function detectHomePageIdFromDom(): string {
  const firstNavItem = qs(SELECTORS.navItemWithPage);
  if (firstNavItem) {
    const id = String(firstNavItem.getAttribute('data-page') || '').trim();
    if (id) return id;
  }

  const firstPage = qs(SELECTORS.pageWithId);
  if (firstPage && firstPage.id) return firstPage.id;

  return 'home';
}

async function detectHomePageId(): Promise<string> {
  try {
    const config: MenavConfig | null = await getRuntimeConfig();
    const injectedHomePageId =
      config && config.data && config.data.homePageId ? String(config.data.homePageId).trim() : '';
    if (injectedHomePageId) return injectedHomePageId;
    const pageRegistry =
      config && config.data && Array.isArray(config.data.pageRegistry)
        ? config.data.pageRegistry
        : null;
    const firstId =
      pageRegistry && pageRegistry[0] && pageRegistry[0].id ? String(pageRegistry[0].id).trim() : '';
    if (firstId) return firstId;
  } catch (error) {
    // 忽略解析错误，继续使用 DOM 推断
  }

  return detectHomePageIdFromDom();
}

async function logRuntimeVersion(): Promise<void> {
  try {
    const config: MenavConfig | null = await getRuntimeConfig();
    const version = config && config.version ? String(config.version) : '';
    if (version) {
      console.log('MeNav runtime initialized with version:', version);
    }
  } catch (error) {
    console.error('Error initializing MeNav runtime:', error);
  }
}

function initializeSearchIndex(search: RuntimeSearchApi): void {
  if ('requestIdleCallback' in window) {
    requestIdleCallback(() => search.initSearchIndex());
  } else {
    setTimeout(search.initSearchIndex, 1000);
  }
}

async function initializeRuntime(): Promise<void> {
  const homePageId = await detectHomePageId();

  const state: RuntimeState = {
    homePageId,
    currentPageId: homePageId,
    isInitialLoad: true,
    isSidebarOpen: false,
    isLightTheme: false,
    isSidebarCollapsed: false,
    pages: null,
    currentSearchEngine: 'local',
    isSearchActive: false,
    searchIndex: {
      initialized: false,
      items: [],
    },
  };

  const searchInput = byId<HTMLInputElement>(SELECTORS.searchInput);
  const searchBox = qs(SELECTORS.searchBox);
  const searchResultsPage = byId<HTMLElement>(SELECTORS.searchResultsPage);
  const searchSections = searchResultsPage ? qsa(SELECTORS.searchSection, searchResultsPage) : [];

  const searchEngineToggle = qs(SELECTORS.searchEngineToggle);
  const searchEngineToggleIcon = searchEngineToggle
    ? qs(SELECTORS.searchEngineIcon, searchEngineToggle)
    : null;
  const searchEngineToggleLabel = searchEngineToggle
    ? qs(SELECTORS.searchEngineLabel, searchEngineToggle)
    : null;
  const searchEngineDropdown = qs(SELECTORS.searchEngineDropdown);
  const searchEngineOptions = qsa(SELECTORS.searchEngineOption);

  const menuToggle = qs(SELECTORS.menuToggle);
  const searchToggle = qs(SELECTORS.searchToggle);
  const sidebar = qs(SELECTORS.sidebar);
  const searchContainer = qs(SELECTORS.searchContainer);
  const overlay = qs(SELECTORS.overlay);

  const sidebarToggle = qs(SELECTORS.sidebarToggle);
  const content = qs<HTMLElement>(SELECTORS.content);

  const themeToggle = qs(SELECTORS.themeToggle);
  const themeIcon = themeToggle ? qs('i', themeToggle) : null;

  const dom: RuntimeDom = {
    searchInput,
    searchBox,
    searchResultsPage,
    searchSections,
    searchEngineToggle,
    searchEngineToggleIcon,
    searchEngineToggleLabel,
    searchEngineDropdown,
    searchEngineOptions,
    menuToggle,
    searchToggle,
    sidebar,
    searchContainer,
    overlay,
    sidebarToggle,
    content,
    themeToggle,
    themeIcon,
  };

  const ui = initUi(state, dom);
  const search = initSearch(state, dom);

  ui.initTheme();
  ui.initSidebarState();
  search.initSearchEngine();
  await logRuntimeVersion();

  initRouting(state, dom, { ui, search });

  initializeSearchIndex(search);
}

document.addEventListener('DOMContentLoaded', () => {
  initializeRuntime().catch((error) => {
    console.error('[MeNav] Failed to initialize runtime:', error);
  });
});
