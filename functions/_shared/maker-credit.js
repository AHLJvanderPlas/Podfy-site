// Maker credit in the footer bottom line. partials/footer.html carries the English text; the server swaps in the
// page language (from <html lang>) so crawlers and no-JS visitors get the right text. Used by _middleware.js and
// insights-ssr.js. Guard: tests/maker-credit.test.mjs.
export const MAKER_CREDIT = {
  en: "A LakeStudio design",
  nl: "Een LakeStudio-ontwerp",
  de: "Ein LakeStudio-Design",
  fr: "Un design LakeStudio",
};

export function pageLang(html) {
  const m = /<html[^>]*\blang="([a-z]{2})/i.exec(html || "");
  return m ? m[1].toLowerCase() : "en";
}

export function localizeFooter(footerHtml, lang) {
  const text = MAKER_CREDIT[lang] || MAKER_CREDIT.en;
  return footerHtml.replace(`>${MAKER_CREDIT.en}</a>`, `>${text}</a>`);
}
