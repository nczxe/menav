import fs from 'node:fs';
import path from 'node:path';

import type { ResolvedConfig } from '../src/types/config';

import { loadConfig } from '../src/lib/config/index.ts';
import { createLogger, isVerbose, startTimer } from '../src/lib/logging/logger.ts';
import { buildSearchIndex } from '../src/lib/search-index/index.ts';
import { buildSiteModel } from '../src/lib/site-model/index.ts';
import { collectSiteExternalData } from '../src/lib/site-model/external-data.ts';
import { generateFontCss, generateFontLinks } from '../src/lib/html/fonts.ts';
import {
  ensureDir,
  getErrorMessage,
  getErrorStack,
  prepareCssAssets,
  prepareIconAssets,
  preparePinyinMatchScript,
  type ConfigLike,
} from './lib/public-assets.ts';

const log = createLogger('generate-data');

const DATA_DIR = path.join('public', 'data');

function writeJson(fileName: string, data: unknown): void {
  const filePath = path.join(DATA_DIR, fileName);
  ensureDir(DATA_DIR);
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
}

function main() {
  const elapsedMs = startTimer();
  const config = loadConfig() as ResolvedConfig & ConfigLike;
  const verbose = isVerbose();

  log.info('开始生成数据', { version: process.env.npm_package_version });

  ensureDir('public');
  ensureDir(DATA_DIR);

  prepareCssAssets(log, verbose);
  preparePinyinMatchScript(log, verbose);

  log.info('构建站点模型');
  const externalData = collectSiteExternalData(config);
  const model = buildSiteModel({ config, externalData });

  log.info('生成 JSON 站点数据文件');

  writeJson('site.json', {
    site: config.site,
    fonts: config.fonts,
    profile: config.profile,
    social: config.social,
    icons: config.icons,
    renderContext: config.renderContext,
  });

  writeJson('nav.json', {
    navigation: config.navigation,
    navigationData: model.navigationData,
  });

  writeJson('pages.json', {
    pages: model.pages,
    pageRegistry: model.pageRegistry,
    pageTemplates: model.pageTemplates,
  });

  const searchIndex = buildSearchIndex(model);
  writeJson('search-index.json', searchIndex);

  writeJson('runtime-config.json', model.runtimeConfig);

  const now = new Date();
  const fontLinks = generateFontLinks(config);
  const fontCss = generateFontCss(config);
  const currentYear = now.getFullYear();

  writeJson('meta.json', {
    generatedAt: now.toISOString(),
    generatedBy: 'MeNav',
    version: model.meta.version,
    currentYear,
    fontLinks,
    fontCss,
  });

  prepareIconAssets(config, log);

  log.ok('完成', { ms: elapsedMs(), dataDir: DATA_DIR });
}

if (require.main === module) {
  try {
    main();
  } catch (error) {
    log.error('失败', { message: getErrorMessage(error) });
    const stack = getErrorStack(error);
    if (isVerbose() && stack) console.error(stack);
    process.exitCode = 1;
  }
}

module.exports = {
  main,
};
