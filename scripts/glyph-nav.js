/* ============================================================
   glyph-nav.js — the navigation of the app (EMS-004 ORD-0006)

   The bar holds the areas, and the panel the sections of each. One section
   is on the screen at a time, and a card says in `data-in` which sections it
   belongs to, so the page holds each card once: the source is read beside
   the mould, under the plane and beside the vocabulary.
   ============================================================ */

import { esc } from "./glyph-series.js";

/* each area with its sections, in the order they are read; `d` is the stroke
   of the section's mark in a box of 16 */
export const AREAS = [
  { id: "work", sections: [
    { id: "compose",   d: "M3 13l1-3 7-7 2 2-7 7-3 1zM9.5 4.5l2 2" },
    { id: "plane",     d: "M2 4h4v4H2zM10 4h4v4h-4zM6 6h4M10 11h4v3h-4zM12 8v3" },
    { id: "output",    d: "M8 2v8M5 7l3 3 3-3M3 13h10" },
    { id: "orders",    d: "M2 4h4l1.5 2H14v7H2z" } ] },
  { id: "library", sections: [
    { id: "templates", d: "M2 2h5v5H2zM9 2h5v5H9zM2 9h5v5H2zM9 9h5v5H9z" },
    { id: "moulds",    d: "M2 3h12v10H2zM2 7h12M6 7v6" },
    { id: "packages",  d: "M8 2l6 3v6l-6 3-6-3V5zM2 5l6 3 6-3M8 8v6" },
    { id: "commands",  d: "M5 3H3v10h2M11 3h2v10h-2M7 10l2-4" } ] },
  { id: "account", sections: [
    { id: "profiles",  d: "M8 8a3 3 0 100-6 3 3 0 000 6zM2.5 14c.5-3 2.5-4 5.5-4s5 1 5.5 4" } ] }
];

export const SECTIONS = AREAS.flatMap(a => a.sections.map(s => s.id));
export const areaOf = id => AREAS.find(a => a.sections.some(s => s.id === id)) || AREAS[0];
export const known = id => (SECTIONS.includes(id) ? id : SECTIONS[0]);

const mark = d => '<svg class="nvMark" viewBox="0 0 16 16" aria-hidden="true"><path d="' + d + '"/></svg>';

export function viewAreas(now, t) {
  const here = areaOf(now).id;
  return AREAS.map(a => '<button class="nvArea" type="button" data-area="' + a.id + '"' +
    (a.id === here ? ' aria-current="true"' : "") + ">" + esc(t("nvA_" + a.id)) + "</button>").join("");
}
export function viewMenu(now, t) {
  return AREAS.map(a => '<div class="nvGroup"><h2>' + esc(t("nvA_" + a.id)) + "</h2>" + a.sections.map(s =>
    '<button class="nvItem" type="button" data-section="' + s.id + '"' + (s.id === now ? ' aria-current="page"' : "") + ">" +
    mark(s.d) + "<span>" + esc(t("nv_" + s.id)) + "</span></button>").join("") + "</div>").join("");
}

/* `host`: t; start, the section to open with; open, whether the panel is shown;
   shown(id), called when a section comes on; menu(open), when the panel turns */
export function mountNav(doc, host) {
  const $ = id => doc.getElementById(id), last = {};
  const narrow = () => doc.defaultView.matchMedia("(max-width:900px)").matches;
  let now = known(host.start), open = host.open !== false, drawer = false;

  const panel = () => {
    const seen = narrow() ? drawer : open;
    $("app").classList.toggle("noMenu", !seen);
    $("nvToggle").setAttribute("aria-expanded", String(seen));
  };
  const draw = () => {
    $("nvAreas").innerHTML = viewAreas(now, host.t);
    $("nvMenu").innerHTML = viewMenu(now, host.t);
    $("nvTitle").textContent = host.t("nv_" + now);
    $("nvSub").textContent = host.t("nd_" + now);
    $("nvToggle").setAttribute("aria-label", host.t("nvToggle"));
  };
  const show = () => {
    $("app").setAttribute("data-now", now);
    doc.querySelectorAll("[data-in]").forEach(el => { el.hidden = !el.getAttribute("data-in").split(" ").includes(now); });
    doc.querySelectorAll(".grid > .col").forEach(c => { c.hidden = !c.querySelector(":scope > [data-in]:not([hidden])"); });
    last[areaOf(now).id] = now;
    drawer = false;
    panel(); draw();
  };
  /* go to a section; `quiet` leaves the focus where it is */
  const go = (id, quiet) => {
    if (known(id) !== id) return;
    now = id;
    show();
    host.shown(id);
    doc.defaultView.scrollTo(0, 0);
    if (!quiet) $("nvTitle").focus({ preventScroll: true });
  };
  $("nvAreas").addEventListener("click", ev => {
    const b = ev.target.closest("[data-area]");
    if (b) go(last[b.getAttribute("data-area")] || AREAS.find(a => a.id === b.getAttribute("data-area")).sections[0].id);
  });
  $("nvMenu").addEventListener("click", ev => {
    const b = ev.target.closest("[data-section]");
    if (b) go(b.getAttribute("data-section"));
  });
  $("nvToggle").addEventListener("click", () => {
    if (narrow()) drawer = !drawer; else { open = !open; host.menu(open); }
    panel();
  });
  doc.addEventListener("keydown", ev => {
    if (ev.key === "Escape" && drawer) { drawer = false; panel(); $("nvToggle").focus(); }
  });
  doc.defaultView.addEventListener("resize", panel);
  show();
  return { go: go, draw: draw, now: () => now };
}
