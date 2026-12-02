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

module.exports = {
  // if the app is supposed to run on Github Pages in a subfolder, use the following config:
  // publicPath: process.env.NODE_ENV === "production" ? "/townsquare/" : "/"
  publicPath: process.env.NODE_ENV === "production" ? "/" : "/",
  pages,
  devServer: {
    host: "0.0.0.0",
  },
};
