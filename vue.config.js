module.exports = {
  // if the app is supposed to run on Github Pages in a subfolder, use the following config:
  // publicPath: process.env.NODE_ENV === "production" ? "/townsquare/" : "/"
  publicPath: process.env.NODE_ENV === "production" ? "/" : "/",
  pages: {
    index: {
      entry: "src/main.js",
      template: "public/index.html",
      filename: "index.html",
    },
    assistantPreview: {
      entry: "src/preview/main.js",
      template: "public/assistant-preview.html",
      filename: "assistant-preview.html",
    },
  },
  devServer: {
    host: "0.0.0.0",
  },
};
