//! `glyph --repair` (EMS-002 ORD-0042, step 4 of the trail to the final
//! Explorer): the queue of what `glyph --check` finds, one `REPAIR.json` per
//! folder with findings — beside its `EMS.json` in a series (C3 b) — and one
//! Order moved or removed at a time. A move adapts the Order to the folder it
//! lands in and bundles it there with this binary, which numbers it (RP-2 a);
//! every act warns, with the difference, and writes nothing until `--yes`
//! confirms it. A series that stands in no category is in the queue too, and
//! its repair writes the category (EMS-004 ORD-0005). The Harness repairs through it first; the Explorer's
//! `-Repair-` menu reads the same queue (RP-3).

use crate::coherence::{
    CATEGORIES, Home, Order, Unfit, field, findings, home_dir, home_for, homes_under, is_held,
    is_series, landing, name_of, next_number, order_named, unfit_series, with_state,
};
use glyph_json::{Json, stringify_indent};
use std::path::{Path, PathBuf};

/// One Order in the queue: what did not match, and where it would go.
struct Entry<'a> {
    home: &'a Home,
    order: &'a Order,
    codes: Vec<(&'static str, String)>,
    proposes: PathBuf,
}

/// Where a finding sends its Order (RP-4 b): the series an `EMS.json`
/// configures, the Order's own series when only its engine or its pattern
/// did not match, in the category it stands in, and `NEM/` beside the series when no series fits.
fn proposal(root: &Path, home: &Home, here: &Path, codes: &[(&'static str, String)]) -> PathBuf {
    if codes.iter().any(|(k, _)| *k == "ClaimEmsOtherSeries")
        && let Some(Ok(cfg)) = &home.config
    {
        let of = field(cfg, "id");
        if is_series(of) && root.join(of).is_dir() {
            return root.join(of);
        }
    }
    if codes
        .iter()
        .all(|(k, _)| matches!(*k, "ClaimEmsEngine" | "ClaimEmsPattern"))
    {
        return here.to_path_buf();
    }
    root.join("NEM")
}

/// The folder an Order lies in: its directory, or a category folder of it.
pub fn order_dir<'a>(home: &'a Home, o: &'a Order) -> &'a Path {
    o.files
        .first()
        .and_then(|f| f.parent())
        .unwrap_or(&home.dir)
}

fn queue<'a>(root: &Path, homes: &'a [Home], series: &[Unfit]) -> Vec<Entry<'a>> {
    let mut out = Vec::new();
    for home in homes {
        /* a series that lacks only its category is repaired itself, and its
        Orders are where they belong */
        let waits = series.iter().any(|u| u.dir == home.dir);
        for order in home.orders.iter().filter(|o| is_held(o)) {
            let codes: Vec<(&'static str, String)> = findings(home, order)
                .into_iter()
                .filter(|f| f.sev == "fix" && !(waits && f.code == "ClaimEmsUnconfigured"))
                .map(|f| (f.code, f.msg))
                .collect();
            if !codes.is_empty() {
                out.push(Entry {
                    home,
                    order,
                    proposes: proposal(root, home, order_dir(home, order), &codes),
                    codes,
                });
            }
        }
    }
    out
}

/// A path as the queue names it: from the folder `--repair` was given.
fn shown(root: &Path, p: &Path) -> String {
    let rel = p
        .strip_prefix(root)
        .unwrap_or(p)
        .to_string_lossy()
        .replace('\\', "/");
    if rel.is_empty() { ".".into() } else { rel }
}

/// The series whose category is all that keeps its `EMS.json` from conforming:
/// the one repair of a series is to write it (ST-4 a).
fn uncategorised(root: &Path) -> Vec<Unfit> {
    let mut all = unfit_series(root);
    all.retain(|u| u.state_only);
    all
}

const SERIES_STATE: &str = "SeriesState";

fn series_msg(u: &Unfit) -> String {
    format!(
        "{} stands in none of the categories {}: {}.",
        u.id,
        CATEGORIES.join(", "),
        u.why
    )
}

/// The queue written whole: `REPAIR.json` in each folder with findings, and
/// none where no finding is left.
fn write_queue(root: &Path, homes: &[Home], entries: &[Entry], series: &[Unfit]) -> Vec<String> {
    let s = |v: &str| Json::Str(v.to_string());
    let entry = |order: &str, path: &str, codes: &[(&str, String)], proposes: &str| {
        let findings = codes
            .iter()
            .map(|(c, m)| Json::Obj(vec![("code".into(), s(c)), ("message".into(), s(m))]));
        Json::Obj(vec![
            ("order".into(), s(order)),
            ("path".into(), s(path)),
            ("findings".into(), Json::Arr(findings.collect())),
            ("proposes".into(), s(proposes)),
        ])
    };
    let mut dirs: Vec<(&Path, &str)> = homes
        .iter()
        .map(|h| (h.dir.as_path(), h.name.as_str()))
        .collect();
    for u in series {
        if !dirs.iter().any(|(d, _)| *d == u.dir) {
            dirs.push((&u.dir, &u.id));
        }
    }
    let mut written = Vec::new();
    for (dir, name) in dirs {
        let mut orders: Vec<Json> = series
            .iter()
            .filter(|u| u.dir == dir)
            .map(|u| entry(&u.id, &u.id, &[(SERIES_STATE, series_msg(u))], "open"))
            .collect();
        orders.extend(entries.iter().filter(|e| e.home.dir == dir).map(|e| {
            entry(
                &e.order.id,
                &e.order.shown,
                &e.codes,
                &shown(root, &e.proposes),
            )
        }));
        let at = dir.join("REPAIR.json");
        if orders.is_empty() {
            let _ = std::fs::remove_file(&at);
            continue;
        }
        let doc = Json::Obj(vec![
            (
                "note".into(),
                s(&format!(
                    "the repair queue of {}, written by glyph --repair from what glyph --check finds (EMS-002 ORD-0042); one entry per Order, asked one at a time; never edited by hand",
                    name
                )),
            ),
            ("orders".into(), Json::Arr(orders)),
        ]);
        if std::fs::write(&at, stringify_indent(&doc, "  ") + "\n").is_ok() {
            written.push(shown(root, &at));
        }
    }
    written
}

/// The queue written again after an act on what `dir` holds, and none left in
/// `dir` when the act emptied it.
fn rewrite_queue(root: &Path, dir: &Path) {
    let homes = homes_under(root);
    let series = uncategorised(root);
    let entries = queue(root, &homes, &series);
    write_queue(root, &homes, &entries, &series);
    if !entries.iter().any(|x| x.home.dir == dir) && !series.iter().any(|u| u.dir == dir) {
        let _ = std::fs::remove_file(dir.join("REPAIR.json"));
    }
}

/// *Move to category* for an Emission: the `state` of its `EMS.json`, shown
/// and then written with `--yes`; no folder moves (ST-4 a).
fn categorise(root: &Path, u: &Unfit, state: &str, yes: bool, said: &mut Said) {
    if !CATEGORIES.contains(&state) {
        said.err.push(format!(
            "glyph --repair: {state} is no category: {}.",
            CATEGORIES.join(", ")
        ));
        said.code = 2;
        return;
    }
    let at = u.dir.join("EMS.json");
    said.out.push(format!(
        "sets the category of {} in its EMS.json. Confirm only what the Regent has seen.",
        u.id
    ));
    said.out.push(format!("  + \"state\": \"{state}\""));
    if !yes {
        said.out
            .push("nothing written: run again with --yes to confirm.".into());
        return;
    }
    let wrote = std::fs::read_to_string(&at)
        .map_err(|e| e.to_string())
        .and_then(|t| glyph_json::parse(&glyph_util::js_trim(&t)))
        .and_then(|cfg| {
            let text = stringify_indent(&with_state(cfg, state), "  ") + "\n";
            std::fs::write(&at, text).map_err(|e| e.to_string())
        });
    if let Err(err) = wrote {
        said.err
            .push(format!("glyph --repair: {} was not written: {err}", u.id));
        said.code = 2;
        return;
    }
    rewrite_queue(root, &u.dir);
    said.out.push(format!("{} is {state}", u.id));
}

/// The source adapted to the folder it lands in: the Order's own name
/// renumbered, the claim to its series or to `nem`, and a block name a series
/// declares as `<prefix>…` given to the first block that lacks it, in place of
/// the `ORD-####-` it opens with, where it does.
pub fn adapt(src: &str, old: &str, new: &str, dest: &Path) -> String {
    let mut s = src.replace(&format!("'{old}-"), &format!("'{new}-"));
    let dest = &home_dir(dest);
    let series = is_series(&name_of(dest));
    s = if series {
        s.replace("[ref'nem']", "[ref'EMS']")
    } else {
        s.replace("[ref'EMS']", "[ref'nem']")
    };
    let cfg = std::fs::read_to_string(dest.join("EMS.json"))
        .ok()
        .and_then(|t| glyph_json::parse(&t).ok());
    for x in cfg
        .as_ref()
        .and_then(|c| c.get("xsd"))
        .and_then(Json::arr)
        .unwrap_or(&[])
    {
        let name = field(x, "name").replace("####", &new[4..]);
        if field(x, "kind") != "block" {
            continue;
        }
        if let Some(prefix) = name.strip_suffix('…').filter(|p| !p.contains('…'))
            && !s.contains(&format!("[block'{prefix}"))
            && let Some(at) = s.find("[block'").map(|a| a + 7)
        {
            /* the number the name already carries goes, and the new one enters */
            let had = s
                .get(at..at + 9)
                .is_some_and(|n| n.ends_with('-') && order_named(&n[..8]));
            s.replace_range(at..if had { at + 9 } else { at }, prefix);
        }
    }
    s
}

/// The lines that differ, as `-` and `+`: what is not in the longest run of
/// lines the two share.
pub fn difference(old: &str, new: &str) -> Vec<String> {
    let (mut a, mut b): (Vec<&str>, Vec<&str>) = (old.lines().collect(), new.lines().collect());
    let head = a.iter().zip(&b).take_while(|(x, y)| x == y).count();
    a.drain(..head);
    b.drain(..head);
    while !a.is_empty() && a.last() == b.last() {
        a.pop();
        b.pop();
    }
    /* shared[i][j]: how many lines a[i..] and b[j..] have in common, in order */
    let mut shared = vec![vec![0u32; b.len() + 1]; a.len() + 1];
    for i in (0..a.len()).rev() {
        for j in (0..b.len()).rev() {
            shared[i][j] = if a[i] == b[j] {
                shared[i + 1][j + 1] + 1
            } else {
                shared[i + 1][j].max(shared[i][j + 1])
            };
        }
    }
    let (mut i, mut j, mut out) = (0, 0, Vec::new());
    while i < a.len() || j < b.len() {
        if i < a.len() && j < b.len() && a[i] == b[j] {
            i += 1;
            j += 1;
        } else if j == b.len() || (i < a.len() && shared[i + 1][j] >= shared[i][j + 1]) {
            out.push(format!("  - {}", a[i]));
            i += 1;
        } else {
            out.push(format!("  + {}", b[j]));
            j += 1;
        }
    }
    out
}

/// The adapted source bundled into `dest` by this binary: `dest` made when it
/// is missing — `NEM/` by the first loose Order (C4 a) — and taken back when
/// the bundle refuses, the refusal coming back as its lines.
pub fn bundle_there(adapted: &str, dest: &Path) -> Result<std::process::Output, Vec<String>> {
    let made = !dest.exists();
    if made && let Err(err) = std::fs::create_dir_all(dest) {
        return Err(vec![format!(
            "glyph --repair: {} was not made: {err}",
            dest.display()
        )]);
    }
    let tmp = std::env::temp_dir().join(format!("glyph-repair-{}.pgml", std::process::id()));
    let ran = std::fs::write(&tmp, adapted).and_then(|_| {
        std::process::Command::new(std::env::current_exe()?)
            .arg("--file")
            .arg(&tmp)
            .arg("--bundle")
            .arg("--out")
            .arg(dest)
            .output()
    });
    let _ = std::fs::remove_file(&tmp);
    let refused = match ran {
        Ok(r) if r.status.success() => return Ok(r),
        Ok(r) => String::from_utf8_lossy(&r.stderr)
            .lines()
            .map(String::from)
            .collect(),
        Err(err) => vec![err.to_string()],
    };
    if made {
        let _ = std::fs::remove_dir(dest);
    }
    Err(refused)
}

/// What a refused `--bundle` offers (RP-1 b): the destination its findings
/// propose and, with `--repair`, the source adapted to it and bundled there,
/// written only with `--yes`.
pub fn offer(
    home: &Home,
    here: &Path,
    codes: &[(&'static str, String)],
    src: &str,
    id: &str,
    repair: bool,
    yes: bool,
) -> Said {
    let mut said = Said {
        out: Vec::new(),
        err: Vec::new(),
        code: 2,
    };
    // the folder the series and NEM stand in, named as the user named it
    let up = home
        .dir
        .parent()
        .filter(|p| home.dir != Path::new(".") && !p.as_os_str().is_empty());
    let root = match up {
        _ if !is_series(&home.name) && home.name != "NEM" => home.dir.clone(),
        Some(p) => p.to_path_buf(),
        None if home.dir == Path::new(".") => PathBuf::from(".."),
        None => PathBuf::new(),
    };
    let dest = proposal(&root, home, here, codes);
    let new = format!("ORD-{:04}", next_number(&dest));
    let adapted = adapt(src, id, &new, &dest);
    let there = landing(&dest).to_string_lossy().replace('\\', "/");
    if !repair {
        said.err.push(format!(
            "repair: run again with --repair to bundle it into {there} instead, adapted to it."
        ));
        return said;
    }
    said.out.push(format!(
        "bundles it into {there}/{new} instead, adapted to it. Confirm only what the Regent has seen."
    ));
    said.out.extend(difference(src, &adapted));
    if !yes {
        said.out
            .push("nothing written: run again with --yes to confirm.".into());
        said.code = 0;
        return said;
    }
    match bundle_there(&adapted, &dest) {
        Ok(r) => {
            said.out
                .extend(String::from_utf8_lossy(&r.stdout).lines().map(String::from));
            said.code = 0;
        }
        Err(lines) => {
            said.err.extend(lines);
            said.err.push("the repair stopped: nothing written.".into());
        }
    }
    said
}

fn remove(o: &Order) -> std::io::Result<()> {
    for f in &o.files {
        if f.is_dir() {
            std::fs::remove_dir_all(f)?;
        } else if f.exists() {
            std::fs::remove_file(f)?;
        }
    }
    Ok(())
}

/// What `--repair` answers: stdout, stderr and the exit code.
pub struct Said {
    pub out: Vec<String>,
    pub err: Vec<String>,
    pub code: i32,
}

/// `glyph --repair <folder> [--apply <Order> [--to <folder>] [--remove] [--yes]]`.
pub fn run(args: &[String]) -> Said {
    let mut said = Said {
        out: Vec::new(),
        err: Vec::new(),
        code: 0,
    };
    let (mut folder, mut apply, mut to, mut remove_it, mut yes) = (None, None, None, false, false);
    let mut i = 0;
    while i < args.len() {
        match args[i].as_str() {
            "--apply" => {
                i += 1;
                apply = args.get(i).cloned();
            }
            "--to" => {
                i += 1;
                to = args.get(i).cloned();
            }
            "--remove" => remove_it = true,
            "--yes" => yes = true,
            a if folder.is_none() && !a.starts_with("--") => folder = Some(a.to_string()),
            a => {
                said.err
                    .push(format!("glyph --repair: {a} is no flag of the repair."));
                said.code = 2;
                return said;
            }
        }
        i += 1;
    }
    let root_text = folder.unwrap_or_default();
    let root = PathBuf::from(&root_text);
    if root_text.is_empty() || !root.is_dir() {
        said.err
            .push(format!("glyph --repair: {root_text} is no folder."));
        said.code = 2;
        return said;
    }
    let homes = homes_under(&root);
    let series = uncategorised(&root);
    let entries = queue(&root, &homes, &series);
    let Some(target) = apply else {
        for u in &series {
            said.out
                .push(format!("{}  {SERIES_STATE} — {}", u.id, series_msg(u)));
            said.out.push(format!(
                "  proposes open: glyph --repair {root_text} --apply {} [--to {}] --yes",
                u.id,
                CATEGORIES.join(" | ")
            ));
        }
        for e in &entries {
            for (c, m) in &e.codes {
                said.out.push(format!("{}  {c} — {m}", e.order.shown));
            }
            said.out.push(format!(
                "  proposes {}: glyph --repair {root_text} --apply {} [--to <folder> | --remove] --yes",
                shown(&root, &e.proposes),
                e.order.shown
            ));
        }
        let written = write_queue(&root, &homes, &entries, &series);
        let clean = entries.is_empty() && series.is_empty();
        said.out.push(if clean {
            format!("glyph --repair: the queue under {root_text} is empty")
        } else if series.is_empty() {
            format!(
                "glyph --repair: {} Orders in the queue under {root_text}, written to {}",
                entries.len(),
                written.join(", ")
            )
        } else {
            format!(
                "glyph --repair: {} Orders and {} series in the queue under {root_text}, written to {}",
                entries.len(),
                series.len(),
                written.join(", ")
            )
        });
        said.code = if clean { 0 } else { 1 };
        return said;
    };
    let target = target.replace('\\', "/");
    if let Some(u) = series.iter().find(|u| u.id == target) {
        if remove_it {
            said.err.push(format!(
                "glyph --repair: {target} is a series: --remove takes one Order."
            ));
            said.code = 2;
            return said;
        }
        categorise(&root, u, to.as_deref().unwrap_or("open"), yes, &mut said);
        return said;
    }
    let Some(e) = entries.iter().find(|e| e.order.shown == target) else {
        said.err.push(format!(
            "glyph --repair: {target} is not in the repair queue under {root_text}."
        ));
        said.code = 2;
        return said;
    };
    let o = e.order;
    let names: Vec<String> = o.files.iter().map(|f| shown(&root, f)).collect();
    if remove_it {
        said.out.push(format!(
            "removes {}: {}. It is an Order of the queue; confirm only what the Regent has seen.",
            o.shown,
            names.join(", ")
        ));
        if !yes {
            said.out
                .push("nothing written: run again with --yes to confirm.".into());
            return said;
        }
        if let Err(err) = remove(o) {
            said.err.push(format!(
                "glyph --repair: {} was not removed: {err}",
                o.shown
            ));
            said.code = 2;
            return said;
        }
        rewrite_queue(&root, &e.home.dir);
        said.out.push(format!("removed {}", o.shown));
        return said;
    }
    let dest = to
        .map(|t| root.join(t))
        .unwrap_or_else(|| e.proposes.clone());
    let Some(src) = &o.source else {
        said.err.push(format!(
            "glyph --repair: {} holds no .pgml to adapt; nothing written.",
            o.shown
        ));
        said.code = 2;
        return said;
    };
    let new = format!("ORD-{:04}", next_number(&dest));
    let adapted = adapt(src, &o.id, &new, &dest);
    let holds = home_for(&dest).orders;
    said.out.push(format!(
        "moves {} to {}/{new}, adapted to it, and removes it from where it is: {}. A move rewrites the Order; confirm only what the Regent has seen.",
        o.shown,
        shown(&root, &landing(&dest)),
        names.join(", ")
    ));
    said.out.extend(difference(src, &adapted));
    for c in o.claims.iter().filter(|c| order_named(&c.order)) {
        if !holds.iter().any(|x| x.id == c.order) {
            said.out.push(format!(
                "  [ref'{}'] ({}) will not resolve in {}",
                c.order,
                c.kind,
                shown(&root, &dest)
            ));
        }
    }
    if !yes {
        said.out
            .push("nothing written: run again with --yes to confirm.".into());
        return said;
    }
    let ran = match bundle_there(&adapted, &dest) {
        Ok(r) => r,
        Err(lines) => {
            said.err.extend(lines);
            said.err
                .push(format!("the move stopped: {} is where it was.", o.shown));
            said.code = 2;
            return said;
        }
    };
    said.out.extend(
        String::from_utf8_lossy(&ran.stdout)
            .lines()
            .map(String::from),
    );
    if let Err(err) = remove(o) {
        said.err.push(format!(
            "glyph --repair: {} is bundled in {}, and the one where it was is not removed: {err}",
            o.shown,
            shown(&root, &landing(&dest))
        ));
        said.code = 2;
        return said;
    }
    rewrite_queue(&root, &e.home.dir);
    said.out.push(format!(
        "moved {} to {}/{new}",
        o.shown,
        shown(&root, &landing(&dest))
    ));
    said
}
