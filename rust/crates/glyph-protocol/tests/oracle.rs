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
        r#"{"ok":[{"at":{"s":8,"e":12},"nth":0,"form":null,"selector":null,"limit":null,"types":[{"type":"rev","pins":[{"s":0,"e":4}]}]}]}"#
    );
    assert_eq!(
        ask("[block'b'[rev#r'a']][pin-rev[block]]"),
        r#"{"ok":[{"at":{"s":20,"e":24},"nth":0,"form":null,"selector":null,"limit":"block","types":[{"type":"rev","pins":[{"s":9,"e":15}]}]}]}"#
    );
    assert_eq!(
        ask("[pin-if'ok'[nt'x']][pin-rev'core']"),
        r#"{"ok":[{"at":{"s":0,"e":4},"nth":0,"form":"if","selector":null,"limit":null,"types":[]},{"at":{"s":19,"e":23},"nth":1,"form":null,"selector":"core","limit":null,"types":[{"type":"rev","pins":[]}]}]}"#
    );
}

/// `nth` is the place of the PIN among the `[pin` of the envelope, which has no
/// id: through a definition, its call, a chain and a hole.
#[test]
fn the_nth_pin_is_the_nth_of_the_envelope() {
    fn walk(n: &Json, out: &mut Vec<Json>) {
        if n.get("canonical").and_then(Json::str) == Some("PIN") {
            out.push(n.get("at").cloned().unwrap_or(Json::Null));
        }
        for k in n.get("body").and_then(Json::arr).unwrap_or(&[]) {
            walk(k, out);
        }
    }
    let ask = |call: &str, src: &str| {
        let q = Json::Obj(vec![
            ("call".into(), Json::Str(call.into())),
            ("src".into(), Json::Str(src.into())),
        ]);
        let said = parse(&answer(&glyph_json::stringify(&q))).unwrap();
        said.get("ok").cloned().unwrap()
    };
    let src = "[--mark=[pin-rev]]\n[rev'a'][nt-pin][pin-rev];[--mark][pin-if'x'[pin-nt]][pin]";
    let env = ask("toAST", src);
    let mut at = Vec::new();
    for sg in env.get("segments").and_then(Json::arr).unwrap() {
        walk(sg, &mut at);
    }
    let pins = ask("pins", src);
    let pins = pins.arr().unwrap();
    assert!(pins.len() >= 4 && at.len() > pins.len(), "{pins:?} {at:?}");
    let mut last = None;
    for p in pins {
        let nth = p.get("nth").and_then(Json::num).unwrap() as usize;
        assert!(last < Some(nth), "{pins:?}");
        last = Some(nth);
        /* one an expansion wrote is said at its call */
        let call = src.find("[--mark][").unwrap() as f64;
        if p.get("at").unwrap().get("s").and_then(Json::num) != Some(call) {
            assert_eq!(p.get("at"), Some(&at[nth]), "{nth}");
        }
    }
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
