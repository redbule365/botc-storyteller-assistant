const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const isProduction = process.env.NODE_ENV === "production";
const publicPath =
  process.env.PUBLIC_PATH ||
  (isProduction ? "/botc-storyteller-assistant/" : "/");

const pages = {
  index: {
    entry: "src/main.js",
    template: "public/index.html",
    filename: "index.html",
  },
};

const assistantPreviewEntry = path.join(
  __dirname,
  "plugins/storyteller-assistant/preview/main.js",
);
if (!isProduction && fs.existsSync(assistantPreviewEntry)) {
  pages.assistantPreview = {
    entry: "plugins/storyteller-assistant/preview/main.js",
    template: "public/assistant-preview.html",
    filename: "assistant-preview.html",
  };
}

const assistantCopyAdminEntry = path.join(
  __dirname,
  "plugins/storyteller-assistant/copy-admin/main.js",
);
if (fs.existsSync(assistantCopyAdminEntry)) {
  pages.assistantCopy = {
    entry: "plugins/storyteller-assistant/copy-admin/main.js",
    template: "public/assistant-copy.html",
    filename: "assistant-copy.html",
  };
}

const assistantCopyMiddlewarePath = path.join(
  __dirname,
  "plugins/storyteller-assistant/copy-admin/devServerMiddleware.js",
);

class OfflineServiceWorkerPlugin {
  apply(compiler) {
    const { Compilation, sources } = compiler.webpack;
    compiler.hooks.thisCompilation.tap(
      "OfflineServiceWorkerPlugin",
      (compilation) => {
        compilation.hooks.processAssets.tap(
          {
            name: "OfflineServiceWorkerPlugin",
            stage: Compilation.PROCESS_ASSETS_STAGE_SUMMARIZE,
          },
          (assets) => {
            const assetNames = Object.keys(assets)
              .filter(
                (name) =>
                  name !== "sw.js" &&
                  name !== ".nojekyll" &&
                  !name.endsWith(".map") &&
                  !name.endsWith(".DS_Store"),
              )
              .sort();

            const hash = crypto.createHash("sha256");
            assetNames.forEach((name) => {
              hash.update(name);
              hash.update(":");
              hash.update(assets[name].buffer());
              hash.update(";");
            });
            const version = hash.digest("hex").slice(0, 12);
            const allUrls = [
              "./",
              ...assetNames.map((name) => encodeURI(`./${name}`)),
            ];
            const isCoreUrl = (url) =>
              url === "./" ||
              url === "./index.html" ||
              url === "./assistant-copy.html" ||
              url === "./static/manifest.json" ||
              url.startsWith("./js/") ||
              url.startsWith("./css/") ||
              url.startsWith("./fonts/");
            const isOnDemandOnlyUrl = (url) =>
              url.startsWith("./static/scripts/");
            const coreUrls = allUrls.filter(isCoreUrl);
            const optionalUrls = allUrls.filter(
              (url) => !isCoreUrl(url) && !isOnDemandOnlyUrl(url),
            );

            const swSource = `/* Auto-generated Offline Service Worker */
const CACHE_PREFIX = "botc-storyteller-";
const CACHE_NAME = CACHE_PREFIX + "${version}";
const CORE_PRECACHE_URLS = ${JSON.stringify(coreUrls, null, 2)};
const OPTIONAL_PRECACHE_URLS = ${JSON.stringify(optionalUrls, null, 2)};

const isContentHashedUrl = (url) =>
  /^\\.\\/(js|css|img|fonts|media)\\/.+\\.[0-9a-f]{8}\\.[^./]+$/i.test(url);

const getOldCaches = async () => {
  const keys = await caches.keys();
  const oldKeys = keys.filter(
    (key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME
  );
  return Promise.all(oldKeys.map((key) => caches.open(key)));
};

const findReusableResponse = async (url, oldCaches) => {
  if (!isContentHashedUrl(url) || !oldCaches.length) return null;
  for (let i = 0; i < oldCaches.length; i += 1) {
    const hit = await oldCaches[i].match(url);
    if (hit && hit.ok) {
      return hit;
    }
  }
  return null;
};

const cacheCoreUrl = async (cache, url, oldCaches) => {
  const reused = await findReusableResponse(url, oldCaches);
  if (reused) {
    await cache.put(url, reused.clone());
    return;
  }
  const response = await fetch(new Request(url, { cache: "reload" }));
  if (!response || !response.ok) {
    throw new Error("Failed to precache core asset: " + url);
  }
  await cache.put(url, response);
};

const cacheOptionalUrl = async (cache, url, oldCaches) => {
  const existing = await cache.match(url);
  if (existing && existing.ok) return;
  const reused = await findReusableResponse(url, oldCaches);
  if (reused) {
    await cache.put(url, reused.clone());
    return;
  }
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const response = await fetch(new Request(url, { cache: "reload" }));
      if (response && response.ok) {
        await cache.put(url, response);
        return;
      }
    } catch (e) {
      // Retry once on transient network hiccup
    }
  }
};

const cacheInBatches = async (cache, urls, oldCaches, batchSize = 8) => {
  for (let i = 0; i < urls.length; i += batchSize) {
    const batch = urls.slice(i, i + batchSize);
    await Promise.all(
      batch.map((url) => cacheOptionalUrl(cache, url, oldCaches))
    );
  }
};

self.addEventListener("install", (event) => {
  event.waitUntil(
    Promise.all([caches.open(CACHE_NAME), getOldCaches()]).then(
      async ([cache, oldCaches]) => {
        await Promise.all(
          CORE_PRECACHE_URLS.map((url) => cacheCoreUrl(cache, url, oldCaches))
        );
      }
    )
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      await self.clients.claim();
      const [cache, oldCaches] = await Promise.all([
        caches.open(CACHE_NAME),
        getOldCaches(),
      ]);
      await Promise.all(
        OPTIONAL_PRECACHE_URLS.map(async (url) => {
          const reused = await findReusableResponse(url, oldCaches);
          if (reused) {
            await cache.put(url, reused.clone());
          }
        })
      );
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      );
      cacheInBatches(cache, OPTIONAL_PRECACHE_URLS, [], 8).catch(() => {});
    })()
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const requestUrl = new URL(request.url);
  if (requestUrl.origin !== self.location.origin) return;

  event.respondWith(
    caches.open(CACHE_NAME).then((cache) =>
      cache.match(request, { ignoreSearch: request.mode === "navigate" }).then((cached) => {
        if (cached) return cached;

        return fetch(request)
          .then((response) => {
            if (response && response.ok && response.type === "basic") {
              cache.put(request, response.clone());
            }
            return response;
          })
          .catch(() => {
            if (request.mode === "navigate") {
              if (requestUrl.pathname.endsWith("assistant-copy.html")) {
                return cache.match("./assistant-copy.html");
              }
              return cache.match("./index.html") || cache.match("./");
            }
            return new Response("", { status: 504, statusText: "Offline" });
          });
      })
    )
  );
});
`;

            compilation.emitAsset("sw.js", new sources.RawSource(swSource));
            compilation.emitAsset(".nojekyll", new sources.RawSource(""));
          },
        );
      },
    );
  }
}

module.exports = {
  publicPath,
  pages,
  configureWebpack: (config) => {
    if (isProduction) {
      config.plugins.push(new OfflineServiceWorkerPlugin());
    } else {
      config.watchOptions = {
        ...(config.watchOptions || {}),
        ignored: [
          "**/node_modules/**",
          "**/plugins/storyteller-assistant/copy/overrides.json",
          "**/plugins/storyteller-assistant/cue/cards.json",
          "**/src/editions.json",
          "**/src/editionTabs.json",
        ],
      };
    }
  },
  chainWebpack: (config) => {
    if (isProduction && config.plugins.has("copy")) {
      config.plugin("copy").tap((args) => {
        if (args[0] && Array.isArray(args[0].patterns) && args[0].patterns[0]) {
          const pattern = args[0].patterns[0];
          pattern.globOptions = pattern.globOptions || {};
          pattern.globOptions.ignore = [
            ...(pattern.globOptions.ignore || []),
            "**/assistant-preview.html",
          ];
        }
        return args;
      });
    }
  },
  devServer: {
    host: "0.0.0.0",
    setupMiddlewares(middlewares, devServer) {
      if (devServer && fs.existsSync(assistantCopyMiddlewarePath)) {
        let cachedMtime = 0;
        let cachedHandler = null;
        const loadHandler = () => {
          const stat = fs.statSync(assistantCopyMiddlewarePath);
          if (!cachedHandler || stat.mtimeMs !== cachedMtime) {
            delete require.cache[require.resolve(assistantCopyMiddlewarePath)];
            const {
              createCopyAdminMiddleware,
            } = require(assistantCopyMiddlewarePath);
            cachedHandler = createCopyAdminMiddleware();
            cachedMtime = stat.mtimeMs;
          }
          return cachedHandler;
        };
        loadHandler();
        middlewares.unshift({
          name: "storyteller-copy-admin-api",
          middleware: (req, res, next) => {
            if ((req.url || "").startsWith("/__storyteller_copy_api/")) {
              return loadHandler()(req, res, next);
            }
            return next();
          },
        });
      }
      return middlewares;
    },
  },
};
