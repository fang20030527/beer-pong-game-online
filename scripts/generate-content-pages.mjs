import { CONTENT_PAGES, validateContentPages } from "./content-pages/data.mjs";
import { generateContentPages } from "./content-pages/render.mjs";

validateContentPages(CONTENT_PAGES);

await generateContentPages({
  projectRoot: new URL("../", import.meta.url),
  pages: CONTENT_PAGES,
});
