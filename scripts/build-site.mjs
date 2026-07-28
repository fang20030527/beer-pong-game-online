import { cp, mkdir, rm, writeFile } from "node:fs/promises";

const clientDirectory = new URL("../dist/client/", import.meta.url);
const serverDirectory = new URL("../dist/server/", import.meta.url);
const projectRoot = new URL("../", import.meta.url);

const rootFiles = [
  "index.html",
  "about.html",
  "contact.html",
  "privacy.html",
  "terms.html",
  "robots.txt",
  "sitemap.xml",
];

const routeDirectories = [
  "how-to-play",
  "rules",
  "aim-tips",
  "variations",
  "beer-pong-setup",
];

async function prepareOutput() {
  await rm(new URL("../dist/", import.meta.url), {
    recursive: true,
    force: true,
  });
  await mkdir(clientDirectory, { recursive: true });
  await mkdir(serverDirectory, { recursive: true });
}

async function copyStaticSite() {
  for (const file of rootFiles) {
    await cp(new URL(file, projectRoot), new URL(file, clientDirectory));
  }
  for (const directory of routeDirectories) {
    await cp(
      new URL(`${directory}/`, projectRoot),
      new URL(`${directory}/`, clientDirectory),
      { recursive: true },
    );
  }
  await cp(
    new URL("assets/", projectRoot),
    new URL("assets/", clientDirectory),
    { recursive: true },
  );
}

async function writeWorker() {
  const worker = `export default {
  async fetch(request, env) {
    return env.ASSETS.fetch(request);
  },
};
`;
  await writeFile(new URL("index.js", serverDirectory), worker);
}

await prepareOutput();
await copyStaticSite();
await writeWorker();
