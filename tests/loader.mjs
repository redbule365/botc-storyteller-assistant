import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const resolveWithExtensions = (targetPath) => {
  if (fs.existsSync(targetPath) && fs.statSync(targetPath).isFile()) {
    return targetPath;
  }
  for (const ext of [".js", ".mjs", ".json"]) {
    if (fs.existsSync(targetPath + ext) && fs.statSync(targetPath + ext).isFile()) {
      return targetPath + ext;
    }
  }
  const indexJs = path.join(targetPath, "index.js");
  if (fs.existsSync(indexJs) && fs.statSync(indexJs).isFile()) {
    return indexJs;
  }
  return null;
};

export async function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith("@/")) {
    const abs = path.join(ROOT, "src", specifier.slice(2));
    const found = resolveWithExtensions(abs);
    if (found) {
      return {
        url: pathToFileURL(found).href,
        shortCircuit: true,
        format: found.endsWith(".json") ? "json" : "module",
      };
    }
  }
  if (
    (specifier.startsWith("./") || specifier.startsWith("../")) &&
    context.parentURL &&
    context.parentURL.startsWith("file://")
  ) {
    const parentDir = path.dirname(fileURLToPath(context.parentURL));
    const abs = path.resolve(parentDir, specifier);
    const found = resolveWithExtensions(abs);
    if (found) {
      return {
        url: pathToFileURL(found).href,
        shortCircuit: true,
        format: found.endsWith(".json") ? "json" : "module",
      };
    }
  }
  return nextResolve(specifier, context);
}

export async function load(url, context, nextLoad) {
  if (url.startsWith("file://") && url.endsWith(".json")) {
    const content = fs.readFileSync(fileURLToPath(url), "utf8");
    return {
      format: "module",
      shortCircuit: true,
      source: `export default ${content};`,
    };
  }
  if (
    url.startsWith("file://") &&
    url.endsWith(".js") &&
    !url.includes("/node_modules/")
  ) {
    const content = fs.readFileSync(fileURLToPath(url), "utf8");
    return {
      format: "module",
      shortCircuit: true,
      source: content,
    };
  }
  return nextLoad(url, context);
}
