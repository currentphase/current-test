import { readFile, writeFile } from "node:fs/promises";
import { build } from "esbuild";
import { platformIconStyles } from "../native-preview/build-platform-icons.mjs";

const read = path => readFile(new URL(path, import.meta.url), "utf8");
const [template, style, icons, bundle] = await Promise.all([
  read("./widget/calendar.html"),
  read("./widget/calendar.css"),
  platformIconStyles(),
  build({ entryPoints: ["widget/calendar.ts"], bundle: true, minify: true,
    write: false, format: "iife", platform: "browser", target: "es2022" }),
]);
const motion = await read("../scripts/widget-motion.css");
let html = template.replace("<!--styles-->", () => `<style>${icons}\n${style}\n${motion}</style>`)
  .replace("<!--script-->", () => `<script>${bundle.outputFiles[0].text}</script>`);
const assets = [
  ["../post-composer/assets/current-phase.svg", "image/svg+xml"],
  ["../post-composer/assets/geist-normal-latin.woff2", "font/woff2"],
  ["./assets/onest-variable.woff2", "font/woff2"],
];
for (const [file, type] of assets) {
  const bytes = await readFile(new URL(file, import.meta.url));
  html = html.replaceAll(file.slice(file.indexOf("assets/")), `data:${type};base64,${bytes.toString("base64")}`);
}
await writeFile(new URL("./dist/calendar.html", import.meta.url), html);
