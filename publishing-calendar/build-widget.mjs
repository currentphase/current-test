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
for (const [file, type] of [["current-phase.svg", "image/svg+xml"], ["onest-variable.woff2", "font/woff2"]]) {
  const bytes = await readFile(new URL(`./assets/${file}`, import.meta.url));
  html = html.replaceAll(`assets/${file}`, `data:${type};base64,${bytes.toString("base64")}`);
}
await writeFile(new URL("./dist/calendar.html", import.meta.url), html);
