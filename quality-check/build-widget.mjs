import { readFile, writeFile } from "node:fs/promises";
import { build } from "esbuild";
import { platformIconStyles } from "../native-preview/build-platform-icons.mjs";

const read = path => readFile(new URL(path, import.meta.url), "utf8");
const [template, style, reportStyle, nativeStyle, icons, bundle] = await Promise.all([
  read("./widget/quality.html"),
  read("./widget/quality.css"),
  read("./styles.css"),
  read("../native-preview/styles.css"),
  platformIconStyles(),
  build({ entryPoints: ["widget/quality.ts"], bundle: true, minify: true,
    write: false, format: "iife", platform: "browser", target: "es2022" }),
]);
const motion = await read("../scripts/widget-motion.css");
let html = template.replace("<!--styles-->", () => `<style> ${nativeStyle.replace('@import "./platform-icons.css";', icons)}\n${style}\n${reportStyle}\n${motion}</style>`)
  .replace("<!--script-->", () => `<script>${bundle.outputFiles[0].text}</script>`);
for (const [file, type] of [["current-phase.svg", "image/svg+xml"], ["onest-variable.woff2", "font/woff2"], ["geist-normal-latin.woff2", "font/woff2"]]) {
  const bytes = await readFile(new URL(`../post-composer/assets/${file}`, import.meta.url));
  html = html.replaceAll(`assets/${file}`, `data:${type};base64,${bytes.toString("base64")}`);
}
await writeFile(new URL("./dist/quality.html", import.meta.url), html);
