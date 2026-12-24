//! EMS-001 ORD-0010, the val: the chosen protocol answers the calls
//! `glyph-ui.js` makes. Every request `protocol.json` records — the calls over
//! the case files, the logic blocks `logic.json` holds, what a request brings
//! over the engine's templates, and the lines that are not a call — answers here
//! the bytes `glyph-protocol.js` answered.

#[path = "../../../testkit/oracle.rs"]
mod oracle;

use glyph_json::{Json, parse};
use glyph_protocol::answer;
use oracle::{Must, module};

const CALLS: [&str; 15] = [
    "tables",
    "tokenize",
    "classify",
    "suggest",
    "elName",
    "parseLogic",
    "expandExpr",
    "freeVars",
    "parse",
    "toXML",
    "toAST",
    "toHGML",
    "fromXML",
    "fromAST",
    "ck",
];

#[test]
fn every_request_answers_the_bytes_the_js_answered() {
    let lines = module("protocol").a("lines");
    assert!(!lines.is_empty(), "protocol.json records no request");
    let mut per: Vec<usize> = vec![0; CALLS.len()];
    let (mut brought, mut refused) = (0, 0);
    let mut wrong: Vec<String> = Vec::new();
    for l in lines {
        let (q, a) = (l.s("q"), l.s("a"));
        let request = parse(q).ok();
        let call = request
            .as_ref()
            .and_then(|j| j.get("call").and_then(Json::str).map(str::to_string));
        if let Some(k) = call
            .as_deref()
            .and_then(|c| CALLS.iter().position(|t| *t == c))
        {
            per[k] += 1;
        }
        if request.as_ref().is_some_and(|j| j.get("differ").is_some()) {
            brought += 1;
            refused += usize::from(a.starts_with("{\"thrown\":\"differ: "));
        }
        let got = answer(q);
        let got = if call.as_deref() == Some("toHGML") {
            oracle::known::burn_json(&got)
        } else {
            oracle::known::spans_text(&got)
        };
        if got != a {
            let at = got
                .bytes()
                .zip(a.bytes())
                .take_while(|(x, y)| x == y)
                .count();
            let near = |t: &str| {
                t.get(at.saturating_sub(20)..t.len().min(at + 60))
                    .unwrap_or("")
                    .to_string()
            };
            wrong.push(format!(
                "{} — at byte {at}: {:?} against {:?}",
                q.get(..q.len().min(90)).unwrap_or(q),
                near(&got),
                near(a)
            ));
        }
    }
    for (k, n) in per.iter().enumerate() {
        assert!(*n > 0, "no request of `{}` in protocol.json", CALLS[k]);
    }
    assert!(
        brought > 0 && refused > 0,
        "protocol.json brings {brought} sets of templates and refuses {refused}"
    );
    assert!(
        wrong.is_empty(),
        "{} of {} answers differ; the first:\n{}",
        wrong.len(),
        lines.len(),
        wrong[..wrong.len().min(5)].join("\n")
    );
}

/// EMS-004 ORD-0007, PS-8 c: what each PIN pins, one call, the Rust's alone.
#[test]
fn pins_answers_what_each_pin_pins() {
    let ask = |src: &str| {
        let q = Json::Obj(vec![
            ("call".into(), Json::Str("pins".into())),
            ("src".into(), Json::Str(src.into())),
        ]);
        answer(&glyph_json::stringify(&q))
    };
    assert_eq!(ask("[rev'a']"), r#"{"ok":[]}"#);
    assert_eq!(
        ask("[rev'a'][pin-rev]"),
        r#"{"ok":[{"at":{"s":8,"e":12},"form":null,"selector":null,"types":[{"type":"rev","pins":[{"s":0,"e":4}]}]}]}"#
    );
    assert_eq!(
        ask("[pin-if'ok'[nt'x']][pin-rev'core']"),
        r#"{"ok":[{"at":{"s":0,"e":4},"form":"if","selector":null,"types":[]},{"at":{"s":19,"e":23},"form":null,"selector":"core","types":[{"type":"rev","pins":[]}]}]}"#
    );
}

/// EMS-004 ORD-0006, SC-3 a: the definition of each command, whole.
#[test]
fn defs_answers_each_definition_whole() {
    let said = answer(r#"{"call":"defs"}"#);
    let whole =
        r#""REV":"A reading sweep looking for error or inconsistency, with no formal comparison.""#;
    assert!(said.starts_with(r#"{"ok":{"#), "{said}");
    assert!(said.contains(whole), "{said}");
}
