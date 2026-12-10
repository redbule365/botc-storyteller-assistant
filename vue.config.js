const fs = require("fs");
const path = require("path");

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
if (fs.existsSync(assistantPreviewEntry)) {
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

module.exports = {
  // if the app is supposed to run on Github Pages in a subfolder, use the following config:
  // publicPath: process.env.NODE_ENV === "production" ? "/botc-storyteller-assistant/" : "/"
  publicPath: process.env.NODE_ENV === "production" ? "/" : "/",
  pages,
  devServer: {
    host: "0.0.0.0",
    setupMiddlewares(middlewares, devServer) {
      if (devServer && fs.existsSync(assistantCopyMiddlewarePath)) {
        const {
          createCopyAdminMiddleware,
        } = require(assistantCopyMiddlewarePath);
        middlewares.unshift({
          name: "storyteller-copy-admin-api",
          middleware: createCopyAdminMiddleware(),
        });
      }
      return middlewares;
    },
  },
};
