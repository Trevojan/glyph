//! EMS-004 ORD-0008: a span on every diagnostic of the groups T and N, the
//! Rust only (EX-1 b). One source a code, each the first the parse oracle
//! raises it on, and the span each one points at: the token for T, the node
//! for N, the call for a body, and from the `[off]` to the end for an `[off]`
//! left open.

use glyph_parse::*;
use glyph_stores::Context;
use glyph_util::tree::SPANNED_T_N;

const PROBES: &[(&str, &str, &str)] = &[
    ("[BASE'o ponto de partida']", "UnknownCommand", "[BASE"),
    ("[ ]", "EmptyCommandName", "["),
    ("[skeptic'x']", "FormerElementName", "[skeptic"),
    ("[raw] never closed", "UnclosedRaw", "[raw] never closed"),
    ("[logic]a = 1", "UnclosedLogic", "[logic]a = 1"),
    ("[SUM]]", "UnmatchedCloseBracket", "]"),
    ("[crit][/sum]", "UnmatchedCloseTag", "[/sum]"),
    ("[COND-]", "DanglingChain", "-"),
    ("[SUM]", "UnfilledSlot", "[SUM"),
    (
        "[--germinate[ph-criterio'clareza']]",
        "PlaceholderPending",
        "[--germinate",
    ),
    ("[SECTION,[CRIT]]", "MissingStructName", "[SECTION"),
    ("[gt'A']", "MissingOperand", "[gt"),
    ("[part'dish-cutlery']", "PartOutsideBlock", "[part"),
    ("[fbk]", "DeepInference", "[fbk"),
    ("[CMP'a']", "SingletonList", "[CMP"),
    ("[ref'nada']", "UnboundReference", "'nada'"),
    ("[--t=", "EmptyTemplateDefinition", "[--t="),
    ("[--REVCHECK]", "UndefinedTemplate", "[--REVCHECK"),
    (
        "[crit'x'][off] the rest is prose",
        "UnclosedOffMode",
        "[off] the rest is prose",
    ),
    ("[crit'x'] if [ask'y']", "LooseKeyword", " if "),
    ("rd [ctx'engine']", "LooseCommandWord", "rd "),
    ("[crit'x'] . [ask'y']", "LooseDots", " . "),
];

/// A span in UTF-16 units, as the lexer counts, read back as text.
fn slice(src: &str, (s, e): (usize, usize)) -> String {
    let u: Vec<u16> = src.encode_utf16().collect();
    String::from_utf16_lossy(&u[s..e])
}

#[test]
fn every_code_of_t_and_n_points_at_what_raised_it() {
    let ctx = Context::repository();
    let mut seen: Vec<&str> = Vec::new();
    for &(src, code, want) in PROBES {
        let p = parse(src, &Opts::new(ctx)).unwrap_or_else(|e| panic!("{src}: {e:?}"));
        let g = p
            .gaps
            .iter()
            .find(|g| g.code == code)
            .unwrap_or_else(|| panic!("{src}: no {code}"));
        let at = g.at.unwrap_or_else(|| panic!("{src}: {code} has no span"));
        assert_eq!(slice(src, at), want, "{src}: the span of {code}");
        seen.push(code);
    }
    let mut all: Vec<&str> = SPANNED_T_N.to_vec();
    all.sort_unstable();
    seen.sort_unstable();
    assert_eq!(seen, all, "one probe a code of T and N");
}

/// D3 a: what a body the store holds raises points at the call the author
/// wrote, the body's offsets being offsets in the body; and an empty hole the
/// body leaves asks at the call too.
#[test]
fn a_body_points_at_its_call() {
    let templates = glyph_json::parse(
        r#"{"broken":{"gloss":"A body that does not parse clean.","params":[],"body":"[xyz'a'][nt'b']]"},
            "pair":{"gloss":"Two holes.","params":[{"name":"first","ask":"the first"},{"name":"second","ask":"the second"}],
                    "body":"[crit[ph-first`the first`]][rev[ph-second`the second`]]"}}"#,
    )
    .expect("the probe templates");
    let ctx = Context::shared(Some(std::sync::Arc::new(templates)), None, None);
    for (src, codes) in [
        (
            "[nt'x'] [--broken]",
            &["UnknownCommand", "UnmatchedCloseBracket"][..],
        ),
        ("[nt'x'] [--pair]", &["PlaceholderPending"][..]),
    ] {
        let p = parse(src, &Opts::new(&ctx)).unwrap_or_else(|e| panic!("{src}: {e:?}"));
        let call = src.find("[--").expect("a call");
        for code in codes {
            let g = p
                .gaps
                .iter()
                .find(|g| g.code == *code)
                .unwrap_or_else(|| panic!("{src}: no {code} in {:?}", p.gaps));
            let at = g.at.unwrap_or_else(|| panic!("{src}: {code} has no span"));
            assert_eq!(
                at.0,
                call,
                "{src}: {code} points at the call, {:?}",
                slice(src, at)
            );
        }
    }
}
