//! EMS-001 ORD-0007: `parse` against `parse.json` — each of the 114 sources,
//! parsed as the snapshot parses it, and probes one or more per branch of
//! parse(), some without the session words or without valency. The tree, with
//! every field a projection reads and the segments' own, equals the JS's; the
//! diagnostics equal the JS's in pt-BR and in en-EU, in order, with `at` and
//! the stripped text; where the JS throws, the port stops with its message.

#[path = "../../../testkit/oracle.rs"]
mod oracle;

use glyph_json::Json;
use glyph_parse::*;
use glyph_stores::Context;
use glyph_util::tree::{SPANNED_T_N, Thrown};
use oracle::{Must, dump_of, module};
use std::sync::Arc;

fn gap_json(g: &Gap) -> Json {
    let s = |v: &str| Json::Str(v.to_string());
    Json::Obj(vec![
        ("sev".into(), s(&g.sev)),
        ("lab".into(), s(&g.lab)),
        ("msg".into(), s(&g.msg)),
        ("code".into(), s(&g.code)),
        (
            "at".into(),
            g.at.map_or(Json::Null, |(a, b)| {
                Json::Obj(vec![
                    ("s".into(), Json::Num(a as f64)),
                    ("e".into(), Json::Num(b as f64)),
                ])
            }),
        ),
        ("plain".into(), s(&g.plain)),
    ])
}

fn value(j: &Json) -> Json {
    match j {
        Json::Null => Json::Null,
        Json::Bool(b) => Json::Bool(*b),
        Json::Num(n) => Json::Num(*n),
        Json::Str(s) => Json::Str(s.clone()),
        Json::Arr(a) => Json::Arr(a.iter().map(value).collect()),
        Json::Obj(kv) => Json::Obj(kv.iter().map(|(k, v)| (k.clone(), value(v))).collect()),
    }
}

/// The stores of a run: the repository's, with the probe templates of
/// `trees.json` over its templates (`{ ...TPL.templates, ...PROBE_TEMPLATES }`)
/// and without the rules or with a composition store of its own where the run
/// says so.
fn context(run: &Json) -> Context {
    let repo = Context::repository();
    let mut map = match &*repo.templates {
        Json::Obj(kv) => kv.clone(),
        v => panic!("the repository's templates are not a map: {v:?}"),
    };
    if run.get("probeTemplates") == Some(&Json::Bool(true)) {
        for (k, v) in module("trees")
            .get("probeTemplates")
            .and_then(Json::obj)
            .expect("the probe templates")
        {
            match map.iter_mut().find(|(x, _)| x == k) {
                Some(slot) => slot.1 = value(v),
                None => map.push((k.clone(), value(v))),
            }
        }
    }
    let rules = if run.get("withRules") == Some(&Json::Bool(false)) {
        None
    } else {
        repo.rules.clone()
    };
    let expansions = run
        .get("expansions")
        .map_or(repo.expansions.clone(), |e| Some(Arc::new(value(e))));
    // a case's own templates, whole (O5, EMS-002 ORD-0011)
    if let Some(own) = run.get("templates") {
        return Context::shared(Some(Arc::new(own.clone())), rules, expansions);
    }
    Context::shared(Some(Arc::new(Json::Obj(map))), rules, expansions)
}

#[test]
fn every_tree_and_diagnostic_equals_the_js() {
    let runs = module("parse").a("runs");
    assert!(
        runs.len() > 114,
        "parse.json holds {} runs — write it again: {}",
        runs.len(),
        oracle::WRITE_IT
    );
    let (mut nodes, mut gaps, mut thrown, mut named, mut moods, mut spanned) = (0, 0, 0, 0, 0, 0);
    for run in runs {
        let ctx = context(run);
        let (id, src) = (run.s("id"), run.s("src"));
        let session = run.get("session") != Some(&Json::Bool(false));
        let valency = run.get("valency") != Some(&Json::Bool(false));
        for (lang, en) in [("pt", false), ("en", true)] {
            let want = run.get(lang).unwrap_or_else(|| panic!("{id}: no {lang}"));
            let got = parse(
                src,
                &Opts {
                    ctx: &ctx,
                    session,
                    valency,
                    en,
                    expanding: Vec::new(),
                    registered: glyph_stores::Registered::none(),
                    inherited: &[],
                },
            );
            if let Some(t) = want.get("thrown") {
                /* a mood whose innermost open command is a template: the JS
                throws, and the Rust answers the document (2026-10-25) */
                if let Some(decided) = oracle::known::template_mood(src, "parse", lang) {
                    assert_eq!(
                        t.str(),
                        Some(oracle::known::template_mood_js()),
                        "{id} {lang}: the JS throws something else"
                    );
                    let p = got.unwrap_or_else(|e| {
                        panic!("{id} {lang}: the port throws a named source: {e:?}")
                    });
                    if !en {
                        assert_eq!(
                            dump_of(&p.tree, true),
                            oracle::known::template_mood(src, "parse", "tree").expect("tree"),
                            "{id}: the tree"
                        );
                    }
                    assert_eq!(
                        oracle::known::spans(&Json::Arr(p.gaps.iter().map(gap_json).collect())),
                        decided,
                        "{id} {lang}: the diagnostics"
                    );
                    moods += 1;
                    continue;
                }
                assert_eq!(
                    got.err(),
                    Some(Thrown(t.str().expect("a message").to_string())),
                    "{id} {lang}: what parse throws"
                );
                thrown += 1;
                continue;
            }
            let p = got.unwrap_or_else(|e| {
                panic!("{id} {lang}: the JS does not throw, the port does: {e:?}")
            });
            if !en {
                assert_eq!(
                    dump_of(&p.tree, true),
                    *run.get("tree").expect("tree"),
                    "{id}: the tree"
                );
                nodes += run.get("tree").map_or(0, |t| t.a("nodes").len());
            }
            /* a probe O4's third residual reaches takes the diagnostics the
            decision gives it, and the JS's answer there must differ */
            let want = match oracle::known::bare(src, lang) {
                Some(decided) => {
                    assert_ne!(
                        decided, *want,
                        "{id} {lang}: named as a known difference, and the JS already answers it"
                    );
                    named += 1;
                    decided
                }
                None => want.clone(),
            };
            /* EMS-004 ORD-0008: no diagnostic of T and N lacks a span, and
            each span lies inside the source */
            let units = src.encode_utf16().count();
            for g in p
                .gaps
                .iter()
                .filter(|g| SPANNED_T_N.contains(&g.code.as_str()))
            {
                let at =
                    g.at.unwrap_or_else(|| panic!("{id} {lang}: {} has no span", g.code));
                assert!(
                    at.0 <= at.1 && at.1 <= units,
                    "{id} {lang}: the span {at:?} of {} lies outside the source",
                    g.code
                );
                spanned += 1;
            }
            assert_eq!(
                oracle::known::spans(&Json::Arr(p.gaps.iter().map(gap_json).collect())),
                want,
                "{id} {lang}: the diagnostics"
            );
            gaps += p.gaps.len();
        }
    }
    assert_eq!(
        named,
        2 * oracle::known::BARE.len(),
        "a probe named for O4's third residual is not in parse.json"
    );
    assert_eq!(
        moods,
        2 * oracle::known::template_mood_sources(),
        "a source named for the template mood is not in parse.json"
    );
    println!(
        "{} runs, {nodes} nodes, {gaps} diagnostics in both languages, {spanned} of T and N with a span, {thrown} throws",
        runs.len()
    );
}
