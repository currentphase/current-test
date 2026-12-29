import { readFile, writeFile } from "node:fs/promises";
import { build } from "esbuild";

const read = path => readFile(new URL(path, import.meta.url), "utf8");
const [template, style, reportStyle, bundle] = await Promise.all([
  read("./widget/quality.html"),
  read("./widget/quality.css"),
  read("./styles.css"),
  build({ entryPoints: ["widget/quality.ts"], bundle: true, minify: true,
    write: false, format: "iife", platform: "browser", target: "es2022" }),
]);
let html = template.replace("<!--styles-->", () => `<style>${style}\n${reportStyle}</style>`)
  .replace("<!--script-->", () => `<script>${bundle.outputFiles[0].text}</script>`);
for (const [file, type] of [["current-phase.svg", "image/svg+xml"], ["onest-variable.woff2", "font/woff2"]]) {
  const bytes = await readFile(new URL(`./assets/${file}`, import.meta.url));
  html = html.replaceAll(`assets/${file}`, `data:${type};base64,${bytes.toString("base64")}`);
}
await writeFile(new URL("./dist/quality.html", import.meta.url), html);
