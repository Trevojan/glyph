//! EMS-004 ORD-0005, what the EMS surface does that no command did before the
//! answers of 2026-12-26: a series started (EM-1 a) and an Order saved as
//! itself or by the one that replaces it (EM-2 c). The page runs the same
//! commands, by the routes of `series.rs`.

use crate::coherence::{
    Home, Order, SUPERSEDING, claims_of, home_dir, home_for, is_series, landing,
};
use crate::repair::{Said, adapt, bundle_there, difference, order_dir};
use glyph_envelope::{AstOpts, to_ast};
use glyph_json::{Json, stringify_indent};
use glyph_stores::Context;
use std::path::{Path, PathBuf};

fn refuse(code: &str, why: String) -> Said {
    Said {
        out: Vec::new(),
        err: vec![format!("[fix] {code} — {why}")],
        code: 2,
    }
}

/// The name a title gives the block of a spec: its words, joined by `-`.
fn slug(title: &str) -> String {
    title
        .to_lowercase()
        .split(|c: char| !c.is_alphanumeric())
        .filter(|w| !w.is_empty())
        .collect::<Vec<_>>()
        .join("-")
}

/// `glyph --new-series "<title>" --out <folder>`: `EMS-###/` with the next
/// number, its `EMS.json` with the engine and no conventions, a spec that
/// declares its name and nothing else, and a register (EM-1 a).
pub fn new_series(title: &str, folder: &str) -> Said {
    let title = title.trim();
    let root = Path::new(folder);
    if title.is_empty() || title.chars().any(char::is_control) || slug(title).is_empty() {
        return refuse(
            "SeriesTitle",
            "a series takes a title, on one line, with a word in it".into(),
        );
    }
    if !root.is_dir() {
        return refuse("SeriesFolder", format!("{folder} is no folder"));
    }
    let last = std::fs::read_dir(root)
        .into_iter()
        .flatten()
        .flatten()
        .filter_map(|e| {
            let n = e.file_name().to_string_lossy().into_owned();
            is_series(&n).then(|| n[4..].parse::<u32>().unwrap_or(0))
        })
        .max()
        .unwrap_or(0);
    let id = format!("EMS-{:03}", last + 1);
    if !is_series(&id) {
        return refuse(
            "SeriesNumber",
            format!("{folder} holds no number after {last}"),
        );
    }
    let list = || Json::Arr(Vec::new());
    let s = |v: &str| Json::Str(v.to_string());
    let config = Json::Obj(vec![
        ("id".into(), s(&id)),
        ("title".into(), s(title)),
        ("state".into(), s("open")),
        ("xsd".into(), list()),
        ("engine".into(), s(glyph_version::VERSION)),
        ("conventions".into(), list()),
        ("rules".into(), list()),
        ("exceptions".into(), list()),
        ("pins".into(), list()),
        ("traffic".into(), Json::Obj(Vec::new())),
        (
            "invoke".into(),
            Json::Obj(vec![("skills".into(), list()), ("actions".into(), list())]),
        ),
    ]);
    let files = [
        (
            "EMS.json".to_string(),
            stringify_indent(&config, "  ") + "\n",
        ),
        (
            format!("{id}.pgml"),
            format!("[block'{}'\n];\n", slug(title)),
        ),
        (
            "README.md".to_string(),
            format!(
                "# {id} — {title}\n\nThe spec is [`{id}.pgml`]({id}.pgml), and the configuration \
                 [`EMS.json`](EMS.json). Each Order is a folder `ORD-####/` in the folder of its \
                 category, and the closed ones stand at the top.\n\n## Open Orders\n\nNone.\n\n\
                 ## Closed Orders\n\nNone.\n"
            ),
        ),
    ];
    /* written beside and then renamed, as an Order is */
    let part = root.join(format!(".{id}.{}", std::process::id()));
    let wrote = std::fs::create_dir(&part).and_then(|_| {
        for (name, text) in &files {
            std::fs::write(part.join(name), text)?;
        }
        std::fs::rename(&part, root.join(&id))
    });
    if let Err(e) = wrote {
        let _ = std::fs::remove_dir_all(&part);
        return refuse("SeriesUnwritten", format!("{id}: {e}"));
    }
    Said {
        out: vec![format!("{id}  {title}")],
        err: Vec::new(),
        code: 0,
    }
}

/// What `--bundle --over` comes to: an answer, or the Order the bundle takes
/// the place of, in the folder it lies in.
pub enum Over {
    Said(Said),
    InPlace(Box<Order>, PathBuf),
}

/// The source with its claim to supersede `old`, beside the claim to its
/// series: none is added where the source already makes one.
fn claiming(src: &str, old: &str) -> String {
    let opts = crate::registered(Context::repository());
    let made = to_ast(src, &opts, &AstOpts::default()).is_ok_and(|ast| {
        claims_of(&ast)
            .iter()
            .any(|c| c.order == old && SUPERSEDING.contains(&c.kind.as_str()))
    });
    if made {
        return src.to_string();
    }
    let claim = format!("[ovr[ref'{old}']]");
    let beside = ["[ref'EMS']", "[ref'nem']"]
        .iter()
        .find_map(|c| src.find(c).map(|at| (at, at + c.len())));
    match beside {
        Some((at, end)) => {
            let line = src[..at].rfind('\n').map_or(0, |i| i + 1);
            let lead = &src[line..at];
            let gap = if lead.trim().is_empty() && line > 0 {
                format!("\n{lead}")
            } else {
                " ".into()
            };
            format!("{}{gap}{claim}{}", &src[..end], &src[end..])
        }
        None => format!("{}\n{claim}\n", src.trim_end()),
    }
}

/// `--bundle --over ORD-#### --out <folder>`: the source saved over an Order.
/// One in `queued/` has not started, and is written over in place; any other is
/// immutable, and the source is emitted as a new Order that claims it (EM-2 c).
/// The difference is shown, and nothing is written without `yes`.
pub fn over(dir: &Path, order: &str, src: &str, yes: bool) -> Over {
    let id = order.rsplit(['/', '\\']).next().unwrap_or(order);
    let home: Home = home_for(&home_dir(dir));
    let Some(o) = home.orders.iter().find(|o| o.id == id) else {
        return Over::Said(refuse("OverAbsent", format!("{} holds no {id}", home.name)));
    };
    let Some(had) = &o.source else {
        return Over::Said(refuse(
            "OverUnreadable",
            format!("{id} holds no .pgml to compare with"),
        ));
    };
    let mut said = Said {
        out: Vec::new(),
        err: Vec::new(),
        code: 0,
    };
    /* the front-matter of an Order of a series is no part of what it holds: its
    positions go to the EMS.json (EMS-003 ORD-0006) */
    let (head, src) = match glyph_lex::front_matter(src) {
        Some(Ok(f)) if is_series(&home.name) => src.split_at(src.len() - f.rest.len()),
        _ => ("", src),
    };
    if had == src {
        said.out
            .push(format!("{id} holds this source already: nothing written."));
        return Over::Said(said);
    }
    let at = order_dir(&home, o);
    let started = at.file_name().is_none_or(|n| n != "queued");
    let (written, headline) = if started {
        let new = format!("ORD-{:04}", crate::coherence::next_number(&home.dir));
        let there = landing(&home.dir).to_string_lossy().replace('\\', "/");
        (
            claiming(&adapt(src, id, &new, &home.dir), id),
            format!(
                "{id} has started and stays as it is: this is emitted as {there}/{new}, which overrides it."
            ),
        )
    } else {
        (
            src.to_string(),
            format!("{id} has not started: this is written over it, under its own number."),
        )
    };
    said.out.push(headline);
    said.out.extend(difference(had, &written));
    if !yes {
        said.out
            .push("nothing written: run again with --yes to confirm.".into());
        return Over::Said(said);
    }
    if !started {
        return Over::InPlace(Box::new(o.clone()), at.to_path_buf());
    }
    match bundle_there(&format!("{head}{written}"), &home.dir) {
        Ok(r) => {
            let text = |b: &[u8]| String::from_utf8_lossy(b).into_owned();
            said.out.extend(text(&r.stdout).lines().map(String::from));
            said.err.extend(text(&r.stderr).lines().map(String::from));
        }
        Err(lines) => {
            said.err.extend(lines);
            said.err
                .push(format!("nothing written: {id} is as it was."));
            said.code = 2;
        }
    }
    Over::Said(said)
}
