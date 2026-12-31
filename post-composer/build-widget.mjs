import { readFile, writeFile, readdir } from "node:fs/promises";
import { build } from "esbuild";
import { platformIconStyles } from "../native-preview/build-platform-icons.mjs";

const read = path => readFile(new URL(path, import.meta.url), "utf8");
const [template, style, preview, comparison, quality, card, icons, bundle] = await Promise.all([
  read("./widget/composer.html"),
  read("./widget/composer.css"),
  readFile(new URL(import.meta.resolve("@current-phase/native-preview/styles.css")), "utf8"),
  readFile(new URL(import.meta.resolve("@current-phase/multi-platform-preview/styles.css")), "utf8"),
  readFile(new URL(import.meta.resolve("@current-phase/quality-check/styles.css")), "utf8"),
  read("../delivery-report/widget/card.css"),
  platformIconStyles(),
  build({
    entryPoints: ["widget/composer.ts"],
    bundle: true,
    write: false,
    format: "iife",
    platform: "browser",
    target: "es2022",
    minify: true,
    legalComments: "inline",
  }),
]);

const calendar = await read("../publishing-calendar/widget/calendar.html");
const calendarStyle = await read("../publishing-calendar/widget/calendar.css");
const calendarBody = calendar.split("<body>")[1].split("<!--script-->")[0];
const motion = await read("../scripts/widget-motion.css");
let html = template.replace("<!--calendar-->", () =>
  `<template id="calendar-template"><style>${calendarStyle}${icons}\n${motion}</style>${calendarBody}</template>`).replace("<!--styles-->", () => `<style>${style}\n${preview.replace('@import "./platform-icons.css";', icons)}\n${comparison}\n${quality}
${card}\n${motion}</style>`)
  .replace("<!--script-->", () => `<script>${bundle.outputFiles[0].text}</script>`);

const nativeAssets = new URL("assets/", import.meta.resolve("@current-phase/native-preview/styles.css"));
for (const directory of [new URL("./assets/", import.meta.url), nativeAssets]) {
  for (const file of await readdir(directory)) {
    if (!html.includes(`assets/${file}`)) continue;
    const format = file.endsWith(".svg") ? "image/svg+xml" : file.endsWith(".webp") ? "image/webp" : "font/woff2";
    const bytes = await readFile(new URL(file, directory));
    html = html.replaceAll(`assets/${file}`, `data:${format};base64,${bytes.toString("base64")}`);
  }
}
await writeFile(new URL("./dist/composer.html", import.meta.url), html);
