//! EMS-004 ORD-0004, F4: the series on the served origin. What the command line
//! does over a folder of Orders, the app answers for the page, under `/orders`,
//! over the folder `glyph --serve --orders <folder>` opened.
//!
//! The reads answer the folder as it is on disk: `GET /orders` lists the series
//! by title and category, the loose Orders, those of `NEM/` and the queue `--repair` wrote
//! (ORD-0005), `GET /orders/EMS-###` reads a series — its
//! `EMS.json`, register and spec, and the Orders it holds, each with its name
//! and the edges its manifest declares (EMS-003 ORD-0006) — and
//! `GET /orders/<series>/ORD-####`, or `GET /orders/ORD-…` for a loose one, reads
//! an Order's files. The runs answer what the command line answers: `POST
//! /orders/check`, `/orders/repair` and `/orders/bundle` run this binary with
//! the flags the command line takes, and answer its exit code, its standard
//! output and its standard error, byte for byte, as `{"code","out","err"}`.
//!
//! A route reads and writes only under the opened folder: a path that leaves it
//! is refused by name, `OutsideFolder`, and so is a request from another origin,
//! `ForeignOrigin`, or a run sent without a JSON body, which a page of another
//! site could send without asking (`NotJson`). With no folder opened, every
//! route answers `NoFolder`.

use crate::coherence::{CATEGORY_FOLDERS, home_dir, is_series};
use glyph_json::{Json, stringify};
use std::path::{Component, Path, PathBuf};
use std::process::Command;

/// The folder the app opened, as the command line gave it, and where it is.
pub struct Opened {
    pub given: String,
    pub canon: PathBuf,
}

impl Opened {
    pub fn new(given: &str) -> Result<Opened, String> {
        let canon = std::fs::canonicalize(given).map_err(|e| format!("{given}: {e}"))?;
        if !canon.is_dir() {
            return Err(format!("{given} is no folder"));
        }
        Ok(Opened {
            given: given.to_string(),
            canon,
        })
    }

    /// The path a request names, under the opened folder, or the refusal.
    fn inside(&self, rel: &str) -> Result<PathBuf, Refusal> {
        let outside = || Refusal::outside(rel);
        let p = Path::new(rel);
        if rel.contains('\\')
            || p.components()
                .any(|c| !matches!(c, Component::Normal(_) | Component::CurDir))
        {
            return Err(outside());
        }
        let joined = self.canon.join(p);
        /* a link inside the folder that points out of it leaves it too */
        match std::fs::canonicalize(&joined) {
            Ok(c) if !c.starts_with(&self.canon) => Err(outside()),
            _ => Ok(joined),
        }
    }

    /// The path as the command line spells it: the given folder, joined.
    fn spelled(&self, rel: &str) -> String {
        let rel = rel.trim_matches('/');
        if rel.is_empty() {
            self.given.clone()
        } else {
            format!("{}/{rel}", self.given.trim_end_matches(['/', '\\']))
        }
    }
}

/// A request refused by name.
pub struct Refusal {
    pub status: &'static str,
    pub code: &'static str,
    pub msg: String,
}

impl Refusal {
    fn outside(rel: &str) -> Refusal {
        Refusal {
            status: "403 Forbidden",
            code: "OutsideFolder",
            msg: format!("{rel} is outside the opened folder"),
        }
    }
    fn bad(code: &'static str, msg: String) -> Refusal {
        Refusal {
            status: "400 Bad Request",
            code,
            msg,
        }
    }
    pub fn body(&self) -> String {
        stringify(&Json::Obj(vec![(
            "thrown".into(),
            Json::Str(format!("{}: {}", self.code, self.msg)),
        )]))
    }
}

/// What the page sent with a request: the headers that say where it came from.
pub struct Sent<'a> {
    pub method: &'a str,
    pub path: &'a str,
    pub host: Option<&'a str>,
    pub origin: Option<&'a str>,
    pub json: bool,
    pub body: &'a [u8],
    pub port: u16,
}

fn s(v: &str) -> Json {
    Json::Str(v.to_string())
}

fn read_text(p: &Path) -> Json {
    match std::fs::read(p) {
        Ok(b) if p.is_file() => s(&String::from_utf8_lossy(&b)),
        _ => Json::Null,
    }
}

fn names(dir: &Path) -> Vec<(String, bool)> {
    let mut v: Vec<(String, bool)> = std::fs::read_dir(dir)
        .map(|r| {
            r.flatten()
                .map(|e| {
                    (
                        e.file_name().to_string_lossy().into_owned(),
                        e.file_type().map(|t| t.is_dir()).unwrap_or(false),
                    )
                })
                .collect()
        })
        .unwrap_or_default();
    v.sort();
    v
}

fn is_order(name: &str) -> bool {
    name.len() > 4 && name.starts_with("ORD-")
}

/// The stem of an Order's file: its name up to the first dot.
fn stem(name: &str) -> &str {
    name.split('.').next().unwrap_or(name)
}

/// A field of the `EMS.json` of a series, `null` where it has none.
fn said_of(series: &Path, key: &str) -> Json {
    std::fs::read_to_string(series.join("EMS.json"))
        .ok()
        .and_then(|t| glyph_json::parse(&glyph_util::js_trim(&t)).ok())
        .and_then(|c| c.get(key).and_then(Json::str).map(s))
        .unwrap_or(Json::Null)
}

/// The Orders of a directory by their path in it: those at its top, then those
/// of each category folder, `open/ORD-####` (ST-1 a).
fn orders_of(dir: &Path, folders_only: bool) -> Vec<String> {
    let mut out = Vec::new();
    for at in std::iter::once("").chain(CATEGORY_FOLDERS) {
        for (n, d) in names(&dir.join(at)) {
            if !is_order(&n) || (folders_only && !d) {
                continue;
            }
            let id = if d { n.as_str() } else { stem(&n) };
            let path = if at.is_empty() {
                id.to_string()
            } else {
                format!("{at}/{id}")
            };
            if !out.contains(&path) {
                out.push(path);
            }
        }
    }
    out
}

/// The queue `--repair` wrote in a folder, `REPAIR.json` as it is on disk.
fn queue_of(o: &Opened, at: &str) -> Option<Json> {
    let text = std::fs::read_to_string(o.canon.join(at).join("REPAIR.json")).ok()?;
    let orders = glyph_json::parse(&text).ok()?.get("orders")?.clone();
    Some(Json::Obj(vec![
        ("at".into(), s(at)),
        ("orders".into(), orders),
    ]))
}

/// `GET /orders`: the series by title and category, the loose Orders, those of `NEM/`, and
/// the queue of each folder that holds one.
fn list(o: &Opened) -> Json {
    let all = names(&o.canon);
    let series = all
        .iter()
        .filter(|(n, d)| *d && is_series(n))
        .map(|(n, _)| {
            Json::Obj(vec![
                ("id".into(), s(n)),
                ("title".into(), said_of(&o.canon.join(n), "title")),
                ("state".into(), said_of(&o.canon.join(n), "state")),
            ])
        })
        .collect();
    let mut loose: Vec<&str> = all
        .iter()
        .filter(|(n, _)| is_order(n))
        .map(|(n, _)| stem(n))
        .collect();
    loose.dedup();
    let nem = orders_of(&o.canon.join("NEM"), false);
    let repair = std::iter::once("")
        .chain(all.iter().filter(|(_, d)| *d).map(|(n, _)| n.as_str()))
        .filter_map(|at| queue_of(o, at))
        .collect();
    Json::Obj(vec![
        ("folder".into(), s(&o.given)),
        ("series".into(), Json::Arr(series)),
        (
            "loose".into(),
            Json::Arr(loose.into_iter().map(s).collect()),
        ),
        ("nem".into(), Json::Arr(nem.iter().map(|p| s(p)).collect())),
        ("repair".into(), Json::Arr(repair)),
    ])
}

/// What the plane of a series draws of an Order: its path, the name its source
/// declares, and the `relates` of its manifest, empty where it carries none.
fn held(dir: &Path, path: &str) -> Json {
    let id = path.rsplit('/').next().unwrap_or(path);
    let read = |kind: &str| {
        std::fs::read_to_string(dir.join(path).join(format!("{id}.{kind}"))).unwrap_or_default()
    };
    /* `name` on the block of a package of today, `binds` alone on an older one */
    let xml = read("xml");
    let name = xml
        .split_once(&format!("=\"{id}-"))
        .and_then(|(_, rest)| rest.split_once('"'))
        .map_or(Json::Null, |(name, _)| s(&format!("{id}-{name}")));
    let relates = glyph_json::parse(&read("manifest.json"))
        .ok()
        .and_then(|m| m.get("relates").cloned())
        .filter(|r| r.arr().is_some())
        .unwrap_or(Json::Arr(Vec::new()));
    Json::Obj(vec![
        ("path".into(), s(path)),
        ("name".into(), name),
        ("relates".into(), relates),
    ])
}

/// `GET /orders/EMS-###`: the configuration, the register, the spec, and the
/// Orders the series holds, in every category.
fn series(id: &str, dir: &Path) -> Json {
    let paths = orders_of(dir, true);
    let orders = paths.iter().map(|p| s(p)).collect();
    let held = paths.iter().map(|p| held(dir, p)).collect();
    Json::Obj(vec![
        ("id".into(), s(id)),
        ("title".into(), said_of(dir, "title")),
        ("state".into(), said_of(dir, "state")),
        ("ems".into(), read_text(&dir.join("EMS.json"))),
        ("register".into(), read_text(&dir.join("README.md"))),
        ("spec".into(), read_text(&dir.join(format!("{id}.pgml")))),
        ("orders".into(), Json::Arr(orders)),
        ("held".into(), Json::Arr(held)),
    ])
}

/// An Order's files: a folder's, or the loose files that share its stem.
fn order(id: &str, at: &Path) -> Option<Json> {
    let files: Vec<(String, Json)> = if at.is_dir() {
        names(at)
            .into_iter()
            .filter(|(_, d)| !d)
            .map(|(n, _)| (n.clone(), read_text(&at.join(&n))))
            .collect()
    } else {
        let dir = at.parent()?;
        names(dir)
            .into_iter()
            .filter(|(n, d)| !d && stem(n) == id)
            .flat_map(|(n, _)| {
                /* the zip a loose Order is bundled as, read as what it holds */
                let packed = n
                    .ends_with(".zip")
                    .then(|| std::fs::read(dir.join(&n)).ok())
                    .flatten()
                    .and_then(|b| glyph_bundle::zip_entries(&b));
                match packed {
                    Some(held) => held
                        .into_iter()
                        .map(|(k, b)| (k, s(&String::from_utf8_lossy(&b))))
                        .collect(),
                    None => vec![(n.clone(), read_text(&dir.join(&n)))],
                }
            })
            .collect()
    };
    (!files.is_empty()).then(|| {
        Json::Obj(vec![
            ("id".into(), s(id)),
            ("files".into(), Json::Obj(files)),
        ])
    })
}

/// This binary, run with the command line's flags: its code and its bytes.
fn run(args: &[String]) -> Json {
    let exe = std::env::current_exe().unwrap_or_else(|_| PathBuf::from("glyph"));
    match Command::new(exe).args(args).output() {
        Ok(out) => Json::Obj(vec![
            (
                "code".into(),
                Json::Num(out.status.code().unwrap_or(-1) as f64),
            ),
            ("out".into(), s(&String::from_utf8_lossy(&out.stdout))),
            ("err".into(), s(&String::from_utf8_lossy(&out.stderr))),
        ]),
        Err(e) => Json::Obj(vec![("thrown".into(), s(&e.to_string()))]),
    }
}

fn field<'a>(q: &'a Json, k: &str) -> Option<&'a str> {
    q.get(k).and_then(Json::str).filter(|v| !v.is_empty())
}

fn flag(q: &Json, k: &str) -> bool {
    q.get(k) == Some(&Json::Bool(true))
}

/// The command line of a run route, every path in it under the opened folder.
pub fn command(o: &Opened, what: &str, q: &Json) -> Result<Vec<String>, Refusal> {
    let mut a: Vec<String> = Vec::new();
    match what {
        "check" => a.extend(["--check".into(), o.given.clone()]),
        "repair" => {
            a.extend(["--repair".into(), o.given.clone()]);
            if let Some(t) = field(q, "apply") {
                o.inside(t)?;
                a.extend(["--apply".into(), t.into()]);
            }
            if let Some(t) = field(q, "to") {
                o.inside(t)?;
                a.extend(["--to".into(), t.into()]);
            }
            if flag(q, "remove") {
                a.push("--remove".into());
            }
            if flag(q, "yes") {
                a.push("--yes".into());
            }
        }
        "bundle" => {
            let src = q.get("src").and_then(Json::str).unwrap_or("");
            /* the source goes on the command line, where a flag would be read as one */
            if src.trim().is_empty() || src.starts_with('-') {
                return Err(Refusal::bad(
                    "BundleSource",
                    "a bundle takes a Glyph source, and a source does not open with -".into(),
                ));
            }
            let into = field(q, "into").unwrap_or("");
            let dir = o.inside(into)?;
            /* a category folder is made by the first Order it holds */
            if !dir.is_dir() && !(home_dir(&dir) != dir && home_dir(&dir).is_dir()) {
                return Err(Refusal::bad(
                    "BundleInto",
                    format!("{into} is no folder under the opened folder"),
                ));
            }
            a.extend(["--bundle".into(), "--out".into(), o.spelled(into)]);
            for k in ["zip", "repair", "yes"] {
                if flag(q, k) {
                    a.push(format!("--{k}"));
                }
            }
            a.push(src.to_string());
        }
        _ => unreachable!(),
    }
    Ok(a)
}

fn same_origin(sent: &Sent) -> bool {
    let own = |v: &str| {
        let p = sent.port;
        v == format!("127.0.0.1:{p}") || v == format!("localhost:{p}")
    };
    sent.host.is_some_and(own)
        && sent
            .origin
            .is_none_or(|o| o.strip_prefix("http://").is_some_and(own))
}

/// A request under `/orders`, answered as a status and a JSON body; `None` when
/// the path is not one of these routes.
pub fn answer(opened: Option<&Opened>, sent: &Sent) -> Option<(&'static str, String)> {
    let rest = if sent.path == "/orders" {
        ""
    } else {
        sent.path.strip_prefix("/orders/")?
    };
    let refused = |r: Refusal| Some((r.status, r.body()));
    if !same_origin(sent) {
        return refused(Refusal {
            status: "403 Forbidden",
            code: "ForeignOrigin",
            msg: "the routes of the series answer the app's own origin".into(),
        });
    }
    let Some(o) = opened else {
        return refused(Refusal {
            status: "409 Conflict",
            code: "NoFolder",
            msg: "the app opened no folder of Orders: glyph --serve --orders <folder>".into(),
        });
    };
    let ok = |j: Json| Some(("200 OK", stringify(&j)));
    match (sent.method, rest) {
        ("GET", "") => ok(list(o)),
        ("POST", what @ ("check" | "repair" | "bundle")) => {
            if !sent.json {
                return refused(Refusal::bad(
                    "NotJson",
                    "a run is sent as application/json".into(),
                ));
            }
            let body = String::from_utf8_lossy(sent.body);
            let q = if body.trim().is_empty() {
                Json::Obj(Vec::new())
            } else {
                match glyph_json::parse(&body) {
                    Ok(q @ Json::Obj(_)) => q,
                    _ => {
                        return refused(Refusal::bad("BadRequest", "not a JSON object".into()));
                    }
                }
            };
            match command(o, what, &q) {
                Ok(args) => ok(run(&args)),
                Err(r) => refused(r),
            }
        }
        ("GET", rel) => {
            let at = match o.inside(rel) {
                Ok(p) => p,
                Err(r) => return refused(r),
            };
            let last = rel.rsplit('/').next().unwrap_or(rel);
            let found = if is_series(rel) && at.is_dir() {
                Some(series(rel, &at))
            } else if is_order(last) {
                order(last, &at)
            } else {
                None
            };
            found.map_or_else(
                || {
                    Some((
                        "404 Not Found",
                        Refusal::bad("NoSuchEntry", format!("{rel} is no series and no Order"))
                            .body(),
                    ))
                },
                ok,
            )
        }
        _ => Some((
            "405 Method Not Allowed",
            Refusal::bad("NoSuchRoute", format!("{} {}", sent.method, sent.path)).body(),
        )),
    }
}
