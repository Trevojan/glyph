//! EMS-003 ORD-0006: where a position lives (V4 of 2026-11-21, PV-1 a to PV-3 a
//! of 2026-12-26). An Order of a series keeps its positions in the `EMS.json`
//! of the series, `"positions": {"ORD-0005": {"rev'a.txt'": {"x": 80, "y": 40}}}`,
//! and a loose Order keeps the inner object in its own front-matter. A node is
//! named by its own name and literals, with `#2` for the second alike.
//!
//! `EMS.json` is a file a hand writes, and the digest of every bundle is of its
//! text, so it is edited as text: one member is set or taken out, and every
//! other byte stays as it was written.

use glyph_json::{Json, stringify_indent};
use std::path::Path;

const KEY: &str = "positions";

/// The members of the object a valid JSON text holds: where each starts, its
/// key, and where its value ends.
fn members(text: &str) -> Vec<(usize, String, usize)> {
    let b = text.as_bytes();
    let (mut out, mut depth, mut i) = (Vec::new(), 0, 0);
    let mut open: Option<(usize, String)> = None;
    /* the byte after the last one of a value that is not white space */
    let mut last = 0;
    while i < b.len() {
        match b[i] {
            b'"' => {
                let from = i;
                i += 1;
                while i < b.len() && b[i] != b'"' {
                    i += if b[i] == b'\\' { 2 } else { 1 };
                }
                if depth == 1 && open.is_none() {
                    let key = glyph_json::parse(&text[from..=i]).ok();
                    let key = key.as_ref().and_then(Json::str).unwrap_or("").to_string();
                    open = Some((from, key));
                }
                last = i + 1;
            }
            c @ (b'{' | b'[' | b'}' | b']' | b',') => {
                if depth == 1
                    && matches!(c, b'}' | b',')
                    && let Some((at, key)) = open.take()
                {
                    out.push((at, key, last));
                }
                match c {
                    b'{' | b'[' => depth += 1,
                    b'}' | b']' => depth -= 1,
                    _ => {}
                }
                last = i + 1;
            }
            c if !c.is_ascii_whitespace() => last = i + 1,
            _ => {}
        }
        i += 1;
    }
    out
}

/// A configuration without its positions: the text a bundle of the series
/// carries, and its digest is of (PV-2 a). One that holds none is as it was.
pub fn without(text: &str) -> String {
    let all = members(text);
    let Some(k) = all.iter().position(|m| m.1 == KEY) else {
        return text.to_string();
    };
    let (from, to) = match (k.checked_sub(1).map(|p| &all[p]), all.get(k + 1)) {
        (Some(before), _) => (before.2, all[k].2),
        (None, Some(after)) => (all[k].0, after.0),
        (None, None) => (
            text.find('{').map_or(0, |i| i + 1),
            text.rfind('}').unwrap_or(text.len()),
        ),
    };
    format!("{}{}", &text[..from], &text[to..])
}

/// A configuration with these positions: written over the ones it had, or as
/// its last member; none are written where there are none.
fn with(text: &str, positions: &Json) -> String {
    let bare = without(text);
    if positions.obj().is_none_or(<[_]>::is_empty) {
        return bare;
    }
    let value = stringify_indent(positions, "  ").replace('\n', "\n  ");
    let (at, comma) = match members(&bare).last() {
        Some(m) => (m.2, ","),
        None => (bare.find('{').map_or(0, |i| i + 1), ""),
    };
    let end = if comma.is_empty() { "\n" } else { "" };
    format!(
        "{}{comma}\n  \"{KEY}\": {value}{end}{}",
        &bare[..at],
        &bare[at..]
    )
}

/// The object with a member set, or taken out where the value is `None`.
fn set(of: Option<&Json>, key: &str, value: Option<Json>) -> Json {
    let mut kv = of.and_then(Json::obj).unwrap_or(&[]).to_vec();
    match (kv.iter().position(|(k, _)| k == key), value) {
        (Some(i), Some(v)) => kv[i].1 = v,
        (Some(i), None) => {
            kv.remove(i);
        }
        (None, Some(v)) => kv.push((key.to_string(), v)),
        (None, None) => {}
    }
    Json::Obj(kv)
}

/// The positions of an Order written to the `EMS.json` of its series, by what
/// `change` makes of the ones it has; the ones it has then.
pub fn store(
    series: &Path,
    order: &str,
    change: impl FnOnce(Option<&Json>) -> Json,
) -> Result<Json, String> {
    let at = series.join("EMS.json");
    let text = std::fs::read_to_string(&at).map_err(|e| format!("EMS.json: {e}"))?;
    let cfg = glyph_json::parse(&glyph_util::js_trim(&text))
        .ok()
        .filter(|c| c.obj().is_some())
        .ok_or("EMS.json: not a JSON object")?;
    let all = cfg.get(KEY);
    let now = change(all.and_then(|p| p.get(order)));
    let held = now.obj().is_some_and(|kv| !kv.is_empty());
    let all = set(all, order, held.then(|| now.clone()));
    let part = series.join(format!(".EMS.json.{}", std::process::id()));
    std::fs::write(&part, with(&text, &all))
        .and_then(|_| std::fs::rename(&part, &at))
        .map_err(|e| {
            let _ = std::fs::remove_file(&part);
            format!("EMS.json: {e}")
        })?;
    Ok(now)
}

/// One node placed at `to`, or given back to the computed layout.
pub fn place(series: &Path, order: &str, node: &str, to: Option<Json>) -> Result<Json, String> {
    store(series, order, |had| set(had, node, to))
}

/// The positions a front-matter holds. A series takes nothing else from one:
/// the rest of a configuration is the series' own.
pub fn of_front(conf: &Json) -> Result<Json, String> {
    let kv = conf.obj().unwrap_or(&[]);
    match kv.iter().find(|(k, _)| k != KEY) {
        Some((k, _)) => Err(format!(
            "an Order of a series takes `{KEY}` from its front-matter, and `{k}` belongs in the EMS.json"
        )),
        None => Ok(conf.get(KEY).cloned().unwrap_or(Json::Obj(Vec::new()))),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_text_around_the_positions_stays_as_written() {
        let p = glyph_json::parse(r#"{"ORD-0001":{"rev'a, \"b\"}'":{"x":1,"y":2}}}"#).unwrap();
        for text in [
            "{\n  \"id\": \"EMS-001\",\n  \"xsd\": [ {\"a\": \"}, \\\" {\"} ],\n  \"n\": 1\n}\n",
            "{\"id\":\"x\"}",
            "{}",
        ] {
            let held = with(text, &p);
            assert_eq!(glyph_json::parse(&held).unwrap().get(KEY), Some(&p));
            assert_eq!(with(&held, &p), held, "{text}");
            let bare = without(&held);
            assert_eq!(
                bare.split_whitespace().collect::<String>(),
                text.split_whitespace().collect::<String>()
            );
            if text != "{}" {
                assert_eq!(bare, text);
            }
            assert_eq!(without(text), text);
        }
        /* the first of others, as a hand may write it */
        assert_eq!(without("{ \"positions\": {}, \"id\": 1 }"), "{ \"id\": 1 }");
    }
}
