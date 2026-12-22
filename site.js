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

// The site name and headline come from the "Site title" table. The text in the HTML is only the fallback.
const root = document.documentElement;
const brand = document.querySelector(".brand");
const headline = document.querySelector(".hero:not(.page) h1");
let page = brand.closest(".top").querySelector("[aria-current]").textContent;
if (headline) page = "";
function showTitle() {
  const name = root.classList.contains("wait") ? "" : brand.textContent;
  document.title = [page, name].filter(Boolean).join(" | ") || "Tracker";
}
export function setPage(name) { page = name; showTitle(); }
queryItems("SiteText", { limit: 1 }).then(({ items: [t] }) => {
  if (!t) return;
  const name = (t.title || "").trim(), head = (t.headline || "").trim();
  if (name) brand.textContent = name;
  if (head && headline) headline.textContent = head;
  try { sessionStorage.setItem("siteText", JSON.stringify({ title: name, headline: head })); localStorage.removeItem("siteText"); } catch {}
}).catch(console.error).finally(() => { root.classList.remove("wait"); showTitle(); });
