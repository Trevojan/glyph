/* ======================================================
   glyph-plane.js — the 2D view (EMS-003 ORD-0004)

   The plane draws the graph of glyph-graph.js and nothing else: the signed
   model (INTAKE-2D-VIEW.md §6) derives the graph on the page (V6 b) and puts
   the plane on a surface of its own, with the source beside it (V7 b). It
   reads the tree and writes nothing: an edit and a move are the page's.

   layout(g)          rows, frames and anchors, from the graph alone, in the
                      order a page is read: left to right, then top to bottom.
                      What a frame holds runs along a line and goes on to the
                      next one at GEOM.WRAP; what a command holds opens to its
                      right. The same source is the same picture. A stored
                      position wins over the computed one, and what the node
                      holds moves with it.
   keysOf(g)          the name a stored position calls each node by: its own
                      name and literals, `#2` for the second alike (PV-1 a)
   frontOf, withPositions   the front-matter a loose Order keeps its positions
                      in (PV-3 a), read and written at the head of a source
   pinsOf(g, said)    what each PIN pins, by the node of its tile: `said`
                      holds it by the PIN's place among the `[pin` of the tree
   render(g, L, ...)  the SVG: frames, connectors, then rows, each row and
                      each connector a stop of the keyboard walk with the text
                      a screen reader says
   mountPlane(el, src) the page's binding: choose a node and its span is
                      selected in the source; move the caret and its node is
                      marked; walk with the arrows; zoom with + and -;
                      drag a node, or move it with Alt and an arrow

   A connector's type is told by its stroke, its dash and its end mark, never
   by colour alone, and the legend names all seven.
   ====================================================== */

import { graphOf, CONNECTORS } from "./glyph-graph.js";

export var GEOM = { ROW: 34, TILE_W: 26, TILE_H: 24, PAD: 16, CH: 7.2, CUT: 32,
                   WRAP: 880, GAP: 36, LINE: 18, EDGE: 6, TURN: 14 };

/* stroke dash and end mark of each type; the colour token is a third cue */
export var STYLE = {
  nest:      { dash: "",          end: "arrow",   token: "--h-cmd" },
  chain:     { dash: "5 3",       end: "arrow",   token: "--h-op" },
  item:      { dash: "1.5 3",     end: "diamond", token: "--ok" },
  sequence:  { dash: "",          end: "open",    token: "--el" },
  reference: { dash: "6 3 1.5 3", end: "dot",     token: "--h-lit" },
  result:    { dash: "3 2",       end: "square",  token: "--h-emo" },
  call:      { dash: "8 3",       end: "bar",     token: "--ask" }
};

export var WORDS = {
  types: { nest: "nest", chain: "chain", item: "item", sequence: "sequence",
           reference: "reference", result: "result", call: "call" },
  sev: { fix: "fix", ask: "ask", note: "note" },
  segment: "segment", operand: "operand", socket: "asks here", omitted: "nodes omitted",
  plane: "plane of the package", onPackage: "on the package",
  tools: { bar: "edit the tree", link: "link to", pick: "choose the other end", operand: "operand", write: "write",
           up: "up", down: "down", remove: "remove", lift: "lift what it holds", drop: "remove all", place: "place",
           wrap: "wrap in", name: "name", retype: "change type", cut: "cut", moveEnd: "move the end",
           undo: "undo", redo: "redo", back: "back to its place", refused: "refused", done: "done", cancel: "cancel",
           frames: { section: "section", block: "block", part: "part" } }
};

var RANK = { fix: 3, ask: 2, note: 1 };

function esc(s) {
  return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;")
    .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function cut(s) {
  s = String(s == null ? "" : s).replace(/\s+/g, " ").trim();
  return s.length > GEOM.CUT ? s.slice(0, GEOM.CUT - 1) + "…" : s;
}

/* An operand literal and a hole's name are drawn on their command's row. */
export function attached(it) {
  return ((it.kind === "Literal" || it.kind === "Raw") && it.data.role === "operand") ||
         (it.kind === "Command" && it.data.slotName === true && it.data.origin === null);
}

/* the words a row shows */
export function labelOf(it, segIndex) {
  var d = it.data;
  switch (it.kind) {
    case "Segment": return "§" + (segIndex + 1);
    case "Command": return "[" + String(d.canonical || d.raw || "").toLowerCase() + (d.mark ? "#" + d.mark : "");
    case "Template": return "[--" + d.name + (d.isDefinition ? "=" : "");
    case "Literal": case "Raw": return "'" + cut(d.value) + "'";
    case "Text": return cut(d.value);
    case "Verbatim": return "[raw] " + cut(d.value);
    case "Logic": return "[logic" + (d.name ? "-" + d.name : "");
    case "ModeOff": return "[off]";
    case "Truncated": return "… " + d.omittedNodes;
    default: return it.kind;
  }
}
function chipOf(it) {
  return it.kind === "Command" ? "-" + String(it.data.canonical || it.data.raw || "").toLowerCase()
                               : "'" + cut(it.data.value) + "'";
}
function hasTile(it) { return it.kind === "Command" || it.kind === "Template"; }

/* What a stored position calls each node by: its own name and the literals it
   holds straight inside, which an edit beside it leaves standing, and a number
   where two are alike, in the order of the source (PV-1 a). */
export function keysOf(g) {
  var lits = {}, seen = {}, out = {};
  g.nodes.forEach(function (it) {
    if (it.parent !== null && (it.kind === "Literal" || it.kind === "Raw"))
      (lits[it.parent] = lits[it.parent] || []).push("'" + it.data.value + "'");
  });
  g.containers.concat(g.nodes).sort(function (a, b) { return Number(a.id.slice(1)) - Number(b.id.slice(1)); }).forEach(function (it) {
    var d = it.data, own;
    switch (it.kind) {
      case "Segment": own = "§"; break;
      case "Command": own = String(d.canonical || d.raw || "").toLowerCase(); break;
      case "Template": own = "--" + d.name + (d.isDefinition ? "=" : ""); break;
      case "Logic": own = "logic" + (d.name ? "-" + d.name : ""); break;
      default: own = it.kind.toLowerCase() + (d.value == null ? "" : "'" + d.value + "'");
    }
    var key = own + (lits[it.id] || []).join("");
    seen[key] = (seen[key] || 0) + 1;
    out[it.id] = key + (seen[key] > 1 ? "#" + seen[key] : "");
  });
  return out;
}

/* The front-matter at the head of a source, as the engine takes it out: a JSON
   object between two lines `---`; null where there is none. */
export function frontOf(src) {
  var m = /^---[ \t]*\r?\n(\s*\{[\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(src);
  if (!m) return null;
  try { return { conf: JSON.parse(m[1]), head: m[0], rest: src.slice(m[0].length) }; } catch (e) { return null; }
}
/* The source with these positions in its front-matter; one left with nothing in
   it goes. */
export function withPositions(src, positions) {
  var f = frontOf(src), conf = {}, k;
  for (k in f ? f.conf : {}) if (k !== "positions") conf[k] = f.conf[k];
  if (Object.keys(positions).length) conf.positions = positions;
  return (Object.keys(conf).length ? "---\n" + JSON.stringify(conf, null, 2) + "\n---\n" : "") + (f ? f.rest : src);
}

/* a stored place, or null for what is none */
function placeOf(p) {
  return p && isFinite(p.x) && isFinite(p.y) && p.x !== null && p.y !== null ? { x: Math.max(0, +p.x), y: Math.max(0, +p.y) } : null;
}

/* Rows, frames and anchors. Pure: the same graph is the same layout. */
export function layout(g, positions) {
  var items = g.containers.concat(g.nodes).sort(function (a, b) {
    return Number(a.id.slice(1)) - Number(b.id.slice(1));
  });
  var byId = {}, kids = {}, depth = {}, segIndex = {}, segs = 0;
  items.forEach(function (it) { byId[it.id] = it; kids[it.id] = []; });
  items.forEach(function (it) { if (it.parent !== null) kids[it.parent].push(it.id); });
  var isFrame = {};
  g.containers.forEach(function (c) { isFrame[c.id] = true; });

  /* the size of each row: its tile, its label, and the operands after it in
     the order the source wrote them */
  var rows = [], row = {}, chips = {}, box = {}, held = {};
  items.forEach(function (it) {
    if (it.kind === "Segment") segIndex[it.id] = segs++;
    depth[it.id] = it.parent === null ? 0 : depth[it.parent] + 1;
    if (attached(it) && it.parent !== null) {
      (chips[it.parent] = chips[it.parent] || []).push(it.id);
      return;
    }
    var r = { id: it.id, x: 0, y: 0, depth: depth[it.id], label: labelOf(it, segIndex[it.id]),
              tile: hasTile(it), frame: !!isFrame[it.id], holds: false, lane: null, dx: 0, dy: 0, chips: [] };
    row[it.id] = r;
    rows.push(r);
  });
  rows.forEach(function (r) {
    r.labelEnd = (r.tile ? GEOM.TILE_W + 6 : 0) + r.label.length * GEOM.CH;
    var at = r.labelEnd + 6;
    (chips[r.id] || []).forEach(function (cid) {
      var text = chipOf(byId[cid]), w = text.length * GEOM.CH + 8;
      r.chips.push({ id: cid, text: text, x: at, w: w });
      at += w + 4;
    });
    r.right = r.chips.length ? at - 4 : r.labelEnd;
    held[r.id] = kids[r.id].filter(function (k) { return row[k]; });
    r.holds = !r.frame && held[r.id].length > 0;
  });

  /* what each node takes with all it holds, from its own corner, and where in
     it each thing it holds stands; the last node first, so what is held is
     measured before what holds it */
  rows.slice().reverse().forEach(function (r) {
    var b = { up: 0, left: 0, right: r.right, down: GEOM.TILE_H, at: [] };
    if (r.frame) {
      var room = Math.max(GEOM.WRAP - r.depth * 2 * GEOM.EDGE, GEOM.WRAP / 2), line = [], used = 0, y = GEOM.TILE_H;
      var close = function () {
        if (!line.length) return;
        var up = Math.max.apply(null, line.map(function (k) { return box[k.id].up; }));
        var down = Math.max.apply(null, line.map(function (k) { return box[k.id].down; }));
        var top = y + GEOM.LINE;
        line.forEach(function (k) { b.at.push({ id: k.id, x: k.x, y: top + up, lane: -up - GEOM.LINE / 2 }); });
        y = top + up + down;
        line = []; used = 0;
      };
      held[r.id].forEach(function (k) {
        var w = box[k].left + box[k].right;
        if (line.length && used + w > room) close();
        line.push({ id: k, x: GEOM.TURN + used + box[k].left });
        b.right = Math.max(b.right, 2 * GEOM.TURN + used + w);
        used += w + GEOM.GAP;
      });
      close();
      b.up = GEOM.EDGE; b.left = GEOM.EDGE; b.right += GEOM.EDGE + 2; b.down = y + GEOM.EDGE;
    } else {
      var next = 0;
      held[r.id].forEach(function (k, i) {
        var c = box[k], x = r.right + GEOM.GAP + c.left, ky = i ? next + c.up : 0;
        b.at.push({ id: k, x: x, y: ky, lane: null });
        if (!i) b.up = c.up;
        next = ky + c.down + GEOM.ROW - GEOM.TILE_H;
        b.right = Math.max(b.right, x + c.right);
        b.down = Math.max(b.down, ky + c.down);
      });
    }
    box[r.id] = b;
  });

  /* each node at its place, or where it is stored; how far that is from the
     computed place goes to what it holds */
  var root = GEOM.PAD, place = {};
  rows.forEach(function (r) {
    var it = byId[r.id], up = it.parent !== null ? row[it.parent] : null, p = place[r.id];
    if (!p) {
      p = { x: GEOM.PAD + GEOM.TURN, y: root + box[r.id].up, lane: null };
      root = p.y + box[r.id].down + GEOM.ROW - GEOM.TILE_H;
    }
    var to = positions ? placeOf(positions[r.id]) : null;
    r.dx = to ? to.x - p.x : up ? up.dx : 0;
    r.dy = to ? to.y - p.y : up ? up.dy : 0;
    r.x = p.x + r.dx; r.y = p.y + r.dy;
    r.lane = p.lane === null ? null : r.y + p.lane;
    r.labelEnd += r.x; r.right += r.x;
    r.chips.forEach(function (c) { c.x += r.x; });
    box[r.id].at.forEach(function (k) { place[k.id] = { x: p.x + k.x, y: p.y + k.y, lane: k.lane }; });
  });

  /* a frame holds its header row and every row inside it, bottom-up so an
     outer frame always clears an inner one */
  var frames = {};
  function frame(id) {
    if (frames[id]) return frames[id];
    var r = row[id], top = r.y - 6, left = r.x - 6, right = r.right + 8, bottom = r.y + GEOM.TILE_H + 6, turn = GEOM.TURN;
    (function down(pid) {
      kids[pid].forEach(function (k) {
        if (isFrame[k]) {
          var f = frame(k);
          right = Math.max(right, f.x + f.w + 6 + turn);
          bottom = Math.max(bottom, f.y + f.h + 6);
        } else {
          if (row[k]) { right = Math.max(right, row[k].right + 8 + turn); bottom = Math.max(bottom, row[k].y + GEOM.TILE_H + 6); }
          down(k);
        }
      });
    })(id);
    frames[id] = { id: id, x: left, y: top, w: right - left, h: bottom - top };
    return frames[id];
  }
  g.containers.forEach(function (c) { frame(c.id); });

  var width = 0, height = 0;
  rows.forEach(function (r) { width = Math.max(width, r.right); height = Math.max(height, r.y + GEOM.TILE_H); });
  g.containers.forEach(function (c) { var f = frames[c.id]; width = Math.max(width, f.x + f.w); height = Math.max(height, f.y + f.h); });
  return { rows: rows, row: row, chipOf: chipIndex(rows), frames: g.containers.map(function (c) { return frames[c.id]; }), frameOf: frames,
           width: Math.ceil(width + GEOM.PAD + 12), height: Math.ceil(height + GEOM.PAD + GEOM.LINE) };
}
function chipIndex(rows) {
  var o = {};
  rows.forEach(function (r) { r.chips.forEach(function (c) { o[c.id] = { row: r, chip: c }; }); });
  return o;
}

/* where a connector leaves and lands, as an SVG path. Along a line it runs
   straight from one node to the next; past what a node holds, or on to the next
   line, it takes the lane above the line it lands on. What names something
   elsewhere is a curve under or between the lines. */
export function pathOf(c, L, k) {
  var mid = function (r) { return r.y + GEOM.TILE_H / 2; };
  var from = L.row[c.from], to = L.row[c.to];
  if (c.type === "reference" || c.type === "call") {
    var a = L.chipOf[c.from], z = L.chipOf[c.to], src = a ? a.row : from, dst = to || (z && z.row);
    if (!src || !dst) return null;
    var px = a ? a.chip.x + a.chip.w / 2 : (src.x + src.right) / 2, tx = Math.min(dst.x + 14 + (k % 4) * 6, dst.right);
    var above = dst.y + GEOM.TILE_H < src.y, below = dst.y > src.y + GEOM.TILE_H;
    var py = above ? src.y : src.y + GEOM.TILE_H, ty = below ? dst.y - 2 : dst.y + GEOM.TILE_H + 2;
    var bend = above ? -GEOM.LINE : GEOM.LINE + (k % 4) * 3, land = below ? -GEOM.LINE : GEOM.LINE + (k % 4) * 3;
    return "M" + px + " " + py + "C" + px + " " + (py + bend) + "," + tx + " " + (ty + land) + "," + tx + " " + ty;
  }
  if (!from || !to) return null;
  var edge = function (r) { var f = r.frame && L.frameOf[r.id]; return f || { x: r.x, w: r.right - r.x }; };
  var out = edge(from).x + edge(from).w, into = edge(to).x - 2, still = from.dx === to.dx && from.dy === to.dy;
  var lane = to.lane === null ? "" : "V" + to.lane + "H" + (into - 12) + "V" + mid(to) + "H" + into;
  /* a frame and what it holds: from under its header */
  if (from.frame && to.depth > from.depth) {
    return "M" + (from.x + 8) + " " + (from.y + GEOM.TILE_H) + (still && lane ? lane : "V" + mid(to) + "H" + into);
  }
  if (still && to.lane !== null && from.lane !== null) {
    if (from.y === to.y && !from.holds) return "M" + out + " " + mid(from) + "H" + into;
    if (from.y === to.y) return "M" + (from.x + 8) + " " + from.y + lane;
    return from.holds ? "M" + (from.x + 8) + " " + (from.y + GEOM.TILE_H) + lane
                      : "M" + out + " " + mid(from) + "h10" + lane;
  }
  if (into > out) {
    return "M" + out + " " + mid(from) + "H" + (into - 16) + "V" + mid(to) + "H" + into;
  }
  var off = c.type === "item" ? 10 : 18;
  return "M" + edge(from).x + " " + mid(from) + "C" + (edge(from).x - off) + " " + mid(from) + "," + (into - off) + " " +
         mid(to) + "," + into + " " + mid(to);
}

/* the end mark of a connector, by its style */
export function marker(id, s) {
  var shape = {
    arrow:   '<path d="M0 0L8 4L0 8Z"/>',
    open:    '<path d="M0 0L8 4L0 8" fill="none" stroke-width="1.4"/>',
    diamond: '<path d="M0 4L4 0L8 4L4 8Z"/>',
    dot:     '<circle cx="4" cy="4" r="3"/>',
    square:  '<rect x="1" y="1" width="6" height="6"/>',
    bar:     '<rect x="3" y="0" width="2" height="8"/>'
  };
  return '<marker id="' + id + '" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse"' +
           ' style="fill:var(' + s.token + ');stroke:var(' + s.token + ')">' + shape[s.end] + "</marker>";
}
function markers() {
  return CONNECTORS.map(function (t) { return marker("pm-" + t, STYLE[t]); }).join("");
}

/* the walk: every row in reading order, each followed by the connectors that
   leave it, so the whole plane is reached from the keyboard */
export function walkOrder(g, L) {
  var out = {}, order = [];
  g.connectors.forEach(function (c, i) {
    var owner = L.row[c.from] ? c.from : (L.chipOf[c.from] ? L.chipOf[c.from].row.id : null);
    if (owner) (out[owner] = out[owner] || []).push("c" + i);
  });
  L.rows.forEach(function (r) { order.push(r.id); (out[r.id] || []).forEach(function (c) { order.push(c); }); });
  return order;
}

/* the hover on a PIN's tile (EMS-004 ORD-0007, PS-8 c) */
export function pinsOf(g, said) {
  var by = {};
  g.nodes.filter(function (it) { return it.kind === "Command" && it.data.canonical === "PIN"; })
    .forEach(function (it, nth) { if (said && said[nth]) by[it.id] = said[nth]; });
  return by;
}

/* The SVG of a graph. `icons` is the table glyph-icons writes; `words` the
   interface's words for the types and the severities; `pins` what pinsOf
   gives, shown on hover and said to a screen reader. */
export function render(g, L, icons, words, pins) {
  words = words || WORDS;
  pins = pins || {};
  var byId = {};
  g.containers.concat(g.nodes).forEach(function (it) { byId[it.id] = it; });
  var marks = {};
  g.marks.forEach(function (m) { if (m.node) (marks[m.node] = marks[m.node] || []).push(m); });
  var nameOf = function (id) {
    var r = L.row[id];
    if (r) return r.label;
    var a = L.chipOf[id];
    return a ? a.chip.text : id;
  };
  var o = ['<svg class="plane-svg" xmlns="http://www.w3.org/2000/svg" width="' + L.width + '" height="' + L.height +
           '" viewBox="0 0 ' + L.width + " " + L.height + '" role="tree" aria-label="' + esc(words.plane) + '">',
           "<defs>" + markers() + "</defs>"];
  L.frames.forEach(function (f) {
    var it = byId[f.id];
    o.push('<rect class="pf pf-' + (it.kind === "Segment" ? "seg" : String(it.data.canonical).toLowerCase()) +
           '" data-frame="' + f.id + '" x="' + f.x + '" y="' + f.y + '" width="' + f.w + '" height="' + f.h + '" rx="6"/>');
  });
  g.connectors.forEach(function (c, i) {
    var d = pathOf(c, L, i);
    if (!d) return;
    var s = STYLE[c.type];
    o.push('<path class="pc pc-' + c.type + '" id="pc-c' + i + '" data-conn="c' + i + '" d="' + d + '"' +
           (s.dash ? ' stroke-dasharray="' + s.dash + '"' : "") + ' style="stroke:var(' + s.token + ')"' +
           ' marker-end="url(#pm-' + c.type + ')" tabindex="-1" role="treeitem" aria-label="' +
           esc(words.types[c.type] + ": " + nameOf(c.from) + " → " + nameOf(c.to)) + '"/>');
  });
  L.rows.forEach(function (r) {
    var it = byId[r.id], ms = marks[r.id] || [];
    var sev = ms.reduce(function (a, m) { return (RANK[m.severity] || 0) > (RANK[a] || 0) ? m.severity : a; }, "");
    var said = [r.label + (it.data.gloss ? ", " + it.data.gloss : "")];
    r.chips.forEach(function (c) { said.push(words.operand + " " + c.text); });
    if (pins[r.id]) said.push(pins[r.id].replace(/\n/g, "; "));
    ms.forEach(function (m) { said.push(words.sev[m.severity] + ": " + m.code); });
    o.push('<g class="pn' + (sev ? " sev-" + sev : "") + '" id="pn-' + r.id + '" data-node="' + r.id + '" transform="translate(' +
           r.x + " " + r.y + ')" tabindex="-1" role="treeitem" aria-level="' + (r.depth + 1) + '" aria-label="' + esc(said.join("; ")) + '">');
    if (pins[r.id]) o.push("<title>" + esc(pins[r.id]) + "</title>");
    if (sev) o.push('<rect class="ring" x="-3" y="-3" width="' + (GEOM.TILE_W + 6) + '" height="' + (GEOM.TILE_H + 6) + '" rx="5"/>');
    if (r.tile) {
      var stem = it.kind === "Command" && icons && icons.icons ? icons.icons[it.data.canonical] : null;
      /* a PIN that says no form, or pins nothing, does not apply (PN-1 a, PS-3 a) */
      if (stem === "pin_on" && ms.some(function (m) { return m.code === "PinWithoutForm" || m.code === "PinMatchesNothing"; })) stem = "pin_off";
      o.push('<svg class="gi' + (stem ? "" : " gi-none") + '" width="' + GEOM.TILE_W + '" height="' + GEOM.TILE_H +
             '" viewBox="0 0 13 12"><use href="#gi-' + (stem || "fallback") + '"/></svg>');
    }
    var lx = r.tile ? GEOM.TILE_W + 6 : 0;
    o.push('<text class="pl pl-' + it.kind.toLowerCase() + '" x="' + lx + '" y="16">' + esc(r.label) + "</text>");
    r.chips.forEach(function (c) {
      o.push('<g class="pchip" data-node="' + c.id + '"><rect x="' + (c.x - r.x) + '" y="4" width="' + c.w + '" height="16" rx="3"/>' +
             '<text x="' + (c.x - r.x + 4) + '" y="16">' + esc(c.text) + "</text></g>");
    });
    if (ms.some(function (m) { return m.socket; }))
      o.push('<circle class="socket" cx="' + (GEOM.TILE_W + 1) + '" cy="1" r="4"><title>' + esc(words.socket) + "</title></circle>");
    o.push("</g>");
  });
  o.push("</svg>");
  return o.join("");
}

/* the legend: each type's line and end mark, named */
export function legend(words) {
  words = words || WORDS;
  return '<div class="plegend">' + CONNECTORS.map(function (t) {
    var s = STYLE[t];
    return '<span class="pkey"><svg width="34" height="10" aria-hidden="true"><line x1="1" y1="5" x2="26" y2="5"' +
           (s.dash ? ' stroke-dasharray="' + s.dash + '"' : "") + ' style="stroke:var(' + s.token + ')" marker-end="url(#pm-' + t + ')"/></svg>' +
           esc(words.types[t]) + "</span>";
  }).join("") + "</div>";
}

/* ---- the page's binding ---- */
export function mountPlane(el, srcEl, opts) {
  opts = opts || {};
  var words = opts.words || WORDS, icons = opts.icons || null;
  var g = null, L = null, order = [], at = {}, copy = {}, current = null, zoom = 1;
  /* moving (EMS-003 ORD-0006): the page keeps the place, by `opts.move(key, to)`,
     and gives back what is stored with the next drawing */
  var called = {}, stored = {}, drag = null, dragged = false;
  /* editing (EMS-003 ORD-0005): the page hands `edit(op, args)`, which
     answers a refusal by name or redraws; `admits(i)` the types a link takes,
     `known` the commands of the palette, `writes` the operator of each type,
     and `undo`/`redo` its own stack */
  var picking = null, also = [], status = "", statusSev = "";
  el.classList.add("plane");
  el.tabIndex = -1;

  function choose(id) {
    if (!id || !at[id]) return;
    srcEl.setSelectionRange(at[id].s, at[id].e);
  }
  function focusItem(id) {
    var node = el.querySelector('[data-node="' + id + '"].pn') || el.querySelector('[data-conn="' + id + '"]');
    if (!node) return;
    current = id;
    node.focus({ preventScroll: true });
    if (node.scrollIntoView) node.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
  function here() {
    var p = srcEl.selectionStart, best = null, width = Infinity;
    if (!L) return;
    /* the innermost node whose span holds the caret; where a call's
       expansion copies a definition the document holds, the copy carries the
       definition's span, and the node the author wrote wins the tie */
    L.rows.forEach(function (r) {
      var s = at[r.id];
      if (!s || s.s > p || p > s.e) return;
      var w = s.e - s.s;
      if (w < width || (w === width && best && copy[best] && !copy[r.id])) { best = r.id; width = w; }
    });
    var old = el.querySelector(".pn.here");
    if (old) old.classList.remove("here");
    var now = best && el.querySelector('#pn-' + best);
    if (now) now.classList.add("here");
    return best;
  }
  function scale() {
    var svg = el.querySelector(".plane-svg");
    if (!svg || !L) return;
    svg.setAttribute("width", Math.round(L.width * zoom));
    svg.setAttribute("height", Math.round(L.height * zoom));
  }

  /* a chosen node selects its span in the source; an operand chip selects
     the literal's own span, on its command's row */
  function edit(op, args) {
    if (!opts.edit) return;
    var r = opts.edit(op, args);
    if (r && r.refused) { status = words.tools.refused + ": " + r.refused + " \u2014 " + r.message; statusSev = "fix"; }
    else { status = words.tools.done; statusSev = "ok"; }
    picking = null;
    drawTools();
  }
  function opt(v, label, on) { return '<option value="' + esc(v) + '"' + (on ? " selected" : "") + ">" + esc(label) + "</option>"; }
  function btn(act, label, aria) {
    return '<button class="btn mini" type="button" data-act="' + act + '"' + (aria ? ' aria-label="' + esc(aria) + '"' : "") + ">" + esc(label) + "</button>";
  }
  function drawTools() {
    var bar = el.querySelector(".ptools");
    if (!bar || !opts.edit) return;
    var T = words.tools, h = [btn("undo", T.undo), btn("redo", T.redo)];
    var conn = current && current.charAt(0) === "c" && g && g.connectors[Number(current.slice(1))];
    var write = function (t) { return words.types[t] + (opts.writes && opts.writes[t] ? "  " + opts.writes[t] : ""); };
    if (picking) {
      h.push('<span class="pnow">' + esc(T.pick) + "</span>" + btn("cancel", T.cancel));
    } else if (conn) {
      var types = opts.admits ? opts.admits(Number(current.slice(1))) : [conn.type];
      h.push('<select data-in="type" aria-label="' + esc(T.retype) + '">' +
             types.map(function (t) { return opt(t, write(t), t === conn.type); }).join("") + "</select>" +
             btn("retype", T.retype) + btn("cut", T.cut) + btn("move", T.moveEnd));
    } else if (current && L && L.row[current]) {
      var it = find(current);
      if (it && it.parent !== null) {
        h.push('<select data-in="link" aria-label="' + esc(T.link) + '">' +
               CONNECTORS.map(function (t) { return opt(t, write(t), false); }).join("") + "</select>" + btn("link", T.link));
        if (it.kind === "Command")
          h.push('<input data-in="operand" size="12" aria-label="' + esc(T.operand) + '" placeholder="' + esc(T.operand) + '">' + btn("operand", T.write));
        if (opts.move && stored[called[current]]) h.push(btn("back", T.back));
        h.push(btn("up", "\u2191", T.up) + btn("down", "\u2193", T.down) + btn("remove", T.remove));
        h.push('<select data-in="frame" aria-label="' + esc(T.wrap) + '">' +
               Object.keys(T.frames).map(function (k) { return opt(k, T.frames[k], false); }).join("") + "</select>" +
               '<input data-in="name" size="8" aria-label="' + esc(T.name) + '" placeholder="' + esc(T.name) + '">' +
               btn("wrap", T.wrap + (also.length ? " (" + (also.length + 1) + ")" : "")));
      }
      if (opts.known)
        h.push('<select data-in="cmd" aria-label="' + esc(T.place) + '">' +
               opts.known.map(function (k) { return opt(k, "[" + k.toLowerCase(), false); }).join("") + "</select>" + btn("place", T.place));
    }
    if (status) h.push('<span class="pstat sev-' + statusSev + '" role="status">' + esc(status) + "</span>");
    bar.innerHTML = h.join("");
  }
  function val(name) { var f = el.querySelector('.ptools [data-in="' + name + '"]'); return f ? f.value : ""; }
  el.addEventListener("click", function (ev) {
    var b = ev.target.closest ? ev.target.closest(".ptools [data-act]") : null;
    if (!b) return;
    var act = b.getAttribute("data-act"), ci = current && current.charAt(0) === "c" ? Number(current.slice(1)) : null;
    status = "";
    if (act === "undo" || act === "redo") { if (opts[act]) opts[act](); return; }
    if (act === "cancel") { picking = null; drawTools(); return; }
    if (act === "link") { picking = { op: "connect", type: val("link"), from: current }; drawTools(); return; }
    if (act === "move") { picking = { op: "move", connector: ci }; drawTools(); return; }
    if (act === "retype") return edit("retype", { connector: ci, type: val("type") });
    if (act === "cut") return edit("cut", { connector: ci });
    if (act === "operand") return edit("operand", { node: current, text: val("operand") });
    if (act === "up" || act === "down") return edit("reorder", { node: current, by: act === "up" ? -1 : 1 });
    if (act === "back") return opts.move(called[current], null);
    if (act === "place") {
      var it = find(current);
      return edit("place", { canonical: val("cmd"), known: opts.known,
                             parent: it && (it.kind === "Command" || it.parent === null) ? current : null });
    }
    if (act === "wrap") return edit("wrap", { nodes: [current].concat(also), kind: val("frame"), name: val("name") });
    if (act === "remove") {
      /* a node that holds others asks first what happens to them */
      var holds = g.nodes.concat(g.containers).some(function (k) {
        return k.parent === current && (k.kind === "Command" || k.kind === "Template");
      });
      if (!holds) return edit("remove", { node: current });
      el.querySelector(".ptools").insertAdjacentHTML("beforeend", '<span class="pnow">' +
        btn("lift", words.tools.lift) + btn("drop", words.tools.drop) + "</span>");
      return;
    }
    if (act === "lift" || act === "drop") return edit("remove", { node: current, how: act });
  });
  /* a node follows the pointer, and is stored where it is let go */
  function moveTo(id, x, y) {
    current = id;
    opts.move(called[id], { x: Math.max(0, Math.round(x)), y: Math.max(0, Math.round(y)) });
  }
  el.addEventListener("pointerdown", function (ev) {
    dragged = false;
    var n = opts.move && !picking && ev.button === 0 && ev.target.closest ? ev.target.closest(".pn") : null;
    if (n) drag = { id: n.getAttribute("data-node"), n: n, x: ev.clientX, y: ev.clientY, dx: 0, dy: 0 };
  });
  window.addEventListener("pointermove", function (ev) {
    if (!drag) return;
    drag.dx = (ev.clientX - drag.x) / zoom; drag.dy = (ev.clientY - drag.y) / zoom;
    if (!dragged && Math.abs(drag.dx) + Math.abs(drag.dy) < 5) return;
    dragged = true;
    var r = L.row[drag.id];
    drag.n.setAttribute("transform", "translate(" + (r.x + drag.dx) + " " + (r.y + drag.dy) + ")");
    drag.n.classList.add("held");
    ev.preventDefault();
  });
  window.addEventListener("pointerup", function () {
    var was = drag;
    drag = null;
    if (was && dragged) moveTo(was.id, L.row[was.id].x + was.dx, L.row[was.id].y + was.dy);
  });
  window.addEventListener("pointercancel", function () {
    if (drag && L.row[drag.id]) drag.n.setAttribute("transform", "translate(" + L.row[drag.id].x + " " + L.row[drag.id].y + ")");
    drag = null;
  });
  el.addEventListener("click", function (ev) {
    /* the click a drag ends with chooses nothing */
    if (dragged) { dragged = false; return; }
    if (ev.target.closest && ev.target.closest(".ptools")) return;
    var n = ev.target.closest ? ev.target.closest("[data-conn], .pchip, .pn") : null;
    if (!n) return;
    /* the other end of a link being made or moved */
    if (picking && !n.hasAttribute("data-conn")) {
      var end = n.getAttribute("data-node"), pk = picking;
      if (pk.op === "connect") return edit("connect", { from: pk.from, to: end, type: pk.type });
      return edit("move", { connector: pk.connector, node: end });
    }
    /* shift adds a sibling to what a frame will wrap */
    if (ev.shiftKey && n.classList.contains("pn") && current && current !== n.getAttribute("data-node")) {
      also.push(n.getAttribute("data-node"));
      drawTools();
      return;
    }
    also = [];
    if (n.hasAttribute("data-conn")) { focusItem(n.getAttribute("data-conn")); return; }
    var row = n.classList.contains("pchip") ? n.closest(".pn") : n;
    focusItem(row.getAttribute("data-node"));
    choose(n.getAttribute("data-node"));
  });
  el.addEventListener("keydown", function (ev) {
    if (ev.target.closest && ev.target.closest(".ptools")) return;
    if ((ev.ctrlKey || ev.metaKey) && (ev.key === "z" || ev.key === "Z" || ev.key === "y")) {
      var redo = ev.key === "y" || ev.shiftKey;
      if (opts[redo ? "redo" : "undo"]) opts[redo ? "redo" : "undo"]();
      ev.preventDefault();
      return;
    }
    if (ev.key === "Escape" && picking) { picking = null; drawTools(); return; }
    if (ev.key === "Delete" && current && L && L.row[current] && opts.edit) { edit("remove", { node: current }); return; }
    if (!order.length) return;
    var step = { ArrowDown: [0, 10], ArrowUp: [0, -10], ArrowLeft: [-10, 0], ArrowRight: [10, 0] }[ev.key];
    if (ev.altKey && step && opts.move && L.row[current]) {
      ev.preventDefault();
      moveTo(current, L.row[current].x + step[0], L.row[current].y + step[1]);
      focusItem(current);
      return;
    }
    var i = Math.max(0, order.indexOf(current));
    var go = null;
    switch (ev.key) {
      case "ArrowRight": go = order[Math.min(order.length - 1, i + 1)]; break;
      case "ArrowLeft": go = order[Math.max(0, i - 1)]; break;
      case "Home": go = order[0]; break;
      case "End": go = order[order.length - 1]; break;
      case "ArrowDown": go = beside(1); break;
      case "ArrowUp": go = beside(-1); break;
      case "Enter": case " ": choose(L.row[current] ? current : null); ev.preventDefault(); return;
      case "+": case "=": zoom = Math.min(3, zoom * 1.25); scale(); ev.preventDefault(); return;
      case "-": zoom = Math.max(0.3, zoom / 1.25); scale(); ev.preventDefault(); return;
      case "0": zoom = 1; scale(); ev.preventDefault(); return;
      default: return;
    }
    ev.preventDefault();
    if (go) focusItem(go);
  });
  el.addEventListener("focusin", function (ev) {
    if (ev.target.closest && (ev.target.closest(".pn") || ev.target.closest(".pc"))) drawTools();
  });
  el.addEventListener("focus", function () { if (order.length) focusItem(current && order.indexOf(current) !== -1 ? current : order[0]); });
  ["select", "keyup", "click", "input"].forEach(function (k) { srcEl.addEventListener(k, here); });

  /* the nearest node on a line above or below the one the reader is on */
  function beside(way) {
    var c = current && current.charAt(0) === "c" ? g.connectors[Number(current.slice(1))].from : current;
    var me = L.row[c] || (L.chipOf[c] && L.chipOf[c].row), best = null, near = Infinity;
    if (!me) return null;
    L.rows.forEach(function (r) {
      var dy = (r.y - me.y) * way, far = dy * 2 + Math.abs(r.x - me.x);
      if (dy >= GEOM.TILE_H / 2 && far < near) { best = r.id; near = far; }
    });
    return best;
  }
  function find(id) {
    var all = g.containers.concat(g.nodes);
    for (var k = 0; k < all.length; k++) if (all[k].id === id) return all[k];
    return null;
  }

  return {
    /* draw the envelope's graph, what each PIN of it pins, and the places the
       page has stored, by the names of keysOf; a refusal is shown, never
       swallowed */
    update: function (env, said, places) {
      try {
        g = graphOf(env);
      } catch (e) {
        g = null; L = null; order = [];
        el.innerHTML = '<div class="gap fix"><span class="bar"></span><span class="txt">' + esc(e.message) + "</span></div>";
        return null;
      }
      called = keysOf(g); stored = places || {};
      var by = {};
      Object.keys(called).forEach(function (id) { if (Object.prototype.hasOwnProperty.call(stored, called[id])) by[id] = stored[called[id]]; });
      L = layout(g, by);
      order = walkOrder(g, L);
      at = {}; copy = {};
      g.containers.concat(g.nodes).forEach(function (it) {
        if (it.at) at[it.id] = it.at;
        var up = it.parent !== null ? find(it.parent) : null;
        copy[it.id] = !!up && (copy[up.id] || (up.kind === "Template" && up.data.expanded === true));
      });
      /* a diagnostic with no span lands on the package: one mark per code,
         with how many times it was raised */
      var loose = {}, keys = [];
      g.marks.forEach(function (m) {
        if (m.node) return;
        var k = m.severity + " " + m.code;
        if (!loose[k]) { loose[k] = { m: m, n: 0 }; keys.push(k); }
        loose[k].n++;
      });
      var head = keys.length
        ? '<div class="pmarks"><span class="none">' + esc(words.onPackage) + "</span>" + keys.map(function (k) {
            var m = loose[k].m, n = loose[k].n;
            return '<span class="pmark sev-' + m.severity + '">' + esc(words.sev[m.severity]) + " " + esc(m.code) +
                   (n > 1 ? " ×" + n : "") + "</span>";
          }).join("") + "</div>"
        : "";
      /* a drawing made again stays where the reader was */
      var seen = el.querySelector(".pscroll"), left = seen ? seen.scrollLeft : 0, top = seen ? seen.scrollTop : 0;
      el.innerHTML = (opts.edit ? '<div class="ptools" role="toolbar" aria-label="' + esc(words.tools.bar) + '"></div>' : "") +
        legend(words) + head + '<div class="pscroll">' + render(g, L, icons, words, pinsOf(g, said)) + "</div>";
      if (order.indexOf(current) === -1) current = order[0] || null;
      el.querySelectorAll(".pn, .pc").forEach(function (n) { n.addEventListener("focus", function () { current = n.getAttribute("data-node") || n.getAttribute("data-conn"); }); });
      scale();
      el.querySelector(".pscroll").scrollLeft = left;
      el.querySelector(".pscroll").scrollTop = top;
      here();
      drawTools();
      return { nodes: L.rows.length, chips: Object.keys(L.chipOf).length, frames: L.frames.length, connectors: g.connectors.length };
    },
    /* what a move the page could not store says */
    say: function (text) { status = text; statusSev = "fix"; drawTools(); },
    choose: choose, here: here, order: function () { return order.slice(); },
    /* the interface's words, which follow its language */
    words: function (w) { words = w || WORDS; }
  };
}
