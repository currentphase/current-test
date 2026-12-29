import { readFile } from "node:fs/promises";

export async function platformIconStyles() {
  let css = await readFile(new URL("./platform-icons.css", import.meta.url), "utf8");
  const paths = new Set(Array.from(css.matchAll(/url\("(assets\/[^"]+\.svg)"\)/g), match => match[1]));
  for (const path of paths) {
    const svg = await readFile(new URL(path, import.meta.url));
    css = css.replaceAll(path, `data:image/svg+xml;base64,${svg.toString("base64")}`);
  }
  return css;
}
