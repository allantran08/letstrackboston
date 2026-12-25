import { queryItems } from "./js/wix/items.js";
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
export const safeUrl = (u) => (/^https:\/\//.test(u || "") ? esc(u) : "");
// Reads every row of a Wix table, 100 at a time.
export async function all(table, options = {}) {
  let rows = [], page;
  do {
    page = await queryItems(table, { sort: [{ field: "order", direction: "asc" }], ...options, limit: 100, skip: rows.length });
    rows = rows.concat(page.items);
  } while (page.hasNext && page.items.length);
  return rows;
}
export const day = (s) => {
  const d = new Date(s + "T12:00:00");
  return isNaN(d) ? "" : d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
};

// The site name, headline and home page intro come from the "Site title" table. The text in the HTML is only the fallback.
const root = document.documentElement;
const brand = document.querySelector(".brand");
const spots = document.querySelectorAll("[data-site]");
let page = brand.closest(".top").querySelector("[aria-current]").textContent;
if (spots.length) page = "";
function showTitle() {
  const name = root.classList.contains("wait") ? "" : brand.textContent;
  document.title = [page, name].filter(Boolean).join(" | ") || "Tracker";
}
export function setPage(name) { page = name; showTitle(); }
queryItems("SiteText", { limit: 1 }).then(({ items: [t] }) => {
  if (!t) return;
  const text = {};
  for (const k of ["title", "headline", "introHeading", "introText"]) text[k] = String(t[k] || "").trim();
  if (text.title) brand.textContent = text.title;
  for (const el of spots) if (text[el.dataset.site]) el.textContent = text[el.dataset.site];
  try { sessionStorage.setItem("siteText", JSON.stringify(text)); localStorage.removeItem("siteText"); } catch {}
}).catch(console.error).finally(() => { root.classList.remove("wait"); showTitle(); });
